import { fixture, expect, html, oneEvent, waitUntil } from "@open-wc/testing";

globalThis.appSettings = {};

const { store } = await import("../lib/v2/AppHaxStore.js");
const { AppHaxConfirmationModal } =
  await import("../lib/v2/app-hax-confirmation-modal.js");
await import("../lib/v2/app-hax-site-login.js");

// Helper: create an unconnected confirmation modal with a mock shadowRoot
// to avoid simple-modal rendering errors in the test environment.
function createModal() {
  const el = new AppHaxConfirmationModal();
  Object.defineProperty(el, "shadowRoot", {
    value: { querySelector: () => null },
    configurable: true,
  });
  return el;
}

describe("app-hax-confirmation-modal", () => {
  afterEach(() => {
    document.body.style.overflow = "";
  });

  it("has correct tag name", () => {
    const el = document.createElement("app-hax-confirmation-modal");
    expect(el.constructor.tag).to.equal("app-hax-confirmation-modal");
  });

  it("initializes with default properties", () => {
    const el = document.createElement("app-hax-confirmation-modal");
    expect(el.open).to.be.false;
    expect(el.title).to.equal("");
    expect(el.message).to.equal("");
    expect(el.confirmText).to.equal("Confirm");
    expect(el.cancelText).to.equal("Cancel");
    expect(el.dangerous).to.be.false;
    expect(el.cancelIsNeutral).to.be.false;
    expect(el.cancelActionOnPassiveClose).to.be.true;
  });

  it("sets title and message properties", () => {
    const el = createModal();
    el.title = "Confirm Action";
    el.message = "Are you sure?";
    expect(el.title).to.equal("Confirm Action");
    expect(el.message).to.equal("Are you sure?");
  });

  it("sets custom confirm and cancel text", () => {
    const el = createModal();
    el.confirmText = "Yes";
    el.cancelText = "No";
    expect(el.confirmText).to.equal("Yes");
    expect(el.cancelText).to.equal("No");
  });

  it("openModal sets open to true and hides body overflow", () => {
    const el = createModal();
    el.openModal();
    expect(el.open).to.be.true;
    expect(el._confirmed).to.be.false;
    expect(el._cancelClicked).to.be.false;
    expect(document.body.style.overflow).to.equal("hidden");
  });

  it("closeModal sets _cancelClicked", () => {
    const el = createModal();
    el.openModal();
    el.closeModal();
    expect(el._cancelClicked).to.be.true;
  });

  it("confirmModal sets _confirmed and plays success sound", () => {
    const el = createModal();
    let soundPlayed = null;
    store.appEl = {
      playSound: (s) => {
        soundPlayed = s;
      },
    };
    el.confirmModal();
    expect(el._confirmed).to.be.true;
    expect(soundPlayed).to.equal("success");
    store.appEl = null;
  });

  it("confirmModal calls confirmAction when defined", () => {
    const el = createModal();
    let actionCalled = false;
    el.confirmAction = () => {
      actionCalled = true;
    };
    el.confirmModal();
    expect(actionCalled).to.be.true;
  });

  it("handleModalClosed restores body overflow and dispatches close event", () => {
    const el = createModal();
    document.body.style.overflow = "hidden";
    let closeFired = false;
    el.addEventListener("close", () => {
      closeFired = true;
    });
    el.handleModalClosed();
    expect(document.body.style.overflow).to.equal("");
    expect(el.open).to.be.false;
    expect(closeFired).to.be.true;
  });

  it("handleModalClosed fires cancelAction when not confirmed and passive close allowed", () => {
    const el = createModal();
    let cancelCalled = false;
    el.cancelAction = () => {
      cancelCalled = true;
    };
    el._confirmed = false;
    el.cancelActionOnPassiveClose = true;
    el.handleModalClosed();
    expect(cancelCalled).to.be.true;
  });

  it("handleModalClosed does not fire cancelAction when confirmed", () => {
    const el = createModal();
    let cancelCalled = false;
    el.cancelAction = () => {
      cancelCalled = true;
    };
    el._confirmed = true;
    el.handleModalClosed();
    expect(cancelCalled).to.be.false;
  });

  it("handleModalClosed does not fire cancelAction when passive close disabled", () => {
    const el = createModal();
    let cancelCalled = false;
    el.cancelAction = () => {
      cancelCalled = true;
    };
    el._cancelClicked = false;
    el.cancelActionOnPassiveClose = false;
    el.handleModalClosed();
    expect(cancelCalled).to.be.false;
  });

  it("handleModalClosed fires cancelAction when _cancelClicked is true", () => {
    const el = createModal();
    let cancelCalled = false;
    el.cancelAction = () => {
      cancelCalled = true;
    };
    el._confirmed = false;
    el._cancelClicked = true;
    el.cancelActionOnPassiveClose = false;
    el.handleModalClosed();
    expect(cancelCalled).to.be.true;
  });

  it("handleModalClosed plays error sound when not neutral and not confirmed", () => {
    const el = createModal();
    let soundPlayed = null;
    store.appEl = {
      playSound: (s) => {
        soundPlayed = s;
      },
    };
    el._confirmed = false;
    el.cancelIsNeutral = false;
    el.cancelActionOnPassiveClose = true;
    el.handleModalClosed();
    expect(soundPlayed).to.equal("error");
    store.appEl = null;
  });

  it("handleModalClosed does not play error sound when cancelIsNeutral", () => {
    const el = createModal();
    let soundPlayed = null;
    store.appEl = {
      playSound: (s) => {
        soundPlayed = s;
      },
    };
    el._confirmed = false;
    el.cancelIsNeutral = true;
    el.cancelActionOnPassiveClose = true;
    el.handleModalClosed();
    expect(soundPlayed).to.be.null;
    store.appEl = null;
  });

  it("focusInitial delegates to focusCancelButton", () => {
    const el = createModal();
    let focused = false;
    el.focusCancelButton = () => {
      focused = true;
    };
    el.focusInitial();
    expect(focused).to.be.true;
  });

  it("focusCancelButton does not throw when button missing", () => {
    const el = createModal();
    expect(() => el.focusCancelButton()).to.not.throw();
  });

  it("dangerous property can be set", () => {
    const el = createModal();
    el.dangerous = true;
    expect(el.dangerous).to.be.true;
  });
});

