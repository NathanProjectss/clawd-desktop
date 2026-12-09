// Runs hook.js and approve.js the way Claude Code does (event JSON on stdin) against a fake Clawd bridge. Run with: npm test
const test = require('node:test'), assert = require('node:assert/strict');
const http = require('http'), path = require('path'), { spawn } = require('child_process');

// A fake bridge on a free port; `reply` decides what /permission answers.
function bridge(reply) {
  const got = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', c => body += c).on('end', () => { got.push({ url: req.url, body: JSON.parse(body) }); reply(req, res); });
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r({ server, got, port: server.address().port })));
}
function run(script, event, port) {
  return new Promise(resolve => {
    const p = spawn(process.execPath, [path.join(__dirname, '..', script)], { env: { ...process.env, CLAWD_PORT: String(port) } });
    let out = '';
    p.stdout.on('data', d => out += d);
    p.on('close', code => resolve({ code, out }));
    p.stdin.end(JSON.stringify(event));
  });
}
const event = { hook_event_name: 'PermissionRequest', tool_name: 'Bash', tool_input: { command: 'npm test' }, session_id: 's1', cwd: 'C:\\p' };

test('hook.js forwards the event with the session process id', async () => {
  const b = await bridge((req, res) => res.end());
  const r = await run('hook.js', { hook_event_name: 'Stop', cwd: 'C:\\p' }, b.port);
  b.server.close();
  assert.equal(r.code, 0);
  assert.equal(b.got[0].url, '/event');
  assert.equal(b.got[0].body.hook_event_name, 'Stop');
  assert.equal(typeof b.got[0].body.clawd_pid, 'number');
});

test('approve.js prints an allow decision when Clawd says allow', async () => {
  const b = await bridge((req, res) => res.end(JSON.stringify({ behavior: 'allow' })));
  const r = await run('approve.js', event, b.port);
  b.server.close();
  assert.equal(b.got[0].url, '/permission');
  assert.equal(b.got[0].body.tool_input.command, 'npm test');
  assert.deepEqual(JSON.parse(r.out).hookSpecificOutput.decision, { behavior: 'allow' });
});

test('approve.js prints a deny decision when Clawd says deny', async () => {
  const b = await bridge((req, res) => res.end(JSON.stringify({ behavior: 'deny' })));
  const r = await run('approve.js', event, b.port);
  b.server.close();
  assert.equal(JSON.parse(r.out).hookSpecificOutput.decision.behavior, 'deny');
});

test('approve.js stays silent (terminal asks as usual) when nobody answers or Clawd is closed', async () => {
  const b = await bridge((req, res) => res.end(JSON.stringify({ behavior: null })));
  const timedOut = await run('approve.js', event, b.port);
  b.server.close();
  assert.equal(timedOut.out, '');
  assert.equal(timedOut.code, 0);

  const closed = await run('approve.js', event, b.port); // server is gone now
  assert.equal(closed.out, '');
  assert.equal(closed.code, 0);
});
