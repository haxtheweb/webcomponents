#!/usr/bin/env node

/**
 * HAX Elements Discovery Script
 *
 * This script discovers ALL HAX-capable elements by looking for:
 * 1. Files that contain haxProperties methods
 * 2. setHaxProperties calls with element tag names
 * 3. Extracting titles from gizmo definitions where available
 *
 * The output format is: { "element-tag": "Human Readable Title" }
 *
 * The script will output to hax-elements-registry.json
 */

import fs from "fs";
import path from "path";
import { listFiles } from "./lib/list-files.mjs";

/**
 * Extract element name from file content using various methods
 */
function extractElementName(content, filename) {
  // Look for static get tag() methods FIRST (most reliable)
  const tagMatch = content.match(
    /static\s+get\s+tag\(\)\s*{\s*return\s+['"`]([a-z-]+)['"`]/,
  );
  if (tagMatch) {
    return tagMatch[1];
  }

  // Look for customElements.define calls with string literals
  const defineMatch = content.match(
    /customElements\.define\(['"`]([a-z-]+)['"`]/,
  );
  if (defineMatch) {
    return defineMatch[1];
  }

  // Look for customElements.define with .tag reference
  const defineTagMatch = content.match(/customElements\.define\([^,]+\.tag/);
  if (defineTagMatch) {
    const tagStatements =
      /static\s+get\s+tag\(\)\s*{\s*return\s+['"`]([a-z-]+)['"`]/.exec(content);
    if (tagStatements) {
      return tagStatements[1];
    }
  }

  // Look for customElements.define with .is reference (Polymer legacy)
  const defineIsMatch = content.match(/customElements\.define\([^,]+\.is/);
  if (defineIsMatch) {
    const isStatements =
      /static\s+get\s+is\(\)\s*{\s*return\s+['"`]([a-z-]+)['"`]/.exec(content);
    if (isStatements) {
      return isStatements[1];
    }
  }

  // Polymer legacy format
  const polymerLegacy = /is\s*:\s*['"`]([a-z-]+)['"`]/.exec(content);
  if (polymerLegacy) {
    return polymerLegacy[1];
  }

  // Fallback to filename
  const baseName = path.basename(filename, ".js");
  return baseName;
}

/**
 * The gizmo title in an element's lib/<tag>.haxProperties.json (next to its
 * source file, or in the package's lib folder), or null.
 * @param {string} file the element's source file
 * @param {string} tag
 */
function titleFromHaxPropertiesJson(file, tag) {
  const dir = path.dirname(file);
  const candidates = [
    path.join(dir, "lib", `${tag}.haxProperties.json`),
    path.join(dir, `${tag}.haxProperties.json`),
    path.join(dir, "..", "lib", `${tag}.haxProperties.json`),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        const schema = JSON.parse(fs.readFileSync(candidate, "utf8"));
        const title =
          schema && schema.gizmo && typeof schema.gizmo.title === "string"
            ? schema.gizmo.title.trim()
            : "";
        if (title) {
          return title;
        }
      }
    } catch {
      // a schema that can't be read falls back to the source's title
    }
  }
  return null;
}

/**
 * Extract title from gizmo object in haxProperties or setHaxProperties calls
 */
function extractTitleFromGizmo(content, fallbackName) {
  // Extract the gizmo block, then strip nested arrays so we only
  // match object-level properties (not "title" inside handles/tags).
  const gizmoBlock = content.match(
    /gizmo\s*:\s*\{([\s\S]*?)\}(?=\s*,|\s*\}|\s*$)/s,
  );
  if (gizmoBlock && gizmoBlock[1]) {
    // Remove any [...] blocks to avoid matching title inside handles, tags, etc.
    const gizmoWithoutArrays = gizmoBlock[1].replace(/\[[\s\S]*?\]/g, "");
    const titleMatch = gizmoWithoutArrays.match(
      /title\s*:\s*['"`]([^'"`]+)['"`]/,
    );
    const badTitles = ["title", "label", "alt", "caption"];
    if (titleMatch && titleMatch[1] && !badTitles.includes(titleMatch[1])) {
      return titleMatch[1];
    }
  }

  // Generate title from element name as fallback
  return generateTitle(fallbackName);
}

/**
 * Extract all setHaxProperties calls and their element names
 */
function extractSetHaxPropertiesElements(content) {
  const elements = [];

  // Match setHaxProperties calls: setHaxProperties(schema, "element-name"...)
  const setHaxMatches = content.matchAll(
    /(?:this\.)?(?:HAXWiring\.)?setHaxProperties\s*\([^,]+,\s*['"`]([a-z-]+)['"`]/g,
  );

  for (const match of setHaxMatches) {
    if (match[1]) {
      elements.push(match[1]);
    }
  }

  return elements;
}

/**
 * Extract human-readable title from element name
 */
function generateTitle(elementName) {
  return elementName
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

/**
 * A file defines a HAX schema when it declares haxProperties (a static
 * getter or field, a method, or an object key) or calls setHaxProperties.
 * Merely reading another element's `.haxProperties` (editor UI, reports,
 * builders) or mentioning the word in a comment does not count; matching on
 * the bare word put such files in the registry with made-up titles.
 */
const HAX_PROPERTIES_DEFINITION =
  /static\s+(get\s+)?haxProperties\b|(^|[^.\w])haxProperties\s*\(\s*\)\s*\{|(^|[^.\w])haxProperties\s*[:=](?!=)/m;

export function definesHaxProperties(content) {
  return HAX_PROPERTIES_DEFINITION.test(content);
}

export function hasHaxSchema(content) {
  return definesHaxProperties(content) || content.includes("setHaxProperties");
}

/**
 * Source without block comments and whole-line // comments, so a schema
 * definition or setHaxProperties call that only appears in documentation
 * (hax-store.js documents an 'instruction-card' example that way) does not
 * register a tag.
 */
export function stripComments(content) {
  return content
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^[ \t]*\/\/.*$/gm, "");
}

/**
 * Validate that the given name is a valid custom element name per spec.
 * Must be all lowercase, contain at least one hyphen, not start with a digit
 * or hyphen, and contain only lowercase letters, digits, and hyphens.
 */
function isValidCustomElementName(name) {
  if (!name || typeof name !== "string") {
    return false;
  }
  // Must contain at least one hyphen
  if (!name.includes("-")) {
    return false;
  }
  // Must not start with a digit or hyphen
  if (/^[0-9-]/.test(name)) {
    return false;
  }
  // Must contain only lowercase a-z, 0-9, and hyphens
  if (!/^[a-z0-9-]+$/.test(name)) {
    return false;
  }
  // Must not end with a hyphen
  if (name.endsWith("-")) {
    return false;
  }
  // Must not contain consecutive hyphens or start with xml
  if (name.includes("--") || name.toLowerCase().startsWith("xml")) {
    return false;
  }
  return true;
}

/**
 * Tags that must never be registered as HAX-capable elements even though
 * their sources contain haxProperties or setHaxProperties calls. These are
 * HAX editor internals, HAXCMS system internals, developer tooling, branding,
 * and the lrndesign chart family; none are authorable page blocks. (hax-store
 * is the editor's global state store; its entry previously picked up the
 * first primitive title found in its source, which is why it was registered
 * as "Basic Image".)
 */
export const EXCLUDED_ELEMENT_TAGS = new Set([
  // HAX editor internals, only exist inside the editing interface
  "hax-app-installer",
  "hax-autoloader",
  "hax-body",
  "hax-context-item",
  "hax-context-item-textop",
  "hax-store",
  // HAXCMS system internals, not authorable content
  "haxcms-site-disqus",
  "haxcms-site-editor-ui",
  // developer tooling, not page content
  "d-d-docs",
  "example-hax-element",
  // an application with its own interface, not a block placed in a page
  "grade-book",
  // chart family intentionally kept out of the registry
  "lrndesign-bar",
  "lrndesign-chart",
  "lrndesign-line",
  "lrndesign-pie",
  // branding element, not authorable content
  "hax-logo",
  // haxProperties is an empty placeholder ({}) and they are not blocks
  // authors place in content: simple-fields is the form system HAX editors
  // are built from, beaker-broker a data broker with no visible output
  "beaker-broker",
  "simple-fields",
  // themes that should not be authorable
  "glossy-portfolio-about",
  "glossy-portfolio-breadcrumb",
  "glossy-portfolio-card",
  "glossy-portfolio-footer",
  "glossy-portfolio-grid",
  "glossy-portfolio-header",
  "glossy-portfolio-home",
  "glossy-portfolio-theme",
  "site-available-themes",
  "resume-theme",
]);

/**
 * Check if element should be skipped
 */
function shouldSkipElement(elementName, filePath) {
  // Skip if no element name or doesn't look like a custom element
  if (!elementName || !isValidCustomElementName(elementName)) {
    return true;
  }

  // Never register internal or non-authorable elements
  if (EXCLUDED_ELEMENT_TAGS.has(elementName)) {
    return true;
  }

  // Exclude specific element names (base classes, utilities, etc.)
  const excludedNames = [
    "hax-body-behaviors", // Behavior mixin
    "simple-colors-shared-styles", // Shared styles
    "custom.es6",
  ];

  if (excludedNames.includes(elementName)) {
    return true;
  }

  // Exclude test files
  if (filePath.includes(".test") || elementName.includes(".test")) {
    return true;
  }

  // Exclude demo files
  if (filePath.includes("/demo/")) {
    return true;
  }

  return false;
}

/**
 * Extract HTML primitives from hax-store.js _buildPrimitiveDefinitions method
 */
function extractHtmlPrimitivesFromHaxStore() {
  const primitives = {};

  try {
    // Read the hax-store.js file to extract primitive definitions
    const haxStoreContent = fs.readFileSync(
      "./elements/hax-body/lib/hax-store.js",
      "utf8",
    );

    // Extract setHaxProperties calls for HTML primitives
    const primitiveMatches = [
      // Direct setHaxProperties calls with gizmo titles
      ...haxStoreContent.matchAll(
        /this\.setHaxProperties\([^,]*gizmo\s*:\s*{[^}]*title\s*:\s*['"](.*?)['"][^}]*}[^,]*,\s*['"](\w+)['"]\)/gs,
      ),
    ];

    for (const match of primitiveMatches) {
      const title = match[1];
      const tag = match[2];
      if (
        tag &&
        title &&
        [
          "img",
          "figure",
          "figcaption",
          "mark",
          "abbr",
          "a",
          "p",
          "table",
          "iframe",
          "hr",
        ].includes(tag)
      ) {
        primitives[tag] = title;
      }
    }

    // Extract from __primsBuilder object for other HTML tags
    const primsBuilderMatch = haxStoreContent.match(
      /this\.__primsBuilder\s*=\s*{([\s\S]*?)};/s,
    );
    if (primsBuilderMatch) {
      const primsContent = primsBuilderMatch[1];
      // Extract individual primitive definitions
      const primMatches = primsContent.matchAll(
        /(\w+)\s*:\s*{[^}]*title\s*:\s*['"](.*?)['"][^}]*}/gs,
      );

      for (const match of primMatches) {
        const tag = match[1];
        const title = match[2];
        if (tag && title) {
          primitives[tag] = title;
        }
      }
    }

    return primitives;
  } catch (error) {
    console.warn(
      "⚠️ Could not extract primitives from hax-store.js, using fallback list",
    );
    // Fallback list of common HTML primitives
    return {
      p: "Paragraph",
      h1: "Heading 1",
      h2: "Heading 2",
      h3: "Heading 3",
      h4: "Heading 4",
      h5: "Heading 5",
      h6: "Heading 6",
      img: "Image",
      figure: "Figure",
      figcaption: "Figure Caption",
      table: "Table",
      blockquote: "Block Quote",
      ol: "Numbered List",
      ul: "Bulleted List",
      li: "List Item",
      a: "Link",
      mark: "Highlight",
      abbr: "Abbreviation",
      hr: "Horizontal Line",
      iframe: "Embedded Frame",
      div: "Division",
      span: "Span",
      strong: "Bold",
      em: "Emphasis",
      b: "Bold",
      i: "Italic",
      u: "Underline",
      strike: "Cross Out",
      sub: "Subscript",
      sup: "Superscript",
      section: "Section",
      dl: "Data List",
      dt: "Data Term",
      dd: "Data Definition",
      code: "Code",
      pre: "Preformatted Text",
      kbd: "Keyboard Input",
      cite: "Citation",
      time: "Time",
    };
  }
}

/**
 * Main HAX elements discovery function
 */
async function discoverHaxElements() {
  console.log("🔍 Discovering ALL HAX-capable elements...");

  const haxElements = {};

  // First, add HTML primitives from hax-store.js
  const htmlPrimitives = extractHtmlPrimitivesFromHaxStore();
  Object.assign(haxElements, htmlPrimitives);

  try {
    // Find all JavaScript files in elements directory
    // the same list glob("./elements/**/*.js") with the demo, test and
    // node_modules ignores returned, from a plain directory walk
    const files = listFiles("elements", {
      prefix: "./elements/",
      skipDirs: ["demo", "test", "node_modules"],
      include: (name) =>
        name.endsWith(".js") &&
        !name.endsWith(".test.js") &&
        !name.endsWith(".min.js"),
    });

    console.log(
      `📁 Scanning ${files.length} JavaScript files for HAX schema definitions...`,
    );

    let elementsFound = 0;

    for (const file of files) {
      try {
        const content = stripComments(fs.readFileSync(file, "utf8"));

        // Check if this file contains HAX schema definitions
        if (hasHaxSchema(content)) {
          const elementsInFile = new Set();

          // Method 1: Look for elements with haxProperties methods
          if (definesHaxProperties(content)) {
            const elementName = extractElementName(content, file);
            if (elementName && !shouldSkipElement(elementName, file)) {
              const title = extractTitleFromGizmo(content, elementName);
              elementsInFile.add({ name: elementName, title: title });
            }
          }

          // Method 2: Look for setHaxProperties calls
          if (content.includes("setHaxProperties")) {
            const setHaxElements = extractSetHaxPropertiesElements(content);
            for (const elementName of setHaxElements) {
              if (elementName && !shouldSkipElement(elementName, file)) {
                const title = extractTitleFromGizmo(content, elementName);
                elementsInFile.add({ name: elementName, title: title });
              }
            }
          }

          // most elements keep their schema in lib/<tag>.haxProperties.json:
          // its gizmo title is the name people see in the editor
          for (const element of elementsInFile) {
            const titled = titleFromHaxPropertiesJson(file, element.name);
            if (titled) {
              element.title = titled;
            }
          }
          // Add all found elements to our registry
          for (const element of elementsInFile) {
            if (!haxElements[element.name]) {
              haxElements[element.name] = element.title;
              elementsFound++;
            }
          }
        }
      } catch (error) {
        console.warn(`⚠️  Error processing file ${file}: ${error.message}`);
      }
    }

    console.log(
      `🎨 Discovered ${elementsFound} elements with HAX schema definitions`,
    );
    const primitiveCount = Object.keys(htmlPrimitives).length;
    console.log(
      `📊 Total HAX-capable tags: ${Object.keys(haxElements).length} (${elementsFound} elements + ${primitiveCount} HTML primitives)`,
    );

    // Sort elements alphabetically by element name
    const sortedElements = Object.keys(haxElements)
      .sort((a, b) => a.localeCompare(b))
      .reduce((sorted, key) => {
        sorted[key] = haxElements[key];
        return sorted;
      }, {});

    // Write hax-elements-registry.json file
    const outputPath = "./hax-elements-registry.json";
    fs.writeFileSync(
      outputPath,
      JSON.stringify(sortedElements, null, 2) + "\n",
    );

    console.log(`📄 HAX elements registry written to: ${outputPath}`);

    // Also write to dist for local development
    const distPath = "./dist/hax-elements-registry.json";
    try {
      fs.writeFileSync(
        distPath,
        JSON.stringify(sortedElements, null, 2) + "\n",
      );
      console.log(`📄 Registry also written to: ${distPath}`);
    } catch (error) {
      console.warn(`⚠️  Could not write to dist: ${error.message}`);
    }

    // Write to haxcms-elements for theme support
    const haxcmsPath =
      "./elements/haxcms-elements/lib/hax-elements-registry.json";
    try {
      fs.writeFileSync(
        haxcmsPath,
        JSON.stringify(sortedElements, null, 2) + "\n",
      );
      console.log(`📄 Registry also written to: ${haxcmsPath}`);
    } catch (error) {
      console.warn(`⚠️  Could not write to haxcms-elements: ${error.message}`);
    }

    console.log("🎉 HAX elements discovery completed successfully!");

    return sortedElements;
  } catch (error) {
    console.error("❌ Error during HAX elements discovery:", error);
    process.exit(1);
  }
}

// Run the script if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  discoverHaxElements().catch((error) => {
    console.error("❌ Fatal error:", error);
    process.exit(1);
  });
}

export default discoverHaxElements;
