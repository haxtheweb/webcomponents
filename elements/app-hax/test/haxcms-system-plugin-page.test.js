import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import "../lib/v2/admin/haxcms-system-extend.js";

/** the log plugin's screen, as core-plugins/log answers it (trimmed) */
function logScreen(query = {}) {
  const page = Number(query.page || 1);
  return {
    title: "Log",
    description: "Server-side warnings and errors, newest first.",
    query: {
      level: query.level || "",
      page,
      pageSize: 2,
      ...(query.replay ? { replay: String(query.replay) } : {}),
    },
    blocks: [
      {
        type: "stats",
        items: [
          { label: "Entries", value: 3 },
          { label: "Errors", value: 1, level: "error" },
        ],
      },
      {
        type: "filters",
        fields: [
          {
            property: "level",
            title: "Lowest level",
            inputMethod: "select",
            options: { "": "Any", warn: "Warnings", error: "Errors" },
          },
        ],
        values: { level: query.level || "" },
      },
      {
        type: "actions",
        items: [
          {
            id: "delete-selected",
            label: "Delete selected",
            icon: "icons:delete",
            variant: "danger",
            operation: "logDelete",
            selection: "required",
            confirm: "Delete the selected entries?",
          },
        ],
      },
      ...(query.replay
        ? [
            {
              type: "trace",
              caption: `Trace #${query.replay}`,
              trace: {
                format: 1,
                trace: `t${query.replay}`,
                origin: "operation:saveOutline",
                site: null,
                haxcms: {
                  version: "26.12.0",
                  runtime: "php",
                  target: "server",
                },
                events: [
                  { seq: 0, ms: 0, kind: "request", op: "saveOutline" },
                  {
                    seq: 1,
                    ms: 1,
                    kind: "write",
                    scope: "site",
                    path: "<img src=x onerror=alert(1)>",
                    result: "refused",
                  },
                  { seq: 2, ms: 2, kind: "response", status: 200 },
                ],
              },
            },
          ]
        : []),
      {
        type: "table",
        caption: "Log entries",
        columns: [
          { key: "level", label: "Level", kind: "level" },
          { key: "message", label: "Message", kind: "code" },
        ],
        rows:
          page === 1
            ? [
                {
                  id: 3,
                  level: "error",
                  message: "<img src=x onerror=alert(1)>",
                },
                { id: 2, level: "warn", message: "slow save" },
              ]
            : [{ id: 1, level: "warn", message: "first" }],
        rowKey: "id",
        select: true,
        rowAction: { label: "Replay", icon: "av:play-arrow", param: "replay" },
        empty: "Nothing has been logged.",
        paging: { page, pageSize: 2, total: 3, pageSizes: [2, 50] },
      },
    ],
  };
}

function registry() {
  return [
    {
      id: "log",
      title: "Log",
      status: "active",
      enabled: true,
      settingsForm: true,
      admin: {
        panel: { title: "Log", group: "Administration" },
        screen: { operation: "logScreen" },
      },
    },
    {
      id: "mailer",
      title: "Mailer",
      status: "active",
      enabled: true,
      settingsForm: true,
      admin: null,
    },
    // on, but nothing to configure
    { id: "quiet", title: "Quiet", status: "active", enabled: true },
    // on, waiting on a setting: Configure is where it gets filled in
    {
      id: "keyed",
      title: "Keyed",
      status: "inactive",
      enabled: true,
      settingsForm: true,
      unmet: [{ key: "settings.apiKey", message: "Add an API key" }],
    },
    // has a form, but off: no Configure
    {
      id: "sleepy",
      title: "Sleepy",
      status: "available",
      enabled: false,
      settingsForm: true,
    },
  ];
}

/** stands in for app-hax's backend API and records what is sent */
function fakeApi() {
  const calls = [];
  const settings = {
    log: {
      id: "log",
      scope: "system",
      fields: [
        {
          property: "maxEntries",
          title: "Entries to keep",
          inputMethod: "number",
        },
        {
          property: "level",
          title: "Lowest level kept",
          inputMethod: "select",
          options: { info: "Info", warn: "Warnings", error: "Errors" },
        },
      ],
      values: { maxEntries: 1000, level: "warn" },
      status: "active",
      unmet: [],
    },
    mailer: {
      id: "mailer",
      scope: "system",
      fields: [
        { property: "host", title: "Mail host", inputMethod: "textfield" },
        {
          property: "password",
          title: "Password",
          inputMethod: "textfield",
          "x-secret": true,
        },
        { property: "routes", title: "Routes", inputMethod: "object" },
      ],
      values: {
        host: "smtp.example.edu",
        password: { secret: true, set: true },
        routes: { a: 1 },
      },
      status: "active",
      unmet: [],
    },
  };
  globalThis.AppHaxAPI = {
    instance: {
      async makeCall(key, data) {
        calls.push([key, data]);
        if (key === "listSystemPlugins") {
          return { status: 200, data: registry() };
        }
        if (key === "getSystemPluginSettings") {
          return { status: 200, data: settings[data.plugin] };
        }
        if (key === "saveSystemPluginSettings") {
          const view = settings[data.plugin];
          Object.assign(view.values, data.values);
          return { status: 200, data: view };
        }
        return {};
      },
      async callPluginOperation(plugin, operation, options) {
        calls.push(["op", plugin, operation, options]);
        if (operation === "logScreen") {
          return { status: 200, data: logScreen(options.query) };
        }
        if (operation === "logDelete") {
          return {
            status: 200,
            data: { deleted: (options.body.ids || []).length },
          };
        }
        return { status: 404, data: null };
      },
    },
  };
  return calls;
}

