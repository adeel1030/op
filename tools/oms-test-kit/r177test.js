// Round 177: TV "Balanced" motion (tvPrefs.anim 'bal', html.tv-bal): cards still slide and the Made-today line still runs, but no endless
// pulses / glows, no grid background, no corner lines; the plan boxes glide one row at a time. Auto picks it on a browser without hardware graphics.
// Run: TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:00:00 node r177test.js ../../index.html [SHOTPREFIX]
const { openOms } = require('./harness.js'); const path = require('path');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
const FILE = path.resolve(process.argv[2]), SHOT = process.argv[3]; const sleep = ms=>new Promise(r=>setTimeout(r, ms));
const TVSEED = `(()=>{ const n=Date.now(), today=localDateKey(n), nx=ppNextWorkingDay(today);
  __seed('users','tv1',{ id:'tv1', username:'tv1', name:'Factory TV', role:'factory_tv', tvScreen:true });
  const its = ['Olife__1L','Olife__500ml','Castor Oil__100ml','Castor Oil__200ml','Almond Oil__50ml','Mustard Oil__1L'];
  for(let i=0;i<9;i++) __seed('orders','o'+i,{ id:'o'+i, orderNumber:'N'+i, customerName:'Party '+i, customerCity:'Agra', status:'processing', stockDeducted:true, createdAt:n-864e5, dispatchOn:i<5?today:nx, items:its.slice(0,3).map(k=>({ key:k, name:k.split('__')[0], size:k.split('__')[1], qty:24 })) });
  for(let i=0;i<8;i++) __seed('activityLog','mk'+i,{ id:'mk'+i, kind:i%2?'packaging':'filling', key:its[i%6], itemLabel:its[i%6].replace('__',' '), qty:24+i, at:n-(i+1)*600e3 });
  __seed('stock','current',{ readyStock:{ 'Olife__1L':-400, 'Olife__500ml':-300, 'Castor Oil__100ml':-500, 'Castor Oil__200ml':-200, 'Almond Oil__50ml':-300, 'Mustard Oil__1L':-100 }, filledStock:{}, rawMaterial:{ 'Olive Oil':900000, 'Castor Oil':400000, 'Almond Oil':90000, 'Mustard Oil':90000 }, lowStock:{raw:{},filled:{},ready:{}}, watchStock:{raw:{},filled:{},ready:{}} }); })()`;
const setPrefs = p=>`(()=>{ const c = Object.assign({}, __db.get('attendanceSettings') && __db.get('attendanceSettings').get('current')); c.tvPrefs = { tv1: ${JSON.stringify(p)} }; __seed('attendanceSettings','current', c); })()`;
const LOOK = `(()=>{ const h = document.documentElement, a = s=>{ const e = document.querySelector(s); return e ? getComputedStyle(e).animationName : 'none'; };
  const tv = document.querySelector('.tv'), k = document.querySelector('.tv .tv-kpi'), m = document.querySelector('.tv-made-track');
  return { bal: h.classList.contains('tv-bal'), lite: h.classList.contains('tv-lite'), bg: tv ? getComputedStyle(tv).backgroundImage : '', corner: k ? getComputedStyle(k, '::after').display : '',
    live: a('.tv-live'), liveRing: (()=>{ const e = document.querySelector('.tv-live'); return e ? getComputedStyle(e, '::after').animationName : 'none'; })(),
    made: m && m.getAnimations ? m.getAnimations().filter(x=>x.playState === 'running').length : 0 }; })()`;
