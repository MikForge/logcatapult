import assert from "node:assert/strict";
import { describe, it } from "node:test";
import vm from "node:vm";

import {
  buildInstallHookScript,
  buildUninstallHookScript,
} from "../src/v8-capture/hook-script.ts";
import {
  CDP_BINDING_NAME,
  DEFAULT_HTTP_WHITELIST,
  HOOK_SYMBOL_KEY,
} from "../src/v8-capture/types.ts";

type EmittedEvent = Record<string, unknown>;

interface MockSandboxOptions {
  xhrHasProtoAccessors?: boolean;
  xhrHasEventListeners?: boolean;
  wsHasProtoAccessors?: boolean;
  wsHasEventListeners?: boolean;
  xhrThrowOnResponseTextWhenNonText?: boolean;
  disableWeakRef?: boolean;
}

interface MockXHRInstance {
  readyState: number;
  status: number;
  statusText: string;
  responseType: string;
  responseURL: string;
  response: unknown;
  responseText: string;
  _method: string;
  _url: string;
  _reqHeaders: Record<string, string>;
  _resHeadersRaw: string;
  _sentBody: unknown;
  _listeners: Record<string, Array<(evt: unknown) => unknown>>;
  open(method: string, url: string): void;
  setRequestHeader(name: string, value: string): void;
  send(body?: unknown): void;
  getAllResponseHeaders(): string;
  addEventListener?(type: string, fn: (evt: unknown) => unknown, options?: unknown): void;
  removeEventListener?(type: string, fn: (evt: unknown) => unknown, options?: unknown): void;
  _fire(type: string, evt?: unknown): unknown[];
  _firePropOnly(type: string, evt?: unknown): unknown;
  onreadystatechange: ((evt?: unknown) => unknown) | null;
  onload: ((evt?: unknown) => unknown) | null;
  onerror: ((evt?: unknown) => unknown) | null;
  onabort: ((evt?: unknown) => unknown) | null;
  ontimeout: ((evt?: unknown) => unknown) | null;
}

interface MockWSInstance {
  url: string;
  protocols?: string | string[];
  readyState: number;
  _sent: unknown[];
  _closedArgs: unknown[] | null;
  _listeners: Record<string, Array<(evt: unknown) => unknown>>;
  send(data: unknown): void;
  close(code?: number, reason?: string): void;
  addEventListener?(type: string, fn: (evt: unknown) => unknown, options?: unknown): void;
  removeEventListener?(type: string, fn: (evt: unknown) => unknown, options?: unknown): void;
  _fire(type: string, evt?: unknown): unknown[];
  _firePropOnly(type: string, evt?: unknown): unknown;
  onopen: ((evt?: unknown) => unknown) | null;
  onmessage: ((evt?: unknown) => unknown) | null;
  onclose: ((evt?: unknown) => unknown) | null;
  onerror: ((evt?: unknown) => unknown) | null;
}

