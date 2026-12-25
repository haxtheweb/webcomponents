import { fixture, expect, html } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import { LearnerProgress } from "../lib/core/haxcms-learner-progress.js";
import "../lib/ui-components/progress/site-page-progress.js";
import "../lib/ui-components/progress/site-progress-clear.js";
import { UserScaffoldInstance } from "@haxtheweb/user-scaffold/user-scaffold.js";
import {
  MemoryMemoryAdapter,
  MemoryStatementAdapter,
} from "@haxtheweb/user-scaffold/lib/user-scaffold-storage.js";
import {
  activityId,
  buildStatement,
  legacyActivityId,
  pageUrl,
  XAPI_EXTENSIONS,
} from "@haxtheweb/user-action/lib/xapi.js";
import { setAddedXapiVocabulary } from "@haxtheweb/user-action/lib/xapi-tracking.js";
import "@haxtheweb/multiple-choice/multiple-choice.js";

const flush = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const page = (id, order, title, tags = "") => ({
  id,
  title,
  slug: id,
  location: `pages/${id}/index.html`,
  parent: null,
  indent: 0,
  order,
  metadata: { tags },
});
const MANIFEST = {
  id: "lp-site",
  title: "Physics 010",
  metadata: { platform: {}, theme: { variables: {} }, site: { settings: {} } },
  items: [
    page("p1", 0, "Waves 101", "waves"),
    page("p2", 1, "Energy in waves", "waves"),
    page("p3", 2, "Sound", "sound"),
    page("p4", 3, "Light"),
    page("p5", 4, "Review"),
  ],
};

// what a question element sends after a check
function answer(el, objectKey, success, done) {
  el.dispatchEvent(
    new CustomEvent("user-engagement", {
      bubbles: true,
      composed: true,
      detail: {
        activityDisplay: "answered",
        objectName: objectKey,
        resultSuccess: success,
        statement: buildStatement({
          verb: "answered",
          object: {
            id: `${pageUrl()}#${objectKey}`,
            interactionType: "choice",
          },
          result: {
            success,
            completion: done,
            response: success ? "Light" : "Sound",
            extensions: { [XAPI_EXTENSIONS.attempts]: 1 },
          },
          context: {
            extensions: { [XAPI_EXTENSIONS.element]: "multiple-choice" },
          },
        }),
      },
    }),
  );
}

// what the reading tracker reports once the end of a page was seen
function readPage(id) {
  LearnerProgress._reportReading("completed", 1, {
    id,
    url: new URL(id, document.baseURI).href,
    title: id,
    started: Date.now(),
  });
}

async function goTo(id) {
  store.activeId = id;
  await flush();
}

// haxtheweb/issues#3431: without a learner profile (a server render has no
// document.body to create one on), a page reads as not started instead of
// throwing in the menu's progress autorun
describe("LearnerProgress without a profile", () => {
  it("reads a page as not started", () => {
    const profile = LearnerProgress.profile;
    const scaffold = globalThis.UserScaffold;
    LearnerProgress.profile = null;
    globalThis.UserScaffold = { requestAvailability: () => null };
    let page;
    try {
      page = LearnerProgress.pageProgress("any-page");
    } finally {
      LearnerProgress.profile = profile;
      globalThis.UserScaffold = scaffold;
    }
    expect(page.status).to.equal("not-started");
    expect(page.percent).to.equal(0);
    expect(page.items.length).to.equal(1);
  });
});

