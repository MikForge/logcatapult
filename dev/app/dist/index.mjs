import { createRequire as __logcatapultCreateRequire } from "node:module"; const require = __logcatapultCreateRequire(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __commonJS = (cb, mod) => function __require2() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/yaml/dist/nodes/identity.js
var require_identity = __commonJS({
  "node_modules/yaml/dist/nodes/identity.js"(exports) {
    "use strict";
    var ALIAS = /* @__PURE__ */ Symbol.for("yaml.alias");
    var DOC = /* @__PURE__ */ Symbol.for("yaml.document");
    var MAP = /* @__PURE__ */ Symbol.for("yaml.map");
    var PAIR = /* @__PURE__ */ Symbol.for("yaml.pair");
    var SCALAR = /* @__PURE__ */ Symbol.for("yaml.scalar");
    var SEQ = /* @__PURE__ */ Symbol.for("yaml.seq");
    var NODE_TYPE = /* @__PURE__ */ Symbol.for("yaml.node.type");
    var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
    var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
    var isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
    var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
    var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
    var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
    function isCollection(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case MAP:
          case SEQ:
            return true;
        }
      return false;
    }
    function isNode(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case ALIAS:
          case MAP:
          case SCALAR:
          case SEQ:
            return true;
        }
      return false;
    }
    var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;
    exports.ALIAS = ALIAS;
    exports.DOC = DOC;
    exports.MAP = MAP;
    exports.NODE_TYPE = NODE_TYPE;
    exports.PAIR = PAIR;
    exports.SCALAR = SCALAR;
    exports.SEQ = SEQ;
    exports.hasAnchor = hasAnchor;
    exports.isAlias = isAlias;
    exports.isCollection = isCollection;
    exports.isDocument = isDocument;
    exports.isMap = isMap;
    exports.isNode = isNode;
    exports.isPair = isPair;
    exports.isScalar = isScalar;
    exports.isSeq = isSeq;
  }
});

// node_modules/yaml/dist/visit.js
var require_visit = __commonJS({
  "node_modules/yaml/dist/visit.js"(exports) {
    "use strict";
    var identity = require_identity();
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove node");
    function visit(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        visit_(null, node, visitor_, Object.freeze([]));
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    function visit_(key, node, visitor, path10) {
      const ctrl = callVisitor(key, node, visitor, path10);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path10, ctrl);
        return visit_(key, ctrl, visitor, path10);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path10 = Object.freeze(path10.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = visit_(i, node.items[i], visitor, path10);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path10 = Object.freeze(path10.concat(node));
          const ck = visit_("key", node.key, visitor, path10);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = visit_("value", node.value, visitor, path10);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    async function visitAsync(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        await visitAsync_(null, node, visitor_, Object.freeze([]));
    }
    visitAsync.BREAK = BREAK;
    visitAsync.SKIP = SKIP;
    visitAsync.REMOVE = REMOVE;
    async function visitAsync_(key, node, visitor, path10) {
      const ctrl = await callVisitor(key, node, visitor, path10);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path10, ctrl);
        return visitAsync_(key, ctrl, visitor, path10);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path10 = Object.freeze(path10.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = await visitAsync_(i, node.items[i], visitor, path10);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path10 = Object.freeze(path10.concat(node));
          const ck = await visitAsync_("key", node.key, visitor, path10);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = await visitAsync_("value", node.value, visitor, path10);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    function initVisitor(visitor) {
      if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
        return Object.assign({
          Alias: visitor.Node,
          Map: visitor.Node,
          Scalar: visitor.Node,
          Seq: visitor.Node
        }, visitor.Value && {
          Map: visitor.Value,
          Scalar: visitor.Value,
          Seq: visitor.Value
        }, visitor.Collection && {
          Map: visitor.Collection,
          Seq: visitor.Collection
        }, visitor);
      }
      return visitor;
    }
    function callVisitor(key, node, visitor, path10) {
      if (typeof visitor === "function")
        return visitor(key, node, path10);
      if (identity.isMap(node))
        return visitor.Map?.(key, node, path10);
      if (identity.isSeq(node))
        return visitor.Seq?.(key, node, path10);
      if (identity.isPair(node))
        return visitor.Pair?.(key, node, path10);
      if (identity.isScalar(node))
        return visitor.Scalar?.(key, node, path10);
      if (identity.isAlias(node))
        return visitor.Alias?.(key, node, path10);
      return void 0;
    }
    function replaceNode(key, path10, node) {
      const parent = path10[path10.length - 1];
      if (identity.isCollection(parent)) {
        parent.items[key] = node;
      } else if (identity.isPair(parent)) {
        if (key === "key")
          parent.key = node;
        else
          parent.value = node;
      } else if (identity.isDocument(parent)) {
        parent.contents = node;
      } else {
        const pt = identity.isAlias(parent) ? "alias" : "scalar";
        throw new Error(`Cannot replace node with ${pt} parent`);
      }
    }
    exports.visit = visit;
    exports.visitAsync = visitAsync;
  }
});

// node_modules/yaml/dist/doc/directives.js
var require_directives = __commonJS({
  "node_modules/yaml/dist/doc/directives.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    var escapeChars = {
      "!": "%21",
      ",": "%2C",
      "[": "%5B",
      "]": "%5D",
      "{": "%7B",
      "}": "%7D"
    };
    var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
    var Directives = class _Directives {
      constructor(yaml, tags) {
        this.docStart = null;
        this.docEnd = false;
        this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
        this.tags = Object.assign({}, _Directives.defaultTags, tags);
      }
      clone() {
        const copy = new _Directives(this.yaml, this.tags);
        copy.docStart = this.docStart;
        return copy;
      }
      /**
       * During parsing, get a Directives instance for the current document and
       * update the stream state according to the current version's spec.
       */
      atDocument() {
        const res = new _Directives(this.yaml, this.tags);
        switch (this.yaml.version) {
          case "1.1":
            this.atNextDocument = true;
            break;
          case "1.2":
            this.atNextDocument = false;
            this.yaml = {
              explicit: _Directives.defaultYaml.explicit,
              version: "1.2"
            };
            this.tags = Object.assign({}, _Directives.defaultTags);
            break;
        }
        return res;
      }
      /**
       * @param onError - May be called even if the action was successful
       * @returns `true` on success
       */
      add(line, onError) {
        if (this.atNextDocument) {
          this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
          this.tags = Object.assign({}, _Directives.defaultTags);
          this.atNextDocument = false;
        }
        const parts = line.trim().split(/[ \t]+/);
        const name = parts.shift();
        switch (name) {
          case "%TAG": {
            if (parts.length !== 2) {
              onError(0, "%TAG directive should contain exactly two parts");
              if (parts.length < 2)
                return false;
            }
            const [handle, prefix] = parts;
            this.tags[handle] = prefix;
            return true;
          }
          case "%YAML": {
            this.yaml.explicit = true;
            if (parts.length !== 1) {
              onError(0, "%YAML directive should contain exactly one part");
              return false;
            }
            const [version] = parts;
            if (version === "1.1" || version === "1.2") {
              this.yaml.version = version;
              return true;
            } else {
              const isValid = /^\d+\.\d+$/.test(version);
              onError(6, `Unsupported YAML version ${version}`, isValid);
              return false;
            }
          }
          default:
            onError(0, `Unknown directive ${name}`, true);
            return false;
        }
      }
      /**
       * Resolves a tag, matching handles to those defined in %TAG directives.
       *
       * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
       *   `'!local'` tag, or `null` if unresolvable.
       */
      tagName(source, onError) {
        if (source === "!")
          return "!";
        if (source[0] !== "!") {
          onError(`Not a valid tag: ${source}`);
          return null;
        }
        if (source[1] === "<") {
          const verbatim = source.slice(2, -1);
          if (verbatim === "!" || verbatim === "!!") {
            onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
            return null;
          }
          if (source[source.length - 1] !== ">")
            onError("Verbatim tags must end with a >");
          return verbatim;
        }
        const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
        if (!suffix)
          onError(`The ${source} tag has no suffix`);
        const prefix = this.tags[handle];
        if (prefix) {
          try {
            return prefix + decodeURIComponent(suffix);
          } catch (error) {
            onError(String(error));
            return null;
          }
        }
        if (handle === "!")
          return source;
        onError(`Could not resolve tag: ${source}`);
        return null;
      }
      /**
       * Given a fully resolved tag, returns its printable string form,
       * taking into account current tag prefixes and defaults.
       */
      tagString(tag) {
        for (const [handle, prefix] of Object.entries(this.tags)) {
          if (tag.startsWith(prefix))
            return handle + escapeTagName(tag.substring(prefix.length));
        }
        return tag[0] === "!" ? tag : `!<${tag}>`;
      }
      toString(doc) {
        const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
        const tagEntries = Object.entries(this.tags);
        let tagNames;
        if (doc && tagEntries.length > 0 && identity.isNode(doc.contents)) {
          const tags = {};
          visit.visit(doc.contents, (_key, node) => {
            if (identity.isNode(node) && node.tag)
              tags[node.tag] = true;
          });
          tagNames = Object.keys(tags);
        } else
          tagNames = [];
        for (const [handle, prefix] of tagEntries) {
          if (handle === "!!" && prefix === "tag:yaml.org,2002:")
            continue;
          if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
            lines.push(`%TAG ${handle} ${prefix}`);
        }
        return lines.join("\n");
      }
    };
    Directives.defaultYaml = { explicit: false, version: "1.2" };
    Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
    exports.Directives = Directives;
  }
});

// node_modules/yaml/dist/doc/anchors.js
var require_anchors = __commonJS({
  "node_modules/yaml/dist/doc/anchors.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    function anchorIsValid(anchor) {
      if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
        const sa = JSON.stringify(anchor);
        const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
        throw new Error(msg);
      }
      return true;
    }
    function anchorNames(root) {
      const anchors = /* @__PURE__ */ new Set();
      visit.visit(root, {
        Value(_key, node) {
          if (node.anchor)
            anchors.add(node.anchor);
        }
      });
      return anchors;
    }
    function findNewAnchor(prefix, exclude) {
      for (let i = 1; true; ++i) {
        const name = `${prefix}${i}`;
        if (!exclude.has(name))
          return name;
      }
    }
    function createNodeAnchors(doc, prefix) {
      const aliasObjects = [];
      const sourceObjects = /* @__PURE__ */ new Map();
      let prevAnchors = null;
      return {
        onAnchor: (source) => {
          aliasObjects.push(source);
          prevAnchors ?? (prevAnchors = anchorNames(doc));
          const anchor = findNewAnchor(prefix, prevAnchors);
          prevAnchors.add(anchor);
          return anchor;
        },
        /**
         * With circular references, the source node is only resolved after all
         * of its child nodes are. This is why anchors are set only after all of
         * the nodes have been created.
         */
        setAnchors: () => {
          for (const source of aliasObjects) {
            const ref = sourceObjects.get(source);
            if (typeof ref === "object" && ref.anchor && (identity.isScalar(ref.node) || identity.isCollection(ref.node))) {
              ref.node.anchor = ref.anchor;
            } else {
              const error = new Error("Failed to resolve repeated object (this should not happen)");
              error.source = source;
              throw error;
            }
          }
        },
        sourceObjects
      };
    }
    exports.anchorIsValid = anchorIsValid;
    exports.anchorNames = anchorNames;
    exports.createNodeAnchors = createNodeAnchors;
    exports.findNewAnchor = findNewAnchor;
  }
});

// node_modules/yaml/dist/doc/applyReviver.js
var require_applyReviver = __commonJS({
  "node_modules/yaml/dist/doc/applyReviver.js"(exports) {
    "use strict";
    function applyReviver(reviver, obj, key, val) {
      if (val && typeof val === "object") {
        if (Array.isArray(val)) {
          for (let i = 0, len = val.length; i < len; ++i) {
            const v0 = val[i];
            const v1 = applyReviver(reviver, val, String(i), v0);
            if (v1 === void 0)
              delete val[i];
            else if (v1 !== v0)
              val[i] = v1;
          }
        } else if (val instanceof Map) {
          for (const k of Array.from(val.keys())) {
            const v0 = val.get(k);
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              val.delete(k);
            else if (v1 !== v0)
              val.set(k, v1);
          }
        } else if (val instanceof Set) {
          for (const v0 of Array.from(val)) {
            const v1 = applyReviver(reviver, val, v0, v0);
            if (v1 === void 0)
              val.delete(v0);
            else if (v1 !== v0) {
              val.delete(v0);
              val.add(v1);
            }
          }
        } else {
          for (const [k, v0] of Object.entries(val)) {
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              delete val[k];
            else if (v1 !== v0)
              val[k] = v1;
          }
        }
      }
      return reviver.call(obj, key, val);
    }
    exports.applyReviver = applyReviver;
  }
});

// node_modules/yaml/dist/nodes/toJS.js
var require_toJS = __commonJS({
  "node_modules/yaml/dist/nodes/toJS.js"(exports) {
    "use strict";
    var identity = require_identity();
    function toJS(value, arg, ctx) {
      if (Array.isArray(value))
        return value.map((v, i) => toJS(v, String(i), ctx));
      if (value && typeof value.toJSON === "function") {
        if (!ctx || !identity.hasAnchor(value))
          return value.toJSON(arg, ctx);
        const data = { aliasCount: 0, count: 1, res: void 0 };
        ctx.anchors.set(value, data);
        ctx.onCreate = (res2) => {
          data.res = res2;
          delete ctx.onCreate;
        };
        const res = value.toJSON(arg, ctx);
        if (ctx.onCreate)
          ctx.onCreate(res);
        return res;
      }
      if (typeof value === "bigint" && !ctx?.keep)
        return Number(value);
      return value;
    }
    exports.toJS = toJS;
  }
});

// node_modules/yaml/dist/nodes/Node.js
var require_Node = __commonJS({
  "node_modules/yaml/dist/nodes/Node.js"(exports) {
    "use strict";
    var applyReviver = require_applyReviver();
    var identity = require_identity();
    var toJS = require_toJS();
    var NodeBase = class {
      constructor(type) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: type });
      }
      /** Create a copy of this node.  */
      clone() {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** A plain JavaScript representation of this node. */
      toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        if (!identity.isDocument(doc))
          throw new TypeError("A document argument is required");
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc,
          keep: true,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this, "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
    };
    exports.NodeBase = NodeBase;
  }
});

// node_modules/yaml/dist/nodes/Alias.js
var require_Alias = __commonJS({
  "node_modules/yaml/dist/nodes/Alias.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var visit = require_visit();
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var Alias = class extends Node.NodeBase {
      constructor(source) {
        super(identity.ALIAS);
        this.source = source;
        Object.defineProperty(this, "tag", {
          set() {
            throw new Error("Alias nodes cannot have tags");
          }
        });
      }
      /**
       * Resolve the value of this alias within `doc`, finding the last
       * instance of the `source` anchor before this node.
       */
      resolve(doc, ctx) {
        if (ctx?.maxAliasCount === 0)
          throw new ReferenceError("Alias resolution is disabled");
        let nodes;
        if (ctx?.aliasResolveCache) {
          nodes = ctx.aliasResolveCache;
        } else {
          nodes = [];
          visit.visit(doc, {
            Node: (_key, node) => {
              if (identity.isAlias(node) || identity.hasAnchor(node))
                nodes.push(node);
            }
          });
          if (ctx)
            ctx.aliasResolveCache = nodes;
        }
        let found = void 0;
        for (const node of nodes) {
          if (node === this)
            break;
          if (node.anchor === this.source)
            found = node;
        }
        if (found && ctx) {
          const { anchors: anchors2, doc: doc2, maxAliasCount } = ctx;
          let data = anchors2.get(found);
          if (!data) {
            toJS.toJS(found, null, ctx);
            data = anchors2.get(found);
          }
          if (data?.res === void 0) {
            const msg = "This should not happen: Alias anchor was not resolved?";
            throw new ReferenceError(msg);
          }
          if (maxAliasCount >= 0) {
            data.count += 1;
            if (data.aliasCount === 0)
              data.aliasCount = getAliasCount(doc2, found, anchors2);
            if (data.count * data.aliasCount > maxAliasCount) {
              const msg = "Excessive alias count indicates a resource exhaustion attack";
              throw new ReferenceError(msg);
            }
          }
        }
        return found;
      }
      toJSON(_arg, ctx) {
        if (!ctx)
          return { source: this.source };
        const source = this.resolve(ctx.doc, ctx);
        if (!source) {
          const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
          throw new ReferenceError(msg);
        }
        return ctx.anchors.get(source).res;
      }
      toString(ctx, _onComment, _onChompKeep) {
        const src = `*${this.source}`;
        if (ctx) {
          anchors.anchorIsValid(this.source);
          if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
            const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
            throw new Error(msg);
          }
          if (ctx.implicitKey)
            return `${src} `;
        }
        return src;
      }
    };
    function getAliasCount(doc, node, anchors2) {
      if (identity.isAlias(node)) {
        const source = node.resolve(doc);
        const anchor = anchors2 && source && anchors2.get(source);
        return anchor ? anchor.count * anchor.aliasCount : 0;
      } else if (identity.isCollection(node)) {
        let count = 0;
        for (const item of node.items) {
          const c = getAliasCount(doc, item, anchors2);
          if (c > count)
            count = c;
        }
        return count;
      } else if (identity.isPair(node)) {
        const kc = getAliasCount(doc, node.key, anchors2);
        const vc = getAliasCount(doc, node.value, anchors2);
        return Math.max(kc, vc);
      }
      return 1;
    }
    exports.Alias = Alias;
  }
});

// node_modules/yaml/dist/nodes/Scalar.js
var require_Scalar = __commonJS({
  "node_modules/yaml/dist/nodes/Scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
    var Scalar = class extends Node.NodeBase {
      constructor(value) {
        super(identity.SCALAR);
        this.value = value;
      }
      toJSON(arg, ctx) {
        return ctx?.keep ? this.value : toJS.toJS(this.value, arg, ctx);
      }
      toString() {
        return String(this.value);
      }
    };
    Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
    Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
    Scalar.PLAIN = "PLAIN";
    Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
    Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
    exports.Scalar = Scalar;
    exports.isScalarValue = isScalarValue;
  }
});

// node_modules/yaml/dist/doc/createNode.js
var require_createNode = __commonJS({
  "node_modules/yaml/dist/doc/createNode.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var defaultTagPrefix = "tag:yaml.org,2002:";
    function findTagObject(value, tagName, tags) {
      if (tagName) {
        const match = tags.filter((t) => t.tag === tagName);
        const tagObj = match.find((t) => !t.format) ?? match[0];
        if (!tagObj)
          throw new Error(`Tag ${tagName} not found`);
        return tagObj;
      }
      return tags.find((t) => t.identify?.(value) && !t.format);
    }
    function createNode(value, tagName, ctx) {
      if (identity.isDocument(value))
        value = value.contents;
      if (identity.isNode(value))
        return value;
      if (identity.isPair(value)) {
        const map = ctx.schema[identity.MAP].createNode?.(ctx.schema, null, ctx);
        map.items.push(value);
        return map;
      }
      if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
        value = value.valueOf();
      }
      const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
      let ref = void 0;
      if (aliasDuplicateObjects && value && typeof value === "object") {
        ref = sourceObjects.get(value);
        if (ref) {
          ref.anchor ?? (ref.anchor = onAnchor(value));
          return new Alias.Alias(ref.anchor);
        } else {
          ref = { anchor: null, node: null };
          sourceObjects.set(value, ref);
        }
      }
      if (tagName?.startsWith("!!"))
        tagName = defaultTagPrefix + tagName.slice(2);
      let tagObj = findTagObject(value, tagName, schema.tags);
      if (!tagObj) {
        if (value && typeof value.toJSON === "function") {
          value = value.toJSON();
        }
        if (!value || typeof value !== "object") {
          const node2 = new Scalar.Scalar(value);
          if (ref)
            ref.node = node2;
          return node2;
        }
        tagObj = value instanceof Map ? schema[identity.MAP] : Symbol.iterator in Object(value) ? schema[identity.SEQ] : schema[identity.MAP];
      }
      if (onTagObj) {
        onTagObj(tagObj);
        delete ctx.onTagObj;
      }
      const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar.Scalar(value);
      if (tagName)
        node.tag = tagName;
      else if (!tagObj.default)
        node.tag = tagObj.tag;
      if (ref)
        ref.node = node;
      return node;
    }
    exports.createNode = createNode;
  }
});

// node_modules/yaml/dist/nodes/Collection.js
var require_Collection = __commonJS({
  "node_modules/yaml/dist/nodes/Collection.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var identity = require_identity();
    var Node = require_Node();
    function collectionFromPath(schema, path10, value) {
      let v = value;
      for (let i = path10.length - 1; i >= 0; --i) {
        const k = path10[i];
        if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
          const a = [];
          a[k] = v;
          v = a;
        } else {
          v = /* @__PURE__ */ new Map([[k, v]]);
        }
      }
      return createNode.createNode(v, void 0, {
        aliasDuplicateObjects: false,
        keepUndefined: false,
        onAnchor: () => {
          throw new Error("This should not happen, please report a bug.");
        },
        schema,
        sourceObjects: /* @__PURE__ */ new Map()
      });
    }
    var isEmptyPath = (path10) => path10 == null || typeof path10 === "object" && !!path10[Symbol.iterator]().next().done;
    var Collection = class extends Node.NodeBase {
      constructor(type, schema) {
        super(type);
        Object.defineProperty(this, "schema", {
          value: schema,
          configurable: true,
          enumerable: false,
          writable: true
        });
      }
      /**
       * Create a copy of this collection.
       *
       * @param schema - If defined, overwrites the original's schema
       */
      clone(schema) {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (schema)
          copy.schema = schema;
        copy.items = copy.items.map((it) => identity.isNode(it) || identity.isPair(it) ? it.clone(schema) : it);
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /**
       * Adds a value to the collection. For `!!map` and `!!omap` the value must
       * be a Pair instance or a `{ key, value }` object, which may not have a key
       * that already exists in the map.
       */
      addIn(path10, value) {
        if (isEmptyPath(path10))
          this.add(value);
        else {
          const [key, ...rest] = path10;
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.addIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
      /**
       * Removes a value from the collection.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path10) {
        const [key, ...rest] = path10;
        if (rest.length === 0)
          return this.delete(key);
        const node = this.get(key, true);
        if (identity.isCollection(node))
          return node.deleteIn(rest);
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path10, keepScalar) {
        const [key, ...rest] = path10;
        const node = this.get(key, true);
        if (rest.length === 0)
          return !keepScalar && identity.isScalar(node) ? node.value : node;
        else
          return identity.isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
      }
      hasAllNullValues(allowScalar) {
        return this.items.every((node) => {
          if (!identity.isPair(node))
            return false;
          const n = node.value;
          return n == null || allowScalar && identity.isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
        });
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       */
      hasIn(path10) {
        const [key, ...rest] = path10;
        if (rest.length === 0)
          return this.has(key);
        const node = this.get(key, true);
        return identity.isCollection(node) ? node.hasIn(rest) : false;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path10, value) {
        const [key, ...rest] = path10;
        if (rest.length === 0) {
          this.set(key, value);
        } else {
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.setIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
    };
    exports.Collection = Collection;
    exports.collectionFromPath = collectionFromPath;
    exports.isEmptyPath = isEmptyPath;
  }
});

// node_modules/yaml/dist/stringify/stringifyComment.js
var require_stringifyComment = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyComment.js"(exports) {
    "use strict";
    var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
    function indentComment(comment, indent) {
      if (/^\n+$/.test(comment))
        return comment.substring(1);
      return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
    }
    var lineComment = (str, indent, comment) => str.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;
    exports.indentComment = indentComment;
    exports.lineComment = lineComment;
    exports.stringifyComment = stringifyComment;
  }
});

// node_modules/yaml/dist/stringify/foldFlowLines.js
var require_foldFlowLines = __commonJS({
  "node_modules/yaml/dist/stringify/foldFlowLines.js"(exports) {
    "use strict";
    var FOLD_FLOW = "flow";
    var FOLD_BLOCK = "block";
    var FOLD_QUOTED = "quoted";
    function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
      if (!lineWidth || lineWidth < 0)
        return text;
      if (lineWidth < minContentWidth)
        minContentWidth = 0;
      const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
      if (text.length <= endStep)
        return text;
      const folds = [];
      const escapedFolds = {};
      let end = lineWidth - indent.length;
      if (typeof indentAtStart === "number") {
        if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
          folds.push(0);
        else
          end = lineWidth - indentAtStart;
      }
      let split = void 0;
      let prev = void 0;
      let overflow = false;
      let i = -1;
      let escStart = -1;
      let escEnd = -1;
      if (mode === FOLD_BLOCK) {
        i = consumeMoreIndentedLines(text, i, indent.length);
        if (i !== -1)
          end = i + endStep;
      }
      for (let ch; ch = text[i += 1]; ) {
        if (mode === FOLD_QUOTED && ch === "\\") {
          escStart = i;
          switch (text[i + 1]) {
            case "x":
              i += 3;
              break;
            case "u":
              i += 5;
              break;
            case "U":
              i += 9;
              break;
            default:
              i += 1;
          }
          escEnd = i;
        }
        if (ch === "\n") {
          if (mode === FOLD_BLOCK)
            i = consumeMoreIndentedLines(text, i, indent.length);
          end = i + indent.length + endStep;
          split = void 0;
        } else {
          if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
            const next = text[i + 1];
            if (next && next !== " " && next !== "\n" && next !== "	")
              split = i;
          }
          if (i >= end) {
            if (split) {
              folds.push(split);
              end = split + endStep;
              split = void 0;
            } else if (mode === FOLD_QUOTED) {
              while (prev === " " || prev === "	") {
                prev = ch;
                ch = text[i += 1];
                overflow = true;
              }
              const j = i > escEnd + 1 ? i - 2 : escStart - 1;
              if (escapedFolds[j])
                return text;
              folds.push(j);
              escapedFolds[j] = true;
              end = j + endStep;
              split = void 0;
            } else {
              overflow = true;
            }
          }
        }
        prev = ch;
      }
      if (overflow && onOverflow)
        onOverflow();
      if (folds.length === 0)
        return text;
      if (onFold)
        onFold();
      let res = text.slice(0, folds[0]);
      for (let i2 = 0; i2 < folds.length; ++i2) {
        const fold = folds[i2];
        const end2 = folds[i2 + 1] || text.length;
        if (fold === 0)
          res = `
${indent}${text.slice(0, end2)}`;
        else {
          if (mode === FOLD_QUOTED && escapedFolds[fold])
            res += `${text[fold]}\\`;
          res += `
${indent}${text.slice(fold + 1, end2)}`;
        }
      }
      return res;
    }
    function consumeMoreIndentedLines(text, i, indent) {
      let end = i;
      let start = i + 1;
      let ch = text[start];
      while (ch === " " || ch === "	") {
        if (i < start + indent) {
          ch = text[++i];
        } else {
          do {
            ch = text[++i];
          } while (ch && ch !== "\n");
          end = i;
          start = i + 1;
          ch = text[start];
        }
      }
      return end;
    }
    exports.FOLD_BLOCK = FOLD_BLOCK;
    exports.FOLD_FLOW = FOLD_FLOW;
    exports.FOLD_QUOTED = FOLD_QUOTED;
    exports.foldFlowLines = foldFlowLines;
  }
});

// node_modules/yaml/dist/stringify/stringifyString.js
var require_stringifyString = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyString.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var foldFlowLines = require_foldFlowLines();
    var getFoldOptions = (ctx, isBlock) => ({
      indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
      lineWidth: ctx.options.lineWidth,
      minContentWidth: ctx.options.minContentWidth
    });
    var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
    function lineLengthOverLimit(str, lineWidth, indentLength) {
      if (!lineWidth || lineWidth < 0)
        return false;
      const limit = lineWidth - indentLength;
      const strLen = str.length;
      if (strLen <= limit)
        return false;
      for (let i = 0, start = 0; i < strLen; ++i) {
        if (str[i] === "\n") {
          if (i - start > limit)
            return true;
          start = i + 1;
          if (strLen - start <= limit)
            return false;
        }
      }
      return true;
    }
    function doubleQuotedString(value, ctx) {
      const json = JSON.stringify(value);
      if (ctx.options.doubleQuotedAsJSON)
        return json;
      const { implicitKey } = ctx;
      const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      let str = "";
      let start = 0;
      for (let i = 0, ch = json[i]; ch; ch = json[++i]) {
        if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
          str += json.slice(start, i) + "\\ ";
          i += 1;
          start = i;
          ch = "\\";
        }
        if (ch === "\\")
          switch (json[i + 1]) {
            case "u":
              {
                str += json.slice(start, i);
                const code = json.substr(i + 2, 4);
                switch (code) {
                  case "0000":
                    str += "\\0";
                    break;
                  case "0007":
                    str += "\\a";
                    break;
                  case "000b":
                    str += "\\v";
                    break;
                  case "001b":
                    str += "\\e";
                    break;
                  case "0085":
                    str += "\\N";
                    break;
                  case "00a0":
                    str += "\\_";
                    break;
                  case "2028":
                    str += "\\L";
                    break;
                  case "2029":
                    str += "\\P";
                    break;
                  default:
                    if (code.substr(0, 2) === "00")
                      str += "\\x" + code.substr(2);
                    else
                      str += json.substr(i, 6);
                }
                i += 5;
                start = i + 1;
              }
              break;
            case "n":
              if (implicitKey || json[i + 2] === '"' || json.length < minMultiLineLength) {
                i += 1;
              } else {
                str += json.slice(start, i) + "\n\n";
                while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== '"') {
                  str += "\n";
                  i += 2;
                }
                str += indent;
                if (json[i + 2] === " ")
                  str += "\\";
                i += 1;
                start = i + 1;
              }
              break;
            default:
              i += 1;
          }
      }
      str = start ? str + json.slice(start) : json;
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_QUOTED, getFoldOptions(ctx, false));
    }
    function singleQuotedString(value, ctx) {
      if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
        return doubleQuotedString(value, ctx);
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
      return ctx.implicitKey ? res : foldFlowLines.foldFlowLines(res, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function quotedString(value, ctx) {
      const { singleQuote } = ctx.options;
      let qs;
      if (singleQuote === false)
        qs = doubleQuotedString;
      else {
        const hasDouble = value.includes('"');
        const hasSingle = value.includes("'");
        if (hasDouble && !hasSingle)
          qs = singleQuotedString;
        else if (hasSingle && !hasDouble)
          qs = doubleQuotedString;
        else
          qs = singleQuote ? singleQuotedString : doubleQuotedString;
      }
      return qs(value, ctx);
    }
    var blockEndNewlines;
    try {
      blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
    } catch {
      blockEndNewlines = /\n+(?!\n|$)/g;
    }
    function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
      const { blockQuote, commentString, lineWidth } = ctx.options;
      if (!blockQuote || /\n[\t ]+$/.test(value)) {
        return quotedString(value, ctx);
      }
      const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
      const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.Scalar.BLOCK_FOLDED ? false : type === Scalar.Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
      if (!value)
        return literal ? "|\n" : ">\n";
      let chomp;
      let endStart;
      for (endStart = value.length; endStart > 0; --endStart) {
        const ch = value[endStart - 1];
        if (ch !== "\n" && ch !== "	" && ch !== " ")
          break;
      }
      let end = value.substring(endStart);
      const endNlPos = end.indexOf("\n");
      if (endNlPos === -1) {
        chomp = "-";
      } else if (value === end || endNlPos !== end.length - 1) {
        chomp = "+";
        if (onChompKeep)
          onChompKeep();
      } else {
        chomp = "";
      }
      if (end) {
        value = value.slice(0, -end.length);
        if (end[end.length - 1] === "\n")
          end = end.slice(0, -1);
        end = end.replace(blockEndNewlines, `$&${indent}`);
      }
      let startWithSpace = false;
      let startEnd;
      let startNlPos = -1;
      for (startEnd = 0; startEnd < value.length; ++startEnd) {
        const ch = value[startEnd];
        if (ch === " ")
          startWithSpace = true;
        else if (ch === "\n")
          startNlPos = startEnd;
        else
          break;
      }
      let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
      if (start) {
        value = value.substring(start.length);
        start = start.replace(/\n+/g, `$&${indent}`);
      }
      const indentSize = indent ? "2" : "1";
      let header = (startWithSpace ? indentSize : "") + chomp;
      if (comment) {
        header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
        if (onComment)
          onComment();
      }
      if (!literal) {
        const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
        let literalFallback = false;
        const foldOptions = getFoldOptions(ctx, true);
        if (blockQuote !== "folded" && type !== Scalar.Scalar.BLOCK_FOLDED) {
          foldOptions.onOverflow = () => {
            literalFallback = true;
          };
        }
        const body = foldFlowLines.foldFlowLines(`${start}${foldedValue}${end}`, indent, foldFlowLines.FOLD_BLOCK, foldOptions);
        if (!literalFallback)
          return `>${header}
${indent}${body}`;
      }
      value = value.replace(/\n+/g, `$&${indent}`);
      return `|${header}
${indent}${start}${value}${end}`;
    }
    function plainString(item, ctx, onComment, onChompKeep) {
      const { type, value } = item;
      const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
      if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
        return quotedString(value, ctx);
      }
      if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
        return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
      }
      if (!implicitKey && !inFlow && type !== Scalar.Scalar.PLAIN && value.includes("\n")) {
        return blockString(item, ctx, onComment, onChompKeep);
      }
      if (containsDocumentMarker(value)) {
        if (indent === "") {
          ctx.forceBlockIndent = true;
          return blockString(item, ctx, onComment, onChompKeep);
        } else if (implicitKey && indent === indentStep) {
          return quotedString(value, ctx);
        }
      }
      const str = value.replace(/\n+/g, `$&
${indent}`);
      if (actualString) {
        const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
        const { compat, tags } = ctx.doc.schema;
        if (tags.some(test) || compat?.some(test))
          return quotedString(value, ctx);
      }
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function stringifyString(item, ctx, onComment, onChompKeep) {
      const { implicitKey, inFlow } = ctx;
      const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
      let { type } = item;
      if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
        if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
          type = Scalar.Scalar.QUOTE_DOUBLE;
      }
      const _stringify = (_type) => {
        switch (_type) {
          case Scalar.Scalar.BLOCK_FOLDED:
          case Scalar.Scalar.BLOCK_LITERAL:
            return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
          case Scalar.Scalar.QUOTE_DOUBLE:
            return doubleQuotedString(ss.value, ctx);
          case Scalar.Scalar.QUOTE_SINGLE:
            return singleQuotedString(ss.value, ctx);
          case Scalar.Scalar.PLAIN:
            return plainString(ss, ctx, onComment, onChompKeep);
          default:
            return null;
        }
      };
      let res = _stringify(type);
      if (res === null) {
        const { defaultKeyType, defaultStringType } = ctx.options;
        const t = implicitKey && defaultKeyType || defaultStringType;
        res = _stringify(t);
        if (res === null)
          throw new Error(`Unsupported default string type ${t}`);
      }
      return res;
    }
    exports.stringifyString = stringifyString;
  }
});

// node_modules/yaml/dist/stringify/stringify.js
var require_stringify = __commonJS({
  "node_modules/yaml/dist/stringify/stringify.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var identity = require_identity();
    var stringifyComment = require_stringifyComment();
    var stringifyString = require_stringifyString();
    function createStringifyContext(doc, options) {
      const opt = Object.assign({
        blockQuote: true,
        commentString: stringifyComment.stringifyComment,
        defaultKeyType: null,
        defaultStringType: "PLAIN",
        directives: null,
        doubleQuotedAsJSON: false,
        doubleQuotedMinMultiLineLength: 40,
        falseStr: "false",
        flowCollectionPadding: true,
        indentSeq: true,
        lineWidth: 80,
        minContentWidth: 20,
        nullStr: "null",
        simpleKeys: false,
        singleQuote: null,
        trailingComma: false,
        trueStr: "true",
        verifyAliasOrder: true
      }, doc.schema.toStringOptions, options);
      let inFlow;
      switch (opt.collectionStyle) {
        case "block":
          inFlow = false;
          break;
        case "flow":
          inFlow = true;
          break;
        default:
          inFlow = null;
      }
      return {
        anchors: /* @__PURE__ */ new Set(),
        doc,
        flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
        indent: "",
        indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
        inFlow,
        options: opt
      };
    }
    function getTagObject(tags, item) {
      if (item.tag) {
        const match = tags.filter((t) => t.tag === item.tag);
        if (match.length > 0)
          return match.find((t) => t.format === item.format) ?? match[0];
      }
      let tagObj = void 0;
      let obj;
      if (identity.isScalar(item)) {
        obj = item.value;
        let match = tags.filter((t) => t.identify?.(obj));
        if (match.length > 1) {
          const testMatch = match.filter((t) => t.test);
          if (testMatch.length > 0)
            match = testMatch;
        }
        tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
      } else {
        obj = item;
        tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
      }
      if (!tagObj) {
        const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
        throw new Error(`Tag not resolved for ${name} value`);
      }
      return tagObj;
    }
    function stringifyProps(node, tagObj, { anchors: anchors$1, doc }) {
      if (!doc.directives)
        return "";
      const props = [];
      const anchor = (identity.isScalar(node) || identity.isCollection(node)) && node.anchor;
      if (anchor && anchors.anchorIsValid(anchor)) {
        anchors$1.add(anchor);
        props.push(`&${anchor}`);
      }
      const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
      if (tag)
        props.push(doc.directives.tagString(tag));
      return props.join(" ");
    }
    function stringify(item, ctx, onComment, onChompKeep) {
      if (identity.isPair(item))
        return item.toString(ctx, onComment, onChompKeep);
      if (identity.isAlias(item)) {
        if (ctx.doc.directives)
          return item.toString(ctx);
        if (ctx.resolvedAliases?.has(item)) {
          throw new TypeError(`Cannot stringify circular structure without alias nodes`);
        } else {
          if (ctx.resolvedAliases)
            ctx.resolvedAliases.add(item);
          else
            ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
          item = item.resolve(ctx.doc);
        }
      }
      let tagObj = void 0;
      const node = identity.isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
      tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
      const props = stringifyProps(node, tagObj, ctx);
      if (props.length > 0)
        ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
      const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : identity.isScalar(node) ? stringifyString.stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
      if (!props)
        return str;
      return identity.isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
    }
    exports.createStringifyContext = createStringifyContext;
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/stringify/stringifyPair.js
var require_stringifyPair = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyPair.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
      const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
      let keyComment = identity.isNode(key) && key.comment || null;
      if (simpleKeys) {
        if (keyComment) {
          throw new Error("With simple keys, key nodes cannot have comments");
        }
        if (identity.isCollection(key) || !identity.isNode(key) && typeof key === "object") {
          const msg = "With simple keys, collection cannot be used as a key value";
          throw new Error(msg);
        }
      }
      let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || identity.isCollection(key) || (identity.isScalar(key) ? key.type === Scalar.Scalar.BLOCK_FOLDED || key.type === Scalar.Scalar.BLOCK_LITERAL : typeof key === "object"));
      ctx = Object.assign({}, ctx, {
        allNullValues: false,
        implicitKey: !explicitKey && (simpleKeys || !allNullValues),
        indent: indent + indentStep
      });
      let keyCommentDone = false;
      let chompKeep = false;
      let str = stringify.stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
      if (!explicitKey && !ctx.inFlow && str.length > 1024) {
        if (simpleKeys)
          throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
        explicitKey = true;
      }
      if (ctx.inFlow) {
        if (allNullValues || value == null) {
          if (keyCommentDone && onComment)
            onComment();
          return str === "" ? "?" : explicitKey ? `? ${str}` : str;
        }
      } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
        str = `? ${str}`;
        if (keyComment && !keyCommentDone) {
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        } else if (chompKeep && onChompKeep)
          onChompKeep();
        return str;
      }
      if (keyCommentDone)
        keyComment = null;
      if (explicitKey) {
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        str = `? ${str}
${indent}:`;
      } else {
        str = `${str}:`;
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
      }
      let vsb, vcb, valueComment;
      if (identity.isNode(value)) {
        vsb = !!value.spaceBefore;
        vcb = value.commentBefore;
        valueComment = value.comment;
      } else {
        vsb = false;
        vcb = null;
        valueComment = null;
        if (value && typeof value === "object")
          value = doc.createNode(value);
      }
      ctx.implicitKey = false;
      if (!explicitKey && !keyComment && identity.isScalar(value))
        ctx.indentAtStart = str.length + 1;
      chompKeep = false;
      if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && identity.isSeq(value) && !value.flow && !value.tag && !value.anchor) {
        ctx.indent = ctx.indent.substring(2);
      }
      let valueCommentDone = false;
      const valueStr = stringify.stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
      let ws = " ";
      if (keyComment || vsb || vcb) {
        ws = vsb ? "\n" : "";
        if (vcb) {
          const cs = commentString(vcb);
          ws += `
${stringifyComment.indentComment(cs, ctx.indent)}`;
        }
        if (valueStr === "" && !ctx.inFlow) {
          if (ws === "\n" && valueComment)
            ws = "\n\n";
        } else {
          ws += `
${ctx.indent}`;
        }
      } else if (!explicitKey && identity.isCollection(value)) {
        const vs0 = valueStr[0];
        const nl0 = valueStr.indexOf("\n");
        const hasNewline = nl0 !== -1;
        const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
        if (hasNewline || !flow) {
          let hasPropsLine = false;
          if (hasNewline && (vs0 === "&" || vs0 === "!")) {
            let sp0 = valueStr.indexOf(" ");
            if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
              sp0 = valueStr.indexOf(" ", sp0 + 1);
            }
            if (sp0 === -1 || nl0 < sp0)
              hasPropsLine = true;
          }
          if (!hasPropsLine)
            ws = `
${ctx.indent}`;
        }
      } else if (valueStr === "" || valueStr[0] === "\n") {
        ws = "";
      }
      str += ws + valueStr;
      if (ctx.inFlow) {
        if (valueCommentDone && onComment)
          onComment();
      } else if (valueComment && !valueCommentDone) {
        str += stringifyComment.lineComment(str, ctx.indent, commentString(valueComment));
      } else if (chompKeep && onChompKeep) {
        onChompKeep();
      }
      return str;
    }
    exports.stringifyPair = stringifyPair;
  }
});

// node_modules/yaml/dist/log.js
var require_log = __commonJS({
  "node_modules/yaml/dist/log.js"(exports) {
    "use strict";
    var node_process = __require("process");
    function debug(logLevel, ...messages) {
      if (logLevel === "debug")
        console.log(...messages);
    }
    function warn(logLevel, warning) {
      if (logLevel === "debug" || logLevel === "warn") {
        if (typeof node_process.emitWarning === "function")
          node_process.emitWarning(warning);
        else
          console.warn(warning);
      }
    }
    exports.debug = debug;
    exports.warn = warn;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/merge.js
var require_merge = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/merge.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var MERGE_KEY = "<<";
    var merge = {
      identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
      default: "key",
      tag: "tag:yaml.org,2002:merge",
      test: /^<<$/,
      resolve: () => Object.assign(new Scalar.Scalar(Symbol(MERGE_KEY)), {
        addToJSMap: addMergeToJSMap
      }),
      stringify: () => MERGE_KEY
    };
    var isMergeKey = (ctx, key) => (merge.identify(key) || identity.isScalar(key) && (!key.type || key.type === Scalar.Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
    function addMergeToJSMap(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (identity.isSeq(source))
        for (const it of source.items)
          mergeValue(ctx, map, it);
      else if (Array.isArray(source))
        for (const it of source)
          mergeValue(ctx, map, it);
      else
        mergeValue(ctx, map, source);
    }
    function mergeValue(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (!identity.isMap(source))
        throw new Error("Merge sources must be maps or map aliases");
      const srcMap = source.toJSON(null, ctx, Map);
      for (const [key, value2] of srcMap) {
        if (map instanceof Map) {
          if (!map.has(key))
            map.set(key, value2);
        } else if (map instanceof Set) {
          map.add(key);
        } else if (!Object.prototype.hasOwnProperty.call(map, key)) {
          Object.defineProperty(map, key, {
            value: value2,
            writable: true,
            enumerable: true,
            configurable: true
          });
        }
      }
      return map;
    }
    function resolveAliasValue(ctx, value) {
      return ctx && identity.isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
    }
    exports.addMergeToJSMap = addMergeToJSMap;
    exports.isMergeKey = isMergeKey;
    exports.merge = merge;
  }
});

// node_modules/yaml/dist/nodes/addPairToJSMap.js
var require_addPairToJSMap = __commonJS({
  "node_modules/yaml/dist/nodes/addPairToJSMap.js"(exports) {
    "use strict";
    var log = require_log();
    var merge = require_merge();
    var stringify = require_stringify();
    var identity = require_identity();
    var toJS = require_toJS();
    function addPairToJSMap(ctx, map, { key, value }) {
      if (identity.isNode(key) && key.addToJSMap)
        key.addToJSMap(ctx, map, value);
      else if (merge.isMergeKey(ctx, key))
        merge.addMergeToJSMap(ctx, map, value);
      else {
        const jsKey = toJS.toJS(key, "", ctx);
        if (map instanceof Map) {
          map.set(jsKey, toJS.toJS(value, jsKey, ctx));
        } else if (map instanceof Set) {
          map.add(jsKey);
        } else {
          const stringKey = stringifyKey(key, jsKey, ctx);
          const jsValue = toJS.toJS(value, stringKey, ctx);
          if (stringKey in map)
            Object.defineProperty(map, stringKey, {
              value: jsValue,
              writable: true,
              enumerable: true,
              configurable: true
            });
          else
            map[stringKey] = jsValue;
        }
      }
      return map;
    }
    function stringifyKey(key, jsKey, ctx) {
      if (jsKey === null)
        return "";
      if (typeof jsKey !== "object")
        return String(jsKey);
      if (identity.isNode(key) && ctx?.doc) {
        const strCtx = stringify.createStringifyContext(ctx.doc, {});
        strCtx.anchors = /* @__PURE__ */ new Set();
        for (const node of ctx.anchors.keys())
          strCtx.anchors.add(node.anchor);
        strCtx.inFlow = true;
        strCtx.inStringifyKey = true;
        const strKey = key.toString(strCtx);
        if (!ctx.mapKeyWarned) {
          let jsonStr = JSON.stringify(strKey);
          if (jsonStr.length > 40)
            jsonStr = jsonStr.substring(0, 36) + '..."';
          log.warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
          ctx.mapKeyWarned = true;
        }
        return strKey;
      }
      return JSON.stringify(jsKey);
    }
    exports.addPairToJSMap = addPairToJSMap;
  }
});

// node_modules/yaml/dist/nodes/Pair.js
var require_Pair = __commonJS({
  "node_modules/yaml/dist/nodes/Pair.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyPair = require_stringifyPair();
    var addPairToJSMap = require_addPairToJSMap();
    var identity = require_identity();
    function createPair(key, value, ctx) {
      const k = createNode.createNode(key, void 0, ctx);
      const v = createNode.createNode(value, void 0, ctx);
      return new Pair(k, v);
    }
    var Pair = class _Pair {
      constructor(key, value = null) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.PAIR });
        this.key = key;
        this.value = value;
      }
      clone(schema) {
        let { key, value } = this;
        if (identity.isNode(key))
          key = key.clone(schema);
        if (identity.isNode(value))
          value = value.clone(schema);
        return new _Pair(key, value);
      }
      toJSON(_, ctx) {
        const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        return addPairToJSMap.addPairToJSMap(ctx, pair, this);
      }
      toString(ctx, onComment, onChompKeep) {
        return ctx?.doc ? stringifyPair.stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
      }
    };
    exports.Pair = Pair;
    exports.createPair = createPair;
  }
});

// node_modules/yaml/dist/stringify/stringifyCollection.js
var require_stringifyCollection = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyCollection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyCollection(collection, ctx, options) {
      const flow = ctx.inFlow ?? collection.flow;
      const stringify2 = flow ? stringifyFlowCollection : stringifyBlockCollection;
      return stringify2(collection, ctx, options);
    }
    function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
      const { indent, options: { commentString } } = ctx;
      const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
      let chompKeep = false;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment2 = null;
        if (identity.isNode(item)) {
          if (!chompKeep && item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
          if (item.comment)
            comment2 = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (!chompKeep && ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
          }
        }
        chompKeep = false;
        let str2 = stringify.stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
        if (comment2)
          str2 += stringifyComment.lineComment(str2, itemIndent, commentString(comment2));
        if (chompKeep && comment2)
          chompKeep = false;
        lines.push(blockItemPrefix + str2);
      }
      let str;
      if (lines.length === 0) {
        str = flowChars.start + flowChars.end;
      } else {
        str = lines[0];
        for (let i = 1; i < lines.length; ++i) {
          const line = lines[i];
          str += line ? `
${indent}${line}` : "\n";
        }
      }
      if (comment) {
        str += "\n" + stringifyComment.indentComment(commentString(comment), indent);
        if (onComment)
          onComment();
      } else if (chompKeep && onChompKeep)
        onChompKeep();
      return str;
    }
    function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
      const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
      itemIndent += indentStep;
      const itemCtx = Object.assign({}, ctx, {
        indent: itemIndent,
        inFlow: true,
        type: null
      });
      let reqNewline = false;
      let linesAtValue = 0;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment = null;
        if (identity.isNode(item)) {
          if (item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, false);
          if (item.comment)
            comment = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, false);
            if (ik.comment)
              reqNewline = true;
          }
          const iv = identity.isNode(item.value) ? item.value : null;
          if (iv) {
            if (iv.comment)
              comment = iv.comment;
            if (iv.commentBefore)
              reqNewline = true;
          } else if (item.value == null && ik?.comment) {
            comment = ik.comment;
          }
        }
        if (comment)
          reqNewline = true;
        let str = stringify.stringify(item, itemCtx, () => comment = null);
        reqNewline || (reqNewline = lines.length > linesAtValue || str.includes("\n"));
        if (i < items.length - 1) {
          str += ",";
        } else if (ctx.options.trailingComma) {
          if (ctx.options.lineWidth > 0) {
            reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
          }
          if (reqNewline) {
            str += ",";
          }
        }
        if (comment)
          str += stringifyComment.lineComment(str, itemIndent, commentString(comment));
        lines.push(str);
        linesAtValue = lines.length;
      }
      const { start, end } = flowChars;
      if (lines.length === 0) {
        return start + end;
      } else {
        if (!reqNewline) {
          const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
          reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
        }
        if (reqNewline) {
          let str = start;
          for (const line of lines)
            str += line ? `
${indentStep}${indent}${line}` : "\n";
          return `${str}
${indent}${end}`;
        } else {
          return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
        }
      }
    }
    function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
      if (comment && chompKeep)
        comment = comment.replace(/^\n+/, "");
      if (comment) {
        const ic = stringifyComment.indentComment(commentString(comment), indent);
        lines.push(ic.trimStart());
      }
    }
    exports.stringifyCollection = stringifyCollection;
  }
});

// node_modules/yaml/dist/nodes/YAMLMap.js
var require_YAMLMap = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLMap.js"(exports) {
    "use strict";
    var stringifyCollection = require_stringifyCollection();
    var addPairToJSMap = require_addPairToJSMap();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    function findPair(items, key) {
      const k = identity.isScalar(key) ? key.value : key;
      for (const it of items) {
        if (identity.isPair(it)) {
          if (it.key === key || it.key === k)
            return it;
          if (identity.isScalar(it.key) && it.key.value === k)
            return it;
        }
      }
      return void 0;
    }
    var YAMLMap = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:map";
      }
      constructor(schema) {
        super(identity.MAP, schema);
        this.items = [];
      }
      /**
       * A generic collection parsing method that can be extended
       * to other node classes that inherit from YAMLMap
       */
      static from(schema, obj, ctx) {
        const { keepUndefined, replacer } = ctx;
        const map = new this(schema);
        const add = (key, value) => {
          if (typeof replacer === "function")
            value = replacer.call(obj, key, value);
          else if (Array.isArray(replacer) && !replacer.includes(key))
            return;
          if (value !== void 0 || keepUndefined)
            map.items.push(Pair.createPair(key, value, ctx));
        };
        if (obj instanceof Map) {
          for (const [key, value] of obj)
            add(key, value);
        } else if (obj && typeof obj === "object") {
          for (const key of Object.keys(obj))
            add(key, obj[key]);
        }
        if (typeof schema.sortMapEntries === "function") {
          map.items.sort(schema.sortMapEntries);
        }
        return map;
      }
      /**
       * Adds a value to the collection.
       *
       * @param overwrite - If not set `true`, using a key that is already in the
       *   collection will throw. Otherwise, overwrites the previous value.
       */
      add(pair, overwrite) {
        let _pair;
        if (identity.isPair(pair))
          _pair = pair;
        else if (!pair || typeof pair !== "object" || !("key" in pair)) {
          _pair = new Pair.Pair(pair, pair?.value);
        } else
          _pair = new Pair.Pair(pair.key, pair.value);
        const prev = findPair(this.items, _pair.key);
        const sortEntries = this.schema?.sortMapEntries;
        if (prev) {
          if (!overwrite)
            throw new Error(`Key ${_pair.key} already set`);
          if (identity.isScalar(prev.value) && Scalar.isScalarValue(_pair.value))
            prev.value.value = _pair.value;
          else
            prev.value = _pair.value;
        } else if (sortEntries) {
          const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
          if (i === -1)
            this.items.push(_pair);
          else
            this.items.splice(i, 0, _pair);
        } else {
          this.items.push(_pair);
        }
      }
      delete(key) {
        const it = findPair(this.items, key);
        if (!it)
          return false;
        const del = this.items.splice(this.items.indexOf(it), 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const it = findPair(this.items, key);
        const node = it?.value;
        return (!keepScalar && identity.isScalar(node) ? node.value : node) ?? void 0;
      }
      has(key) {
        return !!findPair(this.items, key);
      }
      set(key, value) {
        this.add(new Pair.Pair(key, value), true);
      }
      /**
       * @param ctx - Conversion context, originally set in Document#toJS()
       * @param {Class} Type - If set, forces the returned collection type
       * @returns Instance of Type, Map, or Object
       */
      toJSON(_, ctx, Type) {
        const map = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const item of this.items)
          addPairToJSMap.addPairToJSMap(ctx, map, item);
        return map;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        for (const item of this.items) {
          if (!identity.isPair(item))
            throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
        }
        if (!ctx.allNullValues && this.hasAllNullValues(false))
          ctx = Object.assign({}, ctx, { allNullValues: true });
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "",
          flowChars: { start: "{", end: "}" },
          itemIndent: ctx.indent || "",
          onChompKeep,
          onComment
        });
      }
    };
    exports.YAMLMap = YAMLMap;
    exports.findPair = findPair;
  }
});

// node_modules/yaml/dist/schema/common/map.js
var require_map = __commonJS({
  "node_modules/yaml/dist/schema/common/map.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLMap = require_YAMLMap();
    var map = {
      collection: "map",
      default: true,
      nodeClass: YAMLMap.YAMLMap,
      tag: "tag:yaml.org,2002:map",
      resolve(map2, onError) {
        if (!identity.isMap(map2))
          onError("Expected a mapping for this tag");
        return map2;
      },
      createNode: (schema, obj, ctx) => YAMLMap.YAMLMap.from(schema, obj, ctx)
    };
    exports.map = map;
  }
});

// node_modules/yaml/dist/nodes/YAMLSeq.js
var require_YAMLSeq = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLSeq.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyCollection = require_stringifyCollection();
    var Collection = require_Collection();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var toJS = require_toJS();
    var YAMLSeq = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:seq";
      }
      constructor(schema) {
        super(identity.SEQ, schema);
        this.items = [];
      }
      add(value) {
        this.items.push(value);
      }
      /**
       * Removes a value from the collection.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       *
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return false;
        const del = this.items.splice(idx, 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return void 0;
        const it = this.items[idx];
        return !keepScalar && identity.isScalar(it) ? it.value : it;
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       */
      has(key) {
        const idx = asItemIndex(key);
        return typeof idx === "number" && idx < this.items.length;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       *
       * If `key` does not contain a representation of an integer, this will throw.
       * It may be wrapped in a `Scalar`.
       */
      set(key, value) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          throw new Error(`Expected a valid index, not ${key}.`);
        const prev = this.items[idx];
        if (identity.isScalar(prev) && Scalar.isScalarValue(value))
          prev.value = value;
        else
          this.items[idx] = value;
      }
      toJSON(_, ctx) {
        const seq = [];
        if (ctx?.onCreate)
          ctx.onCreate(seq);
        let i = 0;
        for (const item of this.items)
          seq.push(toJS.toJS(item, String(i++), ctx));
        return seq;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "- ",
          flowChars: { start: "[", end: "]" },
          itemIndent: (ctx.indent || "") + "  ",
          onChompKeep,
          onComment
        });
      }
      static from(schema, obj, ctx) {
        const { replacer } = ctx;
        const seq = new this(schema);
        if (obj && Symbol.iterator in Object(obj)) {
          let i = 0;
          for (let it of obj) {
            if (typeof replacer === "function") {
              const key = obj instanceof Set ? it : String(i++);
              it = replacer.call(obj, key, it);
            }
            seq.items.push(createNode.createNode(it, void 0, ctx));
          }
        }
        return seq;
      }
    };
    function asItemIndex(key) {
      let idx = identity.isScalar(key) ? key.value : key;
      if (idx && typeof idx === "string")
        idx = Number(idx);
      return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
    }
    exports.YAMLSeq = YAMLSeq;
  }
});

// node_modules/yaml/dist/schema/common/seq.js
var require_seq = __commonJS({
  "node_modules/yaml/dist/schema/common/seq.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLSeq = require_YAMLSeq();
    var seq = {
      collection: "seq",
      default: true,
      nodeClass: YAMLSeq.YAMLSeq,
      tag: "tag:yaml.org,2002:seq",
      resolve(seq2, onError) {
        if (!identity.isSeq(seq2))
          onError("Expected a sequence for this tag");
        return seq2;
      },
      createNode: (schema, obj, ctx) => YAMLSeq.YAMLSeq.from(schema, obj, ctx)
    };
    exports.seq = seq;
  }
});

// node_modules/yaml/dist/schema/common/string.js
var require_string = __commonJS({
  "node_modules/yaml/dist/schema/common/string.js"(exports) {
    "use strict";
    var stringifyString = require_stringifyString();
    var string2 = {
      identify: (value) => typeof value === "string",
      default: true,
      tag: "tag:yaml.org,2002:str",
      resolve: (str) => str,
      stringify(item, ctx, onComment, onChompKeep) {
        ctx = Object.assign({ actualString: true }, ctx);
        return stringifyString.stringifyString(item, ctx, onComment, onChompKeep);
      }
    };
    exports.string = string2;
  }
});

// node_modules/yaml/dist/schema/common/null.js
var require_null = __commonJS({
  "node_modules/yaml/dist/schema/common/null.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var nullTag = {
      identify: (value) => value == null,
      createNode: () => new Scalar.Scalar(null),
      default: true,
      tag: "tag:yaml.org,2002:null",
      test: /^(?:~|[Nn]ull|NULL)?$/,
      resolve: () => new Scalar.Scalar(null),
      stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
    };
    exports.nullTag = nullTag;
  }
});

// node_modules/yaml/dist/schema/core/bool.js
var require_bool = __commonJS({
  "node_modules/yaml/dist/schema/core/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var boolTag = {
      identify: (value) => typeof value === "boolean",
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
      resolve: (str) => new Scalar.Scalar(str[0] === "t" || str[0] === "T"),
      stringify({ source, value }, ctx) {
        if (source && boolTag.test.test(source)) {
          const sv = source[0] === "t" || source[0] === "T";
          if (value === sv)
            return source;
        }
        return value ? ctx.options.trueStr : ctx.options.falseStr;
      }
    };
    exports.boolTag = boolTag;
  }
});

// node_modules/yaml/dist/stringify/stringifyNumber.js
var require_stringifyNumber = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyNumber.js"(exports) {
    "use strict";
    function stringifyNumber({ format, minFractionDigits, tag, value }) {
      if (typeof value === "bigint")
        return String(value);
      const num = typeof value === "number" ? value : Number(value);
      if (!isFinite(num))
        return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
      let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
      if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
        let i = n.indexOf(".");
        if (i < 0) {
          i = n.length;
          n += ".";
        }
        let d = minFractionDigits - (n.length - i - 1);
        while (d-- > 0)
          n += "0";
      }
      return n;
    }
    exports.stringifyNumber = stringifyNumber;
  }
});

// node_modules/yaml/dist/schema/core/float.js
var require_float = __commonJS({
  "node_modules/yaml/dist/schema/core/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str));
        const dot = str.indexOf(".");
        if (dot !== -1 && str[str.length - 1] === "0")
          node.minFractionDigits = str.length - dot - 1;
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/core/int.js
var require_int = __commonJS({
  "node_modules/yaml/dist/schema/core/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value) && value >= 0)
        return prefix + value.toString(radix);
      return stringifyNumber.stringifyNumber(node);
    }
    var intOct = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^0o[0-7]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 8, opt),
      stringify: (node) => intStringify(node, 8, "0o")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^0x[0-9a-fA-F]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/core/schema.js
var require_schema = __commonJS({
  "node_modules/yaml/dist/schema/core/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string2 = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = [
      map.map,
      seq.seq,
      string2.string,
      _null.nullTag,
      bool.boolTag,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/json/schema.js
var require_schema2 = __commonJS({
  "node_modules/yaml/dist/schema/json/schema.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var map = require_map();
    var seq = require_seq();
    function intIdentify(value) {
      return typeof value === "bigint" || Number.isInteger(value);
    }
    var stringifyJSON = ({ value }) => JSON.stringify(value);
    var jsonScalars = [
      {
        identify: (value) => typeof value === "string",
        default: true,
        tag: "tag:yaml.org,2002:str",
        resolve: (str) => str,
        stringify: stringifyJSON
      },
      {
        identify: (value) => value == null,
        createNode: () => new Scalar.Scalar(null),
        default: true,
        tag: "tag:yaml.org,2002:null",
        test: /^null$/,
        resolve: () => null,
        stringify: stringifyJSON
      },
      {
        identify: (value) => typeof value === "boolean",
        default: true,
        tag: "tag:yaml.org,2002:bool",
        test: /^true$|^false$/,
        resolve: (str) => str === "true",
        stringify: stringifyJSON
      },
      {
        identify: intIdentify,
        default: true,
        tag: "tag:yaml.org,2002:int",
        test: /^-?(?:0|[1-9][0-9]*)$/,
        resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
        stringify: ({ value }) => intIdentify(value) ? value.toString() : JSON.stringify(value)
      },
      {
        identify: (value) => typeof value === "number",
        default: true,
        tag: "tag:yaml.org,2002:float",
        test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
        resolve: (str) => parseFloat(str),
        stringify: stringifyJSON
      }
    ];
    var jsonError = {
      default: true,
      tag: "",
      test: /^/,
      resolve(str, onError) {
        onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
        return str;
      }
    };
    var schema = [map.map, seq.seq].concat(jsonScalars, jsonError);
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/binary.js
var require_binary = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/binary.js"(exports) {
    "use strict";
    var node_buffer = __require("buffer");
    var Scalar = require_Scalar();
    var stringifyString = require_stringifyString();
    var binary = {
      identify: (value) => value instanceof Uint8Array,
      // Buffer inherits from Uint8Array
      default: false,
      tag: "tag:yaml.org,2002:binary",
      /**
       * Returns a Buffer in node and an Uint8Array in browsers
       *
       * To use the resulting buffer as an image, you'll want to do something like:
       *
       *   const blob = new Blob([buffer], { type: 'image/jpeg' })
       *   document.querySelector('#photo').src = URL.createObjectURL(blob)
       */
      resolve(src, onError) {
        if (typeof node_buffer.Buffer === "function") {
          return node_buffer.Buffer.from(src, "base64");
        } else if (typeof atob === "function") {
          const str = atob(src.replace(/[\n\r]/g, ""));
          const buffer2 = new Uint8Array(str.length);
          for (let i = 0; i < str.length; ++i)
            buffer2[i] = str.charCodeAt(i);
          return buffer2;
        } else {
          onError("This environment does not support reading binary tags; either Buffer or atob is required");
          return src;
        }
      },
      stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
        if (!value)
          return "";
        const buf = value;
        let str;
        if (typeof node_buffer.Buffer === "function") {
          str = buf instanceof node_buffer.Buffer ? buf.toString("base64") : node_buffer.Buffer.from(buf.buffer).toString("base64");
        } else if (typeof btoa === "function") {
          let s = "";
          for (let i = 0; i < buf.length; ++i)
            s += String.fromCharCode(buf[i]);
          str = btoa(s);
        } else {
          throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
        }
        type ?? (type = Scalar.Scalar.BLOCK_LITERAL);
        if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
          const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
          const n = Math.ceil(str.length / lineWidth);
          const lines = new Array(n);
          for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
            lines[i] = str.substr(o, lineWidth);
          }
          str = lines.join(type === Scalar.Scalar.BLOCK_LITERAL ? "\n" : " ");
        }
        return stringifyString.stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
      }
    };
    exports.binary = binary;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/pairs.js
var require_pairs = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/pairs.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLSeq = require_YAMLSeq();
    function resolvePairs(seq, onError) {
      if (identity.isSeq(seq)) {
        for (let i = 0; i < seq.items.length; ++i) {
          let item = seq.items[i];
          if (identity.isPair(item))
            continue;
          else if (identity.isMap(item)) {
            if (item.items.length > 1)
              onError("Each pair must have its own sequence indicator");
            const pair = item.items[0] || new Pair.Pair(new Scalar.Scalar(null));
            if (item.commentBefore)
              pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
            if (item.comment) {
              const cn = pair.value ?? pair.key;
              cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
            }
            item = pair;
          }
          seq.items[i] = identity.isPair(item) ? item : new Pair.Pair(item);
        }
      } else
        onError("Expected a sequence for this tag");
      return seq;
    }
    function createPairs(schema, iterable, ctx) {
      const { replacer } = ctx;
      const pairs2 = new YAMLSeq.YAMLSeq(schema);
      pairs2.tag = "tag:yaml.org,2002:pairs";
      let i = 0;
      if (iterable && Symbol.iterator in Object(iterable))
        for (let it of iterable) {
          if (typeof replacer === "function")
            it = replacer.call(iterable, String(i++), it);
          let key, value;
          if (Array.isArray(it)) {
            if (it.length === 2) {
              key = it[0];
              value = it[1];
            } else
              throw new TypeError(`Expected [key, value] tuple: ${it}`);
          } else if (it && it instanceof Object) {
            const keys = Object.keys(it);
            if (keys.length === 1) {
              key = keys[0];
              value = it[key];
            } else {
              throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
            }
          } else {
            key = it;
          }
          pairs2.items.push(Pair.createPair(key, value, ctx));
        }
      return pairs2;
    }
    var pairs = {
      collection: "seq",
      default: false,
      tag: "tag:yaml.org,2002:pairs",
      resolve: resolvePairs,
      createNode: createPairs
    };
    exports.createPairs = createPairs;
    exports.pairs = pairs;
    exports.resolvePairs = resolvePairs;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/omap.js
var require_omap = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/omap.js"(exports) {
    "use strict";
    var identity = require_identity();
    var toJS = require_toJS();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var pairs = require_pairs();
    var YAMLOMap = class _YAMLOMap extends YAMLSeq.YAMLSeq {
      constructor() {
        super();
        this.add = YAMLMap.YAMLMap.prototype.add.bind(this);
        this.delete = YAMLMap.YAMLMap.prototype.delete.bind(this);
        this.get = YAMLMap.YAMLMap.prototype.get.bind(this);
        this.has = YAMLMap.YAMLMap.prototype.has.bind(this);
        this.set = YAMLMap.YAMLMap.prototype.set.bind(this);
        this.tag = _YAMLOMap.tag;
      }
      /**
       * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
       * but TypeScript won't allow widening the signature of a child method.
       */
      toJSON(_, ctx) {
        if (!ctx)
          return super.toJSON(_);
        const map = /* @__PURE__ */ new Map();
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const pair of this.items) {
          let key, value;
          if (identity.isPair(pair)) {
            key = toJS.toJS(pair.key, "", ctx);
            value = toJS.toJS(pair.value, key, ctx);
          } else {
            key = toJS.toJS(pair, "", ctx);
          }
          if (map.has(key))
            throw new Error("Ordered maps must not include duplicate keys");
          map.set(key, value);
        }
        return map;
      }
      static from(schema, iterable, ctx) {
        const pairs$1 = pairs.createPairs(schema, iterable, ctx);
        const omap2 = new this();
        omap2.items = pairs$1.items;
        return omap2;
      }
    };
    YAMLOMap.tag = "tag:yaml.org,2002:omap";
    var omap = {
      collection: "seq",
      identify: (value) => value instanceof Map,
      nodeClass: YAMLOMap,
      default: false,
      tag: "tag:yaml.org,2002:omap",
      resolve(seq, onError) {
        const pairs$1 = pairs.resolvePairs(seq, onError);
        const seenKeys = [];
        for (const { key } of pairs$1.items) {
          if (identity.isScalar(key)) {
            if (seenKeys.includes(key.value)) {
              onError(`Ordered maps must not include duplicate keys: ${key.value}`);
            } else {
              seenKeys.push(key.value);
            }
          }
        }
        return Object.assign(new YAMLOMap(), pairs$1);
      },
      createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
    };
    exports.YAMLOMap = YAMLOMap;
    exports.omap = omap;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/bool.js
var require_bool2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function boolStringify({ value, source }, ctx) {
      const boolObj = value ? trueTag : falseTag;
      if (source && boolObj.test.test(source))
        return source;
      return value ? ctx.options.trueStr : ctx.options.falseStr;
    }
    var trueTag = {
      identify: (value) => value === true,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
      resolve: () => new Scalar.Scalar(true),
      stringify: boolStringify
    };
    var falseTag = {
      identify: (value) => value === false,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
      resolve: () => new Scalar.Scalar(false),
      stringify: boolStringify
    };
    exports.falseTag = falseTag;
    exports.trueTag = trueTag;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/float.js
var require_float2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str.replace(/_/g, "")),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str.replace(/_/g, "")));
        const dot = str.indexOf(".");
        if (dot !== -1) {
          const f = str.substring(dot + 1).replace(/_/g, "");
          if (f[f.length - 1] === "0")
            node.minFractionDigits = f.length;
        }
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/int.js
var require_int2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    function intResolve(str, offset, radix, { intAsBigInt }) {
      const sign = str[0];
      if (sign === "-" || sign === "+")
        offset += 1;
      str = str.substring(offset).replace(/_/g, "");
      if (intAsBigInt) {
        switch (radix) {
          case 2:
            str = `0b${str}`;
            break;
          case 8:
            str = `0o${str}`;
            break;
          case 16:
            str = `0x${str}`;
            break;
        }
        const n2 = BigInt(str);
        return sign === "-" ? BigInt(-1) * n2 : n2;
      }
      const n = parseInt(str, radix);
      return sign === "-" ? -1 * n : n;
    }
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value)) {
        const str = value.toString(radix);
        return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
      }
      return stringifyNumber.stringifyNumber(node);
    }
    var intBin = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "BIN",
      test: /^[-+]?0b[0-1_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 2, opt),
      stringify: (node) => intStringify(node, 2, "0b")
    };
    var intOct = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^[-+]?0[0-7_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 1, 8, opt),
      stringify: (node) => intStringify(node, 8, "0")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9][0-9_]*$/,
      resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^[-+]?0x[0-9a-fA-F_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intBin = intBin;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/set.js
var require_set = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/set.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSet = class _YAMLSet extends YAMLMap.YAMLMap {
      constructor(schema) {
        super(schema);
        this.tag = _YAMLSet.tag;
      }
      add(key) {
        let pair;
        if (identity.isPair(key))
          pair = key;
        else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
          pair = new Pair.Pair(key.key, null);
        else
          pair = new Pair.Pair(key, null);
        const prev = YAMLMap.findPair(this.items, pair.key);
        if (!prev)
          this.items.push(pair);
      }
      /**
       * If `keepPair` is `true`, returns the Pair matching `key`.
       * Otherwise, returns the value of that Pair's key.
       */
      get(key, keepPair) {
        const pair = YAMLMap.findPair(this.items, key);
        return !keepPair && identity.isPair(pair) ? identity.isScalar(pair.key) ? pair.key.value : pair.key : pair;
      }
      set(key, value) {
        if (typeof value !== "boolean")
          throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
        const prev = YAMLMap.findPair(this.items, key);
        if (prev && !value) {
          this.items.splice(this.items.indexOf(prev), 1);
        } else if (!prev && value) {
          this.items.push(new Pair.Pair(key));
        }
      }
      toJSON(_, ctx) {
        return super.toJSON(_, ctx, Set);
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        if (this.hasAllNullValues(true))
          return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
        else
          throw new Error("Set items must all have null values");
      }
      static from(schema, iterable, ctx) {
        const { replacer } = ctx;
        const set2 = new this(schema);
        if (iterable && Symbol.iterator in Object(iterable))
          for (let value of iterable) {
            if (typeof replacer === "function")
              value = replacer.call(iterable, value, value);
            set2.items.push(Pair.createPair(value, null, ctx));
          }
        return set2;
      }
    };
    YAMLSet.tag = "tag:yaml.org,2002:set";
    var set = {
      collection: "map",
      identify: (value) => value instanceof Set,
      nodeClass: YAMLSet,
      default: false,
      tag: "tag:yaml.org,2002:set",
      createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
      resolve(map, onError) {
        if (identity.isMap(map)) {
          if (map.hasAllNullValues(true))
            return Object.assign(new YAMLSet(), map);
          else
            onError("Set items must all have null values");
        } else
          onError("Expected a mapping for this tag");
        return map;
      }
    };
    exports.YAMLSet = YAMLSet;
    exports.set = set;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/timestamp.js
var require_timestamp = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/timestamp.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    function parseSexagesimal(str, asBigInt) {
      const sign = str[0];
      const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
      const num = (n) => asBigInt ? BigInt(n) : Number(n);
      const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num(60) + num(p), num(0));
      return sign === "-" ? num(-1) * res : res;
    }
    function stringifySexagesimal(node) {
      let { value } = node;
      let num = (n) => n;
      if (typeof value === "bigint")
        num = (n) => BigInt(n);
      else if (isNaN(value) || !isFinite(value))
        return stringifyNumber.stringifyNumber(node);
      let sign = "";
      if (value < 0) {
        sign = "-";
        value *= num(-1);
      }
      const _60 = num(60);
      const parts = [value % _60];
      if (value < 60) {
        parts.unshift(0);
      } else {
        value = (value - parts[0]) / _60;
        parts.unshift(value % _60);
        if (value >= 60) {
          value = (value - parts[0]) / _60;
          parts.unshift(value);
        }
      }
      return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
    }
    var intTime = {
      identify: (value) => typeof value === "bigint" || Number.isInteger(value),
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
      resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
      stringify: stringifySexagesimal
    };
    var floatTime = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
      resolve: (str) => parseSexagesimal(str, false),
      stringify: stringifySexagesimal
    };
    var timestamp = {
      identify: (value) => value instanceof Date,
      default: true,
      tag: "tag:yaml.org,2002:timestamp",
      // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
      // may be omitted altogether, resulting in a date format. In such a case, the time part is
      // assumed to be 00:00:00Z (start of day, UTC).
      test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
      resolve(str) {
        const match = str.match(timestamp.test);
        if (!match)
          throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
        const [, year, month, day, hour, minute, second] = match.map(Number);
        const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
        let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
        const tz = match[8];
        if (tz && tz !== "Z") {
          let d = parseSexagesimal(tz, false);
          if (Math.abs(d) < 30)
            d *= 60;
          date -= 6e4 * d;
        }
        return new Date(date);
      },
      stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
    };
    exports.floatTime = floatTime;
    exports.intTime = intTime;
    exports.timestamp = timestamp;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/schema.js
var require_schema3 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string2 = require_string();
    var binary = require_binary();
    var bool = require_bool2();
    var float = require_float2();
    var int = require_int2();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var set = require_set();
    var timestamp = require_timestamp();
    var schema = [
      map.map,
      seq.seq,
      string2.string,
      _null.nullTag,
      bool.trueTag,
      bool.falseTag,
      int.intBin,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float,
      binary.binary,
      merge.merge,
      omap.omap,
      pairs.pairs,
      set.set,
      timestamp.intTime,
      timestamp.floatTime,
      timestamp.timestamp
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/tags.js
var require_tags = __commonJS({
  "node_modules/yaml/dist/schema/tags.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string2 = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = require_schema();
    var schema$1 = require_schema2();
    var binary = require_binary();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var schema$2 = require_schema3();
    var set = require_set();
    var timestamp = require_timestamp();
    var schemas = /* @__PURE__ */ new Map([
      ["core", schema.schema],
      ["failsafe", [map.map, seq.seq, string2.string]],
      ["json", schema$1.schema],
      ["yaml11", schema$2.schema],
      ["yaml-1.1", schema$2.schema]
    ]);
    var tagsByName = {
      binary: binary.binary,
      bool: bool.boolTag,
      float: float.float,
      floatExp: float.floatExp,
      floatNaN: float.floatNaN,
      floatTime: timestamp.floatTime,
      int: int.int,
      intHex: int.intHex,
      intOct: int.intOct,
      intTime: timestamp.intTime,
      map: map.map,
      merge: merge.merge,
      null: _null.nullTag,
      omap: omap.omap,
      pairs: pairs.pairs,
      seq: seq.seq,
      set: set.set,
      timestamp: timestamp.timestamp
    };
    var coreKnownTags = {
      "tag:yaml.org,2002:binary": binary.binary,
      "tag:yaml.org,2002:merge": merge.merge,
      "tag:yaml.org,2002:omap": omap.omap,
      "tag:yaml.org,2002:pairs": pairs.pairs,
      "tag:yaml.org,2002:set": set.set,
      "tag:yaml.org,2002:timestamp": timestamp.timestamp
    };
    function getTags(customTags, schemaName, addMergeTag) {
      const schemaTags = schemas.get(schemaName);
      if (schemaTags && !customTags) {
        return addMergeTag && !schemaTags.includes(merge.merge) ? schemaTags.concat(merge.merge) : schemaTags.slice();
      }
      let tags = schemaTags;
      if (!tags) {
        if (Array.isArray(customTags))
          tags = [];
        else {
          const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
        }
      }
      if (Array.isArray(customTags)) {
        for (const tag of customTags)
          tags = tags.concat(tag);
      } else if (typeof customTags === "function") {
        tags = customTags(tags.slice());
      }
      if (addMergeTag)
        tags = tags.concat(merge.merge);
      return tags.reduce((tags2, tag) => {
        const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
        if (!tagObj) {
          const tagName = JSON.stringify(tag);
          const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
        }
        if (!tags2.includes(tagObj))
          tags2.push(tagObj);
        return tags2;
      }, []);
    }
    exports.coreKnownTags = coreKnownTags;
    exports.getTags = getTags;
  }
});

// node_modules/yaml/dist/schema/Schema.js
var require_Schema = __commonJS({
  "node_modules/yaml/dist/schema/Schema.js"(exports) {
    "use strict";
    var identity = require_identity();
    var map = require_map();
    var seq = require_seq();
    var string2 = require_string();
    var tags = require_tags();
    var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
    var Schema = class _Schema {
      constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
        this.compat = Array.isArray(compat) ? tags.getTags(compat, "compat") : compat ? tags.getTags(null, compat) : null;
        this.name = typeof schema === "string" && schema || "core";
        this.knownTags = resolveKnownTags ? tags.coreKnownTags : {};
        this.tags = tags.getTags(customTags, this.name, merge);
        this.toStringOptions = toStringDefaults ?? null;
        Object.defineProperty(this, identity.MAP, { value: map.map });
        Object.defineProperty(this, identity.SCALAR, { value: string2.string });
        Object.defineProperty(this, identity.SEQ, { value: seq.seq });
        this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
      }
      clone() {
        const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
        copy.tags = this.tags.slice();
        return copy;
      }
    };
    exports.Schema = Schema;
  }
});

// node_modules/yaml/dist/stringify/stringifyDocument.js
var require_stringifyDocument = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyDocument.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyDocument(doc, options) {
      const lines = [];
      let hasDirectives = options.directives === true;
      if (options.directives !== false && doc.directives) {
        const dir = doc.directives.toString(doc);
        if (dir) {
          lines.push(dir);
          hasDirectives = true;
        } else if (doc.directives.docStart)
          hasDirectives = true;
      }
      if (hasDirectives)
        lines.push("---");
      const ctx = stringify.createStringifyContext(doc, options);
      const { commentString } = ctx.options;
      if (doc.commentBefore) {
        if (lines.length !== 1)
          lines.unshift("");
        const cs = commentString(doc.commentBefore);
        lines.unshift(stringifyComment.indentComment(cs, ""));
      }
      let chompKeep = false;
      let contentComment = null;
      if (doc.contents) {
        if (identity.isNode(doc.contents)) {
          if (doc.contents.spaceBefore && hasDirectives)
            lines.push("");
          if (doc.contents.commentBefore) {
            const cs = commentString(doc.contents.commentBefore);
            lines.push(stringifyComment.indentComment(cs, ""));
          }
          ctx.forceBlockIndent = !!doc.comment;
          contentComment = doc.contents.comment;
        }
        const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
        let body = stringify.stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
        if (contentComment)
          body += stringifyComment.lineComment(body, "", commentString(contentComment));
        if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
          lines[lines.length - 1] = `--- ${body}`;
        } else
          lines.push(body);
      } else {
        lines.push(stringify.stringify(doc.contents, ctx));
      }
      if (doc.directives?.docEnd) {
        if (doc.comment) {
          const cs = commentString(doc.comment);
          if (cs.includes("\n")) {
            lines.push("...");
            lines.push(stringifyComment.indentComment(cs, ""));
          } else {
            lines.push(`... ${cs}`);
          }
        } else {
          lines.push("...");
        }
      } else {
        let dc = doc.comment;
        if (dc && chompKeep)
          dc = dc.replace(/^\n+/, "");
        if (dc) {
          if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
            lines.push("");
          lines.push(stringifyComment.indentComment(commentString(dc), ""));
        }
      }
      return lines.join("\n") + "\n";
    }
    exports.stringifyDocument = stringifyDocument;
  }
});

// node_modules/yaml/dist/doc/Document.js
var require_Document = __commonJS({
  "node_modules/yaml/dist/doc/Document.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var toJS = require_toJS();
    var Schema = require_Schema();
    var stringifyDocument = require_stringifyDocument();
    var anchors = require_anchors();
    var applyReviver = require_applyReviver();
    var createNode = require_createNode();
    var directives = require_directives();
    var Document = class _Document {
      constructor(value, replacer, options) {
        this.commentBefore = null;
        this.comment = null;
        this.errors = [];
        this.warnings = [];
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.DOC });
        let _replacer = null;
        if (typeof replacer === "function" || Array.isArray(replacer)) {
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const opt = Object.assign({
          intAsBigInt: false,
          keepSourceTokens: false,
          logLevel: "warn",
          prettyErrors: true,
          strict: true,
          stringKeys: false,
          uniqueKeys: true,
          version: "1.2"
        }, options);
        this.options = opt;
        let { version } = opt;
        if (options?._directives) {
          this.directives = options._directives.atDocument();
          if (this.directives.yaml.explicit)
            version = this.directives.yaml.version;
        } else
          this.directives = new directives.Directives({ version });
        this.setSchema(version, options);
        this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
      }
      /**
       * Create a deep copy of this Document and its contents.
       *
       * Custom Node values that inherit from `Object` still refer to their original instances.
       */
      clone() {
        const copy = Object.create(_Document.prototype, {
          [identity.NODE_TYPE]: { value: identity.DOC }
        });
        copy.commentBefore = this.commentBefore;
        copy.comment = this.comment;
        copy.errors = this.errors.slice();
        copy.warnings = this.warnings.slice();
        copy.options = Object.assign({}, this.options);
        if (this.directives)
          copy.directives = this.directives.clone();
        copy.schema = this.schema.clone();
        copy.contents = identity.isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** Adds a value to the document. */
      add(value) {
        if (assertCollection(this.contents))
          this.contents.add(value);
      }
      /** Adds a value to the document. */
      addIn(path10, value) {
        if (assertCollection(this.contents))
          this.contents.addIn(path10, value);
      }
      /**
       * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
       *
       * If `node` already has an anchor, `name` is ignored.
       * Otherwise, the `node.anchor` value will be set to `name`,
       * or if an anchor with that name is already present in the document,
       * `name` will be used as a prefix for a new unique anchor.
       * If `name` is undefined, the generated anchor will use 'a' as a prefix.
       */
      createAlias(node, name) {
        if (!node.anchor) {
          const prev = anchors.anchorNames(this);
          node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          !name || prev.has(name) ? anchors.findNewAnchor(name || "a", prev) : name;
        }
        return new Alias.Alias(node.anchor);
      }
      createNode(value, replacer, options) {
        let _replacer = void 0;
        if (typeof replacer === "function") {
          value = replacer.call({ "": value }, "", value);
          _replacer = replacer;
        } else if (Array.isArray(replacer)) {
          const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
          const asStr = replacer.filter(keyToStr).map(String);
          if (asStr.length > 0)
            replacer = replacer.concat(asStr);
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
        const { onAnchor, setAnchors, sourceObjects } = anchors.createNodeAnchors(
          this,
          // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          anchorPrefix || "a"
        );
        const ctx = {
          aliasDuplicateObjects: aliasDuplicateObjects ?? true,
          keepUndefined: keepUndefined ?? false,
          onAnchor,
          onTagObj,
          replacer: _replacer,
          schema: this.schema,
          sourceObjects
        };
        const node = createNode.createNode(value, tag, ctx);
        if (flow && identity.isCollection(node))
          node.flow = true;
        setAnchors();
        return node;
      }
      /**
       * Convert a key and a value into a `Pair` using the current schema,
       * recursively wrapping all values as `Scalar` or `Collection` nodes.
       */
      createPair(key, value, options = {}) {
        const k = this.createNode(key, null, options);
        const v = this.createNode(value, null, options);
        return new Pair.Pair(k, v);
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        return assertCollection(this.contents) ? this.contents.delete(key) : false;
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path10) {
        if (Collection.isEmptyPath(path10)) {
          if (this.contents == null)
            return false;
          this.contents = null;
          return true;
        }
        return assertCollection(this.contents) ? this.contents.deleteIn(path10) : false;
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      get(key, keepScalar) {
        return identity.isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
      }
      /**
       * Returns item at `path`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path10, keepScalar) {
        if (Collection.isEmptyPath(path10))
          return !keepScalar && identity.isScalar(this.contents) ? this.contents.value : this.contents;
        return identity.isCollection(this.contents) ? this.contents.getIn(path10, keepScalar) : void 0;
      }
      /**
       * Checks if the document includes a value with the key `key`.
       */
      has(key) {
        return identity.isCollection(this.contents) ? this.contents.has(key) : false;
      }
      /**
       * Checks if the document includes a value at `path`.
       */
      hasIn(path10) {
        if (Collection.isEmptyPath(path10))
          return this.contents !== void 0;
        return identity.isCollection(this.contents) ? this.contents.hasIn(path10) : false;
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      set(key, value) {
        if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, [key], value);
        } else if (assertCollection(this.contents)) {
          this.contents.set(key, value);
        }
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path10, value) {
        if (Collection.isEmptyPath(path10)) {
          this.contents = value;
        } else if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, Array.from(path10), value);
        } else if (assertCollection(this.contents)) {
          this.contents.setIn(path10, value);
        }
      }
      /**
       * Change the YAML version and schema used by the document.
       * A `null` version disables support for directives, explicit tags, anchors, and aliases.
       * It also requires the `schema` option to be given as a `Schema` instance value.
       *
       * Overrides all previously set schema options.
       */
      setSchema(version, options = {}) {
        if (typeof version === "number")
          version = String(version);
        let opt;
        switch (version) {
          case "1.1":
            if (this.directives)
              this.directives.yaml.version = "1.1";
            else
              this.directives = new directives.Directives({ version: "1.1" });
            opt = { resolveKnownTags: false, schema: "yaml-1.1" };
            break;
          case "1.2":
          case "next":
            if (this.directives)
              this.directives.yaml.version = version;
            else
              this.directives = new directives.Directives({ version });
            opt = { resolveKnownTags: true, schema: "core" };
            break;
          case null:
            if (this.directives)
              delete this.directives;
            opt = null;
            break;
          default: {
            const sv = JSON.stringify(version);
            throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
          }
        }
        if (options.schema instanceof Object)
          this.schema = options.schema;
        else if (opt)
          this.schema = new Schema.Schema(Object.assign(opt, options));
        else
          throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
      }
      // json & jsonArg are only used from toJSON()
      toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc: this,
          keep: !json,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this.contents, jsonArg ?? "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
      /**
       * A JSON representation of the document `contents`.
       *
       * @param jsonArg Used by `JSON.stringify` to indicate the array index or
       *   property name.
       */
      toJSON(jsonArg, onAnchor) {
        return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
      }
      /** A YAML representation of the document. */
      toString(options = {}) {
        if (this.errors.length > 0)
          throw new Error("Document with errors cannot be stringified");
        if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
          const s = JSON.stringify(options.indent);
          throw new Error(`"indent" option must be a positive integer, not ${s}`);
        }
        return stringifyDocument.stringifyDocument(this, options);
      }
    };
    function assertCollection(contents) {
      if (identity.isCollection(contents))
        return true;
      throw new Error("Expected a YAML collection as document contents");
    }
    exports.Document = Document;
  }
});

// node_modules/yaml/dist/errors.js
var require_errors = __commonJS({
  "node_modules/yaml/dist/errors.js"(exports) {
    "use strict";
    var YAMLError = class extends Error {
      constructor(name, pos, code, message) {
        super();
        this.name = name;
        this.code = code;
        this.message = message;
        this.pos = pos;
      }
    };
    var YAMLParseError = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLParseError", pos, code, message);
      }
    };
    var YAMLWarning = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLWarning", pos, code, message);
      }
    };
    var prettifyError = (src, lc) => (error) => {
      if (error.pos[0] === -1)
        return;
      error.linePos = error.pos.map((pos) => lc.linePos(pos));
      const { line, col } = error.linePos[0];
      error.message += ` at line ${line}, column ${col}`;
      let ci = col - 1;
      let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
      if (ci >= 60 && lineStr.length > 80) {
        const trimStart = Math.min(ci - 39, lineStr.length - 79);
        lineStr = "\u2026" + lineStr.substring(trimStart);
        ci -= trimStart - 1;
      }
      if (lineStr.length > 80)
        lineStr = lineStr.substring(0, 79) + "\u2026";
      if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
        let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
        if (prev.length > 80)
          prev = prev.substring(0, 79) + "\u2026\n";
        lineStr = prev + lineStr;
      }
      if (/[^ ]/.test(lineStr)) {
        let count = 1;
        const end = error.linePos[1];
        if (end?.line === line && end.col > col) {
          count = Math.max(1, Math.min(end.col - col, 80 - ci));
        }
        const pointer = " ".repeat(ci) + "^".repeat(count);
        error.message += `:

${lineStr}
${pointer}
`;
      }
    };
    exports.YAMLError = YAMLError;
    exports.YAMLParseError = YAMLParseError;
    exports.YAMLWarning = YAMLWarning;
    exports.prettifyError = prettifyError;
  }
});

// node_modules/yaml/dist/compose/resolve-props.js
var require_resolve_props = __commonJS({
  "node_modules/yaml/dist/compose/resolve-props.js"(exports) {
    "use strict";
    function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
      let spaceBefore = false;
      let atNewline = startOnNewline;
      let hasSpace = startOnNewline;
      let comment = "";
      let commentSep = "";
      let hasNewline = false;
      let reqSpace = false;
      let tab = null;
      let anchor = null;
      let tag = null;
      let newlineAfterProp = null;
      let comma = null;
      let found = null;
      let start = null;
      for (const token of tokens) {
        if (reqSpace) {
          if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
            onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
          reqSpace = false;
        }
        if (tab) {
          if (atNewline && token.type !== "comment" && token.type !== "newline") {
            onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
          }
          tab = null;
        }
        switch (token.type) {
          case "space":
            if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) {
              tab = token;
            }
            hasSpace = true;
            break;
          case "comment": {
            if (!hasSpace)
              onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
            const cb = token.source.substring(1) || " ";
            if (!comment)
              comment = cb;
            else
              comment += commentSep + cb;
            commentSep = "";
            atNewline = false;
            break;
          }
          case "newline":
            if (atNewline) {
              if (comment)
                comment += token.source;
              else if (!found || indicator !== "seq-item-ind")
                spaceBefore = true;
            } else
              commentSep += token.source;
            atNewline = true;
            hasNewline = true;
            if (anchor || tag)
              newlineAfterProp = token;
            hasSpace = true;
            break;
          case "anchor":
            if (anchor)
              onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
            if (token.source.endsWith(":"))
              onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
            anchor = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          case "tag": {
            if (tag)
              onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
            tag = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          }
          case indicator:
            if (anchor || tag)
              onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
            if (found)
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
            found = token;
            atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
            hasSpace = false;
            break;
          case "comma":
            if (flow) {
              if (comma)
                onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
              comma = token;
              atNewline = false;
              hasSpace = false;
              break;
            }
          // else fallthrough
          default:
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
            atNewline = false;
            hasSpace = false;
        }
      }
      const last = tokens[tokens.length - 1];
      const end = last ? last.offset + last.source.length : offset;
      if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
        onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      }
      if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      return {
        comma,
        found,
        spaceBefore,
        comment,
        hasNewline,
        anchor,
        tag,
        newlineAfterProp,
        end,
        start: start ?? end
      };
    }
    exports.resolveProps = resolveProps;
  }
});

// node_modules/yaml/dist/compose/util-contains-newline.js
var require_util_contains_newline = __commonJS({
  "node_modules/yaml/dist/compose/util-contains-newline.js"(exports) {
    "use strict";
    function containsNewline(key) {
      if (!key)
        return null;
      switch (key.type) {
        case "alias":
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          if (key.source.includes("\n"))
            return true;
          if (key.end) {
            for (const st of key.end)
              if (st.type === "newline")
                return true;
          }
          return false;
        case "flow-collection":
          for (const it of key.items) {
            for (const st of it.start)
              if (st.type === "newline")
                return true;
            if (it.sep) {
              for (const st of it.sep)
                if (st.type === "newline")
                  return true;
            }
            if (containsNewline(it.key) || containsNewline(it.value))
              return true;
          }
          return false;
        default:
          return true;
      }
    }
    exports.containsNewline = containsNewline;
  }
});

// node_modules/yaml/dist/compose/util-flow-indent-check.js
var require_util_flow_indent_check = __commonJS({
  "node_modules/yaml/dist/compose/util-flow-indent-check.js"(exports) {
    "use strict";
    var utilContainsNewline = require_util_contains_newline();
    function flowIndentCheck(indent, fc, onError) {
      if (fc?.type === "flow-collection") {
        const end = fc.end[0];
        if (end.indent === indent && (end.source === "]" || end.source === "}") && utilContainsNewline.containsNewline(fc)) {
          const msg = "Flow end indicator should be more indented than parent";
          onError(end, "BAD_INDENT", msg, true);
        }
      }
    }
    exports.flowIndentCheck = flowIndentCheck;
  }
});

// node_modules/yaml/dist/compose/util-map-includes.js
var require_util_map_includes = __commonJS({
  "node_modules/yaml/dist/compose/util-map-includes.js"(exports) {
    "use strict";
    var identity = require_identity();
    function mapIncludes(ctx, items, search) {
      const { uniqueKeys } = ctx.options;
      if (uniqueKeys === false)
        return false;
      const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || identity.isScalar(a) && identity.isScalar(b) && a.value === b.value;
      return items.some((pair) => isEqual(pair.key, search));
    }
    exports.mapIncludes = mapIncludes;
  }
});

// node_modules/yaml/dist/compose/resolve-block-map.js
var require_resolve_block_map = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-map.js"(exports) {
    "use strict";
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    var utilMapIncludes = require_util_map_includes();
    var startColMsg = "All mapping items must start at the same column";
    function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLMap.YAMLMap;
      const map = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      let offset = bm.offset;
      let commentEnd = null;
      for (const collItem of bm.items) {
        const { start, key, sep, value } = collItem;
        const keyProps = resolveProps.resolveProps(start, {
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: bm.indent,
          startOnNewline: true
        });
        const implicitKey = !keyProps.found;
        if (implicitKey) {
          if (key) {
            if (key.type === "block-seq")
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
            else if ("indent" in key && key.indent !== bm.indent)
              onError(offset, "BAD_INDENT", startColMsg);
          }
          if (!keyProps.anchor && !keyProps.tag && !sep) {
            commentEnd = keyProps.end;
            if (keyProps.comment) {
              if (map.comment)
                map.comment += "\n" + keyProps.comment;
              else
                map.comment = keyProps.comment;
            }
            continue;
          }
          if (keyProps.newlineAfterProp || utilContainsNewline.containsNewline(key)) {
            onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
          }
        } else if (keyProps.found?.indent !== bm.indent) {
          onError(offset, "BAD_INDENT", startColMsg);
        }
        ctx.atKey = true;
        const keyStart = keyProps.end;
        const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bm.indent, key, onError);
        ctx.atKey = false;
        if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        const valueProps = resolveProps.resolveProps(sep ?? [], {
          indicator: "map-value-ind",
          next: value,
          offset: keyNode.range[2],
          onError,
          parentIndent: bm.indent,
          startOnNewline: !key || key.type === "block-scalar"
        });
        offset = valueProps.end;
        if (valueProps.found) {
          if (implicitKey) {
            if (value?.type === "block-map" && !valueProps.hasNewline)
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
            if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
              onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep, null, valueProps, onError);
          if (ctx.schema.compat)
            utilFlowIndentCheck.flowIndentCheck(bm.indent, value, onError);
          offset = valueNode.range[2];
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        } else {
          if (implicitKey)
            onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
          if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        }
      }
      if (commentEnd && commentEnd < offset)
        onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
      map.range = [bm.offset, offset, commentEnd ?? offset];
      return map;
    }
    exports.resolveBlockMap = resolveBlockMap;
  }
});

// node_modules/yaml/dist/compose/resolve-block-seq.js
var require_resolve_block_seq = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-seq.js"(exports) {
    "use strict";
    var YAMLSeq = require_YAMLSeq();
    var resolveProps = require_resolve_props();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLSeq.YAMLSeq;
      const seq = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = bs.offset;
      let commentEnd = null;
      for (const { start, value } of bs.items) {
        const props = resolveProps.resolveProps(start, {
          indicator: "seq-item-ind",
          next: value,
          offset,
          onError,
          parentIndent: bs.indent,
          startOnNewline: true
        });
        if (!props.found) {
          if (props.anchor || props.tag || value) {
            if (value?.type === "block-seq")
              onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
            else
              onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
          } else {
            commentEnd = props.end;
            if (props.comment)
              seq.comment = props.comment;
            continue;
          }
        }
        const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bs.indent, value, onError);
        offset = node.range[2];
        seq.items.push(node);
      }
      seq.range = [bs.offset, offset, commentEnd ?? offset];
      return seq;
    }
    exports.resolveBlockSeq = resolveBlockSeq;
  }
});

// node_modules/yaml/dist/compose/resolve-end.js
var require_resolve_end = __commonJS({
  "node_modules/yaml/dist/compose/resolve-end.js"(exports) {
    "use strict";
    function resolveEnd(end, offset, reqSpace, onError) {
      let comment = "";
      if (end) {
        let hasSpace = false;
        let sep = "";
        for (const token of end) {
          const { source, type } = token;
          switch (type) {
            case "space":
              hasSpace = true;
              break;
            case "comment": {
              if (reqSpace && !hasSpace)
                onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
              const cb = source.substring(1) || " ";
              if (!comment)
                comment = cb;
              else
                comment += sep + cb;
              sep = "";
              break;
            }
            case "newline":
              if (comment)
                sep += source;
              hasSpace = true;
              break;
            default:
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
          }
          offset += source.length;
        }
      }
      return { comment, offset };
    }
    exports.resolveEnd = resolveEnd;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-collection.js
var require_resolve_flow_collection = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilMapIncludes = require_util_map_includes();
    var blockMsg = "Block collections are not allowed within flow collections";
    var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
    function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
      const isMap = fc.start.source === "{";
      const fcName = isMap ? "flow map" : "flow sequence";
      const NodeClass = tag?.nodeClass ?? (isMap ? YAMLMap.YAMLMap : YAMLSeq.YAMLSeq);
      const coll = new NodeClass(ctx.schema);
      coll.flow = true;
      const atRoot = ctx.atRoot;
      if (atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = fc.offset + fc.start.source.length;
      for (let i = 0; i < fc.items.length; ++i) {
        const collItem = fc.items[i];
        const { start, key, sep, value } = collItem;
        const props = resolveProps.resolveProps(start, {
          flow: fcName,
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: fc.indent,
          startOnNewline: false
        });
        if (!props.found) {
          if (!props.anchor && !props.tag && !sep && !value) {
            if (i === 0 && props.comma)
              onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
            else if (i < fc.items.length - 1)
              onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
            if (props.comment) {
              if (coll.comment)
                coll.comment += "\n" + props.comment;
              else
                coll.comment = props.comment;
            }
            offset = props.end;
            continue;
          }
          if (!isMap && ctx.options.strict && utilContainsNewline.containsNewline(key))
            onError(
              key,
              // checked by containsNewline()
              "MULTILINE_IMPLICIT_KEY",
              "Implicit keys of flow sequence pairs need to be on a single line"
            );
        }
        if (i === 0) {
          if (props.comma)
            onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        } else {
          if (!props.comma)
            onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
          if (props.comment) {
            let prevItemComment = "";
            loop: for (const st of start) {
              switch (st.type) {
                case "comma":
                case "space":
                  break;
                case "comment":
                  prevItemComment = st.source.substring(1);
                  break loop;
                default:
                  break loop;
              }
            }
            if (prevItemComment) {
              let prev = coll.items[coll.items.length - 1];
              if (identity.isPair(prev))
                prev = prev.value ?? prev.key;
              if (prev.comment)
                prev.comment += "\n" + prevItemComment;
              else
                prev.comment = prevItemComment;
              props.comment = props.comment.substring(prevItemComment.length + 1);
            }
          }
        }
        if (!isMap && !sep && !props.found) {
          const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep, null, props, onError);
          coll.items.push(valueNode);
          offset = valueNode.range[2];
          if (isBlock(value))
            onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
        } else {
          ctx.atKey = true;
          const keyStart = props.end;
          const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
          if (isBlock(key))
            onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
          ctx.atKey = false;
          const valueProps = resolveProps.resolveProps(sep ?? [], {
            flow: fcName,
            indicator: "map-value-ind",
            next: value,
            offset: keyNode.range[2],
            onError,
            parentIndent: fc.indent,
            startOnNewline: false
          });
          if (valueProps.found) {
            if (!isMap && !props.found && ctx.options.strict) {
              if (sep)
                for (const st of sep) {
                  if (st === valueProps.found)
                    break;
                  if (st.type === "newline") {
                    onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                    break;
                  }
                }
              if (props.start < valueProps.found.offset - 1024)
                onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
            }
          } else if (value) {
            if ("source" in value && value.source?.[0] === ":")
              onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
            else
              onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep, null, valueProps, onError) : null;
          if (valueNode) {
            if (isBlock(value))
              onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
          } else if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          if (isMap) {
            const map = coll;
            if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
              onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
            map.items.push(pair);
          } else {
            const map = new YAMLMap.YAMLMap(ctx.schema);
            map.flow = true;
            map.items.push(pair);
            const endRange = (valueNode ?? keyNode).range;
            map.range = [keyNode.range[0], endRange[1], endRange[2]];
            coll.items.push(map);
          }
          offset = valueNode ? valueNode.range[2] : valueProps.end;
        }
      }
      const expectedEnd = isMap ? "}" : "]";
      const [ce, ...ee] = fc.end;
      let cePos = offset;
      if (ce?.source === expectedEnd)
        cePos = ce.offset + ce.source.length;
      else {
        const name = fcName[0].toUpperCase() + fcName.substring(1);
        const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
        onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
        if (ce && ce.source.length !== 1)
          ee.unshift(ce);
      }
      if (ee.length > 0) {
        const end = resolveEnd.resolveEnd(ee, cePos, ctx.options.strict, onError);
        if (end.comment) {
          if (coll.comment)
            coll.comment += "\n" + end.comment;
          else
            coll.comment = end.comment;
        }
        coll.range = [fc.offset, cePos, end.offset];
      } else {
        coll.range = [fc.offset, cePos, cePos];
      }
      return coll;
    }
    exports.resolveFlowCollection = resolveFlowCollection;
  }
});

// node_modules/yaml/dist/compose/compose-collection.js
var require_compose_collection = __commonJS({
  "node_modules/yaml/dist/compose/compose-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveBlockMap = require_resolve_block_map();
    var resolveBlockSeq = require_resolve_block_seq();
    var resolveFlowCollection = require_resolve_flow_collection();
    function resolveCollection(CN, ctx, token, onError, tagName, tag) {
      const coll = token.type === "block-map" ? resolveBlockMap.resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq.resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection.resolveFlowCollection(CN, ctx, token, onError, tag);
      const Coll = coll.constructor;
      if (tagName === "!" || tagName === Coll.tagName) {
        coll.tag = Coll.tagName;
        return coll;
      }
      if (tagName)
        coll.tag = tagName;
      return coll;
    }
    function composeCollection(CN, ctx, token, props, onError) {
      const tagToken = props.tag;
      const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
      if (token.type === "block-seq") {
        const { anchor, newlineAfterProp: nl } = props;
        const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
        if (lastProp && (!nl || nl.offset < lastProp.offset)) {
          const message = "Missing newline after block sequence props";
          onError(lastProp, "MISSING_CHAR", message);
        }
      }
      const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
      if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.YAMLSeq.tagName && expType === "seq") {
        return resolveCollection(CN, ctx, token, onError, tagName);
      }
      let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
      if (!tag) {
        const kt = ctx.schema.knownTags[tagName];
        if (kt?.collection === expType) {
          ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
          tag = kt;
        } else {
          if (kt) {
            onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
          } else {
            onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
          }
          return resolveCollection(CN, ctx, token, onError, tagName);
        }
      }
      const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
      const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
      const node = identity.isNode(res) ? res : new Scalar.Scalar(res);
      node.range = coll.range;
      node.tag = tagName;
      if (tag?.format)
        node.format = tag.format;
      return node;
    }
    exports.composeCollection = composeCollection;
  }
});

// node_modules/yaml/dist/compose/resolve-block-scalar.js
var require_resolve_block_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function resolveBlockScalar(ctx, scalar, onError) {
      const start = scalar.offset;
      const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
      if (!header)
        return { value: "", type: null, comment: "", range: [start, start, start] };
      const type = header.mode === ">" ? Scalar.Scalar.BLOCK_FOLDED : Scalar.Scalar.BLOCK_LITERAL;
      const lines = scalar.source ? splitLines(scalar.source) : [];
      let chompStart = lines.length;
      for (let i = lines.length - 1; i >= 0; --i) {
        const content = lines[i][1];
        if (content === "" || content === "\r")
          chompStart = i;
        else
          break;
      }
      if (chompStart === 0) {
        const value2 = header.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
        let end2 = start + header.length;
        if (scalar.source)
          end2 += scalar.source.length;
        return { value: value2, type, comment: header.comment, range: [start, end2, end2] };
      }
      let trimIndent = scalar.indent + header.indent;
      let offset = scalar.offset + header.length;
      let contentStart = 0;
      for (let i = 0; i < chompStart; ++i) {
        const [indent, content] = lines[i];
        if (content === "" || content === "\r") {
          if (header.indent === 0 && indent.length > trimIndent)
            trimIndent = indent.length;
        } else {
          if (indent.length < trimIndent) {
            const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
            onError(offset + indent.length, "MISSING_CHAR", message);
          }
          if (header.indent === 0)
            trimIndent = indent.length;
          contentStart = i;
          if (trimIndent === 0 && !ctx.atRoot) {
            const message = "Block scalar values in collections must be indented";
            onError(offset, "BAD_INDENT", message);
          }
          break;
        }
        offset += indent.length + content.length + 1;
      }
      for (let i = lines.length - 1; i >= chompStart; --i) {
        if (lines[i][0].length > trimIndent)
          chompStart = i + 1;
      }
      let value = "";
      let sep = "";
      let prevMoreIndented = false;
      for (let i = 0; i < contentStart; ++i)
        value += lines[i][0].slice(trimIndent) + "\n";
      for (let i = contentStart; i < chompStart; ++i) {
        let [indent, content] = lines[i];
        offset += indent.length + content.length + 1;
        const crlf = content[content.length - 1] === "\r";
        if (crlf)
          content = content.slice(0, -1);
        if (content && indent.length < trimIndent) {
          const src = header.indent ? "explicit indentation indicator" : "first line";
          const message = `Block scalar lines must not be less indented than their ${src}`;
          onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
          indent = "";
        }
        if (type === Scalar.Scalar.BLOCK_LITERAL) {
          value += sep + indent.slice(trimIndent) + content;
          sep = "\n";
        } else if (indent.length > trimIndent || content[0] === "	") {
          if (sep === " ")
            sep = "\n";
          else if (!prevMoreIndented && sep === "\n")
            sep = "\n\n";
          value += sep + indent.slice(trimIndent) + content;
          sep = "\n";
          prevMoreIndented = true;
        } else if (content === "") {
          if (sep === "\n")
            value += "\n";
          else
            sep = "\n";
        } else {
          value += sep + content;
          sep = " ";
          prevMoreIndented = false;
        }
      }
      switch (header.chomp) {
        case "-":
          break;
        case "+":
          for (let i = chompStart; i < lines.length; ++i)
            value += "\n" + lines[i][0].slice(trimIndent);
          if (value[value.length - 1] !== "\n")
            value += "\n";
          break;
        default:
          value += "\n";
      }
      const end = start + header.length + scalar.source.length;
      return { value, type, comment: header.comment, range: [start, end, end] };
    }
    function parseBlockScalarHeader({ offset, props }, strict, onError) {
      if (props[0].type !== "block-scalar-header") {
        onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
        return null;
      }
      const { source } = props[0];
      const mode = source[0];
      let indent = 0;
      let chomp = "";
      let error = -1;
      for (let i = 1; i < source.length; ++i) {
        const ch = source[i];
        if (!chomp && (ch === "-" || ch === "+"))
          chomp = ch;
        else {
          const n = Number(ch);
          if (!indent && n)
            indent = n;
          else if (error === -1)
            error = offset + i;
        }
      }
      if (error !== -1)
        onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
      let hasSpace = false;
      let comment = "";
      let length = source.length;
      for (let i = 1; i < props.length; ++i) {
        const token = props[i];
        switch (token.type) {
          case "space":
            hasSpace = true;
          // fallthrough
          case "newline":
            length += token.source.length;
            break;
          case "comment":
            if (strict && !hasSpace) {
              const message = "Comments must be separated from other tokens by white space characters";
              onError(token, "MISSING_CHAR", message);
            }
            length += token.source.length;
            comment = token.source.substring(1);
            break;
          case "error":
            onError(token, "UNEXPECTED_TOKEN", token.message);
            length += token.source.length;
            break;
          /* istanbul ignore next should not happen */
          default: {
            const message = `Unexpected token in block scalar header: ${token.type}`;
            onError(token, "UNEXPECTED_TOKEN", message);
            const ts = token.source;
            if (ts && typeof ts === "string")
              length += ts.length;
          }
        }
      }
      return { mode, indent, chomp, comment, length };
    }
    function splitLines(source) {
      const split = source.split(/\n( *)/);
      const first = split[0];
      const m = first.match(/^( *)/);
      const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
      const lines = [line0];
      for (let i = 1; i < split.length; i += 2)
        lines.push([split[i], split[i + 1]]);
      return lines;
    }
    exports.resolveBlockScalar = resolveBlockScalar;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-scalar.js
var require_resolve_flow_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var resolveEnd = require_resolve_end();
    function resolveFlowScalar(scalar, strict, onError) {
      const { offset, type, source, end } = scalar;
      let _type;
      let value;
      const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
      switch (type) {
        case "scalar":
          _type = Scalar.Scalar.PLAIN;
          value = plainValue(source, _onError);
          break;
        case "single-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_SINGLE;
          value = singleQuotedValue(source, _onError);
          break;
        case "double-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_DOUBLE;
          value = doubleQuotedValue(source, _onError);
          break;
        /* istanbul ignore next should not happen */
        default:
          onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
          return {
            value: "",
            type: null,
            comment: "",
            range: [offset, offset + source.length, offset + source.length]
          };
      }
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, strict, onError);
      return {
        value,
        type: _type,
        comment: re.comment,
        range: [offset, valueEnd, re.offset]
      };
    }
    function plainValue(source, onError) {
      let badChar = "";
      switch (source[0]) {
        /* istanbul ignore next should not happen */
        case "	":
          badChar = "a tab character";
          break;
        case ",":
          badChar = "flow indicator character ,";
          break;
        case "%":
          badChar = "directive indicator character %";
          break;
        case "|":
        case ">": {
          badChar = `block scalar indicator ${source[0]}`;
          break;
        }
        case "@":
        case "`": {
          badChar = `reserved character ${source[0]}`;
          break;
        }
      }
      if (badChar)
        onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
      return unfoldLines(source);
    }
    function singleQuotedValue(source, onError) {
      if (source[source.length - 1] !== "'" || source.length === 1)
        onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
      return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
    }
    function unfoldLines(source) {
      const line = /(.*?)\r?\n/sy;
      let match = line.exec(source);
      if (!match)
        return source;
      let trimEnd, trimBoth;
      try {
        trimEnd = new RegExp("(?<![ 	])[ 	]+$");
        trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
      } catch {
        trimEnd = /[ \t]+$/;
        trimBoth = /^[ \t]+|[ \t]+$/g;
      }
      let res = match[1].replace(trimEnd, "");
      let sep = " ";
      let pos = line.lastIndex;
      while (match = line.exec(source)) {
        const lm = match[1].replace(trimBoth, "");
        if (lm === "") {
          if (sep === "\n")
            res += sep;
          else
            sep = "\n";
        } else {
          res += sep + lm;
          sep = " ";
        }
        pos = line.lastIndex;
      }
      const last = /[ \t]*(.*)/sy;
      last.lastIndex = pos;
      match = last.exec(source);
      return res + sep + (match?.[1] ?? "");
    }
    function doubleQuotedValue(source, onError) {
      let res = "";
      for (let i = 1; i < source.length - 1; ++i) {
        const ch = source[i];
        if (ch === "\r" && source[i + 1] === "\n")
          continue;
        if (ch === "\n") {
          const { fold, offset } = foldNewline(source, i);
          res += fold;
          i = offset;
        } else if (ch === "\\") {
          let next = source[++i];
          const cc = escapeCodes[next];
          if (cc)
            res += cc;
          else if (next === "\n") {
            next = source[i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "\r" && source[i + 1] === "\n") {
            next = source[++i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "x" || next === "u" || next === "U") {
            const length = next === "x" ? 2 : next === "u" ? 4 : 8;
            res += parseCharCode(source, i + 1, length, onError);
            i += length;
          } else {
            const raw = source.substr(i - 1, 2);
            onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
            res += raw;
          }
        } else if (ch === " " || ch === "	") {
          const wsStart = i;
          let next = source[i + 1];
          while (next === " " || next === "	")
            next = source[++i + 1];
          if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n"))
            res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
        } else {
          res += ch;
        }
      }
      if (source[source.length - 1] !== '"' || source.length === 1)
        onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
      return res;
    }
    function foldNewline(source, offset) {
      let fold = "";
      let ch = source[offset + 1];
      while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
        if (ch === "\r" && source[offset + 2] !== "\n")
          break;
        if (ch === "\n")
          fold += "\n";
        offset += 1;
        ch = source[offset + 1];
      }
      if (!fold)
        fold = " ";
      return { fold, offset };
    }
    var escapeCodes = {
      "0": "\0",
      // null character
      a: "\x07",
      // bell character
      b: "\b",
      // backspace
      e: "\x1B",
      // escape character
      f: "\f",
      // form feed
      n: "\n",
      // line feed
      r: "\r",
      // carriage return
      t: "	",
      // horizontal tab
      v: "\v",
      // vertical tab
      N: "\x85",
      // Unicode next line
      _: "\xA0",
      // Unicode non-breaking space
      L: "\u2028",
      // Unicode line separator
      P: "\u2029",
      // Unicode paragraph separator
      " ": " ",
      '"': '"',
      "/": "/",
      "\\": "\\",
      "	": "	"
    };
    function parseCharCode(source, offset, length, onError) {
      const cc = source.substr(offset, length);
      const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
      const code = ok ? parseInt(cc, 16) : NaN;
      try {
        return String.fromCodePoint(code);
      } catch {
        const raw = source.substr(offset - 2, length + 2);
        onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
        return raw;
      }
    }
    exports.resolveFlowScalar = resolveFlowScalar;
  }
});

// node_modules/yaml/dist/compose/compose-scalar.js
var require_compose_scalar = __commonJS({
  "node_modules/yaml/dist/compose/compose-scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    function composeScalar(ctx, token, tagToken, onError) {
      const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar.resolveBlockScalar(ctx, token, onError) : resolveFlowScalar.resolveFlowScalar(token, ctx.options.strict, onError);
      const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
      let tag;
      if (ctx.options.stringKeys && ctx.atKey) {
        tag = ctx.schema[identity.SCALAR];
      } else if (tagName)
        tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
      else if (token.type === "scalar")
        tag = findScalarTagByTest(ctx, value, token, onError);
      else
        tag = ctx.schema[identity.SCALAR];
      let scalar;
      try {
        const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
        scalar = identity.isScalar(res) ? res : new Scalar.Scalar(res);
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
        scalar = new Scalar.Scalar(value);
      }
      scalar.range = range;
      scalar.source = value;
      if (type)
        scalar.type = type;
      if (tagName)
        scalar.tag = tagName;
      if (tag.format)
        scalar.format = tag.format;
      if (comment)
        scalar.comment = comment;
      return scalar;
    }
    function findScalarTagByName(schema, value, tagName, tagToken, onError) {
      if (tagName === "!")
        return schema[identity.SCALAR];
      const matchWithTest = [];
      for (const tag of schema.tags) {
        if (!tag.collection && tag.tag === tagName) {
          if (tag.default && tag.test)
            matchWithTest.push(tag);
          else
            return tag;
        }
      }
      for (const tag of matchWithTest)
        if (tag.test?.test(value))
          return tag;
      const kt = schema.knownTags[tagName];
      if (kt && !kt.collection) {
        schema.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
        return kt;
      }
      onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
      return schema[identity.SCALAR];
    }
    function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
      const tag = schema.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema[identity.SCALAR];
      if (schema.compat) {
        const compat = schema.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema[identity.SCALAR];
        if (tag.tag !== compat.tag) {
          const ts = directives.tagString(tag.tag);
          const cs = directives.tagString(compat.tag);
          const msg = `Value may be parsed as either ${ts} or ${cs}`;
          onError(token, "TAG_RESOLVE_FAILED", msg, true);
        }
      }
      return tag;
    }
    exports.composeScalar = composeScalar;
  }
});

// node_modules/yaml/dist/compose/util-empty-scalar-position.js
var require_util_empty_scalar_position = __commonJS({
  "node_modules/yaml/dist/compose/util-empty-scalar-position.js"(exports) {
    "use strict";
    function emptyScalarPosition(offset, before, pos) {
      if (before) {
        pos ?? (pos = before.length);
        for (let i = pos - 1; i >= 0; --i) {
          let st = before[i];
          switch (st.type) {
            case "space":
            case "comment":
            case "newline":
              offset -= st.source.length;
              continue;
          }
          st = before[++i];
          while (st?.type === "space") {
            offset += st.source.length;
            st = before[++i];
          }
          break;
        }
      }
      return offset;
    }
    exports.emptyScalarPosition = emptyScalarPosition;
  }
});

// node_modules/yaml/dist/compose/compose-node.js
var require_compose_node = __commonJS({
  "node_modules/yaml/dist/compose/compose-node.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var composeCollection = require_compose_collection();
    var composeScalar = require_compose_scalar();
    var resolveEnd = require_resolve_end();
    var utilEmptyScalarPosition = require_util_empty_scalar_position();
    var CN = { composeNode, composeEmptyNode };
    function composeNode(ctx, token, props, onError) {
      const atKey = ctx.atKey;
      const { spaceBefore, comment, anchor, tag } = props;
      let node;
      let isSrcToken = true;
      switch (token.type) {
        case "alias":
          node = composeAlias(ctx, token, onError);
          if (anchor || tag)
            onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
          break;
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "block-scalar":
          node = composeScalar.composeScalar(ctx, token, tag, onError);
          if (anchor)
            node.anchor = anchor.source.substring(1);
          break;
        case "block-map":
        case "block-seq":
        case "flow-collection":
          try {
            node = composeCollection.composeCollection(CN, ctx, token, props, onError);
            if (anchor)
              node.anchor = anchor.source.substring(1);
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            onError(token, "RESOURCE_EXHAUSTION", message);
          }
          break;
        default: {
          const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
          onError(token, "UNEXPECTED_TOKEN", message);
          isSrcToken = false;
        }
      }
      node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
      if (anchor && node.anchor === "")
        onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      if (atKey && ctx.options.stringKeys && (!identity.isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
        const msg = "With stringKeys, all keys must be strings";
        onError(tag ?? token, "NON_STRING_KEY", msg);
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        if (token.type === "scalar" && token.source === "")
          node.comment = comment;
        else
          node.commentBefore = comment;
      }
      if (ctx.options.keepSourceTokens && isSrcToken)
        node.srcToken = token;
      return node;
    }
    function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
      const token = {
        type: "scalar",
        offset: utilEmptyScalarPosition.emptyScalarPosition(offset, before, pos),
        indent: -1,
        source: ""
      };
      const node = composeScalar.composeScalar(ctx, token, tag, onError);
      if (anchor) {
        node.anchor = anchor.source.substring(1);
        if (node.anchor === "")
          onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        node.comment = comment;
        node.range[2] = end;
      }
      return node;
    }
    function composeAlias({ options }, { offset, source, end }, onError) {
      const alias = new Alias.Alias(source.substring(1));
      if (alias.source === "")
        onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
      if (alias.source.endsWith(":"))
        onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, options.strict, onError);
      alias.range = [offset, valueEnd, re.offset];
      if (re.comment)
        alias.comment = re.comment;
      return alias;
    }
    exports.composeEmptyNode = composeEmptyNode;
    exports.composeNode = composeNode;
  }
});

// node_modules/yaml/dist/compose/compose-doc.js
var require_compose_doc = __commonJS({
  "node_modules/yaml/dist/compose/compose-doc.js"(exports) {
    "use strict";
    var Document = require_Document();
    var composeNode = require_compose_node();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    function composeDoc(options, directives, { offset, start, value, end }, onError) {
      const opts = Object.assign({ _directives: directives }, options);
      const doc = new Document.Document(void 0, opts);
      const ctx = {
        atKey: false,
        atRoot: true,
        directives: doc.directives,
        options: doc.options,
        schema: doc.schema
      };
      const props = resolveProps.resolveProps(start, {
        indicator: "doc-start",
        next: value ?? end?.[0],
        offset,
        onError,
        parentIndent: 0,
        startOnNewline: true
      });
      if (props.found) {
        doc.directives.docStart = true;
        if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
          onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
      }
      doc.contents = value ? composeNode.composeNode(ctx, value, props, onError) : composeNode.composeEmptyNode(ctx, props.end, start, null, props, onError);
      const contentEnd = doc.contents.range[2];
      const re = resolveEnd.resolveEnd(end, contentEnd, false, onError);
      if (re.comment)
        doc.comment = re.comment;
      doc.range = [offset, contentEnd, re.offset];
      return doc;
    }
    exports.composeDoc = composeDoc;
  }
});

// node_modules/yaml/dist/compose/composer.js
var require_composer = __commonJS({
  "node_modules/yaml/dist/compose/composer.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var directives = require_directives();
    var Document = require_Document();
    var errors = require_errors();
    var identity = require_identity();
    var composeDoc = require_compose_doc();
    var resolveEnd = require_resolve_end();
    function getErrorPos(src) {
      if (typeof src === "number")
        return [src, src + 1];
      if (Array.isArray(src))
        return src.length === 2 ? src : [src[0], src[1]];
      const { offset, source } = src;
      return [offset, offset + (typeof source === "string" ? source.length : 1)];
    }
    function parsePrelude(prelude) {
      let comment = "";
      let atComment = false;
      let afterEmptyLine = false;
      for (let i = 0; i < prelude.length; ++i) {
        const source = prelude[i];
        switch (source[0]) {
          case "#":
            comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
            atComment = true;
            afterEmptyLine = false;
            break;
          case "%":
            if (prelude[i + 1]?.[0] !== "#")
              i += 1;
            atComment = false;
            break;
          default:
            if (!atComment)
              afterEmptyLine = true;
            atComment = false;
        }
      }
      return { comment, afterEmptyLine };
    }
    var Composer = class {
      constructor(options = {}) {
        this.doc = null;
        this.atDirectives = false;
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
        this.onError = (source, code, message, warning) => {
          const pos = getErrorPos(source);
          if (warning)
            this.warnings.push(new errors.YAMLWarning(pos, code, message));
          else
            this.errors.push(new errors.YAMLParseError(pos, code, message));
        };
        this.directives = new directives.Directives({ version: options.version || "1.2" });
        this.options = options;
      }
      decorate(doc, afterDoc) {
        const { comment, afterEmptyLine } = parsePrelude(this.prelude);
        if (comment) {
          const dc = doc.contents;
          if (afterDoc) {
            doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
          } else if (afterEmptyLine || doc.directives.docStart || !dc) {
            doc.commentBefore = comment;
          } else if (identity.isCollection(dc) && !dc.flow && dc.items.length > 0) {
            let it = dc.items[0];
            if (identity.isPair(it))
              it = it.key;
            const cb = it.commentBefore;
            it.commentBefore = cb ? `${comment}
${cb}` : comment;
          } else {
            const cb = dc.commentBefore;
            dc.commentBefore = cb ? `${comment}
${cb}` : comment;
          }
        }
        if (afterDoc) {
          for (let i = 0; i < this.errors.length; ++i)
            doc.errors.push(this.errors[i]);
          for (let i = 0; i < this.warnings.length; ++i)
            doc.warnings.push(this.warnings[i]);
        } else {
          doc.errors = this.errors;
          doc.warnings = this.warnings;
        }
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
      }
      /**
       * Current stream status information.
       *
       * Mostly useful at the end of input for an empty stream.
       */
      streamInfo() {
        return {
          comment: parsePrelude(this.prelude).comment,
          directives: this.directives,
          errors: this.errors,
          warnings: this.warnings
        };
      }
      /**
       * Compose tokens into documents.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *compose(tokens, forceDoc = false, endOffset = -1) {
        for (const token of tokens)
          yield* this.next(token);
        yield* this.end(forceDoc, endOffset);
      }
      /** Advance the composer by one CST token. */
      *next(token) {
        if (node_process.env.LOG_STREAM)
          console.dir(token, { depth: null });
        switch (token.type) {
          case "directive":
            this.directives.add(token.source, (offset, message, warning) => {
              const pos = getErrorPos(token);
              pos[0] += offset;
              this.onError(pos, "BAD_DIRECTIVE", message, warning);
            });
            this.prelude.push(token.source);
            this.atDirectives = true;
            break;
          case "document": {
            const doc = composeDoc.composeDoc(this.options, this.directives, token, this.onError);
            if (this.atDirectives && !doc.directives.docStart)
              this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
            this.decorate(doc, false);
            if (this.doc)
              yield this.doc;
            this.doc = doc;
            this.atDirectives = false;
            break;
          }
          case "byte-order-mark":
          case "space":
            break;
          case "comment":
          case "newline":
            this.prelude.push(token.source);
            break;
          case "error": {
            const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
            const error = new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
            if (this.atDirectives || !this.doc)
              this.errors.push(error);
            else
              this.doc.errors.push(error);
            break;
          }
          case "doc-end": {
            if (!this.doc) {
              const msg = "Unexpected doc-end without preceding document";
              this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
              break;
            }
            this.doc.directives.docEnd = true;
            const end = resolveEnd.resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
            this.decorate(this.doc, true);
            if (end.comment) {
              const dc = this.doc.comment;
              this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
            }
            this.doc.range[2] = end.offset;
            break;
          }
          default:
            this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
        }
      }
      /**
       * Call at end of input to yield any remaining document.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *end(forceDoc = false, endOffset = -1) {
        if (this.doc) {
          this.decorate(this.doc, true);
          yield this.doc;
          this.doc = null;
        } else if (forceDoc) {
          const opts = Object.assign({ _directives: this.directives }, this.options);
          const doc = new Document.Document(void 0, opts);
          if (this.atDirectives)
            this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
          doc.range = [0, endOffset, endOffset];
          this.decorate(doc, false);
          yield doc;
        }
      }
    };
    exports.Composer = Composer;
  }
});

// node_modules/yaml/dist/parse/cst-scalar.js
var require_cst_scalar = __commonJS({
  "node_modules/yaml/dist/parse/cst-scalar.js"(exports) {
    "use strict";
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    var errors = require_errors();
    var stringifyString = require_stringifyString();
    function resolveAsScalar(token, strict = true, onError) {
      if (token) {
        const _onError = (pos, code, message) => {
          const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
          if (onError)
            onError(offset, code, message);
          else
            throw new errors.YAMLParseError([offset, offset + 1], code, message);
        };
        switch (token.type) {
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return resolveFlowScalar.resolveFlowScalar(token, strict, _onError);
          case "block-scalar":
            return resolveBlockScalar.resolveBlockScalar({ options: { strict } }, token, _onError);
        }
      }
      return null;
    }
    function createScalarToken(value, context) {
      const { implicitKey = false, indent, inFlow = false, offset = -1, type = "PLAIN" } = context;
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey,
        indent: indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      const end = context.end ?? [
        { type: "newline", offset: -1, indent, source: "\n" }
      ];
      switch (source[0]) {
        case "|":
        case ">": {
          const he = source.indexOf("\n");
          const head = source.substring(0, he);
          const body = source.substring(he + 1) + "\n";
          const props = [
            { type: "block-scalar-header", offset, indent, source: head }
          ];
          if (!addEndtoBlockProps(props, end))
            props.push({ type: "newline", offset: -1, indent, source: "\n" });
          return { type: "block-scalar", offset, indent, props, source: body };
        }
        case '"':
          return { type: "double-quoted-scalar", offset, indent, source, end };
        case "'":
          return { type: "single-quoted-scalar", offset, indent, source, end };
        default:
          return { type: "scalar", offset, indent, source, end };
      }
    }
    function setScalarValue(token, value, context = {}) {
      let { afterKey = false, implicitKey = false, inFlow = false, type } = context;
      let indent = "indent" in token ? token.indent : null;
      if (afterKey && typeof indent === "number")
        indent += 2;
      if (!type)
        switch (token.type) {
          case "single-quoted-scalar":
            type = "QUOTE_SINGLE";
            break;
          case "double-quoted-scalar":
            type = "QUOTE_DOUBLE";
            break;
          case "block-scalar": {
            const header = token.props[0];
            if (header.type !== "block-scalar-header")
              throw new Error("Invalid block scalar header");
            type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
            break;
          }
          default:
            type = "PLAIN";
        }
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey: implicitKey || indent === null,
        indent: indent !== null && indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      switch (source[0]) {
        case "|":
        case ">":
          setBlockScalarValue(token, source);
          break;
        case '"':
          setFlowScalarValue(token, source, "double-quoted-scalar");
          break;
        case "'":
          setFlowScalarValue(token, source, "single-quoted-scalar");
          break;
        default:
          setFlowScalarValue(token, source, "scalar");
      }
    }
    function setBlockScalarValue(token, source) {
      const he = source.indexOf("\n");
      const head = source.substring(0, he);
      const body = source.substring(he + 1) + "\n";
      if (token.type === "block-scalar") {
        const header = token.props[0];
        if (header.type !== "block-scalar-header")
          throw new Error("Invalid block scalar header");
        header.source = head;
        token.source = body;
      } else {
        const { offset } = token;
        const indent = "indent" in token ? token.indent : -1;
        const props = [
          { type: "block-scalar-header", offset, indent, source: head }
        ];
        if (!addEndtoBlockProps(props, "end" in token ? token.end : void 0))
          props.push({ type: "newline", offset: -1, indent, source: "\n" });
        for (const key of Object.keys(token))
          if (key !== "type" && key !== "offset")
            delete token[key];
        Object.assign(token, { type: "block-scalar", indent, props, source: body });
      }
    }
    function addEndtoBlockProps(props, end) {
      if (end)
        for (const st of end)
          switch (st.type) {
            case "space":
            case "comment":
              props.push(st);
              break;
            case "newline":
              props.push(st);
              return true;
          }
      return false;
    }
    function setFlowScalarValue(token, source, type) {
      switch (token.type) {
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          token.type = type;
          token.source = source;
          break;
        case "block-scalar": {
          const end = token.props.slice(1);
          let oa = source.length;
          if (token.props[0].type === "block-scalar-header")
            oa -= token.props[0].source.length;
          for (const tok of end)
            tok.offset += oa;
          delete token.props;
          Object.assign(token, { type, source, end });
          break;
        }
        case "block-map":
        case "block-seq": {
          const offset = token.offset + source.length;
          const nl = { type: "newline", offset, indent: token.indent, source: "\n" };
          delete token.items;
          Object.assign(token, { type, source, end: [nl] });
          break;
        }
        default: {
          const indent = "indent" in token ? token.indent : -1;
          const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st) => st.type === "space" || st.type === "comment" || st.type === "newline") : [];
          for (const key of Object.keys(token))
            if (key !== "type" && key !== "offset")
              delete token[key];
          Object.assign(token, { type, indent, source, end });
        }
      }
    }
    exports.createScalarToken = createScalarToken;
    exports.resolveAsScalar = resolveAsScalar;
    exports.setScalarValue = setScalarValue;
  }
});

// node_modules/yaml/dist/parse/cst-stringify.js
var require_cst_stringify = __commonJS({
  "node_modules/yaml/dist/parse/cst-stringify.js"(exports) {
    "use strict";
    var stringify = (cst) => "type" in cst ? stringifyToken(cst) : stringifyItem(cst);
    function stringifyToken(token) {
      switch (token.type) {
        case "block-scalar": {
          let res = "";
          for (const tok of token.props)
            res += stringifyToken(tok);
          return res + token.source;
        }
        case "block-map":
        case "block-seq": {
          let res = "";
          for (const item of token.items)
            res += stringifyItem(item);
          return res;
        }
        case "flow-collection": {
          let res = token.start.source;
          for (const item of token.items)
            res += stringifyItem(item);
          for (const st of token.end)
            res += st.source;
          return res;
        }
        case "document": {
          let res = stringifyItem(token);
          if (token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
        default: {
          let res = token.source;
          if ("end" in token && token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
      }
    }
    function stringifyItem({ start, key, sep, value }) {
      let res = "";
      for (const st of start)
        res += st.source;
      if (key)
        res += stringifyToken(key);
      if (sep)
        for (const st of sep)
          res += st.source;
      if (value)
        res += stringifyToken(value);
      return res;
    }
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/parse/cst-visit.js
var require_cst_visit = __commonJS({
  "node_modules/yaml/dist/parse/cst-visit.js"(exports) {
    "use strict";
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove item");
    function visit(cst, visitor) {
      if ("type" in cst && cst.type === "document")
        cst = { start: cst.start, value: cst.value };
      _visit(Object.freeze([]), cst, visitor);
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    visit.itemAtPath = (cst, path10) => {
      let item = cst;
      for (const [field2, index] of path10) {
        const tok = item?.[field2];
        if (tok && "items" in tok) {
          item = tok.items[index];
        } else
          return void 0;
      }
      return item;
    };
    visit.parentCollection = (cst, path10) => {
      const parent = visit.itemAtPath(cst, path10.slice(0, -1));
      const field2 = path10[path10.length - 1][0];
      const coll = parent?.[field2];
      if (coll && "items" in coll)
        return coll;
      throw new Error("Parent collection not found");
    };
    function _visit(path10, item, visitor) {
      let ctrl = visitor(item, path10);
      if (typeof ctrl === "symbol")
        return ctrl;
      for (const field2 of ["key", "value"]) {
        const token = item[field2];
        if (token && "items" in token) {
          for (let i = 0; i < token.items.length; ++i) {
            const ci = _visit(Object.freeze(path10.concat([[field2, i]])), token.items[i], visitor);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              token.items.splice(i, 1);
              i -= 1;
            }
          }
          if (typeof ctrl === "function" && field2 === "key")
            ctrl = ctrl(item, path10);
        }
      }
      return typeof ctrl === "function" ? ctrl(item, path10) : ctrl;
    }
    exports.visit = visit;
  }
});

// node_modules/yaml/dist/parse/cst.js
var require_cst = __commonJS({
  "node_modules/yaml/dist/parse/cst.js"(exports) {
    "use strict";
    var cstScalar = require_cst_scalar();
    var cstStringify = require_cst_stringify();
    var cstVisit = require_cst_visit();
    var BOM = "\uFEFF";
    var DOCUMENT = "";
    var FLOW_END = "";
    var SCALAR = "";
    var isCollection = (token) => !!token && "items" in token;
    var isScalar = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
    function prettyToken(token) {
      switch (token) {
        case BOM:
          return "<BOM>";
        case DOCUMENT:
          return "<DOC>";
        case FLOW_END:
          return "<FLOW_END>";
        case SCALAR:
          return "<SCALAR>";
        default:
          return JSON.stringify(token);
      }
    }
    function tokenType(source) {
      switch (source) {
        case BOM:
          return "byte-order-mark";
        case DOCUMENT:
          return "doc-mode";
        case FLOW_END:
          return "flow-error-end";
        case SCALAR:
          return "scalar";
        case "---":
          return "doc-start";
        case "...":
          return "doc-end";
        case "":
        case "\n":
        case "\r\n":
          return "newline";
        case "-":
          return "seq-item-ind";
        case "?":
          return "explicit-key-ind";
        case ":":
          return "map-value-ind";
        case "{":
          return "flow-map-start";
        case "}":
          return "flow-map-end";
        case "[":
          return "flow-seq-start";
        case "]":
          return "flow-seq-end";
        case ",":
          return "comma";
      }
      switch (source[0]) {
        case " ":
        case "	":
          return "space";
        case "#":
          return "comment";
        case "%":
          return "directive-line";
        case "*":
          return "alias";
        case "&":
          return "anchor";
        case "!":
          return "tag";
        case "'":
          return "single-quoted-scalar";
        case '"':
          return "double-quoted-scalar";
        case "|":
        case ">":
          return "block-scalar-header";
      }
      return null;
    }
    exports.createScalarToken = cstScalar.createScalarToken;
    exports.resolveAsScalar = cstScalar.resolveAsScalar;
    exports.setScalarValue = cstScalar.setScalarValue;
    exports.stringify = cstStringify.stringify;
    exports.visit = cstVisit.visit;
    exports.BOM = BOM;
    exports.DOCUMENT = DOCUMENT;
    exports.FLOW_END = FLOW_END;
    exports.SCALAR = SCALAR;
    exports.isCollection = isCollection;
    exports.isScalar = isScalar;
    exports.prettyToken = prettyToken;
    exports.tokenType = tokenType;
  }
});

// node_modules/yaml/dist/parse/lexer.js
var require_lexer = __commonJS({
  "node_modules/yaml/dist/parse/lexer.js"(exports) {
    "use strict";
    var cst = require_cst();
    function isEmpty(ch) {
      switch (ch) {
        case void 0:
        case " ":
        case "\n":
        case "\r":
        case "	":
          return true;
        default:
          return false;
      }
    }
    var hexDigits = new Set("0123456789ABCDEFabcdef");
    var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
    var flowIndicatorChars = new Set(",[]{}");
    var invalidAnchorChars = new Set(" ,[]{}\n\r	");
    var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
    var Lexer = class {
      constructor() {
        this.atEnd = false;
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        this.buffer = "";
        this.flowKey = false;
        this.flowLevel = 0;
        this.indentNext = 0;
        this.indentValue = 0;
        this.lineEndPos = null;
        this.next = null;
        this.pos = 0;
      }
      /**
       * Generate YAML tokens from the `source` string. If `incomplete`,
       * a part of the last line may be left as a buffer for the next call.
       *
       * @returns A generator of lexical tokens
       */
      *lex(source, incomplete = false) {
        if (source) {
          if (typeof source !== "string")
            throw TypeError("source is not a string");
          this.buffer = this.buffer ? this.buffer + source : source;
          this.lineEndPos = null;
        }
        this.atEnd = !incomplete;
        let next = this.next ?? "stream";
        while (next && (incomplete || this.hasChars(1)))
          next = yield* this.parseNext(next);
      }
      atLineEnd() {
        let i = this.pos;
        let ch = this.buffer[i];
        while (ch === " " || ch === "	")
          ch = this.buffer[++i];
        if (!ch || ch === "#" || ch === "\n")
          return true;
        if (ch === "\r")
          return this.buffer[i + 1] === "\n";
        return false;
      }
      charAt(n) {
        return this.buffer[this.pos + n];
      }
      continueScalar(offset) {
        let ch = this.buffer[offset];
        if (this.indentNext > 0) {
          let indent = 0;
          while (ch === " ")
            ch = this.buffer[++indent + offset];
          if (ch === "\r") {
            const next = this.buffer[indent + offset + 1];
            if (next === "\n" || !next && !this.atEnd)
              return offset + indent + 1;
          }
          return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
        }
        if (ch === "-" || ch === ".") {
          const dt = this.buffer.substr(offset, 3);
          if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
            return -1;
        }
        return offset;
      }
      getLine() {
        let end = this.lineEndPos;
        if (typeof end !== "number" || end !== -1 && end < this.pos) {
          end = this.buffer.indexOf("\n", this.pos);
          this.lineEndPos = end;
        }
        if (end === -1)
          return this.atEnd ? this.buffer.substring(this.pos) : null;
        if (this.buffer[end - 1] === "\r")
          end -= 1;
        return this.buffer.substring(this.pos, end);
      }
      hasChars(n) {
        return this.pos + n <= this.buffer.length;
      }
      setNext(state) {
        this.buffer = this.buffer.substring(this.pos);
        this.pos = 0;
        this.lineEndPos = null;
        this.next = state;
        return null;
      }
      peek(n) {
        return this.buffer.substr(this.pos, n);
      }
      *parseNext(next) {
        switch (next) {
          case "stream":
            return yield* this.parseStream();
          case "line-start":
            return yield* this.parseLineStart();
          case "block-start":
            return yield* this.parseBlockStart();
          case "doc":
            return yield* this.parseDocument();
          case "flow":
            return yield* this.parseFlowCollection();
          case "quoted-scalar":
            return yield* this.parseQuotedScalar();
          case "block-scalar":
            return yield* this.parseBlockScalar();
          case "plain-scalar":
            return yield* this.parsePlainScalar();
        }
      }
      *parseStream() {
        let line = this.getLine();
        if (line === null)
          return this.setNext("stream");
        if (line[0] === cst.BOM) {
          yield* this.pushCount(1);
          line = line.substring(1);
        }
        if (line[0] === "%") {
          let dirEnd = line.length;
          let cs = line.indexOf("#");
          while (cs !== -1) {
            const ch = line[cs - 1];
            if (ch === " " || ch === "	") {
              dirEnd = cs - 1;
              break;
            } else {
              cs = line.indexOf("#", cs + 1);
            }
          }
          while (true) {
            const ch = line[dirEnd - 1];
            if (ch === " " || ch === "	")
              dirEnd -= 1;
            else
              break;
          }
          const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
          yield* this.pushCount(line.length - n);
          this.pushNewline();
          return "stream";
        }
        if (this.atLineEnd()) {
          const sp = yield* this.pushSpaces(true);
          yield* this.pushCount(line.length - sp);
          yield* this.pushNewline();
          return "stream";
        }
        yield cst.DOCUMENT;
        return yield* this.parseLineStart();
      }
      *parseLineStart() {
        const ch = this.charAt(0);
        if (!ch && !this.atEnd)
          return this.setNext("line-start");
        if (ch === "-" || ch === ".") {
          if (!this.atEnd && !this.hasChars(4))
            return this.setNext("line-start");
          const s = this.peek(3);
          if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
            yield* this.pushCount(3);
            this.indentValue = 0;
            this.indentNext = 0;
            return s === "---" ? "doc" : "stream";
          }
        }
        this.indentValue = yield* this.pushSpaces(false);
        if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
          this.indentNext = this.indentValue;
        return yield* this.parseBlockStart();
      }
      *parseBlockStart() {
        const [ch0, ch1] = this.peek(2);
        if (!ch1 && !this.atEnd)
          return this.setNext("block-start");
        if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
          const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
          this.indentNext = this.indentValue + 1;
          this.indentValue += n;
          return "block-start";
        }
        return "doc";
      }
      *parseDocument() {
        yield* this.pushSpaces(true);
        const line = this.getLine();
        if (line === null)
          return this.setNext("doc");
        let n = yield* this.pushIndicators();
        switch (line[n]) {
          case "#":
            yield* this.pushCount(line.length - n);
          // fallthrough
          case void 0:
            yield* this.pushNewline();
            return yield* this.parseLineStart();
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel = 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            return "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "doc";
          case '"':
          case "'":
            return yield* this.parseQuotedScalar();
          case "|":
          case ">":
            n += yield* this.parseBlockScalarHeader();
            n += yield* this.pushSpaces(true);
            yield* this.pushCount(line.length - n);
            yield* this.pushNewline();
            return yield* this.parseBlockScalar();
          default:
            return yield* this.parsePlainScalar();
        }
      }
      *parseFlowCollection() {
        let nl, sp;
        let indent = -1;
        do {
          nl = yield* this.pushNewline();
          if (nl > 0) {
            sp = yield* this.pushSpaces(false);
            this.indentValue = indent = sp;
          } else {
            sp = 0;
          }
          sp += yield* this.pushSpaces(true);
        } while (nl + sp > 0);
        const line = this.getLine();
        if (line === null)
          return this.setNext("flow");
        if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
          const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
          if (!atFlowEndMarker) {
            this.flowLevel = 0;
            yield cst.FLOW_END;
            return yield* this.parseLineStart();
          }
        }
        let n = 0;
        while (line[n] === ",") {
          n += yield* this.pushCount(1);
          n += yield* this.pushSpaces(true);
          this.flowKey = false;
        }
        n += yield* this.pushIndicators();
        switch (line[n]) {
          case void 0:
            return "flow";
          case "#":
            yield* this.pushCount(line.length - n);
            return "flow";
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel += 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            this.flowKey = true;
            this.flowLevel -= 1;
            return this.flowLevel ? "flow" : "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "flow";
          case '"':
          case "'":
            this.flowKey = true;
            return yield* this.parseQuotedScalar();
          case ":": {
            const next = this.charAt(1);
            if (this.flowKey || isEmpty(next) || next === ",") {
              this.flowKey = false;
              yield* this.pushCount(1);
              yield* this.pushSpaces(true);
              return "flow";
            }
          }
          // fallthrough
          default:
            this.flowKey = false;
            return yield* this.parsePlainScalar();
        }
      }
      *parseQuotedScalar() {
        const quote = this.charAt(0);
        let end = this.buffer.indexOf(quote, this.pos + 1);
        if (quote === "'") {
          while (end !== -1 && this.buffer[end + 1] === "'")
            end = this.buffer.indexOf("'", end + 2);
        } else {
          while (end !== -1) {
            let n = 0;
            while (this.buffer[end - 1 - n] === "\\")
              n += 1;
            if (n % 2 === 0)
              break;
            end = this.buffer.indexOf('"', end + 1);
          }
        }
        const qb = this.buffer.substring(0, end);
        let nl = qb.indexOf("\n", this.pos);
        if (nl !== -1) {
          while (nl !== -1) {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = qb.indexOf("\n", cs);
          }
          if (nl !== -1) {
            end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
          }
        }
        if (end === -1) {
          if (!this.atEnd)
            return this.setNext("quoted-scalar");
          end = this.buffer.length;
        }
        yield* this.pushToIndex(end + 1, false);
        return this.flowLevel ? "flow" : "doc";
      }
      *parseBlockScalarHeader() {
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        let i = this.pos;
        while (true) {
          const ch = this.buffer[++i];
          if (ch === "+")
            this.blockScalarKeep = true;
          else if (ch > "0" && ch <= "9")
            this.blockScalarIndent = Number(ch) - 1;
          else if (ch !== "-")
            break;
        }
        return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
      }
      *parseBlockScalar() {
        let nl = this.pos - 1;
        let indent = 0;
        let ch;
        loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
          switch (ch) {
            case " ":
              indent += 1;
              break;
            case "\n":
              nl = i2;
              indent = 0;
              break;
            case "\r": {
              const next = this.buffer[i2 + 1];
              if (!next && !this.atEnd)
                return this.setNext("block-scalar");
              if (next === "\n")
                break;
            }
            // fallthrough
            default:
              break loop;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("block-scalar");
        if (indent >= this.indentNext) {
          if (this.blockScalarIndent === -1)
            this.indentNext = indent;
          else {
            this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
          }
          do {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = this.buffer.indexOf("\n", cs);
          } while (nl !== -1);
          if (nl === -1) {
            if (!this.atEnd)
              return this.setNext("block-scalar");
            nl = this.buffer.length;
          }
        }
        let i = nl + 1;
        ch = this.buffer[i];
        while (ch === " ")
          ch = this.buffer[++i];
        if (ch === "	") {
          while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
            ch = this.buffer[++i];
          nl = i - 1;
        } else if (!this.blockScalarKeep) {
          do {
            let i2 = nl - 1;
            let ch2 = this.buffer[i2];
            if (ch2 === "\r")
              ch2 = this.buffer[--i2];
            const lastChar = i2;
            while (ch2 === " ")
              ch2 = this.buffer[--i2];
            if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
              nl = i2;
            else
              break;
          } while (true);
        }
        yield cst.SCALAR;
        yield* this.pushToIndex(nl + 1, true);
        return yield* this.parseLineStart();
      }
      *parsePlainScalar() {
        const inFlow = this.flowLevel > 0;
        let end = this.pos - 1;
        let i = this.pos - 1;
        let ch;
        while (ch = this.buffer[++i]) {
          if (ch === ":") {
            const next = this.buffer[i + 1];
            if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
              break;
            end = i;
          } else if (isEmpty(ch)) {
            let next = this.buffer[i + 1];
            if (ch === "\r") {
              if (next === "\n") {
                i += 1;
                ch = "\n";
                next = this.buffer[i + 1];
              } else
                end = i;
            }
            if (next === "#" || inFlow && flowIndicatorChars.has(next))
              break;
            if (ch === "\n") {
              const cs = this.continueScalar(i + 1);
              if (cs === -1)
                break;
              i = Math.max(i, cs - 2);
            }
          } else {
            if (inFlow && flowIndicatorChars.has(ch))
              break;
            end = i;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("plain-scalar");
        yield cst.SCALAR;
        yield* this.pushToIndex(end + 1, true);
        return inFlow ? "flow" : "doc";
      }
      *pushCount(n) {
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos += n;
          return n;
        }
        return 0;
      }
      *pushToIndex(i, allowEmpty) {
        const s = this.buffer.slice(this.pos, i);
        if (s) {
          yield s;
          this.pos += s.length;
          return s.length;
        } else if (allowEmpty)
          yield "";
        return 0;
      }
      *pushIndicators() {
        let n = 0;
        loop: while (true) {
          switch (this.charAt(0)) {
            case "!":
              n += yield* this.pushTag();
              n += yield* this.pushSpaces(true);
              continue loop;
            case "&":
              n += yield* this.pushUntil(isNotAnchorChar);
              n += yield* this.pushSpaces(true);
              continue loop;
            case "-":
            // this is an error
            case "?":
            // this is an error outside flow collections
            case ":": {
              const inFlow = this.flowLevel > 0;
              const ch1 = this.charAt(1);
              if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
                if (!inFlow)
                  this.indentNext = this.indentValue + 1;
                else if (this.flowKey)
                  this.flowKey = false;
                n += yield* this.pushCount(1);
                n += yield* this.pushSpaces(true);
                continue loop;
              }
            }
          }
          break loop;
        }
        return n;
      }
      *pushTag() {
        if (this.charAt(1) === "<") {
          let i = this.pos + 2;
          let ch = this.buffer[i];
          while (!isEmpty(ch) && ch !== ">")
            ch = this.buffer[++i];
          return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
        } else {
          let i = this.pos + 1;
          let ch = this.buffer[i];
          while (ch) {
            if (tagChars.has(ch))
              ch = this.buffer[++i];
            else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
              ch = this.buffer[i += 3];
            } else
              break;
          }
          return yield* this.pushToIndex(i, false);
        }
      }
      *pushNewline() {
        const ch = this.buffer[this.pos];
        if (ch === "\n")
          return yield* this.pushCount(1);
        else if (ch === "\r" && this.charAt(1) === "\n")
          return yield* this.pushCount(2);
        else
          return 0;
      }
      *pushSpaces(allowTabs) {
        let i = this.pos - 1;
        let ch;
        do {
          ch = this.buffer[++i];
        } while (ch === " " || allowTabs && ch === "	");
        const n = i - this.pos;
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos = i;
        }
        return n;
      }
      *pushUntil(test) {
        let i = this.pos;
        let ch = this.buffer[i];
        while (!test(ch))
          ch = this.buffer[++i];
        return yield* this.pushToIndex(i, false);
      }
    };
    exports.Lexer = Lexer;
  }
});

// node_modules/yaml/dist/parse/line-counter.js
var require_line_counter = __commonJS({
  "node_modules/yaml/dist/parse/line-counter.js"(exports) {
    "use strict";
    var LineCounter = class {
      constructor() {
        this.lineStarts = [];
        this.addNewLine = (offset) => this.lineStarts.push(offset);
        this.linePos = (offset) => {
          let low = 0;
          let high = this.lineStarts.length;
          while (low < high) {
            const mid = low + high >> 1;
            if (this.lineStarts[mid] < offset)
              low = mid + 1;
            else
              high = mid;
          }
          if (this.lineStarts[low] === offset)
            return { line: low + 1, col: 1 };
          if (low === 0)
            return { line: 0, col: offset };
          const start = this.lineStarts[low - 1];
          return { line: low, col: offset - start + 1 };
        };
      }
    };
    exports.LineCounter = LineCounter;
  }
});

// node_modules/yaml/dist/parse/parser.js
var require_parser = __commonJS({
  "node_modules/yaml/dist/parse/parser.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var cst = require_cst();
    var lexer = require_lexer();
    function includesToken(list, type) {
      for (let i = 0; i < list.length; ++i)
        if (list[i].type === type)
          return true;
      return false;
    }
    function findNonEmptyIndex(list) {
      for (let i = 0; i < list.length; ++i) {
        switch (list[i].type) {
          case "space":
          case "comment":
          case "newline":
            break;
          default:
            return i;
        }
      }
      return -1;
    }
    function isFlowToken(token) {
      switch (token?.type) {
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "flow-collection":
          return true;
        default:
          return false;
      }
    }
    function getPrevProps(parent) {
      switch (parent.type) {
        case "document":
          return parent.start;
        case "block-map": {
          const it = parent.items[parent.items.length - 1];
          return it.sep ?? it.start;
        }
        case "block-seq":
          return parent.items[parent.items.length - 1].start;
        /* istanbul ignore next should not happen */
        default:
          return [];
      }
    }
    function getFirstKeyStartProps(prev) {
      if (prev.length === 0)
        return [];
      let i = prev.length;
      loop: while (--i >= 0) {
        switch (prev[i].type) {
          case "doc-start":
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
          case "newline":
            break loop;
        }
      }
      while (prev[++i]?.type === "space") {
      }
      return prev.splice(i, prev.length);
    }
    function arrayPushArray(target, source) {
      if (source.length < 1e5)
        Array.prototype.push.apply(target, source);
      else
        for (let i = 0; i < source.length; ++i)
          target.push(source[i]);
    }
    function fixFlowSeqItems(fc) {
      if (fc.start.type === "flow-seq-start") {
        for (const it of fc.items) {
          if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
            if (it.key)
              it.value = it.key;
            delete it.key;
            if (isFlowToken(it.value)) {
              if (it.value.end)
                arrayPushArray(it.value.end, it.sep);
              else
                it.value.end = it.sep;
            } else
              arrayPushArray(it.start, it.sep);
            delete it.sep;
          }
        }
      }
    }
    var Parser = class {
      /**
       * @param onNewLine - If defined, called separately with the start position of
       *   each new line (in `parse()`, including the start of input).
       */
      constructor(onNewLine) {
        this.atNewLine = true;
        this.atScalar = false;
        this.indent = 0;
        this.offset = 0;
        this.onKeyLine = false;
        this.stack = [];
        this.source = "";
        this.type = "";
        this.lexer = new lexer.Lexer();
        this.onNewLine = onNewLine;
      }
      /**
       * Parse `source` as a YAML stream.
       * If `incomplete`, a part of the last line may be left as a buffer for the next call.
       *
       * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
       *
       * @returns A generator of tokens representing each directive, document, and other structure.
       */
      *parse(source, incomplete = false) {
        if (this.onNewLine && this.offset === 0)
          this.onNewLine(0);
        for (const lexeme of this.lexer.lex(source, incomplete))
          yield* this.next(lexeme);
        if (!incomplete)
          yield* this.end();
      }
      /**
       * Advance the parser by the `source` of one lexical token.
       */
      *next(source) {
        this.source = source;
        if (node_process.env.LOG_TOKENS)
          console.log("|", cst.prettyToken(source));
        if (this.atScalar) {
          this.atScalar = false;
          yield* this.step();
          this.offset += source.length;
          return;
        }
        const type = cst.tokenType(source);
        if (!type) {
          const message = `Not a YAML token: ${source}`;
          yield* this.pop({ type: "error", offset: this.offset, message, source });
          this.offset += source.length;
        } else if (type === "scalar") {
          this.atNewLine = false;
          this.atScalar = true;
          this.type = "scalar";
        } else {
          this.type = type;
          yield* this.step();
          switch (type) {
            case "newline":
              this.atNewLine = true;
              this.indent = 0;
              if (this.onNewLine)
                this.onNewLine(this.offset + source.length);
              break;
            case "space":
              if (this.atNewLine && source[0] === " ")
                this.indent += source.length;
              break;
            case "explicit-key-ind":
            case "map-value-ind":
            case "seq-item-ind":
              if (this.atNewLine)
                this.indent += source.length;
              break;
            case "doc-mode":
            case "flow-error-end":
              return;
            default:
              this.atNewLine = false;
          }
          this.offset += source.length;
        }
      }
      /** Call at end of input to push out any remaining constructions */
      *end() {
        while (this.stack.length > 0)
          yield* this.pop();
      }
      get sourceToken() {
        const st = {
          type: this.type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
        return st;
      }
      *step() {
        const top = this.peek(1);
        if (this.type === "doc-end" && top?.type !== "doc-end") {
          while (this.stack.length > 0)
            yield* this.pop();
          this.stack.push({
            type: "doc-end",
            offset: this.offset,
            source: this.source
          });
          return;
        }
        if (!top)
          return yield* this.stream();
        switch (top.type) {
          case "document":
            return yield* this.document(top);
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return yield* this.scalar(top);
          case "block-scalar":
            return yield* this.blockScalar(top);
          case "block-map":
            return yield* this.blockMap(top);
          case "block-seq":
            return yield* this.blockSequence(top);
          case "flow-collection":
            return yield* this.flowCollection(top);
          case "doc-end":
            return yield* this.documentEnd(top);
        }
        yield* this.pop();
      }
      peek(n) {
        return this.stack[this.stack.length - n];
      }
      *pop(error) {
        const token = error ?? this.stack.pop();
        if (!token) {
          const message = "Tried to pop an empty stack";
          yield { type: "error", offset: this.offset, source: "", message };
        } else if (this.stack.length === 0) {
          yield token;
        } else {
          const top = this.peek(1);
          if (token.type === "block-scalar") {
            token.indent = "indent" in top ? top.indent : 0;
          } else if (token.type === "flow-collection" && top.type === "document") {
            token.indent = 0;
          }
          if (token.type === "flow-collection")
            fixFlowSeqItems(token);
          switch (top.type) {
            case "document":
              top.value = token;
              break;
            case "block-scalar":
              top.props.push(token);
              break;
            case "block-map": {
              const it = top.items[top.items.length - 1];
              if (it.value) {
                top.items.push({ start: [], key: token, sep: [] });
                this.onKeyLine = true;
                return;
              } else if (it.sep) {
                it.value = token;
              } else {
                Object.assign(it, { key: token, sep: [] });
                this.onKeyLine = !it.explicitKey;
                return;
              }
              break;
            }
            case "block-seq": {
              const it = top.items[top.items.length - 1];
              if (it.value)
                top.items.push({ start: [], value: token });
              else
                it.value = token;
              break;
            }
            case "flow-collection": {
              const it = top.items[top.items.length - 1];
              if (!it || it.value)
                top.items.push({ start: [], key: token, sep: [] });
              else if (it.sep)
                it.value = token;
              else
                Object.assign(it, { key: token, sep: [] });
              return;
            }
            /* istanbul ignore next should not happen */
            default:
              yield* this.pop();
              yield* this.pop(token);
          }
          if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
            const last = token.items[token.items.length - 1];
            if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
              if (top.type === "document")
                top.end = last.start;
              else
                top.items.push({ start: last.start });
              token.items.splice(-1, 1);
            }
          }
        }
      }
      *stream() {
        switch (this.type) {
          case "directive-line":
            yield { type: "directive", offset: this.offset, source: this.source };
            return;
          case "byte-order-mark":
          case "space":
          case "comment":
          case "newline":
            yield this.sourceToken;
            return;
          case "doc-mode":
          case "doc-start": {
            const doc = {
              type: "document",
              offset: this.offset,
              start: []
            };
            if (this.type === "doc-start")
              doc.start.push(this.sourceToken);
            this.stack.push(doc);
            return;
          }
        }
        yield {
          type: "error",
          offset: this.offset,
          message: `Unexpected ${this.type} token in YAML stream`,
          source: this.source
        };
      }
      *document(doc) {
        if (doc.value)
          return yield* this.lineEnd(doc);
        switch (this.type) {
          case "doc-start": {
            if (findNonEmptyIndex(doc.start) !== -1) {
              yield* this.pop();
              yield* this.step();
            } else
              doc.start.push(this.sourceToken);
            return;
          }
          case "anchor":
          case "tag":
          case "space":
          case "comment":
          case "newline":
            doc.start.push(this.sourceToken);
            return;
        }
        const bv = this.startBlockValue(doc);
        if (bv)
          this.stack.push(bv);
        else {
          yield {
            type: "error",
            offset: this.offset,
            message: `Unexpected ${this.type} token in YAML document`,
            source: this.source
          };
        }
      }
      *scalar(scalar) {
        if (this.type === "map-value-ind") {
          const prev = getPrevProps(this.peek(2));
          const start = getFirstKeyStartProps(prev);
          let sep;
          if (scalar.end) {
            sep = scalar.end;
            sep.push(this.sourceToken);
            delete scalar.end;
          } else
            sep = [this.sourceToken];
          const map = {
            type: "block-map",
            offset: scalar.offset,
            indent: scalar.indent,
            items: [{ start, key: scalar, sep }]
          };
          this.onKeyLine = true;
          this.stack[this.stack.length - 1] = map;
        } else
          yield* this.lineEnd(scalar);
      }
      *blockScalar(scalar) {
        switch (this.type) {
          case "space":
          case "comment":
          case "newline":
            scalar.props.push(this.sourceToken);
            return;
          case "scalar":
            scalar.source = this.source;
            this.atNewLine = true;
            this.indent = 0;
            if (this.onNewLine) {
              let nl = this.source.indexOf("\n") + 1;
              while (nl !== 0) {
                this.onNewLine(this.offset + nl);
                nl = this.source.indexOf("\n", nl) + 1;
              }
            }
            yield* this.pop();
            break;
          /* istanbul ignore next should not happen */
          default:
            yield* this.pop();
            yield* this.step();
        }
      }
      *blockMap(map) {
        const it = map.items[map.items.length - 1];
        switch (this.type) {
          case "newline":
            this.onKeyLine = false;
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              it.start.push(this.sourceToken);
            }
            return;
          case "space":
          case "comment":
            if (it.value) {
              map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              if (this.atIndentedComment(it.start, map.indent)) {
                const prev = map.items[map.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  map.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
        }
        if (this.indent >= map.indent) {
          const atMapIndent = !this.onKeyLine && this.indent === map.indent;
          const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
          let start = [];
          if (atNextItem && it.sep && !it.value) {
            const nl = [];
            for (let i = 0; i < it.sep.length; ++i) {
              const st = it.sep[i];
              switch (st.type) {
                case "newline":
                  nl.push(i);
                  break;
                case "space":
                  break;
                case "comment":
                  if (st.indent > map.indent)
                    nl.length = 0;
                  break;
                default:
                  nl.length = 0;
              }
            }
            if (nl.length >= 2)
              start = it.sep.splice(nl[1]);
          }
          switch (this.type) {
            case "anchor":
            case "tag":
              if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start });
                this.onKeyLine = true;
              } else if (it.sep) {
                it.sep.push(this.sourceToken);
              } else {
                it.start.push(this.sourceToken);
              }
              return;
            case "explicit-key-ind":
              if (!it.sep && !it.explicitKey) {
                it.start.push(this.sourceToken);
                it.explicitKey = true;
              } else if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start, explicitKey: true });
              } else {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: [this.sourceToken], explicitKey: true }]
                });
              }
              this.onKeyLine = true;
              return;
            case "map-value-ind":
              if (it.explicitKey) {
                if (!it.sep) {
                  if (includesToken(it.start, "newline")) {
                    Object.assign(it, { key: null, sep: [this.sourceToken] });
                  } else {
                    const start2 = getFirstKeyStartProps(it.start);
                    this.stack.push({
                      type: "block-map",
                      offset: this.offset,
                      indent: this.indent,
                      items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                    });
                  }
                } else if (it.value) {
                  map.items.push({ start: [], key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start, key: null, sep: [this.sourceToken] }]
                  });
                } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
                  const start2 = getFirstKeyStartProps(it.start);
                  const key = it.key;
                  const sep = it.sep;
                  sep.push(this.sourceToken);
                  delete it.key;
                  delete it.sep;
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: start2, key, sep }]
                  });
                } else if (start.length > 0) {
                  it.sep = it.sep.concat(start, this.sourceToken);
                } else {
                  it.sep.push(this.sourceToken);
                }
              } else {
                if (!it.sep) {
                  Object.assign(it, { key: null, sep: [this.sourceToken] });
                } else if (it.value || atNextItem) {
                  map.items.push({ start, key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: [], key: null, sep: [this.sourceToken] }]
                  });
                } else {
                  it.sep.push(this.sourceToken);
                }
              }
              this.onKeyLine = true;
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (atNextItem || it.value) {
                map.items.push({ start, key: fs, sep: [] });
                this.onKeyLine = true;
              } else if (it.sep) {
                this.stack.push(fs);
              } else {
                Object.assign(it, { key: fs, sep: [] });
                this.onKeyLine = true;
              }
              return;
            }
            default: {
              const bv = this.startBlockValue(map);
              if (bv) {
                if (bv.type === "block-seq") {
                  if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                    yield* this.pop({
                      type: "error",
                      offset: this.offset,
                      message: "Unexpected block-seq-ind on same line with key",
                      source: this.source
                    });
                    return;
                  }
                } else if (atMapIndent) {
                  map.items.push({ start });
                }
                this.stack.push(bv);
                return;
              }
            }
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *blockSequence(seq) {
        const it = seq.items[seq.items.length - 1];
        switch (this.type) {
          case "newline":
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                seq.items.push({ start: [this.sourceToken] });
            } else
              it.start.push(this.sourceToken);
            return;
          case "space":
          case "comment":
            if (it.value)
              seq.items.push({ start: [this.sourceToken] });
            else {
              if (this.atIndentedComment(it.start, seq.indent)) {
                const prev = seq.items[seq.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  seq.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
          case "anchor":
          case "tag":
            if (it.value || this.indent <= seq.indent)
              break;
            it.start.push(this.sourceToken);
            return;
          case "seq-item-ind":
            if (this.indent !== seq.indent)
              break;
            if (it.value || includesToken(it.start, "seq-item-ind"))
              seq.items.push({ start: [this.sourceToken] });
            else
              it.start.push(this.sourceToken);
            return;
        }
        if (this.indent > seq.indent) {
          const bv = this.startBlockValue(seq);
          if (bv) {
            this.stack.push(bv);
            return;
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *flowCollection(fc) {
        const it = fc.items[fc.items.length - 1];
        if (this.type === "flow-error-end") {
          let top;
          do {
            yield* this.pop();
            top = this.peek(1);
          } while (top?.type === "flow-collection");
        } else if (fc.end.length === 0) {
          switch (this.type) {
            case "comma":
            case "explicit-key-ind":
              if (!it || it.sep)
                fc.items.push({ start: [this.sourceToken] });
              else
                it.start.push(this.sourceToken);
              return;
            case "map-value-ind":
              if (!it || it.value)
                fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              return;
            case "space":
            case "comment":
            case "newline":
            case "anchor":
            case "tag":
              if (!it || it.value)
                fc.items.push({ start: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                it.start.push(this.sourceToken);
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (!it || it.value)
                fc.items.push({ start: [], key: fs, sep: [] });
              else if (it.sep)
                this.stack.push(fs);
              else
                Object.assign(it, { key: fs, sep: [] });
              return;
            }
            case "flow-map-end":
            case "flow-seq-end":
              fc.end.push(this.sourceToken);
              return;
          }
          const bv = this.startBlockValue(fc);
          if (bv)
            this.stack.push(bv);
          else {
            yield* this.pop();
            yield* this.step();
          }
        } else {
          const parent = this.peek(2);
          if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
            yield* this.pop();
            yield* this.step();
          } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            fixFlowSeqItems(fc);
            const sep = fc.end.splice(1, fc.end.length);
            sep.push(this.sourceToken);
            const map = {
              type: "block-map",
              offset: fc.offset,
              indent: fc.indent,
              items: [{ start, key: fc, sep }]
            };
            this.onKeyLine = true;
            this.stack[this.stack.length - 1] = map;
          } else {
            yield* this.lineEnd(fc);
          }
        }
      }
      flowScalar(type) {
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        return {
          type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
      }
      startBlockValue(parent) {
        switch (this.type) {
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return this.flowScalar(this.type);
          case "block-scalar-header":
            return {
              type: "block-scalar",
              offset: this.offset,
              indent: this.indent,
              props: [this.sourceToken],
              source: ""
            };
          case "flow-map-start":
          case "flow-seq-start":
            return {
              type: "flow-collection",
              offset: this.offset,
              indent: this.indent,
              start: this.sourceToken,
              items: [],
              end: []
            };
          case "seq-item-ind":
            return {
              type: "block-seq",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken] }]
            };
          case "explicit-key-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            start.push(this.sourceToken);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, explicitKey: true }]
            };
          }
          case "map-value-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, key: null, sep: [this.sourceToken] }]
            };
          }
        }
        return null;
      }
      atIndentedComment(start, indent) {
        if (this.type !== "comment")
          return false;
        if (this.indent <= indent)
          return false;
        return start.every((st) => st.type === "newline" || st.type === "space");
      }
      *documentEnd(docEnd) {
        if (this.type !== "doc-mode") {
          if (docEnd.end)
            docEnd.end.push(this.sourceToken);
          else
            docEnd.end = [this.sourceToken];
          if (this.type === "newline")
            yield* this.pop();
        }
      }
      *lineEnd(token) {
        switch (this.type) {
          case "comma":
          case "doc-start":
          case "doc-end":
          case "flow-seq-end":
          case "flow-map-end":
          case "map-value-ind":
            yield* this.pop();
            yield* this.step();
            break;
          case "newline":
            this.onKeyLine = false;
          // fallthrough
          case "space":
          case "comment":
          default:
            if (token.end)
              token.end.push(this.sourceToken);
            else
              token.end = [this.sourceToken];
            if (this.type === "newline")
              yield* this.pop();
        }
      }
    };
    exports.Parser = Parser;
  }
});

// node_modules/yaml/dist/public-api.js
var require_public_api = __commonJS({
  "node_modules/yaml/dist/public-api.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var errors = require_errors();
    var log = require_log();
    var identity = require_identity();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    function parseOptions(options) {
      const prettyErrors = options.prettyErrors !== false;
      const lineCounter$1 = options.lineCounter || prettyErrors && new lineCounter.LineCounter() || null;
      return { lineCounter: lineCounter$1, prettyErrors };
    }
    function parseAllDocuments(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      const docs = Array.from(composer$1.compose(parser$1.parse(source)));
      if (prettyErrors && lineCounter2)
        for (const doc of docs) {
          doc.errors.forEach(errors.prettifyError(source, lineCounter2));
          doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
        }
      if (docs.length > 0)
        return docs;
      return Object.assign([], { empty: true }, composer$1.streamInfo());
    }
    function parseDocument(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      let doc = null;
      for (const _doc of composer$1.compose(parser$1.parse(source), true, source.length)) {
        if (!doc)
          doc = _doc;
        else if (doc.options.logLevel !== "silent") {
          doc.errors.push(new errors.YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
          break;
        }
      }
      if (prettyErrors && lineCounter2) {
        doc.errors.forEach(errors.prettifyError(source, lineCounter2));
        doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
      }
      return doc;
    }
    function parse(src, reviver, options) {
      let _reviver = void 0;
      if (typeof reviver === "function") {
        _reviver = reviver;
      } else if (options === void 0 && reviver && typeof reviver === "object") {
        options = reviver;
      }
      const doc = parseDocument(src, options);
      if (!doc)
        return null;
      doc.warnings.forEach((warning) => log.warn(doc.options.logLevel, warning));
      if (doc.errors.length > 0) {
        if (doc.options.logLevel !== "silent")
          throw doc.errors[0];
        else
          doc.errors = [];
      }
      return doc.toJS(Object.assign({ reviver: _reviver }, options));
    }
    function stringify(value, replacer, options) {
      let _replacer = null;
      if (typeof replacer === "function" || Array.isArray(replacer)) {
        _replacer = replacer;
      } else if (options === void 0 && replacer) {
        options = replacer;
      }
      if (typeof options === "string")
        options = options.length;
      if (typeof options === "number") {
        const indent = Math.round(options);
        options = indent < 1 ? void 0 : indent > 8 ? { indent: 8 } : { indent };
      }
      if (value === void 0) {
        const { keepUndefined } = options ?? replacer ?? {};
        if (!keepUndefined)
          return void 0;
      }
      if (identity.isDocument(value) && !_replacer)
        return value.toString(options);
      return new Document.Document(value, _replacer, options).toString(options);
    }
    exports.parse = parse;
    exports.parseAllDocuments = parseAllDocuments;
    exports.parseDocument = parseDocument;
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/index.js
var require_dist = __commonJS({
  "node_modules/yaml/dist/index.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var Schema = require_Schema();
    var errors = require_errors();
    var Alias = require_Alias();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var cst = require_cst();
    var lexer = require_lexer();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    var publicApi = require_public_api();
    var visit = require_visit();
    exports.Composer = composer.Composer;
    exports.Document = Document.Document;
    exports.Schema = Schema.Schema;
    exports.YAMLError = errors.YAMLError;
    exports.YAMLParseError = errors.YAMLParseError;
    exports.YAMLWarning = errors.YAMLWarning;
    exports.Alias = Alias.Alias;
    exports.isAlias = identity.isAlias;
    exports.isCollection = identity.isCollection;
    exports.isDocument = identity.isDocument;
    exports.isMap = identity.isMap;
    exports.isNode = identity.isNode;
    exports.isPair = identity.isPair;
    exports.isScalar = identity.isScalar;
    exports.isSeq = identity.isSeq;
    exports.Pair = Pair.Pair;
    exports.Scalar = Scalar.Scalar;
    exports.YAMLMap = YAMLMap.YAMLMap;
    exports.YAMLSeq = YAMLSeq.YAMLSeq;
    exports.CST = cst;
    exports.Lexer = lexer.Lexer;
    exports.LineCounter = lineCounter.LineCounter;
    exports.Parser = parser.Parser;
    exports.parse = publicApi.parse;
    exports.parseAllDocuments = publicApi.parseAllDocuments;
    exports.parseDocument = publicApi.parseDocument;
    exports.stringify = publicApi.stringify;
    exports.visit = visit.visit;
    exports.visitAsync = visit.visitAsync;
  }
});

// src/index.ts
import { spawn as spawn3 } from "node:child_process";

// src/adapters/adapter-manager.ts
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// src/logcat/parser.ts
var LOG_LEVEL_PRIORITY = {
  V: 0,
  D: 1,
  I: 2,
  W: 3,
  E: 4,
  F: 5
};
var THREADTIME_REGEX = /^(\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3,6})\s+(\d+)\s+(\d+)\s+([VDIWEFSA])\s+(.*?)\s*:(?:\s(.*)|$)$/;
function hasSameStructuredFields(a, b) {
  return a.timestamp === b.timestamp && a.pid === b.pid && a.tid === b.tid && a.level === b.level && a.tag === b.tag && a.message === b.message;
}
function buildThreadTimeLine(entry) {
  return `${entry.timestamp} ${String(entry.pid).padStart(5, " ")} ${String(entry.tid).padStart(5, " ")} ${entry.level} ${entry.tag}: ${entry.message}`;
}
function parseThreadTimeLine(line) {
  const match = THREADTIME_REGEX.exec(line);
  if (!match) {
    return null;
  }
  const [, timestamp, pidText, tidText, rawLevel, tag, message] = match;
  const level = rawLevel === "S" || rawLevel === "A" ? "F" : rawLevel;
  return {
    raw: line,
    timestamp,
    pid: Number.parseInt(pidText, 10),
    tid: Number.parseInt(tidText, 10),
    level,
    tag: tag.trim(),
    message: message ?? ""
  };
}
function matchesFilter(entry, criteria) {
  if (LOG_LEVEL_PRIORITY[entry.level] < LOG_LEVEL_PRIORITY[criteria.minLevel]) {
    return false;
  }
  if (criteria.activePids !== null && !criteria.activePids.has(entry.pid)) {
    return false;
  }
  if (criteria.tags.size > 0 && !criteria.tags.has(entry.tag)) {
    return false;
  }
  return true;
}
function formatLogEntry(entry) {
  let line;
  if (!entry.raw) {
    line = buildThreadTimeLine(entry);
  } else {
    const parsedRaw = parseThreadTimeLine(entry.raw);
    if (!parsedRaw || hasSameStructuredFields(entry, parsedRaw)) {
      line = entry.raw;
    } else {
      line = buildThreadTimeLine(entry);
    }
  }
  if (entry.meta && Object.keys(entry.meta).length > 0) {
    return `${line} | meta=${JSON.stringify(entry.meta)}`;
  }
  return line;
}

// src/adapters/adapter-manager.ts
var MAX_VERBOSE_PLUGIN_ERRORS = 5;
var PLUGIN_ERROR_SUMMARY_INTERVAL = 1e3;
function normalizeParserModule(moduleExports, scriptPath) {
  const fallbackName = path.basename(scriptPath);
  const candidate = moduleExports.default ?? moduleExports.plugin;
  if (typeof candidate === "function") {
    return {
      name: fallbackName,
      onLogEntry: candidate
    };
  }
  if (typeof candidate === "object" && candidate !== null && "onLogEntry" in candidate && typeof candidate.onLogEntry === "function") {
    const obj = candidate;
    return {
      name: typeof obj.name === "string" && obj.name.trim() ? obj.name.trim() : fallbackName,
      onSessionStart: obj.onSessionStart,
      onLogEntry: obj.onLogEntry,
      onSessionEnd: obj.onSessionEnd
    };
  }
  throw new Error(
    `\u89E3\u6790\u811A\u672C "${scriptPath}" \u672A\u5BFC\u51FA\u5408\u6CD5\u7684\u63D2\u4EF6\u5BF9\u8C61\u6216\u51FD\u6570\uFF08\u9700\u5305\u542B default / plugin \u5BFC\u51FA\uFF09\u3002`
  );
}
function formatErrorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
var AdapterManager = class {
  parsers = [];
  panelAdapters = [];
  panelConfig;
  /** 会话内每个解析插件/面板适配器的错误计数，用于限流告警 */
  errorCounts = /* @__PURE__ */ new Map();
  constructor(panelConfig) {
    this.panelConfig = panelConfig;
  }
  /**
   * 已加载的外部解析插件名称列表。
   */
  get loadedParserNames() {
    return this.parsers.map((plugin) => plugin.name);
  }
  /**
   * 按配置路径列表动态加载所有外部解析脚本。
   */
  async loadParsers(parserPaths) {
    this.parsers.length = 0;
    for (const scriptPath of parserPaths) {
      if (!existsSync(scriptPath)) {
        throw new Error(`\u914D\u7F6E\u7684\u89E3\u6790\u811A\u672C\u4E0D\u5B58\u5728\uFF1A${scriptPath}`);
      }
      const moduleUrl = pathToFileURL(scriptPath).href;
      const loadedModule = await import(moduleUrl);
      const plugin = normalizeParserModule(loadedModule, scriptPath);
      this.parsers.push(plugin);
      console.log(`[adapters] \u5DF2\u52A0\u8F7D\u89E3\u6790\u63D2\u4EF6\uFF1A${plugin.name} (${scriptPath})`);
    }
    if (this.panelConfig.enabled) {
      console.log(
        `[adapters] \u9762\u677F\u6269\u5C55\u914D\u7F6E\u5DF2\u5F00\u542F\uFF08${this.panelConfig.host}:${this.panelConfig.port}\uFF09\uFF0C\u5F53\u524D\u4E3A\u63A5\u53E3\u9884\u7559\u9636\u6BB5\u3002`
      );
    }
  }
  /**
   * 注册实时面板适配器（供后续 Web/WebSocket 面板扩展调用）。
   */
  registerPanelAdapter(adapter) {
    this.panelAdapters.push(adapter);
  }
  /**
   * 启动所有已注册的实时面板适配器（单适配器异常隔离）。
   */
  async startPanels() {
    for (const panel of this.panelAdapters) {
      try {
        await panel.start?.();
      } catch (error) {
        console.error(
          `[adapters] \u9762\u677F\u9002\u914D\u5668 "${panel.name}" \u542F\u52A8\u5931\u8D25\uFF1A${formatErrorMessage(error)}`
        );
      }
    }
  }
  /**
   * 停止所有已注册的实时面板适配器（单适配器异常隔离）。
   */
  async stopPanels() {
    for (const panel of this.panelAdapters) {
      try {
        await panel.stop?.();
      } catch (error) {
        console.error(
          `[adapters] \u9762\u677F\u9002\u914D\u5668 "${panel.name}" \u505C\u6B62\u5931\u8D25\uFF1A${formatErrorMessage(error)}`
        );
      }
    }
  }
  /**
   * 通知所有插件与面板适配器会话开始，并重置错误限流计数。
   */
  async notifySessionStart(ctx) {
    this.errorCounts.clear();
    for (const parser of this.parsers) {
      try {
        await parser.onSessionStart?.(ctx);
      } catch (error) {
        console.error(
          `[adapters] \u89E3\u6790\u63D2\u4EF6 "${parser.name}" onSessionStart \u5F02\u5E38\uFF1A${formatErrorMessage(error)}`
        );
      }
    }
    for (const panel of this.panelAdapters) {
      try {
        await panel.onSessionStart?.(ctx);
      } catch (error) {
        console.error(
          `[adapters] \u9762\u677F\u9002\u914D\u5668 "${panel.name}" onSessionStart \u5F02\u5E38\uFF1A${formatErrorMessage(error)}`
        );
      }
    }
  }
  /**
   * 将单条日志依次送入所有解析插件进行清洗/改写/丢弃，并分发给面板适配器。
   * - 支持双向同步结构化字段与 `raw` 文本（含返回新对象与原地修改两种写法）；
   * - 单个插件或面板适配器抛出异常时隔离错误并继续流转后续管线。
   *
   * @returns 最终应写入磁盘的日志条目；若任一插件返回 `null` 则返回 `null` 表示丢弃
   */
  async processEntry(entry, ctx) {
    let current = entry;
    for (const parser of this.parsers) {
      const prevSnapshot = {
        raw: current.raw,
        timestamp: current.timestamp,
        pid: current.pid,
        tid: current.tid,
        level: current.level,
        tag: current.tag,
        message: current.message
      };
      let result;
      try {
        result = await parser.onLogEntry(current, ctx);
      } catch (error) {
        this.reportPluginError("parser", parser.name, error);
        continue;
      }
      if (result === null) {
        return null;
      }
      const candidate = result === void 0 ? current : result;
      const fieldsChanged = !hasSameStructuredFields(prevSnapshot, candidate);
      const rawChanged = candidate.raw !== prevSnapshot.raw;
      if (fieldsChanged && !rawChanged) {
        current = {
          ...candidate,
          raw: buildThreadTimeLine(candidate)
        };
      } else if (rawChanged && !fieldsChanged) {
        const parsedRaw = parseThreadTimeLine(candidate.raw);
        if (parsedRaw) {
          current = candidate.meta !== void 0 ? { ...parsedRaw, meta: candidate.meta } : parsedRaw;
        } else {
          current = candidate;
        }
      } else {
        current = candidate;
      }
    }
    for (const panel of this.panelAdapters) {
      try {
        await panel.onLogEntry?.(current, ctx);
      } catch (error) {
        this.reportPluginError("panel", panel.name, error);
      }
    }
    return current;
  }
  /**
   * 通知所有插件与面板适配器会话结束。
   */
  async notifySessionEnd(ctx) {
    for (const parser of this.parsers) {
      try {
        await parser.onSessionEnd?.(ctx);
      } catch (error) {
        console.error(
          `[adapters] \u89E3\u6790\u63D2\u4EF6 "${parser.name}" onSessionEnd \u5F02\u5E38\uFF1A${formatErrorMessage(error)}`
        );
      }
    }
    for (const panel of this.panelAdapters) {
      try {
        await panel.onSessionEnd?.(ctx);
      } catch (error) {
        console.error(
          `[adapters] \u9762\u677F\u9002\u914D\u5668 "${panel.name}" onSessionEnd \u5F02\u5E38\uFF1A${formatErrorMessage(error)}`
        );
      }
    }
  }
  /**
   * 对高频逐行异常执行限流告警，避免坏插件刷爆终端输出。
   */
  reportPluginError(kind, name, error) {
    const key = `${kind}:${name}`;
    const count = (this.errorCounts.get(key) ?? 0) + 1;
    this.errorCounts.set(key, count);
    const label = kind === "parser" ? "\u89E3\u6790\u63D2\u4EF6" : "\u9762\u677F\u9002\u914D\u5668";
    if (count <= MAX_VERBOSE_PLUGIN_ERRORS) {
      console.error(
        `[adapters] ${label} "${name}" \u5904\u7406\u65E5\u5FD7\u5F02\u5E38\uFF08\u7B2C ${count} \u6B21\uFF0C\u5DF2\u8DF3\u8FC7\u8BE5\u63D2\u4EF6\uFF09\uFF1A${formatErrorMessage(error)}`
      );
    } else if (count % PLUGIN_ERROR_SUMMARY_INTERVAL === 0) {
      console.error(
        `[adapters] ${label} "${name}" \u5728\u5F53\u524D\u4F1A\u8BDD\u4E2D\u5DF2\u7D2F\u8BA1\u5F02\u5E38 ${count} \u6B21\uFF0C\u6700\u8FD1\u9519\u8BEF\uFF1A${formatErrorMessage(error)}`
      );
    }
  }
};

// src/adb/device-discovery.ts
var GETPROP_LINE_REGEX = /^\[([^\]]+)\]: \[(.*)\]$/;
var EMULATOR_SERIAL_REGEX = /^emulator-\d+$/i;
var MDNS_TCP_SERIAL_REGEX = /\._adb(?:-[a-z0-9-]+)?\._tcp\.?$/i;
var HOST_PORT_SERIAL_REGEX = /^(\[[^\]]+\]|[^:\s]+):\d+$/;
function classifyConnectionType(serial) {
  const trimmed = serial.trim();
  if (EMULATOR_SERIAL_REGEX.test(trimmed)) {
    return "emulator";
  }
  if (MDNS_TCP_SERIAL_REGEX.test(trimmed) || HOST_PORT_SERIAL_REGEX.test(trimmed)) {
    return "tcp";
  }
  return "usb";
}
function parseGetpropOutput(output) {
  const props = {};
  for (const line of output.split(/\r?\n/)) {
    const match = GETPROP_LINE_REGEX.exec(line.trim());
    if (!match) {
      continue;
    }
    const key = match[1].trim();
    const value = match[2].trim();
    if (key) {
      props[key] = value;
    }
  }
  return props;
}
function nonEmpty(value) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : void 0;
}
function buildDisplayName(manufacturer, model, deviceCode, serial) {
  if (manufacturer && model) {
    if (model.toLowerCase().startsWith(manufacturer.toLowerCase())) {
      return model;
    }
    return `${manufacturer} ${model}`;
  }
  return model ?? manufacturer ?? deviceCode ?? serial;
}
function mapAdbDevice(raw, props) {
  const rawModel = nonEmpty(raw.model);
  const product = nonEmpty(raw.product);
  const deviceCode = nonEmpty(raw.device);
  const manufacturer = nonEmpty(props?.["ro.product.manufacturer"]) ?? nonEmpty(props?.["ro.product.brand"]);
  const fallbackModel = rawModel ? rawModel.replaceAll("_", " ") : void 0;
  const model = nonEmpty(props?.["ro.product.marketname"]) ?? nonEmpty(props?.["ro.product.model"]) ?? fallbackModel;
  const androidVersion = nonEmpty(props?.["ro.build.version.release"]);
  const abi = nonEmpty(props?.["ro.product.cpu.abi"]);
  const rawSdk = nonEmpty(props?.["ro.build.version.sdk"]);
  let sdkInt;
  if (rawSdk) {
    const parsedSdk = Number.parseInt(rawSdk, 10);
    if (Number.isInteger(parsedSdk) && parsedSdk > 0) {
      sdkInt = parsedSdk;
    }
  }
  return {
    serial: raw.serial,
    state: raw.state,
    transportId: raw.transportId,
    connectionType: classifyConnectionType(raw.serial),
    ...rawModel !== void 0 ? { rawModel } : {},
    ...product !== void 0 ? { product } : {},
    ...deviceCode !== void 0 ? { deviceCode } : {},
    ...manufacturer !== void 0 ? { manufacturer } : {},
    ...model !== void 0 ? { model } : {},
    ...androidVersion !== void 0 ? { androidVersion } : {},
    ...sdkInt !== void 0 ? { sdkInt } : {},
    ...abi !== void 0 ? { abi } : {},
    displayName: buildDisplayName(manufacturer, model, deviceCode, raw.serial)
  };
}
function sortDiscoveredDevices(devices) {
  return [...devices].sort((a, b) => {
    const aReady = a.state === "device" ? 0 : 1;
    const bReady = b.state === "device" ? 0 : 1;
    if (aReady !== bReady) {
      return aReady - bReady;
    }
    return a.serial.localeCompare(b.serial);
  });
}
function diffDiscoveredDevices(previous, next) {
  const prevMap = /* @__PURE__ */ new Map();
  for (const device of previous) {
    prevMap.set(device.serial, device);
  }
  const nextMap = /* @__PURE__ */ new Map();
  for (const device of next) {
    nextMap.set(device.serial, device);
  }
  const added = [];
  const removed = [];
  const updated = [];
  for (const device of next) {
    const prev = prevMap.get(device.serial);
    if (!prev) {
      added.push(device);
    } else if (prev.state !== device.state || prev.transportId !== device.transportId) {
      updated.push({ previous: prev, current: device });
    }
  }
  for (const prev of previous) {
    if (!nextMap.has(prev.serial)) {
      removed.push(prev);
    }
  }
  return {
    devices: next,
    added,
    removed,
    updated
  };
}
function formatAndroidVersionLabel(device) {
  if (device.androidVersion && device.sdkInt) {
    return `Android ${device.androidVersion} (API ${device.sdkInt})`;
  }
  if (device.androidVersion) {
    return `Android ${device.androidVersion}`;
  }
  if (device.state === "unauthorized") {
    return "\u8BF7\u5728\u624B\u673A\u4E0A\u786E\u8BA4 USB \u8C03\u8BD5\u6388\u6743";
  }
  if (device.state === "offline") {
    return "\u8BBE\u5907\u79BB\u7EBF\uFF0C\u8BF7\u91CD\u65B0\u63D2\u62D4\u6216\u91CD\u8FDE";
  }
  return "-";
}
function formatDiscoveredDevicesTable(devices) {
  if (devices.length === 0) {
    return "\u672A\u68C0\u6D4B\u5230\u4EFB\u4F55 Android \u8BBE\u5907\u3002\n\u8BF7\u786E\u8BA4\u5DF2\u5F00\u542F USB \u8C03\u8BD5\u5E76\u8FDE\u63A5\u6570\u636E\u7EBF\uFF0C\u6216\u5DF2\u901A\u8FC7 adb connect \u8FDE\u63A5\u65E0\u7EBF\u8BBE\u5907\u3002";
  }
  const rows = devices.map((device, index) => [
    `[${index + 1}]`,
    device.serial,
    device.state,
    device.connectionType,
    device.displayName,
    formatAndroidVersionLabel(device)
  ]);
  const headers = ["#", "SERIAL", "STATE", "TYPE", "DEVICE", "INFO"];
  const colWidths = headers.map(
    (header, colIdx) => Math.max(header.length, ...rows.map((row) => row[colIdx].length))
  );
  const formatRow = (cols) => cols.map((col, idx) => idx === cols.length - 1 ? col : col.padEnd(colWidths[idx])).join("  ");
  const lines = [
    formatRow(headers),
    ...rows.map((row) => formatRow(row))
  ];
  return lines.join("\n");
}
function toSerializableDevices(devices) {
  return devices.map((device) => ({
    ...device,
    transportId: device.transportId.toString()
  }));
}
function serializeDiscoveredDevicesJson(devices) {
  return JSON.stringify(toSerializableDevices(devices), null, 2);
}

// src/adb/device-selector.ts
import { createInterface } from "node:readline/promises";
function formatOnlineSummary(devices) {
  return devices.map((device) => `${device.serial} (${device.connectionType}, ${device.displayName})`).join("\u3001");
}
function writeLine(output, text) {
  output.write(`${text}
`);
}
function renderMenu(output, candidates, transport) {
  const ready = candidates.filter((device) => device.state === "device");
  const unready = candidates.filter((device) => device.state !== "device");
  writeLine(
    output,
    transport === "any" ? "\n\u8BF7\u9009\u62E9\u76EE\u6807 Android \u8BBE\u5907\uFF1A" : `
\u8BF7\u9009\u62E9\u76EE\u6807 Android \u8BBE\u5907\uFF08\u4EC5\u663E\u793A ${transport} \u8FDE\u63A5\uFF09\uFF1A`
  );
  if (ready.length > 0) {
    ready.forEach((device, idx) => {
      writeLine(
        output,
        `  [${idx + 1}] ${device.serial}  (${device.connectionType})  ${device.displayName}  ${formatAndroidVersionLabel(device)}`
      );
    });
  } else {
    writeLine(output, "  \uFF08\u5F53\u524D\u6CA1\u6709\u5C31\u7EEA\u7684\u5728\u7EBF\u8BBE\u5907\uFF09");
  }
  for (const device of unready) {
    const hint = device.state === "unauthorized" ? "\u8BF7\u5728\u624B\u673A\u4E0A\u5141\u8BB8 USB \u8C03\u8BD5\u540E\u8F93\u5165 r \u5237\u65B0" : "\u8BBE\u5907\u79BB\u7EBF\uFF0C\u8BF7\u91CD\u65B0\u63D2\u62D4\u6216\u91CD\u8FDE\u540E\u8F93\u5165 r \u5237\u65B0";
    writeLine(output, `  [-] ${device.serial}  ${device.state}  ${hint}`);
  }
  return { ready, unready };
}
function filterByTransport(devices, transport) {
  return transport === "any" ? [...devices] : devices.filter((device) => device.connectionType === transport);
}
async function promptDeviceSelection(listDevicesFn, options, initialDevices) {
  const input = options.input ?? process.stdin;
  const output = options.output ?? process.stdout;
  const rl = createInterface({ input, output });
  const lineQueue = [];
  let closed = false;
  let waitingResolve = null;
  rl.on("line", (line) => {
    if (waitingResolve) {
      const resolve = waitingResolve;
      waitingResolve = null;
      resolve(line);
    } else {
      lineQueue.push(line);
    }
  });
  rl.on("close", () => {
    closed = true;
    if (waitingResolve) {
      const resolve = waitingResolve;
      waitingResolve = null;
      resolve(null);
    }
  });
  const readNextLine = async (promptText) => {
    output.write(promptText);
    if (lineQueue.length > 0) {
      return lineQueue.shift() ?? null;
    }
    if (closed) {
      return null;
    }
    return new Promise((resolve) => {
      waitingResolve = resolve;
    });
  };
  let candidates = initialDevices ? filterByTransport(initialDevices, options.transport) : filterByTransport(await listDevicesFn(), options.transport);
  try {
    while (true) {
      const { ready } = renderMenu(output, candidates, options.transport);
      const promptText = ready.length > 0 ? "\u8BF7\u8F93\u5165\u7F16\u53F7\u6216\u5E8F\u5217\u53F7\uFF08\u56DE\u8F66\u9ED8\u8BA4 [1]\uFF0Cr \u5237\u65B0\uFF0Cq \u9000\u51FA\uFF09: " : "\u6682\u65E0\u5728\u7EBF\u8BBE\u5907\uFF08\u56DE\u8F66\u6216 r \u5237\u65B0\uFF0Cq \u9000\u51FA\uFF09: ";
      const rawAnswer = await readNextLine(promptText);
      if (rawAnswer === null) {
        return { kind: "cancelled" };
      }
      const answer = rawAnswer.trim();
      if (answer.toLowerCase() === "q") {
        return { kind: "cancelled" };
      }
      if (answer.toLowerCase() === "r") {
        candidates = filterByTransport(await listDevicesFn(), options.transport);
        continue;
      }
      if (answer === "") {
        if (ready.length > 0) {
          return { kind: "selected", device: ready[0] };
        }
        candidates = filterByTransport(await listDevicesFn(), options.transport);
        continue;
      }
      const bySerial = ready.find((device) => device.serial === answer);
      if (bySerial) {
        return { kind: "selected", device: bySerial };
      }
      if (/^\d+$/.test(answer)) {
        const index = Number.parseInt(answer, 10) - 1;
        if (index >= 0 && index < ready.length) {
          return { kind: "selected", device: ready[index] };
        }
      }
      writeLine(output, `\u65E0\u6548\u8F93\u5165 "${answer}"\uFF0C\u8BF7\u91CD\u65B0\u8F93\u5165\u3002`);
    }
  } finally {
    rl.close();
  }
}
async function resolveTargetDevice(listDevicesFn, options) {
  const isTty = options.isInteractiveTerminal ?? Boolean(process.stdin.isTTY && process.stdout.isTTY);
  const serial = options.serial?.trim() ?? "";
  if (options.forceInteractive) {
    if (!isTty) {
      throw new Error(
        "\u5F53\u524D\u4E0D\u662F\u4EA4\u4E92\u5F0F\u7EC8\u7AEF\uFF0C\u65E0\u6CD5\u4F7F\u7528 --select \u4EA4\u4E92\u9009\u8BBE\u5907\uFF1B\u8BF7\u6539\u7528 --serial <\u5E8F\u5217\u53F7> \u6307\u5B9A\u76EE\u6807\u8BBE\u5907\u3002"
      );
    }
    return promptDeviceSelection(listDevicesFn, options);
  }
  const allDevices = await listDevicesFn();
  if (serial) {
    const onlineAll = allDevices.filter((device) => device.state === "device");
    const target = allDevices.find((device) => device.serial === serial);
    if (!target) {
      return {
        kind: "wait",
        message: `[adb] \u672A\u627E\u5230\u6307\u5B9A\u5E8F\u5217\u53F7\u8BBE\u5907 ${serial}\uFF0C\u5F53\u524D\u5728\u7EBF\uFF1A${onlineAll.map((d) => d.serial).join(", ") || "\u65E0"}\uFF0C\u7B49\u5F85\u8FDE\u63A5...`
      };
    }
    if (options.transport !== "any" && target.connectionType !== options.transport) {
      throw new Error(
        `\u8BBE\u5907 ${target.serial} \u7684\u8FDE\u63A5\u7C7B\u578B\u4E3A ${target.connectionType}\uFF0C\u4E0E\u5F53\u524D\u9650\u5236 --${options.transport} / device.transport=${options.transport} \u4E0D\u5339\u914D\u3002`
      );
    }
    if (target.state !== "device") {
      return {
        kind: "wait",
        message: `[adb] \u76EE\u6807\u8BBE\u5907 ${target.serial} \u5F53\u524D\u72B6\u6001\u4E3A ${target.state}\uFF0C\u7B49\u5F85\u53D8\u4E3A device...`
      };
    }
    return { kind: "selected", device: target };
  }
  const candidates = filterByTransport(allDevices, options.transport);
  const online = candidates.filter((device) => device.state === "device");
  if (online.length === 0) {
    if (candidates.length === 0) {
      return {
        kind: "wait",
        message: options.transport === "any" ? "[adb] \u5F53\u524D\u672A\u68C0\u6D4B\u5230\u4EFB\u4F55\u8BBE\u5907\uFF0C\u7B49\u5F85\u8FDE\u63A5..." : `[adb] \u5F53\u524D\u672A\u68C0\u6D4B\u5230\u8FDE\u63A5\u7C7B\u578B\u4E3A ${options.transport} \u7684\u8BBE\u5907\uFF0C\u7B49\u5F85\u8FDE\u63A5...`
      };
    }
    return {
      kind: "wait",
      message: `[adb] \u68C0\u6D4B\u5230\u8BBE\u5907\u4F46\u5747\u672A\u5904\u4E8E\u5C31\u7EEA\u72B6\u6001\uFF08${candidates.map((d) => `${d.serial}:${d.state}`).join(", ")}\uFF09\uFF0C\u8BF7\u5728\u624B\u673A\u4E0A\u786E\u8BA4 USB \u8C03\u8BD5\u6388\u6743\u3002`
    };
  }
  if (online.length === 1) {
    return { kind: "selected", device: online[0] };
  }
  if (options.onMultiple === "first") {
    const output = options.output ?? process.stdout;
    writeLine(
      output,
      `[adb] \u68C0\u6D4B\u5230\u591A\u53F0\u5728\u7EBF\u8BBE\u5907\uFF08${online.map((d) => d.serial).join(", ")}\uFF09\uFF0C\u6309\u7B56\u7565 onMultiple=first \u81EA\u52A8\u9009\u62E9\u9996\u53F0\uFF1A${online[0].serial}`
    );
    return { kind: "selected", device: online[0] };
  }
  if (options.onMultiple === "error") {
    throw new Error(
      `\u68C0\u6D4B\u5230\u591A\u53F0\u5728\u7EBF\u8BBE\u5907\uFF1A${formatOnlineSummary(online)}\u3002\u8BF7\u4F7F\u7528 --serial <\u5E8F\u5217\u53F7> \u6216 --select \u660E\u786E\u9009\u62E9\u76EE\u6807\u8BBE\u5907\u3002`
    );
  }
  if (isTty) {
    return promptDeviceSelection(listDevicesFn, options, candidates);
  }
  throw new Error(
    `\u68C0\u6D4B\u5230\u591A\u53F0\u5728\u7EBF\u8BBE\u5907\u4E14\u5F53\u524D\u4E3A\u975E\u4EA4\u4E92\u7EC8\u7AEF\uFF1A${formatOnlineSummary(online)}\u3002\u8BF7\u901A\u8FC7 --serial <\u5E8F\u5217\u53F7> \u6307\u5B9A\u8BBE\u5907\uFF0C\u6216\u5728 config.yaml \u4E2D\u5C06 device.onMultiple \u8BBE\u4E3A "first"\u3002`
  );
}

// src/adb/server-manager.ts
import { execFileSync as execFileSync2, spawn } from "node:child_process";
import { existsSync as existsSync4 } from "node:fs";

// node_modules/@yume-chan/async/esm/promise-resolver.js
var PromiseResolver = class {
  #promise;
  get promise() {
    return this.#promise;
  }
  #resolve;
  #reject;
  #state = "running";
  get state() {
    return this.#state;
  }
  constructor() {
    this.#promise = new Promise((resolve, reject) => {
      this.#resolve = resolve;
      this.#reject = reject;
    });
  }
  resolve = (value) => {
    this.#resolve(value);
    this.#state = "resolved";
  };
  reject = (reason) => {
    this.#reject(reason);
    this.#state = "rejected";
  };
};

// node_modules/@yume-chan/async/esm/maybe-promise.js
function isPromiseLike(value) {
  return typeof value === "object" && value !== null && "then" in value;
}

// node_modules/@yume-chan/struct/esm/bipedal.js
function advance(iterator, next) {
  while (true) {
    const { done, value } = iterator.next(next);
    if (done) {
      return value;
    }
    if (isPromiseLike(value)) {
      return value.then((value2) => advance(iterator, { resolved: value2 }), (error) => advance(iterator, { error }));
    }
    next = value;
  }
}
// @__NO_SIDE_EFFECTS__
function bipedal(fn, bindThis) {
  function result(...args) {
    const iterator = fn.call(this, function* (value) {
      if (isPromiseLike(value)) {
        const result2 = yield value;
        if ("resolved" in result2) {
          return result2.resolved;
        } else {
          throw result2.error;
        }
      }
      return value;
    }, ...args);
    return advance(iterator, void 0);
  }
  if (bindThis) {
    return result.bind(bindThis);
  } else {
    return result;
  }
}

// node_modules/@yume-chan/struct/esm/field/serialize.js
function defaultFieldSerializer(serializer) {
  return (source, context) => {
    if ("buffer" in context) {
      const buffer2 = serializer(source, context);
      context.buffer.set(buffer2, context.index);
      return buffer2.length;
    } else {
      return serializer(source, context);
    }
  };
}
function byobFieldSerializer(size, serializer) {
  return (source, context) => {
    if ("buffer" in context) {
      context.index ??= 0;
      serializer(source, context);
      return size;
    } else {
      const buffer2 = new Uint8Array(size);
      serializer(source, {
        buffer: buffer2,
        index: 0,
        littleEndian: context.littleEndian
      });
      return buffer2;
    }
  };
}

// node_modules/@yume-chan/struct/esm/field/factory.js
// @__NO_SIDE_EFFECTS__
function _field(size, type, serialize, deserialize, options) {
  const field2 = {
    size,
    type,
    serialize: type === "default" ? defaultFieldSerializer(serialize) : byobFieldSerializer(size, serialize),
    deserialize: bipedal(deserialize),
    omitInit: options?.omitInit
  };
  if (options?.init) {
    field2.init = options.init;
  }
  return field2;
}
var field = _field;

// node_modules/@yume-chan/struct/esm/buffer.js
var EmptyUint8Array = new Uint8Array(0);
function copyMaybeDifferentLength(dest, source, index, length) {
  if (source.length < length) {
    dest.set(source, index);
    dest.fill(0, index + source.length, index + length);
  } else if (source.length === length) {
    dest.set(source, index);
  } else {
    dest.set(source.subarray(0, length), index);
  }
}
// @__NO_SIDE_EFFECTS__
function buffer(lengthOrField, converter) {
  if (typeof lengthOrField === "number") {
    let serialize;
    let deserialize2;
    let init2;
    if (lengthOrField === 0) {
      serialize = () => {
      };
      if (converter) {
        deserialize2 = function* () {
          return converter.convert(EmptyUint8Array);
        };
      } else {
        deserialize2 = function* () {
          return EmptyUint8Array;
        };
      }
    } else {
      serialize = (value, { buffer: buffer2, index }) => copyMaybeDifferentLength(buffer2, value, index, lengthOrField);
      if (converter) {
        deserialize2 = function* (then, reader) {
          const array = reader.readExactly(lengthOrField);
          return converter.convert(yield* then(array));
        };
        init2 = (value) => converter.back(value);
      } else {
        deserialize2 = function* (_then, reader) {
          const array = reader.readExactly(lengthOrField);
          return array;
        };
      }
    }
    return field(lengthOrField, "byob", serialize, deserialize2, { init: init2 });
  }
  if ((typeof lengthOrField === "object" || typeof lengthOrField === "function") && "serialize" in lengthOrField) {
    let deserialize2;
    let init2;
    if (converter) {
      deserialize2 = function* (then, reader, context) {
        const length = yield* then(lengthOrField.deserialize(reader, context));
        const array = length !== 0 ? reader.readExactly(length) : EmptyUint8Array;
        return converter.convert(yield* then(array));
      };
      init2 = (value) => converter.back(value);
    } else {
      deserialize2 = function* (then, reader, context) {
        const length = yield* then(lengthOrField.deserialize(reader, context));
        const array = length !== 0 ? reader.readExactly(length) : EmptyUint8Array;
        return array;
      };
    }
    return field(lengthOrField.size, "default", (value, { littleEndian }) => {
      if (lengthOrField.type === "default") {
        const lengthBuffer = lengthOrField.serialize(value.length, {
          littleEndian
        });
        if (value.length === 0) {
          return lengthBuffer;
        }
        const result = new Uint8Array(lengthBuffer.length + value.length);
        result.set(lengthBuffer, 0);
        result.set(value, lengthBuffer.length);
        return result;
      } else {
        const result = new Uint8Array(lengthOrField.size + value.length);
        lengthOrField.serialize(value.length, {
          buffer: result,
          index: 0,
          littleEndian
        });
        result.set(value, lengthOrField.size);
        return result;
      }
    }, deserialize2, { init: init2 });
  }
  if (typeof lengthOrField === "string") {
    let deserialize2;
    let init2;
    if (converter) {
      deserialize2 = function* (then, reader, { dependencies }) {
        const length = dependencies[lengthOrField];
        const array = length !== 0 ? reader.readExactly(length) : EmptyUint8Array;
        return converter.convert(yield* then(array));
      };
      init2 = (value, dependencies) => {
        const array = converter.back(value);
        dependencies[lengthOrField] = array.length;
        return array;
      };
    } else {
      deserialize2 = function* (_then, reader, { dependencies }) {
        const length = dependencies[lengthOrField];
        const array = length !== 0 ? reader.readExactly(length) : EmptyUint8Array;
        return array;
      };
      init2 = (value, dependencies) => {
        const array = value;
        dependencies[lengthOrField] = array.length;
        return array;
      };
    }
    return field(0, "default", (source) => source, deserialize2, { init: init2 });
  }
  let deserialize;
  let init;
  if (converter) {
    deserialize = function* (then, reader, { dependencies }) {
      const rawLength = dependencies[lengthOrField.field];
      const length = lengthOrField.convert(rawLength);
      const array = length !== 0 ? reader.readExactly(length) : EmptyUint8Array;
      return converter.convert(yield* then(array));
    };
    init = (value, dependencies) => {
      const array = converter.back(value);
      dependencies[lengthOrField.field] = lengthOrField.back(array.length);
      return array;
    };
  } else {
    deserialize = function* (_then, reader, { dependencies }) {
      const rawLength = dependencies[lengthOrField.field];
      const length = lengthOrField.convert(rawLength);
      const array = length !== 0 ? reader.readExactly(length) : EmptyUint8Array;
      return array;
    };
    init = (value, dependencies) => {
      const array = value;
      dependencies[lengthOrField.field] = lengthOrField.back(array.length);
      return array;
    };
  }
  return field(0, "default", (source) => source, deserialize, { init });
}

// node_modules/@yume-chan/struct/esm/readable.js
var ExactReadableEndedError = class extends Error {
  constructor() {
    super("ExactReadable ended");
  }
};

// node_modules/@yume-chan/struct/esm/struct.js
var StructDeserializeError = class extends Error {
  constructor(message) {
    super(message);
  }
};
var StructNotEnoughDataError = class extends StructDeserializeError {
  constructor() {
    super("The underlying readable was ended before the struct was fully deserialized");
  }
};
var StructEmptyError = class extends StructDeserializeError {
  constructor() {
    super("The underlying readable doesn't contain any more struct");
  }
};
// @__NO_SIDE_EFFECTS__
function struct(fields, options) {
  const fieldList = Object.entries(fields);
  let size = 0;
  let byob = true;
  for (const [, field2] of fieldList) {
    size += field2.size;
    if (byob && field2.type !== "byob") {
      byob = false;
    }
  }
  const littleEndian = options.littleEndian;
  const extra = options.extra ? Object.getOwnPropertyDescriptors(options.extra) : void 0;
  return {
    littleEndian,
    fields,
    extra: options.extra,
    type: byob ? "byob" : "default",
    size,
    serialize(source, bufferOrContext) {
      const temp = { ...source };
      for (const [key, field2] of fieldList) {
        if (key in temp && "init" in field2) {
          const result = field2.init?.(temp[key], temp);
          temp[key] = result;
        }
      }
      const sizes = new Array(fieldList.length);
      const buffers = new Array(fieldList.length);
      {
        const context2 = { littleEndian };
        for (const [index2, [key, field2]] of fieldList.entries()) {
          if (field2.type === "byob") {
            sizes[index2] = field2.size;
          } else {
            buffers[index2] = field2.serialize(temp[key], context2);
            sizes[index2] = buffers[index2].length;
          }
        }
      }
      const size2 = sizes.reduce((sum, size3) => sum + size3, 0);
      let externalBuffer;
      let buffer2;
      let index;
      if (bufferOrContext instanceof Uint8Array) {
        if (bufferOrContext.length < size2) {
          throw new Error("Buffer too small");
        }
        externalBuffer = true;
        buffer2 = bufferOrContext;
        index = 0;
      } else if (typeof bufferOrContext === "object" && "buffer" in bufferOrContext) {
        externalBuffer = true;
        buffer2 = bufferOrContext.buffer;
        index = bufferOrContext.index ?? 0;
        if (buffer2.length - index < size2) {
          throw new Error("Buffer too small");
        }
      } else {
        externalBuffer = false;
        buffer2 = new Uint8Array(size2);
        index = 0;
      }
      const context = {
        buffer: buffer2,
        index,
        littleEndian
      };
      for (const [index2, [key, field2]] of fieldList.entries()) {
        if (buffers[index2]) {
          buffer2.set(buffers[index2], context.index);
        } else {
          field2.serialize(temp[key], context);
        }
        context.index += sizes[index2];
      }
      if (externalBuffer) {
        return size2;
      } else {
        return buffer2;
      }
    },
    deserialize: bipedal(function* (then, reader) {
      const startPosition = reader.position;
      const result = {};
      const context = {
        dependencies: result,
        littleEndian
      };
      try {
        for (const [key, field2] of fieldList) {
          result[key] = yield* then(field2.deserialize(reader, context));
        }
      } catch (e) {
        if (!(e instanceof ExactReadableEndedError)) {
          throw e;
        }
        if (reader.position === startPosition) {
          throw new StructEmptyError();
        } else {
          throw new StructNotEnoughDataError();
        }
      }
      if (extra) {
        Object.defineProperties(result, extra);
      }
      if (options.postDeserialize) {
        return options.postDeserialize.call(result, result);
      } else {
        return result;
      }
    })
  };
}

// node_modules/@yume-chan/struct/esm/extend.js
// @__NO_SIDE_EFFECTS__
function extend(base, fields, options) {
  return struct(Object.assign({}, base.fields, fields), {
    littleEndian: options?.littleEndian ?? base.littleEndian,
    extra: base.extra,
    postDeserialize: options?.postDeserialize
  });
}

// node_modules/@yume-chan/no-data-view/esm/uint32.js
// @__NO_SIDE_EFFECTS__
function getUint32LittleEndian(buffer2, offset) {
  return (buffer2[offset] | buffer2[offset + 1] << 8 | buffer2[offset + 2] << 16 | buffer2[offset + 3] << 24) >>> 0;
}
// @__NO_SIDE_EFFECTS__
function getUint32(buffer2, offset, littleEndian) {
  return littleEndian ? (buffer2[offset] | buffer2[offset + 1] << 8 | buffer2[offset + 2] << 16 | buffer2[offset + 3] << 24) >>> 0 : (buffer2[offset] << 24 | buffer2[offset + 1] << 16 | buffer2[offset + 2] << 8 | buffer2[offset + 3]) >>> 0;
}
function setUint32(buffer2, offset, value, littleEndian) {
  if (littleEndian) {
    buffer2[offset] = value;
    buffer2[offset + 1] = value >> 8;
    buffer2[offset + 2] = value >> 16;
    buffer2[offset + 3] = value >> 24;
  } else {
    buffer2[offset] = value >> 24;
    buffer2[offset + 1] = value >> 16;
    buffer2[offset + 2] = value >> 8;
    buffer2[offset + 3] = value;
  }
}

// node_modules/@yume-chan/no-data-view/esm/uint64.js
function getUint64LittleEndian(buffer2, offset) {
  return BigInt(buffer2[offset]) | BigInt(buffer2[offset + 1]) << 8n | BigInt(buffer2[offset + 2]) << 16n | BigInt(buffer2[offset + 3]) << 24n | BigInt(buffer2[offset + 4]) << 32n | BigInt(buffer2[offset + 5]) << 40n | BigInt(buffer2[offset + 6]) << 48n | BigInt(buffer2[offset + 7]) << 56n;
}
function getUint64(buffer2, offset, littleEndian) {
  return littleEndian ? BigInt(buffer2[offset]) | BigInt(buffer2[offset + 1]) << 8n | BigInt(buffer2[offset + 2]) << 16n | BigInt(buffer2[offset + 3]) << 24n | BigInt(buffer2[offset + 4]) << 32n | BigInt(buffer2[offset + 5]) << 40n | BigInt(buffer2[offset + 6]) << 48n | BigInt(buffer2[offset + 7]) << 56n : BigInt(buffer2[offset]) << 56n | BigInt(buffer2[offset + 1]) << 48n | BigInt(buffer2[offset + 2]) << 40n | BigInt(buffer2[offset + 3]) << 32n | BigInt(buffer2[offset + 4]) << 24n | BigInt(buffer2[offset + 5]) << 16n | BigInt(buffer2[offset + 6]) << 8n | BigInt(buffer2[offset + 7]);
}
function setUint64(buffer2, offset, value, littleEndian) {
  if (littleEndian) {
    buffer2[offset] = Number(value & 0xffn);
    buffer2[offset + 1] = Number(value >> 8n & 0xffn);
    buffer2[offset + 2] = Number(value >> 16n & 0xffn);
    buffer2[offset + 3] = Number(value >> 24n & 0xffn);
    buffer2[offset + 4] = Number(value >> 32n & 0xffn);
    buffer2[offset + 5] = Number(value >> 40n & 0xffn);
    buffer2[offset + 6] = Number(value >> 48n & 0xffn);
    buffer2[offset + 7] = Number(value >> 56n & 0xffn);
  } else {
    buffer2[offset] = Number(value >> 56n & 0xffn);
    buffer2[offset + 1] = Number(value >> 48n & 0xffn);
    buffer2[offset + 2] = Number(value >> 40n & 0xffn);
    buffer2[offset + 3] = Number(value >> 32n & 0xffn);
    buffer2[offset + 4] = Number(value >> 24n & 0xffn);
    buffer2[offset + 5] = Number(value >> 16n & 0xffn);
    buffer2[offset + 6] = Number(value >> 8n & 0xffn);
    buffer2[offset + 7] = Number(value & 0xffn);
  }
}

// node_modules/@yume-chan/struct/esm/number.js
// @__NO_SIDE_EFFECTS__
function number(size, serialize, deserialize) {
  const fn = (() => fn);
  Object.assign(fn, field(size, "byob", serialize, deserialize));
  return fn;
}
var u8 = /* @__PURE__ */ number(1, (value, { buffer: buffer2, index }) => {
  buffer2[index] = value;
}, function* (then, reader) {
  const data = yield* then(reader.readExactly(1));
  return data[0];
});
var u32 = /* @__PURE__ */ number(4, (value, { buffer: buffer2, index, littleEndian }) => {
  setUint32(buffer2, index, value, littleEndian);
}, function* (then, reader, { littleEndian }) {
  const data = yield* then(reader.readExactly(4));
  return getUint32(data, 0, littleEndian);
});
var u64 = /* @__PURE__ */ number(8, (value, { buffer: buffer2, index, littleEndian }) => {
  setUint64(buffer2, index, value, littleEndian);
}, function* (then, reader, { littleEndian }) {
  const data = yield* then(reader.readExactly(8));
  return getUint64(data, 0, littleEndian);
});

// node_modules/@yume-chan/struct/esm/utils.js
var { TextEncoder, TextDecoder: TextDecoder2 } = globalThis;
var SharedEncoder = /* @__PURE__ */ new TextEncoder();
var SharedDecoder = /* @__PURE__ */ new TextDecoder2();
// @__NO_SIDE_EFFECTS__
function encodeUtf8(input) {
  return SharedEncoder.encode(input);
}
// @__NO_SIDE_EFFECTS__
function decodeUtf8(buffer2) {
  return SharedDecoder.decode(buffer2);
}

// node_modules/@yume-chan/struct/esm/string.js
var string = (/* @__NO_SIDE_EFFECTS__ */ (lengthOrField) => {
  const field2 = buffer(lengthOrField, {
    convert: decodeUtf8,
    back: encodeUtf8
  });
  field2.as = () => field2;
  return field2;
});

// node_modules/@yume-chan/stream-extra/esm/stream.js
var { AbortController: AbortController2 } = globalThis;
var ReadableStream = /* @__PURE__ */ (() => {
  const { ReadableStream: ReadableStream2 } = globalThis;
  if (!ReadableStream2.from) {
    ReadableStream2.from = function(iterable) {
      const iterator = Symbol.asyncIterator in iterable ? iterable[Symbol.asyncIterator]() : iterable[Symbol.iterator]();
      return new ReadableStream2({
        async pull(controller) {
          const result = await iterator.next();
          if (result.done) {
            controller.close();
            return;
          }
          controller.enqueue(result.value);
        },
        async cancel(reason) {
          await iterator.return?.(reason);
        }
      });
    };
  }
  if (!ReadableStream2.prototype[Symbol.asyncIterator] || !ReadableStream2.prototype.values) {
    ReadableStream2.prototype.values = async function* (options) {
      const reader = this.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            return;
          }
          yield value;
        }
      } finally {
        if (!options?.preventCancel) {
          await reader.cancel();
        }
        reader.releaseLock();
      }
    };
    ReadableStream2.prototype[Symbol.asyncIterator] = // eslint-disable-next-line @typescript-eslint/unbound-method
    ReadableStream2.prototype.values;
  }
  return ReadableStream2;
})();
var { WritableStream, TransformStream } = globalThis;

// node_modules/@yume-chan/stream-extra/esm/task-queue.js
var TaskQueue = class {
  #ready;
  #disposed = false;
  enqueue(task, bail = false) {
    if (this.#disposed) {
      throw new Error("TaskQueue is disposed");
    }
    if (!this.#ready) {
      try {
        const result2 = task();
        if (isPromiseLike(result2)) {
          this.#ready = result2.then(() => {
          }, (e) => {
            if (bail) {
              throw e;
            }
          });
        }
        return result2;
      } catch (e) {
        if (bail) {
          const promise = Promise.reject(e);
          void promise.catch(() => {
          });
          this.#ready = promise;
        }
        throw e;
      }
    }
    const result = this.#ready.then(() => {
      if (this.#disposed) {
        throw new Error("TaskQueue is disposed");
      }
      return task();
    });
    this.#ready = result.then(() => {
    }, (e) => {
      if (bail || this.#disposed) {
        throw e;
      }
    });
    return result;
  }
  dispose() {
    this.#disposed = true;
  }
};

// node_modules/@yume-chan/stream-extra/esm/push-readable.js
var PushReadableStream = class extends ReadableStream {
  /**
   * Create a new `PushReadableStream` from a source.
   *
   * @param source If `source` returns a `Promise`, the stream will be closed
   * when the `Promise` is resolved, and be errored when the `Promise` is rejected.
   * @param strategy
   */
  constructor(source, strategy, logger) {
    let controller;
    const tasks = new TaskQueue();
    let zeroHighWaterMarkAllowEnqueue = false;
    let waterMarkLow;
    const abortController = new AbortController2();
    let stopped = false;
    const enqueue = (chunk) => {
      logger?.({
        source: "producer",
        operation: "enqueue",
        value: chunk,
        phase: "start"
      });
      if (abortController.signal.aborted) {
        logger?.({
          source: "producer",
          operation: "enqueue",
          value: chunk,
          phase: "ignored"
        });
        return false;
      }
      if (controller.desiredSize === null) {
        controller.enqueue(chunk);
        throw new Error("unreachable");
      }
      if (zeroHighWaterMarkAllowEnqueue) {
        zeroHighWaterMarkAllowEnqueue = false;
        controller.enqueue(chunk);
        logger?.({
          source: "producer",
          operation: "enqueue",
          value: chunk,
          phase: "complete"
        });
        return true;
      }
      if (controller.desiredSize <= 0) {
        logger?.({
          source: "producer",
          operation: "enqueue",
          value: chunk,
          phase: "waiting"
        });
        waterMarkLow = new PromiseResolver();
        return waterMarkLow.promise.then(() => {
          controller.enqueue(chunk);
          logger?.({
            source: "producer",
            operation: "enqueue",
            value: chunk,
            phase: "complete"
          });
          return true;
        }, () => {
          logger?.({
            source: "producer",
            operation: "enqueue",
            value: chunk,
            phase: "ignored"
          });
          return false;
        });
      }
      controller.enqueue(chunk);
      logger?.({
        source: "producer",
        operation: "enqueue",
        value: chunk,
        phase: "complete"
      });
      return true;
    };
    const close = (explicit) => {
      logger?.({
        source: "producer",
        operation: "close",
        explicit,
        phase: "start"
      });
      if (abortController.signal.aborted || stopped && !explicit) {
        logger?.({
          source: "producer",
          operation: "close",
          explicit,
          phase: "ignored"
        });
        return;
      }
      controller.close();
      stopped = true;
      waterMarkLow?.reject();
      logger?.({
        source: "producer",
        operation: "close",
        explicit,
        phase: "complete"
      });
    };
    const error = (error2, explicit) => {
      logger?.({
        source: "producer",
        operation: "error",
        explicit,
        phase: "start"
      });
      stopped = true;
      controller.error(error2);
      waterMarkLow?.reject();
      logger?.({
        source: "producer",
        operation: "error",
        explicit,
        phase: "complete"
      });
    };
    super({
      start: (controller_) => {
        controller = controller_;
        const result = source({
          abortSignal: abortController.signal,
          enqueue: async (chunk) => (
            // Run `enqueue`s in serial
            // Use `async/await` to always return a `Promise`
            await tasks.enqueue(() => enqueue(chunk))
          ),
          close() {
            close(true);
          },
          error(e) {
            error(e, true);
          }
        });
        if (!stopped && isPromiseLike(result)) {
          result.then(() => close(false), (e) => error(e, false));
        }
      },
      pull: () => {
        logger?.({
          source: "consumer",
          operation: "pull",
          phase: "start"
        });
        if (waterMarkLow) {
          waterMarkLow.resolve(void 0);
          waterMarkLow = void 0;
        } else if (strategy?.highWaterMark === 0) {
          zeroHighWaterMarkAllowEnqueue = true;
        }
        logger?.({
          source: "consumer",
          operation: "pull",
          phase: "complete"
        });
      },
      cancel: (reason) => {
        logger?.({
          source: "consumer",
          operation: "cancel",
          phase: "start"
        });
        stopped = true;
        abortController.abort(reason);
        waterMarkLow?.reject();
        logger?.({
          source: "consumer",
          operation: "cancel",
          phase: "complete"
        });
      }
    }, strategy);
  }
};

// node_modules/@yume-chan/stream-extra/esm/try-close.js
function tryClose(value) {
  try {
    const result = value.close();
    if (isPromiseLike(result)) {
      return result.then(() => true, () => false);
    }
    return true;
  } catch {
    return false;
  }
}
async function tryCancel(stream) {
  try {
    await stream.cancel();
    return true;
  } catch {
    return false;
  }
}

// node_modules/@yume-chan/stream-extra/esm/buffered.js
var BufferedReadableStream = class {
  #buffered;
  // PERF: `subarray` is slow
  // don't use it until absolutely necessary
  #bufferedOffset = 0;
  #bufferedLength = 0;
  #position = 0;
  get position() {
    return this.#position;
  }
  stream;
  reader;
  constructor(stream) {
    this.stream = stream;
    this.reader = stream.getReader();
  }
  #readBuffered(length) {
    if (!this.#buffered) {
      return void 0;
    }
    const value = this.#buffered.subarray(this.#bufferedOffset, this.#bufferedOffset + length);
    if (this.#bufferedLength > length) {
      this.#position += length;
      this.#bufferedOffset += length;
      this.#bufferedLength -= length;
      return value;
    }
    this.#position += this.#bufferedLength;
    this.#buffered = void 0;
    this.#bufferedOffset = 0;
    this.#bufferedLength = 0;
    return value;
  }
  async #readSource(length) {
    const { done, value } = await this.reader.read();
    if (done) {
      throw new ExactReadableEndedError();
    }
    if (value.length > length) {
      this.#buffered = value;
      this.#bufferedOffset = length;
      this.#bufferedLength = value.length - length;
      this.#position += length;
      return value.subarray(0, length);
    }
    this.#position += value.length;
    return value;
  }
  iterateExactly(length) {
    let state = this.#buffered ? 0 : 1;
    return {
      next: () => {
        switch (state) {
          case 0: {
            const value = this.#readBuffered(length);
            if (value.length === length) {
              state = 2;
            } else {
              length -= value.length;
              state = 1;
            }
            return { done: false, value };
          }
          case 1:
            state = 3;
            return {
              done: false,
              value: this.#readSource(length).then((value) => {
                if (value.length === length) {
                  state = 2;
                } else {
                  length -= value.length;
                  state = 1;
                }
                return value;
              })
            };
          case 2:
            return { done: true, value: void 0 };
          case 3:
            throw new Error("Can't call `next` before previous Promise resolves");
          default:
            throw new Error("unreachable");
        }
      }
    };
  }
  readExactly = bipedal(function* (then, length) {
    let result;
    let index = 0;
    const initial = this.#readBuffered(length);
    if (initial) {
      if (initial.length === length) {
        return initial;
      }
      result = new Uint8Array(length);
      result.set(initial, index);
      index += initial.length;
      length -= initial.length;
    } else {
      result = new Uint8Array(length);
    }
    while (length > 0) {
      const value = yield* then(this.#readSource(length));
      result.set(value, index);
      index += value.length;
      length -= value.length;
    }
    return result;
  });
  /**
   * Return a readable stream with unconsumed data (if any) and
   * all data from the wrapped stream.
   * @returns A `ReadableStream`
   */
  release() {
    if (this.#bufferedLength > 0) {
      return new PushReadableStream(async (controller) => {
        const buffered = this.#buffered.subarray(this.#bufferedOffset);
        await controller.enqueue(buffered);
        controller.abortSignal.addEventListener("abort", () => {
          void tryCancel(this.reader);
        });
        while (true) {
          const { done, value } = await this.reader.read();
          if (done) {
            return;
          }
          await controller.enqueue(value);
        }
      });
    } else {
      this.reader.releaseLock();
      return this.stream;
    }
  }
  async cancel(reason) {
    await this.reader.cancel(reason);
  }
};

// node_modules/@yume-chan/stream-extra/esm/buffered-transform.js
var BufferedTransformStream = class {
  #readable;
  get readable() {
    return this.#readable;
  }
  #writable;
  get writable() {
    return this.#writable;
  }
  constructor(transform) {
    let bufferedStreamController;
    let writableStreamController;
    const buffered = new BufferedReadableStream(new PushReadableStream((controller) => {
      bufferedStreamController = controller;
    }));
    this.#readable = new ReadableStream({
      async pull(controller) {
        try {
          const value = await transform(buffered);
          controller.enqueue(value);
        } catch (e) {
          if (e instanceof StructEmptyError) {
            controller.close();
            return;
          }
          throw e;
        }
      },
      cancel: (reason) => {
        return writableStreamController.error(reason);
      }
    });
    this.#writable = new WritableStream({
      start(controller) {
        writableStreamController = controller;
      },
      async write(chunk) {
        await bufferedStreamController.enqueue(chunk);
      },
      abort() {
        bufferedStreamController.close();
      },
      close() {
        bufferedStreamController.close();
      }
    });
  }
};

// node_modules/@yume-chan/stream-extra/esm/concat.js
var ConcatStringStream = class {
  // PERF: rope (concat strings) is faster than `[].join('')`
  #result = "";
  #resolver = new PromiseResolver();
  #writable = new WritableStream({
    write: (chunk) => {
      this.#result += chunk;
    },
    close: () => {
      this.#resolver.resolve(this.#result);
      this.#readableController.enqueue(this.#result);
      this.#readableController.close();
    },
    abort: (reason) => {
      this.#resolver.reject(reason);
      this.#readableController.error(reason);
    }
  });
  get writable() {
    return this.#writable;
  }
  #readableController;
  #readable = new ReadableStream({
    start: (controller) => {
      this.#readableController = controller;
    }
  });
  get readable() {
    return this.#readable;
  }
  constructor() {
    void Object.defineProperties(this.#readable, {
      then: {
        get: () => this.#resolver.promise.then.bind(this.#resolver.promise)
      },
      catch: {
        get: () => this.#resolver.promise.catch.bind(this.#resolver.promise)
      },
      finally: {
        get: () => this.#resolver.promise.finally.bind(this.#resolver.promise)
      }
    });
  }
};
var ConcatBufferStream = class {
  #segments = [];
  #resolver = new PromiseResolver();
  #writable = new WritableStream({
    write: (chunk) => {
      this.#segments.push(chunk);
    },
    close: () => {
      let result;
      let offset = 0;
      switch (this.#segments.length) {
        case 0:
          result = EmptyUint8Array;
          break;
        case 1:
          result = this.#segments[0];
          break;
        default:
          result = new Uint8Array(this.#segments.reduce((prev, item) => prev + item.length, 0));
          for (const segment of this.#segments) {
            result.set(segment, offset);
            offset += segment.length;
          }
          break;
      }
      this.#resolver.resolve(result);
      this.#readableController.enqueue(result);
      this.#readableController.close();
    },
    abort: (reason) => {
      this.#resolver.reject(reason);
      this.#readableController.error(reason);
    }
  });
  get writable() {
    return this.#writable;
  }
  #readableController;
  #readable = new ReadableStream({
    start: (controller) => {
      this.#readableController = controller;
    }
  });
  get readable() {
    return this.#readable;
  }
  constructor() {
    void Object.defineProperties(this.#readable, {
      then: {
        get: () => this.#resolver.promise.then.bind(this.#resolver.promise)
      },
      catch: {
        get: () => this.#resolver.promise.catch.bind(this.#resolver.promise)
      },
      finally: {
        get: () => this.#resolver.promise.finally.bind(this.#resolver.promise)
      }
    });
  }
};

// node_modules/@yume-chan/stream-extra/esm/consumable/readable.js
var ConsumableReadableStream = class _ConsumableReadableStream extends ReadableStream {
  static async enqueue(controller, chunk) {
    const output = new Consumable(chunk);
    controller.enqueue(output);
    await output.consumed;
  }
  constructor(source, strategy) {
    let wrappedController;
    let wrappedStrategy;
    if (strategy) {
      wrappedStrategy = {};
      if ("highWaterMark" in strategy) {
        wrappedStrategy.highWaterMark = strategy.highWaterMark;
      }
      if ("size" in strategy) {
        wrappedStrategy.size = (chunk) => {
          return strategy.size(chunk.value);
        };
      }
    }
    super({
      start(controller) {
        wrappedController = {
          enqueue(chunk) {
            return _ConsumableReadableStream.enqueue(controller, chunk);
          },
          close() {
            controller.close();
          },
          error(reason) {
            controller.error(reason);
          }
        };
        return source.start?.(wrappedController);
      },
      pull() {
        return source.pull?.(wrappedController);
      },
      cancel(reason) {
        return source.cancel?.(reason);
      }
    }, wrappedStrategy);
  }
};

// node_modules/@yume-chan/stream-extra/esm/consumable/wrap-byte-readable.js
var ConsumableWrapByteReadableStream = class extends ReadableStream {
  constructor(stream, chunkSize, min) {
    const reader = stream.getReader({ mode: "byob" });
    let array = new Uint8Array(chunkSize);
    super({
      async pull(controller) {
        const { done, value } = await reader.read(array, { min });
        if (done) {
          controller.close();
          return;
        }
        await ConsumableReadableStream.enqueue(controller, value);
        array = new Uint8Array(value.buffer);
      },
      cancel(reason) {
        return reader.cancel(reason);
      }
    });
  }
};

// node_modules/@yume-chan/stream-extra/esm/consumable/wrap-writable.js
var ConsumableWrapWritableStream = class extends WritableStream {
  constructor(stream) {
    const writer = stream.getWriter();
    super({
      write(chunk) {
        return chunk.tryConsume((chunk2) => writer.write(chunk2));
      },
      abort(reason) {
        return writer.abort(reason);
      },
      close() {
        return writer.close();
      }
    });
  }
};

// node_modules/@yume-chan/stream-extra/esm/consumable/writable.js
var ConsumableWritableStream = class extends WritableStream {
  static async write(writer, value) {
    const consumable = new Consumable(value);
    await writer.write(consumable);
    await consumable.consumed;
  }
  constructor(sink, strategy) {
    let wrappedStrategy;
    if (strategy) {
      wrappedStrategy = {};
      if ("highWaterMark" in strategy) {
        wrappedStrategy.highWaterMark = strategy.highWaterMark;
      }
      if ("size" in strategy) {
        wrappedStrategy.size = (chunk) => {
          return strategy.size(chunk instanceof Consumable ? chunk.value : chunk);
        };
      }
    }
    super({
      start(controller) {
        return sink.start?.(controller);
      },
      write(chunk, controller) {
        return chunk.tryConsume((chunk2) => sink.write?.(chunk2, controller));
      },
      abort(reason) {
        return sink.abort?.(reason);
      },
      close() {
        return sink.close?.();
      }
    }, wrappedStrategy);
  }
};

// node_modules/@yume-chan/stream-extra/esm/task.js
var { console: console2 } = globalThis;
var createTask = /* @__PURE__ */ (() => console2?.createTask?.bind(console2) ?? (() => ({
  run(callback) {
    return callback();
  }
})))();

// node_modules/@yume-chan/stream-extra/esm/consumable.js
var Consumable = class {
  static WritableStream = ConsumableWritableStream;
  static WrapWritableStream = ConsumableWrapWritableStream;
  static ReadableStream = ConsumableReadableStream;
  static WrapByteReadableStream = ConsumableWrapByteReadableStream;
  #task;
  #resolver;
  value;
  consumed;
  constructor(value) {
    this.#task = createTask("Consumable");
    this.value = value;
    this.#resolver = new PromiseResolver();
    this.consumed = this.#resolver.promise;
  }
  consume() {
    this.#resolver.resolve();
  }
  error(error) {
    this.#resolver.reject(error);
  }
  tryConsume(callback) {
    try {
      let result = this.#task.run(() => callback(this.value));
      if (isPromiseLike(result)) {
        result = result.then((value) => {
          this.#resolver.resolve();
          return value;
        }, (e) => {
          this.#resolver.reject(e);
          throw e;
        });
      } else {
        this.#resolver.resolve();
      }
      return result;
    } catch (e) {
      this.#resolver.reject(e);
      throw e;
    }
  }
};

// node_modules/@yume-chan/stream-extra/esm/maybe-consumable/index.js
var maybe_consumable_exports = {};
__export(maybe_consumable_exports, {
  WrapWritableStream: () => MaybeConsumableWrapWritableStream,
  WritableStream: () => MaybeConsumableWritableStream,
  getValue: () => getValue,
  tryConsume: () => tryConsume
});

// node_modules/@yume-chan/stream-extra/esm/maybe-consumable/utils.js
function getValue(value) {
  return value instanceof Consumable ? value.value : value;
}
function tryConsume(value, callback) {
  if (value instanceof Consumable) {
    return value.tryConsume(callback);
  } else {
    return callback(value);
  }
}

// node_modules/@yume-chan/stream-extra/esm/maybe-consumable/wrap-writable.js
var MaybeConsumableWrapWritableStream = class extends WritableStream {
  constructor(stream) {
    const writer = stream.getWriter();
    super({
      write(chunk) {
        return tryConsume(chunk, (chunk2) => writer.write(chunk2));
      },
      abort(reason) {
        return writer.abort(reason);
      },
      close() {
        return writer.close();
      }
    });
  }
};

// node_modules/@yume-chan/stream-extra/esm/maybe-consumable/writable.js
var MaybeConsumableWritableStream = class extends WritableStream {
  constructor(sink, strategy) {
    let wrappedStrategy;
    if (strategy) {
      wrappedStrategy = {};
      if ("highWaterMark" in strategy) {
        wrappedStrategy.highWaterMark = strategy.highWaterMark;
      }
      if ("size" in strategy) {
        wrappedStrategy.size = (chunk) => {
          return strategy.size(chunk instanceof Consumable ? chunk.value : chunk);
        };
      }
    }
    super({
      start(controller) {
        return sink.start?.(controller);
      },
      write(chunk, controller) {
        return tryConsume(chunk, (chunk2) => sink.write?.(chunk2, controller));
      },
      abort(reason) {
        return sink.abort?.(reason);
      },
      close() {
        return sink.close?.();
      }
    }, wrappedStrategy);
  }
};

// node_modules/@yume-chan/stream-extra/esm/distribution.js
var BufferCombiner = class {
  #capacity;
  #buffer;
  #offset;
  #available;
  constructor(size) {
    this.#capacity = size;
    this.#buffer = new Uint8Array(size);
    this.#offset = 0;
    this.#available = size;
  }
  /**
   * Pushes data to the combiner.
   * @param data The input data to be split or combined.
   * @returns
   * A generator that yields buffers of specified size.
   * It may yield the same buffer multiple times, consume the data before calling `next`.
   */
  *push(data) {
    let offset = 0;
    let available = data.length;
    if (this.#offset !== 0) {
      if (available >= this.#available) {
        this.#buffer.set(data.subarray(0, this.#available), this.#offset);
        offset += this.#available;
        available -= this.#available;
        yield this.#buffer;
        this.#offset = 0;
        this.#available = this.#capacity;
        if (available === 0) {
          return;
        }
      } else {
        this.#buffer.set(data, this.#offset);
        this.#offset += available;
        this.#available -= available;
        return;
      }
    }
    while (available >= this.#capacity) {
      const end = offset + this.#capacity;
      yield data.subarray(offset, end);
      offset = end;
      available -= this.#capacity;
    }
    if (available > 0) {
      this.#buffer.set(data.subarray(offset), this.#offset);
      this.#offset += available;
      this.#available -= available;
    }
  }
  flush() {
    if (this.#offset === 0) {
      return void 0;
    }
    const output = this.#buffer.subarray(0, this.#offset);
    this.#offset = 0;
    this.#available = this.#capacity;
    return output;
  }
};
var DistributionStream = class extends TransformStream {
  constructor(size, combine = false) {
    const combiner = combine ? new BufferCombiner(size) : void 0;
    super({
      async transform(chunk, controller) {
        await maybe_consumable_exports.tryConsume(chunk, async (chunk2) => {
          if (combiner) {
            for (const buffer2 of combiner.push(chunk2)) {
              await Consumable.ReadableStream.enqueue(controller, buffer2);
            }
          } else {
            let offset = 0;
            let available = chunk2.length;
            while (available > 0) {
              const end = offset + size;
              await Consumable.ReadableStream.enqueue(controller, chunk2.subarray(offset, end));
              offset = end;
              available -= size;
            }
          }
        });
      },
      flush(controller) {
        if (combiner) {
          const data = combiner.flush();
          if (data) {
            controller.enqueue(data);
          }
        }
      }
    });
  }
};

// node_modules/@yume-chan/stream-extra/esm/encoding.js
var Global = globalThis;
var TextDecoderStream = Global.TextDecoderStream;
var TextEncoderStream = Global.TextEncoderStream;

// node_modules/@yume-chan/stream-extra/esm/struct-deserialize.js
var StructDeserializeStream = class extends BufferedTransformStream {
  constructor(struct2) {
    super((stream) => {
      return struct2.deserialize(stream);
    });
  }
};

// node_modules/@yume-chan/event/esm/disposable.js
var AutoDisposable = class {
  #disposables = [];
  constructor() {
    this.dispose = this.dispose.bind(this);
  }
  addDisposable(disposable) {
    this.#disposables.push(disposable);
    return disposable;
  }
  dispose() {
    for (const disposable of this.#disposables) {
      disposable.dispose();
    }
    this.#disposables = [];
  }
};

// node_modules/@yume-chan/event/esm/event-emitter.js
var EventEmitter = class {
  listeners = [];
  constructor() {
    this.event = this.event.bind(this);
  }
  addEventListener(info) {
    this.listeners.push(info);
    const remove = () => {
      const index = this.listeners.indexOf(info);
      if (index !== -1) {
        this.listeners.splice(index, 1);
      }
    };
    remove.dispose = remove;
    return remove;
  }
  event = (listener, thisArg, ...args) => {
    const info = {
      listener,
      thisArg,
      args
    };
    return this.addEventListener(info);
  };
  fire(e) {
    for (const info of this.listeners.slice()) {
      info.listener.call(info.thisArg, e, ...info.args);
    }
  }
  dispose() {
    this.listeners.length = 0;
  }
};

// node_modules/@yume-chan/event/esm/sticky-event-emitter.js
var Undefined = /* @__PURE__ */ Symbol("undefined");
var StickyEventEmitter = class extends EventEmitter {
  #value = Undefined;
  addEventListener(info) {
    if (this.#value !== Undefined) {
      info.listener.call(info.thisArg, this.#value, ...info.args);
    }
    return super.addEventListener(info);
  }
  fire(e) {
    this.#value = e;
    super.fire(e);
  }
};

// node_modules/@yume-chan/adb/esm/commands/base.js
var AdbServiceBase = class extends AutoDisposable {
  #adb;
  get adb() {
    return this.#adb;
  }
  constructor(adb) {
    super();
    this.#adb = adb;
  }
};

// node_modules/@yume-chan/adb/esm/commands/framebuffer.js
var Version = struct({ version: u32 }, { littleEndian: true });
var AdbFrameBufferV1 = struct({
  bpp: u32,
  size: u32,
  width: u32,
  height: u32,
  red_offset: u32,
  red_length: u32,
  blue_offset: u32,
  blue_length: u32,
  green_offset: u32,
  green_length: u32,
  alpha_offset: u32,
  alpha_length: u32,
  data: buffer("size")
}, { littleEndian: true });
var AdbFrameBufferV2 = struct({
  bpp: u32,
  colorSpace: u32,
  size: u32,
  width: u32,
  height: u32,
  red_offset: u32,
  red_length: u32,
  blue_offset: u32,
  blue_length: u32,
  green_offset: u32,
  green_length: u32,
  alpha_offset: u32,
  alpha_length: u32,
  data: buffer("size")
}, { littleEndian: true });
var AdbFrameBufferError = class extends Error {
  constructor(message, options) {
    super(message, options);
  }
};
var AdbFrameBufferUnsupportedVersionError = class extends AdbFrameBufferError {
  constructor(version) {
    super(`Unsupported FrameBuffer version ${version}`);
  }
};
var AdbFrameBufferForbiddenError = class extends AdbFrameBufferError {
  constructor() {
    super("FrameBuffer is disabled by current app");
  }
};
async function framebuffer(adb) {
  const socket = await adb.createSocket("framebuffer:");
  const stream = new BufferedReadableStream(socket.readable);
  let version;
  try {
    ({ version } = await Version.deserialize(stream));
  } catch (e) {
    if (e instanceof StructEmptyError) {
      throw new AdbFrameBufferForbiddenError();
    }
    throw e;
  }
  switch (version) {
    case 1:
      return await AdbFrameBufferV1.deserialize(stream);
    case 2:
      return await AdbFrameBufferV2.deserialize(stream);
    default:
      throw new AdbFrameBufferUnsupportedVersionError(version);
  }
}

// node_modules/@yume-chan/adb/esm/commands/power.js
var AdbPower = class extends AdbServiceBase {
  reboot(mode = "") {
    return this.adb.createSocketAndWait(`reboot:${mode}`);
  }
  bootloader() {
    return this.reboot("bootloader");
  }
  fastboot() {
    return this.reboot("fastboot");
  }
  recovery() {
    return this.reboot("recovery");
  }
  sideload() {
    return this.reboot("sideload");
  }
  /**
   * Reboot to Qualcomm Emergency Download (EDL) Mode.
   *
   * Only works on some Qualcomm devices.
   */
  qualcommEdlMode() {
    return this.reboot("edl");
  }
  powerOff() {
    return this.adb.subprocess.noneProtocol.spawnWaitText(["reboot", "-p"]);
  }
  powerButton(longPress = false) {
    const args = ["input", "keyevent"];
    if (longPress) {
      args.push("--longpress");
    }
    args.push("POWER");
    return this.adb.subprocess.noneProtocol.spawnWaitText(args);
  }
  /**
   * Reboot to Samsung Odin download mode.
   *
   * Only works on Samsung devices.
   */
  samsungOdin() {
    return this.reboot("download");
  }
};

// node_modules/@yume-chan/adb/esm/utils/auto-reset-event.js
var AutoResetEvent = class {
  #set;
  #queue = [];
  constructor(initialSet = false) {
    this.#set = initialSet;
  }
  wait() {
    if (!this.#set) {
      this.#set = true;
      if (this.#queue.length === 0) {
        return Promise.resolve();
      }
    }
    const resolver = new PromiseResolver();
    this.#queue.push(resolver);
    return resolver.promise;
  }
  notifyOne() {
    if (this.#queue.length !== 0) {
      this.#queue.pop().resolve();
    } else {
      this.#set = false;
    }
  }
  dispose() {
    for (const item of this.#queue) {
      item.reject(new Error("The AutoResetEvent has been disposed"));
    }
    this.#queue.length = 0;
  }
};

// node_modules/@yume-chan/adb/esm/utils/hex.js
function hexCharToNumber(char) {
  if (char < 48) {
    throw new TypeError(`Invalid hex char ${char}`);
  }
  if (char < 58) {
    return char - 48;
  }
  if (char < 65) {
    throw new TypeError(`Invalid hex char ${char}`);
  }
  if (char < 71) {
    return char - 55;
  }
  if (char < 97) {
    throw new TypeError(`Invalid hex char ${char}`);
  }
  if (char < 103) {
    return char - 87;
  }
  throw new TypeError(`Invalid hex char ${char}`);
}
function hexToNumber(data) {
  let result = 0;
  for (let i = 0; i < data.length; i += 1) {
    result = result << 4 | hexCharToNumber(data[i]);
  }
  return result;
}
function write4HexDigits(buffer2, index, value) {
  const start = index;
  index += 3;
  while (index >= start && value > 0) {
    const digit = value & 15;
    value >>= 4;
    if (digit < 10) {
      buffer2[index] = digit + 48;
    } else {
      buffer2[index] = digit + 87;
    }
    index -= 1;
  }
  while (index >= start) {
    buffer2[index] = 48;
    index -= 1;
  }
}

// node_modules/@yume-chan/adb/esm/utils/no-op.js
var NOOP = /* @__NO_SIDE_EFFECTS__ */ () => {
};
function unreachable(...args) {
  throw new Error("Unreachable. Arguments:\n" + args.join("\n"));
}

// node_modules/@yume-chan/adb/esm/utils/ref.js
var { setInterval: setInterval2, clearInterval: clearInterval2 } = globalThis;
var Ref = class {
  #intervalId;
  constructor(options) {
    if (!options?.unref) {
      this.ref();
    }
  }
  ref() {
    this.#intervalId = setInterval2(() => {
    }, 60 * 1e3);
  }
  unref() {
    if (this.#intervalId) {
      clearInterval2(this.#intervalId);
      this.#intervalId = void 0;
    }
  }
};

// node_modules/@yume-chan/adb/esm/utils/sequence-equal.js
function sequenceEqual(a, b) {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

// node_modules/@yume-chan/adb/esm/commands/reverse.js
var AdbReverseStringResponse = struct({
  length: string(4),
  content: string({
    field: "length",
    convert(value) {
      return Number.parseInt(value, 16);
    },
    back(value) {
      return value.toString(16).padStart(4, "0");
    }
  })
}, { littleEndian: true });
var AdbReverseError = class extends Error {
  constructor(message) {
    super(message);
  }
};
var AdbReverseNotSupportedError = class extends AdbReverseError {
  constructor() {
    super("ADB reverse tunnel is not supported on this device when connected wirelessly.");
  }
};
var AdbReverseErrorResponse = extend(AdbReverseStringResponse, {}, {
  postDeserialize(value) {
    if (value.content === "more than one device/emulator") {
      throw new AdbReverseNotSupportedError();
    } else {
      throw new AdbReverseError(value.content);
    }
  }
});
function decimalToNumber(buffer2) {
  let value = 0;
  for (const byte of buffer2) {
    if (byte < 48 || byte > 57) {
      return value;
    }
    value = value * 10 + byte - 48;
  }
  return value;
}
var OKAY = encodeUtf8("OKAY");
var AdbReverseService = class extends AdbServiceBase {
  #deviceAddressToLocalAddress = /* @__PURE__ */ new Map();
  async createBufferedStream(service) {
    const socket = await this.adb.createSocket(service);
    return new BufferedReadableStream(socket.readable);
  }
  async sendRequest(service) {
    const stream = await this.createBufferedStream(service);
    const response = await stream.readExactly(4);
    if (!sequenceEqual(response, OKAY)) {
      await AdbReverseErrorResponse.deserialize(stream);
    }
    return stream;
  }
  /**
   * Get a list of all reverse port forwarding on the device.
   */
  async list() {
    const stream = await this.createBufferedStream("reverse:list-forward");
    const response = await AdbReverseStringResponse.deserialize(stream);
    return response.content.split("\n").filter((line) => !!line).map((line) => {
      const [deviceSerial, localName, remoteName] = line.split(" ");
      return { deviceSerial, localName, remoteName };
    });
  }
  /**
   * Add a reverse port forwarding for a program that already listens on a port.
   */
  async addExternal(deviceAddress, localAddress) {
    const stream = await this.sendRequest(`reverse:forward:${deviceAddress};${localAddress}`);
    if (deviceAddress.startsWith("tcp:")) {
      const position = stream.position;
      try {
        const length = hexToNumber(await stream.readExactly(4));
        const port = decimalToNumber(await stream.readExactly(length));
        deviceAddress = `tcp:${port}`;
      } catch (e) {
        if (e instanceof ExactReadableEndedError && stream.position === position) {
        } else {
          throw e;
        }
      }
    }
    return deviceAddress;
  }
  /**
   * Add a reverse port forwarding.
   */
  async add(deviceAddress, handler, localAddress) {
    localAddress = await this.adb.transport.addReverseTunnel(handler, localAddress);
    try {
      deviceAddress = await this.addExternal(deviceAddress, localAddress);
      this.#deviceAddressToLocalAddress.set(deviceAddress, localAddress);
      return deviceAddress;
    } catch (e) {
      await this.adb.transport.removeReverseTunnel(localAddress);
      throw e;
    }
  }
  /**
   * Remove a reverse port forwarding.
   */
  async remove(deviceAddress) {
    const localAddress = this.#deviceAddressToLocalAddress.get(deviceAddress);
    if (localAddress) {
      await this.adb.transport.removeReverseTunnel(localAddress);
    }
    await this.sendRequest(`reverse:killforward:${deviceAddress}`);
  }
  /**
   * Remove all reverse port forwarding, including the ones added by other programs.
   */
  async removeAll() {
    await this.adb.transport.clearReverseTunnels();
    this.#deviceAddressToLocalAddress.clear();
    await this.sendRequest(`reverse:killforward-all`);
  }
};

// node_modules/@yume-chan/adb/esm/commands/subprocess/none/process.js
var AdbNoneProtocolProcessImpl = class {
  #socket;
  get stdin() {
    return this.#socket.writable;
  }
  get output() {
    return this.#socket.readable;
  }
  #exited;
  get exited() {
    return this.#exited;
  }
  constructor(socket, signal) {
    this.#socket = socket;
    if (signal) {
      const exited = new PromiseResolver();
      this.#socket.closed.then(() => exited.resolve(void 0), (e) => exited.reject(e));
      signal.addEventListener("abort", () => {
        exited.reject(signal.reason);
        this.#socket.close();
      });
      this.#exited = exited.promise;
    } else {
      this.#exited = this.#socket.closed;
    }
  }
  kill() {
    return this.#socket.close();
  }
};

// node_modules/@yume-chan/adb/esm/commands/subprocess/none/pty.js
var AdbNoneProtocolPtyProcess = class {
  #socket;
  #writer;
  #input;
  get input() {
    return this.#input;
  }
  get output() {
    return this.#socket.readable;
  }
  get exited() {
    return this.#socket.closed;
  }
  constructor(socket) {
    this.#socket = socket;
    this.#writer = this.#socket.writable.getWriter();
    this.#input = new maybe_consumable_exports.WritableStream({
      write: (chunk) => this.#writer.write(chunk)
    });
  }
  sigint() {
    return this.#writer.write(new Uint8Array([3]));
  }
  kill() {
    return this.#socket.close();
  }
};

// node_modules/@yume-chan/adb/esm/commands/subprocess/utils.js
function escapeArg(s) {
  let result = "";
  result += `'`;
  let base = 0;
  while (true) {
    const found = s.indexOf(`'`, base);
    if (found === -1) {
      result += s.substring(base);
      break;
    }
    result += s.substring(base, found);
    result += String.raw`'\''`;
    base = found + 1;
  }
  result += `'`;
  return result;
}
function splitCommand(command) {
  const result = [];
  let quote;
  let isEscaped = false;
  let start = 0;
  for (let i = 0, len = command.length; i < len; i += 1) {
    if (isEscaped) {
      isEscaped = false;
      continue;
    }
    const char = command.charAt(i);
    switch (char) {
      case " ":
        if (!quote && i !== start) {
          result.push(command.substring(start, i));
          start = i + 1;
        }
        break;
      case "'":
      case '"':
        if (!quote) {
          quote = char;
        } else if (char === quote) {
          quote = void 0;
        }
        break;
      case "\\":
        isEscaped = true;
        break;
    }
  }
  if (start < command.length) {
    result.push(command.substring(start));
  }
  return result;
}

// node_modules/@yume-chan/adb/esm/commands/subprocess/none/spawner.js
var AdbNoneProtocolSpawner = class {
  #spawn;
  constructor(spawn4) {
    this.#spawn = spawn4;
  }
  spawn(command, signal) {
    signal?.throwIfAborted();
    if (typeof command === "string") {
      command = splitCommand(command);
    }
    return this.#spawn(command, signal);
  }
  async spawnWait(command) {
    const process2 = await this.spawn(command);
    return await process2.output.pipeThrough(new ConcatBufferStream());
  }
  async spawnWaitText(command) {
    const process2 = await this.spawn(command);
    return await process2.output.pipeThrough(new TextDecoderStream()).pipeThrough(new ConcatStringStream());
  }
};

// node_modules/@yume-chan/adb/esm/commands/subprocess/none/service.js
var AdbNoneProtocolSubprocessService = class extends AdbNoneProtocolSpawner {
  #adb;
  get adb() {
    return this.#adb;
  }
  constructor(adb) {
    super(async (command, signal) => {
      const socket = await this.#adb.createSocket(`exec:${command.join(" ")}`);
      if (signal?.aborted) {
        await socket.close();
        throw signal.reason;
      }
      return new AdbNoneProtocolProcessImpl(socket, signal);
    });
    this.#adb = adb;
  }
  async pty(command) {
    if (command === void 0) {
      command = "";
    } else if (Array.isArray(command)) {
      command = command.join(" ");
    }
    return new AdbNoneProtocolPtyProcess(
      // https://github.com/microsoft/typescript/issues/17002
      await this.#adb.createSocket(`shell:${command}`)
    );
  }
};

// node_modules/@yume-chan/adb/esm/features.js
var AdbFeature = {
  ShellV2: "shell_v2",
  Cmd: "cmd",
  StatV2: "stat_v2",
  ListV2: "ls_v2",
  FixedPushMkdir: "fixed_push_mkdir",
  Abb: "abb",
  AbbExec: "abb_exec",
  SendReceiveV2: "sendrecv_v2",
  DelayedAck: "delayed_ack"
};

// node_modules/@yume-chan/adb/esm/commands/subprocess/shell/shared.js
var AdbShellProtocolId = {
  Stdin: 0,
  Stdout: 1,
  Stderr: 2,
  Exit: 3,
  CloseStdin: 4,
  WindowSizeChange: 5
};
var AdbShellProtocolPacket = struct({
  id: u8(),
  data: buffer(u32)
}, { littleEndian: true });

// node_modules/@yume-chan/adb/esm/commands/subprocess/shell/process.js
var AdbShellProtocolProcessImpl = class {
  #socket;
  #writer;
  #stdin;
  get stdin() {
    return this.#stdin;
  }
  #stdout;
  get stdout() {
    return this.#stdout;
  }
  #stderr;
  get stderr() {
    return this.#stderr;
  }
  #exited;
  get exited() {
    return this.#exited;
  }
  constructor(socket, signal) {
    this.#socket = socket;
    let stdoutController;
    let stderrController;
    this.#stdout = new PushReadableStream((controller) => {
      stdoutController = controller;
    });
    this.#stderr = new PushReadableStream((controller) => {
      stderrController = controller;
    });
    const exited = new PromiseResolver();
    this.#exited = exited.promise;
    socket.readable.pipeThrough(new StructDeserializeStream(AdbShellProtocolPacket)).pipeTo(new WritableStream({
      write: async (chunk) => {
        switch (chunk.id) {
          case AdbShellProtocolId.Exit:
            exited.resolve(chunk.data[0]);
            break;
          case AdbShellProtocolId.Stdout:
            await stdoutController.enqueue(chunk.data);
            break;
          case AdbShellProtocolId.Stderr:
            await stderrController.enqueue(chunk.data);
            break;
          default:
            break;
        }
      }
    })).then(() => {
      stdoutController.close();
      stderrController.close();
      exited.reject(new Error("Socket ended without exit message"));
    }, (e) => {
      stdoutController.error(e);
      stderrController.error(e);
      exited.reject(e);
    });
    if (signal) {
      signal.addEventListener("abort", () => {
        exited.reject(signal.reason);
        this.#socket.close();
      });
    }
    this.#writer = this.#socket.writable.getWriter();
    this.#stdin = new maybe_consumable_exports.WritableStream({
      write: async (chunk) => {
        await this.#writer.write(AdbShellProtocolPacket.serialize({
          id: AdbShellProtocolId.Stdin,
          data: chunk
        }));
      },
      close: () => (
        // Only shell protocol + raw mode supports closing stdin
        this.#writer.write(AdbShellProtocolPacket.serialize({
          id: AdbShellProtocolId.CloseStdin,
          data: EmptyUint8Array
        }))
      )
    });
  }
  kill() {
    return this.#socket.close();
  }
};

// node_modules/@yume-chan/adb/esm/commands/subprocess/shell/pty.js
var AdbShellProtocolPtyProcess = class {
  #socket;
  #writer;
  #input;
  get input() {
    return this.#input;
  }
  #stdout;
  get output() {
    return this.#stdout;
  }
  #exited = new PromiseResolver();
  get exited() {
    return this.#exited.promise;
  }
  constructor(socket) {
    this.#socket = socket;
    let stdoutController;
    this.#stdout = new PushReadableStream((controller) => {
      stdoutController = controller;
    });
    socket.readable.pipeThrough(new StructDeserializeStream(AdbShellProtocolPacket)).pipeTo(new WritableStream({
      write: async (chunk) => {
        switch (chunk.id) {
          case AdbShellProtocolId.Exit:
            this.#exited.resolve(chunk.data[0]);
            break;
          case AdbShellProtocolId.Stdout:
            await stdoutController.enqueue(chunk.data);
            break;
        }
      }
    })).then(() => {
      stdoutController.close();
      this.#exited.reject(new Error("Socket ended without exit message"));
    }, (e) => {
      stdoutController.error(e);
      this.#exited.reject(e);
    });
    this.#writer = this.#socket.writable.getWriter();
    this.#input = new maybe_consumable_exports.WritableStream({
      write: (chunk) => this.#writeStdin(chunk)
    });
  }
  #writeStdin(chunk) {
    return this.#writer.write(AdbShellProtocolPacket.serialize({
      id: AdbShellProtocolId.Stdin,
      data: chunk
    }));
  }
  async resize(rows, cols) {
    await this.#writer.write(AdbShellProtocolPacket.serialize({
      id: AdbShellProtocolId.WindowSizeChange,
      // The "correct" format is `${rows}x${cols},${x_pixels}x${y_pixels}`
      // However, according to https://linux.die.net/man/4/tty_ioctl
      // `x_pixels` and `y_pixels` are unused, so always sending `0` should be fine.
      data: encodeUtf8(`${rows}x${cols},0x0\0`)
    }));
  }
  sigint() {
    return this.#writeStdin(new Uint8Array([3]));
  }
  kill() {
    return this.#socket.close();
  }
};

// node_modules/@yume-chan/adb/esm/commands/subprocess/shell/spawner.js
var AdbShellProtocolSpawner = class {
  #spawn;
  constructor(spawn4) {
    this.#spawn = spawn4;
  }
  spawn(command, signal) {
    signal?.throwIfAborted();
    if (typeof command === "string") {
      command = splitCommand(command);
    }
    return this.#spawn(command, signal);
  }
  async spawnWait(command) {
    const process2 = await this.spawn(command);
    const [stdout, stderr, exitCode] = await Promise.all([
      process2.stdout.pipeThrough(new ConcatBufferStream()),
      process2.stderr.pipeThrough(new ConcatBufferStream()),
      process2.exited
    ]);
    return { stdout, stderr, exitCode };
  }
  async spawnWaitText(command) {
    const process2 = await this.spawn(command);
    const [stdout, stderr, exitCode] = await Promise.all([
      process2.stdout.pipeThrough(new TextDecoderStream()).pipeThrough(new ConcatStringStream()),
      process2.stderr.pipeThrough(new TextDecoderStream()).pipeThrough(new ConcatStringStream()),
      process2.exited
    ]);
    return { stdout, stderr, exitCode };
  }
};

// node_modules/@yume-chan/adb/esm/commands/subprocess/shell/service.js
var AdbShellProtocolSubprocessService = class extends AdbShellProtocolSpawner {
  #adb;
  get adb() {
    return this.#adb;
  }
  get isSupported() {
    return this.#adb.canUseFeature(AdbFeature.ShellV2);
  }
  constructor(adb) {
    super(async (command, signal) => {
      const socket = await this.#adb.createSocket(`shell,v2,raw:${command.join(" ")}`);
      if (signal?.aborted) {
        await socket.close();
        throw signal.reason;
      }
      return new AdbShellProtocolProcessImpl(socket, signal);
    });
    this.#adb = adb;
  }
  async pty(options) {
    let service = "shell,v2,pty";
    if (options?.terminalType) {
      service += `,TERM=` + options.terminalType;
    }
    service += ":";
    if (options) {
      if (typeof options.command === "string") {
        service += options.command;
      } else if (Array.isArray(options.command)) {
        service += options.command.join(" ");
      }
    }
    return new AdbShellProtocolPtyProcess(await this.#adb.createSocket(service));
  }
};

// node_modules/@yume-chan/adb/esm/commands/subprocess/service.js
var AdbSubprocessService = class {
  #adb;
  get adb() {
    return this.#adb;
  }
  #noneProtocol;
  get noneProtocol() {
    return this.#noneProtocol;
  }
  #shellProtocol;
  get shellProtocol() {
    return this.#shellProtocol;
  }
  constructor(adb) {
    this.#adb = adb;
    this.#noneProtocol = new AdbNoneProtocolSubprocessService(adb);
    if (adb.canUseFeature(AdbFeature.ShellV2)) {
      this.#shellProtocol = new AdbShellProtocolSubprocessService(adb);
    }
  }
};

// node_modules/@yume-chan/adb/esm/commands/sync/response.js
function encodeAsciiUnchecked(value) {
  const result = new Uint8Array(value.length);
  for (let i = 0; i < value.length; i += 1) {
    result[i] = value.charCodeAt(i);
  }
  return result;
}
// @__NO_SIDE_EFFECTS__
function adbSyncEncodeId(value) {
  const buffer2 = encodeAsciiUnchecked(value);
  return getUint32LittleEndian(buffer2, 0);
}
var AdbSyncResponseId = {
  Entry: /* @__PURE__ */ adbSyncEncodeId("DENT"),
  Entry2: /* @__PURE__ */ adbSyncEncodeId("DNT2"),
  Lstat: /* @__PURE__ */ adbSyncEncodeId("STAT"),
  Stat: /* @__PURE__ */ adbSyncEncodeId("STA2"),
  Lstat2: /* @__PURE__ */ adbSyncEncodeId("LST2"),
  Done: /* @__PURE__ */ adbSyncEncodeId("DONE"),
  Data: /* @__PURE__ */ adbSyncEncodeId("DATA"),
  Ok: /* @__PURE__ */ adbSyncEncodeId("OKAY"),
  Fail: /* @__PURE__ */ adbSyncEncodeId("FAIL")
};
var AdbSyncError = class extends Error {
};
var AdbSyncFailResponse = struct({ message: string(u32) }, {
  littleEndian: true,
  postDeserialize(value) {
    throw new AdbSyncError(value.message);
  }
});
async function adbSyncReadResponse(stream, id, type) {
  if (typeof id === "string") {
    id = /* @__PURE__ */ adbSyncEncodeId(id);
  }
  const buffer2 = await stream.readExactly(4);
  switch (getUint32LittleEndian(buffer2, 0)) {
    case AdbSyncResponseId.Fail:
      await AdbSyncFailResponse.deserialize(stream);
      throw new Error("Unreachable");
    case id:
      return await type.deserialize(stream);
    default:
      throw new Error(`Expected '${id}', but got '${decodeUtf8(buffer2)}'`);
  }
}
async function* adbSyncReadResponses(stream, id, type) {
  if (typeof id === "string") {
    id = /* @__PURE__ */ adbSyncEncodeId(id);
  }
  while (true) {
    const buffer2 = await stream.readExactly(4);
    switch (getUint32LittleEndian(buffer2, 0)) {
      case AdbSyncResponseId.Fail:
        await AdbSyncFailResponse.deserialize(stream);
        unreachable();
      case AdbSyncResponseId.Done:
        await stream.readExactly(type.size);
        return;
      case id:
        yield await type.deserialize(stream);
        break;
      default:
        throw new Error(`Expected '${id}' or '${AdbSyncResponseId.Done}', but got '${decodeUtf8(buffer2)}'`);
    }
  }
}

// node_modules/@yume-chan/adb/esm/commands/sync/request.js
var AdbSyncRequestId = {
  List: adbSyncEncodeId("LIST"),
  ListV2: adbSyncEncodeId("LIS2"),
  Send: adbSyncEncodeId("SEND"),
  SendV2: adbSyncEncodeId("SND2"),
  Lstat: adbSyncEncodeId("STAT"),
  Stat: adbSyncEncodeId("STA2"),
  LstatV2: adbSyncEncodeId("LST2"),
  Data: adbSyncEncodeId("DATA"),
  Done: adbSyncEncodeId("DONE"),
  Receive: adbSyncEncodeId("RECV")
};
var AdbSyncNumberRequest = struct({ id: u32, arg: u32 }, { littleEndian: true });
async function adbSyncWriteRequest(writable, id, value) {
  if (typeof id === "string") {
    id = adbSyncEncodeId(id);
  }
  if (typeof value === "number") {
    await writable.write(AdbSyncNumberRequest.serialize({ id, arg: value }));
    return;
  }
  if (typeof value === "string") {
    value = encodeUtf8(value);
  }
  await writable.write(AdbSyncNumberRequest.serialize({ id, arg: value.length }));
  await writable.write(value);
}

// node_modules/@yume-chan/adb/esm/commands/sync/stat.js
var LinuxFileType = {
  Directory: 4,
  File: 8,
  Link: 10
};
var AdbSyncLstatResponse = struct({ mode: u32, size: u32, mtime: u32 }, {
  littleEndian: true,
  extra: {
    get type() {
      return this.mode >> 12;
    },
    get permission() {
      return this.mode & 4095;
    }
  },
  postDeserialize(value) {
    if (value.mode === 0 && value.size === 0 && value.mtime === 0) {
      throw new Error("lstat error");
    }
    return value;
  }
});
var AdbSyncStatErrorCode = {
  SUCCESS: 0,
  EACCES: 13,
  EEXIST: 17,
  EFAULT: 14,
  EFBIG: 27,
  EINTR: 4,
  EINVAL: 22,
  EIO: 5,
  EISDIR: 21,
  ELOOP: 40,
  EMFILE: 24,
  ENAMETOOLONG: 36,
  ENFILE: 23,
  ENOENT: 2,
  ENOMEM: 12,
  ENOSPC: 28,
  ENOTDIR: 20,
  EOVERFLOW: 75,
  EPERM: 1,
  EROFS: 30,
  ETXTBSY: 26
};
var AdbSyncStatErrorName = /* @__PURE__ */ (() => Object.fromEntries(Object.entries(AdbSyncStatErrorCode).map(([key, value]) => [
  value,
  key
])))();
var AdbSyncStatResponse = struct({
  error: u32(),
  dev: u64,
  ino: u64,
  mode: u32,
  nlink: u32,
  uid: u32,
  gid: u32,
  size: u64,
  atime: u64,
  mtime: u64,
  ctime: u64
}, {
  littleEndian: true,
  extra: {
    get type() {
      return this.mode >> 12;
    },
    get permission() {
      return this.mode & 4095;
    }
  },
  postDeserialize(value) {
    if (value.error) {
      throw new Error(AdbSyncStatErrorName[value.error]);
    }
    return value;
  }
});
async function adbSyncLstat(socket, path10, v2) {
  const locked = await socket.lock();
  try {
    if (v2) {
      await adbSyncWriteRequest(locked, AdbSyncRequestId.LstatV2, path10);
      return await adbSyncReadResponse(locked, AdbSyncResponseId.Lstat2, AdbSyncStatResponse);
    } else {
      await adbSyncWriteRequest(locked, AdbSyncRequestId.Lstat, path10);
      const response = await adbSyncReadResponse(locked, AdbSyncResponseId.Lstat, AdbSyncLstatResponse);
      return {
        mode: response.mode,
        // Convert to `BigInt` to make it compatible with `AdbSyncStatResponse`
        size: BigInt(response.size),
        mtime: BigInt(response.mtime),
        get type() {
          return response.type;
        },
        get permission() {
          return response.permission;
        }
      };
    }
  } finally {
    locked.release();
  }
}
async function adbSyncStat(socket, path10) {
  const locked = await socket.lock();
  try {
    await adbSyncWriteRequest(locked, AdbSyncRequestId.Stat, path10);
    return await adbSyncReadResponse(locked, AdbSyncResponseId.Stat, AdbSyncStatResponse);
  } finally {
    locked.release();
  }
}

// node_modules/@yume-chan/adb/esm/commands/sync/list.js
var AdbSyncEntryResponse = extend(AdbSyncLstatResponse, {
  name: string(u32)
});
var AdbSyncEntry2Response = extend(AdbSyncStatResponse, {
  name: string(u32)
});
async function* adbSyncOpenDirV2(socket, path10) {
  const locked = await socket.lock();
  try {
    await adbSyncWriteRequest(locked, AdbSyncRequestId.ListV2, path10);
    for await (const item of adbSyncReadResponses(locked, AdbSyncResponseId.Entry2, AdbSyncEntry2Response)) {
      if (item.error !== AdbSyncStatErrorCode.SUCCESS) {
        continue;
      }
      yield item;
    }
  } finally {
    locked.release();
  }
}
async function* adbSyncOpenDirV1(socket, path10) {
  const locked = await socket.lock();
  try {
    await adbSyncWriteRequest(locked, AdbSyncRequestId.List, path10);
    for await (const item of adbSyncReadResponses(locked, AdbSyncResponseId.Entry, AdbSyncEntryResponse)) {
      yield item;
    }
  } finally {
    locked.release();
  }
}
async function* adbSyncOpenDir(socket, path10, v2) {
  if (v2) {
    yield* adbSyncOpenDirV2(socket, path10);
  } else {
    for await (const item of adbSyncOpenDirV1(socket, path10)) {
      yield {
        mode: item.mode,
        size: BigInt(item.size),
        mtime: BigInt(item.mtime),
        get type() {
          return item.type;
        },
        get permission() {
          return item.permission;
        },
        name: item.name
      };
    }
  }
}

// node_modules/@yume-chan/adb/esm/commands/sync/pull.js
var AdbSyncDataResponse = struct({ data: buffer(u32) }, { littleEndian: true });
async function* adbSyncPullGenerator(socket, path10) {
  const locked = await socket.lock();
  let done = false;
  try {
    await adbSyncWriteRequest(locked, AdbSyncRequestId.Receive, path10);
    for await (const packet of adbSyncReadResponses(locked, AdbSyncResponseId.Data, AdbSyncDataResponse)) {
      yield packet.data;
    }
    done = true;
  } catch (e) {
    done = true;
    throw e;
  } finally {
    if (!done) {
      for await (const packet of adbSyncReadResponses(locked, AdbSyncResponseId.Data, AdbSyncDataResponse)) {
        void packet;
      }
    }
    locked.release();
  }
}
function adbSyncPull(socket, path10) {
  return ReadableStream.from(adbSyncPullGenerator(socket, path10));
}

// node_modules/@yume-chan/adb/esm/commands/sync/push.js
var ADB_SYNC_MAX_PACKET_SIZE = 64 * 1024;
var AdbSyncOkResponse = struct({ unused: u32 }, { littleEndian: true });
async function pipeFileData(locked, file, packetSize, mtime) {
  const abortController = new AbortController2();
  file.pipeThrough(new DistributionStream(packetSize, true)).pipeTo(new maybe_consumable_exports.WritableStream({
    write(chunk) {
      return adbSyncWriteRequest(locked, AdbSyncRequestId.Data, chunk);
    }
  }), { signal: abortController.signal }).then(async () => {
    await adbSyncWriteRequest(locked, AdbSyncRequestId.Done, mtime);
    await locked.flush();
  }, NOOP);
  await adbSyncReadResponse(locked, AdbSyncResponseId.Ok, AdbSyncOkResponse).catch((e) => {
    abortController.abort();
    throw e;
  });
}
async function adbSyncPushV1({ socket, filename, file, type = LinuxFileType.File, permission = 438, mtime = Date.now() / 1e3 | 0, packetSize = ADB_SYNC_MAX_PACKET_SIZE }) {
  const locked = await socket.lock();
  try {
    const mode = type << 12 | permission;
    const pathAndMode = `${filename},${mode.toString()}`;
    await adbSyncWriteRequest(locked, AdbSyncRequestId.Send, pathAndMode);
    await pipeFileData(locked, file, packetSize, mtime);
  } finally {
    locked.release();
  }
}
var AdbSyncSendV2Flags = {
  None: 0,
  Brotli: 1,
  /**
   * 2
   */
  Lz4: 1 << 1,
  /**
   * 4
   */
  Zstd: 1 << 2,
  DryRun: 2147483648
};
var AdbSyncSendV2Request = struct({ id: u32, mode: u32, flags: u32() }, { littleEndian: true });
async function adbSyncPushV2({ socket, filename, file, type = LinuxFileType.File, permission = 438, mtime = Date.now() / 1e3 | 0, packetSize = ADB_SYNC_MAX_PACKET_SIZE, dryRun = false }) {
  const locked = await socket.lock();
  try {
    await adbSyncWriteRequest(locked, AdbSyncRequestId.SendV2, filename);
    const mode = type << 12 | permission;
    let flags = AdbSyncSendV2Flags.None;
    if (dryRun) {
      flags |= AdbSyncSendV2Flags.DryRun;
    }
    await locked.write(AdbSyncSendV2Request.serialize({
      id: AdbSyncRequestId.SendV2,
      mode,
      flags
    }));
    await pipeFileData(locked, file, packetSize, mtime);
  } finally {
    locked.release();
  }
}
function adbSyncPush(options) {
  if (options.v2) {
    return adbSyncPushV2(options);
  }
  if (options.dryRun) {
    throw new Error("dryRun is not supported in v1");
  }
  return adbSyncPushV1(options);
}

// node_modules/@yume-chan/adb/esm/commands/sync/socket.js
var AdbSyncSocketLocked = class {
  #writer;
  #readable;
  #socketLock;
  #writeLock = new AutoResetEvent();
  #combiner;
  get position() {
    return this.#readable.position;
  }
  constructor(writer, readable, bufferSize, lock) {
    this.#writer = writer;
    this.#readable = readable;
    this.#socketLock = lock;
    this.#combiner = new BufferCombiner(bufferSize);
  }
  #write(buffer2) {
    return Consumable.WritableStream.write(this.#writer, buffer2);
  }
  async flush() {
    try {
      await this.#writeLock.wait();
      const buffer2 = this.#combiner.flush();
      if (buffer2) {
        await this.#write(buffer2);
      }
    } finally {
      this.#writeLock.notifyOne();
    }
  }
  async write(data) {
    try {
      await this.#writeLock.wait();
      for (const buffer2 of this.#combiner.push(data)) {
        await this.#write(buffer2);
      }
    } finally {
      this.#writeLock.notifyOne();
    }
  }
  async readExactly(length) {
    await this.flush();
    return await this.#readable.readExactly(length);
  }
  release() {
    this.#combiner.flush();
    this.#socketLock.notifyOne();
  }
  async close() {
    await this.#readable.cancel();
  }
};
var AdbSyncSocket = class {
  #lock = new AutoResetEvent();
  #socket;
  #locked;
  constructor(socket, bufferSize) {
    this.#socket = socket;
    this.#locked = new AdbSyncSocketLocked(socket.writable.getWriter(), new BufferedReadableStream(socket.readable), bufferSize, this.#lock);
  }
  async lock() {
    await this.#lock.wait();
    return this.#locked;
  }
  async close() {
    await this.#locked.close();
    await this.#socket.close();
  }
};

// node_modules/@yume-chan/adb/esm/commands/sync/sync.js
function dirname(path10) {
  const end = path10.lastIndexOf("/");
  if (end === -1) {
    throw new Error(`Invalid path`);
  }
  if (end === 0) {
    return "/";
  }
  return path10.substring(0, end);
}
var AdbSync = class {
  _adb;
  _socket;
  #supportsStat;
  #supportsListV2;
  #fixedPushMkdir;
  #supportsSendReceiveV2;
  #needPushMkdirWorkaround;
  get supportsStat() {
    return this.#supportsStat;
  }
  get supportsListV2() {
    return this.#supportsListV2;
  }
  get fixedPushMkdir() {
    return this.#fixedPushMkdir;
  }
  get supportsSendReceiveV2() {
    return this.#supportsSendReceiveV2;
  }
  get needPushMkdirWorkaround() {
    return this.#needPushMkdirWorkaround;
  }
  constructor(adb, socket) {
    this._adb = adb;
    this._socket = new AdbSyncSocket(socket, adb.maxPayloadSize);
    this.#supportsStat = adb.canUseFeature(AdbFeature.StatV2);
    this.#supportsListV2 = adb.canUseFeature(AdbFeature.ListV2);
    this.#fixedPushMkdir = adb.canUseFeature(AdbFeature.FixedPushMkdir);
    this.#supportsSendReceiveV2 = adb.canUseFeature(AdbFeature.SendReceiveV2);
    this.#needPushMkdirWorkaround = this._adb.canUseFeature(AdbFeature.ShellV2) && !this.fixedPushMkdir;
  }
  /**
   * Gets information of a file or folder.
   *
   * If `path` points to a symbolic link, the returned information is about the link itself (with `type` being `LinuxFileType.Link`).
   */
  async lstat(path10) {
    return await adbSyncLstat(this._socket, path10, this.#supportsStat);
  }
  /**
   * Gets the information of a file or folder.
   *
   * If `path` points to a symbolic link, it will be resolved and the returned information is about the target (with `type` being `LinuxFileType.File` or `LinuxFileType.Directory`).
   */
  async stat(path10) {
    if (!this.#supportsStat) {
      throw new Error("Not supported");
    }
    return await adbSyncStat(this._socket, path10);
  }
  /**
   * Checks if `path` is a directory, or a symbolic link to a directory.
   *
   * This uses `lstat` internally, thus works on all Android versions.
   */
  async isDirectory(path10) {
    try {
      await this.lstat(path10 + "/");
      return true;
    } catch {
      return false;
    }
  }
  opendir(path10) {
    return adbSyncOpenDir(this._socket, path10, this.supportsListV2);
  }
  async readdir(path10) {
    const results = [];
    for await (const entry of this.opendir(path10)) {
      results.push(entry);
    }
    return results;
  }
  /**
   * Reads the content of a file on device.
   *
   * @param filename The full path of the file on device to read.
   * @returns A `ReadableStream` that contains the file content.
   */
  read(filename) {
    return adbSyncPull(this._socket, filename);
  }
  /**
   * Writes a file on device. If the file name already exists, it will be overwritten.
   *
   * @param options The content and options of the file to write.
   */
  async write(options) {
    if (this.needPushMkdirWorkaround) {
      await this._adb.subprocess.noneProtocol.spawnWait([
        "mkdir",
        "-p",
        escapeArg(dirname(options.filename))
      ]);
    }
    await adbSyncPush({
      v2: this.supportsSendReceiveV2,
      socket: this._socket,
      ...options
    });
  }
  lockSocket() {
    return this._socket.lock();
  }
  dispose() {
    return this._socket.close();
  }
};

// node_modules/@yume-chan/adb/esm/commands/tcpip.js
function parsePort(value) {
  if (!value || value === "0") {
    return void 0;
  }
  return Number.parseInt(value, 10);
}
var AdbTcpIpService = class extends AdbServiceBase {
  async getListenAddresses() {
    const serviceListenAddresses = await this.adb.getProp("service.adb.listen_addrs");
    const servicePort = await this.adb.getProp("service.adb.tcp.port");
    const persistPort = await this.adb.getProp("persist.adb.tcp.port");
    return {
      serviceListenAddresses: serviceListenAddresses != "" ? serviceListenAddresses.split(",") : [],
      servicePort: parsePort(servicePort),
      persistPort: parsePort(persistPort)
    };
  }
  async setPort(port) {
    if (port <= 0) {
      throw new TypeError(`Invalid port ${port}`);
    }
    const output = await this.adb.createSocketAndWait(`tcpip:${port}`);
    if (output !== `restarting in TCP mode port: ${port}
`) {
      throw new Error(output);
    }
    return output;
  }
  async disable() {
    const output = await this.adb.createSocketAndWait("usb:");
    if (output !== "restarting in USB mode\n") {
      throw new Error(output);
    }
    return output;
  }
};

// node_modules/@yume-chan/adb/esm/adb.js
var Adb = class {
  #transport;
  get transport() {
    return this.#transport;
  }
  get serial() {
    return this.#transport.serial;
  }
  get maxPayloadSize() {
    return this.#transport.maxPayloadSize;
  }
  get banner() {
    return this.#transport.banner;
  }
  get disconnected() {
    return this.#transport.disconnected;
  }
  get clientFeatures() {
    return this.#transport.clientFeatures;
  }
  get deviceFeatures() {
    return this.banner.features;
  }
  subprocess;
  power;
  reverse;
  tcpip;
  constructor(transport) {
    this.#transport = transport;
    this.subprocess = new AdbSubprocessService(this);
    this.power = new AdbPower(this);
    this.reverse = new AdbReverseService(this);
    this.tcpip = new AdbTcpIpService(this);
  }
  canUseFeature(feature) {
    return this.clientFeatures.includes(feature) && this.deviceFeatures.includes(feature);
  }
  /**
   * Creates a new ADB Socket to the specified service or socket address.
   */
  async createSocket(service) {
    return this.#transport.connect(service);
  }
  async createSocketAndWait(service) {
    const socket = await this.createSocket(service);
    return await socket.readable.pipeThrough(new TextDecoderStream()).pipeThrough(new ConcatStringStream());
  }
  getProp(key) {
    return this.subprocess.noneProtocol.spawnWaitText(["getprop", key]).then((output) => output.trim());
  }
  rm(filenames, options) {
    const args = ["rm"];
    if (options?.recursive) {
      args.push("-r");
    }
    if (options?.force) {
      args.push("-f");
    }
    if (Array.isArray(filenames)) {
      for (const filename of filenames) {
        args.push(escapeArg(filename));
      }
    } else {
      args.push(escapeArg(filenames));
    }
    args.push("</dev/null");
    return this.subprocess.noneProtocol.spawnWaitText(args);
  }
  async sync() {
    const socket = await this.createSocket("sync:");
    return new AdbSync(this, socket);
  }
  async framebuffer() {
    return framebuffer(this);
  }
  async close() {
    await this.#transport.close();
  }
};

// node_modules/@yume-chan/adb/esm/banner.js
var AdbBannerKey = {
  Product: "ro.product.name",
  Model: "ro.product.model",
  Device: "ro.product.device",
  Features: "features"
};
var AdbBanner = class _AdbBanner {
  static parse(banner) {
    let state;
    let product;
    let model;
    let device;
    let features = [];
    const pieces = banner.split("::");
    if (pieces.length > 1) {
      state = pieces[0].trim() || void 0;
      const props = pieces[1];
      for (const prop of props.split(";")) {
        if (!prop) {
          continue;
        }
        const keyValue = prop.split("=");
        if (keyValue.length !== 2) {
          continue;
        }
        const [key, value] = keyValue;
        switch (key) {
          case AdbBannerKey.Product:
            product = value;
            break;
          case AdbBannerKey.Model:
            model = value;
            break;
          case AdbBannerKey.Device:
            device = value;
            break;
          case AdbBannerKey.Features:
            features = value.split(",");
            break;
        }
      }
    }
    return new _AdbBanner(state, product, model, device, features);
  }
  #state;
  get state() {
    return this.#state;
  }
  #product;
  get product() {
    return this.#product;
  }
  #model;
  get model() {
    return this.#model;
  }
  #device;
  get device() {
    return this.#device;
  }
  #features = [];
  get features() {
    return this.#features;
  }
  // eslint-disable-next-line @typescript-eslint/max-params
  constructor(state, product, model, device, features) {
    this.#state = state;
    this.#product = product;
    this.#model = model;
    this.#device = device;
    this.#features = features;
  }
};

// node_modules/@yume-chan/adb/esm/server/commands/m-dns.js
var MDnsCommands = class {
  #client;
  constructor(client) {
    this.#client = client;
  }
  async check() {
    const connection = await this.#client.createConnection("host:mdns:check");
    try {
      const response = await connection.readString();
      return !response.startsWith("ERROR:");
    } finally {
      await connection.dispose();
    }
  }
  async getServices() {
    const connection = await this.#client.createConnection("host:mdns:services");
    try {
      const response = await connection.readString();
      return response.split("\n").filter(Boolean).map((line) => {
        const parts = line.split("	");
        return {
          name: parts[0],
          service: parts[1],
          address: parts[2]
        };
      });
    } finally {
      await connection.dispose();
    }
  }
};

// node_modules/@yume-chan/adb/esm/server/stream.js
var OKAY2 = encodeUtf8("OKAY");
var FAIL = encodeUtf8("FAIL");
var AdbServerStream = class {
  #connection;
  #buffered;
  #writer;
  constructor(connection) {
    this.#connection = connection;
    this.#buffered = new BufferedReadableStream(connection.readable);
    this.#writer = connection.writable.getWriter();
  }
  readExactly(length) {
    return this.#buffered.readExactly(length);
  }
  readString = bipedal(function* (then) {
    const data = yield* then(this.readExactly(4));
    const length = hexToNumber(data);
    if (length === 0) {
      return "";
    } else {
      const decoder = new TextDecoder2();
      let result = "";
      const iterator = this.#buffered.iterateExactly(length);
      while (true) {
        const { done, value } = iterator.next();
        if (done) {
          break;
        }
        result += decoder.decode(yield* then(value), { stream: true });
      }
      result += decoder.decode();
      return result;
    }
  });
  async readOkay() {
    const response = await this.readExactly(4);
    if (sequenceEqual(response, OKAY2)) {
      return;
    }
    if (sequenceEqual(response, FAIL)) {
      const reason = await this.readString();
      throw new Error(reason);
    }
    throw new Error(`Unexpected response: ${decodeUtf8(response)}`);
  }
  async writeString(value) {
    const encoded = encodeUtf8(value);
    const buffer2 = new Uint8Array(4 + encoded.length);
    write4HexDigits(buffer2, 0, encoded.length);
    buffer2.set(encoded, 4);
    await this.#writer.write(buffer2);
  }
  release() {
    this.#writer.releaseLock();
    return {
      readable: this.#buffered.release(),
      writable: this.#connection.writable,
      closed: this.#connection.closed,
      close: () => this.#connection.close()
    };
  }
  async dispose() {
    void tryCancel(this.#buffered);
    void tryClose(this.#writer);
    await this.#connection.close();
  }
};

// node_modules/@yume-chan/adb/esm/server/commands/wireless.js
var NetworkError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "NetworkError";
  }
};
var UnauthorizedError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "UnauthorizedError";
  }
};
var AlreadyConnectedError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "AlreadyConnectedError";
  }
};
var WirelessCommands = class {
  #client;
  constructor(client) {
    this.#client = client;
  }
  /**
   * `adb pair <password> <address>`
   */
  async pair(address, password) {
    const connection = await this.#client.createConnection(`host:pair:${password}:${address}`);
    try {
      const response = await connection.readExactly(4);
      if (sequenceEqual(response, FAIL)) {
        throw new Error(await connection.readString());
      }
      const length = hexToNumber(response);
      await connection.readExactly(length);
    } finally {
      await connection.dispose();
    }
  }
  /**
   * `adb connect <address>`
   */
  async connect(address) {
    const connection = await this.#client.createConnection(`host:connect:${address}`);
    try {
      const response = await connection.readString();
      switch (response) {
        case `already connected to ${address}`:
          throw new AlreadyConnectedError(response);
        case `failed to connect to ${address}`:
        // `adb pair` mode not authorized
        case `failed to authenticate to ${address}`:
          throw new UnauthorizedError(response);
        case `connected to ${address}`:
          return;
        default:
          throw new NetworkError(response);
      }
    } finally {
      await connection.dispose();
    }
  }
  /**
   * `adb disconnect <address>`
   */
  async disconnect(address) {
    const connection = await this.#client.createConnection(`host:disconnect:${address}`);
    try {
      await connection.readString();
    } finally {
      await connection.dispose();
    }
  }
};

// node_modules/@yume-chan/adb/esm/server/observer.js
function unorderedRemove(array, index) {
  if (index < 0 || index >= array.length) {
    return;
  }
  array[index] = array[array.length - 1];
  array.length -= 1;
}
function filterDeviceStates(devices, states) {
  return devices.filter((device) => states.includes(device.state));
}
var AdbServerDeviceObserverOwner = class {
  current = [];
  #client;
  #stream;
  #observers = [];
  constructor(client) {
    this.#client = client;
  }
  async #receive(stream) {
    const response = await stream.readString();
    const next = AdbServerClient.parseDeviceList(response);
    const removed = this.current.slice();
    const added = [];
    for (const nextDevice of next) {
      const index = removed.findIndex((device) => device.transportId === nextDevice.transportId);
      if (index === -1) {
        added.push(nextDevice);
        continue;
      }
      unorderedRemove(removed, index);
    }
    this.current = next;
    if (added.length) {
      for (const observer of this.#observers) {
        const filtered = filterDeviceStates(added, observer.includeStates);
        if (filtered.length) {
          observer.onDeviceAdd.fire(filtered);
        }
      }
    }
    if (removed.length) {
      for (const observer of this.#observers) {
        const filtered = filterDeviceStates(removed, observer.includeStates);
        if (filtered.length) {
          observer.onDeviceRemove.fire(removed);
        }
      }
    }
    for (const observer of this.#observers) {
      const filtered = filterDeviceStates(this.current, observer.includeStates);
      observer.onListChange.fire(filtered);
    }
  }
  async #receiveLoop(stream) {
    try {
      while (true) {
        await this.#receive(stream);
      }
    } catch (e) {
      this.#stream = void 0;
      for (const observer of this.#observers) {
        observer.onError.fire(e);
      }
    }
  }
  async #connect() {
    const stream = await this.#client.createConnection(
      "host:track-devices-l",
      // Each individual observer will ref depending on their options
      { unref: true }
    );
    await this.#receive(stream);
    void this.#receiveLoop(stream);
    return stream;
  }
  async #handleObserverStop(stream) {
    if (this.#observers.length === 0) {
      this.#stream = void 0;
      await stream.dispose();
    }
  }
  async createObserver(options) {
    options?.signal?.throwIfAborted();
    let current = [];
    const onDeviceAdd = new EventEmitter();
    const onDeviceRemove = new EventEmitter();
    const onListChange = new StickyEventEmitter();
    const onError = new StickyEventEmitter();
    const includeStates = options?.includeStates ?? [
      "device",
      "unauthorized"
    ];
    const observer = {
      includeStates,
      onDeviceAdd,
      onDeviceRemove,
      onListChange,
      onError
    };
    this.#observers.push(observer);
    onListChange.event((value) => current = value);
    let stream;
    if (!this.#stream) {
      this.#stream = this.#connect();
      try {
        stream = await this.#stream;
      } catch (e) {
        this.#stream = void 0;
        throw e;
      }
    } else {
      stream = await this.#stream;
      onListChange.fire(filterDeviceStates(this.current, includeStates));
    }
    const ref = new Ref(options);
    const stop = async () => {
      unorderedRemove(this.#observers, this.#observers.indexOf(observer));
      await this.#handleObserverStop(stream);
      ref.unref();
    };
    if (options?.signal) {
      if (options.signal.aborted) {
        await stop();
        throw options.signal.reason;
      }
      options.signal.addEventListener("abort", () => void stop());
    }
    return {
      onDeviceAdd: onDeviceAdd.event,
      onDeviceRemove: onDeviceRemove.event,
      onListChange: onListChange.event,
      onError: onError.event,
      get current() {
        return current;
      },
      stop
    };
  }
};

// node_modules/@yume-chan/adb/esm/server/transport.js
var ADB_SERVER_DEFAULT_FEATURES = /* @__PURE__ */ (() => [
  AdbFeature.ShellV2,
  AdbFeature.Cmd,
  AdbFeature.StatV2,
  AdbFeature.ListV2,
  AdbFeature.FixedPushMkdir,
  "apex",
  AdbFeature.Abb,
  // only tells the client the symlink timestamp issue in `adb push --sync` has been fixed.
  // No special handling required.
  "fixed_push_symlink_timestamp",
  AdbFeature.AbbExec,
  "remount_shell",
  "track_app",
  AdbFeature.SendReceiveV2,
  "sendrecv_v2_brotli",
  "sendrecv_v2_lz4",
  "sendrecv_v2_zstd",
  "sendrecv_v2_dry_run_send"
])();
var AdbServerTransport = class {
  #client;
  serial;
  transportId;
  maxPayloadSize = 1 * 1024 * 1024;
  banner;
  #sockets = [];
  #closed = new PromiseResolver();
  #disconnected;
  get disconnected() {
    return this.#disconnected;
  }
  get clientFeatures() {
    return ADB_SERVER_DEFAULT_FEATURES;
  }
  // eslint-disable-next-line @typescript-eslint/max-params
  constructor(client, serial, banner, transportId, disconnected) {
    this.#client = client;
    this.serial = serial;
    this.banner = banner;
    this.transportId = transportId;
    this.#disconnected = Promise.race([this.#closed.promise, disconnected]);
  }
  async connect(service) {
    const socket = await this.#client.createDeviceConnection({ transportId: this.transportId }, service);
    this.#sockets.push(socket);
    return socket;
  }
  async addReverseTunnel(handler, address) {
    return await this.#client.connector.addReverseTunnel(handler, address);
  }
  async removeReverseTunnel(address) {
    await this.#client.connector.removeReverseTunnel(address);
  }
  async clearReverseTunnels() {
    await this.#client.connector.clearReverseTunnels();
  }
  async close() {
    for (const socket of this.#sockets) {
      await socket.close();
    }
    this.#sockets.length = 0;
    this.#closed.resolve();
  }
};

// node_modules/@yume-chan/adb/esm/server/client.js
var AdbServerClient = class _AdbServerClient {
  static NetworkError = NetworkError;
  static UnauthorizedError = UnauthorizedError;
  static AlreadyConnectedError = AlreadyConnectedError;
  static parseDeviceList(value, includeStates = [
    "device",
    "unauthorized"
  ]) {
    const devices = [];
    for (const line of value.split("\n")) {
      if (!line) {
        continue;
      }
      const parts = line.split(" ").filter(Boolean);
      const serial = parts[0];
      const state = parts[1];
      if (!includeStates.includes(state)) {
        continue;
      }
      let product;
      let model;
      let device;
      let transportId;
      for (let i = 2; i < parts.length; i += 1) {
        const [key, value2] = parts[i].split(":");
        switch (key) {
          case "product":
            product = value2;
            break;
          case "model":
            model = value2;
            break;
          case "device":
            device = value2;
            break;
          case "transport_id":
            transportId = BigInt(value2);
            break;
        }
      }
      if (!transportId) {
        throw new Error(`No transport id for device ${serial}`);
      }
      devices.push({
        serial,
        state,
        authenticating: state === "unauthorized",
        product,
        model,
        device,
        transportId
      });
    }
    return devices;
  }
  static formatDeviceService(device, command) {
    if (!device) {
      return `host:${command}`;
    }
    if ("transportId" in device) {
      return `host-transport-id:${device.transportId}:${command}`;
    }
    if ("serial" in device) {
      return `host-serial:${device.serial}:${command}`;
    }
    if ("usb" in device) {
      return `host-usb:${command}`;
    }
    if ("tcp" in device) {
      return `host-local:${command}`;
    }
    throw new TypeError("Invalid device selector");
  }
  connector;
  wireless = new WirelessCommands(this);
  mDns = new MDnsCommands(this);
  #observerOwner = new AdbServerDeviceObserverOwner(this);
  constructor(connector) {
    this.connector = connector;
  }
  async createConnection(request, options) {
    const connection = await this.connector.connect(options);
    const stream = new AdbServerStream(connection);
    try {
      await stream.writeString(request);
    } catch (e) {
      await stream.dispose();
      throw e;
    }
    try {
      await raceSignal(() => stream.readOkay(), options?.signal);
      return stream;
    } catch (e) {
      await stream.dispose();
      throw e;
    }
  }
  /**
   * `adb version`
   */
  async getVersion() {
    const connection = await this.createConnection("host:version");
    try {
      const length = hexToNumber(await connection.readExactly(4));
      const version = hexToNumber(await connection.readExactly(length));
      return version;
    } finally {
      await connection.dispose();
    }
  }
  async validateVersion(minimalVersion) {
    const version = await this.getVersion();
    if (version < minimalVersion) {
      throw new Error(`adb server version (${version}) doesn't match this client (${minimalVersion})`);
    }
  }
  /**
   * `adb kill-server`
   */
  async killServer() {
    const connection = await this.createConnection("host:kill");
    await connection.dispose();
  }
  /**
   * `adb host-features`
   */
  async getServerFeatures() {
    const connection = await this.createConnection("host:host-features");
    try {
      const response = await connection.readString();
      return response.split(",");
    } finally {
      await connection.dispose();
    }
  }
  /**
   * Get a list of connected devices from ADB Server.
   *
   * Equivalent ADB Command: `adb devices -l`
   */
  async getDevices(includeStates = [
    "device",
    "unauthorized"
  ]) {
    const connection = await this.createConnection("host:devices-l");
    try {
      const response = await connection.readString();
      return _AdbServerClient.parseDeviceList(response, includeStates);
    } finally {
      await connection.dispose();
    }
  }
  /**
   * Monitors device list changes.
   */
  async trackDevices(options) {
    return this.#observerOwner.createObserver(options);
  }
  /**
   * `adb -s <device> reconnect` or `adb reconnect offline`
   */
  async reconnectDevice(device) {
    const connection = await this.createConnection(device === "offline" ? "host:reconnect-offline" : _AdbServerClient.formatDeviceService(device, "reconnect"));
    try {
      await connection.readString();
    } finally {
      await connection.dispose();
    }
  }
  /**
   * Gets the features supported by the device.
   * The transport ID of the selected device is also returned,
   * so the caller can execute other commands against the same device.
   * @param device The device selector
   * @returns The transport ID of the selected device, and the features supported by the device.
   */
  async getDeviceFeatures(device) {
    const connection = await this.createDeviceConnection(device, "host:features");
    const stream = new AdbServerStream(connection);
    try {
      const featuresString = await stream.readString();
      const features = featuresString.split(",");
      return { transportId: connection.transportId, features };
    } finally {
      await stream.dispose();
    }
  }
  /**
   * Creates a connection that will forward the service to device.
   * @param device The device selector
   * @param service The service to forward
   * @returns An `AdbServerClient.Socket` that can be used to communicate with the service
   */
  async createDeviceConnection(device, service) {
    let switchService;
    let transportId;
    if (!device) {
      await this.validateVersion(41);
      switchService = `host:tport:any`;
    } else if ("transportId" in device) {
      switchService = `host:transport-id:${device.transportId}`;
      transportId = device.transportId;
    } else if ("serial" in device) {
      await this.validateVersion(41);
      switchService = `host:tport:serial:${device.serial}`;
    } else if ("usb" in device) {
      await this.validateVersion(41);
      switchService = `host:tport:usb`;
    } else if ("tcp" in device) {
      await this.validateVersion(41);
      switchService = `host:tport:local`;
    } else {
      throw new TypeError("Invalid device selector");
    }
    const connection = await this.createConnection(switchService);
    try {
      await connection.writeString(service);
    } catch (e) {
      await connection.dispose();
      throw e;
    }
    try {
      if (transportId === void 0) {
        const array = await connection.readExactly(8);
        transportId = getUint64LittleEndian(array, 0);
      }
      await connection.readOkay();
      const socket = connection.release();
      return {
        transportId,
        service,
        readable: socket.readable,
        writable: socket.writable,
        get closed() {
          return socket.closed;
        },
        async close() {
          await socket.close();
        }
      };
    } catch (e) {
      await connection.dispose();
      throw e;
    }
  }
  async #waitForUnchecked(device, state, options) {
    let type;
    if (!device) {
      type = "any";
    } else if ("transportId" in device) {
      type = "any";
    } else if ("serial" in device) {
      type = "any";
    } else if ("usb" in device) {
      type = "usb";
    } else if ("tcp" in device) {
      type = "local";
    } else {
      throw new TypeError("Invalid device selector");
    }
    const service = _AdbServerClient.formatDeviceService(device, `wait-for-${type}-${state}`);
    const connection = await this.createConnection(service, options);
    try {
      await connection.readOkay();
    } finally {
      await connection.dispose();
    }
  }
  /**
   * Wait for a device to be connected or disconnected.
   *
   * `adb wait-for-<state>`
   *
   * @param device The device selector
   * @param state The state to wait for
   * @param options The options
   * @returns A promise that resolves when the condition is met.
   */
  async waitFor(device, state, options) {
    if (state === "disconnect") {
      await this.validateVersion(41);
    }
    return this.#waitForUnchecked(device, state, options);
  }
  async waitForDisconnect(transportId, options) {
    const serverVersion = await this.getVersion();
    if (serverVersion >= 41) {
      return this.#waitForUnchecked({ transportId }, "disconnect", options);
    } else {
      const observer = await this.trackDevices(options);
      return new Promise((resolve, reject) => {
        observer.onDeviceRemove((devices) => {
          if (devices.some((device) => device.transportId === transportId)) {
            observer.stop();
            resolve();
          }
        });
        observer.onError((e) => {
          observer.stop();
          reject(e);
        });
      });
    }
  }
  /**
   * Creates an ADB Transport for the specified device.
   */
  async createTransport(device) {
    const { transportId, features } = await this.getDeviceFeatures(device);
    const devices = await this.getDevices();
    const info = devices.find((device2) => device2.transportId === transportId);
    const banner = new AdbBanner(info?.state, info?.product, info?.model, info?.device, features);
    const waitAbortController = new AbortController2();
    const disconnected = this.waitForDisconnect(transportId, {
      unref: true,
      signal: waitAbortController.signal
    });
    const transport = new AdbServerTransport(this, info?.serial ?? "", banner, transportId, disconnected);
    const abortDisconnectWait = () => waitAbortController.abort();
    void transport.disconnected.then(abortDisconnectWait, abortDisconnectWait);
    return transport;
  }
  async createAdb(device) {
    const transport = await this.createTransport(device);
    return new Adb(transport);
  }
};
async function raceSignal(callback, ...signals) {
  const abortPromise = new PromiseResolver();
  function abort() {
    abortPromise.reject(this.reason);
  }
  try {
    for (const signal of signals) {
      if (!signal) {
        continue;
      }
      if (signal.aborted) {
        throw signal.reason;
      }
      signal.addEventListener("abort", abort);
    }
    return await Promise.race([callback(), abortPromise.promise]);
  } finally {
    for (const signal of signals) {
      if (!signal) {
        continue;
      }
      signal.removeEventListener("abort", abort);
    }
  }
}

// node_modules/@yume-chan/adb-server-node-tcp/esm/index.js
import { Server, Socket } from "net";
function nodeSocketToConnection(socket) {
  socket.setNoDelay(true);
  const closed = new Promise((resolve) => {
    socket.on("close", resolve);
  });
  return {
    readable: new PushReadableStream((controller) => {
      socket.on("data", async (data) => {
        if (controller.abortSignal.aborted) {
          return;
        }
        socket.pause();
        await controller.enqueue(data);
        socket.resume();
      });
      socket.on("end", () => {
        tryClose(controller);
      });
    }),
    writable: new maybe_consumable_exports.WritableStream({
      write: (chunk) => {
        return new Promise((resolve, reject) => {
          socket.write(chunk, (err) => {
            if (err) {
              reject(err);
            } else {
              resolve();
            }
          });
        });
      }
    }),
    get closed() {
      return closed;
    },
    close() {
      socket.end();
    }
  };
}
var AdbServerNodeTcpConnector = class {
  spec;
  #listeners = /* @__PURE__ */ new Map();
  constructor(spec) {
    this.spec = spec;
  }
  async connect({ unref, signal } = { unref: false }) {
    const socket = new Socket({ signal });
    if (unref) {
      socket.unref();
    }
    socket.connect(this.spec);
    await new Promise((resolve, reject) => {
      socket.once("connect", resolve);
      socket.once("error", reject);
    });
    return nodeSocketToConnection(socket);
  }
  async addReverseTunnel(handler, address) {
    const server = new Server(async (socket) => {
      const connection = nodeSocketToConnection(socket);
      try {
        await handler({
          service: address,
          readable: connection.readable,
          writable: connection.writable,
          get closed() {
            return connection.closed;
          },
          async close() {
            await connection.close();
          }
        });
      } catch {
        socket.end();
      }
    });
    if (address) {
      const url = new URL(address);
      if (url.protocol === "tcp:") {
        server.listen(Number.parseInt(url.port, 10), url.hostname);
      } else if (url.protocol === "unix:") {
        server.listen(url.pathname);
      } else {
        throw new TypeError(`Unsupported protocol ${url.protocol}`);
      }
    } else {
      server.listen();
    }
    await new Promise((resolve, reject) => {
      server.on("listening", () => resolve());
      server.on("error", (e) => reject(e));
    });
    if (!address) {
      const info = server.address();
      address = `tcp:${info.port}`;
    }
    this.#listeners.set(address, server);
    return address;
  }
  removeReverseTunnel(address) {
    const server = this.#listeners.get(address);
    if (!server) {
      return;
    }
    server.close();
    this.#listeners.delete(address);
  }
  clearReverseTunnels() {
    for (const server of this.#listeners.values()) {
      server.close();
    }
    this.#listeners.clear();
  }
};

// src/config.ts
var import_yaml = __toESM(require_dist(), 1);
import { existsSync as existsSync2, readFileSync } from "node:fs";
import path2 from "node:path";
import { fileURLToPath } from "node:url";
var VALID_LOG_LEVELS = ["V", "D", "I", "W", "E", "F"];
var DEFAULT_PANEL_PORT = 15037;
var VALID_DEVICE_TRANSPORTS = ["any", "usb", "tcp", "emulator"];
var VALID_MULTI_DEVICE_POLICIES = ["prompt", "first", "error"];
function resolveRootDir() {
  const envRoot = process.env.LOGCATAPULT_ROOT?.trim();
  if (envRoot) {
    return path2.resolve(envRoot);
  }
  const currentDir = path2.dirname(fileURLToPath(import.meta.url));
  const twoUp = path2.resolve(currentDir, "../..");
  const threeUp = path2.resolve(currentDir, "../../..");
  if (path2.basename(path2.dirname(currentDir)) === "app" && !existsSync2(path2.join(threeUp, "dev", "app"))) {
    return twoUp;
  }
  return threeUp;
}
function resolveFromRoot(rootDir, targetPath) {
  return path2.isAbsolute(targetPath) ? path2.normalize(targetPath) : path2.resolve(rootDir, targetPath);
}
function getRuntimePlatformTag() {
  switch (process.platform) {
    case "win32":
      return "windows";
    case "darwin":
      return "darwin";
    case "linux":
      return "linux";
    default:
      return process.platform;
  }
}
function resolveFallbackAdbPath(rootDir, rawPath) {
  const applyWinExe = (basePath) => {
    if (process.platform === "win32" && !basePath.toLowerCase().endsWith(".exe")) {
      const withExe = `${basePath}.exe`;
      if (existsSync2(withExe) || !existsSync2(basePath)) {
        return withExe;
      }
    }
    return basePath;
  };
  const resolved = applyWinExe(resolveFromRoot(rootDir, rawPath));
  const normalizedRaw = rawPath.replaceAll("\\", "/").replace(/^\.\//, "");
  if (normalizedRaw === "dev/libs/adb" || normalizedRaw === "libs/adb") {
    const platformTag = getRuntimePlatformTag();
    const archTag = process.arch;
    const candidates = [
      path2.resolve(rootDir, "dev", "libs", `${platformTag}-${archTag}`, "adb"),
      path2.resolve(rootDir, "dev", "libs", platformTag, "adb"),
      path2.resolve(rootDir, "dev", "libs", "adb"),
      path2.resolve(rootDir, "libs", `${platformTag}-${archTag}`, "adb"),
      path2.resolve(rootDir, "libs", platformTag, "adb"),
      path2.resolve(rootDir, "libs", "adb")
    ].map(applyWinExe);
    for (const candidate of candidates) {
      if (existsSync2(candidate)) {
        return candidate;
      }
    }
  }
  return resolved;
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function readString(obj, key, fallback) {
  const value = obj[key];
  if (value === void 0 || value === null) {
    return fallback;
  }
  if (typeof value !== "string") {
    throw new Error(`\u914D\u7F6E\u9879 "${key}" \u5FC5\u987B\u662F\u5B57\u7B26\u4E32\u3002`);
  }
  return value.trim();
}
function readBoolean(obj, key, fallback) {
  const value = obj[key];
  if (value === void 0 || value === null) {
    return fallback;
  }
  if (typeof value !== "boolean") {
    throw new Error(`\u914D\u7F6E\u9879 "${key}" \u5FC5\u987B\u662F\u5E03\u5C14\u503C\u3002`);
  }
  return value;
}
function readPositiveNumber(obj, key, fallback) {
  const value = obj[key];
  if (value === void 0 || value === null) {
    return fallback;
  }
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error(`\u914D\u7F6E\u9879 "${key}" \u5FC5\u987B\u662F\u5927\u4E8E 0 \u7684\u6570\u5B57\u3002`);
  }
  return value;
}
function readNonNegativeNumber(obj, key, fallback) {
  const value = obj[key];
  if (value === void 0 || value === null) {
    return fallback;
  }
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(`\u914D\u7F6E\u9879 "${key}" \u5FC5\u987B\u662F\u5927\u4E8E\u6216\u7B49\u4E8E 0 \u7684\u6570\u5B57\u3002`);
  }
  return value;
}
function readNonNegativeInteger(obj, key, fallback) {
  const value = readNonNegativeNumber(obj, key, fallback);
  if (!Number.isInteger(value)) {
    throw new Error(`\u914D\u7F6E\u9879 "${key}" \u5FC5\u987B\u662F\u5927\u4E8E\u6216\u7B49\u4E8E 0 \u7684\u6574\u6570\u3002`);
  }
  return value;
}
function readPort(obj, key, fallback) {
  const value = readPositiveNumber(obj, key, fallback);
  if (!Number.isInteger(value) || value > 65535) {
    throw new Error(`\u914D\u7F6E\u9879 "${key}" \u5FC5\u987B\u662F 1 \u5230 65535 \u4E4B\u95F4\u7684\u6574\u6570\u7AEF\u53E3\u3002`);
  }
  return value;
}
function readStringArray(obj, key, fallback) {
  const value = obj[key];
  if (value === void 0 || value === null) {
    return [...fallback];
  }
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    throw new Error(`\u914D\u7F6E\u9879 "${key}" \u5FC5\u987B\u662F\u5B57\u7B26\u4E32\u6570\u7EC4\u3002`);
  }
  return value.map((item) => item.trim()).filter((item) => item.length > 0);
}
function readPidArray(obj, key) {
  const value = obj[key];
  if (value === void 0 || value === null) {
    return [];
  }
  if (!Array.isArray(value) || !value.every((item) => typeof item === "number" && Number.isInteger(item) && item > 0)) {
    throw new Error(`\u914D\u7F6E\u9879 "${key}" \u5FC5\u987B\u662F\u6B63\u6574\u6570 PID \u6570\u7EC4\u3002`);
  }
  return [...new Set(value)];
}
function loadConfig(customConfigPath) {
  const rootDir = resolveRootDir();
  let configPath;
  let usedExampleFallback = false;
  if (customConfigPath) {
    configPath = path2.resolve(customConfigPath);
    if (!existsSync2(configPath)) {
      throw new Error(`\u6307\u5B9A\u7684\u914D\u7F6E\u6587\u4EF6\u4E0D\u5B58\u5728\uFF1A${configPath}`);
    }
  } else {
    const primaryPath = path2.join(rootDir, "config.yaml");
    const examplePath = path2.join(rootDir, "config.example.yaml");
    if (existsSync2(primaryPath)) {
      configPath = primaryPath;
    } else if (existsSync2(examplePath)) {
      configPath = examplePath;
      usedExampleFallback = true;
    } else {
      throw new Error(`\u672A\u5728\u6839\u76EE\u5F55\u627E\u5230 config.yaml \u6216 config.example.yaml\uFF1A${rootDir}`);
    }
  }
  const rawText = readFileSync(configPath, "utf8");
  const parsed = (0, import_yaml.parse)(rawText);
  const root = isRecord(parsed) ? parsed : {};
  const adbSection = isRecord(root.adb) ? root.adb : {};
  const deviceSection = isRecord(root.device) ? root.device : {};
  const filterSection = isRecord(root.filter) ? root.filter : {};
  const outputSection = isRecord(root.output) ? root.output : {};
  const adaptersSection = isRecord(root.adapters) ? root.adapters : {};
  const panelSection = isRecord(adaptersSection.panel) ? adaptersSection.panel : {};
  const rawLevel = readString(filterSection, "minLevel", "V").toUpperCase();
  if (!VALID_LOG_LEVELS.includes(rawLevel)) {
    throw new Error(
      `\u914D\u7F6E\u9879 "filter.minLevel" \u65E0\u6548\uFF1A${rawLevel}\u3002\u53EF\u9009\u503C\u4E3A ${VALID_LOG_LEVELS.join(" | ")}\u3002`
    );
  }
  const rawTransport = readString(deviceSection, "transport", "any").toLowerCase();
  if (!VALID_DEVICE_TRANSPORTS.includes(rawTransport)) {
    throw new Error(
      `\u914D\u7F6E\u9879 "device.transport" \u65E0\u6548\uFF1A${rawTransport}\u3002\u53EF\u9009\u503C\u4E3A ${VALID_DEVICE_TRANSPORTS.join(" | ")}\u3002`
    );
  }
  const rawOnMultiple = readString(deviceSection, "onMultiple", "prompt").toLowerCase();
  if (!VALID_MULTI_DEVICE_POLICIES.includes(rawOnMultiple)) {
    throw new Error(
      `\u914D\u7F6E\u9879 "device.onMultiple" \u65E0\u6548\uFF1A${rawOnMultiple}\u3002\u53EF\u9009\u503C\u4E3A ${VALID_MULTI_DEVICE_POLICIES.join(" | ")}\u3002`
    );
  }
  const rawFallbackBinaryPath = readString(adbSection, "fallbackBinaryPath", "./dev/libs/adb");
  const rawOutputDir = readString(outputSection, "dir", "./logs");
  const rawParsers = readStringArray(adaptersSection, "parsers", []);
  return {
    rootDir,
    configPath,
    usedExampleFallback,
    adb: {
      host: readString(adbSection, "host", "127.0.0.1"),
      port: readPort(adbSection, "port", 5037),
      rawFallbackBinaryPath,
      fallbackBinaryPath: resolveFallbackAdbPath(rootDir, rawFallbackBinaryPath),
      autoStartServer: readBoolean(adbSection, "autoStartServer", true),
      reconnectIntervalMs: readPositiveNumber(adbSection, "reconnectIntervalMs", 3e3)
    },
    device: {
      serial: readString(deviceSection, "serial", ""),
      transport: rawTransport,
      onMultiple: rawOnMultiple
    },
    filter: {
      packageName: readString(filterSection, "packageName", ""),
      includeSubprocesses: readBoolean(filterSection, "includeSubprocesses", true),
      pidPollIntervalMs: readPositiveNumber(filterSection, "pidPollIntervalMs", 1500),
      exitedPidGraceMs: readNonNegativeNumber(filterSection, "exitedPidGraceMs", 5e3),
      sinceNow: readBoolean(filterSection, "sinceNow", false),
      pids: readPidArray(filterSection, "pids"),
      tags: readStringArray(filterSection, "tags", []),
      minLevel: rawLevel,
      buffers: readStringArray(filterSection, "buffers", ["main", "crash"])
    },
    output: {
      dir: resolveFromRoot(rootDir, rawOutputDir),
      filePattern: readString(outputSection, "filePattern", "{date}_{serial}.log"),
      maxFileSizeMB: readPositiveNumber(outputSection, "maxFileSizeMB", 100),
      maxFiles: readNonNegativeInteger(outputSection, "maxFiles", 0),
      flushIntervalMs: readPositiveNumber(outputSection, "flushIntervalMs", 1e3)
    },
    adapters: {
      parsers: rawParsers.map((parserPath) => resolveFromRoot(rootDir, parserPath)),
      panel: {
        enabled: readBoolean(panelSection, "enabled", false),
        host: readString(panelSection, "host", "127.0.0.1"),
        port: readPort(panelSection, "port", DEFAULT_PANEL_PORT)
      }
    }
  };
}

// src/adb/adb-downloader.ts
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync as existsSync3, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path3 from "node:path";
import * as zlib from "node:zlib";
var DEFAULT_ADB_BASE_URL = "https://dl.google.com/android/repository";
var EOCD_SIGNATURE = 101010256;
var CENTRAL_DIR_SIGNATURE = 33639248;
var LOCAL_HEADER_SIGNATURE = 67324752;
var EOCD_MIN_SIZE = 22;
var MAX_COMMENT_LENGTH = 65535;
var PLATFORM_ENTRIES = {
  darwin: ["platform-tools/adb"],
  linux: ["platform-tools/adb"],
  windows: [
    "platform-tools/adb.exe",
    "platform-tools/AdbWinApi.dll",
    "platform-tools/AdbWinUsbApi.dll"
  ]
};
var inFlightDownloads = /* @__PURE__ */ new Map();
var crc32Table = null;
function getCrc32Table() {
  if (crc32Table) {
    return crc32Table;
  }
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let value = i;
    for (let bit = 0; bit < 8; bit++) {
      value = (value & 1) !== 0 ? 3988292384 ^ value >>> 1 : value >>> 1;
    }
    table[i] = value >>> 0;
  }
  crc32Table = table;
  return table;
}
function computeCrc32Fallback(data) {
  const table = getCrc32Table();
  let crc = 4294967295;
  for (let i = 0; i < data.length; i++) {
    crc = table[(crc ^ data[i]) & 255] ^ crc >>> 8;
  }
  return (crc ^ 4294967295) >>> 0;
}
function computeCrc32(data) {
  const maybeNative = zlib.crc32;
  if (typeof maybeNative === "function") {
    return maybeNative(data) >>> 0;
  }
  return computeCrc32Fallback(data);
}
function findEndOfCentralDirectory(zipBuffer) {
  const minOffset = Math.max(0, zipBuffer.length - EOCD_MIN_SIZE - MAX_COMMENT_LENGTH);
  for (let offset = zipBuffer.length - EOCD_MIN_SIZE; offset >= minOffset; offset--) {
    if (zipBuffer.readUInt32LE(offset) === EOCD_SIGNATURE) {
      const commentLength = zipBuffer.readUInt16LE(offset + 20);
      if (offset + EOCD_MIN_SIZE + commentLength === zipBuffer.length) {
        return offset;
      }
    }
  }
  throw new Error("Invalid ZIP archive: End of Central Directory record not found.");
}
function extractZipEntries(zipBuffer, wantedEntries) {
  const targets = new Set(wantedEntries);
  const results = /* @__PURE__ */ new Map();
  if (targets.size === 0) {
    return results;
  }
  const eocdOffset = findEndOfCentralDirectory(zipBuffer);
  const totalEntries = zipBuffer.readUInt16LE(eocdOffset + 10);
  const centralDirSize = zipBuffer.readUInt32LE(eocdOffset + 12);
  const centralDirOffset = zipBuffer.readUInt32LE(eocdOffset + 16);
  if (totalEntries === 65535 || centralDirSize === 4294967295 || centralDirOffset === 4294967295) {
    throw new Error("ZIP64 archives are not supported by this extractor.");
  }
  let offset = centralDirOffset;
  for (let i = 0; i < totalEntries && results.size < targets.size; i++) {
    if (offset + 46 > zipBuffer.length) {
      throw new Error("Invalid ZIP archive: truncated Central Directory header.");
    }
    if (zipBuffer.readUInt32LE(offset) !== CENTRAL_DIR_SIGNATURE) {
      throw new Error(`Invalid ZIP archive: bad Central Directory signature at offset ${offset}.`);
    }
    const compressionMethod = zipBuffer.readUInt16LE(offset + 10);
    const expectedCrc32 = zipBuffer.readUInt32LE(offset + 16);
    const compressedSize = zipBuffer.readUInt32LE(offset + 20);
    const uncompressedSize = zipBuffer.readUInt32LE(offset + 24);
    const fileNameLength = zipBuffer.readUInt16LE(offset + 28);
    const extraFieldLength = zipBuffer.readUInt16LE(offset + 30);
    const commentLength = zipBuffer.readUInt16LE(offset + 32);
    const localHeaderOffset = zipBuffer.readUInt32LE(offset + 42);
    const fileNameStart = offset + 46;
    const fileNameEnd = fileNameStart + fileNameLength;
    const entryName = zipBuffer.subarray(fileNameStart, fileNameEnd).toString("utf8");
    offset = fileNameEnd + extraFieldLength + commentLength;
    if (!targets.has(entryName)) {
      continue;
    }
    if (compressedSize === 4294967295 || uncompressedSize === 4294967295 || localHeaderOffset === 4294967295) {
      throw new Error(`ZIP64 entry is not supported: ${entryName}`);
    }
    if (localHeaderOffset + 30 > zipBuffer.length) {
      throw new Error(`Invalid ZIP archive: truncated Local File Header for ${entryName}.`);
    }
    if (zipBuffer.readUInt32LE(localHeaderOffset) !== LOCAL_HEADER_SIGNATURE) {
      throw new Error(`Invalid ZIP archive: bad Local File Header signature for ${entryName}.`);
    }
    const localFileNameLength = zipBuffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraFieldLength = zipBuffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localFileNameLength + localExtraFieldLength;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > zipBuffer.length) {
      throw new Error(`Invalid ZIP archive: truncated payload for ${entryName}.`);
    }
    const compressedData = zipBuffer.subarray(dataStart, dataEnd);
    let data;
    if (compressionMethod === 0) {
      data = Buffer.from(compressedData);
    } else if (compressionMethod === 8) {
      data = zlib.inflateRawSync(compressedData);
    } else {
      throw new Error(`Unsupported ZIP compression method (${compressionMethod}) for ${entryName}.`);
    }
    if (data.length !== uncompressedSize) {
      throw new Error(
        `Size mismatch for ${entryName}: expected ${uncompressedSize} bytes, got ${data.length} bytes.`
      );
    }
    const actualCrc32 = computeCrc32(data);
    if (actualCrc32 !== expectedCrc32) {
      throw new Error(
        `CRC32 mismatch for ${entryName}: expected 0x${expectedCrc32.toString(16)}, got 0x${actualCrc32.toString(16)}.`
      );
    }
    results.set(entryName, data);
  }
  return results;
}
function detectHostPlatform() {
  switch (process.platform) {
    case "darwin":
      return "darwin";
    case "linux":
      return "linux";
    case "win32":
      return "windows";
    default:
      throw new Error(
        `\u5F53\u524D\u64CD\u4F5C\u7CFB\u7EDF\u4E0D\u652F\u6301\u81EA\u52A8\u4E0B\u8F7D\u5B98\u65B9 ADB\uFF1A${process.platform}\uFF0C\u8BF7\u624B\u52A8\u5B89\u88C5 Android Platform-Tools\u3002`
      );
  }
}
function writeFileAtomic(targetPath, data) {
  const tmpPath = `${targetPath}.${process.pid}.tmp`;
  try {
    writeFileSync(tmpPath, data);
    renameSync(tmpPath, targetPath);
  } catch (error) {
    rmSync(tmpPath, { force: true });
    throw error;
  }
}
function resolveDefaultBundledAdbDir(rootDir, platformTag = detectHostPlatform(), archTag = process.arch) {
  if (existsSync3(path3.join(rootDir, "dev"))) {
    return path3.join(rootDir, "dev", "libs", `${platformTag}-${archTag}`);
  }
  return path3.join(rootDir, "libs", `${platformTag}-${archTag}`);
}
async function performDownload(options, outDir) {
  const platform = detectHostPlatform();
  const requiredEntries = PLATFORM_ENTRIES[platform];
  const baseUrl = (options.baseUrl ?? process.env.LOGCATAPULT_ADB_URL_BASE ?? DEFAULT_ADB_BASE_URL).replace(/\/+$/, "");
  const url = `${baseUrl}/platform-tools-latest-${platform}.zip`;
  console.log(`[adb] \u6B63\u5728\u4E0B\u8F7D\u5B98\u65B9 Platform-Tools\uFF1A${url}`);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `\u81EA\u52A8\u4E0B\u8F7D\u5B98\u65B9 ADB \u5931\u8D25\uFF1AHTTP ${response.status} ${response.statusText}\uFF08${url}\uFF09\u3002`
    );
  }
  const zipBuffer = Buffer.from(await response.arrayBuffer());
  const extracted = extractZipEntries(zipBuffer, requiredEntries);
  for (const entry of requiredEntries) {
    if (!extracted.has(entry)) {
      throw new Error(`\u5B98\u65B9 Platform-Tools \u538B\u7F29\u5305\u7F3A\u5C11\u5FC5\u8981\u6587\u4EF6\uFF1A${entry}`);
    }
  }
  mkdirSync(outDir, { recursive: true });
  for (const entry of requiredEntries) {
    const data = extracted.get(entry);
    const baseName = path3.posix.basename(entry);
    const outputPath = path3.join(outDir, baseName);
    writeFileAtomic(outputPath, data);
    if (platform !== "windows" && baseName === "adb") {
      chmodSync(outputPath, 493);
    }
  }
  const adbPath = path3.join(outDir, platform === "windows" ? "adb.exe" : "adb");
  try {
    execFileSync(adbPath, ["version"], { encoding: "utf8", timeout: 5e3, stdio: "pipe" });
  } catch (error) {
    if (platform === "linux" && process.arch === "arm64") {
      rmSync(adbPath, { force: true });
      throw new Error(
        "Google \u5B98\u65B9 Linux Platform-Tools \u4EC5\u63D0\u4F9B x86_64 \u4E8C\u8FDB\u5236\uFF0C\u65E0\u6CD5\u5728 linux-arm64 \u76F4\u63A5\u8FD0\u884C\u3002\u8BF7\u5B89\u88C5\u7CFB\u7EDF adb\uFF08\u4F8B\u5982\uFF1Asudo apt install adb\uFF09\u3002",
        { cause: error }
      );
    }
    throw new Error(`\u5DF2\u4E0B\u8F7D adb\uFF0C\u4F46\u6267\u884C\u5192\u70DF\u81EA\u68C0\u5931\u8D25\uFF08${adbPath}\uFF09\u3002`, { cause: error });
  }
  console.log(`[adb] \u5B98\u65B9 ADB \u5DF2\u81EA\u52A8\u5C31\u7EEA\uFF1A${adbPath}`);
  return adbPath;
}
async function downloadBundledAdb(options) {
  const platform = detectHostPlatform();
  const outDir = path3.resolve(
    options.outDir ?? resolveDefaultBundledAdbDir(options.rootDir, platform, process.arch)
  );
  const existing = inFlightDownloads.get(outDir);
  if (existing) {
    return existing;
  }
  const task = performDownload(options, outDir).finally(() => {
    inFlightDownloads.delete(outDir);
  });
  inFlightDownloads.set(outDir, task);
  return task;
}

// src/adb/server-manager.ts
var ADB_START_SERVER_TIMEOUT_MS = 1e4;
var DEVICE_ENRICH_TIMEOUT_MS = 1500;
var TRACKED_DEVICE_STATES = [
  "device",
  "unauthorized",
  "offline"
];
function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
async function withTimeout(task, timeoutMs, label) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} \u8D85\u65F6\uFF08>${timeoutMs}ms\uFF09`));
    }, timeoutMs);
    timer.unref();
  });
  try {
    return await Promise.race([task, timeoutPromise]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}
function isLocalAdbHost(host) {
  const normalized = host.trim().toLowerCase();
  return normalized === "127.0.0.1" || normalized === "localhost" || normalized === "::1" || normalized === "[::1]" || normalized === "0.0.0.0";
}
function spawnAdbStartServer(binaryPath, port, timeoutMs = ADB_START_SERVER_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const child = spawn(binaryPath, ["-P", String(port), "start-server"], {
      stdio: "ignore",
      windowsHide: true
    });
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) {
        return;
      }
      settled = true;
      child.kill();
      reject(new Error(`\u542F\u52A8 ADB Server \u8D85\u65F6\uFF08>${timeoutMs}ms\uFF09\uFF1A${binaryPath}`));
    }, timeoutMs);
    timer.unref();
    child.once("error", (error) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      reject(error);
    });
    child.once("close", (code) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`adb start-server \u5F02\u5E38\u9000\u51FA\uFF08code=${String(code)}\uFF09`));
      }
    });
  });
}
function hasSystemAdb() {
  try {
    execFileSync2("adb", ["version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}
function resolveCurrentFallbackPath(adbConfig) {
  if (existsSync4(adbConfig.fallbackBinaryPath)) {
    return adbConfig.fallbackBinaryPath;
  }
  return resolveFallbackAdbPath(resolveRootDir(), adbConfig.rawFallbackBinaryPath);
}
function probeAdbBinaries(adbConfig) {
  const currentFallbackPath = resolveCurrentFallbackPath(adbConfig);
  return {
    fallbackExists: existsSync4(currentFallbackPath),
    fallbackPath: currentFallbackPath,
    systemAdbAvailable: hasSystemAdb()
  };
}
var AdbServerManager = class {
  adbConfig;
  client;
  /** 记录上一次等待状态提示文本，避免每 3 秒重复刷屏 */
  lastWaitNotice = "";
  constructor(adbConfig) {
    this.adbConfig = adbConfig;
    const connector = new AdbServerNodeTcpConnector({
      host: adbConfig.host,
      port: adbConfig.port
    });
    this.client = new AdbServerClient(connector);
  }
  /**
   * 尝试连接 ADB Server；若连接失败且开启 `autoStartServer`，自动按优先级拉起守护进程：
   * 1. 内置兜底二进制（`dev/libs/adb` 或 `libs/adb`，Windows 下匹配 `.exe`）；
   * 2. 系统环境变量 `PATH` 中的 `adb`；
   * 3. 若均不存在且未设置 `LOGCATAPULT_NO_AUTO_DOWNLOAD=1`，自动下载官方 Platform-Tools。
   */
  async ensureServerRunning() {
    try {
      return await this.client.getVersion();
    } catch (firstError) {
      if (!this.adbConfig.autoStartServer) {
        throw new Error(
          `\u65E0\u6CD5\u8FDE\u63A5 ADB Server\uFF08${this.adbConfig.host}:${this.adbConfig.port}\uFF09\uFF0C\u4E14\u5DF2\u7981\u7528 autoStartServer\u3002`,
          { cause: firstError }
        );
      }
      if (!isLocalAdbHost(this.adbConfig.host)) {
        throw new Error(
          `\u65E0\u6CD5\u8FDE\u63A5\u8FDC\u7AEF ADB Server\uFF08${this.adbConfig.host}:${this.adbConfig.port}\uFF09\uFF0C\u8DF3\u8FC7\u81EA\u52A8\u62C9\u8D77\u672C\u673A\u5B88\u62A4\u8FDB\u7A0B\u3002`,
          { cause: firstError }
        );
      }
    }
    const starterBinary = await this.ensureAdbBinary();
    console.log(
      `[adb] \u672A\u68C0\u6D4B\u5230\u8FD0\u884C\u4E2D\u7684\u5B88\u62A4\u8FDB\u7A0B\uFF0C\u5C1D\u8BD5\u4F7F\u7528 ${starterBinary} \u62C9\u8D77 adb server\uFF08\u7AEF\u53E3 ${this.adbConfig.port}\uFF09...`
    );
    await spawnAdbStartServer(starterBinary, this.adbConfig.port);
    const maxAttempts = 6;
    let lastError;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const version = await this.client.getVersion();
        console.log(`[adb] \u5B88\u62A4\u8FDB\u7A0B\u5DF2\u5C31\u7EEA\uFF08\u534F\u8BAE\u7248\u672C ${version}\uFF09`);
        return version;
      } catch (error) {
        lastError = error;
        await sleep(300 * attempt);
      }
    }
    throw new Error(
      `\u5DF2\u5C1D\u8BD5\u542F\u52A8 ADB Server\uFF0C\u4F46\u4ECD\u65E0\u6CD5\u8FDE\u63A5 ${this.adbConfig.host}:${this.adbConfig.port}\u3002`,
      { cause: lastError }
    );
  }
  /**
   * 发现当前连接的全部 Android 设备，并可选并发采集在线设备的 `getprop` 详情。
   */
  async listDevices(options = {}) {
    const enrich = options.enrich ?? true;
    const transportFilter = options.transport ?? "any";
    const rawDevices = await this.client.getDevices(TRACKED_DEVICE_STATES);
    const enriched = await this.enrichDeviceList(rawDevices, enrich);
    const filtered = transportFilter === "any" ? enriched : enriched.filter((device) => device.connectionType === transportFilter);
    return sortDiscoveredDevices(filtered);
  }
  /**
   * 基于 `track-devices` 持续监听设备热插拔与授权状态变化。
   * 首次建立后会立即回调一次当前快照，并缓存已在线设备的 `getprop` 属性避免重复查询。
   */
  async watchDevices(onChange, options = {}) {
    const enrich = options.enrich ?? true;
    const transportFilter = options.transport ?? "any";
    const propsCache = /* @__PURE__ */ new Map();
    let stopped = false;
    let previousSnapshot = [];
    let emitChain = Promise.resolve();
    const observer = await this.client.trackDevices({
      includeStates: TRACKED_DEVICE_STATES,
      signal: options.signal
    });
    const handleSnapshot = async (rawDevices, isInitial) => {
      if (stopped) {
        return;
      }
      const activeKeys = new Set(rawDevices.map((d) => `${d.serial}:${d.transportId.toString()}`));
      for (const cachedKey of propsCache.keys()) {
        if (!activeKeys.has(cachedKey)) {
          propsCache.delete(cachedKey);
        }
      }
      const enriched = await this.enrichDeviceList(rawDevices, enrich, propsCache);
      if (stopped) {
        return;
      }
      const filtered = transportFilter === "any" ? enriched : enriched.filter((device) => device.connectionType === transportFilter);
      const nextSnapshot = sortDiscoveredDevices(filtered);
      const event = diffDiscoveredDevices(previousSnapshot, nextSnapshot);
      previousSnapshot = nextSnapshot;
      if (isInitial || event.added.length > 0 || event.removed.length > 0 || event.updated.length > 0) {
        onChange(event);
      }
    };
    const enqueueSnapshot = (rawDevices, isInitial) => {
      emitChain = emitChain.then(() => handleSnapshot(rawDevices, isInitial)).catch((error) => {
        if (!stopped) {
          const message = error instanceof Error ? error.message : String(error);
          console.error(`[adb] \u5904\u7406\u8BBE\u5907\u5217\u8868\u53D8\u66F4\u5F02\u5E38\uFF1A${message}`);
        }
      });
    };
    observer.onListChange((devices) => {
      enqueueSnapshot(devices, false);
    });
    observer.onError((error) => {
      if (!stopped) {
        console.error(`[adb] \u8BBE\u5907\u76D1\u542C\u8FDE\u63A5\u5F02\u5E38\uFF1A${error.message}`);
      }
    });
    await handleSnapshot(observer.current, true);
    return {
      stop: async () => {
        if (stopped) {
          return;
        }
        stopped = true;
        await observer.stop();
        await emitChain;
      }
    };
  }
  /**
   * 连接指定目标设备并建立 `Adb` 实例。
   * 若提供 `transportId`，优先按 `transportId` 精确绑定，避免同名重连竞态。
   */
  async connectDevice(target) {
    const selector = target.transportId !== void 0 ? { transportId: target.transportId } : { serial: target.serial };
    const transport = await this.client.createTransport(selector);
    const adb = new Adb(transport);
    this.clearWaitNotice();
    console.log(`[adb] \u5DF2\u8FDE\u63A5\u8BBE\u5907\uFF1A${target.serial}\uFF08transportId=${transport.transportId}\uFF09`);
    return {
      serial: target.serial,
      adb,
      transport
    };
  }
  /**
   * 仅在等待状态描述发生变化时输出日志，避免轮询重连时重复刷屏。
   */
  logWaitNotice(message) {
    if (message === this.lastWaitNotice) {
      return;
    }
    this.lastWaitNotice = message;
    console.log(message);
  }
  /**
   * 重置等待状态去重缓存（设备连接成功后调用）。
   */
  clearWaitNotice() {
    this.lastWaitNotice = "";
  }
  /**
   * 并发补全在线设备的 `getprop` 元信息（带超时与临时 transport 回收保护）。
   */
  async enrichDeviceList(rawDevices, enrich, propsCache) {
    return Promise.all(
      rawDevices.map(async (raw) => {
        if (!enrich || raw.state !== "device") {
          return mapAdbDevice(raw);
        }
        const cacheKey = `${raw.serial}:${raw.transportId.toString()}`;
        const cached = propsCache?.get(cacheKey);
        if (cached) {
          return mapAdbDevice(raw, cached);
        }
        const props = await this.fetchDeviceProps(raw.transportId);
        if (props && propsCache) {
          propsCache.set(cacheKey, props);
        }
        return mapAdbDevice(raw, props);
      })
    );
  }
  /**
   * 通过临时 transport 读取设备端 `getprop` 输出；失败或超时时静默返回 `undefined`。
   */
  async fetchDeviceProps(transportId) {
    let transport = null;
    try {
      const readTask = async () => {
        transport = await this.client.createTransport({ transportId });
        const adb = new Adb(transport);
        const output = await adb.subprocess.noneProtocol.spawnWaitText(["getprop"]);
        return parseGetpropOutput(output);
      };
      return await withTimeout(readTask(), DEVICE_ENRICH_TIMEOUT_MS, "\u8BFB\u53D6\u8BBE\u5907\u5C5E\u6027");
    } catch {
      return void 0;
    } finally {
      if (transport) {
        try {
          await transport.close();
        } catch {
        }
      }
    }
  }
  /**
   * 校验无线调试主机端口地址（拒绝空白字符、控制字符或 `-` 开头防止参数注入）。
   */
  validateWirelessAddress(rawAddress) {
    const address = rawAddress.trim();
    if (!address || address.startsWith("-") || /[\s\u0000-\u001f]/.test(address)) {
      throw new Error(`\u975E\u6CD5\u7684\u65E0\u7EBF\u8BBE\u5907\u5730\u5740\uFF1A"${rawAddress}"\uFF08\u793A\u4F8B\uFF1A192.168.1.10:5555\uFF09`);
    }
    return address;
  }
  /**
   * 获取当前 ADB Server 配置端口。
   */
  get adbPort() {
    return this.adbConfig.port;
  }
  /**
   * 获取当前 ADB Server 配置主机地址。
   */
  get adbHost() {
    return this.adbConfig.host;
  }
  /**
   * 无线连接设备（等价于 `adb connect <address>`）。
   */
  async wirelessConnect(address) {
    const normalized = this.validateWirelessAddress(address);
    await this.client.wireless.connect(normalized);
  }
  /**
   * 断开无线连接设备（等价于 `adb disconnect <address>`）。
   */
  async wirelessDisconnect(address) {
    const normalized = this.validateWirelessAddress(address);
    await this.client.wireless.disconnect(normalized);
  }
  /**
   * Android 11+ 无线调试配对（等价于 `adb pair <address> <code>`）。
   */
  async wirelessPair(address, code) {
    const normalized = this.validateWirelessAddress(address);
    const trimmedCode = code.trim();
    if (!/^\d{6}$/.test(trimmedCode)) {
      throw new Error("\u65E0\u7EBF\u914D\u5BF9\u7801\u5FC5\u987B\u662F 6 \u4F4D\u6570\u5B57\u3002");
    }
    await this.client.wireless.pair(normalized, trimmedCode);
  }
  /**
   * 异步确保存在可用的 `adb` 可执行文件路径（内置兜底优先，其次系统 PATH，缺失时按需自动下载官方 Platform-Tools）。
   */
  async ensureAdbBinary() {
    const currentFallback = resolveCurrentFallbackPath(this.adbConfig);
    if (existsSync4(currentFallback)) {
      return currentFallback;
    }
    if (hasSystemAdb()) {
      return "adb";
    }
    if (process.env.LOGCATAPULT_NO_AUTO_DOWNLOAD === "1") {
      throw new Error(
        `\u65E0\u6CD5\u8FDE\u63A5\u672C\u673A ADB Server\uFF08${this.adbConfig.host}:${this.adbConfig.port}\uFF09\uFF0C\u4E14\u672A\u627E\u5230\u5185\u7F6E\u515C\u5E95\u4E8C\u8FDB\u5236\uFF08${currentFallback}\uFF09\u6216\u7CFB\u7EDF adb\u3002\u8BF7\u8FD0\u884C node dev/scripts/src/download-adb.ts \u4E0B\u8F7D\u5185\u7F6E adb\uFF0C\u6216\u5B89\u88C5 Android Platform-Tools\u3002`
      );
    }
    console.log("[adb] \u672C\u673A\u672A\u68C0\u6D4B\u5230 adb\uFF0C\u6B63\u5728\u81EA\u52A8\u4E0B\u8F7D\u5B98\u65B9 Android Platform-Tools \u5230\u672C\u5730\u76EE\u5F55...");
    return downloadBundledAdb({ rootDir: resolveRootDir() });
  }
  /**
   * 解析当前可用的 `adb` 可执行文件路径（内置兜底优先，其次系统 PATH）。
   */
  resolveAdbBinary() {
    return this.selectStarterBinary();
  }
  /**
   * 选择用于拉起 ADB Server 的可执行文件路径。
   */
  selectStarterBinary() {
    const currentFallback = resolveCurrentFallbackPath(this.adbConfig);
    if (existsSync4(currentFallback)) {
      return currentFallback;
    }
    if (hasSystemAdb()) {
      return "adb";
    }
    throw new Error(
      `\u65E0\u6CD5\u8FDE\u63A5\u672C\u673A ADB Server\uFF08${this.adbConfig.host}:${this.adbConfig.port}\uFF09\uFF0C\u4E14\u672A\u627E\u5230\u5185\u7F6E\u515C\u5E95\u4E8C\u8FDB\u5236\uFF08${currentFallback}\uFF09\u6216\u7CFB\u7EDF adb\u3002\u8BF7\u8FD0\u884C node dev/scripts/src/download-adb.ts \u4E0B\u8F7D\u5185\u7F6E adb\uFF0C\u6216\u5B89\u88C5 Android Platform-Tools\u3002`
    );
  }
};

// src/logcat/pid-tracker.ts
var SAFE_PACKAGE_NAME_REGEX = /^[a-zA-Z0-9._:]+$/;
var START_PROC_V8_REGEX = /\bStart proc (\d+):([a-zA-Z0-9._:]+)\//;
var START_PROC_LEGACY_REGEX = /\bStart proc ([a-zA-Z0-9._:]+)\s+.*?\bpid=(\d+)\b/;
var TOMBSTONE_PROC_REGEX = />>>\s*([a-zA-Z0-9._:]+)\s*<<</;
function matchesPackageProcessName(processName, packageName, includeSubprocesses = true) {
  if (processName === packageName) {
    return true;
  }
  if (includeSubprocesses && !packageName.includes(":")) {
    return processName.startsWith(`${packageName}:`);
  }
  return false;
}
function hasPsProcessRows(output) {
  const lines = output.split(/\r?\n/);
  let pidColIndex = 1;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    const columns = trimmed.split(/\s+/);
    const headerPidIndex = columns.indexOf("PID");
    if (headerPidIndex !== -1 && (columns.includes("USER") || columns.includes("NAME") || columns.includes("CMD"))) {
      pidColIndex = headerPidIndex;
      continue;
    }
    if (columns.length > pidColIndex) {
      const pid = Number.parseInt(columns[pidColIndex], 10);
      if (Number.isInteger(pid) && pid > 0) {
        return true;
      }
    }
  }
  return false;
}
function parsePidsFromPsOutput(output, packageName, includeSubprocesses = true) {
  const pids = /* @__PURE__ */ new Set();
  const lines = output.split(/\r?\n/);
  let pidColIndex = 1;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    const columns = trimmed.split(/\s+/);
    const headerPidIndex = columns.indexOf("PID");
    if (headerPidIndex !== -1 && (columns.includes("USER") || columns.includes("NAME") || columns.includes("CMD"))) {
      pidColIndex = headerPidIndex;
      continue;
    }
    const processName = columns[columns.length - 1];
    if (columns.length <= pidColIndex || !matchesPackageProcessName(processName, packageName, includeSubprocesses)) {
      continue;
    }
    const pid = Number.parseInt(columns[pidColIndex], 10);
    if (Number.isInteger(pid) && pid > 0) {
      pids.add(pid);
    }
  }
  return [...pids];
}
function parsePidsFromPidofOutput(output) {
  return [
    ...new Set(
      output.trim().split(/\s+/).map((token) => Number.parseInt(token, 10)).filter((pid) => Number.isInteger(pid) && pid > 0)
    )
  ];
}
var PidTracker = class {
  adb;
  packageName;
  staticPids;
  pollIntervalMs;
  includeSubprocesses;
  exitedPidGraceMs;
  now;
  /** 是否启用了 PID 过滤（未配置 packageName 且静态 pids 为空时为 false） */
  filteringEnabled;
  /** 当前最新动态解析出的 PID 集合 */
  dynamicPids = /* @__PURE__ */ new Set();
  /** 已退出/崩溃或临时放行的辅助进程 PID 过期时间戳（ms） */
  exitedPidDeadlines = /* @__PURE__ */ new Map();
  /** 缓存首个在当前设备上返回有效进程行的 ps 命令（`["ps", "-A"]` 或 `["ps"]`） */
  resolvedPsCommand = null;
  /** 轮询定时器句柄 */
  timer = null;
  /** 防止上一次查询未完成时并发重入 */
  refreshing = false;
  /** 是否已停止 */
  stopped = false;
  /** 上一次打印变更日志时的 PID 快照字符串，避免重复刷屏 */
  lastSignature = "";
  constructor(adb, packageName, staticPids, options = {}) {
    const resolvedOptions = typeof options === "number" ? { pollIntervalMs: options } : options;
    this.adb = adb;
    this.packageName = packageName.trim();
    this.staticPids = [...new Set(staticPids)];
    this.pollIntervalMs = resolvedOptions.pollIntervalMs ?? 1500;
    this.includeSubprocesses = resolvedOptions.includeSubprocesses ?? true;
    this.exitedPidGraceMs = resolvedOptions.exitedPidGraceMs ?? 5e3;
    this.now = resolvedOptions.now ?? Date.now;
    this.filteringEnabled = this.packageName.length > 0 || this.staticPids.length > 0;
    if (this.packageName.length > 0 && !SAFE_PACKAGE_NAME_REGEX.test(this.packageName)) {
      throw new Error(`\u975E\u6CD5\u7684\u5305\u540D\u683C\u5F0F\uFF1A"${this.packageName}"`);
    }
  }
  /**
   * 启动 PID 追踪：先立即执行一次同步刷新，再启动周期轮询定时器。
   */
  async start() {
    this.stopped = false;
    if (!this.packageName) {
      return;
    }
    await this.refreshOnce();
    this.timer = setInterval(() => {
      void this.refreshOnce();
    }, this.pollIntervalMs);
    this.timer.unref();
  }
  /**
   * 停止轮询定时器。
   */
  stop() {
    this.stopped = true;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
  /**
   * 从原始日志流中瞬时捕获冷启动新 PID 与 Native Tombstone 崩溃辅助进程 PID，
   * 避免两次轮询之间的窗口丢失首屏启动日志或 `crash_dump` 堆栈。
   */
  observeLogEntry(entry) {
    if (this.stopped || !this.packageName) {
      return;
    }
    if (entry.tag === "ActivityManager" && entry.message.includes("Start proc ")) {
      let pid = null;
      let processName = null;
      const v8Match = START_PROC_V8_REGEX.exec(entry.message);
      if (v8Match) {
        pid = Number.parseInt(v8Match[1], 10);
        processName = v8Match[2];
      } else {
        const legacyMatch = START_PROC_LEGACY_REGEX.exec(entry.message);
        if (legacyMatch) {
          processName = legacyMatch[1];
          pid = Number.parseInt(legacyMatch[2], 10);
        }
      }
      if (pid !== null && Number.isInteger(pid) && pid > 0 && processName !== null && matchesPackageProcessName(processName, this.packageName, this.includeSubprocesses)) {
        this.exitedPidDeadlines.delete(pid);
        if (!this.dynamicPids.has(pid)) {
          this.dynamicPids.add(pid);
          console.log(
            `[pid-tracker] \u77AC\u65F6\u6355\u83B7\u51B7\u542F\u52A8\u8FDB\u7A0B ${processName} (PID=${pid})`
          );
          this.updateSignature();
        }
      }
      return;
    }
    if (entry.tag === "DEBUG" && entry.message.includes(">>>")) {
      const tombstoneMatch = TOMBSTONE_PROC_REGEX.exec(entry.message);
      if (tombstoneMatch && matchesPackageProcessName(tombstoneMatch[1], this.packageName, this.includeSubprocesses)) {
        const graceMs = Math.max(this.exitedPidGraceMs, 5e3);
        this.exitedPidDeadlines.set(entry.pid, this.now() + graceMs);
        console.log(
          `[pid-tracker] \u68C0\u6D4B\u5230\u76EE\u6807\u8FDB\u7A0B ${tombstoneMatch[1]} \u7684 Native \u5D29\u6E83\u8F6C\u50A8\uFF0C\u4E34\u65F6\u653E\u884C PID=${entry.pid}\uFF08${graceMs}ms\uFF09`
        );
      }
    }
  }
  /**
   * 获取当前有效的 PID 过滤集合：
   * - 返回 `null`：未启用 PID/包名过滤，放行全部日志；
   * - 返回 `Set<number>`：仅放行静态 PID、当前活跃 PID 及未过期的宽限期 PID。
   */
  getActivePids() {
    if (!this.filteringEnabled) {
      return null;
    }
    const nowMs = this.now();
    const merged = new Set(this.staticPids);
    for (const pid of this.dynamicPids) {
      merged.add(pid);
    }
    for (const [pid, deadline] of this.exitedPidDeadlines.entries()) {
      if (deadline > nowMs) {
        merged.add(pid);
      } else {
        this.exitedPidDeadlines.delete(pid);
      }
    }
    return merged;
  }
  /**
   * 单次查询目标包名对应的最新 PID 列表。
   * - 启用子进程匹配且目标非特定 `:subproc` 时优先使用 `ps`，以一次查询覆盖全部子进程；
   * - 否则优先使用轻量的 `pidof`，未命中时再回退 `ps`。
   */
  async refreshOnce() {
    if (this.stopped || this.refreshing || !this.packageName) {
      return;
    }
    this.refreshing = true;
    try {
      let pids = [];
      const preferPs = this.includeSubprocesses && !this.packageName.includes(":");
      if (preferPs) {
        const psText = await this.queryPsOutput();
        if (psText !== null) {
          pids = parsePidsFromPsOutput(psText, this.packageName, this.includeSubprocesses);
        } else {
          pids = await this.queryPidofPids();
        }
      } else {
        pids = await this.queryPidofPids();
        if (pids.length === 0) {
          const psText = await this.queryPsOutput();
          if (psText !== null) {
            pids = parsePidsFromPsOutput(psText, this.packageName, this.includeSubprocesses);
          }
        }
      }
      if (this.stopped) {
        return;
      }
      this.applyDiscoveredPids(pids);
    } finally {
      this.refreshing = false;
    }
  }
  /**
   * 执行 `pidof <packageName>` 查询。
   */
  async queryPidofPids() {
    try {
      const pidofText = await this.adb.subprocess.noneProtocol.spawnWaitText([
        "pidof",
        this.packageName
      ]);
      return parsePidsFromPidofOutput(pidofText);
    } catch {
      return [];
    }
  }
  /**
   * 查询完整进程列表文本，自动在 `["ps", "-A"]` 与 `["ps"]` 间探测并缓存可用命令，
   * 避免 Android <= 7 Toolbox 因不支持 `-A` 仅输出表头/报错导致 `ps -A || ps` 失效。
   */
  async queryPsOutput() {
    const candidates = this.resolvedPsCommand ? [this.resolvedPsCommand] : [
      ["ps", "-A"],
      ["ps"]
    ];
    for (const command of candidates) {
      try {
        const text = await this.adb.subprocess.noneProtocol.spawnWaitText([...command]);
        if (hasPsProcessRows(text)) {
          this.resolvedPsCommand = command;
          return text;
        }
      } catch {
      }
    }
    if (this.resolvedPsCommand) {
      this.resolvedPsCommand = null;
    }
    return null;
  }
  /**
   * 更新最新 PID 集合，并为刚消失的 PID 设置一次性退出宽限期（不无限续期）。
   */
  applyDiscoveredPids(pids) {
    const nextPids = new Set(pids);
    const nowMs = this.now();
    for (const pid of nextPids) {
      this.exitedPidDeadlines.delete(pid);
    }
    if (this.exitedPidGraceMs > 0) {
      for (const prevPid of this.dynamicPids) {
        if (!nextPids.has(prevPid) && !this.exitedPidDeadlines.has(prevPid)) {
          this.exitedPidDeadlines.set(prevPid, nowMs + this.exitedPidGraceMs);
        }
      }
    }
    this.dynamicPids = nextPids;
    this.updateSignature();
  }
  /**
   * 对比并打印活跃动态 PID 变化日志，避免相同状态重复刷屏。
   */
  updateSignature() {
    const signature = [...this.dynamicPids].sort((a, b) => a - b).join(",");
    if (signature === this.lastSignature) {
      return;
    }
    this.lastSignature = signature;
    if (this.dynamicPids.size > 0) {
      console.log(`[pid-tracker] \u8FFD\u8E2A\u5230\u5305\u540D ${this.packageName} \u7684 PID\uFF1A[${signature}]`);
    } else {
      console.log(`[pid-tracker] \u6682\u672A\u68C0\u6D4B\u5230\u5305\u540D ${this.packageName} \u7684\u8FD0\u884C\u8FDB\u7A0B\uFF0C\u7B49\u5F85\u542F\u52A8...`);
    }
  }
};

// src/logcat/stream-collector.ts
var MAX_SEEN_AT_TIMESTAMP = 512;
var T_FLAG_FALLBACK_WINDOW_MS = 1e3;
function createResumeCursor() {
  return {
    lastTimestamp: "",
    seenRawAtTimestamp: /* @__PURE__ */ new Set()
  };
}
function compareLogTimestamps(a, b) {
  if (a === b) {
    return 0;
  }
  const monthA = a.slice(0, 2);
  const monthB = b.slice(0, 2);
  if (monthA === "12" && monthB === "01") {
    return -1;
  }
  if (monthA === "01" && monthB === "12") {
    return 1;
  }
  const [secA, fracA = ""] = a.split(".");
  const [secB, fracB = ""] = b.split(".");
  if (secA !== secB) {
    return secA < secB ? -1 : 1;
  }
  const normFracA = fracA.padEnd(6, "0");
  const normFracB = fracB.padEnd(6, "0");
  return normFracA < normFracB ? -1 : normFracA > normFracB ? 1 : 0;
}
function advanceResumeCursor(cursor, entry) {
  if (!cursor.lastTimestamp) {
    cursor.lastTimestamp = entry.timestamp;
    cursor.seenRawAtTimestamp.clear();
    cursor.seenRawAtTimestamp.add(entry.raw);
    return;
  }
  const cmp = compareLogTimestamps(entry.timestamp, cursor.lastTimestamp);
  if (cmp > 0) {
    cursor.lastTimestamp = entry.timestamp;
    cursor.seenRawAtTimestamp.clear();
    cursor.seenRawAtTimestamp.add(entry.raw);
  } else if (cmp === 0 && cursor.seenRawAtTimestamp.size < MAX_SEEN_AT_TIMESTAMP) {
    cursor.seenRawAtTimestamp.add(entry.raw);
  }
}
function buildLogcatArgs(buffers, minLevel, startSpec) {
  const args = ["logcat", "-v", "threadtime"];
  for (const buffer2 of buffers) {
    args.push("-b", buffer2);
  }
  if (startSpec) {
    const quotedSpec = /\s/.test(startSpec) ? `'${startSpec}'` : startSpec;
    args.push("-T", quotedSpec);
  }
  args.push(`*:${minLevel}`);
  return args;
}
var LogcatStreamCollector = class {
  options;
  tagSet;
  activeProcess = null;
  activeReader = null;
  stopped = false;
  constructor(options) {
    this.options = options;
    this.tagSet = new Set(options.tags);
  }
  /**
   * 启动流式采集循环，直到设备断开、进程结束或调用 {@link stop}。
   * - 若提供了 `resumeCursor` 且有历史水位线，自动通过 `-T <lastTimestamp>` 续采并对同毫秒行去重；
   * - 若设备过旧不支持 `-T` 并在 1 秒内无有效输出退出，自动去掉 `-T` 并回退为客户端水位线过滤重试一次。
   */
  async run() {
    this.stopped = false;
    const cursor = this.options.resumeCursor;
    const watermarkTimestamp = cursor?.lastTimestamp ?? "";
    const watermarkSeen = new Set(cursor?.seenRawAtTimestamp ?? []);
    const startSpec = watermarkTimestamp ? watermarkTimestamp : this.options.sinceNow ? "1" : void 0;
    const firstResult = await this.runOnce(startSpec, watermarkTimestamp, watermarkSeen, false);
    if (startSpec !== void 0 && !this.stopped && !firstResult.sawValidEntry && firstResult.elapsedMs < T_FLAG_FALLBACK_WINDOW_MS) {
      console.warn(
        `[collector] logcat -T ${startSpec} \u5728 ${firstResult.elapsedMs}ms \u5185\u672A\u4EA7\u51FA\u6709\u6548\u65E5\u5FD7\u5373\u7ED3\u675F\uFF0C\u81EA\u52A8\u56DE\u9000\u4E3A\u4E0D\u5E26 -T \u53C2\u6570\u91CD\u8BD5...`
      );
      await this.runOnce(void 0, watermarkTimestamp, watermarkSeen, Boolean(watermarkTimestamp));
    }
  }
  /**
   * 主动停止当前采集进程并立即取消底层 reader。
   */
  async stop() {
    this.stopped = true;
    const reader = this.activeReader;
    const proc = this.activeProcess;
    const cancelTask = reader ? reader.cancel().catch(() => {
    }) : Promise.resolve();
    const killTask = proc ? this.killActiveProcess(proc) : Promise.resolve();
    await Promise.all([cancelTask, killTask]);
  }
  /**
   * 执行单次设备端 `logcat` 子进程流消费。
   */
  async runOnce(startSpec, watermarkTimestamp, watermarkSeen, useClientWatermark) {
    const startTime = Date.now();
    let sawValidEntry = false;
    const args = buildLogcatArgs(this.options.buffers, this.options.minLevel, startSpec);
    console.log(`[collector] \u542F\u52A8\u8BBE\u5907\u65E5\u5FD7\u6D41\uFF1A${args.join(" ")}`);
    const proc = await this.options.adb.subprocess.noneProtocol.spawn(args);
    this.activeProcess = proc;
    const decoder = new TextDecoder("utf-8");
    const reader = proc.output.getReader();
    this.activeReader = reader;
    let carryOver = "";
    const handleParsedLine = async (line) => {
      const matched = await this.handleLine(
        line,
        watermarkTimestamp,
        watermarkSeen,
        useClientWatermark
      );
      if (matched) {
        sawValidEntry = true;
      }
    };
    try {
      while (!this.stopped) {
        const { value, done } = await reader.read();
        if (done) {
          break;
        }
        if (!value || value.byteLength === 0) {
          continue;
        }
        const chunkText = decoder.decode(value, { stream: true });
        carryOver += chunkText;
        const lines = carryOver.split(/\r?\n/);
        carryOver = lines.pop() ?? "";
        for (const line of lines) {
          if (this.stopped) {
            break;
          }
          await handleParsedLine(line);
        }
      }
      const tail = carryOver + decoder.decode();
      if (!this.stopped && tail.length > 0) {
        await handleParsedLine(tail);
      }
    } catch (error) {
      if (!this.stopped) {
        throw error;
      }
    } finally {
      if (this.activeReader === reader) {
        this.activeReader = null;
      }
      try {
        reader.releaseLock();
      } catch {
      }
      this.activeProcess = null;
      await this.killActiveProcess(proc);
    }
    return {
      sawValidEntry,
      elapsedMs: Date.now() - startTime
    };
  }
  /**
   * 解析、去重并过滤单行日志，通过后顺序等待业务回调完成。
   * 返回值表示该行是否为合法 `threadtime` 行（含被过滤或去重跳过的行）。
   */
  async handleLine(line, watermarkTimestamp, watermarkSeen, useClientWatermark) {
    if (!line) {
      return false;
    }
    const entry = parseThreadTimeLine(line);
    if (!entry) {
      return false;
    }
    if (watermarkTimestamp) {
      const cmp = compareLogTimestamps(entry.timestamp, watermarkTimestamp);
      if (useClientWatermark && cmp < 0) {
        return true;
      }
      if (cmp === 0 && watermarkSeen.has(line)) {
        return true;
      }
    }
    if (this.options.resumeCursor) {
      advanceResumeCursor(this.options.resumeCursor, entry);
    }
    this.options.onRawEntry?.(entry);
    const activePids = this.options.getActivePids();
    if (!matchesFilter(entry, {
      minLevel: this.options.minLevel,
      tags: this.tagSet,
      activePids
    })) {
      return true;
    }
    await this.options.onEntry(entry);
    return true;
  }
  /**
   * 安全终止设备端 logcat 子进程，屏蔽断线场景下重复 kill 抛出的异常。
   */
  async killActiveProcess(proc) {
    try {
      await proc.kill();
    } catch {
    }
  }
};

// src/panel/panel-controller.ts
import { EventEmitter as EventEmitter4 } from "node:events";

// src/storage/rotating-file-writer.ts
import { once } from "node:events";
import {
  createWriteStream,
  existsSync as existsSync5,
  mkdirSync as mkdirSync2,
  rmSync as rmSync2,
  statSync
} from "node:fs";
import path4 from "node:path";
var BUFFER_FLUSH_THRESHOLD_BYTES = 64 * 1024;
function formatLocalDate(date) {
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function sanitizeFileToken(value) {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_");
}
function buildIndexedFileName(baseFileName, index) {
  if (index === 0) {
    return baseFileName;
  }
  const ext = path4.posix.extname(baseFileName);
  const stem = ext ? baseFileName.slice(0, -ext.length) : baseFileName;
  return `${stem}.${index}${ext}`;
}
var RotatingFileWriter = class {
  options;
  maxFileBytes;
  maxFiles;
  serialToken;
  usesDateToken;
  now;
  currentDateToken;
  baseFileName;
  knownFiles = [];
  stream = null;
  streamError = null;
  currentFilePath = "";
  currentBytes = 0;
  rotationIndex = 0;
  /** 待刷盘的文本行缓冲数组及估算字节数 */
  pendingChunks = [];
  pendingBytes = 0;
  flushTimer = null;
  flushInFlight = Promise.resolve();
  closed = false;
  constructor(options) {
    this.options = options;
    this.maxFileBytes = Math.max(1024, Math.floor(options.maxFileSizeMB * 1024 * 1024));
    this.maxFiles = Math.max(0, Math.floor(options.maxFiles ?? 0));
    this.serialToken = sanitizeFileToken(options.serial || "unknown");
    this.usesDateToken = options.filePattern.includes("{date}");
    this.now = options.now ?? (() => /* @__PURE__ */ new Date());
    this.currentDateToken = formatLocalDate(this.now());
    this.baseFileName = this.buildBaseFileName(this.currentDateToken);
  }
  /**
   * 当前正在写入的日志文件绝对路径。
   */
  get filePath() {
    return this.currentFilePath;
  }
  /**
   * 初始化输出目录、打开首个日志文件并启动定时刷盘定时器。
   */
  async open() {
    mkdirSync2(this.options.dir, { recursive: true });
    this.pickInitialRotationFile();
    this.openCurrentStream();
    this.pruneOldFiles();
    this.flushTimer = setInterval(() => {
      void this.flush().catch((error) => {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[storage] \u5B9A\u65F6\u5237\u76D8\u5931\u8D25\uFF1A${message}`);
      });
    }, this.options.flushIntervalMs);
    this.flushTimer.unref();
    return this.currentFilePath;
  }
  /**
   * 写入单行日志文本（内部自动追加 `\n`）。
   * 当缓冲区达到 64 KB 阈值时立即触发异步刷盘并等待背压释放。
   */
  async writeLine(line) {
    if (this.closed) {
      return;
    }
    if (this.streamError) {
      throw this.streamError;
    }
    const text = `${line}
`;
    this.pendingChunks.push(text);
    this.pendingBytes += Buffer.byteLength(text, "utf8");
    if (this.pendingBytes >= BUFFER_FLUSH_THRESHOLD_BYTES) {
      await this.flush();
    }
  }
  /**
   * 将当前缓冲数据顺序刷新到磁盘（串行化执行避免并发写交错）。
   */
  async flush() {
    const task = this.flushInFlight.then(() => this.drainPendingBuffer());
    this.flushInFlight = task.catch(() => {
    });
    return task;
  }
  /**
   * 停止定时器、刷盘残留数据并优雅关闭底层文件句柄。
   */
  async close() {
    if (this.closed) {
      return;
    }
    this.closed = true;
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    try {
      await this.flush();
    } finally {
      await this.closeCurrentStream();
    }
  }
  /**
   * 基于日期令牌与清洗后的设备序列号生成基础文件名。
   */
  buildBaseFileName(dateToken) {
    return this.options.filePattern.replaceAll("{date}", dateToken).replaceAll("{serial}", this.serialToken);
  }
  /**
   * 启动时扫描已有同名序号文件，记录已存在文件队列，
   * 若当前文件已达轮转上限则自动递增到下一个可用序号，
   * 避免进程重启后把已满文件继续写超上限。
   */
  pickInitialRotationFile() {
    this.knownFiles = [];
    let selectedIndex = -1;
    let selectedPath = "";
    let selectedBytes = 0;
    let index = 0;
    while (true) {
      const candidatePath = path4.join(
        this.options.dir,
        buildIndexedFileName(this.baseFileName, index)
      );
      if (!existsSync5(candidatePath)) {
        if (selectedIndex === -1) {
          selectedIndex = index;
          selectedPath = candidatePath;
          selectedBytes = 0;
          this.knownFiles.push(candidatePath);
        }
        break;
      }
      this.knownFiles.push(candidatePath);
      const stats = statSync(candidatePath);
      if (selectedIndex === -1 && stats.size < this.maxFileBytes) {
        selectedIndex = index;
        selectedPath = candidatePath;
        selectedBytes = stats.size;
      }
      index++;
    }
    this.rotationIndex = selectedIndex;
    this.currentFilePath = selectedPath;
    this.currentBytes = selectedBytes;
  }
  /**
   * 按 `maxFiles` 配置清理最旧的历史轮转文件（始终保留当前正在写入的文件）。
   */
  pruneOldFiles() {
    if (this.maxFiles <= 0) {
      return;
    }
    while (this.knownFiles.length > this.maxFiles) {
      const oldest = this.knownFiles[0];
      if (!oldest || oldest === this.currentFilePath) {
        break;
      }
      this.knownFiles.shift();
      try {
        rmSync2(oldest, { force: true });
        console.log(`[storage] \u5DF2\u6E05\u7406\u8D85\u51FA\u4FDD\u7559\u4E0A\u9650\u7684\u5386\u53F2\u65E5\u5FD7\uFF1A${oldest}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[storage] \u6E05\u7406\u5386\u53F2\u65E5\u5FD7\u5931\u8D25 ${oldest}\uFF1A${message}`);
      }
    }
  }
  /**
   * 打开当前 `currentFilePath` 对应的追加写入流并绑定错误捕获监听器。
   */
  openCurrentStream() {
    this.streamError = null;
    const stream = createWriteStream(this.currentFilePath, {
      flags: "a",
      encoding: "utf8"
    });
    stream.on("error", (error) => {
      this.streamError = error;
    });
    this.stream = stream;
  }
  /**
   * 安全关闭当前底层写入流。
   */
  async closeCurrentStream() {
    if (!this.stream) {
      return;
    }
    const activeStream = this.stream;
    this.stream = null;
    if (this.streamError) {
      activeStream.destroy();
      return;
    }
    await new Promise((resolve, reject) => {
      activeStream.end((error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  }
  /**
   * 执行大小轮转：关闭旧文件流，递增序号并打开新文件，触发清理与回调。
   */
  async rotateFile() {
    await this.closeCurrentStream();
    this.rotationIndex++;
    this.currentFilePath = path4.join(
      this.options.dir,
      buildIndexedFileName(this.baseFileName, this.rotationIndex)
    );
    this.currentBytes = 0;
    this.knownFiles.push(this.currentFilePath);
    this.openCurrentStream();
    this.pruneOldFiles();
    this.options.onRotate?.(this.currentFilePath);
    console.log(`[storage] \u65E5\u5FD7\u6587\u4EF6\u8FBE\u5230\u5927\u5C0F\u4E0A\u9650\uFF0C\u5DF2\u8F6E\u8F6C\u81F3\uFF1A${this.currentFilePath}`);
  }
  /**
   * 执行跨日切分：切换到新日期的基础文件名并重新定位初始文件。
   */
  async rolloverForNewDate(newDateToken) {
    await this.closeCurrentStream();
    this.currentDateToken = newDateToken;
    this.baseFileName = this.buildBaseFileName(newDateToken);
    this.pickInitialRotationFile();
    this.openCurrentStream();
    this.pruneOldFiles();
    this.options.onRotate?.(this.currentFilePath);
    console.log(`[storage] \u68C0\u6D4B\u5230\u8DE8\u65E5\uFF08${newDateToken}\uFF09\uFF0C\u5DF2\u5207\u6362\u65E5\u5FD7\u6587\u4EF6\uFF1A${this.currentFilePath}`);
  }
  /**
   * 实际执行缓冲数据批量落盘，并在背压触发时等待 WriteStream 的 `drain` 信号。
   */
  async drainPendingBuffer() {
    if (this.pendingChunks.length === 0 || !this.stream) {
      return;
    }
    if (this.streamError) {
      throw this.streamError;
    }
    if (this.usesDateToken) {
      const latestDateToken = formatLocalDate(this.now());
      if (latestDateToken !== this.currentDateToken) {
        await this.rolloverForNewDate(latestDateToken);
      }
    }
    const chunks = this.pendingChunks;
    this.pendingChunks = [];
    this.pendingBytes = 0;
    let idx = 0;
    while (idx < chunks.length) {
      if (this.streamError) {
        throw this.streamError;
      }
      if (!this.stream) {
        return;
      }
      const batchParts = [];
      let batchBytes = 0;
      while (idx < chunks.length) {
        const chunk = chunks[idx];
        const chunkBytes = Buffer.byteLength(chunk, "utf8");
        if (batchParts.length > 0 && this.currentBytes + batchBytes + chunkBytes > this.maxFileBytes) {
          break;
        }
        if (batchParts.length === 0 && this.currentBytes > 0 && this.currentBytes + chunkBytes > this.maxFileBytes) {
          await this.rotateFile();
          break;
        }
        batchParts.push(chunk);
        batchBytes += chunkBytes;
        idx++;
        if (this.currentBytes === 0 && batchBytes >= this.maxFileBytes) {
          break;
        }
      }
      if (batchParts.length === 0) {
        continue;
      }
      if (this.streamError) {
        throw this.streamError;
      }
      if (!this.stream) {
        return;
      }
      const canContinue = this.stream.write(batchParts.join(""));
      this.currentBytes += batchBytes;
      if (!canContinue) {
        await once(this.stream, "drain");
      }
    }
  }
};

// src/v8-capture/session.ts
import { EventEmitter as EventEmitter3 } from "node:events";
import path5 from "node:path";

// src/v8-capture/adb-forward.ts
import { execFile } from "node:child_process";
var DEFAULT_ADB_FORWARD_TIMEOUT_MS = 1e4;
var ANDROID_PACKAGE_NAME_REGEX = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/;
var SAFE_SERIAL_REGEX = /^[^\s\u0000-\u001f-]+[^\s\u0000-\u001f]*$/;
function isLocalAdbHost2(host) {
  const normalized = host.trim().toLowerCase();
  return normalized === "127.0.0.1" || normalized === "localhost" || normalized === "::1" || normalized === "[::1]" || normalized === "0.0.0.0";
}
function validateSerial(rawSerial) {
  const serial = rawSerial.trim();
  if (!serial || !SAFE_SERIAL_REGEX.test(serial)) {
    throw new Error(`\u975E\u6CD5\u7684\u8BBE\u5907\u5E8F\u5217\u53F7\uFF1A"${rawSerial}"`);
  }
  return serial;
}
function validatePort(port, allowZero = false) {
  const min = allowZero ? 0 : 1;
  if (!Number.isInteger(port) || port < min || port > 65535) {
    throw new Error(`\u65E0\u6548\u7AEF\u53E3\u53F7\uFF1A${String(port)}\uFF08\u5E94\u4E3A ${min} ~ 65535 \u7684\u6574\u6570\uFF09`);
  }
  return port;
}
function validatePackageName(rawPackageName) {
  const packageName = rawPackageName.trim();
  if (!ANDROID_PACKAGE_NAME_REGEX.test(packageName)) {
    throw new Error(`\u975E\u6CD5\u7684 Android \u5305\u540D\uFF1A"${rawPackageName}"\uFF08\u793A\u4F8B\uFF1Acom.example.game\uFF09`);
  }
  return packageName;
}
function buildAdbBaseArgs(host, port, serial) {
  const args = [];
  const trimmedHost = host.trim();
  if (trimmedHost && !isLocalAdbHost2(trimmedHost)) {
    args.push("-H", trimmedHost);
  }
  args.push("-P", String(validatePort(port, false)));
  if (serial !== void 0) {
    args.push("-s", validateSerial(serial));
  }
  return args;
}
function parseForwardedPort(stdout, requestedLocalPort) {
  const trimmed = stdout.trim();
  if (trimmed) {
    const match = trimmed.match(/\b(\d{1,5})\b/);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535) {
        return parsed;
      }
    }
  }
  if (requestedLocalPort >= 1 && requestedLocalPort <= 65535) {
    return requestedLocalPort;
  }
  throw new Error(`\u65E0\u6CD5\u4ECE adb forward \u8F93\u51FA\u89E3\u6790\u672C\u5730\u7AEF\u53E3\uFF1A${JSON.stringify(stdout)}`);
}
function defaultExecFile(file, args, options) {
  return new Promise((resolve, reject) => {
    execFile(
      file,
      [...args],
      {
        encoding: "utf8",
        timeout: options.timeout,
        windowsHide: options.windowsHide,
        shell: false
      },
      (error, stdout, stderr) => {
        if (error) {
          const detail = [stderr, stdout].map((s) => String(s ?? "").trim()).filter(Boolean).join(" | ");
          const suffix = detail ? ` (${detail})` : "";
          reject(new Error(`\u6267\u884C ${file} ${args.join(" ")} \u5931\u8D25\uFF1A${error.message}${suffix}`, { cause: error }));
          return;
        }
        resolve({
          stdout: String(stdout ?? ""),
          stderr: String(stderr ?? "")
        });
      }
    );
  });
}
function isListenerMissingError(error) {
  const message = error instanceof Error ? error.message : String(error);
  return /listener\s+['"]?tcp:\d+['"]?\s+not\s+found|not\s+found/i.test(message);
}
var AdbForwardManager = class {
  serverManager;
  execFileFn;
  timeoutMs;
  constructor(serverManager, deps = {}) {
    this.serverManager = serverManager;
    this.execFileFn = deps.execFileFn ?? defaultExecFile;
    this.timeoutMs = deps.timeoutMs ?? DEFAULT_ADB_FORWARD_TIMEOUT_MS;
  }
  /**
   * 建立 `adb forward tcp:<localPort> tcp:<remotePort>` 端口转发。
   * 当 `localPort` 为 `0` 或未指定时，由 adb 自动分配空闲本地端口并从 stdout 解析返回。
   */
  async setupForward(serial, remotePort, localPort = 0) {
    const validSerial = validateSerial(serial);
    const validRemotePort = validatePort(remotePort, false);
    const validLocalPort = validatePort(localPort, true);
    await this.serverManager.ensureServerRunning();
    const adbBinary = await this.serverManager.ensureAdbBinary();
    const baseArgs = buildAdbBaseArgs(
      this.serverManager.adbHost,
      this.serverManager.adbPort,
      validSerial
    );
    const args = [
      ...baseArgs,
      "forward",
      `tcp:${validLocalPort}`,
      `tcp:${validRemotePort}`
    ];
    const { stdout } = await this.execFileFn(adbBinary, args, {
      timeout: this.timeoutMs,
      windowsHide: true
    });
    const boundLocalPort = parseForwardedPort(stdout, validLocalPort);
    return {
      localPort: boundLocalPort,
      remotePort: validRemotePort
    };
  }
  /**
   * 移除 `adb forward --remove tcp:<localPort>` 端口转发。
   * 监听本不存在时视为已清理并静默返回。
   */
  async removeForward(serial, localPort) {
    const validSerial = validateSerial(serial);
    const validLocalPort = validatePort(localPort, false);
    const adbBinary = await this.serverManager.ensureAdbBinary();
    const baseArgs = buildAdbBaseArgs(
      this.serverManager.adbHost,
      this.serverManager.adbPort,
      validSerial
    );
    const args = [...baseArgs, "forward", "--remove", `tcp:${validLocalPort}`];
    try {
      await this.execFileFn(adbBinary, args, {
        timeout: this.timeoutMs,
        windowsHide: true
      });
    } catch (error) {
      if (isListenerMissingError(error)) {
        return;
      }
      throw error;
    }
  }
  /**
   * 强杀并冷启动目标 Android 应用（通过短连接 {@link AdbServerManager.connectDevice} 执行，不干扰常驻采集流）。
   */
  async coldStartApp(serial, packageName) {
    const validSerial = validateSerial(serial);
    const validPackage = validatePackageName(packageName);
    const session = await this.serverManager.connectDevice({ serial: validSerial });
    try {
      await session.adb.subprocess.noneProtocol.spawnWaitText([
        "am",
        "force-stop",
        validPackage
      ]);
      await session.adb.subprocess.noneProtocol.spawnWaitText([
        "monkey",
        "-p",
        validPackage,
        "-c",
        "android.intent.category.LAUNCHER",
        "1"
      ]);
    } finally {
      try {
        await session.transport.close();
      } catch {
      }
    }
  }
};

// src/v8-capture/cdp-client.ts
import { EventEmitter as EventEmitter2 } from "node:events";
var DEFAULT_BINDING_NAME = "__logcatapultV8Capture__";
var DEFAULT_POLL_INTERVAL_MS = 50;
var DEFAULT_POLL_FETCH_TIMEOUT_MS = 350;
var DEFAULT_CONNECT_TIMEOUT_MS = 5e3;
var DEFAULT_RPC_TIMEOUT_MS = 2500;
var DEFAULT_UNINSTALL_TIMEOUT_MS = 2e3;
var DEFAULT_CLOSE_TIMEOUT_MS = 1e3;
var DEFAULT_MAX_EVAL_CHUNK_CHARS = 3500;
function rewriteInspectorWsUrl(rawUrl, localPort) {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "ws:" && parsed.protocol !== "wss:") {
    throw new Error(`\u4E0D\u652F\u6301\u7684 Inspector WebSocket \u534F\u8BAE\uFF1A${parsed.protocol}`);
  }
  parsed.hostname = "127.0.0.1";
  parsed.port = String(localPort);
  return parsed.toString();
}
function pickInspectorTarget(rawTargets) {
  if (!Array.isArray(rawTargets)) {
    return null;
  }
  const candidates = rawTargets.filter(
    (item) => typeof item === "object" && item !== null && typeof item.webSocketDebuggerUrl === "string" && item.webSocketDebuggerUrl.trim().length > 0
  );
  if (candidates.length === 0) {
    return null;
  }
  const preferred = candidates.find((item) => item.type === "node") ?? candidates.find((item) => item.type === "page");
  return preferred ?? candidates[0];
}
function isRecord2(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
var CdpClient = class extends EventEmitter2 {
  localPort;
  bindingName;
  installScript;
  uninstallScript;
  pollIntervalMs;
  pollFetchTimeoutMs;
  connectTimeoutMs;
  rpcTimeoutMs;
  uninstallTimeoutMs;
  maxEvalChunkChars;
  connectMode;
  fetchImpl;
  state = "idle";
  epoch = 1;
  started = false;
  stopped = false;
  connected = false;
  nextRpcId = 1;
  ws = null;
  pendingRpcs = /* @__PURE__ */ new Map();
  activeContextIds = /* @__PURE__ */ new Set();
  injectedContextIds = /* @__PURE__ */ new Set();
  pendingContextInjections = /* @__PURE__ */ new Set();
  bindingReady = false;
  defaultInjected = false;
  initialSetupComplete = false;
  preferDirectWs = false;
  loopPromise = null;
  stopPromise = null;
  activeSetupPromise = null;
  pollAbortController = null;
  sleepCancel = null;
  activeDisconnectTrigger = null;
  constructor(options) {
    super();
    this.localPort = options.localPort;
    this.bindingName = options.bindingName ?? DEFAULT_BINDING_NAME;
    this.installScript = options.installScript;
    this.uninstallScript = options.uninstallScript;
    this.pollIntervalMs = Math.max(10, options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS);
    this.pollFetchTimeoutMs = Math.max(200, options.pollFetchTimeoutMs ?? DEFAULT_POLL_FETCH_TIMEOUT_MS);
    this.connectTimeoutMs = Math.max(500, options.connectTimeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS);
    this.rpcTimeoutMs = Math.max(500, options.rpcTimeoutMs ?? DEFAULT_RPC_TIMEOUT_MS);
    this.uninstallTimeoutMs = Math.max(300, options.uninstallTimeoutMs ?? DEFAULT_UNINSTALL_TIMEOUT_MS);
    this.maxEvalChunkChars = Math.max(256, options.maxEvalChunkChars ?? DEFAULT_MAX_EVAL_CHUNK_CHARS);
    this.connectMode = options.connectMode ?? "auto";
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
  }
  /**
   * 获取当前连接代次（每次意外断线重连后递增）。
   */
  getEpoch() {
    return this.epoch;
  }
  /**
   * 获取当前已追踪的活跃执行上下文 ID 列表。
   */
  getActiveContextIds() {
    return [...this.activeContextIds];
  }
  /**
   * 当前是否处于已注入连接的 WebSocket 会话中。
   */
  isConnected() {
    return this.connected;
  }
  /**
   * 获取当前客户端状态。
   */
  getState() {
    return this.state;
  }
  /**
   * 启动后台 `/json` 轮询与 CDP 注入循环（立即返回，不阻塞冷启动流程）。
   */
  async start() {
    if (this.started || this.stopped) {
      return;
    }
    this.started = true;
    this.setState("waiting_target", `\u5F00\u59CB\u8F6E\u8BE2 127.0.0.1:${this.localPort}/json`);
    this.loopPromise = this.runPollLoop().catch((error) => {
      if (!this.stopped) {
        const err = error instanceof Error ? error : new Error(String(error));
        this.emitErrorSafely(err);
      }
    });
  }
  /**
   * 停止轮询并按严格顺序执行卸载清理：
   * `Runtime.evaluate(uninstallScript)` -> `Runtime.removeBinding` -> 关闭 WebSocket。
   * 幂等：重复调用会等待同一清理 Promise 完成。
   */
  async stop() {
    if (this.stopPromise) {
      return this.stopPromise;
    }
    this.stopPromise = this.performStop();
    return this.stopPromise;
  }
  /**
   * 实际执行有序停机逻辑。
   */
  async performStop() {
    if (!this.started) {
      this.stopped = true;
      this.setState("stopped");
      return;
    }
    this.stopped = true;
    this.setState("stopping");
    this.pollAbortController?.abort();
    this.sleepCancel?.();
    this.sleepCancel = null;
    if (this.activeSetupPromise) {
      await Promise.race([
        this.activeSetupPromise.catch(() => {
        }),
        this.delayWithoutCancel(Math.min(this.rpcTimeoutMs, 1e3))
      ]);
    }
    const activeWs = this.ws;
    if (activeWs) {
      await this.orderedTeardownSocket(activeWs);
    }
    this.activeDisconnectTrigger?.("stopped");
    this.activeDisconnectTrigger = null;
    if (this.loopPromise) {
      await this.loopPromise.catch(() => {
      });
      this.loopPromise = null;
    }
    this.connected = false;
    this.activeContextIds.clear();
    this.injectedContextIds.clear();
    this.pendingContextInjections.clear();
    this.defaultInjected = false;
    this.bindingReady = false;
    this.preferDirectWs = false;
    this.setState("stopped");
  }
  /**
   * 后台主循环：轮询 Inspector 调试目标 -> 建连注入 -> 等待断线 -> 递增 `epoch` 并重试。
   */
  async runPollLoop() {
    let isReconnect = false;
    while (!this.stopped) {
      this.setState(
        isReconnect ? "reconnecting" : "waiting_target",
        isReconnect ? `\u7B49\u5F85 VM \u91CD\u5EFA\uFF0C\u91CD\u65B0\u8F6E\u8BE2 127.0.0.1:${this.localPort}/json (epoch=${this.epoch})` : `\u8F6E\u8BE2 127.0.0.1:${this.localPort}/json`
      );
      const target = await this.pollInspectorTarget();
      if (this.stopped) {
        break;
      }
      if (!target || !target.webSocketDebuggerUrl) {
        await this.sleepInterruptible(this.pollIntervalMs);
        continue;
      }
      let wsUrl;
      try {
        wsUrl = rewriteInspectorWsUrl(target.webSocketDebuggerUrl, this.localPort);
      } catch (error) {
        this.emitErrorSafely(
          error instanceof Error ? error : new Error(`\u91CD\u5199\u8C03\u8BD5\u5730\u5740\u5931\u8D25\uFF1A${String(error)}`)
        );
        await this.sleepInterruptible(this.pollIntervalMs);
        continue;
      }
      const connectionResult = await this.runSingleConnection(wsUrl, target);
      if (this.connectMode === "auto" && target.title === "direct-ws") {
        this.preferDirectWs = connectionResult.wasOpen;
      }
      if (this.stopped) {
        break;
      }
      if (connectionResult.wasOpen) {
        const prevEpoch = this.epoch;
        this.epoch += 1;
        isReconnect = true;
        this.emitLifecycle("ws_disconnect", connectionResult.reason, prevEpoch);
        const disconnectEvent = {
          epoch: prevEpoch,
          nextEpoch: this.epoch,
          reason: connectionResult.reason
        };
        this.emit("disconnect", disconnectEvent);
        this.setState("reconnecting", `\u8FDE\u63A5\u5DF2\u65AD\u5F00\uFF08${connectionResult.reason}\uFF09\uFF0C\u51C6\u5907\u91CD\u8FDE`);
      }
      await this.sleepInterruptible(this.pollIntervalMs);
    }
  }
  /**
   * 探测 `/json`（回退 `/json/list`）获取调试目标；
   * 若端口已监听但不响应 HTTP `/json`（例如 LayaBox / LayaNative 等直连 WebSocket 的 V8 Inspector），
   * 自动回退为直连 `ws://127.0.0.1:<localPort>/`。
   */
  async pollInspectorTarget() {
    if (this.connectMode === "direct-ws" || this.connectMode === "auto" && this.preferDirectWs) {
      return {
        title: "direct-ws",
        type: "node",
        webSocketDebuggerUrl: `ws://127.0.0.1:${this.localPort}/`
      };
    }
    const endpoints = [
      `http://127.0.0.1:${this.localPort}/json`,
      `http://127.0.0.1:${this.localPort}/json/list`
    ];
    let sawHttpValidEmptyOrNotReady = false;
    let shouldTryDirectWs = false;
    for (const endpoint of endpoints) {
      if (this.stopped) {
        return null;
      }
      const controller = new AbortController();
      this.pollAbortController = controller;
      const timeout = setTimeout(() => controller.abort(), this.pollFetchTimeoutMs);
      timeout.unref?.();
      try {
        const response = await this.fetchImpl(endpoint, { signal: controller.signal });
        if (response.ok) {
          try {
            const json = await response.json();
            const picked = pickInspectorTarget(json);
            if (picked) {
              return picked;
            }
            if (Array.isArray(json)) {
              sawHttpValidEmptyOrNotReady = true;
            } else {
              shouldTryDirectWs = true;
            }
          } catch {
            shouldTryDirectWs = true;
          }
          continue;
        }
        if (response.status === 502 || response.status === 503) {
          sawHttpValidEmptyOrNotReady = true;
        } else if (response.status === 400 || response.status === 404 || response.status === 426 || response.status === 501) {
          shouldTryDirectWs = true;
        }
      } catch (error) {
        const err = error;
        const code = err?.cause?.code ?? err?.code ?? "";
        if (err?.name === "AbortError") {
          shouldTryDirectWs = true;
        } else if (code !== "ECONNREFUSED") {
          shouldTryDirectWs = true;
        }
      } finally {
        clearTimeout(timeout);
        if (this.pollAbortController === controller) {
          this.pollAbortController = null;
        }
      }
    }
    if (this.connectMode === "auto" && shouldTryDirectWs && !sawHttpValidEmptyOrNotReady && !this.stopped) {
      return {
        title: "direct-ws",
        type: "node",
        webSocketDebuggerUrl: `ws://127.0.0.1:${this.localPort}/`
      };
    }
    return null;
  }
  /**
   * 建立单次 WebSocket 会话、完成注入并一直维持直到断开或主动停止。
   */
  async runSingleConnection(wsUrl, target) {
    this.activeContextIds.clear();
    this.injectedContextIds.clear();
    this.pendingContextInjections.clear();
    this.bindingReady = false;
    this.defaultInjected = false;
    this.initialSetupComplete = false;
    let socket;
    try {
      socket = new WebSocket(wsUrl);
    } catch (error) {
      return {
        wasOpen: false,
        reason: error instanceof Error ? error.message : String(error)
      };
    }
    this.ws = socket;
    let wasOpen = false;
    let closedSettled = false;
    let resolveClosed;
    const closedPromise = new Promise((resolve) => {
      resolveClosed = (reason) => {
        if (closedSettled) {
          return;
        }
        closedSettled = true;
        resolve(reason);
      };
    });
    this.activeDisconnectTrigger = resolveClosed;
    let openSettled = false;
    let resolveOpen;
    const openPromise = new Promise((resolve) => {
      resolveOpen = (ok) => {
        if (openSettled) {
          return;
        }
        openSettled = true;
        resolve(ok);
      };
    });
    const connectTimer = setTimeout(() => {
      if (!openSettled) {
        try {
          socket.close();
        } catch {
        }
        resolveOpen(false);
        resolveClosed("connect timeout");
      }
    }, this.connectTimeoutMs);
    connectTimer.unref?.();
    const onOpen = () => {
      clearTimeout(connectTimer);
      wasOpen = true;
      resolveOpen(true);
    };
    const onMessage = (event) => {
      this.handleWsMessage(socket, event.data);
    };
    const onClose = (event) => {
      clearTimeout(connectTimer);
      const reason = event.reason || `code=${String(event.code)}`;
      this.rejectAllPendingRpcs(new Error(`CDP WebSocket \u5DF2\u5173\u95ED\uFF08${reason}\uFF09`));
      resolveOpen(false);
      resolveClosed(reason);
    };
    const onError = () => {
      clearTimeout(connectTimer);
      const reason = "websocket error";
      this.rejectAllPendingRpcs(new Error("CDP WebSocket \u53D1\u751F\u9519\u8BEF"));
      resolveOpen(false);
      resolveClosed(reason);
    };
    socket.addEventListener("open", onOpen);
    socket.addEventListener("message", onMessage);
    socket.addEventListener("close", onClose);
    socket.addEventListener("error", onError);
    try {
      const opened = await openPromise;
      if (!opened || this.stopped) {
        return { wasOpen, reason: this.stopped ? "stopped" : "open failed" };
      }
      this.connected = true;
      this.emitLifecycle(
        "cdp_connected",
        target.title ? `${target.title} (${wsUrl})` : wsUrl,
        this.epoch
      );
      const setupTask = this.installInitialHook(socket);
      this.activeSetupPromise = setupTask;
      try {
        await setupTask;
      } catch (error) {
        if (!this.stopped) {
          this.emitErrorSafely(
            error instanceof Error ? error : new Error(String(error))
          );
          try {
            socket.close(1011, "setup failed");
          } catch {
          }
          resolveClosed(error instanceof Error ? error.message : String(error));
        }
      } finally {
        if (this.activeSetupPromise === setupTask) {
          this.activeSetupPromise = null;
        }
      }
      if (!this.stopped && !closedSettled) {
        this.setState("capturing", `\u5DF2\u8FDE\u63A5 ${wsUrl} (epoch=${this.epoch})`);
      }
      const closeReason = await closedPromise;
      return { wasOpen, reason: closeReason };
    } finally {
      clearTimeout(connectTimer);
      socket.removeEventListener("open", onOpen);
      socket.removeEventListener("message", onMessage);
      socket.removeEventListener("close", onClose);
      socket.removeEventListener("error", onError);
      this.connected = false;
      this.bindingReady = false;
      this.activeDisconnectTrigger = null;
      if (this.ws === socket) {
        this.ws = null;
      }
      this.rejectAllPendingRpcs(new Error("CDP \u8FDE\u63A5\u5DF2\u7ED3\u675F"));
    }
  }
  /**
   * 建连后的严格注入顺序：
   * 1. `Runtime.enable`
   * 2. `Runtime.addBinding({ name: bindingName })`
   * 3. `Runtime.evaluate({ expression: installScript, silent: true, returnByValue: true })`
   * 4. 对期间已上报的新建 `contextId` 补发幂等注入。
   */
  async installInitialHook(socket) {
    if (this.stopped) {
      return;
    }
    await this.sendRpc(socket, "Runtime.enable", {}, this.rpcTimeoutMs);
    if (this.stopped) {
      return;
    }
    await this.sendRpc(
      socket,
      "Runtime.addBinding",
      { name: this.bindingName },
      this.rpcTimeoutMs
    );
    this.bindingReady = true;
    if (this.stopped) {
      return;
    }
    try {
      await this.evaluateScript(socket, this.installScript, void 0, this.rpcTimeoutMs);
      this.defaultInjected = true;
      this.emitLifecycle("hook_installed", "default context", this.epoch);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/cannot find default execution context|no default execution context/i.test(message)) {
        this.defaultInjected = false;
        this.emitLifecycle("no_default_context", message, this.epoch);
      } else {
        throw error;
      }
    }
    this.initialSetupComplete = true;
    const queued = [.../* @__PURE__ */ new Set([...this.pendingContextInjections, ...this.activeContextIds])];
    this.pendingContextInjections.clear();
    for (const contextId of queued) {
      if (this.stopped) {
        break;
      }
      await this.injectIntoContext(socket, contextId);
    }
  }
  /**
   * 向指定 `executionContextId` 幂等注入 hook 脚本。
   */
  async injectIntoContext(socket, contextId) {
    if (this.stopped || this.ws !== socket || socket.readyState !== WebSocket.OPEN) {
      return;
    }
    if (this.injectedContextIds.has(contextId)) {
      return;
    }
    this.injectedContextIds.add(contextId);
    try {
      await this.evaluateScript(socket, this.installScript, contextId, this.rpcTimeoutMs);
      this.emitLifecycle("hook_reinjected", `contextId=${contextId}`, this.epoch, contextId);
    } catch (error) {
      this.injectedContextIds.delete(contextId);
      if (!this.stopped) {
        this.emitErrorSafely(
          error instanceof Error ? error : new Error(`\u5411 contextId=${contextId} \u6CE8\u5165\u5931\u8D25\uFF1A${String(error)}`)
        );
      }
    }
  }
  /**
   * 停机阶段严格按顺序执行：`Runtime.evaluate(uninstall)` -> `Runtime.removeBinding` -> 关闭 WS。
   */
  async orderedTeardownSocket(socket) {
    const isOpen = socket.readyState === WebSocket.OPEN;
    if (isOpen) {
      if (this.defaultInjected || this.injectedContextIds.size === 0) {
        try {
          await this.evaluateScript(
            socket,
            this.uninstallScript,
            void 0,
            this.uninstallTimeoutMs
          );
        } catch {
        }
      }
      for (const contextId of this.injectedContextIds) {
        if (socket.readyState !== WebSocket.OPEN) {
          break;
        }
        try {
          await this.evaluateScript(
            socket,
            this.uninstallScript,
            contextId,
            this.uninstallTimeoutMs
          );
        } catch {
        }
      }
      if (socket.readyState === WebSocket.OPEN) {
        try {
          await this.sendRpc(
            socket,
            "Runtime.removeBinding",
            { name: this.bindingName },
            this.uninstallTimeoutMs
          );
        } catch {
        }
      }
    }
    this.rejectAllPendingRpcs(new Error("CDP \u5BA2\u6237\u7AEF\u5DF2\u505C\u6B62"));
    if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
      await new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) {
            return;
          }
          done = true;
          clearTimeout(timer);
          socket.removeEventListener("close", finish);
          resolve();
        };
        const timer = setTimeout(finish, DEFAULT_CLOSE_TIMEOUT_MS);
        timer.unref?.();
        socket.addEventListener("close", finish);
        try {
          socket.close(1e3, "capture stopped");
        } catch {
          finish();
        }
      });
    }
  }
  /**
   * 解析并分发单条 CDP WebSocket JSON 消息。
   */
  handleWsMessage(socket, rawData) {
    const text = typeof rawData === "string" ? rawData : String(rawData ?? "");
    let message;
    try {
      const parsed = JSON.parse(text);
      if (!isRecord2(parsed)) {
        return;
      }
      message = parsed;
    } catch {
      return;
    }
    if (typeof message.id === "number") {
      const pending = this.pendingRpcs.get(message.id);
      if (!pending) {
        return;
      }
      this.pendingRpcs.delete(message.id);
      clearTimeout(pending.timer);
      if (message.error) {
        const errMsg = message.error.message || `CDP ${pending.method} \u8FD4\u56DE\u9519\u8BEF`;
        pending.reject(new Error(errMsg));
      } else {
        pending.resolve(isRecord2(message.result) ? message.result : {});
      }
      return;
    }
    const method = message.method;
    const params = isRecord2(message.params) ? message.params : {};
    if (method === "Runtime.bindingCalled") {
      if (params.name === this.bindingName && typeof params.payload === "string") {
        const contextId = typeof params.executionContextId === "number" ? params.executionContextId : void 0;
        const bindingEvent = {
          payload: params.payload,
          epoch: this.epoch,
          contextId
        };
        this.emit("binding", bindingEvent);
      }
      return;
    }
    if (method === "Runtime.executionContextCreated") {
      const context = isRecord2(params.context) ? params.context : null;
      const contextId = context && typeof context.id === "number" ? context.id : void 0;
      if (contextId !== void 0) {
        this.activeContextIds.add(contextId);
        this.emitStateSnapshot();
        if (this.bindingReady && (this.defaultInjected || this.initialSetupComplete) && !this.stopped) {
          void this.injectIntoContext(socket, contextId);
        } else {
          this.pendingContextInjections.add(contextId);
        }
      }
      return;
    }
    if (method === "Runtime.executionContextDestroyed") {
      const contextId = typeof params.executionContextId === "number" ? params.executionContextId : void 0;
      if (contextId !== void 0) {
        this.activeContextIds.delete(contextId);
        this.injectedContextIds.delete(contextId);
        this.pendingContextInjections.delete(contextId);
        this.emitStateSnapshot();
      }
      return;
    }
    if (method === "Runtime.executionContextsCleared") {
      this.activeContextIds.clear();
      this.injectedContextIds.clear();
      this.pendingContextInjections.clear();
      this.emitStateSnapshot();
    }
  }
  /**
   * 执行脚本：短脚本直接单次 `Runtime.evaluate`；超长脚本自动按 `maxEvalChunkChars`
   * 分块写入临时全局 Symbol 数组并 `(0, eval)(join(""))`，避免嵌入式 V8（如 LayaBox
   * `libconch.so`）接收单帧大包触发 `libwebsockets` 缓冲上限崩溃。
   */
  async evaluateScript(socket, expression, contextId, timeoutMs) {
    const baseParams = {
      silent: true,
      returnByValue: true
    };
    if (typeof contextId === "number") {
      baseParams.contextId = contextId;
    }
    if (expression.length <= this.maxEvalChunkChars) {
      return this.sendRpc(
        socket,
        "Runtime.evaluate",
        { ...baseParams, expression },
        timeoutMs
      );
    }
    const keyLit = JSON.stringify(
      `__lc_v8_chunk_${Date.now()}_${this.nextRpcId}__`
    );
    const globalRef = 'typeof globalThis!=="undefined"?globalThis:this';
    await this.sendRpc(
      socket,
      "Runtime.evaluate",
      {
        ...baseParams,
        expression: `((g)=>{g[Symbol.for(${keyLit})]=[];})(${globalRef})`
      },
      timeoutMs
    );
    for (let offset = 0; offset < expression.length; offset += this.maxEvalChunkChars) {
      const chunk = expression.slice(offset, offset + this.maxEvalChunkChars);
      await this.sendRpc(
        socket,
        "Runtime.evaluate",
        {
          ...baseParams,
          expression: `((g)=>{g[Symbol.for(${keyLit})].push(${JSON.stringify(chunk)});})(${globalRef})`
        },
        timeoutMs
      );
    }
    return this.sendRpc(
      socket,
      "Runtime.evaluate",
      {
        ...baseParams,
        expression: `((g)=>{var k=Symbol.for(${keyLit}),a=g[k];delete g[k];return (0,eval)(a?a.join(""):"");})(${globalRef})`
      },
      timeoutMs
    );
  }
  /**
   * 发送一条带超时保护的 CDP JSON-RPC 请求。
   */
  sendRpc(socket, method, params, timeoutMs) {
    if (socket.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error(`WebSocket \u672A\u8FDE\u63A5\uFF0C\u65E0\u6CD5\u8C03\u7528 ${method}`));
    }
    const id = this.nextRpcId++;
    const payload = JSON.stringify({ id, method, params });
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pendingRpcs.delete(id)) {
          reject(new Error(`CDP \u8C03\u7528 ${method} \u8D85\u65F6\uFF08>${timeoutMs}ms\uFF09`));
        }
      }, timeoutMs);
      timer.unref?.();
      this.pendingRpcs.set(id, { method, resolve, reject, timer });
      try {
        socket.send(payload);
      } catch (error) {
        if (this.pendingRpcs.delete(id)) {
          clearTimeout(timer);
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      }
    });
  }
  /**
   * 拒绝并清空所有尚未响应的 CDP RPC Promise。
   */
  rejectAllPendingRpcs(error) {
    for (const [, pending] of this.pendingRpcs) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pendingRpcs.clear();
  }
  /**
   * 更新状态并对外发布 `"state"` 事件。
   */
  setState(next, detail) {
    this.state = next;
    const payload = {
      state: this.state,
      epoch: this.epoch,
      activeContexts: this.activeContextIds.size,
      detail
    };
    this.emit("state", payload);
  }
  /**
   * 仅在 `activeContexts` 数量变化时推送当前状态快照。
   */
  emitStateSnapshot() {
    const payload = {
      state: this.state,
      epoch: this.epoch,
      activeContexts: this.activeContextIds.size
    };
    this.emit("state", payload);
  }
  /**
   * 发送内部生命周期事件。
   */
  emitLifecycle(event, detail, epoch, contextId) {
    const payload = {
      event,
      detail,
      epoch,
      contextId
    };
    this.emit("lifecycle", payload);
  }
  /**
   * 安全发射 `"error"` 事件（无监听器时避免 Node `EventEmitter` 抛未捕获异常）。
   */
  emitErrorSafely(error) {
    if (this.listenerCount("error") > 0) {
      this.emit("error", error);
    }
  }
  /**
   * 可被 `stop()` 立即打断的休眠。
   */
  sleepInterruptible(ms) {
    if (this.stopped) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (this.sleepCancel === cancel) {
          this.sleepCancel = null;
        }
        resolve();
      }, ms);
      timer.unref?.();
      const cancel = () => {
        clearTimeout(timer);
        if (this.sleepCancel === cancel) {
          this.sleepCancel = null;
        }
        resolve();
      };
      this.sleepCancel = cancel;
    });
  }
  /**
   * 简单延时（用于等待在途任务超时让出）。
   */
  delayWithoutCancel(ms) {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      timer.unref?.();
    });
  }
};

// src/v8-capture/event-writer.ts
var SINGLE_FILE_MAX_SIZE_MB = 1024 * 1024;
var DEFAULT_FLUSH_INTERVAL_MS = 500;
var RAW_EVENTS_FILE_NAME = "raw_events.jsonl";
var V8EventWriter = class {
  writer;
  nextHostSeq = 1;
  lastHostTs = 0;
  opened = false;
  closed = false;
  currentFilePath = "";
  constructor(options) {
    const requestedMaxMB = options.maxFileSizeMB ?? 0;
    const effectiveMaxMB = requestedMaxMB > 0 ? requestedMaxMB : SINGLE_FILE_MAX_SIZE_MB;
    this.writer = new RotatingFileWriter({
      dir: options.outDir,
      filePattern: options.fileName ?? RAW_EVENTS_FILE_NAME,
      serial: options.serial,
      maxFileSizeMB: effectiveMaxMB,
      maxFiles: options.maxFiles ?? 0,
      flushIntervalMs: options.flushIntervalMs ?? DEFAULT_FLUSH_INTERVAL_MS,
      onRotate: (newFilePath) => {
        this.currentFilePath = newFilePath;
      }
    });
  }
  /** 当前正在写入的 `raw_events.jsonl` 绝对路径 */
  get filePath() {
    return this.currentFilePath || this.writer.filePath;
  }
  /** 已分配的最后一条 `hostSeq` */
  get lastHostSeq() {
    return this.nextHostSeq - 1;
  }
  /**
   * 打开底层输出目录与文件写入流。
   */
  async open() {
    if (this.opened) {
      return this.filePath;
    }
    this.opened = true;
    this.currentFilePath = await this.writer.open();
    return this.currentFilePath;
  }
  /**
   * 为事件分配单调递增 `hostSeq` 与非递减 `hostTs`，并异步写入一行 JSONL。
   */
  async writeEvent(eventInput) {
    if (this.closed) {
      throw new Error("V8EventWriter \u5DF2\u5173\u95ED\uFF0C\u65E0\u6CD5\u7EE7\u7EED\u5199\u5165\u4E8B\u4EF6\u3002");
    }
    if (!this.opened) {
      await this.open();
    }
    const hostSeq = this.nextHostSeq++;
    const now = Date.now();
    const hostTs = now >= this.lastHostTs ? now : this.lastHostTs;
    this.lastHostTs = hostTs;
    const stamped = {
      ...eventInput,
      hostSeq,
      hostTs
    };
    await this.writer.writeLine(JSON.stringify(stamped));
    return stamped;
  }
  /**
   * 立即刷新缓冲区到磁盘。
   */
  async flush() {
    if (!this.opened) {
      return;
    }
    await this.writer.flush();
  }
  /**
   * 保证刷新残留缓冲并关闭底层写入流（幂等）。
   */
  async close() {
    if (this.closed) {
      return;
    }
    this.closed = true;
    if (!this.opened) {
      return;
    }
    try {
      await this.writer.flush();
    } finally {
      await this.writer.close();
    }
  }
};

// src/v8-capture/types.ts
var DEFAULT_REMOTE_PORT = 5959;
var DEFAULT_POLL_INTERVAL_MS2 = 50;
var DEFAULT_HTTP_MAX_BODY = 262144;
var DEFAULT_HTTP_WHITELIST = [
  "packageVersion",
  "servList",
  "roleServList",
  "serverInfo",
  "notice",
  "spVersion",
  "decrpytKey"
];
var CDP_BINDING_NAME = "__logcatapultV8Capture__";
var HOOK_SYMBOL_KEY = "logcatapult.v8capture.v1";

// src/v8-capture/hook-script.ts
function serializeForInlineScript(value) {
  return JSON.stringify(value).replaceAll("<", "\\u003c").replaceAll(">", "\\u003e").replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029");
}
function buildInstallHookScript(config) {
  const normalizedConfig = {
    bindingName: config.bindingName,
    httpMaxBody: Math.max(0, Math.floor(config.httpMaxBody)),
    httpWhitelist: config.httpWhitelist.map((entry) => String(entry)),
    contextTag: config.contextTag ?? null,
    symbolKey: config.symbolKey || HOOK_SYMBOL_KEY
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
function buildUninstallHookScript(symbolKey = HOOK_SYMBOL_KEY) {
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

// src/v8-capture/sidecar-framer.ts
var HBB_HEADER_SIZE = 4;
var III_HEADER_SIZE = 12;
var MAX_III_BODY_BYTES = 16 * 1024 * 1024;
var MAX_AUTO_BUFFER_BYTES = 128 * 1024;
function concatBytes(left, right) {
  if (left.byteLength === 0) {
    const copy = new Uint8Array(right.byteLength);
    copy.set(right);
    return copy;
  }
  if (right.byteLength === 0) {
    return left;
  }
  const merged = new Uint8Array(left.byteLength + right.byteLength);
  merged.set(left, 0);
  merged.set(right, left.byteLength);
  return merged;
}
function readHbbHeader(buf, offset) {
  const view = new DataView(buf.buffer, buf.byteOffset + offset, HBB_HEADER_SIZE);
  return {
    f0: view.getUint16(0, true),
    f1: view.getUint8(2),
    f2: view.getUint8(3)
  };
}
function readIiiHeader(buf, offset) {
  const view = new DataView(buf.buffer, buf.byteOffset + offset, III_HEADER_SIZE);
  return {
    f0: view.getInt32(0, true),
    f1: view.getInt32(4, true),
    f2: view.getInt32(8, true)
  };
}
function isExactChainIii(buf) {
  if (buf.byteLength < III_HEADER_SIZE) return false;
  let offset = 0;
  let count = 0;
  while (offset < buf.byteLength) {
    if (buf.byteLength - offset < III_HEADER_SIZE) return false;
    const hdr = readIiiHeader(buf, offset);
    if (hdr.f0 < 0 || hdr.f0 > MAX_III_BODY_BYTES) return false;
    const total = III_HEADER_SIZE + hdr.f0;
    if (offset + total > buf.byteLength) return false;
    offset += total;
    count += 1;
  }
  return count > 0 && offset === buf.byteLength;
}
function isExactChainHbb(buf) {
  if (buf.byteLength < HBB_HEADER_SIZE) return false;
  let offset = 0;
  let count = 0;
  while (offset < buf.byteLength) {
    if (buf.byteLength - offset < HBB_HEADER_SIZE) return false;
    const hdr = readHbbHeader(buf, offset);
    const total = HBB_HEADER_SIZE + hdr.f0;
    if (offset + total > buf.byteLength) return false;
    offset += total;
    count += 1;
  }
  return count > 0 && offset === buf.byteLength;
}
function decodeHbb(state) {
  let offset = 0;
  let framesDecoded = 0;
  let lastHeader;
  while (state.pending.byteLength - offset >= HBB_HEADER_SIZE) {
    const hdr = readHbbHeader(state.pending, offset);
    const frameLen = HBB_HEADER_SIZE + hdr.f0;
    if (state.pending.byteLength - offset < frameLen) {
      break;
    }
    offset += frameLen;
    framesDecoded += 1;
    lastHeader = hdr;
  }
  if (offset > 0) {
    const remaining = state.pending.byteLength - offset;
    if (remaining === 0) {
      state.pending = new Uint8Array(0);
    } else {
      const next = new Uint8Array(remaining);
      next.set(state.pending.subarray(offset));
      state.pending = next;
    }
  }
  const pendingBytes = state.pending.byteLength;
  const hint = {
    format: "hbb",
    framesDecoded,
    pendingBytes,
    truncatedWarning: pendingBytes > 0
  };
  if (lastHeader !== void 0) {
    hint.lastHeader = lastHeader;
  }
  return hint;
}
function decodeIii(state) {
  let offset = 0;
  let framesDecoded = 0;
  let lastHeader;
  let invalidHeader = false;
  while (state.pending.byteLength - offset >= III_HEADER_SIZE) {
    const hdr = readIiiHeader(state.pending, offset);
    if (hdr.f0 < 0 || hdr.f0 > MAX_III_BODY_BYTES) {
      invalidHeader = true;
      break;
    }
    const frameLen = III_HEADER_SIZE + hdr.f0;
    if (state.pending.byteLength - offset < frameLen) {
      break;
    }
    offset += frameLen;
    framesDecoded += 1;
    lastHeader = hdr;
  }
  if (offset > 0) {
    const remaining = state.pending.byteLength - offset;
    if (remaining === 0) {
      state.pending = new Uint8Array(0);
    } else {
      const next = new Uint8Array(remaining);
      next.set(state.pending.subarray(offset));
      state.pending = next;
    }
  }
  const pendingBytes = state.pending.byteLength;
  const hint = {
    format: "iii",
    framesDecoded,
    pendingBytes,
    truncatedWarning: invalidHeader || pendingBytes > 0
  };
  if (lastHeader !== void 0) {
    hint.lastHeader = lastHeader;
  }
  return hint;
}
var SidecarFramer = class {
  mode;
  streams;
  constructor(mode = "auto") {
    this.mode = mode;
    this.streams = /* @__PURE__ */ new Map();
  }
  streamKey(connId, dir) {
    return `${connId}\0${dir}`;
  }
  getOrCreate(connId, dir) {
    const key = this.streamKey(connId, dir);
    let existing = this.streams.get(key);
    if (!existing) {
      existing = {
        pending: new Uint8Array(0),
        format: this.mode === "hbb" || this.mode === "iii" ? this.mode : null
      };
      this.streams.set(key, existing);
    }
    return existing;
  }
  ingest(connId, dir, data) {
    if (this.mode === "off") {
      return {
        format: "raw",
        framesDecoded: 0,
        pendingBytes: 0,
        truncatedWarning: false
      };
    }
    const state = this.getOrCreate(connId, dir);
    if (state.format === "raw") {
      return {
        format: "raw",
        framesDecoded: 0,
        pendingBytes: 0,
        truncatedWarning: false
      };
    }
    if (data.byteLength > 0) {
      state.pending = concatBytes(state.pending, data);
    }
    if (state.format === "hbb") {
      return decodeHbb(state);
    }
    if (state.format === "iii") {
      return decodeIii(state);
    }
    if (isExactChainIii(state.pending)) {
      state.format = "iii";
      return decodeIii(state);
    }
    if (isExactChainHbb(state.pending)) {
      state.format = "hbb";
      return decodeHbb(state);
    }
    if (state.pending.byteLength > MAX_AUTO_BUFFER_BYTES) {
      state.format = "raw";
      state.pending = new Uint8Array(0);
    }
    return {
      format: "raw",
      framesDecoded: 0,
      pendingBytes: state.pending.byteLength,
      truncatedWarning: false
    };
  }
  closeConn(connId) {
    const warnings = [];
    const dirs = ["send", "recv"];
    for (const dir of dirs) {
      const key = this.streamKey(connId, dir);
      const state = this.streams.get(key);
      if (!state) continue;
      this.streams.delete(key);
      const framingActive = this.mode === "hbb" || this.mode === "iii" || state.format === "hbb" || state.format === "iii";
      if (framingActive && state.pending.byteLength > 0) {
        warnings.push({ dir, pendingBytes: state.pending.byteLength });
      }
    }
    return {
      hadResidue: warnings.length > 0,
      warnings
    };
  }
  reset() {
    this.streams.clear();
  }
};

// src/v8-capture/session.ts
var MAX_SUMMARY_PREVIEW_CHARS = 4096;
var MAX_BINARY_PREVIEW_BASE64_CHARS = 128;
function sanitizePathToken(value) {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_");
}
function formatDirTimestamp(date) {
  const y = String(date.getFullYear());
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${y}-${m}-${d}_${hh}-${mm}-${ss}`;
}
function truncatePreview(text) {
  if (typeof text !== "string" || text.length === 0) {
    return void 0;
  }
  if (text.length <= MAX_SUMMARY_PREVIEW_CHARS) {
    return text;
  }
  return `${text.slice(0, MAX_SUMMARY_PREVIEW_CHARS - 3)}...`;
}
function isRecord3(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function normalizeHeaders(raw) {
  if (!isRecord3(raw)) {
    return {};
  }
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    out[k] = typeof v === "string" ? v : String(v ?? "");
  }
  return out;
}
function buildBinaryPreview(label, byteLength, payload) {
  const prefix = payload.slice(0, MAX_BINARY_PREVIEW_BASE64_CHARS);
  const ellipsis = payload.length > MAX_BINARY_PREVIEW_BASE64_CHARS ? "..." : "";
  return truncatePreview(`[${label} ${byteLength}B] ${prefix}${ellipsis}`) ?? `[${label} ${byteLength}B]`;
}
var V8CaptureSession = class extends EventEmitter3 {
  rawOptions;
  normalized;
  deps;
  forwarder = null;
  writer = null;
  cdp = null;
  framer;
  status = "idle";
  localPort = null;
  forwardedLocalPort = null;
  epoch = 1;
  activeContexts = 0;
  outFilePath = null;
  totalEvents = 0;
  httpReqCount = 0;
  httpResCount = 0;
  wsOpenCount = 0;
  wsFrameCount = 0;
  activeWsConns = /* @__PURE__ */ new Set();
  xhrMethodByReqId = /* @__PURE__ */ new Map();
  whitelistHits = {};
  halfPacketWarnings = 0;
  lastError = null;
  started = false;
  stopped = false;
  startPromise = null;
  stopPromise = null;
  writeChain = Promise.resolve();
  constructor(options, deps = {}) {
    super();
    this.rawOptions = { ...options };
    this.deps = deps;
    const now = deps.now ?? (() => /* @__PURE__ */ new Date());
    const serial = options.serial.trim();
    const defaultBaseDir = deps.defaultOutBaseDir ?? path5.join(resolveRootDir(), "logs", "v8-capture");
    const defaultOutDir = path5.join(
      defaultBaseDir,
      `${formatDirTimestamp(now())}_${sanitizePathToken(serial || "unknown")}`
    );
    const whitelist = options.httpWhitelist && options.httpWhitelist.length > 0 ? options.httpWhitelist.map((s) => s.trim()).filter(Boolean) : [...DEFAULT_HTTP_WHITELIST];
    this.normalized = {
      serial,
      remotePort: options.remotePort ?? DEFAULT_REMOTE_PORT,
      localPort: options.localPort ?? 0,
      packageName: options.packageName?.trim() || void 0,
      coldStart: Boolean(options.coldStart),
      outDir: options.outDir ? path5.resolve(options.outDir) : defaultOutDir,
      pollIntervalMs: options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS2,
      httpMaxBody: options.httpMaxBody ?? DEFAULT_HTTP_MAX_BODY,
      httpWhitelist: whitelist,
      wsFraming: options.wsFraming ?? "auto",
      connectMode: options.connectMode ?? "auto",
      maxFileSizeMB: options.maxFileSizeMB ?? 0
    };
    for (const key of this.normalized.httpWhitelist) {
      this.whitelistHits[key] = 0;
    }
    this.framer = new SidecarFramer(this.normalized.wsFraming);
  }
  /**
   * 获取当前会话状态快照（浅拷贝防止外部意外篡改内部状态）。
   */
  getSnapshot() {
    return {
      status: this.status,
      capturing: this.status === "capturing",
      serial: this.normalized.serial,
      remotePort: this.normalized.remotePort,
      localPort: this.localPort,
      epoch: this.epoch,
      activeContexts: this.activeContexts,
      outFilePath: this.outFilePath,
      totalEvents: this.totalEvents,
      httpReqCount: this.httpReqCount,
      httpResCount: this.httpResCount,
      wsOpenCount: this.wsOpenCount,
      wsFrameCount: this.wsFrameCount,
      wsActiveConns: this.activeWsConns.size,
      whitelistHits: { ...this.whitelistHits },
      halfPacketWarnings: this.halfPacketWarnings,
      lastError: this.lastError,
      options: {
        ...this.rawOptions,
        serial: this.normalized.serial,
        remotePort: this.normalized.remotePort,
        localPort: this.normalized.localPort,
        packageName: this.normalized.packageName,
        coldStart: this.normalized.coldStart,
        outDir: this.normalized.outDir,
        pollIntervalMs: this.normalized.pollIntervalMs,
        httpMaxBody: this.normalized.httpMaxBody,
        httpWhitelist: [...this.normalized.httpWhitelist],
        wsFraming: this.normalized.wsFraming,
        connectMode: this.normalized.connectMode,
        maxFileSizeMB: this.normalized.maxFileSizeMB
      }
    };
  }
  /**
   * 启动 V8 抓包会话（幂等）：
   * 先行转发 -> 打开 JSONL 写入器 -> 启动 50ms CDP 轮询 -> 可选强杀冷启动目标应用。
   */
  async start() {
    if (this.startPromise) {
      return this.startPromise;
    }
    if (this.stopped) {
      throw new Error("V8CaptureSession \u5DF2\u505C\u6B62\uFF0C\u8BF7\u521B\u5EFA\u65B0\u4F1A\u8BDD\u5B9E\u4F8B\u91CD\u65B0\u542F\u52A8\u3002");
    }
    this.started = true;
    this.startPromise = this.performStart();
    return this.startPromise;
  }
  /**
   * 停止抓包并有序清理（幂等）：
   * `cdp.stop()` -> `adb forward --remove` -> 写 `uninstall_done` / `session_end` -> `flush()` + `close()`。
   */
  async stop() {
    if (this.stopPromise) {
      return this.stopPromise;
    }
    this.stopPromise = this.performStop();
    return this.stopPromise;
  }
  /**
   * 向原始事件流与 UI 事件流插入阶段书签（保持严格 `hostSeq` 顺序）。
   */
  async insertMark(label, syncedLogcat = false) {
    if (!this.writer || this.stopped) {
      throw new Error("V8 \u6293\u5305\u4F1A\u8BDD\u5C1A\u672A\u542F\u52A8\u6216\u5DF2\u505C\u6B62\uFF0C\u65E0\u6CD5\u63D2\u5165\u4E66\u7B7E\u3002");
    }
    const trimmed = label.trim() || "mark";
    const epoch = this.cdp?.getEpoch() ?? this.epoch;
    return this.enqueueWriteAndEmit({
      kind: "stage_mark",
      epoch,
      ts: Date.now(),
      label: trimmed,
      syncedLogcat
    });
  }
  /**
   * 实际执行启动编排。
   */
  async performStart() {
    if (!this.normalized.serial) {
      this.setError("\u7F3A\u5C11\u76EE\u6807\u8BBE\u5907\u5E8F\u5217\u53F7 serial\u3002");
      throw new Error(this.lastError);
    }
    try {
      this.forwarder = this.resolveForwarder();
      this.setStatus("forwarding");
      const fwd = await this.forwarder.setupForward(
        this.normalized.serial,
        this.normalized.remotePort,
        this.normalized.localPort
      );
      this.localPort = fwd.localPort;
      this.forwardedLocalPort = fwd.localPort;
      this.emitState();
      this.writer = new V8EventWriter({
        outDir: this.normalized.outDir,
        serial: this.normalized.serial,
        maxFileSizeMB: this.normalized.maxFileSizeMB
      });
      this.outFilePath = await this.writer.open();
      await this.enqueueWriteAndEmit({
        kind: "lifecycle",
        epoch: this.epoch,
        ts: Date.now(),
        event: "session_start",
        detail: JSON.stringify({
          serial: this.normalized.serial,
          remotePort: this.normalized.remotePort,
          localPort: fwd.localPort,
          wsFraming: this.normalized.wsFraming,
          coldStart: this.normalized.coldStart,
          packageName: this.normalized.packageName ?? null
        })
      });
      const installScript = buildInstallHookScript({
        bindingName: CDP_BINDING_NAME,
        httpMaxBody: this.normalized.httpMaxBody,
        httpWhitelist: this.normalized.httpWhitelist
      });
      const uninstallScript = buildUninstallHookScript();
      this.cdp = new CdpClient({
        localPort: fwd.localPort,
        bindingName: CDP_BINDING_NAME,
        installScript,
        uninstallScript,
        pollIntervalMs: this.normalized.pollIntervalMs,
        connectMode: this.normalized.connectMode,
        fetchImpl: this.deps.fetchImpl,
        connectTimeoutMs: this.deps.connectTimeoutMs,
        rpcTimeoutMs: this.deps.rpcTimeoutMs,
        uninstallTimeoutMs: this.deps.uninstallTimeoutMs
      });
      this.bindCdpEvents(this.cdp);
      this.setStatus("waiting_target");
      await this.cdp.start();
      if (this.normalized.coldStart && this.normalized.packageName && !this.stopped) {
        await this.enqueueWriteAndEmit({
          kind: "lifecycle",
          epoch: this.epoch,
          ts: Date.now(),
          event: "cold_start",
          detail: this.normalized.packageName
        });
        await this.forwarder.coldStartApp(
          this.normalized.serial,
          this.normalized.packageName
        );
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.lastError = message;
      await this.cleanupAfterStartFailure();
      this.setStatus("error");
      throw error;
    }
  }
  /**
   * 启动阶段失败时的回滚清理（避免遗留端口转发或未关闭文件句柄）。
   */
  async cleanupAfterStartFailure() {
    this.stopped = true;
    if (this.cdp) {
      try {
        await this.cdp.stop();
      } catch {
      }
      this.cdp = null;
    }
    if (this.forwarder && this.forwardedLocalPort !== null) {
      try {
        await this.forwarder.removeForward(this.normalized.serial, this.forwardedLocalPort);
      } catch {
      }
      this.forwardedLocalPort = null;
    }
    if (this.writer) {
      try {
        await this.writeChain;
        await this.writer.flush();
        await this.writer.close();
      } catch {
      }
      this.writer = null;
    }
  }
  /**
   * 实际执行有序停机清理。
   */
  async performStop() {
    if (!this.started) {
      this.stopped = true;
      this.setStatus("idle");
      return;
    }
    if (this.stopped && !this.cdp && !this.writer && this.forwardedLocalPort === null) {
      return;
    }
    this.stopped = true;
    this.setStatus("stopping");
    let uninstallDetail = "ok";
    if (this.cdp) {
      try {
        await this.cdp.stop();
      } catch (error) {
        uninstallDetail = `error: ${error instanceof Error ? error.message : String(error)}`;
      }
      this.cdp = null;
    }
    await this.writeChain.catch(() => {
    });
    if (this.activeWsConns.size > 0) {
      for (const connId of [...this.activeWsConns]) {
        const residue = this.framer.closeConn(connId);
        if (residue.hadResidue) {
          this.halfPacketWarnings += residue.warnings.length;
        }
      }
      this.activeWsConns.clear();
    }
    this.framer.reset();
    let forwardDetail = "removed";
    if (this.forwarder && this.forwardedLocalPort !== null) {
      try {
        await this.forwarder.removeForward(this.normalized.serial, this.forwardedLocalPort);
      } catch (error) {
        forwardDetail = `remove_failed: ${error instanceof Error ? error.message : String(error)}`;
      }
      this.forwardedLocalPort = null;
    }
    if (this.writer) {
      try {
        await this.enqueueWriteAndEmit({
          kind: "lifecycle",
          epoch: this.epoch,
          ts: Date.now(),
          event: "uninstall_done",
          detail: `${uninstallDetail}; forward=${forwardDetail}`
        });
        await this.enqueueWriteAndEmit({
          kind: "lifecycle",
          epoch: this.epoch,
          ts: Date.now(),
          event: "session_end",
          detail: `totalEvents=${this.totalEvents}`
        });
        await this.writeChain.catch(() => {
        });
        await this.writer.flush();
      } finally {
        await this.writer.close().catch(() => {
        });
        this.writer = null;
      }
    }
    this.activeContexts = 0;
    this.localPort = null;
    this.xhrMethodByReqId.clear();
    this.setStatus("idle");
  }
  /**
   * 解析 ADB 转发器实例（优先使用注入替身，其次复用注入的 `AdbServerManager`）。
   */
  resolveForwarder() {
    if (this.deps.forwarder) {
      return this.deps.forwarder;
    }
    const serverManager = this.deps.serverManager ?? new AdbServerManager(loadConfig().adb);
    return new AdbForwardManager(serverManager);
  }
  /**
   * 绑定 CDP 客户端事件监听器。
   */
  bindCdpEvents(client) {
    client.on("state", (evt) => {
      if (this.stopped) {
        return;
      }
      this.epoch = evt.epoch;
      this.activeContexts = evt.activeContexts;
      if (evt.state === "waiting_target" || evt.state === "capturing" || evt.state === "reconnecting" || evt.state === "stopping") {
        this.status = evt.state;
      }
      this.emitState();
    });
    client.on("lifecycle", (evt) => {
      if (this.stopped || !this.writer) {
        return;
      }
      this.epoch = Math.max(this.epoch, evt.epoch);
      void this.enqueueWriteAndEmit({
        kind: "lifecycle",
        epoch: evt.epoch,
        contextId: evt.contextId,
        ts: Date.now(),
        event: evt.event,
        detail: evt.detail
      }).catch(() => {
      });
    });
    client.on("disconnect", (evt) => {
      if (this.stopped) {
        return;
      }
      for (const connId of [...this.activeWsConns]) {
        const closeInfo = this.framer.closeConn(connId);
        if (closeInfo.hadResidue) {
          this.halfPacketWarnings += closeInfo.warnings.length;
        }
      }
      this.activeWsConns.clear();
      this.framer.reset();
      this.epoch = evt.nextEpoch;
      this.emitState();
    });
    client.on("binding", (evt) => {
      this.handleBindingEvent(evt);
    });
    client.on("error", (err) => {
      this.lastError = err.message;
      if (!this.stopped && this.writer) {
        void this.enqueueWriteAndEmit({
          kind: "hook_error",
          epoch: this.epoch,
          ts: Date.now(),
          source: "cdp_client",
          message: err.message
        }).catch(() => {
        });
      }
      this.emitState();
    });
  }
  /**
   * 处理 `Runtime.bindingCalled` 回传的原始 JSON payload。
   */
  handleBindingEvent(evt) {
    if (!this.writer) {
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(evt.payload);
    } catch (error) {
      void this.enqueueWriteAndEmit({
        kind: "hook_error",
        epoch: evt.epoch,
        contextId: evt.contextId,
        ts: Date.now(),
        source: "host_binding_parse",
        message: error instanceof Error ? error.message : String(error)
      }).catch(() => {
      });
      return;
    }
    if (!isRecord3(parsed) || typeof parsed.kind !== "string") {
      void this.enqueueWriteAndEmit({
        kind: "hook_error",
        epoch: evt.epoch,
        contextId: evt.contextId,
        ts: Date.now(),
        source: "host_binding_schema",
        message: "\u6536\u5230\u683C\u5F0F\u975E\u6CD5\u7684 hook \u539F\u59CB\u4E8B\u4EF6\u8F7D\u8377"
      }).catch(() => {
      });
      return;
    }
    const input = {
      ...parsed,
      epoch: evt.epoch,
      contextId: evt.contextId ?? (typeof parsed.contextId === "number" ? parsed.contextId : void 0)
    };
    void this.enqueueWriteAndEmit(input).catch(() => {
    });
  }
  /**
   * 串行执行：统计/只读分帧提示 -> 无损写入 JSONL -> 发射 UI 安全摘要与最新状态。
   */
  enqueueWriteAndEmit(eventInput) {
    const task = this.writeChain.then(async () => {
      if (!this.writer) {
        throw new Error("V8EventWriter \u4E0D\u53EF\u7528");
      }
      const frameHint = this.updateStatsAndComputeFrameHint(eventInput);
      const stamped = await this.writer.writeEvent(eventInput);
      this.totalEvents += 1;
      const summary = this.buildEventSummary(stamped, frameHint);
      this.emit("event", summary);
      this.emitState();
      return summary;
    });
    this.writeChain = task.then(
      () => void 0,
      () => void 0
    );
    return task;
  }
  /**
   * 更新统计计数器并执行只读 Sidecar 分帧解析（绝不修改 `eventInput` 原始数据）。
   */
  updateStatsAndComputeFrameHint(event) {
    switch (event.kind) {
      case "xhr_req": {
        this.httpReqCount += 1;
        this.trackWhitelistHits(event.url);
        return void 0;
      }
      case "xhr_res": {
        this.httpResCount += 1;
        this.trackWhitelistHits(event.url);
        return void 0;
      }
      case "ws_open": {
        this.wsOpenCount += 1;
        if (event.connId) {
          this.activeWsConns.add(event.connId);
        }
        return void 0;
      }
      case "ws_frame": {
        this.wsFrameCount += 1;
        if (event.connId) {
          this.activeWsConns.add(event.connId);
        }
        if (event.dataType === "binary" && typeof event.payload === "string") {
          const decoded = Buffer.from(event.payload, "base64");
          const hint = this.framer.ingest(event.connId, event.dir, decoded);
          if (hint.truncatedWarning) {
            this.halfPacketWarnings += 1;
          }
          return hint;
        }
        return void 0;
      }
      case "ws_close": {
        if (event.connId) {
          this.activeWsConns.delete(event.connId);
          const closeInfo = this.framer.closeConn(event.connId);
          if (closeInfo.hadResidue) {
            this.halfPacketWarnings += closeInfo.warnings.length;
            const totalPending = closeInfo.warnings.reduce(
              (acc, item) => acc + item.pendingBytes,
              0
            );
            return {
              format: this.normalized.wsFraming === "hbb" || this.normalized.wsFraming === "iii" ? this.normalized.wsFraming : "raw",
              framesDecoded: 0,
              pendingBytes: totalPending,
              truncatedWarning: true
            };
          }
        }
        return void 0;
      }
      case "hook_error": {
        this.lastError = event.message;
        return void 0;
      }
      default:
        return void 0;
    }
  }
  /**
   * 按大小写不敏感子串规则记录白名单关键字命中次数。
   */
  trackWhitelistHits(url) {
    if (typeof url !== "string" || !url) {
      return;
    }
    const lowerUrl = url.toLowerCase();
    for (const keyword of this.normalized.httpWhitelist) {
      if (keyword && lowerUrl.includes(keyword.toLowerCase())) {
        this.whitelistHits[keyword] = (this.whitelistHits[keyword] ?? 0) + 1;
      }
    }
  }
  /**
   * 构建适合通过 SSE/UI 实时推送的轻量化 {@link V8EventSummary}。
   */
  buildEventSummary(event, frameHint) {
    const base = {
      hostSeq: event.hostSeq,
      hostTs: event.hostTs,
      epoch: event.epoch,
      seq: event.seq,
      kind: event.kind,
      title: event.kind,
      summary: ""
    };
    switch (event.kind) {
      case "lifecycle": {
        base.title = `lifecycle:${event.event}`;
        base.summary = event.detail ? `${event.event} \u2014 ${event.detail}` : event.event;
        base.preview = truncatePreview(event.detail);
        break;
      }
      case "xhr_req": {
        const upperMethod = (event.method || "GET").toUpperCase();
        if (this.xhrMethodByReqId.size >= 2e3) {
          const oldestKey = this.xhrMethodByReqId.keys().next().value;
          if (oldestKey !== void 0) {
            this.xhrMethodByReqId.delete(oldestKey);
          }
        }
        this.xhrMethodByReqId.set(event.reqId, upperMethod);
        base.reqId = event.reqId;
        base.method = event.method;
        base.url = event.url;
        base.whitelisted = event.whitelisted;
        base.byteLength = event.byteLength;
        base.truncated = event.truncated;
        base.headers = normalizeHeaders(event.headers);
        base.title = `${event.method} ${event.url}`;
        base.summary = `${event.byteLength}B${event.whitelisted ? " [\u767D\u540D\u5355\u5168\u91CF]" : ""}${event.truncated ? " [\u5DF2\u622A\u65AD]" : ""}`;
        base.preview = event.bodyEncoding === "base64" && event.body ? buildBinaryPreview("base64", event.byteLength, event.body) : truncatePreview(event.body);
        break;
      }
      case "xhr_res": {
        const matchedMethod = this.xhrMethodByReqId.get(event.reqId);
        if (matchedMethod !== void 0) {
          base.method = matchedMethod;
          this.xhrMethodByReqId.delete(event.reqId);
        }
        base.reqId = event.reqId;
        base.url = event.url;
        base.status = event.status;
        base.whitelisted = event.whitelisted;
        base.byteLength = event.byteLength;
        base.truncated = event.truncated;
        base.headers = normalizeHeaders(event.headers);
        base.title = `${event.status} ${event.url}`;
        base.summary = `${event.status} ${event.statusText || ""} \xB7 ${event.byteLength}B \xB7 ${event.durationMs}ms${event.whitelisted ? " [\u767D\u540D\u5355\u5168\u91CF]" : ""}${event.truncated ? " [\u5DF2\u622A\u65AD]" : ""}`.trim();
        base.preview = event.bodyEncoding === "base64" && event.body ? buildBinaryPreview("base64", event.byteLength, event.body) : truncatePreview(event.body);
        break;
      }
      case "ws_open": {
        base.connId = event.connId;
        base.url = event.url;
        base.title = `WS OPEN ${event.connId}`;
        base.summary = event.url;
        break;
      }
      case "ws_frame": {
        base.connId = event.connId;
        base.dir = event.dir;
        base.byteLength = event.byteLength;
        base.frameHint = frameHint;
        const dirLabel = event.dir === "send" ? "SEND" : "RECV";
        base.title = `WS ${dirLabel} ${event.connId}`;
        const hintLabel = frameHint ? ` \xB7 ${frameHint.format}(${frameHint.framesDecoded}\u5E27, \u5F85\u62FC${frameHint.pendingBytes}B${frameHint.truncatedWarning ? ", \u534A\u5305\u8B66\u544A" : ""})` : "";
        base.summary = `${event.dataType} \xB7 ${event.byteLength}B${hintLabel}`;
        base.preview = event.dataType === "binary" ? buildBinaryPreview("binary", event.byteLength, event.payload) : truncatePreview(event.payload);
        break;
      }
      case "ws_close": {
        base.connId = event.connId;
        base.frameHint = frameHint;
        base.title = `WS CLOSE ${event.connId}`;
        const residueText = frameHint?.truncatedWarning ? ` \xB7 \u6B8B\u7559\u534A\u5305\u8B66\u544A ${frameHint.pendingBytes}B` : "";
        base.summary = `code=${event.code ?? "-"}${event.reason ? ` (${event.reason})` : ""}${residueText}`;
        base.preview = frameHint?.truncatedWarning ? `\u8FDE\u63A5\u5173\u95ED\u65F6\u4ECD\u6709 ${frameHint.pendingBytes} \u5B57\u8282\u672A\u95ED\u5408\u6B8B\u7559` : void 0;
        break;
      }
      case "stage_mark": {
        base.label = event.label;
        base.title = `\u4E66\u7B7E: ${event.label}`;
        base.summary = event.syncedLogcat ? `${event.label}\uFF08\u5DF2\u540C\u6B65 Logcat\uFF09` : event.label;
        break;
      }
      case "hook_error": {
        base.title = `ERROR (${event.source})`;
        base.summary = event.message;
        base.preview = truncatePreview(event.message);
        break;
      }
    }
    return base;
  }
  setStatus(status) {
    this.status = status;
    this.emitState();
  }
  setError(message) {
    this.lastError = message;
    this.status = "error";
    this.emitState();
  }
  emitState() {
    this.emit("state", this.getSnapshot());
  }
};

// src/panel/adb-toolbox.ts
import { spawn as spawn2 } from "node:child_process";
import { mkdirSync as mkdirSync3, writeFileSync as writeFileSync2 } from "node:fs";
import path6 from "node:path";
var SAFE_PACKAGE_REGEX = /^[a-zA-Z0-9._:]+$/;
var PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
var MAX_COMMAND_OUTPUT_BYTES = 512 * 1024;
var DEFAULT_COMMAND_TIMEOUT_MS = 15e3;
var ALLOWED_KEYEVENTS = {
  HOME: "KEYCODE_HOME",
  BACK: "KEYCODE_BACK",
  APP_SWITCH: "KEYCODE_APP_SWITCH",
  POWER: "KEYCODE_POWER",
  VOLUME_UP: "KEYCODE_VOLUME_UP",
  VOLUME_DOWN: "KEYCODE_VOLUME_DOWN",
  ENTER: "KEYCODE_ENTER"
};
function sanitizeFileToken2(value) {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_");
}
function formatFileTimestamp(date) {
  const y = String(date.getFullYear());
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${y}-${m}-${d}_${hh}-${mm}-${ss}`;
}
async function withDeviceSession(serverManager, serial, fn, transportId) {
  const session = await serverManager.connectDevice({ serial, transportId });
  try {
    return await fn(session.adb);
  } finally {
    try {
      await session.transport.close();
    } catch {
    }
  }
}
function shellQuote(value) {
  return `'${value.replaceAll("'", `'\\''`)}'`;
}
async function getDeviceDetails(adb, device) {
  const runSafe = async (args) => {
    try {
      return (await adb.subprocess.noneProtocol.spawnWaitText(args)).trim();
    } catch {
      return "";
    }
  };
  const [batteryText, sizeText, densityText, ipText, uptimeText, dfText, fingerprint, abi] = await Promise.all([
    runSafe(["dumpsys", "battery"]),
    runSafe(["wm", "size"]),
    runSafe(["wm", "density"]),
    runSafe(["ip", "-f", "inet", "addr", "show", "wlan0"]),
    runSafe(["uptime"]),
    runSafe(["df", "-h", "/data"]),
    runSafe(["getprop", "ro.build.fingerprint"]),
    runSafe(["getprop", "ro.product.cpu.abi"])
  ]);
  const levelMatch = /level:\s*(\d+)/.exec(batteryText);
  const batteryLevel = levelMatch ? Number.parseInt(levelMatch[1], 10) : null;
  const batteryCharging = batteryText ? /AC powered:\s*true|USB powered:\s*true|Wireless powered:\s*true/i.test(batteryText) : null;
  const sizeMatch = /Override size:\s*(\S+)|Physical size:\s*(\S+)/.exec(sizeText);
  const screenSize = sizeMatch ? sizeMatch[1] ?? sizeMatch[2] ?? "-" : "-";
  const densityMatch = /Override density:\s*(\d+)|Physical density:\s*(\d+)/.exec(densityText);
  const screenDensity = densityMatch ? `${densityMatch[1] ?? densityMatch[2]} dpi` : "-";
  const ipMatch = /inet\s+(\d+\.\d+\.\d+\.\d+)/.exec(ipText);
  const wlanIp = ipMatch ? ipMatch[1] : "-";
  let dataStorage = "-";
  const dfLines = dfText.split(/\r?\n/).filter(Boolean);
  if (dfLines.length >= 2) {
    const cols = dfLines[dfLines.length - 1].trim().split(/\s+/);
    if (cols.length >= 5) {
      dataStorage = `${cols[2]} / ${cols[1]} (${cols[4]})`;
    }
  }
  return {
    serial: device?.serial ?? adb.serial,
    batteryLevel,
    batteryCharging,
    screenSize,
    screenDensity,
    wlanIp,
    uptime: uptimeText || "-",
    dataStorage,
    fingerprint: fingerprint || "-",
    abi: abi || device?.abi || "-"
  };
}
async function listPackages(adb, thirdPartyOnly = true) {
  const args = thirdPartyOnly ? ["pm", "list", "packages", "-3"] : ["pm", "list", "packages"];
  const output = await adb.subprocess.noneProtocol.spawnWaitText(args);
  const packages = [];
  for (const line of output.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.startsWith("package:")) {
      const pkg = trimmed.slice("package:".length).trim();
      if (pkg) {
        packages.push(pkg);
      }
    }
  }
  return packages.sort((a, b) => a.localeCompare(b));
}
async function runPackageAction(adb, packageName, action) {
  const pkg = packageName.trim();
  if (!pkg || !SAFE_PACKAGE_REGEX.test(pkg)) {
    throw new Error(`\u975E\u6CD5\u7684\u5E94\u7528\u5305\u540D\uFF1A"${packageName}"`);
  }
  if (action === "force-stop") {
    const out2 = await adb.subprocess.noneProtocol.spawnWaitText(["am", "force-stop", pkg]);
    return out2.trim() || `\u5DF2\u5F3A\u884C\u505C\u6B62 ${pkg}`;
  }
  if (action === "clear") {
    const out2 = await adb.subprocess.noneProtocol.spawnWaitText(["pm", "clear", pkg]);
    return out2.trim() || `\u5DF2\u6E05\u9664 ${pkg} \u6570\u636E`;
  }
  if (action === "app-info") {
    const out2 = await adb.subprocess.noneProtocol.spawnWaitText([
      "am",
      "start",
      "-a",
      "android.settings.APPLICATION_DETAILS_SETTINGS",
      "-d",
      `package:${pkg}`
    ]);
    return out2.trim() || `\u5DF2\u6253\u5F00 ${pkg} \u5E94\u7528\u8BE6\u60C5\u9875`;
  }
  try {
    const resolved = await adb.subprocess.noneProtocol.spawnWaitText([
      "cmd",
      "package",
      "resolve-activity",
      "--brief",
      pkg
    ]);
    const component = resolved.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).pop();
    if (component && component.includes("/")) {
      const out2 = await adb.subprocess.noneProtocol.spawnWaitText([
        "am",
        "start",
        "-n",
        component
      ]);
      return out2.trim() || `\u5DF2\u542F\u52A8 ${component}`;
    }
  } catch {
  }
  const out = await adb.subprocess.noneProtocol.spawnWaitText([
    "monkey",
    "-p",
    pkg,
    "-c",
    "android.intent.category.LAUNCHER",
    "1"
  ]);
  return out.trim() || `\u5DF2\u5C1D\u8BD5\u542F\u52A8 ${pkg}`;
}
async function runDeviceControl(adb, action, value) {
  switch (action) {
    case "key": {
      const key = (value ?? "").trim().toUpperCase();
      const keyCode = ALLOWED_KEYEVENTS[key];
      if (!keyCode) {
        throw new Error(`\u4E0D\u652F\u6301\u7684\u6309\u952E\u6307\u4EE4\uFF1A"${value ?? ""}"`);
      }
      await adb.subprocess.noneProtocol.spawnWaitText(["input", "keyevent", keyCode]);
      return `\u5DF2\u53D1\u9001\u6309\u952E ${key}`;
    }
    case "text": {
      const text = value ?? "";
      if (!text) {
        throw new Error("\u8BF7\u8F93\u5165\u8981\u53D1\u9001\u7684\u6587\u672C\u5185\u5BB9\u3002");
      }
      const escaped = text.replaceAll(" ", "%s");
      await adb.subprocess.noneProtocol.spawnWaitText([
        "input",
        "text",
        shellQuote(escaped)
      ]);
      return `\u5DF2\u6CE8\u5165\u6587\u672C\uFF08${text.length} \u5B57\u7B26\uFF09`;
    }
    case "deeplink": {
      const uri = (value ?? "").trim();
      if (!uri || !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(uri)) {
        throw new Error("\u8BF7\u8F93\u5165\u5408\u6CD5\u7684 DeepLink \u6216 URL\uFF08\u9700\u5305\u542B scheme://\uFF09\u3002");
      }
      const out = await adb.subprocess.noneProtocol.spawnWaitText([
        "am",
        "start",
        "-a",
        "android.intent.action.VIEW",
        "-d",
        shellQuote(uri)
      ]);
      return out.trim() || `\u5DF2\u6253\u5F00 ${uri}`;
    }
    case "tcpip5555": {
      const out = await adb.tcpip.setPort(5555);
      return out.trim() || "\u5DF2\u5F00\u542F\u8BBE\u5907\u7AEF TCP 5555 \u7AEF\u53E3\uFF08\u53EF\u62D4\u6389 USB \u540E\u65E0\u7EBF\u8FDE\u63A5\uFF09\u3002";
    }
    case "clear-logcat": {
      await adb.subprocess.noneProtocol.spawnWaitText(["logcat", "-c"]);
      return "\u5DF2\u6E05\u7A7A\u8BBE\u5907\u7AEF Logcat \u7F13\u51B2\u533A\u3002";
    }
    case "reboot":
      await adb.power.reboot();
      return "\u5DF2\u53D1\u9001\u8BBE\u5907\u91CD\u542F\u6307\u4EE4\u3002";
    case "reboot-bootloader":
      await adb.power.bootloader();
      return "\u5DF2\u53D1\u9001\u91CD\u542F\u81F3 Bootloader \u6307\u4EE4\u3002";
    case "reboot-recovery":
      await adb.power.recovery();
      return "\u5DF2\u53D1\u9001\u91CD\u542F\u81F3 Recovery \u6307\u4EE4\u3002";
    default:
      throw new Error(`\u672A\u77E5\u63A7\u5236\u52A8\u4F5C\uFF1A${String(action)}`);
  }
}
async function captureScreenshot(adb, serial, outputDir) {
  const raw = await adb.subprocess.noneProtocol.spawnWait(["screencap", "-p"]);
  const png = Buffer.from(raw);
  if (png.length < 8 || !png.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("\u8BBE\u5907\u8FD4\u56DE\u7684\u622A\u5C4F\u6570\u636E\u4E0D\u662F\u6709\u6548\u7684 PNG \u56FE\u50CF\u3002");
  }
  const screenshotsDir = path6.join(outputDir, "screenshots");
  mkdirSync3(screenshotsDir, { recursive: true });
  const fileName = `shot_${formatFileTimestamp(/* @__PURE__ */ new Date())}_${sanitizeFileToken2(serial)}.png`;
  const savedPath = path6.join(screenshotsDir, fileName);
  writeFileSync2(savedPath, png);
  return { png, savedPath };
}
async function installApkBuffer(adb, fileName, apkBytes) {
  if (apkBytes.length === 0) {
    throw new Error("APK \u6587\u4EF6\u5185\u5BB9\u4E3A\u7A7A\u3002");
  }
  const remotePath = `/data/local/tmp/logcatapult_${Date.now()}_${sanitizeFileToken2(fileName || "app.apk")}`;
  const sync = await adb.sync();
  try {
    const fileStream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(apkBytes));
        controller.close();
      }
    });
    await sync.write({
      filename: remotePath,
      file: fileStream,
      permission: 420
    });
  } finally {
    await sync.dispose().catch(() => {
    });
  }
  try {
    const installOutput = await adb.subprocess.noneProtocol.spawnWaitText([
      "pm",
      "install",
      "-r",
      shellQuote(remotePath)
    ]);
    const trimmed = installOutput.trim();
    if (!/Success/i.test(trimmed)) {
      throw new Error(trimmed || "APK \u5B89\u88C5\u5931\u8D25\u3002");
    }
    return trimmed;
  } finally {
    await adb.rm(remotePath, { force: true }).catch(() => {
    });
  }
}
function splitCommandArgs(input) {
  const args = [];
  let current = "";
  let quote = null;
  let escaping = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (escaping) {
      current += ch;
      escaping = false;
      continue;
    }
    if (ch === "\\" && quote !== "'") {
      escaping = true;
      continue;
    }
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (current.length > 0) {
        args.push(current);
        current = "";
      }
      continue;
    }
    current += ch;
  }
  if (quote) {
    throw new Error("\u547D\u4EE4\u5B58\u5728\u672A\u95ED\u5408\u7684\u5F15\u53F7\u3002");
  }
  if (current.length > 0) {
    args.push(current);
  }
  return args;
}
var SERVER_LEVEL_ADB_SUBCOMMANDS = /* @__PURE__ */ new Set([
  "version",
  "help",
  "devices",
  "connect",
  "disconnect",
  "pair",
  "start-server",
  "kill-server",
  "mdns",
  "host-features"
]);
function stripLeadingAdbShellPrefix(raw) {
  const trimmed = raw.trim();
  const match = /^adb(?:\s+(?:-s\s+\S+|-d|-e))?\s+shell\s+([\s\S]+)$/i.exec(trimmed);
  return match ? match[1].trim() : trimmed;
}
async function executeConsoleCommand(options) {
  const rawCommand = options.command.trim();
  if (!rawCommand) {
    throw new Error("\u547D\u4EE4\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A\u3002");
  }
  const timeoutMs = options.timeoutMs ?? DEFAULT_COMMAND_TIMEOUT_MS;
  const startTime = Date.now();
  if (options.mode === "shell") {
    const serial = options.selectedSerial?.trim();
    if (!serial) {
      throw new Error("\u5F53\u524D\u672A\u8FDE\u63A5\u76EE\u6807\u8BBE\u5907\uFF0C\u65E0\u6CD5\u6267\u884C\u8BBE\u5907 Shell \u547D\u4EE4\uFF08\u53EF\u5207\u6362\u4E3A\u201C\u5BBF\u4E3B\u673A ADB\u201D\u6A21\u5F0F\uFF09\u3002");
    }
    const normalized = stripLeadingAdbShellPrefix(rawCommand);
    if (!normalized) {
      throw new Error("\u8BF7\u8F93\u5165\u5177\u4F53\u7684\u8BBE\u5907 Shell \u547D\u4EE4\u3002");
    }
    return withDeviceSession(options.serverManager, serial, async (adb) => {
      const proc = await adb.subprocess.noneProtocol.spawn(normalized);
      const reader = proc.output.getReader();
      const chunks = [];
      let totalBytes = 0;
      let timedOut = false;
      let truncated = false;
      let aborted = false;
      const stopProcess = () => {
        void reader.cancel().catch(() => {
        });
        void Promise.resolve(proc.kill()).catch(() => {
        });
      };
      const timer = setTimeout(() => {
        timedOut = true;
        stopProcess();
      }, timeoutMs);
      timer.unref();
      const onAbort = () => {
        aborted = true;
        stopProcess();
      };
      options.signal?.addEventListener("abort", onAbort, { once: true });
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) {
            break;
          }
          if (!value || value.byteLength === 0) {
            continue;
          }
          const remaining = MAX_COMMAND_OUTPUT_BYTES - totalBytes;
          if (remaining <= 0) {
            truncated = true;
            stopProcess();
            break;
          }
          if (value.byteLength > remaining) {
            chunks.push(Buffer.from(value.subarray(0, remaining)));
            totalBytes += remaining;
            truncated = true;
            stopProcess();
            break;
          }
          chunks.push(Buffer.from(value));
          totalBytes += value.byteLength;
        }
      } catch {
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
        try {
          reader.releaseLock();
        } catch {
        }
        await Promise.resolve(proc.kill()).catch(() => {
        });
      }
      let output = Buffer.concat(chunks).toString("utf8");
      if (aborted) {
        output += `${output && !output.endsWith("\n") ? "\n" : ""}[\u5DF2\u624B\u52A8\u7EC8\u6B62\u547D\u4EE4]`;
      } else if (timedOut) {
        output += `${output && !output.endsWith("\n") ? "\n" : ""}[\u547D\u4EE4\u6267\u884C\u8D85\u65F6\uFF08>${timeoutMs}ms\uFF09\uFF0C\u5DF2\u81EA\u52A8\u7EC8\u6B62]`;
      } else if (truncated) {
        output += `${output && !output.endsWith("\n") ? "\n" : ""}[\u8F93\u51FA\u8D85\u8FC7 512KB\uFF0C\u5DF2\u622A\u65AD]`;
      }
      return {
        mode: "shell",
        normalizedCommand: normalized,
        output,
        durationMs: Date.now() - startTime,
        exitCode: timedOut || aborted ? null : 0,
        timedOut,
        truncated
      };
    });
  }
  const rawTokens = splitCommandArgs(rawCommand);
  const tokens = rawTokens.length > 0 && /^adb(?:\.exe)?$/i.test(rawTokens[0]) ? rawTokens.slice(1) : rawTokens;
  if (tokens.length === 0) {
    throw new Error("\u8BF7\u8F93\u5165\u5177\u4F53\u7684 adb \u5B50\u547D\u4EE4\uFF08\u4F8B\u5982 version\u3001devices -l\uFF09\u3002");
  }
  for (const token of tokens) {
    if (token === "-H" || token === "-L" || token.startsWith("-H") || token.startsWith("-L")) {
      throw new Error(`\u51FA\u4E8E\u5B89\u5168\u9694\u79BB\u8003\u8651\uFF0C\u7981\u6B62\u5728\u9762\u677F\u4E2D\u91CD\u5B9A\u5411 ADB Server \u53C2\u6570\uFF1A${token}`);
    }
  }
  const finalArgs = ["-P", String(options.serverManager.adbPort)];
  const hasExplicitSelector = tokens.some(
    (t) => t === "-s" || t === "-d" || t === "-e" || t === "-t"
  );
  const firstSub = tokens[0].toLowerCase();
  if (!hasExplicitSelector && options.selectedSerial && !SERVER_LEVEL_ADB_SUBCOMMANDS.has(firstSub)) {
    finalArgs.push("-s", options.selectedSerial);
  }
  finalArgs.push(...tokens);
  const adbBinary = await options.serverManager.ensureAdbBinary();
  const normalizedCommand = `adb ${finalArgs.join(" ")}`;
  return new Promise((resolve, reject) => {
    const child = spawn2(adbBinary, finalArgs, {
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true
    });
    const chunks = [];
    let totalBytes = 0;
    let truncated = false;
    let timedOut = false;
    let aborted = false;
    const appendChunk = (chunk) => {
      if (truncated) {
        return;
      }
      const remaining = MAX_COMMAND_OUTPUT_BYTES - totalBytes;
      if (remaining <= 0) {
        truncated = true;
        child.kill();
        return;
      }
      if (chunk.length > remaining) {
        chunks.push(chunk.subarray(0, remaining));
        totalBytes += remaining;
        truncated = true;
        child.kill();
        return;
      }
      chunks.push(chunk);
      totalBytes += chunk.length;
    };
    child.stdout.on("data", appendChunk);
    child.stderr.on("data", appendChunk);
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);
    timer.unref();
    const onAbort = () => {
      aborted = true;
      child.kill();
    };
    options.signal?.addEventListener("abort", onAbort, { once: true });
    child.once("error", (error) => {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
      reject(error);
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
      let output = Buffer.concat(chunks).toString("utf8");
      if (aborted) {
        output += `${output && !output.endsWith("\n") ? "\n" : ""}[\u5DF2\u624B\u52A8\u7EC8\u6B62\u547D\u4EE4]`;
      } else if (timedOut) {
        output += `${output && !output.endsWith("\n") ? "\n" : ""}[\u547D\u4EE4\u6267\u884C\u8D85\u65F6\uFF08>${timeoutMs}ms\uFF09\uFF0C\u5DF2\u81EA\u52A8\u7EC8\u6B62]`;
      } else if (truncated) {
        output += `${output && !output.endsWith("\n") ? "\n" : ""}[\u8F93\u51FA\u8D85\u8FC7 512KB\uFF0C\u5DF2\u622A\u65AD]`;
      }
      resolve({
        mode: "adb",
        normalizedCommand,
        output,
        durationMs: Date.now() - startTime,
        exitCode: code,
        timedOut,
        truncated
      });
    });
  });
}

// src/panel/crash-fetcher.ts
import { mkdirSync as mkdirSync4, writeFileSync as writeFileSync3 } from "node:fs";
import path7 from "node:path";
var DROPBOX_CRASH_TAGS = [
  "data_app_crash",
  "system_app_crash",
  "data_app_native_crash",
  "system_app_native_crash",
  "data_app_anr",
  "system_app_anr",
  "SYSTEM_TOMBSTONE"
];
var MAX_DROPBOX_ENTRIES = 8;
var JAVA_PROCESS_REGEX = /Process:\s*([a-zA-Z0-9._:]+),\s*PID:\s*(\d+)/;
var NATIVE_HEADER_REGEX = /pid:\s*(\d+),\s*tid:\s*\d+.*?>>>\s*([a-zA-Z0-9._:]+)\s*<<</;
var DROPBOX_LINE_REGEX = /^(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})\s+(\S+)/;
function matchesPackage(processName, filterPackage) {
  const pkg = filterPackage.trim();
  if (!pkg) {
    return true;
  }
  return processName === pkg || processName.startsWith(`${pkg}:`);
}
function sanitizeFileToken3(value) {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_");
}
function formatFileTimestamp2(date) {
  const y = String(date.getFullYear());
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${y}-${m}-${d}_${hh}-${mm}-${ss}`;
}
function parseLogcatCrashBuffer(output, filterPackage = "") {
  const incidents = [];
  const lines = output.split(/\r?\n/);
  let activeKind = null;
  let activePid = null;
  let activeTimestamp = "";
  let activeLines = [];
  const flushActive = () => {
    if (!activeKind || activeLines.length === 0) {
      activeKind = null;
      activePid = null;
      activeTimestamp = "";
      activeLines = [];
      return;
    }
    const raw = activeLines.join("\n").trim();
    if (!raw) {
      activeKind = null;
      activePid = null;
      activeTimestamp = "";
      activeLines = [];
      return;
    }
    let processName = "unknown";
    let pid = activePid;
    let summary = activeKind === "java" ? "Java \u5F02\u5E38\u5D29\u6E83" : "Native \u4FE1\u53F7\u5D29\u6E83";
    if (activeKind === "java") {
      for (const line of activeLines) {
        const entry = parseThreadTimeLine(line);
        const msg = entry ? entry.message : line;
        const procMatch = JAVA_PROCESS_REGEX.exec(msg);
        if (procMatch) {
          processName = procMatch[1];
          pid = Number.parseInt(procMatch[2], 10);
          continue;
        }
        if (summary === "Java \u5F02\u5E38\u5D29\u6E83" && msg.trim() && !msg.includes("FATAL EXCEPTION") && !msg.startsWith("at ") && !msg.startsWith("	at ")) {
          summary = msg.trim();
        }
      }
    } else {
      for (const line of activeLines) {
        const entry = parseThreadTimeLine(line);
        const msg = entry ? entry.message : line;
        const headerMatch = NATIVE_HEADER_REGEX.exec(msg);
        if (headerMatch) {
          pid = Number.parseInt(headerMatch[1], 10);
          processName = headerMatch[2];
          continue;
        }
        if (msg.startsWith("signal ") || msg.startsWith("Abort message:")) {
          if (summary === "Native \u4FE1\u53F7\u5D29\u6E83") {
            summary = msg.trim();
          } else if (msg.startsWith("Abort message:")) {
            summary = `${summary} | ${msg.trim()}`;
          }
        }
      }
    }
    incidents.push({
      id: `logcat-${activeKind}-${incidents.length + 1}`,
      kind: activeKind,
      source: "logcat-crash",
      timestamp: activeTimestamp,
      processName,
      pid,
      summary,
      matchesFilterPackage: matchesPackage(processName, filterPackage),
      raw
    });
    activeKind = null;
    activePid = null;
    activeTimestamp = "";
    activeLines = [];
  };
  for (const line of lines) {
    if (!line.trim() || line.startsWith("--------- beginning of")) {
      continue;
    }
    const entry = parseThreadTimeLine(line);
    if (!entry) {
      if (activeKind) {
        activeLines.push(line);
      }
      continue;
    }
    if (entry.tag === "AndroidRuntime" && entry.message.includes("FATAL EXCEPTION")) {
      flushActive();
      activeKind = "java";
      activePid = entry.pid;
      activeTimestamp = entry.timestamp;
      activeLines = [line];
      continue;
    }
    if (entry.tag === "DEBUG" && entry.message.includes("*** *** *** ***")) {
      flushActive();
      activeKind = "native";
      activePid = entry.pid;
      activeTimestamp = entry.timestamp;
      activeLines = [line];
      continue;
    }
    if (activeKind === "java") {
      if (entry.tag === "AndroidRuntime" && entry.pid === activePid) {
        activeLines.push(line);
        continue;
      }
      flushActive();
      continue;
    }
    if (activeKind === "native") {
      if (entry.tag === "DEBUG" && entry.pid === activePid) {
        activeLines.push(line);
        continue;
      }
      flushActive();
    }
  }
  flushActive();
  return incidents;
}
function parseDropboxCrashIndex(indexOutput) {
  const matches = [];
  for (const line of indexOutput.split(/\r?\n/)) {
    const trimmed = line.trim();
    const m = DROPBOX_LINE_REGEX.exec(trimmed);
    if (!m) {
      continue;
    }
    const timestamp = m[1];
    const tag = m[2];
    if (DROPBOX_CRASH_TAGS.includes(tag)) {
      matches.push({ timestamp, tag });
    }
  }
  return matches.slice(-MAX_DROPBOX_ENTRIES).reverse();
}
function buildDropboxIncident(index, tag, timestamp, content, filterPackage) {
  const kind = tag.includes("anr") ? "anr" : tag.includes("native") || tag === "SYSTEM_TOMBSTONE" ? "native" : "java";
  let processName = "unknown";
  let pid = null;
  let summary = tag;
  const procMatch = /^Process:\s*([a-zA-Z0-9._:]+)/m.exec(content);
  if (procMatch) {
    processName = procMatch[1];
  } else {
    const nativeMatch = NATIVE_HEADER_REGEX.exec(content);
    if (nativeMatch) {
      pid = Number.parseInt(nativeMatch[1], 10);
      processName = nativeMatch[2];
    }
  }
  const subjectMatch = /^Subject:\s*(.+)$/m.exec(content);
  if (subjectMatch) {
    summary = subjectMatch[1].trim();
  } else {
    const signalMatch = /^(signal .+)|^(Abort message:.+)|^((?:[\w.$]+(?:Exception|Error)):.*)$/m.exec(content);
    if (signalMatch) {
      summary = signalMatch[0].trim();
    }
  }
  return {
    id: `dropbox-${kind}-${index + 1}`,
    kind,
    source: "dropbox",
    timestamp,
    processName,
    pid,
    summary,
    matchesFilterPackage: matchesPackage(processName, filterPackage),
    raw: content.trim()
  };
}
async function fetchCrashReport(adb, options) {
  const fetchedDate = /* @__PURE__ */ new Date();
  const fetchedAt = fetchedDate.toISOString();
  const filterPackage = options.filterPackage?.trim() ?? "";
  const warnings = [];
  let crashBufferOutput = "";
  try {
    crashBufferOutput = await adb.subprocess.noneProtocol.spawnWaitText([
      "logcat",
      "-b",
      "crash",
      "-d",
      "-v",
      "threadtime"
    ]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    warnings.push(`\u8BFB\u53D6 logcat crash \u7F13\u51B2\u533A\u5931\u8D25\uFF1A${message}`);
  }
  const logcatIncidents = parseLogcatCrashBuffer(crashBufferOutput, filterPackage);
  const dropboxIncidents = [];
  const dropboxRawSections = [];
  try {
    const indexText = await adb.subprocess.noneProtocol.spawnWaitText([
      "dumpsys",
      "dropbox"
    ]);
    const entries = parseDropboxCrashIndex(indexText);
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      try {
        const detail = await adb.subprocess.noneProtocol.spawnWaitText([
          "dumpsys",
          "dropbox",
          "--print",
          `'${entry.timestamp}'`
        ]);
        if (!detail.trim()) {
          continue;
        }
        dropboxIncidents.push(
          buildDropboxIncident(i, entry.tag, entry.timestamp, detail, filterPackage)
        );
        dropboxRawSections.push(
          `--- [DropBox] ${entry.timestamp} ${entry.tag} ---
${detail.trim()}`
        );
      } catch (innerErr) {
        const message = innerErr instanceof Error ? innerErr.message : String(innerErr);
        warnings.push(`\u8BFB\u53D6 DropBox \u8BB0\u5F55 ${entry.timestamp} (${entry.tag}) \u5931\u8D25\uFF1A${message}`);
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    warnings.push(`\u8BFB\u53D6 dumpsys dropbox \u5931\u8D25\uFF08\u90E8\u5206 ROM \u9700\u6388\u6743\u6216\u9650\u5236\u8BBF\u95EE\uFF09\uFF1A${message}`);
  }
  const incidents = [...logcatIncidents, ...dropboxIncidents];
  const reportParts = [
    "================================================================",
    `Logcatapult Crash Report`,
    `Device:    ${options.serial}`,
    `FetchedAt: ${fetchedAt}`,
    `Package:   ${filterPackage || "(all)"}`,
    `Summary:   logcat-crash=${logcatIncidents.length}, dropbox=${dropboxIncidents.length}`,
    "================================================================",
    "",
    "=== [1] logcat -b crash -d -v threadtime ===",
    crashBufferOutput.trim() || "(empty)",
    "",
    "=== [2] dumpsys dropbox (recent crash / native / ANR) ===",
    dropboxRawSections.length > 0 ? dropboxRawSections.join("\n\n") : "(empty)"
  ];
  if (warnings.length > 0) {
    reportParts.push("", "=== [Warnings] ===", ...warnings);
  }
  const rawReport = `${reportParts.join("\n")}
`;
  mkdirSync4(options.outputDir, { recursive: true });
  const fileName = `crash_${formatFileTimestamp2(fetchedDate)}_${sanitizeFileToken3(options.serial)}.log`;
  const savedPath = path7.join(options.outputDir, fileName);
  writeFileSync3(savedPath, rawReport, "utf8");
  return {
    serial: options.serial,
    fetchedAt,
    filterPackage,
    incidents,
    rawReport,
    savedPath,
    warnings
  };
}

// src/panel/panel-controller.ts
var VALID_LEVELS = ["V", "D", "I", "W", "E", "F"];
var MAX_RING_BUFFER_ENTRIES = 3e3;
var MAX_V8_RING_BUFFER_ENTRIES = 2e3;
var LOG_FLUSH_BATCH_MS = 80;
var VALID_WS_FRAMING = ["auto", "hbb", "iii", "off"];
var VALID_CONNECT_MODES = ["auto", "direct-ws", "cdp-json"];
function createDefaultV8Snapshot(serial = "", outputDir = "") {
  return {
    status: "idle",
    capturing: false,
    serial,
    remotePort: DEFAULT_REMOTE_PORT,
    localPort: null,
    epoch: 0,
    activeContexts: 0,
    outFilePath: null,
    totalEvents: 0,
    httpReqCount: 0,
    httpResCount: 0,
    wsOpenCount: 0,
    wsFrameCount: 0,
    wsActiveConns: 0,
    whitelistHits: {},
    halfPacketWarnings: 0,
    lastError: null,
    options: {
      serial,
      remotePort: DEFAULT_REMOTE_PORT,
      localPort: 0,
      packageName: "",
      coldStart: false,
      outDir: outputDir,
      httpMaxBody: DEFAULT_HTTP_MAX_BODY,
      httpWhitelist: [...DEFAULT_HTTP_WHITELIST],
      wsFraming: "auto",
      connectMode: "auto"
    }
  };
}
function normalizeFilterPatch(current, patch) {
  const nextLevel = typeof patch.minLevel === "string" && VALID_LEVELS.includes(patch.minLevel.toUpperCase()) ? patch.minLevel.toUpperCase() : current.minLevel;
  const nextPids = Array.isArray(patch.pids) ? [
    ...new Set(
      patch.pids.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0)
    )
  ] : current.pids;
  const nextTags = Array.isArray(patch.tags) ? [
    ...new Set(
      patch.tags.map((t) => String(t).trim()).filter((t) => t.length > 0)
    )
  ] : current.tags;
  const nextBuffers = Array.isArray(patch.buffers) ? [
    ...new Set(
      patch.buffers.map((b) => String(b).trim()).filter((b) => b.length > 0)
    )
  ] : current.buffers;
  return {
    packageName: typeof patch.packageName === "string" ? patch.packageName.trim() : current.packageName,
    includeSubprocesses: typeof patch.includeSubprocesses === "boolean" ? patch.includeSubprocesses : current.includeSubprocesses,
    sinceNow: typeof patch.sinceNow === "boolean" ? patch.sinceNow : current.sinceNow,
    pids: nextPids,
    tags: nextTags,
    minLevel: nextLevel,
    buffers: nextBuffers.length > 0 ? nextBuffers : ["main"]
  };
}
function formatLogTimestamp(date) {
  const mo = String(date.getMonth() + 1).padStart(2, "0");
  const da = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mi = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  const ms = String(date.getMilliseconds()).padStart(3, "0");
  return `${mo}-${da} ${hh}:${mi}:${ss}.${ms}`;
}
var PanelController = class {
  appVersion;
  config;
  serverManager;
  adapterManager;
  events = new EventEmitter4();
  adbServerStatus = "offline";
  adbServerError = "";
  devices = [];
  selectedSerial;
  filter;
  captureStatus = "idle";
  captureError = "";
  activeLogFilePath = "";
  totalCapturedLines = 0;
  activePids = [];
  activeSession = null;
  resumeCursors = /* @__PURE__ */ new Map();
  deviceWatcher = null;
  deviceWatchAbort = null;
  logSeq = 0;
  logRingBuffer = [];
  pendingSseLogs = [];
  sseFlushTimer = null;
  activeCommandAbort = null;
  lastCrashReport = null;
  stopped = false;
  v8SessionFactory;
  activeV8Session = null;
  activeV8Listeners = null;
  v8Snapshot;
  v8RingBuffer = [];
  v8SeenSeqs = /* @__PURE__ */ new Set();
  pendingSseV8Events = [];
  v8LastOutFilePath = "";
  constructor(options) {
    this.appVersion = options.appVersion;
    this.config = options.config;
    this.serverManager = options.serverManager;
    this.adapterManager = options.adapterManager;
    this.selectedSerial = options.initialSerial?.trim() || options.config.device.serial;
    this.v8SessionFactory = options.v8SessionFactory ?? ((opts) => new V8CaptureSession(opts, { serverManager: this.serverManager }));
    this.v8Snapshot = createDefaultV8Snapshot(
      this.selectedSerial,
      this.config.output.dir
    );
    this.filter = {
      packageName: options.config.filter.packageName,
      includeSubprocesses: options.config.filter.includeSubprocesses,
      sinceNow: options.config.filter.sinceNow,
      pids: [...options.config.filter.pids],
      tags: [...options.config.filter.tags],
      minLevel: options.config.filter.minLevel,
      buffers: [...options.config.filter.buffers]
    };
  }
  onEvent(eventName, listener) {
    this.events.on(eventName, listener);
    return () => {
      this.events.off(eventName, listener);
    };
  }
  /**
   * 获取当前完整状态快照。
   */
  getStateSnapshot() {
    return {
      appVersion: this.appVersion,
      adbServerStatus: this.adbServerStatus,
      adbServerError: this.adbServerError,
      adbHost: this.serverManager.adbHost,
      adbPort: this.serverManager.adbPort,
      devices: toSerializableDevices(this.devices),
      selectedSerial: this.selectedSerial,
      capturing: this.captureStatus === "capturing" || this.captureStatus === "connecting",
      captureStatus: this.captureStatus,
      captureError: this.captureError,
      activeLogFilePath: this.activeLogFilePath,
      totalCapturedLines: this.totalCapturedLines,
      activePids: [...this.activePids],
      filter: {
        ...this.filter,
        pids: [...this.filter.pids],
        tags: [...this.filter.tags],
        buffers: [...this.filter.buffers]
      },
      outputDir: this.config.output.dir,
      loadedParsers: [...this.adapterManager.loadedParserNames],
      commandRunning: this.activeCommandAbort !== null
    };
  }
  /**
   * 获取最近的日志环形缓存（用于新打开浏览器标签页首屏秒级回填）。
   */
  getRecentLogs() {
    return [...this.logRingBuffer];
  }
  /**
   * 获取当前最新落盘日志文件或最新崩溃报告路径（供下载接口复用）。
   */
  getActiveLogFilePath() {
    return this.activeLogFilePath;
  }
  getLastCrashReportPath() {
    return this.lastCrashReport?.savedPath ?? "";
  }
  /**
   * 获取当前 V8 协议抓包状态快照。
   */
  getV8Snapshot() {
    return {
      ...this.v8Snapshot,
      whitelistHits: { ...this.v8Snapshot.whitelistHits },
      options: {
        ...this.v8Snapshot.options,
        ...this.v8Snapshot.options.httpWhitelist ? { httpWhitelist: [...this.v8Snapshot.options.httpWhitelist] } : {}
      }
    };
  }
  /**
   * 获取最近的 V8 事件摘要环形缓存（上限 2000 条）。
   */
  getV8Events() {
    return [...this.v8RingBuffer];
  }
  /**
   * 获取当前或最近一次 V8 抓包的 `raw_events.jsonl` 落盘路径。
   */
  getV8OutputFilePath() {
    return this.v8Snapshot.outFilePath || this.v8LastOutFilePath;
  }
  /**
   * 启动 V8 协议抓包会话（若已有活跃会话则先干净停止卸载）。
   */
  async startV8Capture(params = {}) {
    const serial = (params.serial ?? this.selectedSerial).trim();
    if (!serial) {
      throw new Error("\u8BF7\u5148\u5728\u5DE6\u4FA7\u8BBE\u5907\u5217\u8868\u9009\u62E9\u4E00\u53F0\u5728\u7EBF Android \u8BBE\u5907\u3002");
    }
    const remotePort = params.remotePort !== void 0 ? Number(params.remotePort) : DEFAULT_REMOTE_PORT;
    if (!Number.isInteger(remotePort) || remotePort < 1 || remotePort > 65535) {
      throw new Error("V8 \u8FDC\u7AEF\u7AEF\u53E3\u5FC5\u987B\u662F 1~65535 \u4E4B\u95F4\u7684\u6574\u6570\u3002");
    }
    const localPort = params.localPort !== void 0 ? Number(params.localPort) : 0;
    if (!Number.isInteger(localPort) || localPort < 0 || localPort > 65535) {
      throw new Error("\u672C\u5730\u8F6C\u53D1\u7AEF\u53E3\u5FC5\u987B\u662F 0~65535 \u4E4B\u95F4\u7684\u6574\u6570\u3002");
    }
    const wsFraming = params.wsFraming && VALID_WS_FRAMING.includes(params.wsFraming) ? params.wsFraming : "auto";
    const connectMode = params.connectMode && VALID_CONNECT_MODES.includes(params.connectMode) ? params.connectMode : "auto";
    const httpMaxBody = params.httpMaxBody !== void 0 ? Number(params.httpMaxBody) : DEFAULT_HTTP_MAX_BODY;
    if (!Number.isInteger(httpMaxBody) || httpMaxBody < 0) {
      throw new Error("httpMaxBody \u5FC5\u987B\u662F\u975E\u8D1F\u6574\u6570\u3002");
    }
    const httpWhitelist = Array.isArray(params.httpWhitelist) ? [
      ...new Set(
        params.httpWhitelist.map((item) => String(item).trim()).filter((item) => item.length > 0)
      )
    ] : [...DEFAULT_HTTP_WHITELIST];
    const normalizedOptions = {
      serial,
      remotePort,
      localPort,
      packageName: typeof params.packageName === "string" && params.packageName.trim() ? params.packageName.trim() : void 0,
      coldStart: Boolean(params.coldStart),
      outDir: params.outDir?.trim() || this.config.output.dir,
      pollIntervalMs: params.pollIntervalMs,
      httpMaxBody,
      httpWhitelist: httpWhitelist.length > 0 ? httpWhitelist : [...DEFAULT_HTTP_WHITELIST],
      wsFraming,
      connectMode,
      maxFileSizeMB: params.maxFileSizeMB
    };
    if (this.activeV8Session) {
      await this.stopV8Capture();
    }
    this.clearV8Events();
    this.ensureSseFlushTimer();
    const session = this.v8SessionFactory(normalizedOptions);
    const onState = (snapshot) => {
      if (this.activeV8Session !== session) {
        return;
      }
      this.applyV8Snapshot(snapshot);
    };
    const onEvent = (event) => {
      if (this.activeV8Session !== session) {
        return;
      }
      this.pushV8Event(event);
    };
    session.on("state", onState);
    session.on("event", onEvent);
    this.activeV8Session = session;
    this.activeV8Listeners = { onState, onEvent };
    this.applyV8Snapshot(session.getSnapshot());
    try {
      await session.start();
      if (this.activeV8Session === session) {
        this.applyV8Snapshot(session.getSnapshot());
      }
    } catch (error) {
      if (this.activeV8Session === session) {
        const message = error instanceof Error ? error.message : String(error);
        this.detachV8Session(session);
        this.applyV8Snapshot({
          ...this.v8Snapshot,
          status: "error",
          capturing: false,
          lastError: message
        });
      }
      throw error;
    }
    return this.getV8Snapshot();
  }
  /**
   * 停止当前 V8 协议抓包会话并卸载 Hook。
   */
  async stopV8Capture() {
    const session = this.activeV8Session;
    if (!session) {
      return this.getV8Snapshot();
    }
    try {
      await session.stop();
      this.applyV8Snapshot(session.getSnapshot());
    } finally {
      this.flushSseV8Events();
      this.detachV8Session(session);
      if (this.v8Snapshot.capturing || this.v8Snapshot.status === "stopping") {
        this.applyV8Snapshot({
          ...this.v8Snapshot,
          status: "idle",
          capturing: false
        });
      }
    }
    return this.getV8Snapshot();
  }
  /**
   * 向活跃 V8 抓包会话写入阶段书签，并在 Logcat 正在采集时同步写入 Logcat 书签。
   */
  async insertV8Mark(label, syncLogcat = true) {
    const session = this.activeV8Session;
    if (!session) {
      throw new Error("\u5F53\u524D\u6CA1\u6709\u6D3B\u8DC3\u7684 V8 \u6293\u5305\u4F1A\u8BDD\uFF0C\u8BF7\u5148\u542F\u52A8\u6293\u5305\u540E\u518D\u6253\u6807\u3002");
    }
    const cleanLabel = label.trim() || "\u9636\u6BB5\u6807\u8BB0";
    const willSyncLogcat = Boolean(syncLogcat && this.activeSession);
    const event = await session.insertMark(cleanLabel, willSyncLogcat);
    this.pushV8Event(event);
    let syncedLogcat = false;
    if (willSyncLogcat && this.activeSession) {
      await this.insertBookmark(cleanLabel);
      syncedLogcat = true;
    }
    return { event, syncedLogcat };
  }
  /**
   * 清空服务端 V8 事件 UI 环形缓存（绝不删除磁盘 raw_events.jsonl）。
   */
  clearV8Events() {
    this.v8RingBuffer = [];
    this.v8SeenSeqs.clear();
    this.pendingSseV8Events = [];
    this.events.emit("v8_clear");
  }
  /**
   * 启动控制器：尝试确保 ADB Server 在线、启动热插拔监听，并在唯一在线设备或显式指定设备时自动连接采集。
   */
  async start(autoStartCapture = true) {
    this.stopped = false;
    await this.adapterManager.startPanels();
    this.ensureSseFlushTimer();
    await this.refreshDevices();
    if (autoStartCapture && this.selectedSerial) {
      const target = this.devices.find(
        (d) => d.serial === this.selectedSerial && d.state === "device"
      );
      if (target) {
        void this.startCapture().catch((error) => {
          const message = error instanceof Error ? error.message : String(error);
          this.captureStatus = "error";
          this.captureError = message;
          this.emitState();
        });
      }
    }
  }
  /**
   * 停止控制器：终止命令、停止采集与热插拔监听、停止面板适配器。
   */
  async stop() {
    this.stopped = true;
    this.abortCommand();
    if (this.sseFlushTimer) {
      clearInterval(this.sseFlushTimer);
      this.sseFlushTimer = null;
    }
    await this.stopV8Capture();
    await this.stopCapture();
    await this.stopDeviceWatcher();
    await this.adapterManager.stopPanels();
  }
  /**
   * 主动检查/拉起 ADB Server、刷新设备列表并确保 `watchDevices` 处于活跃状态。
   */
  async refreshDevices() {
    try {
      await this.serverManager.ensureServerRunning();
      this.adbServerStatus = "online";
      this.adbServerError = "";
      const list = await this.serverManager.listDevices({ enrich: true });
      this.applyDeviceSnapshot(list);
      if (!this.deviceWatcher && !this.stopped) {
        await this.ensureDeviceWatcher();
      }
    } catch (error) {
      this.adbServerStatus = "offline";
      this.adbServerError = error instanceof Error ? error.message : String(error);
    }
    this.emitState();
    return toSerializableDevices(this.devices);
  }
  /**
   * 切换当前选中设备（若切换了设备且原采集正在运行，自动停止旧会话）。
   */
  async selectDevice(serial) {
    const trimmed = serial.trim();
    if (!trimmed) {
      throw new Error("\u8BBE\u5907\u5E8F\u5217\u53F7\u4E0D\u80FD\u4E3A\u7A7A\u3002");
    }
    if (this.selectedSerial !== trimmed && this.activeSession) {
      await this.stopCapture();
    }
    this.selectedSerial = trimmed;
    this.captureError = "";
    this.emitState();
    return this.getStateSnapshot();
  }
  /**
   * 启动实时 Logcat 采集与轮转落盘会话。
   */
  async startCapture(overrideSerial) {
    if (overrideSerial?.trim()) {
      await this.selectDevice(overrideSerial.trim());
    }
    const serial = this.selectedSerial.trim();
    if (!serial) {
      throw new Error("\u8BF7\u5148\u5728\u5DE6\u4FA7\u8BBE\u5907\u5217\u8868\u9009\u62E9\u4E00\u53F0\u5728\u7EBF Android \u8BBE\u5907\u3002");
    }
    if (this.activeSession) {
      await this.stopCapture();
    }
    this.captureStatus = "connecting";
    this.captureError = "";
    this.activePids = [];
    this.emitState();
    await this.serverManager.ensureServerRunning();
    this.adbServerStatus = "online";
    this.adbServerError = "";
    const targetDevice = this.devices.find((d) => d.serial === serial);
    if (targetDevice && targetDevice.state !== "device") {
      this.captureStatus = "error";
      this.captureError = `\u8BBE\u5907 ${serial} \u5F53\u524D\u72B6\u6001\u4E3A ${targetDevice.state}\uFF0C\u8BF7\u5148\u5B8C\u6210\u6388\u6743\u6216\u91CD\u8FDE\u3002`;
      this.emitState();
      throw new Error(this.captureError);
    }
    let resumeCursor = this.resumeCursors.get(serial);
    if (!resumeCursor) {
      resumeCursor = createResumeCursor();
      this.resumeCursors.set(serial, resumeCursor);
    }
    let session;
    try {
      session = await this.serverManager.connectDevice({
        serial,
        transportId: targetDevice?.transportId
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.captureStatus = "error";
      this.captureError = message;
      this.emitState();
      throw error;
    }
    const writer = new RotatingFileWriter({
      dir: this.config.output.dir,
      filePattern: this.config.output.filePattern,
      serial: session.serial,
      maxFileSizeMB: this.config.output.maxFileSizeMB,
      maxFiles: this.config.output.maxFiles,
      flushIntervalMs: this.config.output.flushIntervalMs,
      onRotate: (newFilePath) => {
        this.activeLogFilePath = newFilePath;
        if (this.activeSession) {
          this.activeSession.sessionCtx.logFilePath = newFilePath;
        }
        this.emitState();
      }
    });
    const logFilePath = await writer.open();
    this.activeLogFilePath = logFilePath;
    const sessionCtx = {
      serial: session.serial,
      logFilePath,
      startedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    await this.adapterManager.notifySessionStart(sessionCtx);
    const pidTracker = new PidTracker(
      session.adb,
      this.filter.packageName,
      this.filter.pids,
      {
        pollIntervalMs: this.config.filter.pidPollIntervalMs,
        includeSubprocesses: this.filter.includeSubprocesses,
        exitedPidGraceMs: this.config.filter.exitedPidGraceMs
      }
    );
    await pidTracker.start();
    const collector = new LogcatStreamCollector({
      adb: session.adb,
      buffers: this.filter.buffers,
      minLevel: this.filter.minLevel,
      tags: this.filter.tags,
      getActivePids: () => pidTracker.getActivePids(),
      onRawEntry: (entry) => pidTracker.observeLogEntry(entry),
      resumeCursor,
      sinceNow: this.filter.sinceNow,
      onEntry: async (entry) => {
        const processed = await this.adapterManager.processEntry(entry, sessionCtx);
        if (!processed) {
          return;
        }
        const formatted = formatLogEntry(processed);
        await writer.writeLine(formatted);
        this.recordLogEntry(processed, formatted);
      }
    });
    const pidRefreshTimer = setInterval(() => {
      const currentSet = pidTracker.getActivePids();
      const next = currentSet ? [...currentSet].sort((a, b) => a - b) : [];
      if (next.join(",") !== this.activePids.join(",")) {
        this.activePids = next;
        this.emitState();
      }
    }, 1e3);
    pidRefreshTimer.unref();
    const active = {
      serial: session.serial,
      transportId: session.transport.transportId,
      collector,
      pidTracker,
      writer,
      transport: session.transport,
      sessionCtx,
      pidRefreshTimer,
      stopPromise: null
    };
    this.activeSession = active;
    this.captureStatus = "capturing";
    this.captureError = "";
    const initialPids = pidTracker.getActivePids();
    this.activePids = initialPids ? [...initialPids].sort((a, b) => a - b) : [];
    this.emitState();
    void collector.run().catch((error) => {
      if (this.activeSession === active) {
        this.captureError = error instanceof Error ? error.message : String(error);
      }
    }).finally(() => {
      if (this.activeSession === active) {
        const hadError = Boolean(this.captureError);
        void this.cleanupSession(active, hadError ? "error" : "idle");
      }
    });
    return this.getStateSnapshot();
  }
  /**
   * 停止当前采集会话并刷盘保存日志。
   */
  async stopCapture() {
    const current = this.activeSession;
    if (!current) {
      this.captureStatus = "idle";
      this.activePids = [];
      this.emitState();
      return this.getStateSnapshot();
    }
    await this.cleanupSession(current, "idle");
    return this.getStateSnapshot();
  }
  /**
   * 更新采集过滤条件；清除旧的断点续采游标避免跳过缓冲区日志。
   * 若 `restartIfRunning !== false`，自动平滑重启采集（或从停止/异常状态恢复启动）。
   */
  async updateFilter(patch, restartIfRunning = true) {
    this.filter = normalizeFilterPatch(this.filter, patch);
    const targetSerial = this.activeSession?.serial || this.selectedSerial.trim();
    if (targetSerial) {
      this.resumeCursors.delete(targetSerial);
    }
    this.emitState();
    if (restartIfRunning) {
      if (this.activeSession) {
        await this.startCapture(this.activeSession.serial);
      } else if (targetSerial && this.devices.some((d) => d.serial === targetSerial && d.state === "device")) {
        await this.startCapture(targetSerial);
      }
    }
    return this.getStateSnapshot();
  }
  /**
   * 在实时日志流与落盘文件中插入一条醒目的时间书签标记（Mark），便于复现问题前打点。
   */
  async insertBookmark(label = "") {
    const now = /* @__PURE__ */ new Date();
    const timestamp = formatLogTimestamp(now);
    const note = label.trim() || "\u624B\u52A8\u6807\u8BB0";
    const lineText = `${timestamp}     0     0 I LogcatapultMark: ===== ${note} =====`;
    const item = {
      id: ++this.logSeq,
      kind: "mark",
      timestamp,
      pid: 0,
      tid: 0,
      level: "I",
      tag: "LogcatapultMark",
      message: `===== ${note} =====`,
      raw: lineText
    };
    if (this.activeSession) {
      await this.activeSession.writer.writeLine(lineText);
    }
    this.pushLogItem(item);
    return item;
  }
  /**
   * 清空服务端环形缓存并通知所有前端清屏（不删除磁盘日志文件）。
   */
  clearLogsBuffer() {
    this.logRingBuffer = [];
    this.pendingSseLogs = [];
    this.events.emit("clear-logs");
  }
  /**
   * 无线调试操作（connect / disconnect / pair）。
   */
  async performWirelessAction(action, address, code) {
    await this.serverManager.ensureServerRunning();
    this.adbServerStatus = "online";
    this.adbServerError = "";
    let message = "";
    if (action === "connect") {
      await this.serverManager.wirelessConnect(address);
      message = `\u5DF2\u53D1\u8D77\u65E0\u7EBF\u8FDE\u63A5\uFF1A${address}`;
    } else if (action === "disconnect") {
      await this.serverManager.wirelessDisconnect(address);
      message = `\u5DF2\u65AD\u5F00\u65E0\u7EBF\u8BBE\u5907\uFF1A${address}`;
    } else {
      await this.serverManager.wirelessPair(address, code ?? "");
      message = `\u65E0\u7EBF\u914D\u5BF9\u6210\u529F\uFF1A${address}`;
    }
    const devices = await this.refreshDevices();
    return { message, devices };
  }
  /**
   * 获取当前选中设备硬件与系统详情。
   */
  async getSelectedDeviceDetails() {
    const serial = this.requireOnlineSerial();
    const device = this.devices.find((d) => d.serial === serial);
    return withDeviceSession(
      this.serverManager,
      serial,
      (adb) => getDeviceDetails(adb, device),
      device?.transportId
    );
  }
  /**
   * 读取当前选中设备已安装包名列表。
   */
  async getSelectedDevicePackages(thirdPartyOnly = true) {
    const serial = this.requireOnlineSerial();
    const device = this.devices.find((d) => d.serial === serial);
    return withDeviceSession(
      this.serverManager,
      serial,
      (adb) => listPackages(adb, thirdPartyOnly),
      device?.transportId
    );
  }
  /**
   * 执行应用快捷操作（启动 / 强停 / 清数据 / 应用详情页）。
   */
  async performPackageAction(packageName, action) {
    const serial = this.requireOnlineSerial();
    const device = this.devices.find((d) => d.serial === serial);
    const message = await withDeviceSession(
      this.serverManager,
      serial,
      (adb) => runPackageAction(adb, packageName, action),
      device?.transportId
    );
    return { message };
  }
  /**
   * 执行设备快捷控制操作（按键 / 文本 / DeepLink / TCP5555 / 清日志 / 重启）。
   */
  async performDeviceControl(action, value) {
    const serial = this.requireOnlineSerial();
    const device = this.devices.find((d) => d.serial === serial);
    const message = await withDeviceSession(
      this.serverManager,
      serial,
      (adb) => runDeviceControl(adb, action, value),
      device?.transportId
    );
    return { message };
  }
  /**
   * 实时截屏并落盘保存。
   */
  async takeScreenshot() {
    const serial = this.requireOnlineSerial();
    const device = this.devices.find((d) => d.serial === serial);
    return withDeviceSession(
      this.serverManager,
      serial,
      (adb) => captureScreenshot(adb, serial, this.config.output.dir),
      device?.transportId
    );
  }
  /**
   * 推送并覆盖安装 APK。
   */
  async installApk(fileName, apkBytes) {
    const serial = this.requireOnlineSerial();
    const device = this.devices.find((d) => d.serial === serial);
    const message = await withDeviceSession(
      this.serverManager,
      serial,
      (adb) => installApkBuffer(adb, fileName, apkBytes),
      device?.transportId
    );
    return { message };
  }
  /**
   * 一键获取崩溃日志（`logcat -b crash -d` + `dumpsys dropbox`）并保存报告。
   */
  async fetchCrashLogs(filterPackage) {
    const serial = this.requireOnlineSerial();
    const device = this.devices.find((d) => d.serial === serial);
    const pkg = filterPackage !== void 0 ? filterPackage : this.filter.packageName;
    const report = await withDeviceSession(
      this.serverManager,
      serial,
      (adb) => fetchCrashReport(adb, {
        serial,
        filterPackage: pkg,
        outputDir: this.config.output.dir
      }),
      device?.transportId
    );
    this.lastCrashReport = report;
    return report;
  }
  /**
   * 执行底部命令台指令（`shell` 或 `adb`）。
   */
  async runCommand(mode, command) {
    if (this.activeCommandAbort) {
      this.activeCommandAbort.abort();
      this.activeCommandAbort = null;
    }
    const controller = new AbortController();
    this.activeCommandAbort = controller;
    this.emitState();
    try {
      return await executeConsoleCommand({
        serverManager: this.serverManager,
        mode,
        command,
        selectedSerial: this.selectedSerial,
        signal: controller.signal
      });
    } finally {
      if (this.activeCommandAbort === controller) {
        this.activeCommandAbort = null;
        this.emitState();
      }
    }
  }
  /**
   * 终止当前正在执行的底部命令。
   */
  abortCommand() {
    if (!this.activeCommandAbort) {
      return false;
    }
    this.activeCommandAbort.abort();
    this.activeCommandAbort = null;
    this.emitState();
    return true;
  }
  requireOnlineSerial() {
    const serial = this.selectedSerial.trim();
    if (!serial) {
      throw new Error("\u8BF7\u5148\u9009\u62E9\u4E00\u53F0\u5728\u7EBF Android \u8BBE\u5907\u3002");
    }
    const found = this.devices.find((d) => d.serial === serial);
    if (found && found.state !== "device") {
      throw new Error(`\u8BBE\u5907 ${serial} \u5F53\u524D\u72B6\u6001\u4E3A ${found.state}\uFF0C\u65E0\u6CD5\u6267\u884C\u6B64\u64CD\u4F5C\u3002`);
    }
    return serial;
  }
  applyDeviceSnapshot(nextDevices) {
    this.devices = [...nextDevices];
    const online = this.devices.filter((d) => d.state === "device");
    if (!this.selectedSerial && online.length === 1) {
      this.selectedSerial = online[0].serial;
    }
    const active = this.activeSession;
    if (active) {
      const stillOnline = this.devices.some(
        (d) => d.serial === active.serial && d.transportId === active.transportId && d.state === "device"
      );
      if (!stillOnline) {
        this.captureError = `\u8BBE\u5907 ${active.serial} \u5DF2\u65AD\u5F00\u8FDE\u63A5`;
        void this.cleanupSession(active, "error");
      }
    }
  }
  async ensureDeviceWatcher() {
    if (this.deviceWatcher) {
      return;
    }
    this.deviceWatchAbort = new AbortController();
    this.deviceWatcher = await this.serverManager.watchDevices(
      (event) => {
        this.adbServerStatus = "online";
        this.adbServerError = "";
        this.applyDeviceSnapshot(event.devices);
        this.emitState();
      },
      {
        enrich: true,
        signal: this.deviceWatchAbort.signal
      }
    );
  }
  async stopDeviceWatcher() {
    if (this.deviceWatchAbort) {
      this.deviceWatchAbort.abort();
      this.deviceWatchAbort = null;
    }
    if (this.deviceWatcher) {
      const watcher = this.deviceWatcher;
      this.deviceWatcher = null;
      await watcher.stop().catch(() => {
      });
    }
  }
  async cleanupSession(session, nextStatus) {
    if (session.stopPromise) {
      return session.stopPromise;
    }
    session.stopPromise = (async () => {
      clearInterval(session.pidRefreshTimer);
      if (this.activeSession === session) {
        this.activeSession = null;
      }
      session.pidTracker.stop();
      await session.collector.stop();
      await session.transport.close().catch(() => {
      });
      await session.writer.close().catch(() => {
      });
      await this.adapterManager.notifySessionEnd(session.sessionCtx);
      if (!this.activeSession) {
        this.captureStatus = nextStatus;
        this.activePids = [];
        this.emitState();
      }
    })();
    return session.stopPromise;
  }
  recordLogEntry(entry, formatted) {
    this.totalCapturedLines++;
    const item = {
      id: ++this.logSeq,
      kind: "log",
      timestamp: entry.timestamp,
      pid: entry.pid,
      tid: entry.tid,
      level: entry.level,
      tag: entry.tag,
      message: entry.message,
      raw: formatted,
      ...entry.meta && Object.keys(entry.meta).length > 0 ? { meta: entry.meta } : {}
    };
    this.pushLogItem(item);
  }
  pushLogItem(item) {
    this.logRingBuffer.push(item);
    if (this.logRingBuffer.length > MAX_RING_BUFFER_ENTRIES) {
      this.logRingBuffer.splice(0, this.logRingBuffer.length - MAX_RING_BUFFER_ENTRIES);
    }
    if (this.pendingSseLogs.length < 1500) {
      this.pendingSseLogs.push(item);
    }
  }
  ensureSseFlushTimer() {
    if (this.sseFlushTimer) {
      return;
    }
    this.sseFlushTimer = setInterval(() => {
      this.flushSseLogs();
      this.flushSseV8Events();
    }, LOG_FLUSH_BATCH_MS);
    this.sseFlushTimer.unref();
  }
  detachV8Session(session) {
    if (this.activeV8Session === session) {
      if (this.activeV8Listeners) {
        session.off("state", this.activeV8Listeners.onState);
        session.off("event", this.activeV8Listeners.onEvent);
        this.activeV8Listeners = null;
      }
      this.activeV8Session = null;
    }
  }
  applyV8Snapshot(snapshot) {
    this.v8Snapshot = {
      ...snapshot,
      whitelistHits: { ...snapshot.whitelistHits },
      options: {
        ...snapshot.options,
        ...snapshot.options.httpWhitelist ? { httpWhitelist: [...snapshot.options.httpWhitelist] } : {}
      }
    };
    if (snapshot.outFilePath) {
      this.v8LastOutFilePath = snapshot.outFilePath;
    }
    this.events.emit("v8_state", this.getV8Snapshot());
  }
  pushV8Event(item) {
    if (this.v8SeenSeqs.has(item.hostSeq)) {
      return;
    }
    this.v8SeenSeqs.add(item.hostSeq);
    this.v8RingBuffer.push(item);
    if (this.v8RingBuffer.length > MAX_V8_RING_BUFFER_ENTRIES) {
      const dropped = this.v8RingBuffer.splice(
        0,
        this.v8RingBuffer.length - MAX_V8_RING_BUFFER_ENTRIES
      );
      for (const old of dropped) {
        this.v8SeenSeqs.delete(old.hostSeq);
      }
    }
    if (this.pendingSseV8Events.length < 1500) {
      this.pendingSseV8Events.push(item);
    }
  }
  flushSseV8Events() {
    if (this.pendingSseV8Events.length === 0) {
      return;
    }
    const batch = this.pendingSseV8Events;
    this.pendingSseV8Events = [];
    this.events.emit("v8_events", batch);
  }
  flushSseLogs() {
    if (this.pendingSseLogs.length === 0) {
      return;
    }
    const batch = this.pendingSseLogs;
    this.pendingSseLogs = [];
    this.events.emit("logs", batch);
  }
  emitState() {
    this.events.emit("state", this.getStateSnapshot());
  }
};

// src/panel/web-server.ts
import { createReadStream, existsSync as existsSync6, statSync as statSync2 } from "node:fs";
import http from "node:http";
import path8 from "node:path";

// src/panel/assets.ts
import { readFileSync as readFileSync2 } from "node:fs";
function getPanelHtml() {
  if (true) {
    return '<!doctype html>\n<html lang="zh-CN">\n  <head>\n    <meta charset="utf-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1" />\n    <title>Logcatapult \u63A7\u5236\u53F0 \u2014 Android Logcat \u4E0E ADB \u5DE5\u4F5C\u53F0</title>\n    <meta\n      name="description"\n      content="Logcatapult \u672C\u5730 Web \u53EF\u89C6\u5316\u63A7\u5236\u53F0\uFF1A\u5B9E\u65F6\u8BBE\u5907\u53D1\u73B0\u3001\u6D41\u5F0F Logcat \u8FC7\u6EE4\u91C7\u96C6\u3001\u4E00\u952E\u83B7\u53D6\u5D29\u6E83\u65E5\u5FD7\u3001\u5E38\u7528 ADB \u5DE5\u5177\u7BB1\u4E0E\u5E95\u90E8\u547D\u4EE4\u6267\u884C\u53F0\u3002"\n    />\n    <link rel="stylesheet" href="/assets/styles.css" />\n  </head>\n  <body>\n    <div class="app-shell">\n      <!-- \u9876\u90E8\u5168\u5C40\u63A7\u5236\u680F -->\n      <header class="topbar" id="topbar">\n        <div class="topbar-left">\n          <button\n            id="btn-toggle-sidebar"\n            class="btn btn-icon btn-ghost"\n            type="button"\n            title="\u5C55\u5F00/\u6536\u8D77\u8BBE\u5907\u4E0E ADB \u8FB9\u680F"\n            aria-label="\u5C55\u5F00\u6216\u6536\u8D77\u4FA7\u8FB9\u680F"\n          >\n            \u2630\n          </button>\n          <span class="brand-mark" aria-hidden="true">LC</span>\n          <h1 class="brand-title">Logcatapult</h1>\n          <span class="brand-version" id="app-version">v0.1.0</span>\n          <span class="status-badge offline" id="adb-status-badge">ADB \u672A\u5C31\u7EEA</span>\n          <span class="status-badge" id="capture-status-badge">\u5F85\u673A</span>\n        </div>\n\n        <div class="topbar-center">\n          <div class="active-device-pill" id="active-device-pill">\n            <strong>\u672A\u9009\u62E9\u8BBE\u5907</strong>\n            <span class="mono">\u8BF7\u5728\u5DE6\u4FA7\u8BBE\u5907\u5217\u8868\u8FDE\u63A5 Android \u8BBE\u5907</span>\n          </div>\n        </div>\n\n        <div class="topbar-right">\n          <div class="zoom-group" role="group" aria-label="\u754C\u9762\u663E\u793A\u6BD4\u4F8B">\n            <button id="btn-zoom-out" class="zoom-btn" type="button" title="\u7F29\u5C0F\u754C\u9762\u6BD4\u4F8B">A-</button>\n            <button id="btn-zoom-reset" class="zoom-value" type="button" title="\u70B9\u51FB\u6062\u590D 100% \u6807\u51C6\u5927\u5C0F">100%</button>\n            <button id="btn-zoom-in" class="zoom-btn" type="button" title="\u653E\u5927\u754C\u9762\u6BD4\u4F8B">A+</button>\n          </div>\n          <button\n            id="btn-wireless-modal"\n            class="btn"\n            type="button"\n            title="\u65E0\u7EBF\u8C03\u8BD5\u8FDE\u63A5\u6216\u914D\u5BF9"\n          >\n            \u65E0\u7EBF\u8FDE\u63A5\n          </button>\n          <button\n            id="btn-screenshot"\n            class="btn"\n            type="button"\n            title="\u6293\u53D6\u5F53\u524D\u8BBE\u5907\u5C4F\u5E55\u622A\u56FE"\n          >\n            \u622A\u5C4F\n          </button>\n          <button\n            id="btn-install-apk-modal"\n            class="btn"\n            type="button"\n            title="\u4E0A\u4F20\u5E76\u8986\u76D6\u5B89\u88C5 APK \u6587\u4EF6"\n          >\n            \u5B89\u88C5 APK\n          </button>\n          <button\n            id="btn-fetch-crash"\n            class="btn btn-crash"\n            type="button"\n            title="\u4E00\u952E\u91C7\u96C6 logcat crash \u4E0E DropBox \u4E2D\u7684 Java / Native \u5D29\u6E83\u53CA ANR \u65E5\u5FD7"\n          >\n            \u83B7\u53D6\u5D29\u6E83\u65E5\u5FD7\n          </button>\n          <button\n            id="btn-capture-toggle"\n            class="btn btn-primary"\n            type="button"\n          >\n            \u5F00\u59CB\u91C7\u96C6\n          </button>\n        </div>\n      </header>\n\n      <!-- \u4E2D\u90E8\u5DE5\u4F5C\u533A -->\n      <main class="workspace">\n        <div class="workspace-backdrop hidden" id="workspace-backdrop" aria-hidden="true"></div>\n        <!-- \u5DE6\u4FA7\u8BBE\u5907\u4E0E ADB \u5DE5\u5177\u8FB9\u680F -->\n        <aside class="sidebar" id="sidebar" aria-label="\u8BBE\u5907\u7BA1\u7406\u4E0E ADB \u5DE5\u5177\u7BB1">\n          <section class="panel-section">\n            <div class="section-header">\n              <h2 class="section-title">\u8BBE\u5907\u5217\u8868</h2>\n              <button id="btn-refresh-devices" class="btn btn-sm" type="button">\n                \u5237\u65B0\n              </button>\n            </div>\n            <div class="device-list" id="device-list">\n              <div class="empty-hint">\u6B63\u5728\u626B\u63CF\u5DF2\u8FDE\u63A5\u7684 Android \u8BBE\u5907...</div>\n            </div>\n          </section>\n\n          <section class="panel-section">\n            <div class="section-header">\n              <h2 class="section-title">\u8BBE\u5907\u6982\u51B5</h2>\n              <button id="btn-refresh-details" class="btn btn-sm" type="button">\n                \u8BFB\u53D6\n              </button>\n            </div>\n            <div class="info-grid" id="device-info-grid">\n              <div class="info-cell">\n                <div class="info-label">\u7535\u91CF</div>\n                <div class="info-value" id="info-battery">-</div>\n              </div>\n              <div class="info-cell">\n                <div class="info-label">\u5C4F\u5E55</div>\n                <div class="info-value" id="info-screen">-</div>\n              </div>\n              <div class="info-cell">\n                <div class="info-label">WLAN IP</div>\n                <div class="info-value" id="info-ip">-</div>\n              </div>\n              <div class="info-cell">\n                <div class="info-label">/data \u5B58\u50A8</div>\n                <div class="info-value" id="info-storage">-</div>\n              </div>\n              <div class="info-cell" style="grid-column: span 2;">\n                <div class="info-label">\u8FD0\u884C\u65F6\u957F / ABI</div>\n                <div class="info-value" id="info-uptime">-</div>\n              </div>\n            </div>\n          </section>\n\n          <section class="panel-section">\n            <div class="section-header">\n              <h2 class="section-title">\u5E94\u7528\u7BA1\u7406</h2>\n              <button id="btn-load-packages" class="btn btn-sm" type="button">\n                \u8BFB\u53D6\u5305\u540D\n              </button>\n            </div>\n            <div class="control-row">\n              <input\n                id="pkg-action-input"\n                class="input"\n                type="text"\n                list="device-packages-datalist"\n                placeholder="\u8F93\u5165\u6216\u9009\u62E9\u5E94\u7528\u5305\u540D"\n              />\n              <datalist id="device-packages-datalist"></datalist>\n              <button\n                id="btn-use-pkg-filter"\n                class="btn btn-sm"\n                type="button"\n                title="\u586B\u5165\u9876\u90E8 Logcat \u5305\u540D\u8FC7\u6EE4\u6846"\n              >\n                \u8FC7\u6EE4\n              </button>\n            </div>\n            <div class="btn-grid-2">\n              <button id="btn-pkg-start" class="btn btn-sm" type="button">\u542F\u52A8\u5E94\u7528</button>\n              <button id="btn-pkg-stop" class="btn btn-sm" type="button">\u5F3A\u884C\u505C\u6B62</button>\n              <button id="btn-pkg-clear" class="btn btn-sm" type="button">\u6E05\u9664\u6570\u636E</button>\n              <button id="btn-pkg-info" class="btn btn-sm" type="button">\u5E94\u7528\u8BE6\u60C5</button>\n            </div>\n          </section>\n\n          <section class="panel-section">\n            <h2 class="section-title">\u9065\u63A7\u4E0E\u6CE8\u5165</h2>\n            <div class="btn-grid-3">\n              <button id="btn-key-back" class="btn btn-sm" type="button" data-key="BACK">\u8FD4\u56DE</button>\n              <button id="btn-key-home" class="btn btn-sm" type="button" data-key="HOME">\u684C\u9762</button>\n              <button id="btn-key-recent" class="btn btn-sm" type="button" data-key="APP_SWITCH">\u6700\u8FD1\u4EFB\u52A1</button>\n              <button id="btn-key-power" class="btn btn-sm" type="button" data-key="POWER">\u7535\u6E90\u952E</button>\n              <button id="btn-key-voldown" class="btn btn-sm" type="button" data-key="VOLUME_DOWN">\u97F3\u91CF -</button>\n              <button id="btn-key-volup" class="btn btn-sm" type="button" data-key="VOLUME_UP">\u97F3\u91CF +</button>\n            </div>\n            <div class="control-row">\n              <input\n                id="input-inject-text"\n                class="input"\n                type="text"\n                placeholder="\u5411\u8BBE\u5907\u8F93\u5165\u6846\u53D1\u9001\u6587\u672C"\n              />\n              <button id="btn-inject-text" class="btn btn-sm" type="button">\u8F93\u5165</button>\n            </div>\n            <div class="control-row">\n              <input\n                id="input-deeplink"\n                class="input"\n                type="text"\n                placeholder="DeepLink / URL (https://...)"\n              />\n              <button id="btn-open-deeplink" class="btn btn-sm" type="button">\u6253\u5F00</button>\n            </div>\n          </section>\n\n          <section class="panel-section">\n            <h2 class="section-title">\u8BBE\u5907\u7EF4\u62A4</h2>\n            <div class="btn-grid-2">\n              <button id="btn-clear-device-logcat" class="btn btn-sm" type="button">\u6E05\u7A7A\u8BBE\u5907\u65E5\u5FD7</button>\n              <button id="btn-enable-tcpip" class="btn btn-sm" type="button">\u5F00\u542F TCP 5555</button>\n              <button id="btn-reboot" class="btn btn-sm" type="button">\u91CD\u542F\u8BBE\u5907</button>\n              <button id="btn-reboot-recovery" class="btn btn-sm" type="button">\u91CD\u542F Recovery</button>\n            </div>\n          </section>\n        </aside>\n        <div class="sidebar-resize-handle" id="sidebar-resize-handle" title="\u62D6\u62FD\u8C03\u6574\u5DE6\u4FA7\u5DE5\u5177\u680F\u5BBD\u5EA6"></div>\n\n        <!-- \u4E2D\u592E\u53CC\u89C6\u56FE\u5DE5\u4F5C\u533A\uFF08Logcat / V8 \u534F\u8BAE\u6293\u5305\uFF09 -->\n        <div class="center-workspace">\n          <nav class="workspace-tabs" role="tablist" aria-label="\u5DE5\u4F5C\u533A\u89C6\u56FE\u5207\u6362">\n            <button\n              id="tab-logcat"\n              class="workspace-tab active"\n              type="button"\n              role="tab"\n              aria-selected="true"\n              aria-controls="panel-logcat"\n            >\n              <span>Logcat \u5B9E\u65F6\u6D41</span>\n            </button>\n            <button\n              id="tab-v8"\n              class="workspace-tab"\n              type="button"\n              role="tab"\n              aria-selected="false"\n              aria-controls="panel-v8"\n            >\n              <span>V8 \u534F\u8BAE\u6293\u5305</span>\n              <span class="tab-status-dot idle" id="v8-tab-dot" aria-hidden="true"></span>\n            </button>\n          </nav>\n\n          <div class="workspace-tab-panels">\n            <!-- \u4E2D\u592E Logcat \u5B9E\u65F6\u6D41\u5DE5\u4F5C\u533A -->\n            <section class="logcat-pane" id="panel-logcat" role="tabpanel" aria-labelledby="tab-logcat" aria-label="\u5B9E\u65F6 Logcat \u65E5\u5FD7\u5DE5\u4F5C\u533A">\n          <div class="filter-toolbar">\n            <div class="filter-row">\n              <label class="field-inline" for="filter-package">\n                <span>\u5305\u540D</span>\n                <input\n                  id="filter-package"\n                  class="input filter-input-pkg"\n                  type="text"\n                  placeholder="\u7559\u7A7A\u91C7\u96C6\u6574\u673A"\n                />\n              </label>\n              <label class="check-chip" for="filter-subproc">\n                <input id="filter-subproc" type="checkbox" checked />\n                <span>\u542B\u5B50\u8FDB\u7A0B</span>\n              </label>\n              <label class="check-chip" for="filter-since-now">\n                <input id="filter-since-now" type="checkbox" />\n                <span>\u4EC5\u65B0\u65E5\u5FD7</span>\n              </label>\n              <label class="field-inline" for="filter-tags">\n                <span>Tag</span>\n                <input\n                  id="filter-tags"\n                  class="input filter-input-tag"\n                  type="text"\n                  placeholder="\u9017\u53F7\u5206\u9694"\n                />\n              </label>\n              <div class="level-group" id="level-group" role="group" aria-label="\u6700\u4F4E\u65E5\u5FD7\u7EA7\u522B">\n                <button type="button" class="level-btn active" data-level="V" id="lvl-btn-V">V</button>\n                <button type="button" class="level-btn" data-level="D" id="lvl-btn-D">D</button>\n                <button type="button" class="level-btn" data-level="I" id="lvl-btn-I">I</button>\n                <button type="button" class="level-btn" data-level="W" id="lvl-btn-W">W</button>\n                <button type="button" class="level-btn" data-level="E" id="lvl-btn-E">E</button>\n                <button type="button" class="level-btn" data-level="F" id="lvl-btn-F">F</button>\n              </div>\n              <label class="check-chip" for="buf-main">\n                <input id="buf-main" type="checkbox" value="main" checked />\n                <span>main</span>\n              </label>\n              <label class="check-chip" for="buf-crash">\n                <input id="buf-crash" type="checkbox" value="crash" checked />\n                <span>crash</span>\n              </label>\n              <label class="check-chip" for="buf-system">\n                <input id="buf-system" type="checkbox" value="system" />\n                <span>system</span>\n              </label>\n              <label class="check-chip" for="buf-events">\n                <input id="buf-events" type="checkbox" value="events" />\n                <span>events</span>\n              </label>\n              <button id="btn-apply-filter" class="btn btn-sm btn-primary" type="button">\n                \u5E94\u7528\u91C7\u96C6\u6761\u4EF6\n              </button>\n            </div>\n\n            <div class="filter-row">\n              <input\n                id="search-keyword"\n                class="input filter-input-search"\n                type="text"\n                placeholder="\u5B9E\u65F6\u7B5B\u9009\u5173\u952E\u5B57 / \u6B63\u5219..."\n              />\n              <label class="check-chip" for="search-regex">\n                <input id="search-regex" type="checkbox" />\n                <span>\u6B63\u5219</span>\n              </label>\n              <input\n                id="search-exclude"\n                class="input filter-input-exclude"\n                type="text"\n                placeholder="\u6392\u9664\u8BCD (a,b)"\n              />\n              <button id="btn-toggle-pause" class="btn btn-sm" type="button">\u6682\u505C\u6EDA\u52A8</button>\n              <button id="btn-insert-mark" class="btn btn-sm" type="button">\u63D2\u5165\u6807\u8BB0</button>\n              <button id="btn-clear-logs" class="btn btn-sm" type="button">\u6E05\u5C4F</button>\n              <button id="btn-export-view" class="btn btn-sm" type="button">\u5BFC\u51FA\u5F53\u524D</button>\n              <button id="btn-download-logfile" class="btn btn-sm" type="button">\u4E0B\u8F7D\u843D\u76D8\u6587\u4EF6</button>\n              <div class="log-stats" id="log-stats">\n                <span id="stat-pids">PID: -</span>\n                <span id="stat-lines">0 / 0 \u884C</span>\n              </div>\n            </div>\n          </div>\n\n          <div class="log-viewport" id="log-viewport">\n            <table class="log-table" id="log-table">\n              <thead>\n                <tr>\n                  <th class="col-time">\u65F6\u95F4</th>\n                  <th class="col-pid">PID / TID</th>\n                  <th class="col-lvl">\u7EA7</th>\n                  <th class="col-tag">Tag</th>\n                  <th class="col-msg">\u65E5\u5FD7\u5185\u5BB9</th>\n                </tr>\n              </thead>\n              <tbody id="log-tbody"></tbody>\n            </table>\n            <div class="log-empty-state" id="log-empty-state">\n              <p id="log-empty-text">\n                \u8FDE\u63A5 Android \u8BBE\u5907\u540E\u70B9\u51FB\u300C\u5F00\u59CB\u91C7\u96C6\u300D\uFF0C\u5373\u53EF\u5B9E\u65F6\u6D41\u5F0F\u67E5\u770B\u5E76\u843D\u76D8\u65E5\u5FD7\uFF1B\u4E5F\u53EF\u76F4\u63A5\u70B9\u51FB\u53F3\u4E0A\u89D2\u300C\u83B7\u53D6\u5D29\u6E83\u65E5\u5FD7\u300D\u6216\u5728\u5E95\u90E8\u547D\u4EE4\u6267\u884C\u53F0\u8FD0\u884C ADB / Shell \u6307\u4EE4\u3002\n              </p>\n            </div>\n          </div>\n\n              <button\n                id="btn-jump-latest"\n                class="btn btn-sm btn-primary jump-latest-btn hidden"\n                type="button"\n              >\n                \u8DF3\u81F3\u6700\u65B0\n              </button>\n            </section>\n\n            <!-- \u4E2D\u592E V8 \u534F\u8BAE\u6293\u5305\u5DE5\u4F5C\u533A -->\n            <section class="v8-pane hidden" id="panel-v8" role="tabpanel" aria-labelledby="tab-v8" aria-label="V8 \u534F\u8BAE\u6293\u5305\u5DE5\u4F5C\u533A">\n              <!-- 1. \u63A7\u5236\u5DE5\u5177\u680F -->\n              <div class="v8-toolbar">\n                <div class="filter-row">\n                  <span class="status-badge" id="v8-status-badge">\u5F85\u673A</span>\n                  <label class="field-inline" for="v8-remote-port">\n                    <span>V8 \u7AEF\u53E3</span>\n                    <input\n                      id="v8-remote-port"\n                      class="input v8-input-port"\n                      type="number"\n                      min="1"\n                      max="65535"\n                      value="5959"\n                    />\n                  </label>\n                  <label class="field-inline" for="v8-package-name">\n                    <span>\u5305\u540D</span>\n                    <input\n                      id="v8-package-name"\n                      class="input filter-input-pkg"\n                      type="text"\n                      placeholder="\u51B7\u542F\u52A8\u76EE\u6807\u5305\u540D"\n                    />\n                  </label>\n                  <button\n                    id="btn-v8-sync-pkg"\n                    class="btn btn-sm"\n                    type="button"\n                    title="\u4ECE\u5DE6\u4FA7\u5E94\u7528\u7BA1\u7406\u6216 Logcat \u5305\u540D\u8FC7\u6EE4\u6846\u590D\u5236\u5305\u540D"\n                  >\n                    \u540C\u6B65\u5305\u540D\n                  </button>\n                  <label class="check-chip" for="v8-cold-start">\n                    <input id="v8-cold-start" type="checkbox" />\n                    <span>\u5F3A\u6740\u51B7\u542F\u52A8</span>\n                  </label>\n                  <label class="field-inline" for="v8-ws-framing">\n                    <span>\u62C6\u5305</span>\n                    <select id="v8-ws-framing" class="select v8-select-framing">\n                      <option value="auto" selected>auto \u81EA\u52A8</option>\n                      <option value="hbb">hbb &lt;HBB</option>\n                      <option value="iii">iii &lt;iii</option>\n                      <option value="off">off \u5173\u95ED</option>\n                    </select>\n                  </label>\n                  <label\n                    class="field-inline"\n                    for="v8-connect-mode"\n                    title="\u81EA\u52A8\u6A21\u5F0F\u4F1A\u5148\u67E5 /json\uFF0C\u65E0\u54CD\u5E94\u65F6\u81EA\u52A8\u56DE\u9000\u76F4\u8FDE WS \u5E76\u5206\u5757\u6CE8\u5165\uFF1BLayaBox \u5F15\u64CE\u53EF\u76F4\u63A5\u9009\u300CLayaBox \u76F4\u8FDE\u300D\u8DF3\u8FC7\u7B49\u5F85"\n                  >\n                    <span>\u8FDE\u63A5\u6A21\u5F0F</span>\n                    <select id="v8-connect-mode" class="select v8-select-mode">\n                      <option value="auto" selected>\u81EA\u52A8\uFF08\u6807\u51C6 /json + LayaBox\uFF09</option>\n                      <option value="direct-ws">LayaBox \u76F4\u8FDE WS\uFF08\u8DF3\u8FC7 /json\xB7\u5206\u5757\u6CE8\u5165\uFF09</option>\n                      <option value="cdp-json">\u6807\u51C6 CDP\uFF08\u4EC5 /json \u53D1\u73B0\uFF09</option>\n                    </select>\n                  </label>\n                  <button id="btn-v8-toggle" class="btn btn-sm btn-primary" type="button">\n                    \u5F00\u59CB V8 \u6293\u5305\n                  </button>\n                  <button id="btn-v8-download" class="btn btn-sm" type="button">\n                    \u4E0B\u8F7D raw_events.jsonl\n                  </button>\n                  <button id="btn-v8-clear" class="btn btn-sm" type="button">\n                    \u6E05\u5C4F\n                  </button>\n                </div>\n\n                <div class="filter-row">\n                  <label class="field-inline v8-whitelist-field" for="v8-whitelist">\n                    <span>\u767D\u540D\u5355</span>\n                    <input\n                      id="v8-whitelist"\n                      class="input v8-input-whitelist"\n                      type="text"\n                      value="packageVersion,servList,roleServList,serverInfo,notice,spVersion,decrpytKey"\n                      placeholder="\u9017\u53F7\u5206\u9694\uFF0C\u547D\u4E2D URL \u4E0D\u622A\u65AD"\n                    />\n                  </label>\n                </div>\n\n                <!-- 2. \u9636\u6BB5\u4E66\u7B7E\u680F -->\n                <div class="filter-row v8-mark-bar">\n                  <span class="v8-bar-label">\u9636\u6BB5\u4E66\u7B7E</span>\n                  <button class="chip-btn v8-quick-mark" type="button" data-v8-mark="\u51B7\u542F\u52A8">\u51B7\u542F\u52A8</button>\n                  <button class="chip-btn v8-quick-mark" type="button" data-v8-mark="\u767B\u5F55\u9274\u6743">\u767B\u5F55\u9274\u6743</button>\n                  <button class="chip-btn v8-quick-mark" type="button" data-v8-mark="\u521B\u89D2/\u8F7D\u89D2">\u521B\u89D2/\u8F7D\u89D2</button>\n                  <button class="chip-btn v8-quick-mark" type="button" data-v8-mark="\u8FDB\u4E3B\u57CE">\u8FDB\u4E3B\u57CE</button>\n                  <input\n                    id="v8-mark-input"\n                    class="input v8-input-mark"\n                    type="text"\n                    placeholder="\u81EA\u5B9A\u4E49\u4E66\u7B7E\u6807\u7B7E..."\n                  />\n                  <button id="btn-v8-mark" class="btn btn-sm" type="button">\u6253\u6807</button>\n                  <label class="check-chip" for="v8-sync-logcat">\n                    <input id="v8-sync-logcat" type="checkbox" checked />\n                    <span>\u540C\u6B65 Logcat \u4E66\u7B7E</span>\n                  </label>\n                </div>\n\n                <!-- 3. \u5B9E\u65F6\u72B6\u6001\u4E0E\u767D\u540D\u5355\u547D\u4E2D\u680F -->\n                <div class="v8-status-strip">\n                  <div class="v8-metrics">\n                    <span class="v8-metric" id="v8-stat-local-port">\u672C\u5730\u7AEF\u53E3: -</span>\n                    <span class="v8-metric" id="v8-stat-epoch">epoch: 0</span>\n                    <span class="v8-metric" id="v8-stat-http">HTTP: 0 req / 0 res</span>\n                    <span class="v8-metric" id="v8-stat-ws">WS: 0 \u6D3B\u8DC3 / 0 \u5E27</span>\n                    <span class="v8-metric" id="v8-stat-total">\u603B\u4E8B\u4EF6: 0</span>\n                    <span class="v8-metric v8-half-badge" id="v8-stat-half-packet">\u534A\u5305\u544A\u8B66: 0</span>\n                  </div>\n                  <div class="v8-whitelist-pills" id="v8-whitelist-pills" aria-label="HTTP \u767D\u540D\u5355\u547D\u4E2D\u72B6\u6001"></div>\n                </div>\n\n                <div class="v8-error-banner hidden" id="v8-error-banner" role="alert"></div>\n\n                <!-- 4a. \u4E8B\u4EF6\u6D41\u7B5B\u9009\u680F -->\n                <div class="filter-row v8-filter-bar">\n                  <div class="level-group v8-kind-group" id="v8-kind-group" role="group" aria-label="\u4E8B\u4EF6\u7C7B\u578B\u8FC7\u6EE4">\n                    <button type="button" class="v8-kind-btn active" data-kind="all">\u5168\u90E8</button>\n                    <button type="button" class="v8-kind-btn" data-kind="http">HTTP</button>\n                    <button type="button" class="v8-kind-btn" data-kind="ws">WS</button>\n                    <button type="button" class="v8-kind-btn" data-kind="lifecycle">\u751F\u547D\u5468\u671F</button>\n                    <button type="button" class="v8-kind-btn" data-kind="mark">\u9636\u6BB5\u4E66\u7B7E</button>\n                    <button type="button" class="v8-kind-btn" data-kind="error">\u5F02\u5E38</button>\n                  </div>\n                  <label class="check-chip" for="v8-hide-get" title="\u5728\u5217\u8868\u4E2D\u9690\u85CF\u6240\u6709 GET \u8BF7\u6C42\u4E0E\u54CD\u5E94\uFF08\u4E0D\u5F71\u54CD\u539F\u59CB raw_events.jsonl \u843D\u76D8\uFF09">\n                    <input id="v8-hide-get" type="checkbox" />\n                    <span>\u5C4F\u853D GET</span>\n                  </label>\n                  <label class="check-chip" for="v8-hide-post" title="\u5728\u5217\u8868\u4E2D\u9690\u85CF\u6240\u6709 POST \u8BF7\u6C42\u4E0E\u54CD\u5E94\uFF08\u4E0D\u5F71\u54CD\u539F\u59CB raw_events.jsonl \u843D\u76D8\uFF09">\n                    <input id="v8-hide-post" type="checkbox" />\n                    <span>\u5C4F\u853D POST</span>\n                  </label>\n                  <input\n                    id="v8-filter-conn"\n                    class="input v8-input-conn"\n                    type="text"\n                    placeholder="\u8FC7\u6EE4 connId (\u5982 ws_1)"\n                  />\n                  <input\n                    id="v8-filter-keyword"\n                    class="input filter-input-search"\n                    type="text"\n                    placeholder="\u641C\u7D22 URL / \u6807\u9898 / \u9884\u89C8..."\n                  />\n                  <button id="btn-v8-pause" class="btn btn-sm" type="button">\u6682\u505C\u6EDA\u52A8</button>\n                  <div class="log-stats">\n                    <span id="v8-stat-filtered">0 / 0 \u6761</span>\n                  </div>\n                </div>\n              </div>\n\n              <!-- 4b. \u4E8B\u4EF6\u6D41\u8868\u683C -->\n              <div class="log-viewport v8-viewport" id="v8-viewport">\n                <table class="log-table v8-table" id="v8-table">\n                  <thead>\n                    <tr>\n                      <th class="v8-col-seq">hostSeq</th>\n                      <th class="v8-col-time">\u65F6\u95F4</th>\n                      <th class="v8-col-kind">\u7C7B\u578B</th>\n                      <th class="v8-col-target">\u76EE\u6807 / URL / connId</th>\n                      <th class="v8-col-summary">\u72B6\u6001 / \u65B9\u5411 / \u5927\u5C0F / \u62C6\u5305</th>\n                      <th class="v8-col-preview">\u9884\u89C8</th>\n                    </tr>\n                  </thead>\n                  <tbody id="v8-tbody"></tbody>\n                </table>\n                <div class="log-empty-state" id="v8-empty-state">\n                  <p id="v8-empty-text">\n                    \u5728\u5DE6\u4FA7\u9009\u62E9\u4E00\u53F0\u5728\u7EBF Android \u8BBE\u5907\uFF0C\u786E\u8BA4 V8 Inspector \u7AEF\u53E3\uFF08\u9ED8\u8BA4 5959\uFF09\u540E\u70B9\u51FB\u300C\u5F00\u59CB V8 \u6293\u5305\u300D\u3002\u53EF\u52FE\u9009\u300C\u5F3A\u6740\u51B7\u542F\u52A8\u300D\u914D\u5408\u5305\u540D\u5148\u5EFA\u7ACB\u7AEF\u53E3\u8F6C\u53D1\u518D\u62C9\u8D77\u5E94\u7528\u3002\n                  </p>\n                </div>\n              </div>\n            </section>\n          </div>\n        </div>\n\n        <!-- \u53F3\u4FA7\u65E5\u5FD7\u884C\u8BE6\u60C5\u62BD\u5C49 -->\n        <aside class="detail-drawer hidden" id="detail-drawer" aria-label="\u65E5\u5FD7\u884C\u8BE6\u60C5">\n          <div class="detail-header">\n            <strong class="detail-title">\u65E5\u5FD7\u8BE6\u60C5</strong>\n            <button id="btn-close-detail" class="btn btn-sm btn-ghost" type="button">\u5173\u95ED</button>\n          </div>\n          <div class="detail-body">\n            <div class="btn-grid-2">\n              <button id="btn-detail-copy" class="btn btn-sm" type="button">\u590D\u5236\u6574\u884C</button>\n              <button id="btn-detail-filter-tag" class="btn btn-sm" type="button">\u53EA\u770B\u6B64 Tag</button>\n            </div>\n            <div class="info-cell">\n              <div class="info-label">\u65F6\u95F4 / \u7EA7\u522B / \u8FDB\u7A0B\u7EBF\u7A0B</div>\n              <div class="info-value" id="detail-meta-line">-</div>\n            </div>\n            <div>\n              <div class="info-label" style="margin-bottom: 4px;">\u539F\u59CB\u6587\u672C</div>\n              <pre class="detail-pre" id="detail-raw"></pre>\n            </div>\n            <div id="detail-plugin-meta-wrap" class="hidden">\n              <div class="info-label" style="margin-bottom: 4px;">\u89E3\u6790\u63D2\u4EF6 Meta</div>\n              <pre class="detail-pre" id="detail-plugin-meta"></pre>\n            </div>\n          </div>\n        </aside>\n        <!-- \u53F3\u4FA7 V8 \u4E8B\u4EF6\u8BE6\u60C5\u62BD\u5C49 -->\n        <aside class="detail-drawer hidden" id="v8-detail-drawer" aria-label="V8 \u4E8B\u4EF6\u8BE6\u60C5">\n          <div class="detail-header">\n            <strong class="detail-title">V8 \u4E8B\u4EF6\u8BE6\u60C5</strong>\n            <button id="btn-close-v8-detail" class="btn btn-sm btn-ghost" type="button">\u5173\u95ED</button>\n          </div>\n          <div class="detail-body">\n            <div class="btn-grid-2">\n              <button id="btn-v8-detail-copy-meta" class="btn btn-sm" type="button">\u590D\u5236\u6458\u8981 JSON</button>\n              <button id="btn-v8-detail-copy-preview" class="btn btn-sm" type="button">\u590D\u5236\u9884\u89C8\u6587\u672C</button>\n            </div>\n            <div class="v8-truncated-hint hidden" id="v8-detail-truncated-hint">\n              <span>\u5F53\u524D\u8F7D\u8377\u8FC7\u5927\u6216\u5DF2\u622A\u65AD\uFF08SSE \u4EC5\u63A8\u9001\u524D 4096 \u5B57\u7B26\u9884\u89C8\uFF09\u3002</span>\n              <button id="btn-v8-detail-download" class="btn btn-sm btn-primary" type="button">\u4E0B\u8F7D\u5B8C\u6574 JSONL</button>\n            </div>\n            <div>\n              <div class="info-label" style="margin-bottom: 4px;">\u5143\u6570\u636E</div>\n              <pre class="detail-pre" id="v8-detail-meta"></pre>\n            </div>\n            <div id="v8-detail-headers-wrap" class="hidden">\n              <div class="info-label" style="margin-bottom: 4px;">Headers JSON</div>\n              <pre class="detail-pre" id="v8-detail-headers"></pre>\n            </div>\n            <div id="v8-detail-framehint-wrap" class="hidden">\n              <div class="info-label" style="margin-bottom: 4px;">Sidecar FrameHint JSON</div>\n              <pre class="detail-pre" id="v8-detail-framehint"></pre>\n            </div>\n            <div id="v8-detail-preview-wrap" class="hidden">\n              <div class="info-label" style="margin-bottom: 4px;">\u8F7D\u8377\u9884\u89C8</div>\n              <pre class="detail-pre" id="v8-detail-preview"></pre>\n            </div>\n          </div>\n        </aside>\n      </main>\n\n      <!-- \u5E95\u90E8\u547D\u4EE4\u6267\u884C\u53F0 -->\n      <section class="console-dock" id="command-console" aria-label="ADB \u4E0E\u8BBE\u5907 Shell \u547D\u4EE4\u6267\u884C\u53F0">\n        <div class="console-resize-handle" id="console-resize-handle" title="\u62D6\u62FD\u8C03\u6574\u547D\u4EE4\u6267\u884C\u53F0\u9AD8\u5EA6"></div>\n        <div class="console-bar">\n          <div class="mode-switch" role="group" aria-label="\u547D\u4EE4\u6267\u884C\u6A21\u5F0F">\n            <button id="btn-mode-shell" class="mode-btn active" type="button" data-mode="shell">\n              \u8BBE\u5907 Shell\n            </button>\n            <button id="btn-mode-adb" class="mode-btn" type="button" data-mode="adb">\n              \u5BBF\u4E3B\u673A ADB\n            </button>\n          </div>\n          <div class="preset-chips" id="console-presets">\n            <button class="chip-btn" type="button" data-mode="shell" data-cmd="dumpsys activity activities | grep -E \'ResumedActivity|mResumed\'">\u9876\u5C42 Activity</button>\n            <button class="chip-btn" type="button" data-mode="shell" data-cmd="dumpsys battery">\u7535\u6C60\u4FE1\u606F</button>\n            <button class="chip-btn" type="button" data-mode="shell" data-cmd="ip -f inet addr show wlan0">WLAN IP</button>\n            <button class="chip-btn" type="button" data-mode="shell" data-cmd="df -h /data">\u78C1\u76D8\u7A7A\u95F4</button>\n            <button class="chip-btn" type="button" data-mode="shell" data-cmd="pm list packages -3">\u7B2C\u4E09\u65B9\u5305\u540D</button>\n            <button class="chip-btn" type="button" data-mode="adb" data-cmd="version">ADB \u7248\u672C</button>\n            <button class="chip-btn" type="button" data-mode="adb" data-cmd="devices -l">devices -l</button>\n          </div>\n          <button id="btn-clear-console" class="btn btn-sm btn-ghost" type="button">\u6E05\u7A7A\u8F93\u51FA</button>\n          <button id="btn-toggle-console" class="btn btn-sm btn-ghost" type="button">\u6536\u8D77</button>\n        </div>\n\n        <div class="console-output" id="console-output">\n          <div class="console-entry-meta">\u5C31\u7EEA\uFF1A\u652F\u6301 \u2191 / \u2193 \u56DE\u6EAF\u5386\u53F2\u547D\u4EE4\uFF1B\u300C\u8BBE\u5907 Shell\u300D\u81EA\u52A8\u5B9A\u5411\u5230\u5F53\u524D\u9009\u4E2D\u624B\u673A\uFF0C\u300C\u5BBF\u4E3B\u673A ADB\u300D\u76F4\u63A5\u8C03\u7528\u5185\u7F6E\u6216\u7CFB\u7EDF adb\u3002</div>\n        </div>\n\n        <div class="console-input-row">\n          <span class="console-prompt-prefix" id="console-prompt-prefix">shell &gt;</span>\n          <input\n            id="command-input"\n            class="input console-input"\n            type="text"\n            placeholder="\u8F93\u5165\u8BBE\u5907 Shell \u547D\u4EE4\uFF08\u5982 getprop ro.product.model\uFF09\u6216\u5207\u6362\u81F3\u300C\u5BBF\u4E3B\u673A ADB\u300D\u8FD0\u884C version / devices -l"\n            autocomplete="off"\n          />\n          <button id="btn-run-command" class="btn btn-primary" type="button">\u6267\u884C</button>\n          <button id="btn-abort-command" class="btn btn-danger hidden" type="button">\u7EC8\u6B62</button>\n        </div>\n      </section>\n    </div>\n\n    <!-- \u5D29\u6E83\u65E5\u5FD7\u8BCA\u65AD\u5F39\u7A97 -->\n    <div class="modal-backdrop hidden" id="modal-crash" role="dialog" aria-modal="true" aria-labelledby="modal-crash-title">\n      <div class="modal-dialog modal-wide">\n        <div class="modal-header">\n          <h2 id="modal-crash-title">\u5D29\u6E83\u65E5\u5FD7\u8BCA\u65AD\u4E2D\u5FC3</h2>\n          <button id="btn-close-crash-modal" class="btn btn-sm btn-ghost" type="button">\u5173\u95ED</button>\n        </div>\n        <div class="modal-body">\n          <div class="crash-meta-bar">\n            <span id="crash-summary-text">\u5C1A\u672A\u91C7\u96C6</span>\n            <div style="display: flex; align-items: center; gap: 6px;">\n              <label class="check-chip" for="crash-filter-pkg-only">\n                <input id="crash-filter-pkg-only" type="checkbox" />\n                <span>\u4EC5\u770B\u5F53\u524D\u5305\u540D</span>\n              </label>\n              <button id="btn-refetch-crash" class="btn btn-sm btn-crash" type="button">\u91CD\u65B0\u83B7\u53D6</button>\n              <button id="btn-toggle-crash-raw" class="btn btn-sm" type="button">\u67E5\u770B\u539F\u59CB\u62A5\u544A</button>\n              <button id="btn-download-crash" class="btn btn-sm btn-primary" type="button">\u4E0B\u8F7D\u5B8C\u6574\u62A5\u544A</button>\n            </div>\n          </div>\n          <div id="crash-incidents-list" style="display: flex; flex-direction: column; gap: 8px;"></div>\n          <pre id="crash-raw-view" class="detail-pre hidden" style="max-height: 52vh;"></pre>\n        </div>\n      </div>\n    </div>\n\n    <!-- \u65E0\u7EBF\u8FDE\u63A5\u4E0E\u914D\u5BF9\u5F39\u7A97 -->\n    <div class="modal-backdrop hidden" id="modal-wireless" role="dialog" aria-modal="true" aria-labelledby="modal-wireless-title">\n      <div class="modal-dialog">\n        <div class="modal-header">\n          <h2 id="modal-wireless-title">\u65E0\u7EBF\u8C03\u8BD5\u8FDE\u63A5 / \u914D\u5BF9</h2>\n          <button id="btn-close-wireless-modal" class="btn btn-sm btn-ghost" type="button">\u5173\u95ED</button>\n        </div>\n        <div class="modal-body">\n          <div class="form-field">\n            <label for="wireless-address">\u8FDE\u63A5\u5730\u5740\uFF08IP:\u7AEF\u53E3\uFF09</label>\n            <input id="wireless-address" class="input" type="text" placeholder="\u4F8B\u5982 192.168.1.25:5555" />\n          </div>\n          <div class="control-row">\n            <button id="btn-wireless-connect" class="btn btn-primary" type="button" style="flex: 1;">\u65E0\u7EBF\u8FDE\u63A5 (connect)</button>\n            <button id="btn-wireless-disconnect" class="btn" type="button">\u65AD\u5F00 (disconnect)</button>\n          </div>\n          <hr style="border: none; border-top: 1px solid var(--border-subtle); width: 100%;" />\n          <div class="form-field">\n            <label for="wireless-pair-address">Android 11+ \u914D\u5BF9\u5730\u5740\uFF08IP:\u914D\u5BF9\u7AEF\u53E3\uFF09</label>\n            <input id="wireless-pair-address" class="input" type="text" placeholder="\u4F8B\u5982 192.168.1.25:37123" />\n          </div>\n          <div class="form-field">\n            <label for="wireless-pair-code">6 \u4F4D\u914D\u5BF9\u7801</label>\n            <input id="wireless-pair-code" class="input" type="text" maxlength="6" placeholder="\u4F8B\u5982 123456" />\n          </div>\n          <button id="btn-wireless-pair" class="btn" type="button">\u6267\u884C\u65E0\u7EBF\u914D\u5BF9 (pair)</button>\n        </div>\n      </div>\n    </div>\n\n    <!-- \u622A\u5C4F\u9884\u89C8\u5F39\u7A97 -->\n    <div class="modal-backdrop hidden" id="modal-screenshot" role="dialog" aria-modal="true" aria-labelledby="modal-screenshot-title">\n      <div class="modal-dialog modal-wide">\n        <div class="modal-header">\n          <h2 id="modal-screenshot-title">\u8BBE\u5907\u5B9E\u65F6\u622A\u5C4F\u9884\u89C8</h2>\n          <button id="btn-close-screenshot-modal" class="btn btn-sm btn-ghost" type="button">\u5173\u95ED</button>\n        </div>\n        <div class="modal-body" style="align-items: center;">\n          <img id="screenshot-preview-img" class="screenshot-img" alt="\u8BBE\u5907\u622A\u5C4F\u9884\u89C8" />\n          <div id="screenshot-saved-path" class="console-entry-meta"></div>\n        </div>\n        <div class="modal-footer">\n          <button id="btn-screenshot-refresh" class="btn" type="button">\u91CD\u65B0\u622A\u5C4F</button>\n          <a id="btn-screenshot-download" class="btn btn-primary" download="screenshot.png">\u4E0B\u8F7D PNG</a>\n        </div>\n      </div>\n    </div>\n\n    <!-- APK \u4E0A\u4F20\u5B89\u88C5\u5F39\u7A97 -->\n    <div class="modal-backdrop hidden" id="modal-apk" role="dialog" aria-modal="true" aria-labelledby="modal-apk-title">\n      <div class="modal-dialog">\n        <div class="modal-header">\n          <h2 id="modal-apk-title">\u4E0A\u4F20\u5E76\u5B89\u88C5 APK</h2>\n          <button id="btn-close-apk-modal" class="btn btn-sm btn-ghost" type="button">\u5173\u95ED</button>\n        </div>\n        <div class="modal-body">\n          <div class="dropzone" id="apk-dropzone" tabindex="0">\n            <div style="font-weight: 600; margin-bottom: 4px;">\u70B9\u51FB\u9009\u62E9\u6216\u62D6\u62FD `.apk` \u6587\u4EF6\u5230\u6B64\u5904</div>\n            <div class="dropzone-hint" id="apk-selected-file">\u901A\u8FC7 ADB sync \u7EAF\u534F\u8BAE\u63A8\u9001\u5E76\u8986\u76D6\u5B89\u88C5\uFF08pm install -r\uFF09</div>\n          </div>\n          <input id="apk-file-input" type="file" accept=".apk" class="hidden" />\n        </div>\n        <div class="modal-footer">\n          <button id="btn-apk-install-submit" class="btn btn-primary" type="button" disabled>\u5F00\u59CB\u5B89\u88C5</button>\n        </div>\n      </div>\n    </div>\n\n    <!-- \u5371\u9669\u64CD\u4F5C\u4E8C\u6B21\u786E\u8BA4\u5F39\u7A97 -->\n    <div class="modal-backdrop hidden" id="modal-confirm" role="dialog" aria-modal="true" aria-labelledby="modal-confirm-title">\n      <div class="modal-dialog modal-confirm-dialog">\n        <div class="modal-header">\n          <h2 id="modal-confirm-title">\u786E\u8BA4\u64CD\u4F5C</h2>\n          <button id="btn-confirm-cancel-x" class="btn btn-sm btn-ghost" type="button">\u5173\u95ED</button>\n        </div>\n        <div class="modal-body">\n          <p id="modal-confirm-message" style="margin: 0; line-height: 1.6;"></p>\n        </div>\n        <div class="modal-footer">\n          <button id="btn-confirm-cancel" class="btn" type="button">\u53D6\u6D88</button>\n          <button id="btn-confirm-ok" class="btn btn-danger" type="button">\u786E\u8BA4\u6267\u884C</button>\n        </div>\n      </div>\n    </div>\n\n    <!-- \u53F3\u4E0A\u89D2 Toast \u901A\u77E5\u5BB9\u5668 -->\n    <div class="toast-container" id="toast-container" aria-live="polite"></div>\n\n    <script src="/assets/app.js"></script>\n  </body>\n</html>\n';
  }
  return readFileSync2(new URL("./ui/index.html", import.meta.url), "utf8");
}
function getPanelCss() {
  if (true) {
    return '/* Logcatapult Web Console Design System - Deep Slate Carbon + Cyan-Teal (Desktop Comfort Scale) */\n\n:root {\n  --bg-app: hsl(218, 19%, 9%);\n  --bg-surface: hsl(218, 17%, 12%);\n  --bg-elevated: hsl(218, 15%, 16%);\n  --bg-input: hsl(218, 18%, 10%);\n  --bg-hover: hsl(218, 14%, 20%);\n  --bg-selected: hsla(188, 76%, 44%, 0.14);\n\n  --border-subtle: hsl(218, 14%, 19%);\n  --border-default: hsl(218, 13%, 24%);\n  --border-strong: hsl(218, 12%, 31%);\n\n  --text-primary: hsl(210, 22%, 93%);\n  --text-secondary: hsl(214, 13%, 72%);\n  --text-muted: hsl(214, 10%, 54%);\n\n  --accent: hsl(188, 76%, 44%);\n  --accent-hover: hsl(188, 80%, 51%);\n  --accent-soft: hsla(188, 76%, 44%, 0.15);\n  --accent-text: hsl(192, 85%, 72%);\n\n  --ok: hsl(156, 62%, 44%);\n  --ok-soft: hsla(156, 62%, 44%, 0.16);\n  --warn: hsl(38, 92%, 56%);\n  --warn-soft: hsla(38, 92%, 56%, 0.16);\n  --danger: hsl(4, 78%, 58%);\n  --danger-hover: hsl(4, 82%, 63%);\n  --danger-soft: hsla(4, 78%, 58%, 0.16);\n\n  --lvl-v: hsl(214, 14%, 62%);\n  --lvl-d: hsl(204, 82%, 66%);\n  --lvl-i: hsl(156, 60%, 56%);\n  --lvl-w: hsl(38, 92%, 62%);\n  --lvl-e: hsl(4, 84%, 66%);\n  --lvl-f: hsl(352, 92%, 96%);\n  --lvl-f-bg: hsl(352, 68%, 42%);\n\n  --font-sans: "Inter", "SF Pro Text", -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;\n  --font-mono: "JetBrains Mono", "SF Mono", "Cascadia Code", "Fira Code", ui-monospace, Menlo, Consolas, monospace;\n\n  --radius-xs: 5px;\n  --radius-sm: 7px;\n  --radius-md: 10px;\n  --radius-lg: 14px;\n\n  --shadow-sm: 0 2px 6px hsla(220, 40%, 3%, 0.38);\n  --shadow-lg: 0 20px 54px hsla(220, 45%, 2%, 0.68);\n\n  --topbar-height: 64px;\n  --sidebar-width: 360px;\n  --console-height: 260px;\n}\n\n*,\n*::before,\n*::after {\n  box-sizing: border-box;\n}\n\nhtml,\nbody {\n  height: 100%;\n  margin: 0;\n  padding: 0;\n  background-color: var(--bg-app);\n  color: var(--text-primary);\n  font-family: var(--font-sans);\n  font-size: 15px;\n  line-height: 1.5;\n  -webkit-font-smoothing: antialiased;\n  overflow: hidden;\n}\n\nbutton,\ninput,\nselect,\ntextarea {\n  font-family: inherit;\n  font-size: inherit;\n  color: inherit;\n}\n\n.hidden {\n  display: none !important;\n}\n\n/* Shell Layout - fixed inset:0 avoids 100vh overflow when CSS zoom is applied */\n.app-shell {\n  position: fixed;\n  inset: 0;\n  display: flex;\n  flex-direction: column;\n  overflow: hidden;\n}\n\n/* Topbar */\n.topbar {\n  height: var(--topbar-height);\n  min-height: var(--topbar-height);\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 14px;\n  padding: 0 18px;\n  background: linear-gradient(180deg, hsl(218, 17%, 14%) 0%, hsl(218, 17%, 12%) 100%);\n  border-bottom: 1px solid var(--border-default);\n  z-index: 20;\n}\n\n.topbar-left,\n.topbar-center,\n.topbar-right {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  min-width: 0;\n}\n\n.topbar-center {\n  flex: 1;\n  justify-content: center;\n  overflow: hidden;\n}\n\n.brand-mark {\n  width: 34px;\n  height: 34px;\n  border-radius: var(--radius-sm);\n  background: var(--accent-soft);\n  border: 1px solid hsla(188, 76%, 44%, 0.35);\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  color: var(--accent-text);\n  font-family: var(--font-mono);\n  font-weight: 700;\n  font-size: 14px;\n  flex-shrink: 0;\n}\n\n.brand-title {\n  margin: 0;\n  font-size: 18px;\n  font-weight: 700;\n  letter-spacing: -0.02em;\n  color: var(--text-primary);\n  white-space: nowrap;\n}\n\n.brand-version {\n  font-size: 12.5px;\n  color: var(--text-muted);\n  font-family: var(--font-mono);\n}\n\n.status-badge {\n  display: inline-flex;\n  align-items: center;\n  gap: 7px;\n  padding: 5px 12px;\n  border-radius: var(--radius-xs);\n  font-size: 13px;\n  font-weight: 500;\n  white-space: nowrap;\n  border: 1px solid var(--border-subtle);\n  background: var(--bg-elevated);\n  color: var(--text-secondary);\n}\n\n.status-badge::before {\n  content: "";\n  width: 8px;\n  height: 8px;\n  border-radius: 50%;\n  background: var(--text-muted);\n}\n\n.status-badge.online {\n  color: hsl(156, 68%, 72%);\n  background: var(--ok-soft);\n  border-color: hsla(156, 62%, 44%, 0.3);\n}\n\n.status-badge.online::before {\n  background: var(--ok);\n}\n\n.status-badge.offline,\n.status-badge.error {\n  color: hsl(4, 84%, 76%);\n  background: var(--danger-soft);\n  border-color: hsla(4, 78%, 58%, 0.3);\n}\n\n.status-badge.offline::before,\n.status-badge.error::before {\n  background: var(--danger);\n}\n\n.status-badge.capturing {\n  color: var(--accent-text);\n  background: var(--accent-soft);\n  border-color: hsla(188, 76%, 44%, 0.35);\n}\n\n.status-badge.capturing::before {\n  background: var(--accent);\n}\n\n.active-device-pill {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  max-width: 100%;\n  padding: 7px 14px;\n  border-radius: var(--radius-sm);\n  background: var(--bg-input);\n  border: 1px solid var(--border-default);\n  font-size: 14px;\n  color: var(--text-secondary);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.active-device-pill strong {\n  color: var(--text-primary);\n  font-weight: 600;\n}\n\n.active-device-pill .mono {\n  font-family: var(--font-mono);\n  font-size: 13px;\n  color: var(--text-muted);\n}\n\n/* UI Zoom Control */\n.zoom-group {\n  display: inline-flex;\n  align-items: center;\n  height: 38px;\n  border: 1px solid var(--border-default);\n  border-radius: var(--radius-sm);\n  overflow: hidden;\n  background: var(--bg-input);\n  flex-shrink: 0;\n}\n\n.zoom-btn,\n.zoom-value {\n  height: 100%;\n  border: none;\n  background: transparent;\n  color: var(--text-secondary);\n  font-size: 13px;\n  font-weight: 600;\n  cursor: pointer;\n  padding: 0 9px;\n  transition: background-color 140ms ease, color 140ms ease;\n}\n\n.zoom-value {\n  font-family: var(--font-mono);\n  min-width: 52px;\n  border-left: 1px solid var(--border-subtle);\n  border-right: 1px solid var(--border-subtle);\n  color: var(--text-primary);\n}\n\n.zoom-btn:hover,\n.zoom-value:hover {\n  background: var(--bg-hover);\n  color: var(--text-primary);\n}\n\n/* Buttons */\n.btn {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 7px;\n  height: 38px;\n  padding: 0 15px;\n  border-radius: var(--radius-sm);\n  border: 1px solid var(--border-default);\n  background: var(--bg-elevated);\n  color: var(--text-primary);\n  font-size: 14px;\n  font-weight: 500;\n  cursor: pointer;\n  white-space: nowrap;\n  transition: background-color 140ms ease, border-color 140ms ease, transform 80ms ease;\n}\n\n.btn:hover:not(:disabled) {\n  background: var(--bg-hover);\n  border-color: var(--border-strong);\n}\n\n.btn:active:not(:disabled) {\n  transform: translateY(1px);\n}\n\n.btn:disabled {\n  opacity: 0.45;\n  cursor: not-allowed;\n}\n\n.btn-sm {\n  height: 34px;\n  padding: 0 12px;\n  font-size: 13.5px;\n}\n\n.btn-icon {\n  width: 38px;\n  height: 38px;\n  padding: 0;\n  font-size: 18px;\n}\n\n.btn-primary {\n  background: var(--accent);\n  border-color: hsla(188, 76%, 55%, 0.45);\n  color: hsl(218, 30%, 8%);\n  font-weight: 600;\n}\n\n.btn-primary:hover:not(:disabled) {\n  background: var(--accent-hover);\n  border-color: hsla(188, 80%, 62%, 0.55);\n}\n\n.btn-danger {\n  background: var(--danger);\n  border-color: hsla(4, 78%, 68%, 0.45);\n  color: hsl(0, 0%, 100%);\n  font-weight: 600;\n}\n\n.btn-danger:hover:not(:disabled) {\n  background: var(--danger-hover);\n}\n\n.btn-crash {\n  background: hsla(4, 78%, 58%, 0.16);\n  border-color: hsla(4, 78%, 58%, 0.5);\n  color: hsl(4, 88%, 78%);\n  font-weight: 600;\n}\n\n.btn-crash:hover:not(:disabled) {\n  background: hsla(4, 78%, 58%, 0.28);\n  border-color: hsla(4, 78%, 62%, 0.72);\n  color: hsl(0, 0%, 98%);\n}\n\n.btn-ghost {\n  background: transparent;\n  border-color: transparent;\n  color: var(--text-secondary);\n}\n\n.btn-ghost:hover:not(:disabled) {\n  background: var(--bg-hover);\n  color: var(--text-primary);\n}\n\n.btn-active {\n  background: var(--accent-soft);\n  border-color: hsla(188, 76%, 44%, 0.55);\n  color: var(--accent-text);\n}\n\n/* Inputs */\n.input,\n.select,\n.textarea {\n  height: 36px;\n  padding: 0 12px;\n  border-radius: var(--radius-xs);\n  border: 1px solid var(--border-default);\n  background: var(--bg-input);\n  color: var(--text-primary);\n  font-size: 14px;\n  outline: none;\n  min-width: 0;\n  transition: border-color 140ms ease;\n}\n\n.input:focus,\n.select:focus,\n.textarea:focus {\n  border-color: var(--accent);\n}\n\n.input::placeholder,\n.textarea::placeholder {\n  color: var(--text-muted);\n}\n\n.textarea {\n  height: auto;\n  padding: 10px 12px;\n  resize: vertical;\n  font-family: var(--font-mono);\n  font-size: 13.5px;\n}\n\n/* Main Workspace */\n.workspace {\n  position: relative;\n  flex: 1;\n  min-height: 0;\n  display: flex;\n  overflow: hidden;\n}\n\n.workspace-backdrop {\n  position: absolute;\n  inset: 0;\n  background: hsla(220, 35%, 4%, 0.58);\n  backdrop-filter: blur(2px);\n  z-index: 25;\n}\n\n/* Left Sidebar */\n.sidebar {\n  width: var(--sidebar-width);\n  min-width: 280px;\n  max-width: 560px;\n  flex-shrink: 0;\n  background: var(--bg-surface);\n  border-right: 1px solid var(--border-default);\n  display: flex;\n  flex-direction: column;\n  overflow-y: auto;\n  padding: 15px;\n  gap: 16px;\n}\n\n.sidebar.collapsed {\n  display: none;\n}\n\n.sidebar-resize-handle {\n  width: 5px;\n  cursor: ew-resize;\n  touch-action: none;\n  background: transparent;\n  flex-shrink: 0;\n  transition: background-color 120ms ease;\n}\n\n.sidebar-resize-handle:hover {\n  background: hsla(188, 76%, 44%, 0.45);\n}\n\n.sidebar.collapsed + .sidebar-resize-handle {\n  display: none;\n}\n\n.panel-section {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  padding-bottom: 16px;\n  border-bottom: 1px solid var(--border-subtle);\n}\n\n.panel-section:last-child {\n  border-bottom: none;\n  padding-bottom: 6px;\n}\n\n.section-header {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.section-title {\n  margin: 0;\n  font-size: 13.5px;\n  font-weight: 650;\n  text-transform: uppercase;\n  letter-spacing: 0.04em;\n  color: var(--text-secondary);\n}\n\n/* Device Cards */\n.device-list {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n}\n\n.device-card {\n  width: 100%;\n  text-align: left;\n  padding: 11px 13px;\n  border-radius: var(--radius-sm);\n  border: 1px solid var(--border-subtle);\n  background: var(--bg-elevated);\n  cursor: pointer;\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  transition: background-color 140ms ease, border-color 140ms ease;\n}\n\n.device-card:hover {\n  background: var(--bg-hover);\n  border-color: var(--border-strong);\n}\n\n.device-card.selected {\n  background: var(--bg-selected);\n  border-color: hsla(188, 76%, 44%, 0.6);\n}\n\n.device-card-top {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.device-card-name {\n  font-size: 14.5px;\n  font-weight: 600;\n  color: var(--text-primary);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.device-tag {\n  font-size: 12px;\n  font-family: var(--font-mono);\n  padding: 2px 8px;\n  border-radius: 4px;\n  background: var(--bg-input);\n  border: 1px solid var(--border-subtle);\n  color: var(--text-secondary);\n  flex-shrink: 0;\n}\n\n.device-tag.ready {\n  color: hsl(156, 65%, 68%);\n  border-color: hsla(156, 62%, 44%, 0.35);\n}\n\n.device-tag.warn {\n  color: hsl(38, 92%, 70%);\n  border-color: hsla(38, 92%, 56%, 0.35);\n}\n\n.device-card-meta {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  font-size: 12.5px;\n  color: var(--text-muted);\n  font-family: var(--font-mono);\n}\n\n.device-card-actions {\n  display: flex;\n  gap: 6px;\n  margin-top: 2px;\n}\n\n.empty-hint {\n  font-size: 13.5px;\n  color: var(--text-muted);\n  background: var(--bg-input);\n  border: 1px dashed var(--border-default);\n  border-radius: var(--radius-sm);\n  padding: 13px 14px;\n  line-height: 1.6;\n}\n\n/* Info Grid */\n.info-grid {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 8px;\n}\n\n.info-cell {\n  background: var(--bg-input);\n  border: 1px solid var(--border-subtle);\n  border-radius: var(--radius-xs);\n  padding: 8px 11px;\n  min-width: 0;\n}\n\n.info-label {\n  font-size: 12px;\n  color: var(--text-muted);\n  margin-bottom: 3px;\n}\n\n.info-value {\n  font-size: 13.5px;\n  font-family: var(--font-mono);\n  color: var(--text-primary);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n/* ADB Toolbox Controls */\n.control-row {\n  display: flex;\n  align-items: center;\n  gap: 7px;\n}\n\n.control-row .input,\n.control-row .select {\n  flex: 1;\n}\n\n.btn-grid-2 {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 7px;\n}\n\n.btn-grid-3 {\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  gap: 7px;\n}\n\n/* Center Workspace Tabs (Logcat / V8 Capture) */\n.center-workspace {\n  flex: 1;\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  overflow: hidden;\n  background: var(--bg-app);\n}\n\n.workspace-tabs {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  padding: 6px 14px 0;\n  background: hsl(218, 18%, 10%);\n  border-bottom: 1px solid var(--border-default);\n  flex-shrink: 0;\n}\n\n.workspace-tab {\n  position: relative;\n  display: inline-flex;\n  align-items: center;\n  gap: 8px;\n  height: 36px;\n  padding: 0 16px;\n  border: 1px solid transparent;\n  border-bottom: none;\n  border-radius: var(--radius-sm) var(--radius-sm) 0 0;\n  background: transparent;\n  color: var(--text-muted);\n  font-size: 13.5px;\n  font-weight: 500;\n  cursor: pointer;\n  transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;\n}\n\n.workspace-tab:hover {\n  background: var(--bg-hover);\n  color: var(--text-primary);\n}\n\n.workspace-tab.active {\n  background: var(--bg-surface);\n  border-color: var(--border-default);\n  color: var(--accent-text);\n  font-weight: 600;\n}\n\n.workspace-tab.active::after {\n  content: "";\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: -1px;\n  height: 2px;\n  background: var(--bg-surface);\n}\n\n.tab-status-dot {\n  width: 8px;\n  height: 8px;\n  border-radius: 50%;\n  background: var(--text-muted);\n  flex-shrink: 0;\n}\n\n.tab-status-dot.capturing {\n  background: var(--ok);\n  box-shadow: 0 0 6px hsla(156, 62%, 44%, 0.7);\n}\n\n.tab-status-dot.pending {\n  background: var(--warn);\n}\n\n.tab-status-dot.error {\n  background: var(--danger);\n}\n\n.workspace-tab-panels {\n  flex: 1;\n  min-height: 0;\n  display: flex;\n  overflow: hidden;\n}\n\n/* Center Logcat Area */\n.logcat-pane {\n  flex: 1;\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  background: var(--bg-app);\n  position: relative;\n  overflow: hidden;\n}\n\n/* Center V8 Capture Area */\n.v8-pane {\n  flex: 1;\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  background: var(--bg-app);\n  position: relative;\n  overflow: hidden;\n}\n\n.v8-toolbar {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding: 11px 16px;\n  background: var(--bg-surface);\n  border-bottom: 1px solid var(--border-default);\n}\n\n.v8-input-port {\n  width: 82px;\n  font-family: var(--font-mono);\n}\n\n.v8-select-framing {\n  height: 34px;\n  padding: 0 10px;\n  font-size: 13.5px;\n  font-family: var(--font-mono);\n}\n\n.v8-select-mode {\n  height: 34px;\n  padding: 0 10px;\n  font-size: 13px;\n  max-width: 260px;\n}\n\n.v8-whitelist-field {\n  flex: 1;\n  min-width: 240px;\n}\n\n.v8-input-whitelist {\n  flex: 1;\n  height: 34px;\n  font-family: var(--font-mono);\n  font-size: 13px;\n}\n\n.v8-mark-bar {\n  padding-top: 2px;\n}\n\n.v8-bar-label {\n  font-size: 12.5px;\n  font-weight: 600;\n  color: var(--text-muted);\n  white-space: nowrap;\n}\n\n.v8-input-mark {\n  width: 190px;\n  height: 34px;\n  font-size: 13.5px;\n}\n\n.v8-input-conn {\n  width: 150px;\n  height: 34px;\n  font-family: var(--font-mono);\n  font-size: 13px;\n}\n\n.v8-status-strip {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  justify-content: space-between;\n  gap: 8px 14px;\n  padding: 7px 11px;\n  border-radius: var(--radius-xs);\n  border: 1px solid var(--border-subtle);\n  background: var(--bg-input);\n}\n\n.v8-metrics {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 10px 14px;\n  font-family: var(--font-mono);\n  font-size: 12.5px;\n  color: var(--text-secondary);\n}\n\n.v8-metric {\n  white-space: nowrap;\n}\n\n.v8-half-badge.warn {\n  padding: 1px 8px;\n  border-radius: 4px;\n  color: hsl(38, 92%, 72%);\n  background: var(--warn-soft);\n  border: 1px solid hsla(38, 92%, 56%, 0.4);\n  font-weight: 600;\n}\n\n.v8-whitelist-pills {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 5px;\n}\n\n.v8-wl-pill {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  padding: 2px 8px;\n  border-radius: 999px;\n  font-family: var(--font-mono);\n  font-size: 11.5px;\n  border: 1px solid var(--border-subtle);\n  background: var(--bg-elevated);\n  color: var(--text-muted);\n}\n\n.v8-wl-pill::before {\n  content: "";\n  width: 6px;\n  height: 6px;\n  border-radius: 50%;\n  background: var(--text-muted);\n}\n\n.v8-wl-pill.hit {\n  color: hsl(156, 68%, 74%);\n  background: var(--ok-soft);\n  border-color: hsla(156, 62%, 44%, 0.45);\n  font-weight: 600;\n}\n\n.v8-wl-pill.hit::before {\n  background: var(--ok);\n}\n\n.v8-error-banner {\n  padding: 7px 12px;\n  border-radius: var(--radius-xs);\n  border: 1px solid hsla(4, 78%, 58%, 0.45);\n  background: var(--danger-soft);\n  color: hsl(4, 88%, 80%);\n  font-size: 13px;\n  font-family: var(--font-mono);\n  word-break: break-word;\n}\n\n.v8-kind-group .v8-kind-btn {\n  height: 34px;\n  padding: 0 11px;\n  border: none;\n  border-right: 1px solid var(--border-subtle);\n  background: var(--bg-input);\n  color: var(--text-muted);\n  font-size: 13px;\n  font-weight: 500;\n  cursor: pointer;\n  white-space: nowrap;\n}\n\n.v8-kind-group .v8-kind-btn:last-child {\n  border-right: none;\n}\n\n.v8-kind-group .v8-kind-btn:hover {\n  background: var(--bg-hover);\n  color: var(--text-primary);\n}\n\n.v8-kind-group .v8-kind-btn.active {\n  background: var(--accent-soft);\n  color: var(--accent-text);\n  font-weight: 600;\n}\n\n.status-badge.warn {\n  color: hsl(38, 92%, 72%);\n  background: var(--warn-soft);\n  border-color: hsla(38, 92%, 56%, 0.35);\n}\n\n.status-badge.warn::before {\n  background: var(--warn);\n}\n\n.v8-col-seq { width: 78px; }\n.v8-col-time { width: 118px; }\n.v8-col-kind { width: 108px; }\n.v8-col-target { width: 250px; }\n.v8-col-summary { width: 220px; }\n.v8-col-preview { width: auto; }\n\n.v8-row {\n  height: 34px;\n  border-bottom: 1px solid hsla(218, 14%, 20%, 0.45);\n  cursor: pointer;\n}\n\n.v8-row:hover {\n  background: hsla(218, 15%, 18%, 0.72);\n}\n\n.v8-row.selected {\n  background: var(--bg-selected);\n}\n\n.v8-row.is-mark {\n  background: hsla(188, 76%, 44%, 0.12);\n  border-top: 1px solid hsla(188, 76%, 44%, 0.35);\n  border-bottom: 1px solid hsla(188, 76%, 44%, 0.35);\n}\n\n.v8-row.is-error {\n  background: hsla(4, 78%, 58%, 0.09);\n}\n\n.v8-row td {\n  padding: 0 10px;\n  height: 34px;\n  line-height: 34px;\n  vertical-align: middle;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  font-size: 13px;\n}\n\n.v8-kind-badge {\n  display: inline-block;\n  padding: 1px 7px;\n  border-radius: 4px;\n  font-family: var(--font-mono);\n  font-size: 11.5px;\n  font-weight: 700;\n  line-height: 19px;\n  border: 1px solid var(--border-subtle);\n  background: var(--bg-elevated);\n  color: var(--text-secondary);\n}\n\n.v8-kind-badge.xhr_req,\n.v8-kind-badge.xhr_res {\n  color: hsl(204, 86%, 72%);\n  background: hsla(204, 82%, 64%, 0.14);\n  border-color: hsla(204, 82%, 64%, 0.3);\n}\n\n.v8-kind-badge.ws_open,\n.v8-kind-badge.ws_frame,\n.v8-kind-badge.ws_close {\n  color: hsl(156, 68%, 70%);\n  background: var(--ok-soft);\n  border-color: hsla(156, 62%, 44%, 0.3);\n}\n\n.v8-kind-badge.stage_mark {\n  color: var(--accent-text);\n  background: var(--accent-soft);\n  border-color: hsla(188, 76%, 44%, 0.38);\n}\n\n.v8-kind-badge.hook_error {\n  color: hsl(4, 88%, 78%);\n  background: var(--danger-soft);\n  border-color: hsla(4, 78%, 58%, 0.4);\n}\n\n.v8-kind-badge.lifecycle {\n  color: hsl(38, 92%, 72%);\n  background: var(--warn-soft);\n  border-color: hsla(38, 92%, 56%, 0.3);\n}\n\n.v8-wl-tag {\n  display: inline-block;\n  margin-left: 6px;\n  padding: 0 5px;\n  border-radius: 3px;\n  font-size: 10.5px;\n  line-height: 16px;\n  font-weight: 700;\n  color: hsl(156, 70%, 74%);\n  background: var(--ok-soft);\n  border: 1px solid hsla(156, 62%, 44%, 0.45);\n}\n\n.v8-truncated-hint {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding: 10px 12px;\n  border-radius: var(--radius-xs);\n  border: 1px solid hsla(38, 92%, 56%, 0.45);\n  background: var(--warn-soft);\n  color: hsl(38, 92%, 78%);\n  font-size: 12.5px;\n  line-height: 1.5;\n}\n\n.filter-toolbar {\n  display: flex;\n  flex-direction: column;\n  gap: 9px;\n  padding: 11px 16px;\n  background: var(--bg-surface);\n  border-bottom: 1px solid var(--border-default);\n}\n\n.filter-row {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 8px;\n}\n\n.field-inline {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  font-size: 13.5px;\n  color: var(--text-secondary);\n}\n\n.field-inline .input {\n  height: 34px;\n  font-size: 13.5px;\n}\n\n.filter-input-pkg {\n  width: 188px;\n}\n\n.filter-input-tag {\n  width: 136px;\n}\n\n.filter-input-search {\n  width: 250px;\n  height: 34px;\n  font-size: 13.5px;\n}\n\n.filter-input-exclude {\n  width: 165px;\n  height: 34px;\n  font-size: 13.5px;\n}\n\n.level-group {\n  display: inline-flex;\n  border-radius: var(--radius-xs);\n  overflow: hidden;\n  border: 1px solid var(--border-default);\n}\n\n.level-btn {\n  height: 34px;\n  min-width: 32px;\n  padding: 0 9px;\n  border: none;\n  border-right: 1px solid var(--border-subtle);\n  background: var(--bg-input);\n  color: var(--text-muted);\n  font-family: var(--font-mono);\n  font-size: 13px;\n  font-weight: 600;\n  cursor: pointer;\n}\n\n.level-btn:last-child {\n  border-right: none;\n}\n\n.level-btn:hover {\n  background: var(--bg-hover);\n  color: var(--text-primary);\n}\n\n.level-btn.active {\n  background: var(--accent-soft);\n  color: var(--accent-text);\n}\n\n.check-chip {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  height: 34px;\n  padding: 0 11px;\n  border-radius: var(--radius-xs);\n  border: 1px solid var(--border-subtle);\n  background: var(--bg-input);\n  font-size: 13.5px;\n  color: var(--text-secondary);\n  cursor: pointer;\n  user-select: none;\n}\n\n.check-chip input {\n  width: 15px;\n  height: 15px;\n  margin: 0;\n  accent-color: var(--accent);\n}\n\n.log-stats {\n  margin-left: auto;\n  display: inline-flex;\n  align-items: center;\n  gap: 14px;\n  font-size: 13px;\n  font-family: var(--font-mono);\n  color: var(--text-muted);\n  white-space: nowrap;\n}\n\n/* Log Viewport */\n.log-viewport {\n  flex: 1;\n  min-height: 0;\n  overflow: auto;\n  font-family: var(--font-mono);\n  font-size: 14px;\n  line-height: 1.6;\n}\n\n.log-table {\n  width: 100%;\n  border-collapse: collapse;\n  table-layout: fixed;\n}\n\n.log-table thead th {\n  position: sticky;\n  top: 0;\n  z-index: 5;\n  text-align: left;\n  padding: 9px 12px;\n  background: hsl(218, 17%, 11%);\n  border-bottom: 1px solid var(--border-default);\n  font-size: 12.5px;\n  font-weight: 600;\n  letter-spacing: 0.04em;\n  color: var(--text-muted);\n  text-transform: uppercase;\n}\n\n.col-time { width: 168px; }\n.col-pid { width: 112px; }\n.col-lvl { width: 46px; text-align: center; }\n.col-tag { width: 210px; }\n.col-msg { width: auto; }\n\n.log-row {\n  height: 32px;\n  border-bottom: 1px solid hsla(218, 14%, 20%, 0.45);\n  cursor: pointer;\n}\n\n.log-row:hover {\n  background: hsla(218, 15%, 18%, 0.72);\n}\n\n.log-row.selected {\n  background: var(--bg-selected);\n}\n\n.log-row td {\n  padding: 0 12px;\n  height: 32px;\n  line-height: 32px;\n  vertical-align: middle;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.log-row .cell-msg {\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.virtual-spacer,\n.virtual-spacer td {\n  padding: 0 !important;\n  border: none !important;\n  background: transparent !important;\n  pointer-events: none;\n}\n\n.log-row .cell-time,\n.log-row .cell-pid {\n  color: var(--text-muted);\n  font-size: 13px;\n}\n\n.log-row .cell-tag {\n  color: var(--text-secondary);\n}\n\n.log-row.lvl-V .cell-msg { color: var(--lvl-v); }\n.log-row.lvl-D .cell-msg { color: var(--lvl-d); }\n.log-row.lvl-I .cell-msg { color: var(--text-primary); }\n.log-row.lvl-W .cell-msg { color: var(--lvl-w); }\n.log-row.lvl-E .cell-msg { color: var(--lvl-e); }\n.log-row.lvl-F .cell-msg { color: hsl(352, 86%, 78%); font-weight: 600; }\n\n.log-row.is-mark {\n  background: hsla(188, 76%, 44%, 0.12);\n  border-top: 1px solid hsla(188, 76%, 44%, 0.35);\n  border-bottom: 1px solid hsla(188, 76%, 44%, 0.35);\n}\n\n.log-row.is-mark .cell-msg,\n.log-row.is-mark .cell-tag {\n  color: var(--accent-text);\n  font-weight: 600;\n}\n\n.lvl-badge {\n  display: inline-block;\n  width: 24px;\n  text-align: center;\n  border-radius: 4px;\n  font-size: 12px;\n  font-weight: 700;\n  line-height: 21px;\n}\n\n.lvl-badge.V { color: var(--lvl-v); }\n.lvl-badge.D { color: var(--lvl-d); background: hsla(204, 82%, 64%, 0.12); }\n.lvl-badge.I { color: var(--lvl-i); background: hsla(156, 60%, 54%, 0.12); }\n.lvl-badge.W { color: var(--lvl-w); background: hsla(38, 92%, 60%, 0.14); }\n.lvl-badge.E { color: var(--lvl-e); background: hsla(4, 84%, 65%, 0.16); }\n.lvl-badge.F { color: var(--lvl-f); background: var(--lvl-f-bg); }\n\n.meta-pill {\n  display: inline-block;\n  margin-left: 8px;\n  padding: 1px 7px;\n  border-radius: 4px;\n  font-size: 12px;\n  background: var(--accent-soft);\n  color: var(--accent-text);\n  border: 1px solid hsla(188, 76%, 44%, 0.3);\n}\n\n.log-empty-state {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  height: 100%;\n  min-height: 220px;\n  gap: 10px;\n  color: var(--text-muted);\n  font-size: 15px;\n  padding: 32px;\n  text-align: center;\n}\n\n.log-empty-state p {\n  margin: 0;\n  max-width: 560px;\n  line-height: 1.7;\n}\n\n.jump-latest-btn {\n  position: absolute;\n  right: 22px;\n  bottom: 18px;\n  z-index: 8;\n  box-shadow: var(--shadow-sm);\n}\n\n/* Right Detail Drawer */\n.detail-drawer {\n  width: 420px;\n  min-width: 340px;\n  background: var(--bg-surface);\n  border-left: 1px solid var(--border-default);\n  display: flex;\n  flex-direction: column;\n  overflow: hidden;\n}\n\n.detail-header {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  padding: 11px 16px;\n  border-bottom: 1px solid var(--border-default);\n}\n\n.detail-title {\n  font-size: 14.5px;\n  font-weight: 600;\n}\n\n.detail-body {\n  flex: 1;\n  overflow-y: auto;\n  padding: 16px;\n  display: flex;\n  flex-direction: column;\n  gap: 14px;\n}\n\n.detail-pre {\n  margin: 0;\n  padding: 11px 13px;\n  background: var(--bg-input);\n  border: 1px solid var(--border-subtle);\n  border-radius: var(--radius-xs);\n  font-family: var(--font-mono);\n  font-size: 13px;\n  line-height: 1.55;\n  white-space: pre-wrap;\n  word-break: break-all;\n  color: var(--text-primary);\n  max-height: 340px;\n  overflow: auto;\n}\n\n/* Bottom Command Console */\n.console-dock {\n  height: var(--console-height);\n  min-height: 46px;\n  display: flex;\n  flex-direction: column;\n  background: var(--bg-surface);\n  border-top: 1px solid var(--border-default);\n  z-index: 15;\n}\n\n.console-dock.collapsed {\n  height: 46px !important;\n}\n\n.console-resize-handle {\n  height: 5px;\n  cursor: ns-resize;\n  touch-action: none;\n  background: transparent;\n  transition: background-color 120ms ease;\n}\n\n.console-resize-handle:hover {\n  background: hsla(188, 76%, 44%, 0.45);\n}\n\n.console-bar {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  padding: 7px 16px;\n  border-bottom: 1px solid var(--border-subtle);\n  flex-shrink: 0;\n}\n\n.mode-switch {\n  display: inline-flex;\n  border-radius: var(--radius-xs);\n  overflow: hidden;\n  border: 1px solid var(--border-default);\n}\n\n.mode-btn {\n  height: 32px;\n  padding: 0 14px;\n  border: none;\n  background: var(--bg-input);\n  color: var(--text-secondary);\n  font-size: 13.5px;\n  font-weight: 500;\n  cursor: pointer;\n}\n\n.mode-btn.active {\n  background: var(--accent-soft);\n  color: var(--accent-text);\n  font-weight: 600;\n}\n\n.preset-chips {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  overflow-x: auto;\n  flex: 1;\n  scrollbar-width: none;\n}\n\n.preset-chips::-webkit-scrollbar {\n  display: none;\n}\n\n.chip-btn {\n  height: 30px;\n  padding: 0 12px;\n  border-radius: 999px;\n  border: 1px solid var(--border-subtle);\n  background: var(--bg-elevated);\n  color: var(--text-secondary);\n  font-size: 13px;\n  cursor: pointer;\n  white-space: nowrap;\n}\n\n.chip-btn:hover {\n  background: var(--bg-hover);\n  color: var(--text-primary);\n  border-color: var(--border-strong);\n}\n\n.console-output {\n  flex: 1;\n  min-height: 0;\n  overflow: auto;\n  padding: 11px 16px;\n  margin: 0;\n  background: hsl(218, 22%, 8%);\n  font-family: var(--font-mono);\n  font-size: 13.5px;\n  line-height: 1.58;\n  white-space: pre-wrap;\n  word-break: break-word;\n  color: var(--text-primary);\n}\n\n.console-entry {\n  margin-bottom: 12px;\n  padding-bottom: 10px;\n  border-bottom: 1px dashed var(--border-subtle);\n}\n\n.console-entry:last-child {\n  margin-bottom: 0;\n  border-bottom: none;\n}\n\n.console-entry-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 10px;\n  margin-bottom: 5px;\n  font-size: 13px;\n  color: var(--accent-text);\n}\n\n.console-entry-meta {\n  color: var(--text-muted);\n}\n\n.console-entry-body {\n  margin: 0;\n  white-space: pre-wrap;\n  word-break: break-word;\n  color: hsl(210, 18%, 88%);\n}\n\n.console-entry-body.is-error {\n  color: hsl(4, 84%, 74%);\n}\n\n.console-input-row {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  padding: 9px 16px;\n  background: var(--bg-surface);\n  border-top: 1px solid var(--border-subtle);\n  flex-shrink: 0;\n}\n\n.console-prompt-prefix {\n  font-family: var(--font-mono);\n  font-size: 13.5px;\n  color: var(--accent-text);\n  white-space: nowrap;\n}\n\n.console-input {\n  flex: 1;\n  height: 38px;\n  font-family: var(--font-mono);\n  font-size: 14px;\n}\n\n/* Modals */\n.modal-backdrop {\n  position: fixed;\n  inset: 0;\n  z-index: 100;\n  background: hsla(220, 35%, 4%, 0.72);\n  backdrop-filter: blur(4px);\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  padding: 24px;\n}\n\n.modal-dialog {\n  width: 100%;\n  max-width: 580px;\n  max-height: 88vh;\n  display: flex;\n  flex-direction: column;\n  background: var(--bg-surface);\n  border: 1px solid var(--border-strong);\n  border-radius: var(--radius-lg);\n  box-shadow: var(--shadow-lg);\n  overflow: hidden;\n}\n\n.modal-dialog.modal-wide {\n  max-width: 1080px;\n}\n\n.modal-dialog.modal-confirm-dialog {\n  max-width: 480px;\n}\n\n.modal-header {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  padding: 15px 20px;\n  border-bottom: 1px solid var(--border-default);\n}\n\n.modal-header h2 {\n  margin: 0;\n  font-size: 16.5px;\n  font-weight: 600;\n}\n\n.modal-body {\n  padding: 18px 20px;\n  overflow-y: auto;\n  display: flex;\n  flex-direction: column;\n  gap: 15px;\n}\n\n.modal-footer {\n  display: flex;\n  align-items: center;\n  justify-content: flex-end;\n  gap: 10px;\n  padding: 13px 20px;\n  border-top: 1px solid var(--border-default);\n  background: hsl(218, 17%, 11%);\n}\n\n/* Crash Report Modal */\n.crash-meta-bar {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  justify-content: space-between;\n  gap: 10px;\n  padding: 10px 14px;\n  border-radius: var(--radius-sm);\n  background: var(--bg-input);\n  border: 1px solid var(--border-subtle);\n  font-size: 13px;\n  color: var(--text-secondary);\n}\n\n.crash-card {\n  border: 1px solid var(--border-default);\n  border-radius: var(--radius-sm);\n  background: var(--bg-elevated);\n  overflow: hidden;\n}\n\n.crash-card-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 10px;\n  padding: 11px 14px;\n  cursor: pointer;\n}\n\n.crash-card-head:hover {\n  background: var(--bg-hover);\n}\n\n.crash-card-title {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  min-width: 0;\n  flex: 1;\n}\n\n.crash-kind {\n  font-size: 12px;\n  font-weight: 700;\n  font-family: var(--font-mono);\n  padding: 3px 8px;\n  border-radius: 4px;\n  text-transform: uppercase;\n  flex-shrink: 0;\n}\n\n.crash-kind.java {\n  background: var(--danger-soft);\n  color: hsl(4, 88%, 76%);\n}\n\n.crash-kind.native {\n  background: hsl(352, 68%, 40%);\n  color: hsl(0, 0%, 98%);\n}\n\n.crash-kind.anr {\n  background: var(--warn-soft);\n  color: hsl(38, 92%, 72%);\n}\n\n.crash-summary {\n  font-size: 14px;\n  color: var(--text-primary);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.crash-card-body {\n  border-top: 1px solid var(--border-subtle);\n  background: var(--bg-input);\n  padding: 11px 14px;\n}\n\n.crash-stack {\n  margin: 0;\n  font-family: var(--font-mono);\n  font-size: 13px;\n  line-height: 1.55;\n  white-space: pre-wrap;\n  word-break: break-all;\n  max-height: 340px;\n  overflow: auto;\n}\n\n/* Screenshot & Dropzone */\n.screenshot-img {\n  max-width: 100%;\n  max-height: 64vh;\n  object-fit: contain;\n  margin: 0 auto;\n  border-radius: var(--radius-sm);\n  border: 1px solid var(--border-default);\n  background: hsl(0, 0%, 4%);\n}\n\n.dropzone {\n  border: 2px dashed var(--border-strong);\n  border-radius: var(--radius-md);\n  padding: 32px 20px;\n  text-align: center;\n  color: var(--text-secondary);\n  background: var(--bg-input);\n  cursor: pointer;\n  transition: border-color 140ms ease, background-color 140ms ease;\n}\n\n.dropzone.dragover {\n  border-color: var(--accent);\n  background: var(--accent-soft);\n  color: var(--accent-text);\n}\n\n.dropzone-hint {\n  font-size: 13px;\n  color: var(--text-muted);\n}\n\n.form-field {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n}\n\n.form-field label {\n  font-size: 13.5px;\n  color: var(--text-secondary);\n}\n\n/* Toast Notifications */\n.toast-container {\n  position: fixed;\n  top: 76px;\n  right: 20px;\n  z-index: 200;\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  pointer-events: none;\n}\n\n.toast {\n  pointer-events: auto;\n  min-width: 280px;\n  max-width: 460px;\n  padding: 12px 16px;\n  border-radius: var(--radius-sm);\n  background: var(--bg-elevated);\n  border: 1px solid var(--border-strong);\n  box-shadow: var(--shadow-sm);\n  font-size: 14px;\n  color: var(--text-primary);\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  animation: toast-in 160ms ease-out;\n}\n\n.toast.ok {\n  border-color: hsla(156, 62%, 44%, 0.55);\n}\n\n.toast.error {\n  border-color: hsla(4, 78%, 58%, 0.65);\n  color: hsl(4, 88%, 82%);\n}\n\n.toast.warn {\n  border-color: hsla(38, 92%, 56%, 0.55);\n}\n\n@keyframes toast-in {\n  from {\n    opacity: 0;\n    transform: translateY(-6px);\n  }\n  to {\n    opacity: 1;\n    transform: translateY(0);\n  }\n}\n\n/* Responsive Adaptation (Zoom-aware html.bp-* + @media first-paint fallback) */\nhtml.bp-xl {\n  --topbar-height: 68px;\n  --sidebar-width: 400px;\n  --console-height: 290px;\n  font-size: 16px;\n}\n\nhtml.bp-xl body { font-size: 16px; }\nhtml.bp-xl .col-time { width: 184px; }\nhtml.bp-xl .col-pid { width: 124px; }\nhtml.bp-xl .col-tag { width: 256px; }\nhtml.bp-xl .filter-input-pkg { width: 220px; }\nhtml.bp-xl .filter-input-tag { width: 165px; }\nhtml.bp-xl .filter-input-search { width: 300px; }\n\n@media (min-width: 1920px) {\n  html:not(.bp-not-xl) {\n    --topbar-height: 68px;\n    --sidebar-width: 400px;\n    --console-height: 290px;\n    font-size: 16px;\n  }\n\n  html:not(.bp-not-xl) body { font-size: 16px; }\n  html:not(.bp-not-xl) .col-time { width: 184px; }\n  html:not(.bp-not-xl) .col-pid { width: 124px; }\n  html:not(.bp-not-xl) .col-tag { width: 256px; }\n  html:not(.bp-not-xl) .filter-input-pkg { width: 220px; }\n  html:not(.bp-not-xl) .filter-input-tag { width: 165px; }\n  html:not(.bp-not-xl) .filter-input-search { width: 300px; }\n}\n\nhtml.bp-short {\n  --console-height: 215px;\n}\n\n@media (max-height: 760px) {\n  :root {\n    --console-height: 215px;\n  }\n}\n\nhtml.bp-very-short {\n  --console-height: 175px;\n}\n\n@media (max-height: 560px) {\n  :root {\n    --console-height: 175px;\n  }\n}\n\nhtml.bp-1280 .topbar-center {\n  display: none;\n}\n\n@media (max-width: 1280px) {\n  .topbar-center {\n    display: none;\n  }\n}\n\nhtml.bp-1080 .topbar {\n  height: auto;\n  min-height: var(--topbar-height);\n  flex-wrap: wrap;\n  padding: 10px 14px;\n  gap: 8px 12px;\n}\n\nhtml.bp-1080 .topbar-right {\n  flex-wrap: wrap;\n  margin-left: auto;\n}\n\n@media (max-width: 1080px) {\n  .topbar {\n    height: auto;\n    min-height: var(--topbar-height);\n    flex-wrap: wrap;\n    padding: 10px 14px;\n    gap: 8px 12px;\n  }\n\n  .topbar-right {\n    flex-wrap: wrap;\n    margin-left: auto;\n  }\n}\n\nhtml.bp-980 .sidebar {\n  position: absolute;\n  left: 0;\n  top: 0;\n  bottom: 0;\n  width: var(--sidebar-width);\n  min-width: 0;\n  max-width: 88%;\n  z-index: 30;\n  box-shadow: var(--shadow-lg);\n}\n\nhtml.bp-980 .sidebar-resize-handle {\n  display: none;\n}\n\nhtml.bp-980 .detail-drawer {\n  position: absolute;\n  right: 0;\n  top: 0;\n  bottom: 0;\n  width: 420px;\n  min-width: 0;\n  max-width: 92%;\n  z-index: 30;\n  box-shadow: var(--shadow-lg);\n}\n\nhtml.bp-980 .col-tag {\n  width: 148px;\n}\n\n@media (max-width: 980px) {\n  .sidebar {\n    position: absolute;\n    left: 0;\n    top: 0;\n    bottom: 0;\n    width: var(--sidebar-width);\n    min-width: 0;\n    max-width: 88%;\n    z-index: 30;\n    box-shadow: var(--shadow-lg);\n  }\n\n  .sidebar-resize-handle {\n    display: none;\n  }\n\n  .detail-drawer {\n    position: absolute;\n    right: 0;\n    top: 0;\n    bottom: 0;\n    width: 420px;\n    min-width: 0;\n    max-width: 92%;\n    z-index: 30;\n    box-shadow: var(--shadow-lg);\n  }\n\n  .col-tag {\n    width: 148px;\n  }\n}\n\nhtml.bp-720 .filter-toolbar {\n  padding: 8px 10px;\n  gap: 7px;\n}\n\nhtml.bp-720 .filter-input-pkg,\nhtml.bp-720 .filter-input-tag,\nhtml.bp-720 .filter-input-search,\nhtml.bp-720 .filter-input-exclude {\n  flex: 1 1 135px;\n  width: auto;\n  min-width: 120px;\n}\n\nhtml.bp-720 .log-stats {\n  width: 100%;\n  margin-left: 0;\n  justify-content: space-between;\n}\n\nhtml.bp-720 .col-pid,\nhtml.bp-720 .log-row .cell-pid {\n  display: none;\n}\n\nhtml.bp-720 .col-time { width: 112px; }\nhtml.bp-720 .col-lvl { width: 36px; }\nhtml.bp-720 .col-tag { width: 104px; }\nhtml.bp-720 .console-dock { max-height: 45%; }\nhtml.bp-720 .modal-backdrop { padding: 10px; }\nhtml.bp-720 .modal-dialog { max-height: 92%; }\nhtml.bp-720 .toast-container { left: 12px; right: 12px; top: auto; bottom: 14px; }\nhtml.bp-720 .toast { min-width: 0; max-width: none; width: 100%; }\n\n@media (max-width: 720px) {\n  .filter-toolbar {\n    padding: 8px 10px;\n    gap: 7px;\n  }\n\n  .filter-input-pkg,\n  .filter-input-tag,\n  .filter-input-search,\n  .filter-input-exclude {\n    flex: 1 1 135px;\n    width: auto;\n    min-width: 120px;\n  }\n\n  .log-stats {\n    width: 100%;\n    margin-left: 0;\n    justify-content: space-between;\n  }\n\n  .col-pid,\n  .log-row .cell-pid {\n    display: none;\n  }\n\n  .col-time { width: 112px; }\n  .col-lvl { width: 36px; }\n  .col-tag { width: 104px; }\n\n  .console-dock {\n    max-height: 45%;\n  }\n\n  .modal-backdrop {\n    padding: 10px;\n  }\n\n  .modal-dialog {\n    max-height: 92%;\n  }\n\n  .toast-container {\n    left: 12px;\n    right: 12px;\n    top: auto;\n    bottom: 14px;\n  }\n\n  .toast {\n    min-width: 0;\n    max-width: none;\n    width: 100%;\n  }\n}\n\nhtml.bp-540 .brand-version {\n  display: none;\n}\n\nhtml.bp-540:not(.is-zoomed) .zoom-group {\n  display: none;\n}\n\nhtml.bp-540 .btn {\n  height: 34px;\n  padding: 0 11px;\n  font-size: 13px;\n}\n\n@media (max-width: 540px) {\n  .brand-version {\n    display: none;\n  }\n\n  html:not(.is-zoomed) .zoom-group {\n    display: none;\n  }\n\n  .btn {\n    height: 34px;\n    padding: 0 11px;\n    font-size: 13px;\n  }\n}\n';
  }
  return readFileSync2(new URL("./ui/styles.css", import.meta.url), "utf8");
}
function getPanelJs() {
  if (true) {
    return '(() => {\n  "use strict";\n\n  const MAX_LOGS_IN_MEMORY = 20000;\n  const VIRTUAL_ROW_HEIGHT = 32;\n  const VIRTUAL_OVERSCAN = 12;\n  const LEVEL_PRIORITY = { V: 0, D: 1, I: 2, W: 3, E: 4, F: 5 };\n\n  const state = {\n    snapshot: null,\n    logs: [],\n    logById: new Map(),\n    filteredLogs: [],\n    virtualStart: -1,\n    virtualEnd: -1,\n    virtualTotal: 0,\n    virtualRenderScheduled: false,\n    selectedLogId: null,\n    paused: false,\n    unseenWhilePaused: 0,\n    searchKeyword: "",\n    searchRegex: false,\n    searchExclude: "",\n    filterDraftLevel: "V",\n    commandMode: "shell",\n    commandHistory: [],\n    historyIndex: -1,\n    crashReport: null,\n    showCrashRaw: false,\n    pendingApkFile: null,\n    confirmCallback: null,\n    screenshotObjectUrl: null,\n    uiZoom: 100,\n    userCollapsedSidebarDesktop: false,\n    activeTab: "logcat",\n    v8State: null,\n    v8Events: [],\n    v8EventSeqs: new Set(),\n    v8FilteredEvents: [],\n    v8SelectedSeq: null,\n    v8KindFilter: "all",\n    v8HideGet: false,\n    v8HidePost: false,\n    v8ReqMethodMap: new Map(),\n    v8ConnFilter: "",\n    v8KeywordFilter: "",\n    v8Paused: false,\n  };\n\n  const DEFAULT_V8_WHITELIST = [\n    "packageVersion",\n    "servList",\n    "roleServList",\n    "serverInfo",\n    "notice",\n    "spVersion",\n    "decrpytKey",\n  ];\n\n  const V8_STATUS_MAP = {\n    idle: { label: "\u5F85\u673A", badgeClass: "status-badge", dotClass: "idle" },\n    forwarding: { label: "\u7AEF\u53E3\u8F6C\u53D1", badgeClass: "status-badge warn", dotClass: "pending" },\n    waiting_target: { label: "\u7B49\u5F85 V8 \u7AEF\u53E3", badgeClass: "status-badge warn", dotClass: "pending" },\n    capturing: { label: "\u5DF2\u6CE8\u5165\u91C7\u96C6", badgeClass: "status-badge online", dotClass: "capturing" },\n    reconnecting: { label: "VM \u91CD\u5EFA\u91CD\u8FDE\u4E2D", badgeClass: "status-badge warn", dotClass: "pending" },\n    stopping: { label: "\u6B63\u5728\u5378\u8F7D\u8FD8\u539F", badgeClass: "status-badge capturing", dotClass: "pending" },\n    error: { label: "\u9519\u8BEF", badgeClass: "status-badge error", dotClass: "error" },\n  };\n\n  const MAX_V8_EVENTS_IN_UI = 2000;\n\n  function getEffectiveViewport() {\n    const zoomFactor = (state.uiZoom || 100) / 100;\n    const shell = document.querySelector(".app-shell");\n    const width =\n      shell && shell.clientWidth > 0\n        ? shell.clientWidth\n        : Math.round(window.innerWidth / zoomFactor);\n    const height =\n      shell && shell.clientHeight > 0\n        ? shell.clientHeight\n        : Math.round(window.innerHeight / zoomFactor);\n    return { width, height };\n  }\n\n  function syncResponsiveClasses() {\n    const { width, height } = getEffectiveViewport();\n    const root = document.documentElement;\n    root.classList.toggle("is-zoomed", (state.uiZoom || 100) !== 100);\n    root.classList.toggle("bp-xl", width >= 1920);\n    root.classList.toggle("bp-not-xl", width < 1920);\n    root.classList.toggle("bp-short", height <= 760);\n    root.classList.toggle("bp-very-short", height <= 560);\n    root.classList.toggle("bp-1280", width <= 1280);\n    root.classList.toggle("bp-1080", width <= 1080);\n    root.classList.toggle("bp-980", width <= 980);\n    root.classList.toggle("bp-720", width <= 720);\n    root.classList.toggle("bp-540", width <= 540);\n    return width <= 980;\n  }\n\n  const isDrawerMode = () => document.documentElement.classList.contains("bp-980");\n  let lastWasDrawerMode = false;\n\n  const $ = (id) => document.getElementById(id);\n\n  function syncWorkspaceBackdrop() {\n    const backdrop = $("workspace-backdrop");\n    if (!backdrop) return;\n    const sidebarOpen = !$("sidebar").classList.contains("collapsed");\n    const detailOpen =\n      !$("detail-drawer").classList.contains("hidden") ||\n      !$("v8-detail-drawer").classList.contains("hidden");\n    const shouldShow = isDrawerMode() && (sidebarOpen || detailOpen);\n    backdrop.classList.toggle("hidden", !shouldShow);\n  }\n\n  function applyResponsiveDrawerMode(forceInit = false) {\n    const drawerNow = syncResponsiveClasses();\n    if (forceInit) {\n      if (drawerNow) {\n        $("sidebar").classList.add("collapsed");\n      }\n      lastWasDrawerMode = drawerNow;\n      syncWorkspaceBackdrop();\n      return;\n    }\n    if (drawerNow && !lastWasDrawerMode) {\n      $("sidebar").classList.add("collapsed");\n    } else if (!drawerNow && lastWasDrawerMode && !state.userCollapsedSidebarDesktop) {\n      $("sidebar").classList.remove("collapsed");\n    }\n    lastWasDrawerMode = drawerNow;\n    syncWorkspaceBackdrop();\n  }\n\n  function showToast(message, kind = "ok", durationMs = 3400) {\n    const container = $("toast-container");\n    const toast = document.createElement("div");\n    toast.className = `toast ${kind}`;\n    toast.textContent = message;\n    container.appendChild(toast);\n    setTimeout(() => {\n      toast.remove();\n    }, durationMs);\n  }\n\n  async function apiJson(url, options = {}) {\n    const headers = { ...(options.headers || {}) };\n    if (options.body && typeof options.body === "string" && !headers["Content-Type"]) {\n      headers["Content-Type"] = "application/json";\n    }\n    const resp = await fetch(url, { ...options, headers });\n    const data = await resp.json().catch(() => ({}));\n    if (!resp.ok) {\n      throw new Error(data.error || `\u8BF7\u6C42\u5931\u8D25 (${resp.status})`);\n    }\n    return data;\n  }\n\n  function escapeHtml(text) {\n    return String(text)\n      .replaceAll("&", "&amp;")\n      .replaceAll("<", "&lt;")\n      .replaceAll(">", "&gt;")\n      .replaceAll(\'"\', "&quot;");\n  }\n\n  function openModal(id) {\n    $(id).classList.remove("hidden");\n  }\n\n  function closeModal(id) {\n    $(id).classList.add("hidden");\n  }\n\n  function askConfirm(title, message, onConfirm) {\n    $("modal-confirm-title").textContent = title;\n    $("modal-confirm-message").textContent = message;\n    state.confirmCallback = onConfirm;\n    openModal("modal-confirm");\n  }\n\n  function getSelectedDevice() {\n    if (!state.snapshot) return null;\n    return (\n      state.snapshot.devices.find((d) => d.serial === state.snapshot.selectedSerial) || null\n    );\n  }\n\n  function ensureDeviceConnectedForAction() {\n    const dev = getSelectedDevice();\n    if (!dev || dev.state !== "device") {\n      showToast("\u8BF7\u5148\u5728\u5DE6\u4FA7\u9009\u62E9\u4E00\u53F0\u5DF2\u6388\u6743\u7684\u5728\u7EBF Android \u8BBE\u5907\u3002", "warn");\n      return false;\n    }\n    return true;\n  }\n\n  // ---- \u72B6\u6001\u4E0E\u8BBE\u5907\u5217\u8868\u6E32\u67D3 ----\n\n  function applySnapshot(snapshot, syncFilterInputs = false) {\n    const prevSerial = state.snapshot?.selectedSerial;\n    state.snapshot = snapshot;\n\n    $("app-version").textContent = `v${snapshot.appVersion}`;\n\n    const adbBadge = $("adb-status-badge");\n    if (snapshot.adbServerStatus === "online") {\n      adbBadge.textContent = `ADB :${snapshot.adbPort}`;\n      adbBadge.className = "status-badge online";\n      adbBadge.title = `\u5DF2\u8FDE\u63A5 ${snapshot.adbHost}:${snapshot.adbPort}`;\n    } else {\n      adbBadge.textContent = "ADB \u672A\u5C31\u7EEA";\n      adbBadge.className = "status-badge offline";\n      adbBadge.title = snapshot.adbServerError || "\u70B9\u51FB\u5237\u65B0\u5C1D\u8BD5\u62C9\u8D77 ADB Server";\n    }\n\n    const capBadge = $("capture-status-badge");\n    if (snapshot.captureStatus === "capturing") {\n      capBadge.textContent = "\u91C7\u96C6\u4E2D";\n      capBadge.className = "status-badge capturing";\n    } else if (snapshot.captureStatus === "connecting") {\n      capBadge.textContent = "\u8FDE\u63A5\u4E2D";\n      capBadge.className = "status-badge capturing";\n    } else if (snapshot.captureStatus === "error") {\n      capBadge.textContent = "\u5DF2\u4E2D\u65AD";\n      capBadge.className = "status-badge error";\n      capBadge.title = snapshot.captureError || "";\n    } else {\n      capBadge.textContent = "\u5F85\u673A";\n      capBadge.className = "status-badge";\n    }\n\n    const capBtn = $("btn-capture-toggle");\n    if (snapshot.capturing) {\n      capBtn.textContent = "\u505C\u6B62\u91C7\u96C6";\n      capBtn.className = "btn btn-danger";\n    } else {\n      capBtn.textContent = "\u5F00\u59CB\u91C7\u96C6";\n      capBtn.className = "btn btn-primary";\n    }\n\n    const activeDevice = getSelectedDevice();\n    const pill = $("active-device-pill");\n    if (activeDevice) {\n      pill.innerHTML = `<strong>${escapeHtml(activeDevice.displayName)}</strong><span class="mono">${escapeHtml(activeDevice.serial)}</span><span>${escapeHtml(activeDevice.connectionType)}</span>`;\n    } else {\n      pill.innerHTML = `<strong>\u672A\u9009\u62E9\u8BBE\u5907</strong><span class="mono">\u8BF7\u5728\u5DE6\u4FA7\u8BBE\u5907\u5217\u8868\u8FDE\u63A5 Android \u8BBE\u5907</span>`;\n    }\n\n    const pidText =\n      snapshot.activePids.length > 0\n        ? snapshot.activePids.join(",")\n        : snapshot.filter?.packageName\n          ? `\u672A\u8FD0\u884C(${snapshot.filter.packageName})`\n          : "\u6574\u673A\u5168\u90E8";\n    $("stat-pids").textContent = `PID: ${pidText}`;\n    updateLogStats();\n\n    updateConsolePromptPrefix();\n    updateRunAbortButtons();\n    renderDeviceList(snapshot.devices, snapshot.selectedSerial);\n\n    if (syncFilterInputs) {\n      $("filter-package").value = snapshot.filter.packageName || "";\n      $("filter-subproc").checked = Boolean(snapshot.filter.includeSubprocesses);\n      $("filter-since-now").checked = Boolean(snapshot.filter.sinceNow);\n      $("filter-tags").value = (snapshot.filter.tags || []).join(",");\n      setDraftLevel(snapshot.filter.minLevel || "V");\n      ["main", "crash", "system", "events"].forEach((buf) => {\n        const el = $(`buf-${buf}`);\n        if (el) el.checked = snapshot.filter.buffers.includes(buf);\n      });\n    }\n\n    if (activeDevice && activeDevice.state === "device" && prevSerial !== activeDevice.serial) {\n      void loadDeviceDetails(true);\n    }\n  }\n\n  function renderDeviceList(devices, selectedSerial) {\n    const container = $("device-list");\n    if (!devices || devices.length === 0) {\n      container.innerHTML =\n        \'<div class="empty-hint">\u6682\u672A\u53D1\u73B0 Android \u8BBE\u5907\u3002<br/>\u8BF7\u5F00\u542F USB \u8C03\u8BD5\u5E76\u63D2\u7EBF\uFF0C\u6216\u70B9\u51FB\u53F3\u4E0A\u89D2\u300C\u65E0\u7EBF\u8FDE\u63A5\u300D\u3002</div>\';\n      return;\n    }\n\n    container.innerHTML = "";\n    for (const dev of devices) {\n      const card = document.createElement("div");\n      card.className = `device-card${dev.serial === selectedSerial ? " selected" : ""}`;\n      card.tabIndex = 0;\n\n      const isReady = dev.state === "device";\n      const tagClass = isReady ? "ready" : "warn";\n      const versionInfo = dev.androidVersion\n        ? `Android ${dev.androidVersion}`\n        : dev.state === "unauthorized"\n          ? "\u5F85\u624B\u673A\u6388\u6743"\n          : dev.state;\n\n      card.innerHTML = `\n        <div class="device-card-top">\n          <span class="device-card-name" title="${escapeHtml(dev.displayName)}">${escapeHtml(dev.displayName)}</span>\n          <span class="device-tag ${tagClass}">${escapeHtml(isReady ? dev.connectionType : dev.state)}</span>\n        </div>\n        <div class="device-card-meta">\n          <span title="${escapeHtml(dev.serial)}">${escapeHtml(dev.serial)}</span>\n          <span>${escapeHtml(versionInfo)}</span>\n        </div>\n      `;\n\n      card.addEventListener("click", async () => {\n        try {\n          const res = await apiJson("/api/devices/select", {\n            method: "POST",\n            body: JSON.stringify({ serial: dev.serial }),\n          });\n          applySnapshot(res.state);\n          showToast(`\u5DF2\u5207\u6362\u76EE\u6807\u8BBE\u5907\uFF1A${dev.displayName}`);\n          if (isDrawerMode()) {\n            $("sidebar").classList.add("collapsed");\n            syncWorkspaceBackdrop();\n          }\n        } catch (err) {\n          showToast(err.message, "error");\n        }\n      });\n\n      container.appendChild(card);\n    }\n  }\n\n  async function loadDeviceDetails(silent = false) {\n    const dev = getSelectedDevice();\n    if (!dev || dev.state !== "device") {\n      if (!silent) showToast("\u8BF7\u5148\u8FDE\u63A5\u5728\u7EBF\u8BBE\u5907\u3002", "warn");\n      return;\n    }\n    try {\n      const info = await apiJson("/api/devices/details");\n      $("info-battery").textContent =\n        info.batteryLevel !== null\n          ? `${info.batteryLevel}%${info.batteryCharging ? " (\u5145\u7535\u4E2D)" : ""}`\n          : "-";\n      $("info-screen").textContent = `${info.screenSize} / ${info.screenDensity}`;\n      $("info-ip").textContent = info.wlanIp || "-";\n      $("info-storage").textContent = info.dataStorage || "-";\n      $("info-uptime").textContent = `${info.abi} \xB7 ${info.uptime}`;\n      if (!silent) showToast("\u8BBE\u5907\u6982\u51B5\u5DF2\u5237\u65B0");\n    } catch (err) {\n      if (!silent) showToast(err.message, "error");\n    }\n  }\n\n  // ---- Logcat \u8FC7\u6EE4\u4E0E\u6E32\u67D3 ----\n\n  function setDraftLevel(level) {\n    state.filterDraftLevel = level;\n    document.querySelectorAll(".level-btn").forEach((btn) => {\n      btn.classList.toggle("active", btn.dataset.level === level);\n    });\n  }\n\n  function buildSearchMatcher() {\n    const keyword = state.searchKeyword.trim();\n    const excludes = state.searchExclude\n      .split(",")\n      .map((s) => s.trim().toLowerCase())\n      .filter(Boolean);\n    const minPri = LEVEL_PRIORITY[state.filterDraftLevel] ?? 0;\n\n    let regex = null;\n    if (keyword && state.searchRegex) {\n      try {\n        regex = new RegExp(keyword, "i");\n      } catch {\n        regex = null;\n      }\n    }\n    const lowerKeyword = keyword.toLowerCase();\n\n    return (item) => {\n      if (item.kind === "mark") return true;\n      if ((LEVEL_PRIORITY[item.level] ?? 0) < minPri) return false;\n      const hay = `${item.tag} ${item.message} ${item.pid}`;\n      const hayLower = hay.toLowerCase();\n\n      if (keyword) {\n        if (state.searchRegex) {\n          if (regex && !regex.test(hay)) return false;\n        } else if (!hayLower.includes(lowerKeyword)) {\n          return false;\n        }\n      }\n      for (const ex of excludes) {\n        if (hayLower.includes(ex)) return false;\n      }\n      return true;\n    };\n  }\n\n  function createLogRowElement(item) {\n    const tr = document.createElement("tr");\n    tr.dataset.id = String(item.id);\n    tr.className = `log-row lvl-${item.level}${item.kind === "mark" ? " is-mark" : ""}${state.selectedLogId === item.id ? " selected" : ""}`;\n\n    const metaBadge =\n      item.meta && Object.keys(item.meta).length > 0\n        ? `<span class="meta-pill">meta</span>`\n        : "";\n\n    tr.innerHTML = `\n      <td class="cell-time">${escapeHtml(item.timestamp)}</td>\n      <td class="cell-pid">${item.pid}/${item.tid}</td>\n      <td class="col-lvl"><span class="lvl-badge ${escapeHtml(item.level)}">${escapeHtml(item.level)}</span></td>\n      <td class="cell-tag" title="${escapeHtml(item.tag)}">${escapeHtml(item.tag)}</td>\n      <td class="cell-msg">${escapeHtml(item.message)}${metaBadge}</td>\n    `;\n\n    return tr;\n  }\n\n  function updateLogStats() {\n    $("stat-lines").textContent = `${state.filteredLogs.length} / ${state.logs.length} \u884C`;\n    const emptyEl = $("log-empty-state");\n    const emptyTextEl = $("log-empty-text");\n    emptyEl.classList.toggle("hidden", state.filteredLogs.length > 0);\n    if (!emptyTextEl || state.filteredLogs.length > 0) return;\n\n    const snap = state.snapshot;\n    if (snap?.captureStatus === "error") {\n      const reason = snap.captureError ? `\uFF08${snap.captureError}\uFF09` : "";\n      emptyTextEl.textContent = `\u91C7\u96C6\u5DF2\u4E2D\u65AD${reason}\u3002\u8BF7\u70B9\u51FB\u53F3\u4E0A\u89D2\u300C\u5F00\u59CB\u91C7\u96C6\u300D\u6216\u300C\u5E94\u7528\u91C7\u96C6\u6761\u4EF6\u300D\u91CD\u65B0\u8FDE\u63A5\u3002`;\n    } else if (\n      snap?.capturing &&\n      snap.filter?.packageName &&\n      snap.activePids.length === 0\n    ) {\n      emptyTextEl.textContent = `\u6B63\u5728\u7B49\u5F85\u5305\u540D ${snap.filter.packageName} \u542F\u52A8... \u82E5\u8981\u67E5\u770B\u6574\u673A\u65E5\u5FD7\uFF0C\u8BF7\u6E05\u7A7A\u4E0A\u65B9\u300C\u5305\u540D\u300D\u540E\u70B9\u51FB\u300C\u5E94\u7528\u91C7\u96C6\u6761\u4EF6\u300D\u3002`;\n    } else if (state.logs.length > 0 && state.filteredLogs.length === 0) {\n      emptyTextEl.textContent = `\u5DF2\u91C7\u96C6 ${state.logs.length} \u6761\u65E5\u5FD7\uFF0C\u4F46\u5747\u88AB\u5F53\u524D\u5173\u952E\u5B57 / \u7EA7\u522B / \u6392\u9664\u8BCD\u7B5B\u9009\u9690\u85CF\u3002`;\n    } else {\n      emptyTextEl.textContent =\n        "\u8FDE\u63A5 Android \u8BBE\u5907\u540E\u70B9\u51FB\u300C\u5F00\u59CB\u91C7\u96C6\u300D\uFF0C\u5373\u53EF\u5B9E\u65F6\u6D41\u5F0F\u67E5\u770B\u5E76\u843D\u76D8\u65E5\u5FD7\uFF1B\u4E5F\u53EF\u76F4\u63A5\u70B9\u51FB\u53F3\u4E0A\u89D2\u300C\u83B7\u53D6\u5D29\u6E83\u65E5\u5FD7\u300D\u6216\u5728\u5E95\u90E8\u547D\u4EE4\u6267\u884C\u53F0\u8FD0\u884C ADB / Shell \u6307\u4EE4\u3002";\n    }\n  }\n\n  function renderVirtualWindow(force = false) {\n    const vp = $("log-viewport");\n    const tbody = $("log-tbody");\n    const total = state.filteredLogs.length;\n\n    if (total === 0) {\n      if (state.virtualTotal !== 0 || tbody.childElementCount > 0) {\n        tbody.replaceChildren();\n      }\n      state.virtualStart = -1;\n      state.virtualEnd = -1;\n      state.virtualTotal = 0;\n      return;\n    }\n\n    const headerHeight = 36;\n    const viewHeight = Math.max(vp.clientHeight - headerHeight, VIRTUAL_ROW_HEIGHT * 10);\n    const scrollTop = Math.max(0, vp.scrollTop);\n    const start = Math.max(0, Math.floor(scrollTop / VIRTUAL_ROW_HEIGHT) - VIRTUAL_OVERSCAN);\n    const visibleCount = Math.ceil(viewHeight / VIRTUAL_ROW_HEIGHT) + VIRTUAL_OVERSCAN * 2;\n    const end = Math.min(total, start + visibleCount);\n\n    if (\n      !force &&\n      start === state.virtualStart &&\n      end === state.virtualEnd &&\n      total === state.virtualTotal\n    ) {\n      return;\n    }\n\n    state.virtualStart = start;\n    state.virtualEnd = end;\n    state.virtualTotal = total;\n\n    const frag = document.createDocumentFragment();\n    if (start > 0) {\n      const topSpacer = document.createElement("tr");\n      topSpacer.className = "virtual-spacer";\n      topSpacer.style.height = `${start * VIRTUAL_ROW_HEIGHT}px`;\n      topSpacer.innerHTML = \'<td colspan="5"></td>\';\n      frag.appendChild(topSpacer);\n    }\n\n    for (let i = start; i < end; i++) {\n      frag.appendChild(createLogRowElement(state.filteredLogs[i]));\n    }\n\n    if (end < total) {\n      const bottomSpacer = document.createElement("tr");\n      bottomSpacer.className = "virtual-spacer";\n      bottomSpacer.style.height = `${(total - end) * VIRTUAL_ROW_HEIGHT}px`;\n      bottomSpacer.innerHTML = \'<td colspan="5"></td>\';\n      frag.appendChild(bottomSpacer);\n    }\n\n    tbody.replaceChildren(frag);\n  }\n\n  function scheduleVirtualRender(force = false) {\n    if (state.virtualRenderScheduled && !force) {\n      return;\n    }\n    state.virtualRenderScheduled = true;\n    requestAnimationFrame(() => {\n      state.virtualRenderScheduled = false;\n      renderVirtualWindow(force);\n    });\n  }\n\n  function rerenderAllLogs() {\n    const matcher = buildSearchMatcher();\n    state.filteredLogs = state.logs.filter(matcher);\n    updateLogStats();\n\n    if (!state.paused) {\n      scrollLogsToBottom();\n    } else {\n      renderVirtualWindow(true);\n    }\n  }\n\n  function appendLogsBatch(items) {\n    if (!items || items.length === 0) return;\n    for (const item of items) {\n      state.logs.push(item);\n      state.logById.set(item.id, item);\n    }\n\n    let trimmedFilteredCount = 0;\n    const overflow = state.logs.length - MAX_LOGS_IN_MEMORY;\n    if (overflow > 0) {\n      const dropped = state.logs.splice(0, overflow);\n      for (const item of dropped) {\n        state.logById.delete(item.id);\n      }\n      while (\n        trimmedFilteredCount < state.filteredLogs.length &&\n        !state.logById.has(state.filteredLogs[trimmedFilteredCount].id)\n      ) {\n        trimmedFilteredCount++;\n      }\n      if (trimmedFilteredCount > 0) {\n        state.filteredLogs.splice(0, trimmedFilteredCount);\n      }\n    }\n\n    const matcher = buildSearchMatcher();\n    let addedCount = 0;\n    for (const item of items) {\n      if (matcher(item)) {\n        state.filteredLogs.push(item);\n        addedCount++;\n      }\n    }\n\n    if (state.paused && trimmedFilteredCount > 0) {\n      const vp = $("log-viewport");\n      vp.scrollTop = Math.max(0, vp.scrollTop - trimmedFilteredCount * VIRTUAL_ROW_HEIGHT);\n    }\n\n    updateLogStats();\n    if (addedCount > 0) {\n      if (state.paused) {\n        state.unseenWhilePaused += addedCount;\n        const btn = $("btn-jump-latest");\n        btn.textContent = `\u8DF3\u81F3\u6700\u65B0 (${state.unseenWhilePaused} \u6761\u65B0\u65E5\u5FD7)`;\n        btn.classList.remove("hidden");\n        if (\n          trimmedFilteredCount > 0 ||\n          state.virtualEnd >= state.filteredLogs.length - addedCount\n        ) {\n          renderVirtualWindow(true);\n        }\n      } else {\n        scrollLogsToBottom();\n      }\n    } else if (trimmedFilteredCount > 0) {\n      renderVirtualWindow(true);\n    }\n  }\n\n  function scrollLogsToBottom() {\n    const vp = $("log-viewport");\n    vp.scrollTop = Math.max(0, state.filteredLogs.length * VIRTUAL_ROW_HEIGHT);\n    renderVirtualWindow(true);\n    vp.scrollTop = vp.scrollHeight;\n  }\n\n  function selectLogDetail(item) {\n    state.selectedLogId = item.id;\n    document.querySelectorAll(".log-row.selected").forEach((el) => el.classList.remove("selected"));\n    const targetRow = document.querySelector(`.log-row[data-id="${item.id}"]`);\n    if (targetRow) targetRow.classList.add("selected");\n\n    $("detail-meta-line").textContent = `${item.timestamp}  |  ${item.level}  |  PID ${item.pid} / TID ${item.tid}  |  ${item.tag}`;\n    $("detail-raw").textContent = item.raw;\n\n    const metaWrap = $("detail-plugin-meta-wrap");\n    if (item.meta && Object.keys(item.meta).length > 0) {\n      metaWrap.classList.remove("hidden");\n      $("detail-plugin-meta").textContent = JSON.stringify(item.meta, null, 2);\n    } else {\n      metaWrap.classList.add("hidden");\n    }\n\n    $("btn-detail-copy").onclick = () => {\n      void navigator.clipboard.writeText(item.raw);\n      showToast("\u5DF2\u590D\u5236\u6574\u884C\u65E5\u5FD7");\n    };\n    $("btn-detail-filter-tag").onclick = () => {\n      $("search-keyword").value = item.tag;\n      $("search-regex").checked = false;\n      state.searchKeyword = item.tag;\n      state.searchRegex = false;\n      rerenderAllLogs();\n    };\n\n    $("detail-drawer").classList.remove("hidden");\n    syncWorkspaceBackdrop();\n  }\n\n  // ---- \u5D29\u6E83\u65E5\u5FD7\u5F39\u7A97 ----\n\n  function renderCrashReport() {\n    const report = state.crashReport;\n    const listEl = $("crash-incidents-list");\n    const rawView = $("crash-raw-view");\n\n    if (!report) {\n      $("crash-summary-text").textContent = "\u5C1A\u672A\u91C7\u96C6";\n      listEl.innerHTML = "";\n      rawView.classList.add("hidden");\n      return;\n    }\n\n    const onlyPkg = $("crash-filter-pkg-only").checked;\n    const visible = onlyPkg\n      ? report.incidents.filter((i) => i.matchesFilterPackage)\n      : report.incidents;\n\n    $("crash-summary-text").textContent =\n      `\u8BBE\u5907 ${report.serial} \xB7 \u68C0\u51FA ${visible.length} / ${report.incidents.length} \u6761\u5D29\u6E83\u6216 ANR \xB7 \u5DF2\u4FDD\u5B58\u81F3 ${report.savedPath}`;\n\n    if (state.showCrashRaw) {\n      listEl.classList.add("hidden");\n      rawView.classList.remove("hidden");\n      rawView.textContent = report.rawReport;\n      $("btn-toggle-crash-raw").textContent = "\u67E5\u770B\u805A\u7C7B\u5361\u7247";\n      return;\n    }\n\n    listEl.classList.remove("hidden");\n    rawView.classList.add("hidden");\n    $("btn-toggle-crash-raw").textContent = "\u67E5\u770B\u539F\u59CB\u62A5\u544A";\n\n    if (visible.length === 0) {\n      listEl.innerHTML = `<div class="empty-hint">\u672A\u68C0\u6D4B\u5230${onlyPkg ? "\u5F53\u524D\u8FC7\u6EE4\u5305\u540D\u4E0B\u7684" : ""}\u5D29\u6E83\u6216 ANR \u8BB0\u5F55\u3002<br/>\u53EF\u4EE5\u53D6\u6D88\u52FE\u9009\u201C\u4EC5\u770B\u5F53\u524D\u5305\u540D\u201D\uFF0C\u6216\u70B9\u51FB\u201C\u67E5\u770B\u539F\u59CB\u62A5\u544A\u201D\u68C0\u67E5 logcat crash \u7F13\u51B2\u3002</div>`;\n      return;\n    }\n\n    listEl.innerHTML = "";\n    for (const incident of visible) {\n      const card = document.createElement("div");\n      card.className = "crash-card";\n      card.innerHTML = `\n        <div class="crash-card-head">\n          <div class="crash-card-title">\n            <span class="crash-kind ${escapeHtml(incident.kind)}">${escapeHtml(incident.kind)}</span>\n            <span class="crash-summary" title="${escapeHtml(incident.summary)}">${escapeHtml(incident.summary)}</span>\n          </div>\n          <span class="device-tag">${escapeHtml(incident.processName)}</span>\n          <span class="device-tag">${escapeHtml(incident.timestamp || incident.source)}</span>\n          <button type="button" class="btn btn-sm">\u590D\u5236\u5806\u6808</button>\n        </div>\n        <div class="crash-card-body">\n          <pre class="crash-stack">${escapeHtml(incident.raw)}</pre>\n        </div>\n      `;\n      const copyBtn = card.querySelector("button");\n      copyBtn.addEventListener("click", (e) => {\n        e.stopPropagation();\n        void navigator.clipboard.writeText(incident.raw);\n        showToast("\u5DF2\u590D\u5236\u5D29\u6E83\u5806\u6808");\n      });\n      const body = card.querySelector(".crash-card-body");\n      card.querySelector(".crash-card-head").addEventListener("click", () => {\n        body.classList.toggle("hidden");\n      });\n      listEl.appendChild(card);\n    }\n  }\n\n  async function triggerFetchCrash() {\n    if (!ensureDeviceConnectedForAction()) {\n      return;\n    }\n    const btn = $("btn-fetch-crash");\n    const refetchBtn = $("btn-refetch-crash");\n    btn.disabled = true;\n    refetchBtn.disabled = true;\n    btn.textContent = "\u83B7\u53D6\u5D29\u6E83\u4E2D...";\n    openModal("modal-crash");\n    $("crash-summary-text").textContent = "\u6B63\u5728\u4ECE logcat -b crash \u4E0E dumpsys dropbox \u62C9\u53D6\u5D29\u6E83\u73B0\u573A...";\n    $("crash-incidents-list").innerHTML = "";\n\n    try {\n      const pkg = $("filter-package").value.trim();\n      const report = await apiJson("/api/crash/fetch", {\n        method: "POST",\n        body: JSON.stringify({ packageName: pkg }),\n      });\n      state.crashReport = report;\n      renderCrashReport();\n      showToast(`\u5DF2\u83B7\u53D6 ${report.incidents.length} \u6761\u5D29\u6E83 / ANR \u8BB0\u5F55`);\n    } catch (err) {\n      $("crash-summary-text").textContent = `\u83B7\u53D6\u5931\u8D25\uFF1A${err.message}`;\n      showToast(err.message, "error");\n    } finally {\n      btn.disabled = false;\n      refetchBtn.disabled = false;\n      btn.textContent = "\u83B7\u53D6\u5D29\u6E83\u65E5\u5FD7";\n    }\n  }\n\n  // ---- \u5E95\u90E8\u547D\u4EE4\u6267\u884C\u53F0 ----\n\n  function updateConsolePromptPrefix() {\n    if (state.commandMode === "adb") {\n      $("console-prompt-prefix").textContent = `adb (host) >`;\n    } else {\n      const serial = state.snapshot?.selectedSerial;\n      $("console-prompt-prefix").textContent = serial\n        ? `${serial}:shell >`\n        : "shell (\u672A\u9009\u8BBE\u5907) >";\n    }\n  }\n\n  function updateRunAbortButtons() {\n    const running = Boolean(state.snapshot?.commandRunning);\n    $("btn-run-command").classList.toggle("hidden", running);\n    $("btn-abort-command").classList.toggle("hidden", !running);\n  }\n\n  function appendConsoleEntry(title, meta, text, isError = false) {\n    const output = $("console-output");\n    const entry = document.createElement("div");\n    entry.className = "console-entry";\n    entry.innerHTML = `\n      <div class="console-entry-head">\n        <span>$ ${escapeHtml(title)}</span>\n        <span class="console-entry-meta">${escapeHtml(meta)}</span>\n      </div>\n      <pre class="console-entry-body${isError ? " is-error" : ""}">${escapeHtml(text || "(\u65E0\u8F93\u51FA)")}</pre>\n    `;\n    output.appendChild(entry);\n    output.scrollTop = output.scrollHeight;\n  }\n\n  function setCommandMode(mode) {\n    state.commandMode = mode;\n    $("btn-mode-shell").classList.toggle("active", mode === "shell");\n    $("btn-mode-adb").classList.toggle("active", mode === "adb");\n    updateConsolePromptPrefix();\n  }\n\n  async function runConsoleCommand(overrideMode, overrideCmd) {\n    const mode = overrideMode || state.commandMode;\n    const inputEl = $("command-input");\n    const cmd = (overrideCmd !== undefined ? overrideCmd : inputEl.value).trim();\n    if (!cmd) {\n      return;\n    }\n\n    if (overrideMode) {\n      setCommandMode(overrideMode);\n    }\n    if (overrideCmd === undefined) {\n      state.commandHistory.unshift(cmd);\n      if (state.commandHistory.length > 50) state.commandHistory.pop();\n      state.historyIndex = -1;\n      inputEl.value = "";\n    }\n\n    $("btn-run-command").classList.add("hidden");\n    $("btn-abort-command").classList.remove("hidden");\n\n    try {\n      const res = await apiJson("/api/command/exec", {\n        method: "POST",\n        body: JSON.stringify({ mode, command: cmd }),\n      });\n      const statusText = res.timedOut\n        ? "\u8D85\u65F6"\n        : res.exitCode !== null && res.exitCode !== 0\n          ? `exit=${res.exitCode}`\n          : "OK";\n      appendConsoleEntry(\n        res.normalizedCommand,\n        `${mode.toUpperCase()} \xB7 ${statusText} \xB7 ${res.durationMs}ms`,\n        res.output,\n        res.timedOut || (res.exitCode !== null && res.exitCode !== 0),\n      );\n    } catch (err) {\n      appendConsoleEntry(`${mode}: ${cmd}`, "\u9519\u8BEF", err.message, true);\n      showToast(err.message, "error");\n    } finally {\n      $("btn-run-command").classList.remove("hidden");\n      $("btn-abort-command").classList.add("hidden");\n    }\n  }\n\n  // ---- \u622A\u5C4F\u9884\u89C8 ----\n\n  async function openScreenshotModal() {\n    if (!ensureDeviceConnectedForAction()) {\n      return;\n    }\n    openModal("modal-screenshot");\n    $("screenshot-saved-path").textContent = "\u6B63\u5728\u4ECE\u8BBE\u5907\u6293\u53D6 PNG \u622A\u5C4F...";\n    try {\n      const resp = await fetch(`/api/devices/screenshot?t=${Date.now()}`);\n      if (!resp.ok) {\n        const err = await resp.json().catch(() => ({}));\n        throw new Error(err.error || `\u622A\u5C4F\u5931\u8D25 (${resp.status})`);\n      }\n      const savedPath = decodeURIComponent(resp.headers.get("X-Saved-Path") || "");\n      const blob = await resp.blob();\n      if (state.screenshotObjectUrl) {\n        URL.revokeObjectURL(state.screenshotObjectUrl);\n      }\n      state.screenshotObjectUrl = URL.createObjectURL(blob);\n      $("screenshot-preview-img").src = state.screenshotObjectUrl;\n      $("btn-screenshot-download").href = state.screenshotObjectUrl;\n      $("screenshot-saved-path").textContent = savedPath ? `\u5DF2\u4FDD\u5B58\u81F3\uFF1A${savedPath}` : "\u622A\u5C4F\u6210\u529F";\n    } catch (err) {\n      $("screenshot-saved-path").textContent = `\u622A\u5C4F\u5931\u8D25\uFF1A${err.message}`;\n      showToast(err.message, "error");\n    }\n  }\n\n  // ---- V8 \u534F\u8BAE\u6293\u5305\u89C6\u56FE\uFF08\u5168\u90E8\u52A8\u6001\u5185\u5BB9\u5747\u4F7F\u7528 textContent \u5B89\u5168\u6E32\u67D3\uFF09 ----\n\n  function switchWorkspaceTab(tab) {\n    state.activeTab = tab === "v8" ? "v8" : "logcat";\n    const isLogcat = state.activeTab === "logcat";\n\n    $("tab-logcat").classList.toggle("active", isLogcat);\n    $("tab-logcat").setAttribute("aria-selected", String(isLogcat));\n    $("tab-v8").classList.toggle("active", !isLogcat);\n    $("tab-v8").setAttribute("aria-selected", String(!isLogcat));\n\n    $("panel-logcat").classList.toggle("hidden", !isLogcat);\n    $("panel-v8").classList.toggle("hidden", isLogcat);\n\n    if (isLogcat) {\n      $("v8-detail-drawer").classList.add("hidden");\n      scheduleVirtualRender(true);\n    } else {\n      $("detail-drawer").classList.add("hidden");\n    }\n    syncWorkspaceBackdrop();\n  }\n\n  function formatV8Time(ts) {\n    if (!ts) return "-";\n    const d = new Date(ts);\n    if (Number.isNaN(d.getTime())) return "-";\n    const hh = String(d.getHours()).padStart(2, "0");\n    const mi = String(d.getMinutes()).padStart(2, "0");\n    const ss = String(d.getSeconds()).padStart(2, "0");\n    const ms = String(d.getMilliseconds()).padStart(3, "0");\n    return `${hh}:${mi}:${ss}.${ms}`;\n  }\n\n  function parseV8WhitelistInput() {\n    const raw = $("v8-whitelist").value.trim();\n    if (!raw) return [...DEFAULT_V8_WHITELIST];\n    return [...new Set(raw.split(",").map((s) => s.trim()).filter(Boolean))];\n  }\n\n  function renderV8WhitelistPills(snapshot) {\n    const container = $("v8-whitelist-pills");\n    if (!container) return;\n    const configured =\n      snapshot?.options?.httpWhitelist && snapshot.options.httpWhitelist.length > 0\n        ? snapshot.options.httpWhitelist\n        : parseV8WhitelistInput();\n    const hits = snapshot?.whitelistHits || {};\n    const keys = [...new Set([...configured, ...Object.keys(hits)])];\n\n    const frag = document.createDocumentFragment();\n    for (const key of keys) {\n      const count = Number(hits[key] || 0);\n      const pill = document.createElement("span");\n      pill.className = `v8-wl-pill${count > 0 ? " hit" : ""}`;\n      pill.textContent = count > 0 ? `${key} (${count})` : key;\n      pill.title = count > 0 ? `\u767D\u540D\u5355\u547D\u4E2D ${count} \u6B21\uFF08\u5B8C\u6574\u843D\u76D8\u672A\u622A\u65AD\uFF09` : "\u5C1A\u672A\u547D\u4E2D";\n      frag.appendChild(pill);\n    }\n    container.replaceChildren(frag);\n  }\n\n  function applyV8State(snapshot, syncInputs = false) {\n    if (!snapshot) return;\n    state.v8State = snapshot;\n\n    const statusMeta = V8_STATUS_MAP[snapshot.status] || V8_STATUS_MAP.idle;\n    const badge = $("v8-status-badge");\n    badge.textContent = statusMeta.label;\n    badge.className = statusMeta.badgeClass;\n\n    const dot = $("v8-tab-dot");\n    dot.className = `tab-status-dot ${statusMeta.dotClass}`;\n    dot.title = `V8 \u72B6\u6001\uFF1A${statusMeta.label}`;\n\n    const toggleBtn = $("btn-v8-toggle");\n    const isRunning =\n      Boolean(snapshot.capturing) ||\n      snapshot.status === "forwarding" ||\n      snapshot.status === "waiting_target" ||\n      snapshot.status === "capturing" ||\n      snapshot.status === "reconnecting" ||\n      snapshot.status === "stopping";\n    if (isRunning) {\n      toggleBtn.textContent =\n        snapshot.status === "stopping" ? "\u6B63\u5728\u5378\u8F7D\u8FD8\u539F..." : "\u505C\u6B62\u5E76\u5378\u8F7D Hook";\n      toggleBtn.className = "btn btn-sm btn-danger";\n      toggleBtn.disabled = snapshot.status === "stopping";\n    } else {\n      toggleBtn.textContent = "\u5F00\u59CB V8 \u6293\u5305";\n      toggleBtn.className = "btn btn-sm btn-primary";\n      toggleBtn.disabled = false;\n    }\n\n    $("v8-stat-local-port").textContent =\n      snapshot.localPort > 0 ? `\u672C\u5730\u7AEF\u53E3: ${snapshot.localPort}` : "\u672C\u5730\u7AEF\u53E3: -";\n    $("v8-stat-epoch").textContent = `epoch: ${snapshot.epoch ?? 0}`;\n    $("v8-stat-http").textContent =\n      `HTTP: ${snapshot.httpReqCount ?? 0} req / ${snapshot.httpResCount ?? 0} res`;\n    $("v8-stat-ws").textContent =\n      `WS: ${snapshot.wsActiveConns ?? 0} \u6D3B\u8DC3 / ${snapshot.wsFrameCount ?? 0} \u5E27`;\n    $("v8-stat-total").textContent = `\u603B\u4E8B\u4EF6: ${snapshot.totalEvents ?? 0}`;\n\n    const halfCount = Number(snapshot.halfPacketWarnings || 0);\n    const halfEl = $("v8-stat-half-packet");\n    halfEl.textContent = `\u534A\u5305\u544A\u8B66: ${halfCount}`;\n    halfEl.className = `v8-metric v8-half-badge${halfCount > 0 ? " warn" : ""}`;\n\n    const errBanner = $("v8-error-banner");\n    if (snapshot.lastError) {\n      errBanner.textContent = `\u9519\u8BEF\uFF1A${snapshot.lastError}`;\n      errBanner.classList.remove("hidden");\n    } else {\n      errBanner.textContent = "";\n      errBanner.classList.add("hidden");\n    }\n\n    if (syncInputs && snapshot.options) {\n      if (snapshot.options.remotePort) {\n        $("v8-remote-port").value = String(snapshot.options.remotePort);\n      }\n      if (typeof snapshot.options.packageName === "string") {\n        $("v8-package-name").value = snapshot.options.packageName;\n      }\n      if (typeof snapshot.options.coldStart === "boolean") {\n        $("v8-cold-start").checked = snapshot.options.coldStart;\n      }\n      if (snapshot.options.wsFraming) {\n        $("v8-ws-framing").value = snapshot.options.wsFraming;\n      }\n      if (snapshot.options.connectMode) {\n        $("v8-connect-mode").value = snapshot.options.connectMode;\n      }\n      if (Array.isArray(snapshot.options.httpWhitelist) && snapshot.options.httpWhitelist.length > 0) {\n        $("v8-whitelist").value = snapshot.options.httpWhitelist.join(",");\n      }\n    }\n\n    renderV8WhitelistPills(snapshot);\n  }\n\n  function matchesV8KindFilter(ev, kindFilter) {\n    if (kindFilter === "all") return true;\n    if (kindFilter === "http") return ev.kind === "xhr_req" || ev.kind === "xhr_res";\n    if (kindFilter === "ws") {\n      return ev.kind === "ws_open" || ev.kind === "ws_frame" || ev.kind === "ws_close";\n    }\n    if (kindFilter === "lifecycle") return ev.kind === "lifecycle";\n    if (kindFilter === "mark") return ev.kind === "stage_mark";\n    if (kindFilter === "error") return ev.kind === "hook_error";\n    return true;\n  }\n\n  function formatV8Target(ev) {\n    if (ev.kind === "stage_mark") return ev.label || ev.title || "\u9636\u6BB5\u4E66\u7B7E";\n    if (ev.url) return ev.connId ? `${ev.connId} \xB7 ${ev.url}` : ev.url;\n    if (ev.connId) return ev.connId;\n    if (ev.reqId) return ev.reqId;\n    return ev.title || ev.kind;\n  }\n\n  function formatV8Summary(ev) {\n    const parts = [];\n    if (typeof ev.status === "number") parts.push(`HTTP ${ev.status}`);\n    if (ev.method) parts.push(ev.method);\n    if (ev.dir) parts.push(ev.dir === "send" ? "\u2191send" : "\u2193recv");\n    if (typeof ev.byteLength === "number") parts.push(`${ev.byteLength}B`);\n    if (ev.truncated) parts.push("\u622A\u65AD");\n    if (ev.frameHint) {\n      const fh = ev.frameHint;\n      parts.push(\n        `${fh.format}:${fh.framesDecoded}f${fh.pendingBytes > 0 ? `+${fh.pendingBytes}B` : ""}${fh.truncatedWarning ? "\u26A0" : ""}`,\n      );\n    }\n    if (parts.length > 0) return parts.join(" \xB7 ");\n    return ev.summary || "";\n  }\n\n  function buildV8EventMatcher() {\n    const kindFilter = state.v8KindFilter;\n    const hideGet = state.v8HideGet;\n    const hidePost = state.v8HidePost;\n    const connFilter = state.v8ConnFilter.trim().toLowerCase();\n    const keyword = state.v8KeywordFilter.trim().toLowerCase();\n\n    return (ev) => {\n      if (!matchesV8KindFilter(ev, kindFilter)) return false;\n      if ((hideGet || hidePost) && (ev.kind === "xhr_req" || ev.kind === "xhr_res")) {\n        const m = String(ev.method || (ev.reqId && state.v8ReqMethodMap.get(ev.reqId)) || "").toUpperCase();\n        if (hideGet && m === "GET") return false;\n        if (hidePost && m === "POST") return false;\n      }\n      if (connFilter) {\n        const cid = String(ev.connId || ev.reqId || "").toLowerCase();\n        if (!cid.includes(connFilter)) return false;\n      }\n      if (keyword) {\n        const hay = `${ev.kind} ${ev.title || ""} ${ev.summary || ""} ${ev.url || ""} ${ev.connId || ""} ${ev.reqId || ""} ${ev.label || ""} ${ev.preview || ""}`.toLowerCase();\n        if (!hay.includes(keyword)) return false;\n      }\n      return true;\n    };\n  }\n\n  function createV8RowElement(ev) {\n    const tr = document.createElement("tr");\n    tr.dataset.seq = String(ev.hostSeq);\n    tr.className = `v8-row${ev.kind === "stage_mark" ? " is-mark" : ""}${ev.kind === "hook_error" ? " is-error" : ""}${state.v8SelectedSeq === ev.hostSeq ? " selected" : ""}`;\n\n    const tdSeq = document.createElement("td");\n    tdSeq.className = "mono";\n    tdSeq.textContent = String(ev.hostSeq);\n\n    const tdTime = document.createElement("td");\n    tdTime.className = "mono";\n    tdTime.textContent = formatV8Time(ev.hostTs);\n\n    const tdKind = document.createElement("td");\n    const kindBadge = document.createElement("span");\n    kindBadge.className = `v8-kind-badge ${ev.kind}`;\n    kindBadge.textContent = ev.kind;\n    tdKind.appendChild(kindBadge);\n\n    const tdTarget = document.createElement("td");\n    const targetText = formatV8Target(ev);\n    const targetSpan = document.createElement("span");\n    targetSpan.textContent = targetText;\n    tdTarget.title = targetText;\n    tdTarget.appendChild(targetSpan);\n    if (ev.whitelisted) {\n      const wlTag = document.createElement("span");\n      wlTag.className = "v8-wl-tag";\n      wlTag.textContent = "WL";\n      wlTag.title = "\u767D\u540D\u5355\u547D\u4E2D\uFF08\u5B8C\u6574\u843D\u76D8\u672A\u622A\u65AD\uFF09";\n      tdTarget.appendChild(wlTag);\n    }\n\n    const tdSummary = document.createElement("td");\n    const summaryText = formatV8Summary(ev);\n    tdSummary.textContent = summaryText;\n    tdSummary.title = summaryText;\n\n    const tdPreview = document.createElement("td");\n    tdPreview.className = "mono";\n    const previewText = (ev.preview || ev.summary || "").replace(/\\s+/g, " ").slice(0, 240);\n    tdPreview.textContent = previewText;\n    tdPreview.title = previewText;\n\n    tr.append(tdSeq, tdTime, tdKind, tdTarget, tdSummary, tdPreview);\n    return tr;\n  }\n\n  function updateV8EmptyState() {\n    $("v8-stat-filtered").textContent =\n      `${state.v8FilteredEvents.length} / ${state.v8Events.length} \u6761`;\n    const emptyEl = $("v8-empty-state");\n    const emptyTextEl = $("v8-empty-text");\n    emptyEl.classList.toggle("hidden", state.v8FilteredEvents.length > 0);\n    if (state.v8FilteredEvents.length > 0) return;\n\n    if (state.v8Events.length > 0) {\n      emptyTextEl.textContent =\n        `\u5DF2\u7F13\u5B58 ${state.v8Events.length} \u6761 V8 \u4E8B\u4EF6\uFF0C\u4F46\u5747\u88AB\u5F53\u524D\u7C7B\u578B / connId / \u5173\u952E\u5B57\u7B5B\u9009\u9690\u85CF\u3002`;\n    } else if (state.v8State?.capturing) {\n      emptyTextEl.textContent =\n        "\u6B63\u5728\u7B49\u5F85\u76EE\u6807 V8 Inspector \u8FDE\u63A5\u6216\u7F51\u7EDC\u4E8B\u4EF6\uFF08XHR / WebSocket\uFF09...";\n    } else {\n      emptyTextEl.textContent =\n        "\u5728\u5DE6\u4FA7\u9009\u62E9\u4E00\u53F0\u5728\u7EBF Android \u8BBE\u5907\uFF0C\u786E\u8BA4 V8 Inspector \u7AEF\u53E3\uFF08\u9ED8\u8BA4 5959\uFF09\u540E\u70B9\u51FB\u300C\u5F00\u59CB V8 \u6293\u5305\u300D\u3002\u53EF\u52FE\u9009\u300C\u5F3A\u6740\u51B7\u542F\u52A8\u300D\u914D\u5408\u5305\u540D\u5148\u5EFA\u7ACB\u7AEF\u53E3\u8F6C\u53D1\u518D\u62C9\u8D77\u5E94\u7528\u3002";\n    }\n  }\n\n  function rerenderV8Table() {\n    const matcher = buildV8EventMatcher();\n    state.v8FilteredEvents = state.v8Events.filter(matcher);\n    const tbody = $("v8-tbody");\n    const frag = document.createDocumentFragment();\n    for (const ev of state.v8FilteredEvents) {\n      frag.appendChild(createV8RowElement(ev));\n    }\n    tbody.replaceChildren(frag);\n    updateV8EmptyState();\n    if (!state.v8Paused) {\n      const vp = $("v8-viewport");\n      vp.scrollTop = vp.scrollHeight;\n    }\n  }\n\n  function appendV8EventsBatch(events) {\n    if (!Array.isArray(events) || events.length === 0) return;\n    const fresh = [];\n    for (const ev of events) {\n      if (!ev || typeof ev.hostSeq !== "number") continue;\n      if (state.v8EventSeqs.has(ev.hostSeq)) continue;\n      state.v8EventSeqs.add(ev.hostSeq);\n      if (ev.kind === "xhr_req" && ev.reqId && ev.method) {\n        if (state.v8ReqMethodMap.size >= MAX_V8_EVENTS_IN_UI * 2) {\n          state.v8ReqMethodMap.clear();\n        }\n        state.v8ReqMethodMap.set(ev.reqId, String(ev.method).toUpperCase());\n      }\n      state.v8Events.push(ev);\n      fresh.push(ev);\n    }\n    if (fresh.length === 0) return;\n\n    const overflow = state.v8Events.length - MAX_V8_EVENTS_IN_UI;\n    if (overflow > 0) {\n      const dropped = state.v8Events.splice(0, overflow);\n      for (const item of dropped) {\n        state.v8EventSeqs.delete(item.hostSeq);\n      }\n      rerenderV8Table();\n      return;\n    }\n\n    const matcher = buildV8EventMatcher();\n    const tbody = $("v8-tbody");\n    const frag = document.createDocumentFragment();\n    let added = 0;\n    for (const ev of fresh) {\n      if (matcher(ev)) {\n        state.v8FilteredEvents.push(ev);\n        frag.appendChild(createV8RowElement(ev));\n        added++;\n      }\n    }\n    if (added > 0) {\n      tbody.appendChild(frag);\n      if (!state.v8Paused) {\n        const vp = $("v8-viewport");\n        vp.scrollTop = vp.scrollHeight;\n      }\n    }\n    updateV8EmptyState();\n  }\n\n  function selectV8EventDetail(ev) {\n    state.v8SelectedSeq = ev.hostSeq;\n    document.querySelectorAll(".v8-row.selected").forEach((el) => el.classList.remove("selected"));\n    const row = document.querySelector(`.v8-row[data-seq="${ev.hostSeq}"]`);\n    if (row) row.classList.add("selected");\n\n    const metaObj = {\n      hostSeq: ev.hostSeq,\n      hostTs: ev.hostTs,\n      time: formatV8Time(ev.hostTs),\n      epoch: ev.epoch,\n      seq: ev.seq,\n      kind: ev.kind,\n      title: ev.title,\n      summary: ev.summary,\n      whitelisted: ev.whitelisted,\n      reqId: ev.reqId,\n      connId: ev.connId,\n      dir: ev.dir,\n      method: ev.method,\n      url: ev.url,\n      status: ev.status,\n      byteLength: ev.byteLength,\n      truncated: ev.truncated,\n      label: ev.label,\n    };\n    $("v8-detail-meta").textContent = JSON.stringify(metaObj, null, 2);\n\n    const headersWrap = $("v8-detail-headers-wrap");\n    if (ev.headers && Object.keys(ev.headers).length > 0) {\n      $("v8-detail-headers").textContent = JSON.stringify(ev.headers, null, 2);\n      headersWrap.classList.remove("hidden");\n    } else {\n      headersWrap.classList.add("hidden");\n    }\n\n    const fhWrap = $("v8-detail-framehint-wrap");\n    if (ev.frameHint) {\n      $("v8-detail-framehint").textContent = JSON.stringify(ev.frameHint, null, 2);\n      fhWrap.classList.remove("hidden");\n    } else {\n      fhWrap.classList.add("hidden");\n    }\n\n    const previewWrap = $("v8-detail-preview-wrap");\n    if (ev.preview) {\n      $("v8-detail-preview").textContent = ev.preview;\n      previewWrap.classList.remove("hidden");\n    } else {\n      previewWrap.classList.add("hidden");\n    }\n\n    const isLarge = Boolean(ev.truncated) || Number(ev.byteLength || 0) > 4096;\n    $("v8-detail-truncated-hint").classList.toggle("hidden", !isLarge);\n\n    $("btn-v8-detail-copy-meta").onclick = () => {\n      void navigator.clipboard.writeText(JSON.stringify(ev, null, 2));\n      showToast("\u5DF2\u590D\u5236\u4E8B\u4EF6\u6458\u8981 JSON");\n    };\n    $("btn-v8-detail-copy-preview").onclick = () => {\n      void navigator.clipboard.writeText(ev.preview || ev.summary || "");\n      showToast("\u5DF2\u590D\u5236\u9884\u89C8\u6587\u672C");\n    };\n\n    $("detail-drawer").classList.add("hidden");\n    $("v8-detail-drawer").classList.remove("hidden");\n    syncWorkspaceBackdrop();\n  }\n\n  async function triggerV8Mark(label) {\n    const clean = String(label || "").trim();\n    if (!clean) {\n      showToast("\u8BF7\u8F93\u5165\u9636\u6BB5\u4E66\u7B7E\u540D\u79F0\u3002", "warn");\n      return;\n    }\n    try {\n      const syncLogcat = Boolean($("v8-sync-logcat").checked);\n      await apiJson("/api/v8/mark", {\n        method: "POST",\n        body: JSON.stringify({ label: clean, syncLogcat }),\n      });\n      showToast(syncLogcat ? `\u5DF2\u6253\u6807\uFF1A${clean}\uFF08\u5DF2\u5C1D\u8BD5\u540C\u6B65 Logcat\uFF09` : `\u5DF2\u6253\u6807\uFF1A${clean}`);\n    } catch (err) {\n      showToast(err.message, "error");\n    }\n  }\n\n  function downloadV8Jsonl() {\n    if (!state.v8State?.outFilePath) {\n      showToast("\u5F53\u524D\u5C1A\u672A\u751F\u6210 raw_events.jsonl \u6587\u4EF6\u3002", "warn");\n      return;\n    }\n    window.location.href = "/api/v8/download";\n  }\n\n  // ---- \u4E8B\u4EF6\u7ED1\u5B9A\u4E0E SSE \u521D\u59CB\u5316 ----\n\n  function bindEvents() {\n    $("tab-logcat").addEventListener("click", () => switchWorkspaceTab("logcat"));\n    $("tab-v8").addEventListener("click", () => switchWorkspaceTab("v8"));\n\n    // V8 \u534F\u8BAE\u6293\u5305\u63A7\u5236\u4E0E\u4EA4\u4E92\n    $("btn-v8-sync-pkg").addEventListener("click", () => {\n      const pkg = $("pkg-action-input").value.trim() || $("filter-package").value.trim();\n      if (!pkg) {\n        showToast("\u5DE6\u4FA7\u5E94\u7528\u7BA1\u7406\u6216 Logcat \u5305\u540D\u8FC7\u6EE4\u6846\u4E3A\u7A7A\u3002", "warn");\n        return;\n      }\n      $("v8-package-name").value = pkg;\n      showToast(`\u5DF2\u540C\u6B65\u5305\u540D\uFF1A${pkg}`);\n    });\n\n    $("btn-v8-toggle").addEventListener("click", async () => {\n      const running = Boolean(\n        state.v8State?.capturing ||\n          ["forwarding", "waiting_target", "capturing", "reconnecting"].includes(\n            state.v8State?.status,\n          ),\n      );\n      try {\n        if (running) {\n          const res = await apiJson("/api/v8/stop", { method: "POST" });\n          applyV8State(res.state);\n          showToast("\u5DF2\u505C\u6B62 V8 \u6293\u5305\u5E76\u5378\u8F7D Hook");\n        } else {\n          if (!ensureDeviceConnectedForAction()) return;\n          const remotePort = Number($("v8-remote-port").value) || 5959;\n          const packageName = $("v8-package-name").value.trim();\n          const coldStart = Boolean($("v8-cold-start").checked);\n          const wsFraming = $("v8-ws-framing").value || "auto";\n          const connectMode = $("v8-connect-mode").value || "auto";\n          const httpWhitelist = parseV8WhitelistInput();\n          const res = await apiJson("/api/v8/start", {\n            method: "POST",\n            body: JSON.stringify({\n              serial: state.snapshot?.selectedSerial || "",\n              remotePort,\n              packageName: packageName || undefined,\n              coldStart,\n              wsFraming,\n              connectMode,\n              httpWhitelist,\n            }),\n          });\n          applyV8State(res.state);\n          showToast("\u5DF2\u542F\u52A8 V8 \u534F\u8BAE\u6293\u5305");\n        }\n      } catch (err) {\n        showToast(err.message, "error");\n      }\n    });\n\n    $("btn-v8-download").addEventListener("click", downloadV8Jsonl);\n    $("btn-v8-detail-download").addEventListener("click", downloadV8Jsonl);\n\n    $("btn-v8-clear").addEventListener("click", async () => {\n      try {\n        await apiJson("/api/v8/clear", { method: "POST" });\n        state.v8Events = [];\n        state.v8EventSeqs.clear();\n        state.v8ReqMethodMap.clear();\n        state.v8FilteredEvents = [];\n        state.v8SelectedSeq = null;\n        $("v8-tbody").replaceChildren();\n        $("v8-detail-drawer").classList.add("hidden");\n        updateV8EmptyState();\n        syncWorkspaceBackdrop();\n        showToast("\u5DF2\u6E05\u5C4F V8 \u4E8B\u4EF6\u6D41\uFF08\u78C1\u76D8 raw_events.jsonl \u4E0D\u53D7\u5F71\u54CD\uFF09");\n      } catch (err) {\n        showToast(err.message, "error");\n      }\n    });\n\n    document.querySelectorAll(".v8-quick-mark").forEach((btn) => {\n      btn.addEventListener("click", () => void triggerV8Mark(btn.dataset.v8Mark));\n    });\n\n    $("btn-v8-mark").addEventListener("click", async () => {\n      const label = $("v8-mark-input").value.trim();\n      await triggerV8Mark(label);\n      if (label) $("v8-mark-input").value = "";\n    });\n    $("v8-mark-input").addEventListener("keydown", (e) => {\n      if (e.key === "Enter") {\n        e.preventDefault();\n        void $("btn-v8-mark").click();\n      }\n    });\n\n    document.querySelectorAll(".v8-kind-btn").forEach((btn) => {\n      btn.addEventListener("click", () => {\n        state.v8KindFilter = btn.dataset.kind || "all";\n        document.querySelectorAll(".v8-kind-btn").forEach((el) => {\n          el.classList.toggle("active", el === btn);\n        });\n        rerenderV8Table();\n      });\n    });\n\n    $("v8-hide-get").addEventListener("change", (e) => {\n      state.v8HideGet = Boolean(e.target.checked);\n      rerenderV8Table();\n    });\n\n    $("v8-hide-post").addEventListener("change", (e) => {\n      state.v8HidePost = Boolean(e.target.checked);\n      rerenderV8Table();\n    });\n\n    let v8FilterTimer = null;\n    const scheduleV8Rerender = () => {\n      if (v8FilterTimer !== null) clearTimeout(v8FilterTimer);\n      v8FilterTimer = setTimeout(() => {\n        v8FilterTimer = null;\n        rerenderV8Table();\n      }, 120);\n    };\n\n    $("v8-filter-conn").addEventListener("input", (e) => {\n      state.v8ConnFilter = e.target.value;\n      scheduleV8Rerender();\n    });\n    $("v8-filter-keyword").addEventListener("input", (e) => {\n      state.v8KeywordFilter = e.target.value;\n      scheduleV8Rerender();\n    });\n    $("v8-whitelist").addEventListener("input", () => {\n      renderV8WhitelistPills(state.v8State);\n    });\n\n    $("btn-v8-pause").addEventListener("click", () => {\n      state.v8Paused = !state.v8Paused;\n      const btn = $("btn-v8-pause");\n      btn.textContent = state.v8Paused ? "\u6062\u590D\u6EDA\u52A8" : "\u6682\u505C\u6EDA\u52A8";\n      btn.classList.toggle("btn-active", state.v8Paused);\n      if (!state.v8Paused) {\n        const vp = $("v8-viewport");\n        vp.scrollTop = vp.scrollHeight;\n      }\n    });\n\n    $("v8-tbody").addEventListener("click", (e) => {\n      const row = e.target.closest("tr.v8-row");\n      if (!row) return;\n      const seq = Number(row.dataset.seq);\n      const ev = state.v8Events.find((item) => item.hostSeq === seq);\n      if (ev) selectV8EventDetail(ev);\n    });\n\n    $("btn-close-v8-detail").addEventListener("click", () => {\n      $("v8-detail-drawer").classList.add("hidden");\n      syncWorkspaceBackdrop();\n    });\n\n    $("btn-toggle-sidebar").addEventListener("click", () => {\n      const collapsed = $("sidebar").classList.toggle("collapsed");\n      if (!isDrawerMode()) {\n        state.userCollapsedSidebarDesktop = collapsed;\n      }\n      syncWorkspaceBackdrop();\n    });\n\n    const workspaceBackdrop = $("workspace-backdrop");\n    if (workspaceBackdrop) {\n      workspaceBackdrop.addEventListener("click", () => {\n        if (isDrawerMode()) {\n          $("sidebar").classList.add("collapsed");\n        }\n        $("detail-drawer").classList.add("hidden");\n        $("v8-detail-drawer").classList.add("hidden");\n        syncWorkspaceBackdrop();\n      });\n    }\n\n    $("btn-refresh-devices").addEventListener("click", async () => {\n      try {\n        const res = await apiJson("/api/devices/refresh", { method: "POST" });\n        applySnapshot(res.state);\n        showToast(`\u5DF2\u5237\u65B0\u8BBE\u5907\u5217\u8868\uFF08\u5171 ${res.devices.length} \u53F0\uFF09`);\n      } catch (err) {\n        showToast(err.message, "error");\n      }\n    });\n\n    $("btn-refresh-details").addEventListener("click", () => void loadDeviceDetails(false));\n\n    $("btn-capture-toggle").addEventListener("click", async () => {\n      try {\n        if (state.snapshot?.capturing) {\n          const res = await apiJson("/api/capture/stop", { method: "POST" });\n          applySnapshot(res.state);\n          showToast("\u5DF2\u505C\u6B62\u91C7\u96C6\u5E76\u5237\u76D8\u4FDD\u5B58");\n        } else {\n          if (!ensureDeviceConnectedForAction()) return;\n          const res = await apiJson("/api/capture/start", { method: "POST" });\n          applySnapshot(res.state);\n          showToast("\u5DF2\u5F00\u59CB\u5B9E\u65F6\u91C7\u96C6");\n        }\n      } catch (err) {\n        showToast(err.message, "error");\n      }\n    });\n\n    // \u8FC7\u6EE4\u4E0E\u7EA7\u522B\n    document.querySelectorAll(".level-btn").forEach((btn) => {\n      btn.addEventListener("click", () => {\n        setDraftLevel(btn.dataset.level);\n        rerenderAllLogs();\n      });\n    });\n\n    $("btn-apply-filter").addEventListener("click", async () => {\n      const buffers = ["main", "crash", "system", "events"].filter((b) => $(`buf-${b}`).checked);\n      const tags = $("filter-tags")\n        .value.split(",")\n        .map((t) => t.trim())\n        .filter(Boolean);\n      try {\n        const res = await apiJson("/api/capture/filter", {\n          method: "POST",\n          body: JSON.stringify({\n            packageName: $("filter-package").value.trim(),\n            includeSubprocesses: $("filter-subproc").checked,\n            sinceNow: $("filter-since-now").checked,\n            tags,\n            minLevel: state.filterDraftLevel,\n            buffers,\n            restart: true,\n          }),\n        });\n        applySnapshot(res.state);\n        showToast("\u5DF2\u5E94\u7528\u91C7\u96C6\u8FC7\u6EE4\u6761\u4EF6");\n      } catch (err) {\n        showToast(err.message, "error");\n      }\n    });\n\n    let searchDebounceTimer = null;\n    const scheduleRerender = () => {\n      if (searchDebounceTimer !== null) {\n        clearTimeout(searchDebounceTimer);\n      }\n      searchDebounceTimer = setTimeout(() => {\n        searchDebounceTimer = null;\n        rerenderAllLogs();\n      }, 150);\n    };\n\n    $("search-keyword").addEventListener("input", (e) => {\n      state.searchKeyword = e.target.value;\n      scheduleRerender();\n    });\n    $("search-regex").addEventListener("change", (e) => {\n      state.searchRegex = e.target.checked;\n      rerenderAllLogs();\n    });\n    $("search-exclude").addEventListener("input", (e) => {\n      state.searchExclude = e.target.value;\n      scheduleRerender();\n    });\n\n    // \u865A\u62DF\u5217\u8868\u6EDA\u52A8\u76D1\u542C\n    $("log-viewport").addEventListener(\n      "scroll",\n      () => scheduleVirtualRender(false),\n      { passive: true },\n    );\n\n    // \u65E5\u5FD7\u884C\u70B9\u51FB\u4E8B\u4EF6\u59D4\u6258\uFF08\u907F\u514D\u4E3A\u6BCF\u884C\u5355\u72EC\u7ED1\u5B9A\u76D1\u542C\u5668\uFF09\n    $("log-tbody").addEventListener("click", (e) => {\n      const row = e.target.closest("tr.log-row");\n      if (!row) return;\n      const item = state.logById.get(Number(row.dataset.id));\n      if (item) {\n        selectLogDetail(item);\n      }\n    });\n\n    $("btn-toggle-pause").addEventListener("click", () => {\n      state.paused = !state.paused;\n      const btn = $("btn-toggle-pause");\n      btn.textContent = state.paused ? "\u6062\u590D\u6EDA\u52A8" : "\u6682\u505C\u6EDA\u52A8";\n      btn.classList.toggle("btn-active", state.paused);\n      if (!state.paused) {\n        state.unseenWhilePaused = 0;\n        $("btn-jump-latest").classList.add("hidden");\n        scrollLogsToBottom();\n      }\n    });\n\n    $("btn-jump-latest").addEventListener("click", () => {\n      state.paused = false;\n      state.unseenWhilePaused = 0;\n      $("btn-toggle-pause").textContent = "\u6682\u505C\u6EDA\u52A8";\n      $("btn-toggle-pause").classList.remove("btn-active");\n      $("btn-jump-latest").classList.add("hidden");\n      scrollLogsToBottom();\n    });\n\n    $("btn-insert-mark").addEventListener("click", async () => {\n      const label = window.prompt("\u8F93\u5165\u4E66\u7B7E\u6807\u8BB0\u5907\u6CE8\uFF08\u53EF\u7559\u7A7A\uFF09\uFF1A", "\u590D\u73B0\u64CD\u4F5C\u8D77\u70B9");\n      if (label === null) return;\n      try {\n        await apiJson("/api/capture/mark", {\n          method: "POST",\n          body: JSON.stringify({ label }),\n        });\n        showToast("\u5DF2\u63D2\u5165\u65F6\u95F4\u6807\u8BB0");\n      } catch (err) {\n        showToast(err.message, "error");\n      }\n    });\n\n    $("btn-clear-logs").addEventListener("click", async () => {\n      try {\n        await apiJson("/api/capture/clear", { method: "POST" });\n      } catch (err) {\n        showToast(err.message, "error");\n      }\n    });\n\n    $("btn-export-view").addEventListener("click", () => {\n      if (state.filteredLogs.length === 0) {\n        showToast("\u5F53\u524D\u7B5B\u9009\u89C6\u56FE\u6CA1\u6709\u53EF\u5BFC\u51FA\u7684\u65E5\u5FD7\u3002", "warn");\n        return;\n      }\n      const text = state.filteredLogs.map((i) => i.raw).join("\\n") + "\\n";\n      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });\n      const url = URL.createObjectURL(blob);\n      const a = document.createElement("a");\n      a.href = url;\n      a.download = `logcatapult_view_${Date.now()}.log`;\n      a.click();\n      URL.revokeObjectURL(url);\n    });\n\n    $("btn-download-logfile").addEventListener("click", () => {\n      if (!state.snapshot?.activeLogFilePath) {\n        showToast("\u5F53\u524D\u5C1A\u672A\u751F\u6210\u843D\u76D8\u65E5\u5FD7\u6587\u4EF6\u3002", "warn");\n        return;\n      }\n      window.location.href = "/api/capture/download?kind=log";\n    });\n\n    $("btn-close-detail").addEventListener("click", () => {\n      $("detail-drawer").classList.add("hidden");\n      syncWorkspaceBackdrop();\n    });\n\n    // \u5E94\u7528\u7BA1\u7406\n    $("btn-load-packages").addEventListener("click", async () => {\n      if (!ensureDeviceConnectedForAction()) return;\n      try {\n        const res = await apiJson("/api/devices/packages");\n        const datalist = $("device-packages-datalist");\n        datalist.innerHTML = "";\n        for (const pkg of res.packages) {\n          const opt = document.createElement("option");\n          opt.value = pkg;\n          datalist.appendChild(opt);\n        }\n        showToast(`\u5DF2\u8BFB\u53D6 ${res.packages.length} \u4E2A\u7B2C\u4E09\u65B9\u5E94\u7528\u5305\u540D`);\n      } catch (err) {\n        showToast(err.message, "error");\n      }\n    });\n\n    $("btn-use-pkg-filter").addEventListener("click", () => {\n      const pkg = $("pkg-action-input").value.trim();\n      if (!pkg) return;\n      $("filter-package").value = pkg;\n      showToast(`\u5DF2\u586B\u5165\u5305\u540D\u8FC7\u6EE4\u6846\uFF1A${pkg}\uFF0C\u70B9\u51FB\u201C\u5E94\u7528\u91C7\u96C6\u6761\u4EF6\u201D\u751F\u6548`);\n    });\n\n    const invokePkgAction = async (action, label) => {\n      if (!ensureDeviceConnectedForAction()) return;\n      const pkg = $("pkg-action-input").value.trim() || $("filter-package").value.trim();\n      if (!pkg) {\n        showToast("\u8BF7\u5148\u8F93\u5165\u6216\u9009\u62E9\u76EE\u6807\u5E94\u7528\u5305\u540D\u3002", "warn");\n        return;\n      }\n      const doIt = async () => {\n        try {\n          const res = await apiJson("/api/devices/package-action", {\n            method: "POST",\n            body: JSON.stringify({ packageName: pkg, action }),\n          });\n          showToast(res.message || `${label}\u6210\u529F`);\n        } catch (err) {\n          showToast(err.message, "error");\n        }\n      };\n      if (action === "clear") {\n        askConfirm("\u786E\u8BA4\u6E05\u9664\u5E94\u7528\u6570\u636E", `\u5C06\u6C38\u4E45\u6E05\u9664 ${pkg} \u7684\u672C\u5730\u7F13\u5B58\u4E0E\u7528\u6237\u6570\u636E\uFF0C\u662F\u5426\u7EE7\u7EED\uFF1F`, doIt);\n      } else {\n        await doIt();\n      }\n    };\n\n    $("btn-pkg-start").addEventListener("click", () => void invokePkgAction("start", "\u542F\u52A8\u5E94\u7528"));\n    $("btn-pkg-stop").addEventListener("click", () => void invokePkgAction("force-stop", "\u5F3A\u884C\u505C\u6B62"));\n    $("btn-pkg-clear").addEventListener("click", () => void invokePkgAction("clear", "\u6E05\u9664\u6570\u636E"));\n    $("btn-pkg-info").addEventListener("click", () => void invokePkgAction("app-info", "\u6253\u5F00\u5E94\u7528\u8BE6\u60C5"));\n\n    // \u9065\u63A7\u6309\u952E\u4E0E\u6CE8\u5165\n    document.querySelectorAll("[data-key]").forEach((btn) => {\n      btn.addEventListener("click", async () => {\n        if (!ensureDeviceConnectedForAction()) return;\n        try {\n          const res = await apiJson("/api/devices/control", {\n            method: "POST",\n            body: JSON.stringify({ action: "key", value: btn.dataset.key }),\n          });\n          showToast(res.message);\n        } catch (err) {\n          showToast(err.message, "error");\n        }\n      });\n    });\n\n    $("btn-inject-text").addEventListener("click", async () => {\n      if (!ensureDeviceConnectedForAction()) return;\n      const text = $("input-inject-text").value;\n      if (!text) return;\n      try {\n        const res = await apiJson("/api/devices/control", {\n          method: "POST",\n          body: JSON.stringify({ action: "text", value: text }),\n        });\n        showToast(res.message);\n        $("input-inject-text").value = "";\n      } catch (err) {\n        showToast(err.message, "error");\n      }\n    });\n\n    $("btn-open-deeplink").addEventListener("click", async () => {\n      if (!ensureDeviceConnectedForAction()) return;\n      const uri = $("input-deeplink").value.trim();\n      if (!uri) return;\n      try {\n        const res = await apiJson("/api/devices/control", {\n          method: "POST",\n          body: JSON.stringify({ action: "deeplink", value: uri }),\n        });\n        showToast(res.message);\n      } catch (err) {\n        showToast(err.message, "error");\n      }\n    });\n\n    // \u8BBE\u5907\u7EF4\u62A4\n    $("btn-clear-device-logcat").addEventListener("click", async () => {\n      if (!ensureDeviceConnectedForAction()) return;\n      try {\n        const res = await apiJson("/api/devices/control", {\n          method: "POST",\n          body: JSON.stringify({ action: "clear-logcat" }),\n        });\n        showToast(res.message);\n      } catch (err) {\n        showToast(err.message, "error");\n      }\n    });\n\n    $("btn-enable-tcpip").addEventListener("click", async () => {\n      if (!ensureDeviceConnectedForAction()) return;\n      try {\n        const res = await apiJson("/api/devices/control", {\n          method: "POST",\n          body: JSON.stringify({ action: "tcpip5555" }),\n        });\n        showToast(res.message);\n      } catch (err) {\n        showToast(err.message, "error");\n      }\n    });\n\n    $("btn-reboot").addEventListener("click", () => {\n      if (!ensureDeviceConnectedForAction()) return;\n      askConfirm("\u786E\u8BA4\u91CD\u542F\u8BBE\u5907", "\u786E\u5B9A\u8981\u7ACB\u5373\u91CD\u542F\u5F53\u524D\u8FDE\u63A5\u7684 Android \u8BBE\u5907\u5417\uFF1F", async () => {\n        try {\n          const res = await apiJson("/api/devices/control", {\n            method: "POST",\n            body: JSON.stringify({ action: "reboot" }),\n          });\n          showToast(res.message);\n        } catch (err) {\n          showToast(err.message, "error");\n        }\n      });\n    });\n\n    $("btn-reboot-recovery").addEventListener("click", () => {\n      if (!ensureDeviceConnectedForAction()) return;\n      askConfirm("\u786E\u8BA4\u91CD\u542F\u81F3 Recovery", "\u786E\u5B9A\u8981\u5C06\u8BBE\u5907\u91CD\u542F\u8FDB\u5165 Recovery \u6A21\u5F0F\u5417\uFF1F", async () => {\n        try {\n          const res = await apiJson("/api/devices/control", {\n            method: "POST",\n            body: JSON.stringify({ action: "reboot-recovery" }),\n          });\n          showToast(res.message);\n        } catch (err) {\n          showToast(err.message, "error");\n        }\n      });\n    });\n\n    // \u83B7\u53D6\u5D29\u6E83\u65E5\u5FD7\n    $("btn-fetch-crash").addEventListener("click", () => void triggerFetchCrash());\n    $("btn-refetch-crash").addEventListener("click", () => void triggerFetchCrash());\n    $("btn-close-crash-modal").addEventListener("click", () => closeModal("modal-crash"));\n    $("crash-filter-pkg-only").addEventListener("change", renderCrashReport);\n    $("btn-toggle-crash-raw").addEventListener("click", () => {\n      state.showCrashRaw = !state.showCrashRaw;\n      renderCrashReport();\n    });\n    $("btn-download-crash").addEventListener("click", () => {\n      if (!state.crashReport?.savedPath) {\n        showToast("\u5C1A\u672A\u751F\u6210\u5D29\u6E83\u62A5\u544A\u3002", "warn");\n        return;\n      }\n      window.location.href = "/api/capture/download?kind=crash";\n    });\n\n    // \u65E0\u7EBF\u8FDE\u63A5\u5F39\u7A97\n    $("btn-wireless-modal").addEventListener("click", () => openModal("modal-wireless"));\n    $("btn-close-wireless-modal").addEventListener("click", () => closeModal("modal-wireless"));\n    $("btn-wireless-connect").addEventListener("click", async () => {\n      try {\n        const res = await apiJson("/api/devices/wireless", {\n          method: "POST",\n          body: JSON.stringify({\n            action: "connect",\n            address: $("wireless-address").value.trim(),\n          }),\n        });\n        showToast(res.message);\n      } catch (err) {\n        showToast(err.message, "error");\n      }\n    });\n    $("btn-wireless-disconnect").addEventListener("click", async () => {\n      try {\n        const res = await apiJson("/api/devices/wireless", {\n          method: "POST",\n          body: JSON.stringify({\n            action: "disconnect",\n            address: $("wireless-address").value.trim(),\n          }),\n        });\n        showToast(res.message);\n      } catch (err) {\n        showToast(err.message, "error");\n      }\n    });\n    $("btn-wireless-pair").addEventListener("click", async () => {\n      try {\n        const res = await apiJson("/api/devices/wireless", {\n          method: "POST",\n          body: JSON.stringify({\n            action: "pair",\n            address: $("wireless-pair-address").value.trim(),\n            code: $("wireless-pair-code").value.trim(),\n          }),\n        });\n        showToast(res.message);\n      } catch (err) {\n        showToast(err.message, "error");\n      }\n    });\n\n    // \u622A\u5C4F\u5F39\u7A97\n    $("btn-screenshot").addEventListener("click", () => void openScreenshotModal());\n    $("btn-screenshot-refresh").addEventListener("click", () => void openScreenshotModal());\n    $("btn-close-screenshot-modal").addEventListener("click", () => closeModal("modal-screenshot"));\n\n    // APK \u5B89\u88C5\u5F39\u7A97\n    const setApkFile = (file) => {\n      state.pendingApkFile = file || null;\n      if (file) {\n        const mb = (file.size / (1024 * 1024)).toFixed(2);\n        $("apk-selected-file").textContent = `\u5DF2\u9009\u62E9\uFF1A${file.name} (${mb} MB)`;\n        $("btn-apk-install-submit").disabled = false;\n      } else {\n        $("apk-selected-file").textContent = "\u901A\u8FC7 ADB sync \u7EAF\u534F\u8BAE\u63A8\u9001\u5E76\u8986\u76D6\u5B89\u88C5\uFF08pm install -r\uFF09";\n        $("btn-apk-install-submit").disabled = true;\n      }\n    };\n    $("btn-install-apk-modal").addEventListener("click", () => openModal("modal-apk"));\n    $("btn-close-apk-modal").addEventListener("click", () => closeModal("modal-apk"));\n    $("apk-dropzone").addEventListener("click", () => $("apk-file-input").click());\n    $("apk-file-input").addEventListener("change", (e) => setApkFile(e.target.files?.[0]));\n    $("apk-dropzone").addEventListener("dragover", (e) => {\n      e.preventDefault();\n      $("apk-dropzone").classList.add("dragover");\n    });\n    $("apk-dropzone").addEventListener("dragleave", () => {\n      $("apk-dropzone").classList.remove("dragover");\n    });\n    $("apk-dropzone").addEventListener("drop", (e) => {\n      e.preventDefault();\n      $("apk-dropzone").classList.remove("dragover");\n      const file = e.dataTransfer?.files?.[0];\n      if (file) setApkFile(file);\n    });\n    $("btn-apk-install-submit").addEventListener("click", async () => {\n      if (!ensureDeviceConnectedForAction() || !state.pendingApkFile) return;\n      const btn = $("btn-apk-install-submit");\n      btn.disabled = true;\n      btn.textContent = "\u63A8\u9001\u5B89\u88C5\u4E2D...";\n      try {\n        const file = state.pendingApkFile;\n        const resp = await fetch(\n          `/api/devices/install-apk?filename=${encodeURIComponent(file.name)}`,\n          {\n            method: "POST",\n            headers: { "Content-Type": "application/octet-stream" },\n            body: file,\n          },\n        );\n        const data = await resp.json().catch(() => ({}));\n        if (!resp.ok) throw new Error(data.error || `\u5B89\u88C5\u5931\u8D25 (${resp.status})`);\n        showToast(data.message || "APK \u5B89\u88C5\u6210\u529F");\n        closeModal("modal-apk");\n        setApkFile(null);\n      } catch (err) {\n        showToast(err.message, "error");\n      } finally {\n        btn.disabled = false;\n        btn.textContent = "\u5F00\u59CB\u5B89\u88C5";\n      }\n    });\n\n    // \u4E8C\u6B21\u786E\u8BA4\u5F39\u7A97\n    const closeConfirm = () => {\n      state.confirmCallback = null;\n      closeModal("modal-confirm");\n    };\n    $("btn-confirm-cancel").addEventListener("click", closeConfirm);\n    $("btn-confirm-cancel-x").addEventListener("click", closeConfirm);\n    $("btn-confirm-ok").addEventListener("click", async () => {\n      const cb = state.confirmCallback;\n      closeConfirm();\n      if (cb) await cb();\n    });\n\n    // \u5E95\u90E8\u547D\u4EE4\u6267\u884C\u53F0\n    $("btn-mode-shell").addEventListener("click", () => setCommandMode("shell"));\n    $("btn-mode-adb").addEventListener("click", () => setCommandMode("adb"));\n    $("btn-run-command").addEventListener("click", () => void runConsoleCommand());\n    $("btn-abort-command").addEventListener("click", async () => {\n      try {\n        await apiJson("/api/command/abort", { method: "POST" });\n      } catch (err) {\n        showToast(err.message, "error");\n      }\n    });\n    $("btn-clear-console").addEventListener("click", () => {\n      $("console-output").innerHTML =\n        \'<div class="console-entry-meta">\u5DF2\u6E05\u7A7A\u547D\u4EE4\u8F93\u51FA\u3002</div>\';\n    });\n    $("btn-toggle-console").addEventListener("click", () => {\n      const dock = $("command-console");\n      const collapsed = dock.classList.toggle("collapsed");\n      $("btn-toggle-console").textContent = collapsed ? "\u5C55\u5F00" : "\u6536\u8D77";\n    });\n    $("command-input").addEventListener("keydown", (e) => {\n      if (e.key === "Enter") {\n        e.preventDefault();\n        void runConsoleCommand();\n      } else if (e.key === "ArrowUp") {\n        if (state.commandHistory.length > 0 && state.historyIndex < state.commandHistory.length - 1) {\n          state.historyIndex++;\n          $("command-input").value = state.commandHistory[state.historyIndex];\n        }\n      } else if (e.key === "ArrowDown") {\n        if (state.historyIndex > 0) {\n          state.historyIndex--;\n          $("command-input").value = state.commandHistory[state.historyIndex];\n        } else {\n          state.historyIndex = -1;\n          $("command-input").value = "";\n        }\n      }\n    });\n\n    document.querySelectorAll("#console-presets .chip-btn").forEach((chip) => {\n      chip.addEventListener("click", () => {\n        setCommandMode(chip.dataset.mode);\n        $("command-input").value = chip.dataset.cmd;\n        void runConsoleCommand(chip.dataset.mode, chip.dataset.cmd);\n      });\n    });\n\n    // \u754C\u9762\u663E\u793A\u6BD4\u4F8B\u8C03\u8282\uFF0890% ~ 140%\uFF0C\u6301\u4E45\u5316\u5230 localStorage\uFF09\n    const ZOOM_STEPS = [90, 100, 110, 120, 130, 140];\n    const applyUiZoom = (pct, persist = true) => {\n      const clamped = ZOOM_STEPS.includes(pct) ? pct : 100;\n      state.uiZoom = clamped;\n      document.documentElement.style.zoom = `${clamped}%`;\n      $("btn-zoom-reset").textContent = `${clamped}%`;\n      if (persist) {\n        try {\n          localStorage.setItem("logcatapult_ui_zoom", String(clamped));\n        } catch {\n          // \u5FFD\u7565\u65E0\u5B58\u50A8\u6743\u9650\u73AF\u5883\n        }\n      }\n      applyResponsiveDrawerMode(false);\n    };\n    const readSavedZoom = () => {\n      try {\n        const raw = Number(localStorage.getItem("logcatapult_ui_zoom"));\n        return ZOOM_STEPS.includes(raw) ? raw : 100;\n      } catch {\n        return 100;\n      }\n    };\n    applyUiZoom(readSavedZoom(), false);\n    $("btn-zoom-out").addEventListener("click", () => {\n      const idx = ZOOM_STEPS.indexOf(state.uiZoom);\n      if (idx > 0) applyUiZoom(ZOOM_STEPS[idx - 1]);\n    });\n    $("btn-zoom-in").addEventListener("click", () => {\n      const idx = ZOOM_STEPS.indexOf(state.uiZoom);\n      if (idx >= 0 && idx < ZOOM_STEPS.length - 1) applyUiZoom(ZOOM_STEPS[idx + 1]);\n    });\n    $("btn-zoom-reset").addEventListener("click", () => applyUiZoom(100));\n\n    // \u5DE6\u4FA7\u5DE5\u5177\u680F\u62D6\u62FD\u8C03\u8282\u5BBD\u5EA6\uFF08280px ~ 560px\uFF0C\u517C\u5BB9\u9F20\u6807\u4E0E\u89E6\u63A7 Pointer Events\uFF0C\u6301\u4E45\u5316\u5230 localStorage\uFF09\n    try {\n      const savedWidth = Number(localStorage.getItem("logcatapult_sidebar_width"));\n      if (Number.isFinite(savedWidth) && savedWidth >= 280 && savedWidth <= 560) {\n        document.documentElement.style.setProperty("--sidebar-width", `${savedWidth}px`);\n      }\n    } catch {\n      // \u5FFD\u7565\u65E0\u5B58\u50A8\u6743\u9650\u73AF\u5883\n    }\n    const sidebarHandle = $("sidebar-resize-handle");\n    if (sidebarHandle) {\n      sidebarHandle.addEventListener("pointerdown", (e) => {\n        e.preventDefault();\n        try {\n          sidebarHandle.setPointerCapture(e.pointerId);\n        } catch {\n          // \u5FFD\u7565\u4E0D\u652F\u6301\u6307\u9488\u6355\u83B7\u7684\u6D4F\u89C8\u5668\n        }\n        const startX = e.clientX;\n        const sidebarEl = $("sidebar");\n        const startWidth = sidebarEl.getBoundingClientRect().width;\n        const zoomFactor = (state.uiZoom || 100) / 100;\n        const onMove = (moveEvent) => {\n          const delta = (moveEvent.clientX - startX) / zoomFactor;\n          const nextWidth = Math.round(Math.min(Math.max(startWidth + delta, 280), 560));\n          document.documentElement.style.setProperty("--sidebar-width", `${nextWidth}px`);\n        };\n        const onUp = () => {\n          window.removeEventListener("pointermove", onMove);\n          window.removeEventListener("pointerup", onUp);\n          window.removeEventListener("pointercancel", onUp);\n          try {\n            const current = parseInt(\n              getComputedStyle(document.documentElement).getPropertyValue("--sidebar-width"),\n              10,\n            );\n            if (Number.isFinite(current) && current >= 280 && current <= 560) {\n              localStorage.setItem("logcatapult_sidebar_width", String(current));\n            }\n          } catch {\n            // \u5FFD\u7565\u65E0\u5B58\u50A8\u6743\u9650\u73AF\u5883\n          }\n        };\n        window.addEventListener("pointermove", onMove);\n        window.addEventListener("pointerup", onUp);\n        window.addEventListener("pointercancel", onUp);\n      });\n    }\n\n    // \u5E95\u90E8\u63A7\u5236\u53F0\u62D6\u62FD\u8C03\u8282\u9AD8\u5EA6\uFF08\u517C\u5BB9\u9F20\u6807\u4E0E\u89E6\u63A7 Pointer Events\uFF09\n    const handle = $("console-resize-handle");\n    handle.addEventListener("pointerdown", (e) => {\n      e.preventDefault();\n      try {\n        handle.setPointerCapture(e.pointerId);\n      } catch {\n        // \u5FFD\u7565\u4E0D\u652F\u6301\u6307\u9488\u6355\u83B7\u7684\u6D4F\u89C8\u5668\n      }\n      const startY = e.clientY;\n      const dock = $("command-console");\n      const startHeight = dock.getBoundingClientRect().height;\n      const zoomFactor = (state.uiZoom || 100) / 100;\n      const onMove = (moveEvent) => {\n        const delta = (startY - moveEvent.clientY) / zoomFactor;\n        const nextHeight = Math.min(Math.max(startHeight + delta, 120), 680);\n        dock.classList.remove("collapsed");\n        dock.style.height = `${Math.round(nextHeight)}px`;\n      };\n      const onUp = () => {\n        window.removeEventListener("pointermove", onMove);\n        window.removeEventListener("pointerup", onUp);\n        window.removeEventListener("pointercancel", onUp);\n      };\n      window.addEventListener("pointermove", onMove);\n      window.addEventListener("pointerup", onUp);\n      window.addEventListener("pointercancel", onUp);\n    });\n\n    // \u76D1\u542C\u7A97\u53E3\u5927\u5C0F\u53D8\u5316\uFF0C\u81EA\u52A8\u5207\u6362\u684C\u9762\u56FA\u5B9A\u8FB9\u680F / \u7A84\u5C4F\u62BD\u5C49\u906E\u7F69\u6A21\u5F0F\uFF08\u4E0E\u754C\u9762\u7F29\u653E\u540C\u6B65\uFF09\n    window.addEventListener("resize", () => {\n      applyResponsiveDrawerMode(false);\n      scheduleVirtualRender(true);\n    });\n\n    // \u6309 ESC \u5173\u95ED\u9876\u5C42\u5F39\u7A97\n    document.addEventListener("keydown", (e) => {\n      if (e.key === "Escape") {\n        ["modal-confirm", "modal-crash", "modal-wireless", "modal-screenshot", "modal-apk"].forEach(closeModal);\n      }\n    });\n  }\n\n  function connectSse() {\n    const es = new EventSource("/api/events");\n    let firstState = true;\n\n    es.addEventListener("state", (event) => {\n      const snapshot = JSON.parse(event.data);\n      applySnapshot(snapshot, firstState);\n      firstState = false;\n    });\n\n    let pendingIncomingLogs = [];\n    let rafFlushId = 0;\n\n    es.addEventListener("logs", (event) => {\n      const items = JSON.parse(event.data);\n      if (!Array.isArray(items) || items.length === 0) return;\n      for (const item of items) {\n        pendingIncomingLogs.push(item);\n      }\n      if (!rafFlushId) {\n        rafFlushId = requestAnimationFrame(() => {\n          rafFlushId = 0;\n          const batch = pendingIncomingLogs;\n          pendingIncomingLogs = [];\n          appendLogsBatch(batch);\n        });\n      }\n    });\n\n    es.addEventListener("clear-logs", () => {\n      if (rafFlushId) {\n        cancelAnimationFrame(rafFlushId);\n        rafFlushId = 0;\n      }\n      pendingIncomingLogs = [];\n      state.logs = [];\n      state.logById.clear();\n      state.filteredLogs = [];\n      state.virtualStart = -1;\n      state.virtualEnd = -1;\n      state.virtualTotal = 0;\n      state.unseenWhilePaused = 0;\n      $("log-tbody").innerHTML = "";\n      $("btn-jump-latest").classList.add("hidden");\n      updateLogStats();\n    });\n\n    let firstV8State = true;\n    es.addEventListener("v8_state", (event) => {\n      const snapshot = JSON.parse(event.data);\n      applyV8State(snapshot, firstV8State);\n      firstV8State = false;\n    });\n\n    es.addEventListener("v8_events", (event) => {\n      const events = JSON.parse(event.data);\n      appendV8EventsBatch(events);\n    });\n\n    es.addEventListener("v8_clear", () => {\n      state.v8Events = [];\n      state.v8EventSeqs.clear();\n      state.v8ReqMethodMap.clear();\n      state.v8FilteredEvents = [];\n      state.v8SelectedSeq = null;\n      $("v8-tbody").replaceChildren();\n      $("v8-detail-drawer").classList.add("hidden");\n      updateV8EmptyState();\n      syncWorkspaceBackdrop();\n    });\n\n    es.onerror = () => {\n      const badge = $("adb-status-badge");\n      badge.title = "\u4E0E\u672C\u5730\u63A7\u5236\u53F0\u670D\u52A1 SSE \u8FDE\u63A5\u4E2D\u65AD\uFF0C\u6B63\u5728\u81EA\u52A8\u91CD\u8FDE...";\n    };\n  }\n\n  async function bootstrap() {\n    bindEvents();\n    applyResponsiveDrawerMode(true);\n    renderV8WhitelistPills(null);\n    try {\n      const snapshot = await apiJson("/api/state");\n      applySnapshot(snapshot, true);\n    } catch (err) {\n      showToast(`\u521D\u59CB\u5316\u5931\u8D25\uFF1A${err.message}`, "error");\n    }\n    try {\n      const v8 = await apiJson("/api/v8/state");\n      if (v8.state) applyV8State(v8.state, true);\n      if (Array.isArray(v8.events) && v8.events.length > 0) {\n        state.v8Events = [];\n        appendV8EventsBatch(v8.events);\n      }\n    } catch {\n      // \u5FFD\u7565\u521D\u671F\u65E0 V8 \u4F1A\u8BDD\u6570\u636E\n    }\n    connectSse();\n  }\n\n  void bootstrap();\n})();\n';
  }
  return readFileSync2(new URL("./ui/app.js", import.meta.url), "utf8");
}

// src/panel/web-server.ts
var MAX_JSON_BODY_BYTES = 1 * 1024 * 1024;
var MAX_APK_BODY_BYTES = 300 * 1024 * 1024;
var SSE_HEARTBEAT_MS = 15e3;
var FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="7" fill="#131922"/>
  <rect x="1" y="1" width="30" height="30" rx="6" fill="none" stroke="#1ca9c2" stroke-opacity="0.55" stroke-width="1.5"/>
  <text x="16" y="21" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="14" font-weight="700" fill="#2cc2dc">LC</text>
</svg>`;
var LOOPBACK_HOSTS = /* @__PURE__ */ new Set(["localhost", "127.0.0.1", "::1"]);
function normalizeHostName(hostname) {
  const lower = hostname.toLowerCase();
  if (lower.startsWith("[") && lower.endsWith("]")) {
    return lower.slice(1, -1);
  }
  return lower;
}
function effectivePort(url) {
  if (url.port) {
    return url.port;
  }
  return url.protocol === "https:" ? "443" : "80";
}
function isAllowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) {
    return true;
  }
  const reqHost = req.headers.host;
  if (!reqHost) {
    return false;
  }
  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.protocol !== "http:" && parsedOrigin.protocol !== "https:") {
      return false;
    }
    const parsedReqHost = new URL(`${parsedOrigin.protocol}//${reqHost}`);
    const originHost = normalizeHostName(parsedOrigin.hostname);
    const requestHost = normalizeHostName(parsedReqHost.hostname);
    if (effectivePort(parsedOrigin) !== effectivePort(parsedReqHost)) {
      return false;
    }
    if (originHost === requestHost) {
      return true;
    }
    return LOOPBACK_HOSTS.has(originHost) && LOOPBACK_HOSTS.has(requestHost);
  } catch {
    return false;
  }
}
function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}
function readBodyBuffer(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        req.destroy();
        reject(new Error(`\u8BF7\u6C42\u4F53\u8D85\u8FC7\u5141\u8BB8\u4E0A\u9650\uFF08${Math.floor(maxBytes / (1024 * 1024))}MB\uFF09\u3002`));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}
async function readJsonBody(req) {
  const buffer2 = await readBodyBuffer(req, MAX_JSON_BODY_BYTES);
  if (buffer2.length === 0) {
    return {};
  }
  const parsed = JSON.parse(buffer2.toString("utf8"));
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("\u8BF7\u6C42\u4F53\u5FC5\u987B\u662F JSON \u5BF9\u8C61\u3002");
  }
  return parsed;
}
var WebPanelServer = class {
  controller;
  host;
  port;
  allowPortFallback;
  server = null;
  sseClients = /* @__PURE__ */ new Set();
  unsubscribers = [];
  heartbeatTimer = null;
  constructor(options) {
    this.controller = options.controller;
    this.host = options.host;
    this.port = options.port;
    this.allowPortFallback = options.allowPortFallback ?? false;
  }
  /**
   * 构造监听端口候选列表：
   * - 未启用回退或指定随机端口 `0` 时仅尝试目标端口；
   * - 若旧配置仍使用 `8080` 且被占用，自动跳转至新默认段 `15037 ~ 15056`；
   * - 其余端口被占用时依次顺延尝试后续 20 个端口。
   */
  buildCandidatePorts() {
    if (!this.allowPortFallback || this.port === 0) {
      return [this.port];
    }
    const candidates = [this.port];
    const startFallback = this.port === 8080 ? DEFAULT_PANEL_PORT : this.port + 1;
    const endFallback = Math.min(65535, startFallback + 19);
    for (let p = startFallback; p <= endFallback; p++) {
      if (!candidates.includes(p)) {
        candidates.push(p);
      }
    }
    return candidates;
  }
  /**
   * 实际监听地址（随机端口 `0` 或自动回退时可获取真实端口号）。
   */
  get listeningPort() {
    const addr = this.server?.address();
    return addr?.port ?? this.port;
  }
  get url() {
    const displayHost = this.host === "0.0.0.0" ? "127.0.0.1" : this.host;
    return `http://${displayHost}:${this.listeningPort}`;
  }
  /**
   * 启动 HTTP + SSE 服务。
   */
  async start() {
    if (this.server) {
      return this.url;
    }
    const server = http.createServer((req, res) => {
      void this.handleRequest(req, res).catch((error) => {
        if (!res.headersSent) {
          const message = error instanceof Error ? error.message : String(error);
          sendJson(res, 500, { error: message });
        } else {
          res.end();
        }
      });
    });
    this.unsubscribers.push(
      this.controller.onEvent("state", (snapshot) => {
        this.broadcastSse("state", snapshot);
      }),
      this.controller.onEvent("logs", (items) => {
        this.broadcastSse("logs", items);
      }),
      this.controller.onEvent("clear-logs", () => {
        this.broadcastSse("clear-logs", {});
      }),
      this.controller.onEvent("v8_state", (snapshot) => {
        this.broadcastSse("v8_state", snapshot);
      }),
      this.controller.onEvent("v8_events", (items) => {
        this.broadcastSse("v8_events", items);
      }),
      this.controller.onEvent("v8_clear", () => {
        this.broadcastSse("v8_clear", {});
      })
    );
    this.heartbeatTimer = setInterval(() => {
      for (const client of this.sseClients) {
        try {
          client.write(": ping\n\n");
        } catch {
          this.sseClients.delete(client);
        }
      }
    }, SSE_HEARTBEAT_MS);
    this.heartbeatTimer.unref();
    const candidatePorts = this.buildCandidatePorts();
    let lastError;
    let bound = false;
    for (let i = 0; i < candidatePorts.length; i++) {
      const candidatePort = candidatePorts[i];
      try {
        await new Promise((resolve, reject) => {
          server.once("error", reject);
          server.listen(candidatePort, this.host, () => {
            server.off("error", reject);
            resolve();
          });
        });
        bound = true;
        break;
      } catch (error) {
        lastError = error;
        const code = error?.code;
        const hasNext = i < candidatePorts.length - 1;
        if ((code === "EADDRINUSE" || code === "EACCES") && hasNext) {
          const nextPort = candidatePorts[i + 1];
          console.warn(
            `[panel] \u7AEF\u53E3 ${candidatePort} \u5DF2\u88AB\u5360\u7528\uFF0C\u6B63\u5728\u81EA\u52A8\u5207\u6362\u81F3\u7AEF\u53E3 ${nextPort}...`
          );
          continue;
        }
        break;
      }
    }
    if (!bound) {
      if (this.heartbeatTimer) {
        clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
      for (const unsub of this.unsubscribers) {
        unsub();
      }
      this.unsubscribers = [];
      throw lastError;
    }
    this.server = server;
    return this.url;
  }
  /**
   * 优雅停止 HTTP + SSE 服务。
   */
  async stop() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    for (const client of this.sseClients) {
      try {
        client.end();
      } catch {
      }
    }
    this.sseClients.clear();
    if (!this.server) {
      return;
    }
    const active = this.server;
    this.server = null;
    await new Promise((resolve) => {
      active.close(() => resolve());
    });
  }
  broadcastSse(eventName, data) {
    if (this.sseClients.size === 0) {
      return;
    }
    const frame = `event: ${eventName}
data: ${JSON.stringify(data)}

`;
    for (const client of this.sseClients) {
      if ((eventName === "logs" || eventName === "v8_events") && client.writableLength > 512 * 1024) {
        continue;
      }
      try {
        client.write(frame);
      } catch {
        this.sseClients.delete(client);
      }
    }
  }
  async handleRequest(req, res) {
    const reqUrl = new URL(req.url ?? "/", `http://${req.headers.host ?? "127.0.0.1"}`);
    const pathname = reqUrl.pathname;
    const method = (req.method ?? "GET").toUpperCase();
    if (method === "GET" && (pathname === "/" || pathname === "/index.html")) {
      const html = getPanelHtml();
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Length": Buffer.byteLength(html)
      });
      res.end(html);
      return;
    }
    if (method === "GET" && pathname === "/assets/styles.css") {
      const css = getPanelCss();
      res.writeHead(200, {
        "Content-Type": "text/css; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Length": Buffer.byteLength(css)
      });
      res.end(css);
      return;
    }
    if (method === "GET" && pathname === "/assets/app.js") {
      const js = getPanelJs();
      res.writeHead(200, {
        "Content-Type": "application/javascript; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Length": Buffer.byteLength(js)
      });
      res.end(js);
      return;
    }
    if (method === "GET" && pathname === "/favicon.ico") {
      res.writeHead(200, {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
        "Content-Length": Buffer.byteLength(FAVICON_SVG)
      });
      res.end(FAVICON_SVG);
      return;
    }
    if (pathname.startsWith("/api/") && method !== "GET" && !isAllowedOrigin(req)) {
      console.warn(
        `[panel] Origin \u6821\u9A8C\u62D2\u7EDD\uFF1Amethod=${method} path=${pathname} origin=${req.headers.origin ?? "<none>"} host=${req.headers.host ?? "<none>"}`
      );
      sendJson(res, 403, { error: "\u62D2\u7EDD\u8DE8\u7AD9\u8BF7\u6C42\uFF08Origin \u6821\u9A8C\u5931\u8D25\uFF09\u3002" });
      return;
    }
    if (method === "GET" && pathname === "/api/events") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive"
      });
      res.flushHeaders();
      this.sseClients.add(res);
      res.write(`event: state
data: ${JSON.stringify(this.controller.getStateSnapshot())}

`);
      const recent = this.controller.getRecentLogs();
      if (recent.length > 0) {
        res.write(`event: logs
data: ${JSON.stringify(recent)}

`);
      }
      res.write(`event: v8_state
data: ${JSON.stringify(this.controller.getV8Snapshot())}

`);
      const recentV8 = this.controller.getV8Events();
      if (recentV8.length > 0) {
        res.write(`event: v8_events
data: ${JSON.stringify(recentV8)}

`);
      }
      req.on("close", () => {
        this.sseClients.delete(res);
      });
      return;
    }
    if (method === "GET" && pathname === "/api/state") {
      sendJson(res, 200, this.controller.getStateSnapshot());
      return;
    }
    if (method === "POST" && pathname === "/api/devices/refresh") {
      const devices = await this.controller.refreshDevices();
      sendJson(res, 200, { devices, state: this.controller.getStateSnapshot() });
      return;
    }
    if (method === "POST" && pathname === "/api/devices/select") {
      const body = await readJsonBody(req);
      const state = await this.controller.selectDevice(String(body.serial ?? ""));
      sendJson(res, 200, { state });
      return;
    }
    if (method === "POST" && pathname === "/api/devices/wireless") {
      const body = await readJsonBody(req);
      const action = String(body.action ?? "");
      if (!["connect", "disconnect", "pair"].includes(action)) {
        sendJson(res, 400, { error: "\u65E0\u6548\u7684\u65E0\u7EBF\u64CD\u4F5C\u7C7B\u578B\u3002" });
        return;
      }
      const result = await this.controller.performWirelessAction(
        action,
        String(body.address ?? ""),
        typeof body.code === "string" ? body.code : void 0
      );
      sendJson(res, 200, result);
      return;
    }
    if (method === "GET" && pathname === "/api/devices/details") {
      const details = await this.controller.getSelectedDeviceDetails();
      sendJson(res, 200, details);
      return;
    }
    if (method === "GET" && pathname === "/api/devices/packages") {
      const all = reqUrl.searchParams.get("all") === "1";
      const packages = await this.controller.getSelectedDevicePackages(!all);
      sendJson(res, 200, { packages });
      return;
    }
    if (method === "POST" && pathname === "/api/devices/package-action") {
      const body = await readJsonBody(req);
      const action = String(body.action ?? "");
      if (!["start", "force-stop", "clear", "app-info"].includes(action)) {
        sendJson(res, 400, { error: "\u65E0\u6548\u7684\u5E94\u7528\u64CD\u4F5C\u7C7B\u578B\u3002" });
        return;
      }
      const result = await this.controller.performPackageAction(
        String(body.packageName ?? ""),
        action
      );
      sendJson(res, 200, result);
      return;
    }
    if (method === "POST" && pathname === "/api/devices/control") {
      const body = await readJsonBody(req);
      const action = String(body.action ?? "");
      const result = await this.controller.performDeviceControl(
        action,
        typeof body.value === "string" ? body.value : void 0
      );
      sendJson(res, 200, result);
      return;
    }
    if (method === "GET" && pathname === "/api/devices/screenshot") {
      const { png, savedPath } = await this.controller.takeScreenshot();
      res.writeHead(200, {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
        "Content-Length": png.length,
        "X-Saved-Path": encodeURIComponent(savedPath)
      });
      res.end(png);
      return;
    }
    if (method === "POST" && pathname === "/api/devices/install-apk") {
      const rawName = reqUrl.searchParams.get("filename") ?? "upload.apk";
      const apkBytes = await readBodyBuffer(req, MAX_APK_BODY_BYTES);
      const result = await this.controller.installApk(rawName, apkBytes);
      sendJson(res, 200, result);
      return;
    }
    if (method === "POST" && pathname === "/api/capture/start") {
      const body = await readJsonBody(req);
      const state = await this.controller.startCapture(
        typeof body.serial === "string" ? body.serial : void 0
      );
      sendJson(res, 200, { state });
      return;
    }
    if (method === "POST" && pathname === "/api/capture/stop") {
      const state = await this.controller.stopCapture();
      sendJson(res, 200, { state });
      return;
    }
    if (method === "POST" && pathname === "/api/capture/filter") {
      const body = await readJsonBody(req);
      const restart = body.restart !== false;
      const state = await this.controller.updateFilter(body, restart);
      sendJson(res, 200, { state });
      return;
    }
    if (method === "POST" && pathname === "/api/capture/mark") {
      const body = await readJsonBody(req);
      const item = await this.controller.insertBookmark(
        typeof body.label === "string" ? body.label : ""
      );
      sendJson(res, 200, { item });
      return;
    }
    if (method === "POST" && pathname === "/api/capture/clear") {
      this.controller.clearLogsBuffer();
      sendJson(res, 200, { ok: true });
      return;
    }
    if (method === "GET" && pathname === "/api/capture/download") {
      const kind = reqUrl.searchParams.get("kind") === "crash" ? "crash" : "log";
      const targetPath = kind === "crash" ? this.controller.getLastCrashReportPath() : this.controller.getActiveLogFilePath();
      if (!targetPath || !existsSync6(targetPath)) {
        sendJson(res, 404, { error: kind === "crash" ? "\u5C1A\u672A\u751F\u6210\u5D29\u6E83\u62A5\u544A\u3002" : "\u5F53\u524D\u6682\u65E0\u53EF\u4E0B\u8F7D\u7684\u91C7\u96C6\u65E5\u5FD7\u6587\u4EF6\u3002" });
        return;
      }
      const stat = statSync2(targetPath);
      const fileName = path8.basename(targetPath);
      res.writeHead(200, {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName.replaceAll('"', "_")}"`,
        "Content-Length": stat.size
      });
      createReadStream(targetPath).pipe(res);
      return;
    }
    if (method === "GET" && pathname === "/api/v8/state") {
      sendJson(res, 200, {
        state: this.controller.getV8Snapshot(),
        events: this.controller.getV8Events()
      });
      return;
    }
    if (method === "POST" && pathname === "/api/v8/start") {
      const body = await readJsonBody(req);
      const validFraming = /* @__PURE__ */ new Set(["auto", "hbb", "iii", "off"]);
      const validConnectModes = /* @__PURE__ */ new Set(["auto", "direct-ws", "cdp-json"]);
      const rawSerial = body.serial !== void 0 ? String(body.serial).trim() : void 0;
      const remotePort = body.remotePort !== void 0 ? Number(body.remotePort) : DEFAULT_REMOTE_PORT;
      if (!Number.isInteger(remotePort) || remotePort < 1 || remotePort > 65535) {
        sendJson(res, 400, { error: "remotePort \u5FC5\u987B\u662F 1~65535 \u4E4B\u95F4\u7684\u6574\u6570\u3002" });
        return;
      }
      const localPort = body.localPort !== void 0 ? Number(body.localPort) : 0;
      if (!Number.isInteger(localPort) || localPort < 0 || localPort > 65535) {
        sendJson(res, 400, { error: "localPort \u5FC5\u987B\u662F 0~65535 \u4E4B\u95F4\u7684\u6574\u6570\u3002" });
        return;
      }
      const httpMaxBody = body.httpMaxBody !== void 0 ? Number(body.httpMaxBody) : DEFAULT_HTTP_MAX_BODY;
      if (!Number.isInteger(httpMaxBody) || httpMaxBody < 0) {
        sendJson(res, 400, { error: "httpMaxBody \u5FC5\u987B\u662F\u975E\u8D1F\u6574\u6570\u3002" });
        return;
      }
      let wsFraming = "auto";
      if (body.wsFraming !== void 0) {
        const mode = String(body.wsFraming);
        if (!validFraming.has(mode)) {
          sendJson(res, 400, { error: "\u65E0\u6548\u7684 wsFraming \u6A21\u5F0F\uFF08\u4EC5\u652F\u6301 auto / hbb / iii / off\uFF09\u3002" });
          return;
        }
        wsFraming = mode;
      }
      let connectMode = "auto";
      if (body.connectMode !== void 0) {
        const mode = String(body.connectMode);
        if (!validConnectModes.has(mode)) {
          sendJson(res, 400, {
            error: "\u65E0\u6548\u7684 connectMode \u6A21\u5F0F\uFF08\u4EC5\u652F\u6301 auto / direct-ws / cdp-json\uFF09\u3002"
          });
          return;
        }
        connectMode = mode;
      }
      let httpWhitelist = [...DEFAULT_HTTP_WHITELIST];
      if (Array.isArray(body.httpWhitelist)) {
        httpWhitelist = body.httpWhitelist.map((item) => String(item).trim()).filter((item) => item.length > 0);
      } else if (typeof body.httpWhitelist === "string") {
        httpWhitelist = body.httpWhitelist.split(",").map((item) => item.trim()).filter((item) => item.length > 0);
      }
      try {
        const state = await this.controller.startV8Capture({
          serial: rawSerial || void 0,
          remotePort,
          localPort,
          packageName: typeof body.packageName === "string" && body.packageName.trim() ? body.packageName.trim() : void 0,
          coldStart: Boolean(body.coldStart),
          wsFraming,
          connectMode,
          httpWhitelist,
          httpMaxBody
        });
        sendJson(res, 200, { ok: true, state });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        sendJson(res, 400, { error: message });
      }
      return;
    }
    if (method === "POST" && pathname === "/api/v8/stop") {
      const state = await this.controller.stopV8Capture();
      sendJson(res, 200, { ok: true, state });
      return;
    }
    if (method === "POST" && pathname === "/api/v8/mark") {
      const body = await readJsonBody(req);
      const label = typeof body.label === "string" ? body.label.trim() : "";
      if (!label) {
        sendJson(res, 400, { error: "\u4E66\u7B7E\u6807\u7B7E\u4E0D\u80FD\u4E3A\u7A7A\u3002" });
        return;
      }
      const syncLogcat = body.syncLogcat !== false;
      try {
        const { event, syncedLogcat } = await this.controller.insertV8Mark(
          label,
          syncLogcat
        );
        sendJson(res, 200, { ok: true, event, syncedLogcat });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        sendJson(res, 409, { error: message });
      }
      return;
    }
    if (method === "POST" && pathname === "/api/v8/clear") {
      this.controller.clearV8Events();
      sendJson(res, 200, { ok: true });
      return;
    }
    if (method === "GET" && pathname === "/api/v8/download") {
      const targetPath = this.controller.getV8OutputFilePath();
      if (!targetPath || !existsSync6(targetPath)) {
        sendJson(res, 404, { error: "\u5F53\u524D\u6682\u65E0\u53EF\u4E0B\u8F7D\u7684 raw_events.jsonl \u6587\u4EF6\u3002" });
        return;
      }
      const stat = statSync2(targetPath);
      if (!stat.isFile()) {
        sendJson(res, 404, { error: "\u76EE\u6807\u8DEF\u5F84\u4E0D\u662F\u53EF\u4E0B\u8F7D\u6587\u4EF6\u3002" });
        return;
      }
      const fileName = path8.basename(targetPath).replaceAll('"', "_");
      res.writeHead(200, {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
        "Content-Length": stat.size
      });
      const stream = createReadStream(targetPath);
      stream.on("error", () => {
        if (!res.headersSent) {
          sendJson(res, 500, { error: "\u8BFB\u53D6 raw_events.jsonl \u5931\u8D25\u3002" });
        } else {
          res.destroy();
        }
      });
      stream.pipe(res);
      return;
    }
    if (method === "POST" && pathname === "/api/crash/fetch") {
      const body = await readJsonBody(req);
      const report = await this.controller.fetchCrashLogs(
        typeof body.packageName === "string" ? body.packageName : void 0
      );
      sendJson(res, 200, report);
      return;
    }
    if (method === "POST" && pathname === "/api/command/exec") {
      const body = await readJsonBody(req);
      const mode = body.mode === "adb" ? "adb" : "shell";
      const command = typeof body.command === "string" ? body.command : "";
      const result = await this.controller.runCommand(mode, command);
      sendJson(res, 200, result);
      return;
    }
    if (method === "POST" && pathname === "/api/command/abort") {
      const aborted = this.controller.abortCommand();
      sendJson(res, 200, { aborted });
      return;
    }
    sendJson(res, 404, { error: `\u63A5\u53E3\u4E0D\u5B58\u5728\uFF1A${method} ${pathname}` });
  }
};

// src/v8-capture/cli.ts
import path9 from "node:path";
import { pathToFileURL as pathToFileURL2 } from "node:url";
var VALID_WS_FRAMING_MODES = ["auto", "hbb", "iii", "off"];
var VALID_CONNECT_MODES2 = ["auto", "direct-ws", "cdp-json"];
function printV8CaptureUsage() {
  console.log(`Logcatapult V8 \u534F\u8BAE\u6293\u5305 CLI

\u7528\u6CD5\uFF1A
  logcatapult --v8-capture [\u9009\u9879]
  node dev/app/src/v8-capture/cli.ts [\u9009\u9879]

\u8BBE\u5907\u9009\u9879\uFF1A
  -s, --serial <serial>         \u6307\u5B9A\u76EE\u6807\u8BBE\u5907\u5E8F\u5217\u53F7
  -d, --usb                     \u4EC5\u7B5B\u9009 USB \u8BBE\u5907
  --tcp                         \u4EC5\u7B5B\u9009 TCP / \u65E0\u7EBF\u8C03\u8BD5\u8BBE\u5907
  -e, --emulator                \u4EC5\u7B5B\u9009\u6A21\u62DF\u5668\u8BBE\u5907
  -i, --select                  \u5F3A\u5236\u6253\u5F00\u4EA4\u4E92\u5F0F\u8BBE\u5907\u9009\u62E9\u83DC\u5355

\u6293\u5305\u9009\u9879\uFF1A
  --remote-port <port>          \u8BBE\u5907\u7AEF V8 Inspector \u7AEF\u53E3\uFF08\u9ED8\u8BA4 ${DEFAULT_REMOTE_PORT}\uFF09
  --local-port <port>           \u5BBF\u4E3B\u673A\u8F6C\u53D1\u7AEF\u53E3\uFF08\u9ED8\u8BA4 0 \u81EA\u52A8\u5206\u914D\uFF09
  --package <name>              \u51B7\u542F\u52A8\u76EE\u6807 Android \u5305\u540D\uFF08\u914D\u5408 --cold-start\uFF09
  --cold-start                  \u5148\u884C\u5EFA\u7ACB\u8F6C\u53D1\u4E0E\u8F6E\u8BE2\u540E\u5F3A\u6740\u5E76\u51B7\u542F\u52A8\u76EE\u6807\u5E94\u7528
  --out <dir>                   \u539F\u59CB\u4E8B\u4EF6 JSONL \u8F93\u51FA\u76EE\u5F55
  --poll-interval-ms <ms>       /json \u8F6E\u8BE2\u95F4\u9694\u6BEB\u79D2\u6570\uFF08\u9ED8\u8BA4 ${DEFAULT_POLL_INTERVAL_MS2}\uFF09
  --http-max-body <bytes>       \u975E\u767D\u540D\u5355 HTTP body \u622A\u65AD\u9608\u503C\uFF08\u9ED8\u8BA4 ${DEFAULT_HTTP_MAX_BODY}\uFF09
  --http-whitelist <csv>        \u9017\u53F7\u5206\u9694\u7684 URL \u5173\u952E\u5B57\u767D\u540D\u5355\uFF08\u9ED8\u8BA4 ${DEFAULT_HTTP_WHITELIST.join(",")}\uFF09
  --ws-framing <mode>           WS \u53EA\u8BFB\u5206\u5E27\u63D0\u793A\u6A21\u5F0F\uFF1Aauto | hbb | iii | off\uFF08\u9ED8\u8BA4 auto\uFF09
  --connect-mode <mode>         \u8FDE\u63A5\u6A21\u5F0F\uFF1Aauto | direct-ws | cdp-json\uFF08\u9ED8\u8BA4 auto\uFF1BLayaBox \u53EF\u9009 direct-ws\uFF09
  --max-file-mb <mb>            \u5355\u6587\u4EF6\u8F6E\u8F6C\u4E0A\u9650 MB\uFF0C0 \u8868\u793A\u5355\u6587\u4EF6\u4E0D\u8F6E\u8F6C\uFF08\u9ED8\u8BA4 0\uFF09
  --config <path>               \u6307\u5B9A config.yaml \u8DEF\u5F84
  -h, --help                    \u8F93\u51FA\u672C\u5E2E\u52A9\u4FE1\u606F`);
}
function setTransport(options, next, flagName) {
  if (options.transport !== void 0 && options.transport !== next) {
    throw new Error(`\u53C2\u6570\u51B2\u7A81\uFF1A${flagName} \u4E0D\u80FD\u4E0E --${options.transport} \u540C\u65F6\u4F7F\u7528\u3002`);
  }
  options.transport = next;
}
function parseIntegerArg(raw, flag, min, max) {
  const num = Number(raw);
  if (raw === void 0 || raw.trim() === "" || !Number.isInteger(num) || num < min || num > max) {
    throw new Error(`\u65E0\u6548\u7684 ${flag} \u53C2\u6570\u503C\uFF1A${raw ?? "(missing)"}\uFF08\u5E94\u4E3A ${min} ~ ${max} \u7684\u6574\u6570\uFF09\u3002`);
  }
  return num;
}
function parseNonNegativeNumberArg(raw, flag) {
  const num = Number(raw);
  if (raw === void 0 || raw.trim() === "" || !Number.isFinite(num) || num < 0) {
    throw new Error(`\u65E0\u6548\u7684 ${flag} \u53C2\u6570\u503C\uFF1A${raw ?? "(missing)"}\uFF08\u5E94\u4E3A >= 0 \u7684\u6570\u5B57\uFF09\u3002`);
  }
  return num;
}
function parseV8CaptureArgs(argv) {
  const options = {
    help: false,
    select: false,
    remotePort: DEFAULT_REMOTE_PORT,
    localPort: 0,
    coldStart: false,
    pollIntervalMs: DEFAULT_POLL_INTERVAL_MS2,
    httpMaxBody: DEFAULT_HTTP_MAX_BODY,
    wsFraming: "auto",
    connectMode: "auto",
    maxFileSizeMB: 0
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      options.help = true;
    } else if (arg === "-s" || arg === "--serial") {
      const value = argv[++i];
      if (!value) throw new Error(`\u7F3A\u5C11 ${arg} \u53C2\u6570\u503C\u3002`);
      options.serial = value.trim();
    } else if (arg === "-d" || arg === "--usb") {
      setTransport(options, "usb", arg);
    } else if (arg === "--tcp") {
      setTransport(options, "tcp", arg);
    } else if (arg === "-e" || arg === "--emulator") {
      setTransport(options, "emulator", arg);
    } else if (arg === "-i" || arg === "--select") {
      options.select = true;
    } else if (arg === "--remote-port") {
      options.remotePort = parseIntegerArg(argv[++i], arg, 1, 65535);
    } else if (arg === "--local-port") {
      options.localPort = parseIntegerArg(argv[++i], arg, 0, 65535);
    } else if (arg === "--package") {
      const value = argv[++i];
      if (!value) throw new Error(`\u7F3A\u5C11 ${arg} \u53C2\u6570\u503C\u3002`);
      options.packageName = value.trim();
    } else if (arg === "--cold-start") {
      options.coldStart = true;
    } else if (arg === "--out") {
      const value = argv[++i];
      if (!value) throw new Error(`\u7F3A\u5C11 ${arg} \u53C2\u6570\u503C\u3002`);
      options.outDir = path9.resolve(value);
    } else if (arg === "--poll-interval-ms") {
      options.pollIntervalMs = parseIntegerArg(argv[++i], arg, 10, 6e4);
    } else if (arg === "--http-max-body") {
      options.httpMaxBody = parseIntegerArg(argv[++i], arg, 0, 100 * 1024 * 1024);
    } else if (arg === "--http-whitelist") {
      const value = argv[++i];
      if (value === void 0) throw new Error(`\u7F3A\u5C11 ${arg} \u53C2\u6570\u503C\u3002`);
      options.httpWhitelist = value.split(",").map((item) => item.trim()).filter(Boolean);
    } else if (arg === "--ws-framing") {
      const value = (argv[++i] ?? "").trim().toLowerCase();
      if (!VALID_WS_FRAMING_MODES.includes(value)) {
        throw new Error(
          `\u65E0\u6548\u7684 --ws-framing \u503C\uFF1A${value || "(missing)"}\uFF08\u53EF\u9009\uFF1A${VALID_WS_FRAMING_MODES.join(" | ")}\uFF09\u3002`
        );
      }
      options.wsFraming = value;
    } else if (arg === "--connect-mode") {
      const value = (argv[++i] ?? "").trim().toLowerCase();
      if (!VALID_CONNECT_MODES2.includes(value)) {
        throw new Error(
          `\u65E0\u6548\u7684 --connect-mode \u503C\uFF1A${value || "(missing)"}\uFF08\u53EF\u9009\uFF1A${VALID_CONNECT_MODES2.join(" | ")}\uFF09\u3002`
        );
      }
      options.connectMode = value;
    } else if (arg === "--max-file-mb") {
      options.maxFileSizeMB = parseNonNegativeNumberArg(argv[++i], arg);
    } else if (arg === "--config") {
      const value = argv[++i];
      if (!value) throw new Error(`\u7F3A\u5C11 ${arg} \u53C2\u6570\u503C\u3002`);
      options.configPath = value;
    } else {
      throw new Error(`\u672A\u77E5 V8 \u6293\u5305\u53C2\u6570\uFF1A${arg}\uFF08\u4F7F\u7528 --v8-capture --help \u67E5\u770B\u53EF\u7528\u9009\u9879\uFF09`);
    }
  }
  if (options.coldStart && !options.packageName) {
    throw new Error("\u542F\u7528 --cold-start \u65F6\u5FC5\u987B\u901A\u8FC7 --package <\u5305\u540D> \u6307\u5B9A\u76EE\u6807\u5E94\u7528\u3002");
  }
  return options;
}
function formatEventLine(event) {
  const time = new Date(event.hostTs).toISOString().slice(11, 23);
  const tag = event.whitelisted ? " [WL]" : "";
  return `[${time}] #${event.hostSeq} e${event.epoch} ${event.title}${tag} ${event.summary}`;
}
async function runV8CaptureCli(argv) {
  const options = parseV8CaptureArgs(argv);
  if (options.help) {
    printV8CaptureUsage();
    return;
  }
  const config = loadConfig(options.configPath);
  const serverManager = new AdbServerManager(config.adb);
  await serverManager.ensureServerRunning();
  const selection = await resolveTargetDevice(
    () => serverManager.listDevices({ enrich: true }),
    {
      serial: options.serial ?? config.device.serial,
      transport: options.transport ?? config.device.transport,
      onMultiple: config.device.onMultiple,
      forceInteractive: options.select
    }
  );
  if (selection.kind === "cancelled") {
    console.log("[v8-capture] \u5DF2\u53D6\u6D88\u8BBE\u5907\u9009\u62E9\uFF0C\u9000\u51FA\u3002");
    return;
  }
  if (selection.kind === "wait") {
    throw new Error(selection.message);
  }
  const serial = selection.device.serial;
  const session = new V8CaptureSession(
    {
      serial,
      remotePort: options.remotePort,
      localPort: options.localPort,
      packageName: options.packageName,
      coldStart: options.coldStart,
      outDir: options.outDir,
      pollIntervalMs: options.pollIntervalMs,
      httpMaxBody: options.httpMaxBody,
      httpWhitelist: options.httpWhitelist,
      wsFraming: options.wsFraming,
      connectMode: options.connectMode,
      maxFileSizeMB: options.maxFileSizeMB
    },
    { serverManager }
  );
  let lastStatus = "";
  session.on("state", (snapshot) => {
    const statusKey = `${snapshot.status}:${snapshot.epoch}:${snapshot.localPort ?? "-"}`;
    if (statusKey !== lastStatus) {
      lastStatus = statusKey;
      console.log(
        `[v8-capture] \u72B6\u6001=${snapshot.status} device=${snapshot.serial} remote=${snapshot.remotePort} local=${snapshot.localPort ?? "-"} epoch=${snapshot.epoch}`
      );
    }
  });
  session.on("event", (summary) => {
    console.log(formatEventLine(summary));
  });
  let resolveExit = null;
  const exitPromise = new Promise((resolve) => {
    resolveExit = resolve;
  });
  let shuttingDown = false;
  const shutdown = (signalName) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    console.log(`
[v8-capture] \u6536\u5230 ${signalName}\uFF0C\u6B63\u5728\u5378\u8F7D Hook\u3001\u6E05\u7406\u8F6C\u53D1\u5E76\u5237\u76D8...`);
    void session.stop().finally(() => {
      resolveExit?.();
    });
  };
  const onSigint = () => shutdown("SIGINT");
  const onSigterm = () => shutdown("SIGTERM");
  process.on("SIGINT", onSigint);
  process.on("SIGTERM", onSigterm);
  try {
    await session.start();
    const snap = session.getSnapshot();
    console.log(`[v8-capture] \u539F\u59CB\u4E8B\u4EF6\u8F93\u51FA\u6587\u4EF6\uFF1A${snap.outFilePath ?? "(pending)"}`);
    console.log("[v8-capture] \u6293\u5305\u5DF2\u5C31\u7EEA\uFF0C\u6309 Ctrl+C \u505C\u6B62\u5E76\u5378\u8F7D Hook...");
    await exitPromise;
  } finally {
    await session.stop();
    process.off("SIGINT", onSigint);
    process.off("SIGTERM", onSigterm);
  }
  console.log("[v8-capture] \u5DF2\u5B89\u5168\u9000\u51FA\u3002");
}
var entryScript = process.argv[1];
if (entryScript && /v8-capture[\\/]+cli\.(?:ts|js|mjs)$/i.test(entryScript) && import.meta.url === pathToFileURL2(path9.resolve(entryScript)).href) {
  runV8CaptureCli(process.argv.slice(2)).catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`\u9519\u8BEF\uFF1A${message}`);
    process.exitCode = 1;
  });
}

// src/index.ts
var APP_VERSION = "0.1.0";
function sleep2(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
function tryOpenBrowser(url) {
  if (process.env.CI || process.env.LOGCATAPULT_NO_OPEN === "1") {
    return;
  }
  if (process.platform === "linux" && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) {
    return;
  }
  try {
    let child;
    if (process.platform === "win32") {
      child = spawn3("cmd", ["/c", "start", "", url], {
        detached: true,
        stdio: "ignore",
        windowsHide: true
      });
    } else if (process.platform === "darwin") {
      child = spawn3("open", [url], {
        detached: true,
        stdio: "ignore"
      });
    } else {
      child = spawn3("xdg-open", [url], {
        detached: true,
        stdio: "ignore"
      });
    }
    child.on("error", () => {
    });
    child.unref();
  } catch {
  }
}
function printUsage() {
  console.log(`Logcatapult v${APP_VERSION}

\u7528\u6CD5\uFF1A
  ./start.sh                                       \uFF08macOS/Linux \u514D\u5B89\u88C5\u4E00\u952E\u542F\u52A8 Web \u63A7\u5236\u53F0\u5E76\u6253\u5F00\u6D4F\u89C8\u5668\uFF09
  start.bat                                        \uFF08Windows \u53CC\u51FB\u6216\u7EC8\u7AEF\u4E00\u952E\u542F\u52A8 Web \u63A7\u5236\u53F0\u5E76\u6253\u5F00\u6D4F\u89C8\u5668\uFF09
  logcatapult [\u9009\u9879]
  logcatapult --panel [--open] [--host 127.0.0.1] [--port 15037]
  logcatapult --devices [--watch] [--json] [--usb|--tcp|--emulator]
  logcatapult --v8-capture [\u9009\u9879]                  \uFF08V8 Inspector HTTP/WS \u534F\u8BAE\u6293\u5305\uFF0C--v8-capture --help \u67E5\u770B\u8BE6\u60C5\uFF09
  logcatapult --launcher-info                      \uFF08\u67E5\u770B\u542F\u52A8\u5668\u5BFB\u5740\u5230\u7684\u6839\u76EE\u5F55\u4E0E Node \u8FD0\u884C\u65F6\uFF09
  logcatapult --script <custom.js> [\u811A\u672C\u53C2\u6570...]   \uFF08\u7531\u6700\u5916\u5C42\u539F\u751F\u542F\u52A8\u5668\u76F4\u63A5\u6267\u884C\u4EFB\u610F JS\uFF09

Web \u53EF\u89C6\u5316\u63A7\u5236\u53F0\uFF1A
  --panel, --ui              \u542F\u52A8\u672C\u5730 Web \u63A7\u5236\u53F0\uFF08\u8BBE\u5907\u7BA1\u7406\u3001\u5B9E\u65F6 Logcat\u3001\u5D29\u6E83\u65E5\u5FD7\u3001ADB \u5DE5\u5177\u7BB1\u4E0E\u547D\u4EE4\u53F0\uFF09
  --open                     \u542F\u52A8 Web \u63A7\u5236\u53F0\u540E\u81EA\u52A8\u5728\u9ED8\u8BA4\u6D4F\u89C8\u5668\u4E2D\u6253\u5F00
  --cli                      \u5F3A\u5236\u4F7F\u7528\u547D\u4EE4\u884C\u91C7\u96C6\u6A21\u5F0F\uFF08\u8986\u76D6 config.yaml \u4E2D\u7684 adapters.panel.enabled\uFF09
  --host <host>              \u8986\u76D6\u9762\u677F\u76D1\u542C\u5730\u5740\uFF08\u9ED8\u8BA4\u8BFB\u53D6 config.yaml \u4E2D\u7684 adapters.panel.host\uFF09
  --port <port>              \u8986\u76D6\u9762\u677F\u76D1\u542C\u7AEF\u53E3\uFF08\u9ED8\u8BA4\u8BFB\u53D6 config.yaml \u4E2D\u7684 adapters.panel.port\uFF09

\u8BBE\u5907\u53D1\u73B0\u4E0E\u9009\u62E9\uFF1A
  --devices, --list-devices  \u5217\u51FA\u5F53\u524D\u8FDE\u63A5\u7684 Android \u8BBE\u5907\uFF08\u542B\u578B\u53F7\u3001\u8FDE\u63A5\u65B9\u5F0F\u4E0E\u7CFB\u7EDF\u7248\u672C\uFF09
  -w, --watch                \u914D\u5408 --devices \u6301\u7EED\u76D1\u542C\u8BBE\u5907\u70ED\u63D2\u62D4\u4E0E\u6388\u6743\u72B6\u6001\u53D8\u66F4
  --json                     \u914D\u5408 --devices \u8F93\u51FA JSON\uFF08\u642D\u914D --watch \u65F6\u8F93\u51FA NDJSON\uFF09
  -s, --serial <serial>      \u6307\u5B9A\u76EE\u6807\u8BBE\u5907\u5E8F\u5217\u53F7\uFF08\u8986\u76D6 config.yaml\uFF09
  -d, --usb                  \u4EC5\u7B5B\u9009 USB \u8FDE\u63A5\u8BBE\u5907
  --tcp                      \u4EC5\u7B5B\u9009 TCP / \u65E0\u7EBF\u8C03\u8BD5\u8BBE\u5907
  -e, --emulator             \u4EC5\u7B5B\u9009\u6A21\u62DF\u5668\u8BBE\u5907
  -i, --select               \u5F3A\u5236\u6253\u5F00\u4EA4\u4E92\u5F0F\u7EC8\u7AEF\u83DC\u5355\u9009\u62E9\u76EE\u6807\u8BBE\u5907

\u901A\u7528\u9009\u9879\uFF1A
  --config <path>            \u6307\u5B9A\u914D\u7F6E\u6587\u4EF6\u8DEF\u5F84\uFF08\u9ED8\u8BA4\u8BFB\u53D6\u6700\u5916\u5C42\u540C\u7EA7\u76EE\u5F55 ./config.yaml\uFF09
  --check                    \u81EA\u68C0\u6A21\u5F0F\uFF1A\u6821\u9A8C\u914D\u7F6E\u3001Node \u8FD0\u884C\u65F6\u3001\u5185\u7F6E ADB \u72B6\u6001\u53CA\u89E3\u6790\u63D2\u4EF6\u52A0\u8F7D
  -v, --version              \u8F93\u51FA\u7248\u672C\u53F7
  -h, --help                 \u8F93\u51FA\u672C\u5E2E\u52A9\u4FE1\u606F`);
}
function setTransportOption(options, next, flagName) {
  if (options.transport !== void 0 && options.transport !== next) {
    throw new Error(`\u53C2\u6570\u51B2\u7A81\uFF1A${flagName} \u4E0D\u80FD\u4E0E --${options.transport} \u540C\u65F6\u4F7F\u7528\u3002`);
  }
  options.transport = next;
}
function parseArgs(argv) {
  const options = {
    help: false,
    version: false,
    check: false,
    panel: false,
    open: false,
    cli: false,
    devices: false,
    watch: false,
    json: false,
    select: false
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      options.help = true;
    } else if (arg === "-v" || arg === "--version") {
      options.version = true;
    } else if (arg === "--check") {
      options.check = true;
    } else if (arg === "--panel" || arg === "--ui") {
      options.panel = true;
    } else if (arg === "--open") {
      options.open = true;
    } else if (arg === "--cli") {
      options.cli = true;
    } else if (arg === "--host") {
      const value = argv[++i];
      if (!value) {
        throw new Error("\u7F3A\u5C11 --host \u53C2\u6570\u503C\u3002");
      }
      options.host = value.trim();
    } else if (arg === "--port") {
      const value = argv[++i];
      const port = Number(value);
      if (!value || !Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error(`\u65E0\u6548\u7684 --port \u7AEF\u53E3\u503C\uFF1A${value ?? "(missing)"}\uFF08\u5E94\u4E3A 1 ~ 65535 \u7684\u6574\u6570\uFF09\u3002`);
      }
      options.port = port;
    } else if (arg === "--devices" || arg === "--list-devices") {
      options.devices = true;
    } else if (arg === "-w" || arg === "--watch") {
      options.watch = true;
    } else if (arg === "--json") {
      options.json = true;
    } else if (arg === "-i" || arg === "--select") {
      options.select = true;
    } else if (arg === "-d" || arg === "--usb") {
      setTransportOption(options, "usb", arg);
    } else if (arg === "--tcp") {
      setTransportOption(options, "tcp", arg);
    } else if (arg === "-e" || arg === "--emulator") {
      setTransportOption(options, "emulator", arg);
    } else if (arg === "-s" || arg === "--serial") {
      const value = argv[++i];
      if (!value) {
        throw new Error(`\u7F3A\u5C11 ${arg} \u53C2\u6570\u503C\u3002`);
      }
      options.serial = value.trim();
    } else if (arg === "--config") {
      const value = argv[++i];
      if (!value) {
        throw new Error("\u7F3A\u5C11 --config \u53C2\u6570\u503C\u3002");
      }
      options.configPath = value;
    } else {
      throw new Error(`\u672A\u77E5\u53C2\u6570\uFF1A${arg}\uFF08\u4F7F\u7528 --help \u67E5\u770B\u53EF\u7528\u9009\u9879\uFF09`);
    }
  }
  if (options.panel && options.cli) {
    throw new Error("\u53C2\u6570\u51B2\u7A81\uFF1A--panel \u4E0D\u80FD\u4E0E --cli \u540C\u65F6\u4F7F\u7528\u3002");
  }
  if (options.watch && !options.devices) {
    throw new Error("--watch \u4EC5\u53EF\u914D\u5408 --devices \u4F7F\u7528\u3002");
  }
  if (options.json && !options.devices) {
    throw new Error("--json \u4EC5\u53EF\u914D\u5408 --devices \u4F7F\u7528\u3002");
  }
  return options;
}
function printDeviceChangeEvent(event) {
  for (const device of event.added) {
    console.log(
      `[+ \u63A5\u5165] ${device.serial}  ${device.state}  ${device.connectionType}  ${device.displayName}  ${formatAndroidVersionLabel(device)}`
    );
  }
  for (const device of event.removed) {
    console.log(`[- \u62D4\u51FA] ${device.serial}  (${device.connectionType})  ${device.displayName}`);
  }
  for (const item of event.updated) {
    console.log(
      `[~ \u72B6\u6001\u53D8\u66F4] ${item.current.serial}: ${item.previous.state} -> ${item.current.state}  ${item.current.displayName}  ${formatAndroidVersionLabel(item.current)}`
    );
  }
}
async function runDevicesCommand(options) {
  const config = loadConfig(options.configPath);
  const effectiveTransport = options.transport ?? "any";
  const serverManager = new AdbServerManager(config.adb);
  await serverManager.ensureServerRunning();
  if (!options.watch) {
    const devices = await serverManager.listDevices({
      enrich: true,
      transport: effectiveTransport
    });
    if (options.json) {
      console.log(serializeDiscoveredDevicesJson(devices));
    } else {
      console.log(formatDiscoveredDevicesTable(devices));
    }
    return;
  }
  const abortController = new AbortController();
  let isInitial = true;
  let resolveDone = null;
  const donePromise = new Promise((resolve) => {
    resolveDone = resolve;
  });
  const watcher = await serverManager.watchDevices(
    (event) => {
      if (options.json) {
        console.log(
          JSON.stringify({
            type: isInitial ? "snapshot" : "change",
            timestamp: (/* @__PURE__ */ new Date()).toISOString(),
            devices: toSerializableDevices(event.devices),
            added: toSerializableDevices(event.added),
            removed: toSerializableDevices(event.removed),
            updated: event.updated.map((item) => ({
              previous: toSerializableDevices([item.previous])[0],
              current: toSerializableDevices([item.current])[0]
            }))
          })
        );
      } else if (isInitial) {
        console.log(formatDiscoveredDevicesTable(event.devices));
        console.log("\n\u6B63\u5728\u5B9E\u65F6\u76D1\u542C\u8BBE\u5907\u70ED\u63D2\u62D4\u4E0E\u72B6\u6001\u53D8\u5316\uFF08\u6309 Ctrl+C \u9000\u51FA\uFF09...");
      } else {
        printDeviceChangeEvent(event);
      }
      isInitial = false;
    },
    {
      enrich: true,
      transport: effectiveTransport,
      signal: abortController.signal
    }
  );
  let stopping = false;
  const stopWatching = () => {
    if (stopping) {
      return;
    }
    stopping = true;
    abortController.abort();
    void watcher.stop().finally(() => {
      resolveDone?.();
    });
  };
  process.on("SIGINT", stopWatching);
  process.on("SIGTERM", stopWatching);
  try {
    await donePromise;
  } finally {
    process.off("SIGINT", stopWatching);
    process.off("SIGTERM", stopWatching);
  }
}
async function runSelfCheck(options) {
  const config = loadConfig(options.configPath);
  const adapterManager = new AdapterManager(config.adapters.panel);
  await adapterManager.loadParsers(config.adapters.parsers);
  const adbProbe = probeAdbBinaries(config.adb);
  const effectiveSerial = options.serial ?? config.device.serial;
  const effectiveTransport = options.transport ?? config.device.transport;
  const nodeSource = process.env.LOGCATAPULT_NODE_SOURCE ?? "direct";
  console.log("=== Logcatapult \u8FD0\u884C\u73AF\u5883\u81EA\u68C0 ===");
  console.log(`\u7248\u672C:            v${APP_VERSION}`);
  console.log(`\u9879\u76EE\u6839\u76EE\u5F55:      ${config.rootDir}`);
  console.log(`Node \u8FD0\u884C\u65F6:     ${process.execPath} (${process.version}, source=${nodeSource})`);
  console.log(
    `\u914D\u7F6E\u6587\u4EF6:        ${config.configPath}${config.usedExampleFallback ? "\uFF08\u56DE\u9000\u4F7F\u7528\u793A\u4F8B\u914D\u7F6E\uFF09" : ""}`
  );
  console.log(`ADB \u5B88\u62A4\u8FDB\u7A0B:    ${config.adb.host}:${config.adb.port} (autoStart=${config.adb.autoStartServer})`);
  console.log(
    `\u5185\u7F6E\u515C\u5E95 ADB:    ${adbProbe.fallbackPath} (${adbProbe.fallbackExists ? "\u5DF2\u5C31\u7EEA" : "\u672A\u4E0B\u8F7D"})`
  );
  console.log(`\u7CFB\u7EDF PATH ADB:   ${adbProbe.systemAdbAvailable ? "\u53EF\u7528" : "\u672A\u68C0\u6D4B\u5230"}`);
  console.log(
    `\u8BBE\u5907\u9009\u62E9\u7B56\u7565:    serial=${effectiveSerial || "\u81EA\u52A8\u9009\u62E9"}, transport=${effectiveTransport}, onMultiple=${config.device.onMultiple}`
  );
  console.log(
    `\u8FC7\u6EE4\u89C4\u5219:        package=${config.filter.packageName || "(\u65E0)"}, subprocesses=${config.filter.includeSubprocesses}, sinceNow=${config.filter.sinceNow}, pids=[${config.filter.pids.join(", ")}], level>=${config.filter.minLevel}, buffers=[${config.filter.buffers.join(", ")}]`
  );
  console.log(
    `\u65E5\u5FD7\u843D\u76D8\u76EE\u5F55:    ${config.output.dir} (pattern=${config.output.filePattern}, max=${config.output.maxFileSizeMB}MB, maxFiles=${config.output.maxFiles || "unlimited"})`
  );
  console.log(
    `\u6269\u5C55\u89E3\u6790\u63D2\u4EF6:    ${adapterManager.loadedParserNames.length > 0 ? adapterManager.loadedParserNames.join(", ") : "(\u65E0)"}`
  );
  console.log(`\u9762\u677F\u6269\u5C55\u9884\u7559:    ${config.adapters.panel.enabled ? `enabled (${config.adapters.panel.host}:${config.adapters.panel.port})` : "disabled"}`);
  console.log("=== \u81EA\u68C0\u901A\u8FC7 ===");
}
async function runCollectorLoop(options) {
  const config = loadConfig(options.configPath);
  if (config.usedExampleFallback) {
    console.warn(
      `[config] \u672A\u627E\u5230\u6839\u76EE\u5F55 config.yaml\uFF0C\u5F53\u524D\u56DE\u9000\u4F7F\u7528\u793A\u4F8B\u914D\u7F6E\uFF1A${config.configPath}`
    );
  }
  const adapterManager = new AdapterManager(config.adapters.panel);
  await adapterManager.loadParsers(config.adapters.parsers);
  const serverManager = new AdbServerManager(config.adb);
  const resumeCursors = /* @__PURE__ */ new Map();
  const effectiveTransport = options.transport ?? config.device.transport;
  let lockedSerial = options.serial ?? config.device.serial;
  let pendingInteractive = options.select;
  let shuttingDown = false;
  let activeCollector = null;
  let activePidTracker = null;
  let activeTransportClose = null;
  const requestShutdown = (signalName) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    console.log(`
[main] \u6536\u5230\u9000\u51FA\u4FE1\u53F7 ${signalName}\uFF0C\u6B63\u5728\u505C\u6B62\u91C7\u96C6\u5E76\u5237\u76D8...`);
    activePidTracker?.stop();
    void activeCollector?.stop();
    void activeTransportClose?.();
  };
  process.on("SIGINT", () => requestShutdown("SIGINT"));
  process.on("SIGTERM", () => requestShutdown("SIGTERM"));
  console.log(`[main] Logcatapult v${APP_VERSION} \u5DF2\u542F\u52A8\uFF0C\u6839\u76EE\u5F55\uFF1A${config.rootDir}`);
  await adapterManager.startPanels();
  try {
    while (!shuttingDown) {
      let writer = null;
      let sessionCtx = null;
      let pidTracker = null;
      let collector = null;
      let transport = null;
      await serverManager.ensureServerRunning();
      const selection = await resolveTargetDevice(
        () => serverManager.listDevices({ enrich: true }),
        {
          serial: lockedSerial,
          transport: effectiveTransport,
          onMultiple: config.device.onMultiple,
          forceInteractive: pendingInteractive
        }
      );
      if (selection.kind === "cancelled") {
        console.log("[main] \u5DF2\u53D6\u6D88\u8BBE\u5907\u9009\u62E9\uFF0C\u9000\u51FA\u3002");
        break;
      }
      if (selection.kind === "wait") {
        serverManager.logWaitNotice(selection.message);
        await sleep2(config.adb.reconnectIntervalMs);
        continue;
      }
      lockedSerial = selection.device.serial;
      pendingInteractive = false;
      try {
        const session = await serverManager.connectDevice({
          serial: selection.device.serial,
          transportId: selection.device.transportId
        });
        transport = session.transport;
        activeTransportClose = () => session.transport.close();
        let resumeCursor = resumeCursors.get(session.serial);
        if (!resumeCursor) {
          resumeCursor = createResumeCursor();
          resumeCursors.set(session.serial, resumeCursor);
        }
        writer = new RotatingFileWriter({
          dir: config.output.dir,
          filePattern: config.output.filePattern,
          serial: session.serial,
          maxFileSizeMB: config.output.maxFileSizeMB,
          maxFiles: config.output.maxFiles,
          flushIntervalMs: config.output.flushIntervalMs,
          onRotate: (newFilePath) => {
            if (sessionCtx) {
              sessionCtx.logFilePath = newFilePath;
            }
          }
        });
        const logFilePath = await writer.open();
        console.log(`[storage] \u6D41\u5F0F\u843D\u76D8\u6587\u4EF6\uFF1A${logFilePath}`);
        sessionCtx = {
          serial: session.serial,
          logFilePath,
          startedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        await adapterManager.notifySessionStart(sessionCtx);
        pidTracker = new PidTracker(
          session.adb,
          config.filter.packageName,
          config.filter.pids,
          {
            pollIntervalMs: config.filter.pidPollIntervalMs,
            includeSubprocesses: config.filter.includeSubprocesses,
            exitedPidGraceMs: config.filter.exitedPidGraceMs
          }
        );
        activePidTracker = pidTracker;
        await pidTracker.start();
        collector = new LogcatStreamCollector({
          adb: session.adb,
          buffers: config.filter.buffers,
          minLevel: config.filter.minLevel,
          tags: config.filter.tags,
          getActivePids: () => pidTracker.getActivePids(),
          onRawEntry: (entry) => pidTracker.observeLogEntry(entry),
          resumeCursor,
          sinceNow: config.filter.sinceNow,
          onEntry: async (entry) => {
            const processed = await adapterManager.processEntry(entry, sessionCtx);
            if (!processed) {
              return;
            }
            await writer.writeLine(formatLogEntry(processed));
          }
        });
        activeCollector = collector;
        await Promise.race([
          collector.run(),
          session.transport.disconnected.then(() => {
            if (!shuttingDown) {
              console.log(`[adb] \u8BBE\u5907 ${session.serial} \u5DF2\u65AD\u5F00\u8FDE\u63A5\uFF0C\u51C6\u5907\u91CD\u8FDE...`);
            }
          })
        ]);
      } catch (error) {
        if (!shuttingDown) {
          const message = error instanceof Error ? error.message : String(error);
          console.error(`[main] \u91C7\u96C6\u4F1A\u8BDD\u5F02\u5E38\uFF1A${message}`);
        }
      } finally {
        activeCollector = null;
        activePidTracker = null;
        activeTransportClose = null;
        pidTracker?.stop();
        await collector?.stop();
        if (transport) {
          try {
            await transport.close();
          } catch {
          }
        }
        if (writer) {
          try {
            await writer.close();
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            console.error(`[storage] \u5173\u95ED\u65E5\u5FD7\u6587\u4EF6\u5931\u8D25\uFF1A${message}`);
          }
        }
        if (sessionCtx) {
          await adapterManager.notifySessionEnd(sessionCtx);
        }
      }
      if (!shuttingDown) {
        await sleep2(config.adb.reconnectIntervalMs);
      }
    }
  } finally {
    await adapterManager.stopPanels();
  }
  console.log("[main] \u5DF2\u5B89\u5168\u9000\u51FA\u3002");
}
async function runPanelMode(options) {
  const config = loadConfig(options.configPath);
  if (config.usedExampleFallback) {
    console.warn(
      `[config] \u672A\u627E\u5230\u6839\u76EE\u5F55 config.yaml\uFF0C\u5F53\u524D\u56DE\u9000\u4F7F\u7528\u793A\u4F8B\u914D\u7F6E\uFF1A${config.configPath}`
    );
  }
  const adapterManager = new AdapterManager(config.adapters.panel);
  await adapterManager.loadParsers(config.adapters.parsers);
  const serverManager = new AdbServerManager(config.adb);
  const controller = new PanelController({
    appVersion: APP_VERSION,
    config,
    serverManager,
    adapterManager,
    initialSerial: options.serial
  });
  const host = options.host ?? config.adapters.panel.host;
  const port = options.port ?? config.adapters.panel.port;
  const webServer = new WebPanelServer({
    controller,
    host,
    port,
    allowPortFallback: options.port === void 0
  });
  const url = await webServer.start();
  console.log(`[panel] Logcatapult Web \u63A7\u5236\u53F0\u5DF2\u542F\u52A8\uFF1A${url}`);
  if (options.open) {
    tryOpenBrowser(url);
  }
  await controller.start(true);
  let resolveExit = null;
  const exitPromise = new Promise((resolve) => {
    resolveExit = resolve;
  });
  let shuttingDown = false;
  const shutdown = (signalName) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    console.log(`
[panel] \u6536\u5230\u9000\u51FA\u4FE1\u53F7 ${signalName}\uFF0C\u6B63\u5728\u505C\u6B62\u91C7\u96C6\u5E76\u5173\u95ED\u63A7\u5236\u53F0...`);
    void (async () => {
      await controller.stop();
      await webServer.stop();
      resolveExit?.();
    })();
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  try {
    await exitPromise;
  } finally {
    process.off("SIGINT", shutdown);
    process.off("SIGTERM", shutdown);
  }
  console.log("[panel] \u5DF2\u5B89\u5168\u9000\u51FA\u3002");
}
async function main() {
  const rawArgs = process.argv.slice(2);
  if (rawArgs.includes("--v8-capture")) {
    const v8Args = rawArgs.filter((arg) => arg !== "--v8-capture");
    await runV8CaptureCli(v8Args);
    return;
  }
  const options = parseArgs(rawArgs);
  if (options.help) {
    printUsage();
    return;
  }
  if (options.version) {
    console.log(APP_VERSION);
    return;
  }
  if (options.check) {
    await runSelfCheck(options);
    return;
  }
  if (options.devices) {
    await runDevicesCommand(options);
    return;
  }
  if (options.cli) {
    await runCollectorLoop(options);
    return;
  }
  if (options.panel) {
    await runPanelMode(options);
    return;
  }
  const peekConfig = loadConfig(options.configPath);
  if (peekConfig.adapters.panel.enabled) {
    await runPanelMode(options);
    return;
  }
  await runCollectorLoop(options);
}
main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`\u9519\u8BEF\uFF1A${message}`);
  process.exitCode = 1;
});
//# sourceMappingURL=index.mjs.map
