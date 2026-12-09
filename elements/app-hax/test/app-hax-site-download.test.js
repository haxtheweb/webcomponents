import { expect } from "@open-wc/testing";

globalThis.appSettings = {};

const { store } = await import("../lib/v2/AppHaxStore.js");
const notify = await import("../lib/v2/app-hax-notifications.js");
const { downloadSite } = await import("../lib/v2/app-hax-site-download.js");

// site download as a job (haxtheweb/issues#3460): the backend answers the
// download with a job, the helper asks how it is doing until it is
// finished, then starts the download and quiets the bell's "ready" item
describe("app-hax-site-download", () => {
  let calls;
  let opened;
  let refreshes;
  const onRefresh = () => {
    refreshes += 1;
  };
  const noWait = () => Promise.resolve();
  const open = (link, name) => opened.push([link, name]);
  const serve = (answers) => {
    store.AppHaxAPI = {
      makeCall: async (name, data) => {
        calls.push([name, data]);
        return answers[name].shift();
      },
    };
  };
  const job = (over) => ({
    id: "job-0123456789abcdef0123",
    kind: "site-download",
    steps: ["collect", "zip"],
    step: null,
    result: null,
    error: null,
    ...over,
  });

  beforeEach(() => {
    calls = [];
    opened = [];
    refreshes = 0;
    store.user = { name: "ada" };
    globalThis.addEventListener(notify.NOTIFICATIONS_REFRESH_EVENT, onRefresh);
  });
  afterEach(() => {
    globalThis.removeEventListener(
      notify.NOTIFICATIONS_REFRESH_EVENT,
      onRefresh,
    );
  });

  it("asks for a job, follows it to done, then downloads and quiets the bell", async () => {
    serve({
      downloadSite: [{ status: 200, data: { job: job({ state: "working" }) } }],
      getJob: [
        { status: 200, data: { job: job({ state: "working", step: "zip" }) } },
        {
          status: 200,
          data: {
            job: job({
              state: "done",
              step: "zip",
              result: {
                link: "/_published/ist256-abc.zip",
                name: "ist256.zip",
              },
            }),
          },
        },
      ],
    });
    const outcome = await downloadSite(
      { name: "ist256", id: "site-1" },
      { wait: noWait, open },
    );
    expect(outcome.ok).to.equal(true);
    expect(calls[0]).to.deep.equal([
      "downloadSite",
      { site: { name: "ist256", id: "site-1" }, job: true },
    ]);
    expect(calls[1]).to.deep.equal([
      "getJob",
      { jobId: "job-0123456789abcdef0123" },
    ]);
    expect(opened).to.deep.equal([
      ["/_published/ist256-abc.zip", "ist256.zip"],
    ]);
    // the bell was asked again when the job started, moved a step, and ended
    expect(refreshes).to.be.at.least(3);
    // it is downloading: the "ready" item would only repeat that
    expect(
      notify.isDismissed(
        {
          id: "core.jobs/job-0123456789abcdef0123",
          fingerprint: "done",
          dismiss: "forever",
        },
        "ada",
      ),
    ).to.equal(true);
  });

  it("opens the archive straight away from a backend without jobs", async () => {
    serve({
      downloadSite: [
        { status: 200, data: { link: "/_published/a.zip", name: "a.zip" } },
      ],
    });
    const outcome = await downloadSite({ name: "a" }, { wait: noWait, open });
    expect(outcome.ok).to.equal(true);
    expect(opened).to.deep.equal([["/_published/a.zip", "a.zip"]]);
    expect(calls.length).to.equal(1);
  });

  it("a job that stops brings back its message and downloads nothing", async () => {
    serve({
      downloadSite: [{ status: 200, data: { job: job({ state: "working" }) } }],
      getJob: [
        {
          status: 200,
          data: {
            job: job({
              state: "failed",
              error: "This site could not be found.",
            }),
          },
        },
      ],
    });
    const outcome = await downloadSite({ name: "a" }, { wait: noWait, open });
    expect(outcome.ok).to.equal(false);
    expect(outcome.job.error).to.equal("This site could not be found.");
    expect(opened).to.deep.equal([]);
  });

  it("a refused download or a lost job is not ok", async () => {
    serve({ downloadSite: [{ status: 403, data: { message: "nope" } }] });
    expect(
      (await downloadSite({ name: "a" }, { wait: noWait, open })).ok,
    ).to.equal(false);
    serve({
      downloadSite: [{ status: 200, data: { job: job({ state: "working" }) } }],
      getJob: [{ status: 404, data: { message: "Job not found" } }],
    });
    expect(
      (await downloadSite({ name: "a" }, { wait: noWait, open })).ok,
    ).to.equal(false);
    expect(opened).to.deep.equal([]);
  });
});
