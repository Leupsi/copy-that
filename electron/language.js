const languages = new WeakMap();

function setLanguage(sender, language) {
  languages.set(sender, language === 'de' ? 'de' : 'en');
}

function getLanguage(sender) {
  return languages.get(sender) ?? 'en';
}

const fileErrors = {
  ENOENT: ['The file or folder could not be found.', 'Die Datei oder der Ordner wurde nicht gefunden.'],
  ENOTDIR: ['The selected path is not a folder.', 'Der gewählte Pfad ist kein Ordner.'],
  EISDIR: ['The selected path is a folder.', 'Der gewählte Pfad ist ein Ordner.'],
  EACCES: ['Access denied.', 'Zugriff verweigert.'],
  EPERM: ['Permission denied.', 'Die Berechtigung für diesen Vorgang fehlt.'],
  EROFS: ['The drive is read-only.', 'Das Laufwerk ist schreibgeschützt.'],
  EBUSY: ['The file or drive is in use.', 'Die Datei oder das Laufwerk wird verwendet.'],
  ENOSPC: ['The destination is out of space.', 'Auf dem Ziel ist kein Speicherplatz mehr frei.'],
  EEXIST: ['A file with this name already exists.', 'Eine Datei mit diesem Namen ist bereits vorhanden.'],
  EIO: ['The drive reported a read or write error.', 'Das Laufwerk meldet einen Lese- oder Schreibfehler.'],
  EFBIG: ['The file is too large for this drive.', 'Die Datei ist zu groß für dieses Laufwerk.'],
  ENAMETOOLONG: ['The path is too long.', 'Der Pfad ist zu lang.'],
  ENODEV: ['The drive is unavailable.', 'Das Laufwerk ist nicht verfügbar.'],
};

function appError(language, en, de) {
  const localized = { en, de };
  return Object.assign(new Error(localized[language] ?? en), { localized });
}

function describeError(error) {
  if (error.localized) return error.localized;
  const messages = fileErrors[error.code];
  if (messages) {
    const detail = error.dest ?? error.path;
    const suffix = detail ? ' ' + detail : '';
    return { en: messages[0] + suffix, de: messages[1] + suffix };
  }
  const detail = error.code ?? error.message;
  return { en: 'The operation failed. ' + detail, de: 'Der Vorgang ist fehlgeschlagen. ' + detail };
}

// Electron only preserves the message when an invoke handler rejects.
function localizedHandler(handler) {
  return async (...args) => {
    try {
      return await handler(...args);
    } catch (error) {
      throw new Error('COPYTHAT_I18N:' + JSON.stringify(describeError(error)));
    }
  };
}

module.exports = { setLanguage, getLanguage, appError, describeError, localizedHandler };
