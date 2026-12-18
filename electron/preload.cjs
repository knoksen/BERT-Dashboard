const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electron', {
  ai: {
    status: () => ipcRenderer.invoke('bert-ai:status'),
    refresh: () => ipcRenderer.invoke('bert-ai:refresh'),
    configure: input => ipcRenderer.invoke('bert-ai:configure', input),
    generate: input => ipcRenderer.invoke('bert-ai:generate', input),
    image: input => ipcRenderer.invoke('bert-ai:image', input)
  },
  platform: process.platform,
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron
  }
});
