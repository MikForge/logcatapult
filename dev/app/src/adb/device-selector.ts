/**
 * @file 目标设备选择与终端交互式选机模块
 * @description
 * 根据 CLI 参数与 `config.yaml` 的 `device` 策略（`serial`、`transport`、`onMultiple`、`--select`），
 * 从已发现设备列表中解析唯一目标设备；在多设备或显式 `--select` 场景下提供零外部依赖的
 * 终端交互选择菜单（支持序号、回车默认、序列号直输、`r` 刷新、`q` 退出）。
 */

import { createInterface } from "node:readline/promises";
import type { DeviceTransportFilter, MultiDevicePolicy } from "../config.ts";
import {
  formatAndroidVersionLabel,
  type DiscoveredDevice,
} from "./device-discovery.ts";

/** 设备选择参数 */
export interface DeviceSelectionOptions {
  /** 指定目标序列号（为空字符串或 undefined 表示未指定） */
  serial?: string;
  /** 连接类型过滤（默认 `"any"`） */
  transport: DeviceTransportFilter;
  /** 多台在线设备并存时的处理策略 */
  onMultiple: MultiDevicePolicy;
  /** 是否由 `--select` 显式强制打开交互式选择菜单 */
  forceInteractive?: boolean;
  /** 当前是否为可交互 TTY 终端（测试时可显式注入） */
  isInteractiveTerminal?: boolean;
  /** 可注入输入流（默认 `process.stdin`） */
  input?: NodeJS.ReadableStream;
  /** 可注入输出流（默认 `process.stdout`） */
  output?: NodeJS.WritableStream;
}

/** 设备选择决策结果 */
export type DeviceSelectionResult =
  | { kind: "selected"; device: DiscoveredDevice }
  | { kind: "wait"; message: string }
  | { kind: "cancelled" };

/**
 * 格式化在线设备候选摘要（用于多设备报错提示）。
 */
function formatOnlineSummary(devices: readonly DiscoveredDevice[]): string {
  return devices
    .map((device) => `${device.serial} (${device.connectionType}, ${device.displayName})`)
    .join("、");
}

/**
 * 向输出流写入一行文本。
 */
function writeLine(output: NodeJS.WritableStream, text: string): void {
  output.write(`${text}\n`);
}

/**
 * 渲染交互式设备选择菜单。
 */
function renderMenu(
  output: NodeJS.WritableStream,
  candidates: readonly DiscoveredDevice[],
  transport: DeviceTransportFilter,
): { ready: DiscoveredDevice[]; unready: DiscoveredDevice[] } {
  const ready = candidates.filter((device) => device.state === "device");
  const unready = candidates.filter((device) => device.state !== "device");

  writeLine(
    output,
    transport === "any"
      ? "\n请选择目标 Android 设备："
      : `\n请选择目标 Android 设备（仅显示 ${transport} 连接）：`,
  );

  if (ready.length > 0) {
    ready.forEach((device, idx) => {
      writeLine(
        output,
        `  [${idx + 1}] ${device.serial}  (${device.connectionType})  ${device.displayName}  ${formatAndroidVersionLabel(device)}`,
      );
    });
  } else {
    writeLine(output, "  （当前没有就绪的在线设备）");
  }

  for (const device of unready) {
    const hint =
      device.state === "unauthorized"
        ? "请在手机上允许 USB 调试后输入 r 刷新"
        : "设备离线，请重新插拔或重连后输入 r 刷新";
    writeLine(output, `  [-] ${device.serial}  ${device.state}  ${hint}`);
  }

  return { ready, unready };
}

/**
 * 按连接类型过滤设备列表。
 */
function filterByTransport(
  devices: readonly DiscoveredDevice[],
  transport: DeviceTransportFilter,
): DiscoveredDevice[] {
  return transport === "any"
    ? [...devices]
    : devices.filter((device) => device.connectionType === transport);
}

/**
 * 在终端打开交互式设备选择菜单，支持序号、回车默认、序列号直输、`r` 刷新与 `q` 退出。
 */
