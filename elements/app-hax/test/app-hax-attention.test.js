import { expect, fixture, html, waitUntil } from "@open-wc/testing";

globalThis.appSettings = {};

const { store } = await import("../lib/v2/AppHaxStore.js");
const { UserScaffoldInstance } =
  await import("@haxtheweb/user-scaffold/user-scaffold.js");
const notify = await import("../lib/v2/app-hax-notifications.js");
await import("../lib/v2/app-hax-attention.js");

// the backend's notifications endpoint, as the bell calls it
let served = [];
const calls = [];
store.AppHaxAPI = {
  makeCall: async (name) => {
    calls.push(name);
    if (name === "getNotifications") {
      return { status: 200, data: { items: served } };
    }
    return { status: 200, data: {} };
  },
};

const item = (id, over = {}) => ({
  id,
  source: id.split("/")[0],
  kind: "status",
  severity: "info",
  title: `Item ${id}`,
  description: `About ${id}`,
  icon: "icons:info",
  fingerprint: "",
  dismiss: "snooze",
  counts: true,
  toast: false,
  action: null,
  ...over,
});
const FIX = item("core.page-check/site.a", {
  severity: "error",
  title: "Site A",
  description: "Page check: 3 to fix",
  i18n: { description: "pageCheckFix", params: { count: 3 } },
  fingerprint: "fix",
  action: { type: "link", href: "/sites/a/" },
});
const REVIEW = item("core.page-check/site.b", {
  severity: "warning",
  title: "Site B",
  fingerprint: "check",
});
const WELCOME = item("core.release/welcome.r1", {
  kind: "announcement",
  title: "Welcome to HAX 26.12.0",
  dismiss: "forever",
  i18n: {
    title: "releaseWelcome",
    description: "releaseWelcomeDescription",
    params: { version: "26.12.0" },
  },
  action: { type: "program", program: "whatsNew", args: {} },
});
const TIP = item("core.tips/tip-of-the-day", {
  kind: "tip",
  title: "Tip of the day",
  description: "Drop a file to start a site",
  dismiss: "never",
  counts: false,
  action: { type: "program", program: "tips", args: { uuid: "t-1" } },
});

const site = (title, status) => ({
  id: title,
  title: title,
  slug: "/sites/" + title + "/",
  metadata: { site: status ? { status: status } : {} },
});

function forget() {
  UserScaffoldInstance.writePreference(notify.NOTIFICATIONS_PREFERENCE, {});
}

/** a bell that loaded `items` from the endpoint */
async function bell(items) {
  served = items;
  const el = await fixture(html`<app-hax-attention></app-hax-attention>`);
  await el.refresh();
  await el.updateComplete;
  return el;
}

const badge = (el) =>
  el.shadowRoot.querySelector(".attention-count .ddd-indicator");
const rows = (el) => [...el.shadowRoot.querySelectorAll(".row")];

