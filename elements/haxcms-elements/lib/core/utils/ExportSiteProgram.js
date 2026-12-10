/**
 * Copyright 2025 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * Export Site Program for Merlin
 * Allows users to export the entire site in multiple formats:
 * - HTML (entire site)
 * - Markdown (entire site)
 * - DOCX (entire site)
 * - PDF
 * - EPUB
 * - Zip (download site)
 */
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { toJS } from "mobx";
import { SITE_EXPORT_FORMATS } from "./import-export-options.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { waitForAppHAXSystemApiRegistryReady } from "@haxtheweb/app-hax/lib/v2/app-hax-system-api-registry.js";
import { haxcmsApiMessage } from "./HAXCMSApiMessages.js";
import { siteApiFetch } from "./site-api-auth-fetch.js";
import {
  fetchSiteExportFile,
  openDownloadLink,
  siteExportJobLabel,
} from "./site-export-job.js";
import { HaxUiDialogFrame } from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";

// English defaults for messages these helpers show. They run with `this`
// bound to haxcms-site-editor-ui, so translations come from its (haxcms
// namespace) this.t when present, falling back to these strings.
const EXPORT_SITE_T = {
  siteManifestNotAvailableForExport: "Site manifest not available for export",
  exportFormatNotSupported: 'Export format "{format}" not supported',
  siteExportFailed: "Site export failed: {error}",
  siteFormatDownloadedSuccessfully: "Site {format} downloaded successfully",
  siteFormatExportServiceNotAvailable:
    "Site {format} export service not available",
  pdfUsePrintDialog: "Your browser's print dialog is open: choose Save as PDF",
  siteArchiveDownloadNotAvailable: "Site archive download not available",
  siteArchiveDownloadInitiated: "Site archive download initiated",
  platformSettings: "Platform settings",
  siteSkeleton: "Site Kit",
  skeletonExportFailed: "Kit export failed: {error}",
  exportJobWorking: "Building {format}…",
  exportJobPage: "Building {format}: page {done} of {total}",
  exportJobSaving: "Saving {format}…",
};
function _t(context, key) {
  return context && context.t && context.t[key]
    ? context.t[key]
    : EXPORT_SITE_T[key];
}

// the strings siteExportJobLabel reads, translated where the editor has them
function _jobStrings(context) {
  return {
    exportJobWorking: _t(context, "exportJobWorking"),
    exportJobPage: _t(context, "exportJobPage"),
    exportJobSaving: _t(context, "exportJobSaving"),
  };
}

// keep the working toast up while a site-export job runs, saying what it is
// doing ("Building PDF: page 12 of 40") instead of only "Processing"
function _jobProgress(context, formatLabel) {
  return (job) => {
    store.toast(
      siteExportJobLabel(job, formatLabel, _jobStrings(context)),
      600000,
      {
        tone: "working",
        hat: "construction",
        speed: 150,
        walking: true,
      },
    );
  };
}

// a whole-site binary export, through its job where the backend has jobs
// (haxtheweb/issues#3460); { blob } from a backend without them
function _fetchSiteBinary(context, url, formatLabel) {
  return fetchSiteExportFile(url, {
    onJob: _jobProgress(context, formatLabel),
  });
}

// hand the browser what the export answered: a link to the job's file, or
// the file itself
function _deliverExport(context, result, filename) {
  if (result && result.link) {
    openDownloadLink(result.link, result.name || filename);
  } else if (result && result.blob) {
    context._downloadBlob(result.blob, filename);
  }
}

function _buildV1ExportUrl(baseUrl, format, queryParams = {}) {
  const url = new URL(
    `./x/api/v1/site/export/${encodeURIComponent(format)}`,
    baseUrl,
  );
  Object.entries(queryParams).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  });
  return url.toString();
}

function _buildV1ContentUrl(baseUrl, queryParams = {}) {
  const url = new URL(`./x/api/v1/content`, baseUrl);
  Object.entries(queryParams).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  });
  return url.toString();
}

export function createExportSiteProgram(context) {
  return async (input, _values) => {
    let results = [];

    // Filter results based on input
    SITE_EXPORT_FORMATS.forEach((format) => {
      const formatTitle = _t(context, `${format.tKey}Title`) || format.title;
      const formatDescription =
        _t(context, `${format.tKey}Description`) || format.description;
      if (
        input === "" ||
        formatTitle.toLowerCase().includes(input.toLowerCase()) ||
        format.title.toLowerCase().includes(input.toLowerCase()) ||
        format.format.includes(input.toLowerCase())
      ) {
        results.push({
          title: formatTitle,
          icon: format.icon,
          tags: ["export", "site", format.format],
          more: formatDescription,
          value: {
            target: context,
            method: "exportSiteAs",
            args: [format.format],
          },
          eventName: "super-daemon-element-method",
          path: `CMS/export/site/${format.format}`,
          context: ["CMS"],
        });
      }
    });

    return results;
  };
}

