const { app, BrowserWindow, dialog, ipcMain, screen } = require('electron');
const path = require('node:path');
const { scan } = require('./scan');
const { registerTransfer, isImportActive } = require('./transfer');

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
    dialog.showMessageBox(win, {
      type: 'info',
      message: 'Ein Import läuft.',
      detail: 'Du kannst den Import im Fenster abbrechen oder warten, bis die Übertragung abgeschlossen ist.',
      buttons: ['Zurück zum Import'],
    }).finally(() => { closeNoticeOpen = false; });
  });
  if (process.env.NODE_ENV === 'development') {
    win.loadURL('http://localhost:5173');
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

ipcMain.handle('dialog:openFolder', async (event) => {
  const parent = BrowserWindow.fromWebContents(event.sender);
  const result = await dialog.showOpenDialog(parent, { properties: ['openDirectory'] });
  return result.canceled ? null : result.filePaths[0];
});
ipcMain.handle('scan', (_event, options) => scan(options));
registerTransfer(ipcMain);

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
