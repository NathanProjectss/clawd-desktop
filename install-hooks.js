// Adds (or with --uninstall removes) Clawd's hook in ~/.claude/settings.json. Keeps everyone else's hooks; writes a backup first.
const fs = require('fs'), path = require('path'), os = require('os');
const file = path.join(os.homedir(), '.claude', 'settings.json');
const cmd = `node "${path.join(__dirname, 'hook.js').replace(/\\/g, '/')}"`;
const EVENTS = ['UserPromptSubmit', 'PreToolUse', 'PostToolUseFailure', 'Notification', 'Stop'];
const uninstall = process.argv.includes('--uninstall');

const settings = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
if (fs.existsSync(file)) fs.copyFileSync(file, file + '.clawd-backup');
settings.hooks ??= {};
for (const ev of EVENTS) {
  const list = (settings.hooks[ev] || []).filter(m => !m.hooks?.some(h => h.command === cmd));
  if (!uninstall) list.push({ hooks: [{ type: 'command', command: cmd, timeout: 10, async: true }] });
  if (list.length) settings.hooks[ev] = list; else delete settings.hooks[ev];
}
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(settings, null, 2));

// The chat channel: an MCP config for channel.js, plus a `claude-clawd` launcher next to claude.exe (already on PATH).
const mcpFile = path.join(__dirname, 'clawd-mcp.json');
const launcher = path.join(os.homedir(), '.local', 'bin', 'claude-clawd.cmd');
if (uninstall) { fs.rmSync(launcher, { force: true }); fs.rmSync(mcpFile, { force: true }); }
else {
  fs.writeFileSync(mcpFile, JSON.stringify({ mcpServers: { clawd: { command: 'node', args: [path.join(__dirname, 'channel.js')] } } }, null, 2));
  fs.mkdirSync(path.dirname(launcher), { recursive: true });
  fs.writeFileSync(launcher, '@echo off\r\nrem Claude Code linked to Clawd: what you type to Clawd arrives in this session.\r\n' +
    `claude --mcp-config "${mcpFile}" --dangerously-load-development-channels server:clawd %*\r\n`);
  console.log(`Chat link ready: start Claude Code with "claude-clawd" (${launcher}).`);
}
console.log(uninstall ?'Clawd unhooked.' : 'Clawd hooked into Claude Code. Restart Claude Code.', `(backup: ${file}.clawd-backup)`);
