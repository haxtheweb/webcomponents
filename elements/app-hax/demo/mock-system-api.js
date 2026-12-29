/**
 * app-hax DEMO ONLY: an in-page fake of the HAXcms system API.
 *
 * Loaded by demo/index.html as a classic script BEFORE app-hax boots. Nothing
 * in app-hax.js or lib/ imports this file, so production builds never see it.
 * It wraps globalThis.fetch and answers only requests under MOCK_BASE; every
 * other request (fixtures, modules, images) passes through untouched.
 *
 * Why in-page instead of static JSON files: app-hax discovers @system/*
 * operations from <systemApiBasePath>/openapi.json and then calls them with
 * their real methods (POST / PATCH / DELETE) and real auth headers. A static
 * host (dev server, Vercel PR previews) can't answer those, and a mock that
 * skips the OpenAPI bootstrap would not exercise the real client code path.
 *
 * What it imitates (shapes follow haxcms-nodejs):
 *   - session/login        any username + non-empty password signs in;
 *                          password "wrong" returns 401 to test the error UI
 *   - session/connection-test + refresh  rehydrate from sessionStorage, the
 *                          stand-in for the HttpOnly refresh cookie
 *   - session/logout       clears the session
 *   - every other route    enforces Bearer JWT + X-HAXCMS-User-Token exactly
 *                          as the system spec declares, so a logged-out UI
 *                          still gets 401s the way it would in production
 *
 * URL switches:
 *   ?demo-login=auto   start signed in (skips the login modal)
 *   ?demo-login=reset  start signed out (clears any stored demo session)
 *   ?demo-sites=empty  start with no sites (empty dashboard state)
 *   ?demo-latency=ms   delay every mocked response (exposes ordering races)
 *   ?demo-notify=toast add a finished job notification that toasts
 *   ?demo-waypoints=off  offer no Waypoints ("Where it goes" stays hidden);
 *                      =fail makes GitHub Pages fail once to show Try again
 *   ?demo-kit-plugins=fail  creating from the Club Website Kit leaves its first
 *                      plugin off, to show the success step's note
 *   ?demo-jwt-ttl=sec  access token lifetime (default 900; jwt-login refreshes
 *                      proactively 60s before exp, so try 75)
 *   ?demo-fail=a,b     force failures: "refresh" (refresh 401s), "logout"
 *                      (logout 500s and keeps the session), "lockout" (login
 *                      answers 429 + Retry-After like the brute-force guard)
 *                      or "login-offline" (login fails like a dropped network)
 *                      or "validate" (connection-test always 401s, as when the
 *                      browser drops the refresh cookie after a good login)
 *                      or "import" (every importer answers 500, to show the
 *                      dashboard's import failure toast)
 *
 * Extend > Plugins in system settings reads an in-page plugin registry with
 * every dependency case (see "plugins" below); reload the page to reset it.
 * Configure opens a plugin's page: Log has settings and its screen (entries
 * to page, filter, delete and export), Page feedback has settings only, and
 * PokéAPI is on but waiting on an API key until one is saved there.
 *
 * From devtools or a test: AppHaxDemoMockApi.expireNow() makes the current
 * access token fail with 401 (as if it expired) while the "refresh cookie"
 * stays valid, which drives the reactive refresh path.
 */
