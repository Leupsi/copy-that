const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  setLanguage: (language) => ipcRenderer.send('set-language', language),
  openFolder: () => ipcRenderer.invoke('dialog:openFolder'),
  scan: (opts) => ipcRenderer.invoke('scan', opts),
  import: (opts) => ipcRenderer.invoke('import', opts),
  cancelImport: () => ipcRenderer.invoke('cancel-import'),
  onProgress: (callback) => {
    const listener = (_event, progress) => callback(progress);
    ipcRenderer.on('import-progress', listener);
    return () => ipcRenderer.removeListener('import-progress', listener);
  },
  platform: process.platform,
});
