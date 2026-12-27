/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Rebuild the image and video lists site.json keeps for each page
 * (haxtheweb/issues#3574): POST x/api/v1/site/media-index. The server reads
 * its own stored pages; nothing about them is sent from here.
 */
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { waitForHAXCMSSiteApiRegistryReady } from "../utils/haxcms-site-api-registry.js";
import { haxcmsApiMessage } from "../utils/HAXCMSApiMessages.js";

export const MEDIA_INDEX_OPERATION = "@site/rebuildSiteMediaIndex";

/** Whether a HAXcms server that can do it is behind this site. */
export async function mediaIndexAvailable() {
  try {
    await waitForHAXCMSSiteApiRegistryReady();
  } catch {
    return false;
  }
  return !!(
    MicroFrontendRegistry &&
    typeof MicroFrontendRegistry.has === "function" &&
    MicroFrontendRegistry.has(MEDIA_INDEX_OPERATION)
  );
}

/**
 * @returns {Promise<{ok: boolean, changed: number, message: string}>}
 *   changed is how many pages' lists were different
 */
export async function rebuildMediaIndex() {
  let response = null;
  try {
    response = await MicroFrontendRegistry.call(
      MEDIA_INDEX_OPERATION,
      {},
      null,
      null,
    );
  } catch {
    return { ok: false, changed: 0, message: "" };
  }
  const data = response && response.data;
  if (data && Number.isInteger(data.changed)) {
    return { ok: true, changed: data.changed, message: "" };
  }
  const body = response && response.body ? response.body : response;
  return { ok: false, changed: 0, message: haxcmsApiMessage(body, "") };
}
