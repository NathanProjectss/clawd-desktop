// Claude Code runs this on hook events (see install-hooks.js). Forwards the event to Clawd; silent no-op if Clawd isn't running.
let s = '';
process.stdin.on('data', d => s += d).on('end', () => {
  const req = require('http').request({ host: '127.0.0.1', port: Number(process.env.CLAWD_PORT) || 3939, // the variable is only for tests
    path: '/event', method: 'POST',
    headers: { 'Content-Type': 'application/json' }, timeout: 1000 }, r => r.resume());
  req.on('error', () => {}).on('timeout', () => req.destroy());
  // The parent is the Claude Code session; Clawd uses it to find and focus its terminal window.
  let body = s; try { body = JSON.stringify({ ...JSON.parse(s), clawd_pid: process.ppid }); } catch {}
  req.end(body);
});
