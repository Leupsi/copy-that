import type { Mode } from './bridge';

export type Language = 'en' | 'de';
export type LocalizedText = Record<Language, string>;
export type ErrorDetail = string | LocalizedText;

const messages = {
  mediaImport: ['Media import','Medienimport'],
  transferMode: ['Transfer mode','Übertragungsmodus'],
  language: ['Language','Sprache'],
  copy: ['Copy','Kopieren'],
  move: ['Move','Verschieben'],
  source: ['Source','Quelle'],
  destination: ['Destination','Ziel'],
  sourceFolder: ['Source folder','Quellordner'],
  destinationFolder: ['Destination folder','Zielordner'],
  browse: ['Browse','Auswählen'],
  browseSource: ['Browse for source folder','Quellordner auswählen'],
  browseDestination: ['Browse for destination folder','Zielordner auswählen'],
  sourceHint: ['Choose a card or folder','Karte oder Ordner wählen'],
  destinationHint: ['Choose an import folder','Importordner wählen'],
  folders: ['Import folders','Ordner für den Import'],
  currentOptions: ['Current import options','Aktuelle Importoptionen'],
  includePreviews: ['Include video thumbnails','Mit Video-Vorschaubildern'],
  skipPreviews: ['Skip video thumbnails','Ohne Video-Vorschaubilder'],
  options: ['Import options','Importoptionen'],
  view: ['View','Ansicht'],
  preview: ['Preview','Vorschau'],
  log: ['Log','Protokoll'],
  refresh: ['Refresh preview','Vorschau aktualisieren'],
  importLog: ['Import log','Importprotokoll'],
  emptyLog: ['No entries yet','Noch keine Einträge'],
  emptyLogHint: ['Scan results and import messages will appear here.','Hier erscheinen Scanergebnisse und Importmeldungen.'],
  scanning: ['Scanning source…','Quelle wird durchsucht …'],
  findingMedia: ['Looking for media','Medien werden gesucht'],
  scanningHint: ['Your preview will appear when the scan finishes.','Die Vorschau erscheint nach dem Scan.'],
  noMedia: ['No matching media','Keine passenden Medien'],
  noMediaHint: ['Check the source folder and file filter.','Prüfe die Quelle und den Dateifilter.'],
  previewUnavailable: ['Preview unavailable','Vorschau nicht verfügbar'],
  errorHint: ['See the log for details.','Details findest du im Protokoll.'],
  emptyPreview: ['No preview yet','Noch keine Vorschau'],
  emptyPreviewHint: ['Choose a source and destination, then create a preview.','Wähle Quelle und Ziel und erstelle eine Vorschau.'],
  alreadyPresent: ['already present','bereits vorhanden'],
  foldersUnreadable: ['folders unreadable','Ordner unlesbar'],
  folderUnreadable: ['folder unreadable','Ordner unlesbar'],
  progress: ['Transfer progress','Übertragungsfortschritt'],
  cancel: ['Cancel','Abbrechen'],
  rescan: ['Scan again','Erneut scannen'],
  createPreview: ['Create preview','Vorschau erstellen'],
  close: ['Close','Schließen'],
  fileTypes: ['File types','Dateitypen'],
  structure: ['Destination structure','Zielstruktur'],
  thumbnailOption: ['Include video thumbnails','Video-Vorschaubilder mitnehmen'],
  thumbnailHint: ['Include detected JPEG companions when the file filter includes photos.','Importiert auch erkannte JPEG-Begleitbilder der Kamera, wenn der Dateifilter Fotos einschließt.'],
  done: ['Done','Fertig'],
  ready: ['Ready to preview','Bereit für die Vorschau'],
  chooseSource: ['Choose a source folder','Quellordner wählen'],
  chooseDestination: ['Choose a destination folder','Zielordner wählen'],
  allPresent: ['All files already present','Alle Dateien bereits vorhanden'],
  noneFound: ['No matching media found','Keine passenden Medien gefunden'],
  moveNotice: ['Transferred files will be removed from the source.','Übertragene Dateien werden aus der Quelle entfernt.'],
  stopping: ['Cancelling…','Abbruch läuft …'],
  cancelled: ['Import cancelled','Import abgebrochen'],
  finishedWithErrors: ['Import finished with errors','Import mit Fehlern beendet'],
  finished: ['Import complete','Import abgeschlossen'],
  operationFailed: ['Operation failed','Vorgang fehlgeschlagen'],
  notice: ['Notice','Hinweis'],
  scanStarted: ['Scan started','Scan gestartet'],
  importStarted: ['Import started','Import gestartet'],
  importFinished: ['Import finished','Import beendet'],
  importStopped: ['Cancelled','Abgebrochen'],
  transferFailed: ['Transfer failed','Übertragung fehlgeschlagen'],
  inPreview: ['in preview','in der Vorschau'],
  all: ['All media','Alle Medien'],
  photos: ['Photos only','Nur Fotos'],
  videos: ['Videos only','Nur Videos'],
  audio: ['Audio only','Nur Audio'],
  date_day: ['By date','Nach Datum'],
  type_date: ['Type and date','Typ und Datum'],
  flat: ['Single folder','Ein Ordner'],
  mirror: ['Original structure','Originalstruktur'],
  table: ['Import preview','Importvorschau'],
  list: ['File list','Dateiliste'],
  nameColumn: ['File name','Dateiname'],
  sizeColumn: ['Size','Größe'],
  statusColumn: ['Status','Status'],
  copied: ['Copied','Kopiert'],
  moved: ['Moved','Verschoben'],
  failed: ['Failed','Fehler'],
  new: ['New','Neu'],
  present: ['Existing','Vorhanden'],
  inDestination: ['Destination root','Direkt im Ziel'],
  demoPrompt: ['Enter a folder for the demo','Ordner für die Demo eingeben'],
  photosFolder: ['Photos','Fotos'],
} as const;

