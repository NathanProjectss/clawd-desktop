// Creates clawd.ico (Clawd waving, from sprites.json) and a "Clawd" shortcut on the desktop that opens him.
// Usage: node make-shortcut.js [frame]   (frame = which Waving frame to use for the icon)
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const s = require('./sprites.json').Waving;
const FRAME = Number(process.argv[2] ?? 6);
const px = [...s.frames[FRAME]].map(c => c === '.' ? null : s.palette[parseInt(c, 36)]);

// Crop to the drawn pixels so Clawd fills the icon.
let x0 = s.w, y0 = s.h, x1 = -1, y1 = -1;
px.forEach((c, i) => { if (!c) return; const x = i % s.w, y = i / s.w | 0;
  x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
const cw = x1 - x0 + 1, ch = y1 - y0 + 1;

// One icon image: Clawd scaled by a whole number (keeps pixels crisp), centred, as a 32-bit bottom-up BMP.
function image(size) {
  const k = Math.max(1, Math.floor(size / Math.max(cw, ch)));
  const ox = (size - cw * k) >> 1, oy = (size - ch * k) >> 1;
  const head = Buffer.alloc(40), rgba = Buffer.alloc(size * size * 4), mask = Buffer.alloc(size * Math.ceil(size / 32) * 4);
  head.writeUInt32LE(40, 0); head.writeInt32LE(size, 4); head.writeInt32LE(size * 2, 8); // height x2: colour + mask
  head.writeUInt16LE(1, 12); head.writeUInt16LE(32, 14);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sx = Math.floor((x - ox) / k), sy = Math.floor((y - oy) / k);
    const c = sx >= 0 && sy >= 0 && sx < cw && sy < ch && px[(y0 + sy) * s.w + x0 + sx];
    if (!c) continue;
    const o = ((size - 1 - y) * size + x) * 4;
    rgba[o] = parseInt(c.slice(5, 7), 16); rgba[o + 1] = parseInt(c.slice(3, 5), 16); rgba[o + 2] = parseInt(c.slice(1, 3), 16); rgba[o + 3] = 255;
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
const ico = path.join(__dirname, 'clawd.ico');
fs.writeFileSync(ico, Buffer.concat([dir, ...images]));

// The shortcut runs Electron on this folder directly, so no console window appears.
const electron = require('electron'); // outside Electron this is the path to electron.exe
const ps = `$s = (New-Object -ComObject WScript.Shell).CreateShortcut([IO.Path]::Combine([Environment]::GetFolderPath('Desktop'), 'Clawd.lnk'))
$s.TargetPath = $env:CLAWD_EXE; $s.Arguments = '"' + $env:CLAWD_DIR + '"'; $s.WorkingDirectory = $env:CLAWD_DIR
$s.IconLocation = $env:CLAWD_ICO; $s.Description = 'Clawd, your Claude Code desktop pet'; $s.Save(); $s.FullName`;
const lnk = execFileSync('powershell', ['-NoProfile', '-Command', ps],
  { env: { ...process.env, CLAWD_EXE: electron, CLAWD_DIR: __dirname, CLAWD_ICO: ico }, encoding: 'utf8' }).trim();
console.log(`Icon: ${ico}\nShortcut: ${lnk}`);
