/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { toJS } from "mobx";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxcmsGogglesPanel } from "./haxcms-goggles-panel.js";
import {
  ISSUES_REPO,
  REPORT_KINDS,
  URL_BUDGET,
  reportTitle,
} from "./haxcms-goggles-report.js";
import { store } from "../haxcms-site-store.js";
import { LostState } from "./site-lost-page-state.js";

/** the site's own GitHub repository from site.json, when it names one */
function siteRepo() {
  const m = toJS(store.manifest) || {};
  const git = (m.metadata && m.metadata.site && m.metadata.site.git) || {};
  const url = String(git.publicRepoUrl || "").replace(/\/+$/, "");
  return /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(url) ? url : "";
}

/** the link or menu item under the pointer, never the goggles' own UI */
function pick(path) {
  for (const n of path) {
    if (!n || n.nodeType !== 1) continue;
    if (
      n.localName === SiteLostPageLens.tag ||
      n.localName === "haxcms-goggles"
    ) {
      return null;
    }
    if (n.localName === "a" && n.getAttribute("href")) {
      const label = String(n.textContent || n.getAttribute("aria-label") || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 80);
      return { node: n, comp: n, label: label || n.getAttribute("href") };
    }
  }
  return null;
}

/** a link the visitor pointed at becomes the one that sent them here */
function choose(found) {
  const page = toJS(store.activeItem) || {};
  LostState.set({
    pointed: {
      label: found.label,
      href: String(found.node.getAttribute("href")).slice(0, 300),
      onPage: page.id === "404" ? "" : page.title || "",
    },
  });
}

/** what the goggles' Lost page lens hands the goggles when it is put on */
export const lens = {
  sayText:
    "Lost page lens. Point at the link or menu item that sent you here, then send the report.",
  pick,
  choose,
  panel: "site-lost-page-lens",
};

/**
 * `site-lost-page-lens`
 * The goggles panel for the Lost page lens, put on from the 404. It shows
 * the address that was missed and where the visitor came from; with the
 * lens on they can point at the link or menu item that sent them, add a
 * few words, and open a new issue: in the site's own repository when
 * site.json names one, otherwise in the goggles bug form of
 * haxtheweb/issues. The report is a link the visitor reviews on GitHub
 * before anything is sent; no API is called.
 *
 * @element site-lost-page-lens
 */
export class SiteLostPageLens extends I18NMixin(HaxcmsGogglesPanel) {
  static get tag() {
    return "site-lost-page-lens";
  }

