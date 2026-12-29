// ROUND 200: on the TV no text lies on another text, whatever the screen, the text size, the language or the product names (demo200.js =
// the owner's photo of 25/12/2026). TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:12:00 node r200test.js ../../index.html
const { openOms } = require('./harness.js'); const demo = require('./demo200.js'); const { chromium } = require('playwright');
let pass = 0, fail = 0; const ok = (n, c, x)=>{ c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' :: ' + JSON.stringify(x))); };
// the painted boxes of the words (Range), not of the elements
const CLASSIC = `(()=>{ const out = new Set(), vis = e=>{ const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, tx = e=>e.innerText.replace(/\\s+/g, ' ').slice(0, 60);
  const rects = e=>{ const g = document.createRange(); g.selectNodeContents(e); return [...g.getClientRects()].filter(r=>r.width > 1 && r.height > 1); };
  const hit = (a, b)=>Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.height, b.height) * .3;
  const pair = (row, k)=>{ k = k.filter(vis); for(let i = 0; i < k.length; i++) for(let j = i + 1; j < k.length; j++) if(rects(k[i]).some(a=>rects(k[j]).some(b=>hit(a, b)))) out.add('OVER ' + tx(row)); };
  document.querySelectorAll('.tv .tv-rg:not(.tv-clone) .tv-tile .tv-si, .tv .tv-rg:not(.tv-clone) .tv-tile .tv-th').forEach(r=>pair(r, [...r.children]));
  document.querySelectorAll('.tv .tv-or').forEach(r=>pair(r, [...r.children]));
  document.querySelectorAll('.tv .tv-pbox .tv-row').forEach(r=>pair(r, [...r.querySelectorAll('.tv-rn > *, .tv-q')]));
  document.querySelectorAll('.tv .tv-rg:not(.tv-clone) .tv-tile .tv-sl').forEach(e=>{ const R = e.closest('.tv-s3').getBoundingClientRect(); if(rects(e).some(r=>r.right > R.right + 1 || r.left < R.left - 1 || r.bottom > R.bottom + 1)) out.add('CUT ' + tx(e)); });
  document.querySelectorAll('.tv .tv-pbox .tv-row').forEach(e=>{ const R = e.getBoundingClientRect(); if(rects(e).some(r=>r.right > R.right + 1.5 || r.left < R.left - 1.5)) out.add('CUT plan ' + tx(e)); });
  document.querySelectorAll('.tv [data-tv-roll]').forEach(v=>v.querySelectorAll('.tv-rg:not(.tv-clone) .tv-tile').forEach(c=>{ if(c.scrollWidth > v.clientWidth + 2) out.add('WIDE ' + tx(c)); })); /* ROUND 208: one gliding list, no card to fit */
  document.querySelectorAll('.tv .tv-day, .tv .tv-pend .tv-made-l').forEach(e=>{ if(e.scrollWidth > e.clientWidth + 1) out.add('CUT title ' + tx(e)); }); /* ROUND 206 */
  const g = [...document.querySelectorAll('.tv .tv-rg:not(.tv-clone) .tv-tile')].find(x=>/Gee Emm/.test(x.innerText)), nm = g && g.querySelector('.tv-th b'), hs = document.querySelector('.tv-days .d-n'), ln = [...document.querySelectorAll('.tv-or')].find(x=>/Gee Emm/.test(x.innerText)), G = [...document.querySelectorAll('.tv .tv-rg:not(.tv-clone) .tv-tile')].filter(x=>/Gee Emm/.test(x.innerText));
  return { bad:[...out], n:G.reduce((a, c)=>a + c.querySelectorAll('.tv-si').length, 0), px:g ? parseFloat(getComputedStyle(g.querySelector('.tv-si')).fontSize) : 0, name:!!ln && ln.firstElementChild.scrollWidth <= ln.firstElementChild.clientWidth + 1 && ln.firstElementChild.scrollHeight <= ln.firstElementChild.clientHeight + 2,
    empty:hs.querySelector('i').textContent === '0' ? 1 : 9, cars:document.querySelectorAll('[data-tv-roll]').length }; })()`;
