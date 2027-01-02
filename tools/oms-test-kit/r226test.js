// ROUND 226: carton stock vs app stock (per-item counter cs on cartonShelf, Show / Recount, reasons), Work for today, remove
// missing cases after a godown check, loose box pieces not typed.
// TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:00:00 node r226test.js ../../index.html
const { openOms } = require('./harness.js'); const F = process.argv[2];
let pass = 0, fail = 0; const ok = (n, c, i)=>{ if(c){ pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (i !== undefined ? ' -- ' + JSON.stringify(i).slice(0, 700) : '')); } };
(async()=>{
  const o = await openOms(F, { viewport:{ width:390, height:900 } }), ev = o.ev, pg = o.page, W = ms=>pg.waitForTimeout(ms);
  await o.login('a1'); await W(700);
  const as = un=>ev(`(()=>{ const u = S.users.find(x=>x.username === '${un}'); S.currentUser = Object.assign({}, u); return S.currentUser.role; })()`);
  const scan = (id, code)=>ev(`(()=>{ const i = document.getElementById('${id}Input'); if(!i) return false; i.value = '${code}'; i.dispatchEvent(new KeyboardEvent('keydown', { key:'Enter', bubbles:true })); return true; })()`);
  const doc = (c, id)=>ev(`(()=>{ const m = __db.get('${c}'); const d = m && m.get('${id}'); return d ? JSON.parse(JSON.stringify(d)) : null; })()`);
  const yes = async()=>{ await ev(`(()=>{ const b = document.getElementById('appConfirmOkBtn'); if(b) b.click(); })()`); await W(600); };
  const Ks = await ev(`CATALOG_FLAT.filter(i=>Number(i.caseSize) >= 6).slice(0, 3).map(i=>({ key:i.key, cs:Number(i.caseSize), label:i.name + ' ' + i.size }))`);
  const [K, K2, K3] = Ks;
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:true, ctnOnAt:Date.now() - 60 * 864e5 }, { merge:true })`); await W(400);
  // ---- counters move with the cases ----
  await ev(`__seed('stock','current',{ readyStock:{}, filledStock:{ '${K3.key}':10000 }, rawMaterial:{}, lowStock:{raw:{},filled:{},ready:{}}, watchStock:{raw:{},filled:{},ready:{}} })`); await W(400);
  await as('p1');
  await ev(`(()=>{ S.filledStock['${K3.key}'] = 10000; openPackagingModal('${K3.key}'); })()`); await W(400);
  await ev(`(()=>{ document.getElementById('packCases').value = '2'; document.getElementById('packQty').value = '0'; document.getElementById('packForm').requestSubmit(); })()`); await W(1800);
  await scan('ctnPk', 'MAP005001'); await W(400); await scan('ctnPk', 'MAP005002'); await W(600);
  await ev(`document.getElementById('ctnPkDone').click()`); await W(500);
  ok('labelling at packing counts 2 godown cases (cartonShelf.cs)', (await doc('cartonShelf', K3.key) || {}).cs === 2, await doc('cartonShelf', K3.key));
  await ev(`openCtnOpenModal()`); await W(400); await scan('owScan', 'MAP005001'); await W(700); await ev(`closeModal('instant')`); await W(300);
  ok('opening a case (loose) counts one less, its pieces on the shelf', (await doc('cartonShelf', K3.key)).cs === 1 && (await doc('cartonShelf', K3.key)).pcs === K3.cs, await doc('cartonShelf', K3.key));
  // ---- comparison ----
  await ev(`(()=>{ const n = Date.now(); const x = findItem('${K.key}');
    __seed('cartonShelf', '${K.key}', { key:'${K.key}', cs:3, pcs:5, csAt:n, byUsername:'a1' });
    S.readyStock['${K.key}'] = ${2 * K.cs + 5 - 6};
    const O = { id:'OR1', orderNumber:'OR1', customerId:'c1', customerName:'Sagar Agency', customerCity:'Agra', status:'ready', stockDeducted:true, createdAt:n - 3600e3, createdBy:'Adeel', createdByUsername:'a1', items:[{ key:'${K.key}', name:x.name, size:x.size, qty:${K.cs} }] };
    S.orders.push(O); __seed('orders', 'OR1', O);
    const P = { id:'OR2', orderNumber:'OR2', customerId:'c1', customerName:'Borocelle INDIA', status:'packed', stockDeducted:true, createdAt:n - 7200e3, createdBy:'Adeel', createdByUsername:'a1', items:[{ key:'${K2.key}', name:findItem('${K2.key}').name, size:findItem('${K2.key}').size, qty:${K2.cs} }] };
    S.orders.push(P); __seed('orders', 'OR2', P);
    S.retailSales = (S.retailSales || []).concat([{ id:'RS1', type:'sale', at:n - 3600e3, items:[{ key:'${K.key}', itemLabel:'x', qty:6 }], by:'Adeel', byUsername:'a1' }]); })()`); await W(300);
  await as('a1');
  await ev(`(()=>{ S.view = 'home'; render(); })()`); await W(300);
  const r0 = await ev(`__dbStats.reads`);
  await ev(`(()=>{ S.view = 'cartons'; lastRenderedHtml = null; render(); })()`); await W(800);
  ok('Cartons tab: 0 reads on opening, Work for today + comparison card', (await ev(`__dbStats.reads`)) - r0 === 0 && await ev(`!!document.querySelector('.ctn-todo') && !!document.getElementById('ctnCmpCard')`), (await ev(`__dbStats.reads`)) - r0);
  ok('Work for today: the Ready to Dispatch order not scanned', await ev(`!!document.querySelector('[data-ctn-rtd="OR2"]')`));
  const r1 = await ev(`__dbStats.reads`);
  await ev(`document.getElementById('ctnCmpGo').click()`); await W(900);
  const nd = await ev(`__db.get('cartonShelf').size`);
  ok('Show: one read per item doc', (await ev(`__dbStats.reads`)) - r1 <= nd + 1, [(await ev(`__dbStats.reads`)) - r1, nd]);
  const row = await ev(`(()=>{ const b = document.querySelector('[data-ctn-item="${K.key}"]'); return b ? b.textContent.replace(/\\s+/g, ' ') : ''; })()`);
  ok('row: carton 3 cs + 5 pc, should be 3 cs − 1 pc… difference +6 pc', row.includes(`3 cs + 5 pc`) && /\+6 pc/.test(row), row);
  ok('differing rows come first and are marked', await ev(`document.querySelector('[data-ctn-item]').classList.contains('bad')`));
  await ev(`document.querySelector('[data-ctn-item="${K.key}"]').click()`); await W(700);
  const md = await ev(`document.querySelector('.modal').textContent.replace(/\\s+/g, ' ')`);
  ok('item window: carton stock, app stock, held for the open order, difference', /Carton stock/.test(md) && /Held for open orders/.test(md) && /more in cartons/.test(md), md.slice(0, 400));
  ok('the reason: the retail sale of 6 pc', /Retail sale/.test(md) && /6 pc/.test(md), md);
  ok('the open order listed with its scan 0 / 1 cs', /Sagar Agency/.test(md) && /scanned/.test(md), md);
  await ev(`closeModal('instant')`); await W(300);
  // after scanning the order's case the numbers stay equal (carton -1 case, scanned +1 case)
  ok('counter rule: scanned cases leave carton stock and the "should be" side alike', await ev(`(()=>{ const a = ctnCmpRow('${K.key}'); _ctnCmp.docs['${K.key}'].cs = 2; S.orders.find(o=>o.id === 'OR1').ctnScan = { by:{ '${K.key}':[1, 0] }, n:1 }; const b = ctnCmpRow('${K.key}'); return a.diff === b.diff; })()`));
  // ---- recount ----
  await ev(`(()=>{ const n = Date.now(); ['MAP005101','MAP005102'].forEach(c=>__seed('cartons', c, { code:c, st:'stock', itemKey:'${K2.key}', itemLabel:'${K2.label}', pcs:${K2.cs}, packedAt:n, packedByUsername:'p1', packedByName:'Imran', scannedAt:n, scannedByUsername:'p1' })); })()`);
  await ev(`(()=>{ S.view = 'cartons'; lastRenderedHtml = null; render(); })()`); await W(500);
  await ev(`document.getElementById('ctnCmpRc').click()`); await W(300); await yes(); await W(1200);
  const c2 = await doc('cartonShelf', K2.key);
  ok('Recount: the godown cases counted from the labels', c2 && c2.cs === 2 && c2.csAt > 0, c2);
  // ---- godown check: remove the missing ----
  await ev(`openGodownCheckModal('${K2.key}')`); await W(1000);
  await scan('gcScan', 'MAP005101'); await W(500);
  await ev(`document.getElementById('gcFinish').click()`); await W(300); await yes(); await W(1000);
  ok('check result: admin button "Remove the missing cases from carton stock"', await ev(`!!document.getElementById('gcDropMiss')`));
  await ev(`document.getElementById('gcDropMiss').click()`); await W(300); await yes(); await W(900);
  ok('the missing case is gone, the count one less', !(await doc('cartons', 'MAP005102')) && (await doc('cartonShelf', K2.key)).cs === 1, await doc('cartonShelf', K2.key));
  await ev(`closeModal('instant')`); await W(300);
  // ---- loose box pieces are fixed ----
  await ev(`(()=>{ const n = Date.now(); const x = findItem('${K3.key}'); const O = { id:'OR3', orderNumber:'OR3', customerId:'c1', customerName:'Sagar Agency', status:'ready', stockDeducted:true, createdAt:n, createdBy:'Adeel', createdByUsername:'a1', items:[{ key:'${K3.key}', name:x.name, size:x.size, qty:${K3.cs + 4} }] }; S.orders.push(O); __seed('orders', 'OR3', O); })()`);
  await as('p1'); await ev(`openCartonScanModal('OR3')`); await W(700);
  await ev(`document.querySelector('[data-box-kind="loose"]').click()`); await W(800);
  ok('loose box: the pieces (4) come from the order and cannot be typed', await ev(`(()=>{ const i = document.querySelector('[data-lp-pcs]'); return !!i && i.readOnly && i.value === '4'; })()`));
  await ev(`closeModal('instant')`); await W(300);
  // manager sees the comparison, packer does not
  await as('m1'); await ev(`(()=>{ S.view = 'cartons'; lastRenderedHtml = null; render(); })()`); await W(600);
  ok('manager: comparison card on the Cartons tab', await ev(`!!document.getElementById('ctnCmpCard')`));
  await as('p1'); await ev(`(()=>{ S.view = 'cartons'; lastRenderedHtml = null; render(); })()`); await W(600);
  ok('packer: Work for today, no comparison card', await ev(`!!document.querySelector('.ctn-todo') && !document.getElementById('ctnCmpCard')`));
  ok("What's new preview251 with hi + ur, build and meta match", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview251'); return !!e && e.items.every(i=>I18N.hi[i.t] && I18N.ur[i.t] && !!oi(i.ico)) && APP_BUILD.endsWith('preview251') && document.querySelector('meta[name="app-build"]').content === APP_BUILD; })()`));
  ok('no page errors', o.errs.length === 0, o.errs); await o.b.close(); console.log(`RESULT ${pass} passed, ${fail} failed`);
})();
