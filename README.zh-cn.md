# Hardware Deck Bridge（硬件宏键盘桥接）

[English](./README.md) | 中文

**Hardware Deck Bridge** 将桌面端 Obsidian 文档库与物理宏键盘（如 **MiraBox StreamDock**、**Elgato Stream Deck**、**Loupedeck** 或其他本地桌面控制器）相连，提供**严格的聚焦窗口路由**与**每库独立命令白名单**。

> **仅限桌面端（`isDesktopOnly: true`）** · **100% 本地离线** · **零笔记文件读写权限暴露** · **多库同开零冲突** · **自动跟随中/英文界面**

---

## 功能特点

- **最小权限 · 每库独立白名单**：仅允许执行你在 **设置 → Hardware Deck Bridge** 中明确添加的命令。每个库将配置保存在各自的 `data.json` 中，只暴露你勾选的核心或第三方插件命令，绝不读取或修改笔记文件。
- **多库同开零冲突**：每个打开的库作为客户端连接至同一个本机桌面桥端点，同时打开再多文档库也不会发生端口打架。
- **严格聚焦窗口两阶段锁（`probe → offer → commit`）**：按下物理按键时，仅当前真正聚焦的单一窗口会提交 `offer`；中途只要发生失焦（`blur`）、隐藏或窗口可见性变化，待执行票据立即作废，彻底杜绝误触后台库。
- **全库命令模糊搜索与自定义别名**：一键搜索当前库已注册的全部核心/社区插件命令，支持自定义简短稳定的 Intent 别名（含实时格式/重名红框校验）、一键复制别名以及在设置页直接试运行命令。
- **单库 JSON 导入 / 导出与恢复默认**：轻松在多个文档库之间迁移白名单配置，或随时一键恢复 2 条安全默认命令。
- **私有本地 IPC 权限校验**：在 macOS / Linux 上强校验本地 Unix Socket 必须仅属当前用户（父目录 `0700` 且无软链、Socket `0600`），在 Windows 上使用本地命名管道（`\\.\pipe\...`）。
- **中英双语界面**：自动跟随 Obsidian 语言设置切换中文 / English。

---

## 为什么选择 Hardware Deck Bridge？

用物理宏键盘操控 Obsidian 时，现有常见方案往往存在明显痛点：

- **快捷键（Hotkeys）**：容易受中文输入法状态、键位冲突以及大量无默认快捷键的社区插件限制。
- **Local REST API 服务端**：默认暴露完整库文件读写权限与 HTTPS 证书配置，且多库同开时必然遇到**端口冲突**。
- **URI 协议（`obsidian://`）**：需经操作系统 URL 调度跳转，且必须硬编码库名，无法始终作用于你当前正在看的那一个聚焦窗口。

Hardware Deck Bridge 同时解决了以上三个痛点，同时把权限暴露面与配置成本降到最低。

---

## 安装

### 通过 Obsidian 社区插件市场安装（推荐）

1. 打开 **设置 → 第三方插件**。
2. 如开启了安全模式请先关闭，点击 **浏览**。
3. 搜索 **Hardware Deck Bridge**。
4. 点击 **安装** 并 **启用**。

### 手动安装

