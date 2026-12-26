# Logcatapult 使用说明

本文档面向三类使用者：

1. **普通使用者 / 测试人员（免安装绿色包）**：拿到打包好的绿色压缩包后，无需联网下载任何东西，解压即用。
2. **协作同事（`git clone` 即刻使用）**：直接克隆仓库后运行 `./start.sh` 或双击 `start.bat`，无需安装 Node.js / Go / Android SDK 或执行 `npm install`，脚本会自动按需补齐便携版 Node 与官方 ADB。
3. **开发者**：从源码运行、调整采集配置、编写自定义解析脚本，以及为其他平台一键打包绿色分发目录。

---

## 零、`git clone` 即刻使用（免 `npm install`）

仓库已随附单文件打包产物 `dev/app/dist/index.mjs`（内联全部 JS 依赖与 Web 前端界面）。克隆仓库后即可直接启动：

```bash
# macOS / Linux（默认启动 Web 控制台并尝试自动打开浏览器）
git clone https://github.com/MikForge/logcatapult.git
cd logcatapult
./start.sh
```

```bat
:: Windows：直接双击根目录 start.bat，或在终端执行
.\start.bat
```

常用参数透传示例：

```bash
./start.sh --devices      # 列出已连接 Android 设备
./start.sh --cli          # 强制进入命令行采集模式（覆盖 config.yaml 中的 panel.enabled）
./start.sh --port 9090    # 自定义 Web 控制台端口
./start.sh --check        # 运行环境与配置自检
```

- 未检测到 Node.js ≥ v20 时，`./start.sh` / `start.bat` 会自动下载官方 LTS 便携版 Node.js（默认 `v24.24.0`，官方源失败时自动切换 `npmmirror` 镜像）至 `dev/libs/<platform>-<arch>/`，并剥离宿主机 `NODE_OPTIONS` / `NODE_PATH` 环境变量。
- 未检测到系统 `adb` 且内置目录也无 `adb` 时，程序会在首次启动 ADB Server 或执行宿主机 ADB 命令时自动下载官方 Platform-Tools 到 `dev/libs/<platform>-<arch>/`（`linux-arm64` 因官方无 ARM64 预编译包，请使用系统包管理器安装 `adb`）。
- 环境变量开关：`LOGCATAPULT_NODE_MIRROR`（自定义 Node 镜像源）、`LOGCATAPULT_NO_AUTO_DOWNLOAD=1`（禁用自动下载 ADB）、`LOGCATAPULT_NO_OPEN=1`（禁止自动打开浏览器）。

---

## 一、方式一：免安装绿色包使用（推荐给测试 / 其他电脑）

### 1. 目录文件说明

解压绿色包（例如 `logcatapult-windows-x64/` 或 `logcatapult-darwin-arm64/`）后，目录内容如下：

```text
logcatapult-<platform>-<arch>/
├── logcatapult(.exe)            # 主程序启动器（双击或命令行运行）
├── config.yaml                  # 采集配置文件（用任意文本编辑器修改）
├── USAGE.md                     # 本使用说明
├── app/dist/index.mjs           # 单文件核心引擎（无 node_modules，支持外置插件）
├── libs/<platform>-<arch>/      # 内置便携版 Node 运行时与兜底 ADB
│   ├── node(.exe)               # 自动隔离对方电脑上的 Node 版本
│   └── adb(.exe)                # Windows 下同时包含 AdbWinApi.dll / AdbWinUsbApi.dll
└── logs/                        # 运行后自动生成的日志输出目录
```

> **macOS 首次运行提示**：如果 macOS 弹出“无法验证开发者”或安全拦截，在终端进入解压目录执行一次：
> ```bash
> xattr -cr .
> ```

### 2. 手机端准备

1. 在 Android 手机上打开 **设置 → 关于手机**，连续点击 **版本号** 7 次开启开发者模式。
2. 进入 **设置 → 开发者选项**，打开 **USB 调试**（部分厂商手机需同时打开“USB 调试（安全设置）”）。
3. 用数据线连接电脑（或通过无线调试 / `adb connect <IP>:<端口>` 连接）；手机弹出“是否允许 USB 调试？”时勾选“一律允许”并点击 **允许**。

