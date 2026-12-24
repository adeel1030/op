// Round 162: factory TV -- time + 2 buttons at the top right on every browser; light motion (tv-lite) for a slow / old TV
// (admin: Auto / Smooth / Light); the big message is a card near the top, text once, screen behind clear.
const { openOms } = require('./harness.js'); const fs = require('fs'); const path = require('path');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
const FILE = path.resolve(process.argv[2]); const sleep = ms=>new Promise(r=>setTimeout(r, ms));
const TVSEED = `(()=>{ const n=Date.now(), today=localDateKey(n), nx=ppNextWorkingDay(today);
  __seed('users','tv1',{ id:'tv1', username:'tv1', name:'Factory TV', role:'factory_tv', tvScreen:true });
  const its = ['Olife__1L','Olife__500ml','Castor Oil__100ml','Castor Oil__200ml','Almond Oil__50ml','Mustard Oil__1L'];
  for(let i=0;i<5;i++) __seed('orders','o'+i,{ id:'o'+i, orderNumber:'N'+i, customerName:'Party '+i, customerCity:'Agra', status:'processing', stockDeducted:true, createdAt:n-864e5, dispatchOn:i<3?today:nx, items:its.slice(0,3).map(k=>({ key:k, name:k.split('__')[0], size:k.split('__')[1], qty:24 })) });
  for(let i=0;i<8;i++) __seed('activityLog','mk'+i,{ id:'mk'+i, kind:i%2?'packaging':'filling', key:its[i%6], itemLabel:its[i%6].replace('__',' '), qty:24+i, at:n-(i+1)*600e3 });
  __seed('stock','current',{ readyStock:{ 'Olife__1L':-400, 'Olife__500ml':-300, 'Castor Oil__100ml':-500, 'Castor Oil__200ml':-200, 'Almond Oil__50ml':-300, 'Mustard Oil__1L':-100 }, filledStock:{}, rawMaterial:{ 'Olive Oil':900000, 'Castor Oil':400000, 'Almond Oil':90000, 'Mustard Oil':90000 }, lowStock:{raw:{},filled:{},ready:{}}, watchStock:{raw:{},filled:{},ready:{}} }); })()`;
