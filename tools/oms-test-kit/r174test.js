// Round 174: the batch month is picked by hand. Packing form: this month (default) / last month / next month. Ready to dispatch
// checklist: a month dropdown on every item (this month + the 4 before; in the last week also the next one), kept in
// packChecked[].m; the order, carton scan and bill data use it; a sent bill whose batches changed goes again (new rev).
// Run in the day: TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:00:00 node r174test.js ../../index.html [SHOTPREFIX]
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
(async()=>{
  const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1, viewport:{ width:390, height:844 } }); const ev = o.ev;
  await o.login('a1'); await o.page.waitForTimeout(400);
  ok('build is preview199 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 199 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview199 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview199'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  const C = await ev(`(()=>{ const ol = findItem('Olife__1L').cat, ca = findItem('Castor Oil__100ml').cat; Object.keys(S.batchReferences || {}).forEach(k=>{ if(k !== ol) delete S.batchReferences[k]; });
    S.batchReferences[ol] = 34; fsSetStaticSubKey('batchReferences', ol, 34); S.batchReferences[ca] = ''; fsSetStaticSubKey('batchReferences', ca, ''); return { ol, ca, mk:batchMonthKey(Date.now()), now:batchTextFor('Olife__1L', Date.now()) }; })()`); await o.page.waitForTimeout(300);
  ok('test clock is in December 2026 (045)', C.mk === '2026-12' && C.now === '045 / Dec 2026', C);
  ok('month helpers: key, middle of the month, shift', await ev(`batchMonthKey(batchMonthTs('2027-01')) === '2027-01' && batchMonthTs('x') === 0 && batchMonthKey(batchMonthShift(1)) === '2027-01' && batchMonthKey(batchMonthShift(-4)) === '2026-08'`));
  // ---- packing form: this / last / next month ----
  await ev(`(()=>{ S.filledStock = Object.assign({}, S.filledStock, { 'Olife__1L':500, 'Olife__500ml':500, 'Castor Oil__100ml':500 }); safeSet('app:filledStock', S.filledStock); openPackagingModal('Olife__1L'); })()`); await o.page.waitForTimeout(400);
  const PF = await ev(`(()=>{ const s = document.getElementById('packBatchSel'); return s ? { v:s.value, o:[...s.options].map(x=>x.value + '=' + x.textContent) } : null; })()`);
  ok('packing form: month dropdown, this month by default', !!PF && PF.v === '2026-12', PF);
  ok('packing form: this month, last month, next month; the picked one shows the full batch, the others the month only', !!PF && PF.o.join('|') === '2026-12=045 / Dec 2026|2026-11=Nov 2026|2027-01=Jan 2027', PF);
  ok('dropdown opened: months only', await ev(`(()=>{ const s = document.getElementById('packBatchSel'); s.dispatchEvent(new Event('mousedown')); return [...s.options].map(x=>x.textContent).join('|') === 'Dec 2026|Nov 2026|Jan 2027'; })()`));
  ok('month picked (dropdown closed): the full batch shows', await ev(`(()=>{ const s = document.getElementById('packBatchSel'); s.value = '2027-01'; s.dispatchEvent(new Event('change')); return s.options[s.selectedIndex].textContent === '046 / Jan 2027' && s.options[0].textContent === 'Dec 2026'; })()`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '_packform.png' });
  await ev(`(()=>{ const s = document.getElementById('packBatchSel'); s.value = '2027-01'; s.dispatchEvent(new Event('change')); document.getElementById('packQty').value = '12'; document.querySelector('#packForm button[type=submit]').click(); })()`); await o.page.waitForTimeout(800);
  ok('packing entry saved with the month picked (next month = 046 / Jan 2027)', await ev(`(()=>{ const e = S.activityLog.filter(x=>x.kind==='packaging').slice(-1)[0]; return e && e.batch === '046 / Jan 2027' && e.qty === 12; })()`));
  await ev(`closeModal && closeModal()`);
  await ev(`openPackagingModal('Olife__500ml')`); await o.page.waitForTimeout(300);
  await ev(`(()=>{ document.getElementById('packQty').value = '24'; document.querySelector('#packForm button[type=submit]').click(); })()`); await o.page.waitForTimeout(800);
  ok('left as it is: this month (045 / Dec 2026)', await ev(`(()=>{ const e = S.activityLog.filter(x=>x.kind==='packaging').slice(-1)[0]; return e && e.key === 'Olife__500ml' && e.batch === '045 / Dec 2026'; })()`));
  await ev(`closeModal && closeModal()`);
  await ev(`openPackagingModal('Castor Oil__100ml')`); await o.page.waitForTimeout(300);
  ok('product with no number: no dropdown, the old message', await ev(`!document.getElementById('packBatchSel') && /No batch number set/.test(document.getElementById('packBatch').innerText)`));
  await ev(`closeModal && closeModal()`);
  // ---- Ready to dispatch checklist ----
  await ev(`(()=>{ const n = Date.now(); const it = (k, q)=>{ const x = findItem(k); return { key:k, name:x.name, size:x.size, qty:q }; };
    S.attendanceSettings = Object.assign({}, S.attendanceSettings, { billOn:true, billAuto:true });
    S.orders = [ { id:'k3', orderNumber:'K3', customerId:'c1', customerName:'Sharma Traders', status:'ready', stockDeducted:true, createdAt:n - 864e5, readyAt:n - 3600e3, items:[it('Olife__1L', 24), it('Olife__500ml', 48), it('Castor Oil__100ml', 72)] } ];
    const m = new Map(); S.orders.forEach(x=>m.set(x.id, JSON.parse(JSON.stringify(x)))); __db.set('orders', m); S.view='orders'; lastRenderedHtml = null; render(); markOrderPacked('k3'); })()`); await o.page.waitForTimeout(500);
  const CK = await ev(`(()=>{ const s = [...document.querySelectorAll('#chkBody [data-chk-bm]')]; return s.map(x=>({ k:x.dataset.chkBm, v:x.value, o:[...x.options].map(y=>y.value) })); })()`);
  ok('checklist: a month dropdown on every item shown', CK.length === 3, CK);
  ok('checklist: this month by default + the 4 before (no next month)', CK.length && CK.every(x=>x.v === '2026-12' && x.o.join() === '2026-12,2026-11,2026-10,2026-09,2026-08'), CK);
  ok('checklist: the box shows the full batch, the list months only', await ev(`[...document.querySelector('#chkBody [data-chk-bm]').options].map(x=>x.textContent).join('|') === '045 / Dec 2026|Nov 2026|Oct 2026|Sep 2026|Aug 2026'`));
  ok('checklist: a product with no number says so', await ev(`(()=>{ const s = document.querySelector('#chkBody [data-chk-bm="Castor Oil__100ml"]'); const r = s.closest('.chk-row'); return s.options[s.selectedIndex].textContent === 'Dec 2026' && /No batch number set/.test(r.innerText); })()`));
  ok('checklist: the add button is still there for each item', await ev(`document.querySelectorAll('#chkBody [data-chk-tick]').length === 3`));
  // row 2 -> Nov (not added yet), row 1 -> Oct and added: row 2 keeps Nov after the repaint
  await ev(`(()=>{ const s = [...document.querySelectorAll('#chkBody [data-chk-bm]')]; s[1].value = '2026-11'; s[1].dispatchEvent(new Event('change')); s[0].value = '2026-10'; s[0].dispatchEvent(new Event('change')); })()`);
  ok('checklist: Oct picked shows 043 / Oct 2026', await ev(`(()=>{ const s = document.querySelector('#chkBody [data-chk-bm]'); return s.options[s.selectedIndex].textContent === '043 / Oct 2026'; })()`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '_check.png' });
  await ev(`document.querySelector('#chkBody [data-chk-tick]').click()`); await o.page.waitForTimeout(300);
  const after1 = await ev(`(()=>{ const o = S.orders.find(x=>x.id==='k3'); return { pc:o.packChecked, sel:[...document.querySelectorAll('#chkBody [data-chk-bm]')].map(x=>x.dataset.chkBm + '=' + x.value) }; })()`);
  ok('added item keeps its month in packChecked (m)', after1.pc.length === 1 && after1.pc[0].k === 'Olife__1L' && after1.pc[0].m === '2026-10', after1);
  ok('a month picked on another row survives the repaint', after1.sel.indexOf('Olife__500ml=2026-11') >= 0, after1);
  await ev(`document.querySelector('#chkBody [data-chk-tick]').click()`); await o.page.waitForTimeout(300);
  await ev(`document.querySelector('#chkBody [data-chk-tick]').click()`); await o.page.waitForTimeout(300);
  const pc = await ev(`S.orders.find(x=>x.id==='k3').packChecked`);
  ok('all three added with their months (Oct, Nov, this month)', pc.length === 3 && pc.find(x=>x.k==='Olife__1L').m === '2026-10' && pc.find(x=>x.k==='Olife__500ml').m === '2026-11' && pc.find(x=>x.k==='Castor Oil__100ml').m === '2026-12', pc);
  ok('saved to the order doc (packChecked, no new field)', await ev(`(()=>{ const d = __db.get('orders').get('k3'); return d && Array.isArray(d.packChecked) && d.packChecked.length === 3 && d.packChecked.every(x=>x.m); })()`));
  const done = await ev(`(()=>{ const d = document.querySelector('#chkBody .chk-done'); if(d) d.open = true; return [...document.querySelectorAll('#chkBody .chk-bm-d')].map(x=>x.textContent); })()`);
  ok('added list shows each item\'s batch', done.join('|').indexOf('043 / Oct 2026') >= 0 && done.join('|').indexOf('044 / Nov 2026') >= 0, done);
  if(SHOT){ await o.page.waitForTimeout(200); await o.page.screenshot({ path: SHOT + '_checkdone.png' }); }
  // untick one: the others keep their months
  await ev(`document.querySelector('#chkBody [data-chk-untick]').click()`); await o.page.waitForTimeout(300);
  ok('taking one back keeps the others\' months', await ev(`(()=>{ const p = S.orders.find(x=>x.id==='k3').packChecked; return p.length === 2 && p.every(x=>x.m); })()`));
  await ev(`document.querySelector('#chkBody [data-chk-tick]').click()`); await o.page.waitForTimeout(300);
  await ev(`closeModal && closeModal(); markOrderPacked('k3', null, true)`); await o.page.waitForTimeout(600);
  ok('order is Ready to dispatch', await ev(`S.orders.find(x=>x.id==='k3').status === 'packed'`));
  ok('order batch = the month picked (Olife 1L Oct -> 043 / Oct 2026; 500ml Nov -> 044)', await ev(`(()=>{ const o = S.orders.find(x=>x.id==='k3'); return orderBatchText(o, 'Olife__1L') === '043 / Oct 2026' && orderBatchText(o, 'Olife__500ml') === '044 / Nov 2026' && orderBatchText(o, 'Castor Oil__100ml') === ''; })()`));
  await ev(`(()=>{ S.view='orders'; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(400);
  const tile = await ev(`[...document.querySelectorAll('.oti-batch')].map(x=>x.textContent)`);
  ok('order tile shows the picked batches', tile.join('|').indexOf('043 / Oct 2026') >= 0 && tile.join('|').indexOf('044 / Nov 2026') >= 0, tile);
  if(SHOT){ await ev(`(()=>{ const x = document.querySelector('.oti-batch'); if(x) x.closest('.order-tile').scrollIntoView({ block:'start' }); })()`); await o.page.waitForTimeout(200); await o.page.screenshot({ path: SHOT + '_order.png' }); }
  ok('carton scan shows the picked batch', await ev(`cartonBillHtml({ found:true, code:'A1', carton:{ code:'A1', itemLabel:'Olife 1L', pcs:12, scannedAt:Date.now() }, order:S.orders.find(x=>x.id==='k3'), cartons:[] }).includes('043 / Oct 2026')`));
  ok('bill data for the office software = the picked batch', await ev(`(()=>{ const p = billPayFor(S.orders.find(x=>x.id==='k3')); return p.items.find(i=>i.sku==='Olife__1L').batch === '043 / Oct 2026' && p.items.find(i=>i.sku==='Olife__500ml').batch === '044 / Nov 2026'; })()`));
  ok('auto bill at Ready to dispatch went with the picked batch', await ev(`(()=>{ const d = __db.get('orders').get('k3'); return !!(d && d.billPay && d.billPay.items.find(i=>i.sku==='Olife__1L').batch === '043 / Oct 2026'); })()`));
  // ---- a bill sent before (with this month's batch): only the batch changed -> goes again as a new version ----
  await ev(`(()=>{ const n = Date.now(); const it = (k, q)=>{ const x = findItem(k); return { key:k, name:x.name, size:x.size, qty:q }; };
    const mk = (id, extra)=>Object.assign({ id, orderNumber:id.toUpperCase(), customerId:'c1', customerName:'Sharma Traders', status:'ready', stockDeducted:true, createdAt:n - 864e5, items:[it('Olife__1L', 12), it('Olife__500ml', 24), it('Mustard Oil__1L', 12)],
      packChecked:[{k:'Olife__1L', q:12, m:'2026-11'}, {k:'Olife__500ml', q:24, m:'2026-12'}, {k:'Mustard Oil__1L', q:12, m:'2026-12'}] }, extra || {});
    const a = mk('k4'), b = mk('k5');
    [a, b].forEach(x=>{ const f = billFields(Object.assign({}, x, { packChecked:[] }), true); Object.assign(x, f, { billWant:false, billTook:{ at:n, rev:1 } }); });
    b.billDone = { challan:{ no:'45', at:n, rev:1 }, gst:{ no:'G-9', at:n, rev:1 } };
    S.orders.push(a, b); __db.get('orders').set('k4', JSON.parse(JSON.stringify(a))); __db.get('orders').set('k5', JSON.parse(JSON.stringify(b)));
    markOrderPacked('k4', null, true); markOrderPacked('k5', null, true); })()`); await o.page.waitForTimeout(700);
  const R = await ev(`(()=>{ const a = __db.get('orders').get('k4'), b = __db.get('orders').get('k5'); return { a:{ rev:a.billSent.rev, want:a.billWant, bt:a.billPay.items.find(i=>i.sku==='Olife__1L').batch }, b:{ rev:b.billSent.rev, want:b.billWant, bt:b.billPay.items.find(i=>i.sku==='Olife__1L').batch } }; })()`);
  ok('sent, not billed: goes again as v2 with the new batch', R.a.rev === 2 && R.a.want === true && R.a.bt === '044 / Nov 2026', R);
  ok('already billed: not sent again', R.b.rev === 1 && R.b.want === false && R.b.bt === '045 / Dec 2026', R);
  // ---- the book checklist has no month ----
  ok('billing (book) checklist has no month dropdown', await ev(`(()=>{ const o = { id:'z', items:[{key:'Olife__1L',name:'Olife',size:'1L',qty:1},{key:'Olife__500ml',name:'Olife',size:'500ml',qty:1},{key:'Mustard Oil__1L',name:'Mustard Oil',size:'1L',qty:1}] }; return checklistBodyHtml(o, 'book', {}).indexOf('data-chk-bm') < 0 && checklistBodyHtml(o, 'pack', {}).indexOf('data-chk-bm') >= 0; })()`));
  // ---- a 1-2 item order: a small Batch window first ----
  await ev(`(()=>{ const n = Date.now(); const it = (k, q)=>{ const x = findItem(k); return { key:k, name:x.name, size:x.size, qty:q }; };
    const a = { id:'k6', orderNumber:'K6', customerId:'c2', customerName:'Gupta Stores', status:'ready', stockDeducted:true, createdAt:n - 864e5, items:[it('Olife__1L', 12), it('Mustard Oil__1L', 12)] };
    const b = { id:'k7', orderNumber:'K7', customerId:'c3', customerName:'Verma & Sons', status:'ready', stockDeducted:true, createdAt:n - 864e5, items:[it('Mustard Oil__1L', 12), it('Castor Oil__100ml', 72)] };
    S.orders.push(a, b); __db.get('orders').set('k6', JSON.parse(JSON.stringify(a))); __db.get('orders').set('k7', JSON.parse(JSON.stringify(b))); markOrderPacked('k6'); })()`); await o.page.waitForTimeout(400);
  const PB = await ev(`(()=>{ const s = [...document.querySelectorAll('[data-pb-bm]')]; return { n:s.length, v:s.map(x=>x.value), go:!!document.getElementById('pbGoBtn'), st:S.orders.find(x=>x.id==='k6').status, opts:s[0] ? s[0].options.length : 0 }; })()`);
  ok('2-item order: Batch window opens first (a month per item, this month by default, 5 months)', PB.n === 2 && PB.go && PB.v.join() === '2026-12,2026-12' && PB.opts === 5 && PB.st === 'ready', PB);
  await ev(`(()=>{ const s = document.querySelector('[data-pb-bm="Olife__1L"]'); s.value = '2026-11'; s.dispatchEvent(new Event('change')); })()`);
  if(SHOT){ await o.page.waitForTimeout(200); await o.page.screenshot({ path: SHOT + '_small.png' }); }
  const w0 = await ev(`__dbStats.writes`);
  await ev(`document.getElementById('pbGoBtn').click()`); await o.page.waitForTimeout(300);
  ok('then the cartons window as before (nothing written yet)', await ev(`!!document.querySelector('.modal') && S.orders.find(x=>x.id==='k6').status === 'ready'`) && (await ev(`__dbStats.writes`)) === w0);
  await ev(`closeModal && closeModal(); markOrderPacked('k6', null, true)`); await o.page.waitForTimeout(500);
  const D6 = await ev(`(()=>{ const d = __db.get('orders').get('k6'); return { st:d.status, pc:d.packChecked }; })()`);
  ok('2-item order packed; the months saved with the packing write', D6.st === 'packed' && Array.isArray(D6.pc) && D6.pc.find(x=>x.k==='Olife__1L').m === '2026-11' && D6.pc.find(x=>x.k==='Mustard Oil__1L').m === '2026-12', D6);
  ok('2-item order shows the picked batch (044 / Nov 2026)', await ev(`orderBatchText(S.orders.find(x=>x.id==='k6'), 'Olife__1L') === '044 / Nov 2026'`));
  await ev(`markOrderPacked('k7', null, true)`); await o.page.waitForTimeout(400);
  ok('no product with a number: no Batch window, packed straight away', await ev(`S.orders.find(x=>x.id==='k7').status === 'packed' && !document.getElementById('pbGoBtn')`));
  // ---- no next month at Ready to dispatch, even at the month end ----
  await o.page.clock.setSystemTime(new Date(2026, 11, 28, 12));
  ok('month end: still this month + the 4 before (no next month)', await ev(`batchDispatchOffs().join() === '0,-1,-2,-3,-4'`));
  const errs = o.errs.filter(e=>!/not-found/.test(e));
  ok('no page errors', errs.length === 0, errs);
  console.log(`RESULT ${fail ? 'FAIL' : 'PASS'} ${pass}/${pass+fail}`); await o.b.close(); process.exit(fail ? 1 : 0);
})();
