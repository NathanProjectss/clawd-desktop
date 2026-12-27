// Pulls Clawd's sprite animations out of your installed Claude desktop app into sprites.json.
// The art is Anthropic's, so it's read from your own install rather than shipped with this project.
// Usage: node extract-sprites.js [--if-changed] [--out <folder>] [path to Claude's app.asar]
//   --if-changed: do nothing if the app hasn't changed since the last run (Clawd runs this on every start).
const fs = require('fs'), path = require('path'), vm = require('vm');
process.noAsar = true; // under Electron's Node (Clawd runs it that way), read app.asar as a plain file, not as a folder

function findAsar() {
  if (process.platform === 'linux') {
    // Anthropic's .deb (beta) installs under /usr/lib/claude-desktop; ask the package manager (dpkg, or pacman for the
    // Arch AUR package) in case a package put it elsewhere.
    const tries = ['/usr/lib/claude-desktop/resources/app.asar', '/usr/lib/claude-desktop/app.asar', '/opt/Claude/resources/app.asar'];
    for (const [cmd, ...args] of [['dpkg', '-L', 'claude-desktop'], ['pacman', '-Qlq', 'claude-desktop']])
      try { tries.push(...require('child_process').execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(l => l.endsWith('/app.asar'))); } catch {}
    const hit = tries.find(p => fs.existsSync(p));
    if (hit) return hit;
    throw new Error("Can't find the Claude desktop app. Pass the path to its app.asar, or copy sprites.json from another computer.");
  }
  // Store install: WindowsApps can't be listed, so ask Windows where the package lives.
  try {
    const loc = require('child_process').execFileSync('powershell', ['-NoProfile', '-Command',
      "(Get-AppxPackage -Name 'Claude' | Select -First 1).InstallLocation"], { encoding: 'utf8' }).trim();
    if (loc && fs.existsSync(path.join(loc, 'app/resources/app.asar'))) return path.join(loc, 'app/resources/app.asar');
  } catch {}
  for (const r of [path.join(process.env.LOCALAPPDATA || '', 'AnthropicClaude')]) { // classic installer

    let dirs = []; try { dirs = fs.readdirSync(r).filter(d => /^(Claude_|app-)/.test(d)).sort().reverse(); } catch {}
    for (const d of dirs) for (const p of [path.join(r, d, 'app/resources/app.asar'), path.join(r, d, 'resources/app.asar')])
      if (fs.existsSync(p)) return p;
  }
  throw new Error("Can't find the Claude desktop app. Pass the path to its app.asar.");
}

// asar layout: 8-byte pickle with the header size, then a pickle holding the JSON file index, then file data.
function readFromAsar(file, test) {
  const fd = fs.openSync(file, 'r'), h = Buffer.alloc(16);
  fs.readSync(fd, h, 0, 16, 0);
  const json = Buffer.alloc(h.readUInt32LE(12)); fs.readSync(fd, json, 0, json.length, 16);
  const base = 8 + h.readUInt32LE(4), hits = [];
  (function walk(node, p) {
    for (const [k, v] of Object.entries(node.files || {}))
      v.files ? walk(v, p + '/' + k) : test(p + '/' + k) && !v.unpacked && hits.push(v);
  })(JSON.parse(json), '');
  return hits.map(v => { const b = Buffer.alloc(v.size); fs.readSync(fd, b, 0, v.size, base + Number(v.offset)); return b.toString('utf8'); });
}

const args = process.argv.slice(2), ifChanged = args.includes('--if-changed');
const outAt = args.indexOf('--out'), outDir = outAt >= 0 ? args[outAt + 1] : __dirname; // the installed app keeps them in its data folder
const asar = args.find((a, i) => !a.startsWith('--') && i !== outAt + 1) || findAsar();
const sourceFile = path.join(outDir, 'sprites-source.json'), spritesFile = path.join(outDir, 'sprites.json');
const st = fs.statSync(asar), source = JSON.stringify({ asar, size: st.size, mtimeMs: st.mtimeMs });
if (ifChanged && fs.existsSync(spritesFile) && fs.existsSync(sourceFile) && fs.readFileSync(sourceFile, 'utf8') === source) {
  console.log('Sprites are up to date.'); process.exit(0);
}
const src = readFromAsar(asar, p => /clawdQuestEngine.*\.js$/.test(p)).find(s => s.includes('standMatch'));
if (!src) throw new Error('No Clawd sprite table in ' + asar + ' (the app may have changed).');
// The table is a plain object literal ending right before its decoder function.
const end = src.indexOf('function', src.indexOf('standMatch'));
const start = src.lastIndexOf('={BreakDancing:', end);
if (start < 0 || end < 0) throw new Error('Sprite table format changed.');
const literal = src.slice(start + 1, src.lastIndexOf('}', end) + 1);
const table = vm.runInNewContext('(' + literal + ')', Object.create(null), { timeout: 1000 }); // sandboxed: data only

// Decode to plain frames: each frame is a string of palette indexes (base36), '.' = transparent.
const out = {};
for (const [name, t] of Object.entries(table)) {
  const px = [...t.base], frames = [px.join('')];
  for (const d of t.deltas) {
    if (d) for (const c of d.split(',')) px[parseInt(c.slice(0, -1), 36)] = c.at(-1);
    frames.push(px.join(''));
  }
  const a = t.a0 && t.a0[2] > 0 ? t.a0 : [0, 0, t.w, t.h];
  out[name] = { w: t.w, h: t.h, fps: t.fps, palette: t.palette, ax: a[0] + a[2] / 2, ay: a[1] + a[3], frames };
}
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(spritesFile, JSON.stringify(out));
fs.writeFileSync(sourceFile, source);
console.log(`Saved ${Object.keys(out).length} Clawd animations to ${spritesFile} from ${asar}`);
