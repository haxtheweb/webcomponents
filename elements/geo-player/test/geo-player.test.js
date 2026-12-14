import { html, fixture, expect, waitUntil } from "@open-wc/testing";
import { zipSync, strToU8 } from "fflate";
import "../geo-player.js";
import {
  readKml,
  readGeoFile,
  parseCoordinates,
  kmlInKmz,
} from "../lib/geo-player-data.js";

const KML = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
<Document>
  <name>Caves</name>
  <Placemark>
    <name>Lascaux</name>
    <description><![CDATA[<p>Paintings <img src="images/bull.png" onerror="alert(1)"> <a href="javascript:alert(1)">bad</a><script>alert(1)<\/script></p>]]></description>
    <Point><coordinates>1.1754,45.0538,0</coordinates></Point>
  </Placemark>
  <Folder>
    <name>Routes</name>
    <Placemark>
      <name>River</name>
      <MultiGeometry>
        <LineString><coordinates>1,45 2,46</coordinates></LineString>
        <Point><coordinates>1,45</coordinates></Point>
      </MultiGeometry>
    </Placemark>
    <Placemark>
      <name>Valley</name>
      <Polygon><outerBoundaryIs><LinearRing><coordinates>1,45 2,45 2,46 1,45</coordinates></LinearRing></outerBoundaryIs></Polygon>
    </Placemark>
  </Folder>
  <gx:Tour><name>Fly through</name></gx:Tour>
