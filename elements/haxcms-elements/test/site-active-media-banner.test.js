// Tests for site-active-media-banner, the hero media used by polaris-flex
// and clean-portfolio. Covers the pause control for background video.
import { fixture, expect, html } from "@open-wc/testing";
import { emulateMedia } from "@web/test-runner-commands";
import { SiteActiveMediaBanner } from "../lib/ui-components/active-item/site-active-media-banner.js";
import {
  framingCutUrl,
  framingFullUrl,
} from "@haxtheweb/d-d-d/lib/ImageFraming.js";
import {
  MEDIA_BANNER_SHAPES,
  mediaBannerFrames,
} from "../lib/core/utils/media-banner-framing.js";

const RECT = { x: 0.12, y: 0, w: 0.763, h: 1 };

async function imageBanner(source, framing, keepCuts = false) {
  const el = await fixture(
    html`<site-active-media-banner></site-active-media-banner>`,
  );
  // the cuts aren't served here; keep them in place to look at them
  if (keepCuts) el._imgError = () => {};
  await el.updateComplete;
  el.mediaSource = source;
  el.framing = framing;
  await el.updateComplete;
  await el.updateComplete;
  return el;
}

async function videoBanner() {
  const el = await fixture(
    html`<site-active-media-banner></site-active-media-banner>`,
  );
  // let the store autorun settle before setting our own source
  await new Promise((r) => setTimeout(r, 0));
  el.mediaSource = "files/hero.mp4";
  await el.updateComplete;
  await el.updateComplete;
  return el;
}

