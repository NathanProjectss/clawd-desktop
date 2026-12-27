// Logic shared by Clawd's window and the hooks, kept free of Electron so test/ can check it with plain Node.

const TEXT = {
  en: { hi: 'Hi! Click me to talk.', thinking: s => `thinking… ${s}s`, onIt: 'On it!', failed: x => `${x} failed. Retrying…`,
        needsYou: 'Claude needs you!', helpers: n => `${n} helper${n === 1 ? '' : 's'} working`, done: 'Done!', jump: 'Click to go to the terminal', noReply: '(no reply)', linked: d => `Linked to Claude Code in ${d}! Click me to talk.`,
        reads: 'READS', writes: 'WRITES', edits: 'EDITS', runs: 'RUNS', searches: 'SEARCHES', browses: 'BROWSES', helper: 'SENDS A HELPER:', uses: 'USES',
        input: 'Talk to Clawd', placeholder: 'Talk to Clawd… (Enter to send, ↑ for earlier messages, "usage" for your limits, Esc to close)', sprite: 'Clawd. Click to talk, right-click for menu.',
        permAsk: (tool, what) => `Allow ${tool}? ${what}`, allow: 'Allow', deny: 'Deny', inTerminal: s => `Ask in terminal (${s}s)`,
        denied: 'Denied. Telling Claude.', testsPassed: 'Tests passed!', dizzy: 'Ugh, that keeps failing…',
        noSprites: 'Getting my sprites from the Claude app…', noApp: "I can't find my sprites. Install the Claude desktop app, then run: npm run sprites",
        historyEmpty: 'No chat yet. Click me to talk.', you: 'You' },
  es: { hi: '¡Hola! Haz clic para hablar.', thinking: s => `pensando… ${s}s`, onIt: '¡Manos a la obra!', failed: x => `${x} falló. Reintentando…`,
        needsYou: '¡Claude te necesita!', helpers: n => `${n} ayudante${n === 1 ? '' : 's'} trabajando`, done: '¡Listo!', jump: 'Haz clic para ir a la terminal', noReply: '(sin respuesta)', linked: d => `¡Conectado a Claude Code en ${d}! Haz clic para hablar.`,
        reads: 'LEE', writes: 'ESCRIBE', edits: 'EDITA', runs: 'EJECUTA', searches: 'BUSCA', browses: 'NAVEGA', helper: 'ENVÍA UN AYUDANTE:', uses: 'USA',
        input: 'Habla con Clawd', placeholder: 'Habla con Clawd… (Enter para enviar, ↑ para mensajes anteriores, "uso" para tus límites, Esc para cerrar)', sprite: 'Clawd. Clic para hablar, clic derecho para el menú.',
        permAsk: (tool, what) => `¿Permitir ${tool}? ${what}`, allow: 'Permitir', deny: 'Denegar', inTerminal: s => `Preguntar en la terminal (${s}s)`,
        denied: 'Denegado. Se lo digo a Claude.', testsPassed: '¡Pasaron las pruebas!', dizzy: 'Uf, eso sigue fallando…',
        noSprites: 'Sacando mis sprites de la app de Claude…', noApp: 'No encuentro mis sprites. Instala la app de escritorio de Claude y ejecuta: npm run sprites',
        historyEmpty: 'Todavía no hay chat. Haz clic para hablar.', you: 'Tú' },
};

const short = (s, n = 60) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
const base = p => String(p ?? '').split(/[\\/]/).pop();

// What Clawd says about a tool call, e.g. "EDITS main.js".
function describe(t, tool, i = {}) {
  i = i || {};
  switch (tool) {
    case 'Read': return `${t.reads} ${base(i.file_path)}`;
    case 'Write': return `${t.writes} ${base(i.file_path)}`;
    case 'Edit': case 'MultiEdit': case 'NotebookEdit': return `${t.edits} ${base(i.file_path || i.notebook_path)}`;
    case 'Bash': case 'PowerShell': return `${t.runs} ${short(i.command, 50)}`;
    case 'Grep': case 'Glob': return `${t.searches} ${short(i.pattern, 40)}`;
    case 'WebFetch': case 'WebSearch': return `${t.browses} ${short(i.url || i.query, 40)}`;
    case 'Agent': case 'Task': return `${t.helper} ${short(i.description, 40)}`;
    default: return `${t.uses} ${short(tool, 40)}`;
  }
}

