const { app, BrowserWindow, shell, ipcMain } = require("electron");
const path = require("node:path");
const os = require("node:os");
const fs = require("node:fs");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { WebSocketServer } = require("ws");
const runFile = promisify(execFile);

const allowedWebOrigin = "https://leoniquin.github.io";
const approvedPlugins = new Set();

function processPath() { return app.isPackaged ? path.join(process.resourcesPath, "native", "niq-vst3-process.exe") : path.resolve(__dirname, "../build-native/Release/niq-vst3-process.exe"); }

function scannerPath() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "native", "niq-vst3-scan.exe")
    : path.resolve(__dirname, "../build-native/Release/niq-vst3-scan.exe");
}
function hostTestPath() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "native", "niq-vst3-host-test.exe")
    : path.resolve(__dirname, "../build-native/Release/niq-vst3-host-test.exe");
}

async function scanPlugins() {
  const exe = scannerPath();
  if (!fs.existsSync(exe)) return { ok: false, error: "No se encontró el escáner VST3." };
  try {
    const { stdout } = await runFile(exe, [], { windowsHide: true, timeout: 120000, maxBuffer: 16 * 1024 * 1024 });
    const rows = stdout.split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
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
    const line = stdout.split(/\r?\n/).find(value => value.trim().startsWith("{"));
    if (!line) return { ok: false, error: stderr.trim() || "El plugin no confirmó el procesamiento." };
    return JSON.parse(line);
  } catch (error) {
    return { ok: false, error: String(error.stderr || error.message || error).slice(0, 600) };
  }
}

ipcMain.handle("niq-vst3:scan", scanPlugins);
ipcMain.handle("niq-vst3:process", (_event, request) => processPlugin(request));
ipcMain.handle("niq-vst3:test", (_event, request) => testPlugin(request));


async function processPlugin(request) {
  const pluginPath = typeof request?.plugin?.path === "string" ? request.plugin.path : "";
  const classId = typeof request?.plugin?.classId === "string" ? request.plugin.classId : "";
  const raw = request?.audio;
  const audio = Buffer.isBuffer(raw) ? raw : raw instanceof ArrayBuffer ? Buffer.from(raw) : ArrayBuffer.isView(raw) ? Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength) : null;
  if (!pluginPath.toLowerCase().endsWith(".vst3") || !classId || !approvedPlugins.has(pluginPath + "|" + classId))
    return { ok:false, error:"Plugin no autorizado: vuelve a escanear los VST3." };
  if (!audio || audio.length < 44 || audio.length > 32 * 1024 * 1024)
    return { ok:false, error:"Audio WAV inválido o superior a 32 MB." };
  const exe=processPath();
  if(!fs.existsSync(exe)) return {ok:false,error:"No se encontró el motor de procesamiento VST3."};
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"niq-vst3-"));
  const input=path.join(dir,"input.wav"), output=path.join(dir,"output.wav");
  try {
    fs.writeFileSync(input,audio);
    const {stdout,stderr}=await runFile(exe,[pluginPath,classId,input,output],{windowsHide:true,timeout:180000,maxBuffer:1024*1024});
    if(!fs.existsSync(output)) return {ok:false,error:stderr.trim()||"El motor no generó audio procesado."};
    const processed=fs.readFileSync(output);
    return {ok:true,info:stdout.trim(),audio:processed.toString("base64")};
  } catch(error) {
    return {ok:false,error:String(error.stderr||error.message||error).slice(0,800)};
  } finally { try{fs.rmSync(dir,{recursive:true,force:true});}catch(_){} }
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
      else if (message.action === "process") result = await processPlugin({plugin:message.plugin,audio:Buffer.from(String(message.audio||""),"base64")});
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
  startWebBridge();
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
