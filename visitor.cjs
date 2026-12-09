const {chromium}=require("playwright");
const fs=require("node:fs"),assert=require("node:assert/strict");
const observations={};const out="evidence/";
const save=()=>fs.writeFileSync(out+"adoption.json",JSON.stringify(observations,null,2));
(async()=>{
  const browser=await chromium.launch({channel:"chrome"});
  async function visit(name,fn){
    const page=await browser.newPage({viewport:{width:320,height:760}});
    try{observations[name]=await fn(page)}catch(e){observations[name]={error:String(e)}}finally{save();await page.close()}
  }

  await visit("browser-port",async page=>{
    const url="https://abelo9996.github.io/browser-port/sdl-tetris/";
    await page.goto(url);await page.waitForFunction(()=>window.__bp?.started && window.__bp.frames > 12);
    const board=page.locator("canvas");await board.focus();await page.keyboard.press("Space");
    const path=[];const button=page.locator("#bp-fullscreen");
    for(let i=0;i<5;i++){await page.keyboard.press("Tab");path.push(await page.evaluate(()=>document.activeElement.id || document.activeElement.tagName));if(path.at(-1)==="bp-fullscreen")break;}
    const tabReached=path.includes("bp-fullscreen");if(!tabReached)await button.focus();
    await page.keyboard.press("Enter");const entered=await page.evaluate(()=>!!document.fullscreenElement);
    if(entered)await page.evaluate(()=>document.exitFullscreen());return {url,path,tabReached,entered,after:await page.evaluate(()=>document.activeElement.id)};

  });
  await visit("snap-back",async page=>{
    await page.goto("https://github.com/Abelo9996/snap-back/blob/adec81a45d43c3297310ef631047519c073884fb/README.md");const a=page.locator("article");
    assert.ok((await a.innerText()).includes("1 file to restore, 0 files to delete"));const section=a.getByRole("heading",{name:"Restore one file"});await section.scrollIntoViewIfNeeded();
    await page.screenshot({path:out+"restore.png"});return {url:page.url(),heading:await section.innerText(),overflow:await a.evaluate(e=>e.scrollWidth-e.clientWidth)};
  });
  await visit("eval-builder",async page=>{
    await page.goto("https://github.com/Abelo9996/eval-builder/blob/4fe7993d6b60dd81fe810333b485f10b7c9566a6/examples/sample-labeling/README.md");const key=page.getByText("Always predicting fail matches",{exact:false}).first();await key.scrollIntoViewIfNeeded();
    const link=key.getByRole("link",{name:"recorded labels"});await link.focus();await page.screenshot({path:out+"judge-results.png"});const width=await key.evaluate(e=>({content:e.scrollWidth,visible:e.clientWidth}));await page.keyboard.press("Enter");await page.waitForURL("**/labels.jsonl");return {url:page.url(),width};
  });
  for(const [name,id,raw] of [["cuda-anything","#rbf-m4","demo-apple-m4.txt"],["quantum-anything","#after","demo-after.txt"]]){
    await visit(name,async page=>{await page.goto("https://abelo9996.github.io/"+name+"/"+id);
      const link=page.locator(name==="cuda-anything"?"#raw":"#transcript");await page.waitForFunction(([sel,end])=>document.querySelector(sel)?.href.endsWith(end),[name==="cuda-anything"?"#raw":"#transcript",raw]);await link.focus();const width=await page.evaluate(()=>document.documentElement.scrollWidth);await page.keyboard.press("Enter");await page.waitForURL("**/"+raw);return {url:page.url(),width};});
  }
  await visit("EasyVoiceClone",async page=>{
    const voices=["Studio sample","NarrationSampleWithAnUnbrokenSyntheticNameThatExceedsTheViewportWidth01234567890123456789012345678901234567890123456789","Practice sample"].map((name,i)=>({id:String(i+1),name,language:"en",created_at:"2026-12-09"}));let deletes=0;
    await page.route("**/*",async route=>{const req=route.request();if(req.url().includes("/api/voices")){if(req.method()==="DELETE")deletes++;return route.fulfill({json:{voices},headers:{"access-control-allow-origin":"*"}})}if(!req.url().startsWith("http://127.0.0.1:4173/"))return route.abort();return route.continue()});
    await page.setViewportSize({width:1040,height:830});await page.goto("http://127.0.0.1:4173/");const manage=page.getByRole("button",{name:/Manage Voices/});await manage.focus();await page.keyboard.press("Enter");
    const del=page.getByRole("button",{name:"Delete "+voices[1].name});await del.waitFor();await page.screenshot({path:out+"manager-desktop.png"});await page.setViewportSize({width:320,height:760});
    for(let i=0;i<35 && !await del.evaluate(e=>e===document.activeElement);i++)await page.keyboard.press("Tab");
    assert.ok(await del.evaluate(e=>e===document.activeElement));page.once("dialog",d=>d.dismiss());await page.keyboard.press("Enter");await page.waitForTimeout(240);const focused=await del.evaluate(e=>document.activeElement===e);const names=await page.locator("h3").allTextContents();
    const width=await page.evaluate(()=>document.documentElement.scrollWidth);await page.screenshot({path:out+"manager-mobile.png"});assert.equal(width,320);assert.ok(focused);assert.equal(deletes,0);assert.ok(names.includes("Studio sample"));return {focused,width,names,deletes};
  });
  await visit("skill-trial",async page=>{
    const url="https://abelo9996.github.io/skill-trial/studies/#pdf-columns";await page.goto(url);
    const row=page.locator("#pdf-columns");await row.waitFor();const table=await row.locator("table").innerText();const go=row.getByRole("link",{name:"Explore the six attempts"});await go.focus();await page.keyboard.press("Enter");await page.waitForSelector(".task");return {table,url:page.url(),coverage:await page.locator("#coverage").innerText(),width:await page.evaluate(()=>document.documentElement.scrollWidth)};
  });
  await browser.close();if(Object.values(observations).some(o=>o.error))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
