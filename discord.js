// Discord Rich Presence ("Playing Clawd · Coding") over Discord's local pipe. The protocol is tiny, so no library:
// each message is [op uint32][length uint32][JSON]. op 0 handshake, 1 command, 2 close, 3 ping, 4 pong.
const net = require('net'), { discordPipes } = require('./lib');

let clientId = null, sock = null, ready = false, wanted = null, sent = undefined, lastSend = 0, timer = null;

function frame(op, data) {
  const json = Buffer.from(JSON.stringify(data));
  const head = Buffer.alloc(8); head.writeUInt32LE(op, 0); head.writeUInt32LE(json.length, 4);
  return Buffer.concat([head, json]);
}

// Discord listens on discord-ipc-0..9 (one per running client); try them in order, retry later if none answers.
function connect(i = 0) {
  const pipes = discordPipes();
  if (i >= pipes.length) { setTimeout(connect, 30000).unref(); return; }
  const s = net.createConnection(pipes[i]);
  let buf = Buffer.alloc(0), opened = false;
  s.on('connect', () => { opened = true; sock = s; s.write(frame(0, { v: 1, client_id: clientId })); });
  s.on('data', d => {
    buf = Buffer.concat([buf, d]);
    while (buf.length >= 8 && buf.length >= 8 + buf.readUInt32LE(4)) {
      const op = buf.readUInt32LE(0), msg = JSON.parse(buf.subarray(8, 8 + buf.readUInt32LE(4)));
      buf = buf.subarray(8 + buf.readUInt32LE(4));
      if (op === 3) s.write(frame(4, msg));
      else if (op === 2) s.destroy();
      else if (msg.evt === 'READY') { ready = true; sent = undefined; flush(); }
    }
  });
  s.on('error', () => {});
  s.on('close', () => {
    if (!opened) return connect(i + 1);
    sock = null; ready = false;
    setTimeout(connect, 30000).unref(); // Discord quit or restarted
  });
}

// Discord allows about 5 updates per 20 s and Clawd changes mood faster, so send at most every 4 s, latest wins.
function flush() {
  clearTimeout(timer);
  if (!ready || JSON.stringify(wanted) === JSON.stringify(sent)) return;
  const wait = lastSend + 4000 - Date.now();
  if (wait > 0) { timer = setTimeout(flush, wait); return; }
  sent = wanted; lastSend = Date.now();
  sock.write(frame(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity: wanted ?? undefined }, nonce: String(lastSend) }));
}

module.exports = {
  start(id) { if (!clientId && id) { clientId = id; connect(); } },
  set(activity) { wanted = activity; flush(); }, // null clears the status
  frame,
};
