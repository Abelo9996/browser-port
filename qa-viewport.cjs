const {chromium}=require('playwright'),fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'chrome'}),p=await browser.newPage({viewport:{width:320,height:760}});
const url='https://abelo9996.github.io/browser-port/sdl-tetris/';
const res=await p.request.get("https://raw.githubusercontent.com/Abelo9996/browser-port/624de20d561ac928f94e19c3a8f2a007859fe885/sdl-tetris/index.html");assert(res.ok());const body=await res.body();
assert.equal(crypto.createHash('sha256').update(body).digest('hex'),"ea1a8b73c66fe46a5086f5a3c7a686dbacaf5145166de5299ff707d8ddc54f52");
await p.route(url,route=>route.fulfill({contentType:'text/html',body}));
await p.goto(url);await p.waitForFunction(()=>window.__bp?.frames>8);
await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');
const focus=await p.evaluate(()=>[document.activeElement.id,getComputedStyle(document.activeElement).outlineStyle]);assert.deepEqual(focus,['canvas','solid']);
assert.equal(await p.locator('canvas').getAttribute('aria-describedby'),'controls');const text=await p.locator('#controls').innerText();assert(text.includes('after game over'));
const box=await p.locator('#controls').boundingBox();assert(box.x>=0&&box.x+box.width<=320);
const size=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);assert.deepEqual(size,[320,320]);
await p.keyboard.press('ArrowLeft');await p.screenshot({path:'evidence/game.png'});
fs.writeFileSync('evidence/observations.json',JSON.stringify({head:"624de20d561ac928f94e19c3a8f2a007859fe885",url:"https://raw.githubusercontent.com/Abelo9996/browser-port/624de20d561ac928f94e19c3a8f2a007859fe885/sdl-tetris/index.html",bodyHash:"ea1a8b73c66fe46a5086f5a3c7a686dbacaf5145166de5299ff707d8ddc54f52",focus,text,box,size}));await browser.close();
})().catch(err=>{console.error(err);process.exit(1)});
