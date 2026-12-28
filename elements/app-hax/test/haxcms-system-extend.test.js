import { expect, fixture, html } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import "../lib/v2/admin/haxcms-system-extend.js";

/** a registry like GET /system/api/v1/plugins answers, with each case */
function registry() {
  return [
    {
      id: "outline",
      title: "Outline",
      enabled: true,
      required: true,
      tier: "system-core",
    },
    { id: "log", title: "Log", enabled: true, locked: true },
    {
      id: "quick-poll",
      title: "Quick poll",
      enabled: true,
      dependencies: ["poll-results"],
    },
    { id: "poll-results", title: "Poll results", enabled: true },
    {
      id: "comments",
      title: "Page comments",
      enabled: false,
      dependencies: ["comments-store@^0.9"],
      suggests: ["notify-editors"],
    },
    {
      id: "comments-store",
      title: "Comment storage",
      enabled: false,
      tier: "system-optional",
    },
    { id: "notify-editors", title: "Notify editors", enabled: false },
    {
      id: "lti",
      title: "LTI 1.3",
      enabled: false,
      dependencies: ["oauth-keys"],
    },
    {
      id: "answer-guard",
      title: "Answer guard",
      enabled: false,
      dependencies: ["lti"],
    },
    {
      id: "stripe",
      title: "Stripe",
      enabled: false,
      blocked: true,
      tier: "system-contrib",
    },
  ].map((p) =>
    Object.assign({ status: p.enabled ? "active" : "available" }, p),
  );
}

/** stands in for app-hax's backend API: records calls, answers like the backend */
function fakeApi(fail = []) {
  const calls = [];
  globalThis.AppHaxAPI = {
    instance: {
      async makeCall(key, data) {
        calls.push([key, data && data.plugin]);
        if (key === "listSystemPlugins") {
          return { status: 200, data: registry() };
        }
        if (fail.includes(data.plugin)) {
          return { status: 500, data: { message: "install hook failed" } };
        }
        return { status: 200, data: { id: data.plugin, status: "active" } };
      },
    },
  };
  return calls;
}

async function make(fail = []) {
  const calls = fakeApi(fail);
  const el = await fixture(
    html`<haxcms-system-extend view="plugins"></haxcms-system-extend>`,
  );
  await el.load(true);
  await el.updateComplete;
  return { el, calls };
}

const p = (el, id) => el.items.find((x) => x.id === id);