async function openList() {
  const calls = fakeApi();
  const el = await fixture(
    html`<haxcms-system-extend view="plugins"></haxcms-system-extend>`,
  );
  await el.load(true);
  await el.updateComplete;
  return { el, calls };
}

async function openPage(id) {
  const { el, calls } = await openList();
  el.configure(id);
  await el.updateComplete;
  const page = el.shadowRoot.querySelector("haxcms-system-plugin-page");
  await page.updateComplete;
  await waitUntil(
    () =>
      page._formState === "ready" &&
      (!page._screenOperation || page._screenState === "ready"),
    "plugin page did not load",
  );
  await page.updateComplete;
  return { el, page, calls };
}

describe("haxcms-system-extend: Configure and plugin pages", () => {
  afterEach(() => {
    delete globalThis.AppHaxAPI;
    const url = new URL(globalThis.location.href);
    url.searchParams.delete("plugin");
    url.searchParams.delete("pq");
    globalThis.history.replaceState(null, "", url.href);
  });

  it("offers Configure only on active plugins with a form or a screen", async () => {
    const { el } = await openList();
    const rows = [...el.shadowRoot.querySelectorAll("li.plugin")];
    const has = (id) =>
      !!rows
        .find((r) => r.querySelector("code").textContent === id)
        .querySelector("button.configure");
    expect(has("log")).to.be.true;
    expect(has("mailer")).to.be.true;
    expect(has("quiet")).to.be.false;
    expect(has("keyed")).to.be.true;
    expect(has("sleepy")).to.be.false;
    const button = rows[0].querySelector("button.configure");
    // icon plus label
    expect(button.querySelector("simple-icon-lite")).to.exist;
    expect(button.textContent.trim()).to.equal("Configure");
  });

  it("draws a site's settings without asking for a screen it can't have", async () => {
    const calls = fakeApi();
    const page = await fixture(
      html`<haxcms-system-plugin-page
        scope="site"
        .plugin="${registry()[0]}"
      ></haxcms-system-plugin-page>`,
    );
    await waitUntil(() => page._formState === "ready");
    await page.updateComplete;
    expect(page._form).to.exist;
    expect(page.shadowRoot.querySelector("#screen-title")).to.not.exist;
    expect(calls.some((c) => c[2] === "logScreen")).to.be.false;
  });

  it("draws a site-only plugin's screen on a site", async () => {
    const calls = fakeApi();
    const page = await fixture(
      html`<haxcms-system-plugin-page
        scope="site"
        .plugin="${{ ...registry()[0], enableScopes: ["site"] }}"
      ></haxcms-system-plugin-page>`,
    );
    await waitUntil(() => page._screenState === "ready");
    await page.updateComplete;
    expect(page.shadowRoot.querySelector("#screen-title")).to.exist;
    expect(calls.some((c) => c[2] === "logScreen")).to.be.true;
  });

  it("groups the list by admin.yaml panel group", async () => {
    const { el } = await openList();
    const titles = [...el.shadowRoot.querySelectorAll("h3.group-title")].map(
      (h) => h.textContent.trim(),
    );
    expect(titles).to.deep.equal(["Administration", "Other plugins"]);
  });

  it("groups a plugin without a panel group by its category (haxtheweb/issues#3559 S109)", async () => {
    const { el } = await openList();
    const names = (items) => el._groups(items).map((group) => group.title);
    expect(
      names([
        { id: "a", category: "analytics" },
        { id: "b", category: "made-up" },
        { id: "c" },
      ]),
    ).to.include.members(["Analytics", "Other plugins"]);
  });

  it("a date setting has a date field, and a fixed one is valid markup (haxtheweb/issues#3559 S77, S84)", async () => {
    const { page } = await openPage("log");
    const host = await fixture(html`
      <div>
        ${page._renderField({
          property: "until",
          title: "Show until",
          inputMethod: "datepicker",
        })}
        ${page._renderField({
          property: "map",
          title: "Map",
          inputMethod: "unknown-kind",
        })}
      </div>
    `);
    expect(
      host.querySelector("simple-fields-field").getAttribute("type"),
    ).to.equal("date");
    expect(
      [...host.querySelector("dl").children].every((child) =>
        ["DT", "DD"].includes(child.tagName),
      ),
    ).to.equal(true);
  });

  it("focus goes to the page's name when it opens and to the answer after a save (haxtheweb/issues#3559 S79)", async () => {
    const { page } = await openPage("log");
    expect(page.shadowRoot.activeElement.id).to.equal("page-title");
    page._values = { ...page._values, level: "error" };
    await page.saveSettings();
    await page.updateComplete;
    expect(page.shadowRoot.activeElement.id).to.equal("form-message");
  });

  it("opens the plugin's page, keeps it in the address and goes back", async () => {
    const { el, page } = await openPage("log");
    expect(
      new URL(globalThis.location.href).searchParams.get("plugin"),
    ).to.equal("log");
    expect(page.shadowRoot.querySelector(".top h3").textContent).to.equal(
      "Log",
    );
    page.shadowRoot.querySelector(".top button").click();
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("haxcms-system-plugin-page")).to.equal(
      null,
    );
    expect(
      new URL(globalThis.location.href).searchParams.get("plugin"),
    ).to.equal(null);
  });

  it("draws the settings form and saves only what changed", async () => {
    const { page, calls } = await openPage("log");
    const fields = page.shadowRoot.querySelectorAll(
      "form.form simple-fields-field",
    );
    expect(fields.length).to.equal(2);
    expect(fields[0].getAttribute("type")).to.equal("number");
    expect(fields[1].getAttribute("type")).to.equal("select");
    page._values = { ...page._values, level: "error" };
    await page.saveSettings();
    const save = calls.find((c) => c[0] === "saveSystemPluginSettings");
    expect(save[1]).to.deep.equal({
      plugin: "log",
      values: { level: "error" },
    });
    expect(page._formMessage.text).to.equal("Settings saved.");
    // the list reloads the registry after a save; the open page keeps what
    // the person was doing instead of loading again
    page._selected = new Set([3]);
    await waitUntil(
      () => calls.filter((c) => c[0] === "listSystemPlugins").length >= 2,
      "the list did not reload",
    );
    await page.updateComplete;
    expect(calls.filter((c) => c[2] === "logScreen").length).to.equal(1);
    expect([...page._selected]).to.deep.equal([3]);
  });

  // haxtheweb/issues#3596: the list was shown as its raw JSON
  it("edits a list setting row by row", async () => {
    const { page } = await openPage("log");
    page._form = {
      values: { reasons: [{ id: "unclear", label: "Unclear" }] },
      fields: [
        {
          property: "reasons",
          title: "Reasons",
          inputMethod: "array",
          properties: [
            { property: "id", title: "Id", inputMethod: "textfield" },
            { property: "label", title: "Label", inputMethod: "textfield" },
          ],
        },
      ],
    };
    page._values = { ...page._form.values };
    page._formState = "ready";
    await page.updateComplete;
    const list = page.shadowRoot.querySelector("fieldset.list");
    const rows = () => [...list.querySelectorAll(".row")];
    expect(list.textContent).to.not.contain("{");
    expect(rows().length).to.equal(1);
    // drawing the fields changes nothing
    expect(page._changes()).to.deep.equal({});
    list.querySelector("#setting-reasons-add").click();
    await page.updateComplete;
    const typed = (row, i, value) =>
      row
        .querySelectorAll("simple-fields-field")
        [i].dispatchEvent(
          new CustomEvent("value-changed", { detail: { value } }),
        );
    typed(rows()[1], 0, "old");
    typed(rows()[1], 1, "Out of date");
    expect(page._changes()).to.deep.equal({
      reasons: [
        { id: "unclear", label: "Unclear" },
        { id: "old", label: "Out of date" },
      ],
    });
    // the save button's colour fades in as it becomes usable
    await page.updateComplete;
    const save = page.shadowRoot.querySelector("button[type=submit]");
    await Promise.all(save.getAnimations().map((a) => a.finished));
    await expect(page).shadowDom.to.be.accessible();
    rows()[0].querySelector("button").click();
    await page.updateComplete;
    expect(page._values.reasons).to.deep.equal([
      { id: "old", label: "Out of date" },
    ]);
  });

  it("never shows a secret, and sends one only when typed", async () => {
    const { page, calls } = await openPage("mailer");
    const secret = page.shadowRoot.querySelector("#setting-password");
    expect(secret.getAttribute("type")).to.equal("password");
    expect(secret.value).to.equal("");
    expect(secret.getAttribute("description")).to.contain("Set.");
    // a form type this page cannot edit is shown, not editable
    expect(page.shadowRoot.querySelector("dl.fixed dd").textContent).to.equal(
      '{"a":1}',
    );
    page._values = { ...page._values, host: "mail.example.edu" };
    await page.saveSettings();
    let save = calls.filter((c) => c[0] === "saveSystemPluginSettings").pop();
    expect(save[1].values).to.deep.equal({ host: "mail.example.edu" });
    page._secrets = { password: "hunter2" };
    await page.saveSettings();
    save = calls.filter((c) => c[0] === "saveSystemPluginSettings").pop();
    expect(save[1].values).to.deep.equal({ password: "hunter2" });
  });

  it("draws the screen as text, never as HTML", async () => {
    const { page } = await openPage("log");
    const root = page.shadowRoot;
    expect(root.querySelector(".stats").textContent).to.contain("Entries");
    const cells = [...root.querySelectorAll("tbody td.code")];
    expect(cells[0].textContent.trim()).to.equal(
      "<img src=x onerror=alert(1)>",
    );
    expect(root.querySelector("tbody img")).to.equal(null);
    expect(root.querySelector("caption").textContent.trim()).to.equal(
      "Log entries",
    );
    expect(root.querySelector(".paging .where").textContent).to.contain(
      "1–2 of 3",
    );
  });

  it("Replay on a row redraws the screen with that trace in the trace player", async () => {
    const { page, calls } = await openPage("log");
    const buttons = [
      ...page.shadowRoot.querySelectorAll(
        '[data-testid="haxcms-system-plugin-page-row-action"]',
      ),
    ];
    expect(buttons.length).to.equal(2);
    expect(buttons[0].textContent).to.contain("Replay");
    expect(buttons[0].textContent).to.contain("row 1");
    expect(buttons[0].getAttribute("aria-pressed")).to.equal("false");
    buttons[0].click();
    await waitUntil(
      () => page._screen.query.replay === "3",
      "Replay did not requery",
    );
    const screenCalls = calls.filter((c) => c[2] === "logScreen");
    expect(screenCalls.pop()[3].query.replay).to.equal("3");
    await page.updateComplete;
    const region = page.shadowRoot.querySelector(".trace-block");
    expect(region.getAttribute("aria-label")).to.equal("Trace #3");
    const player = region.querySelector("haxcms-trace-player");
    await waitUntil(
      () => globalThis.customElements.get("haxcms-trace-player"),
      "the trace player did not load",
    );
    await player.updateComplete;
    expect(player.list.length).to.equal(1);
    expect(player.current.id).to.equal("t3");
    // a value from the trace is drawn as text, never as HTML
    expect(player.shadowRoot.querySelector("img")).to.equal(null);
    expect(player.shadowRoot.textContent).to.contain("onerror");
    expect(
      page.shadowRoot
        .querySelector('[data-testid="haxcms-system-plugin-page-row-action"]')
        .getAttribute("aria-pressed"),
    ).to.equal("true");
  });

  it("pages and filters by calling the plugin again", async () => {
    const { page, calls } = await openPage("log");
    const next = [...page.shadowRoot.querySelectorAll(".paging button")].pop();
    next.click();
    await waitUntil(() => page._screen.query.page === 2, "did not page");
    const screenCalls = calls.filter((c) => c[2] === "logScreen");
    expect(screenCalls.pop()[3].query.page).to.equal(2);
    expect(new URL(globalThis.location.href).searchParams.get("pq")).to.contain(
      '"page":2',
    );
    page._filters = { level: "error" };
    await page.updateComplete;
    page.shadowRoot.querySelector("form.filters").requestSubmit();
    await waitUntil(
      () => page._screen.query.level === "error",
      "did not filter",
    );
    expect(page._screen.query.page).to.equal(1);
  });

  it("asks before an action and sends the checked rows", async () => {
    const { page, calls } = await openPage("log");
    const action = () =>
      [...page.shadowRoot.querySelectorAll(".acts button")].find((b) =>
        b.textContent.includes("Delete selected"),
      );
    expect(action().disabled).to.be.true;
    // one of the two rows: "select all" is drawn unchecked
    page._selected = new Set([3]);
    await page.updateComplete;
    // every checkbox reports the value it was drawn with; that must not
    // change what is selected
    const boxes = [
      ...page.shadowRoot.querySelectorAll("table simple-fields-field"),
    ];
    await Promise.all(boxes.map((b) => b.updateComplete));
    await page.updateComplete;
    expect([...page._selected]).to.deep.equal([3]);
    action().click();
    await page.updateComplete;
    const dialog = page.shadowRoot.querySelector("#confirm");
    expect(dialog.open).to.be.true;
    expect(calls.some((c) => c[2] === "logDelete")).to.be.false;
    dialog.querySelector(".dlg-acts .danger").click();
    await waitUntil(() => calls.some((c) => c[2] === "logDelete"), "no delete");
    const del = calls.find((c) => c[2] === "logDelete");
    expect(del[3].body).to.deep.equal({ ids: [3] });
    expect(dialog.open).to.be.false;
  });

  it("reads a chosen file here and sends its text, in whatever encoding it was saved", async () => {
    const { page, calls } = await openPage("log");
    const action = {
      id: "import",
      label: "Import",
      operation: "logImport",
      body: { from: "screen" },
      file: { accept: [".csv"], maxBytes: 20, tooBig: "Over 20 bytes" },
    };
    const sent = async (bytes) => {
      await page._sendFile(action, new File([bytes], "a.csv"));
      return calls.filter((c) => c[2] === "logImport").pop();
    };
    const utf8 = await sent("caf\u00e9");
    expect(utf8[3].body).to.deep.equal({
      from: "screen",
      file: { name: "a.csv", text: "caf\u00e9" },
    });
    const windows = await sent(new Uint8Array([0x63, 0x61, 0x66, 0xe9]));
    expect(windows[3].body.file.text).to.equal("caf\u00e9");
    const utf16 = await sent(new Uint8Array([0xff, 0xfe, 0x41, 0, 0xe9, 0]));
    expect(utf16[3].body.file.text).to.equal("A\u00e9");
    // one over the plugin's limit is not sent, and the plugin's words say so
    const before = calls.length;
    await page._sendFile(action, new File(["x".repeat(21)], "b.csv"));
    await page.updateComplete;
    expect(calls.length).to.equal(before);
    expect(page.shadowRoot.textContent).to.contain("Over 20 bytes");
  });

  it("asks for the file before anything is called", async () => {
    const { page, calls } = await openPage("log");
    let asked = null;
    const click = HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click = function () {
      asked = this;
    };
    try {
      page._runAction({
        id: "import",
        label: "Import",
        operation: "logImport",
        file: { accept: [".csv", ".ics"], maxBytes: 20, tooBig: "Too big" },
      });
    } finally {
      HTMLInputElement.prototype.click = click;
    }
    expect(asked.type).to.equal("file");
    expect(asked.accept).to.equal(".csv,.ics");
    expect(calls.some((c) => c[2] === "logImport")).to.be.false;
  });

  it("shows what a field's description says", async () => {
    const { page } = await openPage("log");
    page._screen.blocks[1].fields[0].description = "Warnings and up";
    page.requestUpdate();
    await page.updateComplete;
    const field = page.shadowRoot.querySelector(
      "form.filters simple-fields-field",
    );
    expect(field.description).to.equal("Warnings and up");
  });
});