describe("HAXcms learner progress", () => {
  let saved;
  let host;
  before(() => {
    saved = {
      manifest: store.manifest,
      activeId: store.activeId,
      editMode: store.editMode,
      memory: UserScaffoldInstance._memoryAdapter,
      statements: UserScaffoldInstance._statementAdapter,
    };
  });
  beforeEach(async () => {
    UserScaffoldInstance.setMemoryAdapter(new MemoryMemoryAdapter());
    UserScaffoldInstance.setStatementAdapter(new MemoryStatementAdapter());
    store.editMode = false;
    store.manifest = JSON.parse(JSON.stringify(MANIFEST));
    LearnerProgress.start();
    host = await fixture(html`<div id="content"></div>`);
    await goTo("p1");
  });
  after(() => {
    store.manifest = saved.manifest;
    store.activeId = saved.activeId;
    store.editMode = saved.editMode;
    UserScaffoldInstance.setMemoryAdapter(saved.memory);
    UserScaffoldInstance.setStatementAdapter(saved.statements);
  });

  it("records statements into the learner profile with site context", async () => {
    const q = document.createElement("multiple-choice-standin");
    host.appendChild(q);
    answer(q, "q1", true, true);
    // the follow-up state event of the same check is not a second record
    q.dispatchEvent(
      new CustomEvent("question-element-state", {
        bubbles: true,
        composed: true,
        detail: { correct: true, attempts: 1, maxAttempts: 0 },
      }),
    );
    const site = UserScaffoldInstance.readSite("lp-site");
    const act = site.activities[`${pageUrl()}#q1`];
    expect(act.page).to.equal("p1");
    expect(act.count).to.equal(1);
    expect(act.trackable).to.equal(true);
    expect(act.status).to.equal("correct");
    expect(act.response).to.equal("Light");
    expect(site.pages.p1.visits).to.be.greaterThan(0);
    // the page visit itself went out as an experienced statement
    expect(site.counts.byVerb.experienced).to.be.greaterThan(0);
    const s = LearnerProgress.lastStatement;
    expect(s.actor.account.name).to.equal(site.actor.account.name);
    expect(s.actor.mbox).to.equal(undefined);
    expect(
      Object.values(s.context.contextActivities.grouping[0].definition.name)[0],
    ).to.equal("Physics 010");
    expect(
      Object.values(s.context.contextActivities.parent[0].definition.name)[0],
    ).to.equal("Waves 101");
    // read back for a returning question
    const detail = { activityId: `${pageUrl()}#q1`, record: null };
    globalThis.dispatchEvent(
      new CustomEvent("learner-progress-request", { detail }),
    );
    expect(detail.record.status).to.equal("correct");
  });

  it("keeps choice ids in the record, plain words beside them, and migrates old keys", async () => {
    host.innerHTML = `<multiple-choice resource="#saved-res" question="Faster in air?"><input data-correct="true" value="Light" /><input value="Sound" /></multiple-choice>`;
    const q = host.firstElementChild;
    await flush();
    await q.updateComplete;
    // an earlier version saved this question under its fingerprint key
    const oldId = legacyActivityId(q);
    expect(oldId).to.not.equal(activityId(q));
    UserScaffoldInstance.recordStatement(
      "lp-site",
      buildStatement({
        verb: "answered",
        object: { id: oldId, interactionType: "choice" },
        result: {
          success: false,
          response: "Sound",
          extensions: { [XAPI_EXTENSIONS.attempts]: 1 },
        },
      }),
      { page: "p1", trackable: true },
    );
    // the question asks on load: the old record is found and moved
    globalThis.dispatchEvent(new CustomEvent("learner-progress-ready"));
    await flush();
    const site = UserScaffoldInstance.readSite("lp-site");
    expect(site.activities[oldId]).to.equal(undefined);
    expect(site.activities[activityId(q)].migratedFrom).to.equal(oldId);
    expect(site.pages.p1.activities).to.include(activityId(q));
    expect(site.pages.p1.activities).to.not.include(oldId);
    // a new answer: ids in response, text resolved for the dashboard
    q.resetAnswer();
    await flush();
    q.displayedAnswers.forEach((a) => {
      a.userGuess = a.label === "Light" ? true : "";
    });
    await q.checkAnswer();
    await flush(80);
    const act = UserScaffoldInstance.readActivity("lp-site", activityId(q));
    expect(act.count).to.equal(2);
    expect(act.response).to.match(/^c-[0-9a-f]{8}$/);
    expect(act.responseText).to.equal("Light");
  });

  it("counts trackable elements on the page and applies the done rule", async () => {
    host.innerHTML = `<multiple-choice></multiple-choice><bullet-check-list></bullet-check-list><user-action></user-action>`;
    const counted = LearnerProgress.scanPage(host);
    expect(counted).to.deep.equal({
      count: 2,
      byTag: { "multiple-choice": 1, "bullet-check-list": 1 },
    });
    answer(host, "q1", false, false);
    expect(LearnerProgress.pageProgress().status).to.equal("in-progress");
    answer(host, "q1", true, true);
    // one of the two trackable elements is done: the page isn't yet
    expect(LearnerProgress.pageProgress()).to.deep.include({
      status: "in-progress",
      engaged: 1,
      done: 1,
      trackable: 2,
    });
    answer(host, "c1", true, true);
    // every activity done, but the page was not read yet
    expect(LearnerProgress.pageProgress()).to.deep.include({
      status: "in-progress",
      engaged: 2,
      done: 2,
      trackable: 2,
      percent: 0.667,
    });
    readPage("p1");
    expect(LearnerProgress.pageProgress()).to.deep.include({
      status: "done",
      engaged: 2,
      done: 2,
      trackable: 2,
      percent: 1,
    });
    await goTo("p2");
    const site = LearnerProgress.siteProgress();
    expect(site.done).to.equal(1);
    expect(site.total).to.equal(5);
    expect(site.byPage.p2).to.equal("visited");
    expect(site.byPage.p5).to.equal("not-started");
    const byTag = LearnerProgress.summarize({ groupBy: "tag" });
    expect(byTag.groups.waves.activities).to.be.greaterThan(0);
  });

  // haxtheweb/issues#3507: a plugin says what its blocks track
  it("waits for a plugin's block while its plugin is on, and only then", async () => {
    const poll = {
      "fx-poll": {
        verbs: ["answered"],
        objectType: "http://adlnet.gov/expapi/activities/cmi.interaction",
        result: ["completion"],
        countsTowardCompletion: true,
        done: "voted",
      },
    };
    const vote = (el, id, done) =>
      el.dispatchEvent(
        new CustomEvent("user-engagement", {
          bubbles: true,
          composed: true,
          detail: {
            activityDisplay: "answered",
            statement: buildStatement({
              verb: "answered",
              object: { id: `${pageUrl()}#${id}`, interactionType: "choice" },
              result: { completion: done, response: "a" },
              context: {
                extensions: { [XAPI_EXTENSIONS.element]: "fx-poll" },
              },
            }),
          },
        }),
      );
    host.innerHTML = `<fx-poll></fx-poll><fx-poll></fx-poll>`;
    expect(LearnerProgress.scanPage(host).count, "nobody said so").to.equal(0);
    vote(host.firstElementChild, "poll-1", true);
    expect(LearnerProgress.pageProgress().trackable).to.equal(0);
    try {
      setAddedXapiVocabulary(poll);
      // the vote from before counts, the poll beside it is waited for
      LearnerProgress.scanPage(host);
      readPage("p1");
      expect(LearnerProgress.pageProgress()).to.deep.include({
        status: "in-progress",
        done: 1,
        trackable: 2,
      });
      vote(host.lastElementChild, "poll-2", false);
      expect(LearnerProgress.pageProgress().status).to.equal("in-progress");
      setAddedXapiVocabulary({});
      LearnerProgress.scanPage(host);
      expect(LearnerProgress.pageProgress()).to.deep.include({
        status: "done",
        trackable: 0,
      });
      setAddedXapiVocabulary(poll);
      LearnerProgress.scanPage(host);
      vote(host.lastElementChild, "poll-2", true);
      expect(LearnerProgress.pageProgress()).to.deep.include({
        status: "done",
        done: 2,
        trackable: 2,
      });
    } finally {
      setAddedXapiVocabulary({});
    }
    // a fresh profile only gets a visit when the open page changes
    await goTo("p2");
  });

  it("writes where the learner is to the profile without a statement", async () => {
    const id = `${pageUrl()}#clip`;
    const before = UserScaffoldInstance.readSite("lp-site").statementCount;
    const detail = {
      activityId: id,
      tag: "video-player",
      name: "Clip",
      state: { covered: [[0, 19]], resume: 19.5, progress: 0.2 },
    };
    globalThis.dispatchEvent(
      new CustomEvent("learner-progress-update", { detail }),
    );
    expect(detail.record.state).to.deep.equal({
      covered: [[0, 19]],
      resume: 19.5,
    });
    const site = UserScaffoldInstance.readSite("lp-site");
    expect(site.statementCount).to.equal(before);
    const act = site.activities[id];
    expect(act.page).to.equal("p1");
    expect(act.progress).to.equal(0.2);
    expect(act.trackable).to.equal(true);
    // the element reads it back to resume
    const ask = { activityId: id, record: null };
    globalThis.dispatchEvent(
      new CustomEvent("learner-progress-request", { detail: ask }),
    );
    expect(ask.record.state.resume).to.equal(19.5);
    // never while editing
    store.editMode = true;
    const edit = { activityId: `${pageUrl()}#other`, state: { resume: 3 } };
    globalThis.dispatchEvent(
      new CustomEvent("learner-progress-update", { detail: edit }),
    );
    store.editMode = false;
    expect(edit.record).to.equal(undefined);
  });

  it("does not record while editing", async () => {
    store.editMode = true;
    answer(host, "q-edit", true, true);
    store.editMode = false;
    expect(
      UserScaffoldInstance.readActivity("lp-site", `${pageUrl()}#q-edit`),
    ).to.equal(null);
  });

  it("page progress shows activities done with a progressbar", async () => {
    const el = await fixture(html`<site-page-progress></site-page-progress>`);
    await flush();
    await el.updateComplete;
    expect(el.shadowRoot.querySelector('[role="progressbar"]')).to.equal(null);
    host.innerHTML = `<multiple-choice></multiple-choice><multiple-choice></multiple-choice>`;
    LearnerProgress.scanPage(host);
    answer(host, "q1", true, true);
    await flush();
    await el.updateComplete;
    const bar = el.shadowRoot.querySelector('[role="progressbar"]');
    expect(el.shadowRoot.querySelector(".label").textContent.trim()).to.equal(
      "1 of 2 activities done",
    );
    expect(bar.getAttribute("aria-valuenow")).to.equal("1");
    expect(bar.getAttribute("aria-valuemax")).to.equal("2");
    expect(bar.getAttribute("aria-valuetext")).to.equal(
      "1 of 2 activities done",
    );
    await expect(el).shadowDom.to.be.accessible();
  });

  it("clear control wipes this site and announces it", async () => {
    globalThis.localStorage.setItem(
      `bullet-check-list:v1:${new URL(document.baseURI).pathname.replace(/[^/]*$/, "")}x:h1`,
      JSON.stringify({ v: 1, checked: ["A"] }),
    );
    host.innerHTML = `<multiple-choice></multiple-choice>`;
    LearnerProgress.scanPage(host);
    answer(host, "q1", true, true);
    const el = await fixture(html`<site-progress-clear></site-progress-clear>`);
    await flush();
    await el.updateComplete;
    expect(el.shadowRoot.textContent).to.include(
      "Your progress is saved on this device only.",
    );
    await expect(el).shadowDom.to.be.accessible();
    let cleared = false;
    globalThis.addEventListener(
      "learner-progress-cleared",
      () => {
        cleared = true;
      },
      { once: true },
    );
    el.shadowRoot.querySelector("button").click();
    await flush(80);
    await el.updateComplete;
    expect(cleared).to.equal(true);
    expect(
      UserScaffoldInstance.readActivity("lp-site", `${pageUrl()}#q1`),
    ).to.equal(null);
    expect(
      Object.keys(globalThis.localStorage).filter((k) =>
        k.startsWith("bullet-check-list:v1:"),
      ),
    ).to.deep.equal([]);
    expect(
      el.shadowRoot.querySelector('[role="status"]').textContent.trim(),
    ).to.equal("Your progress on this site was cleared.");
  });

  it("counts a player authored inside video-player once", async () => {
    host.innerHTML = `<video-player source="a.mp3"><a11y-media-player id="a11y-media-player1"></a11y-media-player></video-player><a11y-media-player></a11y-media-player>`;
    expect(LearnerProgress.scanPage(host)).to.deep.equal({
      count: 2,
      byTag: { "video-player": 1, "a11y-media-player": 1 },
    });
  });

  it("counts activities still waiting in a replace-tag", async () => {
    host.innerHTML = `<replace-tag with="multiple-choice"></replace-tag><replace-tag with="meme-maker"></replace-tag><multiple-choice></multiple-choice>`;
    expect(LearnerProgress.scanPage(host)).to.deep.equal({
      count: 2,
      byTag: { "multiple-choice": 2 },
    });
  });

  it("counts the page as soon as its content is inserted", async () => {
    const savedTheme = store.themeElement;
    store.themeElement = host;
    try {
      host.innerHTML = `<multiple-choice></multiple-choice>`;
      // the site builder announces the page body; the count is there at once,
      // not after the debounce, so the progress bar renders with the content
      globalThis.dispatchEvent(
        new CustomEvent("json-outline-schema-active-body-changed", {
          detail: host.innerHTML,
        }),
      );
      expect(LearnerProgress.pageProgress().trackable).to.equal(1);
    } finally {
      store.themeElement = savedTheme;
    }
  });
});