// Export site method to be added to haxcms-site-editor-ui class
export async function exportSiteAs(format, options = {}) {
  try {
    const manifest = toJS(store.manifest);
    if (!manifest || !manifest.metadata) {
      HAXStore.toast(
        _t(this, "siteManifestNotAvailableForExport"),
        3000,
        "fit-bottom",
      );
      return;
    }

    const siteTitle = manifest.title || "site";
    const baseElement = globalThis.document.querySelector("base");
    const baseUrl =
      (baseElement && baseElement.href) || globalThis.location.origin;

    switch (format) {
      case "html":
        await this._exportSiteAsHTML(manifest, siteTitle, baseUrl);
        break;

      case "markdown":
        await this._exportSiteAsMarkdown(manifest, siteTitle, baseUrl);
        break;

      case "docx":
        await this._exportSiteAsDOCX(manifest, siteTitle, baseUrl);
        break;

      case "pdf":
        await this._exportSiteAsPDF(manifest, siteTitle, baseUrl);
        break;

      case "epub":
        await this._exportSiteAsEPUB(manifest, siteTitle, baseUrl);
        break;

      case "zip":
        await this._downloadSiteArchive();
        break;

      case "skeleton":
        await this._exportSiteAsSkeleton(manifest, siteTitle, baseUrl, options);
        break;

      default:
        HAXStore.toast(
          _t(this, "exportFormatNotSupported").replace(
            "{format}",
            () => format,
          ),
          3000,
          "fit-bottom",
        );
    }
  } catch (error) {
    console.error("Site export error:", error);
    HAXStore.toast(
      _t(this, "siteExportFailed").replace("{error}", () => error.message),
      3000,
      "fit-bottom",
    );
  }
}

// Helper methods for different export formats
export async function _exportSiteAsHTML(manifest, title, baseUrl) {
  this.setProcessingVisual(600000);
  try {
    const magic =
      globalThis.__appCDN &&
      (globalThis.__appCDN.startsWith("http://") ||
        globalThis.__appCDN.startsWith("https://"))
        ? globalThis.__appCDN
        : "";
    const url = _buildV1ExportUrl(baseUrl, "html", { magic });
    const response = await siteApiFetch(url, { credentials: "include" });

    if (response.ok) {
      const html = await response.text();
      this._downloadFile(html, `${title}.html`, "text/html");
      this.clearProcessingVisual();
      HAXStore.toast(
        _t(this, "siteFormatDownloadedSuccessfully").replace(
          "{format}",
          "HTML",
        ),
        3000,
        "fit-bottom",
      );
    } else {
      throw new Error(`Failed to export site as HTML: ${response.status}`);
    }
  } catch (error) {
    console.error("Site HTML export error:", error);
    this.clearProcessingVisual();
    HAXStore.toast(
      _t(this, "siteFormatExportServiceNotAvailable").replace(
        "{format}",
        "HTML",
      ),
      3000,
      "fit-bottom",
    );
  }
}

export async function _exportSiteAsMarkdown(manifest, title, baseUrl) {
  this.setProcessingVisual(600000);
  try {
    const url = _buildV1ContentUrl(baseUrl, { mode: "concat", format: "md" });
    const response = await siteApiFetch(url, { credentials: "include" });

    if (response.ok) {
      const markdown = await response.text();
      this._downloadFile(markdown, `${title}.md`, "text/markdown");
      this.clearProcessingVisual();
      HAXStore.toast(
        _t(this, "siteFormatDownloadedSuccessfully").replace(
          "{format}",
          "Markdown",
        ),
        3000,
        "fit-bottom",
      );
    } else {
      throw new Error(`Failed to export site as Markdown: ${response.status}`);
    }
  } catch (error) {
    console.error("Site Markdown export error:", error);
    this.clearProcessingVisual();
    HAXStore.toast(
      _t(this, "siteFormatExportServiceNotAvailable").replace(
        "{format}",
        "Markdown",
      ),
      3000,
      "fit-bottom",
    );
  }
}

