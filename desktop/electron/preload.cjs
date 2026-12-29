const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("niqVst", Object.freeze({
  scan: () => ipcRenderer.invoke("niq-vst3:scan"),\n  test: (plugin) => ipcRenderer.invoke("niq-vst3:test", plugin),
  process: (plugin, audio) => ipcRenderer.invoke("niq-vst3:process", { plugin, audio })
}));
