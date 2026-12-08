// MCP channel server that links your live Claude Code terminal session to Clawd. Claude Code starts it
// (see claude-clawd.cmd): what you type to Clawd arrives in the session as <channel source="clawd">,
// and Claude answers through the `reply` tool, which Clawd shows in its speech bubble.
// Plain stdio JSON-RPC, no dependencies. Channels are a Claude Code research preview.
const http = require('http');
const PORT = 3939;
const INSTRUCTIONS = 'Messages in <channel source="clawd"> come from the user, typed into Clawd, their pixel-crab desktop companion. ' +
  'Treat them like normal prompts in this session and do the work. Always answer them with the clawd `reply` tool: ' +
  'short plain text (no markdown), since it appears in a small speech bubble.';

const send = m => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
let buf = '';
process.stdin.on('data', d => {
  buf += d; let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
    if (line) try { handle(JSON.parse(line)); } catch (e) { process.stderr.write(`clawd channel: ${e.message}\n`); }
  }
});
process.stdin.on('end', () => process.exit(0));

function handle(m) {
  switch (m.method) {
    case 'initialize':
      // Stay on an older protocol revision: channel servers negotiating 2026-07-28 aren't registered yet.
      return send({ id: m.id, result: { protocolVersion: '2025-06-18', serverInfo: { name: 'clawd', version: '0.1.0' },
        capabilities: { experimental: { 'claude/channel': {} }, tools: {} }, instructions: INSTRUCTIONS } });
    case 'notifications/initialized': return linkToClawd();
    case 'ping': return send({ id: m.id, result: {} });
    case 'tools/list':
      return send({ id: m.id, result: { tools: [{ name: 'reply', description: 'Answer the user in Clawd\'s speech bubble.',
        inputSchema: { type: 'object', properties: { text: { type: 'string', description: 'Short plain-text answer' } }, required: ['text'] } }] } });
    case 'tools/call': {
      const text = String(m.params?.arguments?.text ?? '');
      return post('/reply', { text, cwd: process.cwd() }, ok => send({ id: m.id, result: {
        content: [{ type: 'text', text: ok ? 'sent' : 'Clawd is not running; the user did not see this.' }], isError: !ok } }));
    }
    default: if (m.id !== undefined) send({ id: m.id, error: { code: -32601, message: 'Method not found' } });
  }
}

// Hold a stream open to Clawd; every line on it is a message the user typed. Reconnect if Clawd restarts.
function linkToClawd() {
  const req = http.get({ host: '127.0.0.1', port: PORT, path: '/channel', headers: { 'X-Cwd': encodeURIComponent(process.cwd()) } }, res => {
    let b = '';
    res.on('data', d => {
      b += d; let i;
      while ((i = b.indexOf('\n')) >= 0) {
        const line = b.slice(0, i); b = b.slice(i + 1);
        if (!line.trim()) continue; // keep-alive
        try { send({ method: 'notifications/claude/channel', params: { content: JSON.parse(line).text, meta: { from: 'clawd' } } }); } catch {}
      }
    });
    res.on('end', () => setTimeout(linkToClawd, 3000));
  });
  req.on('error', () => setTimeout(linkToClawd, 3000));
}

function post(path, body, done) {
  const req = http.request({ host: '127.0.0.1', port: PORT, path, method: 'POST', headers: { 'Content-Type': 'application/json' }, timeout: 3000 },
    res => { res.resume(); done(res.statusCode === 200); });
  req.on('error', () => done(false)).on('timeout', () => req.destroy());
  req.end(JSON.stringify(body));
}
