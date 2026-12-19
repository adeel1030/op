// Round 164: plan sanity -- an approved day never runs past the shift (overflow moves on, note on the card); oil card: Buy only
// for accepted orders, new orders / low-stock batches apart; item speeds need 2+ days and must be near the size's; row speed
// without changeover
const { openOms } = require('./harness.js'); const fs = require('fs');
const SETUP = eval('(' + fs.readFileSync(__dirname + '/r156test.js', 'utf8').match(/const SETUP = (\(extra\)=>`[\s\S]*?`);/)[1] + ')');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,700):''));} };
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev=o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:0, planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13, planRestMin:0 }))`);
  await o.login('a1'); await o.page.waitForTimeout(400);
  await ev(SETUP(`{ planPins:[], planApproveHour:23.5 }`)); await ev(`saveMachineSettings(Object.assign({}, S.attendanceSettings))`); await o.page.waitForTimeout(300);
  ok('build is preview189 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 189 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));

  // ---- 1. speeds
  ok('ppNearSize: half to double of the size speed; no size speed = counts', await ev(`ppNearSize(100, 100) && ppNearSize(50, 100) && ppNearSize(200, 100) && !ppNearSize(49, 100) && !ppNearSize(201, 100) && ppNearSize(30, 0) && !ppNearSize(0, 100)`));
  const A = await ev(`(()=>{ const y = localDateKey(Date.now() - 864e5), y2 = localDateKey(Date.now() - 2 * 864e5), L = [];
    L.push({ id:'a1', kind:'filling', key:'Castor Oil__100ml', qty:300, at:ppAt(y,10), method:'manual' });         // one day only
    [y, y2].forEach((d, i)=>{ L.push({ id:'b'+i, kind:'filling', key:'Almond Oil__50ml', qty:200, at:ppAt(d,11), method:'manual' });   // 2 days
      L.push({ id:'c'+i, kind:'filling', key:'Olife__1L', qty:400, at:ppAt(d,12), method:'manual' }); });                                // 400/h on 2 days, but other 1 L ...
    [y, y2].forEach((d, i)=>{ ['Mustard Oil__1L'].forEach(k=>{ L.push({ id:'d'+i, kind:'filling', key:k, qty:20, at:ppAt(d,15), method:'manual' }); }); }); // ... fill 20/h (3 h)
    S.activityLog = L; _ppRateMemo = { key:null, val:null }; _ppMemo = { key:null }; const a = ppAutoRates().filling; return { byItem:a.byItem, bySize:a.bySize }; })()`);
  ok('an item seen on one day only gets no speed of its own (uses its size)', !A.byItem['Castor Oil__100ml'] && A.bySize['100ml'] > 0, A);
  ok('an item seen on 2 days near its size gets its own speed', A.byItem['Almond Oil__50ml'] > 0, A);
  ok('an item far from its size speed (more than double) gets none', !A.byItem['Olife__1L'], A);
  const R = await ev(`(()=>{ const prev = S.attendanceSettings.planLearned; S.attendanceSettings.planLearned = { fill:{ i:{ 'Castor Oil__100ml':77 }, s:{ '100ml':400 }, a:300 }, pack:{ i:{}, s:{}, a:0 }, m:{} }; S.activityLog = []; _ppRateMemo = { key:null, val:null };
    const pr = Object.assign({}, planRules(), { planRates:{} }); const r = ppRateFor('fill', findItem('Castor Oil__100ml'), pr); S.attendanceSettings.planLearned.fill.i['Castor Oil__100ml'] = 350; _ppRateMemo = { key:null, val:null }; const r2 = ppRateFor('fill', findItem('Castor Oil__100ml'), pr); S.attendanceSettings.planLearned = prev; _ppRateMemo = { key:null, val:null }; return [r, r2]; })()`);
  ok('a saved item speed far below its size (77 vs 400) is not used; a near one (350) is', R[0].rate === 400 && R[1].rate === 350, R);
  await ev(`(()=>{ S.activityLog = []; _ppRateMemo = { key:null, val:null }; _ppMemo = { key:null }; })()`);

  // ---- 2. row speed without changeover
  const rs = await ev(`(()=>{ const p = buildProductionPlan(); const r = p.days[0].fill.find(x=>x.chgH > 0); if(!r) return null; const h = ppSlotHtml(r); return { chg:r.chgH, hours:r.hours, q:r.qty, h }; })()`);
  ok('rows carry their changeover time (chgH)', rs && rs.chg > 0 && rs.chg < rs.hours, rs);
  const sp = rs && Number(((rs.h.match(/([\d,]+) pc\/h/) || [])[1] || '0').replace(/,/g, ''));
  ok('row speed = pieces / (hours - changeover), and "+N min changeover" shown', rs && Math.abs(sp - Math.round(rs.q / (rs.hours - rs.chg))) <= 1 && /\+\d+ min changeover/.test(rs.h), { sp, rs });

  // ---- 3. approved day never past the shift
  await ev(`ppApproveDay(ppApproveTarget(), false)`); await o.page.waitForTimeout(300);
  const base = await ev(`(()=>{ const p = buildProductionPlan(); return { avail:p.hoursAvail[0], h:p.totals[0].fillH, n:p.days[0].fill.length, moved:p.moved }; })()`);
  ok('approved as it is: nothing moved', base.moved && base.moved[0].length === 0, base);
  // the admin's pins say 10x the pieces (or speeds fell): far more than the shift holds
  await ev(`(()=>{ const pins = JSON.parse(JSON.stringify(S.attendanceSettings.planPins)); pins[0].rows.forEach(r=>{ r.q = r.q * 10; r.v = ''; }); S.attendanceSettings.planPins = pins; return saveMachineSettings({ planPins:pins }); })()`); await o.page.waitForTimeout(300);
  const big = await ev(`(()=>{ _ppMemo = { key:null }; const p = buildProductionPlan(); const pins = S.attendanceSettings.planPins[0].rows; const want = pins.reduce((s,r)=>s + r.q, 0); const kept = p.days[0].fill.reduce((s,r)=>s + r.qty, 0); const mv = p.moved[0].reduce((s,m)=>s + m.q, 0);
    const orderKeys = p.days[0].fill.filter(r=>r.parties.length).map(r=>r.key); return { avail:p.hoursAvail[0], h:p.totals[0].fillH, m:p.totals[0].machH, want, kept, mv, moved:p.moved[0], rows:p.days[0].fill.map(r=>[r.key, r.qty, r.parties.length, !!r.extra]), later:p.days[1].fill.map(r=>[r.key, r.qty]) }; })()`);
  ok('the approved day keeps only what fits in the shift (team hours <= shift hours)', big.h <= big.avail + 0.05 && big.kept < big.want, big);
  ok('the rest is listed as moved', big.moved.length > 0 && big.mv > 0, big);
  ok('order work is kept before batch / extra rows', big.rows.filter(r=>r[2] > 0).length > 0, big.rows);
  await ev(`(()=>{ S.view='plan'; S.ppDay=0; render(); })()`); await o.page.waitForTimeout(300);
  const card = await ev(`(()=>{ const c = document.querySelector('.prp-appr .prp-moved'); return c ? c.innerText : null; })()`);
  ok('approval card says what moved to the next working day', card && /Not enough time in the shift/.test(card) && /pc/.test(card), card);
  if(SHOT){ await ev(`document.querySelector('.prp-appr').scrollIntoView()`); await o.page.waitForTimeout(150); await o.page.screenshot({ path: SHOT + '/r164_moved.png' }); }

  // ---- 4. oil: Buy for accepted orders only; new orders and low stock apart
  await ev(`(()=>{ S.attendanceSettings.planPins = []; _ppMemo = { key:null }; return saveMachineSettings({ planPins:[] }); })()`); await o.page.waitForTimeout(300);
  const oil = await ev(`(()=>{ S.orders.push({ id:'pend', orderNumber:'PEND', customerName:'New Party', status:'pending', createdAt:Date.now(), items:[{ key:'Castor Oil__100ml', name:'Castor Oil', size:'100ml', qty:500 }] });
    _ppMemo = { key:null }; const p = buildProductionPlan(); return p.oil.map(x=>({ cat:x.cat, total:x.total, newO:x.newO, stock:x.stock, have:x.have, shortAll:x.shortAll, shortFull:x.shortFull, shortDay0:x.shortDay0 })); })()`);
  const cas = oil.find(x=>x.cat === 'Castor Oil');
  ok('oil rows carry orders / new orders / stock batches apart', oil.length && oil.every(x=>typeof x.newO === 'number' && typeof x.stock === 'number' && x.shortFull >= x.shortAll), oil);
  ok('a not-accepted order is counted as new orders, not in "for orders"', cas && cas.newO >= 500 * 100, cas);
  ok('Buy covers accepted orders only: shortAll = orders - stock', oil.every(x=>Math.abs(x.shortAll - Math.max(0, x.total - Math.max(0, x.have))) < 1), oil);
  ok('shortFull covers all of it', oil.every(x=>Math.abs(x.shortFull - Math.max(0, x.total + x.newO + x.stock - Math.max(0, x.have))) < 1), oil);
  await ev(`(()=>{ render(); })()`); await o.page.waitForTimeout(300);
  const oc = await ev(`(()=>{ const rows = [...document.querySelectorAll('.prp-oil')]; return rows.map(r=>r.innerText); })()`);
  ok('oil card: "for orders", litres beside cans, new orders shown apart', oc.length && oc.some(x=>/for orders/.test(x)) && oc.some(x=>/New orders \(not accepted\)/.test(x)) && oc.some(x=>/= [\d,.]+ L/.test(x)), oc);
  if(SHOT){ await ev(`[...document.querySelectorAll('.prp-oil')][0].scrollIntoView()`); await o.page.waitForTimeout(150); await o.page.screenshot({ path: SHOT + '/r164_oil.png' }); }
  ok('fmtCansL: cans + litres; nothing = "0 L"', await ev(`fmtCansL(0, 'Olive Oil') === '0 L' && fmtCansL(0, 'Mustard Oil') === '0 L' && /^8 cans \\+ 30(\\.00)? L = 310 L$/.test(fmtCansL(310000, 'Olive Oil')) && fmtCansL(12500, 'Mustard Oil') === '12.5 L'`), await ev(`[fmtCansL(310000, 'Olive Oil'), fmtCansL(12500, 'Mustard Oil')]`));

  // ---- 5. words + What's new
  ok('new words in Hindi and Urdu', await ev(`['for orders','changeover','New orders (not accepted)','Low-stock batches','To cover all of it','Stock covers all of it','Not enough time in the shift — moved to the next working day'].every(k=>I18N.hi[k] && I18N.ur[k])`));
  ok("What's new has preview189 with hi / ur", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview189'); return !!e && e.items.length >= 2 && e.items.every(i=>I18N.hi[i.t] && I18N.ur[i.t]); })()`));
  ok('no page errors', !o.errs.length, o.errs);
  console.log(`RESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(2); });
