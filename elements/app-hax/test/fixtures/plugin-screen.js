/** A plugin's own screen, as one would ship it in frontend/dist. */
class TestPluginScreen extends HTMLElement {
  connectedCallback() {
    this.connectedWith = this.pluginHost;
    const heading = document.createElement("h4");
    heading.textContent = "Build a view";
    this.replaceChildren(heading);
  }
}
globalThis.customElements.define("test-plugin-screen", TestPluginScreen);