### 3. 三步快速上手

#### 第一步：查看并确认设备

在解压目录打开终端（Windows 用 PowerShell 或 CMD，macOS / Linux 用 Terminal）：

```bash
# macOS / Linux
./logcatapult --devices

# Windows
.\logcatapult.exe --devices
```

输出会展示每台设备的序列号（`SERIAL`）、连接状态（`STATE`）、连接方式（`usb` / `tcp` / `emulator`）、厂商机型以及 Android 版本。

- 若想实时盯着手机插拔和授权变化：
  ```bash
  ./logcatapult --devices --watch
  ```
- 若只需要看特定类型设备：
  ```bash
  ./logcatapult --devices --usb
  ./logcatapult --devices --tcp
  ./logcatapult --devices --emulator
  ```
- 若要给脚本消费（JSON / NDJSON）：
  ```bash
  ./logcatapult --devices --json
  ./logcatapult --devices --watch --json
  ```

#### 第二步：选择设备并启动日志采集

```bash
# 默认模式：1 台在线设备直接连接；多台在线设备时自动弹出交互选择菜单
./logcatapult

# Windows
.\logcatapult.exe
```

常用指定方式：

```bash
# 强制弹出交互式选机菜单（支持输编号、输序列号、回车默认选 [1]、r 刷新、q 退出）
./logcatapult --select

# 直接指定目标设备序列号（覆盖 config.yaml 中的 device.serial）
./logcatapult -s <SERIAL>

# 仅从指定连接方式中选机
./logcatapult --usb
./logcatapult --tcp
./logcatapult --emulator
```

> **防窜台锁定**：一旦在启动时选定了某台设备，后续即使数据线松动重插或手机重启，重连时依然只会锁定该序列号，不会误连到旁边其他设备。

#### 第三步：停止采集与查看日志

- 在终端按 `Ctrl+C`（或发送 `SIGTERM`），程序会自动将内存缓冲区残留日志完整刷入磁盘后安全退出。
- 采集到的日志保存在同级 `logs/` 目录下，默认文件名格式为 `{date}_{serial}.log`（例如 `2026-12-26_R5CT1234ABC.log`），超过单文件大小上限时会依次切分为 `.1.log`、`.2.log`。

---

## 二、常见采集场景配置示例（修改 `config.yaml`）

修改根目录的 `config.yaml` 后重新运行即可生效，无需重新编译或打包。

### 场景 A：只抓指定 App（默认推荐）

```yaml
filter:
  packageName: "com.example.app"  # 替换为目标 App 包名
  includeSubprocesses: true       # 自动包含 com.example.app:remote 等子进程
  pidPollIntervalMs: 1500         # 动态追踪 PID 的轮询间隔（毫秒）
  exitedPidGraceMs: 5000          # 进程崩溃/退出后保留旧 PID 的宽限期（毫秒）
  minLevel: "V"
  buffers:
    - "main"
    - "crash"
```

- 通过原始日志流拦截 `ActivityManager: Start proc`，App 冷启动时即可瞬时捕获新 PID，避免丢失首屏启动日志。
- 自动识别 Native Tombstone（`DEBUG >>> <包名> <<<`）并临时放行 `crash_dump` 辅助进程，避免崩溃回溯堆栈被 PID 过滤误丢。

### 场景 B：抓整机全量日志，或只抓警告与错误

```yaml
filter:
  packageName: ""   # 留空且 pids 为空时，放行整机所有进程
  pids: []
  tags: []          # 留空表示不过滤 Tag；也可填 ["ActivityManager", "MyTag"]
  minLevel: "W"     # 只采集 W / E / F（A、S 统一归类为 F）
  buffers:
    - "main"
    - "system"
    - "crash"
```

### 场景 C：跳过历史缓存，只抓当前时刻起的新日志

```yaml
filter:
  sinceNow: true    # 首次连接时使用 logcat -T 1 跳过手机环形缓冲区旧日志
```