export async function promptDeviceSelection(
  listDevicesFn: () => Promise<DiscoveredDevice[]>,
  options: DeviceSelectionOptions,
  initialDevices?: readonly DiscoveredDevice[],
): Promise<DeviceSelectionResult> {
  const input = options.input ?? process.stdin;
  const output = options.output ?? process.stdout;
  const rl = createInterface({ input, output });

  // 使用队列缓存已到达的行，兼容管道一次性灌入多行并立即 EOF 的场景
  const lineQueue: string[] = [];
  let closed = false;
  let waitingResolve: ((line: string | null) => void) | null = null;

  rl.on("line", (line) => {
    if (waitingResolve) {
      const resolve = waitingResolve;
      waitingResolve = null;
      resolve(line);
    } else {
      lineQueue.push(line);
    }
  });
  rl.on("close", () => {
    closed = true;
    if (waitingResolve) {
      const resolve = waitingResolve;
      waitingResolve = null;
      resolve(null);
    }
  });

  const readNextLine = async (promptText: string): Promise<string | null> => {
    output.write(promptText);
    if (lineQueue.length > 0) {
      return lineQueue.shift() ?? null;
    }
    if (closed) {
      return null;
    }
    return new Promise<string | null>((resolve) => {
      waitingResolve = resolve;
    });
  };

  let candidates = initialDevices
    ? filterByTransport(initialDevices, options.transport)
    : filterByTransport(await listDevicesFn(), options.transport);

  try {
    while (true) {
      const { ready } = renderMenu(output, candidates, options.transport);
      const promptText =
        ready.length > 0
          ? "请输入编号或序列号（回车默认 [1]，r 刷新，q 退出）: "
          : "暂无在线设备（回车或 r 刷新，q 退出）: ";

      const rawAnswer = await readNextLine(promptText);
      if (rawAnswer === null) {
        return { kind: "cancelled" };
      }
      const answer = rawAnswer.trim();

      if (answer.toLowerCase() === "q") {
        return { kind: "cancelled" };
      }

      if (answer.toLowerCase() === "r") {
        candidates = filterByTransport(await listDevicesFn(), options.transport);
        continue;
      }

      if (answer === "") {
        if (ready.length > 0) {
          return { kind: "selected", device: ready[0] };
        }
        candidates = filterByTransport(await listDevicesFn(), options.transport);
        continue;
      }

      // 优先匹配完整序列号（避免类似数字名称冲突）
      const bySerial = ready.find((device) => device.serial === answer);
      if (bySerial) {
        return { kind: "selected", device: bySerial };
      }

      // 其次匹配数字序号 1..N
      if (/^\d+$/.test(answer)) {
        const index = Number.parseInt(answer, 10) - 1;
        if (index >= 0 && index < ready.length) {
          return { kind: "selected", device: ready[index] };
        }
      }

      writeLine(output, `无效输入 "${answer}"，请重新输入。`);
    }
  } finally {
    rl.close();
  }
}

/**
 * 解析目标设备决策：
 * - `forceInteractive` 为 true 时强制进入交互选机（非 TTY 报错）；
 * - 指定 `serial` 时精确匹配并诊断未找到 / 类型冲突 / 未授权状态；
 * - 未指定 `serial` 时按在线设备数量与 `onMultiple` 策略决定直连、等待、交互选择或报错。
 */
export async function resolveTargetDevice(
  listDevicesFn: () => Promise<DiscoveredDevice[]>,
  options: DeviceSelectionOptions,
): Promise<DeviceSelectionResult> {
  const isTty = options.isInteractiveTerminal ?? Boolean(process.stdin.isTTY && process.stdout.isTTY);
  const serial = options.serial?.trim() ?? "";

  if (options.forceInteractive) {
    if (!isTty) {
      throw new Error(
        "当前不是交互式终端，无法使用 --select 交互选设备；请改用 --serial <序列号> 指定目标设备。",
      );
    }
    return promptDeviceSelection(listDevicesFn, options);
  }

  const allDevices = await listDevicesFn();

  if (serial) {
    const onlineAll = allDevices.filter((device) => device.state === "device");
    const target = allDevices.find((device) => device.serial === serial);

    if (!target) {
      return {
        kind: "wait",
        message: `[adb] 未找到指定序列号设备 ${serial}，当前在线：${onlineAll.map((d) => d.serial).join(", ") || "无"}，等待连接...`,
      };
    }

    if (options.transport !== "any" && target.connectionType !== options.transport) {
      throw new Error(
        `设备 ${target.serial} 的连接类型为 ${target.connectionType}，与当前限制 --${options.transport} / device.transport=${options.transport} 不匹配。`,
      );
    }

    if (target.state !== "device") {
      return {
        kind: "wait",
        message: `[adb] 目标设备 ${target.serial} 当前状态为 ${target.state}，等待变为 device...`,
      };
    }

    return { kind: "selected", device: target };
  }

  const candidates = filterByTransport(allDevices, options.transport);
  const online = candidates.filter((device) => device.state === "device");

  if (online.length === 0) {
    if (candidates.length === 0) {
      return {
        kind: "wait",
        message:
          options.transport === "any"
            ? "[adb] 当前未检测到任何设备，等待连接..."
            : `[adb] 当前未检测到连接类型为 ${options.transport} 的设备，等待连接...`,
      };
    }
    return {
      kind: "wait",
      message: `[adb] 检测到设备但均未处于就绪状态（${candidates.map((d) => `${d.serial}:${d.state}`).join(", ")}），请在手机上确认 USB 调试授权。`,
    };
  }

  if (online.length === 1) {
    return { kind: "selected", device: online[0] };
  }

  // 多台在线设备并存
  if (options.onMultiple === "first") {
    const output = options.output ?? process.stdout;
    writeLine(
      output,
      `[adb] 检测到多台在线设备（${online.map((d) => d.serial).join(", ")}），按策略 onMultiple=first 自动选择首台：${online[0].serial}`,
    );
    return { kind: "selected", device: online[0] };
  }

  if (options.onMultiple === "error") {
    throw new Error(
      `检测到多台在线设备：${formatOnlineSummary(online)}。请使用 --serial <序列号> 或 --select 明确选择目标设备。`,
    );
  }

  // onMultiple === "prompt"
  if (isTty) {
    return promptDeviceSelection(listDevicesFn, options, candidates);
  }

  throw new Error(
    `检测到多台在线设备且当前为非交互终端：${formatOnlineSummary(online)}。请通过 --serial <序列号> 指定设备，或在 config.yaml 中将 device.onMultiple 设为 "first"。`,
  );
}
