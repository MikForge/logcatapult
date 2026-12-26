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
import {
  buildThreadTimeLine,
  hasSameStructuredFields,
  parseThreadTimeLine,
  type LogEntry,
} from "../logcat/parser.ts";
import type { LogParserPlugin, LogSessionContext, PanelAdapter } from "./types.ts";

/** 单个插件在单次会话内前 N 次异常打印完整错误详情，之后按间隔汇总输出避免刷屏 */
const MAX_VERBOSE_PLUGIN_ERRORS = 5;
const PLUGIN_ERROR_SUMMARY_INTERVAL = 1000;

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
 * 提取错误文本消息。
 */
function formatErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * 适配层管理器
 */
export class AdapterManager {
  private readonly parsers: LogParserPlugin[] = [];
  private readonly panelAdapters: PanelAdapter[] = [];
  private readonly panelConfig: PanelConfig;
  /** 会话内每个解析插件/面板适配器的错误计数，用于限流告警 */
  private readonly errorCounts: Map<string, number> = new Map();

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
   * 启动所有已注册的实时面板适配器（单适配器异常隔离）。
   */
  async startPanels(): Promise<void> {
    for (const panel of this.panelAdapters) {
      try {
        await panel.start?.();
      } catch (error) {
        console.error(
          `[adapters] 面板适配器 "${panel.name}" 启动失败：${formatErrorMessage(error)}`,
        );
      }
    }
  }

  /**
   * 停止所有已注册的实时面板适配器（单适配器异常隔离）。
   */
  async stopPanels(): Promise<void> {
    for (const panel of this.panelAdapters) {
      try {
        await panel.stop?.();
      } catch (error) {
        console.error(
          `[adapters] 面板适配器 "${panel.name}" 停止失败：${formatErrorMessage(error)}`,
        );
      }
    }
  }

  /**
   * 通知所有插件与面板适配器会话开始，并重置错误限流计数。
   */
  async notifySessionStart(ctx: LogSessionContext): Promise<void> {
    this.errorCounts.clear();

    for (const parser of this.parsers) {
      try {
        await parser.onSessionStart?.(ctx);
      } catch (error) {
        console.error(
          `[adapters] 解析插件 "${parser.name}" onSessionStart 异常：${formatErrorMessage(error)}`,
        );
      }
    }
    for (const panel of this.panelAdapters) {
      try {
        await panel.onSessionStart?.(ctx);
      } catch (error) {
        console.error(
          `[adapters] 面板适配器 "${panel.name}" onSessionStart 异常：${formatErrorMessage(error)}`,
        );
      }
    }
  }

  /**
   * 将单条日志依次送入所有解析插件进行清洗/改写/丢弃，并分发给面板适配器。
   * - 支持双向同步结构化字段与 `raw` 文本（含返回新对象与原地修改两种写法）；
   * - 单个插件或面板适配器抛出异常时隔离错误并继续流转后续管线。
   *
   * @returns 最终应写入磁盘的日志条目；若任一插件返回 `null` 则返回 `null` 表示丢弃
   */
  async processEntry(entry: LogEntry, ctx: LogSessionContext): Promise<LogEntry | null> {
    let current: LogEntry = entry;

    for (const parser of this.parsers) {
      const prevSnapshot: LogEntry = {
        raw: current.raw,
        timestamp: current.timestamp,
        pid: current.pid,
        tid: current.tid,
        level: current.level,
        tag: current.tag,
        message: current.message,
      };

      let result: LogEntry | null | undefined | void;
      try {
        result = await parser.onLogEntry(current, ctx);
      } catch (error) {
        this.reportPluginError("parser", parser.name, error);
        continue;
      }

      if (result === null) {
        return null;
      }

      const candidate = result === undefined ? current : result;
      const fieldsChanged = !hasSameStructuredFields(prevSnapshot, candidate);
      const rawChanged = candidate.raw !== prevSnapshot.raw;

      if (fieldsChanged && !rawChanged) {
        current = {
          ...candidate,
          raw: buildThreadTimeLine(candidate),
        };
      } else if (rawChanged && !fieldsChanged) {
        const parsedRaw = parseThreadTimeLine(candidate.raw);
        if (parsedRaw) {
          current = candidate.meta !== undefined ? { ...parsedRaw, meta: candidate.meta } : parsedRaw;
        } else {
          current = candidate;
        }
      } else {
        current = candidate;
      }
    }

    for (const panel of this.panelAdapters) {
      try {
        await panel.onLogEntry?.(current, ctx);
      } catch (error) {
        this.reportPluginError("panel", panel.name, error);
      }
    }

    return current;
  }

  /**
   * 通知所有插件与面板适配器会话结束。
   */
  async notifySessionEnd(ctx: LogSessionContext): Promise<void> {
    for (const parser of this.parsers) {
      try {
        await parser.onSessionEnd?.(ctx);
      } catch (error) {
        console.error(
          `[adapters] 解析插件 "${parser.name}" onSessionEnd 异常：${formatErrorMessage(error)}`,
        );
      }
    }
    for (const panel of this.panelAdapters) {
      try {
        await panel.onSessionEnd?.(ctx);
      } catch (error) {
        console.error(
          `[adapters] 面板适配器 "${panel.name}" onSessionEnd 异常：${formatErrorMessage(error)}`,
        );
      }
    }
  }

  /**
   * 对高频逐行异常执行限流告警，避免坏插件刷爆终端输出。
   */
  private reportPluginError(kind: "parser" | "panel", name: string, error: unknown): void {
    const key = `${kind}:${name}`;
    const count = (this.errorCounts.get(key) ?? 0) + 1;
    this.errorCounts.set(key, count);

    const label = kind === "parser" ? "解析插件" : "面板适配器";
    if (count <= MAX_VERBOSE_PLUGIN_ERRORS) {
      console.error(
        `[adapters] ${label} "${name}" 处理日志异常（第 ${count} 次，已跳过该插件）：${formatErrorMessage(error)}`,
      );
    } else if (count % PLUGIN_ERROR_SUMMARY_INTERVAL === 0) {
      console.error(
        `[adapters] ${label} "${name}" 在当前会话中已累计异常 ${count} 次，最近错误：${formatErrorMessage(error)}`,
      );
    }
  }
}
