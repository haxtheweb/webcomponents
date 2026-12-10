import { expect } from "@open-wc/testing";
import {
  fetchSiteExportFile,
  siteExportJobLabel,
  withJobFlag,
} from "../lib/core/utils/site-export-job.js";
import { SITE_API_STATE_KEY } from "../lib/core/utils/site-api-auth-fetch.js";

// Whole-site PDF, DOCX and EPUB exports follow their site-export job
// (haxtheweb/issues#3460): ask with ?job=true, poll getJob until the job is
// finished, and answer with the file's link; a backend without jobs answers
// with the file itself.

const URL_PDF = `${globalThis.location.origin}/x/api/v1/site/export/pdf`;
const STRINGS = {
  exportJobWorking: "Building {format}…",
  exportJobPage: "Building {format}: page {done} of {total}",
  exportJobSaving: "Saving {format}…",
};

function json(body) {
  return {
    ok: true,
    status: 200,
    headers: new Headers({ "content-type": "application/json; charset=utf-8" }),
    json: async () => body,
  };
}

function job(over = {}) {
  return Object.assign(
    {
      id: "job-0123456789abcdef0123",
      kind: "site-export",
      state: "working",
      steps: ["collect", "pages", "convert", "save"],
      step: "collect",
      progress: null,
      result: null,
      error: null,
    },
    over,
  );
}

describe("site-export-job", () => {
  let originalFetch;
  let savedState;
  let requests;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    savedState = globalThis[SITE_API_STATE_KEY];
    globalThis[SITE_API_STATE_KEY] = Object.assign({}, savedState || {}, {
      auth: { jwt: "editor-jwt", siteToken: "", userToken: "" },
    });
    requests = [];
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    globalThis[SITE_API_STATE_KEY] = savedState;
  });

  it("asks for a job", () => {
    expect(withJobFlag(`${URL_PDF}?filter.ancestor=a`)).to.equal(
      `${URL_PDF}?filter.ancestor=a&job=true`,
    );
  });

  it("follows the job to its file, reporting each change", async () => {
    globalThis.fetch = async (url, init) => {
      requests.push({ url: String(url), init: init || {} });
      return json({ status: 200, data: { job: job() } });
    };
    const polls = [
      job({ step: "pages", progress: { done: 1, total: 2 } }),
      job({ step: "pages", progress: { done: 1, total: 2 } }),
      job({ step: "pages", progress: { done: 2, total: 2 } }),
      job({
        state: "done",
        step: "save",
        result: {
          link: "/_published/demo-0123456789abcdef0123456789abcdef.pdf",
          name: "demo.pdf",
          format: "pdf",
        },
      }),
    ];
    const seen = [];
    const result = await fetchSiteExportFile(URL_PDF, {
      wait: async () => {},
      getJob: async (id) => {
        expect(id).to.equal("job-0123456789abcdef0123");
        return polls.shift();
      },
      onJob: (j) => seen.push(siteExportJobLabel(j, "PDF", STRINGS)),
    });
    expect(requests).to.have.length(1);
    expect(requests[0].url).to.equal(`${URL_PDF}?job=true`);
    expect(requests[0].init.headers.Authorization).to.equal(
      "Bearer editor-jwt",
    );
    expect(result.link).to.equal(
      "/_published/demo-0123456789abcdef0123456789abcdef.pdf",
    );
    expect(result.name).to.equal("demo.pdf");
    // the repeated poll with nothing new is not reported again
    expect(seen).to.deep.equal([
      "Building PDF…",
      "Building PDF: page 1 of 2",
      "Building PDF: page 2 of 2",
      "Saving PDF…",
    ]);
  });

  it("a backend without jobs answers with the file", async () => {
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/pdf" }),
      blob: async () => new Blob(["%PDF"], { type: "application/pdf" }),
    });
    const result = await fetchSiteExportFile(URL_PDF, {
      getJob: async () => {
        throw new Error("no job to follow");
      },
    });
    expect(result.blob).to.exist;
  });

  it("a failed job throws its message for people", async () => {
    globalThis.fetch = async () => json({ status: 200, data: { job: job() } });
    let error = null;
    try {
      await fetchSiteExportFile(URL_PDF, {
        wait: async () => {},
        getJob: async () =>
          job({ state: "failed", error: "Export conversion failed" }),
      });
    } catch (e) {
      error = e;
    }
    expect(error).to.exist;
    expect(error.message).to.equal("Export conversion failed");
    expect(error.job.state).to.equal("failed");
  });

  it("a refused request throws with its status", async () => {
    globalThis.fetch = async () => ({ ok: false, status: 401 });
    let error = null;
    try {
      await fetchSiteExportFile(URL_PDF, { getJob: async () => null });
    } catch (e) {
      error = e;
    }
    expect(error.status).to.equal(401);
  });

  it("never follows a script link a job might carry", async () => {
    globalThis.fetch = async () => json({ status: 200, data: { job: job() } });
    let error = null;
    try {
      await fetchSiteExportFile(URL_PDF, {
        wait: async () => {},
        getJob: async () =>
          job({
            state: "done",
            result: { link: "javascript:alert(1)", name: "x.pdf" },
          }),
      });
    } catch (e) {
      error = e;
    }
    expect(error).to.exist;
  });
});
