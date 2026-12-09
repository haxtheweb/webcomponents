/**
 * ESLint rule for URL sinks: places where a string becomes a link, a form
 * target, a frame source or the page address, so a javascript: (or
 * vbscript: / data:) value would run script when clicked or loaded.
 *
 *   haxtheweb-url/unsanitized-url-sink
 *     A value that is not a fixed or fixed-prefix string reaches a URL sink
 *     without passing through a URL guard first. Sinks checked:
 *       el.href = x, el.action = x, el.formAction = x
 *       location.href = x, location.assign(x), location.replace(x)
 *       window.open(x) / globalThis.open(x)
 *       el.setAttribute("href" | "xlink:href" | "action" | "formaction", x)
 *       lit html`` templates: href / xlink:href on any tag, action on
 *         <form>, formaction on <button>/<input>, src on <iframe>, <frame>,
 *         <embed>, data on <object>
 *
 * A value is accepted when it is:
 *   - a fixed string, or a template literal whose fixed start already
 *     settles the scheme ("/", "#", "?", "./", "../", "https://",
 *     "http://", "mailto:", "tel:")
 *   - a call to a URL guard: a function whose name starts with "sanitize"
 *     or "safe" (sanitizeURLValue, sanitizeEmbeddableURL, safeNavigateHref,
 *     safeHref, _safeHref), or encodeURIComponent
 *   - a property or getter whose name starts with "safe" / "_safe"
 *     (this.safeHref, this._safeFileHref): the guard lives in the getter
 *
 * Not checked: href on <link> (stylesheets and preloads never run a
 * javascript: URL), and values that cannot be a string (objects, arrays,
 * functions).
 *   - a ternary / || / ?? whose every branch is accepted, or a local
 *     variable whose every assignment is accepted
 *
 * The same guards are CodeQL barriers (.github/codeql/extensions), so code
 * this rule accepts with sanitizeURLValue does not come back as a CodeQL
 * js/xss or js/client-side-unvalidated-url-redirection alert.
 *
 * A sink that is safe for a reason the rule can't see carries an inline
 * exemption that says why: `// eslint-disable-next-line
 * haxtheweb-url/unsanitized-url-sink -- <reason>`. Sinks that predate the
 * rule are recorded in eslint-suppressions.json, which only shrinks.
 */

