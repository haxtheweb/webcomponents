/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css, LitElement } from "lit";
import { HAXStore } from "./hax-store.js";
import { autorun, toJS } from "mobx";
import { localStorageGet } from "@haxtheweb/utils/lib/storage.js";
import { replaceThroughGt } from "@haxtheweb/utils/lib/safe-html.js";

/**
 * `hax-app-search`
 * `An element that brokers the visual display of a listing of material from an end point. The goal is to normalize data from some location which is media centric. This expects to get at least enough data in order to form a grid of items which are selectable. It's also generically implemented so that anything can be hooked up as a potential source for input (example: youtube API or custom in-house solution). The goal is to return enough info via fired event so that we can tell hax-body that the user selected a tag, properties, slot combination so that hax-body can turn the selection into a custom element / element injected into the hax-body slot.`
 * @microcopy - the mental model for this element
 * - hax-source - a backend that can supply items for selection by the user
 * - hax-body - the text are ultimately we are trying to insert this item into
 * @element hax-app-search
 */
class HaxAppSearch extends LitElement {
  /**
   * LitElement constructable styles enhancement
   */
  static get styles() {
    return [
      css`
        :host {
          display: none;
        }
      `,
    ];
  }
  constructor() {
    super();
    this.auto = false;
    this.headers = {};
    this.method = "GET";
    this.loading = false;
    this.requestData = {};
    this.media = [];
    this.resultMap = {};
    // initialize so updateSearchValues / loadAppData never read undefined
    // before _resetAppSearch (which runs on a 10ms timeout once activeApp
    // propagates) has populated the real browse params.
    this.requestParams = {};
    autorun(() => {
      const _mobx_val_0 = toJS(HAXStore.activeApp);
      Promise.resolve().then(() => {
        if (HAXStore.editMode) {
          this.activeApp = _mobx_val_0;
        }
      });
    });
    HAXStore.appSearch = this;
  }
  /**
   * generate appstore query
   */
  async loadAppData() {
    this.loading = true;
    let url = this.requestUrl(this.requestEndPoint, this.requestParams);
    const requestHeaders = this.buildRequestHeaders(this.requestParams, url);
    return await fetch(url, {
      headers: requestHeaders,
      method: this.method,
    })
      .then((response) => {
        if (response.ok) return response.json();
      })
      .then((json) => {
        return this._requestDataChanged(json);
      });
  }
  isV1ApiRequest(url = "") {
    const requestUrl = String(url || "").trim();
    if (requestUrl === "") {
      return false;
    }
    let pathname = requestUrl.split("?")[0];
    try {
      pathname = new URL(requestUrl).pathname || pathname;
    } catch {
      // intentionally empty
    }
    if (pathname.charAt(0) !== "/") {
      pathname = "/" + pathname;
    }
    return /\/x\/api\/v1(?:\/|$)/.test(pathname);
  }
  buildRequestHeaders(params = {}, _requestUrl = "") {
    const headers =
      this.headers && typeof this.headers === "object"
        ? { ...this.headers }
        : {};
    const siteToken = params.site_token
      ? String(params.site_token).trim()
      : params.siteToken
        ? String(params.siteToken).trim()
        : "";
    if (
      siteToken !== "" &&
      !Object.prototype.hasOwnProperty.call(headers, "X-HAXCMS-Site-Token") &&
      !Object.prototype.hasOwnProperty.call(headers, "x-haxcms-site-token")
    ) {
      headers["X-HAXCMS-Site-Token"] = siteToken;
    }
    // Phase 3 (M1): the access JWT is no longer persisted to localStorage.
    // Read it from the live HAXcms site store when present; fall back to
    // localStorage for non-HAXcms backends that still persist it there.
    let jwtValue = "";
    if (
      globalThis.HAXCMS &&
      globalThis.HAXCMS.instance &&
      globalThis.HAXCMS.instance.store &&
      typeof globalThis.HAXCMS.instance.store.jwt === "string"
    ) {
      jwtValue = String(globalThis.HAXCMS.instance.store.jwt || "").trim();
    }
    if (jwtValue === "" || jwtValue === "null") {
      jwtValue = String(localStorageGet("jwt", "") || "").trim();
    }
    if (jwtValue === "null") {
      jwtValue = "";
    }
    if (
      jwtValue !== "" &&
      !Object.prototype.hasOwnProperty.call(headers, "Authorization") &&
      !Object.prototype.hasOwnProperty.call(headers, "authorization")
    ) {
      headers.Authorization = `Bearer ${jwtValue}`;
    }
    return headers;
  }
  updated(changedProperties) {
    changedProperties.forEach((oldValue, propName) => {
      if (
        [
          "auto",
          "method",
          "headers",
          "requestEndPoint",
          "requestParams",
        ].includes(propName)
      ) {
        clearTimeout(this.__debounce);
        this.__debounce = setTimeout(() => {
          if (this.requestEndPoint) {
            this.loadAppData();
          }
        }, 100);
      }
      if (propName == "activeApp") {
        // ensure we overwrite completely
        this.requestParams = {};
        // ensure correct wipe of the search area assuming it has a search
        this.searchSchema = {};
        setTimeout(() => {
          this.searchSchema = {
            properties: {},
          };
          this._resetAppSearch(this.activeApp);
        }, 10);
      }
    });
  }
  requestUrl(url = "", params = {}) {
    const requestParams =
      params && typeof params === "object" ? { ...params } : {};
    if (Object.prototype.hasOwnProperty.call(requestParams, "site_token")) {
      delete requestParams.site_token;
    }
    if (Object.prototype.hasOwnProperty.call(requestParams, "siteToken")) {
      delete requestParams.siteToken;
    }
    let queryString = "";
    // support specialized appending data that is a string
    // to allow devs more flexibility
    if (
      HAXStore.connectionRewrites.appendUploadEndPoint != null &&
      requestParams.__HAXAPPENDUPLOADENDPOINT__
    ) {
      queryString = HAXStore.connectionRewrites.appendUploadEndPoint + "&";
    }
    queryString = queryString + this.queryStringData(requestParams);
    // look for a specialized param
    if (queryString) {
      let bindingChar = url.indexOf("?") >= 0 ? "&" : "?";
      return url + bindingChar + queryString;
    }
    return url;
  }
  /**
   * from queryString but without encoding param
   */
  queryStringData(params) {
    let queryParts = [];
    let param;
    let value;

    for (param in params) {
      value = params[param];
      //param = globalThis.encodeURIComponent(param);
      if (
        param == "__HAXAPPENDUPLOADENDPOINT__" ||
        param == "site_token" ||
        param == "siteToken"
      ) {
        // do nothing we skip these internal values
      } else if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++) {
          queryParts.push(
            param + "=" + globalThis.encodeURIComponent(value[i]),
          );
        }
      } else if (value !== null) {
        queryParts.push(param + "=" + globalThis.encodeURIComponent(value));
      } else {
        queryParts.push(param);
      }
    }

    return queryParts.join("&");
  }
  static get tag() {
    return "hax-app-search";
  }
  static get properties() {
    return {
      /**
       * Active app globally bound based on previous selection.
       */
      activeApp: {
        type: Object,
      },
      /**
       * Terms of service object
       */
      tos: {
        type: Array,
      },
      /**
       * Immediately perform a request.
       */
      auto: {
        type: Boolean,
      },
      /**
       * Search schema for presenting a form of input.
       */
      searchSchema: {
        type: Object,
      },
      /**
       * Custom headers for data binding from the App feed.
       */
      headers: {
        type: Object,
      },
      /**
       * Custom method for requesting data (almost always will be GET)
       */
      method: {
        type: String,
      },
      /**
       * loading
       */
      loading: {
        type: Boolean,
      },
      /**
       * Media request data updated
       */
      requestData: {
        type: Object,
      },
      /**
       * Media object, normalized.
       */
      media: {
        type: Array,
      },
      requestEndPoint: {
        type: String,
      },
      requestParams: {
        type: Object,
      },
      resultMap: {
        type: Object,
      },
    };
  }

  updateSearchValues(values) {
    let requestParams = this.requestParams;
    for (let property in values) {
      if (values[property] != "") {
        requestParams[property] = values[property];
      } else {
        // Input was cleared: drop the stale search param so we do not
        // re-request the previously typed term when the field is emptied.
        // Removing the param also satisfies the original don't-send-empty
        // intent (the param is simply omitted from the query string).
        delete requestParams[property];
      }
    }
    this.requestParams = { ...this.requestParams };
  }

  /**
   * Active app has changed.
   */
  _resetAppSearch(newValue) {
    if (newValue && newValue.details) {
      let app = newValue;
      let requestParams = {};
      // disable auto for a moment while we switch inputs
      this.auto = false;
      this.media = [];
      // see if we have any global settings for connections like api keys
      if (typeof app.connection.data !== typeof undefined) {
        requestParams = app.connection.data;
      }
      // see if the browse endpoint has local overrides
      if (typeof app.connection.operations.browse.data !== typeof undefined) {
        requestParams = Object.assign(
          requestParams,
          app.connection.operations.browse.data,
        );
      }
      this.method = app.connection.operations.browse.method;
      this.headers = {};
      if (typeof app.connection.headers !== typeof undefined) {
        this.headers = { ...app.connection.headers };
      }
      const requestSiteToken = requestParams.site_token
        ? String(requestParams.site_token).trim()
        : requestParams.siteToken
          ? String(requestParams.siteToken).trim()
          : "";
      if (requestSiteToken !== "") {
        if (
          !Object.prototype.hasOwnProperty.call(
            this.headers,
            "X-HAXCMS-Site-Token",
          ) &&
          !Object.prototype.hasOwnProperty.call(
            this.headers,
            "x-haxcms-site-token",
          )
        ) {
          this.headers["X-HAXCMS-Site-Token"] = requestSiteToken;
        }
        delete requestParams.site_token;
        delete requestParams.siteToken;
      }
      this.requestParams = { ...requestParams };
      // build the request end point
      let requestEndPoint =
        app.connection.protocol + "://" + app.connection.url;
      // ensure we build a url correctly
      if (requestEndPoint.substr(requestEndPoint.length - 1) !== "/") {
        requestEndPoint += "/";
      }
      // support local end point modification
      if (
        typeof app.connection.operations.browse.endPoint !== typeof undefined
      ) {
        requestEndPoint += app.connection.operations.browse.endPoint;
      }
      this.requestEndPoint = requestEndPoint;
      let searchSchema = {
        properties: {},
      };
      if (typeof app.connection.operations.browse.search !== typeof undefined) {
        searchSchema.properties = app.connection.operations.browse.search;
        this.searchSchema = { ...searchSchema };
      }
      this.resultMap = app.connection.operations.browse.resultMap;
      // map pagination if it has it (it better..)
      this.pagination = {};
      if (
        typeof app.connection.operations.browse.pagination !== typeof undefined
      ) {
        this.pagination = app.connection.operations.browse.pagination;
      }
      // reset the auto flag
      if (typeof app.connection.auto !== typeof undefined) {
        this.auto = app.connection.auto;
      } else {
        this.auto = true;
      }
    }
  }

  /**
   * Callback for when media has been updated via the end point
   */
  _requestDataChanged(newValue) {
    if (this.resultMap) {
      let media = [];
      let map = this.resultMap;
      let data = [];
      // look for the items element to draw our data from at its root
      // while supporting data that's purely direct result without an items
      // list to dig into
      if (this.resultMap.items) {
        if (
          typeof this._resolveObjectPath(map.items, newValue) !==
          typeof undefined
        ) {
          data = this._resolveObjectPath(map.items, newValue);
        } else {
          if (newValue != null) {
            data = newValue;
          }
        }
      } else {
        data = newValue;
      }
      if (data != null) {
        // step through and translate response data into a form we can easily
        // understand when stamping out our cards above.
        for (let i = 0; i < data.length; i++) {
          media[i] = {
            title: this._resolveObjectPath(map.preview.title, data[i]),
            details: this._resolveObjectPath(map.preview.details, data[i]),
            type: map.defaultGizmoType,
            map: {},
          };
          // strip HTML from details since it might contain complex content
          if (
            typeof media[i].details !== typeof undefined &&
            media[i].details != null
          ) {
            media[i].details = replaceThroughGt(
              media[i].details,
              /<(?=[^>])/g,
              "",
            );
          }
          // allow id to use deeper logic to split it back out
          if (map.preview.id.constructor === Object) {
            let tmp = this._resolveObjectPath(map.preview.id.property, data[i]);
            if (map.preview.id.op === "split") {
              tmp = tmp.split(map.preview.id.delimiter);
              media[i].id = tmp[map.preview.id.position];
            }
          } else {
            media[i].id = this._resolveObjectPath(map.preview.id, data[i]);
          }
          // image, while really useful is not required
          if (typeof map.preview.image !== typeof undefined) {
            media[i].image = this._resolveObjectPath(
              map.preview.image,
              data[i],
            );
          } else if (typeof map.image !== typeof undefined) {
            media[i].image = map.image;
          } else {
            media[i].image = "";
          }
          for (let prop in map.gizmo) {
            // check for a _url_source modifier... stupid youtube and others.
            if (prop === "_url_source") {
              let _id = "";
              if (typeof media[i].map.__id !== typeof undefined) {
                _id = media[i].map.__id;
              } else {
                _id = this._resolveObjectPath(map.gizmo.id, data[i]);
              }
              media[i].map.source = map.gizmo._url_source.replace(
                "<%= id %>",
                _id,
              );
              media[i].map.url = media[i].map.source;
            } else {
              if (map.gizmo[prop].constructor === Object) {
                let tmp = this._resolveObjectPath(
                  map.gizmo[prop].property,
                  data[i],
                );
                if (map.gizmo[prop].op === "split") {
                  tmp = tmp.split(map.gizmo[prop].delimiter);
                  media[i].map[prop] = tmp[map.gizmo[prop].position];
                  if (prop === "id") {
                    media[i].map.__id = media[i].map[prop];
                  }
                }
              } else {
                media[i].map[prop] = this._resolveObjectPath(
                  map.gizmo[prop],
                  data[i],
                );
              }
            }
          }
          // another sanity check, if we don't have a url but have a source bind that too
          if (
            typeof media[i].map.url === typeof undefined &&
            typeof media[i].map.source !== typeof undefined
          ) {
            media[i].map.url = media[i].map.source;
          }
          // gizmo type is also supported in the mapping element itself
          // Think an asset management backend as opposed to a specific
          // type of asset like video. If the item coming across can
          // effectively check what kind of gizmo is required for it
          // to work then we need to support that asset declaring the
          // gizmo type needed or we can use mimetype or a total guess
          // based on the file path returned (obviously the least accurate)
          // and if we dont get a hit then fallback to just the default
          if (typeof map.gizmo.type !== typeof undefined) {
            media[i].type = this._resolveObjectPath(map.gizmo.type, data[i]);
          } else if (typeof map.gizmo.mimetype !== typeof undefined) {
            media[i].type = HAXStore.mimeTypeToGizmoType(
              this._resolveObjectPath(map.gizmo.mimetype, data[i]),
            );
          } else if (HAXStore.guessGizmoType(map.gizmo) != "*") {
            // try and guess the type based on file ending
            media[i].type = HAXStore.guessGizmoType(map.gizmo);
          }
        }
        // this will trigger an aggressive repaint of the items
        this.media = [...media];
      }
    }
    this.loading = false;
    return this.media;
  }

  /**
   * Helper to take a multi-dimensional object and convert
   * it's reference into the real value. This allows for variable input defined
   * in a string to actually hit the deeper part of an object structure.
   */
  _resolveObjectPath(path, obj) {
    return path.split(".").reduce(function (prev, curr) {
      return prev ? prev[curr] : null;
    }, obj || self);
  }
}
globalThis.customElements.define(HaxAppSearch.tag, HaxAppSearch);
export { HaxAppSearch };
