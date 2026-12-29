const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("niqVst", Object.freeze({
  scan: () => ipcRenderer.invoke("niq-vst3:scan")
}));