1. 从最新的 [GitHub Release](https://github.com/Lemon695/obsidian-hardware-deck-bridge/releases) 下载 `main.js`、`manifest.json` 和 `styles.css`。
2. 在目标文档库中创建目录 `<你的文档库>/.obsidian/plugins/hardware-deck-bridge/`，并将上述三个文件放入其中。
3. 重载 Obsidian，并在 **设置 → 第三方插件** 中启用 **Hardware Deck Bridge**。

---

## 使用方法

### 快速上手

1. 打开 **设置 → Hardware Deck Bridge**。
2. 点击 **添加命令**，模糊搜索并选择当前库中已注册的核心或社区插件命令。
3. *（可选）* 修改 **Intent 别名**（例如 `obsidian.quick-switcher` 或便于硬件端绑定的简短稳定名称），点击复制图标粘贴到你的宏键盘桌面端配置中。
4. 在其他文档库按需重复以上步骤——或点击 **导入 / 导出** 在多个库之间复制白名单 JSON。

默认情况下，每个新配置的文档库仅放行两条安全核心命令：

| Intent 别名 | 命令 ID |
| :--- | :--- |
| `obsidian.quick-switcher` | `switcher:open` |
| `obsidian.command-palette` | `command-palette:open` |

### 命令列表

可通过命令面板（`Ctrl/Cmd + P`）调用以下命令：

| 命令 | 说明 |
| :--- | :--- |
| `Hardware Deck Bridge: 重新连接桌面硬件桥` | 立即重新连接当前配置的本地 IPC 端点。 |
| `Hardware Deck Bridge: 查看桌面硬件桥连接状态` | 弹窗展示当前桥接连接状态与生效中的端点路径。 |

### 配置说明

- **桌面桥连接**：
  - **启用桌面桥连接**：随时开关本地桥连接，或点击 **重新连接** 立即重连。实时状态徽章、生效端点路径与最近触发记录会在原位自动刷新。
  - **显示底部状态栏指示**：控制是否在窗口底部显示状态栏指示器（点击状态栏文字可直达插件设置页）。
  - **本地端点模式**：支持使用系统默认私有端点路径，或切换为 **自定义本地端点** 指定你自己的私有 Socket / 命名管道。
- **命令白名单（当前库）**：
  - 支持按别名、命令 ID 或显示名称实时过滤。
  - 工具栏提供 **添加命令**、**导入 / 导出** 与 **恢复默认**。
  - 每条白名单行内支持直接编辑 Intent 别名、一键复制别名、立即试运行该命令以及移除。

---

## 桌面桥端点与 Wire 协议（v1）

Hardware Deck Bridge 作为客户端连接到你本机宏键盘桌面软件运行的本地 IPC 服务（如 MiraBox Bridge Hub，或任意自定义的 Stream Deck / 本地桥接程序）。

### 默认端点

- **macOS**：`~/Library/Application Support/MiraBoxBridge/Obsidian/r/bridge.sock`
- **Linux**：`$XDG_RUNTIME_DIR/.mirabox-bridge/obsidian/bridge.sock`（回退 `~/.mirabox-bridge/obsidian/bridge.sock`）
- **Windows**：`\\.\pipe\mirabox-obsidian-bridge`

你也可以在设置中将 **本地端点模式** 切换为 **自定义本地端点**。

### Wire v1 协议（NDJSON，单行上限 1024 字节）

1. **握手（Handshake）**
   - 插件 → 桌面桥：`{"type":"hello","version":1}`
   - 桌面桥 → 插件：`{"type":"ready","version":1}`
2. **两阶段聚焦派发（Two-phase focused dispatch）**
   - 桌面桥 → 全部已连接文档库：`{"type":"probe","requestId":"<uuid-v4>","intent":"<alias>","deadlineMs":<epoch-ms>}`
   - 每个文档库 → 桌面桥：
     - 当前聚焦且在白名单内：`{"type":"offer","requestId":"<uuid-v4>","status":"eligible","ticket":"<uuid-v4>"}`
     - 后台窗口：`{"type":"offer","requestId":"<uuid-v4>","status":"not_focused"}`
     - 当前聚焦但未放行 / 命令未注册：`{"type":"offer","requestId":"<uuid-v4>","status":"command_unavailable"}`
   - 桌面桥（仅当**恰好只有一个**窗口返回 `eligible`）→ 目标文档库：
     - `{"type":"commit","requestId":"<uuid-v4>","ticket":"<uuid-v4>"}`
   - 目标文档库 → 桌面桥：
     - `{"type":"result","requestId":"<uuid-v4>","ticket":"<uuid-v4>","status":"accepted"|"target_changed"|"command_unavailable"|"unconfirmed"}`

### 无硬件本地自测（最小 Node.js 桥脚本）

无需实体宏键盘，审稿人或开发者可在几秒内用下方脚本完成端到端协议验证：

```js
// 运行方式：node demo-bridge.mjs（macOS/Linux，创建私有 0700/0600 Socket）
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

## 隐私与安全

- **100% 离线运行**：零外网请求、零遥测上报、零远程代码加载。
- **不访问笔记数据**：插件从不读取、写入、索引或传输任何笔记正文与文件名。
- **严格操作系统权限**：在 macOS / Linux 下拒绝连接权限过宽（非 `0700`/`0600`）或包含软链目录的本地 Socket。
- **干净的生命周期回收**：卸载插件时自动清理所有事件监听器、定时器、状态栏元素与 Socket 连接。

---

## 常见问题解答（FAQ）

**Q：可以同时打开多个 Obsidian 文档库吗？**  
A：可以。每个库以客户端身份连接至同一个本地桌面桥，不会发生端口冲突，且每次按键只会精准触发当前处于聚焦状态的窗口。

**Q：为什么状态栏一直显示“等待桌面桥上线”？**  
A：说明当前配置的本地 Socket 或命名管道尚未有桌面桥程序监听。启动你的宏键盘桌面桥（或运行上方的 Node.js 自测脚本）后，插件会自动完成重连。

**Q：为什么在 macOS / Linux 上填写自定义 Unix Socket 路径时提示权限错误？**  
A：出于本机安全隔离考虑，Socket 所在父目录必须为 `0700`（且不能是软链接），Socket 文件必须为 `0600` 且属主为当前登录用户。

---

## 支持与反馈

如遇到问题或有功能建议，欢迎前往 [GitHub Issues](https://github.com/Lemon695/obsidian-hardware-deck-bridge/issues) 提交反馈。

## 本地开发

```bash
npm install
npm run lint        # ESLint + eslint-plugin-obsidianmd
npm run lint:compat # Obsidian 官方兼容规则严格检查
npm run build       # TypeScript 严格检查 + esbuild 生产打包（main.js）
npm test            # 单元测试 + 本地 Unix Socket 集成测试
```

## 开源协议

MIT
