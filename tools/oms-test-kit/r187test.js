// Round 187: production plan -- (1) a kept (approved) row is cut by every filling since the day was saved, not only today's;
// (2) stock is planned ahead only for regular items (planRegOrders orders in 60 days); (3) "Plan updated" note (plan card + TV).
// node r187test.js FILE [SHOTDIR]
const { openOms } = require('./harness.js'); const fs = require('fs');
const SETUP = eval('(' + fs.readFileSync(__dirname + '/r156test.js', 'utf8').match(/const SETUP = (\(extra\)=>`[\s\S]*?`);/)[1] + ')');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,700):''));} };
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1, viewport: SHOT ? { width:390, height:844 } : undefined }); const ev=o.ev, pg=o.page;
  const SET = extra=>`localStorage.setItem('oms:planSet', JSON.stringify(Object.assign({ planSwitchHour:24, planShiftStart:0, planShiftEnd:24, planBreakMin:0, planLunchAt:12, planRestMin:0 }, ${extra || '{}'})))`;
  await ev(SET());
  await o.login('a1'); await pg.waitForTimeout(400);
  await ev(SETUP(`{ planPins:[], planApproveHour:23.5 }`)); await ev(`saveMachineSettings(Object.assign({}, S.attendanceSettings))`); await pg.waitForTimeout(300);
  ok('build is preview212 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 212 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  const T = await ev(`localDateKey(Date.now())`), T1 = await ev(`ppNextWorkingDay(localDateKey(Date.now()))`);
  const RESET = `_ppMemo = { key:null }; _tvPlanMemo = { key:null }; _ppSalesMemo = { key:null, val:null };`;
  const KEYS = `(p, d)=>p.days[d].fill.map(r=>r.key)`;
  const sumFill = `(p, k)=>[0,1,2].reduce((s, d)=>s + p.days[d].fill.filter(r=>r.key === k).reduce((a, r)=>a + r.qty, 0), 0)`;

  // ---- 1. regular items
  ok('setting planRegOrders: default 3, kept within 0..30', await ev(`planRules().planRegOrders === 3 && PLAN_DEFAULTS.planRegOrders === 3`));
  const n60 = await ev(`ppOrders60()`);
  ok('ppOrders60 counts orders of the last 60 days per item', n60['Castor Oil__100ml'] === 6 && n60['Almond Oil__50ml'] === 1 && n60['Castor Oil__200ml'] === 3 && n60['Olife__1L'] === 1 && n60['Olife__500ml'] === 1, n60);
  ok('ppRegular: 3+ orders = regular', await ev(`ppRegular('Castor Oil__200ml') && !ppRegular('Almond Oil__50ml') && ppRegular('Almond Oil__50ml', Object.assign({}, planRules(), { planRegOrders:0 }))`));
  const alerts0 = await ev(`JSON.stringify(getStockAlerts())`);
  const P3 = await ev(`(()=>{ ${RESET} const p = buildProductionPlan(localDateKey(Date.now())); const f = ${sumFill}; return { alm:f(p, 'Almond Oil__50ml'), cas:f(p, 'Castor Oil__100ml'), c200:f(p, 'Castor Oil__200ml'), o5:f(p, 'Olife__500ml'), nr:p.notReg }; })()`);
  ok('a low-stock item with 1 order in 60 days gets no batch (not in the plan)', P3.alm === 0, P3);
  ok('a regular low-stock item still gets its batch', P3.cas > 0 && P3.c200 > 0, P3);
  ok('an item that is not regular but has an open order: only the order (100), not the shelf (+20)', P3.o5 === 100, P3);
  ok('plan.notReg lists them with their order count', P3.nr.some(x=>x.key === 'Almond Oil__50ml' && x.n === 1) && P3.nr.some(x=>x.key === 'Olife__500ml'), P3.nr);
  await ev(SET(`{ planRegOrders:0 }`));
  const P0 = await ev(`(()=>{ ${RESET} const p = buildProductionPlan(localDateKey(Date.now())); const f = ${sumFill}; return { alm:f(p, 'Almond Oil__50ml'), o5:f(p, 'Olife__500ml'), nr:p.notReg }; })()`);
  ok('setting 0 = every item as before (batch back, shelf filled too)', P0.alm > 0 && P0.o5 >= 120 && P0.nr.length === 0, P0);
  ok('low-stock alerts are the same either way', (await ev(`JSON.stringify(getStockAlerts())`)) === alerts0);
  await ev(SET()); await ev(RESET);
  // rules card
  await ev(`(()=>{ S.view='plan'; S.ppDay=0; render(); openPlanTool('rules'); })()`); await pg.waitForTimeout(400);
  const ru = await ev(`(()=>{ const s = document.getElementById('prRegOrders'); return s ? { v:s.value, txt:s.closest('.prp-rcap').innerText } : null; })()`);
  ok('Planning rules: "Plan stock ahead only for regular items" with 3 selected', ru && ru.v === '3' && /regular items/.test(ru.txt) && /orders in 60 days/.test(ru.txt), ru);
  await ev(`(()=>{ document.getElementById('prRegOrders').value = '4'; document.getElementById('prSave').click(); })()`); await pg.waitForTimeout(400);
  ok('saving the rules saves planRegOrders', await ev(`planRules().planRegOrders === 4 && (__db.get('attendanceSettings').get('current') || {}).planRegOrders === 4`));
  await ev(`(()=>{ const k = { planRegOrders:3, planSwitchHour:24, planShiftStart:0, planShiftEnd:24, planBreakMin:0, planLunchAt:12, planRestMin:0 }; Object.assign(S.attendanceSettings, k); return saveMachineSettings(k); })()`); // the form saves every rule (its hour lists have no 24) await pg.waitForTimeout(200); await ev(`closeModal()`); await ev(RESET);
  await ev(`(()=>{ S.view='plan'; S.ppDay=0; render(); })()`); await pg.waitForTimeout(300);
  const nrc = await ev(`(()=>{ const e = document.querySelector('.prp-noreg'); return e ? e.innerText : null; })()`);
  ok('admin plan card: "Not planned ahead" note names the items', nrc && /Not planned ahead/.test(nrc) && /Almond Oil 50ml \(1\)/.test(nrc) && /alert still shows/.test(nrc), nrc);
  if(SHOT){ await ev(`document.querySelector('.prp-noreg').scrollIntoView({ block:'center' })`); await pg.waitForTimeout(150); await pg.screenshot({ path: SHOT + '/r187_noreg.png' }); }

  // ---- 2. kept rows cut by every filling since the day was saved
  const PIN = (pins, log, ready)=>`(()=>{ const n = Date.now(), H = 36e5; S.attendanceSettings = Object.assign({}, S.attendanceSettings, { planPins: ${pins} });
    S.activityLog = ${log}; S.readyStock = Object.assign({}, S.readyStock, ${ready || `{ 'Castor Oil__100ml':400 }`}); ${RESET}
    const p = buildProductionPlan(localDateKey(n)); const g = d=>p.days[d].fill.filter(r=>r.key === 'Castor Oil__100ml').map(r=>({ q:r.qty, extra:!!r.extra })); return { d0:g(0), d1:g(1), all:p.days[0].fill.map(r=>[r.key, r.qty, !!r.extra, !!r.man]) }; })()`;
  const fillAgo = h=>`[{ id:'f1', kind:'filling', key:'Castor Oil__100ml', qty:300, at:n - ${h} * H, method:'manual' }]`;
  const A1 = await ev(PIN(`[{ day:'${T}', at:n - 16 * H, rows:[{ k:'Castor Oil__100ml', q:300, v:'', b:1, t:0 }] }]`, fillAgo(15)));
  ok('approved yesterday evening, filled the same evening: the row is gone today (was "kept from the approved plan")', A1.d0.length === 0, A1);
  const A2 = await ev(PIN(`[{ day:'${T}', rows:[{ k:'Castor Oil__100ml', q:300, v:'', b:1, t:0 }] }]`, fillAgo(15)));
  ok('an old pin (no "at") keeps the old rule (only today\'s filling counts)', A2.d0.length === 1 && A2.d0[0].q === 300 && A2.d0[0].extra, A2);
  const A3 = await ev(PIN(`[{ day:'${T}', at:n - 1 * H, rows:[{ k:'Castor Oil__100ml', q:300, v:'', b:1, t:0 }] }]`, fillAgo(15)));
  ok('a filling BEFORE the day was saved does not cut it', A3.d0.length === 1 && A3.d0[0].q === 300, A3);
  const A4 = await ev(PIN(`[{ day:'${T}', at:n - 16 * H, rows:[{ k:'Castor Oil__100ml', q:200, v:'', b:1 }] }, { day:'${T1}', at:n - 16 * H, rows:[{ k:'Castor Oil__100ml', q:200, v:'', b:1 }] }]`, fillAgo(2)));
  ok('one filling is used once: today 200 done, tomorrow keeps 100 of 200', A4.d0.length === 0 && A4.d1.length === 1 && A4.d1[0].q === 100, A4);
  const A5 = await ev(PIN(`[{ day:'${T}', at:n - H, rows:[{ k:'Almond Oil__50ml', q:500, v:'', b:1 }] }]`, `[]`));
  ok('a kept batch row of an item that is not regular (no order) is dropped', !A5.all.some(r=>r[0] === 'Almond Oil__50ml'), A5);
  const A6 = await ev(PIN(`[{ day:'${T}', at:n - H, rows:[{ k:'Almond Oil__50ml', q:500, v:'', b:1, m:1 }] }]`, `[]`));
  ok('... unless the admin added it by hand (m:1): kept, and stays "by hand" when saved again', A6.all.some(r=>r[0] === 'Almond Oil__50ml' && r[1] === 500 && r[3]) && await ev(`(()=>{ ${RESET} const p = buildProductionPlan(localDateKey(Date.now())); const r = p.days[0].fill.find(x=>x.key === 'Almond Oil__50ml'); return !!r && ppRowPin(r, localDateKey(Date.now())).m === 1; })()`), A6);
  const sv = await ev(`(async()=>{ const n = Date.now(); await ppSavePinDay('${T1}', { rows:[{ k:'Castor Oil__100ml', q:10, v:'', b:1 }] }); const p = ppPinDay('${T1}'); return p ? p.at - n : null; })()`);
  ok('ppSavePinDay stores when it was saved (at)', sv != null && sv >= 0 && sv < 5000, sv);
  await ev(`(()=>{ S.attendanceSettings.planPins = []; S.activityLog = []; S.readyStock['Castor Oil__100ml'] = 0; ${RESET} return saveMachineSettings({ planPins:[] }); })()`); await pg.waitForTimeout(300);

  // ---- 3. "Plan updated" note
  const st0 = await ev(`({ r:__dbStats.reads, w:__dbStats.writes, l:__dbStats.listens })`);
  await ev(`(()=>{ localStorage.removeItem('oms:planChg'); localStorage.removeItem('oms:planChgSnap'); _ppChgSnap = null; S.view='plan'; S.ppDay=0; ${RESET} render(); render(); })()`); await pg.waitForTimeout(200);
  ok('first look: no note (baseline only)', (await ev(`ppChgLog().length`)) === 0 && !(await ev(`!!document.querySelector('.prp-chg')`)));
  await ev(`(()=>{ ${RESET} render(); })()`);
  ok('nothing happened: still no note', (await ev(`ppChgLog().length`)) === 0);
  await ev(`(()=>{ const n = Date.now(); S.orders = S.orders.concat([{ id:'nv', orderNumber:'NV1', customerName:'Verma Traders', status:'processing', stockDeducted:true, createdAt:n, dispatchOn:localDateKey(n), items:[{ key:'Olife__1L', name:'Olife', size:'1L', qty:800 }] }]); S.readyStock = Object.assign({}, S.readyStock, { 'Olife__1L':-300 }); ${RESET} render(); })()`); await pg.waitForTimeout(200);
  const N1 = await ev(`ppChgLog()[0] || null`);
  ok('new order: a note with the cause and the new rows', N1 && N1.c[0].k === 'new' && N1.c[0].n === 'Verma Traders' && N1.add.some(x=>x.k === 'Olife__1L' && x.l === 'fill'), N1);
  const c1 = await ev(`(()=>{ const e = document.querySelector('.prp-chg'); return e ? e.innerText : null; })()`);
  ok('plan card: "Plan updated <time> — New order: Verma Traders → + Olife 1L (Filling) …"', c1 && /Plan updated \d{1,2}:\d\d [AP]M/.test(c1) && /New order: Verma Traders/.test(c1) && /\+ Olife 1L \(Filling\) 300 pc/.test(c1) && !/off this plan/.test(c1) && (!/− /.test(c1) || /moved to a later day/.test(c1)), c1);
  if(SHOT){ await ev(`document.querySelector('.prp-chg').scrollIntoView({ block:'center' })`); await pg.waitForTimeout(150); await pg.screenshot({ path: SHOT + '/r187_note_order.png' }); }
  await ev(`(()=>{ const n = Date.now(); S.activityLog = S.activityLog.concat([{ id:'rf1', kind:'filling', key:'Olife__1L', qty:300, at:n, method:'manual' }]); S.filledStock = Object.assign({}, S.filledStock, { 'Olife__1L':300 }); ${RESET} render(); })()`); await pg.waitForTimeout(200);
  const N2 = await ev(`ppChgLog()[0] || null`);
  ok('a filling: note "Filling: Olife 1L ×300" and its filling row done', N2 && N2.c.some(x=>x.k === 'fill' && x.key === 'Olife__1L' && x.q === 300) && N2.rem.some(x=>x.k === 'Olife__1L' && x.l === 'fill' && x.done === 1), N2);
  const c2 = await ev(`[...document.querySelectorAll('.prp-chg')].map(e=>e.innerText)`);
  ok('plan card shows the newest first: "✓ Olife 1L — filling done"', c2.length === 2 && /Filling: Olife 1L ×300/.test(c2[0]) && /✓ Olife 1L — filling done/.test(c2[0]) && /New order/.test(c2[1]), c2);
  const len2 = await ev(`ppChgLog().length`);
  await ev(`(()=>{ ${RESET} render(); })()`); await pg.waitForTimeout(100);
  ok('no new cause = no new note', (await ev(`ppChgLog().length`)) === len2);
  await ev(`(()=>{ S.orders = S.orders.filter(x=>x.id !== 'nv'); S.readyStock = Object.assign({}, S.readyStock, { 'Olife__1L':500 }); ${RESET} render(); })()`); await pg.waitForTimeout(200);
  const N3 = await ev(`ppChgLog()[0] || null`);
  ok('order removed (dispatched / deleted): "Order closed" note', N3 && N3.c.some(x=>x.k === 'gone' && x.n === 'Verma Traders'), N3);
  ok('an old note (over 1 hour) is not shown', await ev(`(()=>{ const a = JSON.parse(localStorage.getItem('oms:planChg')); a.forEach(x=>{ x.at -= 2 * 36e5; }); localStorage.setItem('oms:planChg', JSON.stringify(a)); const n = ppChgLog().length; localStorage.setItem('oms:planChg', JSON.stringify(a.map(x=>Object.assign(x, { at:x.at + 2 * 36e5 })))); return n === 0; })()`));
  // TV
  await ev(`openTvPreview()`); await pg.waitForTimeout(1500);
  const tv = await ev(`(()=>{ const e = document.querySelector('.tv-side .tv-pchg'); if(!e) return null; const r = e.getBoundingClientRect(); return { txt:e.innerText, h:r.height, fs:parseFloat(getComputedStyle(e).fontSize) }; })()`);
  ok('TV plan side: the latest "Plan updated" line (at most 2 lines high)', tv && /Plan updated/.test(tv.txt) && /Order closed: Verma Traders/.test(tv.txt) && tv.h <= tv.fs * 1.25 * 2 + 16, tv || await ev(`({ side: !!document.querySelector('.tv-side'), log: ppChgLog().length, d: (tvPlanToday() || {}).day0, notes: ppChgNotesFor(localDateKey(Date.now())).length, txt: document.querySelector('.tv-side') ? document.querySelector('.tv-side').innerText.slice(0, 300) : '' })`));
  if(SHOT){ await ev(`document.fullscreenElement ? document.exitFullscreen().catch(()=>{}) : null`); await pg.waitForTimeout(300); await pg.setViewportSize({ width:1366, height:768 }); await pg.waitForTimeout(1500); const el = await pg.$('.tv-side'); await el.screenshot({ path: SHOT + '/r187_tv.png' }); }
  await ev(`exitTvPreview()`); await pg.waitForTimeout(300);
  const st1 = await ev(`({ r:__dbStats.reads, w:__dbStats.writes, l:__dbStats.listens })`);
  ok('the notes cost 0 reads, 0 writes, no new listener', st1.r === st0.r && st1.w === st0.w && st1.l === st0.l, { st0, st1 });

  // ---- 4. words + What's new
  ok('new words in Hindi and Urdu', await ev(`['Plan updated','Order accepted','Order changed','Order closed','filling done','packing done','not needed now','moved to a later day','Not planned ahead','Plan stock ahead only for regular items','orders in 60 days (0 = every item)','Their low-stock alert still shows.','fewer than {n} orders in 60 days, so only what an order needs is made:'].every(k=>I18N.hi[k] && I18N.ur[k])`));
  ok("What's new has preview212 with hi / ur", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview212'); return !!e && e.items.length === 3 && e.items.every(i=>OI[i.ico] && I18N.hi[i.t] && I18N.ur[i.t]); })()`));
  ok('no page errors', !o.errs.length, o.errs);
  console.log(`RESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(2); });
