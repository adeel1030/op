// Round 192: the second TV look "Rangoli" (admin: TV settings > Design); Classic stays the default.
// node r192test.js FILE   (needs a mid-shift clock: TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:12:00)
const { openOms } = require('./harness.js'); const DEMO = require('./demo192.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,700):''));} };
(async()=>{
  const F = process.argv[2], o = await openOms(F, { viewport:{ width:1366, height:768 } }), ev = o.ev, pg = o.page, W = ms=>pg.waitForTimeout(ms);
  await ev(DEMO); await o.login('tv1'); await W(2500);
  ok('build is preview217 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 217 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview217 entry with hi + ur text and real icons", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview217'); return !!e && e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t && !!oi(i.ico); }); })()`));
  ok('nothing set: the TV shows Classic', await ev(`tvLook() === 'classic' && !!document.querySelector('.tv .tv-tile') && !document.querySelector('.tn')`));
  const st0 = await ev(`JSON.parse(JSON.stringify(__dbStats))`);
  const setP = p=>ev(`saveMachineSettings({ tvPrefs:{ tv1:Object.assign({ look:'rangoli', theme:'light', lang:'en', size:'n', snd:true, at:Date.now() }, ${JSON.stringify(p || {})}) } })`);
  await setP(); await W(2500);
  ok('admin picks Rangoli: the running TV changes by itself, light', await ev(`!!document.querySelector('#root > .tn.tv-light .tn-stage') && !document.querySelector('.tv-tile')`));
  ok('no new listener', await ev(`__dbStats.listens`) === st0.listens, { a:st0, b:await ev(`__dbStats`) });
  // every order, every item
  const all = await ev(`(()=>{ const td = localDateKey(Date.now()), miss = [], cnt = {}; document.querySelectorAll('.tn-cd[data-oid]').forEach(c=>{ const s = cnt[c.dataset.oid] = cnt[c.dataset.oid] || new Set(); c.querySelectorAll('.tn-it').forEach(x=>s.add(x.children[0].textContent)); }); S.orders.filter(o=>o.status !== 'processed' && o.status !== 'rejected').forEach(o=>{ const m = cnt[o.id] ? cnt[o.id].size : 0; if(m !== o.items.length) miss.push([o.id, o.items.length, m]); }); return { miss, n:Object.keys(cnt).length }; })()`);
  ok('every open order is on a page with ALL its items (1 to 30)', all.miss.length === 0 && all.n >= 14, all);
  ok('the late order is on the first page, first card', await ev(`document.querySelector('.tn-pg .tn-cd').dataset.oid === 'a1' && document.querySelector('.tn-pg .tn-cd').classList.contains('is-late')`));
  ok('24 items: one full page in two columns; 30 items: goes on ("Items 25 to 30 / 30")', await ev(`document.querySelectorAll('.tn-cd[data-oid="b8"]').length === 1 && document.querySelectorAll('.tn-cd[data-oid="b8"] .tn-two .tn-it').length === 24 && [...document.querySelectorAll('.tn-cd[data-oid="l1"]')].some(c=>/Items 25 to 30 \\/ 30/.test(c.textContent))`));
  ok('what is left comes first on a card (fill, pack, packed)', await ev(`[...document.querySelectorAll('.tn-cd')].every(c=>{ const r = [...c.querySelectorAll('.tn-tg')].map(x=>x.classList.contains('tn-f') ? 0 : x.classList.contains('tn-p') ? 1 : 2); return r.every((v, i)=>!i || r[i-1] <= v); })`));
  ok('chips on a big card add up', await ev(`(()=>{ const c = document.querySelector('.tn-cd[data-oid="b8"]'); return [...c.querySelectorAll('.tn-sum b')].reduce((s, b)=>s + parseInt(/\\d+/.exec(b.textContent)[0]), 0) === 24; })()`));
  ok('GST invoice on its order, never the Challan', await ev(`/GST Invoice: G-1287/.test(document.querySelector('.tn-cd[data-oid="b1"]').textContent) && !/challan/i.test(document.querySelector('.tn').textContent)`));
  // cards never overlap / cut
  const geo = await ev(`(()=>{ const bad = []; [...document.querySelectorAll('.tn-pg')].forEach(p=>{ tnShow(p.dataset.k, false); const R = [...p.querySelectorAll('.tn-cd')].map(c=>[c.dataset.oid, c.getBoundingClientRect(), c.scrollHeight - c.clientHeight]), B = p.getBoundingClientRect(); R.forEach((a, i)=>{ if(a[2] > 1) bad.push(['cut', a[0], a[2]]); if(a[1].bottom > B.bottom + 1) bad.push(['out', a[0]]); R.slice(i + 1).forEach(b=>{ if(a[1].left < b[1].right - 1 && b[1].left < a[1].right - 1 && a[1].top < b[1].bottom - 1 && b[1].top < a[1].bottom - 1) bad.push(['over', a[0], b[0]]); }); }); }); return bad; })()`);
  ok('no card is cut, outside or on another card', geo.length === 0, geo);
  // the side: today's plan, nothing "now"
  const side = await ev(`(()=>{ const p = tvPlanToday(), q = l=>[...document.querySelectorAll('.tn-p' + l + ' .tn-sl > div')].map(r=>r.querySelector('b').textContent.trim() + '|' + r.querySelector('span').textContent.trim()); const w = (l)=>p.days[0][l].map(r=>r.item.name + ' ' + translateSizeUnit(r.item.size) + '|' + (l === 'fill' ? r.qty.toLocaleString('en-IN') + ' pc' : (x=>x.q + (x.note ? ' ' + x.note : ''))(ppPackSplit(r)))); return { f:q('fill'), wf:w('fill'), p:q('pack'), wp:w('pack') }; })()`);
  ok("side: today's filling plan, every row", side.f.length > 3 && JSON.stringify(side.f) === JSON.stringify(side.wf), side);
  ok("side: today's packing plan, every row", side.p.length > 3 && JSON.stringify(side.p) === JSON.stringify(side.wp), side);
  ok('nowhere "Filling now" / "Packing now"', await ev(`!/\\bnow\\b/i.test(document.querySelector('.tn').innerText)`));
  ok('plan pages carry time, line and party', await ev(`document.querySelectorAll('.tn-tb-fill .tn-tr').length > 3 && document.querySelectorAll('.tn-tb-pack .tn-tr').length > 3`));
  // pages turn by themselves; a big order stays longer; the admin's time stretches it
  ok('a page with 24 items stays longer than one with few', await ev(`(()=>{ const m = [...document.querySelectorAll('.tn-pg')].map(p=>[+p.dataset.lines, tnPageMs(p)]).sort((a, b)=>a[0] - b[0]); return m[0][1] >= 8000 && m[m.length - 1][1] > 17000; })()`));
  await ev(`tnShow('t0', true)`); await ev(`_tn.until = Date.now() - 1`); await W(1600);
  ok('the next page comes by itself', await ev(`_tn.k === 't1' && document.querySelectorAll('.tn-pg.on').length === 1 && document.querySelector('.tn-pg.on').dataset.k === 't1'`), await ev(`_tn.k`));
  // an order is dispatched on another device
  const x0 = await ev(`document.querySelector('.tn-trk').style.transform`);
  await ev(`(()=>{ const d = JSON.parse(JSON.stringify(__db.get('orders').get('b8'))), n = Date.now(); d.status = 'processed'; d.dispatchedAt = d.processedAt = n; __seed('orders', 'b8', d); })()`); await W(2200);
  const g = await ev(`(()=>{ const c = document.querySelector('.tn-pg.on .tn-gone'); return { txt:c && c.innerText, road:document.querySelector('.tn-rt2').innerText, flags:document.querySelectorAll('.tn-fg').length, x:document.querySelector('.tn-trk').style.transform, k:document.querySelector('.tn-kp b').innerText }; })()`);
  ok('dispatched: its page opens with a green card and the name', /Sharma Oil Depot[\s\S]*Dispatched/.test(g.txt || ''), g);
  ok('... one more green flag, the truck moves on, the counts follow', g.flags === 4 && g.x !== x0 && /4 \/ 12/.test(g.road) && /4 \/ 12/.test(g.k), g);
  // a data change keeps the page that shows
  await ev(`tnShow('n0', true)`); await ev(`(()=>{ const d = JSON.parse(JSON.stringify(__db.get('orders').get('n3'))); d.items[0].qty = 96; __seed('orders', 'n3', d); })()`); await W(1800);
  ok('a changed order updates in place, the page stays', await ev(`_tn.k === 'n0' && /2 cases/.test(document.querySelector('.tn-pg.on .tn-cd[data-oid="n3"]').innerText)`));
  ok('alert box: machine down + what to buy', await (async()=>{ await ev(`saveMachineSettings({ machineDown:{ pneu:{ at:Date.now(), note:'Belt' } } })`); await W(1500); return ev(`/Machine down: Pneumatic/.test(document.querySelector('.tn-al').textContent) && /Buy oil: Castor Oil/.test(document.querySelector('.tn-al').textContent)`); })());
  // message: big card, then the small line in the header
  await ev(`(()=>{ const n = Date.now(); saveMachineSettings({ tvMsg:{ id:'m1', sid:'s' + n, text:'Maryam Traders ka maal kal nikalna h', from:'Adeel', at:n, showAt:n, mins:3, smallMins:-1 } }); })()`); await W(2500);
  ok('big message shows over it', await ev(`!!document.querySelector('#tvMsgBig .tvm-card')`)); if(process.env.SHOT) await pg.screenshot({ path:process.env.SHOT + 'msg.png' });
  await ev(`(()=>{ const n = Date.now() - 4 * 60e3, m = S.attendanceSettings.tvMsg; localStorage.setItem('oms:tvMsgStart', JSON.stringify({ sid:m.sid, start:n })); tvMsgSync(); lastRenderedHtml = null; render(); })()`); await W(1800);
  ok('then it stays small in the header', await ev(`/Maryam Traders ka maal/.test((document.querySelector('.tn-hd .tv-msgpill') || {}).textContent || '')`)); if(process.env.SHOT) await pg.screenshot({ path:process.env.SHOT + 'pill.png' });
  // theme button, dark
  await ev(`document.getElementById('tvTheme').click()`); await W(700);
  ok("the TV's own button: dark", await ev(`!!document.querySelector('.tn.tv-dark') && getComputedStyle(document.querySelector('.tn')).backgroundColor === 'rgb(7, 13, 24)'`));
  for(const th of ['dark', 'light']){ await ev(`(()=>{ const c = document.querySelector('.tn').classList; c.remove('tv-dark', 'tv-light'); c.add('tv-${th}'); })()`);
    const lo = await ev(`(()=>{ const P = c=>(c.match(/[\\d.]+/g) || [0,0,0,0]).map(Number), L = a=>{ const f = a.slice(0, 3).map(v=>{ v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
      const mix = (u, o)=>u.slice(0, 3).map((v, i)=>v * (1 - o[3]) + o[i] * o[3]), bases = '${th}' === 'dark' ? [[70,44,66],[28,92,96],[44,64,112]] : [[250,226,226],[222,244,236],[214,232,250]], out = [];
      ['f','p','k','r','n','t','m'].forEach(k=>{ const e = document.createElement('span'); e.className = 'tn-tg tn-' + k; document.querySelector('.tn').appendChild(e); const cs = getComputedStyle(e), c = P(cs.color), bg = P(cs.backgroundColor); if(bg.length < 4) bg.push(1); e.remove(); bases.forEach(b=>{ const x = L(mix(b, bg)), y = L(c), r = (Math.max(x, y) + .05) / (Math.min(x, y) + .05); if(r < 4.5) out.push([k, b, r.toFixed(2)]); }); }); return out; })()`);
    ok('words on the glass chips are readable, ' + th + ' (4.5:1)', lo.length === 0, lo); }
  ok('every card, tile and panel is glass with its own piece of the blurred picture, no live blur', await ev(`(()=>{ const q = [...document.querySelectorAll('.tn-pg.on .tn-cd, .tn-kp > div, .tn-pn, .tn-hd, .tn-road, .tn-al')]; return q.length > 9 && q.every(e=>/url\\("data:image/.test(getComputedStyle(e).backgroundImage) && e.style.getPropertyValue('--gx')) && ![...document.querySelectorAll('.tv *')].some(e=>{ const b = getComputedStyle(e).backdropFilter; return b && b !== 'none'; }); })()`));
  ok('the glass picture stays in line when the page turns', await ev(`(()=>{ tnShow('n0', false); const s = document.querySelector('.tn-stage').getBoundingClientRect(), k = s.width / document.querySelector('.tn-stage').offsetWidth; return [...document.querySelectorAll('.tn-pg.on .tn-cd')].every(e=>{ const r = e.getBoundingClientRect(); return Math.abs((r.left - s.left) / k + parseFloat(e.style.getPropertyValue('--gx'))) < 2 && Math.abs((r.top - s.top) / k + parseFloat(e.style.getPropertyValue('--gy'))) < 2; }); })()`));
  // light motion, big text, languages, empty day
  await setP({ anim:'lite', at:Date.now() + 1000 }); await W(1500);
  ok('Light motion: nothing runs for ever', await ev(`document.getAnimations().filter(a=>a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('.tn') && !a.effect.target.closest('.tv-msgpill') && a.playState === 'running').length === 0`), await ev(`document.getAnimations().map(a=>a.animationName)`));
  await setP({ size:'xl', at:Date.now() + 2000 }); await W(1500);
  ok('Bigger text: one order below the other, all items still there', await ev(`parseFloat(getComputedStyle(document.querySelector('.tn-it')).fontSize) >= 25 && [...document.querySelectorAll('.tn-cd[data-oid="a1"]')].reduce((s, c)=>{ c.querySelectorAll('.tn-it').forEach(x=>s.add(x.children[0].textContent)); return s; }, new Set()).size === 12`));
  for(const l of ['hi','ur']){ await setP({ lang:l, at:Date.now() + 3000 }); await W(1500); const w = await ev(`['Orders to dispatch today','To fill','To pack','Filling plan today','Packing plan today','left to fill','was due','Truck','orders gone','Design','Rangoli','Classic','Stock, no order'].filter(k=>t(k) === k)`); ok('language ' + l + ': all new words, ' + (l === 'ur' ? 'right to left' : 'shown'), w.length === 0 && await ev(`document.querySelector('.tn-pg h2').textContent.indexOf(t('Orders to dispatch today')) === 0 && (S.language !== 'ur' || document.documentElement.dir === 'rtl')`), w); }
  await setP({ lang:'en', at:Date.now() + 4000 }); await W(800);
  await ev(`(()=>{ const n = Date.now() - 120e3; [...__db.get('orders').values()].forEach(d=>{ if(d.status !== 'processed' || d.id === 'b8'){ d = JSON.parse(JSON.stringify(d)); d.status = 'processed'; d.dispatchedAt = d.processedAt = n; __seed('orders', d.id, d); } }); })()`); await W(2500);
  ok('all gone: a clear message, no error', await ev(`/All orders of today are gone/.test(document.querySelector('.tn-pg').innerText)`), await ev(`document.querySelector('.tn-pg').innerText.slice(0,200)`));
  // night screen and back to Classic
  await setP({ look:'classic', at:Date.now() + 5000 }); await W(1800);
  ok('back to Classic: the old TV, the Rangoli timer stops', await ev(`!!document.querySelector('.tv-kpis') && !document.querySelector('.tn') && _tn.timer === null`));
  ok('Classic: watermark + frosted glass too', await ev(`!!document.querySelector('.tv > .tv-wm') && [...document.querySelectorAll('.tv-kpi, .tv-col, .tv-made')].every(e=>/url\\("data:image/.test(getComputedStyle(e).backgroundImage))`));
  ok('logo button: the logo goes, the glass is drawn again without it, and stays off', await (async()=>{ const a = await ev(`_tvGl.key`); await ev(`document.getElementById('tvLogo').click()`); await W(700); return ev(`getComputedStyle(document.querySelector('.tv-wm')).visibility === 'hidden' && _tvGl.key !== ${JSON.stringify(a)} && !tvLogoOn() && document.getElementById('tvLogo').getAttribute('aria-pressed') === 'false'`); })());
  await setP({ look:'rangoli', logo:true, at:Date.now() + 6000 }); await W(1500);
  ok('admin: Background logo On brings it back (Rangoli too), the button works there', await (async()=>{ const a = await ev(`tvLogoOn() && getComputedStyle(document.querySelector('.tn .tv-wm')).visibility === 'visible'`); await ev(`document.getElementById('tvLogo').click()`); await W(600); const b = await ev(`!tvLogoOn() && getComputedStyle(document.querySelector('.tn .tv-wm')).visibility === 'hidden'`); await ev(`document.getElementById('tvLogo').click()`); return a && b; })());
  await setP({ look:'classic', at:Date.now() + 7000 }); await W(1200);
  await ev(DEMO); await W(1500);
  for(const [w, h, n] of [[768,1366,'standing TV'],[1080,1920,'big standing TV'],[1280,1024,'5:4 monitor'],[1366,768,'wide TV']]){ await pg.setViewportSize({ width:w, height:h }); await W(900); await ev(`_tvFitMemo.clear(); _tvSplitMemo.clear(); lastRenderedHtml = null; lastRenderedView = ''; render()`); await W(700);
    const g = await ev(`(()=>{ const bad = []; document.querySelectorAll('[data-tv-car]').forEach(v=>{ const c = v.querySelector('.tv-tile'); if(!c) return; if(c.offsetHeight > v.clientHeight + 2) bad.push([v.dataset.tvCar, 'cut', c.offsetHeight, v.clientHeight]); }); document.querySelectorAll('.tv-pbox').forEach(b=>{ if(b.querySelector('.tv-scroll').clientHeight < 60) bad.push(['plan', b.className, b.querySelector('.tv-scroll').clientHeight]); }); const f = [...document.querySelectorAll('.tv-foot, .tv-made')].pop().getBoundingClientRect(); if(f.bottom > innerHeight + 1) bad.push(['below', f.bottom]); if([...document.querySelectorAll('.tv-top > *, .tv-kpi, .tv-col')].some(e=>e.getBoundingClientRect().right > innerWidth + 1)) bad.push('wide ' + [...document.querySelectorAll('.tv-top > *')].map(e=>e.className + Math.round(e.getBoundingClientRect().right)).join(',')); return bad; })()`);
    ok('Classic on a ' + n + ' ' + w + 'x' + h + ': first cards whole, the plan has room', g.length === 0, g); }
  ok('no page errors (TV)', o.errs.length === 0, o.errs); await o.b.close();
  // the admin: settings + preview
  const a = await openOms(F, { viewport:{ width:1280, height:800 } }); await a.ev(DEMO); await a.login('a1'); await a.page.waitForTimeout(2000);
  await a.ev(`openTvPrefs('tv1')`); await a.page.waitForTimeout(400);
  ok('TV settings: Design row, Classic picked', await a.ev(`(()=>{ const g = document.querySelector('.tvp-seg[data-tvp="look"]'); return !!g && g.querySelector('.btn-primary').dataset.v === 'classic' && g.querySelectorAll('button').length === (TV_LOOKS.length || 2); })()`)); if(process.env.SHOT) await a.page.screenshot({ path:process.env.SHOT + 'set.png' });
  await a.ev(`document.querySelector('.tvp-seg[data-tvp="look"] button[data-v="rangoli"]').click()`); await a.ev(`document.getElementById('tvpSave').click()`); await a.page.waitForTimeout(900);
  ok('saved in attendanceSettings/current.tvPrefs', await a.ev(`__db.get('attendanceSettings').get('current').tvPrefs.tv1.look === 'rangoli'`));
  await a.ev(`openTvPreview()`); await a.page.waitForTimeout(1500);
  ok("the admin's own preview starts on Classic with a Design button", await a.ev(`!!document.querySelector('.tv-kpis') && !!document.getElementById('tvLook')`));
  await a.ev(`document.getElementById('tvLook').click()`); await a.page.waitForTimeout(1200);
  ok('Design button: Rangoli in the preview', await a.ev(`!!document.querySelector('.tn .tn-pv') && !!document.getElementById('tvExit')`)); if(process.env.SHOT) await a.page.screenshot({ path:process.env.SHOT + 'pv.png' });
  await a.ev(`(()=>{ for(let i = 0; i < 5 && tvLook() !== 'classic'; i++) tvToggleLook(); })()`); await a.page.waitForTimeout(900); ok('... and back', await a.ev(`!!document.querySelector('.tv-kpis') && !document.querySelector('.tn')`));
  await a.ev(`document.getElementById('tvLook').click()`); await a.page.waitForTimeout(700); await a.ev(`document.getElementById('tvExit').click()`); await a.page.waitForTimeout(1500);
  ok('Exit works from Rangoli', await a.ev(`!document.querySelector('.tv') && !tvModeActive()`));
  ok('no page errors (admin)', a.errs.length === 0, a.errs); await a.b.close();
  console.log(`RESULT ${pass}/${pass+fail}`); process.exit(fail?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
