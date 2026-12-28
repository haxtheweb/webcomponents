import { fixture, expect, html, waitUntil } from "@open-wc/testing";

globalThis.appSettings = {};

const { store } = await import("../lib/v2/AppHaxStore.js");
await import("../lib/v2/app-hax-site-creation-modal.js");
const { AppHaxBackendAPI } = await import("../lib/v2/AppHaxBackendAPI.js");
const {
  normalizeWaypoints,
  waypointCreateKind,
  waypointKey,
  displayAddress,
  publishingOf,
  publishingUpdate,
  jobReport,
  isDateTime,
  isWaypointName,
  siteTokenOf,
  WAYPOINT_MAX,
} = await import("../lib/v2/app-hax-waypoints.js");

const caps = (...names) => {
  const out = {};
  ["authenticate", "beam", "broadcast", "preview", "privateBroadcast"].forEach(
    (n) => {
      out[n] = { available: names.indexOf(n) !== -1 };
    },
  );
  return out;
};

// what a HAXiam endpoint would send for a site made from a Kit
const WAYPOINTS = [
  {
    id: "stage",
    name: "Stage",
    supplier: "sites.example.edu",
    icon: "icons:visibility",
    destination: "Campus stage",
    access: "stage",
    capabilities: caps("preview"),
    mode: "locked",
    setBy: "install",
  },
  {
    id: "archive",
    name: "Archive",
    supplier: "sites.example.edu",
    icon: "icons:backup",
    destination: "Campus GitLab",
    access: "store",
    capabilities: caps("beam"),
    mode: "locked",
    setBy: "install",
  },
  {
    id: "oer",
    name: "OER - Public",
    supplier: "sites.example.edu",
    icon: "social:public",
    destination: "oer.example.edu",
    access: "oer",
    capabilities: caps("broadcast", "preview"),
    mode: "optional",
    setBy: "install",
  },
  {
    id: "course",
    name: "Course",
    supplier: "sites.example.edu",
    icon: "icons:lock",
    destination: "courses.example.edu",
    access: "course",
    capabilities: caps("broadcast", "privateBroadcast"),
    mode: "optional",
    setBy: "kit",
  },
];

/**
 * A stand-in AppHaxAPI that offers Waypoints. Every job finishes on its
 * first look; `fail` names Waypoints whose next job fails.
 */
function waypointApi(options = {}) {
  const calls = [];
  const fail = new Set(options.fail || []);
  const jobs = {};
  const offered = ["getSiteWaypoints", "startWaypointJob", "getWaypointJob"];
  if (options.publishing !== undefined) {
    offered.push("getSitePublishing", "saveSitePublishing");
  }
  return {
    calls,
    supportsCall: (call) =>
      options.supported === false ? false : offered.indexOf(call) !== -1,
    makeCall: async (call, data) => {
      calls.push({ call, data: JSON.parse(JSON.stringify(data || {})) });
      if (call === "getSitePublishing") {
        return options.publishing;
      }
      if (call === "saveSitePublishing") {
        return options.putAnswer || { status: 200, data: { ...data.body } };
      }
      if (call === "getSiteWaypoints") {
        if (options.wait) {
          await options.wait;
        }
        return {
          status: 200,
          data: { waypoints: options.waypoints || WAYPOINTS },
        };
      }
      if (call === "startWaypointJob") {
        const id = `${data.waypoint}-${data.kind}`.replace(
          /[^A-Za-z0-9_-]/g,
          "-",
        );
        jobs[id] = { ...data, failNow: fail.has(data.waypoint) };
        fail.delete(data.waypoint);
        return {
          status: 202,
          data: { job: { id, kind: data.kind, state: "queued", progress: [] } },
        };
      }
      if (call === "getWaypointJob") {
        const j = jobs[data.jobId];
        if (j.failNow) {
          return {
            status: 200,
            data: {
              job: {
                id: data.jobId,
                kind: j.kind,
                state: "failed",
                result: null,
                error: "Your account already has 2 sites",
              },
            },
          };
        }
        const urls = {
          preview: "https://ist-256.preview.example.edu/?k=4f9a1c7e2b",
          broadcast: "https://oer.example.edu/ist-256/",
        };
        return {
          status: 200,
          data: {
            job: {
              id: data.jobId,
              kind: j.kind,
              state: "done",
              result: {
                site: "ist-256",
                live: j.kind === "broadcast",
                ...(options.badUrl
                  ? { url: "javascript:alert(1)" }
                  : urls[j.kind]
                    ? { url: urls[j.kind] }
                    : {}),
              },
              error: null,
            },
          },
        };
      }
      return {};
    },
  };
}

