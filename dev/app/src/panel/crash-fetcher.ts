/**
 * @file 崩溃日志提取与聚类解析模块
 * @description
 * 支持从设备端 `logcat -b crash -d -v threadtime` 与 `dumpsys dropbox` 中采集并聚类
 * Java 崩溃（`AndroidRuntime`）、Native 崩溃（`DEBUG` Tombstone）及 ANR 记录，
 * 即使环形 `logcat` 缓冲区已被覆盖也能通过 DropBox 历史记录找回崩溃现场，
 * 同时自动落盘完整 `.log` 崩溃报告到输出目录。
 */

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Adb } from "@yume-chan/adb";
import { parseThreadTimeLine } from "../logcat/parser.ts";

/** 崩溃类型枚举联合 */
export type CrashKind = "java" | "native" | "anr";

/** 崩溃来源 */
export type CrashSource = "logcat-crash" | "dropbox";

/** 聚类后的单条崩溃 / ANR 事故 */
export interface CrashIncident {
  /** 唯一标识（用于前端列表渲染与筛选） */
  id: string;
  /** 事故类型 */
  kind: CrashKind;
  /** 数据来源 */
  source: CrashSource;
  /** 时间戳文本 */
  timestamp: string;
  /** 所属进程名 / 包名（若可提取） */
  processName: string;
  /** 进程 PID（若可提取） */
  pid: number | null;
  /** 单行崩溃摘要（例如异常类型与消息、信号名） */
  summary: string;
  /** 是否匹配当前配置的过滤包名 */
  matchesFilterPackage: boolean;
  /** 完整堆栈 / 转储文本 */
  raw: string;
}

/** `fetchCrashReport` 返回结果 */
export interface CrashReportResult {
  /** 设备序列号 */
  serial: string;
  /** 采集时间（ISO 8601） */
  fetchedAt: string;
  /** 当前参考的过滤包名 */
  filterPackage: string;
  /** 结构化崩溃事故列表（最新的在前或按来源排序） */
  incidents: CrashIncident[];
  /** 汇总后的完整原始报告文本 */
  rawReport: string;
  /** 服务端落盘保存的完整报告路径 */
  savedPath: string;
  /** 采集过程中的非致命警告（例如某些 ROM 限制读取 dropbox） */
  warnings: string[];
}

/** DropBox 中关注的崩溃与 ANR 标签关键字 */
const DROPBOX_CRASH_TAGS = [
  "data_app_crash",
  "system_app_crash",
  "data_app_native_crash",
  "system_app_native_crash",
  "data_app_anr",
  "system_app_anr",
  "SYSTEM_TOMBSTONE",
] as const;

const MAX_DROPBOX_ENTRIES = 8;

const JAVA_PROCESS_REGEX = /Process:\s*([a-zA-Z0-9._:]+),\s*PID:\s*(\d+)/;
const NATIVE_HEADER_REGEX =
  /pid:\s*(\d+),\s*tid:\s*\d+.*?>>>\s*([a-zA-Z0-9._:]+)\s*<<</;
const DROPBOX_LINE_REGEX =
  /^(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})\s+(\S+)/;

/**
 * 判断进程名是否匹配目标包名（支持 `:subproc` 子进程，防止 `com.a.b2` 误判）。
 */
function matchesPackage(processName: string, filterPackage: string): boolean {
  const pkg = filterPackage.trim();
  if (!pkg) {
    return true;
  }
  return processName === pkg || processName.startsWith(`${pkg}:`);
}

/**
 * 清洗文件名中的非法字符（例如 Wi-Fi 序列号里的冒号）。
 */
function sanitizeFileToken(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_");
}

/**
 * 格式化本地时间戳用于崩溃报告文件名：`YYYY-MM-DD_HH-mm-ss`。
 */
