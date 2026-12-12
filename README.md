# Hardware Deck Bridge

English | [中文](./README.zh-cn.md)

**Hardware Deck Bridge** connects desktop Obsidian vaults to physical macro decks (such as **MiraBox StreamDock**, **Elgato Stream Deck**, **Loupedeck**, or local desktop controllers) with **strict focused-window routing** and **per-vault command allowlists**.

> **Desktop only (`isDesktopOnly: true`)** · **100% local / offline** · **Zero note-file read/write exposure** · **Multi-vault safe** · **Auto English / 中文 UI**

---

## Features

- **Least-privilege per-vault allowlist**: Only commands you explicitly add in **Settings → Hardware Deck Bridge** can be triggered. Each vault stores its own `data.json`, exposing only the core or community plugin commands you choose—never your notes or files.
- **Multi-vault zero conflict**: Every open vault connects as a client to the same local desktop bridge endpoint—no port collisions even with many vaults open simultaneously.
- **Strict focused-window two-phase lock (`probe → offer → commit`)**: When a physical key is pressed, only the single actively focused window makes an offer; any blur, hide, or visibility change immediately invalidates pending offers so presses never fire in a background vault.
- **Fuzzy command picker & custom intent aliases**: Search every registered core and community plugin command, assign short stable intent aliases with live duplicate/format validation, copy aliases in one click, or test-run commands directly from settings.
- **Per-vault JSON import / export & reset**: Copy an allowlist between vaults or restore the two safe default commands anytime.
- **Private local IPC**: Verifies that the local Unix domain socket belongs exclusively to your OS user (`0700` directory, `0600` socket, no symlinks) on macOS/Linux, or uses a Windows named pipe (`\\.\pipe\...`).
- **Bilingual UI**: Automatically follows your Obsidian language setting (English / 简体中文).

---

## Why Hardware Deck Bridge?

Existing automation approaches have sharp pain points when driving Obsidian from a physical macro pad:

- **Hotkeys** break under CJK IMEs, custom keymaps, or community plugins that have no default shortcut.
- **Local REST API servers** open full vault CRUD + HTTPS certificates and cause **port collisions** when multiple vaults are open simultaneously.
- **URI schemes (`obsidian://`)** bounce through the OS URL handler and require hardcoding a vault name instead of targeting whichever window you are actively focused on.

Hardware Deck Bridge solves all three while keeping attack surface and setup friction to a minimum.

---

## Installation

### From Obsidian Community Plugins (recommended)

1. Open **Settings → Community plugins**.
2. Turn off **Restricted mode** if needed, then select **Browse**.
3. Search for **Hardware Deck Bridge**.
4. Select **Install**, then **Enable**.

### Manual installation

