import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../media-playlist.js";

const root = (el) => el.shadowRoot;
const card = (el) => root(el).querySelector(".card");
const testid = (el, id) =>
  root(el).querySelector(`[data-testid="media-playlist-${id}"]`);

const withCards = () =>
  fixture(html`
    <media-playlist
      title-card-heading="Let's review chapter 5 videos"
      title-card-text="Three short videos, in order."
      title-card-image="start.png"
      title-card-image-alt="A river valley"
      end-card-heading="Now let's move on to review questions"
      end-card-text="You watched every video."
      end-card-link="review-questions"
      end-card-action="Go to the review questions"
    >
      <video-player
        source="a.mp4"
        media-title="One"
        media-duration="60"
      ></video-player>
      <video-player
        source="b.mp4"
        media-title="Two"
        media-duration="90"
      ></video-player>
      <audio-player
        source="c.mp3"
        media-title="Three"
        media-duration="30"
      ></audio-player>
    </media-playlist>
  `);

describe("media-playlist title and end cards", () => {
  it("opens on the title card, with what the playlist holds", async () => {
    const el = await withCards();
    await el.updateComplete;
    expect(el._card).to.equal("title");
    expect(root(el).querySelector("#player")).to.equal(null);
    expect(card(el).querySelector("h3").textContent).to.equal(
      "Let's review chapter 5 videos",
    );
    expect(card(el).querySelector("img").getAttribute("alt")).to.equal(
      "A river valley",
    );
    expect(card(el).querySelector(".what").textContent).to.equal(
      "2 videos · 1 audio clip · about 3 minutes",
    );
    expect(testid(el, "title-card-start").textContent.trim()).to.equal(
      "Let's start",
    );
    // the header names the part and doesn't repeat the heading
    expect(root(el).querySelector(".ddd-block-label").textContent).to.contain(
      "Playlist · Start",
    );
    await expect(el).shadowDom.to.be.accessible();
  });

  it("leaves the length out unless every item has one", async () => {
    const el = await fixture(html`
      <media-playlist title-card-heading="Mixed">
        <video-player source="a.mp4" media-duration="60"></video-player>
        <video-player source="b.mp4"></video-player>
      </media-playlist>
    `);
    await el.updateComplete;
    expect(card(el).querySelector(".what").textContent).to.equal("2 videos");
  });

  it("Let's start, Next or a list item leaves the title card for the player", async () => {
    const el = await withCards();
    await el.updateComplete;
    testid(el, "title-card-start").click();
    await el.updateComplete;
    expect(el._card).to.equal("");
    expect(root(el).querySelector("#player")).to.exist;
    expect(el.activeIndex).to.equal(0);

    const again = await withCards();
    await again.updateComplete;
    again._nextItem();
    await again.updateComplete;
    expect(again._card).to.equal("");

    const pick = await withCards();
    await pick.updateComplete;
    root(pick).querySelectorAll(".playlist-item")[2].click();
    await pick.updateComplete;
    expect(pick._card).to.equal("");
    expect(pick.activeIndex).to.equal(2);
  });

  it("shows the end card after the last item, with the link and Start over", async () => {
    const el = await withCards();
    await el.updateComplete;
    el._start(2);
    await el.updateComplete;
    // the last item ending
    el._advancing = false;
    el._advanceToNext();
    await el.updateComplete;
    expect(el._card).to.equal("end");
    const link = card(el).querySelector("a.card-action");
    expect(link.getAttribute("href")).to.equal("review-questions");
    expect(link.textContent.trim()).to.equal("Go to the review questions");
    const over = testid(el, "end-card-start-over");
    expect(over.classList.contains("quiet")).to.equal(true);
    await expect(el).shadowDom.to.be.accessible();
    // Start over goes back to the title card, its button focused
    over.click();
    await el.updateComplete;
    expect(el._card).to.equal("title");
    expect(el.activeIndex).to.equal(0);
    await waitUntil(
      () => root(el).activeElement === testid(el, "title-card-start"),
      "Let's start focused",
    );
  });

  it("with no title card, Start over plays the first item", async () => {
    const el = await fixture(html`
      <media-playlist end-card-heading="That's all" end-card-action="Again">
        <video-player source="a.mp4"></video-player>
        <video-player source="b.mp4"></video-player>
      </media-playlist>
    `);
    await el.updateComplete;
    expect(el._card).to.equal("");
    el.activeIndex = 1;
    await el.updateComplete;
    el._nextItem();
    await el.updateComplete;
    expect(el._card).to.equal("end");
    // no link: Start over is the button, with the author's text
    const over = testid(el, "end-card-start-over");
    expect(over.classList.contains("quiet")).to.equal(false);
    expect(over.textContent.trim()).to.equal("Again");
    over.click();
    await el.updateComplete;
    expect(el._card).to.equal("");
    expect(el.activeIndex).to.equal(0);
  });

  it("never links the end card to a script", async () => {
    const el = await withCards();
    el.endCardLink = "javascript:alert(1)";
    el._showEndCard();
    await el.updateComplete;
    expect(card(el).querySelector("a.card-action")).to.equal(null);
    expect(testid(el, "end-card-start-over")).to.exist;
  });

  it("is unchanged with no card settings", async () => {
    const el = await fixture(html`
      <media-playlist>
        <video-player source="a.mp4"></video-player>
      </media-playlist>
    `);
    await el.updateComplete;
    expect(el._card).to.equal("");
    expect(root(el).querySelector("#player")).to.exist;
    el._advancing = false;
    el._advanceToNext();
    await el.updateComplete;
    // stops after the last item, as before
    expect(el._card).to.equal("");
    // header buttons carry their word and keep their names
    const actions = [...root(el).querySelectorAll(".ddd-block-action")];
    expect(actions[0].textContent.trim()).to.equal("Previous");
    expect(actions[0].getAttribute("aria-label")).to.equal("Previous item");
  });

  it("play() starts from the title card", async () => {
    const el = await withCards();
    await el.updateComplete;
    el.play();
    await el.updateComplete;
    expect(el._card).to.equal("");
    expect(root(el).querySelector("#player")).to.exist;
  });
});
