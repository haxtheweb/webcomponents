import { expect, fixture, html } from "@open-wc/testing";
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HAXCMSLitElementTheme } from "../lib/core/HAXCMSLitElementTheme.js";
import { sharedStringKeys } from "../lib/core/utils/HAXCMSSharedStrings.js";
import { HAXCMSMobileMenuMixin } from "../lib/core/utils/HAXCMSMobileMenu.js";
import { HAXCMSOperationButtons } from "../lib/core/utils/HAXCMSOperationButtons.js";
import { HAXCMSReadingSettingsMixin } from "../lib/core/utils/HAXCMSReadingSettingsMixin.js";
import { EmailPageMixin } from "../lib/core/utils/EmailPageMixin.js";
import { PDFPageMixin } from "../lib/core/utils/PDFPageMixin.js";
import { PrintBranchMixin } from "../lib/core/utils/PrintBranchMixin.js";
import { QRCodeMixin } from "../lib/core/utils/QRCodeMixin.js";

const Everything = [
  HAXCMSOperationButtons,
  EmailPageMixin,
  PDFPageMixin,
  PrintBranchMixin,
  QRCodeMixin,
  HAXCMSMobileMenuMixin,
  HAXCMSReadingSettingsMixin,
].reduce((Base, mixin) => mixin(Base), HAXCMSLitElementTheme);

// a theme with a namespace of its own, like carbon-theme or learn-two-theme
class OwnWordsTheme extends Everything {
  constructor() {
    super();
    this.t = { ...this.t, next: "Onward", close: "Shut" };
    I18NManagerStore.registerLocalization({
      context: this,
      namespace: "own-words-theme",
      localesPath: "/own",
    });
  }
  render() {
    return html`<div id="contentcontainer"><slot></slot></div>`;
  }
}
customElements.define("own-words-theme", OwnWordsTheme);

class PlainWordsTheme extends Everything {
  render() {
    return html`<div id="contentcontainer"><slot></slot></div>`;
  }
}
customElements.define("plain-words-theme", PlainWordsTheme);

const registered = (el) =>
  I18NManagerStore.elements.filter((e) => e.context === el);

describe("strings a theme gets from HAXcms", () => {
  it("are translated from the haxcms files, next to the theme's own", async () => {
    const el = await fixture(html`<own-words-theme></own-words-theme>`);
    const [own, shared] = registered(el);
    expect(own.namespace).to.equal("own-words-theme");
    expect(own.keys).to.equal(undefined);
    expect(shared.namespace).to.equal("haxcms");
    expect(shared.keys).to.include.members([
      "readingTextSettings",
      "anchorLinkCopied",
      "print",
      "qrCode",
      "openMenu",
      "editPage",
      "emailPage",
      "downloadPdf",
    ]);
    // a word the theme wrote itself is the theme's to translate
    expect(shared.keys).to.not.include("next");
    expect(shared.keys).to.not.include("close");
  });

  it("need nothing extra in a theme with no words of its own", async () => {
    const el = await fixture(html`<plain-words-theme></plain-words-theme>`);
    const all = registered(el);
    expect(all.map((e) => e.namespace)).to.deep.equal(["haxcms"]);
    expect(all[0].keys).to.equal(undefined);
  });

  it("are all in the English haxcms file, so translators see them", async () => {
    const english = await (
      await fetch(new URL("../locales/haxcms.en.json", import.meta.url))
    ).json();
    const el = globalThis.document.createElement("own-words-theme");
    const missing = sharedStringKeys(el).filter((key) => !(key in english));
    expect(missing).to.deep.equal([]);
  });
});
