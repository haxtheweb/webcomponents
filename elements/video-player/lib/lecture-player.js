/**
 * Copyright 2024 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css, html, LitElement } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import {
  DDDDataAttributes,
  DDDPulseEffect,
} from "@haxtheweb/d-d-d/lib/DDDStyles.js";
import { sanitizeHTMLString } from "@haxtheweb/utils/lib/sanitize.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/video-player/video-player.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import "@haxtheweb/simple-modal/simple-modal.js";
import "@haxtheweb/simple-cta/simple-cta.js";

class LecturePlayer extends I18NMixin(DDDSuper(LitElement)) {
  static get styles() {
    return [
      super.styles,
      DDDDataAttributes,
      DDDPulseEffect,
      css`
        :host {
          font-family: var(--ddd-font-primary, sans-serif);
        }

        @media (max-width: 1200px) {
          .videoSection {
            grid-template-columns: 1fr;
          }
        }
        lecture-player {
          width: 100%;
          height: 100%;
        }
      `,
    ];
  }

  constructor() {
    super();
    this.associatedNodes = new Object();
    const embeddedPlayer =
      this.querySelector && this.querySelector("video-player");
    this.videoPlayer = embeddedPlayer ? embeddedPlayer.outerHTML : "";
    this.videoInterval = null;
    this.activeIndex = null;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      missingTitle: "Missing Title",
      closeLecturePlayer: "Close Lecture Player",
      openLecturePlayer: "Open Lecture Player",
      smallVideoSize: "Small video size",
      normalVideoSize: "Normal video size",
      largeVideoSize: "Large video size",
      previousSlide: "Previous slide",
      nextSlide: "Next slide",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../locales/video-player.es.json", import.meta.url).href +
        "/../",
    });
    if (globalThis.location.hash) {
      let timestamp =
        globalThis.location.hash.split("--")[1] ||
        this.associatedNodes["slide-1"];
      setTimeout(() => {
        this.showModal();
        let activeSlide = null;
        let associatedNodesValues = Object.values(this.associatedNodes);
        for (let i = 0; i < associatedNodesValues.length; i++) {
          let currentTimestamp = associatedNodesValues[i];
          let nextTimestamp =
            i <= associatedNodesValues.length - 1
              ? associatedNodesValues[i + 1]
              : Infinity;

          if (timestamp >= currentTimestamp && timestamp < nextTimestamp) {
            activeSlide = Object.keys(this.associatedNodes)[i];
            setTimeout(() => {
              this.activeIndex = activeSlide;
            }, 3000);
            break;
          }
          if (
            i == associatedNodesValues.length - 1 &&
            this.activeIndex === null
          ) {
            this.activeIndex = Object.keys(this.associatedNodes)[0];
            break;
          }
          //@TODO: Find the current slide based on timestamp & set it
        }
      }, 2000);
    }
  }

  connectedCallback() {
    super.connectedCallback();
    // window listeners live only while the player is on the page; a removed
    // player is otherwise kept alive by the window forever
    this.__windowControllers = new AbortController();
    globalThis.addEventListener &&
      globalThis.addEventListener(
        "hashChange",
        () => {
          let [id, timestamp] = globalThis.location.hash.split("--");
          if (id === "#lecture-player-video" && !timestamp) {
            this.showModal();
            setTimeout(() => {
              this.activeIndex = "slide-1";
            }, 1000);
          }
        },
        { signal: this.__windowControllers.signal },
      );
  }

  disconnectedCallback() {
    if (this.__windowControllers) {
      this.__windowControllers.abort();
      this.__windowControllers = null;
    }
    super.disconnectedCallback();
  }

  static get properties() {
    return {
      activeIndex: { type: String, reflect: true },
      source: { type: String, reflect: true },
      associatedNodes: { type: Object, reflect: true },
      open: { type: Boolean, reflect: true },
    };
  }

  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    const lectureAnchors = this.querySelectorAll("[data-lecture-slide]");
    const anchorsArray = Array.from(lectureAnchors);
    anchorsArray.sort((a, b) => {
      const timeA = parseInt(a.getAttribute("data-value"), 10);
      const timeB = parseInt(b.getAttribute("data-value"), 10);
      return timeA - timeB;
    });
    anchorsArray.forEach((anchor, index) => {
      anchor.id = `slide-${index + 1}`;
      this.associatedNodes[anchor.id] = anchor.getAttribute("data-value");
      anchor.addEventListener("click", () => {
        this.activeIndex = anchor.id;
      });
    });
    this.setJumbotronAttributes();
  }

  updated(changedProperties) {
    super.updated(changedProperties);
    changedProperties.forEach((oldValue, propName) => {
      if (
        propName === "activeIndex" &&
        oldValue !== this.activeIndex &&
        this.activeIndex
      ) {
        if (this.linked) {
          this.linked = false;
          return;
        }
        if (!document.querySelector("video-player").playing) {
          this.play;
        }
        this.seek(this.associatedNodes[this.activeIndex]);
        this.updateJumbotron();
        this.updatePlaylist();
        this.checkDisabledButtons();
      }
    });
  }

  setJumbotronAttributes() {
    this.querySelectorAll("[data-lecture-slide]").forEach((anchor) => {
      let header = this.querySelector(
        `#${anchor.getAttribute("data-associatedID")}`,
      );
      anchor.setAttribute("data-lecture-heading", header.textContent);
      anchor.setAttribute(
        "data-lecture-content",
        this.getNextSiblingHTML(header),
      );
      // Scrub the ids from the lecture-anchor elements in the content
      // security: parse the sibling HTML in an inert document (nothing runs
      // or loads) and store the sanitized form; the jumbotron sanitizes
      // again on display, this keeps the attribute value itself clean
      let contentElement = globalThis.document.implementation
        .createHTMLDocument("")
        .createElement("div");
      contentElement.innerHTML = sanitizeHTMLString(
        anchor.getAttribute("data-lecture-content") || "",
      );
      contentElement.querySelectorAll("[data-lecture-slide]").forEach((el) => {
        el.removeAttribute("id");
        el.classList.add("no-pointer-events");
      });
      anchor.setAttribute("data-lecture-content", contentElement.innerHTML);
    });
  }

  getNextSiblingHTML(element) {
    let siblingHTML = "";
    let nextSibling = element.nextSibling;
    let stopIDs = [];
    Object.keys(this.associatedNodes).forEach((key) => {
      stopIDs.push(key);
      stopIDs.push(
        this.querySelector(`#${key}`).getAttribute("data-associatedID"),
      );
    });
    stopIDs = stopIDs.filter(
      (item) =>
        item !== element.id &&
        item !==
          globalThis.document.querySelector(
            `[data-associatedID="${element.id}"]`,
          ).id,
    );
    while (nextSibling) {
      if (
        nextSibling &&
        nextSibling.nodeType === Node.ELEMENT_NODE &&
        nextSibling.id &&
        stopIDs.includes(nextSibling.id)
      ) {
        break;
      }
      siblingHTML += nextSibling.outerHTML || "";
      nextSibling = nextSibling.nextSibling;
    }

    return siblingHTML;
  }

  addPrevNextListeners() {
    const prevSlideBtn = globalThis.document.querySelector("#prevSlideBtn");
    const nextSlideBtn = globalThis.document.querySelector("#nextSlideBtn");
    prevSlideBtn.addEventListener("click", () => {
      const prevSlide =
        this.activeIndex.split("-")[1] > 1
          ? this.activeIndex.split("-")[1] - 1
          : null;
      if (prevSlide) {
        this.activeIndex = "slide-" + prevSlide;
      }
    });
    nextSlideBtn.addEventListener("click", () => {
      const anchorsWithId = globalThis.document.querySelectorAll(
        "[data-lecture-slide][id]",
      ).length;
      const nextSlide =
        this.activeIndex.split("-")[1] < anchorsWithId
          ? parseInt(this.activeIndex.split("-")[1]) + 1
          : null;
      if (nextSlide) {
        this.activeIndex = "slide-" + nextSlide;
      } else {
        this.endVideo();
      }
    });
  }

  updateJumbotron() {
    const jumbotron = globalThis.document.querySelector(".jumbotron");
    jumbotron ? (jumbotron.innerHTML = "") : "";
    const activeAnchor = globalThis.document.querySelector(
      `#${this.activeIndex}`,
    );
    if (activeAnchor) {
      const jumbotronHeading = globalThis.document.createElement("h2");
      jumbotronHeading.id = "jumbotron-heading";
      jumbotronHeading.innerText = activeAnchor.getAttribute(
        "data-lecture-heading",
      );
      jumbotron.appendChild(jumbotronHeading);
      const jumbotronContent = globalThis.document.createElement("div");
      jumbotronContent.id = "jumbotron-desc";
      jumbotronContent.innerHTML = sanitizeHTMLString(
        activeAnchor.getAttribute("data-lecture-content") || "",
      );
      jumbotron.appendChild(jumbotronContent);
    }
  }

  updatePlaylist() {
    const valueList = globalThis.document.querySelector(".valueList");
    if (!valueList) {
      console.error("ValueList element not found");
      return;
    }
    valueList.innerHTML = ""; // Clear previous buttons

    Object.keys(this.associatedNodes).forEach((key) => {
      const slideAnchor = globalThis.document.querySelector(`#${key}`);
      const valueBtn = globalThis.document.createElement("button");
      valueBtn.classList.add("valueBtn");
      const headingLabel = slideAnchor
        ? slideAnchor.getAttribute("data-lecture-heading")
        : this.t.missingTitle;
      valueBtn.textContent = headingLabel;
      valueBtn.setAttribute("aria-label", `Go to slide ${headingLabel}`);
      valueBtn.addEventListener("click", () => {
        this.activeIndex = key;
      });
      if (key === this.activeIndex) {
        valueBtn.classList.add("active");
        valueBtn.setAttribute("aria-current", "true");
      }
      valueList.appendChild(valueBtn);
    });

    // Auto-scroll to active button
    const activeBtn = valueList.querySelector(".active");
    if (activeBtn) {
      valueList.scrollTo({
        left: activeBtn.offsetLeft - 125,
        behavior: "smooth",
      });
    }
  }

  seek(timestamp) {
    if (this.open) {
      setTimeout(() => {
        globalThis.document
          .querySelector("#lecture-player-video")
          .seek(timestamp);
        globalThis.document.querySelector("#lecture-player-video").play();
      }, 3000);
    } else {
      this.querySelector("video-player").play();
      this.querySelector("video-player").seek(timestamp);
    }
  }

  play() {
    globalThis.document.querySelector("video-player");
    if (document.querySelector("video-player")) {
      globalThis.document.querySelector("video-player").play();
    } else {
      this.querySelector("video-player").play();
    }
  }

  checkDisabledButtons() {
    const prevSlideBtn = globalThis.document.querySelector("#prevSlideBtn");
    const activeIndex = parseInt(this.activeIndex.split("-")[1]);
    if (activeIndex === 1) {
      prevSlideBtn.setAttribute("disabled", "true");
    } else {
      prevSlideBtn.removeAttribute("disabled");
    }
    if (
      activeIndex !==
      globalThis.document.querySelectorAll("[data-lecture-slide]").length
    ) {
      globalThis.document
        .querySelector("#nextSlideBtn")
        .removeAttribute("disabled");
    }
  }

  endVideo() {
    globalThis.document.querySelector("#lecture-player-video").pause();
    globalThis.document
      .querySelector("#nextSlideBtn")
      .setAttribute("disabled", "true");
    let endBtnDiv = globalThis.document.createElement("div");
    endBtnDiv.setAttribute("data-primary", "11");
    // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- fixed button markup with a shipped translation
    endBtnDiv.innerHTML = `<simple-cta class="endBtn" data-pulse data-primary="11">${this.t.closeLecturePlayer}</simple-cta>`;
    endBtnDiv.classList.add("endBtnContainer");
    globalThis.document.querySelector(".jumbotron").appendChild(endBtnDiv);
    globalThis.document
      .querySelector(".endBtn")
      .addEventListener("click", () => {
        globalThis.document.querySelector("simple-modal").close();
        this.open = false;
      });
    let jumbotron = globalThis.document.querySelector(".jumbotron");
    jumbotron.scrollTop = jumbotron.scrollHeight + 500;
  }

  showModal() {
    let c = globalThis.document.createElement("div");
    c.classList.add("modal-content");
    // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- fixed modal markup with no interpolated values
    c.innerHTML = `
    <style>
      simple-modal{
        --simple-modal-width: 80vw;
        --simple-modal-height: 80vh;
        font-family: var(--ddd-font-primary, sans-serif);
      }

      .modal-content{
        display: grid;
        grid-template-rows: 1.5fr auto;
        height: fit-content;
        gap: var(--ddd-spacing-6);
        padding: var(--ddd-spacing-4);
      }

      video-player{
        max-width: 100%;
        max-height: 100%;
      }

      .videoSection{
        display: grid;
        grid-template-columns: 1fr 1fr;
        max-width: 100%;
        height: 100%;
        gap: var(--ddd-spacing-4);
        height: 68vh;
      }

      .videoSection.small{
        grid-template-columns: .7fr 1.3fr;
      }

      .videoSection.large{
        grid-template-columns: 1.3fr .7fr;
        height: 100%;
        max-height: none;
      }

      .playlist{
        display: grid;
        grid-template-columns: .5fr 5fr .5fr;
        gap: var(--ddd-spacing-2);
        max-width: 100%;
        height: fit-content;
      }

      .overflow-ellipsis{
        max-width: 200px;
        display: inline-block;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        word-wrap: break-word;
        word-break: break-word;
      }

      .valueList {
        display: flex; /* Use flexbox to layout items in a row */
        flex-wrap: nowrap; /* Prevent wrapping of items */
        border: var(--ddd-border-xs);
        border-color: var(--ddd-theme-default-coalyGray, black);
        background: #bab8b8;
        overflow-x: auto; /* Enable horizontal scrolling */
        overflow-y: hidden; /* Hide vertical overflow */
      }
      
      .valueBtn {
        flex-shrink: 0; /* Prevent buttons from shrinking */
        background: white;
        border: none;
        border-right: 1px solid black; /* Keep the border-right */
        cursor: pointer;
        font-size: 24px;
        padding: 16px; /* Add padding to space out the buttons */
        height: 75px;
        width: 200px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-family: var(--ddd-font-primary, sans-serif);
      }

      .valueBtn:not(:last-child){
        border-right: 1px solid black;
      }

      .jumbotron{
        display: flex;
        flex-direction: column;
        justify-content: start;
        align-items: start;
        height: 100%;
        overflow-y: auto;
        overflow-x: show;
      }

      #jumbotron-heading{
        padding: 8px;
        width: calc(100% - 16px);
        margin: 8px 0;
      }

      #jumbotron-desc{
        padding: 8px;
        width: calc(100% - 32px);
      }

      .value-navigation-button{
        background: white;
        cursor: pointer;
        padding: 4px;
        height: fit-content;
        margin: auto;
      }
      
      .valueBtn.active{
        background: #dfedf5;
      }

      .endBtnContainer{
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        height: 100%;
        margin: 64px auto;
      }

      .lecture-control.active, .lecture-control:focus, .lecture-control:hover, .lecture-control:active{
        color: var(--ddd-theme-default-beaverBlue, black);
      }

      .no-pointer-events{
        pointer-events: none;
      }
      .lecture-mode-controls {
        position: absolute;
        display: flex;
        justify-content: center;
        align-items: center;
        gap: var(--ddd-spacing-3);
        padding: var(--ddd-spacing-2);
        top: var(--ddd-spacing-2);
        right: var(--ddd-spacing-20);
      }
      .lecture-mode-controls simple-icon-button-lite {
        cursor: pointer;
        --simple-icon-height: var(--ddd-icon-xs);
        --simple-icon-width: var(--ddd-icon-xs);
      }
      @media (max-width: 1200px) {
        .videoSection {
          display: flex;
          flex-direction: column;
        }
      }
    </style>
      <div class="videoSection normal">
          ${this.videoPlayer}
        <div class="jumbotron"></div>
        <div class="lecture-mode-controls">
        <simple-icon-button-lite class="lecture-control" id="lecture-size-small" icon="image:photo-size-select-large" label="Small video size"></simple-icon-button-lite>
        <simple-icon-button-lite class="lecture-control" id="lecture-size-normal" icon="image:switch-video" label="Normal video size"></simple-icon-button-lite>
        <simple-icon-button-lite class="lecture-control" id="lecture-size-large" icon="image:photo-size-select-actual" label="Large video size"></simple-icon-button-lite>
      </div>
      </div>
      <div class="playlist">
        <button class="value-navigation-button" id="prevSlideBtn" aria-label="Previous slide"><simple-icon-lite icon="lrn:arrow-left" aria-hidden="true"></simple-icon-lite></button>
        <div class="valueList">
        </div>
        <button class="value-navigation-button" id="nextSlideBtn" aria-label="Next slide"><simple-icon-lite icon="lrn:arrow-right" aria-hidden="true"></simple-icon-lite></button>
      </div>
    `;
    // the controls above are fixed markup; their names come from this.t so
    // they are spoken in the reader's language
    [
      ["#lecture-size-small", "label", "smallVideoSize"],
      ["#lecture-size-normal", "label", "normalVideoSize"],
      ["#lecture-size-large", "label", "largeVideoSize"],
      ["#prevSlideBtn", "aria-label", "previousSlide"],
      ["#nextSlideBtn", "aria-label", "nextSlide"],
    ].forEach(([selector, attribute, key]) => {
      const control = c.querySelector(selector);
      if (control && this.t[key]) {
        control.setAttribute(attribute, this.t[key]);
      }
    });
    this.querySelector("video-player").setAttribute("hidden", true);
    const evnt = new CustomEvent("simple-modal-show", {
      bubbles: true,
      cancelable: true,
      detail: {
        elements: { content: c },
      },
    });
    this.open = true;
    dispatchEvent(evnt);
    setTimeout(() => {
      document
        .querySelector("#lecture-size-large")
        .addEventListener("click", (e) => {
          globalThis.document
            .querySelectorAll(".lecture-control")
            .forEach((control) => {
              control.classList.remove("active");
            });
          e.target.classList.toggle("active");
          globalThis.document
            .querySelector(".videoSection")
            .classList.add("large");
          globalThis.document
            .querySelector(".videoSection")
            .classList.remove("small");
          globalThis.document
            .querySelector(".videoSection")
            .classList.remove("normal");
        });
      document
        .querySelector("#lecture-size-normal")
        .addEventListener("click", (e) => {
          globalThis.document
            .querySelectorAll(".lecture-control")
            .forEach((control) => {
              control.classList.remove("active");
            });
          e.target.classList.toggle("active");
          globalThis.document
            .querySelector(".videoSection")
            .classList.add("normal");
          globalThis.document
            .querySelector(".videoSection")
            .classList.remove("small");
          globalThis.document
            .querySelector(".videoSection")
            .classList.remove("large");
        });
      document
        .querySelector("#lecture-size-small")
        .addEventListener("click", (e) => {
          globalThis.document
            .querySelectorAll(".lecture-control")
            .forEach((control) => {
              control.classList.remove("active");
            });
          e.target.classList.toggle("active");
          globalThis.document
            .querySelector(".videoSection")
            .classList.add("small");
          globalThis.document
            .querySelector(".videoSection")
            .classList.remove("normal");
          globalThis.document
            .querySelector(".videoSection")
            .classList.remove("large");
        });
      document
        .querySelector("simple-modal .modal-content .videoSection video-player")
        .setAttribute("id", "lecture-player-video");
      // once per opening: showModal runs on every open, so a plain listener
      // piled up one more handler (holding this player) each time
      globalThis.addEventListener &&
        globalThis.addEventListener(
          "simple-modal-closed",
          () => {
            this.querySelector("video-player").removeAttribute("hidden");
            this.open = false;
          },
          { once: true },
        );
    }, 3000);
  }

  render() {
    return html`
      <simple-cta id="lectureActivation"
        >${this.t.openLecturePlayer}</simple-cta
      >
      ${!this.open ? html`<slot></slot>` : html``}
    `;
  }
}

globalThis.customElements.define("lecture-player", LecturePlayer);