describe("notifications data (haxtheweb/issues#3172)", () => {
  beforeEach(forget);

  it("hides a snoozed item for a week, then shows it again", () => {
    const now = Date.UTC(2026, 11, 2);
    notify.dismissNotification(FIX, "ada", [FIX], now);
    expect(notify.isDismissed(FIX, "ada", now)).to.equal(true);
    expect(notify.isDismissed(FIX, "ada", now + notify.SNOOZE_MS - 1)).to.equal(
      true,
    );
    expect(notify.isDismissed(FIX, "ada", now + notify.SNOOZE_MS)).to.equal(
      false,
    );
    // someone else on the same browser still sees it
    expect(notify.isDismissed(FIX, "grace", now)).to.equal(false);
  });

  it("brings a dismissed item back when its fingerprint changes", () => {
    notify.dismissNotification(REVIEW, "ada");
    expect(notify.isDismissed(REVIEW, "ada")).to.equal(true);
    expect(
      notify.isDismissed({ ...REVIEW, fingerprint: "fix" }, "ada"),
    ).to.equal(false);
  });

  it("keeps 'forever' for good and never dismisses 'never'", () => {
    notify.dismissNotification(WELCOME, "ada", null, 1);
    expect(notify.isDismissed(WELCOME, "ada", 10 ** 13)).to.equal(true);
    expect(notify.dismissNotification(TIP, "ada")).to.equal(false);
    expect(notify.isDismissed(TIP, "ada")).to.equal(false);
  });

  it("forgets records for items no longer listed", () => {
    notify.dismissNotification(FIX, "ada", [FIX, REVIEW]);
    notify.dismissNotification(REVIEW, "ada", [REVIEW]);
    const mine = UserScaffoldInstance.readPreference(
      notify.NOTIFICATIONS_PREFERENCE,
      {},
    ).ada;
    expect(Object.keys(mine)).to.deep.equal([REVIEW.id]);
  });

  it("counts what counts, in the worst one's severity", () => {
    expect(notify.notificationCount([REVIEW, WELCOME, TIP])).to.deep.equal({
      count: 2,
      severity: "warning",
    });
    expect(notify.notificationCount([FIX, REVIEW])).to.deep.equal({
      count: 2,
      severity: "error",
    });
    expect(notify.notificationCount([TIP])).to.deep.equal({
      count: 0,
      severity: "",
    });
  });

  it("only follows same-origin paths and http(s) links", () => {
    expect(notify.safeHref("/sites/a/")).to.equal("/sites/a/");
    expect(notify.safeHref("https://haxtheweb.org")).to.equal(
      "https://haxtheweb.org",
    );
    for (const bad of [
      "javascript:alert(1)",
      "//evil.example",
      "/\\evil.example",
      "data:x",
    ]) {
      expect(notify.safeHref(bad)).to.equal(null);
    }
  });

  it("opens My Settings and System Settings where an item says", () => {
    const opened = [];
    const app = {
      openMySettings: (view) => opened.push(["my", view]),
      openSystemSettings: (fromMerlin, { panel }) =>
        opened.push(["system", panel]),
      _systemSettingsGuard: (proceed) => {
        opened.push("asked first");
        proceed();
      },
    };
    const run = (program, args) =>
      notify.runNotificationAction(
        item("core.account-email/address", {
          action: { type: "program", program, args },
        }),
        app,
      );
    expect(run("systemSettings", { panel: "mail" })).to.equal(true);
    expect(run("mySettings", { view: "signin" })).to.equal(true);
    expect(opened).to.deep.equal([
      ["system", "mail"],
      "asked first",
      ["my", "signin"],
    ]);
  });

  it("runs only known programs", () => {
    const opened = [];
    const app = {
      openWhatsNew: () => opened.push("whatsNew"),
      openTips: (uuid) => opened.push(`tips:${uuid}`),
    };
    expect(notify.runNotificationAction(WELCOME, app)).to.equal(true);
    expect(notify.runNotificationAction(TIP, app)).to.equal(true);
    expect(
      notify.runNotificationAction(
        item("x/y", { action: { type: "program", program: "deleteAll" } }),
        app,
      ),
    ).to.equal(false);
    expect(opened).to.deep.equal(["whatsNew", "tips:t-1"]);
  });

  it("shows client strings in place of the English, filled in", () => {
    const strings = {
      pageCheckFix: "Comprobación: {count} por corregir",
      releaseWelcome: "Bienvenido a HAX {version}",
      releaseWelcomeDescription: "Mira las novedades",
    };
    expect(notify.notificationText(FIX, strings)).to.deep.equal({
      title: "Site A",
      description: "Comprobación: 3 por corregir",
    });
    expect(notify.notificationText(WELCOME, strings)).to.deep.equal({
      title: "Bienvenido a HAX 26.12.0",
      description: "Mira las novedades",
    });
    // an unknown key falls back to the backend's English
    expect(notify.notificationText(REVIEW, strings).title).to.equal("Site B");
  });

  it("points screenshots at the build and drops entries of unknown types", () => {
    const { items } = notify.prepareEntries({
      types: [{ uuid: "f", label: "Feature" }],
      items: [
        {
          uuid: "a",
          type: "f",
          label: "A",
          visual: { mode: "screenshot", file: "a.webp", alt: "A" },
        },
        { uuid: "b", type: "nope", label: "B" },
      ],
    });
    expect(items.map((e) => e.uuid)).to.deep.equal(["a"]);
    expect(items[0].visual.src).to.contain("/lib/whats-new/visuals/a.webp");
  });

  it("keeps a platform's own screenshot and drops unsafe pictures", () => {
    const shot = (visual) => ({
      uuid: visual.alt,
      type: "f",
      label: visual.alt,
      visual: { mode: "screenshot", ...visual },
    });
    const { items } = notify.prepareEntries({
      types: [{ uuid: "f", label: "Feature" }],
      items: [
        shot({ alt: "own", src: "/assets/tips/folders.webp", file: "x.webp" }),
        shot({ alt: "script", src: "javascript:alert(1)" }),
        shot({ alt: "climb", file: "../secret.webp" }),
      ],
    });
    expect(items[0].visual.src).to.equal("/assets/tips/folders.webp");
    // nothing safe to show: the entry stays, without its picture
    expect(items[1].visual).to.equal(undefined);
    expect(items[2].visual).to.equal(undefined);
  });
});

