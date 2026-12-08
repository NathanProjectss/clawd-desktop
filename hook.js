// Claude Code runs this on hook events (see install-hooks.js). Forwards the event to Clawd; silent no-op if Clawd isn't running.
let s = '';
process.stdin.on('data', d => s += d).on('end', () => {
  const req = require('http').request({ host: '127.0.0.1', port: 3939, path: '/event', method: 'POST',
    headers: { 'Content-Type': 'application/json' }, timeout: 1000 }, r => r.resume());
  req.on('error', () => {}).on('timeout', () => req.destroy());
  req.end(s);
});
