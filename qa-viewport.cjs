const {chromium}=require('playwright');
const fs=require('node:fs');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const names=JSON.parse(fs.readFileSync('qa-roster.json'));
const results={};
async function keyTo(page,selector) {
  for(let i=0;i<45;i++) {
    if(await page.evaluate(s=>document.activeElement?.matches(s),selector))return;
    await page.keyboard.press('Tab');
  }
  throw Error('No keyboard path to '+selector);
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 for(const name of names){
  const page=await browser.newPage({viewport:{width:320,height:760}});
  const row=results[name]={};
  try {
   const response=await page.goto('https://github.com/Abelo9996/'+name+'#readme',{waitUntil:'domcontentloaded',timeout:20000});
   const readme=page.locator('article.markdown-body').first();
   await readme.waitFor({timeout:6000});
   row.readme={code:response.status(),...await readme.evaluate(e=>({width:e.clientWidth,scrollWidth:e.scrollWidth,opening:e.innerText.trim().slice(0,420),images:[...e.querySelectorAll('img')].slice(0,6).map(i=>({alt:i.alt,width:i.clientWidth})),tables:[...e.querySelectorAll('table')].slice(0,4).map(t=>({width:t.clientWidth,scrollWidth:t.scrollWidth}))}))};
   const first=readme.locator('a[href]').evaluateAll(links=>{const a=links.find(a=>a.innerText.trim()&&a.offsetWidth>0);if(!a)return null;a.focus();return {text:a.innerText.trim(),focused:document.activeElement===a}});row.firstLink=await first;
   if(name==='LearnOS'){const link=readme.getByText('Download the bus-trip course',{exact:true});await link.scrollIntoViewIfNeeded();await link.focus();const [resp]=await Promise.all([page.waitForResponse(r=>r.url().includes('/typical-trip.learnos.json')),page.keyboard.press('Enter')]);row.download=JSON.parse(await resp.text()).course.title;}
  } catch(e){row.readmeError=e.message;}
  try {
   if(['quantum-anything','cuda-anything','skill-trial','browser-port'].includes(name)){
    const url='https://abelo9996.github.io/'+name+'/'+(name==='browser-port'?'sdl-tetris/':'');
    await page.goto(url,{waitUntil:'load',timeout:25000});
    if(name==='quantum-anything'){await keyTo(page,'#after-link');await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('#transcript').href.endsWith('demo-after.txt'));row.verdict=await page.locator('#verdict').innerText();row.source=await page.locator('#source').getAttribute('href');}
    if(name==='cuda-anything'){await keyTo(page,'a[href="#rbf-m4"]');await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('#raw').href.includes('apple-m4')&&document.querySelector('#panels').innerText.includes('First port call'));row.panels=await page.locator('#panels').innerText();row.source=await page.locator('#raw').getAttribute('href');}
    if(name==='skill-trial'){await keyTo(page,'[data-base="neutral"]');await page.keyboard.press('Enter');row.neutral=await page.locator('[data-base="neutral"]').getAttribute('aria-pressed');const b=await (await page.request.get(url+'studies/ffmpeg-metadata/trial.json')).body();await keyTo(page,'#open');const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.keyboard.press('Enter')]);await chooser.setFiles({name:'reader-trial.json',mimeType:'application/json',buffer:b});await page.waitForFunction(()=>document.querySelector('#title').textContent.includes('height'));row.imported=await page.locator('#title').innerText();row.coverage=await page.locator('#coverage').innerText();}
    if(name==='browser-port'){await page.waitForFunction(()=>window.__bp?.frames>8);const canvas=page.locator('canvas');await canvas.focus();const frame=async()=>crypto.createHash('sha256').update(await canvas.screenshot()).digest('hex');row.frames=[await frame()];await page.keyboard.press('Enter');await page.waitForTimeout(130);row.frames.push(await frame());await page.keyboard.press('ArrowLeft');await page.waitForTimeout(95);row.frames.push(await frame());for(let i=0;i<18;i++){await page.keyboard.press('Space',{delay:65});await page.waitForTimeout(90);}
    await canvas.screenshot({path:'evidence/stacked.png'});
    await page.keyboard.press('Enter',{delay:80});await page.waitForTimeout(220);await canvas.screenshot({path:'evidence/restarted.png'});
    row.focused=await canvas.evaluate(e=>e===document.activeElement);}
    row.layout=await page.evaluate(()=>({viewport:innerWidth,pageWidth:document.documentElement.scrollWidth}));await page.screenshot({path:'evidence/'+name+'.png'});
   }
  }catch(e){row.demoError=e.message;}
  await page.close();fs.writeFileSync('evidence/observations.json',JSON.stringify(results,null,2));
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exitCode=1;});
