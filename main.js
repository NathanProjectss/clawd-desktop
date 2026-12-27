// Clawd desktop pet: transparent always-on-top window, a tray icon, and a local bridge on 127.0.0.1:3939 for
//  - Claude Code hook events (hook.js), which Clawd narrates;
//  - permission questions (approve.js), which Clawd shows with Allow / Deny buttons;
//  - the chat channel (channel.js), which links Clawd to a live Claude Code terminal session started with claude-clawd.
const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, screen, net, shell } = require('electron');
const LINUX = process.platform === 'linux';
if (LINUX) app.commandLine.appendSwitch('enable-transparent-visuals'); // see-through window (needs a compositing desktop)
const { promisify } = require('util'), execFile = promisify(require('child_process').execFile);
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const { onScreen, newerVersion } = require('./lib');
const discord = require('./discord');
const DISCORD_APP = '1580325045312692306'; // Application ID of the "Clawd" app on discord.com/developers; its name is what Discord shows
const { install } = require('./install-hooks');
const PORT = 3939;
const PERMISSION_MS = 22000; // how long Clawd waits for your click before Claude asks in the terminal
// Installed with the setup program: hook scripts are unpacked next to the app archive (Claude Code runs them with node),
// and sprites / chat config go to %APPDATA%\clawd-desktop because the install folder isn't ours to write. From source: this folder.
const CODE = __dirname.replace(/app\.asar$/, 'app.asar.unpacked');
const DATA = app.isPackaged ? app.getPath('userData') : __dirname;
// The uninstaller runs Clawd.exe --uninstall-hooks to take Clawd's hooks out of Claude Code's settings.
if (process.argv.includes('--uninstall-hooks')) { try { install({ uninstall: true, codeDir: CODE, dataDir: DATA }); } catch {} app.exit(0); }
else if (!app.requestSingleInstanceLock()) app.exit(); // one Clawd at a time (the bridge port is shared)
let win, tray, settingsWin = null;
const channels = []; // open streams from linked terminal sessions: { res, cwd }; the newest one gets the chat
let pending = null;  // { resolve, cwd } while waiting for Claude's answer
let swallowStop = null; // cwd whose next Stop belongs to our chat (its answer is shown instead of "Done!")
let chosen = null; // the linked terminal picked in the menu; otherwise the newest one gets the chat
const target = () => channels.includes(chosen) ? chosen : channels.at(-1);
let lastCwd = null; // folder of the last Claude Code session seen by the hooks; "Run claude-clawd" opens there
const permissions = new Map(); // id -> the waiting approve.js request
let permissionSeq = 0;
// Settings from the configuration window, kept in %APPDATA%/clawd-desktop/config.json.
const CONFIG = path.join(app.getPath('userData'), 'config.json');
const config = { size: 220, onTop: true, narrate: true, approvals: true, discord: true, lang: 'en', pos: null }; // pos: where Clawd was dragged last
const TEXT = {
  en: { noAnswer: '(Claude finished without answering.)', closed: 'The Claude Code session closed.', stopped: 'Stopped waiting.',
        notLinked: 'No Claude Code session is linked. In your project folder, start Claude with: claude-clawd',
        talking: d => `Talking to Claude Code in ${d}`, runClawd: 'Run claude-clawd (link a terminal)',
        stopWaiting: 'Stop waiting for an answer', talkTo: 'Talk to which terminal?', history: 'Chat history',
        show: 'Show Clawd', corner: 'Move Clawd back to the corner',
        settings: 'Settings…', quit: 'Put Clawd to sleep (quit)', settingsTitle: 'Clawd settings', withClaude: 'with Claude Code', getClawd: 'Get Clawd',
        usageFailed: 'Couldn\'t get your usage. Is Claude Code installed and signed in?',
        moods: { idle: 'Hanging out', working: 'Working', reading: 'Reading code', searching: 'Searching', helper: 'Sending a helper',
                 thinking: 'Thinking', coding: 'Coding', waiting: 'Waiting for you', happy: 'Done!', sad: 'Hit an error',
                 dizzy: 'Dizzy from errors', facepalm: 'Permission denied', tests: 'Tests passed!', sleeping: 'Sleeping', party: 'Celebrating' } },
  es: { noAnswer: '(Claude terminó sin responder.)', closed: 'La sesión de Claude Code se cerró.', stopped: 'Dejé de esperar.',
        notLinked: 'No hay ninguna sesión de Claude Code conectada. En la carpeta de tu proyecto, inicia Claude con: claude-clawd',
        talking: d => `Hablando con Claude Code en ${d}`, runClawd: 'Ejecutar claude-clawd (conectar una terminal)',
        stopWaiting: 'Dejar de esperar la respuesta', talkTo: '¿Con qué terminal hablar?', history: 'Historial del chat',
        show: 'Mostrar a Clawd', corner: 'Devolver a Clawd a la esquina',
        settings: 'Configuración…', quit: 'Dormir a Clawd (salir)', settingsTitle: 'Configuración de Clawd', withClaude: 'con Claude Code', getClawd: 'Consigue a Clawd',
        usageFailed: 'No pude obtener tu uso. ¿Claude Code está instalado y con sesión iniciada?',
        moods: { idle: 'Pasando el rato', working: 'Trabajando', reading: 'Leyendo código', searching: 'Buscando', helper: 'Enviando un ayudante',
                 thinking: 'Pensando', coding: 'Programando', waiting: 'Esperándote', happy: '¡Listo!', sad: 'Encontró un error',
                 dizzy: 'Mareado de errores', facepalm: 'Permiso denegado', tests: '¡Pasaron las pruebas!', sleeping: 'Durmiendo', party: 'Celebrando' } },
};
const t = () => TEXT[config.lang] || TEXT.en;
try { Object.assign(config, JSON.parse(fs.readFileSync(CONFIG, 'utf8'))); } catch {}
// From source Electron runs as electron.exe + this folder, so the login item needs both; installed, Clawd.exe is enough.
const loginItem = app.isPackaged ? { path: process.execPath } : { path: process.execPath, args: [app.getAppPath()] };
// Linux has no login items in Electron: an autostart entry does the same job.
const AUTOSTART = path.join(os.homedir(), '.config', 'autostart', 'clawd.desktop');
const startupOn = () => LINUX ? fs.existsSync(AUTOSTART) : app.getLoginItemSettings(loginItem).openAtLogin;
function setStartup(on) {
  if (!LINUX) return app.setLoginItemSettings({ ...loginItem, openAtLogin: on });
  if (!on) return fs.rmSync(AUTOSTART, { force: true });
  const exec = [process.env.APPIMAGE || loginItem.path, ...(loginItem.args || [])].map(a => `"${a}"`).join(' ');
  fs.mkdirSync(path.dirname(AUTOSTART), { recursive: true });
  fs.writeFileSync(AUTOSTART, `[Desktop Entry]\nType=Application\nName=Clawd\nComment=Your Claude Code desktop pet\nExec=${exec}\nX-GNOME-Autostart-enabled=true\n`);
}
// The window reaches LEFT px further left than Clawd's own 320px, as room for the mini Clawds (one per running agent).
// config.pos and corner() are where Clawd's 320px part goes, so his spot on screen doesn't change.
const LEFT = 160;
const corner = () => { const { workArea: a } = screen.getPrimaryDisplay(); return [a.x + a.width - 340, a.y + a.height - 400]; };