describe("haxcms-system-extend: plugins", () => {
  afterEach(() => {
    delete globalThis.AppHaxAPI;
  });

  it("lists the registry with a switch per plugin", async () => {
    const { el } = await make();
    expect(el.items.length).to.equal(10);
    const switches = el.shadowRoot.querySelectorAll(
      'li.plugin [role="switch"]',
    );
    expect(switches.length).to.equal(10);
    expect(switches[0].getAttribute("aria-label")).to.equal("Turn off Outline");
  });

  it("asks again when the workbench changes language: names come from the server", async () => {
    const { el, calls } = await make();
    const root = globalThis.document.documentElement;
    const before = root.getAttribute("lang");
    const asked = () => calls.filter(([key]) => key === "listSystemPlugins");
    const first = asked().length;
    el.t = { ...el.t };
    await el.updateComplete;
    expect(asked().length).to.equal(first);
    root.setAttribute("lang", "fr");
    el.t = { ...el.t };
    await el.updateComplete;
    expect(asked().length).to.equal(first + 1);
    if (before === null) {
      root.removeAttribute("lang");
    } else {
      root.setAttribute("lang", before);
    }
  });

  it("opens on the plugin another screen asked for, once", async () => {
    const calls = fakeApi();
    const { makeCall } = globalThis.AppHaxAPI.instance;
    globalThis.AppHaxAPI.instance.makeCall = async (key, data) => {
      const answer = await makeCall(key, data);
      if (key === "listSystemPlugins") {
        answer.data.find((o) => o.id === "log").settingsForm = true;
      }
      return answer;
    };
    const open = async (show) => {
      const el = await fixture(
        html`<haxcms-system-extend
          view="plugins"
          scope="site"
          .show="${show}"
        ></haxcms-system-extend>`,
      );
      await el.load(true);
      await el.updateComplete;
      return el;
    };
    // its settings
    let el = await open({ plugin: "log", configure: true });
    expect(el._configuring).to.equal("log");
    // the list, narrowed to it
    el = await open({ plugin: "comments-store", configure: false });
    expect(el._configuring).to.equal("");
    expect(
      [...el.shadowRoot.querySelectorAll('li.plugin [role="switch"]')].map(
        (node) => node.getAttribute("aria-label"),
      ),
    ).to.deep.equal(["Turn on Comment storage"]);
    // reading the list again does not narrow it again
    el._search = "";
    await el.load(true);
    expect(el._search).to.equal("");
    // one with no settings form, and one that is not installed
    el = await open({ plugin: "comments-store", configure: true });
    expect(el._configuring).to.equal("");
    el = await open({ plugin: "gone", configure: true });
    expect([el._configuring, el._search]).to.deep.equal(["", ""]);
    // opening it never turns anything on
    expect(calls.some(([key]) => /^(en|dis)able/.test(key))).to.equal(false);
  });

  it("turning a plugin on turns on what it requires", async () => {
    const { el } = await make();
    el._toggle(p(el, "comments"));
    expect(el._isOn("comments")).to.be.true;
    expect(el._isOn("comments-store")).to.be.true;
    expect(el._staged).to.deep.equal({
      comments: true,
      "comments-store": true,
    });
    // and what it pulled on cannot be turned off while it is on
    const lock = el._lock(p(el, "comments-store"));
    expect(lock.reason).to.contain("Page comments depends on it");
    // turning it back off releases what it pulled on
    el._toggle(p(el, "comments"));
    expect(el._staged).to.deep.equal({});
    expect(el.dirty).to.be.false;
  });

  it("refuses to turn on a plugin whose requirements are not installed", async () => {
    const { el } = await make();
    expect(el._lock(p(el, "lti")).reason).to.contain("oauth-keys");
    // the chain: answer-guard needs lti, which needs oauth-keys
    expect(el._lock(p(el, "answer-guard")).reason).to.contain("oauth-keys");
    el._toggle(p(el, "lti"));
    expect(el.dirty).to.be.false;
  });

  it("keeps on what an enabled plugin depends on", async () => {
    const { el } = await make();
    expect(el._lock(p(el, "poll-results")).reason).to.contain("Quick poll");
    // turning the dependent off first frees it
    el._toggle(p(el, "quick-poll"));
    expect(el._lock(p(el, "poll-results"))).to.equal(null);
  });

  it("never moves required, locked or blocked plugins", async () => {
    const { el } = await make();
    ["outline", "log", "stripe"].forEach((id) => {
      el._toggle(p(el, id));
      expect(el._lock(p(el, id))).to.not.equal(null);
    });
    expect(el.dirty).to.be.false;
  });

  it("shows one that can't run here with its switch held and the reason; one that is limited can be turned on", async () => {
    const { el } = await make();
    el.items = [
      {
        id: "rsync-deploy",
        title: "rsync deploy",
        enabled: false,
        status: "available",
        unfit: [{ key: "backend.process", message: "Needs running commands" }],
        targets: { server: "full", browser: "no" },
      },
      {
        id: "page-comments",
        title: "Comments",
        enabled: false,
        status: "available",
        unfit: [],
        limited: [{ key: "backend.visitors", message: "Needs visitors" }],
        targets: { server: "full", browser: "limited" },
      },
      {
        id: "moved",
        title: "Moved here",
        enabled: true,
        status: "inactive",
        unfit: [{ key: "backend.process", message: "Needs commands" }],
        unmet: [{ key: "backend.process", message: "Needs commands" }],
      },
    ];
    await el.updateComplete;
    const row = (id) =>
      el.shadowRoot.querySelector(`#why-${id}`)?.closest("li");
    const text = (id) =>
      el.shadowRoot
        .querySelector(`#why-${id}`)
        .textContent.replace(/\s+/g, " ")
        .trim();
    const sw = (id) => row(id).querySelector('[role="switch"]');

    expect(sw("rsync-deploy").getAttribute("aria-disabled")).to.equal("true");
    expect(text("rsync-deploy")).to.equal(
      "Can't be turned on here. Needs running commands. It works fully on a hosted HAXcms server.",
    );
    sw("rsync-deploy").click();
    expect(el._isOn("rsync-deploy")).to.be.false;

    // said before it is on, and read with the switch
    expect(text("page-comments")).to.equal(
      "Limited here. Needs visitors. It works fully on a hosted HAXcms server.",
    );
    expect(sw("page-comments").getAttribute("aria-describedby")).to.equal(
      "why-page-comments",
    );
    sw("page-comments").click();
    expect(el._isOn("page-comments")).to.be.true;

    // on when its site came here: it can be turned off
    expect(sw("moved").getAttribute("aria-disabled")).to.equal("false");
    sw("moved").click();
    expect(el._isOn("moved")).to.be.false;
    await el.updateComplete;
    await expect(el).shadowDom.to.be.accessible();
  });

  it("offers what works well with a plugin, without forcing it", async () => {
    const { el } = await make();
    el._toggle(p(el, "comments"));
    expect(el._recommendations()).to.deep.equal({
      "notify-editors": ["comments"],
    });
    expect(el._isOn("notify-editors")).to.be.false;
  });

  it("saves in order: what is needed first, dependents off first", async () => {
    const { el, calls } = await make();
    el._toggle(p(el, "comments"));
    el._toggle(p(el, "quick-poll"));
    el._toggle(p(el, "poll-results"));
    const saved = el.save();
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("dialog#review").open).to.be.true;
    el._picks = { "notify-editors": true };
    await el._confirm();
    expect(await saved).to.be.true;
    const changes = calls.filter((c) => c[0] !== "listSystemPlugins");
    expect(changes).to.deep.equal([
      ["disableSystemPlugin", "quick-poll"],
      ["disableSystemPlugin", "poll-results"],
      ["enableSystemPlugin", "comments-store"],
      ["enableSystemPlugin", "comments"],
      ["enableSystemPlugin", "notify-editors"],
    ]);
    expect(el.dirty).to.be.false;
  });

  it("No longer needed: the switch is the plugin, on keeps it (haxtheweb/issues#3542 H1)", async () => {
    const { el, calls } = await make();
    el._toggle(p(el, "quick-poll"));
    const saved = el.save();
    await el.updateComplete;
    const review = el.shadowRoot.querySelector("dialog#review");
    const pick = review.querySelector(
      '[data-testid="haxcms-system-extend-release-pick"]',
    );
    expect(pick.getAttribute("aria-label")).to.equal("Keep Poll results on");
    expect(pick.getAttribute("aria-checked")).to.equal("true");
    pick.click();
    await el.updateComplete;
    expect(pick.getAttribute("aria-checked")).to.equal("false");
    await el._confirm();
    expect(await saved).to.be.true;
    expect(calls.filter((c) => c[0] !== "listSystemPlugins")).to.deep.equal([
      ["disableSystemPlugin", "quick-poll"],
      ["disableSystemPlugin", "poll-results"],
    ]);
  });

  it("stops at a failure, says so and keeps what the registry reports", async () => {
    const { el, calls } = await make(["comments-store"]);
    const reads = () =>
      calls.filter((c) => c[0] === "listSystemPlugins").length;
    const before = reads();
    el._toggle(p(el, "comments"));
    const saved = el.save();
    await el.updateComplete;
    await el._confirm();
    expect(el._progress.map((s) => s.state)).to.deep.equal([
      "failed",
      "skipped",
    ]);
    expect(el._notice.tone).to.equal("danger");
    expect(el._notice.text).to.contain("install hook failed");
    // the list was read again
    expect(reads()).to.equal(before + 1);
    el._closeReview(false);
    expect(await saved).to.be.false;
  });

  it("tells the settings dialog when it has unsaved changes", async () => {
    const { el } = await make();
    let dirty = null;
    el.addEventListener("haxcms-extend-dirty", (e) => {
      dirty = e.detail.dirty;
    });
    el._toggle(p(el, "comments"));
    await el.updateComplete;
    expect(dirty).to.be.true;
    el.discard();
    await el.updateComplete;
    expect(dirty).to.be.false;
  });

  it("labels the tiers: Core, Optional, Installed and Site", async () => {
    const { el } = await make();
    expect(el._tierLabel(p(el, "outline"))).to.equal(el.t.tierCore);
    expect(el._tierLabel(p(el, "comments-store"))).to.equal(el.t.tierOptional);
    expect(el._tierLabel(p(el, "stripe"))).to.equal(el.t.tierInstalled);
    expect(el._tierLabel({ tier: "site" })).to.equal(el.t.tierSite);
    const rows = [...el.shadowRoot.querySelectorAll("li.plugin")];
    const optional = rows.filter((li) =>
      [...li.querySelectorAll(".name .hax-ui-pill")].some(
        (pill) => pill.textContent.trim() === el.t.tierOptionalShort,
      ),
    );
    expect(optional.length).to.equal(1);
    expect(optional[0].querySelector("code").textContent).to.equal(
      "comments-store",
    );
  });

  it("is accessible", async () => {
    const { el } = await make();
    el._expanded = { comments: true };
    await el.updateComplete;
    await expect(el).shadowDom.to.be.accessible();
  });
});

