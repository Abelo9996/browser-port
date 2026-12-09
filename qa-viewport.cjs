const {chromium}=require('playwright'),fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'chrome'}),p=await browser.newPage({viewport:{width:320,height:760}});
const url='https://abelo9996.github.io/browser-port/sdl-tetris/';
const res=await p.request.get("https://raw.githubusercontent.com/Abelo9996/browser-port/f491627aa9a12cdf02598a5902b6d6ac0a2d5627/sdl-tetris/index.html");assert(res.ok());const body=await res.body();
assert.equal(crypto.createHash('sha256').update(body).digest('hex'),"ef1dbb79b2663bb2e4d94fdd85176e1a1cd2ae7061aede308139d8b035ba6402");
await p.route(url,route=>route.fulfill({contentType:'text/html',body}));
await p.goto(url);await p.waitForFunction(()=>window.__bp?.frames>8);
await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');
const focus=await p.evaluate(()=>[document.activeElement.id,getComputedStyle(document.activeElement).outlineStyle]);assert.deepEqual(focus,['canvas','solid']);
assert.equal(await p.locator('canvas').getAttribute('aria-describedby'),'controls');const text=await p.locator('#controls').innerText();assert(text.includes('after game over'));
const box=await p.locator('#controls').boundingBox();assert(box.x>=0&&box.x+box.width<=320);
const size=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);assert.deepEqual(size,[320,320]);
await p.keyboard.press('ArrowLeft');await p.screenshot({path:'evidence/game.png'});
fs.writeFileSync('evidence/observations.json',JSON.stringify({head:"f491627aa9a12cdf02598a5902b6d6ac0a2d5627",url:"https://raw.githubusercontent.com/Abelo9996/browser-port/f491627aa9a12cdf02598a5902b6d6ac0a2d5627/sdl-tetris/index.html",bodyHash:"ef1dbb79b2663bb2e4d94fdd85176e1a1cd2ae7061aede308139d8b035ba6402",focus,text,box,size}));await browser.close();
})().catch(err=>{console.error(err);process.exitCode=1});
