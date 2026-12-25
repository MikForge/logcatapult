/**
 * @file 扩展适配层管理器
 * @description
 * 负责通过原生 ESM `import()` 动态加载 `config.yaml` 中配置的外部 `.js` / `.mjs` 解析脚本，
 * 并在采集管线中按声明顺序串联执行解析插件与预留的面板适配器钩子。
 */

import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { PanelConfig } from "../config.ts";
import type { LogEntry } from "../logcat/parser.ts";
import type { LogParserPlugin, LogSessionContext, PanelAdapter } from "./types.ts";

/**
 * 将外部脚本模块的导出值归一化为标准 {@link LogParserPlugin}。
 *
 * 兼容以下三种常见写法，降低扩展脚本编写门槛：
 * 1. `export default { name: "my-parser", onLogEntry(entry) { ... } }`
 * 2. `export const plugin = { name: "my-parser", onLogEntry(entry) { ... } }`
 * 3. `export default function (entry) { ... }`（简写函数模式）
 */
function normalizeParserModule(moduleExports: Record<string, unknown>, scriptPath: string): LogParserPlugin {
  const fallbackName = path.basename(scriptPath);
  const candidate = moduleExports.default ?? moduleExports.plugin;

  if (typeof candidate === "function") {
    return {
      name: fallbackName,
      onLogEntry: candidate as LogParserPlugin["onLogEntry"],
    };
  }

  if (
    typeof candidate === "object" &&
    candidate !== null &&
    "onLogEntry" in candidate &&
    typeof (candidate as Record<string, unknown>).onLogEntry === "function"
  ) {
    const obj = candidate as Partial<LogParserPlugin> & Pick<LogParserPlugin, "onLogEntry">;
    return {
      name: typeof obj.name === "string" && obj.name.trim() ? obj.name.trim() : fallbackName,
      onSessionStart: obj.onSessionStart,
      onLogEntry: obj.onLogEntry,
      onSessionEnd: obj.onSessionEnd,
    };
  }

  throw new Error(
    `解析脚本 "${scriptPath}" 未导出合法的插件对象或函数（需包含 default / plugin 导出）。`,
  );
}

/**
 * 适配层管理器
 */
export class AdapterManager {
  private readonly parsers: LogParserPlugin[] = [];
  private readonly panelAdapters: PanelAdapter[] = [];
  private readonly panelConfig: PanelConfig;

  constructor(panelConfig: PanelConfig) {
    this.panelConfig = panelConfig;
  }

  /**
   * 已加载的外部解析插件名称列表。
   */
  get loadedParserNames(): string[] {
    return this.parsers.map((plugin) => plugin.name);
  }

  /**
   * 按配置路径列表动态加载所有外部解析脚本。
   */
  async loadParsers(parserPaths: readonly string[]): Promise<void> {
    this.parsers.length = 0;

    for (const scriptPath of parserPaths) {
      if (!existsSync(scriptPath)) {
        throw new Error(`配置的解析脚本不存在：${scriptPath}`);
      }
      // 在 Windows 上动态 import 绝对路径必须先通过 pathToFileURL 转为 file:// URL
      const moduleUrl = pathToFileURL(scriptPath).href;
      const loadedModule = (await import(moduleUrl)) as Record<string, unknown>;
      const plugin = normalizeParserModule(loadedModule, scriptPath);
      this.parsers.push(plugin);
      console.log(`[adapters] 已加载解析插件：${plugin.name} (${scriptPath})`);
    }

    if (this.panelConfig.enabled) {
      console.log(
        `[adapters] 面板扩展配置已开启（${this.panelConfig.host}:${this.panelConfig.port}），当前为接口预留阶段。`,
      );
    }
  }

  /**
   * 注册实时面板适配器（供后续 Web/WebSocket 面板扩展调用）。
   */
  registerPanelAdapter(adapter: PanelAdapter): void {
    this.panelAdapters.push(adapter);
  }

  /**
   * 通知所有插件与面板适配器会话开始。
   */
  async notifySessionStart(ctx: LogSessionContext): Promise<void> {
    for (const parser of this.parsers) {
      await parser.onSessionStart?.(ctx);
    }
    for (const panel of this.panelAdapters) {
      await panel.onSessionStart?.(ctx);
    }
  }

  /**
   * 将单条日志依次送入所有解析插件进行清洗/改写/丢弃，并分发给面板适配器。
   *
   * @returns 最终应写入磁盘的日志条目；若任一插件返回 `null` 则返回 `null` 表示丢弃
   */
  async processEntry(entry: LogEntry, ctx: LogSessionContext): Promise<LogEntry | null> {
    let current: LogEntry = entry;

    for (const parser of this.parsers) {
      const result = await parser.onLogEntry(current, ctx);
      if (result === null) {
        return null;
      }
      if (result !== undefined) {
        current = result;
      }
    }

    for (const panel of this.panelAdapters) {
      await panel.onLogEntry?.(current, ctx);
    }

    return current;
  }

  /**
   * 通知所有插件与面板适配器会话结束。
   */
  async notifySessionEnd(ctx: LogSessionContext): Promise<void> {
    for (const parser of this.parsers) {
      await parser.onSessionEnd?.(ctx);
    }
    for (const panel of this.panelAdapters) {
      await panel.onSessionEnd?.(ctx);
    }
  }
}
