/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// Source of the top of build.js (the magic script): the loader global claim,
// then the build cache check. `node scripts/build-magic-script.mjs` minifies
// this file into build.js; edit it here, never in build.js.
//
// Invariant: a loader global is never an element of the page. A browser
// answers globalThis.<name> with the element that has that id or name
// whenever the page has no property called <name>, so page content could
// otherwise stand in for the address the loader imports elements from. Each
// name below becomes the page's own property here (keeping a value the page
// set, dropping an element, a collection of elements or a frame's window), so
// content added to the page later cannot answer for it either. The same list
// and rule are in @haxtheweb/dynamic-import-registry (claimLoaderGlobals) for
// pages that load modules without this script, and haxcms-nodejs /
// haxcms-php keep these names out of stored ids (clobberGlobals).
(function (g) {
  try {
    var names = [
      "WCGlobalBasePath",
      "WCGlobalCDNPath",
      "WCGlobalCDNTimeout",
      "WCGlobalRegistryFileName",
      "WCAutoload",
      "WCAutoloadBasePath",
      "WCAutoloadEagerness",
      "WCAutoloadOptions",
      "WCAutoloadPluginRegistryProcessed",
      "WCAutoloadRegistry",
      "WCAutoloadRegistryFile",
      "WCAutoloadRegistryFileProcessed",
      "WCAutoloadRegistryRegistered",
      "DynamicImportRegistry",
      "MicroFrontendRegistryConfig",
      "__appCDN",
      "__appCDNBlockFallback",
      "__appCDNDefineGuard",
      "__appCustomEnv",
    ];
    var fromPage = function (value) {
      if (
        value === null ||
        (typeof value !== "object" && typeof value !== "function")
      ) {
        return false;
      }
      try {
        return (
          typeof value.nodeType === "number" ||
          typeof value.namedItem === "function" ||
          value.window === value
        );
      } catch {
        // a frame from another site refuses to be read
        return true;
      }
    };
    for (var i = 0; i < names.length; i++) {
      var value = g[names[i]];
      g[names[i]] = fromPage(value) ? undefined : value;
    }
  } catch {
    // the page loads without this step
  }
})(globalThis);
// The build cache check.
//
// Invariant: a browser never keeps running a mix of built files from two
// deploys. Built modules (build/...) are cached for a long time and their
// paths carry no version, so the build ID is what tells deploys apart:
// gulp stamps HAXCDNBuildId into build.js from a hash of every built file, and
// build.js itself is fetched fresh on every page load.
//
// - ID differs from the one this browser last saw: the build files this
//   browser has loaded from this CDN are fetched again past the cache, then
//   the page reloads once (only early in the page's life, never twice).
// - A file that could not be fetched (a dropped connection, a busy server) is
//   tried again, then kept as pending for the next page loads (five at most:
//   a file that never answers is not worth asking for forever).
// - A tab left open finds a new ID when it is shown again: the files are
//   refreshed in the background so the next page load is clean; the open
//   page is not reloaded, so nothing being edited is lost.
// - A module that fails to link (a stale file missing an export) gets the
//   same refresh and one reload: the backstop for anything the ID misses.
// - No ID (an unstamped development copy), no storage, or no fetch: the page
//   loads exactly as before. Nothing here may stop the loader below it.
//
// It runs in two places. At the top of build.js, and, stamped by the same gulp
// task, at the top of the built wc-autoload.js. A published site carries its
// own copy of build.js, which stays as old as the site's last publish (the
// oldest have no check at all), so it can't tell that the CDN's files moved
// on. Every one of them loads wc-autoload.js from the CDN, so the check there
// always knows the build it came with. For that to hold, a CDN that caches
// build/ for a long time leaves build.js, wc-registry.json and
// wc-autoload.js uncached.
// Each keeps its own record: a copy of build.js older than the CDN would
// otherwise see the newer ID and refresh on every page. Where both notice the
// same deploy, build.js does the refresh and settles both records.
(function (g) {
  try {
    var doc = g.document;
    // set by the stamp in wc-autoload.js, right before this runs there
    var auto = g.HAXAutoloadBuild || null;
    delete g.HAXAutoloadBuild;
    var id = (auto ? auto.id : g.HAXCDNBuildId) || "";
    // the same CDN base the loader below picks; wc-autoload.js is at
    // build/es6/node_modules/@haxtheweb/wc-autoload/ under it
    var base = auto
      ? new URL("../../../../../", auto.url).href
      : new URL(g.__appCDN || g.WCGlobalCDNPath || "./", doc.baseURI).href;
    var build = base + "build/";
    var autoKey = "hax-cdn-autoload:" + base;
    var key = auto ? autoKey : "hax-cdn-build:" + base;
    var src = auto
      ? auto.url
      : (doc.currentScript && doc.currentScript.src) || "";
    // what the check in build.js is doing on this page, for wc-autoload.js
    var first = (auto && g.HAXCDNBuildCheck) || null;
    if (first && first.base !== base) {
      first = null;
    }
    var mine = { base: base, id: id, busy: false };
    if (!auto) {
      g.HAXCDNBuildCheck = mine;
    }
    var store = g.localStorage;
    var seen = null;
    // a page loads hundreds of modules; keep their timing entries so the
    // list of what was loaded is complete
    try {
      g.performance.setResourceTimingBufferSize(3000);
    } catch {
      // the page loads without this step
    }
    try {
      seen = JSON.parse(store.getItem(key) || "null");
    } catch {
      // the page loads without this step
    }
    var urls = seen && Array.isArray(seen.u) ? seen.u : [];
    var pending = seen && Array.isArray(seen.p) ? seen.p : [];
    var tries = (seen && seen.n) || 0;
    var busy = false;
    var healed = false;
    // build files this page has requested from this CDN
    var loaded = function () {
      var out = [];
      try {
        g.performance.getEntriesByType("resource").forEach(function (r) {
          if (r.name.indexOf(build) === 0) {
            out.push(r.name.split("#")[0]);
          }
        });
      } catch {
        // the page loads without this step
      }
      return out;
    };
    var unique = function (list) {
      var keep = {};
      return list.filter(function (u) {
        if (keep[u]) {
          return false;
        }
        keep[u] = true;
        return true;
      });
    };
    var save = function () {
      urls = unique(urls.concat(loaded())).slice(-2000);
      try {
        var record = { i: id, u: urls };
        if (pending.length) {
          record.p = pending;
          record.n = tries;
        }
        store.setItem(key, JSON.stringify(record));
      } catch {
        // the page loads without this step
      }
    };
    // fetch past the cache, which replaces the cached copy; answers with the
    // files that could not be fetched. A few at a time: hundreds at once is
    // what makes some of them fail. A file the new deploy no longer has (404)
    // is done with
    var fetchAll = function (list) {
      var queue = list.slice();
      var failed = [];
      var next = function () {
        var u = queue.shift();
        if (!u) {
          return Promise.resolve();
        }
        return g
          .fetch(u, { cache: "reload" })
          .then(function (r) {
            if (!r.ok && r.status !== 404 && r.status !== 410) {
              throw r;
            }
            // the cached copy is replaced once the whole file has arrived
            return r.ok ? r.blob() : null;
          })
          .catch(function () {
            failed.push(u);
          })
          .then(next);
      };
      var lanes = [];
      for (var n = 0; n < 24; n++) {
        lanes.push(next());
      }
      return Promise.all(lanes).then(function () {
        return failed;
      });
    };
    var refresh = function (list) {
      return fetchAll(unique(list)).then(function (failed) {
        return failed.length ? fetchAll(failed) : failed;
      });
    };
    var early = function () {
      try {
        return g.performance.now() < 20000;
      } catch {
        return false;
      }
    };
    // one reload per reason per tab session, so a broken deploy can't loop
    var reloadOnce = function (reason) {
      try {
        var flag = "hax-cdn-reload:" + base + reason;
        if (!g.sessionStorage.getItem(flag)) {
          g.sessionStorage.setItem(flag, "1");
          return true;
        }
      } catch {
        // the page loads without this step
      }
      return false;
    };
    // build.js refreshed everything for this build: wc-autoload.js, which
    // comes with the same one, has nothing left to do for it
    var settleAuto = function () {
      try {
        var other = JSON.parse(store.getItem(autoKey) || "null");
        if (other && other.i !== id) {
          other.i = id;
          delete other.p;
          delete other.n;
          store.setItem(autoKey, JSON.stringify(other));
        }
      } catch {
        // the page loads without this step
      }
    };
    var renew = function (list, reload, reason) {
      busy = mine.busy = true;
      return refresh(list).then(function (failed) {
        busy = mine.busy = false;
        pending = failed;
        save();
        if (!auto && !failed.length) {
          settleAuto();
        }
        if (reload && early() && reloadOnce(reason)) {
          g.location.reload();
        }
      });
    };
    if (id && store) {
      if (seen && seen.i !== id && first && first.busy && first.id === id) {
        // build.js is on it and settles this record when it is done. Until
        // then the old ID stays, so the next page tries again if it can't
        busy = true;
      } else if (seen && seen.i && seen.i !== id) {
        renew(urls.concat(loaded()), true, id);
      } else if (pending.length) {
        tries++;
        renew(pending, true, "pending" + id).then(function () {
          if (tries >= 5) {
            pending = [];
            save();
          }
        });
      } else {
        save();
      }
      // record what this page loaded; skipped while a refresh is running so
      // an unfinished refresh is tried again on the next load
      g.addEventListener("pagehide", function () {
        if (!busy) {
          save();
        }
      });
      var checked = Date.now();
      doc.addEventListener("visibilitychange", function () {
        if (
          doc.visibilityState !== "visible" ||
          busy ||
          first ||
          !src ||
          Date.now() - checked < 300000
        ) {
          return;
        }
        checked = Date.now();
        g.fetch(src, { cache: "no-cache" })
          .then(function (r) {
            return r.ok ? r.text() : "";
          })
          .then(function (text) {
            var m = /HAX(?:CDNBuildId=|AutoloadBuild=\{id:)"([0-9a-f]+)"/.exec(
              text,
            );
            if (m && m[1] !== id && !busy) {
              id = m[1];
              renew(urls.concat(loaded()), false, id);
            }
          })
          .catch(function () {});
      });
    }
    // the backstop: a built module that fails to link. Once per page: build.js
    // listens already where it has this check
    if (first) {
      return;
    }
    var linkError =
      /provide an export|does not provide|import not found|binding name/i;
    var heal = function (extra) {
      if (healed) {
        return;
      }
      healed = true;
      renew(urls.concat(loaded(), extra), true, "link" + id).then(function () {
        if (!early()) {
          g.console.warn(
            "HAX: a built file was out of date and has been refreshed; reload the page to use it.",
          );
        }
      });
    };
    g.addEventListener("error", function (e) {
      var file = (e && e.filename) || "";
      var message = (e && e.message) || "";
      if (file.indexOf(build) !== 0 || !linkError.test(message)) {
        return;
      }
      var extra = [file];
      // Chrome names the module the export was looked for in
      var m = /module '([^']+)'/.exec(message);
      if (m) {
        try {
          extra.push(new URL(m[1], file).href);
        } catch {
          // the page loads without this step
        }
      }
      heal(extra);
    });
    g.addEventListener("unhandledrejection", function (e) {
      var r = e && e.reason;
      if (r && r.name === "SyntaxError" && linkError.test(r.message || "")) {
        heal([]);
      }
    });
  } catch {
    // the page loads without this step
  }
})(globalThis);
