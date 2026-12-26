/**
 * @file 单文件 ESM 打包脚本
 * @description
 * 使用 esbuild 将 `@logcatapult/app` 及其全部纯 JS 运行依赖（`@yume-chan/*` 与 `yaml`）
 * 打包为单个免 `node_modules` 的 `dist/index.mjs`，保留运行时动态 `import()` 以便继续
 * 加载外部自定义 `.js` / `.mjs` 解析插件。
 */

import { rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const appDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(appDir, "dist");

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
  // yaml 在 Node 环境下走 CJS 入口并内部调用 require('process') / require('buffer')，
  // 输出 ESM 时必须通过 createRequire 注入 require 垫片，否则运行会抛 Dynamic require 错误。
  banner: {
    js: 'import { createRequire as __logcatapultCreateRequire } from "node:module"; const require = __logcatapultCreateRequire(import.meta.url);',
  },
});
