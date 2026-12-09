// Renders one frame of each Clawd mood to PNGs (transparent, 10x) plus a sheet with all of them.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const [spritesFile = path.join(__dirname, 'sprites.json'), outDir = path.join(__dirname, 'docs')] = process.argv.slice(2);
const S = JSON.parse(fs.readFileSync(spritesFile, 'utf8'));
const MOODS = [ // [name, animation, frame] — frames picked mid-pose
  ['idle', 'LookingAroundEyesOnly', 10], ['thinking', 'Thinking', 12], ['coding', 'Laptop', 20],
  ['idea', 'Lightbulb', 15], ['reading', 'Desktop', 40], ['searching', 'LookingAround', 12], ['working', 'Walking', 12], ['helper', 'Running', 12], ['waiting', 'Waving', 6], ['happy', 'Excited', 12], ['sad', 'Disappointed', 30], ['dizzy', 'Dizzy', 14], ['facepalm', 'Facepalm', 10], ['tests', 'Confetti', 12],
  ['sleeping', 'Meditating', 30], ['party', 'BreakDancing', 40]];
const K = 10, W = 52, H = 40; // room for the tallest animation (Confetti, 37px) plus a margin
function png(w, h, rgba) {
  const chunk = (t, d) => { const b = Buffer.alloc(8 + d.length + 4); b.writeUInt32BE(d.length); b.write(t, 4);
    d.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
// Draw a frame onto a 44x30 stage the way clawd.html does (feet anchored at 22,30).
function stage(anim, f) {
  const s = S[anim], px = new Array(W * H).fill(null);
  [...s.frames[f]].forEach((c, i) => { if (c === '.') return;
    const x = i % s.w + 26 - s.ax, y = (i / s.w | 0) + 37 - s.ay;
    if (x >= 0 && y >= 0 && x < W && y < H) px[y * W + x] = s.palette[parseInt(c, 36)]; });
  return px;
}
function blit(buf, bw, px, ox, oy) {
  px.forEach((c, i) => { if (!c) return; const x = i % W, y = i / W | 0;
    for (let dy = 0; dy < K; dy++) for (let dx = 0; dx < K; dx++) {
      const o = ((oy + y * K + dy) * bw + ox + x * K + dx) * 4;
      buf[o] = parseInt(c.slice(1, 3), 16); buf[o + 1] = parseInt(c.slice(3, 5), 16); buf[o + 2] = parseInt(c.slice(5, 7), 16); buf[o + 3] = 255; } });
}
fs.mkdirSync(outDir, { recursive: true });
const sheetW = W * K * MOODS.length, sheet = Buffer.alloc(sheetW * H * K * 4);
for (let i = 0; i < sheet.length; i += 4) sheet.set([30, 30, 28, 255], i);
MOODS.forEach(([name, anim, f], n) => {
  const px = stage(anim, f), one = Buffer.alloc(W * K * H * K * 4);
  blit(one, W * K, px, 0, 0); blit(sheet, sheetW, px, n * W * K, 0);
  fs.writeFileSync(path.join(outDir, `clawd-${name}.png`), png(W * K, H * K, one));
});
fs.writeFileSync(path.join(outDir, 'clawd-all-moods.png'), png(sheetW, H * K, sheet));
console.log(fs.readdirSync(outDir).join('\n'));