describe("app-hax-attention (haxtheweb/issues#3172)", () => {
  beforeEach(forget);

  it("asks the endpoint for its items", async () => {
    calls.length = 0;
    await bell([REVIEW]);
    expect(calls).to.include("getNotifications");
  });

  it("asks once on a dashboard load: signing in waits for the site list", async () => {
    const saved = {
      appReady: store.appReady,
      jwt: store.jwt,
      appSettings: store.appSettings,
      manifest: store.manifest,
    };
    served = [REVIEW];
    store.manifest = {};
    const el = await fixture(html`<app-hax-attention></app-hax-attention>`);
    try {
      calls.length = 0;
      // signed in, site list not loaded yet: no request
      store.appSettings = {};
      store.jwt = "a-jwt";
      store.appReady = true;
      // the bell reacts a microtask after the store changes
      await Promise.resolve();
      await Promise.resolve();
      expect(el.__waitForSites).to.not.equal(null);
      expect(calls.filter((c) => c === "getNotifications")).to.have.length(0);
      // the site list arrives: one request
      store.manifest = { items: [site("a")] };
      await waitUntil(() => el.items.length === 1, "items loaded");
      // the wait for the site list was cancelled, so nothing asks again
      expect(el.__waitForSites).to.equal(null);
      expect(calls.filter((c) => c === "getNotifications")).to.have.length(1);
      expect(el.items.map((i) => i.id)).to.deep.equal([REVIEW.id]);
    } finally {
      el.remove();
      store.appReady = saved.appReady;
      store.jwt = saved.jwt;
      store.appSettings = saved.appSettings;
      store.manifest = saved.manifest;
    }
  });

  it("with only news, the bell says what its panel says (haxtheweb/issues#3593 W3)", async () => {
    const el = await bell([WELCOME, TIP]);
    const button = el.shadowRoot.querySelector("#attentionbutton");
    const panel = el.shadowRoot.querySelector(".summary").textContent.trim();
    expect(panel).to.equal(
      "Nothing needs your attention. New in What's new: 1",
    );
    expect(button.getAttribute("aria-label")).to.equal(panel);
    expect(button.getAttribute("aria-label")).to.not.contain("notification");
    expect(
      el.shadowRoot.querySelector("simple-tooltip").textContent.trim(),
    ).to.equal(panel);
    el.remove();
  });

  it("with something to act on, the bell still gives the count", async () => {
    const el = await bell([FIX, WELCOME]);
    expect(
      el.shadowRoot
        .querySelector("#attentionbutton")
        .getAttribute("aria-label"),
    ).to.equal("Needs your attention: 2 notifications");
    el.remove();
  });

  it("counts everything that counts, in the worst tone; tips don't count", async () => {
    const el = await bell([FIX, REVIEW, WELCOME, TIP]);
    expect(badge(el).getAttribute("data-tone")).to.equal("error");
    expect(badge(el).textContent.trim()).to.equal("3");
    expect(el.summary()).to.equal("3 notifications");
    expect(
      el.shadowRoot
        .querySelector("#attentionbutton")
        .getAttribute("aria-label"),
    ).to.equal("Needs your attention: 3 notifications");
  });

  // haxtheweb/issues#3596: a badge of 3 opened on "2 notifications"
  it("the heading accounts for everything in the badge", async () => {
    const el = await bell([FIX, REVIEW, WELCOME]);
    expect(el.panelSummary(el.visible, [FIX, REVIEW])).to.equal(
      "2 notifications. New in What's new: 1",
    );
    expect(el.panelSummary([FIX, REVIEW], [FIX, REVIEW])).to.equal(
      "2 notifications",
    );
    el.remove();
  });

  it("lists what needs doing, then news, then today's tip", async () => {
    const el = await bell([TIP, WELCOME, REVIEW, FIX]);
    expect(rows(el).map((r) => r.dataset.id)).to.deep.equal([
      REVIEW.id,
      FIX.id,
      WELCOME.id,
      TIP.id,
    ]);
    const fixRow = rows(el)[1].querySelector("app-hax-user-menu-button");
    expect(fixRow.label).to.equal("Site A");
    expect(fixRow.description).to.equal("Page check: 3 to fix");
    const welcomeRow = rows(el)[2].querySelector("app-hax-user-menu-button");
    expect(welcomeRow.label).to.equal("Welcome to HAX 26.12.0");
    // today's tip can't be dismissed
    expect(rows(el)[3].querySelector(".dismiss")).to.equal(null);
  });

  it("labels each dismiss button with what it does", async () => {
    const el = await bell([FIX, WELCOME]);
    const [snooze, dismiss] = rows(el).map((r) =>
      r.querySelector(".dismiss").getAttribute("aria-label"),
    );
    expect(snooze).to.equal("Hide Site A for a week");
    expect(dismiss).to.equal("Dismiss Welcome to HAX 26.12.0");
  });

  it("dismisses an item, drops it from the count, and can undo", async () => {
    const el = await bell([FIX, REVIEW]);
    rows(el)[0].querySelector(".dismiss").click();
    await el.updateComplete;
    expect(rows(el).map((r) => r.dataset.id)).to.deep.equal([REVIEW.id]);
    expect(badge(el).getAttribute("data-tone")).to.equal("warning");
    expect(badge(el).textContent.trim()).to.equal("1");
    const undo = el.shadowRoot.querySelector(".undo");
    expect(undo.textContent).to.contain("Hidden for a week");
    undo.querySelector("button").click();
    await el.updateComplete;
    expect(rows(el).length).to.equal(2);
  });

  it("dismisses with Delete on a row", async () => {
    const el = await bell([FIX, REVIEW]);
    rows(el)[0].dispatchEvent(
      new KeyboardEvent("keydown", { key: "Delete", bubbles: true }),
    );
    await el.updateComplete;
    expect(rows(el).map((r) => r.dataset.id)).to.deep.equal([REVIEW.id]);
  });

  it("dismisses on a long sideways swipe, not a short one", async () => {
    const el = await bell([FIX]);
    el.isOpen = true;
    await el.updateComplete;
    const row = rows(el)[0];
    await waitUntil(
      () => row.getBoundingClientRect().width > 100,
      "the open menu lays the row out",
    );
    const swipe = async (dx) => {
      const opts = {
        pointerType: "touch",
        pointerId: 1,
        clientY: 10,
        bubbles: true,
      };
      row.dispatchEvent(
        new PointerEvent("pointerdown", { ...opts, clientX: 0 }),
      );
      row.dispatchEvent(
        new PointerEvent("pointermove", { ...opts, clientX: dx / 2 }),
      );
      row.dispatchEvent(
        new PointerEvent("pointermove", { ...opts, clientX: dx }),
      );
      row.dispatchEvent(
        new PointerEvent("pointerup", { ...opts, clientX: dx }),
      );
      await el.updateComplete;
    };
    await swipe(20);
    expect(rows(el).length).to.equal(1);
    await swipe(row.getBoundingClientRect().width * 0.6);
    expect(rows(el).length).to.equal(0);
  });

  it("shows the clear state when nothing counts and sites are checked", async () => {
    const el = await bell([TIP]);
    el.sites = [site("one", { pageCheck: { state: "clear" } })];
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".attention-count")).to.equal(null);
    expect(el.shadowRoot.querySelector(".attention-status")).to.not.equal(null);
    expect(el.summary()).to.equal("All your sites are clear");
  });

  it("shows nothing until there is something to say", async () => {
    const el = await bell([]);
    expect(el.shadowRoot.querySelector(".attention-count")).to.equal(null);
    expect(el.shadowRoot.querySelector(".attention-status")).to.equal(null);
    expect(el.summary()).to.equal("Nothing needs your attention");
  });

  it("toasts a flagged item once, and closing the toast dismisses it", async () => {
    const toasts = [];
    const onToast = (e) => toasts.push(e.detail);
    globalThis.addEventListener("haxcms-toast-show", onToast);
    const job = item("jobs/pdf", {
      kind: "job",
      title: "Your site PDF is ready",
      toast: true,
      dismiss: "forever",
      action: { type: "link", href: "/sites/a/" },
    });
    try {
      const el = await bell([job]);
      await waitUntil(() => toasts.length === 1, "the toast shows");
      expect(toasts[0].text).to.equal("Your site PDF is ready");
      expect(toasts[0].duration).to.equal(0);
      expect(toasts[0].slot.textContent).to.equal("Open");
      // a refresh doesn't toast it again
      await el.refresh();
      await el.updateComplete;
      expect(toasts.length).to.equal(1);
      // the toast closes: the notification goes with it
      globalThis.dispatchEvent(
        new CustomEvent(toasts[0].eventCallback, { detail: true }),
      );
      await el.updateComplete;
      expect(notify.isDismissed(job, "")).to.equal(true);
      expect(rows(el).length).to.equal(0);
    } finally {
      globalThis.removeEventListener("haxcms-toast-show", onToast);
    }
  });

  it("shows no toast over the open panel, now or later (haxtheweb/issues#3559 S107)", async () => {
    const toasts = [];
    const onToast = (e) => toasts.push(e.detail);
    globalThis.addEventListener("haxcms-toast-show", onToast);
    try {
      const el = await bell([]);
      el.isOpen = true;
      served = [item("jobs/zip-open", { kind: "job", toast: true })];
      await el.refresh();
      await el.updateComplete;
      expect(rows(el).length).to.equal(1);
      el.isOpen = false;
      await el.refresh();
      await el.updateComplete;
      expect(toasts.length).to.equal(0);
    } finally {
      globalThis.removeEventListener("haxcms-toast-show", onToast);
    }
  });

  // long-running jobs (haxtheweb/issues#3460)
  it("a running job shows its progress along its row, unknown progress as the browser's busy bar", async () => {
    const running = item("core.jobs/job-a", {
      kind: "job",
      title: "Downloading a site",
      dismiss: "never",
      counts: false,
      job: { state: "working", step: "Zipping the site", progress: 0.5 },
    });
    const unknown = item("core.jobs/job-b", {
      kind: "job",
      title: "Downloading a site",
      dismiss: "never",
      counts: false,
      job: { state: "working", step: "Getting the site ready" },
    });
    const el = await bell([running, unknown]);
    const bars = [...el.shadowRoot.querySelectorAll(".job-progress")];
    expect(bars.length).to.equal(2);
    expect(bars[0].getAttribute("value")).to.equal("0.5");
    expect(bars[0].getAttribute("aria-label")).to.equal(
      "Downloading a site: progress",
    );
    expect(bars[1].hasAttribute("value")).to.equal(false);
  });

  it("asks the backend again when told a job moved", async () => {
    const el = await bell([]);
    served = [
      item("core.jobs/job-c", {
        kind: "job",
        title: "Downloading a site",
        dismiss: "never",
        counts: false,
        job: { state: "working" },
      }),
    ];
    globalThis.dispatchEvent(
      new CustomEvent(notify.NOTIFICATIONS_REFRESH_EVENT),
    );
    await waitUntil(() => rows(el).length === 1, "the job shows");
  });
});