async function openWith(api, extra = {}) {
  store.AppHaxAPI = api;
  const el = await fixture(
    html`<app-hax-site-creation-modal></app-hax-site-creation-modal>`,
  );
  el._waypointPollMs = 0;
  el.title = "Online Course";
  el.siteName = "IST 256";
  el.skeletonMachineName = "online-course";
  Object.assign(el, extra);
  el.openModal();
  await el.updateComplete;
  return el;
}

const CREATED = {
  id: "site-1",
  slug: "/sites/ist-256/",
  metadata: { site: { name: "ist-256" } },
};

describe("Waypoints: what the backend sends", () => {
  it("keeps only Waypoints the dialog can show, once each, in order", () => {
    const list = normalizeWaypoints([
      ...WAYPOINTS,
      WAYPOINTS[0],
      { id: "x", name: "No mode", supplier: "s", capabilities: caps("beam") },
      {
        id: "y",
        name: "Nothing to do",
        supplier: "s",
        mode: "optional",
        capabilities: caps(),
      },
      {
        id: "../z",
        name: "Bad id",
        supplier: "s",
        mode: "locked",
        capabilities: caps("beam"),
      },
      null,
      "nope",
    ]);
    expect(list.map((w) => w.key)).to.deep.equal([
      "sites.example.edu#stage",
      "sites.example.edu#archive",
      "sites.example.edu#oer",
      "sites.example.edu#course",
    ]);
  });

  it("starts a Kit's optional Waypoints ticked and the install's unticked", () => {
    const list = normalizeWaypoints(WAYPOINTS);
    const ticked = list.filter((w) => w.ticked).map((w) => w.id);
    expect(ticked).to.deep.equal(["course"]);
  });

  it("drops an access label the spec doesn't have", () => {
    const [w] = normalizeWaypoints([{ ...WAYPOINTS[2], access: "everyone" }]);
    expect(w.access).to.equal("");
    expect(w.icon).to.equal("social:public");
  });

  it("never launches at create: a Waypoint that broadcasts only reserves or previews", () => {
    const kinds = normalizeWaypoints(WAYPOINTS).map(waypointCreateKind);
    expect(kinds).to.deep.equal(["preview", "beam", "preview", "reserve"]);
    expect(kinds).to.not.include("broadcast");
  });

  it("names a Waypoint <supplier>#<id>", () => {
    expect(waypointKey(WAYPOINTS[1])).to.equal("sites.example.edu#archive");
  });

  it("shows an address without its scheme, key or trailing slash", () => {
    expect(
      displayAddress("https://ist-256.preview.example.edu/a/?k=4f9a1c7e2b"),
    ).to.equal("ist-256.preview.example.edu/a");
    expect(displayAddress("")).to.equal("");
  });
});

describe("Waypoints: the backend calls", () => {
  it("only offers them when the backend says it has Waypoints", () => {
    const api = new AppHaxBackendAPI();
    api.appSettings = {};
    expect(api.supportsCall("getSiteWaypoints")).to.equal(false);
    expect(api.supportsCall("startWaypointJob")).to.equal(false);
    expect(api.supportsCall("getWaypointJob")).to.equal(false);
    api.appSettings = { waypoints: true };
    expect(api.supportsCall("getSiteWaypoints")).to.equal(true);
    expect(api.supportsCall("startWaypointJob")).to.equal(true);
    expect(api.supportsCall("getWaypointJob")).to.equal(true);
  });
});