describe("app-hax-site-login", () => {
  it("uses the HAX UI field and primary button, with a muted prompt that turns danger on a failed login", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    const input = el.shadowRoot.querySelector("#username");
    expect(input.classList.contains("hax-ui-input")).to.equal(true);
    expect(globalThis.getComputedStyle(input).height).to.equal("40px");
    const next = el.shadowRoot.querySelector("button.hax-ui-btn.primary");
    expect(!!next).to.equal(true);
    const prompt = el.shadowRoot.querySelector("#errorText");
    expect(prompt.classList.contains("failed")).to.equal(false);
    el.errorMSG = el.t.invalidUsernameOrPassword;
    await el.updateComplete;
    expect(prompt.classList.contains("failed")).to.equal(true);
  });

  it("a wrong password puts focus in Username (WCAG 2.4.3)", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    el.username = "btopro";
    el.hidePassword = false;
    await el.updateComplete;
    el.shadowRoot.querySelector("#password").focus();
    const appEl = store.appEl;
    store.appEl = { playSound: () => {} };
    el._jwtLoginFailed({ detail: { status: 403 } });
    store.appEl = appEl;
    await waitUntil(
      () =>
        el.shadowRoot.activeElement &&
        el.shadowRoot.activeElement.id === "username",
      "focus did not reach Username",
    );
    expect(el.errorMSG).to.equal(el.t.invalidUsernameOrPassword);
  });

  it("has correct tag name", () => {
    const el = document.createElement("app-hax-site-login");
    expect(el.constructor.tag).to.equal("app-hax-site-login");
  });

  it("lets password managers fill sign in and reaches show password by keyboard (WCAG 3.3.8)", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    const user = el.shadowRoot.querySelector("#username");
    expect(user.getAttribute("autocomplete")).to.equal("username");
    el.username = "btopro";
    el.hidePassword = false;
    await el.updateComplete;
    const pass = el.shadowRoot.querySelector("#password");
    expect(pass.getAttribute("autocomplete")).to.equal("current-password");
    const paired = el.shadowRoot.querySelector(
      'input[type="hidden"][autocomplete="username"]',
    );
    expect(paired.value).to.equal("btopro");
    const toggle = el.shadowRoot.querySelector(".visibility-icon");
    expect(toggle.hasAttribute("tabindex")).to.equal(false);
    toggle.click();
    expect(pass.getAttribute("type")).to.equal("text");
    expect(toggle.toggled).to.equal(true);
  });

  // Next put focus on the hidden username (for password managers), so it
  // landed on the page body; "Not you?" did the same (WCAG 2.4.3, 2.5.8)
  it("moves focus to the password, back to the username, and the show password target is 24px", async () => {
    const savedApp = store.appEl;
    store.appEl = { playSound() {}, reset() {} };
    try {
      const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
      const user = el.shadowRoot.querySelector("#username");
      user.value = "btopro";
      user.dispatchEvent(new Event("input"));
      el.checkUsername();
      await waitUntil(
        () => el.shadowRoot.activeElement?.id === "password",
        "focus reaches the password field",
      );
      const toggle = el.shadowRoot.querySelector(".visibility-icon");
      const box = toggle.shadowRoot
        .querySelector("button")
        .getBoundingClientRect();
      expect(box.width).to.be.at.least(24);
      expect(box.height).to.be.at.least(24);
      el.shadowRoot.querySelector(".notyou-button").click();
      await waitUntil(
        () => el.shadowRoot.activeElement?.id === "username",
        "focus returns to the username field",
      );
    } finally {
      store.appEl = savedApp;
    }
  });

  it("initializes with default properties", () => {
    const el = document.createElement("app-hax-site-login");
    expect(el.username).to.equal("");
    expect(el.password).to.equal("");
    expect(el.errorMSG).to.equal("Enter User name");
    expect(el.hidePassword).to.be.true;
    expect(el.hasPass).to.be.false;
  });

  it("renders username input when hidePassword is true", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    const usernameInput = el.shadowRoot.querySelector("#username");
    expect(usernameInput).to.exist;
    expect(usernameInput.getAttribute("aria-label")).to.equal("Username");
  });

  it("renders password input when hidePassword is false", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    el.hidePassword = false;
    el.username = "testuser";
    await el.updateComplete;
    const passwordInput = el.shadowRoot.querySelector("#password");
    expect(passwordInput).to.exist;
    expect(passwordInput.getAttribute("aria-label")).to.equal("Password");
  });

  it("renders rpg-character with username seed", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    el.username = "myuser";
    await el.updateComplete;
    const rpg = el.shadowRoot.querySelector("rpg-character");
    expect(rpg).to.exist;
    expect(rpg.getAttribute("seed")).to.equal("myuser");
  });

  it("reset clears state", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    el.username = "testuser";
    el.errorMSG = "some error";
    el.hasPass = true;
    el.hidePassword = false;
    el.reset();
    expect(el.errorMSG).to.equal("");
    expect(el.username).to.equal("");
    expect(el.hasPass).to.be.false;
    expect(el.hidePassword).to.be.true;
  });

  it("nameChange updates username from input", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    const input = el.shadowRoot.querySelector("#username");
    input.value = "typed-name";
    el.nameChange();
    expect(el.username).to.equal("typed-name");
  });

  it("passChange sets hasPass true when password has value", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    el.hidePassword = false;
    el.username = "test";
    await el.updateComplete;
    const input = el.shadowRoot.querySelector("#password");
    input.value = "secret";
    el.passChange();
    expect(el.hasPass).to.be.true;
  });

  it("passChange sets hasPass false when password empty", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    el.hidePassword = false;
    el.username = "test";
    el.hasPass = true;
    await el.updateComplete;
    const input = el.shadowRoot.querySelector("#password");
    input.value = "";
    el.passChange();
    expect(el.hasPass).to.be.false;
  });

  it("toggleViewPass toggles password visibility", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    el.hidePassword = false;
    el.username = "test";
    await el.updateComplete;
    const password = el.shadowRoot.querySelector("#password");
    password.setAttribute("type", "password");
    el.toggleViewPass({ target: { icon: "" } });
    expect(password.getAttribute("type")).to.equal("text");
    el.toggleViewPass({ target: { icon: "" } });
    expect(password.getAttribute("type")).to.equal("password");
  });

  it("checkUsername sets hidePassword false and updates username", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    store.appEl = {
      playSound: () => {},
    };
    const input = el.shadowRoot.querySelector("#username");
    input.value = "loginuser";
    el.checkUsername();
    expect(el.hidePassword).to.be.false;
    expect(el.errorMSG).to.equal("");
    expect(el.username).to.equal("loginuser");
    store.appEl = null;
  });

  it("checkPassword dispatches jwt-login-login event", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    store.appEl = {
      playSound: () => {},
    };
    el.username = "testuser";
    el.hidePassword = false;
    await el.updateComplete;
    const input = el.shadowRoot.querySelector("#password");
    input.value = "mypass";
    let capturedEvent = null;
    globalThis.addEventListener("jwt-login-login", (e) => {
      capturedEvent = e;
    });
    await el.checkPassword();
    globalThis.removeEventListener("jwt-login-login", () => {});
    expect(capturedEvent).to.exist;
    expect(capturedEvent.detail.username).to.equal("testuser");
    expect(capturedEvent.detail.password).to.equal("mypass");
    store.appEl = null;
  });

  it("_jwtLoginFailed sets error message and plays error sound", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    let soundPlayed = null;
    store.appEl = {
      playSound: (s) => {
        soundPlayed = s;
      },
    };
    el._jwtLoginFailed({});
    expect(el.hidePassword).to.be.true;
    expect(el.errorMSG).to.equal("Invalid Username or Password");
    expect(soundPlayed).to.equal("error");
    store.appEl = null;
  });

  it("_jwtLoggedIn waits for validation before welcoming (issues#3209)", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    let soundPlayed = null;
    store.appEl = {
      playSound: (s) => {
        soundPlayed = s;
      },
      reset: () => {},
    };
    el.username = "myuser";
    let toastFired = false;
    const origToast = store.toast;
    store.toast = () => {
      toastFired = true;
    };
    store.user = { name: "" };
    el._jwtLoggedIn({ detail: true });
    // a token alone is not a session: nothing happens yet
    expect(el.__awaitingValidation).to.be.true;
    expect(soundPlayed).to.equal(null);
    expect(toastFired).to.be.false;
    // app-hax validated the session
    el._welcome();
    expect(soundPlayed).to.equal("success");
    expect(toastFired).to.be.true;
    store.toast = origToast;
    store.appEl = null;
  });

  it("_jwtLoginFailed explains lockouts, network errors and bad credentials", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    store.appEl = { playSound: () => {}, reset: () => {} };
    el._jwtLoginFailed({ detail: { status: 429, retryAfter: 120 } });
    expect(el.errorMSG).to.equal(
      el.t.tooManyAttempts.replace("{minutes}", "2"),
    );
    el.hidePassword = false;
    el._jwtLoginFailed({ detail: { status: 0 } });
    expect(el.errorMSG).to.equal(el.t.cannotReachServer);
    // network errors keep the password step so the retry is one click
    expect(el.hidePassword).to.be.false;
    el._jwtLoginFailed({ detail: true });
    expect(el.errorMSG).to.equal(el.t.invalidUsernameOrPassword);
    el._loginUnverified();
    expect(el.errorMSG).to.equal(el.t.sessionNotVerified);
    store.appEl = null;
  });

  it("_jwtLoggedIn does nothing when detail is falsy", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    const originalUser = store.user;
    el._jwtLoggedIn({ detail: false });
    expect(store.user).to.equal(originalUser);
  });

  it("handleKeyDown calls checkUsername on Enter when hidePassword", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    store.appEl = { playSound: () => {} };
    let called = false;
    const orig = el.checkUsername;
    el.checkUsername = () => {
      called = true;
    };
    el.handleKeyDown({ key: "Enter" });
    expect(called).to.be.true;
    el.checkUsername = orig;
    store.appEl = null;
  });

  it("handleKeyDown calls checkPassword on Enter when not hidePassword", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    el.hidePassword = false;
    let called = false;
    const orig = el.checkPassword;
    el.checkPassword = () => {
      called = true;
    };
    el.handleKeyDown({ key: "Enter" });
    expect(called).to.be.true;
    el.checkPassword = orig;
  });

  it("handleKeyDown does nothing on non-Enter key", async () => {
    const el = await fixture(html`<app-hax-site-login></app-hax-site-login>`);
    await el.updateComplete;
    let called = false;
    el.checkUsername = () => {
      called = true;
    };
    el.handleKeyDown({ key: "Tab" });
    expect(called).to.be.false;
  });

  it("renders external slot for providers", async () => {
    const el = await fixture(
      html`<app-hax-site-login
        ><div slot="externalproviders">Google</div></app-hax-site-login
      >`,
    );
    await el.updateComplete;
    const slot = el.shadowRoot.querySelector('slot[name="externalproviders"]');
    expect(slot).to.exist;
  });
});

