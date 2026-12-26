/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import {
  folderNameProblem,
  folderOfFile,
  folderPath,
  folderProblem,
} from "@haxtheweb/hax-body/lib/hax-file-folders.js";

/**
 * Demo only: the site's files and folders kept in this page, so Files can be
 * tried without a server. It starts from the demo's file list; making,
 * renaming and deleting folders, and moving, renaming and deleting files,
 * change what is listed next. A reload starts over. Answers have the shape
 * haxcms-nodejs and haxcms-php give.
 */
const OPERATIONS = [
  "@site/listFiles",
  "@site/listSiteFolders",
  "@site/createSiteFolder",
  "@site/updateSiteFolder",
  "@site/deleteSiteFolder",
  "@site/updateFileByUuid",
  "@site/deleteFileByUuid",
];
// so there is an empty folder to delete
const EMPTY_FOLDERS = ["archive"];
// what the demo says uses a file; the last one is locked
const USES = [
  { file: "placeholder-3x2.svg", page: 0 },
  { file: "placeholder-3x2.svg", page: 1 },
  { file: "future-arriving-soon.svg", page: 2 },
  { file: "hax-logo-still.png", page: 1, locked: true },
];

const good = (data) => ({ status: 200, data });
const refused = (status, message) => ({ status, data: null, message });
const full = (folder) => (folder ? `files/${folder}` : "files");
const within = (path, folder) =>
  folder === "" || path === folder || path.startsWith(`${folder}/`);

export class DemoFiles {
  /** @param {Array} files the records the demo starts with */
  constructor(files) {
    this.files = files.map((file) => ({ ...file }));
    this.folders = new Set();
    [
      ...EMPTY_FOLDERS,
      ...this.files.map((file) => folderOfFile(file.path)),
    ].forEach((folder) => this._make(folder));
  }

  /** a folder and those above it */
  _make(folder) {
    const parts = folder ? folder.split("/") : [];
    parts.forEach((_, i) => this.folders.add(parts.slice(0, i + 1).join("/")));
  }

  _record(folder) {
    const inside = this.files.filter((file) =>
      within(folderOfFile(file.path), folder),
    );
    return {
      path: full(folder),
      name: folder.split("/").pop(),
      parent: full(folderOfFile(folder)),
      files: inside.length,
      folders: [...this.folders].filter(
        (one) => one !== folder && within(one, folder),
      ).length,
      size: inside.reduce((sum, file) => sum + (Number(file.size) || 0), 0),
    };
  }

  _uses(files) {
    const store = globalThis.store;
    const items =
      store && store.manifest && Array.isArray(store.manifest.items)
        ? store.manifest.items
        : [];
    const pages = new Map();
    USES.forEach((use) => {
      const item = items[use.page];
      if (item && files.some((file) => file.name === use.file)) {
        const known = pages.get(item.id);
        pages.set(item.id, {
          id: item.id,
          title: item.title,
          locked: !!use.locked || !!(known && known.locked),
        });
      }
    });
    return [...pages.values()];
  }

  /** move files as { file, to } pairs, or only say what would happen */
  _relocate(moves, params, more) {
    const moving = new Set(moves.map((move) => move.file));
    const taken = new Set(
      this.files.filter((file) => !moving.has(file)).map((file) => file.path),
    );
    for (const move of moves) {
      if (taken.has(move.to)) {
        return refused(400, "A file with this name already exists");
      }
      taken.add(move.to);
    }
    const pages = this._uses(moves.map((move) => move.file));
    const update = params.updateReferences !== false;
    if (!params.preview) {
      if (update && pages.some((page) => page.locked)) {
        return refused(423, "A locked page uses this file");
      }
      moves.forEach((move) => {
        move.file.path = move.to;
      });
    }
    return good({
      ...more(),
      pages,
      otherPlaces: [],
      pagesUpdated: !params.preview && update ? pages.length : 0,
      referencesUpdated: !params.preview && update,
    });
  }

  listFiles(params) {
    let files = this.files;
    const data = {};
    if (params.folder !== undefined) {
      const folder = folderPath(params.folder);
      if (folder && !this.folders.has(folder)) {
        return refused(404, "That folder was not found");
      }
      files = files.filter((file) => folderOfFile(file.path) === folder);
      data.folder = full(folder);
      data.folders = [...this.folders]
        .filter((one) => folderOfFile(one) === folder)
        .sort()
        .map((one) => this._record(one));
    }
    const like = String(params["filter.nameContains"] || "").toLowerCase();
    const type = String(params["filter.type"] || "").toLowerCase();
    const extension = String(params["filter.extension"] || "").toLowerCase();
    files = files.filter(
      (file) =>
        file.path.toLowerCase().includes(like) &&
        String(file.mimetype || "")
          .toLowerCase()
          .startsWith(type) &&
        (!extension || file.path.toLowerCase().endsWith(`.${extension}`)),
    );
    const limit = Number(params["page.limit"]) || 25;
    const offset = Number(params["page.offset"]) || 0;
    const shown = files.slice(offset, offset + limit);
    return good({
      ...data,
      count: shown.length,
      total: files.length,
      page: { limit, offset, total: files.length },
      files: shown.map((file) => ({ ...file })),
    });
  }

