/**
 * Copyright 2025 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * Export Page Program for Merlin
 * Allows users to export the current page in multiple formats:
 * - HTML
 * - Markdown
 * - JSON
 * - YAML
 * - XML
 * - DOCX
 * - PDF
 * - EPUB
 * - HAX schema JSON
 */
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";
import { toJS } from "mobx";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { PAGE_EXPORT_FORMATS } from "./import-export-options.js";
import { exportFileName } from "./export-file-name.js";
import { siteApiFetch } from "./site-api-auth-fetch.js";

// English defaults for messages these helpers show. They run with `this`
// bound to haxcms-site-editor-ui, so translations come from its (haxcms
// namespace) this.t when present, falling back to these strings.
const EXPORT_PAGE_T = {
  exportFormatNotSupported: 'Export format "{format}" not supported',
  exportFailed: "Export failed: {error}",
  formatFileDownloadedSuccessfully: "{format} file downloaded successfully",
  pageFormatExportNotAvailable: "Page {format} export not available",
  formatExportServiceNotAvailable: "{format} export service not available",
  pdfUsePrintDialog: "Your browser's print dialog is open: choose Save as PDF",
  haxSchemaJsonCopiedToClipboard: "HAX schema JSON copied to clipboard",
  failedToExportHaxSchemaJson: "Failed to export HAX schema JSON",
};
function _t(context, key) {
  return context && context.t && context.t[key]
    ? context.t[key]
    : EXPORT_PAGE_T[key];
}

export function createExportPageProgram(context) {
  return async (input, _values) => {
    let results = [];

    // Filter results based on input
    PAGE_EXPORT_FORMATS.forEach((format) => {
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
          tags: ["export", "page", format.format],
          more: formatDescription,
          value: {
            target: context,
            method: "exportPageAs",
            args: [format.format],
          },
          eventName: "super-daemon-element-method",
          path: `CMS/export/page/${format.format}`,
          context: ["CMS", "HAX"],
        });
      }
    });

    return results;
  };
}

// Export page method to be added to haxcms-site-editor-ui class
export async function exportPageAs(format) {
  try {
    // the page's own title, not the tab's "Site | Page", made safe for a
    // file name (haxtheweb/issues#3542 E8)
    const pageTitle = exportFileName(
      toJS(store.activeTitle) || globalThis.document.title,
      "page",
    );

    switch (format) {
      case "html":
        await _exportPageRouteVariant.call(this, "html", pageTitle);
        break;

      case "markdown":
        await _exportPageRouteVariant.call(this, "markdown", pageTitle);
        break;

      case "json":
      case "yaml":
      case "xml":
        await _exportPageRouteVariant.call(this, format, pageTitle);
        break;
      case "docx":
        await _exportPageAsDOCX.call(this, pageTitle);
        break;

      case "pdf":
        await _exportPageAsPDF.call(this, pageTitle);
        break;

      case "epub":
        await _exportPageAsEPUB.call(this, pageTitle);
        break;

      case "haxschema":
        await _exportPageAsHAXSchema.call(this);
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
    console.error("Export error:", error);
    HAXStore.toast(
      _t(this, "exportFailed").replace("{error}", () => error.message),
      3000,
      "fit-bottom",
    );
  }
}

// Helper methods for different export formats
export async function _exportPageAsHTML(content, title) {
  return _exportPageRouteVariant.call(this, "html", title);
}

export async function _exportPageAsMarkdown(content, title) {
  return _exportPageRouteVariant.call(this, "markdown", title);
}

export function _pageRouteVariantExtension(format) {
  switch (format) {
    case "markdown":
      return "md";
    case "epub":
      return "epub";
    default:
      return format;
  }
}

export function _pageRouteVariantMimeType(format) {
  switch (format) {
    case "html":
      return "text/html";
    case "markdown":
      return "text/markdown";
    case "json":
      return "application/json";
    case "yaml":
      return "application/yaml";
    case "xml":
      return "application/xml";
    case "epub":
      return "application/epub+zip";
    default:
      return "text/plain";
  }
}

export function _pageRouteVariantUrl(format) {
  const activeItem = store.activeItem;
  let itemId = "";
  if (activeItem && activeItem.id) {
    itemId = `${activeItem.id}`.trim();
  }
  if (!itemId) {
    return null;
  }
  let apiFormat = String(format || "html").toLowerCase();
  if (apiFormat === "markdown") {
    apiFormat = "md";
  }
  const baseElement = globalThis.document.querySelector("base");
  const baseUrl =
    (baseElement && baseElement.href) || `${globalThis.location.origin}/`;
  try {
    return new URL(
      `x/api/v1/items/${encodeURIComponent(itemId)}/export/${encodeURIComponent(apiFormat)}`,
      baseUrl,
    ).toString();
  } catch {
    return null;
  }
}

export async function _exportPageRouteVariant(format, title) {
  this.setProcessingVisual(600000);
  try {
    const ext = _pageRouteVariantExtension(format);
    const mime = _pageRouteVariantMimeType(format);
    const url = _pageRouteVariantUrl(format);
    if (!url) {
      throw new Error("Current page URL unavailable");
    }
    const response = await siteApiFetch(url, {
      credentials: "same-origin",
    });
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }
    const content = await response.text();
    this._downloadFile(content, `${title}.${ext}`, mime);
    this.clearProcessingVisual();
    HAXStore.toast(
      _t(this, "formatFileDownloadedSuccessfully").replace("{format}", () =>
        ext.toUpperCase(),
      ),
      3000,
      "fit-bottom",
    );
  } catch (error) {
    console.error(`Page ${format} export error:`, error);
    this.clearProcessingVisual();
    HAXStore.toast(
      _t(this, "pageFormatExportNotAvailable").replace(
        "{format}",
        () => format,
      ),
      3000,
      "fit-bottom",
    );
  }
}

