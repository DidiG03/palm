const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("palm", {
  platform: () => ipcRenderer.invoke("palm:platform"),
  perform: (action, media) => ipcRenderer.invoke("palm:perform", { action, media }),
});
