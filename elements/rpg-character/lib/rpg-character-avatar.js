/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * A person's saved avatar, as a character code. A backend that stores it
 * supplies it as userData.avatarCode; until then it is kept per user in this
 * browser, in the avatars setting (@haxtheweb/utils/lib/user-preferences.js). Saving fires `rpg-character-avatar-changed` on globalThis
 * (detail: { userName, code }) so every avatar on the page updates and a
 * backend integration can persist it.
 */
import { decodeCharacter } from "./rpg-character-code.js";
import {
  readPreferenceEntry,
  writePreferenceEntry,
} from "@haxtheweb/utils/lib/user-preferences.js";

export const AVATAR_EVENT = "rpg-character-avatar-changed";

export function loadAvatarCode(userName, userData) {
  const fromServer = userData && userData.avatarCode;
  if (fromServer && decodeCharacter(fromServer)) {
    return fromServer;
  }
  if (!userName) {
    return "";
  }
  // storage blocked: the seed look is used
  const local = readPreferenceEntry("rpg-character.avatars", userName, "");
  return local && decodeCharacter(local) ? local : "";
}

export function saveAvatarCode(userName, code) {
  if (!userName) {
    return;
  }
  // storage blocked: the change still applies for this page view
  writePreferenceEntry("rpg-character.avatars", userName, code || undefined);
  globalThis.dispatchEvent(
    new CustomEvent(AVATAR_EVENT, { detail: { userName, code } }),
  );
}
