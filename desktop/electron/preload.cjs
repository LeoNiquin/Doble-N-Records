const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("niqVst", Object.freeze({
  scan: (folderPath) => ipcRenderer.invoke("niq-vst3:scan", folderPath),
  chooseFolder: () => ipcRenderer.invoke("niq-vst3:choose-folder"),
  test: (plugin) => ipcRenderer.invoke("niq-vst3:test", plugin),
  process: (plugin, audio) => ipcRenderer.invoke("niq-vst3:process", { plugin, audio })
}));
contextBridge.exposeInMainWorld("niqWindow", Object.freeze({
  minimize: () => ipcRenderer.invoke("niq-window:minimize"),
  toggleMaximize: () => ipcRenderer.invoke("niq-window:toggle-maximize"),
  close: () => ipcRenderer.invoke("niq-window:close")
}));
