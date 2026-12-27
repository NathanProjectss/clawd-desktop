// Adds (or with --uninstall removes) Clawd's hooks in ~/.claude/settings.json. Keeps everyone else's hooks; writes a backup
// before changing anything. Also used by the installed app, which runs install() on every start and with --uninstall-hooks
// when it's uninstalled, so this only writes when something actually changes.
const fs = require('fs'), path = require('path'), os = require('os'), { launcherScript } = require('./lib');

// codeDir: where hook.js / approve.js / channel.js live (outside the app archive when installed).
// dataDir: where the chat's MCP config is written.
function install({ uninstall = false, codeDir = __dirname, dataDir = __dirname, platform = process.platform } = {}) {
  const file = path.join(os.homedir(), '.claude', 'settings.json');
  const node = f => `node "${path.join(codeDir, f).replace(/\\/g, '/')}"`;
  const cmd = node('hook.js'), approveCmd = node('approve.js');
  const narrate = { type: 'command', command: cmd, timeout: 10, async: true };
  const HOOKS = {
    UserPromptSubmit: { hooks: [narrate] }, PreToolUse: { hooks: [narrate] }, PostToolUseFailure: { hooks: [narrate] },
    Notification: { hooks: [narrate] }, Stop: { hooks: [narrate] },
    SubagentStart: { hooks: [narrate] }, SubagentStop: { hooks: [narrate] }, // a mini Clawd per running agent
    PostToolUse: { matcher: 'Bash|PowerShell', hooks: [narrate] }, // only to spot passing test runs
    // Waits for your Allow / Deny click (up to 25s), so it can't be async.
    PermissionRequest: { hooks: [{ type: 'command', command: approveCmd, timeout: 30 }] },
  };
  // Installing replaces Clawd's hooks from any copy (the source folder vs. the installed app), so events aren't narrated
  // twice. Uninstalling removes only this copy's, so removing the installed app doesn't unhook a source copy.
  const isClawd = h => h.command === cmd || h.command === approveCmd ||
    (!uninstall && /[\\/](hook|approve)\.js"?$/.test(h.command || '') && /clawd/i.test(h.command || ''));

  const before = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const settings = before ? JSON.parse(before) : {};
  settings.hooks ??= {};
  for (const ev of new Set([...Object.keys(HOOKS), ...Object.keys(settings.hooks)])) {
    const list = (settings.hooks[ev] || []).filter(m => !m.hooks?.some(isClawd));
    if (!uninstall && HOOKS[ev]) list.push(HOOKS[ev]);
    if (list.length) settings.hooks[ev] = list; else delete settings.hooks[ev];
  }
  if (!Object.keys(settings.hooks).length) delete settings.hooks;
  const after = JSON.stringify(settings, null, 2);
  const changed = after !== before;
  if (changed) {
    if (before) fs.copyFileSync(file, file + '.clawd-backup');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, after);
  }

  // The chat channel: an MCP config for channel.js, plus a `claude-clawd` launcher next to claude.exe (already on PATH).
  const mcpFile = path.join(dataDir, 'clawd-mcp.json');
  const launcher = path.join(os.homedir(), '.local', 'bin', platform === 'win32' ? 'claude-clawd.cmd' : 'claude-clawd');
  if (uninstall) {
    fs.rmSync(mcpFile, { force: true });
    if (fs.existsSync(launcher) && fs.readFileSync(launcher, 'utf8').includes(mcpFile)) fs.rmSync(launcher); // only if it's ours
  }
  else {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(mcpFile, JSON.stringify({ mcpServers: { clawd: { command: 'node', args: [path.join(codeDir, 'channel.js')] } } }, null, 2));
    fs.mkdirSync(path.dirname(launcher), { recursive: true });
    fs.writeFileSync(launcher, launcherScript(platform, mcpFile), { mode: 0o755 });
    if (platform !== 'win32') fs.chmodSync(launcher, 0o755); // an existing file keeps its old mode otherwise
  }
  return { changed, file, launcher };
}

module.exports = { install };

if (require.main === module) {
  const uninstall = process.argv.includes('--uninstall');
  const r = install({ uninstall });
  if (!uninstall) console.log(`Chat link ready: start Claude Code with "claude-clawd" (${r.launcher}).`);
  console.log(uninstall ? 'Clawd unhooked.' : 'Clawd hooked into Claude Code. Restart Claude Code.',
    r.changed ? `(backup: ${r.file}.clawd-backup)` : '(no changes needed)');
}
