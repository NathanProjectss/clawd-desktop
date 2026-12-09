// Clawd desktop pet: transparent always-on-top window and a local bridge on 127.0.0.1:3939 for
//  - Claude Code hook events (hook.js), which Clawd narrates;
//  - the chat channel (channel.js), which links Clawd to a live Claude Code terminal session started with claude-clawd.
const { app, BrowserWindow, ipcMain, Menu, screen } = require('electron');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const PORT = 3939;
if (!app.requestSingleInstanceLock()) app.exit(); // one Clawd at a time (the bridge port is shared)
let win;
const channels = []; // open streams from linked terminal sessions: { res, cwd }; the newest one gets the chat
let pending = null;  // { resolve, cwd } while waiting for Claude's answer
let swallowStop = null; // cwd whose next Stop belongs to our chat (its answer is shown instead of "Done!")
let settingsWin = null;
let lastCwd = null; // folder of the last Claude Code session seen by the hooks; "Run claude-clawd" opens there
// Settings from the configuration window, kept in %APPDATA%/clawd-desktop/config.json.
const CONFIG = path.join(app.getPath('userData'), 'config.json');
const config = { size: 220, onTop: true, narrate: true, lang: 'en' };
const TEXT = {
  en: { noAnswer: '(Claude finished without answering.)', closed: 'The Claude Code session closed.', stopped: 'Stopped waiting.',
        notLinked: 'No Claude Code session is linked. In your project folder, start Claude with: claude-clawd',
        talking: d => `Talking to Claude Code in ${d}`, runClawd: 'Run claude-clawd (link a terminal)',
        stopWaiting: 'Stop waiting for an answer', settings: 'Settings…', quit: 'Put Clawd to sleep (quit)', settingsTitle: 'Clawd settings' },
  es: { noAnswer: '(Claude terminó sin responder.)', closed: 'La sesión de Claude Code se cerró.', stopped: 'Dejé de esperar.',
        notLinked: 'No hay ninguna sesión de Claude Code conectada. En la carpeta de tu proyecto, inicia Claude con: claude-clawd',
        talking: d => `Hablando con Claude Code en ${d}`, runClawd: 'Ejecutar claude-clawd (conectar una terminal)',
        stopWaiting: 'Dejar de esperar la respuesta', settings: 'Configuración…', quit: 'Dormir a Clawd (salir)', settingsTitle: 'Configuración de Clawd' },
};
const t = () => TEXT[config.lang] || TEXT.en;
try { Object.assign(config, JSON.parse(fs.readFileSync(CONFIG, 'utf8'))); } catch {}
// In development Electron runs as electron.exe + this folder, so the login item needs both.
const loginItem = { path: process.execPath, args: [app.getAppPath()] };

app.whenReady().then(() => {
  const { workArea: a } = screen.getPrimaryDisplay();
  win = new BrowserWindow({
    width: 320, height: 400, x: a.x + a.width - 340, y: a.y + a.height - 400,
    transparent: true, frame: false, resizable: false, skipTaskbar: true, hasShadow: false,
    // nodeIntegration is fine here: the page is our own local file and all text is shown via textContent
    webPreferences: { nodeIntegration: true, contextIsolation: false },
  });
  win.setAlwaysOnTop(config.onTop, 'screen-saver');
  win.setIgnoreMouseEvents(true, { forward: true }); // renderer turns clicks back on over Clawd/bubble/input
  win.loadFile('clawd.html');

  http.createServer((req, res) => {
    // Hooks and the channel never send an Origin header; browsers always do, so web pages can't use the bridge.
    if (req.headers.origin) { res.writeHead(403); return res.end(); }
    if (req.method === 'GET' && req.url === '/channel') return openChannel(req, res);
    if (req.method !== 'POST' || !['/event', '/reply'].includes(req.url)) { res.writeHead(404); return res.end(); }
    let body = '';
    req.on('data', c => { body += c; if (body.length > 5e6) req.destroy(); });
    req.on('end', () => {
      let msg; try { msg = JSON.parse(body); } catch { res.writeHead(400); return res.end(); }
      res.end();
      if (req.url === '/reply') { if (msg.cwd) swallowStop = msg.cwd; return answer({ text: String(msg.text ?? '') }); }
      if (msg.hook_event_name === 'Stop' && swallowStop && msg.cwd === swallowStop) {
        swallowStop = null;
        // Claude finished without using the reply tool: show its last message instead.
        if (pending) answer({ text: msg.last_assistant_message || t().noAnswer });
        return; // otherwise its answer is already in the bubble; don't cover it with "Done!"
      }
      if (typeof msg.cwd === 'string') lastCwd = msg.cwd;
      win.webContents.send('event', msg);
    });
  }).on('error', e => console.error(`Clawd bridge can't listen on ${PORT}:`, e.message))
    .listen(PORT, '127.0.0.1');
});