describe("Waypoints: where it goes, in the naming step", () => {
  let saved;
  beforeEach(() => {
    saved = store.AppHaxAPI;
  });
  afterEach(() => {
    store.AppHaxAPI = saved;
    document.body.style.overflow = "";
  });

  it("is hidden when the backend has no Waypoints", async () => {
    const el = await openWith(waypointApi({ supported: false }));
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("fieldset.wp-goes")).to.equal(null);
    el.closeModal();
  });

  it("is hidden when the backend answers with none", async () => {
    const api = waypointApi({ waypoints: [] });
    const el = await openWith(api);
    await waitUntil(() => api.calls.length === 1);
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("fieldset.wp-goes")).to.equal(null);
    el.closeModal();
  });

  it("asks for the Kit's Waypoints and sits after Site Name", async () => {
    const api = waypointApi();
    const el = await openWith(api);
    await waitUntil(() => el.waypoints.length === 4);
    await el.updateComplete;
    expect(api.calls[0]).to.deep.equal({
      call: "getSiteWaypoints",
      data: { kit: "online-course" },
    });
    const fieldset = el.shadowRoot.querySelector("fieldset.wp-goes");
    expect(fieldset.querySelector("legend").textContent.trim()).to.equal(
      "Where it goes",
    );
    // right after the site name
    const name = el.shadowRoot
      .querySelector("#siteName")
      .closest(".form-group");
    expect(name.nextElementSibling).to.equal(fieldset);
    el.closeModal();
  });

  it("shows locked Waypoints as chips with no control, and where they go", async () => {
    const el = await openWith(waypointApi());
    await waitUntil(() => el.waypoints.length === 4);
    await el.updateComplete;
    const locked = [...el.shadowRoot.querySelectorAll(".wp-locked")];
    expect(locked.map((c) => c.dataset.waypoint)).to.deep.equal([
      "sites.example.edu#stage",
      "sites.example.edu#archive",
    ]);
    locked.forEach((c) => {
      expect(c.querySelector("simple-fields-field, button, input")).to.equal(
        null,
      );
      expect(c.querySelector("simple-icon-lite.wp-lock")).to.exist;
    });
    expect(locked[0].querySelector(".wp-where").textContent).to.contain(
      "Campus stage · Only you",
    );
    // a store-only Waypoint says where, not who
    expect(locked[1].querySelector(".wp-where").textContent.trim()).to.match(
      /Campus GitLab$/,
    );
    el.closeModal();
  });

  it("shows optional Waypoints as checkboxes, a Kit's default ticked", async () => {
    const el = await openWith(waypointApi());
    await waitUntil(() => el.waypoints.length === 4);
    await el.updateComplete;
    const picks = [...el.shadowRoot.querySelectorAll(".wp-pick")];
    expect(picks).to.have.length(2);
    const fields = picks.map((p) => p.querySelector("simple-fields-field"));
    fields.forEach((f) => expect(f.type).to.equal("checkbox"));
    expect(fields.map((f) => f.label)).to.deep.equal([
      "OER - Public",
      "Course",
    ]);
    expect(fields.map((f) => f.value)).to.deep.equal([false, true]);
    expect(picks[1].classList.contains("on")).to.equal(true);
    expect(picks[1].querySelector(".wp-where").textContent).to.contain(
      "Set by this Kit",
    );
    expect(el.shadowRoot.querySelector(".wp-hint").textContent).to.equal(
      "Change these any time in Site settings.",
    );
    // ticking one adds it; the checkbox's own value is the state
    fields[0].dispatchEvent(
      new CustomEvent("value-changed", { detail: { value: true } }),
    );
    await el.updateComplete;
    expect(el.waypointPicks).to.deep.equal([
      "sites.example.edu#course",
      "sites.example.edu#oer",
    ]);
    fields[1].dispatchEvent(
      new CustomEvent("value-changed", { detail: { value: false } }),
    );
    expect(el.waypointPicks).to.deep.equal(["sites.example.edu#oer"]);
    el.closeModal();
  });

  it("uses no ul/li for chip rows", async () => {
    const el = await openWith(waypointApi());
    await waitUntil(() => el.waypoints.length === 4);
    await el.updateComplete;
    const rows = [...el.shadowRoot.querySelectorAll(".wp-items")];
    expect(rows).to.have.length(2);
    rows.forEach((r) => {
      expect(r.localName).to.equal("div");
      expect(r.getAttribute("role")).to.equal("list");
      [...r.children].forEach((c) =>
        expect(c.getAttribute("role")).to.equal("listitem"),
      );
    });
    expect(
      el.shadowRoot.querySelector("fieldset.wp-goes ul, fieldset.wp-goes li"),
    ).to.equal(null);
    el.closeModal();
  });

  it("passes the a11y audit with Waypoints shown", async () => {
    const el = await openWith(waypointApi());
    await waitUntil(() => el.waypoints.length === 4);
    await el.updateComplete;
    await expect(el).shadowDom.to.be.accessible();
    el.closeModal();
  });

  it("drops an answer that comes after the dialog closed", async () => {
    let release;
    const wait = new Promise((r) => {
      release = r;
    });
    const api = waypointApi({ wait });
    const el = await openWith(api);
    el.closeModal();
    release();
    await el._waypointsLoaded;
    await el.updateComplete;
    expect(el.waypoints).to.deep.equal([]);
  });
});

describe("Blocks used chips", () => {
  it("are a role=list row, not ul/li", async () => {
    store.AppHaxAPI = waypointApi({ supported: false });
    const el = await fixture(
      html`<app-hax-site-creation-modal></app-hax-site-creation-modal>`,
    );
    el.blockNames = {
      "simple-cta": "Simple Cta",
      "media-image": "Media Image",
    };
    el.skeletonData = {
      build: {
        items: [
          { title: "Home", content: "<simple-cta></simple-cta>" },
          { title: "Two", content: "<media-image></media-image>" },
        ],
      },
    };
    el.open = true;
    await el.updateComplete;
    const tags = el.shadowRoot.querySelector("dl.facts .tags");
    expect(tags.localName).to.equal("div");
    expect(tags.getAttribute("role")).to.equal("list");
    const chips = [...tags.querySelectorAll(".tag")];
    expect(chips.map((c) => c.textContent.trim())).to.deep.equal([
      "Media Image",
      "Simple Cta",
    ]);
    chips.forEach((c) => {
      expect(c.getAttribute("role")).to.equal("listitem");
      // each chip as wide as its words, not the whole row
      expect(c.getBoundingClientRect().width).to.be.below(
        tags.getBoundingClientRect().width,
      );
    });
  });
});

