import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Adb } from "@yume-chan/adb";
import { PidTracker } from "../src/logcat/pid-tracker.ts";
import {
  LogcatStreamCollector,
  createResumeCursor,
} from "../src/logcat/stream-collector.ts";

function createStreamFromChunks(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(chunk);
      }
      controller.close();
    },
  });
}

function createMockAdbForLogcat(
  spawnHandler: (args: readonly string[]) => ReadableStream<Uint8Array>,
): Adb {
  return {
    subprocess: {
      noneProtocol: {
        spawn: async (args: readonly string[]) => ({
          output: spawnHandler(args),
          kill: async () => {},
        }),
        spawnWaitText: async () => "",
      },
    },
  } as unknown as Adb;
}

describe("LogcatStreamCollector", () => {
  it("decodes split multi-byte UTF-8 chunks cleanly across TCP packet boundaries", async () => {
    const encoder = new TextEncoder();
    const bytes = encoder.encode("12-26 02:30:15.100  1000  1001 I AppTag: 中文日志测试完成\n");
    const splitAt = Math.floor(bytes.length - 7); // 故意切断多字节 UTF-8 中文字符
    const adb = createMockAdbForLogcat(() =>
      createStreamFromChunks([bytes.subarray(0, splitAt), bytes.subarray(splitAt)]),
    );

    const collected: string[] = [];
    const collector = new LogcatStreamCollector({
      adb,
      buffers: ["main"],
      minLevel: "V",
      tags: [],
      getActivePids: () => null,
      onEntry: (entry) => {
        collected.push(entry.message);
      },
    });

    await collector.run();
    assert.deepEqual(collected, ["中文日志测试完成"]);
  });

  it("captures cold-start PID via onRawEntry so the very first app line is not dropped", async () => {
    const encoder = new TextEncoder();
    const payload = [
      "12-26 02:30:15.100   500   501 I ActivityManager: Start proc 8888:com.example.app/u0a123 for activity",
      "12-26 02:30:15.105  8888  8888 I AppInit : first frame ready",
      "12-26 02:30:15.110  9999  9999 I OtherApp: ignored line",
      "",
    ].join("\n");

    const adb = createMockAdbForLogcat(() => createStreamFromChunks([encoder.encode(payload)]));
    const tracker = new PidTracker(adb, "com.example.app", []);
    const collected: string[] = [];

    const collector = new LogcatStreamCollector({
      adb,
      buffers: ["main"],
      minLevel: "V",
      tags: [],
      getActivePids: () => tracker.getActivePids(),
      onRawEntry: (entry) => tracker.observeLogEntry(entry),
      onEntry: (entry) => {
        collected.push(`${entry.pid}:${entry.message}`);
      },
    });

    await collector.run();
    assert.deepEqual(collected, ["8888:first frame ready"]);
  });

  it("resumes with -T cursor, deduplicates same-millisecond lines, and falls back when -T yields nothing", async () => {
    const encoder = new TextEncoder();
    const cursor = createResumeCursor();
    const seenArgs: string[][] = [];
    const collected: string[] = [];

    const run1Payload = [
      "12-26 02:30:15.100  1000  1001 I AppTag: line1",
      "12-26 02:30:15.200  1000  1001 I AppTag: line2-a",
      "",
    ].join("\n");
    const run2Payload = [
      "12-26 02:30:15.200  1000  1001 I AppTag: line2-a", // 重复边界行，应被去重
      "12-26 02:30:15.200  1000  1001 I AppTag: line2-b", // 同毫秒新行，应保留
      "12-26 02:30:15.300  1000  1001 I AppTag: line3",
      "",
    ].join("\n");

    let phase = 1;
    const adb = createMockAdbForLogcat((args) => {
      seenArgs.push([...args]);
      if (phase === 1) {
        return createStreamFromChunks([encoder.encode(run1Payload)]);
      }
      // phase 2：模拟旧设备不支持 -T，首次带 -T 立即空退出，第二次不带 -T 返回全量含旧行
      if (args.includes("-T")) {
        return createStreamFromChunks([]);
      }
      return createStreamFromChunks([
        encoder.encode(run1Payload + run2Payload),
      ]);
    });

    const c1 = new LogcatStreamCollector({
      adb,
      buffers: ["main"],
      minLevel: "I",
      tags: [],
      getActivePids: () => null,
      resumeCursor: cursor,
      onEntry: (entry) => {
        collected.push(entry.message);
      },
    });
    await c1.run();
    assert.deepEqual(collected, ["line1", "line2-a"]);

    phase = 2;
    const c2 = new LogcatStreamCollector({
      adb,
      buffers: ["main"],
      minLevel: "I",
      tags: [],
      getActivePids: () => null,
      resumeCursor: cursor,
      onEntry: (entry) => {
        collected.push(entry.message);
      },
    });
    await c2.run();

    assert.deepEqual(seenArgs, [
      ["logcat", "-v", "threadtime", "-b", "main", "*:I"],
      ["logcat", "-v", "threadtime", "-b", "main", "-T", "'12-26 02:30:15.200'", "*:I"],
      ["logcat", "-v", "threadtime", "-b", "main", "*:I"],
    ]);
    assert.deepEqual(collected, ["line1", "line2-a", "line2-b", "line3"]);
  });

  it("cancels an idle reader immediately on stop()", async () => {
    let killed = false;
    let cancelled = false;
    const adb = {
      subprocess: {
        noneProtocol: {
          spawn: async () => ({
            output: new ReadableStream<Uint8Array>({
              cancel() {
                cancelled = true;
              },
            }),
            kill: async () => {
              killed = true;
            },
          }),
        },
      },
    } as unknown as Adb;

    const collector = new LogcatStreamCollector({
      adb,
      buffers: ["main"],
      minLevel: "V",
      tags: [],
      getActivePids: () => null,
      onEntry: () => {},
    });

    const runPromise = collector.run();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await collector.stop();
    await runPromise;

    assert.equal(cancelled, true);
    assert.equal(killed, true);
  });
});
