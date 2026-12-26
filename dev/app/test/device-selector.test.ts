import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import { describe, it } from "node:test";
import { mapAdbDevice, type DiscoveredDevice } from "../src/adb/device-discovery.ts";
import { resolveTargetDevice } from "../src/adb/device-selector.ts";

function makeDevice(
  serial: string,
  state: "device" | "unauthorized" | "offline" = "device",
  transportId = 1n,
  model?: string,
): DiscoveredDevice {
  return mapAdbDevice(
    { serial, state, authenticating: false, transportId, model },
    model ? { "ro.product.model": model } : undefined,
  );
}

function createIoStreams(inputLines: string): {
  input: PassThrough;
  output: PassThrough;
  readOutput: () => string;
} {
  const input = new PassThrough();
  const output = new PassThrough();
  let captured = "";
  output.on("data", (chunk: Buffer) => {
    captured += chunk.toString("utf8");
  });
  input.end(inputLines);
  return {
    input,
    output,
    readOutput: () => captured,
  };
}

describe("device selector", () => {
  it("auto-selects single matching online device and filters by transport", async () => {
    const usb = makeDevice("USB_001", "device", 1n, "Pixel 8");
    const tcp = makeDevice("192.168.1.5:5555", "device", 2n, "Xiaomi 14");

    const single = await resolveTargetDevice(async () => [usb], {
      transport: "any",
      onMultiple: "prompt",
      isInteractiveTerminal: false,
    });
    assert.equal(single.kind, "selected");
    assert.equal(single.device.serial, "USB_001");

    const filtered = await resolveTargetDevice(async () => [usb, tcp], {
      transport: "tcp",
      onMultiple: "error",
      isInteractiveTerminal: false,
    });
    assert.equal(filtered.kind, "selected");
    assert.equal(filtered.device.serial, "192.168.1.5:5555");
  });

  it("handles explicit serial waiting, unauthorized status, and transport mismatch", async () => {
    const usbUnauth = makeDevice("USB_UNAUTH", "unauthorized", 1n);
    const emuReady = makeDevice("emulator-5554", "device", 2n);

    const missing = await resolveTargetDevice(async () => [emuReady], {
      serial: "MISSING_SER",
      transport: "any",
      onMultiple: "prompt",
      isInteractiveTerminal: false,
    });
    assert.equal(missing.kind, "wait");
    assert.match(missing.message, /MISSING_SER/);

    const unauth = await resolveTargetDevice(async () => [usbUnauth], {
      serial: "USB_UNAUTH",
      transport: "any",
      onMultiple: "prompt",
      isInteractiveTerminal: false,
    });
    assert.equal(unauth.kind, "wait");
    assert.match(unauth.message, /unauthorized/);

    await assert.rejects(
      () =>
        resolveTargetDevice(async () => [emuReady], {
          serial: "emulator-5554",
          transport: "usb",
          onMultiple: "prompt",
          isInteractiveTerminal: false,
        }),
      /emulator.*usb/i,
    );
  });

  it("enforces first, error, and non-TTY prompt policies when multiple devices are online", async () => {
    const d1 = makeDevice("SER_1", "device", 1n, "Device One");
    const d2 = makeDevice("SER_2", "device", 2n, "Device Two");
    const io = createIoStreams("");

    const firstRes = await resolveTargetDevice(async () => [d1, d2], {
      transport: "any",
      onMultiple: "first",
      isInteractiveTerminal: false,
      output: io.output,
    });
    assert.equal(firstRes.kind, "selected");
    assert.equal(firstRes.device.serial, "SER_1");

    await assert.rejects(
      () =>
        resolveTargetDevice(async () => [d1, d2], {
          transport: "any",
          onMultiple: "error",
          isInteractiveTerminal: true,
        }),
      /检测到多台在线设备/,
    );

    await assert.rejects(
      () =>
        resolveTargetDevice(async () => [d1, d2], {
          transport: "any",
          onMultiple: "prompt",
          isInteractiveTerminal: false,
        }),
      /非交互终端/,
    );

    await assert.rejects(
      () =>
        resolveTargetDevice(async () => [d1], {
          transport: "any",
          onMultiple: "prompt",
          forceInteractive: true,
          isInteractiveTerminal: false,
        }),
      /--select/,
    );
  });

  it("supports interactive selection by index, default enter, refresh, invalid retry, and cancel", async () => {
    const d1 = makeDevice("SER_1", "device", 1n, "Pixel 8");
    const d2 = makeDevice("SER_2", "device", 2n, "Xiaomi 14");

    // 1. 无效输入后重试，选择编号 2
    const ioIndex = createIoStreams("bad\n2\n");
    const selectedByIndex = await resolveTargetDevice(async () => [d1, d2], {
      transport: "any",
      onMultiple: "prompt",
      isInteractiveTerminal: true,
      input: ioIndex.input,
      output: ioIndex.output,
    });
    assert.equal(selectedByIndex.kind, "selected");
    assert.equal(selectedByIndex.device.serial, "SER_2");
    assert.match(ioIndex.readOutput(), /无效输入 "bad"/);

    // 2. 直接回车默认选 [1]
    const ioEnter = createIoStreams("\n");
    const selectedByEnter = await resolveTargetDevice(async () => [d1, d2], {
      transport: "any",
      onMultiple: "prompt",
      forceInteractive: true,
      isInteractiveTerminal: true,
      input: ioEnter.input,
      output: ioEnter.output,
    });
    assert.equal(selectedByEnter.kind, "selected");
    assert.equal(selectedByEnter.device.serial, "SER_1");

    // 3. 初始为 unauthorized，输入 r 刷新变为 device 后选择 1
    let scanCount = 0;
    const ioRefresh = createIoStreams("r\n1\n");
    const selectedAfterRefresh = await resolveTargetDevice(
      async () => {
        scanCount++;
        return scanCount === 1
          ? [makeDevice("SER_WAIT", "unauthorized", 1n)]
          : [makeDevice("SER_WAIT", "device", 1n, "OnePlus 12")];
      },
      {
        transport: "any",
        onMultiple: "prompt",
        forceInteractive: true,
        isInteractiveTerminal: true,
        input: ioRefresh.input,
        output: ioRefresh.output,
      },
    );
    assert.equal(scanCount, 2);
    assert.equal(selectedAfterRefresh.kind, "selected");
    assert.equal(selectedAfterRefresh.device.serial, "SER_WAIT");

    // 4. 输入 q 取消退出
    const ioCancel = createIoStreams("q\n");
    const cancelled = await resolveTargetDevice(async () => [d1, d2], {
      transport: "any",
      onMultiple: "prompt",
      isInteractiveTerminal: true,
      input: ioCancel.input,
      output: ioCancel.output,
    });
    assert.equal(cancelled.kind, "cancelled");
  });
});
