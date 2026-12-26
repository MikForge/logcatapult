/**
 * @file Android 设备发现、属性归一化、热插拔 Diff 与输出格式化模块
 * @description
 * 将 `@yume-chan/adb` 返回的底层设备记录归一化为统一的 {@link DiscoveredDevice}，
 * 提供连接类型识别（USB / TCP / 模拟器）、`getprop` 解析、排序、变更对比、表格渲染与 JSON 序列化，
 * 无 UI / CLI 耦合，便于命令行工具、自动化脚本与后续可视化面板直接复用。
 */

import type { AdbServerClient } from "@yume-chan/adb";
import type { DeviceConnectionType } from "../config.ts";

/** 归一化后的 Android 设备描述 */
export interface DiscoveredDevice {
  /** 设备序列号（USB 硬件号、IP:端口、mDNS 无线名称或 emulator-XXXX） */
  serial: string;
  /** ADB 连接状态 */
  state: AdbServerClient.ConnectionState;
  /** ADB Server 分配的 transport ID */
  transportId: bigint;
  /** 识别出的连接方式 */
  connectionType: DeviceConnectionType;
  /** `adb devices -l` 返回的原始 model 字段（如 `Pixel_8`） */
  rawModel?: string;
  /** `adb devices -l` 返回的 product 字段 */
  product?: string;
  /** `adb devices -l` 返回的 device 代号字段 */
  deviceCode?: string;
  /** 设备厂商（来自 `ro.product.manufacturer` 或 `ro.product.brand`） */
  manufacturer?: string;
  /** 易读机型名称（来自 `ro.product.marketname`、`ro.product.model` 或清洗后的 `rawModel`） */
  model?: string;
  /** Android 系统版本号（如 `14`） */
  androidVersion?: string;
  /** Android API Level（如 `34`） */
  sdkInt?: number;
  /** 首选 CPU ABI（如 `arm64-v8a`） */
  abi?: string;
  /** 用于终端与面板展示的组合名称 */
  displayName: string;
}

/** 设备列表变更（热插拔与状态更新）事件 */
export interface DeviceListChangeEvent {
  /** 变更后的完整已排序设备快照 */
  devices: readonly DiscoveredDevice[];
  /** 新接入的设备 */
  added: readonly DiscoveredDevice[];
  /** 已拔出/断开的设备 */
  removed: readonly DiscoveredDevice[];
  /** 状态或 transportId 发生变化的设备 */
  updated: readonly { previous: DiscoveredDevice; current: DiscoveredDevice }[];
}

/** 可安全执行 JSON.stringify 的设备描述（将 `bigint` 形式的 transportId 转为字符串） */
export interface SerializableDiscoveredDevice
  extends Omit<DiscoveredDevice, "transportId"> {
  transportId: string;
}

/** `getprop` 行正则：`[ro.product.model]: [Pixel 8]` */
const GETPROP_LINE_REGEX = /^\[([^\]]+)\]: \[(.*)\]$/;
/** 模拟器序列号正则 */
const EMULATOR_SERIAL_REGEX = /^emulator-\d+$/i;
/** Android 11+ 无线调试 mDNS 序列号正则 */
const MDNS_TCP_SERIAL_REGEX = /\._adb(?:-[a-z0-9-]+)?\._tcp\.?$/i;
/** 传统 TCP/IP 序列号正则（兼容 IPv4 / 主机名 / `[IPv6]:port`） */
const HOST_PORT_SERIAL_REGEX = /^(\[[^\]]+\]|[^:\s]+):\d+$/;

/**
 * 依据设备序列号格式识别连接类型（emulator / tcp / usb）。
 */
export function classifyConnectionType(serial: string): DeviceConnectionType {
  const trimmed = serial.trim();
  if (EMULATOR_SERIAL_REGEX.test(trimmed)) {
    return "emulator";
  }
  if (MDNS_TCP_SERIAL_REGEX.test(trimmed) || HOST_PORT_SERIAL_REGEX.test(trimmed)) {
    return "tcp";
  }
  return "usb";
}

/**
 * 解析设备端 `getprop` 输出文本为键值映射对象。
 */
export function parseGetpropOutput(output: string): Record<string, string> {
  const props: Record<string, string> = {};
  for (const line of output.split(/\r?\n/)) {
    const match = GETPROP_LINE_REGEX.exec(line.trim());
    if (!match) {
      continue;
    }
    const key = match[1].trim();
    const value = match[2].trim();
    if (key) {
      props[key] = value;
    }
  }
  return props;
}

/**
 * 清洗非空字符串，空值统一返回 `undefined`。
 */
