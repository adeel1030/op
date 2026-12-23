// Round 191: the packing list of a plan day can be edited (openPackEdit -> planPins[].pk {at, rows, off}).
// node r191test.js FILE [SHOTDIR]
const { openOms } = require('./harness.js'); const fs = require('fs');
const SETUP = eval('(' + fs.readFileSync(__dirname + '/r156test.js', 'utf8').match(/const SETUP = (\(extra\)=>`[\s\S]*?`);/)[1] + ')');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,900):''));} };
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1, viewport: { width:390, height:844 } }); const ev=o.ev, pg=o.page;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:0, planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13, planRestMin:0, planRegOrders:0 }))`);
  await o.login('a1'); await pg.waitForTimeout(300);
  await ev(SETUP(`{ planPins:[], planEffMode:'off', planApproveHour:23.5 }`)); await ev(`saveMachineSettings(Object.assign({}, S.attendanceSettings))`); await pg.waitForTimeout(200);
  ok('build is preview216 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 216 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  await ev(`(()=>{ const W = [ppNextWorkingDay(localDateKey(Date.now()))]; while(W.length < 8) W.push(ppNextWorkingDay(W[W.length - 1])); const base = S.orders.filter(x=>x.status === 'processed'), A = 'Castor Oil__100ml', B = 'Almond Oil__50ml', C = 'Castor Oil__200ml', X = 'Mustard Oil__1L';
    window.T = { W, A, B, C, X,
      reset(){ S.orders = base.slice(); S.lowStock = { raw:{}, filled:{}, ready:{} }; S.readyStock = {}; S.activityLog = []; S.attendanceSettings.planPins = []; S.filledStock = { [A]:300, [B]:600, [C]:100, [X]:60 }; T.O(A, 200, 4); T.O(B, 300, 4); T.O(C, 60, 1); },
      O(k, q, d, x){ const n = S.orders.length; S.readyStock[k] = (S.readyStock[k] || 0) - q; S.orders.push(Object.assign({ id:'n' + n, orderNumber:'N' + n, customerName:'Party ' + n, status:'processing', stockDeducted:true, createdAt:Date.now() - 36e5 + n, dispatchOn:W[d], items:[{ key:k, name:findItem(k).name, size:findItem(k).size, qty:q }] }, x || {})); return 'n' + n; },
      pk(rows, off, more){ S.attendanceSettings.planPins = [Object.assign({ day:W[0], at:Date.now() - 6e5, pk:{ at:Date.now() - 6e5, rows, off:off || [] } }, more || {})]; },
      run(){ _ppMemo = { key:null }; const p = buildProductionPlan(W[0]); const f = l=>l.map(r=>[r.key, r.qty, r.waitFill || 0, r.slot ? r.slot.from : null]); return { p0:f(p.days[0].pack), p1:f(p.days[1].pack), f0:p.days[0].fill.map(r=>[r.key, r.qty]), mv:p.packMoved[0], r:Object.fromEntries(p.readyIdx) }; } }; })()`);
  const go = js=>ev(`(()=>{ T.reset(); ${js}; return T.run(); })()`), ks = l=>l.map(x=>x[0]), get = (l, k)=>(l.find(x=>x[0] === k) || [])[1];
  const [A, B, C, X] = await ev(`[T.A, T.B, T.C, T.X]`);
  // ---- engine
  const P0 = await go('');
  ok('no edit: urgent first, then the later orders', P0.p0[0][0] === C && get(P0.p0, A) === 200 && get(P0.p0, B) === 300 && P0.mv.length === 0, P0);
  const P1 = await go(`T.pk([{ k:T.B }, { k:T.A }, { k:T.C }])`);
  ok('the admin\'s order is the packing order, with times in that order', ks(P1.p0).join() === [B, A, C].join() && P1.p0[0][3] < P1.p0[1][3] && P1.p0[1][3] < P1.p0[2][3] && get(P1.p0, A) === 200, P1);
  const P2 = await go(`T.pk([{ k:T.C }, { k:T.B, q:120, c:1 }, { k:T.A }])`);
  ok('fewer pieces: 120 of 300 that day, 180 the next day; the order is ready a day later', get(P2.p0, B) === 120 && get(P2.p1, B) === 180 && P2.r.n17 === 1, P2);
  const P3 = await go(`T.pk([{ k:T.C }, { k:T.A }], [T.B])`);
  ok('taken off: not that day, all of it the next day', get(P3.p0, B) === undefined && get(P3.p1, B) === 300, P3);
  const P4 = await go(`T.pk([{ k:T.C }, { k:T.A, q:260, c:1 }, { k:T.B }])`);
  ok('more pieces than the orders need (300 are filled): 260, nothing waiting', get(P4.p0, A) === 260 && P4.p0.find(x=>x[0] === A)[2] === 0, P4);
  const P5 = await go(`T.pk([{ k:T.X, q:100, c:1, m:1 }, { k:T.C }, { k:T.A }, { k:T.B }])`);
  ok('an added item with 60 filled of 100: on top, 40 waiting for filling', P5.p0[0][0] === X && P5.p0[0][1] === 100 && P5.p0[0][2] === 40, P5);
  const P6 = await go(`T.pk([{ k:T.C }, { k:T.B, q:120, c:1 }, { k:T.A }]); S.activityLog = [{ id:'z1', kind:'packaging', key:T.B, qty:50, at:Date.now() - 3e5 }, { id:'z2', kind:'packaging', key:T.B, qty:30, at:Date.now() - 9e5 }]; S.filledStock[T.B] -= 50; S.readyStock[T.B] += 50`);
  ok('what is packed after the edit comes off its row (50), an earlier packing does not', get(P6.p0, B) === 70, P6);
  const P7 = await go(`T.pk([{ k:T.A }, { k:T.B, q:120, c:1 }, { k:T.C }]); T.O(T.X, 40, 0, { createdAt:Date.now() }); T.O(T.B, 60, 1, { createdAt:Date.now() })`);
  ok('an urgent order made after the edit goes to the top, also when its item was cut or is on the list', P7.p0[0][0] === X && get(P7.p0, B) === 180, P7);
  const P8 = await go(`S.filledStock[T.A] = 9000; T.pk([{ k:T.C }, { k:T.A, q:3000, c:1 }, { k:T.B }])`);
  ok('more than the shift can take: the rest is told, the day is not over the shift', P8.mv.length === 1 && P8.mv[0].key === A && get(P8.p0, A) + P8.mv[0].q === 3000, P8);
  const P9 = await go(`S.filledStock = {}; T.pk([{ k:T.C }, { k:T.B }, { k:T.A }])`), P9b = await go(`S.filledStock = {}`);
  ok('nothing filled yet: rows not changed follow the filling as before', P9.p0.length === P9b.p0.length && JSON.stringify(P9.f0) === JSON.stringify(P9b.f0) && P9.p0.every(x=>x[2] === x[1]), [P9, P9b.p0]);
  ok('an edited packing list never changes the filling', [P1, P2, P3, P4].every(x=>JSON.stringify(x.f0) === JSON.stringify(P0.f0)));
  // ---- saving next to the fill rows and the approval
  const pin = ()=>ev(`(__db.get('attendanceSettings').get('current').planPins || []).find(p=>p.day === T.W[0]) || null`);
  await ev(`(()=>{ T.reset(); S.attendanceSettings.planPins = []; const _r = ppPlanDay; ppPlanDay = ()=>T.W[0]; _ppMemo = { key:null }; S.view = 'plan'; S.ppDay = 0; render(); })()`); await pg.waitForTimeout(400);
  const btn = await ev(`[...document.querySelectorAll('.prp-apb button')].map(b=>b.innerText.trim())`);
  ok('approval card: Edit filling, Edit packing', btn.some(x=>/Edit filling/.test(x)) && btn.some(x=>/Edit packing/.test(x)), btn);
  await ev(`document.querySelector('[data-pp-packedit]').click()`); await pg.waitForTimeout(400);
  const w = await ev(`(()=>{ const b = document.querySelector('.pk-box'); return b && { n:b.querySelectorAll('.pk-r').length, t:b.innerText, over: document.documentElement.scrollWidth - innerWidth, bo:b.scrollWidth - b.clientWidth }; })()`);
  ok('window: a row per item with cases + pieces and what is filled now; fits the phone', w && w.n === 3 && /Filled now/.test(w.t) && /cases/.test(w.t) && w.over <= 0 && w.bo <= 1, w);
  const setQ = (k, c, p)=>ev(`(()=>{ const r = document.querySelector('.pk-r[data-key="${k}"]'); const s = (q, v)=>{ const e = r.querySelector(q); if(!e || v == null) return; e.value = v; e.dispatchEvent(new Event('input', { bubbles:true })); }; s('[data-pk-c]', ${c}); s('[data-pk-p]', ${p}); return r.querySelector('.pk-warn').hidden ? '' : r.querySelector('.pk-warn').innerText; })()`);
  const cs = await ev(`Object.fromEntries([T.A, T.B, T.C, T.X].map(k=>[k, Number(findItem(k).caseSize) || 0]))`);
  ok('more than filled: a warning says how much is filled', /filled so far/.test(await setQ(B, 999, 0)) && (await setQ(B, cs[B] ? 1 : null, cs[B] ? 0 : 50)) === '', cs);
  await ev(`(()=>{ document.querySelector('.pk-r[data-key="${B}"] [data-pk-up]').click(); document.querySelector('.pk-r[data-key="${B}"] [data-pk-up]').click(); const s = document.getElementById('pkItem'); s.value = T.X; document.getElementById('pkAdd').click(); })()`);
  await setQ(X, cs[X] ? 1 : null, 5);
  if(SHOT){ await ev(`document.activeElement.blur(); document.querySelector('.pk-box .pe-rows').scrollTop = 0`); await pg.waitForTimeout(250); await pg.screenshot({ path: SHOT + '/r191_edit.png' }); }
  await ev(`(()=>{ const c = document.querySelector('.pk-r[data-key="${A}"] [data-pe-off]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles:true })); })()`);
  const wr0 = await ev(`__dbStats.writes`); await ev(`document.getElementById('pkSave').click()`); await pg.waitForTimeout(500);
  const S1 = await pin(), xq = (cs[X] || 0) + 5, bq = cs[B] || 50;
  ok('saved: order, only the changed row has pieces, the added item, the row taken off (1 write)', S1 && S1.pk && S1.pk.rows.map(x=>x.k).join() === [B, C, X].join() && S1.pk.rows[0].q === bq && S1.pk.rows[1].q === undefined && S1.pk.rows[2].q === xq && S1.pk.rows[2].m === 1 && S1.pk.off.join() === A && !S1.rows && (await ev(`__dbStats.writes`)) - wr0 === 1, S1);
  const card = await ev(`(()=>{ const l = [...document.querySelectorAll('.prp-lane')].find(e=>/^\\s*Pack\\b/.test(e.querySelector('h3').innerText)); return { n:[...l.querySelectorAll('.prp-name')].map(e=>e.innerText.trim()), t:l.innerText, a:document.querySelector('.prp-appr').innerText }; })()`);
  ok('plan: Pack list in the admin\'s order, tag "Set by the admin", card says the list was edited', /Almond/.test(card.n[0]) && card.n.length === 3 && /Set by the admin/.test(card.t) && /Packing list edited/.test(card.a), card);
  if(SHOT){ await ev(`[...document.querySelectorAll('.prp-lane')].find(e=>/^\\s*Pack\\b/.test(e.querySelector('h3').innerText)).scrollIntoView({ block:'start' }); window.scrollBy(0, -70)`); await pg.waitForTimeout(200); await pg.screenshot({ path: SHOT + '/r191_pack.png' }); await ev(`document.querySelector('.prp-appr').scrollIntoView({ block:'start' }); window.scrollBy(0, -70)`); await pg.waitForTimeout(200); await pg.screenshot({ path: SHOT + '/r191_card.png' }); }
  await ev(`(()=>{ const i = [...document.querySelectorAll('[data-pp-why^="pack:"]')].pop(); i.click(); })()`); await pg.waitForTimeout(250);
  ok('"Why?" of an added row', /Set by the admin/.test(await ev(`document.querySelector('.pw').innerText`))); await ev(`closeModal()`);
  // approve, then a fill edit: both keep the packing list; a packing edit keeps the fill rows, their time and the approval
  await ev(`ppApproveDay(T.W[0], false)`); await pg.waitForTimeout(250); const S2 = await pin();
  ok('approving keeps the packing list', S2.ok && S2.rows.length > -1 && JSON.stringify(S2.pk) === JSON.stringify(S1.pk), S2);
  await ev(`(()=>{ render(); openPlanEdit(T.W[0]); })()`); await pg.waitForTimeout(250); await ev(`document.getElementById('peSave').click()`); await pg.waitForTimeout(400); const S3 = await pin();
  ok('saving a filling edit keeps the packing list', JSON.stringify(S3.pk) === JSON.stringify(S1.pk), S3);
  await ev(`openPackEdit(T.W[0])`); await pg.waitForTimeout(250); await ev(`document.getElementById('pkSave').click()`); await pg.waitForTimeout(400); const S4 = await pin();
  ok('saving a packing edit keeps the fill rows, their time and the approval; the item taken off stays off', S4.at === S3.at && JSON.stringify(S4.rows) === JSON.stringify(S3.rows) && S4.ok && S4.pk.off.includes(A) && S4.pk.rows[0].q === bq, [S3, S4]);
  await ev(`(()=>{ ppSavePackDay(T.W[0], null); })()`); await pg.waitForTimeout(300); const S5 = await pin();
  ok('back to the automatic packing list: only pk goes', S5 && !S5.pk && S5.ok && S5.at === S3.at, S5);
  await ev(`(()=>{ S.attendanceSettings.planPins = []; return ppSavePackDay(T.W[0], { at:Date.now(), rows:[], off:[] }).then(()=>ppSavePackDay(T.W[0], null)); })()`); await pg.waitForTimeout(300);
  ok('a day with only a packing edit goes away whole', (await pin()) === null);
  // other roles
  await ev(`S.currentUser = S.users.find(u=>u.role === 'packaging') || S.currentUser; render()`); await pg.waitForTimeout(200);
  ok('only the admin sees the button', await ev(`S.currentUser.role !== 'admin' && !document.querySelector('[data-pp-packedit]')`));
  ok("What's new + Hindi / Urdu", await ev(`(()=>{ const w = WHATS_NEW.find(x=>x.build === 'preview216'); return !!w && w.items.concat([{ t:'Edit packing' }, { t:'Set by the admin' }]).every(i=>I18N.hi[i.t] && I18N.ur[i.t]); })()`));
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT pass=${pass} fail=${fail}`); await o.b.close(); process.exit(fail ? 1 : 0);
})();