app.whenReady().then(() => {
  // Back where it was dragged last, unless that spot is no longer on any screen.
  const [x, y] = onScreen(config.pos, screen.getAllDisplays().map(d => d.workArea)) ? config.pos : corner();
  win = new BrowserWindow({
    width: 320 + LEFT, height: 400, x: x - LEFT, y,
    transparent: true, frame: false, resizable: false, skipTaskbar: true, hasShadow: false,
    // nodeIntegration is fine here: the page is our own local file and all text is shown via textContent
    webPreferences: { nodeIntegration: true, contextIsolation: false },
  });
  win.setAlwaysOnTop(config.onTop, 'screen-saver');
  win.setIgnoreMouseEvents(true, { forward: true }); // renderer turns clicks back on over Clawd/bubble/input
  win.loadFile('clawd.html');
  // A click-through window on Linux gets no mouse moves, so the page can't tell when the pointer reaches Clawd.
  // Tell it where the pointer is instead; it answers with 'through' like on Windows.
  if (LINUX) { let last = '';
    setInterval(() => { const p = screen.getCursorScreenPoint(), b = win.getBounds();
      const inside = p.x >= b.x && p.y >= b.y && p.x < b.x + b.width && p.y < b.y + b.height;
      const at = inside ? [p.x - b.x, p.y - b.y] : [-1, -1];
      if (String(at) !== last) { last = String(at); win.webContents.send('cursor', ...at); } }, 50); }
  updateSprites();
  // Every start (installed or from source) points Claude Code at this copy; only writes if something changed.
  try { install({ codeDir: CODE, dataDir: DATA }); } catch (e) { console.error('Could not add Clawd\'s hooks:', e.message); }

  http.createServer((req, res) => {
    // Hooks and the channel never send an Origin header; browsers always do, so web pages can't use the bridge.
    if (req.headers.origin) { res.writeHead(403); return res.end(); }
    if (req.method === 'GET' && req.url === '/channel') return openChannel(req, res);
    if (req.method !== 'POST' || !['/event', '/reply', '/permission'].includes(req.url)) { res.writeHead(404); return res.end(); }
    let body = '';
    req.on('data', c => { body += c; if (body.length > 5e6) req.destroy(); });
    req.on('end', () => {
      let msg; try { msg = JSON.parse(body); } catch { res.writeHead(400); return res.end(); }
      if (req.url === '/permission') return askPermission(msg, res);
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

// Permission questions: approve.js waits on this request until you click Allow / Deny in Clawd, or until it times out.
// An answer only ever goes back to the request that asked, so a fake request can't approve anything for Claude.
function askPermission(msg, res) {
  if (!config.approvals) return res.end('{}');
  const id = ++permissionSeq;
  permissions.set(id, res);
  const timer = setTimeout(() => settlePermission(id, null), PERMISSION_MS);
  res.on('close', () => { clearTimeout(timer); if (permissions.delete(id)) win.webContents.send('permission-done', id); });
  win.webContents.send('permission', { id, ms: PERMISSION_MS, tool_name: msg.tool_name, tool_input: msg.tool_input,
    cwd: msg.cwd, session_id: msg.session_id, clawd_pid: msg.clawd_pid });
}
function settlePermission(id, behavior) {
  const res = permissions.get(id);
  if (!res) return;
  permissions.delete(id);
  res.end(JSON.stringify({ behavior }));
  win.webContents.send('permission-done', id);
}
ipcMain.on('permission-answer', (_, id, behavior) => settlePermission(id, ['allow', 'deny'].includes(behavior) ? behavior : null));

// Re-extract the sprites when the Claude desktop app has updated (or on first run). Runs extract-sprites.js with Electron's own Node.
function updateSprites() {
  let out = '';
  const p = spawn(process.execPath, [path.join(CODE, 'extract-sprites.js'), '--if-changed', '--out', DATA],
    { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, windowsHide: true });
  p.stdout.on('data', d => out += d);
  p.on('close', code => {
    if (code === 0 && out.includes('Saved')) win.reload();            // new sprites: start over with them
    else if (code !== 0) win.webContents.send('sprites-missing');      // no Claude app found; matters only without sprites.json
  });
}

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
  const ch = target();
  if (!ch) return resolve({ error: t().notLinked });
  pending = { resolve, cwd: ch.cwd }; swallowStop = ch.cwd;
  ch.res.write(JSON.stringify({ text }) + '\n');
}));

ipcMain.handle('config:get', () => ({ ...config, startup: startupOn(), version: app.getVersion() }));
// Updates. Installed: download the newest installer from GitHub Releases and run it (it replaces this copy and starts
// Clawd again; hooks and settings are kept). Linux AppImage: swap in the new AppImage and restart; Linux .deb: open the
// release page to install it by hand (it needs your password). From source: git pull + npm install, then restart.
const REPO = 'NathanProjectss/clawd-desktop';
let download = null;
const git = (...args) => execFile('git', args, { cwd: __dirname, windowsHide: true });
ipcMain.handle('update:check', async () => {
  if (!app.isPackaged) {
    await git('fetch', '-q');
    const behind = Number((await git('rev-list', '--count', 'HEAD..@{u}')).stdout);
    return { newer: behind > 0, behind };
  }
  const r = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { 'User-Agent': 'clawd-desktop' } });
  if (!r.ok) throw new Error(`GitHub: ${r.status}`);
  const rel = await r.json(), latest = rel.tag_name.replace(/^v/, '');
  const asset = LINUX ? /^Clawd-[\d.]+\.AppImage$/ : /^Clawd-Setup-[\d.]+\.exe$/;
  download = rel.assets.find(a => asset.test(a.name))?.browser_download_url;
  return { newer: !!download && newerVersion(latest, app.getVersion()), latest };
});
ipcMain.handle('update:install', async () => {
  if (!app.isPackaged) {
    await git('pull', '--ff-only', '-q');
    await promisify(require('child_process').exec)('npm install --no-audit --no-fund', { cwd: __dirname, windowsHide: true });
    app.relaunch(); return app.exit(0);
  }
  if (LINUX && !process.env.APPIMAGE) { shell.openExternal(`https://github.com/${REPO}/releases/latest`); return 'opened'; }
  if (!download?.startsWith(`https://github.com/${REPO}/releases/download/`)) throw new Error('no installer found');
  const r = await net.fetch(download);
  if (!r.ok) throw new Error(`download: ${r.status}`);
  const data = Buffer.from(await r.arrayBuffer());
  if (LINUX) { // the running AppImage stays mounted, so its file can be replaced underneath it
    const next = process.env.APPIMAGE + '.new';
    fs.writeFileSync(next, data, { mode: 0o755 }); fs.renameSync(next, process.env.APPIMAGE);
    app.relaunch({ execPath: process.env.APPIMAGE }); return app.exit(0);
  }
  const file = path.join(os.tmpdir(), path.basename(new URL(download).pathname));
  fs.writeFileSync(file, data);
  spawn(file, [], { detached: true, stdio: 'ignore' }).unref();
  app.quit(); // the installer can't replace Clawd while he's running
});
ipcMain.handle('config:set', (_, key, value) => {
  if (key === 'startup') return setStartup(!!value);
  if (key === 'pos' || !(key in config) || typeof value !== typeof config[key]) return;
  if (key === 'lang' && !(value in TEXT)) return;
  config[key] = value;
  save();
  if (key === 'onTop') win.setAlwaysOnTop(value, 'screen-saver');
  if (key === 'lang') settingsWin?.setTitle(t().settingsTitle);
  if (key === 'lang' || key === 'discord') updatePresence();
  win.webContents.send('config', config);
});
function save() {
  fs.mkdirSync(path.dirname(CONFIG), { recursive: true });
  fs.writeFileSync(CONFIG, JSON.stringify(config, null, 2));
}
// Bring a Claude Code session's terminal to the front. The hook's parent shares the session's console; with Windows
// Terminal that console's window is a hidden stand-in whose root owner is the real terminal window.
function focusTerminal(pid) {
  // shortcut: Windows only; on Linux there's no common way to raise another app's window, so the bubble click does nothing.
  if (process.platform !== 'win32' || !Number.isInteger(pid) || pid <= 0) return;
  // shortcut: brings up the right window but doesn't switch Windows Terminal tabs.
  const ps = `Add-Type -Name W -Namespace C -MemberDefinition '
    [DllImport("kernel32.dll")] public static extern bool FreeConsole();
    [DllImport("kernel32.dll")] public static extern bool AttachConsole(uint p);
    [DllImport("kernel32.dll")] public static extern IntPtr GetConsoleWindow();
    [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint f);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);'
  [C.W]::FreeConsole() | Out-Null
  if ([C.W]::AttachConsole(${pid})) {
    $h = [C.W]::GetAncestor([C.W]::GetConsoleWindow(), 3)
    if ($h -ne [IntPtr]::Zero) { if ([C.W]::IsIconic($h)) { [C.W]::ShowWindow($h, 9) | Out-Null }; # Windows only lets the app with the latest input take the foreground; a bare Alt tap counts as that input.
      [C.W]::keybd_event(0x12, 0, 0, [UIntPtr]::Zero); [C.W]::keybd_event(0x12, 0, 2, [UIntPtr]::Zero)
      [C.W]::SetForegroundWindow($h) | Out-Null }
  }`;
  spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')],
    { stdio: 'ignore', windowsHide: true });
}
function runClaudeClawd() {
  const cwd = lastCwd && fs.existsSync(lastCwd) ? lastCwd : os.homedir();
  if (LINUX) { // the first terminal app that's installed, running claude-clawd and then staying open
    const run = ['sh', '-c', `"$HOME/.local/bin/claude-clawd"; exec "\${SHELL:-sh}"`];
    const terminals = [['x-terminal-emulator', '-e'], ['gnome-terminal', '--'], ['konsole', '-e'], ['xfce4-terminal', '-x'],
      ['kitty'], ['alacritty', '-e'], ['wezterm', 'start', '--'], ['xterm', '-e']];
    (function next(i) { if (i >= terminals.length) return;
      const [cmd, ...flag] = terminals[i];
      spawn(cmd, [...flag, ...run], { cwd, detached: true, stdio: 'ignore' }).on('error', () => next(i + 1)).unref(); })(0);
    return;
  }
  // "start" opens a new console window (Windows Terminal if it's the default), running claude-clawd in that folder.
  spawn('cmd.exe', ['/c start "Claude + Clawd" cmd /k claude-clawd'], { cwd, windowsVerbatimArguments: true, detached: true, stdio: 'ignore' }).unref();
}
function openSettings() {
  if (settingsWin) return settingsWin.focus();
  settingsWin = new BrowserWindow({ width: 340, height: 530, title: t().settingsTitle, resizable: false, autoHideMenuBar: true,
    backgroundColor: '#1e1e1c', webPreferences: { nodeIntegration: true, contextIsolation: false } });
  settingsWin.loadFile('settings.html');
  settingsWin.on('closed', () => { settingsWin = null; });
}
function showClawd() { win.show(); win.moveTop(); win.setAlwaysOnTop(config.onTop, 'screen-saver'); }
function toCorner() { const [x, y] = corner(); win.setPosition(x - LEFT, y); config.pos = null; save(); showClawd(); }

