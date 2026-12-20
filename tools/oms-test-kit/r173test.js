// Round 173: batch numbers by themselves ("045 / Dec 2026") on packing entries, orders (from Ready to dispatch), the plan's
// Pack rows, the carton scan and the bill data; products with no starting number are listed for the admin.
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
(async()=>{
  const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1, viewport:{ width:390, height:844 } }); const ev = o.ev;
  await o.login('a1'); await o.page.waitForTimeout(400);
  ok('build is preview198 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 198 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview198 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview198'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  // Olife: Jan 2026 = 34 -> Dec 2026 = 045; Castor: no number
  const C = await ev(`(()=>{ const ol = findItem('Olife__1L').cat, ca = findItem('Castor Oil__100ml').cat; Object.keys(S.batchReferences || {}).forEach(k=>{ if(k !== ol) delete S.batchReferences[k]; });
    S.batchReferences[ol] = 34; fsSetStaticSubKey('batchReferences', ol, 34); S.batchReferences[ca] = ''; fsSetStaticSubKey('batchReferences', ca, ''); return { ol, ca }; })()`); await o.page.waitForTimeout(300);
  const dec = `new Date(2026, 11, 20, 11).getTime()`, nov = `new Date(2026, 10, 28, 11).getTime()`;
  ok('format: 045 / Dec 2026 (Jan 2026 number 34 + 11 months)', await ev(`batchTextFor('Olife__1L', ${dec})`) === '045 / Dec 2026', await ev(`batchTextFor('Olife__1L', ${dec})`));
  ok('every size of the product shares it; November = 044', await ev(`batchTextFor('Olife__500ml', ${dec}) === '045 / Dec 2026' && batchTextFor('Olife__1L', ${nov}) === '044 / Nov 2026'`));
  ok('no number for a product without a starting number', await ev(`batchTextFor('Castor Oil__100ml', ${dec}) === ''`));
  // packing entry: the batch goes on by itself
  await ev(`(()=>{ S.filledStock = Object.assign({}, S.filledStock, { 'Olife__1L':500, 'Castor Oil__100ml':500 }); safeSet('app:filledStock', S.filledStock); openPackagingModal('Olife__1L'); })()`); await o.page.waitForTimeout(400);
  const now = await ev(`batchTextFor('Olife__1L', Date.now())`);
  const pb = await ev(`(()=>{ const b = document.getElementById('packBatch'); return b && !b.hidden ? b.innerText : null; })()`);
  ok('packing form shows the batch number (no typing)', !!pb && pb.includes(now) && now.length > 0, { pb, now });
  ok('the note box is for box marking now', await ev(`/Box marking/i.test(document.getElementById('packForm').innerText)`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '_packform.png' });
  await ev(`(()=>{ document.getElementById('packQty').value = '24'; document.querySelector('#packForm button[type=submit]').click(); })()`); await o.page.waitForTimeout(800);
  const E = await ev(`(()=>{ const e = S.activityLog.filter(x=>x.kind==='packaging').slice(-1)[0]; return e && { batch:e.batch, qty:e.qty, lab:activityLabel(e), id:e.id }; })()`);
  ok('packing entry saved with its batch', E && E.batch === now && E.qty === 24, E);
  ok('activity label carries the batch', E && E.lab.includes('Batch ' + now), E);
  await ev(`(()=>{ document.querySelectorAll('#cancelModal, .modal-actions .btn-primary').forEach(b=>{ if(/OK|Close|Done/i.test(b.textContent)) b.click(); }); closeModal && closeModal(); S.dailyWorkDate = localDateKey(Date.now()); S.view='dailywork'; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(500);
  const dw = await ev(`[...document.querySelectorAll('.dwr-batch')].map(x=>x.textContent)`);
  ok('Daily Work packing row shows the batch', dw.some(x=>x.includes(now)), dw);
  if(SHOT){ await ev(`(()=>{ const x = document.querySelector('.dwr-batch'); if(x) x.scrollIntoView({ block:'center' }); })()`); await o.page.waitForTimeout(200); await o.page.screenshot({ path: SHOT + '_dw.png' }); }
  // a product with no number: packing staff are told to ask the admin, nothing is saved as batch
  await o.login('p1'); await o.page.waitForTimeout(400);
  await ev(`(()=>{ S.filledStock = Object.assign({}, S.filledStock, { 'Castor Oil__100ml':500 }); safeSet('app:filledStock', S.filledStock); openPackagingModal('Castor Oil__100ml'); })()`); await o.page.waitForTimeout(400);
  ok('no number: the packing form says so (ask the admin)', await ev(`/No batch number set/.test(document.getElementById('packBatch').innerText) && /ask the admin/.test(document.getElementById('packBatch').innerText)`));
  await ev(`closeModal && closeModal()`); await o.login('a1'); await o.page.waitForTimeout(400); // packing staff only save in the entry window; the admin any time
  await ev(`(()=>{ S.filledStock = Object.assign({}, S.filledStock, { 'Castor Oil__100ml':500 }); safeSet('app:filledStock', S.filledStock); openPackagingModal('Castor Oil__100ml'); })()`); await o.page.waitForTimeout(400);
  await ev(`(()=>{ document.getElementById('packQty').value = '10'; document.querySelector('#packForm button[type=submit]').click(); })()`); await o.page.waitForTimeout(800);
  { const ce = await ev(`(()=>{ const e = S.activityLog.filter(x=>x.kind==='packaging' && x.key==='Castor Oil__100ml').slice(-1)[0]; return e ? JSON.stringify(e) : null; })()`); ok('no number: entry saved without a batch field', !!ce && !/"batch"/.test(ce), ce); }
  await ev(`closeModal && closeModal()`);
  // orders: batch from Ready to dispatch (packedAt)
  await o.login('a1'); await o.page.waitForTimeout(400);
  await ev(`(()=>{ const n = Date.now(); const it = (k, q)=>{ const x = findItem(k); return { key:k, name:x.name, size:x.size, qty:q }; };
    S.orders = [ { id:'k1', orderNumber:'K1', customerId:'c1', customerName:'Sharma Traders', status:'packed', stockDeducted:true, createdAt:n - 864e5, packedAt:${nov}, packedBy:'Admin', items:[it('Olife__1L', 24), it('Castor Oil__100ml', 72)] },
      { id:'k2', orderNumber:'K2', customerId:'c1', customerName:'Gupta Stores', status:'processing', stockDeducted:true, createdAt:n - 3600e3, items:[it('Olife__1L', 12)] } ];
    const m = new Map(); S.orders.forEach(x=>m.set(x.id, JSON.parse(JSON.stringify(x)))); __db.set('orders', m); S.view='orders'; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(600);
  ok('order: batch of the month it was made Ready to dispatch (Nov -> 044 / Nov 2026)', await ev(`orderBatchText(S.orders.find(x=>x.id==='k1'), 'Olife__1L') === '044 / Nov 2026'`));
  ok('order not ready yet: no batch', await ev(`orderBatchText(S.orders.find(x=>x.id==='k2'), 'Olife__1L') === ''`));
  const tile = await ev(`[...document.querySelectorAll('.oti-batch')].map(x=>x.textContent)`);
  ok('order tile shows the batch under the item (only the ready order, only products with a number)', tile.length === 1 && tile[0].includes('044 / Nov 2026'), tile);
  if(SHOT){ await ev(`(()=>{ const x = document.querySelector('.oti-batch'); if(x) x.closest('.order-tile').scrollIntoView({ block:'start' }); })()`); await o.page.waitForTimeout(200); await o.page.screenshot({ path: SHOT + '_order.png' }); }
  ok('carton scan view shows the batch too', await ev(`cartonBillHtml({ found:true, code:'A1', carton:{ code:'A1', itemLabel:'Olife 1L', pcs:12, scannedAt:Date.now() }, order:S.orders.find(x=>x.id==='k1'), cartons:[] }).includes('044 / Nov 2026')`));
  ok('bill data for the office software carries the batch (not part of the change check)', await ev(`(()=>{ const p = billPayFor(S.orders.find(x=>x.id==='k1')); const a = p.items.find(i=>i.sku==='Olife__1L'), b = p.items.find(i=>i.sku==='Castor Oil__100ml'); const s1 = billSig(p); a.batch = 'x'; return a.batch && b.batch === '' && billSig(p) === s1; })()`));
  ok('bill data batch = 044 / Nov 2026', await ev(`billPayFor(S.orders.find(x=>x.id==='k1')).items.find(i=>i.sku==='Olife__1L').batch === '044 / Nov 2026'`));
  // plan Pack rows
  const P = await ev(`(()=>{ const n = Date.now(); S.readyStock = Object.assign({}, S.readyStock, { 'Olife__1L':-12 }); S.filledStock = Object.assign({}, S.filledStock, { 'Olife__1L':500 }); _ppMemo = { key:null }; S.view='plan'; S.ppDay=0; lastRenderedHtml = null; render();
    return [...document.querySelectorAll('.prp-tag.prp-batch')].map(x=>x.textContent); })()`); await o.page.waitForTimeout(300);
  ok('plan Pack row shows the batch to write', P.some(x=>/Batch \d{3} \/ [A-Z][a-z]{2} \d{4}/.test(x)), P);
  // admin: products with no number are listed
  await ev(`openBatchModal()`); await o.page.waitForTimeout(300);
  const miss = await ev(`(()=>{ const b = document.querySelector('.bt-miss'); return b ? { txt:b.innerText, n:b.querySelectorAll('[data-bt-pick]').length, hasOl:[...b.querySelectorAll('[data-bt-pick]')].some(x=>x.dataset.btPick === ${JSON.stringify(C.ol)}), hasCa:[...b.querySelectorAll('[data-bt-pick]')].some(x=>x.dataset.btPick === ${JSON.stringify(C.ca)}) } : null; })()`);
  ok('Batch Number window lists products with no number (Olife not in it)', !!miss && miss.n >= 1 && !miss.hasOl && miss.hasCa, miss);
  await ev(`document.querySelector('[data-bt-pick]').click()`); await o.page.waitForTimeout(300);
  ok('tapping one picks it, ready to save its number', await ev(`!!document.getElementById('batchRefInput')`));
  ok('Batch Number window shows "045 / Dec 2026" style (spaces round the slash)', await ev(`(()=>{ const s = document.getElementById('batchItemSel'); s.value = ${JSON.stringify(C.ol)}; s.dispatchEvent(new Event('change')); return / \\/ [A-Z][a-z]{2} \\d{4}/.test(document.getElementById('batchResultBox').innerText); })()`));
  if(SHOT){ await ev(`(()=>{ const s = document.getElementById('batchItemSel'); s.value = ''; s.dispatchEvent(new Event('change')); })()`); await o.page.waitForTimeout(200); await o.page.screenshot({ path: SHOT + '_modal.png' }); }
  await ev(`closeModal && closeModal()`);
  const errs = o.errs.filter(e=>!/not-found/.test(e));
  ok('no page errors', errs.length === 0, errs);
  console.log(`RESULT ${fail ? 'FAIL' : 'PASS'} ${pass}/${pass+fail}`); await o.b.close(); process.exit(fail ? 1 : 0);
})();
