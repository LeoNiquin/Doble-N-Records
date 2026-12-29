const { app, BrowserWindow, shell, ipcMain } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");\nconst { WebSocketServer } = require("ws");
const runFile = promisify(execFile);

function scannerPath() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "native", "niq-vst3-scan.exe")
    : path.resolve(__dirname, "../build-native/Release/niq-vst3-scan.exe");
}

ipcMain.handle("niq-vst3:scan", async () => {
  const exe = scannerPath();
  if (!fs.existsSync(exe)) return { ok: false, error: "No se encontró el escáner VST3 de esta instalación." };
  try {
    const { stdout } = await runFile(exe, [], { windowsHide: true, timeout: 120000, maxBuffer: 16 * 1024 * 1024 });
    const rows = stdout.split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
    return { ok: true, plugins: rows.filter(row => row.type === "plugin"), summary: rows.find(row => row.type === "scan-complete") || {} };
  } catch (error) {
    return { ok: false, error: String(error.message || error).slice(0, 500) };
  }
});

function hostTestPath() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "native", "niq-vst3-host-test.exe")
    : path.resolve(__dirname, "../build-native/Release/niq-vst3-host-test.exe");
}

ipcMain.handle("niq-vst3:test", (_event, request) => testPlugin(request));

const allowedWebOrigin = "https://leoniquin.github.io";
const approvedPlugins = new Set();

async function scanPlugins() {
  const exe = scannerPath();
  if (!fs.existsSync(exe)) return { ok: false, error: "No se encontró el escáner VST3." };
  try {
    const { stdout } = await runFile(exe, [], { windowsHide: true, timeout: 120000, maxBuffer: 16 * 1024 * 1024 });
    const rows = stdout.split(/\\r?\\n/).filter(Boolean).map(line => JSON.parse(line));
    const plugins = rows.filter(row => row.type === "plugin");
    approvedPlugins.clear();
    for (const plugin of plugins) approvedPlugins.add(plugin.path + "|" + plugin.classId);
    return { ok: true, plugins, summary: rows.find(row => row.type === "scan-complete") || {} };
  } catch (error) {
    return { ok: false, error: String(error.message || error).slice(0, 500) };
  }
}

async function testPlugin(request) {
  const exe = hostTestPath();
  const pluginPath = typeof request?.path === "string" ? request.path : "";
  const classId = typeof request?.classId === "string" ? request.classId : "";
  if (!pluginPath.toLowerCase().endsWith(".vst3") || !classId || classId.length > 128 ||
      !approvedPlugins.has(pluginPath + "|" + classId)) {
    return { ok: false, error: "Plugin no autorizado: vuelve a escanear los VST3 instalados." };
  }
  if (!fs.existsSync(exe)) return { ok: false, error: "No se encontró el motor de prueba VST3." };
  try {
    const { stdout, stderr } = await runFile(exe, [pluginPath, classId], {
      windowsHide: true, timeout: 30000, maxBuffer: 1024 * 1024
    });
    const line = stdout.split(/\\r?\\n/).find(value => value.trim().startsWith("{"));
    if (!line) return { ok: false, error: stderr.trim() || "El plugin no confirmó el procesamiento." };
    return JSON.parse(line);
  } catch (error) {
    return { ok: false, error: String(error.stderr || error.message || error).slice(0, 600) };
  }
}

function startWebBridge() {
  const server = new WebSocketServer({
    host: "127.0.0.1",
    port: 17343,
    verifyClient: ({ origin }) => origin === allowedWebOrigin
  });
  server.on("connection", socket => {
    socket.on("message", async raw => {
      let message;
      try { message = JSON.parse(raw.toString()); } catch (_) { return; }
      const id = typeof message.id === "string" ? message.id : "";
      let result;
      if (message.action === "scan") result = await scanPlugins();
      else if (message.action === "test") result = await testPlugin(message.plugin);
      else result = { ok: false, error: "Acción no reconocida." };
      if (socket.readyState === 1) socket.send(JSON.stringify({ id, ...result }));
    });
  });
  server.on("error", error => console.error("VST3 web bridge:", error.message));
  return server;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1500, height: 940, minWidth: 1050, minHeight: 700,
    backgroundColor: "#090b12", title: "Estudio de Grabaciones Doble N Records",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true, nodeIntegration: false, sandbox: true
    }
  });
  const packagedPage = path.join(process.resourcesPath, "web", "index.html");
  const devPage = path.resolve(__dirname, "../../index.html");
  win.loadFile(app.isPackaged ? packagedPage : devPage);
  win.webContents.on("dom-ready", () => {
    win.webContents.executeJavaScript("document.documentElement.classList.add('niq-desktop-app')").catch(() => {});
    try {
      const panel = fs.readFileSync(path.join(__dirname, "vst-panel.js"), "utf8");
      win.webContents.executeJavaScript(panel).catch(() => {});
    } catch (_) {}
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https:")) shell.openExternal(url);
    return { action: "deny" };
  });
}
app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
