# Clawd desktop

**English** | [Español](README.es.md)

A small desktop pet for Claude Code on Windows. Clawd, the Claude Code mascot, sits on your desktop and narrates what Claude Code is doing. He thinks, pulls out a laptop to type when Claude edits files or runs commands, waves when Claude needs you, and celebrates when it's done. You can also click him to chat with a linked Claude Code session.

## Moods

![Clawd in every mood](docs/clawd-all-moods.png)

| | Mood | When |
|---|---|---|
| <img src="docs/clawd-idle.png" width="120" alt="Clawd idle"> | **Idle** | nothing happening |
| <img src="docs/clawd-thinking.png" width="120" alt="Clawd thinking"> | **Thinking** | you sent a prompt, or Claude is quiet mid-task |
| <img src="docs/clawd-coding.png" width="120" alt="Clawd coding"> | **Coding** | editing files or running commands |
| <img src="docs/clawd-idea.png" width="120" alt="Clawd with a light bulb"> | **Idea** | done thinking, getting to work |
| <img src="docs/clawd-reading.png" width="120" alt="Clawd at his computer"> | **Reading** | reading files or the web |
| <img src="docs/clawd-searching.png" width="120" alt="Clawd looking around"> | **Searching** | searching for files or text |
| <img src="docs/clawd-helper.png" width="120" alt="Clawd running"> | **Helper** | Claude sends off a helper agent |
| <img src="docs/clawd-working.png" width="120" alt="Clawd working"> | **Working** | other tools |
| <img src="docs/clawd-waiting.png" width="120" alt="Clawd waiting"> | **Waiting** | Claude needs you |
| <img src="docs/clawd-happy.png" width="120" alt="Clawd happy"> | **Happy** | task done |
| <img src="docs/clawd-sad.png" width="120" alt="Clawd sad"> | **Sad** | a tool failed |
| <img src="docs/clawd-dizzy.png" width="120" alt="Clawd dizzy"> | **Dizzy** | 3 failures in a row |
| <img src="docs/clawd-facepalm.png" width="120" alt="Clawd facepalming"> | **Facepalm** | you denied a permission in Clawd |
| <img src="docs/clawd-tests.png" width="120" alt="Clawd with confetti"> | **Confetti** | a test run passed (`npm test`, `pytest`, `cargo test`…) |
| <img src="docs/clawd-sleeping.png" width="120" alt="Clawd sleeping"> | **Sleeping** | nothing for 3 minutes; click him to wake him |
| <img src="docs/clawd-party.png" width="120" alt="Clawd break-dancing"> | **Party** | a task that took over 2 minutes is done |

## Requirements

