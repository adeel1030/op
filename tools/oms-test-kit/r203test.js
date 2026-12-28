// Round 203: the work for the day is chosen in the app (dayWork) and leads the plan; work factor 25-100%; report: plan work and other work apart.
// node r203test.js FILE [SHOTDIR]
const { openOms } = require('./harness.js'); const fs = require('fs');
const SETUP = eval('(' + fs.readFileSync(__dirname + '/r156test.js', 'utf8').match(/const SETUP = (\(extra\)=>`[\s\S]*?`);/)[1] + ')');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,1100):''));} };
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1, viewport: { width:390, height:844 } }); const ev=o.ev, pg=o.page;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:23, planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13, planRestMin:0, planRegOrders:0 }))`);
  await o.login('a1'); await pg.waitForTimeout(300);
  await ev(SETUP(`{ planPins:[], planEffMode:'off', planApproveHour:23.5 }`)); await ev(`saveMachineSettings(Object.assign({}, S.attendanceSettings))`); await pg.waitForTimeout(200);
  ok('build is preview228 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 228 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  await ev(`(()=>{ const td = localDateKey(Date.now()), W = [td]; while(W.length < 8) W.push(ppNextWorkingDay(W[W.length - 1])); const base = S.orders.filter(x=>x.status === 'processed'), A = 'Castor Oil__100ml', B = 'Almond Oil__50ml', C = 'Castor Oil__200ml', X = 'Mustard Oil__1L';
    window.T = { W, A, B, C, X, base,
      reset(){ S.orders = base.slice(); S.lowStock = { raw:{}, filled:{}, ready:{} }; S.readyStock = {}; S.activityLog = []; S.attendanceSettings.planPins = []; S.attendanceSettings.dayWork = []; S.filledStock = {}; Object.keys(S.rawMaterial).forEach(c=>{ S.rawMaterial[c] = 9e6; }); CATALOG_FLAT.forEach(i=>{ if(i.rawCat) S.rawMaterial[i.rawCat] = 9e6; }); T.O(A, 100, 4); T.O(B, 120, 4); T.O(C, 60, 0); },
      O(k, q, d, x){ const n = S.orders.length; S.readyStock[k] = (S.readyStock[k] || 0) - q; S.orders.push(Object.assign({ id:'n' + n, orderNumber:'N' + n, customerName:'Party ' + n, status:'processing', stockDeducted:true, createdAt:Date.now() - 36e5 + n, dispatchOn:W[d], items:[{ key:k, name:findItem(k).name, size:findItem(k).size, qty:q }] }, x || {})); return 'n' + n; },
      wl(d, f, p){ const at = Date.now() - 6e5; S.attendanceSettings.dayWork = [{ d:W[d], at, by:'Adeel', f:(f || []).map(r=>({ k:r[0], q:r[1], a:at })), p:(p || []).map(r=>({ k:r[0], q:r[1], a:at })) }]; },
      run(){ _ppMemo = { key:null }; _tvPlanMemo = { key:null }; const p = buildProductionPlan(W[0]); const f = l=>l.map(r=>({ k:r.key, q:r.qty, w:r.waitFill || 0, s:r.slot ? r.slot.from : null, e:r.slot ? r.slot.to : null, t:!!r.told })); return { f0:f(p.days[0].fill), f1:f(p.days[1].fill), p0:f(p.days[0].pack), p1:f(p.days[1].pack), over:p.over, r:Object.fromEntries(p.readyIdx), end:ppAt(W[0], 18), l:[].concat(p.days[2].fill.map(r=>[r.key, r.qty])) }; } }; })()`);
  const go = js=>ev(`(()=>{ T.reset(); ${js}; return T.run(); })()`), ks = l=>l.map(x=>x.k), get = (l, k)=>l.find(x=>x.k === k) || {}, sum = (R, k)=>get(R.f0, k).q + (get(R.f1, k).q || 0);
  const [A, B, C, X] = await ev(`[T.A, T.B, T.C, T.X]`);
  // ---- the plan follows the list
  const P0 = await go('');
  ok('no list: today\'s dispatch first, nothing marked', P0.f0[0].k === C && !P0.f0.some(x=>x.t) && P0.over.join() === '0,0', P0);
  const P1 = await go(`T.wl(0, [[T.X, 90], [T.B, 120]])`);
  ok('the chosen items come first, in the chosen order, whole; the order of today follows', ks(P1.f0).slice(0, 2).join() === [X, B].join() && get(P1.f0, X).q === 90 && get(P1.f0, B).q === 120 && P1.f0[0].t && ks(P1.f0).includes(C) && !get(P1.f0, C).t, P1);
  ok('they start in that order and do not overlap on one line', P1.f0[0].s <= P1.f0[1].s && P1.f0[1].s < get(P1.f0, C).s, P1.f0);
  ok('an item chosen for an order is not planned twice', sum(P1, B) === 120 && !P1.l.some(x=>x[0] === B), P1);
  const P2 = await go(`T.wl(0, [[T.B, 50]])`);
  ok('fewer than the order needs: the chosen 50 first, the rest is still planned', P2.f0[0].k === B && P2.f0.concat(P2.f1).filter(x=>x.k === B).reduce((a, x)=>a + x.q, 0) + P2.l.filter(x=>x[0] === B).reduce((a, x)=>a + x[1], 0) === 120, P2);
  const P3 = await go(`T.wl(0, [[T.X, 90]]); S.activityLog = [{ id:'a', kind:'filling', key:T.X, qty:30, at:Date.now() - 1e5 }, { id:'b', kind:'filling', key:T.X, qty:25, at:Date.now() - 9e5 }]`);
  ok('what is filled after it was chosen comes off (30), an earlier filling does not', get(P3.f0, X).q === 60, P3.f0);
  const P4 = await go(`T.wl(0, [[T.X, 90]]); S.activityLog = [{ id:'a', kind:'filling', key:T.X, qty:95, at:Date.now() - 1e5 }]`);
  ok('all of it filled: it leaves the plan', !ks(P4.f0).includes(X), P4.f0);
  const P5 = await go(`T.wl(0, [[T.X, 40000], [T.B, 120]])`);
  ok('a list longer than the day: all of it stays, inside the shift; over says how much', get(P5.f0, X).q === 40000 && get(P5.f0, B).q === 120 && P5.over[0] > 1 && P5.f0.filter(x=>x.t).every(x=>x.e <= P5.end + 6e4), P5);
  const P5b = await go(`T.wl(0, [[T.X, 40000], [T.C, 60]])`);
  ok('an order behind a list that is too long is not promised for today', P5b.r.n16 >= 1 || Object.values(P5b.r).some(v=>v >= 1), P5b.r);
  const P6 = await go(`T.wl(1, [[T.X, 90]])`);
  ok('a list for the next working day leaves today as it is', JSON.stringify(P6.f0.map(x=>[x.k, x.q])) === JSON.stringify(P0.f0.map(x=>[x.k, x.q])) && P6.f1[0].k === X && P6.f1[0].t, P6);
  const P7 = await go(`S.attendanceSettings.planPins = [{ day:T.W[0], at:Date.now() - 9e5, ok:{ at:Date.now() - 9e5, by:'Auto', auto:true }, rows:[{ k:T.X, q:300, v:'', b:1, m:1 }, { k:T.A, q:100, v:'' }] }]; T.wl(0, [[T.X, 90]])`);
  ok('over an approved plan: the list decides the item (90, not 390), the other kept rows stay after it', get(P7.f0, X).q === 90 && P7.f0[0].k === X && ks(P7.f0).includes(A), P7);
  // ---- packing
  const P8 = await go(`S.filledStock = { [T.A]:300, [T.B]:60, [T.X]:30 }; T.wl(0, [], [[T.X, 50], [T.A, 80]])`);
  ok('packing: chosen first in order; 30 filled of 50 = 20 waiting; the rest of the order is still planned', ks(P8.p0).slice(0, 2).join() === [X, A].join() && get(P8.p0, X).w === 20 && get(P8.p0, A).q === 100 && get(P8.p0, B).q >= 60, P8.p0);
  const P9 = await go(`S.filledStock = { [T.A]:300 }; T.wl(0, [], [[T.A, 80]]); S.activityLog = [{ id:'a', kind:'packaging', key:T.A, qty:80, at:Date.now() - 1e5 }]; S.filledStock[T.A] = 220; S.readyStock[T.A] += 80`);
  ok('packed since: off the list, the 20 left of the order stay', get(P9.p0, A).q === 20 && !get(P9.p0, A).t, P9.p0);
  // ---- never loses an order's work: random lists
  const rnd = await ev(`(()=>{ let bad = [], s = 7; const r = n=>{ s = (s * 16807) % 2147483647; return s % n; }, K = CATALOG_FLAT.map(i=>i.key);
    for(let i = 0; i < 150; i++){ T.reset(); for(let j = 0; j < 5; j++) T.O(K[r(K.length)], 12 + r(400), r(6)); K.forEach(k=>{ if(r(3) === 0) S.filledStock[k] = r(300); });
      T.wl(r(2), [...new Set([0,1,2].map(()=>K[r(K.length)]))].map(k=>[k, 1 + r(700)]), [...new Set([0,1].map(()=>K[r(K.length)]))].map(k=>[k, 1 + r(300)]));
      const tot = p=>{ const m = {}; ['fill'].forEach(l=>p.days.forEach(d=>d[l].forEach(x=>{ m[x.key] = (m[x.key] || 0) + x.qty; }))); return m; };
      const w = S.attendanceSettings.dayWork[0], p1 = buildProductionPlan(T.W[0]), p0 = buildProductionPlan(T.W[0], { noList:true }), a = tot(p1), b = tot(p0), di = T.W.indexOf(w.d);
      Object.keys(b).forEach(k=>{ if((a[k] || 0) < b[k]) bad.push([i, 'less', k, a[k], b[k]]); });
      w.f.forEach((x, n)=>{ const rows = p1.days[di].fill, y = rows.findIndex(z=>z.key === x.k); if(y !== n || rows[y].qty < x.q || !rows[y].told) bad.push([i, 'row', x, y, rows[y] && rows[y].qty]); });
      w.p.forEach((x, n)=>{ const rows = p1.days[di].pack, y = rows.findIndex(z=>z.key === x.k); if(y !== n || rows[y].qty < x.q) bad.push([i, 'pack', x, y, rows[y] && rows[y].qty]); });
      [0, 1].forEach(d=>{ const c = {}; p1.days[d].fill.forEach(z=>{ c[z.key] = (c[z.key] || 0) + 1; }); Object.keys(c).forEach(k=>{ if(c[k] > 1) bad.push([i, 'twice', k]); }); }); }
    return bad.slice(0, 5); })()`);
  ok('150 random lists: whole, on top, in order; no order work lost; no item twice on a day', rnd.length === 0, rnd);
  // ---- work factor
  const eff = await ev(`(()=>{ const L = [[.35,1],[.3,1],[.28,1],[.33,1],[.29,1]].map((x, i)=>({ d:'2026-12-0' + (i + 1), ef:1, ep:1, rf:x[0], rp:x[0], ff:1, fp:1, dn:0, fin:1 })); const f = l=>{ S.attendanceSettings.planDayLog = l; return ppEffNow(Object.assign({}, planRules(), { planEffMode:'auto' })); };
    const a = f(L), b = f(L.map((x, i)=>i ? x : Object.assign({}, x, { rf:0, rp:0 }))), c = f(L.map(x=>Object.assign({}, x, { ef:.31, ep:.31, rf:1, rp:1 }))), d = f(L.map(x=>Object.assign({}, x, { rf:.1, rp:.1 }))); S.attendanceSettings.planDayLog = []; return [a, b, c, d]; })()`);
  ok('days with 28-35% done count now: 5 days, factor 31%', eff[0].nf === 5 && eff[0].f === 0.31, eff);
  ok('a day with no work does not count; it stays at 31% once the plan fits; never under 25%', eff[1].nf === 4 && eff[1].f === 1 && eff[2].f === 0.31 && eff[3].f === 0.25, eff);
  const ov = await ev(`(()=>{ T.reset(); T.wl(0, [[T.X, 40000]]); S.attendanceSettings.planSnap = null; syncPlanSnap(); const s = S.attendanceSettings.planSnap, rate = ppRateFor('fill', findItem(T.X), planRules()).rate; S.activityLog = [{ id:'q', kind:'filling', key:T.X, qty:Math.round((40000 / rate - s.ov[0]) * rate), at:Date.now() }]; const e = ppDayLogEntry(s, true); return [s.ov, s.wl > 0, e.rf]; })()`);
  ok('a list three times the day does not pull the factor down (a full day\'s work = about 100%)', ov[0][0] > 1 && ov[1] && ov[2] > 0.85 && ov[2] < 1.15, ov);
  // ---- report
  const rep = await ev(`(()=>{ T.reset(); const td = T.W[0]; S.activityLog = [{ id:'1', kind:'filling', key:T.A, qty:167, at:Date.now() - 1e5 }, { id:'2', kind:'filling', key:T.X, qty:706, at:Date.now() - 1e5 }]; S.attendanceSettings.planSnap = { day:td, at:Date.now(), f:{ [T.A]:1000 }, p:{}, fDone:{}, pDone:{}, go:[], wl:0 }; const R = planReport(); return { d:R.fill.doneOfPlan, x:R.fill.extra, a:R.fill.done, p:R.fill.pct, t:planReportText(R), h:planReportHtml() }; })()`);
  ok('report: 167 of the plan (17%), 706 outside it, 873 in all', rep.d === 167 && rep.x === 706 && rep.a === 873 && rep.p === 17 && /167 pc \/ plan 1,000 \(17%\)\n\+ 706 pc outside the plan = 873 pc/.test(rep.t) && /Made outside the plan/.test(rep.h), rep.t);
  const re = await ev(`(()=>{ T.reset(); S.attendanceSettings.planSnap = null; syncPlanSnap(); const a = S.attendanceSettings.planSnap, n = syncPlanSnap(); T.wl(0, [[T.X, 90]]); const y = syncPlanSnap(), b = S.attendanceSettings.planSnap, z = syncPlanSnap(); return [a.f[T.X] || 0, n, y, b.f[T.X], z]; })()`);
  ok('a list chosen later in the day: the day is measured against it (saved once)', re[0] === 0 && re[1] === false && re[2] === true && re[3] === 90 && re[4] === false, re);
  // ---- the window
  await ev(`(()=>{ T.reset(); S.lowStock.ready[T.X] = 60; S.activityLog = [1,2,3].map(i=>({ id:'u' + i, kind:'filling', key:T.A, qty:1200, at:Date.now() - i * 864e5 })); saveMachineSettings({ dayWork:[{ d:localDateKey(Date.now() - 3 * 864e5), at:Date.now() - 3 * 864e5, by:'Adeel', f:[{ k:'Olife__500ml', q:80, a:Date.now() - 3 * 864e5 }], p:[] }] }); S.view = 'plan'; S.ppDay = 0; render(); })()`); await pg.waitForTimeout(400);
  const c0 = await ev(`document.querySelector('.wl-card') && document.querySelector('.wl-card').innerText`);
  ok('plan page: the card asks for today\'s work', /Work for today/.test(c0 || '') && /Choose the work/.test(c0) && /Not chosen yet/.test(c0), c0);
  await ev(`document.querySelector('[data-wl-open]').click()`); await pg.waitForTimeout(400);
  const w1 = await ev(`(()=>{ const b = document.querySelector('.wl-box'); return { t:b.innerText, s:[...b.querySelectorAll('.wl-sec')].map(e=>e.innerText), k:[...b.querySelectorAll('.wl-r')].map(e=>e.dataset.wl), over:document.documentElement.scrollWidth - innerWidth, bo:b.scrollWidth - b.clientWidth }; })()`);
  ok('window: what is left from the last list, orders by day, low stock; fits the phone', w1.s.join('|') === 'Left from the last list|Orders|Stock' && w1.k[0] === 'Olife__500ml' && w1.k[1] === C && w1.k.includes(X) && w1.over <= 0 && w1.bo <= 1, w1);
  const tap = k=>ev(`document.querySelector('.wl-r[data-wl="${k}"] [data-wl-t]').click()`), sumT = ()=>ev(`[document.querySelector('.wl-sum').innerText, document.querySelector('.wl-warn').hidden ? '' : document.querySelector('.wl-warn').innerText, [...document.querySelectorAll('.wl-r.on')].map(e=>e.dataset.wl + ':' + e.querySelector('.wl-n').textContent)]`);
  await tap(X); await tap(A); let q = await sumT();
  ok('tap order = work order (1, 2); the order that goes today is named as missing', q[2].includes(X + ':1') && q[2].includes(A + ':2') && /not in your list/.test(q[1]) && /Castor Oil 200/.test(q[1]), q);
  await ev(`(()=>{ const e = document.querySelector('.wl-r[data-wl="${X}"] [data-wl-p]'); e.value = 3000; e.dispatchEvent(new Event('input')); })()`); q = await sumT();
  ok('more than a usual day is said (about 1,200 pc)', /More than a usual day: about 1,200 pc/.test(q[0].replace(/\s+/g, ' ')), q[0]);
  if(SHOT){ await pg.waitForTimeout(300); await pg.screenshot({ path: SHOT + '/r203_pick.png' }); }
  await ev(`(()=>{ const e = document.querySelector('.wl-r[data-wl="${X}"] [data-wl-p]'); e.value = 90; e.dispatchEvent(new Event('input')); document.getElementById('wlMiss').click(); })()`); q = await sumT();
  ok('"Add" puts it in the list', q[1] === '' && q[2].includes(C + ':3'), q);
  const wr = await ev(`(()=>{ const n = __dbStats.writes, r = __dbStats.reads; document.getElementById('wlSave').click(); return [n, r]; })()`); await pg.waitForTimeout(500);
  const sv = await ev(`({ w:(__db.get('attendanceSettings').get('current').dayWork || []).slice(-1)[0], n:__dbStats.writes, r:__dbStats.reads, open:!!document.querySelector('.wl-box'), card:document.querySelector('.wl-card').innerText, rows:[...document.querySelectorAll('.prp-lane')][0].innerText })`);
  ok('saved in one write: order, pieces, by whom; the window closes', sv.w && sv.w.f.map(x=>x.k).join() === [X, A, C].join() && sv.w.f[0].q === 90 && sv.w.by && sv.n - wr[0] === 1 && !sv.open, sv);
  ok('plan page: who chose it, 0/3 done, rows marked', /Chosen by/.test(sv.card) && /0\/3 items done/.test(sv.card) && /In the work list/.test(sv.rows), [sv.card, sv.rows.slice(0, 200)]);
  if(SHOT){ await pg.waitForTimeout(200); await pg.screenshot({ path: SHOT + '/r203_plan.png' }); }
  const tv = await ev(`(()=>{ const h = tvHtml(); const d = document.createElement('div'); d.innerHTML = h; const r = [...d.querySelectorAll('.tv-pfill .tv-row')]; return [d.querySelector('.tv-pfill .tv-pby') && d.querySelector('.tv-pfill .tv-pby').textContent, r.slice(0, 3).map(e=>e.classList.contains('tv-told') + e.querySelector('b').textContent)]; })()`);
  ok('TV: "Today\'s list" and the three rows on top', /Today's list/.test(tv[0] || '') && tv[1].every(x=>/^true/.test(x)) && /Mustard/.test(tv[1][0]), tv);
  await ev(`openWorkList(T.W[0])`); await pg.waitForTimeout(300); await ev(`document.getElementById('wlClear').click()`); await pg.waitForTimeout(300); await ev(`[...document.querySelectorAll('button')].filter(b=>/^(Yes|OK|Remove|Confirm)/i.test(b.innerText.trim())).pop().click()`); await pg.waitForTimeout(400);
  ok('Remove the list: back to the automatic plan', await ev(`!wlOf(T.W[0]) && !buildProductionPlan(T.W[0]).days[0].fill.some(r=>r.told)`));
  // ---- manager
  const mg = await ev(`(()=>{ const u = S.currentUser, c = Object.assign({}, S.attendanceSettings); const t = r=>{ S.currentUser = Object.assign({}, u, { role:r }); return wlCan(); }; const a = t('manager'); S.attendanceSettings = Object.assign({}, c, { dayWorkMgr:true }); const b = t('manager'), f = t('filling'); S.currentUser = u; S.attendanceSettings = c; return [a, b, f, wlCan()]; })()`);
  ok('manager only when the admin switched it on; a filling login never', mg.join() === 'false,true,false,true', mg);
  const rf = await ev(`(async()=>{ const g = saveMachineSettings; const old = JSON.stringify((S.attendanceSettings || {}).dayWork); saveMachineSettings = p=>{ S.attendanceSettings = Object.assign({}, S.attendanceSettings, p); return Promise.resolve(false); }; const r = await wlSave(T.W[0], { f:[{ k:T.X, q:5, a:1 }], p:[] }); saveMachineSettings = g; return [r, JSON.stringify(S.attendanceSettings.dayWork) === old]; })()`);
  ok('a refused save says so and puts the old list back', rf[0] === false && rf[1] === true, rf);
  const errs = o.errs.filter(e=>!/ERR_|net::|Failed to load/.test(String(e)));
  ok('no page errors', errs.length === 0, errs.slice(0, 3));
  console.log(`RESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(0);
})().catch(e=>{ console.error(e); process.exit(1); });
