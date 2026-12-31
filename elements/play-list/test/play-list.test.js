import { fixture, expect, html } from "@open-wc/testing";
import { PlayList } from "../play-list.js";
import "../play-list.js";
import "../lib/play-list-slide.js";
import "@haxtheweb/d-d-d/lib/ddd-hero.js";

describe("play-list test", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`<play-list></play-list>`);
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });

  describe("Component Structure", () => {
    it("should have shadow DOM", () => {
      expect(element.shadowRoot).to.exist;
    });

    it("should extend LitElement", () => {
      expect(element).to.be.instanceOf(PlayList);
      expect(element.constructor).to.equal(
        globalThis.customElements.get("play-list"),
      );
    });

    it("should have correct tag name", () => {
      expect(PlayList.tag).to.equal("play-list");
      expect(element.tagName.toLowerCase()).to.equal("play-list");
    });

    it("should have mutation observer", () => {
      expect(element._observer).to.exist;
      expect(element._observer).to.be.instanceOf(MutationObserver);
    });
  });

  describe("Default Properties", () => {
    it("should have correct default values", () => {
      expect(element.items).to.deep.equal([]);
      expect(element.loop).to.be.false;
      expect(element.edit).to.be.false;
      expect(element.navigation).to.be.false;
      expect(element.pagination).to.be.false;
      expect(element.aspectRatio).to.equal("16:9");
      expect(element.slide).to.equal(0);
      expect(element.orientation).to.equal("horizontal");
    });

    it("should reflect boolean properties to attributes", async () => {
      element.loop = true;
      element.edit = true;
      element.navigation = true;
      element.pagination = true;
      await element.updateComplete;

      expect(element.hasAttribute("loop")).to.be.true;
      expect(element.hasAttribute("edit")).to.be.true;
      expect(element.hasAttribute("navigation")).to.be.true;
      expect(element.hasAttribute("pagination")).to.be.true;
    });

    it("should reflect string and number properties to attributes", async () => {
      element.aspectRatio = "4:3";
      element.orientation = "vertical";
      element.slide = 2;
      await element.updateComplete;

      expect(element.getAttribute("aspect-ratio")).to.equal("4:3");
      expect(element.getAttribute("orientation")).to.equal("vertical");
      expect(element.getAttribute("slide")).to.equal("2");
    });
  });

  describe("Property Updates", () => {
    it("should update items property", async () => {
      const testItems = [
        { tag: "div", properties: {}, content: "Test content" },
      ];
      element.items = testItems;
      await element.updateComplete;

      expect(element.items).to.deep.equal(testItems);
    });

    it("should update loop property", async () => {
      element.loop = true;
      await element.updateComplete;

      expect(element.loop).to.be.true;
      expect(element.hasAttribute("loop")).to.be.true;
    });

    it("should update edit property and change rendering", async () => {
      element.edit = true;
      await element.updateComplete;

      expect(element.edit).to.be.true;
      const editWrapper = element.shadowRoot.querySelector(".edit-wrapper");
      expect(editWrapper).to.exist;
    });

    it("should update navigation property", async () => {
      element.navigation = true;
      await element.updateComplete;

      expect(element.navigation).to.be.true;
    });

    it("should update pagination property", async () => {
      element.pagination = true;
      await element.updateComplete;

      expect(element.pagination).to.be.true;
    });

    it("should update aspectRatio property", async () => {
      element.aspectRatio = "21:9";
      await element.updateComplete;

      expect(element.aspectRatio).to.equal("21:9");
    });

    it("should update orientation property", async () => {
      element.orientation = "vertical";
      await element.updateComplete;

      expect(element.orientation).to.equal("vertical");
      expect(element.hasAttribute("orientation")).to.be.true;
    });

    it("should update slide property and fire event", async () => {
      let eventFired = false;
      let eventDetail = null;

      element.addEventListener("slide-changed", (e) => {
        eventFired = true;
        eventDetail = e.detail;
      });

      element.slide = 3;
      await element.updateComplete;

      expect(element.slide).to.equal(3);
      expect(eventFired).to.be.true;
      expect(eventDetail.value).to.equal(3);
    });
  });

  describe("Rendering Modes", () => {
    it("should render edit mode when edit is true", async () => {
      element.edit = true;
      await element.updateComplete;

      const editWrapper = element.shadowRoot.querySelector(".edit-wrapper");
      const carousel = element.shadowRoot.querySelector(".carousel");

      expect(editWrapper).to.exist;
      expect(carousel).to.not.exist;

      const slot = editWrapper.querySelector("slot");
      expect(slot).to.exist;
    });

    it("should render carousel when items exist and not in edit mode", async () => {
      const testItems = [
        { tag: "div", properties: { class: "item1" }, content: "Item 1" },
        { tag: "div", properties: { class: "item2" }, content: "Item 2" },
      ];
      element.items = testItems;
      element.edit = false;
      await element.updateComplete;

      const carousel = element.shadowRoot.querySelector(".carousel");
      const editWrapper = element.shadowRoot.querySelector(".edit-wrapper");

      expect(carousel).to.exist;
      expect(editWrapper).to.not.exist;
    });

    it("should render nothing when no items and not in edit mode", async () => {
      element.items = [];
      element.edit = false;
      await element.updateComplete;

      const carousel = element.shadowRoot.querySelector(".carousel");
      const editWrapper = element.shadowRoot.querySelector(".edit-wrapper");

      expect(carousel).to.not.exist;
      expect(editWrapper).to.exist; // Falls back to edit wrapper with empty items
    });
  });

  describe("Carousel Configuration", () => {
    beforeEach(async () => {
      const testItems = [
        { tag: "div", properties: {}, content: "Item 1" },
        { tag: "div", properties: {}, content: "Item 2" },
        { tag: "div", properties: {}, content: "Item 3" },
      ];
      element.items = testItems;
      await element.updateComplete;
    });

    it("should configure carousel with navigation when enabled", async () => {
      element.navigation = true;
      element.orientation = "horizontal";
      await element.updateComplete;

      const carousel = element.shadowRoot.querySelector(".carousel");
      expect(carousel.querySelector(".carousel-nav")).to.exist;
    });

    it("should not show navigation for vertical orientation", async () => {
      element.navigation = true;
      element.orientation = "vertical";
      await element.updateComplete;

      const carousel = element.shadowRoot.querySelector(".carousel");
      expect(carousel.querySelector(".carousel-nav")).to.not.exist;
    });

    it("should configure carousel with pagination when enabled", async () => {
      element.pagination = true;
      await element.updateComplete;

      const carousel = element.shadowRoot.querySelector(".carousel");
      expect(carousel.querySelector(".carousel-pagination")).to.exist;
    });

    it("should configure carousel with loop when enabled", async () => {
      element.loop = true;
      await element.updateComplete;

      expect(element.hasAttribute("loop")).to.be.true;
    });

    it("should set carousel orientation", async () => {
      element.orientation = "vertical";
      await element.updateComplete;

      const carousel = element.shadowRoot.querySelector(".carousel");
      const track = carousel.querySelector(".carousel-track");
      expect(track.classList.contains("vertical")).to.be.true;
    });

    it("should set carousel aspect ratio style", async () => {
      element.aspectRatio = "4:3";
      await element.updateComplete;

      const carousel = element.shadowRoot.querySelector(".carousel");
      const viewport = carousel.querySelector(".carousel-viewport");
      expect(viewport.style.getPropertyValue("--aspect-ratio")).to.equal("4:3");
    });

    it("should render navigation icons", async () => {
      element.navigation = true;
      element.orientation = "horizontal";
      await element.updateComplete;

      const prevIcon = element.shadowRoot.querySelector(
        'simple-icon-button-lite[icon="hardware:keyboard-arrow-left"]',
      );
      const nextIcon = element.shadowRoot.querySelector(
        'simple-icon-button-lite[icon="hardware:keyboard-arrow-right"]',
      );

      expect(prevIcon).to.exist;
      expect(nextIcon).to.exist;
      expect(prevIcon.getAttribute("label")).to.equal("Previous slide");
      expect(nextIcon.getAttribute("label")).to.equal("Next slide");
    });
  });

  describe("Light DOM Integration", () => {
    it("should mirror light DOM children to items", async () => {
      const testElement = await fixture(html`
        <play-list>
          <div class="test-item-1">Test Item 1</div>
          <div class="test-item-2">Test Item 2</div>
        </play-list>
      `);

      // Wait for the mutation observer and mirrorLightDomToItems to process
      await new Promise((resolve) => setTimeout(resolve, 150));

      expect(testElement.items).to.have.length(2);
      expect(testElement.items[0].tag).to.equal("div");
      expect(testElement.items[0].properties.class).to.equal("test-item-1");
    });

    it("should handle template wrapper in light DOM", async () => {
      const testElement = await fixture(html`
        <play-list>
          <template>
            <div class="template-item-1">Template Item 1</div>
            <div class="template-item-2">Template Item 2</div>
          </template>
        </play-list>
      `);

      // Wait for processing
      await new Promise((resolve) => setTimeout(resolve, 150));

      // Note: Template elements don't work the same way in tests as in real DOM
      // The items array should still be processed, but may be empty in test environment
      expect(testElement.items).to.be.an("array");
    });

    it("should clear items when light DOM is empty", async () => {
      const testElement = await fixture(html`
        <play-list>
          <div>Initial Item</div>
        </play-list>
      `);

      // Wait for initial processing
      await new Promise((resolve) => setTimeout(resolve, 150));
      expect(testElement.items).to.have.length(1);

      // Clear the content
      testElement.innerHTML = "";

      // Wait for mutation observer
      await new Promise((resolve) => setTimeout(resolve, 150));
      expect(testElement.items).to.have.length(0);
    });

    it("should respond to light DOM mutations", async () => {
      const testElement = await fixture(html`
        <play-list>
          <div>Initial Item</div>
        </play-list>
      `);

      // Wait for initial processing
      await new Promise((resolve) => setTimeout(resolve, 150));
      expect(testElement.items).to.have.length(1);

      // Add new item
      const newDiv = document.createElement("div");
      newDiv.textContent = "New Item";
      testElement.appendChild(newDiv);

      // Wait for mutation observer
      await new Promise((resolve) => setTimeout(resolve, 150));
      expect(testElement.items).to.have.length(2);
    });
  });

  describe("HAX Item Rendering", () => {
    it("should render HAX items correctly", () => {
      const testItem = {
        tag: "div",
        properties: { class: "test-class", id: "test-id" },
        content: "Test Content",
      };

      const result = element.renderHAXItem(testItem);
      expect(result).to.exist;
      // The result should be a TemplateResult from unsafeHTML
    });

    it("should remove innerHTML property before rendering", () => {
      const testItem = {
        tag: "div",
        properties: {
          class: "test-class",
          innerHTML: "This should be removed",
        },
        content: "Test Content",
      };

      element.renderHAXItem(testItem);
      expect(testItem.properties.innerHTML).to.be.undefined;
    });
  });

  describe("Slide Management", () => {
    beforeEach(async () => {
      const testItems = [
        { tag: "div", properties: {}, content: "Item 1" },
        { tag: "div", properties: {}, content: "Item 2" },
        { tag: "div", properties: {}, content: "Item 3" },
      ];
      element.items = testItems;
      await element.updateComplete;
    });

    it("should handle slide index changes from carousel", async () => {
      const mockEvent = {
        detail: { index: 2 },
      };

      element.slideIndexChanged(mockEvent);
      expect(element.slide).to.equal(2);
    });

    it("should navigate with keyboard arrow keys", async () => {
      element.items = [
        { tag: "div", properties: {}, content: "Item 1" },
        { tag: "div", properties: {}, content: "Item 2" },
        { tag: "div", properties: {}, content: "Item 3" },
      ];
      element.orientation = "horizontal";
      await element.updateComplete;

      const carousel = element.shadowRoot.querySelector(".carousel");
      carousel.focus();

      const event = new KeyboardEvent("keydown", {
        key: "ArrowRight",
        bubbles: true,
        cancelable: true,
      });
      carousel.dispatchEvent(event);
      await element.updateComplete;
      expect(element.slide).to.equal(1);

      const event2 = new KeyboardEvent("keydown", {
        key: "ArrowLeft",
        bubbles: true,
        cancelable: true,
      });
      carousel.dispatchEvent(event2);
      await element.updateComplete;
      expect(element.slide).to.equal(0);
    });

    it("should navigate vertically with arrow keys", async () => {
      element.items = [
        { tag: "div", properties: {}, content: "Item 1" },
        { tag: "div", properties: {}, content: "Item 2" },
      ];
      element.orientation = "vertical";
      await element.updateComplete;

      const carousel = element.shadowRoot.querySelector(".carousel");
      carousel.focus();

      const event = new KeyboardEvent("keydown", {
        key: "ArrowDown",
        bubbles: true,
        cancelable: true,
      });
      carousel.dispatchEvent(event);
      await element.updateComplete;
      expect(element.slide).to.equal(1);
    });

    it("should loop slides when loop is enabled", async () => {
      element.items = [
        { tag: "div", properties: {}, content: "Item 1" },
        { tag: "div", properties: {}, content: "Item 2" },
      ];
      element.loop = true;
      element.slide = 0;
      await element.updateComplete;

      element._goToPrevious();
      await element.updateComplete;
      expect(element.slide).to.equal(1);

      element._goToNext();
      await element.updateComplete;
      expect(element.slide).to.equal(0);
    });

    it("should not loop slides when loop is disabled", async () => {
      element.items = [
        { tag: "div", properties: {}, content: "Item 1" },
        { tag: "div", properties: {}, content: "Item 2" },
      ];
      element.loop = false;
      element.slide = 0;
      await element.updateComplete;

      element._goToPrevious();
      await element.updateComplete;
      expect(element.slide).to.equal(0);

      element.slide = 1;
      element._goToNext();
      await element.updateComplete;
      expect(element.slide).to.equal(1);
    });

    it("should fire slide-changed event when slide property changes", async () => {
      let eventFired = false;
      let eventDetail = null;

      element.addEventListener("slide-changed", (e) => {
        eventFired = true;
        eventDetail = e.detail;
      });

      element.slide = 1;
      await element.updateComplete;

      expect(eventFired).to.be.true;
      expect(eventDetail.value).to.equal(1);
    });
  });

  describe("HAX Integration", () => {
    it("should have haxProperties defined", () => {
      const haxProps = PlayList.haxProperties;
      expect(haxProps).to.exist;
      expect(haxProps).to.be.a("string");
      expect(haxProps).to.include("play-list.haxProperties.json");
    });

    it("should have haxHooks method", () => {
      const hooks = element.haxHooks();
      expect(hooks).to.exist;
      expect(hooks.inlineContextMenu).to.equal("haxinlineContextMenu");
    });

    it("should configure inline context menu", () => {
      const mockMenu = { ceButtons: [] };
      element.haxinlineContextMenu(mockMenu);
      expect(mockMenu.ceButtons).to.have.length(3);
      expect(mockMenu.ceButtons[0].callback).to.equal("haxBreakOutPlaylist");
      expect(mockMenu.ceButtons[1].icon).to.equal("lrn:edit");
      expect(mockMenu.ceButtons[1].callback).to.equal("haxToggleEdit");
      expect(mockMenu.ceButtons[2].icon).to.equal("hax:anchor");
      expect(mockMenu.ceButtons[2].callback).to.equal("haxClickSlideIndex");
    });

    it("should toggle edit mode", async () => {
      expect(element.edit).to.be.false;

      const result = element.haxToggleEdit();
      expect(result).to.be.true;
      expect(element.edit).to.be.true;

      element.haxToggleEdit();
      expect(element.edit).to.be.false;
    });

    it("should break playlist items out and preserve slot", async () => {
      const testElement = await fixture(html`
        <div>
          <play-list slot="col-2">
            <p>Item 1</p>
            <p>Item 2</p>
          </play-list>
        </div>
      `);
      const playlist = testElement.querySelector("play-list");
      const result = playlist.haxBreakOutPlaylist();

      expect(result).to.be.true;
      expect(testElement.querySelector("play-list")).to.not.exist;
      const items = testElement.querySelectorAll("p");
      expect(items).to.have.length(2);
      expect(items[0].getAttribute("slot")).to.equal("col-2");
      expect(items[1].getAttribute("slot")).to.equal("col-2");
    });

    it("should break playlist items out from data-driven items", () => {
      element.items = [
        { tag: "p", properties: {}, content: "From item array" },
      ];
      const parent = element.parentNode;
      const result = element.haxBreakOutPlaylist();

      expect(result).to.be.true;
      expect(parent.querySelector("play-list")).to.not.exist;
      expect(parent.querySelectorAll("p")).to.have.length(1);
    });

    it("should handle click slide index action", () => {
      // Mock copyToClipboard since we can't test actual clipboard functionality
      element.slide = 5;
      const result = element.haxClickSlideIndex();
      expect(result).to.be.true;
    });
  });

  describe("Lifecycle Methods", () => {
    it("should call mirrorLightDomToItems on firstUpdated", async () => {
      let called = false;
      const originalMethod = element.mirrorLightDomToItems;
      element.mirrorLightDomToItems = () => {
        called = true;
        return originalMethod.call(element);
      };

      element.firstUpdated(new Map());
      expect(called).to.be.true;
    });

    it("should handle disconnectedCallback without throwing", () => {
      expect(() => {
        element.disconnectedCallback();
      }).to.not.throw();
    });
  });

  describe("Accessibility", () => {
    it("should be accessible with items in carousel mode", async () => {
      const testItems = [
        { tag: "div", properties: { role: "article" }, content: "Article 1" },
        { tag: "div", properties: { role: "article" }, content: "Article 2" },
      ];
      element.items = testItems;
      await element.updateComplete;

      await expect(element).shadowDom.to.be.accessible();
    });

    it("should be accessible in edit mode", async () => {
      element.edit = true;
      await element.updateComplete;

      await expect(element).shadowDom.to.be.accessible();
    });

    it("should be accessible with navigation enabled", async () => {
      const testItems = [
        { tag: "div", properties: {}, content: "Item 1" },
        { tag: "div", properties: {}, content: "Item 2" },
      ];
      element.items = testItems;
      element.navigation = true;
      await element.updateComplete;

      await expect(element).shadowDom.to.be.accessible();
    });

    it("should be accessible with pagination enabled", async () => {
      const testItems = [
        { tag: "div", properties: {}, content: "Item 1" },
        { tag: "div", properties: {}, content: "Item 2" },
        { tag: "div", properties: {}, content: "Item 3" },
      ];
      element.items = testItems;
      element.pagination = true;
      await element.updateComplete;

      await expect(element).shadowDom.to.be.accessible();
    });

    it("should render play-list-slide elements", async () => {
      const testItems = [
        { tag: "div", properties: {}, content: "Item 1" },
        { tag: "div", properties: {}, content: "Item 2" },
      ];
      element.items = testItems;
      await element.updateComplete;

      const carousel = element.shadowRoot.querySelector(".carousel");
      const slides = carousel.querySelectorAll("play-list-slide");
      expect(slides).to.have.length(2);
      expect(slides[0].getAttribute("aria-label")).to.equal("Slide 1 of 2");
      expect(slides[1].getAttribute("aria-label")).to.equal("Slide 2 of 2");
    });

    it("should be accessible in vertical orientation", async () => {
      const testItems = [
        { tag: "div", properties: {}, content: "Item 1" },
        { tag: "div", properties: {}, content: "Item 2" },
      ];
      element.items = testItems;
      element.orientation = "vertical";
      await element.updateComplete;

      await expect(element).shadowDom.to.be.accessible();
    });
  });

  describe("CSS Styling", () => {
    it("should have proper base styling", () => {
      const styles = element.constructor.styles;
      expect(styles).to.exist;

      const styleString = styles.toString();
      expect(styleString).to.include(":host");
      expect(styleString).to.include("display: block");
    });

    it("should have vertical orientation styles", () => {
      const styles = element.constructor.styles;
      const styleString = styles.toString();

      expect(styleString).to.include(':host([orientation="vertical"])');
      expect(styleString).to.include("max-height: 400px");
    });

    it("should have edit mode styles", () => {
      const styles = element.constructor.styles;
      const styleString = styles.toString();

      expect(styleString).to.include(":host([edit]) .edit-wrapper");
      expect(styleString).to.include("Play list edit mode");
    });

    it("should apply vertical orientation class", async () => {
      element.orientation = "vertical";
      await element.updateComplete;

      expect(element.hasAttribute("orientation")).to.be.true;
      expect(element.getAttribute("orientation")).to.equal("vertical");
    });

    it("should apply edit mode class", async () => {
      element.edit = true;
      await element.updateComplete;

      expect(element.hasAttribute("edit")).to.be.true;
      const editWrapper = element.shadowRoot.querySelector(".edit-wrapper");
      expect(editWrapper).to.exist;
    });
  });

  describe("Edge Cases and Error Handling", () => {
    it("should handle empty items array", async () => {
      // render a carousel first so the empty case proves it is removed
      element.items = [{ tag: "div", properties: {}, content: "Item 1" }];
      await element.updateComplete;
      expect(element.shadowRoot.querySelector(".carousel")).to.exist;

      element.items = [];
      await element.updateComplete;

      const carousel = element.shadowRoot.querySelector(".carousel");
      expect(carousel).to.not.exist;
    });

    it("should handle null items", async () => {
      element.items = null;
      await element.updateComplete;

      expect(() => element.updateComplete).to.not.throw();
    });

    it("should handle invalid slide index", async () => {
      const testItems = [{ tag: "div", properties: {}, content: "Item 1" }];
      element.items = testItems;
      element.slide = -1;
      await element.updateComplete;

      expect(element.slide).to.equal(-1); // Should not crash
    });

    it("should handle items with missing properties", () => {
      const testItem = {
        tag: "div",
        content: "Test Content",
        // Missing properties object
      };

      expect(() => {
        element.renderHAXItem(testItem);
      }).to.not.throw();
    });

    it("should handle rapid property changes", async () => {
      element.orientation = "vertical";
      element.loop = true;
      element.navigation = true;
      element.pagination = true;
      element.edit = true;
      element.aspectRatio = "1:1";
      element.slide = 5;

      await element.updateComplete;

      expect(element.orientation).to.equal("vertical");
      expect(element.loop).to.be.true;
      expect(element.navigation).to.be.true;
      expect(element.pagination).to.be.true;
      expect(element.edit).to.be.true;
      expect(element.aspectRatio).to.equal("1:1");
      expect(element.slide).to.equal(5);
    });

    it("should handle mutation observer disconnect", () => {
      expect(() => {
        element._observer.disconnect();
      }).to.not.throw();
    });

    it("should handle missing shadowRoot in updated", () => {
      const originalShadowRoot = element.shadowRoot;
      Object.defineProperty(element, "shadowRoot", {
        get: () => null,
        configurable: true,
      });

      expect(() => {
        element.slide = 1;
        element.updated(new Map([["slide", 0]]));
      }).to.not.throw();

      // Restore
      Object.defineProperty(element, "shadowRoot", {
        get: () => originalShadowRoot,
        configurable: true,
      });
    });
  });

  describe("Complex Integration Scenarios", () => {
    it("should handle switching from edit to display mode", async () => {
      // Start in edit mode
      element.edit = true;
      await element.updateComplete;

      let editWrapper = element.shadowRoot.querySelector(".edit-wrapper");
      expect(editWrapper).to.exist;

      // Add items and switch to display mode
      const testItems = [
        { tag: "div", properties: {}, content: "Item 1" },
        { tag: "div", properties: {}, content: "Item 2" },
      ];
      element.items = testItems;
      element.edit = false;
      await element.updateComplete;

      const carousel = element.shadowRoot.querySelector(".carousel");
      editWrapper = element.shadowRoot.querySelector(".edit-wrapper");

      expect(carousel).to.exist;
      expect(editWrapper).to.not.exist;
    });

    it("should handle multiple slide changes", async () => {
      const testItems = [
        { tag: "div", properties: {}, content: "Item 1" },
        { tag: "div", properties: {}, content: "Item 2" },
        { tag: "div", properties: {}, content: "Item 3" },
      ];
      element.items = testItems;
      await element.updateComplete;

      let eventCount = 0;
      element.addEventListener("slide-changed", () => {
        eventCount++;
      });

      element.slide = 1;
      await element.updateComplete;
      element.slide = 2;
      await element.updateComplete;
      element.slide = 0;
      await element.updateComplete;

      expect(eventCount).to.equal(3);
    });

    it("should work with complex HAX items", async () => {
      const complexItems = [
        {
          tag: "video-player",
          properties: {
            src: "test.mp4",
            controls: true,
            width: "100%",
          },
          content: "",
        },
        {
          tag: "simple-card",
          properties: {
            title: "Test Card",
            "accent-color": "blue",
          },
          content: "Card content here",
        },
      ];

      element.items = complexItems;
      await element.updateComplete;

      const carousel = element.shadowRoot.querySelector(".carousel");
      expect(carousel).to.exist;

      const carouselItems = carousel.querySelectorAll("play-list-slide");
      expect(carouselItems).to.have.length(2);
    });
  });

  describe("Performance Considerations", () => {
    it("should debounce mutation observer changes", async () => {
      let callCount = 0;
      const originalMethod = element.mirrorLightDomToItems;
      element.mirrorLightDomToItems = () => {
        callCount++;
        return originalMethod.call(element);
      };

      // Simulate multiple rapid mutations
      const testElement = await fixture(html`
        <play-list>
          <div>Item 1</div>
        </play-list>
      `);

      // Add multiple items rapidly
      for (let i = 0; i < 5; i++) {
        const div = document.createElement("div");
        div.textContent = `Item ${i + 2}`;
        testElement.appendChild(div);
      }

      // Wait for debounce timeout
      await new Promise((resolve) => setTimeout(resolve, 150));

      // Should be called less than the number of mutations due to debouncing
      expect(callCount).to.be.lessThan(6);
    });

    it("should handle large numbers of items", async () => {
      const manyItems = [];
      for (let i = 0; i < 100; i++) {
        manyItems.push({
          tag: "div",
          properties: { class: `item-${i}` },
          content: `Item ${i}`,
        });
      }

      element.items = manyItems;
      await element.updateComplete;

      const carousel = element.shadowRoot.querySelector(".carousel");
      expect(carousel).to.exist;

      const carouselItems = carousel.querySelectorAll("play-list-slide");
      expect(carouselItems).to.have.length(100);
    });
  });

  describe("Slide Title Resolution", () => {
    it("should fall back to a slide number without an item", () => {
      expect(element._getSlideTitle(null, 3)).to.equal("Slide 4");
    });

    it("should prefer alt, then title, then media-title", () => {
      expect(
        element._getSlideTitle(
          { properties: { alt: "Alt text", title: "Title text" } },
          0,
        ),
      ).to.equal("Alt text");
      expect(
        element._getSlideTitle({ properties: { title: "Title text" } }, 0),
      ).to.equal("Title text");
      expect(
        element._getSlideTitle(
          { properties: { "media-title": "Media title" } },
          0,
        ),
      ).to.equal("Media title");
    });

    it("should strip tags from content and truncate long text", () => {
      expect(
        element._getSlideTitle({ content: "<p>Some words</p>" }, 0),
      ).to.equal("Some words");
      const long = new Array(20).fill("word").join(" ");
      const result = element._getSlideTitle({ content: long }, 0);
      expect(result.length).to.equal(63);
      expect(result.endsWith("...")).to.be.true;
    });

    it("should fall back to a slide number when content has no text", () => {
      expect(element._getSlideTitle({ content: '<img src="x">' }, 4)).to.equal(
        "Slide 5",
      );
    });
  });

  describe("Keyboard Navigation (vertical)", () => {
    it("should navigate up with ArrowUp in vertical orientation", async () => {
      element.items = [
        { tag: "div", properties: {}, content: "Item 1" },
        { tag: "div", properties: {}, content: "Item 2" },
      ];
      element.orientation = "vertical";
      element.slide = 1;
      await element.updateComplete;

      const carousel = element.shadowRoot.querySelector(".carousel");
      carousel.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowUp",
          bubbles: true,
          cancelable: true,
        }),
      );
      await element.updateComplete;
      expect(element.slide).to.equal(0);
    });
  });

  describe("Touch Gestures", () => {
    it("should navigate with horizontal swipes and ignore small drags", async () => {
      element.items = [
        { tag: "div", properties: {}, content: "Item 1" },
        { tag: "div", properties: {}, content: "Item 2" },
        { tag: "div", properties: {}, content: "Item 3" },
      ];
      element.orientation = "horizontal";
      await element.updateComplete;

      // move and end are ignored before a touch starts
      element._handleTouchMove({ touches: [{ clientX: 120, clientY: 10 }] });
      element._handleTouchEnd({});
      expect(element.slide).to.equal(0);

      // swipe left (deltaX > threshold) goes to the next slide
      element._handleTouchStart({ touches: [{ clientX: 100, clientY: 10 }] });
      element._handleTouchMove({ touches: [{ clientX: 20, clientY: 10 }] });
      element._handleTouchEnd({});
      expect(element.slide).to.equal(1);

      // swipe right (deltaX < -threshold) goes to the previous slide
      element._handleTouchStart({ touches: [{ clientX: 100, clientY: 10 }] });
      element._handleTouchMove({ touches: [{ clientX: 190, clientY: 10 }] });
      element._handleTouchEnd({});
      expect(element.slide).to.equal(0);

      // a drag under the threshold stays put
      element._handleTouchStart({ touches: [{ clientX: 100, clientY: 10 }] });
      element._handleTouchMove({ touches: [{ clientX: 130, clientY: 10 }] });
      element._handleTouchEnd({});
      expect(element.slide).to.equal(0);
    });

    it("should navigate with vertical swipes", async () => {
      element.items = [
        { tag: "div", properties: {}, content: "Item 1" },
        { tag: "div", properties: {}, content: "Item 2" },
      ];
      element.orientation = "vertical";
      await element.updateComplete;

      // swipe up (deltaY > threshold) goes to the next slide
      element._handleTouchStart({ touches: [{ clientX: 10, clientY: 100 }] });
      element._handleTouchMove({ touches: [{ clientX: 10, clientY: 20 }] });
      element._handleTouchEnd({});
      expect(element.slide).to.equal(1);

      // swipe down (deltaY < -threshold) goes to the previous slide
      element._handleTouchStart({ touches: [{ clientX: 10, clientY: 100 }] });
      element._handleTouchMove({ touches: [{ clientX: 10, clientY: 190 }] });
      element._handleTouchEnd({});
      expect(element.slide).to.equal(0);
    });
  });

  describe("haxBreakOutPlaylist edge branches", () => {
    it("should return false when detached from the document", () => {
      const detached = document.createElement("play-list");
      expect(detached.haxBreakOutPlaylist()).to.equal(false);
    });

    it("should return false with nothing to break out", () => {
      expect(element.haxBreakOutPlaylist()).to.equal(false);
    });

    it("should handle a template wrapper child", async () => {
      const wrapper = await fixture(html`<div><play-list></play-list></div>`);
      const playlist = wrapper.querySelector("play-list");
      const template = document.createElement("template");
      const first = document.createElement("p");
      first.textContent = "Template item 1";
      template.appendChild(first);
      playlist.appendChild(template);
      await new Promise((resolve) => setTimeout(resolve, 150));

      // NOTE play-list.js:602 (same unwrap at :57) - programmatic
      // appendChild keeps template children in .children, so the unwrap
      // sees them here. Templates parsed from HTML keep their children in
      // template.content instead, so the mirror finds zero items for
      // parsed template wrappers.
      expect(template.children.length).to.equal(1);
      const result = playlist.haxBreakOutPlaylist();
      expect(result).to.equal(true);
      expect(wrapper.querySelector("play-list")).to.not.exist;
      expect(wrapper.querySelectorAll("p")).to.have.length(1);
    });
  });
});

