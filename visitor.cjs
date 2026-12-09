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
  await visit("rerun-bench",async page=>{
    const url="https://github.com/Abelo9996/rerun-bench/blob/main/docs/mine-2026-10-23/README.md";
    const links=[];
    for(const name of ["cachetools","inflection","furl","slugify"]){
      await page.goto(url,{waitUntil:"domcontentloaded"});const link=page.locator('article a[href$="/'+name+'/runs.jsonl"]').filter({hasText:"100%"}).first();
      await link.focus();await page.keyboard.press("Enter");await page.waitForURL("**/"+name+"/runs.jsonl",{waitUntil:"commit"});links.push(page.url());
    }
    await page.goto(url,{waitUntil:"domcontentloaded"});const patch=page.getByText("first passing diff",{exact:true}).first();await patch.focus();await page.keyboard.press("Enter");await page.waitForURL("**/run000.diff",{waitUntil:"commit"});return {links,patch:page.url()};
  });
  await visit("skill-trial",async page=>{
    const url="https://abelo9996.github.io/skill-trial/studies/#brand-slide";await page.goto(url);
    const el=page.locator("#brand-slide summary");await el.focus();await page.keyboard.press("Enter");await page.waitForSelector("#brand-slide[open]");const cells=await page.locator("#brand-slide tbody").innerText();const files=await page.locator('#brand-slide a[href$=".pptx"]').evaluateAll(a=>a.map(x=>x.href));for(const file of files)assert.ok((await page.request.get(file)).ok());
    await el.scrollIntoViewIfNeeded();await page.screenshot({path:out+"slide-comparison.png"});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
    const report=page.getByRole('link',{name:'Explore the six attempts'});await report.focus();await page.keyboard.press("Enter");await page.waitForSelector(".task");return {files,cells,title:await page.locator("#title").innerText(),coverage:await page.locator("#coverage").innerText()};
  });
  await visit("EasyVoiceClone",async page=>{
    const voices=["Studio sample","Narration sample","Practice sample"].map((name,i)=>({id:String(i+1),name,language:"en",created_at:"2026-12-09"}));let deletes=0;
    await page.route("**/*",async route=>{const req=route.request();if(req.url().includes("/api/voices")){if(req.method()==="DELETE")deletes++;return route.fulfill({json:{voices},headers:{"access-control-allow-origin":"*"}})}if(!req.url().startsWith("http://127.0.0.1:4173/"))return route.abort();return route.continue()});
    await page.setViewportSize({width:1040,height:830});await page.goto("http://127.0.0.1:4173/");const manage=page.getByRole("button",{name:/Manage Voices/});await manage.focus();await page.keyboard.press("Enter");
    const del=page.getByRole("button",{name:"Delete Studio sample"});await del.waitFor();
    const list=page.getByRole("heading",{name:"Your Voices (3)"}).locator("..");
    await list.screenshot({path:out+"manager-list.png"});
    await page.screenshot({path:out+"manager-desktop.png"});await page.setViewportSize({width:320,height:760});
    for(let i=0;i<35 && !await del.evaluate(e=>e===document.activeElement);i++)await page.keyboard.press("Tab");
    assert.ok(await del.evaluate(e=>e===document.activeElement));page.once("dialog",d=>d.dismiss());await page.keyboard.press("Enter");await page.waitForTimeout(240);const focused=await del.evaluate(e=>document.activeElement===e);const names=await page.locator("h3").allTextContents();
    const width=await page.evaluate(()=>document.documentElement.scrollWidth);await page.screenshot({path:out+"manager-mobile.png"});assert.equal(deletes,0);assert.ok(focused);assert.equal(width,320);assert.ok(names.includes("Studio sample"));const tabs=await page.locator("nav button").evaluateAll(items=>items.map(i=>({label:i.innerText,left:i.getBoundingClientRect().left,right:i.getBoundingClientRect().right})));assert.equal(tabs.length,5);assert.ok(tabs.every(t=>t.left>=0 && t.right<=320));return {focused,width,names,deletes,tabs};
  });
  await browser.close();if(Object.values(observations).some(o=>o.error))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