describe("haxcms-system-plugin-page: a screen the plugin draws itself", () => {
  const module = new URL("./fixtures/plugin-screen.js", import.meta.url).href;
  const entry = {
    plugin: "builder",
    tag: "test-plugin-screen",
    import: module,
    screen: true,
  };
  let sent;

  /** a site-only plugin whose screen is its own element, in Site settings */
  async function openBuilder(admin = [entry]) {
    sent = [];
    const view = {
      fields: [{ property: "size", title: "Size", inputMethod: "textfield" }],
      values: { size: "s" },
    };
    const api = {
      siteInfo: () => ({ id: "s1", url: "https://example.edu/sites/demo/" }),
      async makeCall(key, data) {
        if (key === "listSystemPlugins") {
          return {
            status: 200,
            data: [
              {
                id: "builder",
                title: "Builder",
                status: "active",
                enabled: true,
                enableScopes: ["site"],
                settingsForm: true,
                admin: {
                  panel: { title: "Builder" },
                  screen: { element: "test-plugin-screen" },
                },
              },
            ],
          };
        }
        if (key === "getSystemPluginContributions") {
          return { status: 200, data: { contributions: [], admin } };
        }
        if (key === "saveSystemPluginSettings") {
          Object.assign(view.values, data.values);
        }
        return { status: 200, data: view };
      },
      async callPluginOperation(plugin, operation, options) {
        sent.push([plugin, operation, options]);
        return operation === "builderSave"
          ? { status: 200, data: { saved: true } }
          : { status: 409, data: { error: "Taken" }, message: "Taken" };
      },
    };
    const el = await fixture(
      html`<haxcms-system-extend
        view="plugins"
        scope="site"
        .api="${api}"
        .show="${{ plugin: "builder", configure: true }}"
      ></haxcms-system-extend>`,
    );
    await waitUntil(() =>
      el.shadowRoot.querySelector("haxcms-system-plugin-page"),
    );
    const page = el.shadowRoot.querySelector("haxcms-system-plugin-page");
    await waitUntil(
      () => page._formState === "ready" && page._screenState !== "loading",
    );
    await page.updateComplete;
    const screen = page.shadowRoot.querySelector("test-plugin-screen");
    return { el, page, screen, api };
  }

  it("loads it with the page and hands it a pluginHost before it connects", async () => {
    const { screen } = await openBuilder();
    expect(screen.connectedWith.plugin).to.deep.equal({
      id: "builder",
      title: "Builder",
    });
    expect(screen.pluginHost.scope).to.equal("site");
    expect(screen.pluginHost.site.url).to.equal(
      "https://example.edu/sites/demo/",
    );
    expect(Object.isFrozen(screen.pluginHost)).to.equal(true);
    expect(JSON.stringify(screen.pluginHost).toLowerCase()).to.not.contain(
      "token",
    );
  });

  it("calls its own operations and rejects with the answer", async () => {
    const { screen } = await openBuilder();
    const saved = await screen.pluginHost.call("builderSave", {
      params: { id: 1 },
      body: { title: "x" },
    });
    expect(saved).to.deep.equal({ saved: true });
    expect(sent[0]).to.deep.equal([
      "builder",
      "builderSave",
      { params: { id: 1 }, query: {}, body: { title: "x" } },
    ]);
    let refused = null;
    try {
      await screen.pluginHost.call("builderOther");
    } catch (e) {
      refused = e;
    }
    expect(refused.message).to.equal("Taken");
    expect(refused.status).to.equal(409);
    expect(refused.body).to.deep.equal({ error: "Taken" });
  });

  it("refuses one on another origin or not marked as a screen, and settings still work", async () => {
    for (const bad of [
      [{ ...entry, import: "https://elsewhere.example/x.js" }],
      [{ ...entry, screen: undefined }],
      [{ ...entry, plugin: "someone-else" }],
      [],
    ]) {
      const { page, screen } = await openBuilder(bad);
      expect(screen).to.equal(null);
      expect(page._screenState).to.equal("failed");
      expect(page.shadowRoot.textContent).to.contain(page.t.screenFailed);
      expect(page.shadowRoot.querySelector("#setting-size")).to.exist;
    }
  });

  it("asks before leaving unsaved changes, and tells the dialog around it", async () => {
    const { el, page, screen } = await openBuilder();
    const dirty = [];
    el.addEventListener("haxcms-extend-dirty", (e) =>
      dirty.push(e.detail.dirty),
    );
    screen.pluginHost.setUnsaved(true);
    expect(dirty).to.deep.equal([true]);
    el.closePage();
    await page.updateComplete;
    const dialog = page.shadowRoot.querySelector("#confirm");
    await waitUntil(() => dialog.open);
    expect(dialog.textContent).to.contain(page.t.leaveTitle);
    dialog.querySelector(".ghost").click();
    await page.updateComplete;
    expect(el._configuring).to.equal("builder");
    el.closePage();
    await waitUntil(() => dialog.open);
    dialog.querySelector(".hax-ui-btn.danger").click();
    await el.updateComplete;
    expect(el._configuring).to.equal("");
    expect(dirty.at(-1)).to.equal(false);
  });

  it("shows its messages as text and keeps its query", async () => {
    const { el, page, screen } = await openBuilder();
    screen.pluginHost.notify("<b>Saved</b>", "success");
    await page.updateComplete;
    const message = page.shadowRoot.querySelector(
      '[role="status"].hax-ui-message',
    );
    expect(message.textContent.trim()).to.equal("<b>Saved</b>");
    expect(message.dataset.tone).to.equal("on");
    screen.pluginHost.setQuery({ view: "a" });
    expect(screen.pluginHost.query).to.deep.equal({ view: "a" });
    expect(el.__pageQuery).to.deep.equal({ view: "a" });
  });

  it("is drawn again after its settings are saved; the old one can't speak for the page", async () => {
    const { page, screen } = await openBuilder();
    page._values = { size: "l" };
    await page.saveSettings();
    await waitUntil(() => page._element && page._element !== screen);
    screen.pluginHost.setUnsaved(true);
    screen.pluginHost.notify("late");
    expect(page.__unsaved).to.equal(false);
    expect(page._screenMessage).to.equal(null);
  });

  it("is accessible", async () => {
    const { page, screen } = await openBuilder();
    screen.pluginHost.notify("Saved", "success");
    await page.updateComplete;
    await expect(page).to.be.accessible();
  });
});

