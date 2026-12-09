const {chromium}=require("playwright");
const assert=require("node:assert/strict"),fs=require("node:fs");
const pins=JSON.parse(fs.readFileSync("pins.json"));
(async()=>{
  const browser=await chromium.launch({channel:"chrome"});
  const results={};
  try{
    for(const name of ["quantum-anything","cuda-anything"]){
      const page=await browser.newPage({viewport:{width:320,height:760}});
      const base="https://abelo9996.github.io/"+name+"/";
      const pin=pins[name];
      if(!pins.live){
        await page.route(base+"**",async route=>{
          const url=new URL(route.request().url());
          const path=url.pathname.slice(name.length+2)||"index.html";
          const res=await page.request.get("https://raw.githubusercontent.com/Abelo9996/"+name+"/"+pin+"/docs/"+path);
          assert.equal(res.status(),200);
          const type=path.endsWith(".html")?"text/html":path.endsWith(".css")?"text/css":path.endsWith(".js")?"application/javascript":res.headers()["content-type"];
          await route.fulfill({body:await res.body(),contentType:type});
        });
      }
      await page.goto(base+(name.startsWith("cuda")?"#rbf-m4":"#after"));
      if(name.startsWith("quantum")){
        const table=page.locator(".package-counts");
        const rows=await table.locator("tbody tr").allTextContents();
        const numbers=await table.locator("td").allTextContents();
        assert.deepEqual(numbers,["608","39","32","0","0","0"]);
        const first=table.locator("a").first();await first.focus();await page.keyboard.press("Tab");
        const second=table.locator("a").nth(1);assert.ok(await second.evaluate(el=>el===document.activeElement));
        const [response]=await Promise.all([page.waitForNavigation(),page.keyboard.press("Enter")]);assert.ok(response.ok());assert.ok(page.url().endsWith("/jws.json"));
        results[name]={rows,opened:page.url()};
      }else{
        await page.waitForFunction(()=>document.querySelector("#status").textContent==="");
        const text=await page.locator("#panels").innerText();assert.ok(text.includes("7.16 s") && text.includes("3.60 s"));
        const source=page.getByRole("link",{name:/Example code/});await source.focus();await page.keyboard.press("Tab");
        const card=page.getByRole("link",{name:/Make your first result card/});assert.ok(await card.evaluate(el=>el===document.activeElement));await page.keyboard.press("Enter");await page.waitForURL(url=>url.hash==="#make-your-first-result-card");
        assert.ok(await page.getByRole("heading",{name:"Make your first result card"}).count());
        results[name]={timings:text,opened:page.url()};
      }
      await page.goBack();await page.waitForLoadState("domcontentloaded");
      const width=await page.evaluate(()=>document.documentElement.scrollWidth);
      assert.equal(width,320);results[name].width=width;await page.close();
      fs.writeFileSync("evidence/visitor.json",JSON.stringify({pins,results},null,2));
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