(function () {
  "use strict";
  const script = globalThis.document && globalThis.document.currentScript;
  const scriptUrl = new URL(
    script && script.src ? script.src : "mock-system-api.js",
    globalThis.location.href,
  );
  // belt and braces: refuse to install anywhere but a demo folder
  if (scriptUrl.pathname.indexOf("/demo/") === -1) {
    console.warn("app-hax mock system API refused: not loaded from /demo/");
    return;
  }
  const DEMO_DIR = new URL("./", scriptUrl).pathname;
  const SPEC_BASE = "/system/api/v1";
  const MOCK_BASE = `${DEMO_DIR}mock-api${SPEC_BASE}`;
  const SESSION_KEY = "app-hax-demo-session";
  const realFetch = globalThis.fetch.bind(globalThis);
  const params = new URLSearchParams(globalThis.location.search);
  const JWT_TTL_SECONDS = parseInt(params.get("demo-jwt-ttl"), 10) || 15 * 60;
  const LATENCY_MS = parseInt(params.get("demo-latency"), 10) || 0;
  const FAIL = (params.get("demo-fail") || "")
    .split(",")
    .map((v) => v.trim())
    .filter((v) => v !== "");

  // ---------------------------------------------------------------------------
  // session (sessionStorage plays the role of the HttpOnly refresh cookie)
  // ---------------------------------------------------------------------------
  function b64url(value) {
    return globalThis
      .btoa(unescape(encodeURIComponent(JSON.stringify(value))))
      .replace(/=+$/, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
  }
  function randomId() {
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
  // unsigned but well formed, so jwt-login can read exp for proactive refresh
  function mintJwt(user) {
    const now = Math.floor(Date.now() / 1000);
    return [
      b64url({ alg: "none", typ: "JWT" }),
      b64url({ user, iat: now, exp: now + JWT_TTL_SECONDS, demo: true }),
      "demo-signature",
    ].join(".");
  }
  function readSession() {
    try {
      const raw = globalThis.sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  function writeSession(session) {
    try {
      if (session) {
        globalThis.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else {
        globalThis.sessionStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // storage blocked: the session just won't survive a reload
    }
    return session;
  }
  function startSession(user) {
    return writeSession({
      user,
      jwt: mintJwt(user),
      userToken: `demo-user-token-${randomId()}`,
      siteToken: `demo-site-token-${randomId()}`,
    });
  }
  function rotateJwt(session) {
    session.jwt = mintJwt(session.user);
    session.expired = false;
    return writeSession(session);
  }
  // the access token is unusable once its exp passes or expireNow() ran
  function jwtUsable(session, bearer) {
    if (!session || !bearer || bearer !== session.jwt || session.expired) {
      return false;
    }
    try {
      const payload = JSON.parse(
        decodeURIComponent(
          escape(
            globalThis.atob(
              bearer.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"),
            ),
          ),
        ),
      );
      return payload.exp * 1000 > Date.now();
    } catch {
      return false;
    }
  }
  function sessionTokens(session) {
    return { userToken: session.userToken, siteToken: session.siteToken };
  }
  if (params.get("demo-login") === "reset") {
    writeSession(null);
  } else if (params.get("demo-login") === "auto" && !readSession()) {
    startSession("demo");
  }

  // ---------------------------------------------------------------------------
  // fixtures: the existing demo/*.json files, loaded once and kept in memory so
  // mutations (create, clone, archive, toggles) show up until the page reloads
  // ---------------------------------------------------------------------------
  const fixtureCache = {};
  function fixture(name) {
    if (!fixtureCache[name]) {
      fixtureCache[name] = realFetch(`${DEMO_DIR}${name}`)
        .then((r) => r.json())
        .catch(() => ({ status: 200, data: {} }));
    }
    return fixtureCache[name].then((d) => JSON.parse(JSON.stringify(d)));
  }
  let sitesState = null;
  // archived sites: the fixture's, plus any archived in this visit
  const archivedSites = [];
  let archivedLoaded = null;
  function loadArchived() {
    if (!archivedLoaded) {
      archivedLoaded = fixture("archivedSites.json").then((d) => {
        const items =
          d && d.data && Array.isArray(d.data.items) ? d.data.items : [];
        items.forEach((item) => archivedSites.push(item));
      });
    }
    return archivedLoaded;
  }
  async function sites() {
    if (!sitesState) {
      sitesState = await fixture(
        params.get("demo-sites") === "empty" ? "sitesEmpty.json" : "sites.json",
      );
    }
    return sitesState;
  }
  function siteItems(state) {
    return state.data && Array.isArray(state.data.items)
      ? state.data.items
      : [];
  }
  function findSite(state, name) {
    return siteItems(state).find(
      (item) =>
        item.metadata && item.metadata.site && item.metadata.site.name === name,
    );
  }
  const settingsState = {};
  async function settings(key, fixtureName) {
    if (!settingsState[key]) {
      settingsState[key] = fixtureName
        ? await fixture(fixtureName)
        : { status: 200, data: {} };
    }
    return settingsState[key];
  }
  function patchSettings(state, body) {
    const patch = body && typeof body === "object" ? body : {};
    state.data = Object.assign({}, state.data, patch.data || patch);
    return state;
  }

  // ---------------------------------------------------------------------------
  // routes. `security` mirrors the haxcms-nodejs system spec so the client's
  // registry resolves the same headers it would against a real backend.
  // ---------------------------------------------------------------------------
  const USER = [{ bearerAuth: [], userTokenHeader: [] }];
  const BEARER = [{ bearerAuth: [] }];
  const SITE = [{ siteTokenHeader: [] }];
  const OPEN = [];
  const ok = (data) => ({ status: 200, data });
  const routes = [];
  function route(method, path, operationId, security, handler) {
    routes.push({ method, path, operationId, security, handler });
  }

  // --- session ---------------------------------------------------------------
  async function login(req) {
    const body = req.body || {};
    const user = String(body.username || "").trim();
    const password = String(body.password || "");
    if (user === "" || password === "") {
      return [
        401,
        { status: 401, data: { message: "Authentication required" } },
      ];
    }
    // same status, header and body as the haxcms-nodejs brute-force guard
    if (FAIL.indexOf("lockout") !== -1) {
      return [
        429,
        {
          status: 429,
          data: {
            message: "Too many failed login attempts. Please try again later.",
          },
        },
        { "Retry-After": "60" },
      ];
    }
    // same status and body haxcms-nodejs sends for bad credentials
    if (password === "wrong") {
      return [
        401,
        { status: 401, data: { message: "Invalid username or password" } },
      ];
    }
    const session = startSession(user);
    return [
      200,
      Object.assign({ status: 200, jwt: session.jwt }, sessionTokens(session)),
    ];
  }
  async function refresh() {
    const session = readSession();
    if (!session || FAIL.indexOf("refresh") !== -1) {
      return [401, { status: 401, data: { message: "No refresh session" } }];
    }
    rotateJwt(session);
    return [
      200,
      Object.assign({ status: 200, jwt: session.jwt }, sessionTokens(session)),
    ];
  }
  async function connectionTest(req) {
    const session = readSession();
    if (!session || FAIL.indexOf("validate") !== -1) {
      return [401, { status: 401, authenticated: false }];
    }
    // a bearer that doesn't match is treated like an expired one: recover
    // from the "refresh cookie" and hand back a fresh token
    const refreshed = !jwtUsable(session, req.bearer);
    if (refreshed) {
      rotateJwt(session);
    }
    return [
      200,
      Object.assign(
        {
          status: 200,
          authenticated: true,
          refreshed,
          jwt: session.jwt,
          user: session.user,
        },
        sessionTokens(session),
      ),
    ];
  }
  route("POST", "/session/login", "sessionLogin", OPEN, login);
  route("GET", "/session/refresh", "sessionRefreshGet", OPEN, refresh);
  route("POST", "/session/refresh", "sessionRefreshPost", OPEN, refresh);
  route(
    "GET",
    "/session/connection-test",
    "sessionConnectionTestGet",
    OPEN,
    connectionTest,
  );
  route(
    "POST",
    "/session/connection-test",
    "sessionConnectionTestPost",
    OPEN,
    connectionTest,
  );
  route("POST", "/session/logout", "sessionLogout", OPEN, async () => {
    if (FAIL.indexOf("logout") !== -1) {
      return [500, { status: 500, data: { message: "Logout failed (demo)" } }];
    }
    writeSession(null);
    return [200, ok("logged out")];
  });
  async function userData(req) {
    const data = await fixture("getUserData.json");
    data.data.userName = req.session.user;
    return [200, data];
  }
  route("GET", "/session/user", "sessionUserGet", USER, userData);
  route("POST", "/session/user", "sessionUserPost", USER, userData);

  // --- sites -----------------------------------------------------------------
  route("GET", "/sites", "listSites", USER, async () => [200, await sites()]);
  route("POST", "/sites", "createSite", USER, async (req) => {
    const state = await sites();
    const created = await fixture("createSite.json");
    const site = (req.body && req.body.site) || {};
    const name = String(site.name || `demo-${randomId()}`).trim();
    created.data.id = randomId();
    created.data.title = name;
    if (created.data.metadata && created.data.metadata.site) {
      created.data.metadata.site.name = name;
      if (site.theme && created.data.metadata.theme) {
        created.data.metadata.theme.element = site.theme;
      }
    }
    siteItems(state).push(JSON.parse(JSON.stringify(created.data)));
    // the Kit plugins kept checked (haxtheweb/issues#3521); the club Kit
    // asks for some. ?demo-kit-plugins=fail refuses the first one
    const wanted = (req.body && req.body.build && req.body.build.plugins) || [];
    if (wanted.length) {
      const refuseFirst =
        new URLSearchParams(globalThis.location.search).get(
          "demo-kit-plugins",
        ) === "fail";
      created.data.plugins = {
        enabled: refuseFirst ? wanted.slice(1) : wanted,
        skipped: refuseFirst ? [{ id: wanted[0], reason: "refused" }] : [],
      };
    }
    return [200, created];
  });
  route("GET", "/sites/{siteName}", "siteInfoGet", USER, async (req) => {
    const site = findSite(await sites(), req.path.siteName);
    return site ? [200, ok(site)] : notFound("Site not found");
  });
  route("POST", "/sites/{siteName}/clone", "cloneSite", USER, async (req) => {
    const state = await sites();
    const source = findSite(state, req.path.siteName);
    if (!source) {
      return notFound("Site not found");
    }
    const copy = JSON.parse(JSON.stringify(source));
    const name = `${req.path.siteName}-copy`;
    copy.id = randomId();
    copy.title = `${source.title} (copy)`;
    copy.metadata.site.name = name;
    siteItems(state).push(copy);
    return [200, ok({ detail: "Site copied", name })];
  });
  route(
    "POST",
    "/sites/{siteName}/archive",
    "archiveSite",
    USER,
    async (req) => {
      const state = await sites();
      const items = siteItems(state);
      const index = items.indexOf(findSite(state, req.path.siteName));
      if (index === -1) {
        return notFound("Site not found");
      }
      await loadArchived();
      const archived = items.splice(index, 1)[0];
      // the archive keeps it, under name, name-1 ... like the backends
      let archivedName = req.path.siteName;
      for (
        let i = 1;
        archivedSites.some((a) => a.archivedName === archivedName);
        i++
      ) {
        archivedName = `${req.path.siteName}-${i}`;
      }
      archived.archivedName = archivedName;
      archived.metadata.site.status = Object.assign(
        {},
        archived.metadata.site.status || {},
        { archived: true },
      );
      archivedSites.push(archived);
      return [
        200,
        ok({ detail: "Site archived", name: req.path.siteName, archivedName }),
      ];
    },
  );
  // --- a site's address (haxtheweb/issues#3548) -------------------------------
  // the backends' rules, short: cleaned to a machine name, not taken or reserved
  function renameCheck(state, name, typed) {
    const newName = String(typed || "")
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "-")
      .replace(/^-|-$/g, "");
    let problem = "";
    if (typed && newName === "") {
      problem = "invalid";
    } else if (["files", "pages", "build", "assets"].includes(newName)) {
      problem = "reserved";
    } else if (newName === name) {
      problem = "same";
    } else if (newName && findSite(state, newName)) {
      problem = "taken";
    }
    return {
      name,
      newName,
      valid: newName !== "" && problem === "",
      problem,
      message: problem,
      notices: [{ type: "domain", value: "https://course.example.edu" }],
    };
  }
  route(
    "GET",
    "/sites/{siteName}/rename",
    "checkSiteRename",
    USER,
    async (req) => {
      const state = await sites();
      const typed = req.query ? req.query.newName : "";
      return [200, ok(renameCheck(state, req.path.siteName, typed))];
    },
  );
  route("POST", "/sites/{siteName}/rename", "renameSite", USER, async (req) => {
    const state = await sites();
    const site = findSite(state, req.path.siteName);
    if (!site) {
      return notFound("Site not found");
    }
    const check = renameCheck(state, req.path.siteName, req.body.newName);
    if (!check.valid) {
      return [400, { status: 400, data: check }];
    }
    site.metadata.site.name = check.newName;
    if (typeof site.slug === "string") {
      site.slug = site.slug.replace(/[^/]+\/?$/, `${check.newName}/`);
    }
    return [
      200,
      ok({
        name: check.newName,
        previousName: check.name,
        redirect: req.body.redirect !== false,
        notices: check.notices,
      }),
    ];
  });
  // --- notifications (haxtheweb/issues#3172) ---------------------------------
  // the same items haxcms-nodejs src/lib/notifications.js lists: page check
  // findings from the site fixtures, the release welcome and today's tip,
  // with What's New and tips read from the shipped lib/whats-new files.
  // ?demo-notify=toast adds a finished job that toasts (as a long-running
  // job will, haxtheweb/issues#3460) to show the toast-to-notification link.
  const DEMO_VERSION = "26.12.0";
  function buildData(file) {
    return realFetch(new URL(`../lib/whats-new/${file}`, scriptUrl).href)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  }
  function tipOfTheDay(items) {
    const key = `${new Date().toISOString().slice(0, 10)}:`;
    let h = 0x811c9dc5;
    for (const byte of new TextEncoder().encode(key)) {
      h ^= byte;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return items.length ? items[h % items.length] : null;
  }
  route("GET", "/notifications", "listNotifications", USER, async () => {
    const state = await sites();
    const items = [];
    siteItems(state).forEach((site) => {
      const status =
        site.metadata && site.metadata.site && site.metadata.site.status;
      const check = status && status.pageCheck;
      if (!check || (check.state !== "fix" && check.state !== "check")) {
        return;
      }
      const fix = check.state === "fix";
      const count = Number(fix ? check.fix : check.check) || 0;
      items.push({
        id: `core.page-check/site.${site.id}`,
        source: "core.page-check",
        kind: "status",
        severity: fix ? "error" : "warning",
        title: site.title,
        description: `Page check: ${count} to ${fix ? "fix" : "review"}`,
        icon: fix ? "icons:error" : "icons:warning",
        fingerprint: check.state,
        dismiss: "snooze",
        counts: true,
        toast: false,
        action: { type: "link", href: site.slug },
        i18n: {
          description: fix ? "pageCheckFix" : "pageCheckReview",
          params: { count },
        },
      });
    });
    items.sort(
      (a, b) =>
        (a.severity === "error" ? 0 : 1) - (b.severity === "error" ? 0 : 1),
    );
    if (params.get("demo-notify") === "toast") {
      items.push({
        id: "demo.jobs/site-pdf",
        source: "demo.jobs",
        kind: "job",
        severity: "info",
        title: "Your site PDF is ready",
        description: "Course site · 42 pages",
        icon: "icons:file-download",
        fingerprint: "",
        dismiss: "forever",
        counts: true,
        toast: true,
        action: { type: "link", href: `${DEMO_DIR}index.html` },
        job: { state: "done" },
      });
    }
    const whatsNew = await buildData("whats-new.json");
    const release =
      whatsNew && whatsNew.releases && whatsNew.releases[0]
        ? whatsNew.releases[0]
        : null;
    if (release && release.uuid) {
      items.push({
        id: `core.release/welcome.${release.uuid}`,
        source: "core.release",
        kind: "announcement",
        severity: "info",
        title: `Welcome to HAX ${DEMO_VERSION}`,
        description: "See what's new in this release",
        icon: "icons:stars",
        fingerprint: "",
        dismiss: "forever",
        counts: true,
        toast: false,
        action: { type: "program", program: "whatsNew", args: {} },
        i18n: {
          title: "releaseWelcome",
          description: "releaseWelcomeDescription",
          params: { version: DEMO_VERSION },
        },
      });
    }
    const tips = await buildData("tips.json");
    const tip =
      tips && Array.isArray(tips.items) ? tipOfTheDay(tips.items) : null;
    if (tip) {
      items.push({
        id: "core.tips/tip-of-the-day",
        source: "core.tips",
        kind: "tip",
        severity: "info",
        title: "Tip of the day",
        description: tip.label,
        icon: "icons:lightbulb-outline",
        fingerprint: "",
        dismiss: "never",
        counts: false,
        toast: false,
        action: { type: "program", program: "tips", args: { uuid: tip.uuid } },
        i18n: { title: "tipOfTheDay" },
      });
    }
    return [200, ok({ items })];
  });
  route("GET", "/notifications/whats-new", "getWhatsNew", USER, async () => {
    const data = await buildData("whats-new.json");
    const release =
      data && data.releases && data.releases[0] ? data.releases[0] : null;
    return [
      200,
      ok({
        version: DEMO_VERSION,
        types: data && data.types ? data.types : [],
        release,
      }),
    ];
  });
  route("GET", "/notifications/tips", "getTips", USER, async () => {
    const data = await buildData("tips.json");
    const items = data && Array.isArray(data.items) ? data.items : [];
    const today = tipOfTheDay(items);
    return [
      200,
      ok({
        types: data && data.types ? data.types : [],
        items,
        today: today ? today.uuid : "",
      }),
    ];
  });
  // --- archived sites (haxtheweb/issues#3455) --------------------------------
  route("GET", "/archived-sites", "listArchivedSites", USER, async () => {
    await loadArchived();
    return [
      200,
      ok({
        id: "archived-sites",
        title: "Archived sites",
        metadata: { pageCount: 0 },
        items: JSON.parse(JSON.stringify(archivedSites)),
      }),
    ];
  });
  route(
    "POST",
    "/archived-sites/{archivedName}/restore",
    "restoreArchivedSite",
    USER,
    async (req) => {
      await loadArchived();
      const state = await sites();
      const index = archivedSites.findIndex(
        (a) => a.archivedName === req.path.archivedName,
      );
      if (index === -1) {
        return notFound("Site not found");
      }
      const site = archivedSites[index];
      const name = site.metadata.site.name;
      if (findSite(state, name)) {
        return [
          409,
          {
            status: 409,
            data: { message: `A site named "${name}" already exists` },
          },
        ];
      }
      archivedSites.splice(index, 1);
      delete site.archivedName;
      delete site.metadata.site.status.archived;
      siteItems(state).push(site);
      return [
        200,
        ok({
          detail: "Site restored",
          name,
          archivedName: req.path.archivedName,
        }),
      ];
    },
  );
  route(
    "POST",
    "/archived-sites/{archivedName}/download",
    "downloadArchivedSite",
    USER,
    async (req) => {
      await loadArchived();
      if (
        !archivedSites.some((a) => a.archivedName === req.path.archivedName)
      ) {
        return notFound("Site not found");
      }
      return [
        200,
        ok({
          link: `${DEMO_DIR}downloadSite.json`,
          name: `${req.path.archivedName}.zip`,
        }),
      ];
    },
  );
  route(
    "POST",
    "/sites/{siteName}/download",
    "downloadSite",
    USER,
    async (req) => [
      200,
      ok({
        link: `${DEMO_DIR}downloadSite.json`,
        name: `${req.path.siteName}.zip`,
      }),
    ],
  );
  route(
    "POST",
    "/sites/{siteName}/download-skeleton",
    "downloadSiteSkeleton",
    USER,
    async (req) => [
      200,
      ok({
        link: `${DEMO_DIR}skeletons/online-course.json`,
        name: `${req.path.siteName}-skeleton.json`,
      }),
    ],
  );
  route(
    "POST",
    "/sites/{siteName}/save-as-template",
    "saveSiteAsTemplate",
    USER,
    async (req) => [
      200,
      ok({
        saved: true,
        name: req.path.siteName,
        message: "Saved as template (demo)",
      }),
    ],
  );

  // --- system configuration ----------------------------------------------------
  route("GET", "/status", "systemStatusGet", USER, async () => [
    200,
    await fixture("connectionSettings.json"),
  ]);
  route("GET", "/system/version", "systemVersionGet", USER, async () => [
    200,
    ok({ version: "26.0.0" }),
  ]);
  route("GET", "/entities", "systemEntitiesGet", USER, async () => [
    200,
    ok([]),
  ]);
  route("GET", "/schemas", "systemSchemasGet", USER, async () => [200, ok([])]);

  // --- plugins (the registry and enable / disable) -----------------------------
  // Shapes and refusals follow spec/03 in haxtheweb/haxcms-plugins: enable
  // answers 409 with `dependencies` when what it requires is off, disable
  // answers 409 with `dependents` while something on needs it, required,
  // locked and blocked plugins answer 409, an unknown id 404. The list below
  // is chosen to show each case in Extend > Plugins:
  //   lti            needs oauth-keys, which is not installed (cannot turn on)
  //   answer-guard   needs lti, so it is missing oauth-keys too
  //   comments       needs comments-store (turning it on asks to turn that on)
  //                  and works well with notify-editors (offered, optional)
  //   poll-results   quick-poll is on and needs it (cannot turn off)
  //   outline / log  required by HAX / kept on by the deployment
  //   comments, comments-store, site-announcement
  //                  shipped with HAXcms, off until enabled (Optional tier);
  //                  the rest are Installed (system-contrib)
  //   stripe-buy-button  blocked by the deployment
  //   rsync-deploy   needs commands, which this demo (a browser) doesn't have,
  //                  so it can't be turned on (spec/14)
  //   quick-poll     limited here: no visitor can reach a demo in a browser
  //   pokeapi        on but waiting on a setting (inactive)
  //   importer-grav  turning it on fails, to show a failed save
  // State lives for the page; reload to start over.
  const pluginState = [
    {
      id: "outline",
      title: "Outline",
      description: "Bulk outline changes and page moves.",
      version: "26.12.0",
      tier: "system-core",
      enabled: true,
      required: true,
    },
    {
      id: "log",
      title: "Log",
      description:
        "Keeps a history of server-side warnings and errors from HAXcms and its plugins.",
      version: "26.12.0",
      tier: "system-core",
      enabled: true,
      locked: true,
      admin: {
        panel: { title: "Log", group: "Administration" },
        screen: { operation: "logScreen" },
      },
    },
    {
      id: "compare-sites",
      title: "Compare sites",
      description:
        "Compares two or more sites page by page, to help tell which one is the current one.",
      version: "1.0.0",
      tier: "system-optional",
      enabled: true,
      admin: {
        panel: { title: "Compare sites", group: "Content" },
        screen: { operation: "compareSitesScreen" },
      },
    },
    {
      id: "page-feedback",
      title: "Page feedback",
      description: "Was this page helpful? with an inbox for editors.",
      version: "1.2.0",
      enabled: true,
      suggests: ["notify-editors"],
      admin: { panel: { title: "Page feedback", group: "Engagement" } },
    },
    {
      id: "quick-poll",
      title: "Quick poll",
      description: "A server-counted poll block with results for editors.",
      version: "0.4.0",
      enabled: true,
      dependencies: ["poll-results"],
      limited: [
        {
          key: "backend.visitors",
          message:
            "Needs a backend that visitors and other services can reach, which the browser does not have",
        },
      ],
    },
    {
      id: "poll-results",
      title: "Poll results",
      description: "Stores poll answers and counts them.",
      version: "0.4.0",
      enabled: true,
    },
    {
      id: "comments",
      title: "Page comments",
      description: "Signed-in readers comment on pages; editors moderate.",
      version: "0.9.0",
      tier: "system-optional",
      enabled: false,
      dependencies: ["comments-store@^0.9"],
      suggests: ["notify-editors"],
    },
    {
      id: "comments-store",
      title: "Comment storage",
      description: "Keeps comment threads per page.",
      version: "0.9.1",
      tier: "system-optional",
      enabled: false,
    },
    {
      id: "notify-editors",
      title: "Notify editors",
      description: "Puts new feedback and comments in the editors' bell.",
      version: "0.3.0",
      enabled: false,
    },
    {
      id: "site-announcement",
      title: "Site announcement",
      description: "A banner across every page of a site.",
      version: "1.0.0",
      tier: "system-optional",
      enabled: false,
      suggests: ["page-feedback"],
    },
    {
      id: "lti",
      title: "LTI 1.3",
      description: "Launch HAXcms sites from a learning management system.",
      version: "0.2.0",
      enabled: false,
      dependencies: ["oauth-keys"],
    },
    {
      id: "answer-guard",
      title: "Answer guard",
      description: "Speed bumps for AI answering questions on course sites.",
      version: "0.1.0",
      enabled: false,
      dependencies: ["lti"],
    },
    {
      id: "pokeapi",
      title: "PokéAPI cards",
      description: "Interactive cards from a public API.",
      version: "0.1.0",
      enabled: true,
      unmet: [{ key: "settings.apiKey", message: "Set API key" }],
    },
    {
      id: "stripe-buy-button",
      title: "Stripe buy button",
      description: "A Stripe Buy Button block.",
      version: "0.1.0",
      enabled: false,
      blocked: true,
    },
    {
      id: "rsync-deploy",
      title: "rsync deploy",
      description: "Copies the site to your own web server with rsync.",
      version: "0.1.0",
      enabled: false,
      targets: { server: "full", desktop: "full", cli: "full", browser: "no" },
      unfit: [
        {
          key: "backend.process",
          message:
            "Needs running commands on the machine, which the browser does not have",
        },
      ],
    },
    {
      id: "importer-grav",
      title: "Grav importer",
      description: "Imports a GravCMS site.",
      version: "0.1.0",
      enabled: false,
    },
  ];
  const pluginRef = (ref) => String(ref || "").split("@")[0];
  function pluginById(id) {
    return pluginState.find((p) => p.id === id) || null;
  }
  function pluginEntry(p) {
    const deps = (p.dependencies || []).map(pluginRef);
    const dependents = pluginState
      .filter((o) => (o.dependencies || []).map(pluginRef).includes(p.id))
      .map((o) => o.id);
    const missing = deps.filter((d) => !pluginById(d));
    const unmet = (p.unmet || []).filter(
      (u) => !(u.key === "settings.apiKey" && pluginSecretSet(p.id, "apiKey")),
    );
    missing.forEach((d) =>
      unmet.push({ key: `dependency.${d}`, message: `${d} is not installed` }),
    );
    let status = "available";
    if (p.blocked) {
      status = "refused";
    } else if (p.enabled) {
      status = unmet.length ? "inactive" : "active";
    }
    return {
      id: p.id,
      title: p.title,
      description: p.description,
      settingsForm: !!(
        pluginSettings[p.id] && pluginSettings[p.id].fields.length
      ),
      admin: p.admin || null,
      version: p.version,
      tier: p.tier || "system-contrib",
      kind: "plugin",
      status: status,
      reason: p.blocked ? "Blocked by this deployment" : null,
      enabled: !!p.enabled,
      required: !!p.required,
      locked: !!p.locked,
      blocked: !!p.blocked,
      unmet: unmet,
      limited: p.limited || [],
      unfit: p.unfit || [],
      needs: ["backend"],
      targets: p.targets || {
        server: "full",
        desktop: "full",
        browser: "full",
      },
      staticCapable: false,
      dependencies: p.dependencies || [],
      dependents: dependents,
      suggests: p.suggests || [],
      scope: p.enabled ? "system" : null,
      sites: [],
    };
  }
  const refuse = (status, message, extra) => [
    status,
    { status, data: Object.assign({ message }, extra || {}) },
  ];
  route("GET", "/plugins", "listSystemPlugins", USER, async () => [
    200,
    ok(pluginState.map(pluginEntry)),
  ]);
  route(
    "POST",
    "/plugins/{plugin}/enable",
    "enableSystemPlugin",
    USER,
    async (req) => {
      const p = pluginById(req.path.plugin);
      if (!p) {
        return refuse(404, "Plugin not installed");
      }
      if (p.blocked) {
        return refuse(409, "This deployment blocks this plugin");
      }
      if (p.unfit) {
        return refuse(
          409,
          `this plugin cannot run here: ${p.unfit[0].message}`,
          { unmet: p.unfit },
        );
      }
      const off = (p.dependencies || [])
        .map(pluginRef)
        .filter((d) => !pluginById(d) || !pluginById(d).enabled);
      if (off.length) {
        return refuse(409, `Turn on first: ${off.join(", ")}`, {
          dependencies: off,
        });
      }
      if (p.id === "importer-grav") {
        return refuse(
          500,
          "its install hook failed: grav.yaml could not be read (demo)",
        );
      }
      p.enabled = true;
      return [200, ok(pluginEntry(p))];
    },
  );
  route(
    "POST",
    "/plugins/{plugin}/disable",
    "disableSystemPlugin",
    USER,
    async (req) => {
      const p = pluginById(req.path.plugin);
      if (!p) {
        return refuse(404, "Plugin not installed");
      }
      if (p.required || p.locked) {
        return refuse(409, "This plugin cannot be turned off");
      }
      const holding = pluginState
        .filter(
          (o) =>
            o.enabled && (o.dependencies || []).map(pluginRef).includes(p.id),
        )
        .map((o) => o.id);
      if (holding.length) {
        return refuse(409, `Turn off first: ${holding.join(", ")}`, {
          dependents: holding,
        });
      }
      p.enabled = false;
      return [200, ok(pluginEntry(p))];
    },
  );
  // --- plugin settings and screens (spec/07 7.1a) ------------------------------
  // Configure opens a plugin's page: its settings form (GET / POST
  // .../plugins/{plugin}/settings; a secret field is never sent back, only
  // whether it is set) and, for the log and Compare sites, its screen. Their
  // own operations are served only through each one's plugin document
  // (.../plugins/log/openapi.json), the way a real backend mounts them, so the
  // client's discovery path runs.
  const WITH_OPERATIONS = ["log", "compare-sites"];
  const ownOperation = (r, id) => r.path.indexOf(`/plugins/${id}/`) === 0;
  const pluginSettings = {
    log: {
      scope: "system",
      fields: [
        {
          property: "maxEntries",
          title: "Entries to keep",
          description: "Oldest entries are dropped beyond this",
          inputMethod: "number",
        },
        {
          property: "level",
          title: "Lowest level kept",
          description:
            "Warnings and errors by default; info keeps everything, for watching a local install while you work",
          inputMethod: "select",
          options: { info: "Info", warn: "Warnings", error: "Errors" },
        },
      ],
      values: { maxEntries: 2000, level: "warn" },
      secrets: {},
    },
    "page-feedback": {
      scope: "system",
      fields: [
        {
          property: "question",
          title: "Question asked",
          description: "Shown under every page",
          inputMethod: "textfield",
        },
        {
          property: "allowComments",
          title: "Ask why when someone answers no",
          inputMethod: "boolean",
        },
      ],
      values: { question: "Was this page helpful?", allowComments: true },
      secrets: {},
    },
    pokeapi: {
      scope: "system",
      fields: [
        {
          property: "apiKey",
          title: "API key",
          description: "Needed before the cards can load",
          inputMethod: "textfield",
          required: true,
          "x-secret": true,
        },
        {
          property: "cardsPerRow",
          title: "Cards per row",
          inputMethod: "number",
        },
      ],
      values: { cardsPerRow: 3 },
      secrets: {},
    },
  };
  function pluginSecretSet(id, key) {
    const s = pluginSettings[id];
    return !!(s && s.secrets[key]);
  }
  function settingsView(p) {
    const s = pluginSettings[p.id];
    const values = Object.assign({}, s.values);
    s.fields.forEach((f) => {
      if (f["x-secret"]) {
        values[f.property] = { secret: true, set: !!s.secrets[f.property] };
      }
    });
    const entry = pluginEntry(p);
    return {
      id: p.id,
      scope: s.scope,
      fields: s.fields,
      values,
      status: entry.status,
      unmet: entry.unmet,
    };
  }
  route(
    "GET",
    "/plugins/{plugin}/settings",
    "getSystemPluginSettings",
    USER,
    async (req) => {
      const p = pluginById(req.path.plugin);
      if (!p || !pluginSettings[p.id]) {
        return refuse(404, "Plugin not installed");
      }
      return [200, ok(settingsView(p))];
    },
  );
  route(
    "POST",
    "/plugins/{plugin}/settings",
    "saveSystemPluginSettings",
    USER,
    async (req) => {
      const p = pluginById(req.path.plugin);
      if (!p || !pluginSettings[p.id] || !p.enabled) {
        return refuse(404, "Plugin not installed");
      }
      const s = pluginSettings[p.id];
      const values = (req.body && req.body.values) || {};
      s.fields.forEach((f) => {
        if (!Object.prototype.hasOwnProperty.call(values, f.property)) {
          return;
        }
        const v = values[f.property];
        if (f["x-secret"]) {
          // empty keeps what is saved
          if (v !== "" && v !== null && v !== undefined) {
            s.secrets[f.property] = String(v);
          }
        } else {
          s.values[f.property] = v;
        }
      });
      return [200, ok(settingsView(p))];
    },
  );

  // the log's entries: a mix of levels and sources, newest first on screen
  const LOG_SOURCES = ["core", "quick-poll", "page-feedback", "pokeapi"];
  const LOG_MESSAGES = [
    "saveOutline took 2.4s for 180 pages",
    "PokéAPI answered 429: too many requests",
    "page.before.save hook timed out after 5000ms",
    "upload refused: file type not allowed (.exe)",
    "theme custom-build missing, fell back to clean-one",
    "<script>alert('a log message is only ever text')</script>",
  ];
  const logState = { next: 1, items: [] };
  for (let i = 0; i < 64; i++) {
    logState.items.push({
      id: logState.next++,
      time: new Date(Date.now() - (64 - i) * 37 * 60000).toISOString(),
      level: i % 7 === 0 ? "error" : i % 3 === 0 ? "info" : "warn",
      plugin: LOG_SOURCES[i % LOG_SOURCES.length],
      message: LOG_MESSAGES[i % LOG_MESSAGES.length],
    });
  }
  const LOG_RANK = { info: 0, warn: 1, error: 2 };
  function logFilters(q) {
    const f = {};
    if (q.level && LOG_RANK[q.level] !== undefined) f.level = q.level;
    if (q.plugin) f.plugin = String(q.plugin);
    if (q.q) f.q = String(q.q);
    return f;
  }
  function logMatching(f) {
    return logState.items.filter(
      (e) =>
        (!f.level || LOG_RANK[e.level] >= LOG_RANK[f.level]) &&
        (!f.plugin || e.plugin === f.plugin) &&
        (!f.q || e.message.toLowerCase().indexOf(f.q.toLowerCase()) !== -1),
    );
  }
  function logScreen(q) {
    const f = logFilters(q);
    const pageSize =
      [25, 50, 100].indexOf(Number(q.pageSize)) !== -1
        ? Number(q.pageSize)
        : 25;
    const all = logMatching(f).slice().reverse();
    const pages = Math.max(1, Math.ceil(all.length / pageSize));
    const page = Math.min(Math.max(1, parseInt(q.page, 10) || 1), pages);
    const count = (lvl) => logState.items.filter((e) => e.level === lvl).length;
    const values = {
      level: f.level || "",
      plugin: f.plugin || "",
      q: f.q || "",
    };
    return {
      title: "Log",
      description:
        "Server-side warnings and errors from HAXcms and its plugins, newest first.",
      query: Object.assign({}, values, { page, pageSize }),
      blocks: [
        {
          type: "stats",
          items: [
            { label: "Entries", value: logState.items.length },
            { label: "Errors", value: count("error"), level: "error" },
            { label: "Warnings", value: count("warn"), level: "warning" },
          ],
        },
        {
          type: "filters",
          fields: [
            {
              property: "level",
              title: "Lowest level",
              inputMethod: "select",
              options: {
                "": "Any",
                info: "Info",
                warn: "Warnings",
                error: "Errors",
              },
            },
            {
              property: "plugin",
              title: "From",
              inputMethod: "select",
              options: Object.fromEntries(
                [["", "Anything"]].concat(LOG_SOURCES.map((s) => [s, s])),
              ),
            },
            {
              property: "q",
              title: "Message contains",
              inputMethod: "textfield",
            },
          ],
          values,
        },
        {
          type: "actions",
          items: [
            {
              id: "export",
              label: "Export",
              icon: "icons:file-download",
              operation: "logExport",
              filters: true,
              download: {
                param: "format",
                formats: [
                  { value: "csv", label: "CSV" },
                  { value: "json", label: "JSON" },
                  { value: "txt", label: "Text" },
                ],
              },
            },
            {
              id: "delete-selected",
              label: "Delete selected",
              icon: "icons:delete",
              variant: "danger",
              operation: "logDelete",
              selection: "required",
              confirm: "Delete the selected entries? This cannot be undone.",
            },
            {
              id: "delete-matching",
              label: "Delete matching",
              icon: "icons:delete-sweep",
              variant: "danger",
              operation: "logDelete",
              filters: true,
              confirm:
                "Delete every entry matching the filters? This cannot be undone.",
            },
          ],
        },
        {
          type: "table",
          caption: "Log entries",
          columns: [
            { key: "time", label: "Time", kind: "time" },
            { key: "level", label: "Level", kind: "level" },
            { key: "plugin", label: "From" },
            { key: "message", label: "Message", kind: "code" },
          ],
          rows: all.slice((page - 1) * pageSize, page * pageSize),
          rowKey: "id",
          select: true,
          empty: Object.keys(f).length
            ? "No entries match these filters."
            : "Nothing has been logged.",
          paging: {
            page,
            pageSize,
            total: all.length,
            pageSizes: [25, 50, 100],
          },
        },
      ],
    };
  }
  const logOn = () => {
    const p = pluginById("log");
    return p && p.enabled;
  };
  // a small stand-in for optional-plugins/compare-sites in haxcms-plugins:
  // three copies of one course, and enough other sites for a long list
  const COMPARE_SITES = {
    "intro-biology": "Intro to Biology (intro-biology)",
    "intro-biology-2025": "Intro to Biology (intro-biology-2025)",
    "intro-biology-copy": "Intro to Biology (intro-biology-copy)",
    "art-history": "Art History (art-history)",
    "campus-garden": "Campus Garden (campus-garden)",
    "chem-lab": "Chemistry Lab (chem-lab)",
    "data-stories": "Data Stories (data-stories)",
    "hockey-club": "Hockey Club (hockey-club)",
    "poetry-review": "Poetry Review (poetry-review)",
    "web-development": "Web Development (web-development)",
  };
  const COMPARE_PAGES = [
    {
      key: "cells",
      page: "Cells",
      a: "<h2>Cells</h2>\n<p>Every living thing is made of cells. Most are too small to see without a microscope.</p>\n<ul>\n  <li>Animal cells</li>\n  <li>Plant cells</li>\n</ul>\n<p>Bring your lab notebook on Tuesday.</p>",
      b: "<h2>Cells</h2>\n<p>Every living thing is made of cells. Most are too small to see without a <strong>light microscope</strong>.</p>\n<ul>\n  <li>Animal cells</li>\n  <li>Plant cells</li>\n  <li>Bacteria</li>\n</ul>\n<p>Bring your lab notebook on Thursday.</p>",
    },
    {
      key: "genetics",
      page: "Genetics",
      a: "<h2>Genetics</h2>\n<p>Traits pass from parents to children in genes.</p>",
      b: null,
    },
  ];
  function compareSitesScreen(q) {
    const chosen = String(q.sites || "")
      .split(",")
      .filter((k) => Object.hasOwn(COMPARE_SITES, k));
    const pick = (key, other) =>
      chosen.includes(key) ? key : chosen.find((k) => k !== other) || "";
    const a = pick(q.a, "");
    const b = pick(q.b === a ? "" : q.b, a);
    const fields = [
      {
        property: "sites",
        title: "Sites to compare",
        description: "Choose two or more, then Apply filters.",
        inputMethod: "select",
        multiple: true,
        options: COMPARE_SITES,
      },
    ];
    const blocks = [
      { type: "filters", fields, values: { sites: q.sites, a, b } },
    ];
    if (chosen.length > 1) {
      const options = Object.fromEntries(
        chosen.map((k) => [k, COMPARE_SITES[k]]),
      );
      fields.push(
        { property: "a", title: "Left side", inputMethod: "select", options },
        { property: "b", title: "Right side", inputMethod: "select", options },
      );
      blocks.push({
        type: "table",
        caption: "Chosen sites",
        columns: [
          { key: "site", label: "Site" },
          { key: "pages", label: "Pages", kind: "number" },
          { key: "edited", label: "Last page edit", kind: "time" },
          { key: "updated", label: "Site last updated", kind: "time" },
        ],
        rows: chosen.map((k, i) => ({
          site: COMPARE_SITES[k],
          pages: 12 + i,
          edited: new Date(Date.UTC(2026, 6 + i, 3)).toISOString(),
          updated: new Date(Date.UTC(2026, 10, 20 + i)).toISOString(),
        })),
      });
      const open = COMPARE_PAGES.find((p) => p.key === q.open);
      if (open) {
        blocks.push({
          type: "compare",
          caption: open.page,
          left: {
            label: COMPARE_SITES[a],
            detail: `Address: ${open.key}`,
            source: open.a,
          },
          right: {
            label: COMPARE_SITES[b],
            detail: open.b ? `Address: ${open.key}` : "",
            source: open.b,
          },
        });
      }
      blocks.push({
        type: "table",
        caption: "Pages that differ",
        columns: [
          { key: "page", label: "Page" },
          { key: "result", label: "Result" },
        ],
        rows: COMPARE_PAGES.map((p) => ({
          key: p.key,
          page: p.page,
          result: p.b ? "Changed" : "Only on the left",
        })),
        rowKey: "key",
        rowAction: {
          label: "Side by side",
          icon: "icons:compare-arrows",
          param: "open",
        },
      });
    }
    return {
      title: "Compare sites",
      description:
        "Which of several similar sites is the current one? Nothing here changes a site.",
      query: { sites: chosen.join(","), a, b, open: q.open || "" },
      blocks,
    };
  }
  route(
    "GET",
    "/plugins/compare-sites/screen",
    "compareSitesScreen",
    USER,
    async (req) => {
      const p = pluginById("compare-sites");
      return p && p.enabled
        ? [200, ok(compareSitesScreen(req.query))]
        : refuse(404, "not found");
    },
  );
  route("GET", "/plugins/log/screen", "logScreen", USER, async (req) =>
    logOn() ? [200, ok(logScreen(req.query))] : refuse(404, "not found"),
  );
  route(
    "POST",
    "/plugins/log/entries/delete",
    "logDelete",
    USER,
    async (req) => {
      const body = req.body || {};
      let remove = null;
      if (Array.isArray(body.ids) && body.ids.length) {
        const ids = body.ids.map(Number);
        remove = (e) => ids.indexOf(e.id) !== -1;
      } else if (body.filters && typeof body.filters === "object") {
        const hit = logMatching(logFilters(body.filters));
        remove = (e) => hit.indexOf(e) !== -1;
      } else if (body.all === true) {
        remove = () => true;
      }
      if (!remove) {
        return [
          400,
          {
            status: 400,
            data: {
              error: "name the entries to delete: ids, filters, or all: true",
            },
          },
        ];
      }
      const before = logState.items.length;
      logState.items = logState.items.filter((e) => !remove(e));
      const removed = before - logState.items.length;
      return [
        200,
        ok({
          removed,
          remaining: logState.items.length,
          message: `Deleted ${removed} ${removed === 1 ? "entry" : "entries"}.`,
        }),
      ];
    },
  );
  route(
    "GET",
    "/plugins/log/entries/export",
    "logExport",
    USER,
    async (req) => {
      const rows = logMatching(logFilters(req.query)).slice().reverse();
      const format = req.query.format || "csv";
      let text = "";
      if (format === "json") {
        text = JSON.stringify(rows, null, 2);
      } else if (format === "txt") {
        text = rows
          .map(
            (e) =>
              `${e.time} ${e.level.toUpperCase()} [${e.plugin}] ${e.message}`,
          )
          .join("\n");
      } else {
        const cell = (v) => `"${String(v).replace(/"/g, '""')}"`;
        text = ["time,level,plugin,message"]
          .concat(
            rows.map((e) =>
              [e.time, e.level, e.plugin, e.message].map(cell).join(","),
            ),
          )
          .join("\n");
      }
      return [
        200,
        text,
        {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": `attachment; filename="haxcms-log-demo.${format}"`,
        },
      ];
    },
  );
  // each plugin's own document (spec/13 section 5): its own operations, mounted
  // under its id; 404 for a plugin with none
  route(
    "GET",
    "/plugins/{plugin}/openapi.json",
    "pluginOpenApi",
    USER,
    async (req) => {
      const id = req.path.plugin;
      const plugin = pluginById(id);
      if (!WITH_OPERATIONS.includes(id) || !plugin || !plugin.enabled) {
        return refuse(404, "not found");
      }
      const paths = {};
      routes
        .filter((r) => ownOperation(r, id))
        .forEach((r) => {
          const specPath = `${SPEC_BASE}${r.path}`;
          paths[specPath] = paths[specPath] || {};
          paths[specPath][r.method.toLowerCase()] = {
            operationId: r.operationId,
            security: r.security,
          };
        });
      return [
        200,
        {
          openapi: "3.1.0",
          info: { title: id, version: plugin.version },
          paths,
        },
      ];
    },
  );
  // --- where a new site goes (haxtheweb/issues#3422) ---------------------------
  // The Waypoints an install allows for a site, already filtered for this
  // person and Kit, and the supplier jobs that set them up. Demo data only;
  // the names follow waypoint-schema's sample campus. Switches:
  //   ?demo-waypoints=off   the backend offers none (the section is hidden)
  //   ?demo-waypoints=fail  GitHub Pages fails once, to show Try again
  const WAYPOINTS_MODE = params.get("demo-waypoints") || "";
  const can = (list) => {
    const caps = {};
    [
      "authenticate",
      "beam",
      "broadcast",
      "preview",
      "privateBroadcast",
    ].forEach((name) => {
      caps[name] = { available: list.indexOf(name) !== -1 };
    });
    if (caps.authenticate.available) {
      caps.authenticate.methods = ["oauth2-pkce"];
    }
    if (caps.privateBroadcast.available) {
      caps.privateBroadcast.methods = ["identity-provider"];
    }
    return caps;
  };
  const DEMO_WAYPOINTS = [
    {
      id: "stage",
      name: "Stage",
      supplier: "sites.example.edu",
      icon: "icons:visibility",
      destination: "Campus stage",
      access: "stage",
      capabilities: can(["preview"]),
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
      capabilities: can(["beam"]),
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
      capabilities: can(["broadcast", "preview"]),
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
      capabilities: can(["broadcast", "privateBroadcast"]),
      mode: "optional",
      setBy: "kit",
    },
    {
      id: "pages",
      name: "GitHub Pages",
      supplier: "github.com",
      icon: "mdi-social:github-circle",
      destination: "you.github.io",
      access: "open",
      capabilities: can(["authenticate", "beam", "broadcast"]),
      mode: "optional",
      setBy: "install",
    },
  ];
  const waypointJobs = {};
  let waypointFailedOnce = false;
  const JOB_STEPS = {
    beam: ["Checking and sanitizing the upload", "Stored"],
    reserve: ["Setting the name aside"],
    preview: [
      "Checking and sanitizing the upload",
      "Building",
      "Preview ready",
    ],
    broadcast: ["Checking and sanitizing the upload", "Building", "Live"],
  };
  function waypointJobView(job) {
    const steps = JOB_STEPS[job.kind];
    const out = {
      id: job.id,
      kind: job.kind,
      site: job.site,
      state: job.state,
      step: job.state === "working" ? steps[job.at] || null : null,
      progress: steps.slice(0, job.at + 1),
      steps,
      result: null,
      error: null,
    };
    if (job.state === "done") {
      const slug = job.site.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const hosts = {
        stage: `https://${randomId().slice(0, 12)}.stage.example.edu/${slug}/?k=${randomId().slice(0, 10)}`,
        oer: `https://oer.example.edu/${slug}/`,
        course: `https://courses.example.edu/${slug}/`,
        pages: `https://you.github.io/${slug}/`,
      };
      const live = job.kind === "broadcast";
      out.result = { site: job.site, live };
      if (job.kind !== "beam" && job.kind !== "reserve" && hosts[job.wp]) {
        out.result.url =
          job.kind === "preview" && job.wp !== "stage"
            ? `https://${slug}.preview.example.edu/?k=${randomId().slice(0, 10)}`
            : hosts[job.wp];
      }
    }
    if (job.state === "failed") {
      out.error =
        "Your account already has 2 sites, which is the limit here. Remove one to add another";
    }
    return out;
  }
  route("GET", "/waypoints", "getSiteWaypoints", USER, async () => [
    200,
    ok({ waypoints: WAYPOINTS_MODE === "off" ? [] : DEMO_WAYPOINTS }),
  ]);
  route("POST", "/waypoints/jobs", "startWaypointJob", USER, async (req) => {
    const body = req.body || {};
    const name = String(body.waypoint || "");
    const wp = DEMO_WAYPOINTS.find((w) => `${w.supplier}#${w.id}` === name);
    // like a real supplier: an unknown Waypoint or a kind it can't do is
    // refused, and nothing goes live unless a person asked for broadcast
    if (!wp || !JOB_STEPS[body.kind]) {
      return notFound("Waypoint not found");
    }
    const site = String((body.site && body.site.name) || "site");
    const job = {
      id: randomId()
        .replace(/[^A-Za-z0-9_-]/g, "")
        .slice(0, 24),
      kind: body.kind,
      wp: wp.id,
      site,
      state: "queued",
      at: 0,
      fail:
        WAYPOINTS_MODE === "fail" && wp.id === "pages" && !waypointFailedOnce,
    };
    if (job.fail) {
      waypointFailedOnce = true;
    }
    waypointJobs[job.id] = job;
    return [202, { status: 202, data: { job: waypointJobView(job) } }];
  });
  route(
    "GET",
    "/waypoints/jobs/{jobId}",
    "getWaypointJob",
    USER,
    async (req) => {
      const job = waypointJobs[req.path.jobId];
      if (!job) {
        return notFound("Job not found");
      }
      // each look moves the job on a step, so the demo shows every state
      if (job.state === "queued") {
        job.state = "working";
      } else if (job.state === "working") {
        if (job.fail && job.at >= 1) {
          job.state = "failed";
        } else if (job.at + 1 >= JOB_STEPS[job.kind].length) {
          job.state = "done";
        } else {
          job.at++;
        }
      }
      return [200, ok({ job: waypointJobView(job) })];
    },
  );
  route("GET", "/skeletons", "systemSkeletonsGet", BEARER, async () => [
    200,
    await fixture("skeletons.json"),
  ]);
  route("PATCH", "/skeletons", "saveEnabledSkeletonsPatch", USER, async () => [
    200,
    await fixture("saveEnabledSkeletons.json"),
  ]);
  route(
    "GET",
    "/skeletons/{skeletonName}",
    "systemSkeletonDetailGet",
    BEARER,
    async (req) => {
      const name = req.path.skeletonName.replace(/[^a-z0-9-]/gi, "");
      const res = await realFetch(`${DEMO_DIR}skeletons/${name}.json`);
      return res.ok
        ? [200, ok(await res.json())]
        : notFound("Skeleton not found");
    },
  );
  route(
    "PATCH",
    "/skeletons/{skeletonName}",
    "systemSkeletonDetailPatch",
    USER,
    async () => [200, ok({ saved: true, message: "Saved (demo)" })],
  );
  route(
    "DELETE",
    "/skeletons/{skeletonName}",
    "systemSkeletonDetailDelete",
    USER,
    async () => [200, ok({ saved: true, message: "Deleted (demo)" })],
  );
  route("GET", "/themes", "systemThemesGet", USER, async () => [
    200,
    await fixture("themesList.json"),
  ]);
  route("PATCH", "/themes", "saveEnabledThemesPatch", USER, async () => [
    200,
    await fixture("saveEnabledThemes.json"),
  ]);
  route("GET", "/blocks", "systemBlocksGet", USER, async () => [
    200,
    await fixture("systemBlocksList.json"),
  ]);
  route("PATCH", "/blocks", "saveEnabledBlocksPatch", USER, async () => [
    200,
    await fixture("saveEnabledBlocks.json"),
  ]);
  route(
    "POST",
    "/configuration/schema-files/operations",
    "schemaFileOperation",
    USER,
    async () => [200, await fixture("schemaFileOperation.json")],
  );
  [
    ["api-keys", "getApiKeys", "saveApiKeysPatch", "getApiKeys.json"],
    ["media", "getMediaSettings", "saveMediaSettingsPatch", null],
    [
      "localization",
      "getLocalizationSettings",
      "saveLocalizationSettingsPatch",
      null,
    ],
  ].forEach(([path, getId, patchId, fixtureName]) => {
    route("GET", `/configuration/${path}`, getId, USER, async () => [
      200,
      await settings(path, fixtureName),
    ]);
    route("PATCH", `/configuration/${path}`, patchId, USER, async (req) => [
      200,
      patchSettings(await settings(path, fixtureName), req.body),
    ]);
  });
  route(
    "GET",
    "/integrations/app-store",
    "generateAppStore",
    SITE,
    async () => [200, await fixture("appstore.json")],
  );
  route(
    "POST",
    "/haxiamAddUserAccess",
    "haxiamAddUserAccess",
    USER,
    async () => [200, await fixture("haxiamAddUserAccess.json")],
  );

  // --- importers -------------------------------------------------------------
  // Every From Existing Source importer (and a file dropped on the dashboard)
  // answers with a small outline so Create New Site opens with it, the way
  // it would after a real conversion. The pages are named from the file or
  // the URL; nothing is fetched or parsed.
  function importedOutline(name) {
    const base = String(name || "Imported site").trim() || "Imported site";
    const titles = [base, "Getting started", "Key ideas", "Wrap up"];
    return titles.map((title, index) => ({
      id: `item-${randomId()}`,
      title,
      slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      order: index,
      parent: null,
      indent: 0,
      contents: `<p>Demo import: this page stands in for content converted from ${base}.</p>`,
      metadata: {},
    }));
  }
  function importer(kind) {
    return async (req) => {
      if (FAIL.indexOf("import") !== -1) {
        return [
          500,
          {
            status: 500,
            data: { message: "Import failed (demo-fail=import)" },
          },
        ];
      }
      let name = "";
      const upload = req.formData ? req.formData.get("upload") : null;
      if (upload && upload.name) {
        name = upload.name.replace(/\.[^.]+$/, "");
      } else if (req.body) {
        const url = Object.values(req.body).find(
          (v) => typeof v === "string" && /^https?:\/\//.test(v),
        );
        try {
          name = url ? new URL(url).hostname : "";
        } catch {
          name = "";
        }
      }
      return [
        200,
        ok({
          items: importedOutline(name || kind),
          files: [],
          filename: name || kind,
          // a HAXcms site says which plugins it had on; the dialog offers
          // them, one that can't run here included
          ...(kind === "haxcmsToSite"
            ? {
                plugins: [
                  "comments",
                  "comments-store",
                  "site-announcement",
                  "rsync-deploy",
                ],
              }
            : {}),
        }),
      ];
    };
  }
  [
    ["/actions/import-docx", "importDocx"],
    ["/actions/import-pdf", "importPdf"],
    ["/actions/import-pptx", "importPptx"],
    ["/actions/import-xlsx", "importXlsx"],
    ["/site/import/html", "htmlToSite"],
    ["/site/import/gitbook", "gitbookToSite"],
    ["/site/import/haxcms", "haxcmsToSite"],
    ["/site/import/notion", "notionToSite"],
    ["/site/import/pressbooks", "pressbooksToSite"],
    ["/site/import/wordpress", "wordpressToSite"],
    ["/site/import/drupal", "drupalToSite"],
    ["/site/import/plone", "ploneToSite"],
    ["/site/import/openstax", "openstaxToSite"],
    ["/site/import/vitepress", "vitepressToSite"],
    ["/site/import/quarto", "quartoToSite"],
  ].forEach(([path, operationId]) => {
    route("POST", path, operationId, USER, importer(operationId));
  });

  // ---------------------------------------------------------------------------
  // OpenAPI document generated from the route table, so the client's real
  // bootstrap (configureAppHAXSystemApiRegistry) registers exactly these ops
  // ---------------------------------------------------------------------------
  function openApiSpec() {
    const paths = {};
    routes.forEach((r) => {
      // a plugin's own operations are only in its plugin document
      if (
        WITH_OPERATIONS.some((id) => ownOperation(r, id)) ||
        r.operationId === "pluginOpenApi"
      ) {
        return;
      }
      const specPath = `${SPEC_BASE}${r.path}`;
      paths[specPath] = paths[specPath] || {};
      const pathParams = (r.path.match(/\{[^}]+\}/g) || []).map((p) => ({
        name: p.slice(1, -1),
        in: "path",
        required: true,
        schema: { type: "string" },
      }));
      paths[specPath][r.method.toLowerCase()] = {
        operationId: r.operationId,
        summary: `${r.operationId} (demo mock)`,
        security: r.security,
        parameters: pathParams,
      };
    });
    return {
      openapi: "3.0.3",
      info: { title: "HAXcms System API (app-hax demo mock)", version: "demo" },
      servers: [{ url: "/" }],
      components: {
        securitySchemes: {
          bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
          userTokenHeader: {
            type: "apiKey",
            in: "header",
            name: "X-HAXCMS-User-Token",
          },
          siteTokenHeader: {
            type: "apiKey",
            in: "header",
            name: "X-HAXCMS-Site-Token",
          },
        },
      },
      paths,
    };
  }

  // ---------------------------------------------------------------------------
  // request handling
  // ---------------------------------------------------------------------------
  // both backends answer a missing site / skeleton with 404
  function notFound(message) {
    return [404, { status: 404, data: { message } }];
  }
  function matchRoute(method, path) {
    for (let i = 0; i < routes.length; i++) {
      const r = routes[i];
      if (r.method !== method) {
        continue;
      }
      const names = [];
      const pattern = new RegExp(
        "^" +
          r.path.replace(/\{([^}]+)\}/g, (_m, name) => {
            names.push(name);
            return "([^/]+)";
          }) +
          "$",
      );
      const hit = path.match(pattern);
      if (hit) {
        const pathValues = {};
        names.forEach((name, idx) => {
          pathValues[name] = decodeURIComponent(hit[idx + 1]);
        });
        return { route: r, pathValues };
      }
    }
    return null;
  }
  function header(headers, name) {
    return headers.get(name) || "";
  }
  // enforce the spec's security requirement against the live demo session
  function authorize(security, req) {
    if (!security || security.length === 0) {
      return null;
    }
    const session = readSession();
    for (let i = 0; i < security.length; i++) {
      const need = security[i];
      const bearerOk = !need.bearerAuth || jwtUsable(session, req.bearer);
      const userOk =
        !need.userTokenHeader ||
        (session &&
          header(req.headers, "X-HAXCMS-User-Token") === session.userToken);
      const siteOk =
        !need.siteTokenHeader ||
        (session &&
          header(req.headers, "X-HAXCMS-Site-Token") === session.siteToken);
      if (bearerOk && userOk && siteOk) {
        req.session = session;
        return null;
      }
    }
    if (!jwtUsable(session, req.bearer)) {
      return [
        401,
        { status: 401, data: { message: "Invalid or expired token" } },
      ];
    }
    return [
      403,
      {
        status: 403,
        data: {
          message: "Invalid X-HAXCMS-User-Token header",
          code: "USER_TOKEN_REQUIRED",
        },
      },
    ];
  }
  function respond(status, body, extraHeaders) {
    if (typeof body === "string") {
      return new Response(body, { status, headers: extraHeaders || {} });
    }
    return new Response(JSON.stringify(body), {
      status,
      headers: Object.assign(
        { "Content-Type": "application/json; charset=utf-8" },
        extraHeaders || {},
      ),
    });
  }
  async function handle(url, init) {
    const method = String((init && init.method) || "GET").toUpperCase();
    const path = url.pathname.substring(MOCK_BASE.length) || "/";
    if (path === "/openapi.json" || path === "/openapi") {
      return respond(200, openApiSpec());
    }
    const headers = new Headers((init && init.headers) || {});
    const auth = header(headers, "Authorization");
    let body = null;
    if (init && typeof init.body === "string" && init.body !== "") {
      try {
        body = JSON.parse(init.body);
      } catch {
        body = null;
      }
    }
    const req = {
      method,
      headers,
      body,
      // file importers post a FormData with the upload in it
      formData:
        init && typeof FormData !== "undefined" && init.body instanceof FormData
          ? init.body
          : null,
      query: Object.fromEntries(url.searchParams.entries()),
      bearer:
        auth.toLowerCase().indexOf("bearer ") === 0
          ? auth.substring(7).trim()
          : "",
      path: {},
      session: null,
    };
    const hit = matchRoute(method, path);
    if (!hit) {
      // 501 so a gap in the mock reads differently from a real 404
      return respond(501, {
        status: 501,
        data: {
          message: `${method} ${path} is not implemented in the app-hax demo mock`,
        },
      });
    }
    req.path = hit.pathValues;
    const denied = authorize(hit.route.security, req);
    if (denied) {
      return respond(denied[0], denied[1]);
    }
    const [status, payload, extraHeaders] = await hit.route.handler(req);
    return respond(status, payload, extraHeaders);
  }
  // recent calls, newest last: handy for agents and devtools
  const callLog = [];
  async function handleAndLog(url, init) {
    if (LATENCY_MS > 0) {
      await new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
    }
    const response = await handle(url, init);
    callLog.push({
      method: String((init && init.method) || "GET").toUpperCase(),
      path: url.pathname.substring(MOCK_BASE.length),
      status: response.status,
    });
    if (callLog.length > 200) {
      callLog.shift();
    }
    return response;
  }

  globalThis.fetch = function (input, init) {
    let url = null;
    try {
      url = new URL(
        typeof input === "string" || input instanceof URL ? input : input.url,
        globalThis.location.href,
      );
    } catch {
      url = null;
    }
    if (
      url &&
      url.origin === globalThis.location.origin &&
      (url.pathname === MOCK_BASE ||
        url.pathname.indexOf(`${MOCK_BASE}/`) === 0)
    ) {
      const requestInit =
        input instanceof Request && !init
          ? { method: input.method, headers: input.headers }
          : init;
      if (
        FAIL.indexOf("login-offline") !== -1 &&
        url.pathname === `${MOCK_BASE}/session/login`
      ) {
        return Promise.reject(new TypeError("Failed to fetch (demo)"));
      }
      return handleAndLog(url, requestInit).catch((e) =>
        respond(500, { status: 500, data: { message: String(e) } }),
      );
    }
    return realFetch(input, init);
  };
  globalThis.AppHaxDemoMockApi = {
    basePath: MOCK_BASE,
    session: readSession,
    signOut: () => writeSession(null),
    expireNow: () => {
      const session = readSession();
      if (session) {
        session.expired = true;
        writeSession(session);
      }
      return !!session;
    },
    calls: callLog,
  };
  console.info(
    `%capp-hax demo%c system API is mocked at ${MOCK_BASE} — sign in with any username/password (password "wrong" fails). ?demo-login=auto skips the login.`,
    "background:#1e407c;color:#fff;padding:2px 6px;border-radius:3px",
    "",
  );
})();
