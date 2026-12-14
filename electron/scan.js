const fs = require('node:fs/promises');
const path = require('node:path');
const { appError } = require('./language');

const extensions = {
  photos: ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.heic', '.heif', '.tiff', '.tif', '.bmp',
    '.raw', '.arw', '.cr2', '.cr3', '.nef', '.orf', '.rw2', '.dng', '.pef', '.srw'],
  videos: ['.mp4', '.mov', '.avi', '.mkv', '.m4v', '.mts', '.m2ts', '.3gp', '.wmv', '.flv'],
  audio: ['.mp3', '.wav', '.flac', '.aac', '.m4a', '.ogg', '.wma'],
};
const mediaTypes = new Map(Object.entries(extensions).flatMap(([type, list]) => list.map(ext => [ext, type])));
const thumbnailDirectory = /^(?:thmbnl|\.?(?:thumbnails?|thumbs))$/i;
const frameMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

function formatSize(bytes, language) {
  const number = (value, digits) => value.toFixed(digits).replace('.', language === 'de' ? ',' : '.');
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${number(bytes / 1024, 1)} KB`;
  if (bytes < 1024 ** 3) return `${number(bytes / 1024 ** 2, 1)} MB`;
  return `${number(bytes / 1024 ** 3, 2)} GB`;
}

async function smallJpeg(filePath, size) {
  if (size > 1024 ** 2 || size < 12) return false;
  const file = await fs.open(filePath, 'r');
  try {
    const data = Buffer.alloc(Math.min(size, 256 * 1024));
    const { bytesRead } = await file.read(data);
    if (data.readUInt16BE(0) !== 0xffd8) return false;
    let offset = 2;
    while (offset + 9 <= bytesRead && data[offset] === 0xff) {
      while (offset < bytesRead && data[offset] === 0xff) offset++;
      if (offset + 8 > bytesRead) break;
      const marker = data[offset++];
      if (marker === 0xda || marker === 0xd9) break;
      const length = data.readUInt16BE(offset);
      if (length < 2) break;
      if (frameMarkers.has(marker) && length >= 8) {
        const height = data.readUInt16BE(offset + 3);
        const width = data.readUInt16BE(offset + 5);
        return width > 0 && height > 0 && Math.max(width, height) <= 1280 && Math.min(width, height) <= 960;
      }
      offset += length;
    }
    return false;
  } finally {
    await file.close();
  }
}

async function isVideoPreview(file, size, videos) {
  if (file.ext !== '.jpg' && file.ext !== '.jpeg') return false;
  const stem = file.stem;
  const dir = path.dirname(file.fullPath);
  const sidecarStem = stem.replace(/[._ -](?:thumb(?:nail)?|preview|poster)$/i, '');
  const videoStem = extensions.videos.includes(path.extname(sidecarStem)) ? path.parse(sidecarStem).name : sidecarStem;
  const hasVideo = (folder, name) => videos.has(path.join(folder, name).toLowerCase());
  if (videoStem !== stem && hasVideo(dir, videoStem)) return true;
  if (thumbnailDirectory.test(path.basename(dir))) {
    const parent = path.dirname(dir);
    const clip = videoStem.replace(/t\d{2}$/i, '');
    if ([parent, path.join(parent, 'clip'), path.join(parent, 'stream'), dir].some(folder => hasVideo(folder, clip) || hasVideo(folder, videoStem))) return true;
  }
  return hasVideo(dir, stem) && smallJpeg(file.fullPath, size);
}

async function resolveDestination(dir) {
  try {
    return await fs.realpath(dir);
  } catch (error) {
    const parent = path.dirname(dir);
    if (error.code !== 'ENOENT' || parent === dir) throw error;
    return path.join(await resolveDestination(parent), path.basename(dir));
  }
}

function contains(parent, child) {
  const relative = path.relative(parent, child);
  return relative === '' || (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep));
}

async function photoFolderName(dst, language) {
  for (const name of ['Fotos', 'Photos']) {
    try {
      if ((await fs.stat(path.join(dst, name))).isDirectory()) return name;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return language === 'de' ? 'Fotos' : 'Photos';
}

function targetFolder(file, time, mode, src, dst, typeNames) {
  if (mode === 'flat') return dst;
  if (mode === 'mirror') return path.join(dst, path.relative(src, path.dirname(file.fullPath)));
  const day = [time.getFullYear(), String(time.getMonth() + 1).padStart(2, '0'), String(time.getDate()).padStart(2, '0')].join('-');
  return mode === 'type_date' ? path.join(dst, typeNames[file.type], day) : path.join(dst, day);
}

async function chooseTarget(dir, name, size, reserved) {
  const { name: stem, ext } = path.parse(name);
  for (let index = 1; ; index++) {
    const candidate = path.join(dir, index === 1 ? name : `${stem} (${index})${ext}`);
    const key = process.platform === 'win32' ? candidate.toLowerCase() : candidate;
    if (reserved.has(key)) continue;
    let existing;
    try {
      existing = await fs.lstat(candidate);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    if (existing && (!existing.isFile() || existing.size !== size)) continue;
    reserved.add(key);
    return { targetPath: candidate, status: existing ? 'vorhanden' : 'neu' };
  }
}

async function scan({ src, dst, fileFilter = 'all', folderMode = 'date_day', includeThumbnails = false }, language = 'en') {
  if (!src?.trim() || !dst?.trim()) throw appError(language, 'Choose a source and a destination.', 'Bitte Quelle und Ziel auswählen.');
  src = await fs.realpath(path.resolve(src));
  dst = await resolveDestination(path.resolve(dst));
  if (contains(src, dst) || contains(dst, src)) throw appError(language, 'Source and destination must be separate folders.', 'Quelle und Ziel müssen getrennte Ordner sein.');
  const files = [];
  const videos = new Set();
  const filterByType = Object.hasOwn(extensions, fileFilter);
  let skippedFolders = 0;
  async function visit(dir) {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch (error) {
      if (dir === src || !['EPERM', 'EACCES'].includes(error.code)) throw error;
      skippedFolders++;
      return;
    }
    // Keep collision suffixes stable for libraries created by earlier German releases.
    entries.sort((a, b) => a.name.localeCompare(b.name, 'de'));
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await visit(fullPath);
        continue;
      }
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      const type = mediaTypes.get(ext);
      if (!type) continue;
      const stem = path.parse(entry.name).name.toLowerCase();
      if (type === 'videos') videos.add(path.join(dir, stem).toLowerCase());
      if (filterByType && fileFilter !== type) continue;
      files.push({ fullPath, name: entry.name, type, ext, stem });
    }
  }
  await visit(src);
  const typeNames = { videos: 'Videos', audio: 'Audio' };
  if (folderMode === 'type_date' && files.some(file => file.type === 'photos')) {
    typeNames.photos = await photoFolderName(dst, language);
  }
  const items = [];
  const reserved = new Set();
  const resolvedFolders = new Map();
  let totalBytes = 0;
  let skippedThumbnails = 0;
  for (const file of files) {
    const stat = await fs.stat(file.fullPath);
    if (!includeThumbnails && await isVideoPreview(file, stat.size, videos)) {
      skippedThumbnails++;
      continue;
    }
    const plannedDir = targetFolder(file, stat.mtime, folderMode, src, dst, typeNames);
    if (!resolvedFolders.has(plannedDir)) {
      const actualDir = await resolveDestination(plannedDir);
      if (!contains(dst, actualDir)) throw appError(language,
        'The folder points outside the selected destination: ' + plannedDir,
        'Der Zielordner verweist auf einen Ordner außerhalb des Importziels: ' + plannedDir);
      resolvedFolders.set(plannedDir, actualDir);
    }
    const targetDir = resolvedFolders.get(plannedDir);
    const { targetPath, status } = await chooseTarget(targetDir, file.name, stat.size, reserved);
    if (status === 'neu') totalBytes += stat.size;
    items.push({ id: file.fullPath, status, name: file.name, folder: path.relative(dst, targetDir) || '.',
      size: formatSize(stat.size, language), sizeBytes: stat.size, fullPath: file.fullPath, targetDir, targetPath });
  }
  return { items, totalSize: formatSize(totalBytes, language), skippedThumbnails, skippedFolders };
}

module.exports = { scan };
