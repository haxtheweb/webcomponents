/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * One table of what can be said, shared by every HAX feature that listens
 * through hal-9000: Merlin, the goggles and read aloud.
 *
 * A feature registers its commands (phrases in hal-9000's grammar, what
 * each one does) under its own name while they apply, and takes them away
 * when they stop applying. The registry merges what is registered into the
 * one command table hal-9000 listens for, settles phrases two features
 * both claim, and is the one place to ask "what can I say here".
 *
 * Phrase grammar (hal-9000's): (word) is optional, :name takes one word,
 * *name takes the rest of what was said.
 *
 * - Higher `priority` claims a phrase first; on a tie, the feature that
 *   registered most recently wins.
 * - `mutes` lists features silenced while this one is registered (the
 *   goggles mute Merlin, so nothing said to them reaches Merlin's search).
 * - `wake: true` puts the optional "Hey Future" / "Ok Future" in front of
 *   each phrase, except commands marked `bare`.
 * - Fixed phrases are tried before phrases that catch words (*name), so a
 *   feature's catch-all never swallows another feature's command.
 * - `want(feature, true)` asks for listening; hal-9000 listens while any
 *   feature wants it, or while its own `enabled` is on.
 *
 * Pure JS with no imports. One registry per page, kept on globalThis so
 * every copy of this module that loads shares it.
 */

/** the name the Future Traveler answers to */
export const WAKE_WORD = "future";
/** said before the name: "Hey Future", "Ok Future" */
export const WAKE_LEADS = ["hey", "ok", "okay"];
/** hal-9000 grammar for "(hey) (ok) (okay) (future)": every part optional */
export const WAKE_PREFIX =
  WAKE_LEADS.map((w) => "(" + w + ")").join(" ") + " (" + WAKE_WORD + ") ";

/**
 * A phrase with the optional "Hey Future" in front, for hal-9000; `bare`
 * phrases are said as they are
 * @param {string} say
 * @param {boolean} [bare]
 * @returns {string}
 */
export const wakePhrase = (say, bare = false) =>
  bare ? say : WAKE_PREFIX + say;

/**
 * A phrase as people read it in a list of things to say: optional words
 * kept, brackets gone, a caught word shown as `splat`
 * ("show (me) *what" reads "show me …")
 * @param {string} phrase
 * @param {string} [splat]
 * @returns {string}
 */
export const voicePhraseLabel = (phrase, splat = "…") =>
  String(phrase || "")
    .replace(/[*:]\w+/g, splat)
    .replace(/[()]/g, "")
    .replace(/ +/g, " ")
    .trim();

/** a phrase as a key: lower case, single spaces */
const phraseKey = (phrase) =>
  String(phrase || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** the phrase catches words (*name or :name) */
const catches = (phrase) => /[*:]\w+/.test(phrase);

/**
 * Commands as a feature hands them over: an object keyed by phrase with a
 * callback as the value (what Merlin and hal-9000 have always used), or a
 * list of { id, say: [phrases] or "phrase", run, bare, label }.
 * @returns {Array<{id: string, phrase: string, run: Function, label: string}>}
 */
function entriesOf(commands, wake) {
  const list = [];
  if (Array.isArray(commands)) {
    commands.forEach((cmd, i) => {
      if (!cmd || typeof cmd.run !== "function") {
        return;
      }
      const says = Array.isArray(cmd.say) ? cmd.say : [cmd.say];
      says.forEach((say) => {
        if (typeof say !== "string" || !say.trim()) {
          return;
        }
        list.push({
          id: cmd.id || String(i),
          say: say,
          phrase: wake ? wakePhrase(say, !!cmd.bare) : say,
          run: cmd.run,
          label: cmd.label || "",
          hidden: !!cmd.hidden,
        });
      });
    });
  } else if (commands && typeof commands === "object") {
    Object.keys(commands).forEach((say) => {
      if (typeof commands[say] !== "function" || !say.trim()) {
        return;
      }
      list.push({
        id: say,
        say: say,
        phrase: wake ? wakePhrase(say) : say,
        run: commands[say],
        label: "",
        hidden: false,
      });
    });
  }
  return list;
}

export class VoiceCommandRegistry {
  constructor() {
    this._features = new Map();
    this._wanting = new Set();
    this._subscribers = new Set();
    this._order = 0;
    this._conflicts = [];
  }

  /**
   * Add a feature's commands, or replace them (same name)
   * @param {string} feature e.g. "merlin", "goggles", "read-aloud"
   * @param {Object} options
   * @param {Object|Array} options.commands
   * @param {number} [options.priority] higher claims a shared phrase first
   * @param {Array<string>} [options.mutes] features silenced meanwhile
   * @param {Array<string>} [options.phrases] words to bias recognition toward
   * @param {boolean} [options.wake] "Hey Future" in front is optional
   */
  register(feature, options = {}) {
    if (!feature) {
      return;
    }
    const wake = !!options.wake;
    const had = this._features.get(feature);
    this._features.set(feature, {
      name: feature,
      priority: Number(options.priority) || 0,
      mutes: Array.isArray(options.mutes) ? options.mutes : [],
      phrases: Array.isArray(options.phrases) ? options.phrases : [],
      entries: entriesOf(options.commands, wake),
      // replacing commands keeps a feature's place on a priority tie
      order: had ? had.order : ++this._order,
    });
    this._changed();
  }

  /** take a feature's commands away, and its wish to listen */
  unregister(feature) {
    const had = this._features.delete(feature);
    const wanted = this._wanting.delete(feature);
    if (had || wanted) {
      this._changed();
    }
  }

  /** the feature has commands registered */
  has(feature) {
    return this._features.has(feature);
  }

  /**
   * Ask for listening, or stop asking. Listening is still only ever started
   * by the person turning voice on; this says which feature turned it on.
   */
  want(feature, on = true) {
    const before = this._wanting.has(feature);
    if (on) {
      this._wanting.add(feature);
    } else {
      this._wanting.delete(feature);
    }
    if (before !== !!on) {
      this._changed();
    }
  }

  /** some feature wants hal-9000 listening */
  get listening() {
    return this._wanting.size > 0;
  }

  /** the features wanting to listen */
  get wanting() {
    return [...this._wanting];
  }

  /**
   * The features whose commands apply now: registered and not muted by
   * another registered feature, highest priority first (most recent first
   * on a tie)
   */
  active() {
    const all = [...this._features.values()];
    const muted = new Set();
    all.forEach((f) => f.mutes.forEach((m) => m !== f.name && muted.add(m)));
    return all
      .filter((f) => !muted.has(f.name))
      .sort((a, b) => b.priority - a.priority || b.order - a.order);
  }

  /**
   * The merged table for hal-9000, keyed by phrase: fixed phrases first,
   * then phrases that catch words, each by priority. A phrase two features
   * claim goes to the first; conflicts() lists what was dropped.
   * @returns {Object}
   */
  commandMap() {
    const map = {};
    const owner = {};
    const conflicts = [];
    const active = this.active();
    [false, true].forEach((catching) => {
      active.forEach((f) => {
        f.entries.forEach((entry) => {
          if (catches(entry.phrase) !== catching) {
            return;
          }
          const key = phraseKey(entry.phrase);
          if (owner[key] === undefined) {
            owner[key] = f.name;
            map[entry.phrase] = entry.run;
          } else if (owner[key] !== f.name) {
            conflicts.push({
              phrase: entry.phrase,
              kept: owner[key],
              dropped: f.name,
            });
          }
        });
      });
    });
    this._conflicts = conflicts;
    return map;
  }

  /** phrases two features both claimed at the last commandMap() */
  conflicts() {
    return this._conflicts.slice();
  }

  /** words to bias recognition toward, from the active features */
  phrases() {
    const seen = new Set();
    const list = [];
    this.active().forEach((f) => {
      f.phrases.forEach((p) => {
        const key = phraseKey(p);
        if (key && !seen.has(key)) {
          seen.add(key);
          list.push(p);
        }
      });
    });
    return list;
  }

  /**
   * What can be said now: one line per command, its first phrase without
   * the optional "Hey Future", for a list of things to try.
   * @param {string} [feature] only this feature's
   * @param {string} [splat] how a caught word shows
   * @returns {Array<{feature: string, id: string, say: string, label: string}>}
   */
  list(feature, splat = "…") {
    const out = [];
    this.active().forEach((f) => {
      if (feature && f.name !== feature) {
        return;
      }
      const seen = new Set();
      f.entries.forEach((entry) => {
        if (entry.hidden || seen.has(entry.id)) {
          return;
        }
        seen.add(entry.id);
        out.push({
          feature: f.name,
          id: entry.id,
          say: voicePhraseLabel(entry.say, splat),
          label: entry.label,
        });
      });
    });
    return out;
  }

  /**
   * Hear every change (commands, mutes, who wants to listen)
   * @param {Function} fn
   * @returns {Function} stop hearing
   */
  subscribe(fn) {
    if (typeof fn === "function") {
      this._subscribers.add(fn);
    }
    return () => this._subscribers.delete(fn);
  }

  _changed() {
    this._subscribers.forEach((fn) => {
      try {
        fn(this);
      } catch (e) {
        // one listener failing never stops the others hearing
        if (globalThis.console) {
          globalThis.console.warn("voice-commands:", e);
        }
      }
    });
  }
}

/**
 * The page's one registry
 * @returns {VoiceCommandRegistry}
 */
export function voiceCommandRegistry() {
  if (!(globalThis.HAXVoiceCommands instanceof VoiceCommandRegistry)) {
    // another copy of this module may already have made one; a registry
    // from another copy still has the same shape, so keep it
    if (
      !globalThis.HAXVoiceCommands ||
      typeof globalThis.HAXVoiceCommands.register !== "function"
    ) {
      globalThis.HAXVoiceCommands = new VoiceCommandRegistry();
    }
  }
  return globalThis.HAXVoiceCommands;
}

export const voiceCommands = voiceCommandRegistry();
