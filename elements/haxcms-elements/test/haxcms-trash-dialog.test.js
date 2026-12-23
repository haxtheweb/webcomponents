import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/core/haxcms-trash-dialog.js";

// Content › Trash (haxtheweb/issues#3466): lists what the backend returns,
// sends restore and purge for the right entry, and reads the trash again.
// The site API is stubbed at the element's _call seam.
const ENTRIES = [
  {
    id: "item-b-1760000000-aaaaaaaa",
    itemId: "item-b",
    title: "Child page",
    slug: "parent/child-page",
    parent: "item-a",
    deletedAt: 1760000000,
    deletedBy: "bto108",
    via: "saveOutline",
  },
  {
    id: "item-c-1759990000-bbbbbbbb",
    itemId: "item-c",
    title: "Older page",
    slug: "older-page",
    parent: null,
    deletedAt: 1759990000,
    deletedBy: "",
    via: "deleteNode",
  },
];

async function trash(calls, entries = ENTRIES) {
  const el = document.createElement("haxcms-trash-dialog");
  el._call = async (operation, params = {}) => {
    calls.push([operation, params]);
    if (operation === "@site/listTrash") {
      return { items: entries };
    }
    return { id: params.trashId };
  };
  const host = await fixture(html`<div></div>`);
  host.appendChild(el);
  await waitUntil(() => !el.loading, "trash loads");
  await el.updateComplete;
  return el;
}

describe("haxcms-trash-dialog", () => {
  it("lists deleted pages with when, who and how", async () => {
    const calls = [];
    const el = await trash(calls);
    const rows = el.shadowRoot.querySelectorAll("li[data-trash-id]");
    expect(rows.length).to.equal(2);
    expect(rows[0].querySelector(".title").textContent).to.equal("Child page");
    const meta = rows[0].querySelector(".meta").textContent;
    expect(meta).to.contain("bto108");
    expect(meta).to.contain("in Structure");
    expect(meta).to.contain("/parent/child-page");
    // every row action has an icon and a label
    rows[0].querySelectorAll("button").forEach((b) => {
      expect(b.querySelector("simple-icon-lite")).to.exist;
      expect(b.textContent.trim()).to.not.equal("");
    });
  });

  it("restores an entry and reads the trash again", async () => {
    const calls = [];
    const el = await trash(calls);
    let updated = false;
    const onUpdate = () => {
      updated = true;
    };
    globalThis.addEventListener("haxcms-trigger-update", onUpdate);
    el.shadowRoot.querySelector("li[data-trash-id] button").click();
    await waitUntil(
      () => calls.filter((c) => c[0] === "@site/listTrash").length === 2,
      "trash read again",
    );
    globalThis.removeEventListener("haxcms-trigger-update", onUpdate);
    expect(calls[1]).to.deep.equal([
      "@site/restoreTrashItem",
      { trashId: "item-b-1760000000-aaaaaaaa" },
    ]);
    expect(updated).to.equal(true);
  });

  it("shows an empty state with no Empty trash button", async () => {
    const el = await trash([], []);
    expect(el.shadowRoot.querySelector(".hax-ui-empty")).to.exist;
    expect(el.shadowRoot.querySelectorAll("button").length).to.equal(0);
  });

  it("is accessible", async () => {
    const el = await trash([]);
    await expect(el).shadowDom.to.be.accessible();
  });
});

// haxtheweb/issues#3559 S16: focus used to drop to the page
describe("haxcms-trash-dialog focus after a restore", () => {
  it("goes to the row that took its place, then to the empty text", async () => {
    const left = ENTRIES.slice();
    const el = await trash([], left);
    const stub = el._call;
    el._call = async (operation, params = {}) => {
      if (operation === "@site/restoreTrashItem") {
        left.splice(
          left.findIndex((e) => e.id === params.trashId),
          1,
        );
      }
      return operation === "@site/listTrash"
        ? { items: left.slice() }
        : stub(operation, params);
    };
    await el._restore(ENTRIES[0]);
    expect(el.shadowRoot.activeElement).to.equal(
      el.shadowRoot.querySelector(
        `[data-trash-id="${ENTRIES[1].id}"] [data-testid="haxcms-trash-dialog-restore"]`,
      ),
    );
    await el._restore(ENTRIES[1]);
    expect(el.shadowRoot.activeElement).to.equal(
      el.shadowRoot.querySelector(".hax-ui-empty"),
    );
  });
});
