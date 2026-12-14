const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { registerTransfer, isImportActive } = require('../electron/transfer');
const { setLanguage } = require('../electron/language');

async function setup(t) {
  const root = await fs.mkdtemp(path.join(__dirname, 'transfer-case-'));
  t.after(() => fs.rm(root, { force: true, recursive: true }));
  const handlers = {};
  registerTransfer({ handle: (name, fn) => { handlers[name] = fn; } });
  const sender = new EventEmitter();
  const progress = [];
  sender.isDestroyed = () => false;
  sender.send = (name, data) => {
    assert.equal(name, 'import-progress');
    progress.push(data);
    sender.emit('progress', data);
  };
  const targetDir = path.join(root, 'target');
  await fs.mkdir(targetDir);
  const item = async (name, data) => {
    const fullPath = path.join(root, name);
    await fs.writeFile(fullPath, data);
    return { fullPath, name, sizeBytes: data.length, targetDir, targetPath: path.join(targetDir, name), id: fullPath };
  };
  const run = (items, mode = 'copy') => handlers.import({ sender }, { items, mode });
  const cancel = () => handlers['cancel-import']({ sender });
  return { root, sender, progress, targetDir, item, run, cancel };
}

test('one video reports actual intermediate byte counts and preserves exact content', async t => {
  const x = await setup(t);
  const data = Buffer.alloc(6 * 1024 * 1024 + 97, 0x5c);
  const file = await x.item('VIDEO.MP4', data);
  const captured = new Date('2024-06-11T09:23:48.000Z');
  await fs.utimes(file.fullPath, captured, captured);
  const job = x.run([file]);
  assert.equal(isImportActive(x.sender), true);
  await assert.rejects(() => x.run([file]), /already in progress/);
  assert.deepEqual(await job, { results: [{ id: file.id, ok: true }], cancelled: false });
  assert.equal(isImportActive(x.sender), false);
  assert.ok(x.progress.some(p => p.bytesDone > 0 && p.bytesDone < data.length && p.filesDone === 0));
  assert.deepEqual(x.progress.at(-1), { name: file.name, totalBytes: data.length, bytesDone: data.length, totalFiles: 1, filesDone: 1 });
  assert.deepEqual(await fs.readFile(file.targetPath), data);
  assert.ok(Math.abs((await fs.stat(file.targetPath)).mtimeMs - captured.valueOf()) < 2);
  assert.deepEqual(await fs.readFile(file.fullPath), data);
});

test('cancellation while moving cleans partial data, retains source and permits retry', async t => {
  const x = await setup(t);
  const first = await x.item('ZERO.JPG', Buffer.alloc(0));
  const clip = await x.item('LONG.MP4', Buffer.alloc(5 * 1024 * 1024));
  function stop(p) { if (p.bytesDone > 0) x.cancel(); }
  x.sender.on('progress', stop);
  const result = await x.run([first, clip], 'move');
  x.sender.off('progress', stop);
  assert.deepEqual(result, { results: [{ id: first.id, ok: true }], cancelled: true });
  assert.equal(isImportActive(x.sender), false);
  assert.deepEqual(await fs.readdir(x.targetDir), [first.name]);
  assert.equal((await fs.stat(clip.fullPath)).size, clip.sizeBytes);
  await assert.rejects(fs.stat(first.fullPath), { code: 'ENOENT' });
  assert.equal((await x.run([clip], 'move')).results[0].ok, true);
  await assert.rejects(fs.stat(clip.fullPath), { code: 'ENOENT' });
  assert.deepEqual(await fs.readdir(x.targetDir), ['LONG.MP4', 'ZERO.JPG']);
});

test('existing target or changed source is preserved, batch continues', async t => {
  const x = await setup(t);
  const clash = await x.item('CLASH.JPG', Buffer.from('new'));
  await fs.writeFile(clash.targetPath, 'old');
  const stale = await x.item('STALE.JPG', Buffer.from('data'));
  await fs.appendFile(stale.fullPath, '!');
  const last = await x.item('ALLOWED.JPG', Buffer.from('ok'));
  const { results } = await x.run([clash, stale, last], 'move');
  assert.deepEqual(results.map(r => r.ok), [false, false, true]);
  assert.equal(await fs.readFile(clash.targetPath, 'utf8'), 'old');
  assert.equal(await fs.readFile(clash.fullPath, 'utf8'), 'new');
  assert.equal(await fs.readFile(stale.fullPath, 'utf8'), 'data!');
  assert.deepEqual(await fs.readdir(x.targetDir), ['ALLOWED.JPG', 'CLASH.JPG']);
});

test('fallback for volumes without hard links, including a competing destination', async t => {
  const x = await setup(t);
  const normal = await x.item('A.MP4', Buffer.from('video'));
  const conflict = await x.item('B.MP4', Buffer.from('video'));
  t.mock.method(fs, 'link', async (_from, to) => {
    if (to === conflict.targetPath) await fs.writeFile(to, 'competing file', { flag: 'wx' });
    throw Object.assign(new Error('No hard links'), { code: 'EPERM' });
  });
  const { results } = await x.run([normal, conflict], 'move');
  assert.deepEqual(results.map(r => r.ok), [true, false]);
  assert.deepEqual(await fs.readdir(x.targetDir), ['A.MP4', 'B.MP4']);
  assert.equal(await fs.readFile(normal.targetPath, 'utf8'), 'video');
  assert.equal(await fs.readFile(conflict.targetPath, 'utf8'), 'competing file');
  assert.equal(await fs.readFile(conflict.fullPath, 'utf8'), 'video');
});

test('I/O errors expose the current language and both translations for a later UI switch', async t => {
  const x = await setup(t);
  const missing = await x.item('LOST.MP4', Buffer.from('video'));
  await fs.unlink(missing.fullPath);
  for (const language of ['en', 'de']) {
    setLanguage(x.sender, language);
    const { results: [failed] } = await x.run([missing]);
    assert.equal(failed.ok, false);
    assert.equal(failed.error, failed.localized[language]);
    assert.match(failed.localized.en, /could not be found/);
    assert.match(failed.localized.de, /nicht gefunden/);
    assert.ok(failed.error.includes(missing.fullPath));
  }
});