// spec/03: the review asks a plugin's enable choices, and for a plugin that
// does its work site by site offers to turn it on for every site instead
describe("haxcms-system-extend: enable choices and every site", () => {
  let sent;
  beforeEach(() => {
    sent = [];
    globalThis.AppHaxAPI = {
      instance: {
        async makeCall(key, data) {
          if (key === "listSystemPlugins") {
            return {
              status: 200,
              data: [
                {
                  id: "remix-button",
                  title: "Remix with HAX",
                  enabled: false,
                  status: "available",
                  everySite: true,
                  enableOptions: [],
                },
                {
                  id: "digest",
                  title: "Digest",
                  enabled: false,
                  status: "available",
                  everySite: false,
                  enableOptions: [
                    {
                      property: "often",
                      title: "How often",
                      inputMethod: "select",
                      options: { daily: "Daily", weekly: "Weekly" },
                      default: "weekly",
                    },
                  ],
                },
              ],
            };
          }
          sent.push([key, { ...data }]);
          return {
            status: 200,
            data:
              data.everySite === true
                ? {
                    id: data.plugin,
                    siteResults: [
                      { site: "a", status: 200 },
                      { site: "b", status: 200 },
                    ],
                  }
                : { id: data.plugin, status: "active" },
          };
        },
      },
    };
  });
  afterEach(() => {
    delete globalThis.AppHaxAPI;
  });

  it("asks the choices and offers every site, then sends what was chosen", async () => {
    const el = await fixture(
      html`<haxcms-system-extend view="plugins"></haxcms-system-extend>`,
    );
    await el.load(true);
    await el.updateComplete;
    el._toggle(el.items.find((x) => x.id === "remix-button"));
    el._toggle(el.items.find((x) => x.id === "digest"));
    el.save();
    await el.updateComplete;
    const review = el.shadowRoot.querySelector("dialog#review");
    const every = review.querySelector(
      '[data-testid="haxcms-system-extend-every-site"]',
    );
    expect(every, "every site is offered").to.exist;
    expect(every.getAttribute("aria-checked")).to.equal("false");
    expect(
      review.querySelectorAll("simple-fields-field").length,
      "the digest's choice is asked",
    ).to.equal(1);
    every.click();
    el._choices = { digest: { often: "daily" } };
    await el.updateComplete;
    await el._confirm();
    expect(sent).to.deep.equal([
      ["enableSystemPlugin", { plugin: "remix-button", everySite: true }],
      ["enableSystemPlugin", { plugin: "digest", options: { often: "daily" } }],
    ]);
    const done = el._progress.find((s) => s.id === "remix-button");
    expect(done.message).to.equal("On for 2 of 2 sites");
  });

  it("is accessible with choices shown", async () => {
    const el = await fixture(
      html`<haxcms-system-extend view="plugins"></haxcms-system-extend>`,
    );
    await el.load(true);
    await el.updateComplete;
    el._toggle(el.items.find((x) => x.id === "remix-button"));
    el._toggle(el.items.find((x) => x.id === "digest"));
    el.save();
    await el.updateComplete;
    await expect(el).shadowDom.to.be.accessible();
  });
});