export async function _exportPageAsDOCX(title) {
  this.setProcessingVisual(600000);
  try {
    const url = _pageItemExportUrl("docx");
    if (!url) {
      throw new Error("Current page URL unavailable for DOCX export");
    }
    const response = await siteApiFetch(url, { credentials: "include" });
    if (response.ok) {
      const blob = await response.blob();
      this._downloadBlob(blob, `${title}.docx`);
      this.clearProcessingVisual();
      HAXStore.toast(
        _t(this, "formatFileDownloadedSuccessfully").replace(
          "{format}",
          "DOCX",
        ),
        3000,
        "fit-bottom",
      );
    } else {
      throw new Error(`Failed to export page as DOCX: ${response.status}`);
    }
  } catch (error) {
    console.error("DOCX export error:", error);
    this.clearProcessingVisual();
    HAXStore.toast(
      _t(this, "formatExportServiceNotAvailable").replace("{format}", "DOCX"),
      3000,
      "fit-bottom",
    );
  }
}

export async function _exportPageAsPDF(title) {
  this.setProcessingVisual(600000);
  try {
    const url = _pageItemExportUrl("pdf");
    if (!url) {
      throw new Error("Current page URL unavailable for PDF export");
    }
    // the server's PDF, or the browser's print dialog where it can't make one
    // loaded only when someone exports, not with every theme
    const { fetchPdfOrPrint } = await import("./pdf-print-fallback.js");
    const result = await fetchPdfOrPrint(url, title);
    this.clearProcessingVisual();
    if (result.blob) {
      this._downloadBlob(result.blob, `${title}.pdf`);
      HAXStore.toast(
        _t(this, "formatFileDownloadedSuccessfully").replace("{format}", "PDF"),
        3000,
        "fit-bottom",
      );
    } else {
      HAXStore.toast(_t(this, "pdfUsePrintDialog"), 5000, "fit-bottom");
    }
  } catch (error) {
    console.error("PDF export error:", error);
    this.clearProcessingVisual();
    HAXStore.toast(
      _t(this, "formatExportServiceNotAvailable").replace("{format}", "PDF"),
      3000,
      "fit-bottom",
    );
  }
}

export async function _exportPageAsEPUB(title) {
  this.setProcessingVisual(600000);
  try {
    const url = _pageItemExportUrl("epub");
    if (!url) {
      throw new Error("Current page URL unavailable for EPUB export");
    }
    const response = await siteApiFetch(url, { credentials: "include" });
    if (response.ok) {
      const blob = await response.blob();
      this._downloadBlob(blob, `${title}.epub`);
      this.clearProcessingVisual();
      HAXStore.toast(
        _t(this, "formatFileDownloadedSuccessfully").replace(
          "{format}",
          "EPUB",
        ),
        3000,
        "fit-bottom",
      );
    } else {
      throw new Error(`Failed to export page as EPUB: ${response.status}`);
    }
  } catch (error) {
    console.error("EPUB export error:", error);
    this.clearProcessingVisual();
    HAXStore.toast(
      _t(this, "formatExportServiceNotAvailable").replace("{format}", "EPUB"),
      3000,
      "fit-bottom",
    );
  }
}

export function _pageItemExportUrl(format = "pdf") {
  const activeItem = store.activeItem;
  let itemId = "";
  if (activeItem && activeItem.id) {
    itemId = `${activeItem.id}`.trim();
  }
  if (!itemId) {
    return null;
  }
  const baseElement = globalThis.document.querySelector("base");
  const baseUrl =
    (baseElement && baseElement.href) || `${globalThis.location.origin}/`;
  try {
    return new URL(
      `x/api/v1/items/${encodeURIComponent(itemId)}/export/${encodeURIComponent(format)}`,
      baseUrl,
    ).toString();
  } catch {
    return null;
  }
}

export async function _exportPageAsHAXSchema() {
  this.setProcessingVisual(600000);
  try {
    // Use existing HAXStore method to get HAX schema JSON
    const body = await HAXStore.activeHaxBody.haxToContent();
    const elements = await HAXStore.htmlToHaxElements(body);
    elements.shift(); // Remove the first element as done in hax-view-source

    const haxSchema = JSON.stringify(elements, null, 2);

    // Copy to clipboard
    await navigator.clipboard.writeText(haxSchema);
    this.clearProcessingVisual();
    HAXStore.toast(
      _t(this, "haxSchemaJsonCopiedToClipboard"),
      3000,
      "fit-bottom",
    );
  } catch (error) {
    console.error("HAX schema export error:", error);
    this.clearProcessingVisual();
    HAXStore.toast(_t(this, "failedToExportHaxSchemaJson"), 3000, "fit-bottom");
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