  listSiteFolders() {
    const folders = [...this.folders].sort().map((one) => this._record(one));
    return good({ count: folders.length, folders });
  }

  createSiteFolder(params) {
    const folder = folderPath(params.folder);
    if (!folder || folderProblem(folder)) {
      return refused(400, "That folder name can't be used");
    }
    if (this.folders.has(folder)) {
      return refused(400, "A folder with this name already exists");
    }
    this._make(folder);
    return good({ folder: this._record(folder) });
  }

  updateSiteFolder(params) {
    const folder = folderPath(params.folder);
    if (params.operation === "move-files") {
      if (folderProblem(folder)) {
        return refused(400, "That folder name can't be used");
      }
      const moves = this.files
        .filter((file) => (params.files || []).includes(file.uuid))
        .map((file) => ({ file, to: `${full(folder)}/${file.name}` }))
        .filter((move) => move.file.path !== move.to);
      const answer = this._relocate(moves, params, () => ({
        folder: full(folder),
      }));
      if (answer.status === 200 && !params.preview) this._make(folder);
      return answer;
    }
    if (!folder || !this.folders.has(folder)) {
      return refused(404, "That folder was not found");
    }
    const parent = folderOfFile(folder);
    const name = String(params.newName || "").trim();
    const target = parent ? `${parent}/${name}` : name;
    if (folderNameProblem(name, parent)) {
      return refused(400, "That folder name can't be used");
    }
    if (this.folders.has(target)) {
      return refused(400, "A folder with this name already exists");
    }
    const renamed = (path) => target + path.slice(folder.length);
    const moves = this.files
      .filter((file) => within(folderOfFile(file.path), folder))
      .map((file) => ({ file, to: full(renamed(folderPath(file.path))) }));
    const answer = this._relocate(moves, params, () => ({
      source: full(folder),
      files: moves.length,
    }));
    if (answer.status === 200 && !params.preview) {
      this.folders = new Set(
        [...this.folders].map((one) =>
          within(one, folder) ? renamed(one) : one,
        ),
      );
      answer.data.folder = this._record(target);
    }
    return answer;
  }

  deleteSiteFolder(params, query) {
    const folder = folderPath(new URLSearchParams(query).get("folder"));
    if (!this.folders.has(folder)) {
      return refused(404, "That folder was not found");
    }
    const record = this._record(folder);
    if (record.files || record.folders) {
      return refused(409, "Only an empty folder can be deleted");
    }
    this.folders.delete(folder);
    return good({ folder: full(folder), deleted: true });
  }

  /** rename and duplicate; undefined for what the demo only pretends to do */
  updateFileByUuid(params) {
    const file = this.files.find((one) => one.uuid === params.fileUuid);
    if (!file || !["rename", "duplicate"].includes(params.operation)) {
      return undefined;
    }
    const dot = file.name.lastIndexOf(".");
    const extension = dot > 0 ? file.name.slice(dot) : "";
    const base =
      params.operation === "rename"
        ? params.newName
        : `${file.name.slice(0, file.name.length - extension.length)}-copy`;
    const name = `${base}${extension}`;
    const path = `${full(folderOfFile(file.path))}/${name}`;
    if (this.files.some((one) => one !== file && one.path === path)) {
      return refused(400, "A file with this name already exists");
    }
    if (params.operation === "duplicate") {
      const copy = { ...file, name, path, uuid: `demo-${Date.now()}` };
      this.files.push(copy);
      return good({ file: { ...copy } });
    }
    file.name = name;
    file.path = path;
    return good({ file: { ...file } });
  }

  deleteFileByUuid(params) {
    this.files = this.files.filter((one) => one.uuid !== params.fileUuid);
    return good({ deleted: true });
  }
}

/** Answer the file operations from this page; everything else as before. */
export function useDemoFiles() {
  if (MicroFrontendRegistry.__demoFiles) return;
  MicroFrontendRegistry.__demoFiles = true;
  const call = MicroFrontendRegistry.call;
  let files = null;
  MicroFrontendRegistry.call = async function (name, params, ...rest) {
    const ask = () => call.call(this, name, params, ...rest);
    if (!OPERATIONS.includes(name)) return ask();
    if (!files) {
      files = call
        .call(this, "@site/listFiles", {})
        .then((d) => new DemoFiles((d && d.data && d.data.files) || []));
    }
    const answer = (await files)[name.slice("@site/".length)](
      params || {},
      rest[2] || "",
    );
    if (answer === undefined) return ask();
    if (typeof rest[0] === "function") rest[0](answer);
    return answer;
  };
}