describe("bell says what it lists (haxtheweb/issues#3542 C7, C8)", () => {
  beforeEach(forget);
  const summaryText = (el) => {
    const s = el.shadowRoot.querySelector(".summary");
    return s ? s.textContent.trim() : "";
  };

  it("a hidden site item is not called clear, and the panel heads its own list", async () => {
    const el = await bell([FIX, WELCOME]);
    el.sites = [site("a", { pageCheck: { state: "fix" } })];
    await el.updateComplete;
    el._dismiss(FIX);
    await el.updateComplete;
    // the badge still counts What's New
    expect(el.summary()).to.equal("1 notification");
    // the panel's heading says what the badge's 1 is: news, not a task
    // (haxtheweb/issues#3546)
    expect(summaryText(el)).to.equal(
      "Nothing needs your attention. New in What's new: 1",
    );
    expect(el.overall).to.equal("");
  });

  it("with nothing counted and an item hidden, it does not say all clear", async () => {
    const el = await bell([FIX, TIP]);
    el.sites = [site("a", { pageCheck: { state: "clear" } })];
    el._dismiss(FIX);
    await el.updateComplete;
    expect(el.summary()).to.equal("Nothing needs your attention (1 hidden)");
    expect(el.shadowRoot.querySelector(".attention-status")).to.equal(null);
  });

  it("tells same-titled sites apart by their folder name", async () => {
    const one = item("core.page-check/site.id-1", {
      title: "Online course",
      action: { type: "link", href: "/sites/online-course/" },
    });
    const two = item("core.page-check/site.id-2", {
      title: "Online course",
      action: { type: "link", href: "/sites/online-course-27/" },
    });
    const el = await bell([one, two]);
    el.sites = [
      { id: "id-1", title: "Online course", metadata: { site: {} } },
      {
        id: "id-2",
        title: "Online course",
        metadata: { site: { name: "online-course-27" } },
      },
    ];
    await el.updateComplete;
    const labels = rows(el).map((r) =>
      r.querySelector("app-hax-user-menu-button").getAttribute("label"),
    );
    expect(labels).to.deep.equal([
      "Online course (online-course)",
      "Online course (online-course-27)",
    ]);
  });

  it("What's New read to the end marks its welcome read", async () => {
    const el = await bell([WELCOME, TIP]);
    expect(el.visible.includes(WELCOME)).to.equal(true);
    globalThis.dispatchEvent(new CustomEvent(notify.WHATS_NEW_READ_EVENT));
    await waitUntil(() => !el.visible.includes(WELCOME), "welcome read");
    // read is done, not hidden
    expect(el.hiddenCount()).to.equal(0);
  });

  it("running an item puts focus on the bell first", async () => {
    const el = await bell([REVIEW]);
    el._run({ ...REVIEW, action: null });
    expect(el.shadowRoot.activeElement).to.equal(
      el.shadowRoot.querySelector("#attentionbutton"),
    );
  });

  it("Escape closes the open bell panel and returns to the bell", async () => {
    const el = await bell([REVIEW]);
    el.shadowRoot.querySelector("#attentionbutton").click();
    await el.updateComplete;
    expect(el.isOpen).to.equal(true);
    const menu = el.shadowRoot.querySelector("app-hax-user-menu");
    await waitUntil(() => menu.isOpen, "menu open");
    globalThis.document.body.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    await waitUntil(() => !el.isOpen, "bell closed");
  });
});
