import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import "../lib/v2/admin/haxcms-system-schedules.js";

const HOUR = 3600000;
const job = (more = {}) => ({
  key: `site/${more.site || "one"}:forms:${more.job || "prune"}`,
  scope: "site",
  site: "one",
  siteTitle: "Site one",
  plugin: "forms",
  pluginTitle: "Forms",
  job: "prune",
  title: "Delete old answers",
  cron: "41 3 * * *",
  next: Date.now() + HOUR,
  last: null,
  ok: null,
  ms: null,
  error: "",
  fails: 0,
  ...more,
});
const list = (jobs, more = {}) => ({
  start: "timer",
  behind: false,
  timeZone: "America/New_York",
  cronLine: "*/5 * * * * node /srv/runSchedules.js",
  jobs,
  ...more,
});
const ok = (data) => ({ status: 200, code: "", message: "", data });

const make = async (answers) => {
  const asked = [];
  const el = await fixture(
    html`<haxcms-system-schedules
      .request="${async (method, path, body) => {
        asked.push([method, path, body]);
        const answer = answers[method];
        return typeof answer === "function" ? answer() : answer;
      }}"
    ></haxcms-system-schedules>`,
  );
  await el.__loading;
  await el.updateComplete;
  return { el, asked };
};
const text = (el) => el.shadowRoot.textContent.replace(/\s+/g, " ");
const buttons = (el) => [...el.shadowRoot.querySelectorAll("[data-job]")];