export async function _exportSiteAsDOCX(manifest, title, baseUrl) {
  this.setProcessingVisual(600000);
  try {
    const url = _buildV1ExportUrl(baseUrl, "docx");
    const result = await _fetchSiteBinary(this, url, "DOCX");
    _deliverExport(this, result, `${title}.docx`);
    this.clearProcessingVisual();
    HAXStore.toast(
      _t(this, "siteFormatDownloadedSuccessfully").replace("{format}", "DOCX"),
      3000,
      "fit-bottom",
    );
  } catch (error) {
    console.error("Site DOCX export error:", error);
    this.clearProcessingVisual();
    HAXStore.toast(
      error && error.job && error.job.error
        ? String(error.job.error)
        : _t(this, "siteFormatExportServiceNotAvailable").replace(
            "{format}",
            "DOCX",
          ),
      3000,
      "fit-bottom",
    );
  }
}

export async function _exportSiteAsPDF(manifest, title, baseUrl) {
  this.setProcessingVisual(600000);
  try {
    // the server's PDF (through its job), or the browser's print dialog
    // where it can't make one
    const url = _buildV1ExportUrl(baseUrl, "pdf");
    // loaded only when someone exports, not with every theme
    const { fetchPdfOrPrint } = await import("./pdf-print-fallback.js");
    const result = await fetchPdfOrPrint(url, title, {
      fetchFile: (pdfUrl) => _fetchSiteBinary(this, pdfUrl, "PDF"),
    });
    this.clearProcessingVisual();
    if (result.blob || result.link) {
      _deliverExport(this, result, `${title}.pdf`);
      HAXStore.toast(
        _t(this, "siteFormatDownloadedSuccessfully").replace("{format}", "PDF"),
        3000,
        "fit-bottom",
      );
    } else {
      HAXStore.toast(_t(this, "pdfUsePrintDialog"), 5000, "fit-bottom");
    }
  } catch (error) {
    console.error("Site PDF export error:", error);
    this.clearProcessingVisual();
    HAXStore.toast(
      _t(this, "siteFormatExportServiceNotAvailable").replace(
        "{format}",
        "PDF",
      ),
      3000,
      "fit-bottom",
    );
  }
}

export async function _exportSiteAsEPUB(manifest, title, baseUrl) {
  this.setProcessingVisual(600000);
  try {
    const url = _buildV1ExportUrl(baseUrl, "epub");
    const result = await _fetchSiteBinary(this, url, "EPUB");
    _deliverExport(this, result, `${title}.epub`);
    this.clearProcessingVisual();
    HAXStore.toast(
      _t(this, "siteFormatDownloadedSuccessfully").replace("{format}", "EPUB"),
      3000,
      "fit-bottom",
    );
  } catch (error) {
    console.error("Site EPUB export error:", error);
    this.clearProcessingVisual();
    HAXStore.toast(
      error && error.job && error.job.error
        ? String(error.job.error)
        : _t(this, "siteFormatExportServiceNotAvailable").replace(
            "{format}",
            "EPUB",
          ),
      3000,
      "fit-bottom",
    );
  }
}

export async function _downloadSiteArchive() {
  try {
    const manifest = toJS(store.manifest);
    const siteName =
      manifest &&
      manifest.metadata &&
      manifest.metadata.site &&
      manifest.metadata.site.name
        ? String(manifest.metadata.site.name)
        : "";
    if (!siteName) {
      HAXStore.toast(
        _t(this, "siteArchiveDownloadNotAvailable"),
        3000,
        "fit-bottom",
      );
      return;
    }
    // downloadSite is a system-level operation (it zips the site folder off
    // the filesystem), so route it through the authenticated @system/ registry
    // — the same endpoint the HAXiam dashboard uses. The previous code guarded
    // on globalThis.HAXCMS.siteName, which is never set, and targeted
    // ?download-site=true, which no backend handles, so this always toasted
    // "not available" from the site import/export admin panel.
    await waitForAppHAXSystemApiRegistryReady();
    if (
      !MicroFrontendRegistry ||
      typeof MicroFrontendRegistry.has !== "function" ||
      typeof MicroFrontendRegistry.call !== "function" ||
      !MicroFrontendRegistry.has("@system/downloadSite")
    ) {
      HAXStore.toast(
        _t(this, "siteArchiveDownloadNotAvailable"),
        3000,
        "fit-bottom",
      );
      return;
    }
    this.setProcessingVisual(600000);
    const response = await MicroFrontendRegistry.call(
      "@system/downloadSite",
      {
        siteName,
        site: { name: siteName },
        __method: "POST",
      },
      null,
      null,
    );
    if (
      response &&
      typeof response === "object" &&
      typeof response.status === "number" &&
      response.status >= 400
    ) {
      const message = haxcmsApiMessage(
        response,
        _t(this, "siteArchiveDownloadNotAvailable"),
      );
      this.clearProcessingVisual();
      HAXStore.toast(message, 3000, "fit-bottom");
      return;
    }
    if (!(response && response.data && response.data.link)) {
      this.clearProcessingVisual();
      HAXStore.toast(
        _t(this, "siteArchiveDownloadNotAvailable"),
        3000,
        "fit-bottom",
      );
      return;
    }
    // Use an anchor element so this is treated as a real navigation and not
    // blocked as a popup by the browser (mirrors app-hax-site-details).
    const link = globalThis.document.createElement("a");
    link.href = response.data.link;
    if (response.data.name) {
      link.setAttribute("download", response.data.name);
    }
    link.style.display = "none";
    globalThis.document.body.appendChild(link);
    link.click();
    globalThis.document.body.removeChild(link);
    this.clearProcessingVisual();
    HAXStore.toast(
      _t(this, "siteArchiveDownloadInitiated"),
      3000,
      "fit-bottom",
    );
  } catch (error) {
    console.error("Site archive download error:", error);
    this.clearProcessingVisual();
    HAXStore.toast(
      _t(this, "siteArchiveDownloadNotAvailable"),
      3000,
      "fit-bottom",
    );
  }
}

