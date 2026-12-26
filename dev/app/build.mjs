/**
 * @file 单文件 ESM 打包脚本
 * @description
 * 使用 esbuild 将 `@logcatapult/app`、全部纯 JS 运行依赖（`@yume-chan/*` 与 `yaml`）
 * 以及 Web 控制台前端资源（HTML/CSS/JS）内联打包为单个免 `node_modules` 的 `dist/index.mjs`，
 * 同时保留运行时动态 `import()` 以便继续加载外部自定义 `.js` / `.mjs` 解析插件。
 */

import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const appDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(appDir, "dist");
const uiDir = path.join(appDir, "src", "panel", "ui");

const panelHtml = readFileSync(path.join(uiDir, "index.html"), "utf8");
const panelCss = readFileSync(path.join(uiDir, "styles.css"), "utf8");
const panelJs = readFileSync(path.join(uiDir, "app.js"), "utf8");

rmSync(distDir, { recursive: true, force: true });

await build({
  absWorkingDir: appDir,
  entryPoints: ["src/index.ts"],
  outfile: "dist/index.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  sourcemap: true,
  logLevel: "info",
  define: {
    __BUNDLED_PANEL_HTML__: JSON.stringify(panelHtml),
    __BUNDLED_PANEL_CSS__: JSON.stringify(panelCss),
    __BUNDLED_PANEL_JS__: JSON.stringify(panelJs),
  },
  // yaml 在 Node 环境下走 CJS 入口并内部调用 require('process') / require('buffer')，
  // 输出 ESM 时必须通过 createRequire 注入 require 垫片，否则运行会抛 Dynamic require 错误。
  banner: {
    js: 'import { createRequire as __logcatapultCreateRequire } from "node:module"; const require = __logcatapultCreateRequire(import.meta.url);',
  },
});
