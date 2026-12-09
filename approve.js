// Claude Code runs this just before it asks you for permission (PermissionRequest hook, see install-hooks.js).
// Clawd shows Allow / Deny. If you don't answer in time, or Clawd isn't running, this prints nothing and Claude asks in the terminal as usual.
const http = require('http');
const { permissionOutput } = require('./lib');
const PORT = Number(process.env.CLAWD_PORT) || 3939; // the variable is only for tests
const WAIT_MS = 25000; // Clawd gives up at 22s; the hook's own timeout is 30s

let s = '';
process.stdin.on('data', d => s += d).on('end', () => {
  let ev; try { ev = JSON.parse(s); } catch { return; }
  const req = http.request({ host: '127.0.0.1', port: PORT, path: '/permission', method: 'POST',
    headers: { 'Content-Type': 'application/json' }, timeout: WAIT_MS }, res => {
    let body = '';
    res.on('data', c => body += c).on('end', () => {
      let out = null; try { out = permissionOutput(JSON.parse(body).behavior); } catch {}
      if (out) process.stdout.write(JSON.stringify(out));
    });
  });
  req.on('error', () => {}).on('timeout', () => req.destroy());
  // The parent is the Claude Code session, so a click on the question can bring its terminal forward.
  req.end(JSON.stringify({ ...ev, clawd_pid: process.ppid }));
});
