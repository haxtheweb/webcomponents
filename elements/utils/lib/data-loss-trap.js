/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * Data loss trap (haxtheweb/issues#1306): a copy, in this browser, of work
 * someone has not saved yet, so a lost connection, a refresh or a mistaken
 * "discard" does not take the work with it.
 *
 * Copies live in IndexedDB (database "hax-unsaved-work"), never on a
 * server. Not localStorage: a page body can be large, and editor data stays
 * out of the browser settings store (AGENTS.md, "Browser settings").
 * A copy is { key, value, meta, savedAt }. Copies older than
 * UNSAVED_WORK_MAX_AGE_MS are dropped when the store first opens.
 *
 * Every call is best effort: where IndexedDB is missing or blocked (some
 * private modes), reads resolve to null or [] and writes to false. Nothing
 * here throws. Calls run one after another in the order they were made, so
 * a clear sent after a save always lands after it.
 *
 * Something that edits registers with watchUnsavedWork(): it calls touch()
 * on each change, and a copy is taken once things go quiet (idleMs after
 * the last touch) and when the page is hidden or closing.
 */
const DB_NAME = "hax-unsaved-work";
const STORE_NAME = "work";
export const UNSAVED_WORK_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const UNSAVED_WORK_IDLE_MS = 10000;

let dbPromise = null;
let queue = Promise.resolve();

const isExpired = (copy, now = Date.now()) =>
  !copy ||
  typeof copy.savedAt !== "number" ||
  now - copy.savedAt > UNSAVED_WORK_MAX_AGE_MS;

/**
 * One IndexedDB transaction. Resolves { ok, result } once it completes,
 * ok false when it failed or aborted.
 */
function run(db, mode, work) {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, mode);
      const request = work(tx.objectStore(STORE_NAME));
      let result = null;
      if (request) {
        request.onsuccess = () => {
          result = request.result;
        };
      }
      tx.oncomplete = () => resolve({ ok: true, result });
      tx.onerror = () => resolve({ ok: false, result: null });
      tx.onabort = () => resolve({ ok: false, result: null });
    } catch {
      resolve({ ok: false, result: null });
    }
  });
}

function purgeExpired(db) {
  const now = Date.now();
  return run(db, "readwrite", (store) => {
    const cursorRequest = store.openCursor();
    cursorRequest.onsuccess = () => {
      const cursor = cursorRequest.result;
      if (!cursor) {
        return;
      }
      if (isExpired(cursor.value, now)) {
        cursor.delete();
      }
      cursor.continue();
    };
    return null;
  });
}