// The same menu on right-click and on the tray icon; the tray's also has Show and Move back to the corner.
const menu = fromTray => Menu.buildFromTemplate([
  ...(fromTray ? [{ label: t().show, click: showClawd }, { label: t().corner, click: toCorner }, { type: 'separator' }] : []),
  channels.length ? { label: t().talking(target().cwd), enabled: false } : { label: t().runClawd, click: runClaudeClawd },
  ...(channels.length > 1 ? [{ label: t().talkTo, submenu: channels.map((c, i) =>
    ({ label: `${i + 1}. ${c.cwd}`, type: 'radio', checked: c === target(), click: () => { chosen = c; } })) }] : []),
  { label: t().history, click: () => { showClawd(); win.webContents.send('history'); } },
  { label: t().stopWaiting, enabled: !!pending, click: () => answer({ error: t().stopped }) },
  { type: 'separator' },
  { label: t().settings, click: openSettings },
  { label: t().quit, click: () => app.quit() },
]);

ipcMain.on('data-dir', e => { e.returnValue = DATA; });
ipcMain.on('through', (_, v) => win.setIgnoreMouseEvents(v, { forward: true }));
ipcMain.on('move', (_, dx, dy) => { const [x, y] = win.getPosition(); win.setPosition(x + dx, y + dy); });
ipcMain.on('moved', () => { const [x, y] = win.getPosition(); config.pos = [x + LEFT, y]; save(); });
ipcMain.on('focus', (_, pid) => focusTerminal(pid));
// Plan usage from Claude Code's own /usage (print mode answers it locally, no tokens spent). Keeps the "Current …" lines.
ipcMain.handle('usage', () => new Promise(done => {
  let out = '';
  const p = spawn('claude', ['-p', '/usage', '--output-format', 'json'], { shell: true, cwd: os.homedir(), windowsHide: true });
  p.stdout.on('data', d => out += d);
  p.on('error', () => {});
  const timer = setTimeout(() => p.kill(), 60000);
  p.on('close', () => { clearTimeout(timer);
    let lines = [];
    try { lines = JSON.parse(out).result.split('\n').filter(l => l.startsWith('Current')); } catch {}
    if (!lines.length) return done({ error: t().usageFailed });
    let text = lines.join('\n');
    if (config.lang === 'es') for (const [a, b] of [['Current session', 'Sesión actual'], ['Current week', 'Semana actual'], ['all models', 'todos los modelos'], [' used', ' usado'], ['resets', 'se reinicia']]) text = text.split(a).join(b);
    done({ text });
  });
}));
ipcMain.on('mood', (_, m) => { if (!(m in TEXT.en.moods)) return;
  if (!busy(presenceMood) && busy(m)) presenceSince = Date.now(); // the timer counts from when Claude started a task
  presenceMood = m; updatePresence(); });