/** a compare-sites screen, as optional-plugins/compare-sites answers it (trimmed) */
const SITES = {
  bio: "Biology (bio)",
  "bio-2": "Biology (bio-2)",
  chem: "Chemistry (chem)",
};
const LEFT = {
  label: "Biology (bio)",
  detail: "Cells, last edited 2026-07-03",
  source:
    "<p>Cells are small and alive.</p>\n<img src=x onerror=alert(1)>\n<p>End</p>",
};
const RIGHT = {
  label: "Biology (bio-2)",
  source: "<p>Cells are tiny.</p>\n<p>End</p>",
};
function compareScreen(query = {}) {
  return {
    title: "Compare sites",
    query: {
      sites: query.sites || "",
      ...(query.open ? { open: "p1|p1" } : {}),
    },
    blocks: [
      {
        type: "filters",
        fields: [
          {
            property: "sites",
            title: "Sites to compare",
            description: "Choose two or more.",
            inputMethod: "select",
            multiple: true,
            options: SITES,
          },
        ],
        values: { sites: query.sites || "" },
      },
      ...(query.open
        ? [{ type: "compare", caption: "Cells", left: LEFT, right: RIGHT }]
        : []),
      {
        type: "table",
        caption: "Pages that differ",
        columns: [{ key: "page", label: "Page" }],
        rows: [{ key: "p1|p1", page: "Cells" }],
        rowKey: "key",
        rowAction: { label: "Side by side", param: "open" },
      },
    ],
  };
}

