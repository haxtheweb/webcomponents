import { html, fixture, expect, waitUntil } from "@open-wc/testing";
import "../command-step.js";

describe("command-step", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`
      <command-step
        title="Check your files"
        command="ls -la ~/strongbad-emails"
        output="email-1.txt"
        ><p>Make the folder first.</p></command-step
      >
    `);
    await element.updateComplete;
  });

  it("shows the title, command and expected output", () => {
    const root = element.shadowRoot;
    expect(root.querySelector(".ddd-block-title").textContent).to.equal(
      "Check your files",
    );
    expect(root.querySelector(".ddd-block-label").textContent).to.equal(
      "Command",
    );
    expect(root.querySelector(".command").textContent).to.equal(
      "ls -la ~/strongbad-emails",
    );
    expect(root.querySelector(".output").textContent).to.equal("email-1.txt");
    expect(root.querySelector("#output-label").textContent.trim()).to.equal(
      "You should see",
    );
  });

  it("shows command and output as text, never as markup", async () => {
    element.command = '<img src="x" onerror="alert(1)"> && echo "<b>hi</b>"';
    element.output = "<script>bad()</script>";
    await element.updateComplete;
    const root = element.shadowRoot;
    expect(root.querySelector(".command img")).to.not.exist;
    expect(root.querySelector(".command").textContent).to.equal(
      element.command,
    );
    expect(root.querySelector(".output script")).to.not.exist;
  });

  it("keeps line breaks in a multi-line command", async () => {
    element.command = "cd lab\nmake up";
    await element.updateComplete;
    expect(element.shadowRoot.querySelector(".command").textContent).to.equal(
      "cd lab\nmake up",
    );
  });

  it("hides the expected output when there is none", async () => {
    element.output = "";
    await element.updateComplete;
    expect(element.shadowRoot.querySelector(".output")).to.not.exist;
  });

  it("offers fixes closed, and hides them when there are none", async () => {
    const collapse = element.shadowRoot.querySelector("a11y-collapse");
    await waitUntil(() => element._hasFixes, "fixes were not found");
    await element.updateComplete;
    const fixes = element.shadowRoot.querySelector(".fixes");
    expect(fixes.hidden).to.be.false;
    expect(getComputedStyle(fixes).display).to.not.equal("none");
    expect(collapse.expanded).to.be.false;
    expect(collapse.headingButton).to.be.true;
    expect(collapse.getAttribute("heading")).to.equal("If it does not match");
    element.innerHTML = "";
    await waitUntil(() => !element._hasFixes, "fixes did not clear");
    await element.updateComplete;
    expect(fixes.hidden).to.be.true;
    expect(getComputedStyle(fixes).display).to.equal("none");
  });

  it("opens the fixes while HAX is editing, even when empty", async () => {
    element.innerHTML = "";
    await waitUntil(() => !element._hasFixes);
    element.haxeditModeChanged(true);
    await element.updateComplete;
    const collapse = element.shadowRoot.querySelector("a11y-collapse");
    const fixes = element.shadowRoot.querySelector(".fixes");
    expect(fixes.hidden).to.be.false;
    expect(collapse.expanded).to.be.true;
    element.haxeditModeChanged(false);
    await element.updateComplete;
    expect(collapse.expanded).to.be.false;
    expect(fixes.hidden).to.be.true;
  });

  it("copies the command and says so with an icon and a label", async () => {
    let written = null;
    const clipboard = globalThis.navigator.clipboard;
    Object.defineProperty(globalThis.navigator, "clipboard", {
      configurable: true,
      value: { writeText: (text) => ((written = text), Promise.resolve()) },
    });
    try {
      const button = element.shadowRoot.querySelector("#copy");
      expect(button.querySelector("simple-icon-lite")).to.exist;
      expect(button.textContent.trim()).to.equal("Copy");
      button.click();
      await waitUntil(() => element._copyState === "copied");
      await element.updateComplete;
      expect(written).to.equal("ls -la ~/strongbad-emails");
      expect(button.textContent.trim()).to.equal("Copied");
      expect(
        element.shadowRoot.querySelector("[role=status]").textContent,
      ).to.equal("Copied");
    } finally {
      Object.defineProperty(globalThis.navigator, "clipboard", {
        configurable: true,
        value: clipboard,
      });
    }
  });

  it("reports a copy that failed", async () => {
    const clipboard = globalThis.navigator.clipboard;
    Object.defineProperty(globalThis.navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error("denied")) },
    });
    try {
      element.shadowRoot.querySelector("#copy").click();
      await waitUntil(() => element._copyState === "failed");
      await element.updateComplete;
      expect(
        element.shadowRoot.querySelector("#copy").textContent.trim(),
      ).to.equal("Copy failed");
    } finally {
      Object.defineProperty(globalThis.navigator, "clipboard", {
        configurable: true,
        value: clipboard,
      });
    }
  });

  it("has no copy button without a command", async () => {
    element.command = "";
    await element.updateComplete;
    expect(element.shadowRoot.querySelector("#copy")).to.not.exist;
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

describe("command-step with nothing inside", () => {
  it("starts with the fixes hidden", async () => {
    const el = await fixture(
      html`<command-step title="Start" command="make up"></command-step>`,
    );
    await el.updateComplete;
    const fixes = el.shadowRoot.querySelector(".fixes");
    expect(fixes.hidden).to.be.true;
    expect(getComputedStyle(fixes).display).to.equal("none");
  });
});

describe("command-step scrolling", () => {
  it("lets keyboard users reach a code box only while it overflows", async () => {
    const el = await fixture(
      html`<div style="width: 240px">
        <command-step
          command="ls"
          output="${"a-very-long-line-of-output-".repeat(10)}"
        ></command-step>
      </div>`,
    );
    const step = el.querySelector("command-step");
    await step.updateComplete;
    const command = step.shadowRoot.querySelector(".command");
    const output = step.shadowRoot.querySelector(".output");
    await waitUntil(() => output.getAttribute("tabindex") === "0");
    expect(command.hasAttribute("tabindex")).to.be.false;
  });
});
