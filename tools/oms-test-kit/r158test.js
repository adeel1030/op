// Round 158: filling in pieces, packing in cases + pieces; packing lists only what is already filled (urgent = "Waiting for
// filling", no time; the rest comes in once filled); raw oil in cans (rawCanL in attendanceSettings/current), purchase in cans
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,700):''));} };
const SETUP = `(()=>{
  const n = Date.now(), p0 = buildProductionPlan(), wd = p0.workDays;
  const O = (id, key, qty, day)=>({ id, orderNumber:id, customerName:'Party '+id, status:'processing', stockDeducted:true, createdAt:n - 3600e3, dispatchOn:day, items:[{ key, name:findItem(key).name, size:findItem(key).size, qty }] });
  S.orders = [O('U1', 'Olife__1L', 60, wd[0]), O('L1', 'Castor Oil__100ml', 120, wd[4])];
  S.readyStock = { 'Olife__1L':-60, 'Castor Oil__100ml':-120 };
  S.filledStock = {}; S.rawMaterial = { [findItem('Olife__1L').rawCat]:1050000, 'Castor Oil':40000 };
  S.lowStock = { raw:{}, filled:{}, ready:{} }; S.activityLog = [];
  S.attendanceSettings = Object.assign({}, S.attendanceSettings, { planPins:[], planBulk:true, planChangeMin:0, planChgSize:0, planChgOil:0,
    planRates:{ '100ml':{ f:200, p:400 }, '1l':{ f:60, p:120 } } });
  _ppMemo = { key:null }; _ppRateMemo = { key:null, val:null }; _ppSalesMemo = { key:null, val:null };
})()`;
const PLAN = `(()=>{ const p = buildProductionPlan(); const rows = l=>l.map(r=>({ k:r.key, q:r.qty, w:r.waitFill || 0, slot:!!r.slot, h:r.hours || 0 }));
  return { wd:p.workDays, f:p.days.map(d=>rows(d.fill)), p:p.days.map(d=>rows(d.pack)), pw:p.days.map(d=>d.packWait), tot:p.totals.map(x=>x.pack), oil:p.oil.map(o=>({ c:o.cat, t:o.total, s:o.shortAll })) }; })()`;
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev=o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:0, planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13, planRestMin:0 }))`);
  await o.login('a1'); await o.page.waitForTimeout(400);
  // ---- cans
  const C = await ev(`(()=>{ const o = {}; ['Pure Olive Oil','Extra Virgin Olive Oil','Jasmine Oil','Sesame Oil','Neem Oil','Castor Oil','Flaxseed Oil','Kalonji Oil','Almond Oil','Tarpin Oil','Amla Oil','Clove Oil'].forEach(c=>o[c]=rawCanL(c)); return o; })()`);
  ok('can sizes: olive 35, chameli 20, til 25, neem / castor / alsi / kalonji 50, the rest empty',
    C['Pure Olive Oil']===35 && C['Extra Virgin Olive Oil']===35 && C['Jasmine Oil']===20 && C['Sesame Oil']===25 && C['Neem Oil']===50 && C['Castor Oil']===50 && C['Flaxseed Oil']===50 && C['Kalonji Oil']===50 && !C['Almond Oil'] && !C['Tarpin Oil'] && !C['Amla Oil'] && !C['Clove Oil'], C);
  const F = await ev(`[fmtCans(1050000,'Pure Olive Oil'), fmtCans(1027000,'Pure Olive Oil'), fmtCans(35000,'Pure Olive Oil'), fmtCans(0,'Castor Oil'), fmtCans(5000,'Almond Oil'), buyCansText(100000,'Pure Olive Oil'), buyCansText(3000,'Almond Oil'), fmtCans(-70000,'Pure Olive Oil')]`);
  ok('cans text: 30 cans / 29 cans + 12 L / 1 can / 0 cans; no can = litres', F[0]==='30 cans' && F[1]==='29 cans + 12.00 L' && F[2]==='1 can' && F[3]==='0 cans' && F[4]==='5.00 L' && F[7]==='-2 cans', F);
  ok('buy: whole cans, rounded up (100 L of olive = 3 cans)', /^3 cans \(100\.00 L short\)$/.test(F[5]) && F[6]==='3.00 L', F);
  // ---- plan
  await ev(SETUP); await ev(`saveMachineSettings(Object.assign({}, S.attendanceSettings))`); await o.page.waitForTimeout(300);
  const P = await ev(PLAN);
  const u0 = P.p[0].find(r=>r.k==='Olife__1L');
  ok('urgent order not filled yet: in today\'s packing, all of it "waiting", no time, no hours', u0 && u0.q===60 && u0.w===60 && !u0.slot && u0.h===0, P.p[0]);
  ok('not urgent and not filled: not in any packing list, counted in the note', !P.p.some(l=>l.some(r=>r.k==='Castor Oil__100ml')) && P.pw.some(w=>w && w.n >= 1 && w.q >= 120), { p:P.p, pw:P.pw });
  ok('both are still in the filling plan', P.f.some(l=>l.some(r=>r.k==='Olife__1L')) && P.f.some(l=>l.some(r=>r.k==='Castor Oil__100ml')), P.f);
  ok('packing total counts only what can be packed now (0)', P.tot[0]===0, P.tot);
  ok('order dispatch estimate unchanged by the display (urgent order still on a working day)', await ev(`(()=>{ const e = orderDispatchEstimate(S.orders[0]); return !!(e && (e.day || e)); })()`));
  // screen
  await ev(`(()=>{ S.view='plan'; S.ppDay=0; render(); })()`); await o.page.waitForTimeout(300);
  const UI = await ev(`(()=>{ const lanes = [...document.querySelectorAll('.prp-lane')]; const fl = lanes.find(l=>/Fill/.test(l.querySelector('h3').innerText)), pl = lanes.find(l=>/Pack/.test(l.querySelector('h3').innerText));
    return { fq:[...fl.querySelectorAll('.prp-qty')].map(x=>x.innerText), pt:pl && pl.innerText, wait:!!(pl && pl.querySelector('.prp-tag.prp-wait')), note:(document.querySelector('.prp-waitnote') || {}).innerText || '', oil:[...document.querySelectorAll('.prp-oil')].map(x=>x.innerText) }; })()`);
  ok('filling shows pieces only (no cases)', UI.fq.length > 0 && UI.fq.every(x=>/^\d[\d,]* pc$/.test(x.trim())), UI.fq);
  ok('packing row says "Waiting for filling"', UI.wait && /Waiting for filling/.test(UI.pt), UI.pt);
  ok('oil card in cans', UI.oil.some(x=>/can/.test(x)), UI.oil);
  if(SHOT){ await ev(`document.querySelector('.prp-days').scrollIntoView()`); await o.page.waitForTimeout(150); await o.page.screenshot({ path: SHOT + '/plan_wait.png', fullPage:false }); }
  // filling entered -> plan changes at once
  await ev(`(()=>{ S.filledStock = { 'Olife__1L':60, 'Castor Oil__100ml':120 }; _ppMemo = { key:null }; })()`);
  const P2 = await ev(PLAN);
  const u1 = P2.p[0].find(r=>r.k==='Olife__1L'), c1 = P2.p.flat().find(r=>r.k==='Castor Oil__100ml');
  ok('once filled: urgent row is packable now, with a time', u1 && u1.w===0 && u1.slot && u1.h > 0, P2.p[0]);
  ok('once filled: the other item comes into the packing list, with a time', c1 && c1.w===0 && c1.slot, P2.p);
  await ev(`(()=>{ lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(200);
  const pq = await ev(`(()=>{ const pl = [...document.querySelectorAll('.prp-lane')].find(l=>/Pack/.test(l.querySelector('h3').innerText)); return [...pl.querySelectorAll('.prp-qty')].map(x=>x.innerText); })()`);
  ok('packing shows cases + pieces', pq.some(x=>/case/.test(x) && /pc/.test(x)), pq);
  // part filled: urgent row splits now / waiting
  await ev(`(()=>{ S.filledStock = { 'Olife__1L':24 }; _ppMemo = { key:null }; })()`);
  const P3 = await ev(PLAN); const u3 = P3.p[0].find(r=>r.k==='Olife__1L');
  ok('part filled: 24 now (timed) + 36 waiting', u3 && u3.q===60 && u3.w===36 && u3.slot, P3.p[0]);
  await ev(`(()=>{ lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(200);
  ok('tag says "24 pc now · 36 pc waiting for filling"', await ev(`/24 pc now · 36 pc waiting for filling/.test((document.querySelector('.prp-tag.prp-wait') || {}).innerText || '')`));
  // work by person: only the packable part is given out
  ok('work by person gives out only the packable part', await ev(`(()=>{ const p = buildProductionPlan(); const A = assignWork(p); const tk = [].concat(...A.people.map(x=>x.tasks)).filter(t=>t.k==='pack' && t.r.key==='Olife__1L'); const un = A.unassigned.filter(u=>u.k==='pack'); return tk.every(t=>t.qty===24) && (tk.length > 0 || un.length > 0); })()`));
  ok('WhatsApp text: fill in pc, waiting marked', await ev(`(()=>{ const s = ppShareText(buildProductionPlan(), ['fill','pack']); return /Waiting for filling/.test(s) && !/Fill\\*[\\s\\S]*case[\\s\\S]*\\*Pack/.test(s); })()`));
  // ---- raw stock screen + can sizes
  await ev(`(()=>{ S.view='rawmaterial'; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(300);
  const RS = await ev(`(()=>{ const t = document.getElementById('stockRows_raw').innerText; return { t, btn:!!document.getElementById('canSizesBtn'), n:RAW_CATEGORIES.length }; })()`);
  ok('raw stock shows cans (olive 1050 L = 30 cans); castor 40 L stays in litres, said once', /30 cans \(1050\.00 L\)/.test(RS.t) && /Castor Oil\t40\.00 L\t/.test(RS.t), RS.t);
  const OC = await ev(`findItem('Olife__1L').rawCat`);
  ok('admin has the "Can sizes" button', RS.btn);
  if(SHOT){ await o.page.screenshot({ path: SHOT + '/raw_cans.png' }); }
  await ev(`document.getElementById('canSizesBtn').click()`); await o.page.waitForTimeout(250);
  ok('modal lists every raw oil with its can size', await ev(`(()=>{ const i = [...document.querySelectorAll('[data-can-cat]')]; return i.length === RAW_CATEGORIES.length && i.find(x=>x.dataset.canCat===findItem('Olife__1L').rawCat).value==='35'; })()`));
  if(SHOT){ await o.page.screenshot({ path: SHOT + '/can_sizes.png' }); }
  const r0 = await ev(`__dbStats.reads`);
  await ev(`(()=>{ const i = [...document.querySelectorAll('[data-can-cat]')]; i.find(x=>x.dataset.canCat===findItem('Olife__1L').rawCat).value = '30'; const a = i.find(x=>x.dataset.canCat==='Castor Oil'); a.value = ''; document.getElementById('csSave').click(); })()`); await o.page.waitForTimeout(400);
  const db = await ev(`__db.get('attendanceSettings').get('current').rawCanL`);
  ok('saved in attendanceSettings/current.rawCanL (empty = 0)', db && db[OC]===30 && db['Castor Oil']===0 && Object.keys(db).length===RS.n, db);
  ok('new sizes used at once (castor in litres, olive 30 L cans)', await ev(`rawCanL('Castor Oil')===0 && fmtCans(1050000,findItem('Olife__1L').rawCat)==='35 cans' && fmtCans(40000,'Castor Oil')==='40.00 L'`));
  ok('no extra reads for the save', (await ev(`__dbStats.reads`)) - r0 <= 1, { r0 });
  // purchase in cans
  await ev(`(()=>{ closeModal(); openPurchaseModal(); })()`); await o.page.waitForTimeout(250);
  const PU = await ev(`(()=>{ const s = document.getElementById('purCat'); s.value = findItem('Olife__1L').rawCat; s.dispatchEvent(new Event('change')); const f = document.getElementById('purCansF'); const hid = f.hidden; const c = document.getElementById('purCans'); c.value = '10'; c.dispatchEvent(new Event('input')); return { hid, l:document.getElementById('purCansL').innerText, q:document.getElementById('purQty').value }; })()`);
  ok('purchase: type 10 cans of olive (30 L) -> 300 L', !PU.hid && /30 L/.test(PU.l) && PU.q==='300', PU);
  const PU2 = await ev(`(()=>{ const s = document.getElementById('purCat'); s.value = 'Castor Oil'; s.dispatchEvent(new Event('change')); return document.getElementById('purCansF').hidden; })()`);
  ok('an oil with no can size: the cans box hides', PU2);
  await ev(`(()=>{ const s = document.getElementById('purCat'); s.value = findItem('Olife__1L').rawCat; s.dispatchEvent(new Event('change')); const c = document.getElementById('purCans'); c.value = '2'; c.dispatchEvent(new Event('input')); })()`);
  const before = await ev(`S.rawMaterial[findItem('Olife__1L').rawCat]`);
  await ev(`document.querySelector('#purchaseForm button[type=submit]').click()`); await o.page.waitForTimeout(500);
  ok('purchase of 2 cans adds 60 L', (await ev(`S.rawMaterial[findItem('Olife__1L').rawCat]`)) - before === 60000, { before, after: await ev(`S.rawMaterial[findItem('Olife__1L').rawCat]`) });
  await ev(`(()=>{ try{ closeModal(); }catch(e){} })()`);
  // non-admin: no Can sizes button
  // languages
  const tr = await ev(`(()=>{ const o={}; ['hi','ur'].forEach(l=>{ S.language=l; o[l]=['can','cans','Can sizes','Cans','in one can','Litres in one can of each oil. Leave it empty for an oil that is not kept in cans.','Can sizes saved','Waiting for filling','waiting for filling','now','will come here once they are filled', WHATS_NEW.find(e=>e.build==='preview183').items[0].t, WHATS_NEW.find(e=>e.build==='preview183').items[1].t].filter(k=>t(k)===k); }); S.language='en'; return o; })()`);
  ok('Hindi + Urdu for every new text', !tr.hi.length && !tr.ur.length, tr);
  ok('What\'s new: current build on top, build + meta match', await ev(`APP_BUILD.endsWith(WHATS_NEW[0].build) && document.querySelector('meta[name=app-build]').content===APP_BUILD`));
  const errs = o.errs.filter(e=>!/favicon|net::|^not-found$/.test(e)); // the fake DB has no stock doc for a purchase: the same on preview182
  ok('no page errors', !errs.length, errs);
  console.log(`RESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
