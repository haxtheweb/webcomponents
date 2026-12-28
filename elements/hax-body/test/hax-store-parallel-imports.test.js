// App store elements download together and register in the app store's
// order. One at a time, each of ~120 elements waited a round trip for the
// one before it.
import { expect } from "@open-wc/testing";
import { HAXStore } from "../lib/hax-store.js";

// the module waits for `gate` (a global promise), when it has one
const moduleFor = (tag, gate) =>
  URL.createObjectURL(
    new Blob(
      [
        `         ${gate ? `await globalThis.${gate};` : ""}
         customElements.define("${tag}", class extends HTMLElement {
           static get haxProperties() { return { api: "1", tag: "${tag}" }; }
         });`,
      ],
      { type: "text/javascript" },
    ),
  );

describe("hax-store app store imports", () => {
  const saved = {};
  let registered;
  beforeEach(() => {
    registered = [];
    saved.setHaxProperties = HAXStore.setHaxProperties;
    saved.warn = console.warn;
    HAXStore.setHaxProperties = (props, tag) => registered.push(tag);
  });
  afterEach(() => {
    HAXStore.setHaxProperties = saved.setHaxProperties;
    console.warn = saved.warn;
  });

  it("starts them together and registers them in order", async () => {
    const autoloader = document.createElement("div");
    let open;
    globalThis.__haxSlowGate = new Promise((resolve) => {
      open = resolve;
    });
    const done = HAXStore._handleDynamicImports(
      {
        "parallel-slow": moduleFor("parallel-slow", "__haxSlowGate"),
        "parallel-fast": moduleFor("parallel-fast"),
      },
      autoloader,
    );
    // the second arrives while the first is still loading
    await customElements.whenDefined("parallel-fast");
    expect(customElements.get("parallel-slow")).to.equal(undefined);
    expect(registered).to.deep.equal([]);
    open();
    await done;
    expect(registered).to.deep.equal(["parallel-slow", "parallel-fast"]);
  });

  it("never requests a module from an origin that is not allowed", async () => {
    const warnings = [];
    console.warn = (...args) => warnings.push(args.join(" "));
    const url = "https://not-allowed.example/parallel-bad.js";
    expect(HAXStore._elementImportPath(url, "/base/")).to.equal(null);
    await HAXStore._handleDynamicImports(
      { "parallel-bad": url },
      document.createElement("div"),
    );
    expect(warnings.join(" ")).to.contain("refusing to import parallel-bad");
    expect(
      performance.getEntriesByType("resource").some((e) => e.name === url),
    ).to.equal(false);
  });

  it("one that fails does not stop the rest", async () => {
    console.warn = () => {};
    const autoloader = document.createElement("div");
    await HAXStore._handleDynamicImports(
      {
        "parallel-missing": new URL("./no-such-file.js", import.meta.url).href,
        "parallel-after": moduleFor("parallel-after"),
      },
      autoloader,
    );
    expect(autoloader.querySelector("parallel-missing")).to.exist;
    expect(registered).to.deep.equal(["parallel-after"]);
  });
});