export function _downloadFile(content, filename, mimeType = "text/plain") {
  const blob = new Blob([content], { type: mimeType });
  this._downloadBlob(blob, filename);
}

export function _downloadBlob(blob, filename) {
  const link = globalThis.document.createElement("a");
  link.href = globalThis.URL.createObjectURL(blob);
  link.download = filename;
  link.target = "_blank";
  globalThis.document.body.appendChild(link);
  link.click();
  globalThis.document.body.removeChild(link);
  globalThis.URL.revokeObjectURL(link.href);
}

// Export site as skeleton template
export async function _exportSiteAsSkeleton(
  manifest,
  title,
  baseUrl,
  options = {},
) {
  try {
    // Load the modal UI on demand
    await import("../ui/haxcms-site-platform-ui.js");

    const el = globalThis.document.createElement("haxcms-site-platform-ui");

    // platform settings mode uses the same UI but saves to the backend
    if (options && options.platformSettings) {
      el.platformSettingsMode = true;
    }

    const modalTitle =
      options && options.modalTitle
        ? options.modalTitle
        : options && options.platformSettings
          ? _t(this, "platformSettings")
          : _t(this, "siteSkeleton");
    const modalTitleIcon =
      options && options.modalTitleIcon
        ? options.modalTitleIcon
        : options && options.platformSettings
          ? "hax:add-item"
          : "icons:description";
    const modalBreadcrumbs =
      options && Array.isArray(options.modalBreadcrumbs)
        ? options.modalBreadcrumbs
        : [];
    const modalStyles =
      options && options.platformSettings
        ? {
            // platform settings is admin: the HAX UI dialog frame
            ...HaxUiDialogFrame,
            "--simple-modal-width": "80vw",
            "--simple-modal-max-width": "80vw",
            "--simple-modal-min-width": "300px",
            "--simple-modal-z-index": "100000000",
            "--simple-modal-height": "80vh",
            "--simple-modal-max-height": "80vh",
            "--simple-modal-min-height": "400px",
          }
        : {
            "--simple-modal-titlebar-background": "transparent",
            "--simple-modal-titlebar-color": "light-dark(black, white)",
            "--simple-modal-width": "80vw",
            "--simple-modal-max-width": "80vw",
            "--simple-modal-min-width": "300px",
            "--simple-modal-z-index": "100000000",
            "--simple-modal-height": "80vh",
            "--simple-modal-max-height": "80vh",
            "--simple-modal-min-height": "400px",
            "--simple-modal-titlebar-height": "80px",
            "--simple-modal-border-radius": "var(--ddd-radius-md)",
          };

    // Present a modal similar to outline-designer workflows
    globalThis.dispatchEvent(
      new CustomEvent("simple-modal-show", {
        bubbles: true,
        cancelable: true,
        composed: true,
        detail: {
          title: modalTitle,
          titleIcon: modalTitleIcon,
          breadcrumbs: modalBreadcrumbs,
          elements: {
            content: el,
          },
          modal: true,
          showClose: true,
          styles: modalStyles,
        },
      }),
    );
  } catch (error) {
    console.error("Skeleton export modal failed:", error);
    HAXStore.toast(
      _t(this, "skeletonExportFailed").replace("{error}", () => error.message),
      5000,
      "fit-bottom",
    );
  }
}
