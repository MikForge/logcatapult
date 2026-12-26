import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { AdapterManager } from "../src/adapters/adapter-manager.ts";
import type { LogSessionContext, PanelAdapter } from "../src/adapters/types.ts";
import { formatLogEntry, parseThreadTimeLine } from "../src/logcat/parser.ts";

function withTempDir(fn: (dir: string) => Promise<void>): Promise<void> {
  const dir = mkdtempSync(path.join(os.tmpdir(), "logcatapult-test-"));
  return fn(dir).finally(() => {
    rmSync(dir, { recursive: true, force: true });
  });
}

const sessionCtx: LogSessionContext = {
  serial: "TEST_SERIAL",
  logFilePath: "/tmp/test.log",
  startedAt: "2026-12-26T00:00:00.000Z",
};

describe("AdapterManager", () => {
  it("loads all three parser export forms and performs two-way field/raw sync and drop filtering", async () => {
    await withTempDir(async (dir) => {
      const p1 = path.join(dir, "p1-default-obj.mjs");
      const p2 = path.join(dir, "p2-named-plugin.mjs");
      const p3 = path.join(dir, "p3-fn-shorthand.mjs");

      writeFileSync(
        p1,
        `export default {
          name: "rewrite-field",
          onLogEntry(entry) {
            if (entry.message.includes("drop-me")) return null;
            return { ...entry, tag: "SanitizedTag", message: entry.message.replace("secret", "***") };
          }
        };`,
        "utf8",
      );
      writeFileSync(
        p2,
        `export const plugin = {
          name: "mutate-raw",
          onLogEntry(entry) {
            return { ...entry, raw: "12-26 02:30:15.123  1234  5678 E UpdatedTag: " + entry.message };
          }
        };`,
        "utf8",
      );
      writeFileSync(
        p3,
        `export default function (entry) {
          return { ...entry, meta: { level: entry.level, tag: entry.tag } };
        }`,
        "utf8",
      );

      const manager = new AdapterManager({ enabled: false, host: "127.0.0.1", port: 8080 });
      await manager.loadParsers([p1, p2, p3]);
      assert.deepEqual(manager.loadedParserNames, ["rewrite-field", "mutate-raw", "p3-fn-shorthand.mjs"]);

      const dropped = parseThreadTimeLine("12-26 02:30:15.123  1234  5678 I OldTag: please drop-me");
      assert.ok(dropped);
      assert.equal(await manager.processEntry(dropped, sessionCtx), null);

      const kept = parseThreadTimeLine("12-26 02:30:15.123  1234  5678 I OldTag: token=secret");
      assert.ok(kept);
      const processed = await manager.processEntry(kept, sessionCtx);
      assert.ok(processed);
      assert.equal(processed.tag, "UpdatedTag");
      assert.equal(processed.level, "E");
      assert.equal(processed.message, "token=***");
      assert.deepEqual(processed.meta, { level: "E", tag: "UpdatedTag" });
      assert.equal(
        formatLogEntry(processed),
        '12-26 02:30:15.123  1234  5678 E UpdatedTag: token=*** | meta={"level":"E","tag":"UpdatedTag"}',
      );
    });
  });

  it("isolates throwing parsers and panel adapters without halting pipeline", async () => {
    await withTempDir(async (dir) => {
      const badParser = path.join(dir, "bad.mjs");
      const goodParser = path.join(dir, "good.mjs");

      writeFileSync(
        badParser,
        `export default {
          name: "bad-parser",
          onSessionStart() { throw new Error("start boom"); },
          onLogEntry() { throw new Error("entry boom"); },
          onSessionEnd() { throw new Error("end boom"); },
        };`,
        "utf8",
      );
      writeFileSync(
        goodParser,
        `export default {
          name: "good-parser",
          onLogEntry(entry) { return { ...entry, meta: { ok: true } }; }
        };`,
        "utf8",
      );

      const events: string[] = [];
      const goodPanel: PanelAdapter = {
        name: "good-panel",
        start() { events.push("start"); },
        onSessionStart() { events.push("sessionStart"); },
        onLogEntry(entry) { events.push(`entry:${entry.tag}`); },
        onSessionEnd() { events.push("sessionEnd"); },
        stop() { events.push("stop"); },
      };
      const badPanel: PanelAdapter = {
        name: "bad-panel",
        start() { throw new Error("panel start fail"); },
        onSessionStart() { throw new Error("panel session start fail"); },
        onLogEntry() { throw new Error("panel entry fail"); },
        onSessionEnd() { throw new Error("panel session end fail"); },
        stop() { throw new Error("panel stop fail"); },
      };

      const manager = new AdapterManager({ enabled: false, host: "127.0.0.1", port: 8080 });
      await manager.loadParsers([badParser, goodParser]);
      manager.registerPanelAdapter(badPanel);
      manager.registerPanelAdapter(goodPanel);

      const entry = parseThreadTimeLine("12-26 02:30:15.123  1234  5678 I SafeTag: hello");
      assert.ok(entry);

      await manager.startPanels();
      await manager.notifySessionStart(sessionCtx);
      const result = await manager.processEntry(entry, sessionCtx);
      await manager.notifySessionEnd(sessionCtx);
      await manager.stopPanels();

      assert.ok(result);
      assert.deepEqual(result.meta, { ok: true });
      assert.deepEqual(events, ["start", "sessionStart", "entry:SafeTag", "sessionEnd", "stop"]);
    });
  });
});
