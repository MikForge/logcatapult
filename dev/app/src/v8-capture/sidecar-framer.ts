import type { SidecarFrameHint, WsFramingMode } from "./types.ts";

const HBB_HEADER_SIZE = 4;
const III_HEADER_SIZE = 12;
const MAX_III_BODY_BYTES = 16 * 1024 * 1024;
const MAX_AUTO_BUFFER_BYTES = 128 * 1024;

interface StreamState {
  pending: Uint8Array;
  format: "hbb" | "iii" | "raw" | null;
}

export interface CloseConnWarning {
  dir: "send" | "recv";
  pendingBytes: number;
}

export interface CloseConnResult {
  hadResidue: boolean;
  warnings: CloseConnWarning[];
}

function concatBytes(left: Uint8Array, right: Uint8Array): Uint8Array {
  if (left.byteLength === 0) {
    const copy = new Uint8Array(right.byteLength);
    copy.set(right);
    return copy;
  }
  if (right.byteLength === 0) {
    return left;
  }
  const merged = new Uint8Array(left.byteLength + right.byteLength);
  merged.set(left, 0);
  merged.set(right, left.byteLength);
  return merged;
}

function readHbbHeader(buf: Uint8Array, offset: number): { f0: number; f1: number; f2: number } {
  const view = new DataView(buf.buffer, buf.byteOffset + offset, HBB_HEADER_SIZE);
  return {
    f0: view.getUint16(0, true),
    f1: view.getUint8(2),
    f2: view.getUint8(3),
  };
}

function readIiiHeader(buf: Uint8Array, offset: number): { f0: number; f1: number; f2: number } {
  const view = new DataView(buf.buffer, buf.byteOffset + offset, III_HEADER_SIZE);
  return {
    f0: view.getInt32(0, true),
    f1: view.getInt32(4, true),
    f2: view.getInt32(8, true),
  };
}

function isExactChainIii(buf: Uint8Array): boolean {
  if (buf.byteLength < III_HEADER_SIZE) return false;
  let offset = 0;
  let count = 0;
  while (offset < buf.byteLength) {
    if (buf.byteLength - offset < III_HEADER_SIZE) return false;
    const hdr = readIiiHeader(buf, offset);
    if (hdr.f0 < 0 || hdr.f0 > MAX_III_BODY_BYTES) return false;
    const total = III_HEADER_SIZE + hdr.f0;
    if (offset + total > buf.byteLength) return false;
    offset += total;
    count += 1;
  }
  return count > 0 && offset === buf.byteLength;
}

function isExactChainHbb(buf: Uint8Array): boolean {
  if (buf.byteLength < HBB_HEADER_SIZE) return false;
  let offset = 0;
  let count = 0;
  while (offset < buf.byteLength) {
    if (buf.byteLength - offset < HBB_HEADER_SIZE) return false;
    const hdr = readHbbHeader(buf, offset);
    const total = HBB_HEADER_SIZE + hdr.f0;
    if (offset + total > buf.byteLength) return false;
    offset += total;
    count += 1;
  }
  return count > 0 && offset === buf.byteLength;
}

function decodeHbb(state: StreamState): SidecarFrameHint {
  let offset = 0;
  let framesDecoded = 0;
  let lastHeader: { f0: number; f1: number; f2: number } | undefined;

  while (state.pending.byteLength - offset >= HBB_HEADER_SIZE) {
    const hdr = readHbbHeader(state.pending, offset);
    const frameLen = HBB_HEADER_SIZE + hdr.f0;
    if (state.pending.byteLength - offset < frameLen) {
      break;
    }
    offset += frameLen;
    framesDecoded += 1;
    lastHeader = hdr;
  }

  if (offset > 0) {
    const remaining = state.pending.byteLength - offset;
    if (remaining === 0) {
      state.pending = new Uint8Array(0);
    } else {
      const next = new Uint8Array(remaining);
      next.set(state.pending.subarray(offset));
      state.pending = next;
    }
  }

  const pendingBytes = state.pending.byteLength;
  const hint: SidecarFrameHint = {
    format: "hbb",
    framesDecoded,
    pendingBytes,
    truncatedWarning: pendingBytes > 0,
  };
  if (lastHeader !== undefined) {
    hint.lastHeader = lastHeader;
  }
  return hint;
}

