import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { AdbServerClient } from "@yume-chan/adb";
import {
  classifyConnectionType,
  diffDiscoveredDevices,
  formatDiscoveredDevicesTable,
  mapAdbDevice,
  parseGetpropOutput,
  serializeDiscoveredDevicesJson,
  sortDiscoveredDevices,
} from "../src/adb/device-discovery.ts";

function makeRawDevice(
  overrides: Partial<AdbServerClient.Device> & Pick<AdbServerClient.Device, "serial">,
): AdbServerClient.Device {
  return {
    state: "device",
    authenticating: false,
    transportId: 1n,
    ...overrides,
  };
}

describe("device discovery", () => {
  it("classifies usb, emulator, tcp host:port, IPv6, and Android 11+ mDNS serials", () => {
    assert.equal(classifyConnectionType("R5CT1234ABC"), "usb");
    assert.equal(classifyConnectionType("emulator-5554"), "emulator");
    assert.equal(classifyConnectionType("192.168.1.10:5555"), "tcp");
    assert.equal(classifyConnectionType("[fe80::1]:5555"), "tcp");
    assert.equal(classifyConnectionType("adb-R5CT1234-xyz._adb-tls-connect._tcp"), "tcp");
    assert.equal(classifyConnectionType("adb-R5CT1234-xyz._adb._tcp."), "tcp");
  });

  it("parses getprop output and deduplicates manufacturer prefix in displayName", () => {
    const props = parseGetpropOutput(
      [
        "[ro.product.manufacturer]: [Xiaomi]",
        "[ro.product.marketname]: [Xiaomi 14 Pro]",
        "[ro.build.version.release]: [14]",
        "[ro.build.version.sdk]: [34]",
        "[ro.product.cpu.abi]: [arm64-v8a]",
        "malformed line ignored",
      ].join("\n"),
    );

    const xiaomi = mapAdbDevice(
      makeRawDevice({ serial: "XM001", model: "23116PN5BC", transportId: 7n }),
      props,
    );
    assert.equal(xiaomi.displayName, "Xiaomi 14 Pro");
    assert.equal(xiaomi.androidVersion, "14");
    assert.equal(xiaomi.sdkInt, 34);
    assert.equal(xiaomi.abi, "arm64-v8a");
    assert.equal(xiaomi.connectionType, "usb");

    const pixel = mapAdbDevice(
      makeRawDevice({ serial: "PX001", model: "Pixel_8", transportId: 8n }),
      {
        "ro.product.manufacturer": "Google",
        "ro.product.model": "Pixel 8",
      },
    );
    assert.equal(pixel.displayName, "Google Pixel 8");

    const fallback = mapAdbDevice(
      makeRawDevice({ serial: "FB001", state: "unauthorized", device: "shiba", transportId: 9n }),
    );
    assert.equal(fallback.displayName, "shiba");
  });

  it("sorts ready devices before unready ones and diffs add/remove/update events", () => {
    const devA = mapAdbDevice(makeRawDevice({ serial: "B_USB", state: "device", transportId: 1n }));
    const devB = mapAdbDevice(makeRawDevice({ serial: "A_USB", state: "unauthorized", transportId: 2n }));
    const devC = mapAdbDevice(makeRawDevice({ serial: "C_EMU", state: "offline", transportId: 3n }));

    const sorted = sortDiscoveredDevices([devC, devB, devA]);
    assert.deepEqual(
      sorted.map((d) => d.serial),
      ["B_USB", "A_USB", "C_EMU"],
    );

    const devBReady = mapAdbDevice(makeRawDevice({ serial: "A_USB", state: "device", transportId: 2n }));
    const devD = mapAdbDevice(makeRawDevice({ serial: "192.168.1.9:5555", state: "device", transportId: 4n }));
    const diff = diffDiscoveredDevices([devA, devB, devC], [devA, devBReady, devD]);

    assert.deepEqual(diff.added.map((d) => d.serial), ["192.168.1.9:5555"]);
    assert.deepEqual(diff.removed.map((d) => d.serial), ["C_EMU"]);
    assert.deepEqual(
      diff.updated.map((u) => `${u.previous.serial}:${u.previous.state}->${u.current.state}`),
      ["A_USB:unauthorized->device"],
    );
  });

  it("formats table output and serializes bigint transportId safely to JSON", () => {
    assert.match(formatDiscoveredDevicesTable([]), /未检测到任何 Android 设备/);

    const dev = mapAdbDevice(
      makeRawDevice({ serial: "SER123", state: "device", transportId: 42n }),
      {
        "ro.product.manufacturer": "Google",
        "ro.product.model": "Pixel 9",
        "ro.build.version.release": "15",
        "ro.build.version.sdk": "35",
      },
    );
    const table = formatDiscoveredDevicesTable([dev]);
    assert.match(table, /SER123/);
    assert.match(table, /Google Pixel 9/);
    assert.match(table, /Android 15 \(API 35\)/);

    const jsonText = serializeDiscoveredDevicesJson([dev]);
    const parsed = JSON.parse(jsonText) as Array<{ serial: string; transportId: string }>;
    assert.equal(parsed[0].serial, "SER123");
    assert.equal(parsed[0].transportId, "42");
  });
});
