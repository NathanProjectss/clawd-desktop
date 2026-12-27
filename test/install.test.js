const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), os = require('os');
const { install } = require('../install-hooks');

test('uninstalling one copy leaves the other copy and other tools alone', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'clawd-home-'));
  const saved = { USERPROFILE: process.env.USERPROFILE, HOME: process.env.HOME };
  process.env.USERPROFILE = process.env.HOME = home; // os.homedir() for install-hooks
  try {
    const settings = path.join(home, '.claude', 'settings.json');
    fs.mkdirSync(path.dirname(settings));
    fs.writeFileSync(settings, JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'node "C:/capri/capri-hook.js"' }] }] } }));
    const src = { codeDir: path.join(home, 'clawd-companion'), dataDir: path.join(home, 'clawd-companion') };
    const app = { codeDir: path.join(home, 'Programs', 'clawd-desktop', 'app.asar.unpacked'), dataDir: path.join(home, 'AppData', 'clawd-desktop') };
    const commands = () => Object.values(JSON.parse(fs.readFileSync(settings, 'utf8')).hooks || {}).flat().flatMap(m => m.hooks.map(h => h.command));
    const launcher = path.join(home, '.local', 'bin', 'claude-clawd.cmd');

    install(src);
    install(app);                       // the installed app takes over: no double narration
    assert.ok(!commands().some(c => c.includes('clawd-companion')));
    install({ ...src, uninstall: true }); // removing the source copy doesn't unhook the installed one
    assert.ok(commands().some(c => c.includes('clawd-desktop')));
    assert.ok(fs.existsSync(launcher));
    install(src);                       // source copy starts again and takes over
    install({ ...app, uninstall: true }); // uninstalling the app: the source copy keeps working
    assert.equal(commands().filter(c => c.includes('clawd-companion')).length, 9);
    assert.ok(fs.readFileSync(launcher, 'utf8').includes(src.dataDir));
    assert.ok(commands().includes('node "C:/capri/capri-hook.js"'));
  } finally {
    Object.assign(process.env, saved);
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('on Linux the claude-clawd command is a shell script, and uninstall removes it', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'clawd-home-'));
  const saved = { USERPROFILE: process.env.USERPROFILE, HOME: process.env.HOME };
  process.env.USERPROFILE = process.env.HOME = home;
  try {
    const opts = { codeDir: path.join(home, 'clawd'), dataDir: path.join(home, 'clawd'), platform: 'linux' };
    install(opts);
    const launcher = path.join(home, '.local', 'bin', 'claude-clawd');
    assert.match(fs.readFileSync(launcher, 'utf8'), /^#!\/bin\/sh\nexec claude|^#!\/bin\/sh\n#.*\nexec claude/);
    assert.ok(!fs.existsSync(launcher + '.cmd'));
    install({ ...opts, uninstall: true });
    assert.ok(!fs.existsSync(launcher));
  } finally {
    Object.assign(process.env, saved);
    fs.rmSync(home, { recursive: true, force: true });
  }
});
