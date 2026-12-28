// Round 165: work factor (plan vs done -> share of the shift the plan uses) and smart changeover (size 10 / oil 30, one oil together)
const { openOms } = require('./harness.js'); const fs = require('fs');
const SETUP = eval('(' + fs.readFileSync(__dirname + '/r156test.js', 'utf8').match(/const SETUP = (\(extra\)=>`[\s\S]*?`);/)[1] + ')');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,700):''));} };
const LOG = (rf, n, more)=>`(()=>{ const L = []; for(let i = 0; i < ${n}; i++){ const d = new Date(); d.setDate(d.getDate() - 30 + i); L.push(Object.assign({ d:localDateKey(d.getTime()), ef:1, ep:1, rf:${rf}, rp:${rf}, ff:1, fp:1, dn:0, fin:1 }, ${more || '{}'})); } return L; })()`;
const PL = `(()=>{ _ppMemo = { key:null }; const nx = ppNextWorkingDay(localDateKey(Date.now())); const p = buildProductionPlan(nx);
  return { eff:p.eff, free:p.free, avail:p.dayHours, fillH:p.totals[0].fillH, machH:p.totals[0].machH, q:p.totals[0].fill, packH:p.totals[0].packH,
    rows:p.days[0].fill.map(r=>({ k:r.key, oil:r.item.rawCat, q:r.qty, v:r.via || '', h:r.hours, c:Math.round((r.chgH || 0) * (r.sk || 1) * 60), oc:!!r.chgOil, sk:r.sk, late:r.late, prio:r.prio })) }; })()`;
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev=o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:0, planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13, planRestMin:0 }))`);
  await o.login('a1'); await o.page.waitForTimeout(400);
  ok('build is preview190 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 190 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok('defaults: changeover size 10 / oil 30 min, work factor auto, fixed 85%', await ev(`(()=>{ const r = Object.assign({}, PLAN_DEFAULTS); return r.planChgSize === 10 && r.planChgOil === 30 && r.planEffMode === 'auto' && r.planEffFix === 85; })()`));
  await ev(SETUP(`{ planPins:[], planChgSize:10, planChgOil:30, planDayLog:[] }`)); await ev(`saveMachineSettings(Object.assign({}, S.attendanceSettings))`); await o.page.waitForTimeout(300);

  // ---- work factor
  const e0 = await ev(`ppEffNow()`);
  ok('no history yet: 100%, learning', e0.f === 1 && e0.p === 1 && e0.mode === 'auto' && e0.nf === 0, e0);
  const eff = async (log)=>ev(`(()=>{ S.attendanceSettings.planDayLog = ${log}; return ppEffNow(); })()`);
  ok('4 days only: still 100% (needs 5)', (await eff(LOG(0.8, 4))).f === 1);
  ok('6 days at 80% of plan done: factor 80%', (await eff(LOG(0.8, 6))).f === 0.8);
  ok('earlier factor counts: done 100% of a plan made at 85% -> 85%', (await eff(LOG(1, 6, '{ ef:0.85, ep:0.85 }'))).f === 0.85);
  ok('40% stays 40%, never below 25%, never above 100% (ROUND 203)', (await eff(LOG(0.4, 6))).f === 0.4 && (await eff(LOG(0.1, 6))).f === 0.25 && (await eff(LOG(1.3, 6))).f === 1);
  ok('days with a machine down, with next to no work (< 5%), or a plan that did not fill the shift are left out', (await eff(`${LOG(0.8, 6)}.concat(${LOG(0.02, 3)}, ${LOG(0.5, 3, '{ dn:1 }')}, ${LOG(0.5, 3, '{ ff:0, fp:0 }')})`)).f === 0.8);
  ok('only the last 10 good days count', (await eff(`${LOG(0.6, 6)}.concat(${LOG(0.9, 10)}).map((e, i)=>Object.assign(e, { d:'2026-11-' + String(10 + i).padStart(2, '0') }))`)).f === 0.9);
  ok('fixed / off', await ev(`(()=>{ const a = ppEffNow(Object.assign({}, planRules(), { planEffMode:'fix', planEffFix:80 })), b = ppEffNow(Object.assign({}, planRules(), { planEffMode:'off' })); return a.f === 0.8 && a.p === 0.8 && b.f === 1 && b.p === 1; })()`));
  // the plan with and without it
  await ev(`(()=>{ S.attendanceSettings.planDayLog = []; })()`); const P1 = await ev(PL);
  await ev(`(()=>{ S.attendanceSettings.planDayLog = ${LOG(0.8, 6)}; })()`); const P8 = await ev(PL);
  ok('plan at 80%: fewer pieces in the day', P8.eff.f === 0.8 && P8.q < P1.q, { q1:P1.q, q8:P8.q });
  ok('...and its rows take longer (hours / 0.8), so the day still ends at the shift end', P8.fillH <= P8.avail + 0.05 && P8.rows.every(r=>Math.abs(r.sk - 0.8) < 1e-9 || r.v), { fillH:P8.fillH, avail:P8.avail, rows:P8.rows });
  // ---- smart changeover: three team items of two oils, in mixed order
  await ev(SETUP(`{ planPins:[], planChgSize:10, planChgOil:30, planDayLog:[], planBulk:false, planLowStock:false }`));
  await ev(`(()=>{ const far = buildProductionPlan().workDays[6]; const add = (id, key, q)=>{ const it = findItem(key); S.orders.push({ id, orderNumber:id, customerName:'Mix '+id, status:'processing', stockDeducted:true, createdAt:Date.now() - 1000 + S.orders.length, dispatchOn:far, items:[{ key, name:it.name, size:it.size, qty:q }] }); S.readyStock[key] = (S.readyStock[key] || 0) - q; };
    add('m1', 'Castor Oil__100ml', 100); add('m2', 'Almond Oil__50ml', 200); add('m3', 'Castor Oil__200ml', 60); _ppMemo = { key:null }; })()`);
  const P = await ev(PL);
  const team = P.rows.filter(r=>!r.v || r.v !== 'm:pneu' && r.v !== 'm:auto');
  const groupsOk = ['0', '1'].every(tv=>{ const seq = team.filter(r=>String((r.late || r.prio <= 2) ? 0 : 1) === tv).map(r=>r.oil); const seen = new Set(); let last = null; for(const x of seq){ if(x !== last && seen.has(x)) return false; seen.add(x); last = x; } return true; });
  ok('a line runs one oil after another (urgent first, then by oil)', groupsOk && team.length >= 2, team.map(r=>[r.k, r.oil, r.prio]));
  const ocRow = team.find(r=>r.oc), szRow = team.slice(1).find(r=>!r.oc && r.c > 0);
  ok('another oil costs 30 min, same oil another size 10 min', ocRow && ocRow.c === 30 && (!szRow || szRow.c === 10), team.map(r=>[r.k, r.c, r.oc]));
  await ev(`(()=>{ S.view='plan'; S.ppDay=0; S.attendanceSettings.planDayLog = []; _ppMemo = { key:null }; render(); })()`); await o.page.waitForTimeout(300);
  ok('row says "+30 min oil change"', await ev(`[...document.querySelectorAll('.prp-row')].some(x=>/\\+30 min oil change/.test(x.innerText))`), await ev(`[...document.querySelectorAll('.prp-row')].map(x=>x.innerText.split('\\n').slice(0,2).join(' ')).slice(0, 8)`));
  ok('admin sees "Work factor — learning (0/5)"', await ev(`(()=>{ const c = document.querySelector('.prp-eff'); return !!c && /Work factor/.test(c.innerText) && /learning/.test(c.innerText); })()`));
  await ev(`(()=>{ S.attendanceSettings.planDayLog = ${LOG(0.8, 6)}; _ppMemo = { key:null }; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(300);
  ok('plan card: "Work factor — Filling 80% · Packing 80%"', await ev(`(()=>{ const c = document.querySelector('.prp-eff'); return !!c && /Filling 80%/.test(c.innerText); })()`));
  if(SHOT){ await ev(`document.querySelector('.prp-head').scrollIntoView()`); await o.page.waitForTimeout(150); await o.page.screenshot({ path: SHOT + '/r165_head.png' }); }

  // ---- the day's line: written from the snapshot (next morning, final)
  const y = await ev(`(()=>{ let d = new Date(); d.setDate(d.getDate() - 1); return localDateKey(d.getTime()); })()`);
  const wrote = await ev(`(()=>{ const y = '${y}';
    S.activityLog = [{ id:'x1', kind:'filling', key:'Castor Oil__100ml', qty:80, at:ppAt(y, 12), method:'manual' }, { id:'x2', kind:'packaging', key:'Castor Oil__100ml', qty:50, at:ppAt(y, 15) }];
    S.attendanceSettings.planDayLog = [];
    S.attendanceSettings.planSnap = { day:y, at:Date.now() - 864e5, f:{ 'Castor Oil__100ml':100 }, p:{ 'Castor Oil__100ml':100 }, fm:{}, fDone:{}, pDone:{}, go:[], ef:[0.9, 0.9], sf:1, sp:1, ff:1, fp:1, dn:0 };
    _ppRateMemo = { key:null, val:null }; _ppMemo = { key:null };
    return isWorkingDay(localDateKey(Date.now())) ? syncPlanSnap() : 'holiday'; })()`);
  await o.page.waitForTimeout(400);
  if(wrote === 'holiday') console.log('  (today is not a working day -- snapshot checks skipped)');
  else {
    const db = await ev(`(()=>{ const d = __db.get('attendanceSettings').get('current'); return { log:d.planDayLog, snap:d.planSnap }; })()`);
    const e = (db.log || []).find(x=>x.d === y);
    ok('next morning: yesterday\'s line saved with the new snapshot (80% filled, 50% packed, factor 0.9, final)', wrote === true && e && e.rf === 0.8 && e.rp === 0.5 && e.ef === 0.9 && e.fin === 1, db.log);
    ok('the new snapshot keeps its factor, attendance and whether the plan filled the shift', db.snap && db.snap.day !== y && Array.isArray(db.snap.ef) && 'ff' in db.snap && 'fp' in db.snap && db.snap.dn === 0, db.snap);
    // machine down today: the day is marked
    await ev(`setMachineDown('pneu', true, 'test')`); await o.page.waitForTimeout(300);
    ok('a machine down today marks the day (not counted)', await ev(`__db.get('attendanceSettings').get('current').planSnap.dn === 1`));
    await ev(`setMachineDown('pneu', false)`); await o.page.waitForTimeout(300);
    // after the shift: today's line (once)
    await ev(`(()=>{ localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:0, planShiftStart:0, planShiftEnd:1, planBreakMin:0, planLunchAt:0.5, planRestMin:0 })); S.attendanceSettings.planShiftStart = 0; S.attendanceSettings.planShiftEnd = 1; S.attendanceSettings.planBreakMin = 0; S.attendanceSettings.planLunchAt = 0.5; })()`);
    const TD = await ev(`localDateKey(Date.now())`);
    const t1 = await ev(`syncPlanDayLog()`); await o.page.waitForTimeout(300); const t2 = await ev(`syncPlanDayLog()`);
    const lg = await ev(`(__db.get('attendanceSettings').get('current').planDayLog || []).map(x=>[x.d, x.fin, x.dn])`);
    ok('after the shift: today\'s line written once (not final, machine-down day marked)', t1 === true && t2 === false && lg.some(x=>x[0] === TD && x[1] === 0 && x[2] === 1), { t1, t2, lg });
    ok('the list keeps 21 days at most', await ev(`(()=>{ S.attendanceSettings.planDayLog = ${LOG(0.9, 30)}; return ppDayLogWith({ d:'2099-01-01' }).length === 21; })()`));
  }
  // ---- rules
  await ev(`(()=>{ localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:0, planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13, planRestMin:0 })); Object.assign(S.attendanceSettings, { planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13 }); S.view='plan'; render(); openPlanTool('rules'); })()`); await o.page.waitForTimeout(400);
  ok('Planning rules: two changeover boxes + work factor', await ev(`['prChgSize','prChgOil','prEffMode','prEffFix'].every(id=>document.getElementById(id)) && !document.getElementById('prChange')`));
  if(SHOT){ await ev(`document.getElementById('prEffMode').scrollIntoView({ block:'center' })`); await o.page.waitForTimeout(150); await o.page.screenshot({ path: SHOT + '/r165_rules.png' }); }
  await ev(`(()=>{ document.getElementById('prChgSize').value='5'; document.getElementById('prChgOil').value='45'; document.getElementById('prEffMode').value='fix'; document.getElementById('prEffFix').value='80'; document.getElementById('prSave').click(); })()`); await o.page.waitForTimeout(600);
  const sv = await ev(`(()=>{ const d = __db.get('attendanceSettings').get('current'); return [d.planChgSize, d.planChgOil, d.planEffMode, d.planEffFix]; })()`);
  ok('saved to attendanceSettings/current', JSON.stringify(sv) === JSON.stringify([5, 45, 'fix', 80]), sv);
  ok('fixed 80% used by the plan', await ev(`(()=>{ _ppMemo = { key:null }; return buildProductionPlan().eff.f === 0.8; })()`));
  // ---- words + What's new
  ok('new words in Hindi and Urdu', await ev(`['oil change','Work factor','set by the admin','learning','from the last days: plan vs done','Changeover: same oil, another size','Changeover: another oil (cleaning)','Auto (plan vs done)','Off (100%)','Now'].every(k=>I18N.hi[k] && I18N.ur[k])`));
  ok("What's new has preview190 with hi / ur", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview190'); return !!e && e.items.length >= 2 && e.items.every(i=>I18N.hi[i.t] && I18N.ur[i.t]); })()`));
  ok('no page errors', !o.errs.length, o.errs);
  console.log(`RESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(2); });