const PAGES = `(async()=>{ const out = new Set(); let n = 0; const vis = e=>{ const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  for(const p of [...document.querySelectorAll('.tn-pg')]){ tnShow(p.dataset.k, false); await new Promise(r=>setTimeout(r, 60));
    p.querySelectorAll('.tn-it, .zb-i, .tn-tr').forEach(r=>{ if(!vis(r)) return; n++; const k = [...r.children].filter(vis).map(e=>e.getBoundingClientRect()); for(let i = 0; i < k.length; i++) for(let j = i + 1; j < k.length; j++) if(Math.min(k[i].right, k[j].right) - Math.max(k[i].left, k[j].left) > 1.5) out.add('OVER ' + r.innerText.replace(/\\s+/g, ' ').slice(0, 60)); }); }
  return { bad:[...out], n }; })()`;
(async()=>{
  const file = process.argv[2], b = await chromium.launch({ args:['--allow-file-access-from-files'] });
  const open = async(W, H, big, pf)=>{ const o = await openOms(file, { viewport:{ width:W, height:H }, browser:b }); await o.ev(demo(big)); await o.ev(`saveMachineSettings({ tvPrefs:{ tv1:Object.assign({ look:'classic', theme:'light', size:'n', lang:'en', at:1 }, ${JSON.stringify(pf || {})}) } })`); await o.login('tv1'); await o.page.waitForTimeout(1800); await o.ev('window.tvBindCarousels && !document.querySelector(".tn") && tvBindCarousels()'); return o; };
  const jobs = [];
  const minPx = { '1366x768':15.5, '1280x1024':17, '1024x768':14, '1920x1080':21, '1280x720':14.5, '768x1366':18 };
  [[1366, 768], [1280, 1024], [1024, 768], [1920, 1080], [1280, 720], [768, 1366]].forEach(([W, H])=>[false, true].forEach(big=>jobs.push(async()=>{
    const o = await open(W, H, big), r = await o.ev(CLASSIC), nm = `${W}x${H}${big ? ' long order' : ''}`;
    ok(`${nm}: no text on another, nothing cut, card fits`, r.bad.length === 0 && r.n >= (big ? 14 : 7), r);
    ok(`${nm}: full party name`, r.name, r);
    if(!big) ok(`${nm}: letters stay large (${r.px.toFixed(1)} px)`, r.px >= minPx[`${W}x${H}`], r.px);
    ok(`${nm}: an empty Tomorrow takes only its title`, r.empty > 0 && r.empty < 1.25, r.empty);
    ok(`${nm}: no errors`, o.errs.length === 0, o.errs); await o.ctx.close(); })));
  ['l', 'xl'].forEach(size=>[[1366, 768], [1280, 1024], [768, 1366]].forEach(([W, H])=>jobs.push(async()=>{ const o = await open(W, H, true, { size }), r = await o.ev(CLASSIC); ok(`${W}x${H} text size ${size}: fits, no overlap`, r.bad.length === 0, r); await o.ctx.close(); })));
  ['hi', 'ur'].forEach(lang=>[[1366, 768], [1280, 1024], [768, 1366]].forEach(([W, H])=>jobs.push(async()=>{ const o = await open(W, H, true, { lang }), r = await o.ev(CLASSIC); ok(`${W}x${H} ${lang}: fits, no overlap`, r.bad.length === 0 && await o.ev('S.language') === lang, r); await o.ctx.close(); })));
  ['rangoli', 'zaitoon'].forEach(look=>[[1366, 768], [1280, 1024], [768, 1366]].forEach(([W, H])=>jobs.push(async()=>{ const o = await open(W, H, true, { look, size:'l' }), r = await o.ev(PAGES); ok(`${look} ${W}x${H}: no overlap in ${r.n} rows`, r.bad.length === 0 && r.n > 10, r); await o.ctx.close(); })));
  await Promise.all([0, 1, 2, 3].map(async()=>{ while(jobs.length) await jobs.shift()(); }));
  await b.close(); console.log(`RESULT r200: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error('FAIL crash', e); process.exit(1); });