describe("haxcms-system-extend: where a plugin can be turned on (haxtheweb/issues#3506)", () => {
  const plugin = (id, more) =>
    Object.assign({ id, title: id, enabled: false, status: "available" }, more);
  const registry = () => [
    plugin("youtube", { enableScopes: ["site", "system"], offered: true }),
    plugin("glossary", { enableScopes: ["site"], offered: true }),
    plugin("remix-button", {
      enableScopes: ["site"],
      offered: true,
      everySite: true,
    }),
    plugin("importer-hugo", { enableScopes: ["system"], offered: false }),
    // the deployment keeps it out of what sites are offered
    plugin("giphy", { enableScopes: ["site", "system"], offered: false }),
    // turned on before its manifest said where it belongs
    plugin("old-here", {
      enableScopes: ["site"],
      offered: true,
      enabled: true,
      status: "active",
      scope: "system",
    }),
    plugin("old-site", {
      enableScopes: ["system"],
      offered: false,
      enabled: true,
      status: "active",
      scope: "site",
    }),
    // a backend that says nothing about scopes
    plugin("plain"),
    plugin("needs-system", {
      enableScopes: ["site"],
      offered: true,
      dependencies: ["importer-hugo"],
      suggests: ["giphy", "youtube"],
    }),
  ];

  async function makeIn(scope, list = registry()) {
    const calls = [];
    const api = {
      async makeCall(key, data) {
        if (key === "listSystemPlugins") {
          return { status: 200, data: list };
        }
        calls.push([key, { ...data }]);
        return { status: 200, data: { id: data.plugin, siteResults: [] } };
      },
    };
    const el = await fixture(
      html`<haxcms-system-extend
        view="plugins"
        scope="${scope}"
        .api="${api}"
      ></haxcms-system-extend>`,
    );
    await el.load(true);
    await el.updateComplete;
    return { el, calls };
  }
  const shown = (el) => el._visible().map((x) => x.id);

  it("a site lists only what it can turn on, and what it has on already", async () => {
    const { el } = await makeIn("site");
    expect(shown(el)).to.deep.equal([
      "youtube",
      "glossary",
      "remix-button",
      "old-here",
      "old-site",
      "plain",
      "needs-system",
    ]);
    // counts follow the list
    expect(el._views()[0].count).to.equal(7);
    el._toggle(p(el, "old-site"));
    expect(el._staged).to.deep.equal({ "old-site": false });
  });

  it("a site leaves out what the system runs everywhere but doesn't offer", async () => {
    const { el } = await makeIn("site", [
      plugin("giphy", {
        enableScopes: ["site", "system"],
        offered: false,
        enabled: true,
        status: "active",
        scope: "system",
      }),
      plugin("log", {
        enableScopes: ["site", "system"],
        offered: true,
        enabled: true,
        status: "active",
        scope: "system",
      }),
    ]);
    expect(shown(el)).to.deep.equal(["log"]);
  });

  it("the system lists what can be turned on there, or for every site", async () => {
    const { el } = await makeIn("system");
    expect(shown(el)).to.deep.equal([
      "youtube",
      "remix-button",
      "importer-hugo",
      "giphy",
      "old-here",
      "old-site",
      "plain",
    ]);
  });

  it("the system turns a site-by-site plugin on for every site, without asking which", async () => {
    const { el, calls } = await makeIn("system");
    el._toggle(p(el, "remix-button"));
    const saved = el.save();
    await el.updateComplete;
    const review = el.shadowRoot.querySelector("dialog#review");
    expect(
      review.querySelector('[data-testid="haxcms-system-extend-every-site"]'),
      "there is no choice to make",
    ).to.equal(null);
    expect(review.textContent).to.contain("turns it on for every site");
    await expect(el).shadowDom.to.be.accessible();
    await el._confirm();
    expect(await saved).to.be.true;
    expect(calls).to.deep.equal([
      ["enableSystemPlugin", { plugin: "remix-button", everySite: true }],
    ]);
  });

  it("doesn't turn on or recommend what the backend would refuse here", async () => {
    const { el } = await makeIn("site");
    const lock = el._lock(p(el, "needs-system"));
    expect(lock.reason).to.contain("importer-hugo");
    expect(lock.reason).to.contain("can't be turned on here");
    el._toggle(p(el, "needs-system"));
    expect(el.dirty).to.be.false;
    el._stage("needs-system", true);
    expect(Object.keys(el._recommendations())).to.deep.equal(["youtube"]);
  });
});

