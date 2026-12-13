/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import {
  DDDBlockStyles,
  renderDDDBlockHeader,
} from "@haxtheweb/d-d-d/lib/DDDBlock.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import { HaxConsentController } from "@haxtheweb/hax-consent-gate/lib/hax-consent-embeds.js";
import { readGeoFile } from "./lib/geo-player-data.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";

/** file formats geo-player understands, by extension */
const GEO_TYPES = ["kmz", "kml", "geojson", "gpx"];

/**
 * `geo-player`
 * `Plays map data files (KMZ, KML, later GeoJSON and GPX) from a site`
 *
 * The attributes below are the element's lasting front-end API
 * (haxtheweb/issues#3528), so content written now (by authors or by
 * migration scripts) keeps working when the map view lands. A KMZ or KML is
 * read in the browser and its placemarks listed as text (name, place and
 * description), with a download link to the file. The list needs no map and
 * no third-party tiles; a file on another site waits for consent first.
 * - source: the map file's address
 * - type: kmz | kml | geojson | gpx; left empty it is read from source
 * - label: the map's name, shown as its heading and used as its
 *   accessible name
 * - default slot: a description or caption shown with the map
 *
 * @demo demo/index.html
 * @element geo-player
 */
export class GeoPlayer extends DDDSuper(I18NMixin(LitElement)) {
  static get tag() {
    return "geo-player";
  }