(async()=>{
  const o = await openOms(FILE, { dpr: SHOT ? 1 : 1, viewport:{ width:1280, height:720 } }); const ev = o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:0, planShiftStart:0, planShiftEnd:24, planBreakMin:0 }))`);
  ok('build is preview202 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 202 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview202 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview202'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  await ev(TVSEED); await ev(setPrefs({ anim:'full' })); await o.login('tv1'); await sleep(1500);
  let L = await ev(LOOK);
  ok('Smooth: no tv-bal, grid background, corner lines, pulsing dot', !L.bal && !L.lite && /gradient/.test(L.bg) && (L.corner !== 'none' || !!(await ev(`document.querySelector('.tv.tv-g')`)) /* ROUND 192: glass has no corner lines */) && L.liveRing !== 'none' && L.made > 0, L);
  if(SHOT) await o.page.screenshot({ path: SHOT + '_smooth.png' });
  await ev(setPrefs({ anim:'bal' })); await sleep(800); await ev(`lastRenderedHtml = null; render()`); await sleep(400);
  L = await ev(LOOK);
  ok('Balanced: html.tv-bal on, tv-lite off', L.bal && !L.lite, L);
  ok('Balanced: plain background, no corner lines', L.bg === 'none' && L.corner === 'none', L);
  ok('Balanced: no endless pulse on the live dot', L.live === 'none' && L.liveRing === 'none', L);
  ok('Balanced: the Made-today line still runs', L.made > 0, L);
  const tr = await ev(`(()=>{ const v = document.querySelector('[data-tv-car].moving'); if(!v) return 'nomove'; tvCarApply(v, true); return v.firstElementChild.style.transition; })()`);
  ok('Balanced: order cards still slide', tr === 'nomove' || /transform/.test(tr), tr);
  if(SHOT) await o.page.screenshot({ path: SHOT + '_bal.png' });
  // plan box: one row at a time, gliding (smooth scroll), no 1-pixel creep
  await ev(`(()=>{ const box0 = document.querySelector('.tv-pfill [data-tv-scroll]'); if(!box0) return; const box = box0.cloneNode(true); box0.replaceWith(box); /* a fresh box: its first wait starts now */ box.style.height = '120px'; box.style.flex = '0 0 120px'; for(let i=0;i<8;i++){ const r = document.createElement('div'); r.className = 'tv-row'; r.style.height = '40px'; r.textContent = 'row ' + i; box.appendChild(r); } [...document.querySelectorAll('[data-tv-scroll]')].forEach(e=>{ e.scrollTop = 0; }); window.__scr = []; const b = document.querySelector('.tv-pfill [data-tv-scroll]'); b.addEventListener('scroll', ()=>window.__scr.push(b.scrollTop)); })()`); await sleep(60); await ev(`window.__scr.length = 0`); // the event of our own scrollTop = 0
  await sleep(2900); const early = await ev(`window.__scr.length`);
  await sleep(3200);
  const S1 = await ev(`(()=>{ const b = document.querySelector('.tv-pfill [data-tv-scroll]'); const k = b.children; return { top: b.scrollTop, row: k[1] ? k[1].offsetTop - k[0].offsetTop : 0, max: b.scrollHeight - b.clientHeight, steps: window.__scr.slice() }; })()`);
  ok('Balanced: plan box waits, then moves one row', early === 0 && S1.top > 2 && S1.top <= Math.min(S1.row, S1.max) + 1, { early, S1 });
  ok('Balanced: the row step glides (several scroll positions on the way)', new Set(S1.steps).size >= 3, S1.steps.length);
  // Light still light
  await ev(setPrefs({ anim:'lite' })); await sleep(800); await ev(`lastRenderedHtml = null; render()`); await sleep(300);
  L = await ev(LOOK); ok('Light: tv-lite on, tv-bal off, line still', L.lite && !L.bal && L.made === 0, L);
  // Auto: decided by the device
  await ev(setPrefs({ anim:'auto' })); await sleep(800);
  const A = await ev(`(()=>{ const r = {}; _tvSoftGpu = true; r.soft = tvAnimMode(); document.documentElement.classList.add('no-fgap'); r.oldSoft = tvAnimMode(); document.documentElement.classList.remove('no-fgap');
    _tvSoftGpu = false; r.gpu = tvAnimMode(); _tvSoftGpu = null; r.real = tvAnimMode(); lastRenderedHtml = null; render(); r.cls = document.documentElement.classList.contains('tv-bal'); return r; })()`);
  ok('Auto: no hardware graphics -> Balanced', A.soft === 'bal', A);
  ok('Auto: an old browser stays Light even without graphics', A.oldSoft === 'lite', A);
  ok('Auto: with hardware graphics -> Smooth (or Light on a 2 GB device)', A.gpu === 'full' || A.gpu === 'lite', A);
  ok('Auto: the real check gives an answer and the class follows it', ['full','bal','lite'].indexOf(A.real) >= 0 && A.cls === (A.real === 'bal'), A);
  ok('TV: no page errors', o.errs.length === 0, o.errs);
  await o.b.close();
  // admin: the Animations row has Balanced
  const a = await openOms(FILE, { viewport:{ width:390, height:844 } }); await a.ev(`__seed('users','tv1',{ id:'tv1', username:'tv1', name:'Factory TV', role:'factory_tv', tvScreen:true })`);
  await a.login('a1'); await sleep(500); await a.ev(`openTvPrefs('tv1')`); await sleep(300);
  const row = await a.ev(`(()=>{ const g = document.querySelector('.tvp-seg[data-tvp="anim"]'); return g ? [...g.querySelectorAll('button')].map(b=>b.dataset.v + ':' + b.textContent.trim()) : null; })()`);
  ok('TV settings: Auto / Smooth / Balanced / Light', row && row.join(',') === 'auto:Auto,full:Smooth,bal:Balanced,lite:Light', row);
  if(SHOT){ await a.ev(`document.querySelector('.tvp-seg[data-tvp="anim"]').scrollIntoView({ block:'center' })`); await sleep(200); await a.page.screenshot({ path: SHOT + '_settings.png' }); }
  await a.ev(`document.querySelector('.tvp-seg[data-tvp="anim"] button[data-v="bal"]').click(); document.getElementById('tvpSave').click()`); await sleep(600);
  ok('admin saves Balanced', await a.ev(`(S.attendanceSettings.tvPrefs.tv1 || {}).anim === 'bal'`));
  await a.ev(`openTvPrefs('tv1')`); await sleep(300);
  ok('reopened: Balanced is selected', await a.ev(`document.querySelector('.tvp-seg[data-tvp="anim"] .btn-primary').dataset.v === 'bal'`));
  const tl = await a.ev(`(()=>{ const o={}; ['hi','ur'].forEach(l=>{ S.language=l; o[l]=['Balanced','Auto: light on an old TV, balanced on a PC without a graphics card, smooth on a good one.'].filter(k=>t(k)===k); }); S.language='en'; return o; })()`);
  ok('Hindi + Urdu for the new text', !tl.hi.length && !tl.ur.length, tl);
  ok('admin: no page errors', a.errs.length === 0, a.errs);
  console.log(`RESULT ${fail ? 'FAIL' : 'PASS'} ${pass}/${pass+fail}`); await a.b.close(); process.exit(fail ? 1 : 0);
})();
