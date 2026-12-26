import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseDropboxCrashIndex,
  parseLogcatCrashBuffer,
} from "../src/panel/crash-fetcher.ts";

describe("crash fetcher parser", () => {
  it("clusters Java AndroidRuntime and Native DEBUG crash blocks with package matching", () => {
    const sample = [
      "--------- beginning of crash",
      "12-26 10:00:01.100  4321  4321 E AndroidRuntime: FATAL EXCEPTION: main",
      "12-26 10:00:01.101  4321  4321 E AndroidRuntime: Process: com.example.app, PID: 4321",
      "12-26 10:00:01.102  4321  4321 E AndroidRuntime: java.lang.NullPointerException: Attempt to invoke virtual method",
      "12-26 10:00:01.103  4321  4321 E AndroidRuntime: \tat com.example.app.MainActivity.onCreate(MainActivity.java:42)",
      "12-26 10:00:05.200  9999  9999 F DEBUG   : *** *** *** *** *** *** *** *** *** *** *** *** *** *** *** ***",
      "12-26 10:00:05.201  9999  9999 F DEBUG   : pid: 5566, tid: 5590, name: RenderThread  >>> com.other.game <<<",
      "12-26 10:00:05.202  9999  9999 F DEBUG   : signal 11 (SIGSEGV), code 1 (SEGV_MAPERR), fault addr 0x0",
      "12-26 10:00:05.203  9999  9999 F DEBUG   : Abort message: 'bad pointer dereference'",
    ].join("\n");

    const incidents = parseLogcatCrashBuffer(sample, "com.example.app");
    assert.equal(incidents.length, 2);

    assert.equal(incidents[0].kind, "java");
    assert.equal(incidents[0].processName, "com.example.app");
    assert.equal(incidents[0].pid, 4321);
    assert.equal(incidents[0].matchesFilterPackage, true);
    assert.match(incidents[0].summary, /NullPointerException/);

    assert.equal(incidents[1].kind, "native");
    assert.equal(incidents[1].processName, "com.other.game");
    assert.equal(incidents[1].pid, 5566);
    assert.equal(incidents[1].matchesFilterPackage, false);
    assert.match(incidents[1].summary, /SIGSEGV/);
    assert.match(incidents[1].summary, /Abort message/);
  });

  it("extracts recent crash and ANR records from dumpsys dropbox index", () => {
    const index = [
      "Drop box contents: 5 entries",
      "2026-12-26 09:00:00 system_boot (text, 100 bytes)",
      "2026-12-26 09:10:00 data_app_crash (text, 2048 bytes)",
      "2026-12-26 09:20:00 data_app_anr (text, 4096 bytes)",
      "2026-12-26 09:30:00 SYSTEM_TOMBSTONE (text, 8192 bytes)",
    ].join("\n");

    const entries = parseDropboxCrashIndex(index);
    assert.deepEqual(entries, [
      { timestamp: "2026-12-26 09:30:00", tag: "SYSTEM_TOMBSTONE" },
      { timestamp: "2026-12-26 09:20:00", tag: "data_app_anr" },
      { timestamp: "2026-12-26 09:10:00", tag: "data_app_crash" },
    ]);
  });
});