const SAFE_PREFIX = /^(\/|#|\?|\.{1,2}\/|https?:\/\/|mailto:|tel:)/i;
const GUARD_NAME = /^_?(sanitize|safe)/i;
const SINK_PROPERTIES = ["href", "action", "formAction"];
const SINK_ATTRIBUTES = ["href", "xlink:href", "action", "formaction"];

function calleeName(callee) {
  if (!callee) {
    return "";
  }
  if (callee.type === "Identifier") {
    return callee.name;
  }
  if (
    callee.type === "MemberExpression" &&
    !callee.computed &&
    callee.property.type === "Identifier"
  ) {
    return callee.property.name;
  }
  return "";
}

function findVariable(scope, name) {
  for (let current = scope; current; current = current.upper) {
    const variable = current.set.get(name);
    if (variable) {
      return variable;
    }
  }
  return null;
}

function isSafeVariable(node, context, seen) {
  const variable = findVariable(context.sourceCode.getScope(node), node.name);
  if (
    !variable ||
    seen.has(variable) ||
    variable.defs.length === 0 ||
    variable.defs.some((def) => def.type !== "Variable")
  ) {
    return GUARD_NAME.test(node.name);
  }
  const writes = variable.references.filter((ref) => ref.isWrite());
  if (writes.length === 0) {
    return false;
  }
  seen.add(variable);
  const safe = writes.every((ref) => {
    const parent = ref.identifier.parent;
    if (
      (parent.type === "AssignmentExpression" && parent.operator !== "=") ||
      parent.type === "ForInStatement" ||
      parent.type === "ForOfStatement"
    ) {
      return false;
    }
    return Boolean(ref.writeExpr) && isSafe(ref.writeExpr, context, seen);
  });
  seen.delete(variable);
  return safe;
}

function isSafe(node, context, seen = new Set()) {
  if (!node) {
    return true;
  }
  switch (node.type) {
    case "Literal":
      return true;
    case "Identifier":
      return node.name === "undefined" || isSafeVariable(node, context, seen);
    case "TemplateLiteral":
      if (node.expressions.length === 0) {
        return true;
      }
      return SAFE_PREFIX.test(node.quasis[0].value.cooked || "");
    case "BinaryExpression":
      // "/" + x, "#" + x: the fixed start settles the scheme
      if (node.operator !== "+") {
        return false;
      }
      return (
        (node.left.type === "Literal" &&
          typeof node.left.value === "string" &&
          SAFE_PREFIX.test(node.left.value)) ||
        (node.left.type === "BinaryExpression" &&
          isSafe(node.left, context, seen)) ||
        (node.left.type === "TemplateLiteral" && isSafe(node.left, context, seen))
      );
    case "CallExpression": {
      const name = calleeName(node.callee);
      return GUARD_NAME.test(name) || name === "encodeURIComponent";
    }
    case "MemberExpression":
      return (
        !node.computed &&
        node.property.type === "Identifier" &&
        GUARD_NAME.test(node.property.name)
      );
    case "ConditionalExpression":
      return (
        isSafe(node.consequent, context, seen) &&
        isSafe(node.alternate, context, seen)
      );
    case "LogicalExpression":
      return isSafe(node.left, context, seen) && isSafe(node.right, context, seen);
    case "AwaitExpression":
      return isSafe(node.argument, context, seen);
    default:
      return false;
  }
}

// the page address: location, or location on window / globalThis /
// document (not some other object's .location property)
function isLocation(node) {
  if (!node) {
    return false;
  }
  if (node.type === "Identifier") {
    return node.name === "location";
  }
  return (
    node.type === "MemberExpression" &&
    !node.computed &&
    node.property.type === "Identifier" &&
    node.property.name === "location" &&
    (isWindowLike(node.object) ||
      (node.object.type === "Identifier" && node.object.name === "document") ||
      (node.object.type === "MemberExpression" &&
        !node.object.computed &&
        isWindowLike(node.object.object) &&
        node.object.property.name === "document"))
  );
}

// values that can never be a URL string
const NOT_A_URL = [
  "ObjectExpression",
  "ArrayExpression",
  "FunctionExpression",
  "ArrowFunctionExpression",
  "ClassExpression",
];

function isWindowLike(node) {
  return (
    node &&
    node.type === "Identifier" &&
    ["window", "globalThis", "self", "top", "parent"].includes(node.name)
  );
}

// which URL attribute an html`` expression is the value of, or "" when none.
// `before` is all template text up to the expression.
function templateSink(before) {
  const attr = /\s([a-zA-Z:-]+)\s*=\s*["']?$/.exec(before);
  if (!attr) {
    return "";
  }
  const name = attr[1].toLowerCase();
  // the tag the attribute belongs to: the last "<tag" not yet closed
  const open = before.lastIndexOf("<");
  const tagMatch =
    open === -1 ? null : /^<([a-zA-Z][\w-]*)/.exec(before.slice(open));
  const tag = tagMatch ? tagMatch[1].toLowerCase() : "";
  if (name === "href" || name === "xlink:href") {
    // a stylesheet or preload <link> never runs a javascript: URL
    return tag === "link" ? "" : name;
  }
  if (name === "action" && tag === "form") {
    return "form action";
  }
  if (name === "formaction" && (tag === "button" || tag === "input")) {
    return tag + " formaction";
  }
  if (name === "src" && ["iframe", "frame", "embed"].includes(tag)) {
    return tag + " src";
  }
  if (name === "data" && tag === "object") {
    return "object data";
  }
  return "";
}

const unsanitizedUrlSink = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Require values written as link, form or frame URLs to be fixed or passed through a URL guard",
    },
    schema: [],
    messages: {
      sink: "{{sink}} receives a URL that is not fixed. Pass it through sanitizeURLValue(value, \"\") from @haxtheweb/utils/lib/url.js (sanitizeEmbeddableURL for frames) so javascript: never gets there; CodeQL treats both as sanitizers.",
    },
  },
  create(context) {
    function report(node, sink) {
      context.report({ node, messageId: "sink", data: { sink } });
    }
    return {
      AssignmentExpression(node) {
        const left = node.left;
        if (
          node.operator !== "=" ||
          left.type !== "MemberExpression" ||
          left.computed ||
          left.property.type !== "Identifier"
        ) {
          return;
        }
        const prop = left.property.name;
        if (NOT_A_URL.includes(node.right.type)) {
          return;
        }
        if (isLocation(left)) {
          if (!isSafe(node.right, context)) {
            report(node.right, "location");
          }
          return;
        }
        if (SINK_PROPERTIES.includes(prop) && !isSafe(node.right, context)) {
          report(node.right, "." + prop);
        }
      },
      CallExpression(node) {
        const callee = node.callee;
        const name = calleeName(callee);
        if (
          (name === "assign" || name === "replace") &&
          callee.type === "MemberExpression" &&
          isLocation(callee.object)
        ) {
          if (!isSafe(node.arguments[0], context)) {
            report(node, "location." + name);
          }
        } else if (
          name === "open" &&
          (callee.type === "Identifier" ||
            (callee.type === "MemberExpression" && isWindowLike(callee.object)))
        ) {
          if (node.arguments.length && !isSafe(node.arguments[0], context)) {
            report(node, "window.open");
          }
        } else if (name === "setAttribute" || name === "setAttributeNS") {
          const nameArg = node.arguments[name === "setAttribute" ? 0 : 1];
          const valueArg = node.arguments[name === "setAttribute" ? 1 : 2];
          if (
            nameArg &&
            nameArg.type === "Literal" &&
            typeof nameArg.value === "string" &&
            SINK_ATTRIBUTES.includes(nameArg.value.toLowerCase()) &&
            !isSafe(valueArg, context)
          ) {
            report(node, `setAttribute("${nameArg.value}")`);
          }
        }
      },
      TaggedTemplateExpression(node) {
        if (calleeName(node.tag) !== "html") {
          return;
        }
        const quasi = node.quasi;
        let before = "";
        for (let i = 0; i < quasi.expressions.length; i++) {
          before += quasi.quasis[i].value.raw;
          const sink = templateSink(before);
          if (sink && !isSafe(quasi.expressions[i], context)) {
            report(quasi.expressions[i], sink + " binding");
          }
          before += "${}";
        }
      },
    };
  },
};

export default {
  meta: { name: "haxtheweb-url" },
  rules: {
    "unsanitized-url-sink": unsanitizedUrlSink,
  },
};