</Document>
</kml>`;

describe("geo-player data", () => {
  it("reads coordinates as lat, lon, dropping ones out of range", () => {
    expect(parseCoordinates("1.5,45,0  200,10 x,y 2,46")).to.deep.equal([
      [45, 1.5],
      [46, 2],
    ]);
  });

  it("lists placemarks with their kind, place and folder", () => {
    const data = readKml(KML);
    expect(data.name).to.equal("Caves");
    expect(
      data.placemarks.map((p) => [p.name, p.kind, p.folder]),
    ).to.deep.equal([
      ["Lascaux", "point", ""],
      ["River", "path", "Routes"],
      ["Valley", "area", "Routes"],
    ]);
    expect(data.placemarks[0].at).to.deep.equal([45.0538, 1.1754]);
    expect(data.placemarks[1].shapes.length).to.equal(2);
    expect(data.earthOnly).to.deep.equal(["Tour"]);
  });

  it("sanitizes descriptions and shows the KMZ's own pictures", () => {
    // a 1x1 PNG
    const png = Uint8Array.from(
      atob(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
      ),
      (c) => c.charCodeAt(0),
    );
    const kmz = zipSync({
      "doc.kml": strToU8(KML),
      "images/bull.png": png,
    });
    const urls = new Map();
    const data = readGeoFile(kmz, "kmz", urls);
    const desc = data.placemarks[0].description;
    const div = document.createElement("div");
    div.appendChild(desc.cloneNode(true));
    expect(div.querySelector("script")).to.equal(null);
    expect(div.querySelector("img").hasAttribute("onerror")).to.equal(false);
    expect(div.querySelector("img").src.startsWith("blob:")).to.equal(true);
    expect(div.querySelector("a").getAttribute("href") || "").to.not.contain(
      "javascript:",
    );
    expect(urls.size).to.equal(1);
    urls.forEach((u) => URL.revokeObjectURL(u));
  });

  it("finds doc.kml first, as Google Earth does", () => {
    expect(kmlInKmz({ "a/other.kml": 1, "doc.kml": 1, "b.kml": 1 })).to.equal(
      "doc.kml",
    );
    expect(kmlInKmz({ "a/other.kml": 1, "b.kml": 1 })).to.equal("b.kml");
    expect(kmlInKmz({ "x.png": 1 })).to.equal(null);
  });

  it("reads a KML saved as .kmz, and refuses what isn't KML", () => {
    const bytes = new TextEncoder().encode(KML);
    expect(readGeoFile(bytes, "kmz").placemarks.length).to.equal(3);
    expect(() =>
      readGeoFile(new TextEncoder().encode("<html"), "kml"),
    ).to.throw();
  });
});

describe("geo-player list (haxtheweb/issues#3528)", () => {
  const sample = new URL("../lib/demo/field-trip.kmz", import.meta.url).href;

  it("lists the places in a KMZ from the site, with no consent needed", async () => {
    const el = await fixture(
      html`<geo-player source="${sample}" label="Field trip"></geo-player>`,
    );
    await waitUntil(
      () => el.shadowRoot.querySelectorAll("li.place").length === 3,
    );
    const names = [...el.shadowRoot.querySelectorAll("li.place .name")].map(
      (n) => n.textContent.trim(),
    );
    expect(names).to.deep.equal([
      "Old Main",
      "Walk to the library",
      "The lawn",
    ]);
    expect(
      el.shadowRoot.querySelector("li.place .meta").textContent,
    ).to.contain("40.7963");
    expect(el.shadowRoot.querySelector('a[part="download"]')).to.exist;
    await expect(el).shadowDom.to.be.accessible();
  });

  it("says so when the file can't be read", async () => {
    const el = await fixture(
      html`<geo-player
        source="/no-such-file.kmz"
        label="Missing"
      ></geo-player>`,
    );
    await waitUntil(() => el._status === "error");
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".notice").textContent).to.contain(
      "could not be read",
    );
  });

  it("asks before fetching a map file from another site", async () => {
    const el = await fixture(
      html`<geo-player
        source="https://maps.example.org/caves.kmz"
        label="Elsewhere"
      ></geo-player>`,
    );
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("hax-consent-gate")).to.exist;
    expect(el._status).to.equal("");
  });
});

describe("GeoPlayer test", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`
      <geo-player source="files/lesson21.kmz" label="Cave sites"
        ><p>Placemarks for the caves in this lesson.</p></geo-player
      >
    `);
  });

  it("basic will it blend", async () => {
    expect(element).to.exist;
  });

  it("reads the format from the file name", async () => {
    expect(element.resolvedType).to.equal("kmz");
    element.source = "maps/route.GPX?v=2";
    await element.updateComplete;
    expect(element.resolvedType).to.equal("gpx");
  });

  it("lets type override the file name", async () => {
    element.source = "files/route";
    element.type = "geojson";
    await element.updateComplete;
    expect(element.resolvedType).to.equal("geojson");
    element.type = "nonsense";
    await element.updateComplete;
    expect(element.resolvedType).to.equal("");
  });

  it("names the map with its label and links the file", async () => {
    const heading = element.shadowRoot.querySelector("h3.ddd-block-title");
    expect(heading.textContent.trim()).to.equal("Cave sites");
    const link = element.shadowRoot.querySelector('a[part="download"]');
    expect(link.getAttribute("href")).to.equal("files/lesson21.kmz");
    expect(link.hasAttribute("download")).to.equal(true);
    expect(link.textContent.trim()).to.equal("Download for Google Earth");
  });

  it("never links a javascript: source", async () => {
    element.source = "javascript:alert(1)";
    await element.updateComplete;
    expect(element.shadowRoot.querySelector('a[part="download"]')).to.equal(
      null,
    );
  });

  it("says when no file is set", async () => {
    element.source = "";
    await element.updateComplete;
    expect(element.shadowRoot.querySelector('a[part="download"]')).to.equal(
      null,
    );
    expect(element.shadowRoot.querySelector(".notice").textContent).to.contain(
      "No map file",
    );
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });

  describe("dark mode", () => {
    const root = document.documentElement;
    const body = document.body;
    let previous;
    beforeEach(() => {
      previous = {
        scheme: root.style.colorScheme,
        background: body.style.backgroundColor,
        color: body.style.color,
      };
      // light-dark() resolves against the used color-scheme. The explicit
      // Canvas background is needed because axe assumes a white page when
      // none is set, which would hide dark mode contrast failures.
      root.style.colorScheme = "dark";
      body.style.backgroundColor = "Canvas";
      body.style.color = "CanvasText";
    });
    afterEach(() => {
      root.style.colorScheme = previous.scheme;
      body.style.backgroundColor = previous.background;
      body.style.color = previous.color;
    });

    it("passes the a11y audit in dark mode", async () => {
      await expect(element).shadowDom.to.be.accessible();
    });
  });
});
