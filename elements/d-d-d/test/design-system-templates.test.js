import { expect } from "@open-wc/testing";

import { dddTemplates, HAX_CAPABILITY } from "../lib/DDDPatternLibrary.js";
import {
  designSystemStaxId,
  recipeTags,
  unlistedRecipeTags,
  templateGap,
  syncDesignSystemTemplates,
  removeIncompatibleTemplates,
} from "../lib/DesignSystemTemplates.js";

// a store that records what a template would insert, the way hax-store
// registers a hax-stax: one entry per haxsgId
function fakeStore(options = {}) {
  const store = {
    staxList: [],
    elementList: options.elementList || {},
    platformAllows: (key) =>
      options.disallow ? !options.disallow.includes(key) : true,
    htmlToHaxElements: (html) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      return Promise.resolve(
        Array.from(doc.body.children).map((node) => ({
          tag: node.tagName.toLowerCase(),
          properties: {},
          content: node.innerHTML,
        })),
      );
    },
    appendChild: (staxEl) => {
      const entry = staxEl.data;
      entry.index = store.staxList.length;
      store.staxList = [...store.staxList, entry];
    },
    write: () => {},
  };
  return store;
}

// a manager with a chain of systems, like DesignSystemManager
function fakeManager(systems, active) {
  return {
    systems,
    active,
    systemChain(name) {
      const chain = [];
      let current = systems[name];
      while (current && !chain.includes(current)) {
        chain.unshift(current);
        current = current.extends ? systems[current.extends] : null;
      }
      return chain;
    },
  };
}

const area = (id, html, components) => ({
  id,
  title: id,
  description: id,
  components,
  html,
  hax: { publish: "stax-area", templateType: "area" },
});

describe("DDD template set", () => {
  const set = dddTemplates();

  it("ships the five templates issue 3040 asks for", () => {
    expect(set.map((t) => t.title)).to.deep.equal([
      "Landing page",
      "Lesson overview",
      "Lecture",
      "Steps to complete",
      "Self check with exposition",
    ]);
  });

  it("publishes landing page, lesson overview and lecture as pages", () => {
    const pages = set
      .filter((t) => t.hax.publish === "stax-page")
      .map((t) => t.id);
    expect(pages).to.deep.equal([
      "ddd-tpl-landing-page",
      "ddd-tpl-lesson-overview",
      "ddd-tpl-lecture",
    ]);
  });

  it("publishes steps and self check as blocks", () => {
    const areas = set
      .filter((t) => t.hax.publish === "stax-area")
      .map((t) => t.id);
    expect(areas).to.deep.equal([
      "ddd-tpl-steps-to-complete",
      "ddd-tpl-self-check-exposition",
    ]);
  });

  for (const template of dddTemplates()) {
    it(`${template.id} lists every custom element its recipe uses`, () => {
      expect(unlistedRecipeTags(template)).to.deep.equal([]);
    });

    it(`${template.id} uses only HAX-capable components`, () => {
      for (const tag of template.components) {
        expect(HAX_CAPABILITY[tag], tag).to.equal(true);
      }
      expect(templateGap(template)).to.equal(null);
    });

    it(`${template.id} recipe parses to well formed HTML`, () => {
      const doc = new DOMParser().parseFromString(template.html, "text/html");
      expect(doc.body.children.length).to.be.greaterThan(0);
      // nothing the parser had to drop or repair into the head
      expect(doc.head.children.length).to.equal(0);
    });
  }
});

describe("recipeTags", () => {
  it("lists each tag once in order of first use", () => {
    expect(
      recipeTags("<p>a</p><self-check><p>b</p></self-check>"),
    ).to.deep.equal(["p", "self-check"]);
  });
});

describe("templateGap", () => {
  it("reports a custom element the recipe uses but does not list", () => {
    const gap = templateGap(
      area("x", "<self-check></self-check><stop-note></stop-note>", [
        "self-check",
      ]),
    );
    expect(gap.components).to.deep.equal(["stop-note"]);
  });

  it("reports components that are not HAX-capable", () => {
    const gap = templateGap(
      area("x", "<simple-pager></simple-pager>", ["simple-pager"]),
    );
    expect(gap.reason).to.include("non-HAX-capable");
  });

  it("accepts a bridge element the HAX store has a schema for", () => {
    const store = fakeStore({ elementList: { "bridge-card": {} } });
    expect(
      templateGap(
        area("x", "<bridge-card></bridge-card>", ["bridge-card"]),
        store,
      ),
    ).to.equal(null);
  });
});

