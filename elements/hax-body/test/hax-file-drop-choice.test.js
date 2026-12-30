import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { HAXStore } from "../lib/hax-store.js";
import "../lib/hax-file-drop-choice.js";
import {
  readPreferenceEntry,
  writePreferenceEntry,
  clearPreference,
  registryProblems,
} from "@haxtheweb/utils/lib/user-preferences.js";

const KEY = "hax-file-drop-choice.remembered";
const labels = {
  whatShouldFileBecome: "What should this file become?",
  alwaysDoThisForType: "Always do this for .{ext} files",
  changeInMySettings: "You can change this in My Settings.",
  cancel: "Cancel",
};
const groups = [
  {
    id: "show",
    label: "Show it",
    choices: [
      {
        id: "element:pdf-browser-viewer",
        icon: "image:picture-as-pdf",
        label: "PDF viewer",
        desc: "Embed a PDF file inline",
      },
      { id: "element:a", icon: "icons:link", label: "Basic link" },
    ],
  },
  {
    id: "import",
    label: "Bring the contents in",
    choices: [
      {
        id: "import:contents",
        icon: "hax:html-code",
        label: "Import the contents",
        desc: "Turn the file into blocks you can edit on this page",
      },
    ],
  },
];
const file = { name: "report.pdf", ext: "pdf", icon: "hax:file-pdf" };

describe("hax-file-drop-choice", () => {
  let chooser, target;
  beforeEach(async () => {
    const wrap = await fixture(html`
      <div>
        <p>drop</p>
        <hax-file-drop-choice></hax-file-drop-choice>
      </div>
    `);
    target = wrap.querySelector("p");
    chooser = wrap.querySelector("hax-file-drop-choice");
  });

  it("groups the ways to show the file and to bring it in", async () => {
    const answer = chooser.present(target, file, groups, labels);
    await chooser.updateComplete;
    const root = chooser.shadowRoot;
    expect(root.querySelector("h2").textContent).to.equal("report.pdf");
    expect(
      [...root.querySelectorAll("h3")].map((h) => h.textContent),
    ).to.deep.equal(["Show it", "Bring the contents in"]);
    const buttons = [...root.querySelectorAll("button.choice")];
    expect(buttons.map((b) => b.dataset.choice)).to.deep.equal([
      "element:pdf-browser-viewer",
      "element:a",
      "import:contents",
    ]);
    // numbered across the groups
    expect(buttons.map((b) => b.dataset.key)).to.deep.equal(["1", "2", "3"]);
    expect(root.querySelector("#remember").getAttribute("label")).to.equal(
      "Always do this for .pdf files",
    );
    // the best choice has focus, so Enter takes it
    await waitUntil(() => root.activeElement === buttons[0]);
    buttons[2].click();
    expect(await answer).to.deep.equal({
      choice: "import:contents",
      remember: false,
    });
    expect(chooser.open).to.equal(false);
  });

  it("leaves out a group with nothing in it", async () => {
    chooser.present(
      target,
      file,
      [
        groups[0],
        { id: "import", label: "Bring the contents in", choices: [] },
      ],
      labels,
    );
    await chooser.updateComplete;
    expect(chooser.shadowRoot.querySelectorAll("section").length).to.equal(1);
    chooser._choose("cancel");
  });

  it("says to remember when Always do this is ticked", async () => {
    const answer = chooser.present(target, file, groups, labels);
    await chooser.updateComplete;
    chooser._rememberChanged({ detail: { value: true } });
    chooser.shadowRoot.querySelector("button.choice").click();
    expect(await answer).to.deep.equal({
      choice: "element:pdf-browser-viewer",
      remember: true,
    });
  });

  it("never remembers a cancel", async () => {
    const answer = chooser.present(target, file, groups, labels);
    await chooser.updateComplete;
    chooser._rememberChanged({ detail: { value: true } });
    chooser._choose("cancel");
    expect(await answer).to.deep.equal({ choice: "cancel", remember: false });
  });

  it("moves with arrow keys, picks by number, cancels with Escape", async () => {
    let answer = chooser.present(target, file, groups, labels);
    await chooser.updateComplete;
    const root = chooser.shadowRoot;
    const dialog = root.querySelector("[role=dialog]");
    const buttons = [...root.querySelectorAll("button.choice")];
    await waitUntil(() => root.activeElement === buttons[0]);
    dialog.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
    expect(root.activeElement).to.equal(buttons[1]);
    dialog.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
    );
    dialog.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
    );
    // wraps around to the last one
    expect(root.activeElement).to.equal(buttons[2]);
    dialog.dispatchEvent(
      new KeyboardEvent("keydown", { key: "2", bubbles: true }),
    );
    expect((await answer).choice).to.equal("element:a");
    answer = chooser.present(target, file, groups, labels);
    await chooser.updateComplete;
    chooser.shadowRoot
      .querySelector("[role=dialog]")
      .dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    expect((await answer).choice).to.equal("cancel");
  });

  it("is accessible", async () => {
    chooser.present(target, file, groups, labels);
    await chooser.updateComplete;
    await expect(chooser).shadowDom.to.be.accessible();
    chooser._choose("cancel");
  });
});

