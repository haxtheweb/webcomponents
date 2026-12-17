import { expect, fixture, html } from "@open-wc/testing";

globalThis.appSettings = {};

const { store } = await import("../lib/v2/AppHaxStore.js");
await import("../lib/v2/app-hax-whats-new.js");

const FEATURE = {
  uuid: "f",
  key: "feature",
  label: "Feature",
  icon: "icons:stars",
  color: "--ddd-primary-8",
  ink: "black",
};
const entry = (uuid, over = {}) => ({
  uuid,
  slug: uuid,
  type: FEATURE.uuid,
  label: `Entry ${uuid}`,
  description: `About ${uuid}`,
  ...over,
});
const tips = ["t1", "t2", "t3", "t4"].map((u) => entry(u, { kind: "tip" }));

store.AppHaxAPI = {
  makeCall: async (name) => {
    if (name === "getWhatsNew") {
      return {
        status: 200,
        data: {
          version: "26.12.0",
          types: [FEATURE],
          release: {
            uuid: "r1",
            items: [
              entry("a", {
                visual: { mode: "screenshot", file: "a.webp", alt: "Shot A" },
              }),
              entry("b"),
              entry("c"),
            ],
          },
        },
      };
    }
    if (name === "getTips") {
      return {
        status: 200,
        data: { types: [FEATURE], items: tips, today: "t3" },
      };
    }
    return { status: 200, data: {} };
  },
};

async function dialog() {
  return fixture(html`<app-hax-whats-new></app-hax-whats-new>`);
}
const q = (el, sel) => el.shadowRoot.querySelector(sel);
const footer = (el) => [
  ...el.shadowRoot.querySelectorAll(".button-group .hax-ui-btn"),
];

describe("app-hax-whats-new (haxtheweb/issues#3172)", () => {
  it("opens the newest release from the endpoint, titled with the version", async () => {
    const el = await dialog();
    await el.openWhatsNew();
    await el.updateComplete;
    expect(el.mode).to.equal("whatsNew");
    expect(q(el, ".hax-ui-dialog-title").textContent.trim()).to.equal(
      "What's new in HAX 26.12.0",
    );
    expect(q(el, "#entry-title").textContent).to.equal("Entry a");
    expect(q(el, ".visual img").getAttribute("alt")).to.equal("Shot A");
    expect(q(el, ".visual img").src).to.contain(
      "/lib/whats-new/visuals/a.webp",
    );
  });

  it("opens at an entry and steps through to Done", async () => {
    const el = await dialog();
    await el.openWhatsNew("b");
    await el.updateComplete;
    expect(el.index).to.equal(1);
    footer(el).pop().click();
    await el.updateComplete;
    expect(el.index).to.equal(2);
    const done = footer(el).pop();
    expect(done.textContent).to.contain("Done");
    // Done marks the release welcome read (haxtheweb/issues#3542 C7)
    let read = 0;
    const heard = () => read++;
    globalThis.addEventListener("app-hax-whats-new-read", heard);
    done.click();
    await el.updateComplete;
    globalThis.removeEventListener("app-hax-whats-new-read", heard);
    expect(el.open).to.equal(false);
    expect(read).to.equal(1);
  });

  // the owner's call: closing What's New any way marks it read
  // (haxtheweb/issues#3542 C7)
  const readsWhenClosed = async (how, mode = "whatsNew") => {
    const el = await dialog();
    if (mode === "tips") {
      await el.openTips();
    } else {
      await el.openWhatsNew("c");
    }
    await el.updateComplete;
    let read = 0;
    const heard = () => read++;
    globalThis.addEventListener("app-hax-whats-new-read", heard);
    if (how === "x") {
      q(el, ".hax-ui-dialog-close").click();
    } else {
      // web-dialog fires close when Escape dismisses it
      q(el, "web-dialog").dispatchEvent(new CustomEvent("close"));
    }
    await el.updateComplete;
    globalThis.removeEventListener("app-hax-whats-new-read", heard);
    expect(el.open).to.equal(false);
    return read;
  };

  it("closing with X marks it read once", async () => {
    expect(await readsWhenClosed("x")).to.equal(1);
  });

  it("closing with Escape marks it read once", async () => {
    expect(await readsWhenClosed("escape")).to.equal(1);
  });

  it("closing tips does not mark What's New read", async () => {
    expect(await readsWhenClosed("x", "tips")).to.equal(0);
  });

  it("keeps every step the same size, with or without a picture", async () => {
    const el = await dialog();
    await el.openWhatsNew();
    await el.updateComplete;
    const dialogBox = () =>
      q(el, "web-dialog").shadowRoot.querySelector("#dialog") ||
      q(el, "web-dialog");
    const size = () => {
      const r = q(el, ".body").getBoundingClientRect();
      return [Math.round(r.width), Math.round(r.height)];
    };
    expect(dialogBox()).to.exist;
    const first = size();
    el._go(1);
    await el.updateComplete;
    // entry b has no picture: its mark fills the same box
    expect(q(el, ".visual.mark")).to.exist;
    expect(size()).to.deep.equal(first);
  });

  it("opens tips with today's first and the rest after it", async () => {
    const el = await dialog();
    await el.openTips();
    await el.updateComplete;
    expect(el.mode).to.equal("tips");
    expect(q(el, ".hax-ui-dialog-title").textContent.trim()).to.equal(
      "Did you know?",
    );
    expect(el.items[0].uuid).to.equal("t3");
    expect(el.items.map((e) => e.uuid).sort()).to.deep.equal([
      "t1",
      "t2",
      "t3",
      "t4",
    ]);
    expect(el.index).to.equal(0);
  });

  it("opens the tip asked for first", async () => {
    const el = await dialog();
    await el.openTips("t2");
    await el.updateComplete;
    expect(el.items[0].uuid).to.equal("t2");
    expect(q(el, "#entry-title").textContent).to.equal("Entry t2");
  });
});