// Which animation a tool call gets.
function toolMood(tool) {
  if (/^(Edit|MultiEdit|Write|NotebookEdit|Bash|PowerShell)$/.test(tool)) return 'coding';  // laptop
  if (/^(Read|NotebookRead|WebFetch|WebSearch)$/.test(tool)) return 'reading';             // desktop computer
  if (/^(Grep|Glob|LS|ToolSearch)$/.test(tool)) return 'searching';                         // looking around
  if (/^(Agent|Task)$/.test(tool)) return 'helper';                                         // running off
  return 'working';                                                                          // walking
}

// Commands that run a test suite, so a successful run gets confetti.
const isTestCommand = cmd => /\b(npm|pnpm|yarn|bun)\s+(run\s+)?test\b|\b(jest|vitest|mocha|pytest|phpunit|rspec)\b|\bplaywright\s+test\b|\b(cargo|go|dotnet|deno|mvn|gradle)\s+test\b|\bnode\s+--test\b/i
  .test(String(cmd ?? ''));

// "[project] " in front of narration, but only while more than one Claude Code session has been active lately.
function projectPrefix(sessions, cwd, now, windowMs = 10 * 60 * 1000) {
  let active = 0;
  for (const last of sessions.values()) if (now - last < windowMs) active++;
  return active > 1 && cwd ? `[${base(cwd)}] ` : '';
}

// The PermissionRequest hook's stdout for Clawd's answer; null = say nothing, so Claude asks in the terminal.
function permissionOutput(behavior) {
  if (behavior !== 'allow' && behavior !== 'deny') return null;
  const decision = behavior === 'allow' ? { behavior } : { behavior, message: 'The user denied this in Clawd.' };
  return { hookSpecificOutput: { hookEventName: 'PermissionRequest', decision } };
}

// Is a saved window position still on one of the screens? Clawd sits near the 320x400 window's bottom middle.
function onScreen(pos, workAreas) {
  const [x, y] = Array.isArray(pos) ? pos : [];
  return Number.isInteger(x) && Number.isInteger(y) && workAreas.some(w =>
    x + 160 >= w.x && x + 160 < w.x + w.width && y + 300 >= w.y && y + 300 < w.y + w.height);
}

// Short messages about usage or limits ("check my usage", "¿cuánto uso llevo?") get Clawd's own answer from /usage;
// longer ones ("fix the usage of foo in bar.js") still go to Claude.
const isUsageQuestion = q => q.trim().split(/\s+/).length <= 6 && /(^|[^\p{L}])\/?(usage|uso|limits?|l[ií]mites?)([^\p{L}]|$)/iu.test(q);

// Is version a newer than b? ("0.1.10" > "0.1.9")
const newerVersion = (a, b) => { const [x, y] = [a, b].map(v => v.split('.').map(Number));
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false; };

// Where the Discord app listens: a named pipe on Windows; elsewhere a socket in the runtime or temp folder
// (Flatpak and Snap Discord put theirs in a subfolder).
const discordPipes = (platform = process.platform, env = process.env) => {
  const ten = d => Array.from({ length: 10 }, (_, i) => `${d}discord-ipc-${i}`);
  if (platform === 'win32') return ten('\\\\?\\pipe\\');
  return [...new Set([env.XDG_RUNTIME_DIR, env.TMPDIR, env.TMP, env.TEMP, '/tmp'].filter(Boolean).map(d => d.replace(/\/$/, '')))]
    .flatMap(d => [d, `${d}/app/com.discordapp.Discord`, `${d}/snap.discord`]).flatMap(d => ten(d + '/'));
};
// The claude-clawd command: a .cmd on Windows, a shell script elsewhere.
const launcherScript = (platform, mcpFile) => platform === 'win32'
  ? '@echo off\r\nrem Claude Code linked to Clawd: what you type to Clawd arrives in this session.\r\n' +
    `claude --mcp-config "${mcpFile}" --dangerously-load-development-channels server:clawd %*\r\n`
  : '#!/bin/sh\n# Claude Code linked to Clawd: what you type to Clawd arrives in this session.\n' +
    `exec claude --mcp-config "${mcpFile}" --dangerously-load-development-channels server:clawd "$@"\n`;

module.exports = { discordPipes, launcherScript, isUsageQuestion, newerVersion, TEXT, short, base, describe, toolMood, isTestCommand, projectPrefix, permissionOutput, onScreen };
