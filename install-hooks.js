// Adds (or with --uninstall removes) Clawd's hooks in ~/.claude/settings.json. Keeps everyone else's hooks; writes a backup first.
const fs = require('fs'), path = require('path'), os = require('os');
const file = path.join(os.homedir(), '.claude', 'settings.json');
const node = f => `node "${path.join(__dirname, f).replace(/\\/g, '/')}"`;
const cmd = node('hook.js'), approveCmd = node('approve.js');
const narrate = { type: 'command', command: cmd, timeout: 10, async: true };
const HOOKS = {
  UserPromptSubmit: { hooks: [narrate] }, PreToolUse: { hooks: [narrate] }, PostToolUseFailure: { hooks: [narrate] },
  Notification: { hooks: [narrate] }, Stop: { hooks: [narrate] },
  PostToolUse: { matcher: 'Bash|PowerShell', hooks: [narrate] }, // only to spot passing test runs
  // Waits for your Allow / Deny click (up to 25s), so it can't be async.
  PermissionRequest: { hooks: [{ type: 'command', command: approveCmd, timeout: 30 }] },
};
const uninstall = process.argv.includes('--uninstall');

const settings = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
if (fs.existsSync(file)) fs.copyFileSync(file, file + '.clawd-backup');
settings.hooks ??= {};
for (const ev of new Set([...Object.keys(HOOKS), ...Object.keys(settings.hooks)])) {
  const list = (settings.hooks[ev] || []).filter(m => !m.hooks?.some(h => h.command === cmd || h.command === approveCmd));
  if (!uninstall && HOOKS[ev]) list.push(HOOKS[ev]);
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