const languageKey = 'copythat.language';

export function savedLanguage(): Language {
  try {return localStorage.getItem(languageKey) === 'de' ? 'de' : 'en';}
  catch {return 'en';}
}
export function storeLanguage(language: Language) {
  try {localStorage.setItem(languageKey,language);} catch { /* Storage is optional. */ }
}

export function readError(value: unknown): ErrorDetail {
  const message = value instanceof Error ? value.message : String(value);
  const marker = 'COPYTHAT_I18N:';
  const position = message.indexOf(marker);
  if (position >= 0) {
    try {
      const pair = JSON.parse(message.slice(position + marker.length));
      if (typeof pair.en === 'string' && typeof pair.de === 'string') return {en:pair.en,de:pair.de};
    } catch { /* Keep the original error if the payload is malformed. */ }
  }
  return message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
}

export function translations(language: Language) {
  const english = language === 'en';
  const locale = english ? 'en-US' : 'de-DE';
  const numbers = new Intl.NumberFormat(locale);
  const times = new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const percentages = new Intl.NumberFormat(locale,{style:'percent'});
  const n = (value: number) => numbers.format(value);
  const t = (key: keyof typeof messages) => messages[key][english ? 0 : 1];
  function files(count: number, fresh = false) {
    const noun = english ? (count === 1 ? 'file' : 'files') : (count === 1 ? 'Datei' : 'Dateien');
    return n(count) + ' ' + (fresh ? english ? 'new ' : 'neue ' : '') + noun;
  }
  function skipped(count: number) {
    const words = english ? (count === 1 ? 'video thumbnail skipped' : 'video thumbnails skipped')
      : (count === 1 ? 'Video-Vorschaubild ausgelassen' : 'Video-Vorschaubilder ausgelassen');
    return n(count) + ' ' + words;
  }
  function action(mode: Mode, count: number) {
    return english ? t(mode) + ' ' + files(count) : files(count) + ' ' + t(mode).toLowerCase();
  }
  function working(mode: Mode, count: number) {
    if (english) return (mode === 'copy' ? 'Copying ' : 'Moving ') + (count === 1 ? 'file' : 'files');
    return (count === 1 ? 'Datei wird ' : 'Dateien werden ') + (mode === 'copy' ? 'kopiert' : 'verschoben');
  }
  function transferred(done: number, total: number, mode?: Mode) {
    const verb = mode ? t(mode === 'copy' ? 'copied' : 'moved').toLowerCase() : english ? 'transferred' : 'übertragen';
    return n(done) + (english ? ' of ' : ' von ') + files(total) + ' ' + verb;
  }
  const unreadable = (count: number) => n(count) + ' ' + t(count === 1 ? 'folderUnreadable' : 'foldersUnreadable');
  const errorCount = (count: number) => n(count) + (english ? count === 1 ? ' error' : ' errors' : ' Fehler');
  const errorText = (error: ErrorDetail) => typeof error === 'string' ? error : error[language];
  return {language,locale,t,n,files,skipped,action,working,transferred,unreadable,errorCount,errorText,
    time:(timestamp: number) => times.format(timestamp),percent:(value: number) => percentages.format(value / 100)};
}
export type Labels = ReturnType<typeof translations>;
