/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html } from "lit";
import {
  HaxSchematizer,
  HaxElementizer,
} from "@haxtheweb/hax-body-behaviors/lib/HAXFields.js";
import "@haxtheweb/simple-fields/simple-fields.js";

/**
 * One settings field drawn the way the editor tray's Configure form draws
 * its fields (simple-fields from a HAX schema, class="hax-ui-side-panel"):
 * label, (i) for the description, then the control. Site Settings' Details,
 * SEO and Appearance use it so every settings field in HAX looks and works
 * the same (haxtheweb/issues#3542 E4). Include HaxUiAdminSidePanelFields in
 * the host's styles.
 *
 * The one-field list and value object are kept per host and field, so a
 * re-render keeps the inputs (and the caret) instead of rebuilding them; a
 * value that changes from outside (Discard) makes a new value object and
 * rebuilds the field, since simple-fields fills its inputs only when it
 * builds them.
 *
 * @param {HTMLElement} host the section drawing the field
 * @param {Object} field a HAX schema field (property, title, description,
 *   inputMethod, options or itemsList, required)
 * @param {*} value the field's current value
 * @param {function(string, *)} onValue called with (property, value) when
 *   the person changes it
 * @param {boolean} [changed] marks the row as changed since it was loaded
 */
export function renderAdminSchemaField(
  host,
  field,
  value,
  onValue,
  changed = false,
) {
  if (!host.__adminSchemaFields) {
    host.__adminSchemaFields = new Map();
    host.__adminSchemaValues = {};
    host.__adminSchemaSent = {};
  }
  const key = field.property;
  // keyed by what the field looks like, not the object: callers may build
  // a fresh field object each render, and a new list would rebuild the form
  const built = schemaField(field);
  const sig = JSON.stringify(built);
  let fields = host.__adminSchemaFields.get(key);
  if (!fields || fields.sig !== sig) {
    fields = { sig, list: [built] };
    host.__adminSchemaFields.set(key, fields);
  }
  const current = value === undefined || value === null ? "" : value;
  // simple-fields writes edits into its value object, so what was last
  // known is kept apart from it, as a string
  if (host.__adminSchemaSent[key] !== JSON.stringify(current)) {
    if (host.__adminSchemaSent[key] !== undefined) {
      fields.list = [built];
    }
    host.__adminSchemaValues[key] = { [key]: clone(current) };
    host.__adminSchemaSent[key] = JSON.stringify(current);
  }
  const values = host.__adminSchemaValues[key];
  return html`<simple-fields
    class="hax-ui-side-panel admin-schema-field"
    data-field="${key}"
    ?data-changed="${changed}"
    .fields="${fields.list}"
    .value="${values}"
    .schematizer="${HaxSchematizer}"
    .elementizer="${HaxElementizer}"
    .disableAutofocus="${true}"
    @value-changed="${(e) => {
      if (!e || !e.detail || !e.detail.value) {
        return;
      }
      const incoming = e.detail.value[key];
      if (incoming === undefined) {
        return;
      }
      const next = JSON.stringify(incoming);
      if (host.__adminSchemaSent[key] === next) {
        return;
      }
      // keep the same value object so simple-fields is not rebuilt mid-edit
      host.__adminSchemaSent[key] = next;
      onValue(key, clone(incoming));
    }}"
  ></simple-fields>`;
}

/** the schema simple-fields gets: itemsList becomes options for a select */
function schemaField(field) {
  const out = Object.assign({}, field);
  if (
    out.inputMethod === "select" &&
    !out.options &&
    Array.isArray(out.itemsList)
  ) {
    out.options = {};
    out.itemsList.forEach((item) => {
      out.options[String(item.value)] = item.text;
    });
  }
  delete out.itemsList;
  return out;
}

function clone(value) {
  return value && typeof value === "object"
    ? JSON.parse(JSON.stringify(value))
    : value;
}
