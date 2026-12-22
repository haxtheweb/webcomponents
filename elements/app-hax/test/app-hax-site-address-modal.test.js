import { expect, waitUntil } from "@open-wc/testing";

globalThis.appSettings = {};

const { store } = await import("../lib/v2/AppHaxStore.js");
const { AppHaxSiteBars } = await import("../lib/v2/app-hax-site-bar.js");
const { AppHaxBackendAPI } = await import("../lib/v2/AppHaxBackendAPI.js");
await import("../lib/v2/app-hax-site-address-modal.js");

// answers like the backends: cleaned, and "taken" is taken
function fakeApi(overrides = {}) {
  const calls = [];
  return {
    calls,
    supportsCall: (call) => call === "renameSite",
    makeCall: async (call, data) => {
      calls.push([call, data]);
      if (overrides[call]) {
        return overrides[call](data);
      }
      if (call === "checkSiteRename") {
        const newName = data.newName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        const problem = newName === "taken" ? "taken" : "";
        return {
          status: 200,
          data: {
            newName,
            problem,
            valid: newName !== "" && problem === "",
            notices: [
              { type: "domain", value: "https://course.example.edu" },
              { type: "somethingNew", value: "ignored" },
            ],
          },
        };
      }
      return {
        status: 200,
        data: { name: data.newName, previousName: data.site.name },
      };
    },
  };
}

const part = (el, selector) => el.shadowRoot.querySelector(selector);
const text = (el, selector) =>
  part(el, selector).textContent.replace(/\s+/g, " ").trim();
function type(el, id, value) {
  part(el, `#${id}`).dispatchEvent(
    new CustomEvent("value-changed", { detail: { value } }),
  );
}
const renames = (api) => api.calls.filter((c) => c[0] === "renameSite");

describe("app-hax-site-address-modal", () => {
  let el;
  let api;
  let savedApi;

  async function open(overrides) {
    api = fakeApi(overrides);
    store.AppHaxAPI = api;
    el = document.createElement("app-hax-site-address-modal");
    el.siteTitle = "Old Course";
    el.siteName = "old-course";
    el.siteUrl = "/_sites/old-course/";
    document.body.appendChild(el);
    await el.openModal();
    await waitUntil(() => el.notices.length > 0 || overrides, "notices");
  }

  beforeEach(() => {
    savedApi = store.AppHaxAPI;
  });
  afterEach(() => {
    store.AppHaxAPI = savedApi;
    el.remove();
  });

  it("says what still points at the old address before anything is typed", async () => {
    await open();
    await el.updateComplete;
    expect(part(el, "dialog").open).to.be.true;
    const items = [...el.shadowRoot.querySelectorAll(".warning li")].map((li) =>
      li.textContent.trim(),
    );
    expect(items.length).to.equal(5);
    expect(items[0]).to.contain("Canvas");
    expect(items[4]).to.equal("This site's domain: https://course.example.edu");
    expect(text(el, "dd.current")).to.equal("/_sites/old-course/");
    expect(el.keepOld).to.be.true;
  });

  it("shows and announces the cleaned name", async () => {
    await open();
    type(el, "new-name", "New Course");
    await waitUntil(() => el.check, "checked");
    await el.updateComplete;
    expect(text(el, "dd.new")).to.equal("/_sites/new-course/");
    const status = part(el, ".field .status");
    expect(status.getAttribute("role")).to.equal("status");
    expect(status.textContent).to.contain("Will be saved as new-course");
  });

  it("explains a name that can't be used and sends nothing", async () => {
    await open();
    type(el, "new-name", "taken");
    type(el, "confirm-name", "old-course");
    await waitUntil(() => el.nameError, "refused");
    await el.updateComplete;
    expect(text(el, ".field .status")).to.equal(
      "Another site already uses taken",
    );
    expect(part(el, "#new-name").error).to.be.true;
    await el._submit();
    expect(renames(api).length).to.equal(0);
  });

  it("cannot be submitted without typing the current name", async () => {
    await open();
    await el._submit();
    expect(el.nameError).to.equal("Type a new address");
    type(el, "new-name", "new-course");
    await waitUntil(() => el.check, "checked");
    for (const typed of ["", "Old Course", "old-cours"]) {
      type(el, "confirm-name", typed);
      await el.updateComplete;
      part(el, ".button-confirm").click();
      await waitUntil(() => el.confirmError, "asked again");
    }
    expect(renames(api).length).to.equal(0);
    type(el, "confirm-name", "old-course");
    expect(el.confirmError).to.equal("");
  });

  it("sends the name it showed, then closes and says so", async () => {
    await open();
    let renamed = null;
    let closed = false;
    el.addEventListener("app-hax-site-renamed", (e) => (renamed = e.detail));
    el.addEventListener("close", () => (closed = true));
    type(el, "new-name", "New Course");
    type(el, "confirm-name", "old-course");
    type(el, "keep-old", false);
    // before typing rested: the server is asked first
    await el._submit();
    await waitUntil(() => closed, "closed");
    expect(renames(api)[0][1]).to.deep.equal({
      site: { name: "old-course" },
      newName: "new-course",
      redirect: false,
    });
    expect(renamed).to.deep.equal({
      name: "new-course",
      previousName: "old-course",
    });
  });

  it("stays open with the reason when the server refuses", async () => {
    await open({
      renameSite: () => ({ status: 503, data: { problem: "busy" } }),
    });
    type(el, "new-name", "new-course");
    type(el, "confirm-name", "old-course");
    await el._submit();
    await el.updateComplete;
    expect(part(el, "dialog").open).to.be.true;
    expect(text(el, ".save-error")).to.contain("saving another change");
    expect(part(el, ".save-error").getAttribute("role")).to.equal("alert");
  });

  it("does not take a failed check for a usable name", async () => {
    await open({ checkSiteRename: () => null });
    type(el, "new-name", "new-course");
    type(el, "confirm-name", "old-course");
    await el._submit();
    expect(el.nameError).to.equal(
      "The address could not be checked. Try again",
    );
    expect(renames(api).length).to.equal(0);
  });

  it("has words for every problem a backend can name", () => {
    el = document.createElement("app-hax-site-address-modal");
    for (const problem of [
      "invalid",
      "too-long",
      "reserved",
      "same",
      "taken",
      "not-owner",
      "disabled",
      "busy",
    ]) {
      expect(el._problemText(problem, "x"), problem).to.not.equal(
        el.t.problemFailed,
      );
    }
    expect(el._problemText("later-addition", "x")).to.equal(el.t.problemFailed);
  });

  it("passes the a11y audit, with errors showing too", async () => {
    await open();
    await expect(el).shadowDom.to.be.accessible();
    await el._submit();
    type(el, "new-name", "new-course");
    await waitUntil(() => el.check, "checked");
    await el._submit();
    await el.updateComplete;
    await expect(el).shadowDom.to.be.accessible();
  });
});

