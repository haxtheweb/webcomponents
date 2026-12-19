/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css } from "lit";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import { applyFromStore } from "./storeApply.js";

const HAXCMSThemeParts = function (SuperClass) {
  return class extends SuperClass {
    constructor() {
      super();
      this.__disposer = this.__disposer ? this.__disposer : [];
      this.__themePartsDisposers = null;
    }
    /**
     * Subscribe to the store while connected. These autoruns used to be
     * created in the constructor and were never disposed, so every element
     * using this mixin (HAXCMSButton, haxcms-button-add, site-menu parts...)
     * stayed reachable from the store after it was removed. Created before
     * super.connectedCallback() so the first render already has the values.
     */
    connectedCallback() {
      if (!this.__themePartsDisposers) {
        this.__themePartsDisposers = [
          autorun((_reaction) => {
            const _mobx_val_0 = toJS(store.editMode);
            Promise.resolve().then(() => {
              this._syncThemePartsEditMode(_mobx_val_0);
            });
          }),
          autorun((_reaction) => {
            const _mobx_val_0 = toJS(store.darkMode);
            applyFromStore(_reaction, () => {
              const darkMode = _mobx_val_0;
              if (this.darkMode !== darkMode) {
                this.darkMode = darkMode;
              }
              if (this.dark !== darkMode) {
                this.dark = darkMode; // alignment w/ simple colors for reactive content!
              }
            });
          }),
        ];
      }
      if (super.connectedCallback) {
        super.connectedCallback();
      }
    }
    disconnectedCallback() {
      if (this.__themePartsDisposers) {
        this.__themePartsDisposers.forEach((dispose) => dispose());
        this.__themePartsDisposers = null;
      }
      if (super.disconnectedCallback) {
        super.disconnectedCallback();
      }
    }
    /**
     * Reflect store.editMode. Entering edit mode waits for the site editor
     * to have the editable copy ready, the same gate HAXCMSTheme uses
     * (_syncEditMode), so a theme does not hide its viewer content and dim
     * its parts before the editor can take their place; that left the page
     * empty for several frames (haxtheweb/issues#3263). Leaving is immediate.
     */
    _syncThemePartsEditMode(editMode) {
      // themes route through their own gate
      if (typeof this._syncEditMode === "function") {
        this._syncEditMode(editMode);
        return;
      }
      const editor =
        store.cmsSiteEditor && store.cmsSiteEditor.instance
          ? store.cmsSiteEditor.instance
          : null;
      if (
        editMode &&
        !this.editMode &&
        editor &&
        editor.isConnected &&
        typeof editor.whenEditModeReady === "function"
      ) {
        editor.whenEditModeReady().then(() => {
          if (store.editMode && !this.editMode) {
            this.editMode = true;
          }
        });
        return;
      }
      if (this.editMode !== editMode) {
        this.editMode = editMode;
      }
    }
    /**
     * A part dimmed for edit mode can't be clicked (pointer-events: none);
     * make it inert too, so keyboard focus and assistive technology skip it
     * the same way, and it reads as the inactive control it looks like
     * (WCAG 1.4.11 does not apply to inactive controls). Only parts this
     * mixin made inert are let go again.
     */
    updated(changedProperties) {
      if (super.updated) {
        super.updated(changedProperties);
      }
      const root = this.shadowRoot;
      if (!root) {
        return;
      }
      root.querySelectorAll('[part~="edit-mode-active"]').forEach((el) => {
        // a theme that keeps a dimmed part clickable (setting
        // --haxcms-theme-parts-edit-mode-active-pointer-events) keeps it usable
        if (
          !el.inert &&
          globalThis.getComputedStyle(el).pointerEvents === "none"
        ) {
          el.inert = true;
          el.__themePartsInert = true;
        }
      });
      root.querySelectorAll("[inert]").forEach((el) => {
        if (
          el.__themePartsInert &&
          !(el.getAttribute("part") || "")
            .split(/\s+/)
            .includes("edit-mode-active")
        ) {
          el.inert = false;
          el.__themePartsInert = false;
        }
      });
    }
    static get styles() {
      let styles = [];
      if (super.styles) {
        styles = super.styles;
      }
      return [
        styles,
        css`
          [part="edit-mode-active"],
          [part*="edit-mode-active"] {
            pointer-events: var(
              --haxcms-theme-parts-edit-mode-active-pointer-events,
              none
            );
            opacity: var(--haxcms-theme-parts-edit-mode-active-opacity, 0.5);
            filter: var(
              --haxcms-theme-parts-edit-mode-active-filter,
              blur(1px)
            );
            /* a site-region inside is dimmed by this part already */
            --haxcms-site-region-dimmed-opacity: 1;
            --haxcms-site-region-dimmed-filter: none;
          }
        `,
      ];
    }
    static get properties() {
      let props = super.properties || {};
      return {
        ...props,
        editMode: {
          type: Boolean,
          attribute: "edit-mode",
          reflect: true,
        },
        darkMode: {
          type: Boolean,
          attribute: "dark-mode",
          reflect: true,
        },
      };
    }
  };
};

export { HAXCMSThemeParts };
