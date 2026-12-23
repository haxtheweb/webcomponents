/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * The plugins a Kit asks for when a site is made from it
 * (haxtheweb/issues#3521). A Kit names them in its skeleton's site.plugins;
 * the create dialog offers them as checkboxes that start checked and sends
 * the ones kept as build.plugins.
 *
 * The rules match what createSite does with that list (kitPlugins.js in
 * haxcms-nodejs, KitPlugins.php in haxcms-php), so the dialog never offers
 * something the backend would refuse:
 *   - only plugins the Kit names are offered, and only an installed one a
 *     site can turn on can be checked; a Kit never installs code
 *   - a requirement is met by a plugin that is on for every site or by
 *     another one the Kit names; one the Kit doesn't name is never added
 *   - what a checked plugin needs stays on while it is checked
 */

/** a plugin id, as the plugin registry names it (haxcms-plugins spec/02) */
const ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
/** the most a backend reads from one Kit */
const MAX_PLUGINS = 50;

/** a dependency reference may carry a version range: "comments-store@^1" */
const refId = (ref) =>
  String(ref || "")
    .split("@")[0]
    .trim();

/** the reasons in a registry entry's unfit or limited list, as text */
const messages = (list) =>
  (Array.isArray(list) ? list : [])
    .map((l) => l?.message || l?.key)
    .filter((m) => typeof m === "string" && m);

/**
 * The plugin ids a Kit's skeleton names, in order, each once.
 * @param {object} skeleton the Kit's skeleton
 * @returns {string[]}
 */
export function kitPluginIds(skeleton) {
  const list = skeleton?.site?.plugins;
  if (!Array.isArray(list)) {
    return [];
  }
  const ids = list.filter((id) => typeof id === "string" && ID.test(id));
  return [...new Set(ids)].slice(0, MAX_PLUGINS);
}

/**
 * Each of the Kit's plugins as the dialog shows it.
 * @param {string[]} ids the plugins the Kit names
 * @param {object[]|null} registry listSystemPlugins, or null when it could
 *   not be read: the Kit's ids are offered by name and the backend decides
 * @param {string[]} off the ids the person unchecked
 * @returns {{id: string, title: string, description: string, on: boolean,
 *   fixed: boolean, hidden: boolean, state: string, list: string[],
 *   limited: string[], server: boolean}[]} state
 *   is why it can't be changed ("" when it can): everywhere, needed (list:
 *   the plugins needing it), or one that can't be turned on: missing,
 *   unavailable, unfit (list: why it can't run here), requires (list: what
 *   isn't there). limited says what won't work here while it is on, and
 *   server whether a hosted server runs all of it
 */
export function kitPluginRows(ids, registry, off = []) {
  const byId = new Map(
    (Array.isArray(registry) ? registry : [])
      .filter((p) => p && typeof p.id === "string")
      .map((p) => [p.id, p]),
  );
  const title = (id) => byId.get(id)?.title || id;
  const needs = (id) => {
    const deps = byId.get(id)?.dependencies;
    return Array.isArray(deps) ? deps.map(refId).filter((d) => d) : [];
  };
  const everywhere = (id) => byId.get(id)?.enabled === true;
  // one that is on but failed can't be built on
  const working = (id) => everywhere(id) && byId.get(id).status !== "failed";

  // why each one can't be turned on for the new site
  const stopped = new Map();
  if (registry) {
    ids.forEach((id) => {
      const p = byId.get(id);
      if (!p) {
        stopped.set(id, { state: "missing", list: [] });
      } else if (!everywhere(id) && messages(p.unfit).length) {
        // what this HAXcms runs in can't give it what it needs (spec/14)
        stopped.set(id, { state: "unfit", list: messages(p.unfit) });
      } else if (
        !everywhere(id) &&
        (p.blocked === true ||
          p.offered === false ||
          p.status === "refused" ||
          (Array.isArray(p.enableScopes) &&
            p.enableScopes.length > 0 &&
            !p.enableScopes.includes("site")))
      ) {
        stopped.set(id, { state: "unavailable", list: [] });
      }
    });
    // one that needs a stopped one is stopped too, down the chain
    let moved = true;
    while (moved) {
      moved = false;
      for (const id of ids) {
        if (stopped.has(id) || everywhere(id)) {
          continue;
        }
        const list = needs(id).filter(
          (d) =>
            !working(d) &&
            (!ids.includes(d) || stopped.has(d) || everywhere(d)),
        );
        if (list.length) {
          stopped.set(id, { state: "requires", list: list.map(title) });
          moved = true;
        }
      }
    }
  }

  // what the person kept, then everything those need
  const on = new Set(ids.filter((id) => !stopped.has(id) && !off.includes(id)));
  // a Set visits what is added while it is walked
  on.forEach((id) =>
    needs(id).forEach((d) => {
      if (ids.includes(d) && !stopped.has(d)) {
        on.add(d);
      }
    }),
  );

  return ids.map((id) => {
    const p = byId.get(id);
    const row = {
      id,
      title: title(id),
      description: typeof p?.description === "string" ? p.description : "",
      on: on.has(id),
      fixed: false,
      hidden: false,
      state: "",
      list: [],
      limited: stopped.has(id) ? [] : messages(p?.limited),
      server: p?.targets?.server === "full",
    };
    const users = ids.filter((o) => needs(o).includes(id));
    // a helper with nothing to choose follows the plugin that needs it
    row.hidden = p?.hidden === true && users.length > 0;
    if (stopped.has(id)) {
      return { ...row, ...stopped.get(id), fixed: true };
    }
    if (everywhere(id)) {
      return { ...row, on: true, fixed: true, state: "everywhere" };
    }
    const holding = users.filter((o) => on.has(o) && !everywhere(o));
    if (holding.length) {
      return {
        ...row,
        fixed: true,
        state: "needed",
        list: holding.map(title),
      };
    }
    return row;
  });
}

/**
 * The ids to send as build.plugins: what is checked, without the ones that
 * are on for every site already.
 * @param {object[]} rows kitPluginRows
 * @returns {string[]}
 */
export function kitPluginsToSend(rows) {
  return rows.filter((r) => r.on && r.state !== "everywhere").map((r) => r.id);
}