describe("haxcms-system-schedules", () => {
  it("says what each job does, how it went and when it is next due", async () => {
    const last = Date.UTC(2026, 0, 5, 12, 0);
    const { el } = await make({
      GET: ok(
        list([
          job(),
          job({
            key: "site/two:log:rotate",
            plugin: "log",
            pluginTitle: "Log",
            job: "rotate",
            title: "Delete old log entries",
            siteTitle: "Site two",
            last,
            ok: false,
            error: "no luck",
            fails: 2,
          }),
        ]),
      ),
    });
    const heads = [...el.shadowRoot.querySelectorAll("h3")].map(
      (h) => h.textContent,
    );
    // what failed comes first
    expect(heads).to.deep.equal([
      "Delete old log entries",
      "Delete old answers",
    ]);
    expect(text(el)).to.contain("It hasn't run yet.");
    expect(text(el)).to.contain("no luck");
    expect(text(el)).to.contain("Trying again:");
    // in the server's time zone, not this browser's
    expect(text(el)).to.match(/It failed .*7:00/);
    expect(text(el)).to.contain("America/New_York");
    // a server that starts them on its own does not talk about cron
    expect(el.shadowRoot.querySelector("pre")).to.equal(null);
    await expect(el).to.be.accessible();
  });

  it("runs one job, says how it went and keeps the focus", async () => {
    let finish;
    const { el, asked } = await make({
      GET: ok(list([job(), job({ site: "two", siteTitle: "Site two" })])),
      POST: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    });
    const [first, second] = buttons(el);
    expect(second.getAttribute("aria-label")).to.equal(
      "Run now: Delete old answers, Site two",
    );
    first.focus();
    first.click();
    await waitUntil(() => finish);
    await el.updateComplete;
    expect(first.textContent).to.contain("Running");
    expect(second.getAttribute("aria-disabled")).to.equal("true");
    second.click();
    finish(
      ok({
        ...list([
          job({ last: Date.now(), ok: true }),
          job({ site: "two", siteTitle: "Site two" }),
        ]),
        outcome: "ran",
      }),
    );
    await waitUntil(() => el._running === "");
    await el.updateComplete;
    expect(asked.slice(1)).to.deep.equal([
      ["POST", "configuration/schedules/run", { job: "site/one:forms:prune" }],
    ]);
    expect(
      first.closest("li").querySelector("[role=status]").textContent,
    ).to.contain("It worked.");
    expect(el.shadowRoot.activeElement).to.equal(first);
  });

  it("says why a job could not be run, and reads the list again", async () => {
    const { el, asked } = await make({
      GET: ok(list([job()])),
      POST: {
        status: 409,
        code: "SCHEDULE_BUSY",
        message: "Another scheduled job is running. Try again in a minute",
        data: {},
      },
    });
    buttons(el)[0].click();
    await waitUntil(() => asked.length === 3 && el._running === "");
    await el.updateComplete;
    expect(text(el)).to.contain("Try again in a minute");
  });

  it("shows the cron line when jobs run late or nothing else starts them", async () => {
    for (const more of [
      { behind: true },
      { start: "signed-in" },
      { start: "cron" },
    ]) {
      const { el } = await make({ GET: ok(list([job()], more)) });
      expect(el.shadowRoot.querySelector("pre").textContent).to.contain(
        "*/5 * * * *",
      );
      await expect(el).to.be.accessible();
    }
    const { el } = await make({
      GET: ok(list([job()], { behind: true, cronLine: "" })),
    });
    expect(el.shadowRoot.querySelector("pre")).to.equal(null);
    expect(text(el)).to.contain("Jobs are running late");
  });

  it("tells sites with the same title apart by their folder", async () => {
    const { el } = await make({
      GET: ok(
        list([
          job({ siteTitle: "Portfolio" }),
          job({ site: "two", siteTitle: "Portfolio" }),
          job({ site: "three", siteTitle: "Recipes" }),
        ]),
      ),
    });
    expect(
      [...el.shadowRoot.querySelectorAll(".site")].map((p) => p.textContent),
    ).to.deep.equal(["Portfolio (one)", "Portfolio (two)", "Recipes"]);
    expect(buttons(el)[1].getAttribute("aria-label")).to.equal(
      "Run now: Delete old answers, Portfolio (two)",
    );
  });

  it("shows a few sites of a job, then all of them", async () => {
    const jobs = Array.from({ length: 9 }, (_, i) =>
      job({ site: `s${i}`, siteTitle: `Site ${i}` }),
    );
    const { el } = await make({ GET: ok(list(jobs)) });
    expect(buttons(el).length).to.equal(5);
    el.shadowRoot.querySelector("section .ghost").click();
    await waitUntil(() => buttons(el).length === 9);
    await waitUntil(() => el.shadowRoot.activeElement === buttons(el)[5]);
  });

  it("says so when there are no jobs, or they are not run from here", async () => {
    const none = await make({ GET: ok(list([])) });
    expect(text(none.el)).to.contain("Nothing runs on a schedule yet.");
    const away = await make({ GET: { status: 404, data: {} } });
    expect(text(away.el)).to.contain("can't be seen or run here");
  });

  it("names core's own job in the language of the screen", async () => {
    const { el } = await make({
      GET: ok(
        list([
          job({
            key: "core:mail",
            scope: "core",
            site: "",
            siteTitle: "",
            plugin: "",
            pluginTitle: "",
            job: "mail",
            title: "Send email that is waiting",
          }),
        ]),
      ),
    });
    el.t = { ...el.t, coreMail: "Wartende E-Mails senden" };
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("h3").textContent).to.equal(
      "Wartende E-Mails senden",
    );
    expect(buttons(el)[0].getAttribute("aria-label")).to.equal(
      "Run now: Wartende E-Mails senden",
    );
  });

  it("fits a phone", async () => {
    await setViewport({ width: 320, height: 700 });
    try {
      const { el } = await make({
        GET: ok(
          list(
            [job({ siteTitle: "A site with averyveryverylongname".repeat(3) })],
            {
              start: "cron",
              cronLine: `*/5 * * * * cd /${"folder/".repeat(20)} && node x.js`,
            },
          ),
        ),
      });
      expect(el.scrollWidth).to.be.at.most(el.clientWidth);
      for (const button of buttons(el)) {
        expect(button.getBoundingClientRect().height).to.be.at.least(24);
      }
    } finally {
      await setViewport({ width: 1280, height: 800 });
    }
  });
});