> 若断线重连，即使 `sinceNow: false`，程序也会基于已记录的断点时间戳自动使用 `-T` 增量续采并对同毫秒边界行去重（极旧 ROM 不支持 `-T` 时自动回退客户端水位线过滤）。

### 场景 D：长时间压测 / 过夜防爆盘

```yaml
output:
  dir: "./logs"
  filePattern: "{date}_{serial}.log"  # 含 {date} 时跨零点自动切分新文件
  maxFileSizeMB: 50                   # 单文件满 50MB 自动轮转
  maxFiles: 10                        # 单组日志最多保留 10 个文件，超出自动删最旧
  flushIntervalMs: 1000               # 定时刷盘间隔（毫秒）
```

### `config.yaml` 完整字段速查表

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| `adb.host` | `"127.0.0.1"` | ADB Server 地址（远端地址不会误拉起本机 `adb`） |
| `adb.port` | `5037` | ADB Server 监听端口（1 ~ 65535） |
| `adb.fallbackBinaryPath` | `"./dev/libs/adb"` | 内置兜底 `adb` 路径（默认路径会自动按多架构 `libs/` 探测） |
| `adb.autoStartServer` | `true` | 本机 5037 连接失败时是否自动执行 `adb start-server` |
| `adb.reconnectIntervalMs` | `3000` | 断线或等待设备时的重试间隔（毫秒） |
| `device.serial` | `""` | 指定设备序列号；留空按策略自动选择 |
| `device.transport` | `"any"` | 限制连接方式：`any` / `usb` / `tcp` / `emulator` |
| `device.onMultiple` | `"prompt"` | 多台在线设备并存策略：`prompt`（交互选机）/ `first`（首台）/ `error`（报错退出） |
| `filter.packageName` | `""`（示例 `"com.example.app"`） | 按应用包名动态追踪并过滤 PID |
| `filter.includeSubprocesses` | `true` | 按包名追踪时是否自动包含 `packageName:subproc` 子进程 |
| `filter.pidPollIntervalMs` | `1500` | 动态 PID 轮询间隔（毫秒） |
| `filter.exitedPidGraceMs` | `5000` | 进程退出/崩溃后保留旧 PID 的宽限期（毫秒，`0` 表示关闭） |
| `filter.sinceNow` | `false` | 首次连接是否跳过历史环形缓冲区 |
| `filter.pids` | `[]` | 额外指定的固定 PID 正整数列表 |
| `filter.tags` | `[]` | Tag 白名单；为空数组表示放行全部 Tag |
| `filter.minLevel` | `"V"` | 最低日志级别：`V` / `D` / `I` / `W` / `E` / `F` |
| `filter.buffers` | `["main", "crash"]` | 采集的 Logcat 缓冲区列表 |
| `output.dir` | `"./logs"` | 日志输出目录（相对路径基于最外层可执行文件所在目录） |
| `output.filePattern` | `"{date}_{serial}.log"` | 文件名模板，支持 `{date}` 和 `{serial}` 占位符 |
| `output.maxFileSizeMB` | `100` | 单文件轮转大小上限（MB） |
| `output.maxFiles` | `0` | 单组日志保留的最大轮转文件数（`0` 表示不限制） |
| `output.flushIntervalMs` | `1000` | 内存缓冲区定时刷盘间隔（毫秒） |
| `adapters.parsers` | `[]` | 外部自定义解析脚本路径列表（支持 `.js` / `.mjs`） |
| `adapters.panel.enabled` | `false` | 是否默认自动启动 Web 可视化控制台 |
| `adapters.panel.host` | `"127.0.0.1"` | Web 控制台监听地址 |
| `adapters.panel.port` | `15037` | Web 控制台监听端口（未显式传 `--port` 且端口被占用时自动顺延切换） |

---

## 三、命令行参数与环境变量速查表

### 通用与采集参数

