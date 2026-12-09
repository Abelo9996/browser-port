const {chromium}=require("playwright");
const assert=require("node:assert/strict"),fs=require("node:fs"),crypto=require("node:crypto");
(async()=>{
 const b=await chromium.launch({channel:"chrome"});
 try{
  const page=await b.newPage({viewport:{width:320,height:760}});
  const raw=await page.request.get("https://raw.githubusercontent.com/Abelo9996/browser-port/07e00d89bd0545c95f2a3ac2d69c485034a8d897/sdl-tetris/index.html");assert.equal(raw.status(),200);const html=await raw.body();assert.equal(crypto.createHash("sha256").update(html).digest("hex"),"0549c60fb3d04cca5270846e698d9a8e954f79d63e4206d6358c94d9d3de8a20");
  const url="https://abelo9996.github.io/browser-port/sdl-tetris/";
  await page.route(url,r=>r.fulfill({body:html,contentType:"text/html"}));await page.goto(url);await page.waitForFunction(()=>window.__bp?.frames>12);
  await page.locator("canvas").focus();await page.keyboard.press("Tab");assert.equal(await page.evaluate(()=>document.activeElement.id),"bp-fullscreen");
  await page.keyboard.press("Enter");await page.waitForFunction(()=>document.fullscreenElement?.id==="canvas");await page.evaluate(()=>document.exitFullscreen());await page.waitForFunction(()=>document.activeElement.id==="canvas");
  fs.writeFileSync("evidence/result.json",JSON.stringify({head:"07e00d89bd0545c95f2a3ac2d69c485034a8d897",sha256:"0549c60fb3d04cca5270846e698d9a8e954f79d63e4206d6358c94d9d3de8a20",tab:"bp-fullscreen",entered:"canvas",exitFocus:"canvas"}));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