describe("haxcms-system-extend: on a site, only what works there", () => {
  const remix = {
    id: "remix-button",
    title: "Remix",
    enabled: false,
    status: "available",
    enableScopes: ["site"],
    offered: true,
    enableOptions: [
      {
        property: "region",
        title: "Where the button goes",
        inputMethod: "select",
        options: { footerPrimary: "Footer", footerSecondary: "Second footer" },
        default: "footerPrimary",
      },
    ],
  };

  async function review(drawnRegions) {
    const el = await fixture(
      html`<haxcms-system-extend
        view="plugins"
        scope="site"
        .drawnRegions="${drawnRegions}"
        .api="${{
          makeCall: async () => ({ status: 200, data: [remix] }),
        }}"
      ></haxcms-system-extend>`,
    );
    await el.load(true);
    el._toggle(p(el, "remix-button"));
    el.save();
    await el.updateComplete;
    const warning = () => {
      const w = el.shadowRoot.querySelector(
        '[data-testid="haxcms-system-extend-region-warning"]',
      );
      return w ? w.textContent.trim() : "";
    };
    return { el, warning };
  }

  it("warns when the theme draws none of the regions a plugin can use", async () => {
    const { el, warning } = await review(new Set());
    expect(warning()).to.contain("no “Footer” region");
    expect(warning()).to.contain("change to a theme that has one");
    await expect(el).shadowDom.to.be.accessible();
  });

  it("names the region the theme does have, and stops once it is picked", async () => {
    const { el, warning } = await review(new Set(["footerSecondary"]));
    expect(warning()).to.contain("It does have: Second footer.");
    el._choices = { "remix-button": { region: "footerSecondary" } };
    await el.updateComplete;
    expect(warning()).to.equal("");
  });

  it("says nothing when the region is drawn, or it isn't known", async () => {
    expect((await review(new Set(["footerPrimary"]))).warning()).to.equal("");
    expect((await review(null)).warning()).to.equal("");
  });

  it("offers Configure only for settings saved here, or a system screen", async () => {
    const el = await fixture(
      html`<haxcms-system-extend scope="site"></haxcms-system-extend>`,
    );
    const on = { status: "active", settingsForm: true };
    expect(el._configurable({ ...on, settingsEditable: true })).to.be.true;
    expect(el._configurable({ ...on, settingsEditable: false })).to.be.false;
    expect(
      el._configurable({
        ...on,
        status: "inactive",
        settingsEditable: false,
      }),
    ).to.be.false;
    // a screen's operations are system scope: a site has none to call, so it
    // is no reason for Configure there, and the system list keeps it
    const withScreen = {
      ...on,
      settingsEditable: false,
      admin: { screen: { operation: "logScreen" } },
    };
    expect(el._configurable(withScreen)).to.be.false;
    el.scope = "system";
    expect(el._configurable(withScreen)).to.be.true;
    el.scope = "site";
    // a site-only plugin's screen is the site's own (rsync-deploy)
    const siteOnly = { ...withScreen, enableScopes: ["site"] };
    expect(el._configurable(siteOnly)).to.be.true;
    // a backend from before the field
    expect(el._configurable(on)).to.be.true;
  });

  it("says who sets an API key the site can't save", async () => {
    const el = await fixture(
      html`<haxcms-system-extend scope="site"></haxcms-system-extend>`,
    );
    const key = { key: "settings.apiKey", message: "Set Flickr API key" };
    expect(el._needText({ settingsEditable: false }, key)).to.equal(
      "Set Flickr API key. Only a system administrator can do this.",
    );
    // where the setting is saved here, or the need isn't a setting
    expect(el._needText({ settingsEditable: true }, key)).to.equal(
      "Set Flickr API key",
    );
    expect(el._needText({}, key)).to.equal("Set Flickr API key");
    expect(
      el._needText(
        { settingsEditable: false },
        { key: "backend.process", message: "Needs a process" },
      ),
    ).to.equal("Needs a process");
  });
});