| 参数 | 说明 |
| --- | --- |
| `--panel`, `--ui` | 启动本地 Web 可视化控制台（设备管理、实时 Logcat、崩溃日志、ADB 工具箱与底部命令台） |
| `--host <host>` | 覆盖 Web 控制台监听地址（默认读取 `adapters.panel.host`） |
| `--port <port>` | 覆盖 Web 控制台监听端口（默认读取 `adapters.panel.port`） |
| `--devices`, `--list-devices` | 列出当前连接的 Android 设备（含型号、连接方式、系统版本与状态） |
| `-w`, `--watch` | 配合 `--devices` 使用，实时监听设备热插拔与授权状态变更 |
| `--json` | 配合 `--devices` 使用，输出 JSON（搭配 `--watch` 输出 NDJSON） |
| `-s`, `--serial <serial>` | 指定目标设备序列号（覆盖 `config.yaml`） |
| `-d`, `--usb` | 仅筛选 USB 连接设备（与 `--tcp` / `--emulator` 互斥） |
| `--tcp` | 仅筛选 TCP / 无线调试设备（与 `--usb` / `--emulator` 互斥） |
| `-e`, `--emulator` | 仅筛选模拟器设备（与 `--usb` / `--tcp` 互斥） |
| `-i`, `--select` | 强制打开交互式终端菜单选择目标设备 |
| `--config <path>` | 指定自定义配置文件路径（默认读取同级目录 `./config.yaml`） |
| `--check` | 运行环境与配置自检（不连接真机即可验证启动器、Node、ADB 与插件） |
| `-v`, `--version` | 输出版本号 |
| `-h`, `--help` | 输出帮助信息 |

### 启动器专用参数与环境变量

| 参数 / 环境变量 | 说明 |
| --- | --- |
| `--launcher-info` | 打印启动器定位到的 `rootDir`、`nodeBinary`、`nodeVersion` 与 `defaultScript` |
| `--script <path> [args...]` | 借用启动器内置的便携 Node 直接执行任意外部 JS/MJS（或 Node >= 22.18 下的 TS）脚本 |
| `LOGCATAPULT_NODE` | 显式指定自定义 Node 可执行文件路径（优先级最高，仍会执行版本校验） |
| `LOGCATAPULT_KEEP_NODE_OPTIONS=1` | 默认使用内置 Node 时会剥离宿主机的 `NODE_OPTIONS` 与 `NODE_PATH` 防污染；设为 `1` 可保留 |

---

## 四、编写外部自定义解析脚本（`adapters.parsers`）

在 `config.yaml` 中添加外部脚本路径（相对于最外层目录或使用绝对路径）：

```yaml
adapters:
  parsers:
    - "./my-parser.mjs"
```

### 支持的 3 种导出形态

1. **默认导出对象**（完整生命周期）：`export default { name: "...", onSessionStart, onLogEntry, onSessionEnd }`
2. **命名导出 `plugin`**：`export const plugin = { name: "...", onLogEntry(entry, ctx) { ... } }`
3. **极简默认函数**：`export default function (entry, ctx) { ... }`

### 实用示例

```js
// my-parser.mjs
export default {
  name: "my-parser",
  onSessionStart(ctx) {
    console.log(`开始采集 ${ctx.serial} -> ${ctx.logFilePath}`);
  },
  onLogEntry(entry) {
    // 1. 返回 null：丢弃高频噪音，不落盘
    if (entry.message.includes("heartbeat-ping")) {
      return null;
    }

    // 2. 改写字段（如脱敏）：落盘行会自动同步更新
    if (entry.message.includes("token=")) {
      return {
        ...entry,
        message: entry.message.replace(/token=[^\s&]+/g, "token=***"),
      };
    }

    // 3. 附加结构化元数据：自动追加在落盘行尾 `| meta={...}`
    if (entry.level === "E" || entry.level === "F") {
      return { ...entry, meta: { alert: true } };
    }

    // 4. 返回 undefined：保持原样输出
  },
  onSessionEnd(ctx) {
    console.log(`会话结束：${ctx.serial}`);
  },
};
```

> **异常隔离**：单条日志处理时某个插件抛异常会被自动捕获隔离，不会拖死主采集进程（前 5 次打印详细错误，之后每 1000 次汇总告警）。