describe("app-hax-confirmation-modal rendered", () => {
  afterEach(() => {
    document.body.style.overflow = "";
  });

  it("opens and closes its HAX UI dialog when rendered", async () => {
    const el = await fixture(
      html`<app-hax-confirmation-modal
        title="Sure?"
        message="Really do this?"
      ></app-hax-confirmation-modal>`,
    );
    await el.updateComplete;
    const dialog = el.shadowRoot.querySelector("dialog");
    expect(dialog).to.exist;
    el.openModal();
    expect(el.open).to.be.true;
    expect(dialog.open).to.be.true;
    // the safe choice is focused first
    expect(el.shadowRoot.activeElement).to.equal(
      el.shadowRoot.querySelector(".button-cancel"),
    );
    let closed = 0;
    el.addEventListener("close", () => closed++);
    el.closeModal();
    expect(el._cancelClicked).to.be.true;
    expect(dialog.open).to.be.false;
    await waitUntil(() => closed === 1);
    expect(el.open).to.be.false;
  });

  it("confirmModal closes the dialog, plays sound, and fires the action", async () => {
    const el = await fixture(
      html`<app-hax-confirmation-modal
        title="Sure?"
        message="Really do this?"
      ></app-hax-confirmation-modal>`,
    );
    await el.updateComplete;
    let soundPlayed = null;
    store.appEl = {
      playSound: (s) => {
        soundPlayed = s;
      },
    };
    let actionCalled = false;
    el.confirmAction = () => {
      actionCalled = true;
    };
    el.openModal();
    el.confirmModal();
    const dialog = el.shadowRoot.querySelector("dialog");
    expect(dialog.open).to.be.false;
    expect(soundPlayed).to.equal("success");
    expect(actionCalled).to.be.true;
    store.appEl = null;
  });

  it("uses the danger action for destructive operations", async () => {
    const el = await fixture(
      html`<app-hax-confirmation-modal
        title="Archive?"
        message="Archive this site?"
      ></app-hax-confirmation-modal>`,
    );
    el.dangerous = true;
    await el.updateComplete;
    const confirm = el.shadowRoot.querySelector(".button-confirm");
    expect(confirm.classList.contains("danger-fill")).to.be.true;
    expect(confirm.classList.contains("primary")).to.be.false;
    expect(
      confirm.querySelector("simple-icon-lite").getAttribute("icon"),
    ).to.equal("hax:admin-delete");
    expect(
      el.shadowRoot
        .querySelector(".button-cancel simple-icon-lite")
        .getAttribute("icon"),
    ).to.equal("hax:admin-close");
  });

  it("opens when created and opened in one go, and Escape cancels", async () => {
    const el = document.createElement("app-hax-confirmation-modal");
    el.title = "Copy site?";
    el.message = "Copy it?";
    let cancelled = 0;
    el.cancelAction = () => cancelled++;
    document.body.appendChild(el);
    el.openModal();
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 0));
    const dialog = el.shadowRoot.querySelector("dialog");
    expect(dialog.open).to.be.true;
    // Escape: the dialog's cancel, then its close
    const closed = oneEvent(el, "close");
    dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
    dialog.close();
    await closed;
    expect(cancelled).to.equal(1);
    expect(el.open).to.be.false;
    el.remove();
  });
});