function nonEmpty(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * 合并厂商与机型文本生成可读设备名（避免出现 `Xiaomi Xiaomi 14` 等重复前缀）。
 */
function buildDisplayName(
  manufacturer: string | undefined,
  model: string | undefined,
  deviceCode: string | undefined,
  serial: string,
): string {
  if (manufacturer && model) {
    if (model.toLowerCase().startsWith(manufacturer.toLowerCase())) {
      return model;
    }
    return `${manufacturer} ${model}`;
  }
  return model ?? manufacturer ?? deviceCode ?? serial;
}

/**
 * 将底层 `@yume-chan/adb` 设备对象及可选 `getprop` 属性映射为 {@link DiscoveredDevice}。
 */
export function mapAdbDevice(
  raw: AdbServerClient.Device,
  props?: Readonly<Record<string, string>>,
): DiscoveredDevice {
  const rawModel = nonEmpty(raw.model);
  const product = nonEmpty(raw.product);
  const deviceCode = nonEmpty(raw.device);

  const manufacturer =
    nonEmpty(props?.["ro.product.manufacturer"]) ?? nonEmpty(props?.["ro.product.brand"]);
  const fallbackModel = rawModel ? rawModel.replaceAll("_", " ") : undefined;
  const model =
    nonEmpty(props?.["ro.product.marketname"]) ??
    nonEmpty(props?.["ro.product.model"]) ??
    fallbackModel;
  const androidVersion = nonEmpty(props?.["ro.build.version.release"]);
  const abi = nonEmpty(props?.["ro.product.cpu.abi"]);

  const rawSdk = nonEmpty(props?.["ro.build.version.sdk"]);
  let sdkInt: number | undefined;
  if (rawSdk) {
    const parsedSdk = Number.parseInt(rawSdk, 10);
    if (Number.isInteger(parsedSdk) && parsedSdk > 0) {
      sdkInt = parsedSdk;
    }
  }

  return {
    serial: raw.serial,
    state: raw.state,
    transportId: raw.transportId,
    connectionType: classifyConnectionType(raw.serial),
    ...(rawModel !== undefined ? { rawModel } : {}),
    ...(product !== undefined ? { product } : {}),
    ...(deviceCode !== undefined ? { deviceCode } : {}),
    ...(manufacturer !== undefined ? { manufacturer } : {}),
    ...(model !== undefined ? { model } : {}),
    ...(androidVersion !== undefined ? { androidVersion } : {}),
    ...(sdkInt !== undefined ? { sdkInt } : {}),
    ...(abi !== undefined ? { abi } : {}),
    displayName: buildDisplayName(manufacturer, model, deviceCode, raw.serial),
  };
}

/**
 * 设备列表稳定排序：在线 `device` 状态排在最前，其余按 `serial` 字典序排列。
 */
export function sortDiscoveredDevices(
  devices: readonly DiscoveredDevice[],
): DiscoveredDevice[] {
  return [...devices].sort((a, b) => {
    const aReady = a.state === "device" ? 0 : 1;
    const bReady = b.state === "device" ? 0 : 1;
    if (aReady !== bReady) {
      return aReady - bReady;
    }
    return a.serial.localeCompare(b.serial);
  });
}

/**
 * 按 `serial` 对比前后两份设备快照，生成接入、移除与状态更新事件。
 */
export function diffDiscoveredDevices(
  previous: readonly DiscoveredDevice[],
  next: readonly DiscoveredDevice[],
): DeviceListChangeEvent {
  const prevMap = new Map<string, DiscoveredDevice>();
  for (const device of previous) {
    prevMap.set(device.serial, device);
  }
  const nextMap = new Map<string, DiscoveredDevice>();
  for (const device of next) {
    nextMap.set(device.serial, device);
  }

  const added: DiscoveredDevice[] = [];
  const removed: DiscoveredDevice[] = [];
  const updated: { previous: DiscoveredDevice; current: DiscoveredDevice }[] = [];

  for (const device of next) {
    const prev = prevMap.get(device.serial);
    if (!prev) {
      added.push(device);
    } else if (prev.state !== device.state || prev.transportId !== device.transportId) {
      updated.push({ previous: prev, current: device });
    }
  }

  for (const prev of previous) {
    if (!nextMap.has(prev.serial)) {
      removed.push(prev);
    }
  }

  return {
    devices: next,
    added,
    removed,
    updated,
  };
}

/**
 * 生成设备 Android 系统版本摘要文本。
 */
export function formatAndroidVersionLabel(device: DiscoveredDevice): string {
  if (device.androidVersion && device.sdkInt) {
    return `Android ${device.androidVersion} (API ${device.sdkInt})`;
  }
  if (device.androidVersion) {
    return `Android ${device.androidVersion}`;
  }
  if (device.state === "unauthorized") {
    return "请在手机上确认 USB 调试授权";
  }
  if (device.state === "offline") {
    return "设备离线，请重新插拔或重连";
  }
  return "-";
}

/**
 * 将设备列表格式化为对齐清晰的终端表格文本。
 */
export function formatDiscoveredDevicesTable(
  devices: readonly DiscoveredDevice[],
): string {
  if (devices.length === 0) {
    return "未检测到任何 Android 设备。\n请确认已开启 USB 调试并连接数据线，或已通过 adb connect 连接无线设备。";
  }

  const rows = devices.map((device, index) => [
    `[${index + 1}]`,
    device.serial,
    device.state,
    device.connectionType,
    device.displayName,
    formatAndroidVersionLabel(device),
  ]);
  const headers = ["#", "SERIAL", "STATE", "TYPE", "DEVICE", "INFO"];
  const colWidths = headers.map((header, colIdx) =>
    Math.max(header.length, ...rows.map((row) => row[colIdx].length)),
  );

  const formatRow = (cols: readonly string[]): string =>
    cols.map((col, idx) => (idx === cols.length - 1 ? col : col.padEnd(colWidths[idx]))).join("  ");

  const lines = [
    formatRow(headers),
    ...rows.map((row) => formatRow(row)),
  ];
  return lines.join("\n");
}

/**
 * 将设备列表转换为可安全 JSON 序列化的对象数组。
 */
export function toSerializableDevices(
  devices: readonly DiscoveredDevice[],
): SerializableDiscoveredDevice[] {
  return devices.map((device) => ({
    ...device,
    transportId: device.transportId.toString(),
  }));
}

/**
 * 将设备列表序列化为格式化 JSON 字符串（安全转换 `bigint` 类型的 `transportId`）。
 */
export function serializeDiscoveredDevicesJson(
  devices: readonly DiscoveredDevice[],
): string {
  return JSON.stringify(toSerializableDevices(devices), null, 2);
}
