const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { appError, getLanguage, describeError, localizedHandler } = require('./language');

const CHUNK_SIZE = 1024 * 1024;
const jobs = new Map();
const LINK_UNSUPPORTED = new Set(['EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'EINVAL', 'ENOSYS', 'EXDEV', 'EACCES', 'UNKNOWN']);

function sameFileVersion(a, b) {
  return a.dev === b.dev && a.ino === b.ino && a.size === b.size && a.mtimeMs === b.mtimeMs;
}

async function publish(stagingPath, targetPath) {
  try {
    // An exclusive hard link publishes the complete file in one operation on NTFS.
    await fs.link(stagingPath, targetPath);
    return;
  } catch (error) {
    if (!LINK_UNSUPPORTED.has(error.code)) throw error;
  }

  // FAT/exFAT lack hard links. Reserve the name before renaming within the volume.
  const reservation = await fs.open(targetPath, 'wx');
  try {
    await reservation.close();
    await fs.rename(stagingPath, targetPath);
  } catch (error) {
    await fs.rm(targetPath, { force: true });
    throw error;
  }
}

async function transferFile(item, mode, signal, buffer, language, onWrite) {
  signal.throwIfAborted();
  const source = await fs.open(item.fullPath, 'r');
  let stagingPath;
  let snapshot;
  try {
    snapshot = await source.stat();
    if (!snapshot.isFile() || snapshot.size !== item.sizeBytes) {
      throw appError(language, 'The source changed after the preview. Scan again.', 'Die Quelle hat sich seit der Vorschau geändert. Bitte erneut scannen.');
    }

    const destination = path.dirname(item.targetPath);
    await fs.mkdir(destination, { recursive: true });
    try {
      await fs.lstat(item.targetPath);
      throw appError(language, 'A file with this name already exists at the destination.', 'Im Ziel ist bereits eine Datei mit diesem Namen vorhanden.');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }

    const candidatePath = path.join(destination, '.copythat-' + randomUUID() + '.part');
    const output = await fs.open(candidatePath, 'wx');
    stagingPath = candidatePath;
    try {
      let written = 0;
      while (written < snapshot.size) {
        signal.throwIfAborted();
        const { bytesRead } = await source.read(buffer, 0, Math.min(buffer.length, snapshot.size - written));
        if (!bytesRead) throw appError(language, 'The source file became shorter while reading.', 'Die Quelldatei wurde beim Lesen kürzer.');
        let offset = 0;
        while (offset < bytesRead) {
          signal.throwIfAborted();
          const { bytesWritten } = await output.write(buffer, offset, bytesRead - offset);
          if (!bytesWritten) throw appError(language, 'Writing to the destination failed.', 'Schreiben auf das Ziel fehlgeschlagen.');
          offset += bytesWritten;
          written += bytesWritten;
          onWrite(written);
        }
      }
      if (!sameFileVersion(snapshot, await source.stat())) {
        throw appError(language, 'The source file changed during the transfer.', 'Die Quelldatei wurde während des Transfers geändert.');
      }
      await output.utimes(snapshot.atime, snapshot.mtime);
      await output.sync();
    } finally {
      await output.close();
    }
    signal.throwIfAborted();
    await publish(stagingPath, item.targetPath);
  } finally {
    try {
      await source.close();
    } finally {
      if (stagingPath) await fs.rm(stagingPath, { force: true });
    }
  }

  if (mode === 'move') {
    try {
      if (!sameFileVersion(snapshot, await fs.lstat(item.fullPath))) {
        throw appError(language, 'The source file has changed since it was copied.', 'Die Quelldatei wurde seit dem Kopieren geändert.');
      }
      await fs.unlink(item.fullPath);
    } catch (error) {
      const reason = describeError(error);
      throw appError(language, 'Copy completed. Removing the source failed: ' + reason.en,
        'Zieldatei vollständig kopiert. Entfernen der Quelle fehlgeschlagen: ' + reason.de);
    }
  }
}

async function runTransfer({ items, mode }, signal, language, report) {
  if (!Array.isArray(items) || !['copy', 'move'].includes(mode)) throw appError(language, 'Invalid import request.', 'Ungültiger Importauftrag.');
  const totalBytes = items.reduce((sum, item) => {
    if (!Number.isSafeInteger(item.sizeBytes) || item.sizeBytes < 0) throw appError(language, 'Invalid file size.', 'Ungültige Dateigröße.');
    return sum + item.sizeBytes;
  }, 0);
  const buffer = Buffer.allocUnsafe(CHUNK_SIZE);
  const results = [];
  let completedBytes = 0;
  let filesDone = 0;
  let lastReport = 0;
  function progress(name, currentBytes = 0, force = false) {
    const time = Date.now();
    if (!force && time - lastReport < 100) return;
    lastReport = time;
    report({ bytesDone: completedBytes + currentBytes, totalBytes, filesDone, totalFiles: items.length, name });
  }

  for (const item of items) {
    if (signal.aborted) break;
    const name = path.basename(item.fullPath);
    progress(name, 0, true);
    let firstWrite = true;
    try {
      await transferFile(item, mode, signal, buffer, language, written => {
        progress(name, written, firstWrite);
        firstWrite = false;
      });
      completedBytes += item.sizeBytes;
      filesDone++;
      results.push({ id: item.id, ok: true });
    } catch (error) {
      if (signal.aborted) {
        progress(name, 0, true);
        break;
      }
      const localized = describeError(error);
      results.push({ id: item.id, ok: false, error: localized[language], localized });
    }
    progress(name, 0, true);
  }
  return { results, cancelled: signal.aborted && results.length < items.length };
}

function registerTransfer(ipcMain) {
  ipcMain.handle('import', localizedHandler(async ({ sender }, request) => {
    const language = getLanguage(sender);
    if (jobs.has(sender)) throw appError(language, 'An import is already in progress.', 'Ein Import läuft bereits.');
    const controller = new AbortController();
    const stop = () => controller.abort();
    jobs.set(sender, controller);
    sender.once('destroyed', stop);
    try {
      return await runTransfer(request, controller.signal, language, progress => {
        if (!sender.isDestroyed()) sender.send('import-progress', progress);
      });
    } finally {
      sender.removeListener('destroyed', stop);
      jobs.delete(sender);
    }
  }));
  ipcMain.handle('cancel-import', ({ sender }) => jobs.get(sender)?.abort());
}

module.exports = { registerTransfer, isImportActive: sender => jobs.has(sender) };