describe("change address on a site card", () => {
  let bar;
  let savedApi;
  let savedManifest;
  beforeEach(async () => {
    savedApi = store.AppHaxAPI;
    savedManifest = store.manifest;
    store.manifest = {
      items: [
        {
          id: "s1",
          title: "Old Course",
          slug: "/_sites/old-course/",
          metadata: { site: { name: "old-course" } },
        },
      ],
    };
    bar = new AppHaxSiteBars();
    bar.siteId = "s1";
    bar.slug = "/_sites/old-course/";
    bar.title = "Old Course";
  });
  afterEach(() => {
    store.AppHaxAPI = savedApi;
    store.manifest = savedManifest;
    bar.remove();
    document
      .querySelectorAll("app-hax-site-address-modal")
      .forEach((modal) => modal.remove());
  });
  const button = () =>
    [...bar.shadowRoot.querySelectorAll("simple-toolbar-button")].find(
      (b) => b.getAttribute("label") === "Change address",
    );

  it("is only offered where the server allows it", async () => {
    store.AppHaxAPI = { supportsCall: () => false };
    document.body.appendChild(bar);
    await bar.updateComplete;
    expect(button()).to.equal(undefined);
    expect(bar.changeAddress()).to.equal(undefined);
    store.AppHaxAPI = fakeApi();
    bar.requestUpdate();
    await bar.updateComplete;
    expect(button()).to.exist;
    bar.archived = true;
    await bar.updateComplete;
    expect(button()).to.equal(undefined);
  });

  it("follows the siteRename connection setting", () => {
    const api = new AppHaxBackendAPI();
    api.appSettings = {};
    expect(api.supportsCall("renameSite")).to.be.false;
    api.appSettings = { siteRename: true };
    expect(api.supportsCall("renameSite")).to.be.true;
    expect(api.supportsCall("checkSiteRename")).to.be.true;
  });

  it("lists the sites again and moves focus to the renamed card", async () => {
    store.AppHaxAPI = fakeApi();
    document.body.appendChild(bar);
    let focused = "";
    const onFocus = (e) => (focused = e.detail.name);
    globalThis.addEventListener("app-hax-focus-site", onFocus);
    const modal = bar.changeAddress();
    expect(modal.siteName).to.equal("old-course");
    await modal.openModal();
    type(modal, "new-name", "new-course");
    type(modal, "confirm-name", "old-course");
    await modal._submit();
    await waitUntil(() => !modal.isConnected, "removed");
    globalThis.removeEventListener("app-hax-focus-site", onFocus);
    expect(focused).to.equal("new-course");
    expect(store.refreshSiteList).to.be.true;
  });
});
