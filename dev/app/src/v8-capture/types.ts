export const DEFAULT_REMOTE_PORT = 5959;
export const DEFAULT_POLL_INTERVAL_MS = 50;
export const DEFAULT_HTTP_MAX_BODY = 262_144;

export const DEFAULT_HTTP_WHITELIST = [
  "packageVersion",
  "servList",
  "roleServList",
  "serverInfo",
  "notice",
  "spVersion",
  "decrpytKey",
] as const;

export const CDP_BINDING_NAME = "__logcatapultV8Capture__";
export const HOOK_SYMBOL_KEY = "logcatapult.v8capture.v1";

export type WsFramingMode = "auto" | "hbb" | "iii" | "off";

/** V8 Inspector 连接模式：`auto` 先查 `/json` 并在挂起/无响应时回退直连 WS，`direct-ws` 跳过 `/json` 直连（LayaBox 等），`cdp-json` 仅使用标准 `/json` 发现。 */
export type V8ConnectMode = "auto" | "direct-ws" | "cdp-json";

export type V8CaptureStatus =
  | "idle"
  | "forwarding"
  | "waiting_target"
  | "capturing"
  | "reconnecting"
  | "stopping"
  | "error";

export type BodyEncoding = "text" | "base64" | "json" | "none" | "unsupported";

export interface V8CaptureOptions {
  serial: string;
  remotePort?: number;
  localPort?: number;
  packageName?: string;
  coldStart?: boolean;
  outDir?: string;
  pollIntervalMs?: number;
  httpMaxBody?: number;
  httpWhitelist?: string[];
  wsFraming?: WsFramingMode;
  connectMode?: V8ConnectMode;
  maxFileSizeMB?: number;
}

export interface HookScriptConfig {
  bindingName: string;
  httpMaxBody: number;
  httpWhitelist: readonly string[];
  contextTag?: string;
  symbolKey?: string;
}

export interface RawCaptureEventBase {
  hostSeq: number;
  hostTs: number;
  epoch: number;
  seq?: number;
  ts?: number;
  contextId?: number;
}

export interface LifecycleCaptureEvent extends RawCaptureEventBase {
  kind: "lifecycle";
  event: string;
  detail?: string;
}

export interface XhrReqCaptureEvent extends RawCaptureEventBase {
  kind: "xhr_req";
  reqId: string;
  method: string;
  url: string;
  whitelisted: boolean;
  headers: Record<string, string>;
  body: string | null;
  bodyEncoding: BodyEncoding;
  byteLength: number;
  truncated: boolean;
}

export interface XhrResCaptureEvent extends RawCaptureEventBase {
  kind: "xhr_res";
  reqId: string;
  url: string;
  whitelisted: boolean;
  status: number;
  statusText: string;
  responseType: string;
  headers: Record<string, string>;
  rawHeaders?: string;
  body: string | null;
  bodyEncoding: BodyEncoding;
  byteLength: number;
  truncated: boolean;
  durationMs: number;
}

export interface WsOpenCaptureEvent extends RawCaptureEventBase {
  kind: "ws_open";
  connId: string;
  url: string;
  protocols?: string | string[];
}

export interface WsFrameCaptureEvent extends RawCaptureEventBase {
  kind: "ws_frame";
  connId: string;
  dir: "send" | "recv";
  dataType: "binary" | "text";
  payload: string;
  byteLength: number;
}

export interface WsCloseCaptureEvent extends RawCaptureEventBase {
  kind: "ws_close";
  connId: string;
  code?: number;
  reason?: string;
  wasClean?: boolean;
}

export interface StageMarkCaptureEvent extends RawCaptureEventBase {
  kind: "stage_mark";
  label: string;
  syncedLogcat?: boolean;
}

export interface HookErrorCaptureEvent extends RawCaptureEventBase {
  kind: "hook_error";
  source: string;
  message: string;
}

export type RawCaptureEvent =
  | LifecycleCaptureEvent
  | XhrReqCaptureEvent
  | XhrResCaptureEvent
  | WsOpenCaptureEvent
  | WsFrameCaptureEvent
  | WsCloseCaptureEvent
  | StageMarkCaptureEvent
  | HookErrorCaptureEvent;

export type RawCaptureEventKind = RawCaptureEvent["kind"];

export interface SidecarFrameHint {
  format: "hbb" | "iii" | "raw";
  framesDecoded: number;
  pendingBytes: number;
  truncatedWarning: boolean;
  lastHeader?: { f0: number; f1: number; f2: number };
}

export interface V8EventSummary {
  hostSeq: number;
  hostTs: number;
  epoch: number;
  seq?: number;
  kind: RawCaptureEventKind;
  title: string;
  summary: string;
  whitelisted?: boolean;
  connId?: string;
  reqId?: string;
  dir?: "send" | "recv";
  method?: string;
  url?: string;
  status?: number;
  byteLength?: number;
  truncated?: boolean;
  headers?: Record<string, string>;
  preview?: string;
  frameHint?: SidecarFrameHint;
  label?: string;
}

export interface V8CaptureSnapshot {
  status: V8CaptureStatus;
  capturing: boolean;
  serial: string;
  remotePort: number;
  localPort: number | null;
  epoch: number;
  activeContexts: number;
  outFilePath: string | null;
  totalEvents: number;
  httpReqCount: number;
  httpResCount: number;
  wsOpenCount: number;
  wsFrameCount: number;
  wsActiveConns: number;
  whitelistHits: Record<string, number>;
  halfPacketWarnings: number;
  lastError: string | null;
  options: V8CaptureOptions;
}
