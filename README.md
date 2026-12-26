# logcatapult

以 @yume-chan/adb 为核心协议与流控底座，通过 @yume-chan/adb-server-node-tcp 连接本机原生 adb 守护进程（支持内置二进制兜底），在保持稳定设备连接、PID 过滤与流式落盘的同时，为后续扩展解析脚本和面板预留统一适配层。

> 详细使用指南（含免安装绿色包上手、场景配置、CLI 参数速查、自定义解析脚本与 FAQ）请参阅 [USAGE.md](./USAGE.md)。

## 核心特性

- **协议与背压流控**：基于 `@yume-chan/adb` 与 `@yume-chan/adb-server-node-tcp` 流式消费 `logcat -v threadtime`，异步背压直通磁盘写入流，避免高吞吐日志积压内存。
- **内置二进制兜底与断线自愈**：连接本机 ADB Server 失败时，自动优先调用 `dev/libs/` 下的内置 `adb` 拉起守护进程；设备拔插或断线后按配置间隔自动重连。
- **动态 PID 追踪与多维过滤**：支持按应用包名动态追踪 PID（App 冷启动或崩溃重启变更 PID 时自动刷新），并支持静态 PID 列表、Tag 白名单及最低日志级别（`V` ~ `F`）过滤。
- **流式轮转落盘**：内存定时/定量缓冲刷盘，严格监听 `WriteStream` 的 `drain` 事件；单文件达到 `maxFileSizeMB` 自动切分轮转，收到 `SIGINT` / `SIGTERM` 时优雅刷盘退出。
- **轻量原生启动器 + 外置 JS 热替换**：提供纯 Go 标准库编译的最外层启动器（`logcatapult` / `logcatapult.exe`），优先调用 `dev/libs/` 下的便携 Node 运行外部 JS（修改 JS 无需重编可执行文件），并支持动态加载外部自定义解析脚本。

## 快速开始（`git clone` 即刻使用，免 `npm install`）

仓库已包含内联全部依赖与前端界面的单文件引擎 `dev/app/dist/index.mjs`（约 630 KB）。其他人克隆仓库后**无需安装 Node.js、Go、Android SDK，也不用执行 `npm install`**：

```bash
# macOS / Linux：一键启动 Web 控制台并自动打开浏览器
git clone https://github.com/MikForge/logcatapult.git
cd logcatapult
./start.sh
```

```bat
:: Windows：克隆后直接双击 start.bat，或在终端执行
.\start.bat
```

常用参数透传示例：

```bash
./start.sh --devices      # 查看已连接的 Android 设备
./start.sh --cli          # 强制使用命令行采集模式
./start.sh --port 9090    # 自定义 Web 控制台监听端口
./start.sh --check        # 环境与配置自检
```

- **自动补齐运行时**：若本机无 Node.js ≥ v20，启动脚本会自动下载官方便携版 Node.js LTS（默认 `v24.24.0`，支持 `npmmirror` 备用镜像）到 `dev/libs/<platform>-<arch>/` 并隔离宿主机 `NODE_OPTIONS` / `NODE_PATH`；若本机与内置目录均无 `adb`，运行期也会自动下载官方 Android Platform-Tools。
- **macOS 首次运行**：如提示权限不足，先执行 `chmod +x start.sh`。

## 目录结构

```text
logcatapult/
├── start.sh                 # macOS / Linux 一键引导启动脚本（自动补齐便携 Node）
├── start.bat                # Windows 一键引导启动脚本（支持双击启动）
├── config.example.yaml      # 示例配置文件（提交至 Git）
├── config.yaml              # 本地真实配置（已忽略，不提交）
├── .vscode/launch.json      # VS Code / Antigravity TS 源码断点调试配置
└── dev/
    ├── bootstrap.ps1        # Windows 便携 Node.js 引导下载脚本（供 start.bat 调用）
    ├── build.sh             # macOS / Linux 一键构建（TS 编译 + 双端原生启动器）
    ├── build.bat            # Windows 一键构建（TS 编译 + logcatapult.exe）
    ├── libs/                # 内置二进制存放目录（仅保留 .gitkeep，子文件不提交）
    ├── launcher/            # 最外层 Go 轻量原生启动器源码
    ├── scripts/             # 工具脚本 TS 工程（下载官方 adb 与便携 node）
    └── app/                 # 核心业务 TS 工程（dist/index.mjs 随仓库提交供免安装启动）
```

## 开发者模式（源码调试）

### 1. 环境准备

- **Node.js >= 22.18**（推荐 **Node.js 24**，原生支持直接运行 `.ts` 源码，无需预编译 `dist/`）
- **Go >= 1.22**（仅在需要编译最外层原生启动器 `logcatapult` / `logcatapult.exe` 时需要）

安装工程依赖并准备本地配置：

```bash
cp config.example.yaml config.yaml
npm --prefix dev/scripts install
npm --prefix dev/app install
```

### 2. 按需下载内置二进制（放入 `dev/libs/`）

```bash
# 下载官方 Android Platform-Tools 中的 adb（本机未装 adb 时作兜底）
node dev/scripts/src/download-adb.ts
# 也可指定目标平台：darwin | linux | windows
node dev/scripts/src/download-adb.ts --platform windows

# 下载官方便携版 Node.js 运行时（分发给未安装 Node 的目标机器时使用）
node dev/scripts/src/download-node.ts
node dev/scripts/src/download-node.ts --platform windows --arch x64
```

### 3. 免编译运行与调试（直跑 `.ts` 源码）