describe("site-active-media-banner", () => {
  afterEach(async () => {
    await emulateMedia({ reducedMotion: "no-preference" });
  });

  it("detects video from the file extension", async () => {
    const el = await videoBanner();
    expect(el.mediaType).to.equal("video");
    expect(el.shadowRoot.querySelector("video")).to.exist;
  });

  it("renders a labelled pause button for background video", async () => {
    await emulateMedia({ reducedMotion: "no-preference" });
    const el = await videoBanner();
    const control = el.shadowRoot.querySelector(".media-control");
    expect(control).to.exist;
    expect(control.localName).to.equal("simple-icon-button-lite");
    expect(control.getAttribute("label")).to.equal("Pause background video");
    expect(control.getAttribute("icon")).to.equal("av:pause-circle-outline");
  });

  it("hides the decorative video from assistive tech", async () => {
    const el = await videoBanner();
    const video = el.shadowRoot.querySelector("video");
    expect(video.getAttribute("aria-hidden")).to.equal("true");
    expect(video.getAttribute("tabindex")).to.equal("-1");
  });

  it("toggles between pause and play from the button", async () => {
    await emulateMedia({ reducedMotion: "no-preference" });
    const el = await videoBanner();
    const control = el.shadowRoot.querySelector(".media-control");
    control.click();
    await el.updateComplete;
    expect(el.playing).to.equal(false);
    expect(control.getAttribute("label")).to.equal("Play background video");
    expect(control.getAttribute("icon")).to.equal("av:play-circle-outline");
    control.click();
    await el.updateComplete;
    expect(el.playing).to.equal(true);
    expect(control.getAttribute("label")).to.equal("Pause background video");
  });

  it("does not toggle when the banner itself is clicked", async () => {
    const el = await videoBanner();
    const before = el.playing;
    el.click();
    await el.updateComplete;
    expect(el.playing).to.equal(before);
  });

  it("starts paused without autoplay when reduced motion is requested", async () => {
    await emulateMedia({ reducedMotion: "reduce" });
    expect(SiteActiveMediaBanner.prefersReducedMotion()).to.equal(true);
    const el = await videoBanner();
    expect(el.playing).to.equal(false);
    expect(el.shadowRoot.querySelector("video").hasAttribute("autoplay")).to.be
      .false;
    expect(
      el.shadowRoot.querySelector(".media-control").getAttribute("label"),
    ).to.equal("Play background video");
  });

  it("keeps the control inside the banner at the end corner", async () => {
    const el = await videoBanner();
    el.style.setProperty("--media-banner-height", "300px");
    el.style.width = "600px";
    await el.updateComplete;
    const banner = el.shadowRoot.querySelector(".media-banner");
    const control = el.shadowRoot.querySelector(".media-control");
    const b = banner.getBoundingClientRect();
    const c = control.getBoundingClientRect();
    expect(Math.round(c.width)).to.equal(48);
    expect(Math.round(c.height)).to.equal(48);
    expect(Math.round(b.right - c.right)).to.equal(16);
    expect(Math.round(b.bottom - c.bottom)).to.equal(16);
  });

  it("renders nothing for an unsupported source", async () => {
    const el = await fixture(
      html`<site-active-media-banner></site-active-media-banner>`,
    );
    await new Promise((r) => setTimeout(r, 0));
    el.mediaSource = "files/notes.pdf";
    await el.updateComplete;
    await el.updateComplete;
    expect(el.mediaType).to.equal("");
    expect(el.shadowRoot.querySelector(".media-control")).to.not.exist;
  });

  describe("page image framing (haxtheweb/issues#2976)", () => {
    it("serves a framed image from the cuts, one source per framed size", async () => {
      const el = await imageBanner(
        "files/hero.jpg",
        JSON.stringify({ sm: RECT }),
        true,
      );
      const picture = el.shadowRoot.querySelector("picture");
      expect(picture).to.exist;
      const sources = picture.querySelectorAll("source");
      expect(sources.length).to.equal(1);
      expect(sources[0].getAttribute("media")).to.equal("(max-width: 599px)");
      expect(sources[0].getAttribute("srcset")).to.contain(
        `${framingCutUrl("files/hero.jpg", "sm", RECT, 600)} 600w`,
      );
      const img = picture.querySelector("img.photo");
      expect(img.getAttribute("src")).to.equal("files/hero.jpg");
      expect(img.getAttribute("srcset")).to.contain(
        `${framingFullUrl("files/hero.jpg", 1920)} 1920w`,
      );
      expect(img.getAttribute("alt")).to.equal("");
    });

    it("shows an unframed image as before", async () => {
      const el = await imageBanner("files/hero.jpg", "");
      expect(el.shadowRoot.querySelector("picture")).to.not.exist;
      const img = el.shadowRoot.querySelector("img.photo");
      expect(img.getAttribute("src")).to.equal("files/hero.jpg");
      expect(img.hasAttribute("srcset")).to.equal(false);
    });

    it("frames with CSS when the server can't cut the image", async () => {
      // a name with a space is not cut; the framing still applies
      const el = await imageBanner(
        "files/My Photo.jpg",
        JSON.stringify({ sm: RECT }),
      );
      expect(el.shadowRoot.querySelector("picture")).to.not.exist;
      const style = el.shadowRoot.querySelector(".media-banner style");
      expect(style.textContent).to.contain("@media (max-width: 599px)");
      expect(style.textContent).to.contain("calc(100% / 0.763)");
    });

    it("falls back to CSS framing when a cut fails to load", async () => {
      const el = await imageBanner(
        "files/hero.jpg",
        JSON.stringify({ sm: RECT }),
      );
      el.shadowRoot
        .querySelector("picture img")
        .dispatchEvent(new Event("error"));
      await el.updateComplete;
      expect(el.shadowRoot.querySelector("picture")).to.not.exist;
      expect(
        el.shadowRoot.querySelector(".media-banner style").textContent,
      ).to.contain("calc(100% / 0.763)");
    });

    it("ignores the framing while an unsaved pick shows", async () => {
      const el = await imageBanner(
        "files/hero.jpg",
        JSON.stringify({ sm: RECT }),
        true,
      );
      el._draftImage = "files/other.jpg";
      await el.updateComplete;
      expect(el.shadowRoot.querySelector("picture")).to.not.exist;
      expect(
        el.shadowRoot.querySelector("img.photo").getAttribute("src"),
      ).to.equal("files/other.jpg");
    });

    it("names a banner shape for every DDD screen size", () => {
      const frames = mediaBannerFrames();
      expect(frames.map((f) => f.id)).to.deep.equal(["sm", "md", "lg", "xl"]);
      frames.forEach((f) => {
        expect(f.width).to.equal(MEDIA_BANNER_SHAPES[f.id].width);
        expect(f.height).to.equal(MEDIA_BANNER_SHAPES[f.id].height);
        expect(f.media).to.be.a("string");
      });
    });
  });
});
