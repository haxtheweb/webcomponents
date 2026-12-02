import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import "../lib/core/micros/haxcms-in-place.js";

// haxcms-in-place: one control for one value a theme draws. It shows only to
// a logged-in person outside edit mode, edits text where it is drawn, sends
// one single-field save and hears back how it went.

describe("haxcms-in-place", () => {
  const saved = {
    jwt: store.jwt,
    appSettings: store.appSettings,
    manifest: store.manifest,
    editMode: store.editMode,
  };
  const login = () => {
    store.appSettings = {};
    store.jwt = "test-jwt";
  };
  const logout = () => {
    store.jwt = null;
  };
  let seen;
  let reply;
  const listen = (e) => {
    const detail = Object.assign({}, e.detail);
    delete detail.respond;
    seen.push([e.type, detail]);
    if (typeof e.detail.respond === "function") {
      e.detail.respond(reply);
    }
  };

  beforeEach(() => {
    store.manifest = {
      id: "site",
      title: "Site",
      metadata: { site: { name: "site" } },
      items: [
        { id: "about", title: "About", metadata: {} },
        { id: "locked", title: "Locked", metadata: { locked: true } },
      ],
    };
    store.editMode = false;
    seen = [];
    reply = true;
    globalThis.addEventListener("haxcms-save-site-details", listen);
    globalThis.addEventListener("haxcms-save-node-details", listen);
  });
  afterEach(() => {
    globalThis.removeEventListener("haxcms-save-site-details", listen);
    globalThis.removeEventListener("haxcms-save-node-details", listen);
    logout();
  });
  after(() => {
    store.jwt = saved.jwt;
    store.appSettings = saved.appSettings;
    store.manifest = saved.manifest;
    store.editMode = saved.editMode;
  });

  const text = (address, value) =>
    fixture(
      html`<haxcms-in-place address="${address}"
        ><span data-in-place-text>${value}</span></haxcms-in-place
      >`,
    );

  it("is not there for a visitor", async () => {
    const el = await text("site:title", "Site");
    expect(el.available).to.equal(false);
    expect(getComputedStyle(el).display).to.equal("contents");
    expect(el.shadowRoot.querySelector(".chip")).to.equal(null);
    expect(el.textContent.trim()).to.equal("Site");
  });

  it("offers its control to a logged-in person outside edit mode", async () => {
    login();
    const el = await text("site:title", "Site");
    await waitUntil(() => el.available);
    const chip = el.shadowRoot.querySelector(".chip");
    expect(chip.getAttribute("aria-label")).to.equal("Edit site title");
    // a rounded square pencil (the top bar's primary button), with its
    // name drawn beside it
    expect(
      chip.querySelector("simple-icon-lite").getAttribute("icon"),
    ).to.equal("icons:create");
    expect(chip.querySelector(".tip").textContent.trim()).to.equal(
      "Site title",
    );
    expect(getComputedStyle(chip).borderRadius).to.equal("8px");
    // on the value's box (its top end corner), so the pointer never leaves
    // the value on its way to it
    const box = el.getBoundingClientRect();
    const c = chip.getBoundingClientRect();
    expect(c.right <= box.right && c.top >= box.top).to.equal(true);
    expect(c.left < box.right && c.top < box.bottom).to.equal(true);
    store.editMode = true;
    await waitUntil(() => !el.available);
    store.editMode = false;
    await waitUntil(() => el.available);
    logout();
    await waitUntil(() => !el.available);
  });

  it("closes without saving when edit mode starts, and cannot send in it", async () => {
    login();
    const el = await text("site:title", "Site");
    await waitUntil(() => el.available);
    el.shadowRoot.querySelector(".chip").click();
    await waitUntil(() => el.open);
    el.shadowRoot.querySelector(".edit").textContent = "Changed";
    store.editMode = true;
    await waitUntil(() => !el.open && !el.available);
    // a save called anyway (a key press already queued) sends nothing
    await el._save();
    // neither does a double click or a drop
    el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(el.open).to.equal(false);
    expect(seen).to.deep.equal([]);
    store.editMode = false;
  });

  it("offers nothing for an address that is not on the list", async () => {
    login();
    const el = await text("site:content", "x");
    await el.updateComplete;
    expect(el.available).to.equal(false);
    // a page field needs a page that exists and is not locked
    const missing = await text("page:title:nope", "x");
    const locked = await text("page:title:locked", "x");
    const page = await text("page:title:about", "About");
    await waitUntil(() => page.available);
    expect(missing.available).to.equal(false);
    expect(locked.available).to.equal(false);
  });

  it("edits text where it is drawn: Escape cancels, Enter saves", async () => {
    login();
    const el = await text("site:description", "Old");
    await waitUntil(() => el.available);
    el.shadowRoot.querySelector(".chip").click();
    await waitUntil(() => el.open);
    const input = el.shadowRoot.querySelector(".edit");
    expect(input.getAttribute("contenteditable")).to.equal("plaintext-only");
    // its Save / Cancel sit in the top layer, where no theme can clip them
    await waitUntil(() =>
      el.shadowRoot.querySelector(".panel").matches(":popover-open"),
    );
    const panel = el.shadowRoot.querySelector(".panel").getBoundingClientRect();
    expect(panel.left >= 8).to.equal(true);
    expect(panel.right <= document.documentElement.clientWidth - 8).to.equal(
      true,
    );
    expect(input.textContent).to.equal("Old");
    expect(el.shadowRoot.querySelector(".value").hidden).to.equal(true);
    input.textContent = "Changed";
    input.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        composed: true,
      }),
    );
    await waitUntil(() => !el.open);
    expect(seen).to.deep.equal([]);
    el.shadowRoot.querySelector(".chip").click();
    await waitUntil(() => el.open);
    const again = el.shadowRoot.querySelector(".edit");
    again.textContent = "  New   description ";
    again.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        composed: true,
      }),
    );
    await waitUntil(() => !el.open);
    expect(seen).to.deep.equal([
      [
        "haxcms-save-site-details",
        {
          operation: "setDescription",
          address: "site:description",
          description: "New description",
        },
      ],
    ]);
  });

  it("keeps a required field open when blank and says why", async () => {
    login();
    const el = await text("page:title:about", "About");
    await waitUntil(() => el.available);
    el.shadowRoot.querySelector(".chip").click();
    await waitUntil(() => el.open);
    const input = el.shadowRoot.querySelector(".edit");
    input.textContent = "";
    input.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        composed: true,
      }),
    );
    await el.updateComplete;
    expect(el.open).to.equal(true);
    expect(input.getAttribute("aria-invalid")).to.equal("true");
    expect(el.shadowRoot.querySelector(".status").textContent.trim()).to.equal(
      "Enter a page title.",
    );
    expect(seen).to.deep.equal([]);
  });

  it("stays open and says so when the save fails", async () => {
    login();
    reply = false;
    const el = await text("page:title:about", "About");
    await waitUntil(() => el.available);
    el.shadowRoot.querySelector(".chip").click();
    await waitUntil(() => el.open);
    const input = el.shadowRoot.querySelector(".edit");
    input.textContent = "About HAX";
    input.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        composed: true,
      }),
    );
    await waitUntil(
      () =>
        el.shadowRoot.querySelector(".status").textContent.trim() ===
        "Not saved. Enter tries again.",
    );
    expect(el.open).to.equal(true);
    expect(seen[0][1]).to.deep.equal({
      operation: "setTitle",
      address: "page:title:about",
      title: "About HAX",
      id: "about",
      idOrSlug: "about",
    });
  });

  it("closes without saving when nothing changed", async () => {
    login();
    const el = await text("site:title", "Site");
    await waitUntil(() => el.available);
    el.shadowRoot.querySelector(".chip").click();
    await waitUntil(() => el.open);
    el.shadowRoot.querySelector(".edit").dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        composed: true,
      }),
    );
    await waitUntil(() => !el.open);
    expect(seen).to.deep.equal([]);
  });

  it("says what an empty value takes, so it can be found", async () => {
    login();
    const el = await text("site:description", "");
    await waitUntil(() => el.available);
    expect(el.empty).to.equal(true);
    const ghost = el.shadowRoot.querySelector(".ghost");
    expect(ghost.textContent.trim()).to.equal("Add site description");
    // shown at rest, not only while pointed at
    expect(getComputedStyle(ghost).opacity).to.equal("1");
    el.querySelector("[data-in-place-text]").textContent = "Now set";
    await waitUntil(() => !el.empty);
  });

  it("picks an icon in its panel, tells the theme, and saves it", async () => {
    login();
    const drafts = [];
    const el = await fixture(
      html`<div @haxcms-in-place-draft="${(e) => drafts.push(e.detail.value)}">
        <haxcms-in-place address="page:icon:about" value="icons:info"
          ><simple-icon-lite icon="icons:info"></simple-icon-lite
        ></haxcms-in-place>
      </div>`,
    );
    const field = el.querySelector("haxcms-in-place");
    await waitUntil(() => field.available);
    expect(
      field.shadowRoot.querySelector(".chip .tip").textContent.trim(),
    ).to.equal("Page icon");
    field.shadowRoot.querySelector(".chip").click();
    await waitUntil(() => field.shadowRoot.querySelector("simple-icon-select"));
    // the drawn value stays while picking
    expect(field.shadowRoot.querySelector(".value").hidden).to.equal(false);
    const picker = field.shadowRoot.querySelector("simple-icon-select");
    picker.dispatchEvent(
      new CustomEvent("value-changed", { detail: { value: "icons:star" } }),
    );
    expect(drafts).to.deep.equal(["icons:star"]);
    [...field.shadowRoot.querySelectorAll(".act")]
      .find((b) => b.textContent.trim() === "Save")
      .click();
    await waitUntil(() => !field.open);
    expect(seen).to.deep.equal([
      [
        "haxcms-save-node-details",
        {
          operation: "setIcon",
          address: "page:icon:about",
          icon: "icons:star",
          id: "about",
          idOrSlug: "about",
        },
      ],
    ]);
    // closing a pick hands drawing back to the saved value
    expect(drafts[drafts.length - 1]).to.equal(null);
  });

  it("offers no author field where the platform turned author settings off", async () => {
    login();
    store.manifest = Object.assign({}, store.manifest, {
      metadata: { site: { name: "site" }, platform: { authorManifest: false } },
    });
    const author = await text("site:authorName", "Jane");
    const title = await text("site:title", "Site");
    await waitUntil(() => title.available);
    expect(author.available).to.equal(false);
  });

  it("opens an image value on a double click; a text value keeps its own", async () => {
    login();
    const image = await fixture(
      html`<haxcms-in-place address="site:image" value=""
        ><span>Add a banner</span></haxcms-in-place
      >`,
    );
    const words = await text("site:title", "Site");
    await waitUntil(() => image.available && words.available);
    words.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    image.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    await waitUntil(() => image.open, "image opens", { timeout: 5000 });
    expect(words.open).to.equal(false);
  });

  it("takes an image file dropped on an image value, and saves it", async () => {
    login();
    const el = await fixture(
      html`<haxcms-in-place address="site:authorImage" value=""
        ><span>Portrait</span></haxcms-in-place
      >`,
    );
    await waitUntil(() => el.available);
    const dt = new DataTransfer();
    dt.items.add(new File(["x"], "me.png", { type: "image/png" }));
    el.dispatchEvent(
      new DragEvent("dragover", {
        bubbles: true,
        cancelable: true,
        dataTransfer: dt,
      }),
    );
    expect(el.dropping).to.equal(true);
    el.dispatchEvent(
      new DragEvent("drop", {
        bubbles: true,
        cancelable: true,
        dataTransfer: dt,
      }),
    );
    await waitUntil(
      () => el.open && el.shadowRoot.querySelector("hax-upload-field"),
      "upload opens",
      { timeout: 5000 },
    );
    expect(el.dropping).to.equal(false);
    // no alt text field for a portrait: its alt is the author's name
    expect(el.shadowRoot.querySelector("simple-fields-field")).to.equal(null);
  });

  it("saves a banner and then its alt text, or removes it", async () => {
    login();
    const el = await fixture(
      html`<haxcms-in-place
        address="site:image"
        value="files/a.jpg"
        alt="Old alt"
        ><img src="files/a.jpg" alt="Old alt"
      /></haxcms-in-place>`,
    );
    await waitUntil(() => el.available);
    el.shadowRoot.querySelector(".chip").click();
    await waitUntil(() => el.shadowRoot.querySelector("hax-upload-field"));
    el.shadowRoot
      .querySelector("hax-upload-field")
      .dispatchEvent(
        new CustomEvent("value-changed", { detail: { value: "files/b.jpg" } }),
      );
    el.shadowRoot
      .querySelector("simple-fields-field")
      .dispatchEvent(
        new CustomEvent("value-changed", { detail: { value: " Hills " } }),
      );
    const button = (word) =>
      [...el.shadowRoot.querySelectorAll(".act")].find(
        (b) => b.textContent.trim() === word,
      );
    expect(
      [...el.shadowRoot.querySelectorAll(".act")].map((b) =>
        b.textContent.trim(),
      ),
    ).to.deep.equal(["Save", "Remove", "Cancel"]);
    button("Save").click();
    await waitUntil(() => !el.open);
    expect(seen.map((s) => s[1])).to.deep.equal([
      { operation: "setImage", address: "site:image", image: "files/b.jpg" },
      { operation: "setImageAlt", address: "site:imageAlt", imageAlt: "Hills" },
    ]);
    seen = [];
    el.shadowRoot.querySelector(".chip").click();
    await waitUntil(() => el.shadowRoot.querySelector(".act"));
    button("Remove").click();
    await waitUntil(() => !el.open);
    expect(seen.map((s) => s[1])).to.deep.equal([
      { operation: "setImage", address: "site:image", image: "" },
    ]);
  });
});
