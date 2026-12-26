import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Adb } from "@yume-chan/adb";
import { parseThreadTimeLine } from "../src/logcat/parser.ts";
import {
  PidTracker,
  matchesPackageProcessName,
  parsePidsFromPsOutput,
} from "../src/logcat/pid-tracker.ts";

function createMockAdb(handler: (cmd: string | readonly string[]) => Promise<string>): Adb {
  return {
    subprocess: {
      noneProtocol: {
        spawnWaitText: handler,
      },
    },
  } as unknown as Adb;
}

describe("PidTracker", () => {
  it("matches main package and :subproc without false prefix matches", () => {
    assert.equal(matchesPackageProcessName("com.example.app", "com.example.app", true), true);
    assert.equal(matchesPackageProcessName("com.example.app:remote", "com.example.app", true), true);
    assert.equal(matchesPackageProcessName("com.example.app:remote", "com.example.app", false), false);
    assert.equal(matchesPackageProcessName("com.example.app2", "com.example.app", true), false);
    assert.equal(matchesPackageProcessName("com.example.app2:remote", "com.example.app", true), false);
  });

  it("parses Toybox ps -A and Toolbox ps outputs with dynamic PID column header", () => {
    const toybox = [
      "USER           PID  PPID     VSZ    RSS WCHAN            ADDR S NAME",
      "u0_a123       1010   500 1234567 123456 0                   0 S com.example.app",
      "u0_a123       1020   500 1234567 123456 0                   0 S com.example.app:push",
      "u0_a124       1030   500 1234567 123456 0                   0 S com.example.app2",
    ].join("\n");

    assert.deepEqual(parsePidsFromPsOutput(toybox, "com.example.app", true), [1010, 1020]);
    assert.deepEqual(parsePidsFromPsOutput(toybox, "com.example.app", false), [1010]);

    const toolbox = [
      "USER     PID   PPID  VSIZE  RSS   WCHAN              PC  NAME",
      "u0_a100  2048  400   99999  11111 ffffffff 00000000 S com.example.app",
      "u0_a100  2049  400   99999  11111 ffffffff 00000000 S com.example.app:service",
    ].join("\n");

    assert.deepEqual(parsePidsFromPsOutput(toolbox, "com.example.app", true), [2048, 2049]);
  });

  it("falls back from ps -A header-only output to ps and caches the working command", async () => {
    const calls: string[] = [];
    const adb = createMockAdb(async (cmd) => {
      const key = typeof cmd === "string" ? cmd : cmd.join(" ");
      calls.push(key);
      if (key === "ps -A") {
        return "USER PID PPID NAME\nbad flag -A";
      }
      if (key === "ps") {
        return [
          "USER     PID   PPID  NAME",
          "u0_a100  3001  500   com.example.app",
          "u0_a100  3002  500   com.example.app:bg",
        ].join("\n");
      }
      return "";
    });

    const tracker = new PidTracker(adb, "com.example.app", [], {
      pollIntervalMs: 60_000,
      includeSubprocesses: true,
    });
    try {
      await tracker.start();
      assert.deepEqual([...(tracker.getActivePids() ?? [])].sort((a, b) => a - b), [3001, 3002]);
      assert.deepEqual(calls, ["ps -A", "ps"]);
    } finally {
      tracker.stop();
    }
  });

  it("captures cold-start Start proc PIDs immediately and allows DEBUG crash_dump PID", () => {
    let fakeNow = 1000;
    const adb = createMockAdb(async () => "");
    const tracker = new PidTracker(adb, "com.example.app", [], {
      includeSubprocesses: true,
      exitedPidGraceMs: 5000,
      now: () => fakeNow,
    });

    const v8Start = parseThreadTimeLine(
      "12-26 02:30:15.100   500   501 I ActivityManager: Start proc 4111:com.example.app/u0a123 for activity",
    );
    const legacyStart = parseThreadTimeLine(
      "12-26 02:30:15.200   500   501 I ActivityManager: Start proc com.example.app:remote for service: pid=4222 uid=10123",
    );
    const tombstone = parseThreadTimeLine(
      "12-26 02:30:16.000  9999  9999 F DEBUG   : pid: 4111, tid: 4111, name: main  >>> com.example.app <<<",
    );
    assert.ok(v8Start && legacyStart && tombstone);

    tracker.observeLogEntry(v8Start);
    tracker.observeLogEntry(legacyStart);
    tracker.observeLogEntry(tombstone);

    assert.deepEqual([...(tracker.getActivePids() ?? [])].sort((a, b) => a - b), [4111, 4222, 9999]);

    // 宽限期过期后，crash_dump 辅助进程 PID 被淘汰
    fakeNow = 7000;
    assert.deepEqual([...(tracker.getActivePids() ?? [])].sort((a, b) => a - b), [4111, 4222]);
  });

  it("keeps exited PIDs during grace period without renewing indefinitely", async () => {
    let fakeNow = 1000;
    let alive = true;
    const adb = createMockAdb(async () => {
      return alive
        ? "USER PID PPID NAME\nu0_a1 5000 100 com.example.app\n"
        : "USER PID PPID NAME\nu0_a1 6000 100 com.other.app\n";
    });

    const tracker = new PidTracker(adb, "com.example.app", [77], {
      pollIntervalMs: 60_000,
      exitedPidGraceMs: 5000,
      now: () => fakeNow,
    });

    try {
      await tracker.start();
      assert.deepEqual([...(tracker.getActivePids() ?? [])].sort((a, b) => a - b), [77, 5000]);

      // 进程消失，进入 5000ms 宽限期（deadline = 7000）
      alive = false;
      fakeNow = 2000;
      await (tracker as unknown as { refreshOnce: () => Promise<void> }).refreshOnce();
      assert.deepEqual([...(tracker.getActivePids() ?? [])].sort((a, b) => a - b), [77, 5000]);

      // 再次轮询不得延长原定宽限期
      fakeNow = 6500;
      await (tracker as unknown as { refreshOnce: () => Promise<void> }).refreshOnce();
      assert.deepEqual([...(tracker.getActivePids() ?? [])].sort((a, b) => a - b), [77, 5000]);

      // 超过 deadline 后自动移除 5000，仅保留静态 PID 77
      fakeNow = 7001;
      assert.deepEqual([...(tracker.getActivePids() ?? [])], [77]);
    } finally {
      tracker.stop();
    }
  });
});
