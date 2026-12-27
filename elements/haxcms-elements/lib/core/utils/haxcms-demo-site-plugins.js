/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Demo only: answers Site Settings › Plugins when the page runs as the
 * haxcms-elements demo (globalThis.HAXCMSContext === "demo"), where there is
 * no site API to call. It stands in for the site plugin routes
 * (haxcms-site-plugins-api.js) with state that lives for the page, the way
 * the app-hax demo's mock-system-api.js stands in for System settings.
 *
 * The plugin list itself is the real shipped list, read from
 * dist/dev/site-api/plugins.json, which scripts/demo-site-plugins-fixture.mjs
 * generates from haxtheweb/haxcms-plugins' manifests (titles, descriptions,
 * versions, settings forms). Only the starting states below are made up, each
 * chosen to show one case on the screen:
 *   log               the system turned it on for every site ("On for every
 *                     site"; a site can't turn it off)
 *   glossary, feeds   on for this site
 *   youtube           on, with its API key saved
 *   google-analytics  on but waiting on a setting (no measurement ID yet)
 *   nasa              needs media-proxy, which isn't installed (demo only:
 *                     the real manifest has no dependency)
 *   remix-button      off; turning it on asks where the button goes
 *   ora               on; its Audits card has a score made up for the demo
 *   pagespeed         on but waiting on its API key; any text works as one
 *   everything else   off
 * Reload the page to start over.
 */
const DEMO_STATES = {
  log: { enabled: true, scope: "system", locked: true },
  glossary: { enabled: true },
  feeds: { enabled: true, values: { limit: 20, fullContent: false } },
  youtube: { enabled: true, secrets: { apiKey: "demo" } },
  "google-analytics": { enabled: true },
  nasa: { dependencies: ["media-proxy"] },
  ora: { enabled: true },
  pagespeed: { enabled: true },
};

/** which plugin gives which score, and what the demo answers for it */
const DEMO_AUDITS = {
  "audit.ora": {
    plugin: "ora",
    summary: {
      scores: [
        {
          id: "agent-readiness",
          value: 80,
          max: 100,
          grade: "B",
          tone: "fair",
        },
      ],
    },
  },
  "audit.pagespeed": {
    plugin: "pagespeed",
    summary: {
      device: "phone",
      scores: [
        { id: "performance", value: 93, max: 100, tone: "good" },
        { id: "accessibility", value: 100, max: 100, tone: "good" },
        { id: "best-practices", value: 100, max: 100, tone: "good" },
        { id: "seo", value: 86, max: 100, tone: "fair" },
      ],
    },
  },
};

const ok = (data) => ({ status: 200, data });
const refuse = (status, message, extra) => ({
  status,
  data: Object.assign({ message }, extra || {}),
  message,
});
const ref = (r) => String(r || "").split("@")[0];

class HAXCMSDemoSitePlugins {
  constructor() {
    this.__ready = null;
    this.plugins = [];
    this.settings = {};
  }

  _fixtureUrl() {
    const settings = globalThis.appSettings || {};
    const base =
      typeof settings.demoSiteApiBasePath === "string" &&
      settings.demoSiteApiBasePath.trim() !== ""
        ? settings.demoSiteApiBasePath.trim()
        : "dist/dev/site-api";
    return new URL(
      `${base.replace(/\/+$/, "")}/plugins.json`,
      globalThis.location.href,
    ).href;
  }

  async _load() {
    if (!this.__ready) {
      this.__ready = (async () => {
        let doc = null;
        try {
          const res = await fetch(this._fixtureUrl());
          doc = res.ok ? await res.json() : null;
        } catch {
          doc = null;
        }
        const list = doc && Array.isArray(doc.plugins) ? doc.plugins : [];
        const forms = doc && doc.settings ? doc.settings : {};
        this.plugins = list.map((p) => {
          const s = DEMO_STATES[p.id] || {};
          return Object.assign({}, p, {
            enabled: !!s.enabled,
            scope: s.enabled ? s.scope || "site" : null,
            locked: !!s.locked,
            dependencies: s.dependencies || p.dependencies || [],
          });
        });
        Object.keys(forms).forEach((id) => {
          const s = DEMO_STATES[id] || {};
          this.settings[id] = {
            fields: forms[id],
            values: Object.assign({}, s.values || {}),
            secrets: Object.assign({}, s.secrets || {}),
          };
        });
        return list.length > 0;
      })();
    }
    return this.__ready;
  }

  _byId(id) {
    return this.plugins.find((p) => p.id === id) || null;
  }

  _unmet(p) {
    const unmet = [];
    const s = this.settings[p.id];
    if (s) {
      s.fields.forEach((f) => {
        if (!f.required) {
          return;
        }
        const set = f["x-secret"]
          ? !!s.secrets[f.property]
          : s.values[f.property] !== undefined && s.values[f.property] !== "";
        if (!set) {
          unmet.push({
            key: `settings.${f.property}`,
            message: `Set ${f.title || f.property}`,
          });
        }
      });
    }
    (p.dependencies || []).map(ref).forEach((d) => {
      if (!this._byId(d)) {
        unmet.push({
          key: `dependency.${d}`,
          message: `${d} is not installed`,
        });
      }
    });
    return unmet;
  }

