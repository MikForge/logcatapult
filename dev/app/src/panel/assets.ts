/**
 * @file Web 面板静态资源双模式加载器
 * @description
 * - 单文件打包模式（`dist/index.mjs`）：直接返回 esbuild `define` 在编译期内联的字符串常量，无需外部静态目录；
 * - 源码直跑模式（`node dev/app/src/index.ts --panel`）：从磁盘 `./ui/` 目录实时读取，方便前端迭代调试。
 */

import { readFileSync } from "node:fs";

declare const __BUNDLED_PANEL_HTML__: string | undefined;
declare const __BUNDLED_PANEL_CSS__: string | undefined;
declare const __BUNDLED_PANEL_JS__: string | undefined;

export function getPanelHtml(): string {
  if (typeof __BUNDLED_PANEL_HTML__ === "string") {
    return __BUNDLED_PANEL_HTML__;
  }
  return readFileSync(new URL("./ui/index.html", import.meta.url), "utf8");
}

export function getPanelCss(): string {
  if (typeof __BUNDLED_PANEL_CSS__ === "string") {
    return __BUNDLED_PANEL_CSS__;
  }
  return readFileSync(new URL("./ui/styles.css", import.meta.url), "utf8");
}

export function getPanelJs(): string {
  if (typeof __BUNDLED_PANEL_JS__ === "string") {
    return __BUNDLED_PANEL_JS__;
  }
  return readFileSync(new URL("./ui/app.js", import.meta.url), "utf8");
}
