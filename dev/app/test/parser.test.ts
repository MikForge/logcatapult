import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildThreadTimeLine,
  formatLogEntry,
  matchesFilter,
  parseThreadTimeLine,
} from "../src/logcat/parser.ts";

describe("logcat parser", () => {
  it("parses standard threadtime lines and preserves alignment in raw", () => {
    const raw = "12-26 02:30:15.123  1234  5678 I ActivityManager: Displayed com.example/.MainActivity";
    const entry = parseThreadTimeLine(raw);
    assert.ok(entry);
    assert.equal(entry.raw, raw);
    assert.equal(entry.timestamp, "12-26 02:30:15.123");
    assert.equal(entry.pid, 1234);
    assert.equal(entry.tid, 5678);
    assert.equal(entry.level, "I");
    assert.equal(entry.tag, "ActivityManager");
    assert.equal(entry.message, "Displayed com.example/.MainActivity");
  });

  it("supports tags containing colons, microsecond timestamps, empty messages, and A/S levels", () => {
    const colonTag = parseThreadTimeLine("12-26 02:30:15.123456   99  100 D MyApp:Net: request started");
    assert.ok(colonTag);
    assert.equal(colonTag.timestamp, "12-26 02:30:15.123456");
    assert.equal(colonTag.tag, "MyApp:Net");
    assert.equal(colonTag.message, "request started");

    const emptyMsg = parseThreadTimeLine("12-26 02:30:15.123   99  100 W EmptyTag:");
    assert.ok(emptyMsg);
    assert.equal(emptyMsg.tag, "EmptyTag");
    assert.equal(emptyMsg.message, "");

    const assertLevel = parseThreadTimeLine("12-26 02:30:15.123   99  100 A AssertTag: boom");
    assert.ok(assertLevel);
    assert.equal(assertLevel.level, "F");

    const silentLevel = parseThreadTimeLine("12-26 02:30:15.123   99  100 S SilentTag: quiet");
    assert.ok(silentLevel);
    assert.equal(silentLevel.level, "F");

    assert.equal(parseThreadTimeLine("--------- beginning of main"), null);
  });

  it("filters entries by minLevel, activePids, and tag allowlist", () => {
    const entry = parseThreadTimeLine("12-26 02:30:15.123  1234  5678 W NetTag: retry");
    assert.ok(entry);

    assert.equal(matchesFilter(entry, { minLevel: "I", tags: new Set(), activePids: null }), true);
    assert.equal(matchesFilter(entry, { minLevel: "E", tags: new Set(), activePids: null }), false);
    assert.equal(matchesFilter(entry, { minLevel: "V", tags: new Set(["NetTag"]), activePids: new Set([1234]) }), true);
    assert.equal(matchesFilter(entry, { minLevel: "V", tags: new Set(["Other"]), activePids: new Set([1234]) }), false);
    assert.equal(matchesFilter(entry, { minLevel: "V", tags: new Set(), activePids: new Set() }), false);
  });

  it("formats original raw, appends meta, rebuilds rewritten fields, and preserves custom raw", () => {
    const raw = "12-26 02:30:15.123  1234  5678 I MyTag  : hello";
    const entry = parseThreadTimeLine(raw);
    assert.ok(entry);

    // 未改动字段时保留原始对齐空格
    assert.equal(formatLogEntry(entry), raw);

    // 附加 meta 时保留 raw 并追加 JSON
    assert.equal(formatLogEntry({ ...entry, meta: { alert: true } }), `${raw} | meta={"alert":true}`);

    // 改写结构化字段但未同步 raw 时自动重排
    const rewritten = { ...entry, tag: "NewTag", message: "masked" };
    assert.equal(formatLogEntry(rewritten), buildThreadTimeLine(rewritten));

    // 插件显式将 raw 改写为非 threadtime 自定义文本时保留自定义 raw
    const customRaw = { ...entry, raw: "[CUSTOM] hello" };
    assert.equal(formatLogEntry(customRaw), "[CUSTOM] hello");
  });
});
