/**
 * @file 扩展适配层统一接口定义
 * @description
 * 为后续扩展自定义日志解析脚本（`adapters.parsers`）和实时可视化面板（`adapters.panel`）
 * 预留稳定的契约接口，使新增插件无需修改 ADB 连接、过滤与落盘核心代码。
 */

import type { LogEntry } from "../logcat/parser.ts";

/**
 * 采集会话上下文信息
 */
export interface LogSessionContext {
  /** 当前连接的设备序列号 */
  serial: string;
  /** 本次会话主日志文件路径 */
  logFilePath: string;
  /** 会话开始时间（ISO 8601 字符串） */
  startedAt: string;
}

/**
 * 自定义日志解析脚本的返回值约定：
 * - 返回新的 {@link LogEntry}：用返回结果替换当前日志条目（可用于字段改写或附加 `meta`）；
 * - 返回 `null`：丢弃该条日志，不落盘也不推送给面板；
 * - 返回 `undefined` / `void`：保持当前日志条目原样继续流转。
 */
export type ParserPluginResult = LogEntry | null | undefined | void;

/**
 * 外部日志解析插件接口
 */
export interface LogParserPlugin {
  /** 插件名称（用于日志打印与排查） */
  name: string;
  /** 会话启动钩子（可选） */
  onSessionStart?: (ctx: LogSessionContext) => Promise<void> | void;
  /** 逐条日志处理钩子（支持异步） */
  onLogEntry: (entry: LogEntry, ctx: LogSessionContext) => Promise<ParserPluginResult> | ParserPluginResult;
  /** 会话结束钩子（可选） */
  onSessionEnd?: (ctx: LogSessionContext) => Promise<void> | void;
}

/**
 * 实时可视化面板适配器接口（预留给后续 Web / WebSocket / TUI 面板接入）
 */
export interface PanelAdapter {
  /** 适配器名称 */
  name: string;
  /** 启动面板服务（可选） */
  start?: () => Promise<void> | void;
  /** 会话开始通知 */
  onSessionStart?: (ctx: LogSessionContext) => Promise<void> | void;
  /** 实时推送已通过过滤与解析插件的日志条目 */
  onLogEntry?: (entry: LogEntry, ctx: LogSessionContext) => Promise<void> | void;
  /** 会话结束通知 */
  onSessionEnd?: (ctx: LogSessionContext) => Promise<void> | void;
  /** 停止面板服务（可选） */
  stop?: () => Promise<void> | void;
}