describe("Waypoints: after the site is made", () => {
  let saved;
  beforeEach(() => {
    saved = store.AppHaxAPI;
  });
  afterEach(() => {
    store.AppHaxAPI = saved;
    document.body.style.overflow = "";
  });

  async function created(api) {
    const el = await openWith(api);
    await waitUntil(() => el.waypoints.length === 4);
    el.siteUrl = CREATED.slug;
    el.currentStep = 3;
    el._startWaypointJobs(CREATED);
    await el.updateComplete;
    return el;
  }

  const row = (el, key) =>
    el.shadowRoot.querySelector(`dd[data-waypoint="${key}"]`);

  it("starts a job for each locked Waypoint and each ticked one, never a launch", async () => {
    const api = waypointApi();
    const el = await created(api);
    const starts = api.calls.filter((c) => c.call === "startWaypointJob");
    expect(starts.map((c) => [c.data.waypoint, c.data.kind])).to.deep.equal([
      ["sites.example.edu#stage", "preview"],
      ["sites.example.edu#archive", "beam"],
      ["sites.example.edu#course", "reserve"],
    ]);
    starts.forEach((c) =>
      expect(c.data.site).to.deep.equal({ id: "site-1", name: "ist-256" }),
    );
    el.closeModal();
  });

  it("shows Setting up while a job runs", async () => {
    const api = waypointApi();
    const el = await openWith(api);
    await waitUntil(() => el.waypoints.length === 4);
    el._waypointPollMs = 60000;
    el.siteUrl = CREATED.slug;
    el.currentStep = 3;
    el._startWaypointJobs(CREATED);
    await el.updateComplete;
    const dd = row(el, "sites.example.edu#archive");
    expect(dd.textContent).to.contain("Setting up…");
    expect(dd.querySelector(".wp-spin")).to.exist;
    el.closeModal();
  });

  it("hands back the editing address, then each Waypoint's result", async () => {
    const api = waypointApi();
    const el = await created(api);
    await waitUntil(
      () => Object.values(el.waypointJobs).every((j) => j.state === "done"),
      "jobs never finished",
    );
    await el.updateComplete;
    const dl = el.shadowRoot.querySelector("dl.wp-results");
    expect(dl.getAttribute("aria-live")).to.equal("polite");
    const edit = dl.querySelector("dd a");
    expect(edit.textContent).to.equal(`${location.host}/sites/ist-256`);
    expect(edit.getAttribute("href")).to.equal(
      `${location.origin}/sites/ist-256/`,
    );
    // store-only: says where the copy went
    expect(row(el, "sites.example.edu#archive").textContent).to.contain(
      "Backed up to Campus GitLab",
    );
    // preview-only: its preview link, no Launch
    const stage = row(el, "sites.example.edu#stage");
    expect(stage.querySelector("a").textContent).to.equal(
      "ist-256.preview.example.edu",
    );
    expect(stage.querySelector("button")).to.equal(null);
    // can launch: reserved, ready for a person to launch
    const course = row(el, "sites.example.edu#course");
    expect(course.textContent).to.contain("Ready to launch");
    const launch = course.querySelector("button");
    expect(launch.textContent.trim()).to.equal("Launch");
    expect(launch.getAttribute("aria-label")).to.equal("Launch Course");
    // the unticked one has no row
    expect(row(el, "sites.example.edu#oer")).to.equal(null);
    el.closeModal();
  });

  it("launches only when a person presses Launch", async () => {
    const api = waypointApi();
    const el = await created(api);
    await waitUntil(() =>
      Object.values(el.waypointJobs).every((j) => j.state === "done"),
    );
    await el.updateComplete;
    expect(
      api.calls.filter(
        (c) => c.call === "startWaypointJob" && c.data.kind === "broadcast",
      ),
    ).to.have.length(0);
    row(el, "sites.example.edu#course").querySelector("button").click();
    await waitUntil(
      () =>
        el.waypointJobs["sites.example.edu#course"].kind === "broadcast" &&
        el.waypointJobs["sites.example.edu#course"].state === "done",
    );
    await el.updateComplete;
    const link = row(el, "sites.example.edu#course").querySelector("a");
    expect(link.getAttribute("href")).to.equal(
      "https://oer.example.edu/ist-256/",
    );
    expect(link.textContent).to.equal("oer.example.edu/ist-256");
    el.closeModal();
  });

  it("shows a failed job's error and tries again", async () => {
    const api = waypointApi({ fail: ["sites.example.edu#archive"] });
    const el = await created(api);
    await waitUntil(
      () => el.waypointJobs["sites.example.edu#archive"].state === "failed",
    );
    await el.updateComplete;
    const dd = row(el, "sites.example.edu#archive");
    expect(dd.textContent).to.contain("Your account already has 2 sites");
    const retry = dd.querySelector("button");
    expect(retry.textContent.trim()).to.equal("Try again");
    expect(retry.getAttribute("aria-label")).to.equal("Try Archive again");
    retry.click();
    await waitUntil(
      () => el.waypointJobs["sites.example.edu#archive"].state === "done",
    );
    const beams = api.calls.filter(
      (c) =>
        c.call === "startWaypointJob" &&
        c.data.waypoint === "sites.example.edu#archive",
    );
    expect(beams.map((c) => c.data.kind)).to.deep.equal(["beam", "beam"]);
    el.closeModal();
  });

  it("never links an address that isn't http(s)", async () => {
    const el = await created(waypointApi({ badUrl: true }));
    await waitUntil(() =>
      Object.values(el.waypointJobs).every((j) => j.state === "done"),
    );
    await el.updateComplete;
    const links = [...el.shadowRoot.querySelectorAll("dl.wp-results a")];
    // only the editing address
    expect(links).to.have.length(1);
    el.closeModal();
  });

  it("stops following jobs once the dialog closes", async () => {
    const api = waypointApi();
    const el = await openWith(api);
    await waitUntil(() => el.waypoints.length === 4);
    el._waypointPollMs = 20;
    el.currentStep = 3;
    const done = el._startWaypointJobs(CREATED);
    el.closeModal();
    await done;
    expect(api.calls.filter((c) => c.call === "getWaypointJob")).to.have.length(
      0,
    );
    expect(el.waypointJobs).to.deep.equal({});
  });

  it("starts nothing and changes nothing when there are no Waypoints", async () => {
    const api = waypointApi({ supported: false });
    const el = await openWith(api);
    el.siteUrl = CREATED.slug;
    el.currentStep = 3;
    el._startWaypointJobs(CREATED);
    await el.updateComplete;
    expect(api.calls).to.have.length(0);
    expect(el.shadowRoot.querySelector("dl.wp-results")).to.equal(null);
    el.closeModal();
  });

  it("passes the a11y audit on the success step", async () => {
    const el = await created(
      waypointApi({ fail: ["sites.example.edu#archive"] }),
    );
    await waitUntil(() =>
      Object.values(el.waypointJobs).every((j) => j.state !== "working"),
    );
    await el.updateComplete;
    await expect(el).shadowDom.to.be.accessible();
    el.closeModal();
  });
});