- Windows 10 or 11, or Linux (see [Linux](#linux))
- [Node.js](https://nodejs.org) 20 or newer (Claude Code runs Clawd's hooks with it, even with the installer)
- [Claude Code](https://code.claude.com)
- The [Claude desktop app](https://claude.ai/download). Clawd's sprites are read from it (see below).

## Install

1. Download `Clawd-Setup-<version>.exe` from [Releases](https://github.com/NathanProjectss/clawd-desktop/releases) and run it. It isn't signed, so Windows may say "Windows protected your PC": click **More info**, then **Run anyway**.
2. Clawd starts by himself. On his first start he gets his sprites from your Claude desktop app and connects to Claude Code (your other hooks are kept, and `~/.claude/settings.json` is backed up first).
3. Restart any open Claude Code sessions so they pick up the hooks.

It installs for your user only (no admin needed), with Start menu and desktop shortcuts. To remove Clawd, uninstall it from **Settings → Apps**; that also takes his hooks out of Claude Code. Your settings and sprites stay in `%APPDATA%\clawd-desktop`; delete that folder if you want them gone too.

To build the installer yourself: `npm install`, `npm run sprites`, then `npm run dist`. It ends up in `dist/`.

## Run from source

```sh
git clone https://github.com/NathanProjectss/clawd-desktop
cd clawd-desktop
npm install
npm run sprites        # get Clawd's sprites from your Claude desktop app
npm run hooks:install  # let Claude Code tell Clawd what it's doing
npm run shortcut       # optional: a Clawd icon on your desktop to open him
npm start
```

Use either the installer or the source copy: whichever starts last points Claude Code's hooks at itself. Uninstalling the installed app leaves a source copy's hooks alone.

## Linux

Clawd runs on Linux from source (the steps above work as they are) or from a Linux package built with `npm run dist:linux`, which makes an AppImage and a `.deb` in `dist/`.

- **Sprites:** Clawd reads them from Anthropic's Claude desktop app for Linux (beta, Ubuntu and Debian; on Arch, the AUR package `claude-desktop`), at `/usr/lib/claude-desktop/resources/app.asar`. If it's somewhere else, run `npm run sprites -- /path/to/app.asar`. If you don't have the app on Linux, copy `sprites.json` over from a Windows or Mac computer that does.
- **Shortcut:** `npm run shortcut` adds Clawd to your app menu (and puts an icon on your desktop if you have a Desktop folder; on GNOME, right-click it and choose **Allow Launching**).
- **See-through window:** needs a desktop with compositing, which GNOME, KDE and most others have. Without it Clawd shows on a black square.
- **Tray icon:** on GNOME it needs the AppIndicator extension. Linux tray icons only open the menu; they don't react to a plain click.
- **Not on Linux:** clicking **Done!** doesn't bring the terminal to the front (there's no common way to do that on Linux). Everything else works the same.
- **Updates:** the AppImage updates itself from **Settings → Check for updates**. With the `.deb`, that button opens the download page so you can install the new one.
- **Uninstalling the .deb** doesn't remove Clawd's hooks from Claude Code; run `npm run hooks:uninstall` from a source copy, or remove the `hook.js` and `approve.js` lines from `~/.claude/settings.json`.

## Getting the sprites

Apart from the preview pictures above, this repo doesn't include Clawd's artwork. It belongs to Anthropic and ships inside the Claude desktop app, so you extract it from your own install:

1. Install the [Claude desktop app](https://claude.ai/download), either the Microsoft Store version or the regular installer. Open it once.
2. In this folder, run:

   ```sh
   npm run sprites
   ```

   This finds the app (with `Get-AppxPackage Claude`, or under `%LOCALAPPDATA%\AnthropicClaude`), reads its `app.asar` archive, and decodes Clawd's animations into `sprites.json`. It needs no extra tools.
3. It should print `Saved 25 Clawd animations to sprites.json`.

Clawd checks for a Claude app update every time he starts and re-extracts the sprites by himself, so you only need `npm run sprites` the first time (and even that is done for you if you forget). If it can't find the app, check that the Claude desktop app is installed for your Windows user. `sprites.json` is git-ignored, so don't commit it.

## Usage

- **Narration:** works with any normal `claude` session once the hooks are installed.
- **Chat:** start Claude Code with `claude-clawd` instead of `claude`, in your project folder, or right-click Clawd and pick **Run claude-clawd**. Then click Clawd, type, and press Enter. Your message goes into that terminal session, and Claude's answer shows up in Clawd's speech bubble. `hooks:install` creates the `claude-clawd` command. It uses Claude Code [channels](https://code.claude.com/docs/en/channels), a research preview, so you'll see a development-channels warning when it starts.
- **Permissions:** when Claude is about to ask you for permission, Clawd shows the question with **Allow**, **Deny** and **Ask in terminal**. If you don't click within 22 seconds, Claude asks in the terminal as usual. Turn it off in Settings with **Approve permissions from Clawd**. Only a click in Clawd can approve; nothing else on your computer can answer for you.
- **Several sessions at once:** while two or more Claude Code sessions are busy, each bubble starts with the project folder, like `[shop]`.
- **Click the "Done!" or "Claude needs you" bubble** to bring that session's terminal to the front.
- **Two or more linked terminals?** Right-click Clawd and use **Talk to which terminal?** to pick one. Otherwise he talks to the newest.
- **Chat history:** in the chat box, ↑ and ↓ bring back your earlier messages. **Chat history** in the menu shows the last 10 answers. History is cleared when Clawd restarts.
- **Tray icon:** a small Clawd in the taskbar's notification area. Click it to bring Clawd to the front; right-click it for the menu and **Move Clawd back to the corner**. Windows 11 hides new tray icons behind the **^** arrow at first. To keep Clawd next to the clock, drag his icon out of the **^** panel onto the taskbar, or turn him on in **Settings → Personalization → Taskbar → Other system tray icons** (he's listed as **Clawd** when installed, or **Electron** when run from source).
- **Check your usage:** click Clawd and type `usage` (or something like "check my usage"). He shows how much of your Claude plan you've used this session and this week, and when each resets (Claude Code's `/usage`, so it costs nothing).
- **Updates:** Settings → **Check for updates**. Installed, Clawd downloads the newest installer from Releases and restarts on the new version (hooks and settings are kept). From source, it runs `git pull` and `npm install`, then restarts.
- **Agents:** when Claude Code starts helper agents, a mini Clawd pops up on the big one's left, typing on his laptop, for each agent (up to four) and leaves when that agent finishes.
- **Discord status:** while Discord is open, your profile shows **Playing Clawd** with his mood (Coding, Thinking, Tests passed!…), his picture and how long the task has been running. It never shows file names or commands. Turn it off in Settings → **Show status on Discord**.
- **Drag** Clawd to move him; he remembers the spot. **Right-click** him for the menu, **Settings…** (language: English or Spanish, size, narration, permission questions, always on top, start with Windows), and quit.

## How it works

| File | Role |
|---|---|
| `main.js` | Electron overlay window and a local bridge on `127.0.0.1:3939`. Requests from browsers are refused. |
| `clawd.html` | Draws and animates Clawd and maps Claude Code events to moods. |
| `hook.js` | The Claude Code hook. It forwards each event to the bridge and never blocks Claude. |
| `approve.js` | The permission hook. It waits up to 25 seconds for your click in Clawd, then lets Claude ask in the terminal. |
| `lib.js` | Clawd's texts and the logic shared by the window and the hooks. |
| `discord.js` | Discord status, sent straight to the Discord app on your PC |
| `test/` | Automated tests: run `npm test`. |
| `channel.js` | MCP channel server used by `claude-clawd` to carry chat into the session. |
| `install-hooks.js` | Adds or removes the hooks in `~/.claude/settings.json` (a backup is kept) and creates `claude-clawd`. |
| `extract-sprites.js` | Extracts the sprites, as described above. Clawd runs it with `--if-changed` on every start. |
| `settings.html` | The settings window. |
| `render-moods.js` | Renders the mood pictures in `docs/` from `sprites.json`. |
| `make-shortcut.js` | Makes a waving-Clawd icon and a desktop shortcut that opens him. |

## Uninstall

```sh
npm run hooks:uninstall
```

For the source copy: this removes the hooks and the `claude-clawd` command. Your other hooks are left alone. (Installed? Uninstall from **Settings → Apps** instead.)

---

Code under the [MIT License](LICENSE). Not affiliated with Anthropic. Clawd and Claude are Anthropic's; the license doesn't cover the pictures in `docs/` or the extracted sprites.
