const { app, BrowserWindow, shell } = require("electron");
const path = require("node:path");

function createWindow() {
  const win = new BrowserWindow({
    width: 1500,
    height: 940,
    minWidth: 1050,
    minHeight: 700,
    backgroundColor: "#090b12",
    title: "Estudio de Grabaciones Doble N Records",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  const packagedPage = path.join(process.resourcesPath, "web", "index.html");
  const devPage = path.resolve(__dirname, "../../index.html");
  win.loadFile(app.isPackaged ? packagedPage : devPage);
  win.webContents.on("dom-ready", () => {
    win.webContents.executeJavaScript("document.documentElement.classList.add(\u0027niq-desktop-app\u0027)").catch(() => {});
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https:")) shell.openExternal(url);
    return { action: "deny" };
  });
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