// a site whose install locked Stage and Archive (written install-side)
const STORED = {
  status: 200,
  data: {
    waypoints: [
      {
        waypoint: "sites.example.edu#stage",
        mode: "locked",
        setBy: "install",
        on: true,
        status: null,
        address: null,
        job: null,
        updated: null,
      },
      {
        waypoint: "sites.example.edu#archive",
        mode: "locked",
        setBy: "install",
        on: true,
        status: null,
        address: null,
        job: null,
        updated: null,
      },
    ],
    canonical: null,
  },
};

const row = (waypoint, extra = {}) => ({
  waypoint,
  mode: "optional",
  setBy: "site",
  on: true,
  status: null,
  address: null,
  job: null,
  updated: null,
  ...extra,
});

describe("Waypoints: publishing settings, what the site sends", () => {
  it("keeps a well-formed answer as it is", () => {
    expect(publishingOf(STORED)).to.deep.equal(STORED.data);
  });

  it("refuses an answer that breaks any rule, so nothing is saved", () => {
    const bad = [
      null,
      { status: 404, data: null },
      { status: 200, data: { waypoints: "nope" } },
      { status: 200, data: { waypoints: [row("no-hash")] } },
      { status: 200, data: { waypoints: [row("a#b"), row("a#b")] } },
      { status: 200, data: { waypoints: [row("a#b", { mode: "pinned" })] } },
      { status: 200, data: { waypoints: [row("a#b", { setBy: "anyone" })] } },
      { status: 200, data: { waypoints: [row("a#b", { on: "yes" })] } },
      {
        status: 200,
        data: { waypoints: [row("a#b", { mode: "locked", on: false })] },
      },
      {
        status: 200,
        data: { waypoints: [row("a#b", { mode: "locked", setBy: "site" })] },
      },
      { status: 200, data: { waypoints: [row("a#b", { status: "done" })] } },
      {
        status: 200,
        data: { waypoints: [row("a#b", { address: "javascript:alert(1)" })] },
      },
      {
        status: 200,
        data: {
          waypoints: [row("a#b", { address: "https://u:p@example.edu/" })],
        },
      },
      { status: 200, data: { waypoints: [row("a#b")], canonical: "c#d" } },
      {
        status: 200,
        data: { waypoints: [row("a#b", { on: false })], canonical: "a#b" },
      },
      {
        status: 200,
        data: {
          waypoints: Array.from({ length: WAYPOINT_MAX + 1 }, (_, i) =>
            row(`s#w${i}`),
          ),
        },
      },
    ];
    bad.forEach((answer) => expect(publishingOf(answer)).to.equal(null));
  });
});