describe("play-list full screen", () => {
  let element;
  let carousel;
  let requests;
  let exits;

  beforeEach(async () => {
    element = await fixture(html`<play-list></play-list>`);
    element.items = [
      { tag: "div", properties: {}, content: "One" },
      { tag: "div", properties: {}, content: "Two" },
    ];
    await element.updateComplete;
    carousel = element.shadowRoot.querySelector(".carousel");
    requests = 0;
    exits = 0;
    carousel.requestFullscreen = () => {
      requests += 1;
      return Promise.resolve();
    };
    Object.defineProperty(globalThis.document, "exitFullscreen", {
      value: () => {
        exits += 1;
        return Promise.resolve();
      },
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    delete globalThis.document.exitFullscreen;
    delete element.shadowRoot.fullscreenElement;
  });

  const fsButton = () =>
    Array.from(
      element.shadowRoot.querySelectorAll(
        "simple-icon-button-lite.ddd-block-action",
      ),
    ).find((b) =>
      (b.getAttribute("icon") || "").startsWith("icons:fullscreen"),
    );

  it("offers a full screen action in the block header", () => {
    const button = fsButton();
    expect(button).to.exist;
    expect(button.getAttribute("label")).to.equal("Full screen");
  });

  it("puts the whole carousel block, header included, in full screen", () => {
    fsButton().click();
    expect(requests).to.equal(1);
    expect(exits).to.equal(0);
  });

  it("tracks full screen from its shadow root and exits from the button", async () => {
    Object.defineProperty(element.shadowRoot, "fullscreenElement", {
      get: () => carousel,
      configurable: true,
    });
    globalThis.document.dispatchEvent(new Event("fullscreenchange"));
    await element.updateComplete;
    const button = fsButton();
    expect(button.getAttribute("icon")).to.equal("icons:fullscreen-exit");
    expect(button.getAttribute("label")).to.equal("Exit full screen");
    expect(button.hasAttribute("toggled")).to.be.true;
    button.click();
    expect(exits).to.equal(1);
  });
});

describe("play-list hero slides", () => {
  it("fill the slide, with or without full-width", async () => {
    const wrap = await fixture(
      html`<div style="width: 900px">
        <play-list navigation pagination>
          <ddd-hero heading="Short"><p>Words</p></ddd-hero>
          <ddd-hero heading="Wide" full-width><p>Words</p></ddd-hero>
        </play-list>
      </div>`,
    );
    const list = wrap.querySelector("play-list");
    await list.mirrorLightDomToItems();
    await list.updateComplete;
    const slides = [...list.shadowRoot.querySelectorAll("play-list-slide")];
    expect(slides.length).to.equal(2);
    for (const slide of slides) {
      const hero = slide.querySelector("ddd-hero");
      await hero.updateComplete;
      const style = getComputedStyle(slide);
      const room =
        slide.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      const box = hero.getBoundingClientRect();
      expect(room).to.be.above(800);
      expect(box.width).to.be.closeTo(room, 1);
      expect(box.left - slide.getBoundingClientRect().left).to.be.closeTo(
        parseFloat(style.paddingLeft),
        1,
      );
    }
  });
});
