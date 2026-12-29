import { expect } from "@open-wc/testing";
import "../lib/hax-tray.js";

// Where a new block's settings take focus (haxtheweb/issues#3593 W6)
describe("hax-tray: the setting a new block's form starts in", () => {
  const tray = () => globalThis.document.createElement("hax-tray");
  const field = (name, value) => ({
    name,
    value,
    getAttribute: () => null,
  });

  it("an image with no alternative text starts there, not in its address", () => {
    const source = field("settings.configure.source", "files/cat.jpg");
    const alt = field("settings.configure.alt", "");
    expect(tray()._fieldToStartIn([source, alt])).to.equal(alt);
  });

  it("alternative text that is already written is not asked for again", () => {
    const source = field("settings.configure.source", "files/cat.jpg");
    const alt = field("settings.configure.alt", "A cat");
    expect(tray()._fieldToStartIn([source, alt])).to.equal(source);
  });

  it("reads the name from the attribute too, and only an exact alt", () => {
    const title = field("settings.configure.title", "");
    const salt = field("settings.configure.salt", "");
    const alt = {
      value: undefined,
      getAttribute: (n) => (n === "name" ? "alt" : null),
    };
    expect(tray()._fieldToStartIn([title, salt, alt])).to.equal(alt);
    expect(tray()._fieldToStartIn([title, salt])).to.equal(title);
  });

  it("no settings, nothing to start in", () => {
    expect(tray()._fieldToStartIn([])).to.equal(undefined);
    expect(tray()._fieldToStartIn(null)).to.equal(undefined);
  });
});
