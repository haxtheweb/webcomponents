import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../audio-player.js";

// A player made without a source (a site playlist that fills it in later)
// must work out its source type when the source arrives, or it never mounts
// its media player.
describe("audio-player source set after it renders", () => {
  it("mounts its media player for a source set later", async () => {
    const el = await fixture(
      html`<audio-player media-title="Late source"></audio-player>`,
    );
    el.elementVisible = true;
    await el.updateComplete;
    el.source = new URL("../lib/humans-plus-agents.mp3", import.meta.url).href;
    await waitUntil(() => el.sourceType === "local");
    await waitUntil(() => el.shadowRoot.querySelector("a11y-media-player"));
    expect(el.isA11yMedia).to.equal(true);
  });
});
