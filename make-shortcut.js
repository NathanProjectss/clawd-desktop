// Creates clawd.ico + clawd.png (Clawd waving, from sprites.json) and a shortcut that opens him: "Clawd" on the
// desktop on Windows, an app-menu entry (and a desktop icon, if you have a Desktop folder) on Linux.
// Usage: node make-shortcut.js [frame]   (frame = which Waving frame to use for the icon)
//        node make-shortcut.js --icon <file.ico>   only writes the icon, plus a .png beside it (npm run dist uses them)
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib'), { execFileSync } = require('child_process');
const s = require('./sprites.json').Waving;
const iconAt = process.argv.indexOf('--icon'), iconOnly = iconAt >= 0;
const FRAME = Number(iconOnly ? 6 : process.argv[2] ?? 6);
const px = [...s.frames[FRAME]].map(c => c === '.' ? null : s.palette[parseInt(c, 36)]);

// Crop to the drawn pixels so Clawd fills the icon.
let x0 = s.w, y0 = s.h, x1 = -1, y1 = -1;
px.forEach((c, i) => { if (!c) return; const x = i % s.w, y = i / s.w | 0;
  x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
const cw = x1 - x0 + 1, ch = y1 - y0 + 1;

// One icon image of Clawd, centred, as a 32-bit bottom-up BMP. Sizes he fits in get a whole-number scale (crisp pixels);
// smaller ones (16px, for title bars) shrink him smoothly, otherwise he'd be cut off.
function image(size) {
  const big = Math.max(cw, ch), k = size >= big ? Math.floor(size / big) : size / big;
  const ox = (size - cw * k) / 2, oy = (size - ch * k) / 2;
  const at = (sx, sy) => sx >= 0 && sy >= 0 && sx < cw && sy < ch && px[(y0 + sy) * s.w + x0 + sx];
  const head = Buffer.alloc(40), rgba = Buffer.alloc(size * size * 4), mask = Buffer.alloc(size * Math.ceil(size / 32) * 4);
  head.writeUInt32LE(40, 0); head.writeInt32LE(size, 4); head.writeInt32LE(size * 2, 8); // height x2: colour + mask
  head.writeUInt16LE(1, 12); head.writeUInt16LE(32, 14);
  const N = 4; // 4x4 samples per icon pixel; with a whole-number scale they all land on the same sprite pixel
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const c = at(Math.floor((x + (i + 0.5) / N - ox) / k), Math.floor((y + (j + 0.5) / N - oy) / k));
      if (!c) continue;
      r += parseInt(c.slice(1, 3), 16); g += parseInt(c.slice(3, 5), 16); b += parseInt(c.slice(5, 7), 16); a++;
    }
    if (!a) continue;
    const o = ((size - 1 - y) * size + x) * 4;
    rgba[o] = Math.round(b / a); rgba[o + 1] = Math.round(g / a); rgba[o + 2] = Math.round(r / a); rgba[o + 3] = Math.round(255 * a / (N * N));
  }
  return Buffer.concat([head, rgba, mask]);
}

const sizes = [16, 24, 32, 48, 64, 128, 256], images = sizes.map(image);
const dir = Buffer.alloc(6 + 16 * sizes.length);
dir.writeUInt16LE(1, 2); dir.writeUInt16LE(sizes.length, 4);
let offset = dir.length;
sizes.forEach((n, i) => {
  const e = 6 + 16 * i;
  dir[e] = n & 255; dir[e + 1] = n & 255; // 256 is written as 0
  dir.writeUInt16LE(1, e + 4); dir.writeUInt16LE(32, e + 6);
  dir.writeUInt32LE(images[i].length, e + 8); dir.writeUInt32LE(offset, e + 12);
  offset += images[i].length;
});
// The 256px image again as a PNG, for Linux (app menus and the AppImage/.deb icon).
function png(size, bmp) {
  const raw = Buffer.alloc(size * (size * 4 + 1)); // each row: filter byte 0, then RGBA
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const s0 = 40 + ((size - 1 - y) * size + x) * 4, d = y * (size * 4 + 1) + 1 + x * 4; // BMP is bottom-up BGRA
    raw[d] = bmp[s0 + 2]; raw[d + 1] = bmp[s0 + 1]; raw[d + 2] = bmp[s0]; raw[d + 3] = bmp[s0 + 3];
  }
  const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const chunk = (type, data) => { const td = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(8 + td.length);
    out.writeUInt32BE(data.length, 0); td.copy(out, 4); out.writeUInt32BE(crc(td), 4 + td.length); return out; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const ico = iconOnly ? path.resolve(process.argv[iconAt + 1]) : path.join(__dirname, 'clawd.ico');
const pngFile = ico.replace(/\.ico$/i, '') + '.png';
fs.mkdirSync(path.dirname(ico), { recursive: true });
fs.writeFileSync(ico, Buffer.concat([dir, ...images]));
fs.writeFileSync(pngFile, png(256, images.at(-1)));
if (iconOnly) { console.log(`Icon: ${ico}\nIcon: ${pngFile}`); process.exit(0); }

if (process.platform === 'linux') {
  const electron = require('electron');
  const entry = `[Desktop Entry]\nType=Application\nName=Clawd\nComment=Your Claude Code desktop pet\n` +
    `Exec="${electron}" "${__dirname}"\nIcon=${pngFile}\nCategories=Utility;\nTerminal=false\n`;
  const menuFile = path.join(os.homedir(), '.local', 'share', 'applications', 'clawd.desktop');
  fs.mkdirSync(path.dirname(menuFile), { recursive: true });
  fs.writeFileSync(menuFile, entry, { mode: 0o755 });
  let desk = path.join(os.homedir(), 'Desktop');
  try { desk = execFileSync('xdg-user-dir', ['DESKTOP'], { encoding: 'utf8' }).trim() || desk; } catch {}
  const deskFile = path.join(desk, 'clawd.desktop');
  if (fs.existsSync(desk)) fs.writeFileSync(deskFile, entry, { mode: 0o755 }); // GNOME: right-click it, Allow Launching
  console.log(`Icon: ${pngFile}\nApp menu: ${menuFile}${fs.existsSync(deskFile) ? `\nDesktop: ${deskFile}` : ''}`);
  process.exit(0);
}

// The shortcut runs Electron on this folder directly, so no console window appears.
const electron = require('electron'); // outside Electron this is the path to electron.exe
const ps = `$s = (New-Object -ComObject WScript.Shell).CreateShortcut([IO.Path]::Combine([Environment]::GetFolderPath('Desktop'), 'Clawd.lnk'))
$s.TargetPath = $env:CLAWD_EXE; $s.Arguments = '"' + $env:CLAWD_DIR + '"'; $s.WorkingDirectory = $env:CLAWD_DIR
$s.IconLocation = $env:CLAWD_ICO; $s.Description = 'Clawd, your Claude Code desktop pet'; $s.Save(); $s.FullName`;
const lnk = execFileSync('powershell', ['-NoProfile', '-Command', ps],
  { env: { ...process.env, CLAWD_EXE: electron, CLAWD_DIR: __dirname, CLAWD_ICO: ico }, encoding: 'utf8' }).trim();
console.log(`Icon: ${ico}\nShortcut: ${lnk}`);
