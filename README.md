# Clawd desktop

A small desktop pet for Claude Code on Windows. Clawd, the Claude Code mascot, sits on your desktop and narrates what Claude Code is doing. He thinks, pulls out a laptop to type when Claude edits files or runs commands, waves when Claude needs you, and celebrates when it's done. You can also click him to chat with a linked Claude Code session.

Inspired by [capri-desktop](https://github.com/mochiiwuff/capri-desktop).

## Requirements

- Windows 10 or 11
- [Node.js](https://nodejs.org) 20 or newer
- [Claude Code](https://code.claude.com)
- The [Claude desktop app](https://claude.ai/download). Clawd's sprites are read from it (see below).

## Setup

```sh
git clone https://github.com/nathanskaoh/clawd-desktop
cd clawd-desktop
npm install
npm run sprites        # get Clawd's sprites from your Claude desktop app
npm run hooks:install  # let Claude Code tell Clawd what it's doing
npm run shortcut     # optional: a Clawd icon on your desktop to open him
npm start
```

## Getting the sprites

This repo doesn't include Clawd's artwork. It belongs to Anthropic and ships inside the Claude desktop app, so you extract it from your own install:

1. Install the [Claude desktop app](https://claude.ai/download), either the Microsoft Store version or the regular installer. Open it once.
2. In this folder, run:

   ```sh
   npm run sprites
   ```

   This finds the app (with `Get-AppxPackage Claude`, or under `%LOCALAPPDATA%\AnthropicClaude`), reads its `app.asar` archive, and decodes Clawd's animations into `sprites.json`. It needs no extra tools.
3. It should print `Saved 25 Clawd animations to sprites.json`.

If Claude updates and Clawd looks off, run `npm run sprites` again. If it can't find the app, check that the Claude desktop app is installed for your Windows user. `sprites.json` is git-ignored, so don't commit it.

## Usage

- **Narration:** works with any normal `claude` session once the hooks are installed.
- **Chat:** start Claude Code with `claude-clawd` instead of `claude`, in your project folder. Then click Clawd, type, and press Enter. Your message goes into that terminal session, and Claude's answer shows up in Clawd's speech bubble. `hooks:install` creates the `claude-clawd` command. It uses Claude Code [channels](https://code.claude.com/docs/en/channels), a research preview, so you'll see a development-channels warning when it starts.
- **Drag** Clawd to move him. **Right-click** him for the menu, **Settings…** (size, narration, always on top, start with Windows), and quit.

## How it works

| File | Role |
|---|---|
| `main.js` | Electron overlay window and a local bridge on `127.0.0.1:3939`. Requests from browsers are refused. |
| `clawd.html` | Draws and animates Clawd and maps Claude Code events to moods. |
| `hook.js` | The Claude Code hook. It forwards each event to the bridge and never blocks Claude. |
| `channel.js` | MCP channel server used by `claude-clawd` to carry chat into the session. |
| `install-hooks.js` | Adds or removes the hooks in `~/.claude/settings.json` (a backup is kept) and creates `claude-clawd`. |
| `extract-sprites.js` | Extracts the sprites, as described above. |
| `settings.html` | The settings window. |
| `make-shortcut.js` | Makes a waving-Clawd icon and a desktop shortcut that opens him. |

## Uninstall

```sh
npm run hooks:uninstall
```

This removes the hooks and the `claude-clawd` command. Your other hooks are left alone.

---

Not affiliated with Anthropic. Clawd and Claude are Anthropic's.
