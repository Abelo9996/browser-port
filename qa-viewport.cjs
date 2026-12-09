const {chromium} = require("playwright");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const {quantum,nerf} = JSON.parse(fs.readFileSync("qa-roster.json"));
(async()=>{
 const browser=await chromium.launch({channel:"chrome"});
 const output={quantum:[],nerf:[]};
 async function select(p,selector){
   for(let i=0;i<60;i++){
     if(await p.locator(selector).evaluate(e=>e===document.activeElement))return;
     await p.keyboard.press("Tab");
   }
   throw Error("Could not reach "+selector);
 }
 try{
 for(const width of [320,1100]){
  const page=await browser.newPage({viewport:{width,height:760}});
  const url="https://abelo9996.github.io/quantum-anything/";
  for(const name of Object.keys(quantum.hashes)){
   const res=await page.request.get("https://raw.githubusercontent.com/Abelo9996/quantum-anything/"+quantum.head+"/docs/"+name);assert(res.ok());
   const bytes=await res.body();assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"),quantum.hashes[name]);
   const type={"index.html":"text/html","trace.css":"text/css","trace.js":"application/javascript"}[name];
   await page.route(name==="index.html"?url:url+name,r=>r.fulfill({contentType:type,body:bytes}));
  }
  await page.goto(url);await page.waitForSelector("#verdict");
  for(const [mode,word] of [["before","NOT AGILE"],["after","AGILE"]]){
   await select(page,"#"+mode+"-link");await page.keyboard.press("Enter");await page.waitForFunction(w=>document.querySelector("#verdict").textContent===w,word);
   const row=await page.evaluate(()=>({text:document.querySelector('[role="status"]').innerText,top:document.querySelector("#verdict").getBoundingClientRect().top,bottom:document.querySelector("#verdict").getBoundingClientRect().bottom,firstProfile:document.querySelector("#traces h3").getBoundingClientRect().top,href:document.querySelector("#transcript").href,width:document.documentElement.scrollWidth}));
   assert(row.top>=0&&row.bottom<=760&&row.bottom<row.firstProfile&&row.width===width);assert(row.href.endsWith("demo-"+mode+".txt"));assert((await (await page.request.get(row.href)).text()).includes(word));
   output.quantum.push({width,mode,...row});await page.screenshot({path:"evidence/vault-"+width+"-"+mode+".png"});
  }await page.close();
 }
 for(const [language,name] of [["en","README.md"],["zh","README.zh-CN.md"]]){
  const page=await browser.newPage({viewport:{width:320,height:760}});await page.goto("https://github.com/Abelo9996/nerf-watch/blob/"+nerf.main+"/"+name,{waitUntil:"domcontentloaded"});
  const summary=page.locator("article summary").filter({hasText:language==="en"?"three findings":"三项检测"}).first();
  await summary.focus();await page.keyboard.press("Enter");const text=await summary.evaluate(e=>e.parentNode.innerText);
  for(const value of ["1,280","9.4%","3,037","97.8%","80.2%"])assert(text.includes(value));
  output.nerf.push({language,text,width:await page.locator("article").first().evaluate(e=>[e.clientWidth,e.scrollWidth])});await page.close();
 }
 }finally{fs.mkdirSync("evidence",{recursive:true});fs.writeFileSync("evidence/results.json",JSON.stringify(output,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