function openChannel(req, res) {
  const ch = { res, cwd: decodeURIComponent(req.headers['x-cwd'] || '') };
  res.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
  channels.push(ch);
  const keepAlive = setInterval(() => res.write('\n'), 30000);
  win.webContents.send('linked', ch.cwd);
  res.on('close', () => {
    clearInterval(keepAlive);
    channels.splice(channels.indexOf(ch), 1);
    if (pending?.cwd === ch.cwd && !channels.some(c => c.cwd === ch.cwd)) answer({ error: t().closed });
  });
}

function answer(r) {
  if (!pending) return r.text && win.webContents.send('said', r.text); // Claude spoke up on its own
  pending.resolve(r); pending = null;
}

ipcMain.handle('ask', (_, text) => new Promise(resolve => {
  const ch = channels.at(-1);
  if (!ch) return resolve({ error: t().notLinked });
  pending = { resolve, cwd: ch.cwd }; swallowStop = ch.cwd;
  ch.res.write(JSON.stringify({ text }) + '\n');
}));

ipcMain.handle('config:get', () => ({ ...config, startup: app.getLoginItemSettings(loginItem).openAtLogin }));
ipcMain.handle('config:set', (_, key, value) => {
  if (key === 'startup') return app.setLoginItemSettings({ ...loginItem, openAtLogin: !!value });
  if (!(key in config) || typeof value !== typeof config[key]) return;
  if (key === 'lang' && !(value in TEXT)) return;
  config[key] = value;
  fs.mkdirSync(path.dirname(CONFIG), { recursive: true });
  fs.writeFileSync(CONFIG, JSON.stringify(config, null, 2));
  if (key === 'onTop') win.setAlwaysOnTop(value, 'screen-saver');
  if (key === 'lang') settingsWin?.setTitle(t().settingsTitle);
  win.webContents.send('config', config);
});
function runClaudeClawd() {
  const cwd = lastCwd && fs.existsSync(lastCwd) ? lastCwd : os.homedir();
  // "start" opens a new console window (Windows Terminal if it's the default), running claude-clawd in that folder.
  spawn('cmd.exe', ['/c start "Claude + Clawd" cmd /k claude-clawd'], { cwd, windowsVerbatimArguments: true, detached: true, stdio: 'ignore' }).unref();
}
function openSettings() {
  if (settingsWin) return settingsWin.focus();
  settingsWin = new BrowserWindow({ width: 340, height: 345, title: t().settingsTitle, resizable: false, autoHideMenuBar: true,
    backgroundColor: '#1e1e1c', webPreferences: { nodeIntegration: true, contextIsolation: false } });
  settingsWin.loadFile('settings.html');
  settingsWin.on('closed', () => { settingsWin = null; });
}

ipcMain.on('through', (_, v) => win.setIgnoreMouseEvents(v, { forward: true }));
ipcMain.on('move', (_, dx, dy) => { const [x, y] = win.getPosition(); win.setPosition(x + dx, y + dy); });
ipcMain.on('menu', () => Menu.buildFromTemplate([
  channels.length ? { label: t().talking(channels.at(-1).cwd), enabled: false } : { label: t().runClawd, click: runClaudeClawd },
  { label: t().stopWaiting, enabled: !!pending, click: () => answer({ error: t().stopped }) },
  { type: 'separator' },
  { label: t().settings, click: openSettings },
  { label: t().quit, click: () => app.quit() },
]).popup());