  constructor() {
    super();
    this.source = "";
    this.type = "";
    this.label = "";
    this._data = null;
    this._status = "";
    // blob: addresses for pictures inside a KMZ, revoked when it changes
    this._urls = new Map();
    this._loaded = "";
    // a map file on another site is a third-party request: it waits for
    // HaxConsent like any embed. Files on the site itself need nothing.
    this._consent = new HaxConsentController(this, () =>
      sanitizeURLValue(this.source, ""),
    );
    this.t = this.t || {};
    this.t = {
      ...this.t,
      map: "Map",
      download: "Download map file",
      downloadEarth: "Download for Google Earth",
      noSource: "No map file has been set.",
      previewSoon:
        "The interactive map is not available here yet. Download the file to open it in a map app.",
      loading: "Reading the map file…",
      unreadable:
        "This map file could not be read here. Download it to open it in a map app.",
      places: "Places on this map",
      noPlaces: "This map file has no places to list.",
      point: "Point",
      path: "Path",
      area: "Area",
      earthOnly:
        "This file also has content only Google Earth can show, such as tours, 3D models or time animation. Download it to see everything.",
      latLon: "{lat}, {lon}",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/geo-player.en.json", import.meta.url).href + "/../",
    });
  }

  static get properties() {
    return {
      ...super.properties,
      /** address of the map file (.kmz, .kml, .geojson, .gpx) */
      source: { type: String, reflect: true },
      /** kmz | kml | geojson | gpx; empty means read it from source */
      type: { type: String, reflect: true },
      /** the map's name: its heading and accessible name */
      label: { type: String, reflect: true },
      _data: { state: true },
      _status: { state: true },
    };
  }

  disconnectedCallback() {
    this._forget();
    this._loaded = "";
    super.disconnectedCallback();
  }

  updated(changed) {
    if (super.updated) {
      super.updated(changed);
    }
    // after this update, not inside it: loading sets state of its own
    if (changed.has("source") || changed.has("type") || !this._loaded) {
      queueMicrotask(() => this._load());
    }
  }

  _forget() {
    this._urls.forEach((url) => globalThis.URL.revokeObjectURL(url));
    this._urls = new Map();
    this._data = null;
  }

  // read the file once per source and type, when it may be fetched
  async _load() {
    const type = this.resolvedType;
    const href = sanitizeURLValue(this.source, "");
    const key = `${type} ${href}`;
    if (key === this._loaded || !this.isConnected) {
      return;
    }
    if (!href || (type !== "kmz" && type !== "kml")) {
      this._loaded = key;
      this._forget();
      this._status = "";
      return;
    }
    if (!this._consent.allowed) {
      return;
    }
    this._loaded = key;
    this._forget();
    this._status = "loading";
    try {
      const response = await globalThis.fetch(href);
      if (!response.ok) {
        throw new Error(String(response.status));
      }
      const bytes = await response.arrayBuffer();
      // the source changed while this one was on its way
      if (key !== this._loaded) {
        return;
      }
      const urls = new Map();
      const data = readGeoFile(bytes, type, urls);
      if (key !== this._loaded) {
        urls.forEach((url) => globalThis.URL.revokeObjectURL(url));
        return;
      }
      this._urls = urls;
      this._data = data;
      this._status = "ready";
    } catch {
      if (key === this._loaded) {
        this._status = "error";
      }
    }
  }

  /**
   * The file's format: the type attribute when it names a known format,
   * otherwise the extension of source.
   * @returns {String} kmz | kml | geojson | gpx, or "" when unknown
   */
  get resolvedType() {
    const given = String(this.type || "")
      .trim()
      .toLowerCase();
    if (GEO_TYPES.includes(given)) {
      return given;
    }
    const path = String(this.source || "")
      .split(/[?#]/)[0]
      .toLowerCase();
    const dot = path.lastIndexOf(".");
    const ext = dot === -1 ? "" : path.slice(dot + 1);
    return GEO_TYPES.includes(ext) ? ext : "";
  }

  static get styles() {
    return [
      super.styles,
      DDDBlockStyles,
      css`
        :host {
          display: block;
          container-type: inline-size;
        }
        /* the download button drops under the title and its words wrap,
           so longer translations stay inside the block */
        .ddd-block-header {
          flex-wrap: wrap;
        }
        .ddd-block-actions {
          max-width: 100%;
          min-width: 0;
        }
        .ddd-block-action.has-text {
          max-width: 100%;
          height: auto;
          min-height: var(--ddd-control-height-sm, 32px);
          white-space: normal;
        }
        .ddd-block-action.has-text span {
          min-width: 0;
          overflow-wrap: anywhere;
        }
        @container (max-width: 480px) {
          .ddd-block-actions {
            flex: 1 1 100%;
            justify-content: flex-start;
          }
        }
        :host([hidden]) {
          display: none;
        }
        .body {
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-3);
        }
        .places {
          margin: var(--ddd-spacing-0);
          padding: var(--ddd-spacing-0);
          list-style: none;
          display: grid;
          gap: var(--ddd-spacing-2);
        }
        .places h4 {
          margin: var(--ddd-spacing-0) 0 var(--ddd-spacing-2);
          font-size: var(--ddd-font-size-xs);
        }
        .place {
          padding: var(--ddd-spacing-2) var(--ddd-spacing-3);
          border-inline-start: var(--ddd-border-size-md) solid
            var(
              --ddd-palette-accent,
              light-dark(
                var(--ddd-theme-default-beaverBlue),
                var(--ddd-theme-default-skyBlue)
              )
            );
          background-color: light-dark(
            var(--ddd-theme-default-limestoneMaxLight),
            var(--ddd-theme-default-coalyGray)
          );
          border-radius: var(--ddd-radius-xs);
        }
        .place .name {
          margin: var(--ddd-spacing-0);
          font-size: var(--ddd-font-size-3xs);
          font-weight: var(--ddd-font-weight-bold);
        }
        .place .meta {
          display: flex;
          flex-wrap: wrap;
          gap: var(--ddd-spacing-2);
          margin: var(--ddd-spacing-1) 0 0;
          font-size: var(--ddd-font-size-4xs);
          color: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneLight)
          );
        }
        .place .description {
          margin-top: var(--ddd-spacing-2);
          font-family: var(--ddd-font-primary);
          font-size: var(--ddd-font-size-4xs);
          line-height: var(--ddd-lh-150);
          overflow-wrap: anywhere;
        }
        .place .description img {
          max-width: 100%;
          height: auto;
        }
        .place .description a {
          color: light-dark(
            var(--ddd-theme-default-link),
            var(--ddd-theme-default-linkLight)
          );
        }
        .place .description > :first-child {
          margin-top: var(--ddd-spacing-0);
        }
        .place .description > :last-child {
          margin-bottom: var(--ddd-spacing-0);
        }
        .notice {
          margin: var(--ddd-spacing-0);
          font-size: var(--ddd-font-size-4xs);
          color: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneLight)
          );
        }
      `,
    ];
  }

  render() {
    const type = this.resolvedType;
    const href = sanitizeURLValue(this.source, "");
    const earth = type === "kmz" || type === "kml";
    return html`<figure
      class="ddd-block"
      role="group"
      aria-labelledby="hdr"
      part="frame"
    >
      ${renderDDDBlockHeader({
        id: "hdr",
        icon: "maps:map",
        label: type ? `${this.t.map} · ${type.toUpperCase()}` : this.t.map,
        title: this.label,
        titleTag: "h3",
        actions: href
          ? html`<a
              class="ddd-block-action has-text"
              href="${href}"
              download
              part="download"
              ><simple-icon-lite
                icon="icons:file-download"
                aria-hidden="true"
              ></simple-icon-lite
              ><span>${earth ? this.t.downloadEarth : this.t.download}</span></a
            >`
          : null,
      })}
      <div class="body" part="body">
        <slot></slot>
        ${this._renderPlaces(href, type)}
      </div>
    </figure>`;
  }

  // a place's point as "lat, lon", in the reader's number format
  _latLon(at) {
    const fmt = (n) =>
      n.toLocaleString(this.getAttribute("lang") || undefined, {
        maximumFractionDigits: 5,
      });
    return this.t.latLon
      .replace("{lat}", () => fmt(at[0]))
      .replace("{lon}", () => fmt(at[1]));
  }

  _renderPlaces(href, type) {
    if (!href) {
      return html`<p class="notice">${this.t.noSource}</p>`;
    }
    if (type === "kmz" || type === "kml") {
      if (!this._consent.allowed) {
        return this._consent.gate({ aspect: "auto" });
      }
      if (this._status === "error") {
        return html`<p class="notice" role="status">${this.t.unreadable}</p>`;
      }
      if (this._status !== "ready" || !this._data) {
        return html`<p class="notice" role="status">${this.t.loading}</p>`;
      }
      const { placemarks, earthOnly } = this._data;
      return html`
        <section class="places" aria-labelledby="places">
          <h4 id="places">${this.t.places}</h4>
          ${
            placemarks.length
              ? html`<ol class="places" part="places">
                  ${placemarks.map(
                    (p) =>
                      html`<li class="place" part="place">
                        <p class="name">${p.name || this.t[p.kind] || ""}</p>
                        ${
                          p.kind || p.folder
                            ? html`<p class="meta">
                                ${p.kind ? html`<span>${this.t[p.kind]}</span>` : nothing}
                                ${p.at ? html`<span>${this._latLon(p.at)}</span>` : nothing}
                                ${p.folder ? html`<span>${p.folder}</span>` : nothing}
                              </p>`
                            : nothing
                        }
                        ${
                          p.description
                            ? html`<div class="description">
                                ${p.description.cloneNode(true)}
                              </div>`
                            : nothing
                        }
                      </li>`,
                  )}
                </ol>`
              : html`<p class="notice">${this.t.noPlaces}</p>`
          }
          ${
            earthOnly.length
              ? html`<p class="notice">${this.t.earthOnly}</p>`
              : nothing
          }
        </section>
        <p class="notice">${this.t.previewSoon}</p>
      `;
    }
    return html`<p class="notice">${this.t.previewSoon}</p>`;
  }

  /**
   * HAX hooks this element implements
   */
  haxHooks() {
    return {
      gizmoRegistration: "haxgizmoRegistration",
    };
  }

  /**
   * Register the haxProperties locales so HAX can translate the editor UI.
   */
  haxgizmoRegistration() {
    globalThis.dispatchEvent(
      new CustomEvent("i18n-manager-register-element", {
        detail: {
          namespace: `geo-player.haxProperties`,
          localesPath:
            new URL("./locales/geo-player.en.json", import.meta.url).href +
            "/../",
        },
      }),
    );
  }

  static get haxProperties() {
    return new URL(`./lib/${this.tag}.haxProperties.json`, import.meta.url)
      .href;
  }
}

globalThis.customElements.define(GeoPlayer.tag, GeoPlayer);
