import { expect } from "@open-wc/testing";
import { safeLibraryURL } from "../lib/url.js";

const ELEMENT = "https://assets.example/build/es6/node_modules/x/x.js";
const here = (path) => new URL(path, globalThis.location.href).href;

describe("safeLibraryURL", () => {
  let basePath;
  beforeEach(() => {
    basePath = globalThis.WCGlobalBasePath;
  });
  afterEach(() => {
    globalThis.WCGlobalBasePath = basePath;
  });

  it("accepts a folder on this origin, the element's host or the HAX CDN", () => {
    expect(safeLibraryURL("/lib/dist/", ELEMENT)).to.equal(here("/lib/dist"));
    expect(safeLibraryURL("lib//", ELEMENT)).to.equal(here("lib"));
    for (const url of [
      "https://assets.example/lib",
      "https://cdn.hax.cloud/cdn/lib",
      "https://cdn.webcomponents.psu.edu/cdn/lib",
    ]) {
      expect(safeLibraryURL(url + "/", ELEMENT)).to.equal(url);
    }
  });

  it("accepts the host the page loads its elements from", () => {
    const url = "https://on-prem.example/lib";
    expect(safeLibraryURL(url, ELEMENT)).to.equal("");
    globalThis.WCGlobalBasePath = "https://on-prem.example/cdn/";
    expect(safeLibraryURL(url, ELEMENT)).to.equal(url);
  });

  it("refuses every other host, scheme and value", () => {
    for (const value of [
      "https://elsewhere.example/lib",
      "//elsewhere.example/lib",
      "http://cdn.hax.cloud/lib",
      "https://cdn.hax.cloud.elsewhere.example/lib",
      "https://notcdn.hax.cloud.example/lib",
      "https://cdn.jsdelivr.net/npm/anything",
      "javascript:alert(1)",
      "data:text/javascript,1",
      "blob:https://assets.example/1",
      "https://",
      "",
      "  ",
      null,
      undefined,
      {},
    ]) {
      expect(safeLibraryURL(value, ELEMENT), String(value)).to.equal("");
    }
  });
});