---

## 五、方式二：开发者源码运行、测试与一键打包分发

### 1. 环境准备

- **Node.js >= 22.18**（原生支持直接运行 `.ts` 源码）
- **Go >= 1.22**（仅在编译启动器或一键打包绿色分发目录时需要）

```bash
cp config.example.yaml config.yaml
npm --prefix dev/app ci
npm --prefix dev/scripts ci
```

### 2. 免编译直跑与测试

```bash
# 自检 / 查看设备 / 启动采集
node dev/app/src/index.ts --check
node dev/app/src/index.ts --devices
node dev/app/src/index.ts

# 热重启开发模式
npm --prefix dev/app run dev:watch

# 运行全部类型检查与单元测试
npm --prefix dev/app run typecheck && npm --prefix dev/app test
npm --prefix dev/scripts run typecheck && npm --prefix dev/scripts test
(cd dev/launcher && go test -v ./...)
```

### 3. 本地编译与一键生成免安装绿色包

```bash
# 编译单文件 dev/app/dist/index.mjs 及根目录宿主机 logcatapult + Windows logcatapult.exe
./dev/build.sh
# Windows 下运行：dev\build.bat

# 一键下载对应平台的便携 Node LTS (默认 v24.24.0) 与官方 ADB，并输出免安装绿色目录到 release/
node dev/scripts/src/package-release.ts --platform windows --arch x64
node dev/scripts/src/package-release.ts --platform darwin --arch arm64
node dev/scripts/src/package-release.ts --platform linux --arch x64

# 仅复用 dev/libs/ 本地缓存打包（离线模式）
node dev/scripts/src/package-release.ts --no-download
```

也可以单独下载运行时缓存到 `dev/libs/`：

```bash
node dev/scripts/src/download-node.ts --platform windows --arch x64
node dev/scripts/src/download-adb.ts --platform windows
```

---

## 六、常见问题排查（FAQ）

### 1. 设备列表显示 `unauthorized` 或 `offline` 怎么办？
- `unauthorized`：解锁手机屏幕，在弹出的“允许 USB 调试”对话框中点击允许；若正在 `--select` 交互菜单中，输入 `r` 回车即可刷新状态。如果一直不弹窗，尝试在手机开发者选项中点击“撤销 USB 调试授权”后重插数据线。
- `offline`：尝试重新插拔数据线、更换 USB 接口或数据线；无线调试设备可重新执行 `adb connect`。

### 2. 其他电脑装了老版本 Node（如 Node 14/16/18），会不会冲突？
- 使用免安装绿色包时**完全不会冲突**：启动器会强制优先调用包内 `libs/<platform>-<arch>/node(.exe)`，并自动剥离宿主机可能残留的 `NODE_OPTIONS` / `NODE_PATH` 环境变量。
- 如果未携带内置 Node 而回退到系统 `PATH` 中的 `node`，启动器会主动执行版本校验（运行 `.mjs/.js` 至少 `v20.0.0`，直接 `--script` 跑 `.ts` 至少 `v22.18.0`），版本过低时会给出明确中文提示而不是报语法错误。

### 3. 会不会跟 Android Studio 或 `scrcpy` 抢占 USB 连接？
- **不会**。Logcatapult 平时通过 TCP Socket（`127.0.0.1:5037`）复用本机已有的 ADB Server，仅在 5037 端口未启动时调用一次内置/系统 `adb start-server` 拉起守护进程，因此可与 Android Studio、`scrcpy` 和命令行 `adb` 同时使用。

### 4. 多台设备同时连接时，不想每次手动选怎么配置？
- 若固定采集某台手机：在 `config.yaml` 设置 `device.serial: "<序列号>"`，或启动时传 `-s <序列号>`。
- 若希望无人值守脚本自动连第一台在线设备：将 `config.yaml` 中的 `device.onMultiple` 设为 `"first"`。
- 若希望在脚本里严格防误采：将 `device.onMultiple` 设为 `"error"`（检测到多台在线设备时直接报错退出）。
