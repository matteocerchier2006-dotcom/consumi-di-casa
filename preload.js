const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('app', {
  load: () => ipcRenderer.invoke('load'),
  save: data => ipcRenderer.invoke('save', data),
  openFolder: () => ipcRenderer.invoke('open-folder'),
  openExcel: () => ipcRenderer.invoke('open-excel'),
  copies: () => ipcRenderer.invoke('copies'),
  restore: f => ipcRenderer.invoke('restore', f),
  importFile: () => ipcRenderer.invoke('import'),
  checkUpdate: () => ipcRenderer.invoke('check-update'),
  restart: () => ipcRenderer.invoke('restart'),
  seenVersion: () => ipcRenderer.invoke('seen-version'),
  onUpdate: cb => ipcRenderer.on('update', (e, r) => cb(r)),
  onFlush: cb => ipcRenderer.on('flush', () => ipcRenderer.send('flush-data', cb()))
});
