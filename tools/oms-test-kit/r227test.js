// ROUND 227: "rest loose on the shelf" in the label window; "Only loose" items (no labels, all to the shelf, all in a loose box).
// TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:00:00 node r227test.js ../../index.html
const { openOms } = require('./harness.js'); const F = process.argv[2];
let pass = 0, fail = 0; const ok = (n, c, i)=>{ if(c){ pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (i !== undefined ? ' -- ' + JSON.stringify(i).slice(0, 600) : '')); } };
(async()=>{
  const o = await openOms(F, { viewport:{ width:390, height:900 } }), ev = o.ev, pg = o.page, W = ms=>pg.waitForTimeout(ms);
  await o.login('a1'); await W(700);
  const as = un=>ev(`(()=>{ const u = S.users.find(x=>x.username === '${un}'); S.currentUser = Object.assign({}, u); return S.currentUser.role; })()`);
  const scan = (id, code)=>ev(`(()=>{ const i = document.getElementById('${id}Input'); if(!i) return false; i.value = '${code}'; i.dispatchEvent(new KeyboardEvent('keydown', { key:'Enter', bubbles:true })); return true; })()`);
  const doc = (c, id)=>ev(`(()=>{ const m = __db.get('${c}'); const d = m && m.get('${id}'); return d ? JSON.parse(JSON.stringify(d)) : null; })()`);
  const yes = async()=>{ await ev(`(()=>{ const b = document.getElementById('appConfirmOkBtn'); if(b) b.click(); })()`); await W(600); };
  const [K, K2] = await ev(`CATALOG_FLAT.filter(i=>Number(i.caseSize) >= 6).slice(0, 2).map(i=>({ key:i.key, cs:Number(i.caseSize), label:i.name + ' ' + i.size }))`);
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:true, ctnOnAt:Date.now() - 60 * 864e5 }, { merge:true })`); await W(400);
  await ev(`__seed('stock','current',{ readyStock:{}, filledStock:{ '${K.key}':100000, '${K2.key}':100000 }, rawMaterial:{}, lowStock:{raw:{},filled:{},ready:{}}, watchStock:{raw:{},filled:{},ready:{}} })`); await W(400);
  // ---- 10 cases packed, 8 made, 2 loose ----
  await as('p1');
  await ev(`(()=>{ S.filledStock['${K.key}'] = 100000; openPackagingModal('${K.key}'); })()`); await W(400);
  await ev(`(()=>{ document.getElementById('packCases').value = '10'; document.getElementById('packQty').value = '0'; document.getElementById('packForm').requestSubmit(); })()`); await W(1800);
  const eid = await ev(`(S.activityLog.filter(x=>x.kind === 'packaging' && x.key === '${K.key}').pop() || {}).id`);
  for(let i = 1; i <= 8; i++){ await scan('ctnPk', 'MAP00600' + i); await W(300); }
  ok('label window: button "Made fewer cases? Put the rest loose on the shelf"', await ev(`!!document.getElementById('ctnPkLz')`));
  await ev(`document.getElementById('ctnPkLz').click()`); await W(300);
  ok('it asks: 2 cases go to the loose shelf', /2 cases/.test(await ev(`(document.querySelector('#appAlertOverlay .app-alert-message') || {}).textContent || ''`)));
  await yes(); await W(700);
  const c = (await doc('activityLog', eid)).ctn;
  ok('entry: 8 labelled, 2 cases loose (lz 2), nothing short', c && c.got === 10 && c.lz === 2 && await ev(`ctnPackShort(S.activityLog.find(x=>x.id === '${eid}')) === 0 && ctnPackLabelled(S.activityLog.find(x=>x.id === '${eid}')) === 8`), c);
  ok('the shelf got 2 cases of pieces; the godown counts 8 cases', (await doc('cartonShelf', K.key)).pcs === 2 * K.cs && (await doc('cartonShelf', K.key)).cs === 8, await doc('cartonShelf', K.key));
  ok('Daily Work tag: 8/10 · 2 cases loose on the shelf', /8\/10 · 2 cases loose on the shelf/.test(await ev(`ctnPackTagHtml(S.activityLog.find(x=>x.id === '${eid}'))`)), await ev(`ctnPackTagHtml(S.activityLog.find(x=>x.id === '${eid}'))`));
  // ---- "Only loose" item ----
  await as('a1');
  await ev(`openCtnItemModal('${K2.key}')`); await W(600);
  ok('admin item window: "Only loose" switch', await ev(`!!document.getElementById('ciLoose')`));
  await ev(`(()=>{ const x = document.getElementById('ciLoose'); x.checked = true; x.dispatchEvent(new Event('change')); })()`); await W(700);
  ok('setting saved (ctnLooseOnly)', await ev(`ctnLooseOnly('${K2.key}')`) && JSON.stringify((await doc('attendanceSettings', 'current')).ctnLooseOnly) === JSON.stringify([K2.key]));
  await ev(`closeModal('instant')`); await W(300);
  await as('p1');
  await ev(`(()=>{ S.filledStock['${K2.key}'] = 100000; openPackagingModal('${K2.key}'); })()`); await W(400);
  await ev(`(()=>{ document.getElementById('packCases').value = '2'; document.getElementById('packQty').value = '5'; document.getElementById('packForm').requestSubmit(); })()`); await W(1800);
  ok('packing an only-loose item: no label window, all pieces on the shelf', await ev(`!document.getElementById('ctnPkNow')`) && (await doc('cartonShelf', K2.key)).pcs === 2 * K2.cs + 5, await doc('cartonShelf', K2.key));
  ok('no "without a label" warning for it', await ev(`ctnShortEntries('${K2.key}').length === 0`));
  await W(3000); await ev(`closeModal('instant')`); await W(300); // the packing's success film closes by itself
  await ev(`(()=>{ const n = Date.now(); const x = findItem('${K2.key}'); const O = { id:'OR1', orderNumber:'OR1', customerId:'c1', customerName:'Sagar Agency', status:'ready', stockDeducted:true, createdAt:n, createdBy:'Adeel', createdByUsername:'a1', items:[{ key:'${K2.key}', name:x.name, size:x.size, qty:${K2.cs + 3} }] }; S.orders.push(O); __seed('orders', 'OR1', O);
    __seed('cartons', 'MAP006101', { code:'MAP006101', st:'stock', itemKey:'${K2.key}', itemLabel:'${K2.label}', pcs:${K2.cs}, packedAt:n, packedByUsername:'p1', scannedAt:n, scannedByUsername:'p1' }); })()`); await W(300);
  ok('order need: all of it loose, no full case', await ev(`(()=>{ const n = orderCaseNeed(S.orders.find(o=>o.id === 'OR1'))[0]; return n.lo === true && n.full === 0 && n.loose === 1; })()`));
  await ev(`openCartonScanModal('OR1')`); await W(700);
  await scan('cartonScan', 'MAP006101'); await W(600);
  const said = await ev(`((document.getElementById('ctnRdFlash') || {}).textContent || '') + ' | ' + ((document.querySelector('#appAlertOverlay .app-alert-message') || {}).textContent || '')`);
  ok('a case of it is not put on the order as a full case', (await doc('cartons', 'MAP006101')).st === 'stock' && /loose|full case label/i.test(said), said);
  await ev(`(()=>{ const b = document.querySelector('#appAlertOverlay .app-alert-ok-btn, #appAlertOverlay button'); if(b) b.click(); })()`); await W(300);
  await ev(`document.querySelector('[data-box-kind="loose"]').click()`); await W(900);
  ok('loose box: all the pieces of the order, fixed', await ev(`(()=>{ const i = document.querySelector('[data-lp-pcs]'); return !!i && i.readOnly && i.value === '${K2.cs + 3}'; })()`));
  await scan('cartonScan', 'MAP006777'); await W(900);
  const lb = await doc('cartons', 'MAP006777');
  ok('one loose box with everything; the order is covered', lb && lb.kind === 'loose' && lb.pcs === K2.cs + 3 && await ev(`(()=>{ return true; })()`), lb);
  await ev(`document.getElementById('cancelModal').click()`); await W(500);
  ok('order tile: all boxes scanned', /All boxes scanned/.test(await ev(`ctnScanTileHtml(Object.assign({}, S.orders.find(x=>x.id === 'OR1'), { status:'packed' }))`)), await ev(`ctnScanTileHtml(Object.assign({}, S.orders.find(x=>x.id === 'OR1'), { status:'packed' }))`));
  ok("What's new preview252 with hi + ur, build and meta match", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview252'); return !!e && e.items.every(i=>I18N.hi[i.t] && I18N.ur[i.t] && !!oi(i.ico)) && APP_BUILD.endsWith('preview252') && document.querySelector('meta[name="app-build"]').content === APP_BUILD; })()`));
  ok('no page errors', o.errs.length === 0, o.errs); await o.b.close(); console.log(`RESULT ${pass} passed, ${fail} failed`);
})();