describe("haxcms-system-extend: suppliers", () => {
  it("shows what is coming, with every control off", async () => {
    const el = await fixture(
      html`<haxcms-system-extend view="suppliers"></haxcms-system-extend>`,
    );
    expect(el.shadowRoot.textContent).to.contain("Coming soon");
    const buttons = [...el.shadowRoot.querySelectorAll("button, input")];
    expect(buttons.length).to.be.greaterThan(0);
    buttons.forEach((b) => expect(b.disabled).to.be.true);
    // Kits first, the rest planned, and no made-up suppliers
    expect(el.shadowRoot.querySelector(".hax-ui-empty")).to.exist;
    const cards = [...el.shadowRoot.querySelectorAll(".card")];
    expect(
      cards.map((c) => c.querySelector("h4").textContent.trim()),
    ).to.deep.equal(["Kits", "Plugins", "Themes", "Blocks", "Waypoints"]);
    expect(
      cards.map((c) => c.querySelector(".hax-ui-pill").textContent.trim()),
    ).to.deep.equal(["First", "Later", "Later", "Later", "Later"]);
    await expect(el).shadowDom.to.be.accessible();
  });
});

// Site Settings › Plugins (haxtheweb/issues#3506): the same screen with
// scope="site" and an api handed to it, so calls reach the site's routes
describe("haxcms-system-extend: one site's plugins", () => {
  /** a site registry: one plugin on for every site, one a hidden helper */
  function siteRegistry() {
    return [
      {
        id: "glossary",
        title: "Glossary",
        enabled: false,
        status: "available",
      },
      {
        id: "network-bar",
        title: "Network bar",
        enabled: true,
        status: "active",
        scope: "system",
      },
      {
        id: "remix-button",
        title: "Remix button",
        enabled: false,
        status: "available",
        everySite: true,
        dependencies: ["remix-core"],
      },
      {
        id: "remix-core",
        title: "Remix core",
        enabled: false,
        status: "available",
        hidden: true,
      },
      {
        id: "stripe",
        title: "Stripe",
        enabled: false,
        status: "available",
        blocked: true,
      },
    ];
  }

  async function makeSite() {
    const calls = [];
    const api = {
      async makeCall(key, data) {
        calls.push([key, data && data.plugin, data]);
        if (key === "listSystemPlugins") {
          return { status: 200, data: siteRegistry() };
        }
        return { status: 200, data: { id: data.plugin, status: "active" } };
      },
    };
    const el = await fixture(
      html`<haxcms-system-extend
        view="plugins"
        scope="site"
        .api="${api}"
      ></haxcms-system-extend>`,
    );
    await el.load(true);
    await el.updateComplete;
    return { el, calls };
  }

  afterEach(() => {
    delete globalThis.AppHaxAPI;
  });

  it("calls the api it was given, never AppHaxAPI", async () => {
    let systemCalled = false;
    globalThis.AppHaxAPI = {
      instance: {
        async makeCall() {
          systemCalled = true;
          return {};
        },
      },
    };
    const { el, calls } = await makeSite();
    expect(systemCalled).to.be.false;
    expect(calls[0][0]).to.equal("listSystemPlugins");
    expect(el.items.length).to.equal(5);
  });

  it("leaves out blocked plugins and hidden helpers", async () => {
    const { el } = await makeSite();
    const ids = el._visible().map((x) => x.id);
    expect(ids).to.deep.equal(["glossary", "network-bar", "remix-button"]);
    const switches = el.shadowRoot.querySelectorAll(
      'li.plugin [role="switch"]',
    );
    expect(switches.length).to.equal(3);
  });

  it("shows a plugin on for every site as on, and it can't be turned off here", async () => {
    const { el } = await makeSite();
    const bar = p(el, "network-bar");
    expect(el._isOn("network-bar")).to.be.true;
    expect(el._lock(bar).reason).to.contain("every site");
    el._toggle(bar);
    expect(el.dirty).to.be.false;
    expect(el.shadowRoot.textContent).to.contain("On for every site");
  });

  it("turns on a hidden helper a plugin requires, and never offers every site", async () => {
    const { el, calls } = await makeSite();
    el._toggle(p(el, "remix-button"));
    expect(el._staged).to.deep.equal({
      "remix-button": true,
      "remix-core": true,
    });
    expect(el._offersEverySite("remix-button")).to.be.false;
    const saved = el.save();
    await el.updateComplete;
    await el._confirm();
    expect(await saved).to.be.true;
    const enables = calls.filter((c) => c[0] === "enableSystemPlugin");
    expect(enables.map((c) => c[1])).to.deep.equal([
      "remix-core",
      "remix-button",
    ]);
    enables.forEach((c) => expect(c[2].everySite).to.equal(undefined));
  });

  it("doesn't touch the page address", async () => {
    const before = globalThis.location.href;
    const { el } = await makeSite();
    el.configure("glossary");
    expect(globalThis.location.href).to.equal(before);
  });

  it("is accessible", async () => {
    const { el } = await makeSite();
    await expect(el).shadowDom.to.be.accessible();
  });

  it("fits a narrow dialog without scrolling sideways", async () => {
    await setViewport({ width: 620, height: 800 });
    try {
      const { el } = await makeSite();
      el.style.display = "block";
      el.style.width = "560px";
      await el.updateComplete;
      expect(el.scrollWidth).to.be.at.most(el.clientWidth + 1);
      el.shadowRoot.querySelectorAll("li.plugin").forEach((row) => {
        expect(row.scrollWidth, row.textContent).to.be.at.most(
          row.clientWidth + 1,
        );
      });
      await expect(el).shadowDom.to.be.accessible();
    } finally {
      await setViewport({ width: 1280, height: 800 });
    }
  });
});