function formatFileTimestamp(date: Date): string {
  const y = String(date.getFullYear());
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${y}-${m}-${d}_${hh}-${mm}-${ss}`;
}

/**
 * 将 `logcat -b crash -d -v threadtime` 文本按事故聚类切分为结构化 {@link CrashIncident} 数组。
 * 同时支持 `AndroidRuntime`（Java 崩溃）与 `DEBUG`（Native Tombstone 崩溃）。
 */
export function parseLogcatCrashBuffer(
  output: string,
  filterPackage = "",
): CrashIncident[] {
  const incidents: CrashIncident[] = [];
  const lines = output.split(/\r?\n/);

  let activeKind: "java" | "native" | null = null;
  let activePid: number | null = null;
  let activeTimestamp = "";
  let activeLines: string[] = [];

  const flushActive = (): void => {
    if (!activeKind || activeLines.length === 0) {
      activeKind = null;
      activePid = null;
      activeTimestamp = "";
      activeLines = [];
      return;
    }

    const raw = activeLines.join("\n").trim();
    if (!raw) {
      activeKind = null;
      activePid = null;
      activeTimestamp = "";
      activeLines = [];
      return;
    }

    let processName = "unknown";
    let pid = activePid;
    let summary = activeKind === "java" ? "Java 异常崩溃" : "Native 信号崩溃";

    if (activeKind === "java") {
      for (const line of activeLines) {
        const entry = parseThreadTimeLine(line);
        const msg = entry ? entry.message : line;
        const procMatch = JAVA_PROCESS_REGEX.exec(msg);
        if (procMatch) {
          processName = procMatch[1];
          pid = Number.parseInt(procMatch[2], 10);
          continue;
        }
        if (
          summary === "Java 异常崩溃" &&
          msg.trim() &&
          !msg.includes("FATAL EXCEPTION") &&
          !msg.startsWith("at ") &&
          !msg.startsWith("\tat ")
        ) {
          summary = msg.trim();
        }
      }
    } else {
      for (const line of activeLines) {
        const entry = parseThreadTimeLine(line);
        const msg = entry ? entry.message : line;
        const headerMatch = NATIVE_HEADER_REGEX.exec(msg);
        if (headerMatch) {
          pid = Number.parseInt(headerMatch[1], 10);
          processName = headerMatch[2];
          continue;
        }
        if (msg.startsWith("signal ") || msg.startsWith("Abort message:")) {
          if (summary === "Native 信号崩溃") {
            summary = msg.trim();
          } else if (msg.startsWith("Abort message:")) {
            summary = `${summary} | ${msg.trim()}`;
          }
        }
      }
    }

    incidents.push({
      id: `logcat-${activeKind}-${incidents.length + 1}`,
      kind: activeKind,
      source: "logcat-crash",
      timestamp: activeTimestamp,
      processName,
      pid,
      summary,
      matchesFilterPackage: matchesPackage(processName, filterPackage),
      raw,
    });

    activeKind = null;
    activePid = null;
    activeTimestamp = "";
    activeLines = [];
  };

  for (const line of lines) {
    if (!line.trim() || line.startsWith("--------- beginning of")) {
      continue;
    }

    const entry = parseThreadTimeLine(line);
    if (!entry) {
      if (activeKind) {
        activeLines.push(line);
      }
      continue;
    }

    // Java Crash 起始特征：AndroidRuntime FATAL EXCEPTION
    if (entry.tag === "AndroidRuntime" && entry.message.includes("FATAL EXCEPTION")) {
      flushActive();
      activeKind = "java";
      activePid = entry.pid;
      activeTimestamp = entry.timestamp;
      activeLines = [line];
      continue;
    }

    // Native Crash 起始特征：DEBUG *** *** ***
    if (entry.tag === "DEBUG" && entry.message.includes("*** *** *** ***")) {
      flushActive();
      activeKind = "native";
      activePid = entry.pid;
      activeTimestamp = entry.timestamp;
      activeLines = [line];
      continue;
    }

    if (activeKind === "java") {
      if (entry.tag === "AndroidRuntime" && entry.pid === activePid) {
        activeLines.push(line);
        continue;
      }
      flushActive();
      continue;
    }

    if (activeKind === "native") {
      if (entry.tag === "DEBUG" && entry.pid === activePid) {
        activeLines.push(line);
        continue;
      }
      flushActive();
    }
  }

  flushActive();
  return incidents;
}

/**
 * 解析 `dumpsys dropbox` 目录索引输出，提取最近的崩溃与 ANR 条目列表。
 */
export function parseDropboxCrashIndex(
  indexOutput: string,
): Array<{ timestamp: string; tag: string }> {
  const matches: Array<{ timestamp: string; tag: string }> = [];
  for (const line of indexOutput.split(/\r?\n/)) {
    const trimmed = line.trim();
    const m = DROPBOX_LINE_REGEX.exec(trimmed);
    if (!m) {
      continue;
    }
    const timestamp = m[1];
    const tag = m[2];
    if ((DROPBOX_CRASH_TAGS as readonly string[]).includes(tag)) {
      matches.push({ timestamp, tag });
    }
  }
  return matches.slice(-MAX_DROPBOX_ENTRIES).reverse();
}

/**
 * 从 DropBox 单条文本内容中构造 {@link CrashIncident}。
 */
function buildDropboxIncident(
  index: number,
  tag: string,
  timestamp: string,
  content: string,
  filterPackage: string,
): CrashIncident {
  const kind: CrashKind = tag.includes("anr")
    ? "anr"
    : tag.includes("native") || tag === "SYSTEM_TOMBSTONE"
      ? "native"
      : "java";

  let processName = "unknown";
  let pid: number | null = null;
  let summary = tag;

  const procMatch = /^Process:\s*([a-zA-Z0-9._:]+)/m.exec(content);
  if (procMatch) {
    processName = procMatch[1];
  } else {
    const nativeMatch = NATIVE_HEADER_REGEX.exec(content);
    if (nativeMatch) {
      pid = Number.parseInt(nativeMatch[1], 10);
      processName = nativeMatch[2];
    }
  }

  const subjectMatch = /^Subject:\s*(.+)$/m.exec(content);
  if (subjectMatch) {
    summary = subjectMatch[1].trim();
  } else {
    const signalMatch = /^(signal .+)|^(Abort message:.+)|^((?:[\w.$]+(?:Exception|Error)):.*)$/m.exec(content);
    if (signalMatch) {
      summary = signalMatch[0].trim();
    }
  }

  return {
    id: `dropbox-${kind}-${index + 1}`,
    kind,
    source: "dropbox",
    timestamp,
    processName,
    pid,
    summary,
    matchesFilterPackage: matchesPackage(processName, filterPackage),
    raw: content.trim(),
  };
}

/**
 * 从目标设备一键提取崩溃日志（`logcat -b crash -d` + `dumpsys dropbox` 最近崩溃/ANR）并落盘保存。
 */
export async function fetchCrashReport(
  adb: Adb,
  options: {
    serial: string;
    filterPackage?: string;
    outputDir: string;
  },
): Promise<CrashReportResult> {
  const fetchedDate = new Date();
  const fetchedAt = fetchedDate.toISOString();
  const filterPackage = options.filterPackage?.trim() ?? "";
  const warnings: string[] = [];

  // 1. 采集 logcat crash 缓冲区
  let crashBufferOutput = "";
  try {
    crashBufferOutput = await adb.subprocess.noneProtocol.spawnWaitText([
      "logcat",
      "-b",
      "crash",
      "-d",
      "-v",
      "threadtime",
    ]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    warnings.push(`读取 logcat crash 缓冲区失败：${message}`);
  }

  const logcatIncidents = parseLogcatCrashBuffer(crashBufferOutput, filterPackage);

  // 2. 采集 DropBox 历史崩溃与 ANR 记录
  const dropboxIncidents: CrashIncident[] = [];
  const dropboxRawSections: string[] = [];
  try {
    const indexText = await adb.subprocess.noneProtocol.spawnWaitText([
      "dumpsys",
      "dropbox",
    ]);
    const entries = parseDropboxCrashIndex(indexText);
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      try {
        // 使用单引号包裹时间戳防止 exec: 拆参
        const detail = await adb.subprocess.noneProtocol.spawnWaitText([
          "dumpsys",
          "dropbox",
          "--print",
          `'${entry.timestamp}'`,
        ]);
        if (!detail.trim()) {
          continue;
        }
        dropboxIncidents.push(
          buildDropboxIncident(i, entry.tag, entry.timestamp, detail, filterPackage),
        );
        dropboxRawSections.push(
          `--- [DropBox] ${entry.timestamp} ${entry.tag} ---\n${detail.trim()}`,
        );
      } catch (innerErr) {
        const message = innerErr instanceof Error ? innerErr.message : String(innerErr);
        warnings.push(`读取 DropBox 记录 ${entry.timestamp} (${entry.tag}) 失败：${message}`);
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    warnings.push(`读取 dumpsys dropbox 失败（部分 ROM 需授权或限制访问）：${message}`);
  }

  const incidents = [...logcatIncidents, ...dropboxIncidents];

  // 3. 拼装完整报告文本并落盘
  const reportParts: string[] = [
    "================================================================",
    `Logcatapult Crash Report`,
    `Device:    ${options.serial}`,
    `FetchedAt: ${fetchedAt}`,
    `Package:   ${filterPackage || "(all)"}`,
    `Summary:   logcat-crash=${logcatIncidents.length}, dropbox=${dropboxIncidents.length}`,
    "================================================================",
    "",
    "=== [1] logcat -b crash -d -v threadtime ===",
    crashBufferOutput.trim() || "(empty)",
    "",
    "=== [2] dumpsys dropbox (recent crash / native / ANR) ===",
    dropboxRawSections.length > 0 ? dropboxRawSections.join("\n\n") : "(empty)",
  ];

  if (warnings.length > 0) {
    reportParts.push("", "=== [Warnings] ===", ...warnings);
  }

  const rawReport = `${reportParts.join("\n")}\n`;
  mkdirSync(options.outputDir, { recursive: true });
  const fileName = `crash_${formatFileTimestamp(fetchedDate)}_${sanitizeFileToken(options.serial)}.log`;
  const savedPath = path.join(options.outputDir, fileName);
  writeFileSync(savedPath, rawReport, "utf8");

  return {
    serial: options.serial,
    fetchedAt,
    filterPackage,
    incidents,
    rawReport,
    savedPath,
    warnings,
  };
}