describe("Waypoints: publishing settings, what a job reports", () => {
  const done = (result = {}) => ({
    id: "j1",
    state: "done",
    result,
    finished: "2026-12-19T15:00:00Z",
  });

  it("maps each job kind to waypoint-schema's site status", () => {
    expect(jobReport("reserve", done()).status).to.equal("reserved");
    expect(jobReport("beam", done()).status).to.equal("stored");
    expect(
      jobReport("broadcast", done({ url: "https://oer.example.edu/a/" })),
    ).to.deep.equal({
      status: "live",
      address: "https://oer.example.edu/a/",
      job: "j1",
      updated: "2026-12-19T15:00:00Z",
    });
    expect(jobReport("broadcast", done({ live: false })).status).to.equal(
      "private",
    );
    expect(jobReport("take-down", done()).status).to.equal("taken-down");
  });

  it("keeps no preview address and no status for a preview", () => {
    const r = jobReport("preview", done({ url: "https://p.example.edu/?k=1" }));
    expect(r.status).to.equal(null);
    expect(r.address).to.equal(null);
  });

  it("records only the job id for a job that didn't finish", () => {
    const r = jobReport("beam", { id: "j2", state: "failed", error: "no" });
    expect(r.status).to.equal(null);
    expect(r.job).to.equal("j2");
  });

  it("drops a job id or address waypoint-schema doesn't allow", () => {
    expect(jobReport("beam", { id: "../x", state: "done" })).to.equal(null);
    expect(
      jobReport("broadcast", done({ url: "javascript:alert(1)" })).address,
    ).to.equal(null);
  });
});

describe("Waypoints: names and times as waypoint-schema writes them", () => {
  it("names a Waypoint <supplier machineName>#<id>, as the schema allows", () => {
    [
      "sites.example.edu#course",
      "a#b",
      "waypoint.example.edu#private-1",
      `${"a".repeat(253)}#${"b".repeat(63)}`,
    ].forEach((n) => expect(isWaypointName(n), n).to.equal(true));
    [
      "Sites.example.edu#course", // machineName is lower case
      "sites.example.edu#Course",
      "sites_example.edu#course",
      "sites.example.edu#co_urse",
      "sites.example.edu#co.urse", // no dots in an id
      "-sites.example.edu#course",
      "sites.example.edu.#course",
      "sites.example.edu#-course",
      `${"a".repeat(254)}#b`,
      `a#${"b".repeat(64)}`,
      "sites.example.edu",
      "a#b#c",
      "#b",
      "a#",
    ].forEach((n) => expect(isWaypointName(n), n).to.equal(false));
  });

  it("keeps a backend Waypoint only with a schema machineName and id", () => {
    const one = (supplier, id) =>
      normalizeWaypoints([{ ...WAYPOINTS[0], supplier, id }]).map((w) => w.key);
    expect(one("sites.example.edu", "stage")).to.deep.equal([
      "sites.example.edu#stage",
    ]);
    expect(one(`${"s".repeat(100)}.edu`, "stage")).to.have.length(1);
    expect(one("Sites.example.edu", "stage")).to.deep.equal([]);
    expect(one("sites.example.edu", "B_1")).to.deep.equal([]);
  });

  it("takes only an RFC 3339 date-time with real values", () => {
    [
      "2026-12-19T15:00:00Z",
      "2026-12-19T15:00:00.123456Z",
      "2026-12-19T15:00:00-05:00",
      "2028-02-29T00:00:00+14:00",
    ].forEach((v) => expect(isDateTime(v), v).to.equal(true));
    [
      "2026",
      "2026-12-19",
      "Dec 19, 2026",
      "2026-12-19 15:00:00Z",
      "2026-12-19t15:00:00z", // the site API takes only T and Z
      "2026-12-19T15:00:00",
      "2026-13-01T00:00:00Z",
      "2026-00-01T00:00:00Z",
      "2026-02-29T00:00:00Z",
      "2026-04-31T00:00:00Z",
      "2026-12-19T24:00:00Z",
      "2026-12-19T15:60:00Z",
      "2026-12-19T15:00:61Z",
      "2026-12-19T15:00:00+24:00",
      "2026-12-19T15:00:00+05:60",
      "2026-12-19T15:00:00.Z",
      ` 2026-12-19T15:00:00Z`,
      "１２０２６-12-19T15:00:00Z",
      null,
      1766156400000,
    ].forEach((v) => expect(isDateTime(v), String(v)).to.equal(false));
  });

  it("reports the time now when a job's finish time isn't a date-time", () => {
    const before = Date.now();
    ["2026", "Dec 19, 2026", "2026-02-30T00:00:00Z", 5, undefined].forEach(
      (finished) => {
        const r = jobReport("beam", { id: "j1", state: "done", finished });
        expect(isDateTime(r.updated), String(finished)).to.equal(true);
        expect(Date.parse(r.updated)).to.be.at.least(before - 1000);
      },
    );
  });
});

