// Run with: npm test
const test = require('node:test'), assert = require('node:assert/strict');
const { TEXT, describe, toolMood, isTestCommand, projectPrefix, permissionOutput, onScreen } = require('../lib');

test('every language has the same texts, and the templated ones return strings', () => {
  const keys = Object.keys(TEXT.en).sort();
  for (const [lang, t] of Object.entries(TEXT)) {
    assert.deepEqual(Object.keys(t).sort(), keys, `${lang} is missing or has extra texts`);
    for (const [k, v] of Object.entries(t)) {
      // catches a text that calls itself, like the old "thinking…" bug
      const out = typeof v === 'function' ? v('x', 'y') : v;
      assert.equal(typeof out, 'string', `${lang}.${k}`);
      assert.ok(out.length > 0, `${lang}.${k} is empty`);
    }
  }
});

test('describe says what a tool call does', () => {
  const t = TEXT.en;
  assert.equal(describe(t, 'Edit', { file_path: 'C:\\proj\\src\\main.js' }), 'EDITS main.js');
  assert.equal(describe(t, 'Read', { file_path: '/home/me/README.md' }), 'READS README.md');
  assert.equal(describe(t, 'Bash', { command: 'npm   test' }), 'RUNS npm test');
  assert.equal(describe(t, 'Grep', { pattern: 'TODO' }), 'SEARCHES TODO');
  assert.equal(describe(t, 'mcp__x__y', {}), 'USES mcp__x__y');
  assert.equal(describe(t, 'Read', null), 'READS ');
  assert.equal(describe(TEXT.es, 'Edit', { file_path: 'a.js' }), 'EDITA a.js');
});

test('toolMood picks an animation per tool', () => {
  assert.equal(toolMood('Edit'), 'coding');
  assert.equal(toolMood('PowerShell'), 'coding');
  assert.equal(toolMood('Read'), 'reading');
  assert.equal(toolMood('WebFetch'), 'reading');
  assert.equal(toolMood('Glob'), 'searching');
  assert.equal(toolMood('Agent'), 'helper');
  assert.equal(toolMood('TodoWrite'), 'working');
  assert.equal(toolMood('ReadSomething'), 'working'); // exact names only
});

test('isTestCommand spots test runs', () => {
  for (const c of ['npm test', 'npm run test', 'pnpm test -- --watch=false', 'npx vitest run', 'pytest -q', 'cargo test', 'go test ./...',
    'node --test test/', 'dotnet test', 'npx playwright test'])
    assert.ok(isTestCommand(c), c);
  for (const c of ['npm install', 'git commit -m "add tests"', 'ls test/', 'echo latest', undefined, 'npm run testing'])
    assert.ok(!isTestCommand(c), String(c));
});

test('projectPrefix only appears while two or more sessions are active', () => {
  const now = 1e9, s = new Map([['a', now - 1000]]);
  assert.equal(projectPrefix(s, 'C:\\work\\shop', now), '');
  s.set('b', now - 2000);
  assert.equal(projectPrefix(s, 'C:\\work\\shop', now), '[shop] ');
  s.set('b', now - 11 * 60 * 1000); // went quiet
  assert.equal(projectPrefix(s, 'C:\\work\\shop', now), '');
});

test('permissionOutput matches the PermissionRequest hook format', () => {
  assert.deepEqual(permissionOutput('allow'),
    { hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: { behavior: 'allow' } } });
  const deny = permissionOutput('deny').hookSpecificOutput.decision;
  assert.equal(deny.behavior, 'deny');
  assert.match(deny.message, /denied/);
  for (const v of [null, undefined, 'yes', '']) assert.equal(permissionOutput(v), null);
});

test('onScreen keeps Clawd on a real screen', () => {
  const screens = [{ x: 0, y: 0, width: 1920, height: 1040 }, { x: 1920, y: 0, width: 1280, height: 1000 }];
  assert.ok(onScreen([1580, 640], screens));
  assert.ok(onScreen([2500, 300], screens));   // second monitor
  assert.ok(!onScreen([4000, 300], screens));  // monitor unplugged
  assert.ok(!onScreen(null, screens));
  assert.ok(!onScreen(['1', 2], screens));
});

test('usage questions go to /usage, real coding requests go to Claude', () => {
  const { isUsageQuestion } = require('../lib');
  for (const q of ['usage', '/usage', 'check my usage', 'Check my usage?', 'uso', '¿cuánto uso llevo?', 'my limits', 'límites'])
    assert.ok(isUsageQuestion(q), q);
  for (const q of ['hello', 'fix the usage of foo in bar.js and add tests please', 'reuse this', 'abusage', 'usuario'])
    assert.ok(!isUsageQuestion(q), q);
});

test('version comparison', () => {
  const { newerVersion } = require('../lib');
  assert.ok(newerVersion('0.1.10', '0.1.9'));
  assert.ok(newerVersion('1.0.0', '0.9.9'));
  assert.ok(!newerVersion('0.1.0', '0.1.0'));
  assert.ok(!newerVersion('0.1.0', '0.2.0'));
});

test('Linux: Discord sockets and the claude-clawd shell script', () => {
  const { discordPipes, launcherScript } = require('../lib');
  const pipes = discordPipes('linux', { XDG_RUNTIME_DIR: '/run/user/1000/' });
  assert.equal(pipes[0], '/run/user/1000/discord-ipc-0');
  assert.ok(pipes.includes('/run/user/1000/app/com.discordapp.Discord/discord-ipc-0')); // Flatpak
  assert.ok(pipes.includes('/tmp/discord-ipc-9'));
  assert.equal(discordPipes('win32', {})[0], '\\\\?\\pipe\\discord-ipc-0');
  const sh = launcherScript('linux', '/home/a/clawd-mcp.json');
  assert.match(sh, /^#!\/bin\/sh\n/);
  assert.match(sh, /exec claude --mcp-config "\/home\/a\/clawd-mcp\.json" .* "\$@"\n$/);
  assert.match(launcherScript('win32', 'C:\\x.json'), /^@echo off\r\n.*%\*\r\n$/s);
});
