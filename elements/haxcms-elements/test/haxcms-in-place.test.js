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

  // a value that runs to the screen's edge put the pencil off screen and
  // made the page scroll sideways on a phone (WCAG 1.4.10, 2.4.11): there
  // it sits inside the value's top end corner
  it("keeps the pencil on screen for a value at the screen's edge", async () => {
    login();
    const el = await fixture(
      html`<div style="width: 100%; margin: 0; padding: 0">
        <haxcms-in-place
          address="site:title"
          style="display: block; width: 100%"
          ><span data-in-place-text>Site</span></haxcms-in-place
        >
      </div>`,
    ).then((wrap) => wrap.querySelector("haxcms-in-place"));
    await waitUntil(() => el.available);
    await waitUntil(() => el.atEdge, "a full width value is at the edge");
    const chip = el.shadowRoot.querySelector(".chip");
    const width = document.documentElement.clientWidth;
    expect(chip.getBoundingClientRect().right).to.be.at.most(width);
    // a short value keeps its pencil just past its end
    const short = await text("site:title", "Site");
    await waitUntil(() => short.available);
    await short.updateComplete;
    expect(short.atEdge).to.equal(false);
    const c = short.shadowRoot.querySelector(".chip").getBoundingClientRect();
    expect(c.left).to.be.at.least(short.getBoundingClientRect().right);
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
    // just past the value's end, level with it, so it never covers the
    // words it changes (haxtheweb/issues#3540); the gap between them stays
    // part of the value while pointing
    const box = el.getBoundingClientRect();
    const c = chip.getBoundingClientRect();
    expect(c.left >= box.right - 1 && c.left <= box.right + 12).to.equal(true);
    expect(c.top < box.bottom && c.bottom > box.top).to.equal(true);
    store.editMode = true;
    await waitUntil(() => !el.available);
    store.editMode = false;
    await waitUntil(() => el.available);
    // a region open in place is being edited too: one thing at a time
    store.regionEditing = "footerPrimary";
    await waitUntil(() => !el.available, "not while a region is open");
    store.regionEditing = null;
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

  it("follows a page being locked and unlocked", async () => {
    login();
    const el = await text("page:title:about", "About");
    await waitUntil(() => el.available);
    const page = store.manifest.items.find((item) => item.id === "about");
    page.metadata = { locked: true };
    await waitUntil(() => !el.available);
    page.metadata = { locked: false };
    await waitUntil(() => el.available);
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

  it("changes a field kind in its panel: a license from the list, never empty", async () => {
    login();
    const el = await fixture(
      html`<haxcms-in-place address="site:license" value="by-sa"
        ><span>CC BY-SA</span></haxcms-in-place
      >`,
    );
    await waitUntil(() => el.available);
    el.shadowRoot.querySelector(".chip").click();
    await waitUntil(
      () => el.open && el.shadowRoot.querySelector("simple-fields-field"),
      "panel opens",
      { timeout: 5000 },
    );
    const field = el.shadowRoot.querySelector("simple-fields-field");
    expect(field.getAttribute("type")).to.equal("select");
    // the choices are the license list
    expect(field.options).to.have.property("cc0");
    expect(field.options).to.have.property("by-sa");
    // required: no Remove
    const labels = Array.from(el.shadowRoot.querySelectorAll(".act")).map((b) =>
      b.textContent.trim(),
    );
    expect(labels).to.not.include("Remove");
    field.dispatchEvent(
      new CustomEvent("value-changed", { detail: { value: "cc0" } }),
    );
    el.shadowRoot.querySelector(".act").click();
    await waitUntil(() => !el.open);
    expect(seen).to.deep.equal([
      [
        "haxcms-save-site-details",
        { operation: "setLicense", address: "site:license", license: "cc0" },
      ],
    ]);
  });

  it("saves a typed field on Enter, and Remove empties it", async () => {
    login();
    const el = await fixture(
      html`<haxcms-in-place address="site:authorEmail" value="old@example.com"
        ><a href="mailto:old@example.com">old@example.com</a></haxcms-in-place
      >`,
    );
    await waitUntil(() => el.available);
    // a double click is for images and icons, not a value that is a link
    el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(el.open).to.equal(false);
    el.shadowRoot.querySelector(".chip").click();
    await waitUntil(
      () => el.open && el.shadowRoot.querySelector("simple-fields-field"),
      "panel opens",
      { timeout: 5000 },
    );
    const field = el.shadowRoot.querySelector("simple-fields-field");
    expect(field.getAttribute("type")).to.equal("email");
    field.dispatchEvent(
      new CustomEvent("value-changed", {
        detail: { value: "new@example.com" },
      }),
    );
    await field.updateComplete;
    const input = field.shadowRoot.querySelector("input");
    input.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        composed: true,
      }),
    );
    await waitUntil(() => !el.open);
    expect(seen.map((x) => x[1].authorEmail)).to.deep.equal([
      "new@example.com",
    ]);
    // Remove sends it empty
    el.value = "new@example.com";
    el.shadowRoot.querySelector(".chip").click();
    await waitUntil(() => el.open);
    const remove = Array.from(el.shadowRoot.querySelectorAll(".act")).find(
      (b) => b.textContent.trim() === "Remove",
    );
    remove.click();
    await waitUntil(() => !el.open);
    expect(seen[1][1]).to.deep.equal({
      operation: "setAuthorEmail",
      address: "site:authorEmail",
      authorEmail: "",
    });
  });

  it("saves page tags as the comma separated list", async () => {
    login();
    const el = await fixture(
      html`<haxcms-in-place address="page:tags:about" value="one,two"
        ><span>one, two</span></haxcms-in-place
      >`,
    );
    await waitUntil(() => el.available);
    el.shadowRoot.querySelector(".chip").click();
    await waitUntil(
      () => el.open && el.shadowRoot.querySelector("simple-fields-field"),
      "panel opens",
      { timeout: 5000 },
    );
    const field = el.shadowRoot.querySelector("simple-fields-field");
    expect(field.getAttribute("description")).to.equal(
      "Separate tags with commas",
    );
    field.dispatchEvent(
      new CustomEvent("value-changed", { detail: { value: "one,two,three" } }),
    );
    el.shadowRoot.querySelector(".act").click();
    await waitUntil(() => !el.open);
    expect(seen[0]).to.deep.equal([
      "haxcms-save-node-details",
      {
        operation: "setTags",
        address: "page:tags:about",
        tags: "one,two,three",
        id: "about",
        idOrSlug: "about",
      },
    ]);
  });

  it("types a text value drawn in a picture into a panel field", async () => {
    login();
    const el = await fixture(
      html`<haxcms-in-place address="page:title:about" panel value="About"
        ><div role="img" aria-label="Title sequence for About">
          <span>ABOUT</span>
        </div></haxcms-in-place
      >`,
    );
    await waitUntil(() => el.available);
    el.shadowRoot.querySelector(".chip").click();
    await waitUntil(
      () => el.open && el.shadowRoot.querySelector("simple-fields-field"),
      "panel opens",
      { timeout: 5000 },
    );
    // nothing is typed over the picture
    expect(el.shadowRoot.querySelector(".edit")).to.equal(null);
    const field = el.shadowRoot.querySelector("simple-fields-field");
    expect(field.getAttribute("type")).to.equal("text");
    expect(field.value).to.equal("About");
    // a page title is never saved blank
    field.dispatchEvent(
      new CustomEvent("value-changed", { detail: { value: " " } }),
    );
    el.shadowRoot.querySelector(".act").click();
    await el.updateComplete;
    expect(el.open).to.equal(true);
    expect(seen.length).to.equal(0);
    field.dispatchEvent(
      new CustomEvent("value-changed", { detail: { value: "About us" } }),
    );
    await field.updateComplete;
    field.shadowRoot.querySelector("input").dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        composed: true,
      }),
    );
    await waitUntil(() => !el.open);
    expect(seen.length).to.equal(1);
    expect(seen[0][0]).to.equal("haxcms-save-node-details");
    expect(seen[0][1].address).to.equal("page:title:about");
    expect(seen[0][1].title).to.equal("About us");
  });

  it("offers the value on top: over the text, the text; elsewhere, the image", async () => {
    login();
    const outer = await fixture(
      html`<haxcms-in-place address="site:image" value="files/b.jpg"
        ><div style="width:400px;height:200px;padding:60px">
          <haxcms-in-place address="site:title"
            ><span data-in-place-text>Site</span></haxcms-in-place
          >
        </div></haxcms-in-place
      >`,
    );
    const inner = outer.querySelector("haxcms-in-place");
    await waitUntil(() => outer.available && inner.available);
    inner
      .querySelector("span")
      .dispatchEvent(
        new PointerEvent("pointerover", { bubbles: true, composed: true }),
      );
    expect(outer.covered).to.equal(true);
    await outer.updateComplete;
    expect(outer.hasAttribute("covered")).to.equal(true);
    // the image itself: the image is offered again
    outer.firstElementChild.dispatchEvent(
      new PointerEvent("pointerover", { bubbles: true, composed: true }),
    );
    expect(outer.covered).to.equal(false);
    // keyboard: focus on the title's pencil covers the image's
    inner.shadowRoot.querySelector(".chip").focus();
    expect(outer.covered).to.equal(true);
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
