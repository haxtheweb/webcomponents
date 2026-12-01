import { fixture, expect, html, waitUntil } from "@open-wc/testing";

import { recordingTime } from "../voice-recorder.js";
import {
  installFakeMediaEnvironment,
  rejectGetUserMedia,
  resetFakeWorkerBehavior,
  silenceConsoleError,
  waitForEvent,
} from "./vmsg-fakes.js";

describe("voice-recorder test", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`
      <voice-recorder title="test-title"></voice-recorder>
    `);
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });
});

/*
describe("A11y/chai axe tests", () => {
  it("voice-recorder passes accessibility test", async () => {
    const el = await fixture(html` <voice-recorder></voice-recorder> `);
    await expect(el).to.be.accessible();
  });
  it("voice-recorder passes accessibility negation", async () => {
    const el = await fixture(
      html`<voice-recorder aria-labelledby="voice-recorder"></voice-recorder>`
    );
    await assert.isNotAccessible(el);
  });
});

/*
// Custom properties test
describe("Custom Property Test", () => {
  it("voice-recorder can instantiate a element with custom properties", async () => {
    const el = await fixture(html`<voice-recorder .foo=${'bar'}></voice-recorder>`);
    expect(el.foo).to.equal('bar');
  })
})
*/

/*
// Test if element is mobile responsive
describe('Test Mobile Responsiveness', () => {
    before(async () => {z   
      await setViewport({width: 375, height: 750});
    })
    it('sizes down to 360px', async () => {
      const el = await fixture(html`<voice-recorder ></voice-recorder>`);
      const width = getComputedStyle(el).width;
      expect(width).to.equal('360px');
    })
}) */

/*
// Test if element sizes up for desktop behavior
describe('Test Desktop Responsiveness', () => {
    before(async () => {
      await setViewport({width: 1000, height: 1000});
    })
    it('sizes up to 410px', async () => {
      const el = await fixture(html`<voice-recorder></voice-recorder>`);
      const width = getComputedStyle(el).width;
      expect(width).to.equal('410px');
    })
    it("hides mobile menu", async () => {
      const el await fixture(html`<voice-recorder></voice-recorder>`);
      const hidden = el.getAttribute('hidden');
      expect(hidden).to.equal(true);
    })
}) */

describe("voice-recorder defaults and rendering", () => {
  it("has sensible defaults", async () => {
    const el = await fixture(html`<voice-recorder></voice-recorder>`);
    expect(el.recording).to.be.false;
    expect(el.label).to.equal("Activate Recorder");
    expect(el.constructor.tag).to.equal("voice-recorder");
  });
  it("renders the activate action with a custom label", async () => {
    const el = await fixture(
      html`<voice-recorder label="Say something"></voice-recorder>`,
    );
    await el.updateComplete;
    const button = el.shadowRoot.querySelector("button.activate");
    expect(button).to.exist;
    expect(button.classList.contains("ddd-block-action")).to.be.true;
    expect(button.classList.contains("has-text")).to.be.true;
    expect(
      button.querySelector("simple-icon-lite").getAttribute("icon"),
    ).to.equal("av:mic");
    expect(button.textContent.trim()).to.equal("Say something");
  });
  it("shows the time as mm:ss", () => {
    expect(recordingTime(0)).to.equal("00:00");
    expect(recordingTime(65400)).to.equal("01:05");
  });
});

describe("voice-recorder recording state machine", () => {
  let env;
  const action = (el, name) => el.shadowRoot.querySelector(`button.${name}`);
  beforeEach(() => {
    resetFakeWorkerBehavior();
    env = installFakeMediaEnvironment();
  });
  afterEach(() => {
    env.restore();
    resetFakeWorkerBehavior();
  });

  it("records, stops, saves, and emits the recording blob", async () => {
    const el = await fixture(html`<voice-recorder></voice-recorder>`);
    const blobs = [];
    el.addEventListener("voice-recorder-recording-blob", (event) => {
      blobs.push(event.detail.value);
    });
    const ready = waitForEvent(el, "vmsg-ready");
    el.recording = true;
    await el.updateComplete;
    // the activate action is gone while a session is open
    expect(action(el, "activate")).to.not.exist;
    await ready;
    await el.updateComplete;
    expect(action(el, "record").textContent.trim()).to.equal("Record");
    expect(el.shadowRoot.querySelector("[role=timer]").textContent).to.equal(
      "00:00",
    );
    // start a take: only Stop is offered
    action(el, "record").click();
    await el.updateComplete;
    expect(action(el, "stop")).to.exist;
    expect(action(el, "record")).to.not.exist;
    expect(action(el, "save")).to.not.exist;
    // stop the take; the stubbed worker replies with an mp3 blob
    action(el, "stop").click();
    await waitUntil(() => action(el, "save"), "save offered after a take");
    expect(action(el, "record").textContent.trim()).to.equal("Record again");
    expect(action(el, "preview")).to.exist;
    // saving emits the take and closes the session
    const emitted = waitForEvent(el, "voice-recorder-recording-blob");
    action(el, "save").click();
    await emitted;
    expect(blobs).to.have.lengthOf(1);
    expect(blobs[0]).to.be.instanceOf(Blob);
    expect(el.recording).to.be.false;
    await el.updateComplete;
    expect(action(el, "activate")).to.exist;
  });

  it("toggleRecording opens a session from the activate action", async () => {
    const el = await fixture(html`<voice-recorder></voice-recorder>`);
    const ready = waitForEvent(el, "vmsg-ready");
    action(el, "activate").click();
    expect(el.recording).to.be.true;
    await ready;
    await el.updateComplete;
    expect(action(el, "record")).to.exist;
    // closing the session lets the microphone go
    el.recording = false;
    await el.updateComplete;
    expect(el._recorder).to.equal(null);
    expect(action(el, "activate")).to.exist;
  });

  it("recovers when the microphone is denied", async () => {
    const quiet = silenceConsoleError();
    rejectGetUserMedia("no microphone");
    const el = await fixture(html`<voice-recorder></voice-recorder>`);
    el.recording = true;
    await el.updateComplete;
    await waitUntil(() => !el.recording, "session closed");
    quiet.restore();
    await el.updateComplete;
    // the error stays on screen so the user knows why it failed
    const error = el.shadowRoot.querySelector(".error");
    expect(error).to.exist;
    expect(error.getAttribute("role")).to.equal("alert");
    expect(error.textContent).to.equal("Error: no microphone");
    expect(action(el, "activate")).to.exist;
  });
});