describe("Waypoints: publishing settings, what the dialog saves", () => {
  const ticked = normalizeWaypoints(WAYPOINTS).filter(
    (w) => w.mode === "optional",
  );

  it("keeps locked rows as the install set them and adds the ticked ones", () => {
    const body = publishingUpdate(publishingOf(STORED), ticked, {
      "sites.example.edu#archive": {
        status: "stored",
        address: null,
        job: "j9",
        updated: "2026-12-19T15:00:00Z",
      },
    });
    expect(
      body.waypoints.map((r) => [r.waypoint, r.mode, r.setBy]),
    ).to.deep.equal([
      ["sites.example.edu#stage", "locked", "install"],
      ["sites.example.edu#archive", "locked", "install"],
      ["sites.example.edu#oer", "optional", "install"],
      ["sites.example.edu#course", "optional", "kit"],
    ]);
    expect(body.waypoints[1]).to.include({ status: "stored", job: "j9" });
    expect(body.canonical).to.equal(null);
  });

  it("never adds a locked row the site doesn't have", () => {
    const locked = normalizeWaypoints(WAYPOINTS).filter(
      (w) => w.mode === "locked",
    );
    const body = publishingUpdate(
      { waypoints: [], canonical: null },
      [...locked, ...ticked],
      {},
    );
    expect(body.waypoints.every((r) => r.mode === "optional")).to.equal(true);
  });

  it("has nothing to save when nothing changed", () => {
    expect(publishingUpdate(publishingOf(STORED), [], {})).to.equal(null);
    expect(publishingUpdate(null, ticked, {})).to.equal(null);
  });

  it("stops at 32 Waypoints", () => {
    const full = {
      waypoints: Array.from({ length: WAYPOINT_MAX }, (_, i) => row(`s#w${i}`)),
      canonical: null,
    };
    expect(publishingUpdate(full, ticked, {})).to.equal(null);
  });

  it("takes the site token only from the createSite answer", () => {
    expect(siteTokenOf({ status: 200, siteToken: "abc_123" })).to.equal(
      "abc_123",
    );
    expect(siteTokenOf({ data: { siteToken: "t-1" } })).to.equal("t-1");
    expect(siteTokenOf({ data: { siteToken: "a b" } })).to.equal("");
    expect(siteTokenOf({})).to.equal("");
  });
});

