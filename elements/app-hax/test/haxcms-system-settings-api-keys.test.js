import { expect } from "@open-wc/testing";
import "../lib/v2/admin/haxcms-system-settings.js";

// a media source that is a plugin keeps its key in the plugin's settings, and
// the backend leaves it out of the saved keys (haxtheweb/issues#3567)
describe("haxcms-system-settings API keys", () => {
  let el;
  let saved;
  let answer;
  const shown = () => el._integrationFields().map((f) => f.storageKey);

  beforeEach(() => {
    el = document.createElement("haxcms-system-settings");
    saved = null;
    el._callAppEndpoint = async () => ({ status: 200, data: answer });
    el._callAppEndpointWithData = async (keys, data) => {
      saved = data.apiKeys;
      return { status: 200, data: { ...answer, ...data.apiKeys } };
    };
  });

  it("shows every provider a backend answers with", async () => {
    answer = {
      youtube: "y",
      giphy: "",
      vimeo: "",
      unsplash: "",
      flickr: "",
      anthropic: "",
    };
    await el._loadApiKeysData();
    expect(shown()).to.deep.equal(Object.keys(answer));
    expect(el._integrationFieldValue("youtubeApiKey")).to.equal("y");
  });

  it("leaves out the providers a plugin holds, and does not send them", async () => {
    answer = { anthropic: "a" };
    await el._loadApiKeysData();
    expect(shown()).to.deep.equal(["anthropic"]);
    expect(el._integrationFieldValue("anthropicApiKey")).to.equal("a");
    await el._saveApiKeysData(
      el._buildIntegrationsSavePayload({ anthropicApiKey: "b" }),
    );
    expect(saved).to.deep.equal({ anthropic: "b" });
    expect(shown()).to.deep.equal(["anthropic"]);
  });
});
