#!/usr/bin/env node

/**
 * Design system discovery
 *
 * Lists the design systems a site can pick separately from its theme
 * (metadata.theme.designSystem in site.json). Each one is a DDD bridge:
 * elements/<package>/design-system/bridge.json plus the
 * lib/<Prefix>DesignSystem.js module that registers and activates it.
 *
 * Writes elements/haxcms-elements/lib/designSystems.json, which the site
 * builder and the appearance settings read. Only modules listed there can
 * be imported for a site; the value saved in site.json is a key into it.
 *
 * Each bridge.json also carries an identity block: who makes the system,
 * whether it is an official system or a HAX one, what it is for, where
 * people see it, and the icon and DDD colors HAX draws it with. Pickers show
 * it so a site owner knows what they are choosing (Material 3 is Google's).
 * The shape is elements/haxcms-elements/lib/designSystems.schema.json; this
 * script refuses a bridge whose identity does not fit it, whose icon does
 * not exist, or whose icon would not reach 3:1 on its color.
 *
 * usage: node scripts/design-system-discovery.mjs [--check]
 */
import fs from "fs";
import path from "path";

const ROOT = process.cwd();
const ELEMENTS = path.join(ROOT, "elements");
const OUT = path.join(ELEMENTS, "haxcms-elements", "lib", "designSystems.json");
const TOKENS = JSON.parse(
  fs.readFileSync(
    path.join(ELEMENTS, "d-d-d", "design-system", "source", "tokens.json"),
    "utf8",
  ),
);
const IDENTITY_FIELDS = [
  "maker",
  "makerKind",
  "origin",
  "purpose",
  "seenIn",
  "icon",
  "color",
  "on",
];
const MAKER_KINDS = ["company", "government", "open-source", "hax"];
const ORIGINS = ["official", "hax-original", "hax-homage"];

/** the DDD value of a named color (ddd-theme-default-<name>) */
function dddColor(name, pkg) {
  const token = TOKENS.color.tokens.find(
    (t) => t.name === `ddd-theme-default-${name}`,
  );
  if (!token || !/^#[0-9a-f]{6}$/i.test(token.value)) {
    throw new Error(`${pkg}: identity color "${name}" is not a solid DDD color`);
  }
  return token.value.toLowerCase();
}

function contrast(a, b) {
  const lum = (hex) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const f = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** simple-icon and hax-iconset names that exist, "set:name" */
function iconExists(icon) {
  const [set, name] = icon.split(":");
  return [
    path.join(ELEMENTS, "simple-icon", "lib", "svgs", set, `${name}.svg`),
    path.join(ELEMENTS, "hax-iconset", "lib", "svgs", set, `${name}.svg`),
  ].some((f) => fs.existsSync(f));
}

/** the identity block, checked against designSystems.schema.json */
function identity(bridge, pkg) {
  const id = bridge.identity;
  if (!id || typeof id !== "object") {
    throw new Error(`${pkg}: design-system/bridge.json has no identity block`);
  }
  for (const field of IDENTITY_FIELDS) {
    if (typeof id[field] !== "string" || !id[field].trim()) {
      throw new Error(`${pkg}: identity.${field} is missing`);
    }
  }
  if (!MAKER_KINDS.includes(id.makerKind)) {
    throw new Error(`${pkg}: identity.makerKind must be one of ${MAKER_KINDS}`);
  }
  if (!ORIGINS.includes(id.origin)) {
    throw new Error(`${pkg}: identity.origin must be one of ${ORIGINS}`);
  }
  for (const field of ["purpose", "seenIn"]) {
    if (id[field].length > 140) {
      throw new Error(`${pkg}: identity.${field} is over 140 characters`);
    }
  }
  if (!/^[a-z0-9-]+:[a-z0-9-]+$/.test(id.icon) || !iconExists(id.icon)) {
    throw new Error(`${pkg}: identity.icon "${id.icon}" is not a simple-icon`);
  }
  const colorValue = dddColor(id.color, pkg);
  const onValue = dddColor(id.on, pkg);
  if (contrast(colorValue, onValue) < 3) {
    throw new Error(
      `${pkg}: identity.on (${id.on}) is under 3:1 on identity.color (${id.color})`,
    );
  }
  const licenses = [
    ...new Set((bridge.sources || []).map((s) => s.license).filter(Boolean)),
  ];
  return { ...pick(id, IDENTITY_FIELDS), colorValue, onValue, licenses };
}

function pick(o, keys) {
  return Object.fromEntries(keys.map((k) => [k, o[k]]));
}

// A system a theme defines only for itself stays with that theme.
const PRIVATE = {
  keepcase: "vhs-blog-theme's own system, dark by design",
  glossy: "glossy-portfolio-theme's own system, dark by design",
};

function discover() {
  const systems = {};
  const packages = fs.readdirSync(ELEMENTS).sort();
  for (const pkg of packages) {
    const bridgeFile = path.join(ELEMENTS, pkg, "design-system", "bridge.json");
    if (!fs.existsSync(bridgeFile)) {
      continue;
    }
    const bridge = JSON.parse(fs.readFileSync(bridgeFile, "utf8"));
    const name = bridge.system;
    if (!name || PRIVATE[name]) {
      continue;
    }
    const prefix = bridge.prefix;
    const moduleFile = path.join(
      ELEMENTS,
      pkg,
      "lib",
      `${prefix}DesignSystem.js`,
    );
    if (!fs.existsSync(moduleFile)) {
      throw new Error(`${pkg}: bridge has no lib/${prefix}DesignSystem.js`);
    }
    const source = fs.readFileSync(moduleFile, "utf8");
    const activate = `activate${prefix}DesignSystem`;
    if (!new RegExp(`export function ${activate}\\b`).test(source)) {
      throw new Error(`${pkg}: lib/${prefix}DesignSystem.js has no ${activate}`);
    }
    systems[name] = {
      name,
      title: bridge.title || name,
      homepage: bridge.homepage || "",
      theme: pkg,
      path: `@haxtheweb/${pkg}/lib/${prefix}DesignSystem.js`,
      activate,
      ...identity(bridge, pkg),
    };
  }
  return systems;
}

const systems = discover();
const json = JSON.stringify(systems, null, 2) + "\n";
if (process.argv.includes("--check")) {
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
  if (current !== json) {
    console.error(
      "designSystems.json is out of date: run node scripts/design-system-discovery.mjs",
    );
    process.exit(1);
  }
  console.log(`designSystems.json is current (${Object.keys(systems).length})`);
} else {
  fs.writeFileSync(OUT, json);
  console.log(
    `Wrote ${path.relative(ROOT, OUT)}: ${Object.keys(systems).join(", ")}`,
  );
}