  constructor() {
    super();
    this.t = {
      ...this.t,
      title: "Report a missing page",
      tried: "Address you tried",
      cameFrom: "Where you came from",
      cameFromNone: "Typed in, or a link from another site",
      pointedAt: "Link that sent you here",
      pointHelp:
        "Optional: with the lens on, tap the link or menu item you followed.",
      pointNone: "Nothing picked yet",
      clearPick: "Clear",
      lookingFor: "What were you looking for?",
      lookingHelp: "A few words help whoever fixes it.",
      send: "Open the report on GitHub",
      sendHelpSite:
        "Opens a new issue on this site's repository. You can review it before it is sent.",
      sendHelpHax:
        "Opens a new issue in haxtheweb/issues. You can review it before it is sent.",
      already: "Already reported?",
      picked: "Picked: {what}",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../../locales/site-lost-page-lens.en.json", import.meta.url)
          .href + "/../",
    });
  }

  get panelTitle() {
    return this.t.title;
  }

  get panelIcon() {
    return "icons:report";
  }

  connectedCallback() {
    super.connectedCallback();
    this._unwatch = LostState.watch(() => {
      if (LostState.pointed) {
        this._said = this.t.picked.replace("{what}", LostState.pointed.label);
      }
      this.requestUpdate();
    });
  }

  disconnectedCallback() {
    if (this._unwatch) this._unwatch();
    super.disconnectedCallback();
  }

  static get styles() {
    return [
      super.styles,
      css`
        dl {
          margin: 0 0 var(--ddd-spacing-2);
          padding: 0;
          border: none;
        }
        dt {
          font-size: var(--hax-ui-font-size-sm, 14px);
          color: var(--hax-ui-text-muted);
          margin-top: var(--ddd-spacing-3);
        }
        dd {
          margin: var(--ddd-spacing-1) 0 0;
          font-weight: var(--ddd-font-weight-bold);
          overflow-wrap: anywhere;
        }
        code {
          font-family: var(--ddd-font-secondary, monospace);
        }
        .muted {
          font-size: var(--hax-ui-font-size-sm, 14px);
          color: var(--hax-ui-text-muted);
        }
        p.muted {
          margin: 0 0 var(--ddd-spacing-4);
        }
        .row {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          flex-wrap: wrap;
        }
        .send {
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-2);
          margin-top: var(--ddd-spacing-4);
        }
        a.hax-ui-btn {
          text-decoration: none;
          min-height: 36px;
        }
        .already {
          color: var(--hax-ui-text);
          min-height: 24px;
          display: inline-flex;
          align-items: center;
          text-decoration: underline;
        }
      `,
    ];
  }

  /** the new-issue link, kept under the URL size GitHub accepts */
  _report() {
    let notes = String(LostState.notes || "").trim();
    let r = this._reportWith(notes);
    // a long note is what overflows GitHub's URL limit; shorten it, never the URL
    while (r.url.length > URL_BUDGET && notes.length) {
      notes = notes.slice(0, Math.floor(notes.length / 2));
      r = this._reportWith(notes);
    }
    return r;
  }

  _reportWith(notes) {
    const m = toJS(store.manifest) || {};
    const s = LostState;
    const missed = "/" + (s.missed || "");
    const from = s.from;
    const lines = [
      "- Missing address: `" + missed + "`",
      "- Site: " + (m.title || "") + " (" + globalThis.location.origin + ")",
      "- Came from: " +
        (from
          ? from.title + " (`/" + from.slug + "`)"
          : "typed in or another site"),
      "- Link followed: " +
        (s.pointed
          ? '"' +
            s.pointed.label +
            '" -> `' +
            s.pointed.href +
            "`" +
            (s.pointed.onPage ? " on " + s.pointed.onPage : "")
          : "not picked"),
      "- Page offered instead: " + (s.offered.join(", ") || "none"),
      "- Browser: " + globalThis.navigator.userAgent,
    ];
    const summary = "Missing page " + missed.slice(0, 120);
    const repo = siteRepo();
    const p = new URLSearchParams();
    let url;
    if (repo) {
      p.set("title", summary);
      p.set(
        "body",
        (notes ? notes + "\n\n" : "") + "### Details\n" + lines.join("\n"),
      );
      url = repo + "/issues/new?" + p.toString();
    } else {
      p.set("template", REPORT_KINDS.bug.form);
      p.set("title", reportTitle("bug", "site-lost-page", summary));
      p.set("description", notes);
      p.set("element", "- Tag: `site-lost-page`");
      p.set("context", lines.join("\n"));
      url = ISSUES_REPO + "/issues/new?" + p.toString();
    }
    return { url, repo };
  }

  _alreadyUrl(repo) {
    const q =
      "is:issue in:title " +
      JSON.stringify("Missing page /" + String(LostState.missed).slice(0, 120));
    return (repo || ISSUES_REPO) + "/issues?q=" + encodeURIComponent(q);
  }

  _clearPick() {
    LostState.set({ pointed: null });
    this._said = "";
  }

  renderBody() {
    const s = LostState;
    const r = this._report();
    return html`<dl>
        <dt>${this.t.tried}</dt>
        <dd><code>/${s.missed}</code></dd>
        <dt>${this.t.cameFrom}</dt>
        <dd>
          ${
            s.from
              ? html`${s.from.title} <code>/${s.from.slug}</code>`
              : this.t.cameFromNone
          }
        </dd>
        <dt>${this.t.pointedAt}</dt>
        <dd>
          ${
            s.pointed
              ? html`<span class="row"
                  >"${s.pointed.label}"
                  <button
                    type="button"
                    class="hax-ui-btn ghost"
                    @click="${this._clearPick}"
                  >
                    ${this.t.clearPick}
                  </button></span
                >`
              : html`<span class="muted">${this.t.pointNone}</span>`
          }
        </dd>
      </dl>
      <p class="muted">${this.t.pointHelp}</p>
      ${this.field(
        this.t.lookingFor,
        s.notes,
        (v) => {
          LostState.notes = v;
        },
        "textarea",
        this.t.lookingHelp,
      )}
      <div class="send">
        <a
          class="hax-ui-btn primary"
          href="${r.url}"
          target="_blank"
          rel="noopener noreferrer"
          @click="${(e) => {
            // the notes may have changed since this was drawn
            e.currentTarget.href = this._report().url;
          }}"
          ><simple-icon-lite icon="icons:open-in-new"></simple-icon-lite
          >${this.t.send}</a
        >
        <p class="muted">
          ${r.repo ? this.t.sendHelpSite : this.t.sendHelpHax}
        </p>
        <a
          class="already"
          href="${this._alreadyUrl(r.repo)}"
          target="_blank"
          rel="noopener noreferrer"
          >${this.t.already}</a
        >
      </div>`;
  }
}

globalThis.customElements.define(SiteLostPageLens.tag, SiteLostPageLens);
