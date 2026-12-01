/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */

/**
 * WebVTT text to cues, `[{ start, end, text }]` in seconds. Cue settings,
 * NOTE / STYLE / REGION blocks and inline markup are dropped: what is said
 * is kept as plain text, never markup.
 * @param {string} text WebVTT file contents
 * @returns {Array<{start: number, end: number, text: string}>}
 */
export function parseVTT(text) {
  const seconds = (stamp) => {
    const parts = String(stamp).trim().split(":").map(Number);
    if (parts.some((part) => !isFinite(part))) {
      return NaN;
    }
    return parts.reduce((total, part) => total * 60 + part, 0);
  };
  const cues = [];
  String(text || "")
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .forEach((block) => {
      const lines = block.split("\n");
      const at = lines.findIndex((line) => line.indexOf("-->") !== -1);
      if (at === -1) {
        return;
      }
      const [from, rest] = lines[at].split("-->");
      const start = seconds(from);
      const end = seconds(String(rest).trim().split(/\s+/)[0]);
      // cue markup (<v Speaker>, <b>, timestamps) is dropped until none is
      // left, and any stray angle bracket with it: cues are plain text
      let cueText = lines.slice(at + 1).join(" ");
      let previous;
      do {
        previous = cueText;
        cueText = cueText.replace(/<[^<>]*>/g, "");
      } while (cueText !== previous);
      cueText = cueText.replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
      if (cueText && isFinite(start) && isFinite(end)) {
        cues.push({ start, end, text: cueText });
      }
    });
  return cues;
}

/**
 * Seconds as m:ss
 * @param {number} value seconds
 * @returns {string}
 */
export function clock(value) {
  const total = Math.max(0, Math.floor(Number(value) || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