function createJsbsandbox(opts: MockSandboxOptions = {}) {
  const events: EmittedEvent[] = [];
  const xhrHasProtoAccessors = opts.xhrHasProtoAccessors ?? true;
  const xhrHasEventListeners = opts.xhrHasEventListeners ?? true;
  const wsHasProtoAccessors = opts.wsHasProtoAccessors ?? true;
  const wsHasEventListeners = opts.wsHasEventListeners ?? true;
  const throwOnBadResponseText = opts.xhrThrowOnResponseTextWhenNonText ?? true;

  function MockXMLHttpRequest(this: MockXHRInstance) {
    this.readyState = 0;
    this.status = 0;
    this.statusText = "";
    this.responseType = "";
    this.responseURL = "";
    this.response = null;
    this._method = "";
    this._url = "";
    this._reqHeaders = {};
    this._resHeadersRaw = "";
    this._sentBody = undefined;
    this._listeners = {};
    Object.defineProperty(this, "_rawText", {
      value: "",
      writable: true,
      enumerable: false,
      configurable: true,
    });
    Object.defineProperty(this, "_handlerSlots", {
      value: Object.create(null),
      writable: false,
      enumerable: false,
      configurable: true,
    });
  }

  Object.defineProperty(MockXMLHttpRequest, "UNSENT", { value: 0, enumerable: true, configurable: true });
  Object.defineProperty(MockXMLHttpRequest, "OPENED", { value: 1, enumerable: true, configurable: true });
  Object.defineProperty(MockXMLHttpRequest, "HEADERS_RECEIVED", { value: 2, enumerable: true, configurable: true });
  Object.defineProperty(MockXMLHttpRequest, "LOADING", { value: 3, enumerable: true, configurable: true });
  Object.defineProperty(MockXMLHttpRequest, "DONE", { value: 4, enumerable: true, configurable: true });

  Object.defineProperty(MockXMLHttpRequest.prototype, "responseText", {
    configurable: true,
    enumerable: true,
    get(this: MockXHRInstance & { _rawText: string }) {
      if (throwOnBadResponseText && this.responseType !== "" && this.responseType !== "text") {
        throw new Error(
          `InvalidStateError: Failed to read 'responseText' when responseType is '${this.responseType}'`,
        );
      }
      return this._rawText;
    },
    set(this: MockXHRInstance & { _rawText: string }, val: string) {
      this._rawText = val;
    },
  });

  MockXMLHttpRequest.prototype.open = function open(this: MockXHRInstance, method: string, url: string) {
    this._method = method;
    this._url = url;
    this.readyState = 1;
    return "open-ok";
  };

  MockXMLHttpRequest.prototype.setRequestHeader = function setRequestHeader(
    this: MockXHRInstance,
    name: string,
    value: string,
  ) {
    this._reqHeaders[name] = value;
  };

  MockXMLHttpRequest.prototype.send = function send(this: MockXHRInstance, body?: unknown) {
    this._sentBody = body;
    return "send-ok";
  };

  MockXMLHttpRequest.prototype.getAllResponseHeaders = function getAllResponseHeaders(
    this: MockXHRInstance,
  ) {
    return this._resHeadersRaw;
  };

  if (xhrHasEventListeners) {
    MockXMLHttpRequest.prototype.addEventListener = function addEventListener(
      this: MockXHRInstance,
      type: string,
      fn: (evt: unknown) => unknown,
    ) {
      if (!this._listeners[type]) this._listeners[type] = [];
      this._listeners[type].push(fn);
    };

    MockXMLHttpRequest.prototype.removeEventListener = function removeEventListener(
      this: MockXHRInstance,
      type: string,
      fn: (evt: unknown) => unknown,
    ) {
      const list = this._listeners[type];
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx !== -1) list.splice(idx, 1);
    };
  }

  MockXMLHttpRequest.prototype._fire = function _fire(this: MockXHRInstance, type: string, evt?: unknown) {
    const results: unknown[] = [];
    const prop = `on${type}` as
      | "onreadystatechange"
      | "onload"
      | "onerror"
      | "onabort"
      | "ontimeout";
    const slots = (this as MockXHRInstance & { _handlerSlots: Record<string, unknown> })._handlerSlots;
    const direct = xhrHasProtoAccessors ? slots[prop] : this[prop];
    if (typeof direct === "function") {
      results.push((direct as (evt?: unknown) => unknown).call(this, evt));
    }
    const list = this._listeners[type] ? [...this._listeners[type]] : [];
    for (const fn of list) {
      results.push(fn.call(this, evt));
    }
    return results;
  };

  MockXMLHttpRequest.prototype._firePropOnly = function _firePropOnly(
    this: MockXHRInstance,
    type: string,
    evt?: unknown,
  ) {
    const prop = `on${type}` as
      | "onreadystatechange"
      | "onload"
      | "onerror"
      | "onabort"
      | "ontimeout";
    const slots = (this as MockXHRInstance & { _handlerSlots: Record<string, unknown> })._handlerSlots;
    const direct = xhrHasProtoAccessors ? slots[prop] : this[prop];
    if (typeof direct === "function") {
      return (direct as (evt?: unknown) => unknown).call(this, evt);
    }
    return undefined;
  };

  if (xhrHasProtoAccessors) {
    for (const prop of ["onreadystatechange", "onload", "onerror", "onabort", "ontimeout"] as const) {
      Object.defineProperty(MockXMLHttpRequest.prototype, prop, {
        configurable: true,
        enumerable: true,
        get(this: MockXHRInstance & { _handlerSlots: Record<string, unknown> }) {
          return this._handlerSlots[prop] ?? null;
        },
        set(this: MockXHRInstance & { _handlerSlots: Record<string, unknown> }, fn: unknown) {
          this._handlerSlots[prop] = fn;
        },
      });
    }
  }

  function MockWebSocket(this: MockWSInstance, url: string, protocols?: string | string[]) {
    this.url = url;
    this.protocols = protocols;
    this.readyState = 0;
    this._sent = [];
    this._closedArgs = null;
    this._listeners = {};
    Object.defineProperty(this, "_handlerSlots", {
      value: Object.create(null),
      writable: false,
      enumerable: false,
      configurable: true,
    });
  }

  Object.defineProperty(MockWebSocket, "CONNECTING", { value: 0, enumerable: true, configurable: true });
  Object.defineProperty(MockWebSocket, "OPEN", { value: 1, enumerable: true, configurable: true });
  Object.defineProperty(MockWebSocket, "CLOSING", { value: 2, enumerable: true, configurable: true });
  Object.defineProperty(MockWebSocket, "CLOSED", { value: 3, enumerable: true, configurable: true });

  MockWebSocket.prototype.send = function send(this: MockWSInstance, data: unknown) {
    this._sent.push(data);
    return "ws-send-ok";
  };

  MockWebSocket.prototype.close = function close(this: MockWSInstance, code?: number, reason?: string) {
    this._closedArgs = [code, reason];
    this.readyState = 3;
    return "ws-close-ok";
  };

  if (wsHasEventListeners) {
    MockWebSocket.prototype.addEventListener = function addEventListener(
      this: MockWSInstance,
      type: string,
      fn: (evt: unknown) => unknown,
    ) {
      if (!this._listeners[type]) this._listeners[type] = [];
      this._listeners[type].push(fn);
    };

    MockWebSocket.prototype.removeEventListener = function removeEventListener(
      this: MockWSInstance,
      type: string,
      fn: (evt: unknown) => unknown,
    ) {
      const list = this._listeners[type];
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx !== -1) list.splice(idx, 1);
    };
  }

  MockWebSocket.prototype._fire = function _fire(this: MockWSInstance, type: string, evt?: unknown) {
    const results: unknown[] = [];
    const prop = `on${type}` as "onopen" | "onmessage" | "onclose" | "onerror";
    const slots = (this as MockWSInstance & { _handlerSlots: Record<string, unknown> })._handlerSlots;
    const direct = wsHasProtoAccessors ? slots[prop] : this[prop];
    if (typeof direct === "function") {
      results.push((direct as (evt?: unknown) => unknown).call(this, evt));
    }
    const list = this._listeners[type] ? [...this._listeners[type]] : [];
    for (const fn of list) {
      results.push(fn.call(this, evt));
    }
    return results;
  };

  MockWebSocket.prototype._firePropOnly = function _firePropOnly(
    this: MockWSInstance,
    type: string,
    evt?: unknown,
  ) {
    const prop = `on${type}` as "onopen" | "onmessage" | "onclose" | "onerror";
    const slots = (this as MockWSInstance & { _handlerSlots: Record<string, unknown> })._handlerSlots;
    const direct = wsHasProtoAccessors ? slots[prop] : this[prop];
    if (typeof direct === "function") {
      return (direct as (evt?: unknown) => unknown).call(this, evt);
    }
    return undefined;
  };

  if (wsHasProtoAccessors) {
    for (const prop of ["onopen", "onmessage", "onclose", "onerror"] as const) {
      Object.defineProperty(MockWebSocket.prototype, prop, {
        configurable: true,
        enumerable: true,
        get(this: MockWSInstance & { _handlerSlots: Record<string, unknown> }) {
          return this._handlerSlots[prop] ?? null;
        },
        set(this: MockWSInstance & { _handlerSlots: Record<string, unknown> }, fn: unknown) {
          this._handlerSlots[prop] = fn;
        },
      });
    }
  }

  const sandbox: Record<string, unknown> = {
    XMLHttpRequest: MockXMLHttpRequest,
    WebSocket: MockWebSocket,
    [CDP_BINDING_NAME]: (raw: string) => {
      events.push(JSON.parse(raw) as EmittedEvent);
    },
    // Deliberately NO btoa, NO Buffer, NO TextEncoder — simulate bare Android JSB.
    btoa: undefined,
    atob: undefined,
    Buffer: undefined,
    TextEncoder: undefined,
  };

  if (opts.disableWeakRef) {
    sandbox.WeakRef = undefined;
  }

  const context = vm.createContext(sandbox);
  return {
    context,
    sandbox,
    events,
    OrigXHR: MockXMLHttpRequest,
    OrigWS: MockWebSocket,
  };
}