describe("haxcms-system-plugin-page: comparing (haxtheweb/issues#1210)", () => {
  let calls;
  let page;
  const find = (root, sel) => root.shadowRoot.querySelector(sel);
  const boxes = (picker) => [
    ...picker.shadowRoot.querySelectorAll(
      'simple-fields-field[type="checkbox"]',
    ),
  ];

  beforeEach(async () => {
    calls = [];
    page = await fixture(
      html`<haxcms-system-plugin-page
        .plugin="${{
          id: "compare-sites",
          title: "Compare sites",
          status: "active",
          admin: { screen: { operation: "compareSitesScreen" } },
        }}"
        .api="${{
          makeCall: async () => ({ status: 200, data: { fields: [] } }),
          callPluginOperation: async (plugin, operation, options) => {
            calls.push(options.query);
            return { status: 200, data: compareScreen(options.query) };
          },
        }}"
      ></haxcms-system-plugin-page>`,
    );
    await waitUntil(() => find(page, "haxcms-plugin-multi-select"));
    await waitUntil(() =>
      globalThis.customElements.get("haxcms-plugin-multi-select"),
    );
    await find(page, "haxcms-plugin-multi-select").updateComplete;
  });

  /** the control inside a simple-fields-field, as a person uses it */
  async function control(field) {
    await waitUntil(() => find(field, "input"));
    return find(field, "input");
  }
  async function type(field, text) {
    const input = await control(field);
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
  }

  async function openPicker() {
    const picker = find(page, "haxcms-plugin-multi-select");
    find(picker, ".opener").click();
    await picker.updateComplete;
    return picker;
  }
  async function openCompare() {
    find(page, '[data-testid="haxcms-system-plugin-page-row-action"]').click();
    await waitUntil(() => find(page, "haxcms-plugin-compare"));
    await waitUntil(() =>
      globalThis.customElements.get("haxcms-plugin-compare"),
    );
    const compare = find(page, "haxcms-plugin-compare");
    await compare.updateComplete;
    return compare;
  }

  it("picks several from checkboxes and sends their keys joined with commas", async () => {
    const picker = await openPicker();
    expect(find(picker, ".opener").getAttribute("aria-expanded")).to.equal(
      "true",
    );
    expect(boxes(picker).map((b) => b.label)).to.eql([
      "Biology (bio-2)",
      "Biology (bio)",
      "Chemistry (chem)",
    ]);
    (await control(boxes(picker)[0])).click();
    await waitUntil(() => page._filters.sites === "bio-2");
    await picker.updateComplete;
    (await control(boxes(picker)[1])).click();
    await waitUntil(() => page._filters.sites === "bio-2,bio");
    await picker.updateComplete;
    expect(find(picker, "#count").textContent).to.equal("2 chosen");
    // nothing is asked of the plugin until Apply
    expect(calls.length).to.equal(1);
    find(page, ".filters").requestSubmit();
    await waitUntil(() => calls.length === 2);
    expect(calls[1].sites).to.equal("bio-2,bio");
  });

  it("a choice can be taken back below the list, and one it does not offer is ignored", async () => {
    const picker = find(page, "haxcms-plugin-multi-select");
    picker.value = "bio,nope,chem";
    await picker.updateComplete;
    const chips = picker.shadowRoot.querySelectorAll(".hax-ui-chip");
    expect(chips.length).to.equal(2);
    expect(chips[0].getAttribute("aria-label")).to.equal(
      "Remove Biology (bio)",
    );
    chips[0].click();
    await picker.updateComplete;
    expect(picker.value).to.equal("chem");
    expect(picker.shadowRoot.activeElement).to.equal(find(picker, ".opener"));
  });

  it("Escape closes the list only, and focus goes back to its button", async () => {
    const picker = await openPicker();
    let reached = false;
    page.addEventListener("keydown", () => {
      reached = true;
    });
    const key = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    find(picker, "#panel").dispatchEvent(key);
    await picker.updateComplete;
    expect(find(picker, "#panel").hidden).to.equal(true);
    expect(key.defaultPrevented).to.equal(true);
    expect(reached).to.equal(false);
    expect(picker.shadowRoot.activeElement).to.equal(find(picker, ".opener"));
  });

  it("a click beside a checkbox keeps the list open; focus leaving closes it", async () => {
    const picker = await openPicker();
    const panel = find(picker, "#panel");
    expect(find(picker, "[role=status]").textContent.trim()).to.equal("");
    // where focus goes when what was clicked cannot take it
    panel.focus();
    await picker.updateComplete;
    expect(picker.shadowRoot.activeElement).to.equal(panel);
    expect(panel.hidden).to.equal(false);
    find(page, ".filters button[type=submit]").focus();
    await picker.updateComplete;
    expect(panel.hidden).to.equal(true);
  });

  it("a long list can be searched", async () => {
    const picker = find(page, "haxcms-plugin-multi-select");
    picker.options = Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [`s${i}`, `Site ${i}`]),
    );
    await openPicker();
    // by number, not 0, 1, 10, 11, 2
    expect(boxes(picker)[2].label).to.equal("Site 2");
    const search = find(picker, 'simple-fields-field[type="search"]');
    await type(search, "site 11");
    await waitUntil(() => boxes(picker).length === 1);
    await type(search, "zebra");
    await waitUntil(() => boxes(picker).length === 0);
    expect(find(picker, "[role=status]").textContent).to.contain(
      "Nothing in the list matches.",
    );
    // what is typed here is not the filter's value
    expect(page._filters.sites).to.equal("");
  });

  it("a row opens the comparison, marks what only one side says and takes focus", async () => {
    const compare = await openCompare();
    await waitUntil(
      () => page.shadowRoot.activeElement === find(page, ".compare-block"),
    );
    const marks = (i) =>
      [
        ...compare.shadowRoot
          .querySelectorAll(".body")
          [i].querySelectorAll("mark"),
      ]
        .map((m) => m.textContent.trim())
        .join(" ");
    expect(marks(0)).to.equal("small and alive.");
    expect(marks(1)).to.equal("tiny.");
  });

  it("shows the HTML as text, never as HTML", async () => {
    const compare = await openCompare();
    const [, source] =
      compare.shadowRoot.querySelectorAll(".hax-ui-seg button");
    source.click();
    await compare.updateComplete;
    expect(source.getAttribute("aria-pressed")).to.equal("true");
    expect(find(compare, ".body").textContent).to.contain("onerror=alert(1)");
    expect(find(compare, ".body img")).to.equal(null);
  });

  it("copies one side's HTML and says so, or says it could not", async () => {
    const compare = await openCompare();
    const written = [];
    const clipboard = Object.getOwnPropertyDescriptor(
      globalThis.navigator,
      "clipboard",
    );
    let fail = false;
    Object.defineProperty(globalThis.navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text) => {
          if (fail) {
            throw new Error("denied");
          }
          written.push(text);
        },
      },
    });
    try {
      const button = find(
        compare,
        '[aria-label="Copy HTML from Biology (bio)"]',
      );
      button.click();
      const status = find(compare, "[role=status]");
      await waitUntil(() => status.textContent.includes("Copied"));
      expect(written).to.eql([LEFT.source]);
      fail = true;
      button.click();
      await waitUntil(() => status.textContent.includes("could not"));
    } finally {
      if (clipboard) {
        Object.defineProperty(globalThis.navigator, "clipboard", clipboard);
      } else {
        delete globalThis.navigator.clipboard;
      }
    }
  });

  it("a side without the page says so and offers nothing to copy", async () => {
    const compare = await openCompare();
    compare.right = { label: "Chemistry (chem)", source: null };
    await compare.updateComplete;
    const sides = compare.shadowRoot.querySelectorAll(".side");
    expect(sides[0].querySelector("mark")).to.equal(null);
    expect(sides[0].textContent).to.contain("Cells are small and alive.");
    expect(sides[1].textContent).to.contain("This page is not here.");
    expect(sides[1].querySelector("button")).to.equal(null);
  });

  it("is accessible, open and closed", async () => {
    await openPicker();
    await openCompare();
    await expect(page).to.be.accessible();
  });
});