describe("syncDesignSystemTemplates", () => {
  const base = {
    name: "base",
    templates: [area("one", "<p>one</p>", [])],
  };
  const dialect = {
    name: "dialect",
    extends: "base",
    templates: [area("two", "<p>two</p>", [])],
  };
  const other = {
    name: "other",
    templates: [area("three", "<p>three</p>", [])],
  };
  const systems = { base, dialect, other };

  it("does nothing without a store or a manager", async () => {
    const result = await syncDesignSystemTemplates(null, null);
    expect(result.registered).to.deep.equal([]);
  });

  it("lists the active system's templates and those of the systems it extends", async () => {
    const store = fakeStore();
    const result = await syncDesignSystemTemplates(
      store,
      fakeManager(systems, "dialect"),
    );
    expect(result.registered).to.deep.equal([
      designSystemStaxId("base", "one"),
      designSystemStaxId("dialect", "two"),
    ]);
    expect(store.staxList[0].details.designSystem).to.equal("base");
    expect(store.staxList[0].details.source).to.equal("base");
    expect(store.staxList[0].details.templateType).to.equal("area");
  });

  it("does not list a template twice", async () => {
    const store = fakeStore();
    const manager = fakeManager(systems, "base");
    await syncDesignSystemTemplates(store, manager);
    const again = await syncDesignSystemTemplates(store, manager);
    expect(again.registered).to.deep.equal([]);
    expect(store.staxList.length).to.equal(1);
  });

  it("takes templates back out when their system stops being active", async () => {
    const store = fakeStore();
    const manager = fakeManager(systems, "dialect");
    await syncDesignSystemTemplates(store, manager);
    manager.active = "other";
    const result = await syncDesignSystemTemplates(store, manager);
    expect(result.removed).to.deep.equal([
      designSystemStaxId("base", "one"),
      designSystemStaxId("dialect", "two"),
    ]);
    expect(store.staxList.map((s) => s.details.haxsgId)).to.deep.equal([
      designSystemStaxId("other", "three"),
    ]);
    expect(store.staxList[0].index).to.equal(0);
  });

  it("keeps templates that did not come from a design system", () => {
    const store = fakeStore();
    store.staxList = [{ details: { title: "Saved by me" }, stax: [] }];
    expect(removeIncompatibleTemplates(store, [])).to.deep.equal([]);
    expect(store.staxList.length).to.equal(1);
  });

  it("skips page templates when the platform does not allow them", async () => {
    const store = fakeStore({ disallow: ["pageTemplates"] });
    const pages = {
      name: "pages",
      templates: [
        {
          ...area("page", "<p>page</p>", []),
          hax: { publish: "stax-page", templateType: "page" },
        },
      ],
    };
    const result = await syncDesignSystemTemplates(
      store,
      fakeManager({ pages }, "pages"),
    );
    expect(result.registered).to.deep.equal([]);
    expect(result.skipped[0].reason).to.include("pageTemplates");
  });

  it("waits until the store knows every block of a template (haxtheweb/issues#3559 S95)", async () => {
    const store = fakeStore();
    const known = ["p"];
    const convert = store.htmlToHaxElements;
    store.htmlToHaxElements = async (source) =>
      (await convert(source)).filter((block) => known.includes(block.tag));
    const manager = fakeManager(
      {
        mixed: {
          name: "mixed",
          templates: [area("both", "<p>one</p><h2>two</h2>", [])],
        },
      },
      "mixed",
    );
    const early = await syncDesignSystemTemplates(store, manager);
    expect(early.registered).to.deep.equal([]);
    expect(store.staxList.length).to.equal(0);
    known.push("h2");
    const later = await syncDesignSystemTemplates(store, manager);
    expect(later.registered).to.deep.equal([
      designSystemStaxId("mixed", "both"),
    ]);
    expect(store.staxList[0].stax.length).to.equal(2);
  });

  it("reports gaps instead of listing a template that would not be editable", async () => {
    const store = fakeStore();
    const gappy = {
      name: "gappy",
      templates: [
        area("bad", "<simple-pager></simple-pager>", ["simple-pager"]),
      ],
    };
    const result = await syncDesignSystemTemplates(
      store,
      fakeManager({ gappy }, "gappy"),
    );
    expect(result.registered).to.deep.equal([]);
    expect(result.gaps[0].id).to.equal(designSystemStaxId("gappy", "bad"));
  });

  it("loads a system's templates from its importer", async () => {
    const store = fakeStore();
    const lazy = {
      name: "lazy",
      templates: {
        importer: () =>
          Promise.resolve({ lazyTemplates: () => [area("l", "<p>l</p>", [])] }),
        exportName: "lazyTemplates",
      },
    };
    const result = await syncDesignSystemTemplates(
      store,
      fakeManager({ lazy }, "lazy"),
    );
    expect(result.registered).to.deep.equal([designSystemStaxId("lazy", "l")]);
  });

  it("publishes all five DDD templates while DDD is active", async () => {
    const store = fakeStore();
    const ddd = { name: "ddd", templates: dddTemplates() };
    const result = await syncDesignSystemTemplates(
      store,
      fakeManager({ ddd }, "ddd"),
    );
    expect(result.gaps).to.deep.equal([]);
    expect(result.registered.length).to.equal(5);
  });
});
