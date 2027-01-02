// ROUND 222 screenshots: another item of the order at Ready to Dispatch, the order tile line, cases from the scan.
// node shot222.js FILE OUTPREFIX   (run it on preview246 too for old vs new)
const { openOms } = require('./harness.js'); const F = process.argv[2], OUT = process.argv[3];
(async()=>{
  const o = await openOms(F, { dpr:2, viewport:{ width:390, height:844 } }), ev = o.ev, pg = o.page, W = ms=>pg.waitForTimeout(ms);
  await o.login('a1'); await W(700);
  const shot = async n=>{ await W(500); await pg.screenshot({ path: OUT + n + '.png' }); };
  const as = un=>ev(`(()=>{ S.currentUser = Object.assign({}, S.users.find(x=>x.username === '${un}')); })()`);
  const scan = (id, code)=>ev(`(()=>{ const i = document.getElementById('${id}Input'); i.value = '${code}'; i.dispatchEvent(new KeyboardEvent('keydown', { key:'Enter', bubbles:true })); })()`);
  const top = ()=>ev(`(()=>{ const m = document.querySelector('.modal'); if(m) m.scrollTop = 0; })()`);
  const K = await ev(`(()=>{ const f = k=>{ const i = CATALOG_FLAT.find(x=>x.key === k) || CATALOG_FLAT.find(x=>Number(x.caseSize) >= 6 && Number(x.caseSize) <= 24); return { key:i.key, cs:Number(i.caseSize), label:i.name + ' ' + i.size }; };
    const L = CATALOG_FLAT.filter(x=>Number(x.caseSize) >= 6 && Number(x.caseSize) <= 48); return [L[0], L[1], L[2], CATALOG_FLAT[CATALOG_FLAT.length - 1]].map(i=>({ key:i.key, cs:Number(i.caseSize), label:i.name + ' ' + i.size })); })()`);
  await ev(`(()=>{ const n = Date.now(); const it = (k, q)=>{ const x = findItem(k); return { key:k, name:x.name, size:x.size, qty:q }; };
    __seed('stock','current',{ readyStock:{}, filledStock:{ '${K[0].key}':5000 }, rawMaterial:{}, lowStock:{raw:{},filled:{},ready:{}}, watchStock:{raw:{},filled:{},ready:{}} });
    const O = { id:'OR1', orderNumber:'01022027-007GM', customerId:'c1', customerName:'Borocelle INDIA', customerCity:'Lucknow', status:'ready', stockDeducted:true, createdAt:n - 3600e3, createdBy:'Adeel', createdByUsername:'a1',
      items:[it('${K[0].key}', ${3 * K[0].cs}), it('${K[1].key}', ${2 * K[1].cs}), it('${K[2].key}', ${Math.max(2, Math.floor(K[2].cs / 2))})] };
    S.orders.push(O); __seed('orders', 'OR1', O);
    const me = (by, d)=>({ packedAt:n - d * 864e5, packedByUsername:by, packedByName:by === 'p1' ? 'Imran' : 'Bilal', lblAt:n, lblByUsername:by, lblByName:'Imran', scannedAt:n, scannedByUsername:by, scannedByName:'Imran' });
    const st = (code, k, lab, cs, by, d, b)=>__seed('cartons', code, Object.assign({ code, st:'stock', itemKey:k, itemLabel:lab, pcs:cs, batch:b || '001 / Jan 2027' }, me(by, d)));
    ['231','232','233'].forEach((c, i)=>st('MAP000' + c, '${K[0].key}', '${K[0].label}', ${K[0].cs}, 'p1', 5));
    ['187','249'].forEach((c, i)=>st('MAP000' + c, '${K[0].key}', '${K[0].label}', ${K[0].cs}, i ? 'p2' : 'p1', i ? 1 : 5, i ? '001 / Jan 2027' : '045 / Dec 2026'));
    ['240','241'].forEach(c=>st('MAP000' + c, '${K[1].key}', '${K[1].label}', ${K[1].cs}, 'p2', 2));
    st('MAP000188', '${K[2].key}', '${K[2].label}', ${K[2].cs}, 'p1', 3);
    st('MAP000198', '${K[3].key}', '${K[3].label}', 12, 'p1', 3);
    __seed('cartonShelf', '${K[2].key}', { key:'${K[2].key}', pcs:2, byUsername:'p1' });
    const u = S.users.find(x=>x.username === 'p1'); if(u) u.name = 'Imran'; })()`);

  await ev(`(()=>{ const n = Date.now(); const it = (k, q)=>{ const x = findItem(k); return { key:k, name:x.name, size:x.size, qty:q }; };
    const O = { id:'OR2', orderNumber:'01022027-009GM', customerId:'c1', customerName:'Sagar Agency', customerCity:'Agra', status:'packed', stockDeducted:true, createdAt:n - 3600e3, createdBy:'Adeel', createdByUsername:'a1', items:[it('${K[0].key}', ${2 * K[0].cs})] };
    S.orders.push(O); __seed('orders', 'OR2', O); })()`);
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:true, ctnOnAt: Date.now() - 60000 }, { merge:true })`); await W(400);
  await as('p1');
  await ev(`openCartonScanModal('OR1')`); await W(700);
  await scan('cartonScan', 'MAP000231'); await W(600);
  await scan('cartonScan', 'MAP000240'); await W(900); await top();
  await shot('1-other-item');
  await ev(`document.getElementById('cancelModal').click()`); await W(600);
  await as('a1');
  await ev(`(()=>{ S.view = 'orders'; render(); })()`); await W(900);
  const el = await pg.$('.order-tile[data-order-id="OR1"]');
  if(el){ await el.scrollIntoViewIfNeeded(); await W(400); await el.screenshot({ path: OUT + '2-tile.png' }); }
  await ev(`openCartonScanModal('OR2', { flow:'dispatch', onContinue: ()=>openDispatchModal('OR2') })`); await W(700);
  await scan('cartonScan', 'MAP000187'); await W(600); await scan('cartonScan', 'MAP000249'); await W(800);
  await ev(`(()=>{ const b = document.getElementById('cartonFlowGo'); if(b) b.click(); })()`); await W(1200); await top();
  await shot('3-dispatch');
  await o.b.close();
})();