const setPrefs = p=>`(()=>{ const c = Object.assign({}, __db.get('attendanceSettings') && __db.get('attendanceSettings').get('current')); c.tvPrefs = { tv1: ${JSON.stringify(p)} }; __seed('attendanceSettings','current', c); })()`;
(async()=>{
  const o = await openOms(FILE, { viewport:{ width:1280, height:720 } }); const ev = o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:0, planShiftStart:0, planShiftEnd:24, planBreakMin:0 }))`);
  await ev(TVSEED); await ev(setPrefs({ anim:'full' })); await o.login('tv1'); await sleep(1500);
  const head = ()=>ev(`(()=>{ const t = document.querySelector('.tv-top').getBoundingClientRect(), w = document.querySelector('.tv-when').getBoundingClientRect(), b = [...document.querySelectorAll('.tv-top .tv-btn')].map(x=>x.getBoundingClientRect()); return { whenLeft: w.left / t.width, btnsRight: (b.length === 2 || (b.length === 3 && !!document.getElementById('tvLogo'))) /* ROUND 192: + the logo button */ && (l=>b.every(r=>r.right < l.left + 2) && l.right < w.left + 2)(document.querySelector('.tv-livel').getBoundingClientRect()) && t.right - w.right < 30 }; })()`); // ROUND 195: buttons, LIVE, then the clock + date at the far right
  let h = await head();
  ok('header: buttons, LIVE, then clock + date at the far right', h.whenLeft > 0.5 && h.btnsRight, h);
  await ev(`document.documentElement.classList.add('no-fgap')`); await sleep(100); h = await head();
  ok('header: still at the top right on an old browser (no flex gap)', h.whenLeft > 0.5 && h.btnsRight, h);
  ok('admin "Smooth" keeps full motion even on an old browser', await ev(`(lastRenderedHtml = null, render(), !document.documentElement.classList.contains('tv-lite'))`));
  await ev(`document.documentElement.classList.remove('no-fgap')`);
  // light motion
  await ev(setPrefs({ anim:'lite' })); await sleep(800); await ev(`lastRenderedHtml = null; render()`); await sleep(300);
  ok('admin "Light": html.tv-lite on', await ev(`document.documentElement.classList.contains('tv-lite')`));
  const L = await ev(`(()=>{ const a = s=>{ const e = document.querySelector(s); return e ? getComputedStyle(e).animationName : 'none'; }; const m = document.querySelector('.tv-made-track'); return { live: a('.tv-live'), made: m && m.getAnimations ? m.getAnimations().filter(x=>x.playState === 'running').length : 0 }; })()`);
  ok('light: no endless pulse, Made-today line does not slide', L.live === 'none' && L.made === 0, L);
  const vp = await ev(`(()=>{ const v = document.querySelector('[data-tv-car].moving'); if(!v) return null; tvCarApply(v, true); return v.firstElementChild.style.transition; })()`);
  ok('light: order cards change without sliding', vp === 'none' || vp === null, vp);
  const m0 = await ev(`(document.querySelector('.tv-made-track .tv-made-g .tv-mi') || {}).textContent || ''`);
  const sc = ()=>ev(`[...document.querySelectorAll('[data-tv-scroll]')].map(e=>({ top: e.scrollTop, max: e.scrollHeight - e.clientHeight, row: e.children[1] ? e.children[1].offsetTop - e.children[0].offsetTop : 0 }))`);
  await ev(`(()=>{ const box = document.querySelector('.tv-pfill [data-tv-scroll]'); if(!box) return; box.style.height = '120px'; box.style.flex = '0 0 120px'; for(let i=0;i<8;i++){ const r = document.createElement('div'); r.className = 'tv-row'; r.style.height = '40px'; r.textContent = 'row ' + i; box.appendChild(r); } [...document.querySelectorAll('[data-tv-scroll]')].forEach(e=>{ e.scrollTop = 0; }); })()`);
  await sleep(5600);
  const s1 = await sc(), m1 = await ev(`(document.querySelector('.tv-made-track .tv-made-g .tv-mi') || {}).textContent || ''`);
  const stepped = s1.filter(x=>x.max > 10);
  ok('light: plan boxes jump a whole row (no 1-pixel creep)', stepped.length > 0 && stepped.every(x=>x.top === 0 || x.top >= Math.min(x.row, x.max) - 1), s1);
  ok('light: Made-today shows the next item', m0 && m1 && m0 !== m1, { m0, m1 });
  // smooth again: creeping scroll, sliding cards
  await ev(setPrefs({ anim:'full' })); await sleep(800); await ev(`lastRenderedHtml = null; render()`); await sleep(300);
  const SM = await ev(`({ lite: document.documentElement.classList.contains('tv-lite'), anim: (document.querySelector('.tv-made-track').getAnimations() || []).filter(x=>x.playState === 'running').length, pref: (tvMyPrefs() || {}).anim })`);
  ok('"Smooth": tv-lite off, line slides again', !SM.lite && SM.anim > 0, SM);
  // the message
  await ev(`(()=>{ const now = Date.now(); const c = Object.assign({}, __db.get('attendanceSettings').get('current')); c.tvMsg = { id:'m1', sid:'s'+now, text:'Hello Maryam Traders ka maal Nikalna h Kal.', from:'Adeel', at:now, showAt:now, mins:3, smallMins:-1 }; __seed('attendanceSettings','current', c); })()`);
  await sleep(2500);
  const M = await ev(`(()=>{ const m = document.querySelector('.tvm'), c = document.querySelector('.tvm-card'); if(!m || !c) return null; const r = c.getBoundingClientRect(); const v = document.querySelector('.tvm-v');
    return { bg: getComputedStyle(m).backgroundImage + '|' + getComputedStyle(m).backgroundColor, w: r.width / innerWidth, top: r.top / innerHeight, marquee: v ? getComputedStyle(v).display : 'none', text: (document.querySelector('.tvm-full') || {}).textContent }; })()`);
  // ROUND 178 (owner: "beech ka, chalti line ke sath") changed the ROUND 162 card: a wide card in the middle, light shade, moving line + full text
  const B178 = await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 203`);
  if(!B178){
  ok('message: a card near the top, not the whole screen', M && M.w > 0.5 && M.w < 0.7 && M.top < 0.3, M);
  ok('message: screen behind stays clear (no dark layer)', M && /none\|rgba\(0, 0, 0, 0\)/.test(M.bg), M && M.bg);
  ok('message: the text once (no sliding line)', M && M.marquee === 'none' && /Maryam Traders/.test(M.text || ''), M);
  } else {
  ok('message (ROUND 178): a wide card in the middle, not the whole screen', M && M.w > 0.75 && M.w < 0.9 && M.top > 0.15 && M.top < 0.5, M);
  ok('message (ROUND 178): only a light shade behind', M && /rgba\(0, 0, 0, 0\.(2|35)\)/.test(M.bg), M && M.bg);
  ok('message (ROUND 178): moving line + the full text', M && M.marquee === 'block' && /Maryam Traders/.test(M.text || ''), M);
  }
  await o.b.close();
  // admin side: Animations row
  const a = await openOms(FILE, { viewport:{ width:390, height:844 } }); await a.ev(`__seed('users','tv1',{ id:'tv1', username:'tv1', name:'Factory TV', role:'factory_tv', tvScreen:true })`);
  await a.login('a1'); await sleep(500); await a.ev(`openTvPrefs('tv1')`); await sleep(300);
  const row = await a.ev(`(()=>{ const g = document.querySelector('.tvp-seg[data-tvp="anim"]'); return g ? { n: g.querySelectorAll('button').length, on: g.querySelector('.btn-primary').dataset.v } : null; })()`);
  ok('TV settings: Animations Auto / Smooth / (Balanced) / Light, Auto by default', row && (row.n === 3 || row.n === 4) && row.on === 'auto', row); // ROUND 177 added Balanced
  await a.ev(`document.querySelector('.tvp-seg[data-tvp="anim"] button[data-v="lite"]').click(); document.getElementById('tvpSave').click()`); await sleep(600);
  ok('admin saves Light', await a.ev(`(S.attendanceSettings.tvPrefs.tv1 || {}).anim === 'lite'`));
  const tr = await a.ev(`(()=>{ const o={}; ['hi','ur'].forEach(l=>{ S.language=l; o[l]=['Animations','Auto','Smooth','Light','Auto: light motion on a slow or old TV, smooth on a good one.'].concat(WHATS_NEW.find(e=>e.build==='preview187').items.map(i=>i.t)).filter(k=>t(k)===k); }); S.language='en'; return o; })()`);
  ok('Hindi + Urdu for the new text', !tr.hi.length && !tr.ur.length, tr);
  ok('What\'s new: preview187 listed, current build on top, meta matches', await a.ev(`WHATS_NEW.some(e=>e.build==='preview187') && APP_BUILD.endsWith(WHATS_NEW[0].build) && document.querySelector('meta[name=app-build]').content===APP_BUILD`));
  ok('no page errors', !o.errs.length && !a.errs.length, o.errs.concat(a.errs));
  console.log(`RESULT ${pass} passed, ${fail} failed`); await a.b.close(); process.exit(fail ? 1 : 0);
})();
