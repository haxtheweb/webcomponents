import { chromium } from "playwright";
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><script>globalThis.process={env:{NODE_ENV:"production"}};</script>
<script src="/node_modules/@haxtheweb/deduping-fix/deduping-fix.js"></script>
<script type="module">import { store } from "/elements/app-hax/lib/v2/AppHaxStore.js"; store.appEl={playSound(){},reset(){}}; store.toast=()=>{};
await import("/elements/app-hax/lib/v2/app-hax-site-creation-modal.js"); globalThis.__r=true;</script></head><body><app-hax-site-creation-modal></app-hax-site-creation-modal></body></html>`;
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const ctx = await b.newContext();
await ctx.route((u) => !/^(localhost|127\.0\.0\.1)$/.test(u.hostname), (r) => r.abort());
await ctx.route("http://localhost:8870/__d.html", (r) => r.fulfill({ contentType: "text/html", body: html }));
const p = await ctx.newPage();
p.on("console", (m) => m.text().startsWith("VPATDBG") && console.log(m.text()));
await p.goto("http://localhost:8870/__d.html"); await p.waitForFunction(() => globalThis.__r);
const r = await p.evaluate(async () => {
  const m = document.querySelector("app-hax-site-creation-modal");
  m.choices=[{id:"school",label:"School name",type:"text",required:true}]; m.openModal(); await m.updateComplete;
  await new Promise(r=>setTimeout(r,300));
  console.log("VPATDBG createSite start");
  m.siteName="Valid name"; await m.createSite(); await new Promise(r=>setTimeout(r,300));
  const f=m.shadowRoot.querySelector("simple-fields-field");
  return {id:m._choiceErrorId, err:f.error, msg:f.errorMessage, ai:f.shadowRoot.querySelector("input")?.getAttribute("aria-invalid")};
});
console.log(JSON.stringify(r)); await b.close();
