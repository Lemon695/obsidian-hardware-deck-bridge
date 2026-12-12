# Hardware Deck Bridge

English | [中文](./README.zh-cn.md)

**Hardware Deck Bridge** connects desktop Obsidian vaults to physical macro decks (such as **MiraBox StreamDock**, **Elgato Stream Deck**, **Loupedeck**, and other local desktop controllers) with **strict focused-window routing** and **per-vault command allowlists**.

> **Desktop only** · **100% local & offline** · **No note file access** · **Multi-vault safe** · **English / 中文 UI**

---

## Why Hardware Deck Bridge?

Driving Obsidian from a physical macro pad often runs into three practical problems:

- **Hotkeys** break under CJK input methods, custom keymaps, or community plugins that have no default shortcut.
- **Local REST API servers** expose broad vault file access and run into **port conflicts** when multiple vaults are open at the same time.
- **URI schemes** jump through the operating system's URL handler and require hardcoding a vault name instead of always acting on the window you are currently focused on.

Hardware Deck Bridge solves all three while keeping permissions minimal and daily multi-vault use effortless.

---

## Features

- **Per-vault command allowlist**: Only commands you explicitly approve in **Settings → Hardware Deck Bridge** can be triggered. Each vault stores its own independent configuration, exposing only the core or community plugin commands you choose—never your notes or files.
- **Multi-vault zero conflict**: Open as many vaults as you like at the same time. Every vault connects smoothly to your local desktop deck bridge without port collisions.
- **Strict focused-window protection**: Physical button presses only trigger inside the single Obsidian window you are actively focused on. Switching focus or hiding a window immediately prevents commands from firing in a background vault.
- **Fuzzy command picker & custom aliases**: Search across all registered core and community plugin commands in the current vault, assign short stable intent aliases with live validation, copy an alias in one click, or test-run commands directly from settings.
- **One-click backup, migration & reset**: Export or import a vault's allowlist configuration to reuse across vaults, or reset back to the two safe default commands anytime.
- **Live connection indicator**: View the current bridge status directly in the bottom status bar (click to jump straight to plugin settings) or inside the settings panel, where connection state and recent triggers update in real time.
- **Bilingual interface**: Automatically follows your Obsidian language setting (English / 简体中文).

---

## Installation

### From Obsidian Community Plugins (recommended)

1. Open **Settings → Community plugins**.
2. Turn off **Restricted mode** if needed, then select **Browse**.
3. Search for **Hardware Deck Bridge**.
4. Select **Install**, then **Enable**.

### Manual installation

1. Download `main.js`, `manifest.json`, and `styles.css` from the latest [GitHub Release](https://github.com/Lemon695/obsidian-hardware-deck-bridge/releases).
2. Copy all three files into `<your-vault>/.obsidian/plugins/hardware-deck-bridge/`.
3. Reload Obsidian and enable **Hardware Deck Bridge** in **Settings → Community plugins**.

---

## Usage & Configuration

### Quick start

1. Open **Settings → Hardware Deck Bridge**.
2. Select **Add command** to search and add any core or community plugin command available in the current vault.
3. *(Optional)* Edit the **Intent alias** to a short, memorable name for your macro deck profile, then click the copy icon to paste it into your desktop deck software.
4. Repeat per vault, or use **Import / export** to copy an allowlist between vaults.

By default, every newly configured vault allows only two safe core commands:

| Intent alias | Command ID |
| :--- | :--- |
| `obsidian.quick-switcher` | `switcher:open` |
| `obsidian.command-palette` | `command-palette:open` |

### Commands

Available from the Command Palette (`Ctrl/Cmd + P`):

| Command | Description |
| :--- | :--- |
| `Hardware Deck Bridge: Reconnect desktop bridge` | Immediately reconnects to your local desktop deck bridge. |
| `Hardware Deck Bridge: Show bridge connection status` | Shows the current connection state and active local endpoint. |

### Settings overview

- **Connection**:
  - **Enable bridge**: Turn the local bridge connection on or off, or select **Reconnect** to retry immediately. Connection state, active endpoint, and last triggered command update live in place.
  - **Show status bar indicator**: Show or hide the connection status indicator in the bottom status bar.
  - **Endpoint mode**: Use the default private local endpoint for your operating system (macOS, Linux, or Windows), or switch to **Custom local endpoint** to specify your own local bridge path.
- **Command allowlist (this vault)**:
  - Filter commands in real time by alias, command ID, or display name.
  - Use **Add command**, **Import / export**, or **Reset defaults** from the toolbar.
  - On each command row: edit the intent alias inline, copy the alias, test-run the command immediately, or remove it from the allowlist.

---

## Privacy & Security

- **100% local & offline**: No internet requests, no analytics or telemetry, and no remote code loading.
- **Zero vault file access**: Never reads, writes, indexes, or transmits note contents or filenames.
- **Strict local permissions**: Connects only to a private local desktop bridge owned by your current user account on macOS, Linux, or Windows, and never auto-launches external programs.
- **Clean unload**: All listeners, timers, status bar items, and connections are cleaned up automatically when the plugin is disabled or unloaded.

---

## Support & License

- **Feedback & issues**: Report bugs or feature requests on [GitHub Issues](https://github.com/Lemon695/obsidian-hardware-deck-bridge/issues).
- **License**: MIT
