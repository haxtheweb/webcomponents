// A reader's table never loads the editor (toolbars, rich text, menus): its
// code comes the first time a table is edited. In a file of its own, as each
// test file is a fresh page and the editor stays defined once it is in.
import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import "../editable-table.js";

const table = () => html`
  <editable-table>
    <table>
      <tr>
        <th>Shape</th>
        <th>Sides</th>
      </tr>
      <tr>
        <td>Square</td>
        <td>4</td>
      </tr>
    </table>
  </editable-table>
`;
const defined = () => globalThis.customElements.get("editable-table-edit");

describe("editable-table editor on demand", () => {
  // order matters: the first test is the one with no editor on the page
  it("a table being read has no editor, in the page or loaded", async () => {
    const el = await fixture(table());
    await waitUntil(() => el.display && el.display.data.length === 2);
    expect(el.editor).to.equal(null);
    expect(defined()).to.equal(undefined);
    expect(el.display.hidden).to.equal(false);
  });

  it("the table stays in view until the editor takes over", async () => {
    const el = await fixture(table());
    el.toggleEditMode(true);
    let gap = false;
    const watch = new MutationObserver(() => {
      gap = gap || (el.display.hidden && !(el.editor && !el.editor.hidden));
    });
    watch.observe(el.shadowRoot, {
      attributes: true,
      childList: true,
      subtree: true,
    });
    await el.updateComplete;
    watch.disconnect();
    expect(gap).to.equal(false);
    expect(Boolean(defined())).to.equal(true);
    expect(el.editor.hidden).to.equal(false);
    expect(el.display.hidden).to.equal(true);
    expect(el.editor.data.length).to.equal(2);
    expect(el.editor.data[1][0]).to.contain("Square");
  });

  it("the editor stays, hidden, once editing stops", async () => {
    const el = await fixture(table());
    el.editMode = true;
    await el.updateComplete;
    const { editor } = el;
    el.editMode = false;
    await el.updateComplete;
    expect(el.editor).to.equal(editor);
    expect(editor.hidden).to.equal(true);
    expect(el.display.hidden).to.equal(false);
  });

  it("the page's edit mode gets the editor ready before a table is", async () => {
    const el = await fixture(table());
    expect(el.haxHooks().editModeChanged).to.equal("haxeditModeChanged");
    el.haxeditModeChanged(false);
    await el.updateComplete;
    expect(el.editor).to.equal(null);
    el.haxeditModeChanged(true);
    await waitUntil(() => el.editor);
    expect(el.editor.hidden).to.equal(true);
    expect(el.editMode).to.equal(false);
  });
});