// Discord status: what Clawd is doing, never file names or commands. Pictures are the README's mood pictures.
let presenceMood = 'idle', presenceSince = Date.now();
const busy = m => !['idle', 'sleeping', 'waiting'].includes(m);
function updatePresence() {
  discord.start(DISCORD_APP);
  discord.set(config.discord ? {
    details: t().moods[presenceMood], state: t().withClaude,
    timestamps: busy(presenceMood) ? { start: presenceSince } : undefined,
    buttons: [{ label: t().getClawd, url: 'https://github.com/NathanProjectss/clawd-desktop' }], // Discord hides buttons on your own profile; friends see them
    assets: { large_image: `https://raw.githubusercontent.com/NathanProjectss/clawd-desktop/main/docs/clawd-${presenceMood}.png`, large_text: 'Clawd' },
  } : null);
}
ipcMain.on('menu', () => menu(false).popup());
// The renderer draws Clawd waving and sends it over as the tray icon (the art comes from sprites.json).
ipcMain.on('tray-icon', (_, dataUrl) => {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) return;
  const image = nativeImage.createFromDataURL(dataUrl);
  if (tray) return tray.setImage(image);
  tray = new Tray(image);
  tray.setToolTip('Clawd');
  tray.on('click', showClawd);
  tray.on('right-click', () => tray.popUpContextMenu(menu(true)));
  // Linux tray icons (AppIndicator) send no clicks: they only show a menu set ahead of time, so keep it current.
  // shortcut: refreshed every 2s, so a newly linked terminal can take that long to show up there.
  if (LINUX) { tray.setContextMenu(menu(true)); setInterval(() => tray.setContextMenu(menu(true)), 2000); }
});