function decodeIii(state: StreamState): SidecarFrameHint {
  let offset = 0;
  let framesDecoded = 0;
  let lastHeader: { f0: number; f1: number; f2: number } | undefined;
  let invalidHeader = false;

  while (state.pending.byteLength - offset >= III_HEADER_SIZE) {
    const hdr = readIiiHeader(state.pending, offset);
    if (hdr.f0 < 0 || hdr.f0 > MAX_III_BODY_BYTES) {
      invalidHeader = true;
      break;
    }
    const frameLen = III_HEADER_SIZE + hdr.f0;
    if (state.pending.byteLength - offset < frameLen) {
      break;
    }
    offset += frameLen;
    framesDecoded += 1;
    lastHeader = hdr;
  }

  if (offset > 0) {
    const remaining = state.pending.byteLength - offset;
    if (remaining === 0) {
      state.pending = new Uint8Array(0);
    } else {
      const next = new Uint8Array(remaining);
      next.set(state.pending.subarray(offset));
      state.pending = next;
    }
  }

  const pendingBytes = state.pending.byteLength;
  const hint: SidecarFrameHint = {
    format: "iii",
    framesDecoded,
    pendingBytes,
    truncatedWarning: invalidHeader || pendingBytes > 0,
  };
  if (lastHeader !== undefined) {
    hint.lastHeader = lastHeader;
  }
  return hint;
}

export class SidecarFramer {
  readonly mode: WsFramingMode;
  private readonly streams: Map<string, StreamState>;

  constructor(mode: WsFramingMode = "auto") {
    this.mode = mode;
    this.streams = new Map();
  }

  private streamKey(connId: string, dir: "send" | "recv"): string {
    return `${connId}\0${dir}`;
  }

  private getOrCreate(connId: string, dir: "send" | "recv"): StreamState {
    const key = this.streamKey(connId, dir);
    let existing = this.streams.get(key);
    if (!existing) {
      existing = {
        pending: new Uint8Array(0),
        format: this.mode === "hbb" || this.mode === "iii" ? this.mode : null,
      };
      this.streams.set(key, existing);
    }
    return existing;
  }

  ingest(connId: string, dir: "send" | "recv", data: Uint8Array): SidecarFrameHint {
    if (this.mode === "off") {
      return {
        format: "raw",
        framesDecoded: 0,
        pendingBytes: 0,
        truncatedWarning: false,
      };
    }

    const state = this.getOrCreate(connId, dir);
    if (state.format === "raw") {
      return {
        format: "raw",
        framesDecoded: 0,
        pendingBytes: 0,
        truncatedWarning: false,
      };
    }

    if (data.byteLength > 0) {
      state.pending = concatBytes(state.pending, data);
    }

    if (state.format === "hbb") {
      return decodeHbb(state);
    }

    if (state.format === "iii") {
      return decodeIii(state);
    }

    // Conservative auto-detection: check exact frame chains (<iii before <HBB).
    if (isExactChainIii(state.pending)) {
      state.format = "iii";
      return decodeIii(state);
    }
    if (isExactChainHbb(state.pending)) {
      state.format = "hbb";
      return decodeHbb(state);
    }

    // Prevent unbounded buffering when payload never matches a known header format.
    if (state.pending.byteLength > MAX_AUTO_BUFFER_BYTES) {
      state.format = "raw";
      state.pending = new Uint8Array(0);
    }

    return {
      format: "raw",
      framesDecoded: 0,
      pendingBytes: state.pending.byteLength,
      truncatedWarning: false,
    };
  }

  closeConn(connId: string): CloseConnResult {
    const warnings: CloseConnWarning[] = [];
    const dirs: Array<"send" | "recv"> = ["send", "recv"];

    for (const dir of dirs) {
      const key = this.streamKey(connId, dir);
      const state = this.streams.get(key);
      if (!state) continue;
      this.streams.delete(key);

      const framingActive =
        this.mode === "hbb" ||
        this.mode === "iii" ||
        state.format === "hbb" ||
        state.format === "iii";

      if (framingActive && state.pending.byteLength > 0) {
        warnings.push({ dir, pendingBytes: state.pending.byteLength });
      }
    }

    return {
      hadResidue: warnings.length > 0,
      warnings,
    };
  }

  reset(): void {
    this.streams.clear();
  }
}
