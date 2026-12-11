/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import {
  DDDBlockStyles,
  renderDDDBlockHeader,
} from "@haxtheweb/d-d-d/lib/DDDBlock.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";

/** file formats geo-player understands, by extension */
const GEO_TYPES = ["kmz", "kml", "geojson", "gpx"];

/**
 * `geo-player`
 * `Plays map data files (KMZ, KML, later GeoJSON and GPX) from a site`
 *
 * Placeholder release (haxtheweb/issues#3528): the attributes below are the
 * element's lasting front-end API, so content written now (by authors or by
 * migration scripts) keeps working when the map viewer lands. Until then it
 * shows the label, the description and a download link to the file.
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
    this.t = this.t || {};
    this.t = {
      ...this.t,
      map: "Map",
      download: "Download map file",
      downloadEarth: "Download for Google Earth",
      noSource: "No map file has been set.",
      previewSoon:
        "The interactive map is not available here yet. Download the file to open it in a map app.",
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
    };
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
        }
        :host([hidden]) {
          display: none;
        }
        .body {
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-3);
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
        <p class="notice">${href ? this.t.previewSoon : this.t.noSource}</p>
      </div>
    </figure>`;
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