  _entry(p) {
    const unmet = this._unmet(p);
    const dependents = this.plugins
      .filter((o) => (o.dependencies || []).map(ref).includes(p.id))
      .map((o) => o.id);
    let status = "available";
    if (p.enabled) {
      status = unmet.length ? "inactive" : "active";
    }
    return {
      id: p.id,
      title: p.title,
      description: p.description,
      category: p.category,
      icon: p.icon,
      tags: p.tags || [],
      settingsForm: !!(
        this.settings[p.id] && this.settings[p.id].fields.length
      ),
      settingsEditable:
        !!this.settings[p.id] && (p.settingsScope || "system") !== "system",
      enableOptions: p.enableOptions || [],
      admin: null,
      version: p.version,
      tier: "system-optional",
      kind: "plugin",
      status,
      reason: null,
      enabled: !!p.enabled,
      required: false,
      locked: !!p.locked,
      blocked: false,
      unmet,
      limited: [],
      needs: p.staticCapable ? [] : ["backend"],
      targets: { server: "full", desktop: "full", browser: "full" },
      staticCapable: !!p.staticCapable,
      dependencies: p.dependencies || [],
      dependents,
      suggests: p.suggests || [],
      enableScopes: p.enableScopes || ["site", "system"],
      offered: true,
      scope: p.enabled ? p.scope : null,
      sites: [],
    };
  }

  _settingsView(p) {
    const s = this.settings[p.id];
    const values = Object.assign({}, s.values);
    s.fields.forEach((f) => {
      if (f["x-secret"]) {
        values[f.property] = { secret: true, set: !!s.secrets[f.property] };
      }
    });
    const entry = this._entry(p);
    return {
      id: p.id,
      scope: "site",
      fields: s.fields,
      values,
      status: entry.status,
      unmet: entry.unmet,
    };
  }

  /** The Audits cards' call, answered as insights.check answers. */
  async insightsCheck(body = {}) {
    if (!(await this._load())) {
      return {};
    }
    const names = (body.provides || []).filter((name) => DEMO_AUDITS[name]);
    const providers = [];
    const results = {};
    this.__audits = this.__audits || {};
    if (body.fresh) {
      await new Promise((done) => setTimeout(done, 1500));
    }
    names.forEach((name) => {
      const p = this._byId(DEMO_AUDITS[name].plugin);
      if (!p) {
        return;
      }
      const entry = this._entry(p);
      const states = { active: "on", inactive: "needs-settings" };
      const state = states[entry.status] || "off";
      providers.push({
        plugin: p.id,
        title: p.title,
        provides: [name],
        state,
        settingsEditable: entry.settingsEditable,
      });
      if (state !== "on") {
        return;
      }
      if (body.fresh) {
        this.__audits[name] = {
          status: "ok",
          checkedAt: new Date().toISOString(),
          findings: [],
          summary: { ...DEMO_AUDITS[name].summary, url: body.url },
        };
      }
      results[name] = this.__audits[name] || {
        status: "unavailable",
        reason: "not-checked",
      };
    });
    return ok({ results, providers });
  }

  /** Reports' YouTube lookup, with made-up lengths (youtube is on above). */
  async callPluginOperation(plugin, operationId, options = {}) {
    if (!(await this._load())) {
      return {};
    }
    const p = this._byId(plugin);
    if (
      operationId !== "youtubeVideos" ||
      !p ||
      this._entry(p).status !== "active"
    ) {
      return refuse(404, "");
    }
    const ids = String((options.query && options.query.id) || "").split(",");
    return ok({
      items: ids.map((id, i) => ({
        id,
        contentDetails: {
          duration: `PT${3 + i}M${10 + i}S`,
          caption: i % 2 ? "false" : "true",
        },
      })),
    });
  }

  /** The Extend screen's calls, answered as the site adapter answers. */
  async makeCall(key, data = {}) {
    if (!(await this._load())) {
      return {};
    }
    const id = data && typeof data.plugin === "string" ? data.plugin : "";
    if (key === "listSystemPlugins") {
      return ok(this.plugins.map((p) => this._entry(p)));
    }
    if (key === "getSystemPluginContributions") {
      // no shipped plugin has a screen of its own yet
      return ok({ contributions: [], admin: [] });
    }
    const p = this._byId(id);
    switch (key) {
      case "enableSystemPlugin": {
        if (!p) {
          return refuse(404, "Plugin not installed");
        }
        const off = (p.dependencies || [])
          .map(ref)
          .filter((d) => !this._byId(d) || !this._byId(d).enabled);
        if (off.length) {
          return refuse(409, `Turn on first: ${off.join(", ")}`, {
            dependencies: off,
          });
        }
        p.enabled = true;
        p.scope = "site";
        return ok(this._entry(p));
      }
      case "disableSystemPlugin": {
        if (!p) {
          return refuse(404, "Plugin not installed");
        }
        if (p.locked || p.scope === "system") {
          return refuse(409, "This plugin cannot be turned off");
        }
        const holding = this.plugins
          .filter(
            (o) => o.enabled && (o.dependencies || []).map(ref).includes(p.id),
          )
          .map((o) => o.id);
        if (holding.length) {
          return refuse(409, `Turn off first: ${holding.join(", ")}`, {
            dependents: holding,
          });
        }
        p.enabled = false;
        p.scope = null;
        return ok(this._entry(p));
      }
      case "getSystemPluginSettings":
        if (!p || !this.settings[p.id]) {
          return refuse(404, "Plugin not installed");
        }
        return ok(this._settingsView(p));
      case "saveSystemPluginSettings": {
        if (!p || !this.settings[p.id] || !p.enabled) {
          return refuse(404, "Plugin not installed");
        }
        const s = this.settings[p.id];
        const values = (data && data.values) || {};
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
        return ok(this._settingsView(p));
      }
      default:
        return {};
    }
  }
}

/** One demo backend per page. */
export function demoSitePlugins() {
  if (!globalThis.__HAXCMSDemoSitePlugins) {
    globalThis.__HAXCMSDemoSitePlugins = new HAXCMSDemoSitePlugins();
  }
  return globalThis.__HAXCMSDemoSitePlugins;
}
