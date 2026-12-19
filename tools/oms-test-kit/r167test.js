// Round 167: "Why?" on every plan row, Min stock suggestions (days of sales, admin applies), Weekly scorecard
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,700):''));} };
const SEED = `(()=>{
  const n = Date.now(), DAY = 864e5, today = localDateKey(n), dk = i=>localDateKey(n - i * DAY);
  const it = k=>findItem(k), O = (id, key, qty, st, dOn, ago, more)=>{ const x = it(key); return Object.assign({ id, orderNumber:id.toUpperCase(), customerName:'Party ' + id.toUpperCase(), status:st, stockDeducted: st !== 'pending', createdAt:n - ago * DAY, dispatchOn:dOn || null, items:[{ key, name:x.name, size:x.size, qty }] }, more || {}); };
  const L = [];
  for(let i = 0; i < 10; i++) L.push(O('s' + i, 'Castor Oil__100ml', 60, 'processed', dk(20 + (i % 5)), 20 + (i % 5), { processedAt:n - (20 + (i % 5)) * DAY }));   // fast seller, old sales
  L.push(O('b1', 'Almond Oil__50ml', 40, 'processed', dk(15), 15, { processedAt:n - 15 * DAY }));                                                         // slow seller
  // dispatch this week: 4 sent, one 2 days late; last week 2 sent on time
  L.push(O('w1', 'Olife__1L', 6, 'processed', dk(5), 6, { processedAt:n - 5 * DAY }));
  L.push(O('w2', 'Olife__1L', 6, 'processed', dk(4), 6, { processedAt:n - 4 * DAY }));
  L.push(O('w3', 'Olife__1L', 6, 'processed', dk(3), 6, { processedAt:n - 1 * DAY }));
  L.push(O('w4', 'Olife__1L', 6, 'processed', dk(2), 6, { processedAt:n - 2 * DAY }));
  L.push(O('v1', 'Olife__1L', 6, 'processed', dk(9), 9, { processedAt:n - 9 * DAY }));
  L.push(O('v2', 'Olife__1L', 6, 'processed', dk(10), 10, { processedAt:n - 10 * DAY }));
  // open work: today's order (fill + pack)
  L.push(O('t1', 'Castor Oil__200ml', 40, 'processing', today, 0.2));
  S.orders = L;
  S.readyStock = { 'Castor Oil__200ml':-40, 'Castor Oil__100ml':0, 'Almond Oil__50ml':0, 'Olife__1L':100, 'Mustard Oil__1L':10 };
  S.filledStock = {}; S.rawMaterial = { 'Castor Oil':1e8, 'Almond Oil':1e8, 'Mustard Oil':1e8, 'Olive Oil':1e8 };
  S.lowStock = { raw:{}, filled:{}, ready:{ 'Mustard Oil__1L':50 } }; S.activityLog = [{ kind:'filling', key:'Castor Oil__200ml', qty:30, at:n - DAY }, { kind:'packaging', key:'Castor Oil__200ml', qty:24, at:n - DAY }];
  const log = [3, 2, 1].map(i=>({ d:dk(i), ef:1, ep:1, rf:0.8, rp:0.9, ff:1, fp:1, dn:0, fin:1 })).concat([{ d:dk(4), ef:1, ep:1, rf:0.2, rp:0.2, ff:1, fp:1, dn:1, fin:1 }, { d:dk(9), ef:1, ep:1, rf:0.7, rp:0.7, ff:1, fp:1, dn:0, fin:1 }]);
  S.attendanceSettings = Object.assign({}, S.attendanceSettings, { machineDown:{}, planPins:[], planDayLog:log, planBulk:true, planLowStock:true, planPending:true,
    planRates:{ '100ml':{ f:50, p:300 }, '50ml':{ f:100, p:300 }, '200ml':{ f:40, p:200 }, '1l':{ f:30, p:100 } }, planChgSize:10, planChgOil:30, planDispatchCut:23.5, planEffMode:'off' });
  _ppMemo = { key:null }; _ppRateMemo = { key:null, val:null }; _ppSalesMemo = { key:null, val:null };
  return { today };
})()`;
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev=o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:24, planSameDayHour:24, planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13, planRestMin:0 }))`);
  await o.login('a1'); await o.page.waitForTimeout(400);
  await ev(SEED); await ev(`saveMachineSettings(Object.assign({}, S.attendanceSettings))`); await o.page.waitForTimeout(300);
  ok('build is preview192 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 192 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok('min stock days: fast 7, normal 4, slow 2 by default', await ev(`PLAN_DEFAULTS.planMinFast === 7 && PLAN_DEFAULTS.planMinNormal === 4 && PLAN_DEFAULTS.planMinSlow === 2`));
  // ---- min stock
  const M = await ev(`ppMinSuggest().map(x=>({ k:x.key, cls:x.cls, sug:x.sug, cur:x.cur, diff:x.diff, per:x.per, cs:Number(x.it.caseSize) || 0 }))`);
  const m = k=>M.find(x=>x.k === k) || {};
  const exp = (per, d, cs)=>{ let s = Math.ceil(per * d - 1e-9); if(s > 0 && cs > 1 && s >= cs / 2) s = Math.ceil(s / cs) * cs; return s; };
  ok('Castor 100ml: fast seller, 7 days of sales, whole cases', m('Castor Oil__100ml').cls === 'fast' && m('Castor Oil__100ml').sug === exp(20, 7, m('Castor Oil__100ml').cs) && m('Castor Oil__100ml').sug >= 140, m('Castor Oil__100ml'));
  ok('Almond 50ml: slow seller (one order), 2 days, a few pieces stay pieces (not a full case)', m('Almond Oil__50ml').cls === 'slow' && m('Almond Oil__50ml').sug === 2, m('Almond Oil__50ml'));
  ok('Mustard 1L: min set but no sale in 30 days -> suggests removing it', m('Mustard Oil__1L').cls === 'none' && m('Mustard Oil__1L').sug === 0 && m('Mustard Oil__1L').cur === 50, m('Mustard Oil__1L'));
  await ev(`(()=>{ S.view='plan'; S.ppDay=0; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(300);
  ok('plan tools: Min stock + Weekly scorecard buttons, badge "N to change"', await ev(`(()=>{ const b = document.querySelector('[data-pp-tool="mins"]'), w = document.querySelector('[data-pp-tool="week"]'); return !!b && !!w && /to change/.test(b.innerText); })()`));
  await ev(`(()=>{ if(!__db.get('stock')) __db.set('stock', new Map()); __db.get('stock').set('current', JSON.parse(JSON.stringify({ rawMaterial:S.rawMaterial, filledStock:S.filledStock, readyStock:S.readyStock, lowStock:S.lowStock, watchStock:S.watchStock || { raw:{}, filled:{}, ready:{} } }))); S._lastSyncedStock.lowStock = JSON.parse(JSON.stringify(S.lowStock)); })()`); // the stock doc, as on the server
  const r0 = await ev(`__dbStats.listens`);
  await ev(`openPlanTool('mins')`); await o.page.waitForTimeout(300);
  const MU = await ev(`(()=>{ const c = [...document.querySelectorAll('#ppMins input[data-pm-key]')]; return { n:c.length, on:c.filter(x=>x.checked).map(x=>x.dataset.pmKey), btn:document.getElementById('pmApply').innerText }; })()`);
  ok('window: changed items ticked, "no sale" one not ticked, Apply (N)', MU.on.includes('Castor Oil__100ml') && MU.on.includes('Almond Oil__50ml') && !MU.on.includes('Mustard Oil__1L') && new RegExp('\\(\\s*' + MU.on.length + '\\s*\\)').test(MU.btn), MU);
  if(SHOT) await o.page.screenshot({ path: SHOT + '_mins.png' });
  // change fast days to 3 -> suggestion follows, then apply
  await ev(`(()=>{ const s = document.getElementById('pmFast'); s.value = '3'; s.dispatchEvent(new Event('change')); })()`); await o.page.waitForTimeout(300);
  const sug3 = await ev(`Number(document.querySelector('#ppMins input[data-pm-key="Castor Oil__100ml"]').dataset.pmSug)`);
  ok('days changed (fast 3): the suggestion follows at once', sug3 === exp(20, 3, m('Castor Oil__100ml').cs), sug3);
  const w0 = await ev(`__dbStats.writes`);
  await ev(`document.getElementById('pmApply').click()`); await o.page.waitForTimeout(500);
  const AP = await ev(`({ low:Object.assign({}, S.lowStock.ready), fast:planRules().planMinFast, db:__db.get('attendanceSettings').get('current').planMinFast, w:__dbStats.writes, modal:!!document.querySelector('#ppMins') })`);
  ok('Apply: ticked items saved to min stock, the other kept', AP.low['Castor Oil__100ml'] === sug3 && AP.low['Almond Oil__50ml'] === m('Almond Oil__50ml').sug && AP.low['Mustard Oil__1L'] === 50 && !AP.modal, AP);
  ok('...and the days are saved in the planning rules (shared)', AP.fast === 3 && AP.db === 3 && AP.w > w0, AP);
  ok('...min stock written to the stock doc', await ev(`(()=>{ const d = __db.get('stock').get('current'); return d.lowStock.ready['Castor Oil__100ml'] === ${sug3} && d.lowStock.ready['Mustard Oil__1L'] === 50; })()`));
  ok('no new listeners or reads of their own', (await ev(`__dbStats.listens`)) === r0);
  // ---- Why?
  await ev(`(()=>{ _ppMemo = { key:null }; S.view='plan'; S.ppDay=0; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(300);
  const WB = await ev(`(()=>{ const rows = document.querySelectorAll('.prp-lane .prp-row:not(.prp-oil)').length, b = document.querySelectorAll('[data-pp-why]').length; return { rows, b }; })()`);
  ok('a "Why?" button on every plan row', WB.b > 0 && WB.b === WB.rows, WB);
  const why = async sel=>{ await ev(`(()=>{ const b = ${sel}; if(b) b.click(); })()`); await o.page.waitForTimeout(250); const t = await ev(`(()=>{ const m = document.querySelector('.pw'); return m ? m.innerText : null; })()`); return t; };
  const fT = await why(`[...document.querySelectorAll('[data-pp-why^="fill:"]')].find(b=>/Castor Oil[\\s\\S]*200ml/.test(b.closest('.prp-row').innerText))`);
  ok('Why? (fill, today\'s order): for whom, why first, line, speed and where it comes from, time', fT && /Party T1/.test(fT) && /today's dispatch, so it comes first/.test(fT) && /Line/.test(fT) && /pc\/h/.test(fT) && /set by the admin/.test(fT) && /Time/.test(fT), fT);
  if(SHOT) await o.page.screenshot({ path: SHOT + '_why_fill.png' });
  await ev(`closeModal()`);
  const pT = await why(`document.querySelector('[data-pp-why^="pack:"]')`);
  ok('Why? (pack): today\'s dispatch part must be packed by the transport time', pT && /Today's dispatch part/.test(pT) && /must be packed by/.test(pT) && /11:30 PM/.test(pT), pT);
  await ev(`closeModal()`);
  await ev(`(()=>{ S.ppDay = 1; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(300);
  const lT = await why(`[...document.querySelectorAll('[data-pp-why^="fill:"]')].find(b=>/100ml/.test(b.closest('.prp-row').innerText))`);
  ok('Why? (low-stock batch): ready / min, one batch of N, fast seller, 30-day sales', lT && /Low stock/.test(lT) && /min/.test(lT) && /Bulk batch: full day/.test(lT) && /Fast seller/.test(lT) && /10 orders/.test(lT) && /No order waits for it/.test(lT), lT);
  if(SHOT) await o.page.screenshot({ path: SHOT + '_why_low.png' });
  await ev(`closeModal(); S.ppDay = 0;`);
  // ---- weekly scorecard
  const W = await ev(`(()=>{ const a = ppWeekScore(0), b = ppWeekScore(1); return { a:{ n:a.disp.n, late:a.disp.late, pct:a.disp.pct, by:a.disp.avgBy, fill:a.fill, pack:a.pack, down:a.down, mf:a.madeF, mp:a.madeP }, b:{ n:b.disp.n, pct:b.disp.pct, fill:b.fill } }; })()`);
  ok('scorecard: 4 sent this week, 1 late by 2 days -> 75% on time; last week 2/2 = 100%', W.a.n === 4 && W.a.late === 1 && W.a.pct === 75 && W.a.by === 2 && W.b.n === 2 && W.b.pct === 100, W);
  ok('...plan done 80% / 90% (a machine-down day not counted), last week 70%; made from the work log', W.a.fill === 80 && W.a.pack === 90 && W.a.down === 1 && W.b.fill === 70 && W.a.mf === 30 && W.a.mp === 24, W);
  await ev(`openPlanTool('week')`); await o.page.waitForTimeout(300);
  const WU = await ev(`(()=>{ const w = document.getElementById('ppWeek'); return w ? w.innerText : null; })()`);
  ok('window: tiles with ▲▼ against last week, days, late list', WU && /Dispatched on time/.test(WU) && /75%/.test(WU) && /▼ 25/.test(WU) && /▲ 10/.test(WU) && /Party W3/.test(WU) && /\+2 days/.test(WU), WU);
  if(SHOT) await o.page.screenshot({ path: SHOT + '_week.png' });
  const WT = await ev(`ppWeekText(ppWeekScore(0), ppWeekScore(1))`);
  ok('WhatsApp text: company name, on time 75% (3/4), plan done', /M A Products INDIA/.test(WT) && /Dispatched on time: 75% \(3\/4\)/.test(WT) && /Plan done/.test(WT), WT);
  ok('week badge on the tool: 75% (bad < 80)', await ev(`(()=>{ const b = ppToolBadge('week'); return b && b[0] === '75%' && b[1] === 'bad'; })()`));
  // a worker sees "Why?" too
  ok("What's new: preview192 entry (3 lines, hi + ur)", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview192'); if(!e || e.items.length !== 3) return false; const keep = S.language; S.language = 'hi'; const h = e.items.every(x=>t(x.t) !== x.t); S.language = 'ur'; const u = e.items.every(x=>t(x.t) !== x.t); S.language = keep; return h && u; })()`));
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail ? 1 : 0);
})();