describe("Waypoints: publishing settings after the site is made", () => {
  let saved;
  beforeEach(() => {
    saved = store.AppHaxAPI;
  });
  afterEach(() => {
    store.AppHaxAPI = saved;
    document.body.style.overflow = "";
  });

  async function made(api, token = "site-token-1") {
    const el = await openWith(api);
    await waitUntil(() => el.waypoints.length === 4);
    el.siteUrl = CREATED.slug;
    el.currentStep = 3;
    el._createdSiteToken = token;
    await el._startWaypointJobs(CREATED);
    await el.updateComplete;
    return el;
  }

  it("reads, then saves the ticked Waypoint and every job's result", async () => {
    const api = waypointApi({ publishing: STORED });
    const el = await made(api);
    const calls = api.calls.filter((c) => /Publishing$/.test(c.call));
    expect(calls.map((c) => c.call)).to.deep.equal([
      "getSitePublishing",
      "saveSitePublishing",
    ]);
    calls.forEach((c) => {
      expect(c.data.site).to.equal(CREATED.slug);
      expect(c.data.siteToken).to.equal("site-token-1");
    });
    const body = calls[1].data.body;
    expect(
      body.waypoints.map((r) => [r.waypoint, r.mode, r.status]),
    ).to.deep.equal([
      ["sites.example.edu#stage", "locked", null],
      ["sites.example.edu#archive", "locked", "stored"],
      ["sites.example.edu#course", "optional", "reserved"],
    ]);
    // the unticked optional one isn't saved
    expect(body.waypoints.map((r) => r.waypoint)).to.not.include(
      "sites.example.edu#oer",
    );
    expect(el.waypointWiring).to.equal("saved");
    el.closeModal();
  });

  it("records a launch once a person presses Launch", async () => {
    const api = waypointApi({ publishing: STORED });
    const el = await made(api);
    await el._launchWaypoint(
      el.waypoints.find((w) => w.key === "sites.example.edu#course"),
    );
    const puts = api.calls.filter((c) => c.call === "saveSitePublishing");
    const course = puts[puts.length - 1].data.body.waypoints.find(
      (r) => r.waypoint === "sites.example.edu#course",
    );
    expect(course).to.include({
      status: "live",
      address: "https://oer.example.edu/ist-256/",
    });
    el.closeModal();
  });

  it("takes a 409 waypoint-locked calmly: nothing alarming shows", async () => {
    const api = waypointApi({
      publishing: STORED,
      putAnswer: {
        status: 409,
        data: { message: "locked", reason: "waypoint-locked" },
      },
    });
    const el = await made(api);
    expect(el.waypointWiring).to.equal("locked");
    const dl = el.shadowRoot.querySelector("dl.wp-results");
    expect(dl.textContent).to.not.contain("locked");
    expect(dl.querySelector(".wp-bad")).to.equal(null);
    el.closeModal();
  });

  it("saves nothing without the site's token", async () => {
    const api = waypointApi({ publishing: STORED });
    const el = await made(api, "");
    expect(api.calls.filter((c) => /Publishing$/.test(c.call))).to.have.length(
      0,
    );
    expect(el.waypointWiring).to.equal("skipped");
    el.closeModal();
  });

  it("saves nothing when the site has no publishing endpoint", async () => {
    const api = waypointApi({ publishing: { status: 404, data: null } });
    const el = await made(api);
    expect(api.calls.map((c) => c.call)).to.not.include("saveSitePublishing");
    expect(el.waypointWiring).to.equal("skipped");
    el.closeModal();
  });

  it("saves nothing when the backend doesn't offer it", async () => {
    const api = waypointApi();
    const el = await made(api);
    expect(api.calls.filter((c) => /Publishing$/.test(c.call))).to.have.length(
      0,
    );
    el.closeModal();
  });
});

describe("Waypoints: the site API call", () => {
  let realFetch;
  let sent;
  beforeEach(() => {
    realFetch = globalThis.fetch;
    sent = [];
    globalThis.fetch = async (url, init) => {
      sent.push({ url, init });
      return new Response(
        JSON.stringify({
          status: 200,
          data: { waypoints: [], canonical: null },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  function backend() {
    const api = new AppHaxBackendAPI();
    api.appSettings = {};
    api.jwt = "jwt-1";
    return api;
  }

  it("is always offered: the site token decides", () => {
    const api = backend();
    expect(api.supportsCall("getSitePublishing")).to.equal(true);
    expect(api.supportsCall("saveSitePublishing")).to.equal(true);
  });

  it("sends the site token to the site's own x/api, on this origin", async () => {
    const api = backend();
    const got = await api.makeCall("saveSitePublishing", {
      site: "/sites/ist-256/",
      siteToken: "tok",
      body: { waypoints: [], canonical: null },
    });
    expect(got.status).to.equal(200);
    expect(sent).to.have.length(1);
    expect(sent[0].url).to.equal(
      `${location.origin}/sites/ist-256/x/api/v1/publishing`,
    );
    expect(sent[0].init.method).to.equal("PUT");
    expect(sent[0].init.headers["X-HAXCMS-Site-Token"]).to.equal("tok");
    expect(sent[0].init.headers.Authorization).to.equal("Bearer jwt-1");
    expect(JSON.parse(sent[0].init.body)).to.deep.equal({
      waypoints: [],
      canonical: null,
    });
  });

  it("never sends a token to another origin or without one", async () => {
    const api = backend();
    for (const data of [
      { site: "https://evil.example/sites/a/", siteToken: "tok" },
      { site: "//evil.example/sites/a/", siteToken: "tok" },
      { site: "/sites/a/", siteToken: "" },
      { site: "", siteToken: "tok" },
    ]) {
      const got = await api.makeCall("getSitePublishing", data);
      expect(got.status).to.equal(0);
    }
    expect(sent).to.have.length(0);
  });
});