describe("haxcms-system-plugin-page: a form on a plugin's screen (haxtheweb/issues#3596)", () => {
  let terms;
  let sent;
  let refuse;

  const formScreen = (query = {}) => {
    const editing = terms.find((t) => t.uuid === query.edit);
    return {
      title: "Glossary",
      query: editing ? { edit: editing.uuid } : {},
      blocks: [
        {
          type: "form",
          id: editing ? "edit" : "add",
          title: editing ? `Edit ${editing.term}` : "Add a term",
          fields: [
            {
              property: "term",
              title: "Term",
              inputMethod: "textfield",
              required: true,
            },
            {
              property: "definition",
              title: "Definition",
              inputMethod: "textarea",
            },
          ],
          values: editing || {},
          body: editing ? { uuid: editing.uuid } : {},
          operation: "glossarySave",
          label: editing ? "Save term" : "Add term",
          ...(editing ? { param: "edit" } : {}),
        },
        {
          type: "table",
          caption: "Terms",
          columns: [{ key: "term", label: "Term" }],
          rows: terms,
          rowKey: "uuid",
          rowAction: { label: "Edit", param: "edit" },
        },
      ],
    };
  };

  async function openForm() {
    terms = [
      { uuid: "a", term: "API", definition: "One" },
      { uuid: "b", term: "CSS", definition: "Two" },
    ];
    sent = [];
    refuse = "";
    globalThis.AppHaxAPI = {
      instance: {
        async makeCall() {
          return {};
        },
        async callPluginOperation(plugin, operation, options) {
          if (operation === "glossaryScreen") {
            return { status: 200, data: formScreen(options.query) };
          }
          sent.push([operation, options.body]);
          return refuse
            ? { status: 409, data: { error: refuse } }
            : { status: 200, data: { message: "Saved it" } };
        },
      },
    };
    const page = await fixture(
      html`<haxcms-system-plugin-page
        scope="site"
        .plugin="${{
          id: "glossary",
          title: "Glossary",
          status: "active",
          enabled: true,
          enableScopes: ["site"],
          admin: {
            panel: { title: "Glossary" },
            screen: { operation: "glossaryScreen" },
          },
        }}"
      ></haxcms-system-plugin-page>`,
    );
    await waitUntil(() => page._screenState === "ready");
    await page.updateComplete;
    return page;
  }
  const form = (page) => page.shadowRoot.querySelector("form.record");
  const field = (page, name) =>
    form(page).querySelector(`[data-property="${name}"]`);
  const type = async (page, name, value) => {
    field(page, name).dispatchEvent(
      new CustomEvent("value-changed", { detail: { value } }),
    );
    await page.updateComplete;
  };
  const send = (page) =>
    form(page).dispatchEvent(new Event("submit", { cancelable: true }));
  const message = (page) => {
    const p = page.shadowRoot.querySelector(".hax-ui-message:not([hidden])");
    return p ? p.textContent.trim() : "";
  };

  afterEach(() => {
    delete globalThis.AppHaxAPI;
  });

  it("sends the fields to the operation and starts over", async () => {
    const page = await openForm();
    expect(form(page).textContent).to.include("Add a term");
    expect(form(page).querySelector("button simple-icon-lite")).to.exist;
    await type(page, "term", "HTML");
    await type(page, "definition", "Pages");
    expect(page.__unsaved, "leaving asks first").to.be.true;
    send(page);
    await waitUntil(() => message(page) === "Saved it");
    expect(sent).to.deep.equal([
      ["glossarySave", { term: "HTML", definition: "Pages" }],
    ]);
    await waitUntil(() => page._screenState === "ready");
    await page.updateComplete;
    expect(field(page, "term").value).to.equal("");
    expect(page.__unsaved).to.be.false;
  });

  it("asks for a required field and sends nothing", async () => {
    const page = await openForm();
    await type(page, "term", "  ");
    send(page);
    await page.updateComplete;
    expect(sent).to.deep.equal([]);
    expect(message(page)).to.equal("Term is needed.");
  });

  it("keeps what was typed when the plugin refuses it", async () => {
    const page = await openForm();
    refuse = '"api" is already in the glossary';
    await type(page, "term", "api");
    send(page);
    await waitUntil(() => message(page) === refuse);
    expect(field(page, "term").value).to.equal("api");
  });

  it("opens a row in the form, sends its id, and never mixes two rows' drafts", async () => {
    const page = await openForm();
    const edits = () => [
      ...page.shadowRoot.querySelectorAll(
        '[data-testid="haxcms-system-plugin-page-row-action"]',
      ),
    ];
    edits()[0].click();
    await waitUntil(() => form(page).textContent.includes("Edit API"));
    expect(field(page, "definition").value).to.equal("One");
    await type(page, "definition", "Changed");
    edits()[1].click();
    await waitUntil(() => form(page).textContent.includes("Edit CSS"));
    expect(field(page, "definition").value).to.equal("Two");
    send(page);
    await waitUntil(() => sent.length === 1);
    expect(sent[0][1]).to.deep.equal({
      uuid: "b",
      term: "CSS",
      definition: "Two",
    });
    await waitUntil(() => form(page).textContent.includes("Add a term"));
  });

  it("Cancel goes back to an empty form", async () => {
    const page = await openForm();
    page.shadowRoot
      .querySelector('[data-testid="haxcms-system-plugin-page-row-action"]')
      .click();
    await waitUntil(() => form(page).textContent.includes("Edit API"));
    form(page).querySelector("button.ghost").click();
    await waitUntil(() => form(page).textContent.includes("Add a term"));
    expect(sent).to.deep.equal([]);
  });

  it("is accessible", async () => {
    const page = await openForm();
    await expect(page).to.be.accessible();
  });
});