describe("hook-script", () => {
  it("runs cleanly without btoa, Buffer, or TextEncoder and preserves monotonic seq + ts", () => {
    const { context, events } = createJsbsandbox();
    const install = buildInstallHookScript({
      bindingName: CDP_BINDING_NAME,
      httpMaxBody: 1024,
      httpWhitelist: DEFAULT_HTTP_WHITELIST,
      contextTag: "ctx-1",
    });

    const res = vm.runInContext(install, context) as { installed: boolean; reused: boolean };
    assert.equal(res.installed, true);
    assert.equal(res.reused, false);
    assert.equal(events.length, 1);
    assert.equal(events[0].kind, "lifecycle");
    assert.equal(events[0].event, "hook_installed");
    assert.equal(events[0].seq, 1);
    assert.equal(typeof events[0].ts, "number");
  });

  it("is idempotent on repeated injection without double-wrapping", () => {
    const { context, events } = createJsbsandbox();
    const install = buildInstallHookScript({
      bindingName: CDP_BINDING_NAME,
      httpMaxBody: 512,
      httpWhitelist: DEFAULT_HTTP_WHITELIST,
    });

    const first = vm.runInContext(install, context) as { reused: boolean };
    const wrappedXhr = context.XMLHttpRequest;
    const wrappedWs = context.WebSocket;
    const second = vm.runInContext(install, context) as { reused: boolean };

    assert.equal(first.reused, false);
    assert.equal(second.reused, true);
    assert.equal(context.XMLHttpRequest, wrappedXhr);
    assert.equal(context.WebSocket, wrappedWs);

    vm.runInContext(
      `
      const xhr = new XMLHttpRequest();
      xhr.open("GET", "https://game.test/ping");
      xhr.send();
      `,
      context,
    );

    const reqEvents = events.filter((e) => e.kind === "xhr_req");
    assert.equal(reqEvents.length, 1);
    assert.equal(reqEvents[0].reqId, "xhr_1");
  });

  it("supports both addEventListener and direct property handlers without polluting objects", () => {
    const { context, events } = createJsbsandbox();
    vm.runInContext(
      buildInstallHookScript({
        bindingName: CDP_BINDING_NAME,
        httpMaxBody: 4096,
        httpWhitelist: DEFAULT_HTTP_WHITELIST,
      }),
      context,
    );

    const result = vm.runInContext(
      `
      const xhr1 = new XMLHttpRequest();
      const ownKeysBefore = Object.getOwnPropertyNames(xhr1);
      const xhr1OpenRet = xhr1.open("POST", "https://game.test/login");
      xhr1.setRequestHeader("X-Token", "abc");
      xhr1.setRequestHeader("x-token", "def");
      const xhr1SendRet = xhr1.send("hello=1");
      const ownKeysAfter = Object.getOwnPropertyNames(xhr1);

      let propCalls = 0;
      const myLoad = function () { propCalls += 1; return "load-return"; };
      xhr1.onload = myLoad;
      const getterPreserved = xhr1.onload === myLoad;
      xhr1.status = 200;
      xhr1.statusText = "OK";
      xhr1.responseType = "";
      xhr1.responseText = '{"ok":true}';
      xhr1._resHeadersRaw = "Content-Type: application/json\\r\\nSet-Cookie: a=1\\r\\nSet-Cookie: b=2";
      const loadRet = xhr1._firePropOnly("load");

      const xhr2 = new XMLHttpRequest();
      xhr2.open("GET", "https://game.test/items");
      xhr2.send();
      let listenerCalls = 0;
      const listener = () => { listenerCalls += 1; };
      xhr2.addEventListener("readystatechange", listener);
      xhr2.readyState = 4;
      xhr2.status = 200;
      xhr2.responseType = "text";
      xhr2.responseText = "items-ok";
      xhr2._fire("readystatechange");
      // Remove listener verifies wrapper mapping works.
      xhr2.removeEventListener("readystatechange", listener);
      xhr2._fire("readystatechange");

      let appErr = null;
      const xhr3 = new XMLHttpRequest();
      xhr3.open("GET", "https://game.test/boom");
      xhr3.send();
      xhr3.onload = () => { throw new Error("app-boom"); };
      xhr3.status = 500;
      xhr3.responseText = "err";
      try {
        xhr3._firePropOnly("load");
      } catch (e) {
        appErr = e.message;
      }

      ({ ownKeysBefore, ownKeysAfter, xhr1OpenRet, xhr1SendRet, getterPreserved, propCalls, loadRet, listenerCalls, appErr });
      `,
      context,
    ) as {
      ownKeysBefore: string[];
      ownKeysAfter: string[];
      xhr1OpenRet: string;
      xhr1SendRet: string;
      getterPreserved: boolean;
      propCalls: number;
      loadRet: string;
      listenerCalls: number;
      appErr: string;
    };

    assert.deepEqual(result.ownKeysAfter, result.ownKeysBefore);
    assert.equal(result.xhr1OpenRet, "open-ok");
    assert.equal(result.xhr1SendRet, "send-ok");
    assert.equal(result.getterPreserved, true);
    assert.equal(result.propCalls, 1);
    assert.equal(result.loadRet, "load-return");
    assert.equal(result.listenerCalls, 1);
    assert.equal(result.appErr, "app-boom");

    const req1 = events.find((e) => e.kind === "xhr_req" && e.reqId === "xhr_1");
    assert.ok(req1);
    assert.deepEqual(req1.headers, { "X-Token": "abc, def" });

    const res1 = events.find((e) => e.kind === "xhr_res" && e.reqId === "xhr_1");
    assert.ok(res1);
    assert.equal(res1.body, '{"ok":true}');
    assert.deepEqual(res1.headers, {
      "Content-Type": "application/json",
      "Set-Cookie": "a=1, b=2",
    });

    const res2 = events.find((e) => e.kind === "xhr_res" && e.reqId === "xhr_2");
    assert.ok(res2);
    assert.equal(res2.body, "items-ok");
    assert.equal(events.filter((e) => e.kind === "xhr_res" && e.reqId === "xhr_2").length, 1);
  });

  it("handles JSB without prototype accessors for on* properties", () => {
    const { context, events } = createJsbsandbox({
      xhrHasProtoAccessors: false,
      wsHasProtoAccessors: false,
      xhrHasEventListeners: false,
      wsHasEventListeners: false,
      disableWeakRef: true,
    });

    vm.runInContext(
      buildInstallHookScript({
        bindingName: CDP_BINDING_NAME,
        httpMaxBody: 1024,
        httpWhitelist: DEFAULT_HTTP_WHITELIST,
      }),
      context,
    );

    const out = vm.runInContext(
      `
      const xhr = new XMLHttpRequest();
      xhr.open("GET", "https://game.test/jsb-only");
      xhr.send();
      xhr.onreadystatechange = function () { return "rs-ret"; };
      xhr.readyState = 4;
      xhr.status = 200;
      xhr.responseText = "jsb-body";
      const rsRet = xhr._firePropOnly("readystatechange");

      const ws = new WebSocket("wss://game.test/jsb");
      let got = null;
      ws.onmessage = function (evt) { got = evt.data; return "ws-ret"; };
      const wsRet = ws._firePropOnly("message", { data: "hello-jsb" });
      ({ rsRet, got, wsRet });
      `,
      context,
    ) as { rsRet: string; got: string; wsRet: string };

    assert.equal(out.rsRet, "rs-ret");
    assert.equal(out.got, "hello-jsb");
    assert.equal(out.wsRet, "ws-ret");

    assert.equal(events.filter((e) => e.kind === "xhr_res").length, 1);
    const frame = events.find((e) => e.kind === "ws_frame");
    assert.ok(frame);
    assert.equal(frame.payload, "hello-jsb");
    assert.equal(frame.dir, "recv");
  });

  it("checks responseType before responseText (arraybuffer, json, blob)", () => {
    const { context, events } = createJsbsandbox({
      xhrThrowOnResponseTextWhenNonText: true,
    });

    vm.runInContext(
      buildInstallHookScript({
        bindingName: CDP_BINDING_NAME,
        httpMaxBody: 4096,
        httpWhitelist: DEFAULT_HTTP_WHITELIST,
      }),
      context,
    );

    vm.runInContext(
      `
      // 1. arraybuffer
      const x1 = new XMLHttpRequest();
      x1.open("GET", "https://game.test/bin");
      x1.send();
      x1.status = 200;
      x1.responseType = "arraybuffer";
      x1.response = new Uint8Array([0, 1, 2, 253, 254, 255]).buffer;
      x1._fire("load");

      // 2. json
      const x2 = new XMLHttpRequest();
      x2.open("GET", "https://game.test/cfg");
      x2.send();
      x2.status = 200;
      x2.responseType = "json";
      x2.response = { hello: "world", n: 42 };
      x2._fire("load");

      // 3. blob (unsupported — must NOT read responseText or throw hook_error)
      const x3 = new XMLHttpRequest();
      x3.open("GET", "https://game.test/blob");
      x3.send();
      x3.status = 200;
      x3.responseType = "blob";
      x3.response = { size: 12 };
      x3._fire("load");
      `,
      context,
    );

    const errors = events.filter((e) => e.kind === "hook_error");
    assert.equal(errors.length, 0);

    const r1 = events.find((e) => e.kind === "xhr_res" && e.reqId === "xhr_1");
    assert.ok(r1);
    assert.equal(r1.bodyEncoding, "base64");
    assert.equal(r1.byteLength, 6);
    assert.deepEqual(
      Buffer.from(r1.body as string, "base64"),
      Buffer.from([0, 1, 2, 253, 254, 255]),
    );

    const r2 = events.find((e) => e.kind === "xhr_res" && e.reqId === "xhr_2");
    assert.ok(r2);
    assert.equal(r2.bodyEncoding, "json");
    assert.deepEqual(JSON.parse(r2.body as string), { hello: "world", n: 42 });

    const r3 = events.find((e) => e.kind === "xhr_res" && e.reqId === "xhr_3");
    assert.ok(r3);
    assert.equal(r3.bodyEncoding, "unsupported");
    assert.equal(r3.body, null);
  });

  it("slices ArrayBufferView strictly by byteOffset and byteLength", () => {
    const { context, events } = createJsbsandbox();
    vm.runInContext(
      buildInstallHookScript({
        bindingName: CDP_BINDING_NAME,
        httpMaxBody: 4096,
        httpWhitelist: DEFAULT_HTTP_WHITELIST,
      }),
      context,
    );

    vm.runInContext(
      `
      const backing = new Uint8Array([99, 98, 10, 20, 30, 40, 97, 96]);
      const view = new Uint8Array(backing.buffer, 2, 4); // [10, 20, 30, 40]
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "https://game.test/upload");
      xhr.send(view);

      const ws = new WebSocket("wss://game.test/ws");
      const dv = new DataView(backing.buffer, 3, 2); // [20, 30]
      ws.send(dv);
      `,
      context,
    );

    const req = events.find((e) => e.kind === "xhr_req");
    assert.ok(req);
    assert.equal(req.bodyEncoding, "base64");
    assert.equal(req.byteLength, 4);
    assert.deepEqual(Buffer.from(req.body as string, "base64"), Buffer.from([10, 20, 30, 40]));

    const frame = events.find((e) => e.kind === "ws_frame");
    assert.ok(frame);
    assert.equal(frame.dataType, "binary");
    assert.equal(frame.byteLength, 2);
    assert.deepEqual(Buffer.from(frame.payload as string, "base64"), Buffer.from([20, 30]));
  });

  it("encodes large binary payloads with chunked Base64 without stack overflow", () => {
    const { context, events } = createJsbsandbox();
    vm.runInContext(
      buildInstallHookScript({
        bindingName: CDP_BINDING_NAME,
        httpMaxBody: 1024,
        httpWhitelist: DEFAULT_HTTP_WHITELIST,
      }),
      context,
    );

    const size = 250_003; // Large and not divisible by 3 or 3072.
    const expected = Buffer.alloc(size);
    for (let i = 0; i < size; i++) {
      expected[i] = (i * 37 + 13) & 0xff;
    }
    context.__largeBytes = new Uint8Array(expected);

    vm.runInContext(
      `
      const ws = new WebSocket("wss://game.test/big");
      ws.send(__largeBytes);
      `,
      context,
    );

    const frame = events.find((e) => e.kind === "ws_frame");
    assert.ok(frame);
    assert.equal(frame.byteLength, size);
    assert.equal(frame.payload, expected.toString("base64"));
  });

  it("never truncates whitelisted URLs (including decrpytKey) and truncates non-whitelisted bodies", () => {
    const { context, events } = createJsbsandbox();
    vm.runInContext(
      buildInstallHookScript({
        bindingName: CDP_BINDING_NAME,
        httpMaxBody: 16,
        httpWhitelist: DEFAULT_HTTP_WHITELIST,
      }),
      context,
    );

    const longBody = "A".repeat(200);
    vm.runInContext(
      `
      const x1 = new XMLHttpRequest();
      x1.open("GET", "https://game.test/api/DECRPYTKEY?v=1");
      x1.send();
      x1.status = 200;
      x1.responseText = ${JSON.stringify(longBody)};
      x1._fire("load");

      const x2 = new XMLHttpRequest();
      x2.open("GET", "https://game.test/api/other");
      x2.send();
      x2.status = 200;
      x2.responseText = ${JSON.stringify(longBody)};
      x2._fire("load");

      const x3 = new XMLHttpRequest();
      x3.open("POST", "https://game.test/api/bin-other");
      const bin = new Uint8Array(100);
      for (let i = 0; i < 100; i++) bin[i] = i;
      x3.send(bin);
      `,
      context,
    );

    const r1 = events.find((e) => e.kind === "xhr_res" && e.reqId === "xhr_1");
    assert.ok(r1);
    assert.equal(r1.whitelisted, true);
    assert.equal(r1.truncated, false);
    assert.equal(r1.body, longBody);
    assert.equal(r1.byteLength, 200);

    const r2 = events.find((e) => e.kind === "xhr_res" && e.reqId === "xhr_2");
    assert.ok(r2);
    assert.equal(r2.whitelisted, false);
    assert.equal(r2.truncated, true);
    assert.equal((r2.body as string).length, 16);
    assert.equal(r2.byteLength, 200);

    const q3 = events.find((e) => e.kind === "xhr_req" && e.reqId === "xhr_3");
    assert.ok(q3);
    assert.equal(q3.whitelisted, false);
    assert.equal(q3.truncated, true);
    assert.equal(q3.byteLength, 100);
    assert.equal(Buffer.from(q3.body as string, "base64").byteLength, 16);
  });

  it("preserves WebSocket prototype chain, static constants, instanceof, and deduplicates events", () => {
    const { context, events, OrigWS } = createJsbsandbox();
    vm.runInContext(
      buildInstallHookScript({
        bindingName: CDP_BINDING_NAME,
        httpMaxBody: 1024,
        httpWhitelist: DEFAULT_HTTP_WHITELIST,
      }),
      context,
    );

    const info = vm.runInContext(
      `
      const ws = new WebSocket("wss://game.test/gate", ["v1", "v2"]);
      const sameProto = Object.getPrototypeOf(ws) === WebSocket.prototype;
      const isInstance = ws instanceof WebSocket;
      const consts = [WebSocket.CONNECTING, WebSocket.OPEN, WebSocket.CLOSING, WebSocket.CLOSED];
      const msgEvt = { data: "ping" };
      ws.onmessage = () => {};
      ws.addEventListener("message", () => {});
      ws._fire("message", msgEvt);
      ws._fire("open", {});
      ws._fire("close", { code: 1000, reason: "bye", wasClean: true });
      ({ sameProto, isInstance, consts, ws });
      `,
      context,
    ) as { sameProto: boolean; isInstance: boolean; consts: number[]; ws: unknown };

    assert.equal(info.sameProto, true);
    assert.equal(info.isInstance, true);
    assert.equal(info.ws instanceof OrigWS, true);
    assert.deepEqual(Array.from(info.consts), [0, 1, 2, 3]);

    assert.equal(events.filter((e) => e.kind === "ws_open").length, 1);
    const openEvt = events.find((e) => e.kind === "ws_open");
    assert.deepEqual(openEvt?.protocols, ["v1", "v2"]);
    // Same event object delivered to both onmessage and addEventListener emits once.
    assert.equal(events.filter((e) => e.kind === "ws_frame").length, 1);
    const closeEvt = events.find((e) => e.kind === "ws_close");
    assert.ok(closeEvt);
    assert.equal(closeEvt.code, 1000);
    assert.equal(closeEvt.reason, "bye");
    assert.equal(closeEvt.wasClean, true);
  });

  it("isolates hook errors into hook_error events without breaking app execution", () => {
    const { context, events } = createJsbsandbox();
    vm.runInContext(
      buildInstallHookScript({
        bindingName: CDP_BINDING_NAME,
        httpMaxBody: 1024,
        httpWhitelist: DEFAULT_HTTP_WHITELIST,
      }),
      context,
    );

    const ret = vm.runInContext(
      `
      const xhr = new XMLHttpRequest();
      xhr.open("GET", "https://game.test/bad-headers");
      Object.defineProperty(xhr, "getAllResponseHeaders", {
        value() { throw new Error("native-header-fail"); }
      });
      xhr.send();
      Object.defineProperty(xhr, "responseText", {
        get() { throw new Error("native-body-fail"); }
      });
      xhr.status = 200;
      xhr._fire("load");
      "still-alive";
      `,
      context,
    );

    assert.equal(ret, "still-alive");
    const errs = events.filter((e) => e.kind === "hook_error");
    assert.ok(errs.length >= 1);
    assert.equal(errs[0].source, "xhr.responseText");
  });

  it("uninstall restores constructors, prototype methods, descriptors, detaches live listeners, and deletes Symbol", () => {
    const { context, events, OrigXHR, OrigWS } = createJsbsandbox();
    const origXhrOpen = OrigXHR.prototype.open;
    const origXhrSend = OrigXHR.prototype.send;
    const origWsSend = OrigWS.prototype.send;
    const origWsOnMessageDesc = Object.getOwnPropertyDescriptor(OrigWS.prototype, "onmessage");
    const origXhrOnLoadDesc = Object.getOwnPropertyDescriptor(OrigXHR.prototype, "onload");

    vm.runInContext(
      buildInstallHookScript({
        bindingName: CDP_BINDING_NAME,
        httpMaxBody: 1024,
        httpWhitelist: DEFAULT_HTTP_WHITELIST,
      }),
      context,
    );

    const liveObjects = vm.runInContext(
      `
      const xhr = new XMLHttpRequest();
      xhr.open("GET", "https://game.test/inflight");
      xhr.send();
      const ws = new WebSocket("wss://game.test/live");
      ({ xhr, ws });
      `,
      context,
    ) as { xhr: MockXHRInstance; ws: MockWSInstance };

    assert.ok(liveObjects.xhr._listeners.load?.length > 0);
    assert.ok(liveObjects.ws._listeners.message?.length > 0);

    const unRes = vm.runInContext(buildUninstallHookScript(HOOK_SYMBOL_KEY), context) as {
      uninstalled: boolean;
    };
    assert.equal(unRes.uninstalled, true);
    assert.equal(context.XMLHttpRequest, OrigXHR);
    assert.equal(context.WebSocket, OrigWS);
    assert.equal(OrigXHR.prototype.open, origXhrOpen);
    assert.equal(OrigXHR.prototype.send, origXhrSend);
    assert.equal(OrigWS.prototype.send, origWsSend);
    assert.deepEqual(
      Object.getOwnPropertyDescriptor(OrigWS.prototype, "onmessage"),
      origWsOnMessageDesc,
    );
    assert.deepEqual(
      Object.getOwnPropertyDescriptor(OrigXHR.prototype, "onload"),
      origXhrOnLoadDesc,
    );
    assert.equal(
      (context as Record<symbol, unknown>)[Symbol.for(HOOK_SYMBOL_KEY)],
      undefined,
    );

    // Internal listeners detached from live in-flight objects.
    assert.equal(liveObjects.xhr._listeners.load?.length ?? 0, 0);
    assert.equal(liveObjects.ws._listeners.message?.length ?? 0, 0);

    const countBefore = events.length;
    liveObjects.xhr._fire("load");
    liveObjects.ws._fire("message", { data: "after-uninstall" });
    vm.runInContext(
      `
      const x = new XMLHttpRequest();
      x.open("GET", "https://game.test/after");
      x.send();
      `,
      context,
    );
    assert.equal(events.length, countBefore);
  });

  it("forwards setter-only LayaBox WebSocket accessors (onopen/onclose/onerror) with bare invocation", () => {
    const events: EmittedEvent[] = [];
    const sandbox: Record<string, unknown> = {
      [CDP_BINDING_NAME]: (raw: string) => {
        events.push(JSON.parse(raw) as EmittedEvent);
      },
      Date,
      JSON,
      Object,
      Array,
      Symbol,
      WeakMap,
      WeakSet,
      Set,
      Uint8Array,
      ArrayBuffer,
      Reflect,
      String,
      Number,
      Boolean,
      Error,
      Math,
    };
    sandbox.globalThis = sandbox;
    const context = vm.createContext(sandbox);

    vm.runInContext(
      `
      class LayaWebSocket {
        constructor(url) {
          this.url = url;
          this._native = {
            onopen: null,
            onclose: null,
            onerror: null,
            sent: [],
            send: (m) => { this._native.sent.push(m); },
            close: () => {},
          };
          this.onmessage = null;
        }
        set onopen(f) {
          this._native.onopen = function () {
            f({ type: "open" }); // bare call — 'this' is not the LayaWebSocket instance
          };
        }
        set onclose(f) {
          this._native.onclose = f;
        }
        set onerror(f) {
          this._native.onerror = f;
        }
        addEventListener() {}
        removeEventListener() {}
        send(msg) { this._native.send(msg); }
        close() { this._native.close(); }
      }
      globalThis.WebSocket = LayaWebSocket;
      `,
      context,
    );

    const OrigLayaWS = context.WebSocket as { prototype: Record<string, unknown> };
    const origOnOpenDesc = Object.getOwnPropertyDescriptor(OrigLayaWS.prototype, "onopen");

    vm.runInContext(
      buildInstallHookScript({
        bindingName: CDP_BINDING_NAME,
        httpMaxBody: 4096,
        httpWhitelist: DEFAULT_HTTP_WHITELIST,
      }),
      context,
    );

    const result = vm.runInContext(
      `
      const ws = new WebSocket("wss://game.test/login");
      const calls = [];
      const userOpen = function () { calls.push("open"); };
      const userClose = function () { calls.push("close"); };
      ws.onopen = userOpen;
      ws.onclose = userClose;
      ws.onmessage = function (evt) { calls.push("msg:" + evt.data); };

      // Simulate native firing open/message/close
      ws._native.onopen();
      ws.send("ping");
      ws.onmessage({ data: "pong" });
      ws._native.onclose({ code: 1000, reason: "bye", wasClean: true });

      ({
        calls,
        openSetterAttached: typeof ws._native.onopen === "function",
        getOnOpenMatches: ws.onopen === userOpen,
        sent: ws._native.sent,
        ws,
        userOpen,
      });
      `,
      context,
    ) as {
      calls: string[];
      openSetterAttached: boolean;
      getOnOpenMatches: boolean;
      sent: string[];
      ws: { _native: { onopen: unknown } };
      userOpen: unknown;
    };

    assert.equal(result.openSetterAttached, true, "native setter must receive wrapped onopen");
    assert.equal(result.getOnOpenMatches, true, "getter on setter-only prop should return userFn while installed");
    assert.deepEqual(Array.from(result.calls), ["open", "msg:pong", "close"]);
    assert.deepEqual(Array.from(result.sent), ["ping"]);

    const openEv = events.find((e) => e.kind === "ws_open");
    const sendEv = events.find((e) => e.kind === "ws_frame" && e.dir === "send");
    const recvEv = events.find((e) => e.kind === "ws_frame" && e.dir === "recv");
    const closeEv = events.find((e) => e.kind === "ws_close");
    assert.ok(openEv, "ws_open must be emitted from bare onopen invocation");
    assert.ok(sendEv, "ws_frame send must be emitted");
    assert.ok(recvEv, "ws_frame recv must be emitted");
    assert.ok(closeEv, "ws_close must be emitted");
    assert.equal(openEv.connId, "ws_1");
    assert.equal(sendEv.connId, "ws_1");
    assert.equal(recvEv.connId, "ws_1");
    assert.equal(closeEv.connId, "ws_1");

    // Uninstall restores userFn via native setter and restores descriptor
    vm.runInContext(buildUninstallHookScript(HOOK_SYMBOL_KEY), context);
    assert.deepEqual(
      Object.getOwnPropertyDescriptor(OrigLayaWS.prototype, "onopen"),
      origOnOpenDesc,
    );
    assert.equal(
      typeof result.ws._native.onopen,
      "function",
      "uninstall must restore original userOpen via native setter",
    );
  });
});