1. Download `main.js`, `manifest.json`, and `styles.css` from the latest [GitHub Release](https://github.com/Lemon695/obsidian-hardware-deck-bridge/releases).
2. Create the folder `<your-vault>/.obsidian/plugins/hardware-deck-bridge/` and copy all three files into it.
3. Reload Obsidian and enable **Hardware Deck Bridge** in **Settings → Community plugins**.

---

## Usage

### Quick start

1. Open **Settings → Hardware Deck Bridge**.
2. Select **Add command** to search any registered core or community plugin command in the current vault.
3. *(Optional)* Customize the **Intent alias** (for example `obsidian.quick-switcher` or a short stable name for your deck profile) and select the copy icon to paste it into your desktop deck software.
4. Repeat per vault—or select **Import / export** to copy an allowlist JSON between vaults.

By default, every newly configured vault exposes only two safe core commands:

| Intent alias | Command ID |
| :--- | :--- |
| `obsidian.quick-switcher` | `switcher:open` |
| `obsidian.command-palette` | `command-palette:open` |

### Commands

Access these commands from the Command Palette (`Ctrl/Cmd + P`):

| Command | Description |
| :--- | :--- |
| `Hardware Deck Bridge: Reconnect desktop bridge` | Immediately reconnects to the configured local IPC endpoint. |
| `Hardware Deck Bridge: Show bridge connection status` | Displays the current connection state and active endpoint path. |

### Configuration

- **Connection**:
  - **Enable bridge**: Toggle the local bridge connection on or off, or select **Reconnect** to retry immediately. The live status pill, active endpoint, and last triggered intent update in place.
  - **Show status bar indicator**: Show or hide the bottom status bar indicator (clicking it opens plugin settings).
  - **Endpoint mode**: Use the default private OS path or choose **Custom local endpoint** to specify your own private socket / named pipe.
- **Command allowlist (this vault)**:
  - Filter entries by alias, command ID, or display name.
  - Select **Add command**, **Import / export**, or **Reset defaults**.
  - On each row: edit the intent alias inline, copy the alias, test-run the command, or remove it from the allowlist.

---

## Desktop Bridge Endpoints & Wire Protocol (v1)

Hardware Deck Bridge connects to a local IPC server run by your desktop deck software (such as MiraBox Bridge Hub or any custom Stream Deck / local bridge).

### Default endpoints

- **macOS**: `~/Library/Application Support/MiraBoxBridge/Obsidian/r/bridge.sock`
- **Linux**: `$XDG_RUNTIME_DIR/.mirabox-bridge/obsidian/bridge.sock` (fallback `~/.mirabox-bridge/obsidian/bridge.sock`)
- **Windows**: `\\.\pipe\mirabox-obsidian-bridge`

You can also switch **Endpoint mode** to **Custom local endpoint** in settings.

### Wire v1 (NDJSON, max 1024 bytes per line)

1. **Handshake**
   - Plugin → Bridge: `{"type":"hello","version":1}`
   - Bridge → Plugin: `{"type":"ready","version":1}`
2. **Two-phase focused dispatch**
   - Bridge → All connected vaults: `{"type":"probe","requestId":"<uuid-v4>","intent":"<alias>","deadlineMs":<epoch-ms>}`
   - Each vault → Bridge:
     - Focused & allowlisted: `{"type":"offer","requestId":"<uuid-v4>","status":"eligible","ticket":"<uuid-v4>"}`
     - Background window: `{"type":"offer","requestId":"<uuid-v4>","status":"not_focused"}`
     - Focused but not allowlisted / missing: `{"type":"offer","requestId":"<uuid-v4>","status":"command_unavailable"}`
   - Bridge (only if **exactly one** window is focused and `eligible`) → Selected vault:
     - `{"type":"commit","requestId":"<uuid-v4>","ticket":"<uuid-v4>"}`
   - Selected vault → Bridge:
     - `{"type":"result","requestId":"<uuid-v4>","ticket":"<uuid-v4>","status":"accepted"|"target_changed"|"command_unavailable"|"unconfirmed"}`

### Quick test without hardware (minimal Node.js bridge)

Reviewers or developers without a physical deck can verify the protocol locally in seconds:

```js
// Run with: node demo-bridge.mjs (macOS/Linux; creates a private 0700/0600 socket)
import { createServer } from 'node:net';
import { chmod, mkdir, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';

const sock = join(homedir(), 'Library/Application Support/MiraBoxBridge/Obsidian/r/bridge.sock');
await mkdir(dirname(sock), { recursive: true, mode: 0o700 });
await chmod(dirname(sock), 0o700);
await rm(sock, { force: true });

createServer((s) => {
  s.on('data', (buf) => {
    for (const line of buf.toString().trim().split('\n')) {
      const msg = JSON.parse(line);
      if (msg.type === 'hello') {
        s.write(JSON.stringify({ type: 'ready', version: 1 }) + '\n');
        setTimeout(() => s.write(JSON.stringify({
          type: 'probe', requestId: randomUUID(), intent: 'obsidian.command-palette', deadlineMs: Date.now() + 2500,
        }) + '\n'), 1500);
      } else if (msg.type === 'offer' && msg.status === 'eligible') {
        s.write(JSON.stringify({ type: 'commit', requestId: msg.requestId, ticket: msg.ticket }) + '\n');
      } else if (msg.type === 'result') {
        console.log('Dispatch result:', msg.status);
      }
    }
  });
}).listen(sock, async () => { await chmod(sock, 0o600); console.log('Listening:', sock); });
```

---

## Privacy & Security

- **100% offline**: Zero internet requests, zero telemetry, zero remote code loading.
- **No vault data access**: The plugin never reads, writes, indexes, or transmits note contents or filenames.
- **Strict OS permissions**: Refuses to connect to world/group-accessible sockets or symlinked directories on macOS/Linux.
- **Clean lifecycle**: All listeners, timers, status bar items, and sockets are torn down automatically on plugin unload.

---

## FAQ

**Q: Can I open multiple Obsidian vaults at the same time?**  
A: Yes. Each vault connects as a local IPC client to the same desktop bridge with zero port conflict, and only the currently focused window responds as `eligible`.

**Q: Why does the status show "Waiting for desktop bridge"?**  
A: Your desktop bridge software is not currently listening on the configured socket or named pipe. Start your desktop bridge (or run the demo Node.js bridge above); the plugin reconnects automatically.

**Q: Why is a custom Unix socket path rejected on macOS/Linux?**  
A: For security, the parent directory must be `0700` (not a symlink) and the socket file must be `0600` owned by your current OS user.

---

## Support

If you run into issues or have feature requests, please report them on the [GitHub Issues](https://github.com/Lemon695/obsidian-hardware-deck-bridge/issues) page.

## Development

```bash
npm install
npm run lint        # ESLint + eslint-plugin-obsidianmd
npm run lint:compat # Strict Obsidian compatibility check
npm run build       # TypeScript strict check + esbuild production bundle (main.js)
npm test            # Unit & local Unix socket integration tests
```

## License

MIT
