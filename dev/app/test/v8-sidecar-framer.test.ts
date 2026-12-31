import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { SidecarFramer } from "../src/v8-capture/sidecar-framer.ts";

function buildHbbFrame(f1: number, f2: number, payload: Uint8Array): Uint8Array {
  const buf = new Uint8Array(4 + payload.byteLength);
  const view = new DataView(buf.buffer);
  view.setUint16(0, payload.byteLength, true);
  view.setUint8(2, f1);
  view.setUint8(3, f2);
  buf.set(payload, 4);
  return buf;
}

function buildIiiFrame(f1: number, f2: number, payload: Uint8Array): Uint8Array {
  const buf = new Uint8Array(12 + payload.byteLength);
  const view = new DataView(buf.buffer);
  view.setInt32(0, payload.byteLength, true);
  view.setInt32(4, f1, true);
  view.setInt32(8, f2, true);
  buf.set(payload, 12);
  return buf;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, p) => sum + p.byteLength, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.byteLength;
  }
  return out;
}

describe("SidecarFramer", () => {
  it("decodes single and coalesced <HBB frames without mutating input", () => {
    const framer = new SidecarFramer("hbb");
    const f1 = buildHbbFrame(12, 3, new Uint8Array([1, 2, 3, 4]));
    const f1Copy = new Uint8Array(f1);

    const single = framer.ingest("ws_1", "recv", f1);
    assert.deepEqual(single, {
      format: "hbb",
      framesDecoded: 1,
      pendingBytes: 0,
      truncatedWarning: false,
      lastHeader: { f0: 4, f1: 12, f2: 3 },
    });
    assert.deepEqual(f1, f1Copy);

    const f2 = buildHbbFrame(20, 1, new Uint8Array([9, 8]));
    const f3 = buildHbbFrame(21, 2, new Uint8Array([7, 6, 5]));
    const coalesced = framer.ingest("ws_1", "recv", concat(f2, f3));
    assert.deepEqual(coalesced, {
      format: "hbb",
      framesDecoded: 2,
      pendingBytes: 0,
      truncatedWarning: false,
      lastHeader: { f0: 3, f1: 21, f2: 2 },
    });
  });

  it("handles split half-packets across chunks for <HBB and isolates send/recv directions", () => {
    const framer = new SidecarFramer("hbb");
    const full = buildHbbFrame(7, 9, new Uint8Array([10, 20, 30, 40, 50, 60]));

    const h1 = framer.ingest("ws_1", "recv", full.subarray(0, 3));
    assert.equal(h1.framesDecoded, 0);
    assert.equal(h1.pendingBytes, 3);
    assert.equal(h1.truncatedWarning, true);

    // Opposite direction on same conn stays completely independent.
    const sendOk = framer.ingest("ws_1", "send", buildHbbFrame(1, 2, new Uint8Array([99])));
    assert.equal(sendOk.framesDecoded, 1);
    assert.equal(sendOk.pendingBytes, 0);

    const h2 = framer.ingest("ws_1", "recv", full.subarray(3, 7));
    assert.equal(h2.framesDecoded, 0);
    assert.equal(h2.pendingBytes, 7);
    assert.equal(h2.truncatedWarning, true);

    const h3 = framer.ingest("ws_1", "recv", full.subarray(7));
    assert.deepEqual(h3, {
      format: "hbb",
      framesDecoded: 1,
      pendingBytes: 0,
      truncatedWarning: false,
      lastHeader: { f0: 6, f1: 7, f2: 9 },
    });
  });

  it("decodes single, coalesced, and split <iii frames", () => {
    const framer = new SidecarFramer("iii");
    const a = buildIiiFrame(1001, 2, new Uint8Array([1, 2, 3, 4, 5]));
    const b = buildIiiFrame(1002, 3, new Uint8Array([]));

    const coalesced = framer.ingest("ws_2", "send", concat(a, b.subarray(0, 6)));
    assert.deepEqual(coalesced, {
      format: "iii",
      framesDecoded: 1,
      pendingBytes: 6,
      truncatedWarning: true,
      lastHeader: { f0: 5, f1: 1001, f2: 2 },
    });

    const tail = framer.ingest("ws_2", "send", b.subarray(6));
    assert.deepEqual(tail, {
      format: "iii",
      framesDecoded: 1,
      pendingBytes: 0,
      truncatedWarning: false,
      lastHeader: { f0: 0, f1: 1002, f2: 3 },
    });
  });

  it("guards against invalid negative <iii length without throwing", () => {
    const framer = new SidecarFramer("iii");
    const bad = new Uint8Array(12);
    new DataView(bad.buffer).setInt32(0, -100, true);

    const hint = framer.ingest("ws_bad", "recv", bad);
    assert.equal(hint.format, "iii");
    assert.equal(hint.framesDecoded, 0);
    assert.equal(hint.truncatedWarning, true);
    assert.equal(hint.pendingBytes, 12);
  });

  it("auto-detects <iii and <HBB conservatively and falls back to raw for unknown data", () => {
    const framer = new SidecarFramer("auto");

    const iiiFrame = buildIiiFrame(500, 1, new Uint8Array([11, 22, 33]));
    const iiiHint = framer.ingest("ws_iii", "recv", iiiFrame);
    assert.equal(iiiHint.format, "iii");
    assert.equal(iiiHint.framesDecoded, 1);

    const hbbFrame = buildHbbFrame(8, 4, new Uint8Array([44, 55]));
    const hbbHint = framer.ingest("ws_hbb", "recv", hbbFrame);
    assert.equal(hbbHint.format, "hbb");
    assert.equal(hbbHint.framesDecoded, 1);

    // Zero-body <iii frame must be detected as iii, not misread as hbb.
    const zeroIii = buildIiiFrame(1, 2, new Uint8Array(0));
    const zeroHint = framer.ingest("ws_zero", "recv", zeroIii);
    assert.equal(zeroHint.format, "iii");
    assert.equal(zeroHint.framesDecoded, 1);

    const rawJson = new TextEncoder().encode('{"type":"heartbeat","ts":12345}');
    const rawHint = framer.ingest("ws_raw", "recv", rawJson);
    assert.equal(rawHint.format, "raw");
    assert.equal(rawHint.framesDecoded, 0);
    assert.equal(rawHint.truncatedWarning, false);
    assert.equal(framer.closeConn("ws_raw").hadResidue, false);
  });

  it("mode off never buffers or decodes", () => {
    const framer = new SidecarFramer("off");
    const frame = buildHbbFrame(1, 2, new Uint8Array([1, 2, 3]));
    const hint = framer.ingest("ws_off", "recv", frame);
    assert.deepEqual(hint, {
      format: "raw",
      framesDecoded: 0,
      pendingBytes: 0,
      truncatedWarning: false,
    });
    assert.deepEqual(framer.closeConn("ws_off"), { hadResidue: false, warnings: [] });
  });

  it("reports residue warnings on closeConn and clears state on reset", () => {
    const framer = new SidecarFramer("hbb");
    const partialRecv = buildHbbFrame(1, 2, new Uint8Array([1, 2, 3, 4, 5])).subarray(0, 6);
    const partialSend = buildHbbFrame(3, 4, new Uint8Array([9, 8, 7])).subarray(0, 2);

    framer.ingest("ws_res", "recv", partialRecv);
    framer.ingest("ws_res", "send", partialSend);

    const closed = framer.closeConn("ws_res");
    assert.equal(closed.hadResidue, true);
    assert.deepEqual(closed.warnings, [
      { dir: "send", pendingBytes: 2 },
      { dir: "recv", pendingBytes: 6 },
    ]);

    // Second close yields no duplicate warnings.
    assert.deepEqual(framer.closeConn("ws_res"), { hadResidue: false, warnings: [] });

    // reset() discards pending bytes.
    framer.ingest("ws_rst", "recv", partialRecv);
    framer.reset();
    assert.deepEqual(framer.closeConn("ws_rst"), { hadResidue: false, warnings: [] });
  });
});
