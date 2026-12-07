import { expect, waitUntil } from "@open-wc/testing";
import {
  saveUnsavedWork,
  readUnsavedWork,
  listUnsavedWork,
  clearUnsavedWork,
  clearUnsavedWorkWhere,
  watchUnsavedWork,
  UNSAVED_WORK_MAX_AGE_MS,
} from "../lib/data-loss-trap.js";

// Copies of unsaved work kept in IndexedDB (haxtheweb/issues#1306).
describe("data-loss-trap", () => {
  afterEach(async () => {
    await clearUnsavedWorkWhere("test|");
  });

  it("keeps, reads and drops a copy", async () => {
    expect(await saveUnsavedWork("test|a", "<p>hi</p>", { title: "A" })).to.be
      .true;
    const copy = await readUnsavedWork("test|a");
    expect(copy.value).to.equal("<p>hi</p>");
    expect(copy.meta.title).to.equal("A");
    expect(copy.savedAt).to.be.a("number");
    expect(await clearUnsavedWork("test|a")).to.be.true;
    expect(await readUnsavedWork("test|a")).to.equal(null);
  });

  it("lists by prefix, newest first, and clears by prefix", async () => {
    await saveUnsavedWork("test|site1|1", "one");
    await saveUnsavedWork("test|site1|2", "two");
    await saveUnsavedWork("test|site2|1", "other");
    const site1 = await listUnsavedWork("test|site1|");
    expect(site1.map((c) => c.value)).to.have.members(["one", "two"]);
    expect(site1[0].savedAt).to.be.at.least(site1[1].savedAt);
    await clearUnsavedWorkWhere("test|site1|");
    expect(await listUnsavedWork("test|site1|")).to.have.length(0);
    expect(await readUnsavedWork("test|site2|1")).to.not.equal(null);
  });

  it("refuses an empty key or prefix", async () => {
    expect(await saveUnsavedWork("", "x")).to.be.false;
    expect(await readUnsavedWork("")).to.equal(null);
    expect(await clearUnsavedWorkWhere("")).to.be.false;
  });

  it("keeps calls in order: a clear after a save wins", async () => {
    saveUnsavedWork("test|order", "draft");
    const cleared = clearUnsavedWork("test|order");
    await cleared;
    expect(await readUnsavedWork("test|order")).to.equal(null);
  });

  it("keeps copies for a week", () => {
    expect(UNSAVED_WORK_MAX_AGE_MS).to.equal(7 * 24 * 60 * 60 * 1000);
  });

  describe("watchUnsavedWork", () => {
    it("takes a copy once things go quiet after a change", async () => {
      let value = "<p>first</p>";
      const watch = watchUnsavedWork(
        "test|watch",
        async () => ({ value, meta: {} }),
        { idleMs: 20 },
      );
      watch.touch();
      value = "<p>second</p>";
      watch.touch();
      await waitUntil(
        async () => (await readUnsavedWork("test|watch")) !== null,
        "copy taken after the quiet time",
      );
      expect((await readUnsavedWork("test|watch")).value).to.equal(
        "<p>second</p>",
      );
      watch.stop();
    });

    it("takes nothing without a change", async () => {
      const watch = watchUnsavedWork(
        "test|idle",
        async () => ({ value: "x", meta: {} }),
        { idleMs: 0 },
      );
      expect(await watch.flush()).to.be.false;
      expect(await readUnsavedWork("test|idle")).to.equal(null);
      watch.stop();
    });

    it("drops the copy once nothing is unsaved", async () => {
      let unsaved = true;
      const watch = watchUnsavedWork(
        "test|undo",
        async () => (unsaved ? { value: "edit", meta: {} } : null),
        { idleMs: 100000 },
      );
      watch.touch();
      await watch.flush();
      expect(await readUnsavedWork("test|undo")).to.not.equal(null);
      unsaved = false;
      watch.touch();
      await watch.flush();
      expect(await readUnsavedWork("test|undo")).to.equal(null);
      watch.stop();
    });

    it("takes a copy when the page is closing", async () => {
      // the test runner listens for pagehide itself, so the watch's own
      // listener is called directly rather than through a real event
      const realAdd = globalThis.addEventListener;
      let onPageHide = null;
      globalThis.addEventListener = function (type, handler, ...rest) {
        if (type === "pagehide") {
          onPageHide = handler;
          return undefined;
        }
        return realAdd.call(this, type, handler, ...rest);
      };
      let watch;
      try {
        watch = watchUnsavedWork(
          "test|hide",
          async () => ({ value: "kept", meta: {} }),
          { idleMs: 100000 },
        );
      } finally {
        globalThis.addEventListener = realAdd;
      }
      expect(onPageHide).to.be.a("function");
      watch.touch();
      onPageHide();
      await waitUntil(
        async () => (await readUnsavedWork("test|hide")) !== null,
        "copy taken on pagehide",
      );
      watch.stop();
    });

    it("stops taking copies once stopped", async () => {
      const watch = watchUnsavedWork(
        "test|stopped",
        async () => ({ value: "late", meta: {} }),
        { idleMs: 100000 },
      );
      watch.stop();
      watch.touch();
      expect(await watch.flush()).to.be.false;
      expect(await readUnsavedWork("test|stopped")).to.equal(null);
    });
  });
});
