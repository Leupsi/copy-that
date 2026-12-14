const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { scan } = require('../electron/scan');

function jpeg(width, height) {
  const data = Buffer.from('ffd8ffe000040001ffc0000b080000000001011100ffd9', 'hex');
  data.writeUInt16BE(height, 13);
  data.writeUInt16BE(width, 15);
  return data;
}

async function setup(t, files) {
  const base = await fs.mkdtemp(path.join(__dirname, 'scan-fixture-'));
  t.after(() => fs.rm(base, { recursive: true, force: true }));
  const src = path.join(base, 'SD');
  const dst = path.join(base, 'Import');
  for (const [file, contents] of Object.entries(files)) {
    const full = path.join(src, file);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, contents);
  }
  return { src, dst };
}

test('paired previews, Sony siblings, case, ambiguous JPEG and standalone photo', async t => {
  const paths = await setup(t, {
    'DCIM/A001.MP4': 'video', 'DCIM/a001.JPG': jpeg(640, 360),
    'DCIM/A002.MP4': 'video', 'DCIM/A002.JPG': jpeg(6000, 4000),
    'DCIM/A003.MP4': 'video', 'DCIM/A003.JPG': 'unknown image',
    'DCIM/A001_thumb.JPG': 'explicit preview',
    'DCIM/a003.mp4.jpeg': 'explicit preview',
    'DCIM/holiday.jpg': jpeg(320, 240),
    'PRIVATE/M4ROOT/CLIP/C0001.MP4': 'clip', 'PRIVATE/M4ROOT/THMBNL/C0001T01.JPG': 'preview',
    'PRIVATE/M4ROOT/THMBNL/other.jpg': jpeg(640, 360),
  });
  const result = await scan(paths);
  assert.equal(result.skippedThumbnails, 4);
  assert.equal(result.items.length, 8);
  const photos = await scan({ ...paths, fileFilter: 'photos' });
  assert.deepEqual(photos.items.map(it => it.name).sort(), ['A002.JPG', 'A003.JPG', 'holiday.jpg', 'other.jpg']);
  const all = await scan({ ...paths, includeThumbnails: true });
  assert.equal(all.items.length, 12);
  assert.equal(all.skippedThumbnails, 0);
  const videos = await scan({ ...paths, fileFilter: 'videos' });
  assert.equal(videos.items.length, 4);
  assert.equal(videos.skippedThumbnails, 0);
});

test('name collisions resolve consistently across rescans', async t => {
  const paths = await setup(t, { 'one/photo.jpg': 'one', 'two/photo.jpg': 'two' });
  await fs.mkdir(paths.dst);
  await fs.writeFile(path.join(paths.dst, 'photo.jpg'), 'existing');
  const opts = { ...paths, folderMode: 'flat' };
  const first = await scan(opts);
  assert.deepEqual(first.items.map(it => path.basename(it.targetPath)), ['photo (2).jpg', 'photo (3).jpg']);
  assert.equal(first.totalSize, '6 B');
  for (const item of first.items) await fs.copyFile(item.fullPath, item.targetPath);
  const second = await scan(opts);
  assert.equal(second.totalSize, '0 B');
  assert.ok(second.items.every(it => it.status === 'vorhanden'));
  assert.equal(await fs.readFile(path.join(paths.dst, 'photo.jpg'), 'utf8'), 'existing');
});

test('nested destinations including a non-existing destination are rejected', async t => {
  const paths = await setup(t, { 'DCIM/clip.mp4': 'video' });
  await assert.rejects(() => scan({ ...paths, dst: paths.src }), /separate folders/);
  await assert.rejects(() => scan({ ...paths, dst: path.join(paths.src, 'new', 'nested') }, 'de'), /getrennte Ordner/);
});

test('type/date uses the selected language for new libraries and respects existing photo folders', async t => {
  const paths = await setup(t, { 'photo.jpg': Buffer.alloc(1536) });
  const options = { ...paths, folderMode: 'type_date' };
  const en = await scan(options);
  const de = await scan(options, 'de');
  assert.equal(en.items[0].folder.split(path.sep)[0], 'Photos');
  assert.equal(de.items[0].folder.split(path.sep)[0], 'Fotos');
  assert.equal(en.totalSize, '1.5 KB');
  assert.equal(de.totalSize, '1,5 KB');
  await fs.mkdir(en.items[0].targetDir, { recursive: true });
  await fs.copyFile(en.items[0].fullPath, en.items[0].targetPath);
  const switched = await scan(options, 'de');
  assert.equal(switched.items[0].status, 'vorhanden');
  assert.equal(switched.items[0].targetPath, en.items[0].targetPath);
  await fs.mkdir(de.items[0].targetDir, { recursive: true });
  await fs.copyFile(de.items[0].fullPath, de.items[0].targetPath);
  for (const language of ['en', 'de']) {
    const both = await scan(options, language);
    assert.equal(both.items[0].targetPath, de.items[0].targetPath);
    assert.equal(both.items[0].status, 'vorhanden');
  }
});
