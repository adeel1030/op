// Round 157: plan edit + approval of the next day's plan (by planApproveHour, else it goes ahead as it is); approved days keep
// their rows, new orders fill what is left by dispatch date, an urgent one may cut a batch
const { openOms } = require('./harness.js'); const fs = require('fs');
const SETUP = eval('(' + fs.readFileSync(__dirname + '/r156test.js', 'utf8').match(/const SETUP = (\(extra\)=>`[\s\S]*?`);/)[1] + ')');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,700):''));} };
const ROWS = d=>`(()=>{ const p = buildProductionPlan(); const all = []; p.days.forEach((x, i)=>x.fill.forEach(r=>all.push({ d:i, k:r.key, q:r.qty, v:r.via||'', pin:!!r.pinned, fresh:!!r.fresh, bulk:!!r.bulk, extra:!!r.extra }))); return { all, d0:p.days[0].fill.map(r=>({ k:r.key, q:r.qty, v:r.via||'', pin:!!r.pinned, fresh:!!r.fresh })), cuts:p.cuts, wd:p.workDays, h:p.totals[0].fillH }; })()`;
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev=o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:0, planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13, planRestMin:0, planRegOrders:0, planOrderFirst:false }))`); // R187: every item gets stock work, as before
  await o.login('a1'); await o.page.waitForTimeout(400);
  ok('approve-by time: 7 PM by default', await ev(`planRules().planApproveHour === 19`));
  await ev(SETUP(`{ planPins:[], planApproveHour:23.5 }`)); await ev(`saveMachineSettings(Object.assign({}, S.attendanceSettings))`); await o.page.waitForTimeout(300);
  const tg = await ev(`ppApproveTarget()`);
  ok('the plan on screen is for the day to approve (tomorrow)', await ev(`buildProductionPlan().workDays[0] === ppApproveTarget()`));
  // screen: waiting
  await ev(`(()=>{ S.view='plan'; S.ppDay=0; render(); })()`); await o.page.waitForTimeout(300);
  const card = await ev(`(()=>{ const c = document.querySelector('.prp-appr'); return c && { t:c.innerText, ok:!!c.querySelector('[data-pp-ok]'), ed:!!c.querySelector('[data-pp-edit]'), cls:c.className }; })()`);
  ok('admin sees "Waiting for approval", approve by 11:30 PM, Edit + Approve buttons', card && /Waiting for approval/.test(card.t) && /11:30 PM/.test(card.t) && card.ok && card.ed && /wait/.test(card.cls), card);
  ok('home card reminds the admin to approve', await ev(`(()=>{ const h = planHomeCardHtml(); return /Approve the plan for/.test(h); })()`));
  if(SHOT){ await ev(`document.querySelector('.prp-days').scrollIntoView()`); await o.page.waitForTimeout(150); await o.page.screenshot({ path: SHOT + '/appr_wait.png' }); }
  const before = await ev(ROWS());
  // approve
  await ev(`ppApproveDay(ppApproveTarget(), false)`); await o.page.waitForTimeout(300);
  const db = await ev(`(()=>{ const d = __db.get('attendanceSettings').get('current'); return d.planPins; })()`);
  ok('approval saved in attendanceSettings/current.planPins (no new collection)', Array.isArray(db) && db.length===1 && db[0].day===tg && db[0].ok && db[0].ok.by && !db[0].ok.auto && db[0].rows.length===before.d0.length, db);
  const after = await ev(ROWS());
  ok('the approved day keeps the same rows', JSON.stringify(after.d0.map(r=>[r.k, r.q, r.v]).sort()) === JSON.stringify(before.d0.map(r=>[r.k, r.q, r.v]).sort()) && after.d0.every(r=>r.pin), { before:before.d0, after:after.d0 });
  await ev(`(()=>{ render(); })()`); await o.page.waitForTimeout(200);
  ok('card shows Approved, by whom; no Approve button now', await ev(`(()=>{ const c = document.querySelector('.prp-appr'); return /Approved/.test(c.innerText) && !c.querySelector('[data-pp-ok]') && /ok/.test(c.className); })()`));
  ok('rows tagged "In the approved plan"', await ev(`[...document.querySelectorAll('.prp-tag.prp-pin')].length > 0`));
  // an approved day takes no new low-stock work
  await ev(`(()=>{ S.lowStock = Object.assign({}, S.lowStock, { ready: Object.assign({}, S.lowStock.ready, { 'Olife__1L':2000 }) }); _ppMemo={key:null}; })()`);
  const a2 = await ev(ROWS());
  ok('new low stock after approval does not go on the approved day', !a2.d0.some(r=>r.k==='Olife__1L') && a2.all.some(r=>r.k==='Olife__1L'), a2.d0);
  // urgent new order (dispatch the day after) when the approved day is full: it takes time from the batch, and shows it
  await ev(`(()=>{ const p = buildProductionPlan(); S.orders.push({ id:'urg', orderNumber:'URG', customerName:'Urgent Party', status:'processing', stockDeducted:true, createdAt:Date.now() + 5000, dispatchOn:p.workDays[1], items:[{ key:'Almond Oil__50ml', name:'Almond Oil', size:'50ml', qty:200 }] }); S.readyStock = Object.assign({}, S.readyStock, { 'Almond Oil__50ml': -200 }); _ppMemo={key:null}; })()`);
  const a3 = await ev(ROWS());
  const alm = a3.d0.filter(r=>r.k==='Almond Oil__50ml'), c100 = a3.d0.find(r=>r.k==='Castor Oil__100ml');
  ok('urgent new order goes on the approved day, tagged "added after approval"', alm.reduce((s,r)=>s+r.q,0) >= 200 && alm.some(r=>r.fresh), a3.d0);
  ok('the batch gave way (Castor 100 ml cut) and the plan says so', c100 && c100.q < 387 && a3.cuts[0].some(c=>c.key==='Castor Oil__100ml' && c.q > 0), { c100, cuts:a3.cuts });
  ok('the approved day still fits its hours', a3.h <= 8.01, a3.h);
  await ev(`(()=>{ S.ppDay=0; render(); })()`); await o.page.waitForTimeout(200);
  ok('card lists what was cut for the urgent order', await ev(`/Cut for an urgent new order/.test(document.querySelector('.prp-appr').innerText)`));
  if(SHOT){ await ev(`document.querySelector('.prp-days').scrollIntoView()`); await o.page.waitForTimeout(150); await o.page.screenshot({ path: SHOT + '/appr_ok.png' }); }
  // a new order that is not urgent goes after the approved day
  await ev(`(()=>{ S.orders.push({ id:'later', orderNumber:'LT', customerName:'Later Party', status:'processing', stockDeducted:true, createdAt:Date.now() + 6000, items:[{ key:'Castor Oil__200ml', name:'Castor Oil', size:'200ml', qty:60 }] }); S.readyStock = Object.assign({}, S.readyStock, { 'Castor Oil__200ml': -60 }); _ppMemo={key:null}; })()`);
  const a4 = await ev(ROWS());
  const c100b = a4.d0.find(r=>r.k==='Castor Oil__100ml');
  ok('non-urgent new order: in the plan by its date, no more cut from the approved day', a4.all.some(r=>r.k==='Castor Oil__200ml' && r.q >= 60) && c100b && c100b.q === c100.q, { d0:a4.d0 });
  // edit window
  await ev(`(()=>{ S.orders = S.orders.filter(x=>x.id!=='urg' && x.id!=='later'); S.readyStock = Object.assign({}, S.readyStock, { 'Almond Oil__50ml':0, 'Castor Oil__200ml':0 }); _ppMemo={key:null}; ppSavePinDay(ppApproveTarget(), null); })()`); await o.page.waitForTimeout(200);
  ok('"Back to the automatic plan" removes the day', await ev(`!ppPinDay(ppApproveTarget()) && !(__db.get('attendanceSettings').get('current').planPins || []).length`));
  await ev(`(()=>{ render(); document.querySelector('[data-pp-edit]').click(); })()`); await o.page.waitForTimeout(400);
  const ed = await ev(`(()=>{ const rs = [...document.querySelectorAll('.pe-rows .pe-r')]; return { n:rs.length, keys:rs.map(r=>r.dataset.key) }; })()`);
  ok('edit window lists the day\'s fill rows with pieces, line and take-off', ed.n === (await ev(`buildProductionPlan().days[0].fill.length`)) && await ev(`!!document.querySelector('.pe-rows [data-pe-q]') && !!document.querySelector('.pe-rows [data-pe-line]') && !!document.querySelector('.pe-rows [data-pe-off]') && !!document.getElementById('peOk')`), ed);
  if(SHOT){ await o.page.screenshot({ path: SHOT + '/appr_edit.png' }); }
  await ev(`(()=>{ const r = (k)=>[...document.querySelectorAll('.pe-rows .pe-r')].find(x=>x.dataset.key===k);
    r('Castor Oil__100ml').querySelector('[data-pe-q]').value = '300';
    const ol = r('Olife__500ml'); if(ol){ const c = ol.querySelector('[data-pe-off]'); c.checked = true; c.dispatchEvent(new Event('change')); }
    const it = document.getElementById('peItem'); it.value = 'Castor Oil__200ml'; it.dispatchEvent(new Event('change')); document.getElementById('peQty').value = '50';
    document.getElementById('peSave').click(); })()`); await o.page.waitForTimeout(500);
  const e1 = await ev(ROWS());
  const pd = await ev(`ppPinDay(ppApproveTarget())`);
  ok('edit saved (not approved): Castor 100 ml 300, Olife 500 ml taken off, Castor 200 ml 50 added', pd && !pd.ok && pd.off.includes('Olife__500ml') && e1.d0.some(r=>r.k==='Castor Oil__100ml' && r.q===300 && r.pin) && !e1.d0.some(r=>r.k==='Olife__500ml') && e1.d0.some(r=>r.k==='Castor Oil__200ml' && r.q>=50 && r.pin), { pd, d0:e1.d0 });
  ok('the taken-off item goes on another day (its order still gets done)', e1.all.some(r=>r.k==='Olife__500ml' && r.d > 0), e1.all.filter(r=>r.k==='Olife__500ml'));
  await ev(`(()=>{ render(); })()`); await o.page.waitForTimeout(200);
  ok('card: still waiting for approval after an edit', await ev(`/Waiting for approval/.test(document.querySelector('.prp-appr').innerText)`));
  // two of Automatic / Pneumatic on one day is refused
  await ev(`(()=>{ document.querySelector('[data-pp-edit]').click(); })()`); await o.page.waitForTimeout(300);
  await ev(`(()=>{ const rows=[...document.querySelectorAll('.pe-rows .pe-r')]; const m = rows.find(x=>x.dataset.key==='Mustard Oil__1L'); if(m) m.querySelector('[data-pe-line]').value='m:pneu'; const it = document.getElementById('peItem'); it.value='Olife__1L'; it.dispatchEvent(new Event('change')); document.getElementById('peQty').value='10'; document.getElementById('peLine').innerHTML += '<option value="m:auto">x</option>'; document.getElementById('peLine').value='m:auto'; window.__al=null; const oa = window.showAlert; window.showAlert = m=>{ window.__al=m; }; document.getElementById('peSave').click(); window.showAlert = oa; })()`); await o.page.waitForTimeout(300);
  ok('Automatic + Pneumatic on one day refused', await ev(`/only one of them/.test(window.__al || '')`), await ev(`window.__al`));
  await ev(`closeModal()`); await o.page.waitForTimeout(300);
  // save and approve from the edit window
  await ev(`(()=>{ document.querySelector('[data-pp-edit]').click(); })()`); await o.page.waitForTimeout(300);
  await ev(`document.getElementById('peOk').click()`); await o.page.waitForTimeout(500);
  ok('Save and approve: the day is approved with the edits', await ev(`(()=>{ const p = ppPinDay(ppApproveTarget()); return !!(p && p.ok && !p.ok.auto && p.rows.some(r=>r.k==='Castor Oil__100ml' && r.q===300)); })()`));
  // not approved by the time -> it goes ahead as it is (auto)
  await ev(`(()=>{ ppSavePinDay(ppApproveTarget(), null); saveMachineSettings({ planApproveHour:0 }); _ppMemo={key:null}; })()`); await o.page.waitForTimeout(200);
  const auto = await ev(`(()=>{ const r = syncPlanApprove(); const p = ppPinDay(ppApproveTarget()); return { r, ok: p && p.ok, n: p && p.rows.length }; })()`);
  ok('past the approval time with no approval: approved by itself as it is', auto.r === true && auto.ok && auto.ok.auto === true && auto.n > 0, auto);
  ok('only once', await ev(`syncPlanApprove() === false`));
  await ev(`(()=>{ render(); })()`); await o.page.waitForTimeout(200);
  ok('card says it went ahead as it was', await ev(`/went ahead as it was/.test(document.querySelector('.prp-appr').innerText)`));
  // a kept row for TODAY counts what was filled since it was saved
  await ev(`(()=>{ const td = localDateKey(Date.now()); ppSavePinDay(td, { rows:[{ k:'Almond Oil__50ml', q:100, v:'', b:1, t:0 }], off:[] }); S.activityLog = [{ id:'z1', kind:'filling', key:'Almond Oil__50ml', qty:30, at:Date.now()+1000, method:'manual' }]; /* R187: a filling AFTER the row was saved (at) */ _ppMemo={key:null}; _ppRateMemo={key:null,val:null}; })()`); await o.page.waitForTimeout(200);
  const td = await ev(`(()=>{ const td = localDateKey(Date.now()); if(!isWorkingDay(td)) return null; const p = buildProductionPlan(td); return p.days[0].fill.filter(r=>r.key==='Almond Oil__50ml').map(r=>({ q:r.qty, pin:!!r.pinned })); })()`);
  ok('today\'s kept row: 100 kept, 30 already filled -> 70 left', td === null || (td.length && td.reduce((s,r)=>s+r.q,0) === 70 && td.every(r=>r.pin)), td);
  // rules: approval time setting
  await ev(`(()=>{ render(); openPlanTool('rules'); })()`); await o.page.waitForTimeout(400);
  ok('Planning rules has "Approve by" (12 PM .. 11:30 PM)', await ev(`(()=>{ const s = document.getElementById('prApprove'); return !!s && s.options.length === 24; })()`));
  await ev(`(()=>{ document.getElementById('prApprove').value = '18.5'; document.getElementById('prSave').click(); })()`); await o.page.waitForTimeout(500);
  ok('approve-by saved (6:30 PM)', await ev(`__db.get('attendanceSettings').get('current').planApproveHour === 18.5 && planRules().planApproveHour === 18.5`));
  await ev(`closeModal()`).catch(()=>{}); await o.page.waitForTimeout(300);
  // a team sees the status, no buttons
  await ev(`ppSavePinDay(ppApproveTarget(), null)`); await o.page.waitForTimeout(200);
  await o.login('f1'); await o.page.waitForTimeout(400);
  await ev(SETUP(`{ planPins:[], planApproveHour:23.5 }`)); await ev(`saveMachineSettings(Object.assign({}, S.attendanceSettings))`); await o.page.waitForTimeout(300);
  await ev(`(()=>{ S.view='plan'; S.ppDay=0; render(); })()`); await o.page.waitForTimeout(300);
  ok('filling team: sees "Waiting for approval", no Edit / Approve', await ev(`(()=>{ const c = document.querySelector('.prp-appr'); return !!c && /Waiting for approval/.test(c.innerText) && !c.querySelector('button'); })()`));
  // languages
  const tr = await ev(`(()=>{ const o={}; ['hi','ur'].forEach(l=>{ S.language=l; o[l]=['Approve','Approved','Edit plan','Waiting for approval','Approve by','If it is not approved by then, this plan goes ahead as it is.','Cut for an urgent new order','In the approved plan','New order, added after approval','Save and approve','Back to the automatic plan','Take off','Add an item','Plan approved',"Approval of the next day's plan"].filter(k=>t(k)===k); }); S.language='en'; return o; })()`);
  ok('Hindi + Urdu for every new text', !tr.hi.length && !tr.ur.length, tr);
  ok('What\'s new: current build on top, build + meta match', await ev(`APP_BUILD.endsWith(WHATS_NEW[0].build) && document.querySelector('meta[name=app-build]').content===APP_BUILD`));
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3));
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail?1:0); })();