describe("app-hax-site-creation-modal deep link name", () => {
  let before;
  beforeEach(async () => {
    before = globalThis.location.href;
    await import("../lib/v2/app-hax-site-creation-modal.js");
  });
  afterEach(() => {
    globalThis.history.replaceState(globalThis.history.state, "", before);
  });

  it("keeps ?name= while closed, so openModal can fill it in", () => {
    const url = new URL(globalThis.location.href);
    url.searchParams.set("use-case", "portfolio");
    url.searchParams.set("name", "My work");
    globalThis.history.replaceState(
      globalThis.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
    const el = document.createElement("app-hax-site-creation-modal");
    // what the site name field reports as it first renders
    el._handleSiteNameInput({ detail: { value: "" } });
    expect(new URL(globalThis.location.href).searchParams.get("name")).to.equal(
      "My work",
    );
    expect(el._getNameParamFromUrl()).to.equal("My work");
  });

  it("still drops name= that matches the default once open", () => {
    const el = document.createElement("app-hax-site-creation-modal");
    el.open = true;
    el.__defaultSiteName = "Portfolio";
    el.siteName = "Portfolio";
    el._updateUrlQueryParam("name", "Portfolio");
    el._syncUrlNameParam();
    expect(new URL(globalThis.location.href).searchParams.get("name")).to.equal(
      null,
    );
  });
});