describe("HAXStore file drop choices", () => {
  const saved = {};
  function stash(key) {
    if (!(key in saved)) {
      saved[key] = HAXStore[key];
    }
  }
  const pdf = { name: "Report.PDF", type: "application/pdf" };
  const viewer = {
    tag: "pdf-browser-viewer",
    properties: { file: "files/report.pdf" },
    content: "",
    gizmo: {
      title: "PDF viewer",
      icon: "image:picture-as-pdf",
      handles: [{ type: "pdf" }],
    },
  };
  const frame = {
    tag: "iframe-loader",
    properties: {},
    content: "",
    gizmo: {
      title: "Iframe",
      icon: "hax:iframe",
      handles: [
        { type: "document" },
        { type: "html" },
        { type: "link" },
        { type: "pdf" },
      ],
    },
  };
  const link = {
    tag: "a",
    properties: {},
    content: "",
    gizmo: { title: "Basic link", icon: "icons:link", handles: [] },
  };
  let host, ph, context, inserted, toasts, chooser, asked;
  beforeEach(async () => {
    stash("activePlaceHolder");
    stash("toast");
    stash("fileImporters");
    clearPreference(KEY);
    HAXStore.fileImporters = [];
    toasts = [];
    HAXStore.toast = (msg) => toasts.push(msg);
    host = await fixture(html`
      <div>
        <p></p>
        <span id="context"></span>
        <hax-file-drop-choice></hax-file-drop-choice>
      </div>
    `);
    ph = host.querySelector("p");
    context = host.querySelector("#context");
    inserted = [];
    // caught here: the test page has no editor body to insert into
    context.addEventListener("hax-insert-content", (e) => {
      e.stopPropagation();
      inserted.push(e.detail);
    });
    chooser = host.querySelector("hax-file-drop-choice");
    asked = [];
    HAXStore.activePlaceHolder = ph;
  });
  afterEach(() => {
    clearPreference(KEY);
    for (let key in saved) {
      HAXStore[key] = saved[key];
      delete saved[key];
    }
  });
  function answerWith(answer) {
    chooser.present = async (target, f, g) => {
      asked.push({ target, file: f, groups: g });
      return answer;
    };
  }

  it("registers the remembered choices as a valid setting", () => {
    expect(registryProblems()).to.deep.equal([]);
  });

  it("reads a file's extension in lower case", () => {
    expect(HAXStore._fileExtension(pdf, {})).to.equal("pdf");
    expect(
      HAXStore._fileExtension(null, { source: "files/notes.md?x=1" }),
    ).to.equal("md");
    expect(HAXStore._fileExtension({ name: "README" }, {})).to.equal("");
  });

  it("puts the block made for the type before generic ones", () => {
    expect(
      HAXStore._fileDropShowChoices([link, frame, viewer]).map((e) => e.tag),
    ).to.deep.equal(["pdf-browser-viewer", "iframe-loader", "a"]);
  });

  it("only takes a well formed importer and can take it away", () => {
    HAXStore.registerFileImporter({ id: "Bad Id", extensions: [], run() {} });
    HAXStore.registerFileImporter({ id: "x", extensions: ["pdf"] });
    expect(HAXStore.fileImporters.length).to.equal(0);
    const off = HAXStore.registerFileImporter({
      id: "contents",
      extensions: ["pdf"],
      run() {},
    });
    expect(HAXStore.fileImporters.length).to.equal(1);
    off();
    expect(HAXStore.fileImporters.length).to.equal(0);
  });

  it("asks, then places the chosen block where the file was dropped", async () => {
    answerWith({ choice: "element:pdf-browser-viewer", remember: false });
    const choice = await HAXStore._askFileDropChoice(
      [link, frame, viewer],
      { source: "files/Report.PDF" },
      pdf,
      context,
    );
    expect(choice).to.equal("element:pdf-browser-viewer");
    expect(asked.length).to.equal(1);
    expect(asked[0].target).to.equal(ph);
    expect(asked[0].file.ext).to.equal("pdf");
    expect(asked[0].file.icon).to.equal("hax:file-pdf");
    // no importer: only the ways to show it
    expect(asked[0].groups[1].choices.length).to.equal(0);
    expect(inserted.length).to.equal(1);
    expect(inserted[0].tag).to.equal("pdf-browser-viewer");
    expect(inserted[0].replace).to.equal(true);
    expect(readPreferenceEntry(KEY, "pdf", null)).to.equal(null);
  });

  it("remembers the choice for the type when asked to", async () => {
    answerWith({ choice: "element:iframe-loader", remember: true });
    await HAXStore._askFileDropChoice([viewer, frame], {}, pdf, context);
    expect(readPreferenceEntry(KEY, "pdf", null)).to.equal(
      "element:iframe-loader",
    );
    expect(toasts.join(" ")).to.contain("My Settings");
    // the next drop of a .pdf is not asked about
    HAXStore.activePlaceHolder = ph;
    await HAXStore._askFileDropChoice([viewer, frame], {}, pdf, context);
    expect(asked.length).to.equal(1);
    expect(inserted.map((d) => d.tag)).to.deep.equal([
      "iframe-loader",
      "iframe-loader",
    ]);
  });

  it("asks again when the remembered block isn't on offer here", async () => {
    writePreferenceEntry(KEY, "pdf", "element:not-installed");
    answerWith({ choice: "element:a", remember: false });
    await HAXStore._askFileDropChoice([viewer, link], {}, pdf, context);
    expect(asked.length).to.equal(1);
    // a link to a file is a paragraph of its own
    expect(inserted[0].tag).to.equal("p");
    expect(inserted[0].content).to.contain("<a ");
  });

  // haxtheweb/issues#3596: links read "files/report.pdf", all on one line
  it("links a file by its name, in its own paragraph", () => {
    const made = HAXStore._asFileLink(
      {
        tag: "a",
        properties: { href: "files/q-a.zip", innerText: "Q&A <1>.zip" },
      },
      { name: "Q&A <1>.zip" },
    );
    expect(made.tag).to.equal("p");
    expect(made.content).to.equal(
      '<a href="files/q-a.zip">Q&amp;A &lt;1&gt;.zip</a>',
    );
    // not a file just uploaded: left alone
    const other = { tag: "a", properties: { href: "https://hax.cloud" } };
    expect(HAXStore._asFileLink(other, null)).to.equal(other);
    expect(HAXStore._asFileLink(viewer, pdf)).to.equal(viewer);
  });

  it("asks about a file one block shows when its contents can come in", async () => {
    const csv = new File(["a,b"], "Grades.csv", { type: "text/csv" });
    HAXStore.registerFileImporter({
      id: "table",
      extensions: ["csv"],
      label: "Table",
      run() {},
    });
    const guess = HAXStore.guessGizmo;
    HAXStore.guessGizmo = (type, values) => [
      {
        ...link,
        properties: { href: values.source, innerText: values.title },
      },
    ];
    answerWith({ choice: "element:a", remember: false });
    try {
      HAXStore.insertLogicFromValues(
        { source: "files/grades.csv", title: "files/grades.csv" },
        context,
        false,
        false,
        csv,
      );
      await waitUntil(() => inserted.length === 1);
    } finally {
      HAXStore.guessGizmo = guess;
    }
    expect(asked[0].groups[1].choices[0].label).to.equal("Table");
    expect(inserted[0].content).to.contain(">Grades.csv</a>");
  });

  it("hands the file to an importer for its type", async () => {
    const runs = [];
    HAXStore.registerFileImporter({
      id: "contents",
      extensions: ["pdf", "docx"],
      label: "Import the contents",
      run: async (args) => {
        runs.push(args);
      },
    });
    HAXStore.registerFileImporter({
      id: "slides",
      extensions: ["pptx"],
      run() {},
    });
    answerWith({ choice: "import:contents", remember: false });
    await HAXStore._askFileDropChoice([viewer, link], {}, pdf, context);
    // only the importer that takes .pdf is offered
    expect(asked[0].groups[1].choices.map((c) => c.id)).to.deep.equal([
      "import:contents",
    ]);
    expect(runs.length).to.equal(1);
    expect(runs[0].file).to.equal(pdf);
    expect(runs[0].ext).to.equal("pdf");
    expect(runs[0].placeHolder).to.equal(ph);
    expect(inserted.length).to.equal(0);
    // the empty placeholder the importer left is taken away
    expect(ph.isConnected).to.equal(false);
  });

  it("takes the placeholder away and says so on cancel", async () => {
    answerWith({ choice: "cancel", remember: false });
    const choice = await HAXStore._askFileDropChoice(
      [viewer, link],
      {},
      pdf,
      context,
    );
    expect(choice).to.equal("cancel");
    expect(inserted.length).to.equal(0);
    expect(ph.isConnected).to.equal(false);
    expect(toasts.join(" ")).to.contain("Report.PDF");
    expect(HAXStore.activePlaceHolder).to.equal(null);
  });
});
