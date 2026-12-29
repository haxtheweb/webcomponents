import { expect, waitUntil } from "@open-wc/testing";
import {
  readPreference,
  writePreference,
  clearPreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import { emulateMedia } from "@web/test-runner-commands";
import { LitElement } from "lit";
import {
  GogglesState,
  GOGGLES_LENS_KEY,
  HaxcmsGoggles,
  loadMakers,
} from "../lib/core/ui/haxcms-goggles.js";

const overlay = () => globalThis.document.querySelector("haxcms-goggles");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// with reduced motion there is no put-on or take-off animation, so the
// overlay goes away on the next tick; this also keeps the file light when
// the runner has other test pages open beside it
const takeOff = async () => {
  GogglesState.set({ on: false, lensOn: true, lens: "code", person: null });
  await wait(50);
};

describe("haxcms-goggles (developer mode)", () => {
  before(async () => {
    await emulateMedia({ reducedMotion: "reduce" });
  });
  after(async () => {
    await emulateMedia({ reducedMotion: "no-preference" });
    clearPreference(GOGGLES_LENS_KEY);
  });
  afterEach(async () => {
    if (GogglesState.on) {
      await takeOff();
    }
  });

  it("draws nothing and listens to nothing until the goggles go on", () => {
    expect(overlay()).to.equal(null);
    expect(GogglesState.on).to.equal(false);
  });

  it("puts the overlay on the body and watches the page only while worn", async () => {
    GogglesState.set({ on: true, lensOn: true, lens: "code" });
    const g = overlay();
    expect(g).to.not.equal(null);
    expect(g.parentNode).to.equal(globalThis.document.body);
    expect(g._watching).to.equal(true);
    await takeOff();
    expect(g._watching).to.equal(false);
    expect(overlay()).to.equal(null);
  });

  it("Escape turns the lens off, then a second Escape takes the goggles off (haxtheweb/issues#3546)", async () => {
    GogglesState.set({ on: true, lensOn: true, lens: "code" });
    const g = overlay();
    g.phase = "";
    await g.updateComplete;
    const esc = (target = globalThis.document.body) =>
      target.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          composed: true,
        }),
      );
    esc();
    expect(GogglesState.lensOn).to.equal(false);
    expect(GogglesState.on).to.equal(true);
    // Escape inside a dialog closes the dialog, not the goggles
    const dialog = globalThis.document.createElement("div");
    dialog.setAttribute("role", "dialog");
    globalThis.document.body.appendChild(dialog);
    esc(dialog);
    expect(GogglesState.on).to.equal(true);
    dialog.remove();
    esc();
    expect(GogglesState.on).to.equal(false);
    await wait(50);
  });

  it("holds clicks while the lenses are on and lets them through when off", async () => {
    const button = globalThis.document.createElement("button");
    button.textContent = "page button";
    globalThis.document.body.appendChild(button);
    let clicks = 0;
    button.addEventListener("click", () => {
      clicks++;
    });
    GogglesState.set({ on: true, lensOn: true, lens: "code" });
    const g = overlay();
    // the put-on animation is over before the lenses hold anything
    g.phase = "";
    await g.updateComplete;
    button.click();
    expect(clicks).to.equal(0);
    GogglesState.set({ lensOn: false });
    button.click();
    expect(clicks).to.equal(1);
    button.remove();
  });

  it("opens Flag straight on a report about the whole screen", async () => {
    GogglesState.set({ on: true, lensOn: true, lens: "flag", person: null });
    const g = overlay();
    await waitUntil(() => g._issue, "the form opens without a click");
    expect(g._issue.whole).to.be.true;
    expect(g._issue.tag).to.equal("");
    expect(g._issue.path).to.deep.equal([]);
    await g.updateComplete;
    const heading = g.shadowRoot.querySelector("#issue-heading");
    expect(heading.textContent.trim()).to.equal(g.t.wholeScreen);
    // a form: the title's label sits above it, and the screenshot rides
    // with "Copy screenshot and open issue" (no separate copy button)
    expect(g.shadowRoot.querySelector("#issue-title").stacked).to.be.true;
    expect(
      Array.from(g.shadowRoot.querySelectorAll(".issue .actions button")).map(
        (b) => b.textContent.trim(),
      ),
    ).to.not.include("Copy screenshot");
    // the page can still be pointed at while the form is open
    expect(g.looking).to.be.true;
    expect(g._issueText().title.indexOf("Screen bug: ")).to.equal(0);
    // a piece picked keeps what was already written
    g._issueField("kind", "wish");
    g._issueField("notes", "the menu covers the page");
    const target = globalThis.document.createElement("simple-icon-lite");
    globalThis.document.body.appendChild(target);
    g._openIssue(target);
    expect(g._issue.whole).to.be.false;
    expect(g._issue.tag).to.equal("simple-icon-lite");
    expect(g._issue.kind).to.equal("wish");
    expect(g._issue.notes).to.equal("the menu covers the page");
    expect(g.looking).to.be.false;
    // and goes back to the whole screen with "Whole screen instead"
    await g.updateComplete;
    const back = Array.from(
      g.shadowRoot.querySelectorAll(".issue button"),
    ).find((b) => b.textContent.trim() === g.t.wholeScreenInstead);
    expect(back).to.exist;
    back.click();
    expect(g._issue.whole).to.be.true;
    expect(g._issue.notes).to.equal("the menu covers the page");
    target.remove();
  });

  // a piece suggested as a template (haxtheweb/issues#3499)
  it("suggests a piece as a template, carrying its HTML and pointer", async () => {
    GogglesState.set({ on: true, lensOn: true, lens: "flag", person: null });
    const g = overlay();
    await waitUntil(() => g._issue, "the form opens");
    const target = globalThis.document.createElement("simple-icon-lite");
    target.setAttribute("title", "x".repeat(700));
    globalThis.document.body.appendChild(target);
    g._openIssue(target);
    g._issueField("kind", "template");
    g._issueField("notes", "a callout we reuse in every lab");
    await g.updateComplete;
    const choice = Array.from(
      g.shadowRoot.querySelectorAll(".issue .sort button"),
    ).find((b) => b.textContent.trim() === g.t.suggestTemplate);
    expect(choice.getAttribute("aria-pressed")).to.equal("true");
    expect(g.shadowRoot.querySelector("#issue-notes").label).to.equal(
      g.t.whatTemplateFor,
    );
    const text = g._issueText();
    expect(text.title.indexOf("`simple-icon-lite` template: ")).to.equal(0);
    expect(text.body).to.contain("### What it's for");
    // more than the 500 characters other reports keep
    expect(g._issue.markup.length).to.equal(500);
    expect(text.body).to.contain("x".repeat(700));
    const u = new URL(g._issueLink().url);
    expect(u.searchParams.get("template")).to.equal("goggles-template.yml");
    expect(u.searchParams.get("markup")).to.contain("x".repeat(700));
    expect(u.searchParams.get("element")).to.contain("simple-icon-lite");
    // another kind goes back to the short excerpt
    g._issueField("kind", "bug");
    expect(g._issueText().body).to.not.contain("x".repeat(700));
    target.remove();
  });

  it("switches the open report's kind when a shortcut asks for another", async () => {
    GogglesState.set({ on: true, lensOn: true, lens: "flag", person: null });
    const g = overlay();
    await waitUntil(() => g._issue, "the form opens");
    expect(g._issue.kind).to.equal("bug");
    GogglesState.set({ flagKind: "a11y" });
    expect(g._issue.kind).to.equal("a11y");
    // cancelled, then asked again: the form comes back
    g._closeIssue();
    GogglesState.set({ flagKind: "docs" });
    expect(g._issue && g._issue.kind).to.equal("docs");
  });

  it("Cancel in the Flag form leaves focus on the Flag lens (haxtheweb/issues#3593 A4)", async () => {
    const target = globalThis.document.createElement("simple-icon-lite");
    globalThis.document.body.appendChild(target);
    GogglesState.set({ on: true, lensOn: true, lens: "flag" });
    const g = overlay();
    g.phase = "";
    g._openIssue(target);
    await g.updateComplete;
    expect(g._issue).to.not.equal(null);
    await g._cancelIssue();
    expect(g._issue).to.equal(null);
    const focused = g.shadowRoot.activeElement;
    expect(focused, "focus stays inside the goggles").to.not.equal(null);
    expect(focused.classList.contains("lens")).to.equal(true);
    expect(focused.getAttribute("aria-pressed")).to.equal("true");
    target.remove();
  });

  it("opens the Flag form on the kind of report a Merlin shortcut picked", async () => {
    const target = globalThis.document.createElement("simple-icon-lite");
    globalThis.document.body.appendChild(target);
    GogglesState.set({
      on: true,
      lensOn: true,
      lens: "flag",
      flagKind: "wish",
    });
    const g = overlay();
    g.phase = "";
    g._openIssue(target);
    await g.updateComplete;
    expect(g._issue.kind).to.equal("wish");
    g._closeIssue();
    // an unknown kind falls back to "bug"
    GogglesState.set({ flagKind: "nope" });
    g._openIssue(target);
    expect(g._issue.kind).to.equal("bug");
    g._closeIssue();
    // another lens, or the goggles coming off, forgets the kind
    GogglesState.set({ flagKind: "docs" });
    GogglesState.set({ lens: "code" });
    expect(GogglesState.flagKind).to.equal(null);
    GogglesState.set({ lens: "flag", flagKind: "docs" });
    await takeOff();
    expect(GogglesState.flagKind).to.equal(null);
    target.remove();
  });

  it("flags an issue through the shared HAX UI fields, never hand-drawn ones", async () => {
    const target = globalThis.document.createElement("simple-icon-lite");
    globalThis.document.body.appendChild(target);
    GogglesState.set({ on: true, lensOn: true, lens: "code" });
    const g = overlay();
    g.phase = "";
    g._openIssue(target);
    await g.updateComplete;
    const form = g.shadowRoot.querySelector(".issue");
    expect(form).to.not.equal(null);
    // no hand-drawn fields: text goes in simple-fields, choices are pressed buttons
    expect(form.querySelectorAll("input, textarea, select").length).to.equal(0);
    ["#issue-title", "#issue-notes"].forEach((id) => {
      const f = form.querySelector(id);
      expect(f.localName, id).to.equal("simple-fields-field");
      expect(f.classList.contains("hax-ui-simple-field")).to.equal(true);
    });
    // a field's change lands in the issue being written
    const title = form.querySelector("#issue-title");
    title.value = "Caption overlaps";
    title.dispatchEvent(
      new CustomEvent("value-changed", {
        bubbles: true,
        composed: true,
        detail: { value: "Caption overlaps" },
      }),
    );
    // the choices say which one is picked, and a press picks another
    const kind = form.querySelectorAll('.choices [role="group"]')[0];
    const [bug, wish] = kind.querySelectorAll("button");
    expect(bug.getAttribute("aria-pressed")).to.equal("true");
    wish.click();
    await g.updateComplete;
    expect(g._issue.title).to.equal("Caption overlaps");
    expect(g._issue.kind).to.equal("wish");
    expect(wish.getAttribute("aria-pressed")).to.equal("true");
    expect(bug.getAttribute("aria-pressed")).to.equal("false");
    // the notes label follows the kind
    expect(form.querySelector("#issue-notes").label).to.equal(
      g.t.whatDoYouWish,
    );
    target.remove();
  });

  it("closes the flag form when another lens is picked, and keeps its buttons in view", async () => {
    const target = globalThis.document.createElement("goggles-test-flag");
    globalThis.document.body.appendChild(target);
    GogglesState.set({ on: true, lensOn: true, lens: "flag" });
    const g = overlay();
    g.phase = "";
    g._openIssue(target);
    await g.updateComplete;
    const form = g.shadowRoot.querySelector(".issue");
    // the buttons stay in view while the form scrolls
    const actions = form.querySelector(":scope > .actions");
    expect(globalThis.getComputedStyle(actions).position).to.equal("sticky");
    const box = form.getBoundingClientRect();
    expect(box.bottom).to.be.at.most(globalThis.innerHeight);
    expect(actions.getBoundingClientRect().bottom).to.be.at.most(
      box.bottom + 1,
    );
    // the pod sits at the very top of the window
    expect(
      g.shadowRoot.querySelector(".pod").getBoundingClientRect().top,
    ).to.equal(0);
    GogglesState.set({ lens: "makers" });
    await g.updateComplete;
    expect(g._issue).to.equal(null);
    expect(g.shadowRoot.querySelector(".issue")).to.equal(null);
    target.remove();
  });

  it("grows the flag into bug, idea, docs, accessibility and template reports", async () => {
    const target = globalThis.document.createElement("goggles-test-flag");
    target.attachShadow({ mode: "open" }).innerHTML =
      '<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="12" height="12">';
    globalThis.document.body.appendChild(target);
    GogglesState.set({ on: true, lensOn: true, lens: "code" });
    const g = overlay();
    g.phase = "";
    g._openIssue(target);
    await g.updateComplete;
    const form = g.shadowRoot.querySelector(".issue");
    const kinds = form.querySelectorAll('.choices [role="group"]')[0];
    expect(kinds.querySelectorAll("button").length).to.equal(5);
    // the pointer, not just the tag, goes with the report
    expect(g._issue.path[g._issue.path.length - 1].tag).to.equal(
      "goggles-test-flag",
    );
    // "already reported?" links out to GitHub search; nothing is fetched from GitHub
    const look = form.querySelector('a[href*="/haxtheweb/issues/issues?q="]');
    expect(look).to.not.equal(null);
    // the link opens the goggles issue form; the form, not the link, sets labels
    const open = new URL(form.querySelector("a.primary").href);
    expect(open.searchParams.get("template")).to.equal("goggles-bug.yml");
    expect(open.searchParams.get("labels")).to.equal(null);
    // accessibility runs the checks on the piece, shadow tree included
    g._issueField("kind", "a11y");
    await g.updateComplete;
    expect(g._issue.findings.map((f) => f.check)).to.include("image-alt");
    expect(g._issue.title).to.contain("alt text");
    expect(
      new URL(form.querySelector("a.primary").href).searchParams.get(
        "template",
      ),
    ).to.equal("goggles-a11y.yml");
    // the replay can be left out entirely
    g._issueField("scope", "none");
    await g.updateComplete;
    expect(g._issue.replay).to.equal(null);
    g._closeIssue();
    target.remove();
  });

  it("holds still on the piece a replay link marks, once the content is there", async () => {
    const { store } = await import("../lib/core/haxcms-site-store.js");
    const before = store.themeElement;
    const theme = globalThis.document.createElement("div");
    const piece = globalThis.document.createElement("goggles-test-replayed");
    piece.textContent = "replayed";
    theme.appendChild(globalThis.document.createElement("p"));
    theme.appendChild(piece);
    globalThis.document.body.appendChild(theme);
    store.themeElement = theme;
    GogglesState.set({ on: true, lensOn: true, lens: "code" });
    const g = overlay();
    g.phase = "";
    expect(g.holdAt([1])).to.equal(true);
    expect(g.pinned).to.equal(true);
    expect(g._target.comp).to.equal(piece);
    // the whole page can go in a replay, and the mark says where the piece sits
    g._openIssue(piece);
    g._issueField("scope", "page");
    for (
      let n = 0;
      n < 40 && !(g._issue.replay && g._issue.replay.bundle.scope === "page");
      n++
    ) {
      await new Promise((r) => setTimeout(r, 50));
    }
    expect(g._issue.replay.bundle.scope).to.equal("page");
    expect(g._issue.replay.bundle.mark).to.deep.equal([1]);
    g._closeIssue();
    store.themeElement = before;
    theme.remove();
  });

  it("loads who made what and finds one person's work", async () => {
    const makers = await loadMakers();
    expect(Object.keys(makers.tags).length).to.be.greaterThan(100);
    expect(makers.tags["haxcms-site-editor-ui"].f).to.equal(
      "haxcms-elements/lib/core/haxcms-site-editor-ui.js",
    );
    GogglesState.set({ on: true, lensOn: true, lens: "makers" });
    const g = overlay();
    const work = g._personWork("btopro");
    expect(work.pieces.length).to.be.greaterThan(0);
    expect(work.commits).to.be.greaterThan(0);
    const piece = work.pieces[0];
    expect(piece.share).to.be.within(0, 1);
  });

  it("links to the gallery only where the element really is alone", async () => {
    await loadMakers();
    GogglesState.set({ on: true, lensOn: true, lens: "code" });
    const g = overlay();
    // a package's own element
    expect(g._alone("simple-icon")).to.contain(
      "https://webcomponents.hax.cloud/?element=simple-icon",
    );
    // another tag with a demo page named for it
    const lecture = g._alone("lecture-player");
    expect(lecture).to.contain("element=video-player");
    expect(lecture).to.contain("demo=lecture-player");
    // a tag inside a bigger package with no demo of its own has no alone link
    expect(g._alone("haxcms-site-editor-ui")).to.equal("");
    expect(g._alone("my-learning-button")).to.equal("");
  });

  it("says who owns a tag: HAX, a package outside HAX, or the HTML standard", async () => {
    await loadMakers();
    GogglesState.set({ on: true, lensOn: true, lens: "code" });
    const g = overlay();
    expect(g._owner("li").kind).to.equal("native");
    expect(g._owner("li").text).to.contain("W3C");
    const hax = g._owner("video-player");
    expect(hax.kind).to.equal("hax");
    expect(hax.text).to.contain("From HAX, by");
    expect(g._owner("monaco-element").wraps).to.contain("Microsoft");
    const third = g._owner("model-viewer");
    expect(third.kind).to.equal("third");
    expect(third.text).to.contain("@google/model-viewer");
    expect(third.text).to.contain("Google");
    expect(g._owner("not-a-known-thing").kind).to.equal("outside");
  });

  it("moves only between custom elements, across shadow roots", async () => {
    GogglesState.set({ on: true, lensOn: true, lens: "code" });
    const g = overlay();
    const outer = globalThis.document.createElement("goggles-test-outer");
    const box = globalThis.document.createElement("div");
    const inner = globalThis.document.createElement("goggles-test-inner");
    const deeper = globalThis.document.createElement("goggles-test-inner");
    const p = globalThis.document.createElement("p");
    inner.appendChild(deeper);
    box.appendChild(inner);
    box.appendChild(p);
    outer.attachShadow({ mode: "open" }).appendChild(box);
    const shadowed = globalThis.document.createElement("goggles-test-leaf");
    const light = globalThis.document.createElement("section");
    light.appendChild(shadowed);
    outer.appendChild(light);
    globalThis.document.body.appendChild(outer);
    // below: the nearest custom elements only, walking through the div and section
    const below = g._below(outer).map((el) => el.localName);
    expect(below).to.deep.equal(["goggles-test-inner", "goggles-test-leaf"]);
    // above, from a plain tag deep inside: out through the shadow root
    const above = g._above(p).map((el) => el.localName);
    expect(above[0]).to.equal("goggles-test-outer");
    expect(above.every((t) => t.indexOf("-") > 0)).to.equal(true);
    expect(g._above(deeper)[0]).to.equal(inner);
    // two of the same tag are one entry with a count
    const grouped = g._byTag([inner, deeper]);
    expect(grouped.length).to.equal(1);
    expect(grouped[0].count).to.equal(2);
    outer.remove();
  });

  it("holds still on an element moved to, with a close button", async () => {
    GogglesState.set({ on: true, lensOn: true, lens: "code" });
    const g = overlay();
    g.phase = "";
    const el = globalThis.document.createElement("goggles-test-move");
    el.textContent = "move here";
    globalThis.document.body.appendChild(el);
    g._go(el);
    await g.updateComplete;
    expect(g.pinned).to.equal(true);
    expect(g._target.comp).to.equal(el);
    const close = g.shadowRoot.querySelector(".card .close");
    expect(close).to.not.equal(null);
    expect(close.getAttribute("aria-label")).to.equal("Close");
    close.click();
    await g.updateComplete;
    expect(g.pinned).to.equal(false);
    el.remove();
  });

  it("puts the goggles back on with the lens chosen last, not always the x-ray", async () => {
    GogglesState.set({ on: true, lensOn: true, lens: "makers" });
    expect(overlay().lens).to.equal("makers");
    // off, then on again the way the top bar button does it
    GogglesState.set({ on: false });
    await wait(50);
    GogglesState.set({ on: true, lensOn: true });
    expect(overlay().lens).to.equal("makers");
    expect(overlay()._status).to.contain("Makers lens");
    // lenses off and on again keeps it too
    GogglesState.set({ lensOn: false });
    GogglesState.set({ lensOn: true });
    expect(overlay().lens).to.equal("makers");
    // kept for the next visit, with the person when following someone
    expect(readPreference(GOGGLES_LENS_KEY).lens).to.equal("makers");
    GogglesState.set({ lens: "person", person: "btopro" });
    expect(readPreference(GOGGLES_LENS_KEY)).to.deep.equal({
      lens: "person",
      person: "btopro",
    });
    await takeOff();
  });

  it("warps out the goggles of the era the Future Traveler mark was left in", async () => {
    GogglesState.set({ on: true, lensOn: true, lens: "code" });
    const g = overlay();
    writePreference("hax.travelerEra", "steam");
    // no mark on this page: the era comes from where the mark keeps it
    g._travelerFrom();
    expect(g._era).to.equal("steam");
    // a mark on the page: his era, and the warp starts where he sits
    const mark = globalThis.document.createElement("hax-future-traveler-mark");
    mark.era = "handheld";
    mark.style.cssText =
      "position:fixed;right:8px;top:8px;width:32px;height:32px;display:block";
    globalThis.document.body.appendChild(mark);
    g._travelerFrom();
    expect(g._era).to.equal("handheld");
    expect(g.style.getPropertyValue("--haxcms-goggles-from-x")).to.not.equal(
      "",
    );
    expect(
      parseFloat(g.style.getPropertyValue("--haxcms-goggles-from-x")),
    ).to.be.greaterThan(0);
    // he leaves his corner while he is out, and is back after
    g._markAway(true);
    expect(mark.style.visibility).to.equal("hidden");
    g._markAway(false);
    expect(mark.style.visibility).to.equal("");
    mark.remove();
    clearPreference("hax.travelerEra");
  });
});

describe("haxcms-goggles anatomy", () => {
  it("names the classes an element is built on by their own static tag", () => {
    // the release build shortens class names, so .name cannot be used; a
    // mixin layer with no tag of its own is left out
    const Mixin = (Base) => class extends Base {};
    class GogBase extends LitElement {
      static get tag() {
        return "gog-anatomy-base";
      }
    }
    class GogChild extends Mixin(GogBase) {
      static get tag() {
        return "gog-anatomy-child";
      }
    }
    globalThis.customElements.define(GogBase.tag, GogBase);
    globalThis.customElements.define(GogChild.tag, GogChild);
    const el = globalThis.document.createElement(GogChild.tag);
    const goggles = new HaxcmsGoggles();
    const anatomy = goggles._anatomy({ comp: el, node: el });
    expect(anatomy.chain).to.deep.equal([
      "gog-anatomy-child",
      "gog-anatomy-base",
    ]);
  });
});
