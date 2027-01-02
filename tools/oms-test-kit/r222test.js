// ROUND 222: Ready to Dispatch scan takes a case of another item of the order (and says so, that item goes on top);
// Total No. of Cases at dispatch comes from the scan (read-only; editable only on the admin's skip); the order tile shows
// what is scanned / left (order.ctnScan, one write after the scans).
// TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:00:00 node r222test.js ../../index.html
const { openOms } = require('./harness.js'); const F = process.argv[2];
let pass = 0, fail = 0; const ok = (n, c, i)=>{ if(c){ pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (i !== undefined ? ' -- ' + JSON.stringify(i).slice(0, 600) : '')); } };
(async()=>{
  const o = await openOms(F, { viewport:{ width:390, height:900 } }), ev = o.ev, pg = o.page, W = ms=>pg.waitForTimeout(ms);
  await o.login('a1'); await W(700);
  const as = un=>ev(`(()=>{ const u = S.users.find(x=>x.username === '${un}'); S.currentUser = Object.assign({}, u); return S.currentUser.role; })()`);
  const scan = (id, code)=>ev(`(()=>{ const i = document.getElementById('${id}Input'); if(!i) return false; i.value = '${code}'; i.dispatchEvent(new KeyboardEvent('keydown', { key:'Enter', bubbles:true })); return true; })()`);
  const flash = id=>ev(`(()=>{ const f = document.getElementById('${id}'); return f && !f.hidden ? f.className + ' | ' + f.textContent.replace(/\\s+/g, ' ') : ''; })()`);
  const doc = (c, id)=>ev(`(()=>{ const m = __db.get('${c}'); const d = m && m.get('${id}'); return d ? JSON.parse(JSON.stringify(d)) : null; })()`);
  const top = ()=>ev(`(()=>{ const r = document.querySelector('#cartonScanBody .ctn-row'); return r ? { k:r.dataset.ck, cur:r.classList.contains('is-cur') } : null; })()`);
  const keys = await ev(`CATALOG_FLAT.filter(i=>Number(i.caseSize) >= 6).slice(0, 2).map(i=>({ key:i.key, cs:Number(i.caseSize), label:i.name + ' ' + i.size }))`);
  const [K, K2] = keys;
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:true, ctnOnAt: Date.now() - 60000 }, { merge:true })`); await W(400);
  ok('switch on', await ev(`ctnOn()`));
  await ev(`(()=>{ const n = Date.now(); const it = (k, q)=>{ const x = findItem(k); return { key:k, name:x.name, size:x.size, qty:q }; };
    const mk = (id, st, items)=>({ id, orderNumber:id, customerId:'c1', customerName:'Sagar Agency', customerCity:'Agra', status:st, stockDeducted:true, createdAt:n - 3600e3, createdBy:'Adeel', createdByUsername:'a1', items });
    [mk('OR1', 'ready', [it('${K.key}', ${2 * K.cs}), it('${K2.key}', ${2 * K2.cs})]), mk('OR2', 'packed', [it('${K.key}', ${K.cs})])].forEach(x=>{ S.orders.push(x); __seed('orders', x.id, x); });
    const me = { packedAt:n, packedByUsername:'p1', packedByName:'Imran', lblAt:n, lblByUsername:'p1', lblByName:'Imran', scannedAt:n, scannedByUsername:'p1', scannedByName:'Imran' };
    [['MAP000021','${K.key}','${K.label}',${K.cs}],['MAP000022','${K.key}','${K.label}',${K.cs}],['MAP000023','${K2.key}','${K2.label}',${K2.cs}],['MAP000024','${K2.key}','${K2.label}',${K2.cs}]]
      .forEach(a=>__seed('cartons', a[0], Object.assign({ code:a[0], st:'stock', itemKey:a[1], itemLabel:a[2], pcs:a[3] }, me))); })()`);
  await W(400);
  await as('p1');
  await ev(`openCartonScanModal('OR1')`); await W(700);
  let tp = await top(); ok('at first the first item is on top', tp && tp.k === K.key && tp.cur, tp);
  const w0 = await ev(`__dbStats.writes`);
  await scan('cartonScan', 'MAP000023'); await W(600);
  let f = await flash('ctnRdFlash');
  ok('a case of the other item: green and "another item of this order"', /is-ok/.test(f) && /Another item of this order/.test(f) && f.includes(K2.label), f);
  tp = await top(); ok('that item goes on top and is lit', tp && tp.k === K2.key && tp.cur, tp);
  ok('the case is on the order', (await doc('cartons', 'MAP000023')).orderId === 'OR1');
  await scan('cartonScan', 'MAP000024'); await W(600);
  f = await flash('ctnRdFlash');
  ok('the next case of the item on top: no "another item" note', /is-ok/.test(f) && !/Another item/.test(f), f);
  tp = await top(); ok('item complete: the open item goes back on top', tp && tp.k === K.key && tp.cur, tp);
  await W(4600);
  let cs = (await doc('orders', 'OR1')).ctnScan;
  ok('a few seconds after the scans the order keeps a summary (n 2, K2 2 cases)', cs && cs.n === 2 && cs.by[K2.key] !== undefined && cs.un === 'p1', cs);
  ok('the summary by item', cs && JSON.stringify(cs.by[K2.key]) === '[2,0]' && !cs.by[K.key], cs);
  const tl = await ev(`ctnScanTileHtml(S.orders.find(x=>x.id === 'OR1'))`);
  ok('tile: red, 2 boxes scanned, left K 2 cases', /is-left/.test(tl) && /Scanned 2 boxes/.test(tl) && tl.includes(K.label) && /2 cases/.test(tl), tl);
  await ev(`(()=>{ closeModal('instant'); S.view = 'orders'; render(); })()`); await W(800);
  ok('tile line sits on the order card', await ev(`!!document.querySelector('.order-tile[data-order-id="OR1"] .ot-ctn.is-left')`));
  await ev(`openCartonScanModal('OR1')`); await W(700);
  await scan('cartonScan', 'MAP000021'); await W(500);
  await scan('cartonScan', 'MAP000022'); await W(500);
  await ev(`document.getElementById('cancelModal').click()`); await W(700);
  cs = (await doc('orders', 'OR1')).ctnScan;
  ok('closing the window saves at once (n 4)', cs && cs.n === 4 && JSON.stringify(cs.by[K.key]) === '[2,0]', cs);
  const w1 = await ev(`__dbStats.writes`);
  ok('writes: 4 case moves + 2 order summaries', w1 - w0 <= 7, w1 - w0);
  ok('tile: green, all 4 boxes', /is-ok/.test(await ev(`ctnScanTileHtml(S.orders.find(x=>x.id === 'OR1'))`)) && /All boxes scanned/.test(await ev(`ctnScanTileHtml(S.orders.find(x=>x.id === 'OR1'))`)));
  await ev(`openCartonScanModal('OR1')`); await W(700); await ev(`document.getElementById('cancelModal').click()`); await W(500);
  ok('opening again without a change writes nothing', (await ev(`__dbStats.writes`)) === w1, (await ev(`__dbStats.writes`)) - w1);
  // an order changed after the scan: the tile counts against the order as it is now
  ok('order edited after the scan: tile shows what is left', await ev(`(()=>{ const x = JSON.parse(JSON.stringify(S.orders.find(o=>o.id === 'OR1'))); x.items[0].qty = ${3 * K.cs}; return /is-left/.test(ctnScanTileHtml(x)) && /1 case/.test(ctnScanTileHtml(x)); })()`));
  ok('Ready to Dispatch without a scan: "Boxes not scanned yet"', /is-none/.test(await ev(`ctnScanTileHtml(S.orders.find(x=>x.id === 'OR2'))`)) && /Boxes not scanned yet · 1 box/.test(await ev(`ctnScanTileHtml(S.orders.find(x=>x.id === 'OR2'))`)));
  ok('processing / pending orders show no line', await ev(`ctnScanTileHtml(Object.assign({}, S.orders.find(x=>x.id === 'OR2'), { status:'processing' })) === ''`));

  // ---- dispatch: the number of cases comes from the scan ----
  await as('a1');
  await ev(`(()=>{ const x = S.orders.find(o=>o.id === 'OR1'); x.status = 'packed'; __seed('orders', 'OR1', Object.assign({}, __db.get('orders').get('OR1'), { status:'packed' })); })()`); await W(400);
  await ev(`openDispatchModal('OR1')`); await W(900);
  let dc = await ev(`(()=>{ const i = document.getElementById('dispatchCases'); return i ? { v:i.value, ro:i.readOnly } : null; })()`);
  ok('Total No. of Cases = 4 from the scan, cannot be typed', dc && dc.v === '4' && dc.ro === true, dc);
  ok('note: counted from the scanned boxes', await ev(`/Counted from the scanned/.test(document.querySelector('.modal').textContent)`));
  await ev(`closeModal('instant')`); await W(300);
  await ev(`openDispatchModal('OR2')`); await W(800);
  await ev(`document.getElementById('ctnSkipWhy').value = 'old goods without labels'; document.getElementById('ctnSkipGo').click()`); await W(900);
  dc = await ev(`(()=>{ const i = document.getElementById('dispatchCases'); return i ? { v:i.value, ro:i.readOnly } : null; })()`);
  ok("admin's dispatch without the full scan: the box can be typed", dc && dc.ro === false, dc);
  await ev(`closeModal('instant')`); await W(300);
  // the gate window's "All scanned — Dispatch" also fills the count
  await ev(`openCartonScanModal('OR1', { flow:'dispatch', onContinue: ()=>openDispatchModal('OR1') })`); await W(700);
  await ev(`document.getElementById('cartonFlowGo').click()`); await W(900);
  dc = await ev(`(()=>{ const i = document.getElementById('dispatchCases'); return i ? { v:i.value, ro:i.readOnly } : null; })()`);
  ok('from the scan window: 4, read-only', dc && dc.v === '4' && dc.ro === true, dc);
  await ev(`closeModal('instant')`); await W(300);
  // switch off = as before
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:false }, { merge:true })`); await W(500);
  ok('switch off: no tile line', await ev(`ctnScanTileHtml(S.orders.find(x=>x.id === 'OR1')) === ''`));
  await ev(`openDispatchModal('OR1')`); await W(900);
  dc = await ev(`(()=>{ const i = document.getElementById('dispatchCases'); return i ? { v:i.value, ro:i.readOnly } : null; })()`);
  ok('switch off: the box can be typed (filled from the scans as before)', dc && dc.ro === false && dc.v === '4', dc);
  await ev(`closeModal('instant')`); await W(300);
  ok("What's new preview247 with hi + ur, build and meta match", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview247'); return !!e && e.items.every(i=>I18N.hi[i.t] && I18N.ur[i.t] && !!oi(i.ico)) && APP_BUILD.endsWith('preview247') && document.querySelector('meta[name="app-build"]').content === APP_BUILD; })()`));
  ok('no page errors', o.errs.length === 0, o.errs); await o.b.close(); console.log(`RESULT ${pass} passed, ${fail} failed`);
})();