function openDb() {
  if (dbPromise) {
    return dbPromise;
  }
  dbPromise = new Promise((resolve) => {
    try {
      if (!globalThis.indexedDB) {
        resolve(null);
        return;
      }
      const request = globalThis.indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE_NAME)) {
          request.result.createObjectStore(STORE_NAME, { keyPath: "key" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  }).then(async (db) => {
    if (db) {
      await purgeExpired(db);
    }
    return db;
  });
  return dbPromise;
}

// every call waits for the ones before it
function enqueue(work) {
  const next = queue.then(work, work);
  queue = next.catch(() => {});
  return next;
}

/**
 * Keep a copy of unsaved work.
 * @param {string} key what the work is, e.g. a page's address
 * @param {*} value the work itself (anything IndexedDB can store)
 * @param {Object} [meta] anything that helps offer it back (title, ids)
 * @returns {Promise<boolean>} whether the copy was kept
 */
export function saveUnsavedWork(key, value, meta = {}) {
  return enqueue(async () => {
    const db = await openDb();
    if (!db || typeof key !== "string" || key === "") {
      return false;
    }
    const copy = { key, value, meta: meta || {}, savedAt: Date.now() };
    const { ok } = await run(db, "readwrite", (store) => store.put(copy));
    return ok;
  });
}

/**
 * The copy kept under a key, or null (none, or too old).
 * @param {string} key
 * @returns {Promise<Object|null>} { key, value, meta, savedAt }
 */
export function readUnsavedWork(key) {
  return enqueue(async () => {
    const db = await openDb();
    if (!db || typeof key !== "string" || key === "") {
      return null;
    }
    const { result } = await run(db, "readonly", (store) => store.get(key));
    return result && !isExpired(result) ? result : null;
  });
}

/**
 * Every copy whose key starts with prefix, newest first.
 * @param {string} [prefix]
 * @returns {Promise<Array<Object>>}
 */
export function listUnsavedWork(prefix = "") {
  return enqueue(async () => {
    const db = await openDb();
    if (!db) {
      return [];
    }
    const { result } = await run(db, "readonly", (store) => store.getAll());
    return (Array.isArray(result) ? result : [])
      .filter(
        (copy) =>
          copy &&
          typeof copy.key === "string" &&
          copy.key.startsWith(prefix) &&
          !isExpired(copy),
      )
      .sort((a, b) => b.savedAt - a.savedAt);
  });
}

/**
 * Drop the copy under a key (the work was saved, or set aside on purpose).
 * @param {string} key
 * @returns {Promise<boolean>}
 */
export function clearUnsavedWork(key) {
  return enqueue(async () => {
    const db = await openDb();
    if (!db || typeof key !== "string" || key === "") {
      return false;
    }
    const { ok } = await run(db, "readwrite", (store) => store.delete(key));
    return ok;
  });
}

/**
 * Drop every copy whose key starts with prefix (e.g. on log out).
 * @param {string} prefix
 * @returns {Promise<boolean>}
 */
export function clearUnsavedWorkWhere(prefix) {
  return enqueue(async () => {
    const db = await openDb();
    if (!db || typeof prefix !== "string" || prefix === "") {
      return false;
    }
    const { ok } = await run(db, "readwrite", (store) => {
      const cursorRequest = store.openCursor();
      cursorRequest.onsuccess = () => {
        const cursor = cursorRequest.result;
        if (!cursor) {
          return;
        }
        if (String(cursor.key).startsWith(prefix)) {
          cursor.delete();
        }
        cursor.continue();
      };
      return null;
    });
    return ok;
  });
}

/**
 * Keep a copy of work while it is being edited.
 *
 * read() returns { value, meta } for what is unsaved right now, or null
 * when nothing is (it was saved, or every change was undone): then the copy
 * under key is dropped, so a copy never outlives the work it protects.
 *
 * @param {string} key
 * @param {Function} read async () => ({ value, meta }) | null
 * @param {Object} [options]
 * @param {number} [options.idleMs] quiet time before a copy is taken
 * @returns {{touch: Function, flush: Function, stop: Function}}
 *   touch() after each change; flush() takes a copy now if anything changed
 *   since the last one (resolves when it is kept); stop() ends the watch.
 */
export function watchUnsavedWork(key, read, options = {}) {
  const idleMs =
    typeof options.idleMs === "number" ? options.idleMs : UNSAVED_WORK_IDLE_MS;
  let timer = null;
  let dirty = false;
  let stopped = false;
  const take = async () => {
    clearTimeout(timer);
    timer = null;
    if (!dirty) {
      return false;
    }
    dirty = false;
    let snapshot = null;
    try {
      snapshot = await read();
    } catch {
      snapshot = null;
    }
    if (!snapshot) {
      return clearUnsavedWork(key);
    }
    return saveUnsavedWork(key, snapshot.value, snapshot.meta);
  };
  const onVisibility = () => {
    if (
      globalThis.document &&
      globalThis.document.visibilityState === "hidden"
    ) {
      take();
    }
  };
  const onPageHide = () => {
    take();
  };
  if (globalThis.document) {
    globalThis.document.addEventListener("visibilitychange", onVisibility);
  }
  globalThis.addEventListener("pagehide", onPageHide);
  return {
    touch() {
      if (stopped) {
        return;
      }
      dirty = true;
      clearTimeout(timer);
      timer = setTimeout(take, idleMs);
    },
    flush() {
      return take();
    },
    stop() {
      stopped = true;
      dirty = false;
      clearTimeout(timer);
      timer = null;
      if (globalThis.document) {
        globalThis.document.removeEventListener(
          "visibilitychange",
          onVisibility,
        );
      }
      globalThis.removeEventListener("pagehide", onPageHide);
    },
  };
}
