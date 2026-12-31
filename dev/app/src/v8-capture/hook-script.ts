import { HOOK_SYMBOL_KEY } from "./types.ts";
import type { HookScriptConfig } from "./types.ts";

function serializeForInlineScript(value: unknown): string {
  return JSON.stringify(value)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
}

export function buildInstallHookScript(config: HookScriptConfig): string {
  const normalizedConfig = {
    bindingName: config.bindingName,
    httpMaxBody: Math.max(0, Math.floor(config.httpMaxBody)),
    httpWhitelist: config.httpWhitelist.map((entry) => String(entry)),
    contextTag: config.contextTag ?? null,
    symbolKey: config.symbolKey || HOOK_SYMBOL_KEY,
  };

  const configJson = serializeForInlineScript(normalizedConfig);

  return `(function () {
  var CONFIG = ${configJson};
  var G = typeof globalThis !== "undefined"
    ? globalThis
    : (typeof self !== "undefined" ? self : Function("return this")());
  if (!G) {
    return { installed: false, reason: "no_global" };
  }

  var sym = Symbol.for(CONFIG.symbolKey);
  var existing = G[sym];
  if (existing && existing.installed) {
    if (typeof existing.updateConfig === "function") {
      existing.updateConfig(CONFIG);
    }
    return { installed: true, reused: true, contextTag: CONFIG.contextTag };
  }

  var BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var BASE64_CHUNK_BYTES = 3072; // Divisible by 3: avoids mid-stream padding and call-stack overflow.
  var XHR_EVENT_NAMES = ["readystatechange", "load", "error", "abort", "timeout"];
  var XHR_PROP_EVENTS = [
    ["onreadystatechange", "readystatechange"],
    ["onload", "load"],
    ["onerror", "error"],
    ["onabort", "abort"],
    ["ontimeout", "timeout"]
  ];
  var WS_EVENT_NAMES = ["open", "message", "close", "error"];
  var WS_PROP_EVENTS = [
    ["onopen", "open"],
    ["onmessage", "message"],
    ["onclose", "close"],
    ["onerror", "error"]
  ];

  var hasWeakRef = typeof WeakRef === "function";
  var hasWeakSet = typeof WeakSet === "function";
  var hasReflectConstruct = typeof Reflect === "object" && Reflect !== null && typeof Reflect.construct === "function";

  var state = {
    installed: true,
    version: 1,
    bindingName: CONFIG.bindingName,
    httpMaxBody: CONFIG.httpMaxBody,
    whitelist: [],
    contextTag: CONFIG.contextTag,
    seq: 0,
    xhrCounter: 0,
    wsCounter: 0,
    inErrorEmit: false
  };

  function compileWhitelist(list) {
    var out = [];
    if (Array.isArray(list)) {
      for (var i = 0; i < list.length; i++) {
        var s = String(list[i] || "").trim().toLowerCase();
        if (s.length > 0) {
          out.push(s);
        }
      }
    }
    return out;
  }

  state.whitelist = compileWhitelist(CONFIG.httpWhitelist);

  function isWhitelistedUrl(url) {
    if (!url) return false;
    var lower = String(url).toLowerCase();
    for (var i = 0; i < state.whitelist.length; i++) {
      if (lower.indexOf(state.whitelist[i]) !== -1) {
        return true;
      }
    }
    return false;
  }

  function safeErrorMessage(err) {
    try {
      if (err && typeof err.message === "string" && err.message.length > 0) {
        return err.message;
      }
      return String(err);
    } catch (_ignored) {
      return "unknown_error";
    }
  }

  function emit(payload) {
    if (!state.installed) return;
    try {
      var binding = G[state.bindingName];
      if (typeof binding !== "function") return;
      state.seq += 1;
      payload.seq = state.seq;
      payload.ts = Date.now();
      binding(JSON.stringify(payload));
    } catch (_ignored) {
      // Never leak hook transport errors into app runtime.
    }
  }

  function emitError(source, err) {
    if (!state.installed || state.inErrorEmit) return;
    state.inErrorEmit = true;
    try {
      emit({
        kind: "hook_error",
        source: String(source || "hook"),
        message: safeErrorMessage(err)
      });
    } catch (_ignored) {
      // Swallow secondary error.
    } finally {
      state.inErrorEmit = false;
    }
  }

  function encodeBase64Chunked(bytes) {
    var len = bytes.byteLength;
    if (len === 0) return "";
    var chunks = [];
    for (var offset = 0; offset < len; offset += BASE64_CHUNK_BYTES) {
      var end = offset + BASE64_CHUNK_BYTES;
      if (end > len) end = len;
      var out = "";
      var i = offset;
      while (i + 2 < end) {
        var n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
        out +=
          BASE64_CHARS.charAt((n >> 18) & 63) +
          BASE64_CHARS.charAt((n >> 12) & 63) +
          BASE64_CHARS.charAt((n >> 6) & 63) +
          BASE64_CHARS.charAt(n & 63);
        i += 3;
      }
      var rem = end - i;
      if (rem === 1) {
        var n1 = bytes[i] << 16;
        out +=
          BASE64_CHARS.charAt((n1 >> 18) & 63) +
          BASE64_CHARS.charAt((n1 >> 12) & 63) +
          "==";
      } else if (rem === 2) {
        var n2 = (bytes[i] << 16) | (bytes[i + 1] << 8);
        out +=
          BASE64_CHARS.charAt((n2 >> 18) & 63) +
          BASE64_CHARS.charAt((n2 >> 12) & 63) +
          BASE64_CHARS.charAt((n2 >> 6) & 63) +
          "=";
      }
      chunks.push(out);
    }
    return chunks.join("");
  }

  function utf8ByteLength(str) {
    var bytes = 0;
    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i);
      if (code <= 0x7f) {
        bytes += 1;
      } else if (code <= 0x7ff) {
        bytes += 2;
      } else if (code >= 0xd800 && code <= 0xdbff) {
        if (i + 1 < str.length) {
          var next = str.charCodeAt(i + 1);
          if (next >= 0xdc00 && next <= 0xdfff) {
            bytes += 4;
            i += 1;
            continue;
          }
        }
        bytes += 3;
      } else {
        bytes += 3;
      }
    }
    return bytes;
  }

  function truncateUtf8String(str, maxBytes) {
    if (maxBytes <= 0) return "";
    var bytes = 0;
    var end = 0;
    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i);
      var step = 3;
      var advance = 1;
      if (code <= 0x7f) {
        step = 1;
      } else if (code <= 0x7ff) {
        step = 2;
      } else if (code >= 0xd800 && code <= 0xdbff) {
        if (i + 1 < str.length) {
          var next = str.charCodeAt(i + 1);
          if (next >= 0xdc00 && next <= 0xdfff) {
            step = 4;
            advance = 2;
          }
        }
      }
      if (bytes + step > maxBytes) break;
      bytes += step;
      end = i + advance;
      if (advance === 2) i += 1;
    }
    return str.slice(0, end);
  }

  function toUint8View(data) {
    if (data == null) return null;
    if (typeof ArrayBuffer === "function" && ArrayBuffer.isView(data)) {
      return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    }
    var tag = Object.prototype.toString.call(data);
    if (tag === "[object ArrayBuffer]" || tag === "[object SharedArrayBuffer]") {
      return new Uint8Array(data, 0, data.byteLength);
    }
    return null;
  }

  function serializeTextPayload(text, whitelisted, encoding) {
    var totalBytes = utf8ByteLength(text);
    if (!whitelisted && totalBytes > state.httpMaxBody) {
      return {
        body: truncateUtf8String(text, state.httpMaxBody),
        bodyEncoding: encoding,
        byteLength: totalBytes,
        truncated: true
      };
    }
    return {
      body: text,
      bodyEncoding: encoding,
      byteLength: totalBytes,
      truncated: false
    };
  }

  function serializeBinaryPayload(bytes, whitelisted) {
    var totalBytes = bytes.byteLength;
    var truncated = !whitelisted && totalBytes > state.httpMaxBody;
    var slice = truncated ? bytes.subarray(0, state.httpMaxBody) : bytes;
    return {
      body: encodeBase64Chunked(slice),
      bodyEncoding: "base64",
      byteLength: totalBytes,
      truncated: truncated
    };
  }

  function serializeHttpBody(body, whitelisted) {
    if (body === null || body === undefined) {
      return { body: null, bodyEncoding: "none", byteLength: 0, truncated: false };
    }
    if (typeof body === "string") {
      return serializeTextPayload(body, whitelisted, "text");
    }
    var bytes = toUint8View(body);
    if (bytes !== null) {
      return serializeBinaryPayload(bytes, whitelisted);
    }
    var tag = Object.prototype.toString.call(body);
    if (tag === "[object URLSearchParams]") {
      return serializeTextPayload(String(body), whitelisted, "text");
    }
    if (tag === "[object Blob]" || tag === "[object FormData]" || tag === "[object Document]") {
      return { body: null, bodyEncoding: "unsupported", byteLength: 0, truncated: false };
    }
    try {
      var json = JSON.stringify(body);
      if (typeof json === "string") {
        return serializeTextPayload(json, whitelisted, "json");
      }
    } catch (_ignored) {
      // Fall through to unsupported.
    }
    return { body: null, bodyEncoding: "unsupported", byteLength: 0, truncated: false };
  }

  function parseResponseHeaders(raw) {
    var headers = Object.create(null);
    if (typeof raw !== "string" || raw.length === 0) {
      return headers;
    }
    var lines = raw.split(/\\r?\\n/);
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line) continue;
      var colon = line.indexOf(":");
      if (colon <= 0) continue;
      var key = line.slice(0, colon).trim();
      var value = line.slice(colon + 1).trim();
      if (!key) continue;
      if (Object.prototype.hasOwnProperty.call(headers, key)) {
        headers[key] = headers[key] + ", " + value;
      } else {
        headers[key] = value;
      }
    }
    return headers;
  }

  function findHeaderKeyCaseInsensitive(headers, name) {
    var target = name.toLowerCase();
    var keys = Object.keys(headers);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].toLowerCase() === target) {
        return keys[i];
      }
    }
    return null;
  }

  function copyDescriptorRestore(target, key) {
    var hasOwn = Object.prototype.hasOwnProperty.call(target, key);
    var desc = hasOwn ? Object.getOwnPropertyDescriptor(target, key) : undefined;
    return { target: target, key: key, hasOwn: hasOwn, desc: desc };
  }

  var restores = [];
  function restoreAll() {
    for (var i = restores.length - 1; i >= 0; i--) {
      var rec = restores[i];
      try {
        if (rec.hasOwn && rec.desc) {
          Object.defineProperty(rec.target, rec.key, rec.desc);
        } else {
          delete rec.target[rec.key];
        }
      } catch (_ignored) {
        // Best-effort restore.
      }
    }
    restores.length = 0;
  }

  function createTracker() {
    var entries = new Set();
    var byObj = new WeakMap();
    return {
      add: function (obj) {
        if (!obj || (typeof obj !== "object" && typeof obj !== "function")) return;
        if (byObj.has(obj)) return;
        var entry = hasWeakRef ? new WeakRef(obj) : obj;
        byObj.set(obj, entry);
        entries.add(entry);
      },
      remove: function (obj) {
        if (!obj || (typeof obj !== "object" && typeof obj !== "function")) return;
        var entry = byObj.get(obj);
        if (entry !== undefined) {
          entries.delete(entry);
          byObj.delete(obj);
        }
      },
      forEach: function (fn) {
        entries.forEach(function (entry) {
          var obj = hasWeakRef ? entry.deref() : entry;
          if (!obj) {
            entries.delete(entry);
            return;
          }
          fn(obj);
        });
      },
      clear: function () {
        entries.clear();
      }
    };
  }

  function createListenerRegistry() {
    var map = new WeakMap();
    function getList(obj, type, create) {
      var byType = map.get(obj);
      if (!byType) {
        if (!create) return null;
        byType = Object.create(null);
        map.set(obj, byType);
      }
      var list = byType[type];
      if (!list) {
        if (!create) return null;
        list = [];
        byType[type] = list;
      }
      return list;
    }
    function normalizeCapture(options) {
      if (typeof options === "boolean") return options;
      if (options && typeof options === "object") return Boolean(options.capture);
      return false;
    }
    return {
      add: function (obj, type, userFn, capture, wrappedFn) {
        var list = getList(obj, type, true);
        var cap = normalizeCapture(capture);
        for (var i = 0; i < list.length; i++) {
          if (list[i].userFn === userFn && list[i].capture === cap) {
            return list[i].wrappedFn;
          }
        }
        list.push({ userFn: userFn, capture: cap, wrappedFn: wrappedFn });
        return wrappedFn;
      },
      take: function (obj, type, userFn, capture) {
        var list = getList(obj, type, false);
        if (!list) return null;
        var cap = normalizeCapture(capture);
        for (var i = 0; i < list.length; i++) {
          if (list[i].userFn === userFn && list[i].capture === cap) {
            var wrapped = list[i].wrappedFn;
            list.splice(i, 1);
            return wrapped;
          }
        }
        return null;
      },
      clearObj: function (obj) {
        map.delete(obj);
      }
    };
  }

  function patchPropertyHandler(proto, propName, eventName, origAddEventListener, metaMap, onEvent, sourcePrefix, detachFns) {
    var hasOwn = Object.prototype.hasOwnProperty.call(proto, propName);
    var origDesc = hasOwn ? Object.getOwnPropertyDescriptor(proto, propName) : undefined;
    var hasNativeGetter = Boolean(origDesc && typeof origDesc.get === "function");
    var hasNativeSetter = Boolean(origDesc && typeof origDesc.set === "function");

    if (origDesc && !origDesc.configurable) {
      return;
    }

    var propState = new WeakMap();
    var restoreRec = copyDescriptorRestore(proto, propName);
    restores.push(restoreRec);

    Object.defineProperty(proto, propName, {
      configurable: true,
      enumerable: origDesc ? origDesc.enumerable : true,
      get: function () {
        if (!state.installed) {
          if (hasNativeGetter) {
            return origDesc.get.call(this);
          }
          var afterRec = propState.get(this);
          return afterRec ? afterRec.userFn : undefined;
        }
        var rec = propState.get(this);
        if (hasNativeGetter) {
          return rec ? rec.userFn : origDesc.get.call(this);
        }
        if (hasNativeSetter) {
          return rec ? rec.userFn : undefined;
        }
        return rec ? rec.wrappedFn : null;
      },
      set: function (fn) {
        if (typeof fn !== "function") {
          propState.delete(this);
          if (hasNativeSetter) {
            origDesc.set.call(this, fn);
          }
          return;
        }
        var targetObj = this;
        var userFn = fn;
        var wrappedFn = function () {
          if (state.installed) {
            try {
              onEvent(targetObj, arguments[0]);
            } catch (hookErr) {
              emitError(sourcePrefix + "." + propName, hookErr);
            }
          }
          return userFn.apply(this, arguments);
        };
        propState.set(targetObj, { userFn: userFn, wrappedFn: wrappedFn });
        if (hasNativeSetter) {
          origDesc.set.call(targetObj, wrappedFn);
        } else if (typeof origAddEventListener === "function") {
          var meta = metaMap.get(targetObj);
          if (meta && typeof meta.ensureInternal === "function") {
            meta.ensureInternal(targetObj);
          }
        }
      }
    });

    detachFns.push(function (obj) {
      var rec = propState.get(obj);
      if (!rec) return;
      propState.delete(obj);
      try {
        if (hasNativeSetter) {
          origDesc.set.call(obj, rec.userFn);
        } else {
          Object.defineProperty(obj, propName, {
            value: rec.userFn,
            writable: true,
            enumerable: true,
            configurable: true
          });
        }
      } catch (_ignored) {
        // Ignore non-configurable instance properties.
      }
    });
  }

  function isSameEventSeen(meta, evt) {
    if (!evt || typeof evt !== "object" || !hasWeakSet) return false;
    if (!meta.seenEvents) {
      meta.seenEvents = new WeakSet();
    }
    if (meta.seenEvents.has(evt)) {
      return true;
    }
    meta.seenEvents.add(evt);
    return false;
  }

  var xhrMeta = new WeakMap();
  var wsMeta = new WeakMap();
  var liveXhrs = createTracker();
  var liveWs = createTracker();
  var xhrPropDetachers = [];
  var wsPropDetachers = [];
  var xhrInternalDetach = null;
  var wsInternalDetach = null;
  var xhrUserListeners = createListenerRegistry();
  var wsUserListeners = createListenerRegistry();

  // ---- XMLHttpRequest hook ----
  var OrigXHR = G.XMLHttpRequest;
  if (typeof OrigXHR === "function" && OrigXHR.prototype) {
    var xhrProto = OrigXHR.prototype;
    var origXhrOpen = xhrProto.open;
    var origXhrSetHeader = xhrProto.setRequestHeader;
    var origXhrSend = xhrProto.send;
    var origXhrAddListener = typeof xhrProto.addEventListener === "function" ? xhrProto.addEventListener : null;
    var origXhrRemoveListener = typeof xhrProto.removeEventListener === "function" ? xhrProto.removeEventListener : null;

    function getOrCreateXhrMeta(xhr, forceNewReq) {
      var meta = xhrMeta.get(xhr);
      if (!meta || forceNewReq) {
        var prevInternal = meta ? meta.internalHandlers : null;
        state.xhrCounter += 1;
        meta = {
          reqId: "xhr_" + state.xhrCounter,
          method: "",
          url: "",
          whitelisted: false,
          reqHeaders: Object.create(null),
          startTs: 0,
          responseEmitted: false,
          internalHandlers: prevInternal,
          ensureInternal: ensureXhrInternalListeners
        };
        xhrMeta.set(xhr, meta);
      }
      return meta;
    }

    function readXhrResponsePayload(xhr, whitelisted) {
      var responseType = "";
      try {
        responseType = String(xhr.responseType || "").toLowerCase();
      } catch (_ignored) {
        responseType = "";
      }

      if (responseType === "" || responseType === "text") {
        var text = null;
        try {
          text = xhr.responseText;
        } catch (err) {
          emitError("xhr.responseText", err);
          return {
            responseType: responseType,
            body: null,
            bodyEncoding: "unsupported",
            byteLength: 0,
            truncated: false
          };
        }
        if (typeof text !== "string" || text.length === 0) {
          return {
            responseType: responseType,
            body: text === "" ? "" : null,
            bodyEncoding: text === "" ? "text" : "none",
            byteLength: 0,
            truncated: false
          };
        }
        var serText = serializeTextPayload(text, whitelisted, "text");
        return {
          responseType: responseType,
          body: serText.body,
          bodyEncoding: serText.bodyEncoding,
          byteLength: serText.byteLength,
          truncated: serText.truncated
        };
      }

      if (responseType === "arraybuffer") {
        var buf = null;
        try {
          buf = xhr.response;
        } catch (err) {
          emitError("xhr.response.arraybuffer", err);
          return {
            responseType: responseType,
            body: null,
            bodyEncoding: "unsupported",
            byteLength: 0,
            truncated: false
          };
        }
        if (buf === null || buf === undefined) {
          return {
            responseType: responseType,
            body: null,
            bodyEncoding: "none",
            byteLength: 0,
            truncated: false
          };
        }
        var bytes = toUint8View(buf);
        if (bytes === null) {
          return {
            responseType: responseType,
            body: null,
            bodyEncoding: "unsupported",
            byteLength: 0,
            truncated: false
          };
        }
        var serBin = serializeBinaryPayload(bytes, whitelisted);
        return {
          responseType: responseType,
          body: serBin.body,
          bodyEncoding: serBin.bodyEncoding,
          byteLength: serBin.byteLength,
          truncated: serBin.truncated
        };
      }

      if (responseType === "json") {
        var jsonVal = undefined;
        try {
          jsonVal = xhr.response;
        } catch (err) {
          emitError("xhr.response.json", err);
          return {
            responseType: responseType,
            body: null,
            bodyEncoding: "unsupported",
            byteLength: 0,
            truncated: false
          };
        }
        if (jsonVal === null || jsonVal === undefined) {
          return {
            responseType: responseType,
            body: null,
            bodyEncoding: "none",
            byteLength: 0,
            truncated: false
          };
        }
        var jsonText = null;
        try {
          jsonText = typeof jsonVal === "string" ? jsonVal : JSON.stringify(jsonVal);
        } catch (err) {
          emitError("xhr.response.json.stringify", err);
          return {
            responseType: responseType,
            body: null,
            bodyEncoding: "unsupported",
            byteLength: 0,
            truncated: false
          };
        }
        if (typeof jsonText !== "string") {
          return {
            responseType: responseType,
            body: null,
            bodyEncoding: "none",
            byteLength: 0,
            truncated: false
          };
        }
        var serJson = serializeTextPayload(jsonText, whitelisted, "json");
        return {
          responseType: responseType,
          body: serJson.body,
          bodyEncoding: serJson.bodyEncoding,
          byteLength: serJson.byteLength,
          truncated: serJson.truncated
        };
      }

      // Safely skip unsupported types like "blob", "document", etc. without touching responseText.
      return {
        responseType: responseType,
        body: null,
        bodyEncoding: "unsupported",
        byteLength: 0,
        truncated: false
      };
    }

    function maybeCaptureXhrResponse(xhr, eventName) {
      if (!state.installed) return;
      try {
        var meta = xhrMeta.get(xhr);
        if (!meta || meta.responseEmitted) return;

        if (eventName === "readystatechange") {
          var rs = 0;
          try {
            rs = xhr.readyState;
          } catch (_ignored) {
            return;
          }
          if (rs !== 4) return;
        }

        meta.responseEmitted = true;
        liveXhrs.remove(xhr);

        var url = meta.url;
        if (!url) {
          try {
            if (typeof xhr.responseURL === "string" && xhr.responseURL) {
              url = xhr.responseURL;
              meta.url = url;
              meta.whitelisted = isWhitelistedUrl(url);
            }
          } catch (_ignored) {
            // Ignore.
          }
        }

        var status = 0;
        var statusText = "";
        try {
          status = typeof xhr.status === "number" ? xhr.status : 0;
        } catch (_ignored) {
          status = 0;
        }
        try {
          statusText = typeof xhr.statusText === "string" ? xhr.statusText : "";
        } catch (_ignored) {
          statusText = "";
        }

        var rawHeaders = "";
        try {
          if (typeof xhr.getAllResponseHeaders === "function") {
            var got = xhr.getAllResponseHeaders();
            if (typeof got === "string") {
              rawHeaders = got;
            }
          }
        } catch (_ignored) {
          rawHeaders = "";
        }

        var parsedHeaders = parseResponseHeaders(rawHeaders);
        var payload = readXhrResponsePayload(xhr, meta.whitelisted);
        var durationMs = meta.startTs > 0 ? Math.max(0, Date.now() - meta.startTs) : 0;

        emit({
          kind: "xhr_res",
          reqId: meta.reqId,
          url: url,
          whitelisted: meta.whitelisted,
          status: status,
          statusText: statusText,
          responseType: payload.responseType,
          headers: parsedHeaders,
          rawHeaders: rawHeaders,
          body: payload.body,
          bodyEncoding: payload.bodyEncoding,
          byteLength: payload.byteLength,
          truncated: payload.truncated,
          durationMs: durationMs
        });
      } catch (err) {
        emitError("xhr.res", err);
      }
    }

    function ensureXhrInternalListeners(xhr) {
      if (!origXhrAddListener) return;
      var meta = getOrCreateXhrMeta(xhr, false);
      if (meta.internalHandlers) return;
      var handlers = [];
      for (var i = 0; i < XHR_EVENT_NAMES.length; i++) {
        (function (evName) {
          var handler = function () {
            maybeCaptureXhrResponse(xhr, evName);
          };
          handlers.push({ name: evName, handler: handler });
          try {
            origXhrAddListener.call(xhr, evName, handler);
          } catch (err) {
            emitError("xhr.attach." + evName, err);
          }
        })(XHR_EVENT_NAMES[i]);
      }
      meta.internalHandlers = handlers;
      liveXhrs.add(xhr);
    }

    xhrInternalDetach = function (xhr) {
      var meta = xhrMeta.get(xhr);
      if (!meta || !meta.internalHandlers || !origXhrRemoveListener) return;
      var handlers = meta.internalHandlers;
      meta.internalHandlers = null;
      for (var i = 0; i < handlers.length; i++) {
        try {
          origXhrRemoveListener.call(xhr, handlers[i].name, handlers[i].handler);
        } catch (_ignored) {
          // Best-effort detach.
        }
      }
    };

    if (typeof origXhrOpen === "function") {
      restores.push(copyDescriptorRestore(xhrProto, "open"));
      xhrProto.open = function open(method, url) {
        try {
          var meta = getOrCreateXhrMeta(this, true);
          meta.method = String(method || "GET").toUpperCase();
          meta.url = String(url || "");
          meta.whitelisted = isWhitelistedUrl(meta.url);
          ensureXhrInternalListeners(this);
          liveXhrs.add(this);
        } catch (err) {
          emitError("xhr.open", err);
        }
        return origXhrOpen.apply(this, arguments);
      };
    }

    if (typeof origXhrSetHeader === "function") {
      restores.push(copyDescriptorRestore(xhrProto, "setRequestHeader"));
      xhrProto.setRequestHeader = function setRequestHeader(name, value) {
        try {
          var meta = getOrCreateXhrMeta(this, false);
          var key = String(name);
          var val = String(value);
          var existingKey = findHeaderKeyCaseInsensitive(meta.reqHeaders, key);
          if (existingKey !== null) {
            meta.reqHeaders[existingKey] = meta.reqHeaders[existingKey] + ", " + val;
          } else {
            meta.reqHeaders[key] = val;
          }
        } catch (err) {
          emitError("xhr.setRequestHeader", err);
        }
        return origXhrSetHeader.apply(this, arguments);
      };
    }

    if (typeof origXhrSend === "function") {
      restores.push(copyDescriptorRestore(xhrProto, "send"));
      xhrProto.send = function send(body) {
        try {
          var meta = getOrCreateXhrMeta(this, false);
          meta.startTs = Date.now();
          meta.responseEmitted = false;
          ensureXhrInternalListeners(this);
          liveXhrs.add(this);

          var serialized = serializeHttpBody(body, meta.whitelisted);
          var headersCopy = Object.create(null);
          var hKeys = Object.keys(meta.reqHeaders);
          for (var i = 0; i < hKeys.length; i++) {
            headersCopy[hKeys[i]] = meta.reqHeaders[hKeys[i]];
          }

          emit({
            kind: "xhr_req",
            reqId: meta.reqId,
            method: meta.method || "GET",
            url: meta.url,
            whitelisted: meta.whitelisted,
            headers: headersCopy,
            body: serialized.body,
            bodyEncoding: serialized.bodyEncoding,
            byteLength: serialized.byteLength,
            truncated: serialized.truncated
          });
        } catch (err) {
          emitError("xhr.send", err);
        }
        return origXhrSend.apply(this, arguments);
      };
    }

    if (origXhrAddListener) {
      restores.push(copyDescriptorRestore(xhrProto, "addEventListener"));
      xhrProto.addEventListener = function addEventListener(type, listener, options) {
        var wrapped = listener;
        try {
          if (typeof listener === "function") {
            var evName = String(type || "");
            if (XHR_EVENT_NAMES.indexOf(evName) !== -1) {
              ensureXhrInternalListeners(this);
              var userFn = listener;
              wrapped = function () {
                if (state.installed) {
                  maybeCaptureXhrResponse(this, evName);
                }
                return userFn.apply(this, arguments);
              };
              wrapped = xhrUserListeners.add(this, evName, userFn, options, wrapped);
            }
          }
        } catch (err) {
          emitError("xhr.addEventListener", err);
          wrapped = listener;
        }
        return origXhrAddListener.call(this, type, wrapped, options);
      };
    }

    if (origXhrRemoveListener) {
      restores.push(copyDescriptorRestore(xhrProto, "removeEventListener"));
      xhrProto.removeEventListener = function removeEventListener(type, listener, options) {
        var target = listener;
        try {
          if (typeof listener === "function") {
            var mapped = xhrUserListeners.take(this, String(type || ""), listener, options);
            if (mapped) {
              target = mapped;
            }
          }
        } catch (err) {
          emitError("xhr.removeEventListener", err);
          target = listener;
        }
        return origXhrRemoveListener.call(this, type, target, options);
      };
    }

    for (var xp = 0; xp < XHR_PROP_EVENTS.length; xp++) {
      (function (propName, evName) {
        patchPropertyHandler(
          xhrProto,
          propName,
          evName,
          origXhrAddListener,
          xhrMeta,
          function (xhr) {
            maybeCaptureXhrResponse(xhr, evName);
          },
          "xhr",
          xhrPropDetachers
        );
      })(XHR_PROP_EVENTS[xp][0], XHR_PROP_EVENTS[xp][1]);
    }

    var origXhrCtorRec = copyDescriptorRestore(G, "XMLHttpRequest");
    if (!origXhrCtorRec.desc || origXhrCtorRec.desc.configurable) {
      restores.push(origXhrCtorRec);
      var WrappedXHR = function XMLHttpRequest() {
        var instance = hasReflectConstruct && new.target && new.target !== WrappedXHR
          ? Reflect.construct(OrigXHR, arguments, new.target)
          : new OrigXHR();
        try {
          liveXhrs.add(instance);
        } catch (err) {
          emitError("xhr.ctor", err);
        }
        return instance;
      };
      WrappedXHR.prototype = OrigXHR.prototype;
      try {
        Object.setPrototypeOf(WrappedXHR, OrigXHR);
      } catch (_ignored) {
        // Fallback when setPrototypeOf is unavailable.
      }
      var xhrConsts = ["UNSENT", "OPENED", "HEADERS_RECEIVED", "LOADING", "DONE"];
      for (var xc = 0; xc < xhrConsts.length; xc++) {
        var xName = xhrConsts[xc];
        if (xName in OrigXHR) {
          try {
            Object.defineProperty(WrappedXHR, xName, {
              value: OrigXHR[xName],
              enumerable: true,
              configurable: true,
              writable: false
            });
          } catch (_ignored) {
            // Ignore.
          }
        }
      }
      Object.defineProperty(G, "XMLHttpRequest", {
        value: WrappedXHR,
        writable: true,
        enumerable: origXhrCtorRec.desc ? origXhrCtorRec.desc.enumerable : false,
        configurable: true
      });
    }
  }

  // ---- WebSocket hook ----
  var OrigWS = G.WebSocket;
  if (typeof OrigWS === "function" && OrigWS.prototype) {
    var wsProto = OrigWS.prototype;
    var origWsSend = wsProto.send;
    var origWsClose = wsProto.close;
    var origWsAddListener = typeof wsProto.addEventListener === "function" ? wsProto.addEventListener : null;
    var origWsRemoveListener = typeof wsProto.removeEventListener === "function" ? wsProto.removeEventListener : null;

    function getOrCreateWsMeta(ws, url, protocols) {
      var meta = wsMeta.get(ws);
      if (!meta) {
        state.wsCounter += 1;
        var resolvedUrl = typeof url === "string" ? url : "";
        if (!resolvedUrl) {
          try {
            if (typeof ws.url === "string") {
              resolvedUrl = ws.url;
            }
          } catch (_ignored) {
            resolvedUrl = "";
          }
        }
        meta = {
          connId: "ws_" + state.wsCounter,
          url: resolvedUrl,
          protocols: protocols,
          openEmitted: false,
          closeEmitted: false,
          seenEvents: hasWeakSet ? new WeakSet() : null,
          internalHandlers: null,
          ensureInternal: ensureWsInternalListeners
        };
        wsMeta.set(ws, meta);
      } else {
        if (!meta.url && typeof url === "string") {
          meta.url = url;
        }
        if (meta.protocols === undefined && protocols !== undefined) {
          meta.protocols = protocols;
        }
      }
      return meta;
    }

    function emitWsOpen(meta) {
      if (!state.installed || meta.openEmitted) return;
      meta.openEmitted = true;
      var payload = {
        kind: "ws_open",
        connId: meta.connId,
        url: meta.url
      };
      if (meta.protocols !== undefined) {
        payload.protocols = meta.protocols;
      }
      emit(payload);
    }

    function handleWsEvent(ws, evName, evt) {
      if (!state.installed) return;
      try {
        var meta = getOrCreateWsMeta(ws, undefined, undefined);
        if (evName === "open") {
          emitWsOpen(meta);
          return;
        }
        if (evName === "message") {
          if (isSameEventSeen(meta, evt)) return;
          var data = evt && typeof evt === "object" && "data" in evt ? evt.data : evt;
          if (typeof data === "string") {
            emit({
              kind: "ws_frame",
              connId: meta.connId,
              dir: "recv",
              dataType: "text",
              payload: data,
              byteLength: utf8ByteLength(data)
            });
            return;
          }
          var bytes = toUint8View(data);
          if (bytes !== null) {
            emit({
              kind: "ws_frame",
              connId: meta.connId,
              dir: "recv",
              dataType: "binary",
              payload: encodeBase64Chunked(bytes),
              byteLength: bytes.byteLength
            });
            return;
          }
          emitError("ws.message", "Unsupported WebSocket recv payload type");
          return;
        }
        if (evName === "close") {
          if (meta.closeEmitted) return;
          meta.closeEmitted = true;
          liveWs.remove(ws);
          var closePayload = {
            kind: "ws_close",
            connId: meta.connId
          };
          if (evt && typeof evt === "object") {
            if (typeof evt.code === "number") closePayload.code = evt.code;
            if (typeof evt.reason === "string") closePayload.reason = evt.reason;
            if (typeof evt.wasClean === "boolean") closePayload.wasClean = evt.wasClean;
          }
          emit(closePayload);
        }
      } catch (err) {
        emitError("ws." + evName, err);
      }
    }

    function ensureWsInternalListeners(ws) {
      if (!origWsAddListener) return;
      var meta = getOrCreateWsMeta(ws, undefined, undefined);
      if (meta.internalHandlers) return;
      var handlers = [];
      for (var i = 0; i < WS_EVENT_NAMES.length; i++) {
        (function (evName) {
          var handler = function (evt) {
            handleWsEvent(ws, evName, evt);
          };
          handlers.push({ name: evName, handler: handler });
          try {
            origWsAddListener.call(ws, evName, handler);
          } catch (err) {
            emitError("ws.attach." + evName, err);
          }
        })(WS_EVENT_NAMES[i]);
      }
      meta.internalHandlers = handlers;
      liveWs.add(ws);
    }

    wsInternalDetach = function (ws) {
      var meta = wsMeta.get(ws);
      if (!meta || !meta.internalHandlers || !origWsRemoveListener) return;
      var handlers = meta.internalHandlers;
      meta.internalHandlers = null;
      for (var i = 0; i < handlers.length; i++) {
        try {
          origWsRemoveListener.call(ws, handlers[i].name, handlers[i].handler);
        } catch (_ignored) {
          // Best-effort detach.
        }
      }
    };

    if (typeof origWsSend === "function") {
      restores.push(copyDescriptorRestore(wsProto, "send"));
      wsProto.send = function send(data) {
        try {
          var meta = getOrCreateWsMeta(this, undefined, undefined);
          ensureWsInternalListeners(this);
          if (typeof data === "string") {
            emit({
              kind: "ws_frame",
              connId: meta.connId,
              dir: "send",
              dataType: "text",
              payload: data,
              byteLength: utf8ByteLength(data)
            });
          } else {
            var bytes = toUint8View(data);
            if (bytes !== null) {
              emit({
                kind: "ws_frame",
                connId: meta.connId,
                dir: "send",
                dataType: "binary",
                payload: encodeBase64Chunked(bytes),
                byteLength: bytes.byteLength
              });
            } else {
              emitError("ws.send", "Unsupported WebSocket send payload type");
            }
          }
        } catch (err) {
          emitError("ws.send", err);
        }
        return origWsSend.apply(this, arguments);
      };
    }

    if (typeof origWsClose === "function") {
      restores.push(copyDescriptorRestore(wsProto, "close"));
      wsProto.close = function close() {
        try {
          getOrCreateWsMeta(this, undefined, undefined);
          ensureWsInternalListeners(this);
        } catch (err) {
          emitError("ws.close", err);
        }
        return origWsClose.apply(this, arguments);
      };
    }

    if (origWsAddListener) {
      restores.push(copyDescriptorRestore(wsProto, "addEventListener"));
      wsProto.addEventListener = function addEventListener(type, listener, options) {
        var wrapped = listener;
        try {
          if (typeof listener === "function") {
            var evName = String(type || "");
            if (WS_EVENT_NAMES.indexOf(evName) !== -1) {
              ensureWsInternalListeners(this);
              var userFn = listener;
              wrapped = function (evt) {
                if (state.installed) {
                  handleWsEvent(this, evName, evt);
                }
                return userFn.apply(this, arguments);
              };
              wrapped = wsUserListeners.add(this, evName, userFn, options, wrapped);
            }
          }
        } catch (err) {
          emitError("ws.addEventListener", err);
          wrapped = listener;
        }
        return origWsAddListener.call(this, type, wrapped, options);
      };
    }

    if (origWsRemoveListener) {
      restores.push(copyDescriptorRestore(wsProto, "removeEventListener"));
      wsProto.removeEventListener = function removeEventListener(type, listener, options) {
        var target = listener;
        try {
          if (typeof listener === "function") {
            var mapped = wsUserListeners.take(this, String(type || ""), listener, options);
            if (mapped) {
              target = mapped;
            }
          }
        } catch (err) {
          emitError("ws.removeEventListener", err);
          target = listener;
        }
        return origWsRemoveListener.call(this, type, target, options);
      };
    }

    for (var wp = 0; wp < WS_PROP_EVENTS.length; wp++) {
      (function (propName, evName) {
        patchPropertyHandler(
          wsProto,
          propName,
          evName,
          origWsAddListener,
          wsMeta,
          function (ws, evt) {
            handleWsEvent(ws, evName, evt);
          },
          "ws",
          wsPropDetachers
        );
      })(WS_PROP_EVENTS[wp][0], WS_PROP_EVENTS[wp][1]);
    }

    var origWsCtorRec = copyDescriptorRestore(G, "WebSocket");
    if (!origWsCtorRec.desc || origWsCtorRec.desc.configurable) {
      restores.push(origWsCtorRec);
      var WrappedWebSocket = function WebSocket(url, protocols) {
        var instance;
        if (hasReflectConstruct && new.target && new.target !== WrappedWebSocket) {
          instance = Reflect.construct(OrigWS, arguments, new.target);
        } else if (arguments.length >= 2) {
          instance = new OrigWS(url, protocols);
        } else {
          instance = new OrigWS(url);
        }
        try {
          var meta = getOrCreateWsMeta(instance, String(url || ""), arguments.length >= 2 ? protocols : undefined);
          ensureWsInternalListeners(instance);
          liveWs.add(instance);
          emitWsOpen(meta);
        } catch (err) {
          emitError("ws.ctor", err);
        }
        return instance;
      };
      WrappedWebSocket.prototype = OrigWS.prototype;
      try {
        Object.setPrototypeOf(WrappedWebSocket, OrigWS);
      } catch (_ignored) {
        // Fallback when setPrototypeOf is unavailable.
      }
      var wsConsts = ["CONNECTING", "OPEN", "CLOSING", "CLOSED"];
      for (var wc = 0; wc < wsConsts.length; wc++) {
        var wName = wsConsts[wc];
        if (wName in OrigWS) {
          try {
            Object.defineProperty(WrappedWebSocket, wName, {
              value: OrigWS[wName],
              enumerable: true,
              configurable: true,
              writable: false
            });
          } catch (_ignored) {
            // Ignore.
          }
        }
      }
      Object.defineProperty(G, "WebSocket", {
        value: WrappedWebSocket,
        writable: true,
        enumerable: origWsCtorRec.desc ? origWsCtorRec.desc.enumerable : false,
        configurable: true
      });
    }
  }

  function updateConfig(nextCfg) {
    if (!nextCfg || typeof nextCfg !== "object") return;
    if (typeof nextCfg.bindingName === "string" && nextCfg.bindingName.length > 0) {
      state.bindingName = nextCfg.bindingName;
    }
    if (typeof nextCfg.httpMaxBody === "number" && isFinite(nextCfg.httpMaxBody) && nextCfg.httpMaxBody >= 0) {
      state.httpMaxBody = Math.floor(nextCfg.httpMaxBody);
    }
    if (Array.isArray(nextCfg.httpWhitelist)) {
      state.whitelist = compileWhitelist(nextCfg.httpWhitelist);
    }
    if (nextCfg.contextTag !== undefined) {
      state.contextTag = nextCfg.contextTag;
    }
  }

  function uninstall() {
    if (!state.installed) {
      return { uninstalled: false, already: true };
    }
    state.installed = false;

    try {
      liveXhrs.forEach(function (xhr) {
        if (xhrInternalDetach) xhrInternalDetach(xhr);
        for (var i = 0; i < xhrPropDetachers.length; i++) {
          xhrPropDetachers[i](xhr);
        }
        xhrUserListeners.clearObj(xhr);
      });
      liveWs.forEach(function (ws) {
        if (wsInternalDetach) wsInternalDetach(ws);
        for (var i = 0; i < wsPropDetachers.length; i++) {
          wsPropDetachers[i](ws);
        }
        wsUserListeners.clearObj(ws);
      });
    } catch (_ignored) {
      // Best-effort listener cleanup.
    }

    restoreAll();

    liveXhrs.clear();
    liveWs.clear();
    xhrPropDetachers.length = 0;
    wsPropDetachers.length = 0;
    xhrMeta = new WeakMap();
    wsMeta = new WeakMap();

    try {
      delete G[sym];
    } catch (_ignored) {
      G[sym] = undefined;
    }

    return { uninstalled: true };
  }

  G[sym] = {
    installed: true,
    version: state.version,
    updateConfig: updateConfig,
    uninstall: uninstall
  };

  emit({
    kind: "lifecycle",
    event: "hook_installed",
    detail: state.contextTag ? String(state.contextTag) : undefined
  });

  return { installed: true, reused: false, contextTag: state.contextTag };
})();`;
}

export function buildUninstallHookScript(symbolKey: string = HOOK_SYMBOL_KEY): string {
  const keyJson = serializeForInlineScript(symbolKey);
  return `(function () {
  var G = typeof globalThis !== "undefined"
    ? globalThis
    : (typeof self !== "undefined" ? self : Function("return this")());
  if (!G) {
    return { uninstalled: false, reason: "no_global" };
  }
  var sym = Symbol.for(${keyJson});
  var existing = G[sym];
  if (!existing || typeof existing.uninstall !== "function") {
    return { uninstalled: false, reason: "not_installed" };
  }
  try {
    return existing.uninstall();
  } catch (err) {
    try {
      delete G[sym];
    } catch (_ignored) {
      G[sym] = undefined;
    }
    return { uninstalled: false, reason: err && err.message ? err.message : String(err) };
  }
})();`;
}