```bash
# 运行环境与配置自检（无需连接真机）
node dev/app/src/index.ts --check
# 或使用 npm 脚本
npm --prefix dev/app run dev:check

# 正式启动日志采集
node dev/app/src/index.ts

# 监听源码修改自动热重启
npm --prefix dev/app run dev:watch

# 运行类型检查与自动化单元测试
npm --prefix dev/app run typecheck && npm --prefix dev/app test
npm --prefix dev/scripts run typecheck && npm --prefix dev/scripts test
(cd dev/launcher && go test -v ./...)
```

**断点调试**：在编辑器中直接打开 `dev/app/src/` 或 `dev/scripts/src/` 下的 `.ts` 文件打断点，通过 `.vscode/launch.json` 中的调试配置按 `F5` 即可单步调试。

## 编译与运行最外层启动器

需要将 TS 编译为 `dist/*.js` 并在仓库根目录生成原生可执行启动器时：

```bash
# macOS / Linux（同时在根目录生成 logcatapult 与 Windows 版 logcatapult.exe）
./dev/build.sh
```

```bat
:: Windows（在根目录生成 logcatapult.exe）
dev\build.bat
```

启动器常用参数：

```bash
# 默认读取同级目录下的 ./config.yaml 启动采集
./logcatapult

# 自检配置、Node 运行时来源、内置 ADB 状态与已加载插件
./logcatapult --check

# 指定自定义配置文件
./logcatapult --config ./my-config.yaml

# 查看启动器寻址到的根目录、Node 运行时路径及默认入口 JS
./logcatapult --launcher-info

# 使用最外层启动器直接调用任意外部 JS 脚本
./logcatapult --script ./custom-task.mjs arg1 arg2
```

## 设备发现与选择

```bash
# 列出当前连接的 Android 设备（含序列号、连接方式、厂商机型与 Android 版本）
./logcatapult --devices

# 仅查看 USB / 无线 TCP / 模拟器设备
./logcatapult --devices --usb
./logcatapult --devices --tcp
./logcatapult --devices --emulator

# 持续监听设备热插拔与授权状态变更（支持 --json 输出 NDJSON）
./logcatapult --devices --watch
./logcatapult --devices --json

# 采集前强制打开交互式选机菜单（多台在线设备且 onMultiple=prompt 时也会自动弹出）
./logcatapult --select

# 直接指定目标设备序列号或连接类型（选定后断线重连会锁定同一设备）
./logcatapult -s <SERIAL>
./logcatapult --usb
```

## Web 可视化控制台

```bash
# 一键启动本地 Web 控制台（默认监听 http://127.0.0.1:15037，端口被占用时自动顺延切换）
./logcatapult --panel

# 显式指定监听端口
./logcatapult --ui --port 9090
```

控制台内置实时设备发现与热插拔切换、无线调试连接/配对、应用启停清数据、按键/文本/DeepLink 注入、实时截屏预览、APK 拖拽安装、实时 Logcat 多维过滤与书签导出、一键 **「获取崩溃日志」**（聚合 `logcat -b crash` 与 `dumpsys dropbox`）以及底部常驻的 **「设备 Shell / 宿主机 ADB」命令执行台**。前端资源已内联打包进单文件 `dist/index.mjs`，无需额外静态目录。

## 免安装绿色分发给其他电脑

核心业务会通过 `esbuild` 合并为单个免 `node_modules` 的 `index.mjs`；配合锁定的官方 LTS 便携版 Node（默认 `v24.24.0`）、内置 `adb` 与 Go 原生启动器（自动按 `<os>-<arch>` 寻址并剥离宿主机 `NODE_OPTIONS` / `NODE_PATH` 污染），对方电脑无需安装 Node、Android SDK 或 Go，解压即可运行：

```bash
# 一键生成目标平台免安装绿色目录（输出到 release/logcatapult-<platform>-<arch>/）
node dev/scripts/src/package-release.ts --platform windows --arch x64
node dev/scripts/src/package-release.ts --platform darwin --arch arm64
node dev/scripts/src/package-release.ts --platform linux --arch x64
```

生成的绿色目录结构：

```text
logcatapult-windows-x64/
├── logcatapult.exe              # 纯 Go 原生启动器
├── config.yaml                  # 配置文件
├── app/dist/index.mjs           # 单文件核心引擎（无需 node_modules，仍支持动态加载外置插件）
└── libs/windows-x64/            # 内置便携 Node 与兜底 ADB（自动隔离对方电脑 Node 版本）
    ├── node.exe
    ├── adb.exe
    ├── AdbWinApi.dll
    └── AdbWinUsbApi.dll
```

## 扩展自定义解析脚本

在 `config.yaml` 的 `adapters.parsers` 中配置外部 `.js` / `.mjs` 脚本路径，即可在不改动核心代码的前提下对日志条目做二次结构化提取、改写或丢弃过滤：

```yaml
adapters:
  parsers:
    - "./my-parser.mjs"
```

示例 `my-parser.mjs`：

```js
export default {
  name: "sample-parser",
  onSessionStart(ctx) {
    console.log("开始采集设备:", ctx.serial);
  },
  onLogEntry(entry) {
    // 返回 null 表示丢弃该条日志，不落盘
    if (entry.message.includes(" noisy-heartbeat ")) {
      return null;
    }
    // 附加结构化元数据（落盘时自动追加到行尾 meta 字段）
    if (entry.level === "E") {
      return { ...entry, meta: { alert: true } };
    }
    // 返回 undefined 保持原样输出
  },
};
```
