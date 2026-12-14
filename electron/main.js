const { app, BrowserWindow, dialog, ipcMain, screen, Menu } = require('electron');
const path = require('node:path');
const { scan } = require('./scan');
const { registerTransfer, isImportActive } = require('./transfer');
const { setLanguage, getLanguage, localizedHandler } = require('./language');

function updateMenu(language) {
  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null);
    return;
  }
  const de = language === 'de';
  const roles = (items) => items.map(([role, en, german]) => ({ role, label: de ? german : en }));
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Copy That', submenu: roles([['about', 'About Copy That', 'Über Copy That'], ['hide', 'Hide Copy That', 'Copy That ausblenden'], ['quit', 'Quit Copy That', 'Copy That beenden']]) },
    { label: de ? 'Bearbeiten' : 'Edit', submenu: roles([['undo', 'Undo', 'Widerrufen'], ['redo', 'Redo', 'Wiederholen'], ['cut', 'Cut', 'Ausschneiden'], ['copy', 'Copy', 'Kopieren'], ['paste', 'Paste', 'Einsetzen'], ['selectAll', 'Select All', 'Alles auswählen']]) },
    { label: de ? 'Darstellung' : 'View', submenu: roles([['resetZoom', 'Actual Size', 'Originalgröße'], ['zoomIn', 'Zoom In', 'Vergrößern'], ['zoomOut', 'Zoom Out', 'Verkleinern'], ['togglefullscreen', 'Toggle Full Screen', 'Vollbild umschalten']]) },
    { label: de ? 'Fenster' : 'Window', submenu: roles([['minimize', 'Minimize', 'Minimieren'], ['close', 'Close', 'Schließen']]) },
  ]));
}

function createWindow() {
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const area = display.workArea;
  const width = Math.min(1100, area.width);
  const height = Math.min(760, area.height);
  const win = new BrowserWindow({
    title: 'Copy That',
    x: area.x + Math.floor((area.width - width) / 2),
    y: area.y + Math.floor((area.height - height) / 2),
    width,
    height,
    minWidth: Math.min(640, width),
    minHeight: Math.min(450, height),
    autoHideMenuBar: true,
    backgroundColor: '#111519',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  let closeNoticeOpen = false;
  win.on('close', (event) => {
    if (!isImportActive(win.webContents)) return;
    event.preventDefault();
    if (closeNoticeOpen) return;
    closeNoticeOpen = true;
    const de = getLanguage(win.webContents) === 'de';
    dialog.showMessageBox(win, {
      type: 'info',
      message: de ? 'Ein Import läuft.' : 'An import is in progress.',
      detail: de ? 'Du kannst den Import im Fenster abbrechen oder warten, bis die Übertragung abgeschlossen ist.' : 'Cancel the import in the window or wait until the transfer finishes.',
      buttons: [de ? 'Zurück zum Import' : 'Back to import'],
    }).finally(() => { closeNoticeOpen = false; });
  });
  if (process.env.NODE_ENV === 'development') {
    win.loadURL('http://localhost:5173');
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

ipcMain.on('set-language', ({ sender }, language) => {
  setLanguage(sender, language);
  if (process.platform === 'darwin') updateMenu(getLanguage(sender));
});
ipcMain.handle('dialog:openFolder', localizedHandler(async (event) => {
  const parent = BrowserWindow.fromWebContents(event.sender);
  const de = getLanguage(event.sender) === 'de';
  const result = await dialog.showOpenDialog(parent, {
    title: de ? 'Ordner auswählen' : 'Choose a folder',
    buttonLabel: de ? 'Auswählen' : 'Choose folder',
    properties: ['openDirectory'],
  });
  return result.canceled ? null : result.filePaths[0];
}));
ipcMain.handle('scan', localizedHandler(({ sender }, options) => scan(options, getLanguage(sender))));
registerTransfer(ipcMain);

app.whenReady().then(() => {
  updateMenu('en');
  createWindow();
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
