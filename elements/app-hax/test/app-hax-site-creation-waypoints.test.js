import { fixture, expect, html, waitUntil } from "@open-wc/testing";

globalThis.appSettings = {};

const { store } = await import("../lib/v2/AppHaxStore.js");
await import("../lib/v2/app-hax-site-creation-modal.js");
const { AppHaxBackendAPI } = await import("../lib/v2/AppHaxBackendAPI.js");
const { normalizeWaypoints, waypointCreateKind, waypointKey, displayAddress } =
  await import("../lib/v2/app-hax-waypoints.js");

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
  return {
    calls,
    supportsCall: (call) =>
      options.supported === false
        ? false
        : ["getSiteWaypoints", "startWaypointJob", "getWaypointJob"].indexOf(
            call,
          ) !== -1,
    makeCall: async (call, data) => {
      calls.push({ call, data: JSON.parse(JSON.stringify(data || {})) });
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
    await new Promise((r) => setTimeout(r, 0));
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
    el._startWaypointJobs(CREATED);
    el.closeModal();
    await new Promise((r) => setTimeout(r, 80));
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
