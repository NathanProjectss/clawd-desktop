// Creates clawd.ico (Clawd waving, from sprites.json) and a "Clawd" shortcut on the desktop that opens him.
// Usage: node make-shortcut.js [frame]   (frame = which Waving frame to use for the icon)
//        node make-shortcut.js --icon <file.ico>   only writes the icon (npm run dist uses it for Clawd.exe and the installer)
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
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
const ico = iconOnly ? path.resolve(process.argv[iconAt + 1]) : path.join(__dirname, 'clawd.ico');
fs.mkdirSync(path.dirname(ico), { recursive: true });
fs.writeFileSync(ico, Buffer.concat([dir, ...images]));
if (iconOnly) { console.log(`Icon: ${ico}`); process.exit(0); }

// The shortcut runs Electron on this folder directly, so no console window appears.
const electron = require('electron'); // outside Electron this is the path to electron.exe
const ps = `$s = (New-Object -ComObject WScript.Shell).CreateShortcut([IO.Path]::Combine([Environment]::GetFolderPath('Desktop'), 'Clawd.lnk'))
$s.TargetPath = $env:CLAWD_EXE; $s.Arguments = '"' + $env:CLAWD_DIR + '"'; $s.WorkingDirectory = $env:CLAWD_DIR
$s.IconLocation = $env:CLAWD_ICO; $s.Description = 'Clawd, your Claude Code desktop pet'; $s.Save(); $s.FullName`;
const lnk = execFileSync('powershell', ['-NoProfile', '-Command', ps],
  { env: { ...process.env, CLAWD_EXE: electron, CLAWD_DIR: __dirname, CLAWD_ICO: ico }, encoding: 'utf8' }).trim();
console.log(`Icon: ${ico}\nShortcut: ${lnk}`);
