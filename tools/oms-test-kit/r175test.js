// Round 175: Challan first, GST bill only after Ready to Dispatch. billPay.gstReady; at Ready to Dispatch an order already sent
// goes again (new rev, gstReady true, final batches) -- the "GST bill can be made now" signal; Undo sends gstReady false; never
// once the GST bill is made. The bill chip shows the GST step.
// Run in the day: TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:00:00 node r175test.js ../../index.html [SHOTPREFIX]
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
(async()=>{
  const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1, viewport:{ width:390, height:844 } }); const ev = o.ev;
  await o.login('a1'); await o.page.waitForTimeout(400);
  ok('build is preview200 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 200 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview200 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview200'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  await ev(`(()=>{ const n = Date.now(); const it = (k, q)=>{ const x = findItem(k); return { key:k, name:x.name, size:x.size, qty:q }; };
    S.attendanceSettings = Object.assign({}, S.attendanceSettings, { billOn:true, billAuto:true });
    const mk = (id, st, extra)=>Object.assign({ id, orderNumber:id.toUpperCase(), customerId:'c1', customerName:'Sharma Traders', status:st, stockDeducted:true, createdAt:n - 864e5, items:[it('Olife__1L', 12), it('Mustard Oil__1L', 12)] }, extra || {});
    S.orders = [ mk('g1', 'processing'), mk('g2', 'ready'), mk('g3', 'ready'), mk('g4', 'ready'), mk('g5', 'ready') ];
    const m = new Map(); S.orders.forEach(x=>m.set(x.id, JSON.parse(JSON.stringify(x)))); __db.set('orders', m); S.view='orders'; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(400);
  const D = id=>ev(`(()=>{ const d = __db.get('orders').get('${id}'); return d ? { st:d.status, want:d.billWant, rev:d.billSent && d.billSent.rev, gr:d.billPay && d.billPay.gstReady, sig:d.billSent && d.billSent.sig } : null; })()`);
  ok('bill data: gstReady false before Ready to Dispatch, true after; not part of the change check', await ev(`(()=>{ const a = S.orders.find(x=>x.id==='g1'); const p1 = billPayFor(a); const s1 = billSig(p1); const b = Object.assign({}, a, { status:'packed' }); const p2 = billPayFor(b); return p1.gstReady === false && p2.gstReady === true && billSig(p2) === s1; })()`));
  // g1: sent by hand while in processing
  await ev(`sendOrderForBill('g1', false)`); await o.page.waitForTimeout(400);
  let d = await D('g1'); ok('sent in processing: rev 1, gstReady false', d && d.rev === 1 && d.want === true && d.gr === false, d);
  ok('chip: "GST bill: after Ready to Dispatch"', await ev(`orderBillHtml(S.orders.find(x=>x.id==='g1')).indexOf('GST bill: after Ready to Dispatch') >= 0`));
  // office software takes it, makes the Challan; order goes to packing, then Ready to Dispatch
  await ev(`(()=>{ const x = S.orders.find(y=>y.id==='g1'); x.billWant = false; x.billTook = { at:Date.now(), rev:1 }; x.billDone = { challan:{ no:'45', at:Date.now(), rev:1 } }; x.status = 'ready'; x.booked = true; __db.get('orders').set('g1', JSON.parse(JSON.stringify(x))); })()`);
  const sig0 = d.sig;
  await ev(`markOrderPacked('g1', null, true)`); await o.page.waitForTimeout(500);
  d = await D('g1'); ok('Ready to Dispatch: goes again as rev 2 with gstReady true (the signal), same items', d.st === 'packed' && d.rev === 2 && d.want === true && d.gr === true && d.sig === sig0, d);
  ok('chip: "GST bill: can be made now" (Challan made)', await ev(`(()=>{ const h = orderBillHtml(S.orders.find(x=>x.id==='g1')); return h.indexOf('GST bill: can be made now') >= 0 && h.indexOf('ot-bill-gst ok') >= 0; })()`));
  if(SHOT){ await ev(`(()=>{ S.orderFilter = 'packed'; lastRenderedHtml = null; render(); const x = document.querySelector('.ot-bill-gst'); if(x) x.closest('.order-tile').scrollIntoView({ block:'start' }); })()`); await o.page.waitForTimeout(300); await o.page.screenshot({ path: SHOT + '_chip.png' }); }
  // undo: the go goes back
  await ev(`(()=>{ const x = S.orders.find(y=>y.id==='g1'); x.billWant = false; __db.get('orders').get('g1').billWant = false; undoMarkOrderPacked('g1'); })()`); await o.page.waitForTimeout(500);
  d = await D('g1'); ok('Undo Ready to Dispatch: rev 3, gstReady false, waiting again', d.st === 'ready' && d.rev === 3 && d.gr === false && d.want === true, d);
  ok('chip back to "after Ready to Dispatch"', await ev(`orderBillHtml(S.orders.find(x=>x.id==='g1')).indexOf('GST bill: after Ready to Dispatch') >= 0`));
  // g2: sent, no Challan yet -> still the signal; chip says make the Challan first
  await ev(`sendOrderForBill('g2', false)`); await o.page.waitForTimeout(300);
  await ev(`markOrderPacked('g2', null, true)`); await o.page.waitForTimeout(400);
  d = await D('g2'); ok('no Challan yet: the signal still goes (rev 2, gstReady true)', d.rev === 2 && d.gr === true, d);
  ok('chip: "GST bill: make the Challan first"', await ev(`orderBillHtml(S.orders.find(x=>x.id==='g2')).indexOf('GST bill: make the Challan first') >= 0`));
  // g3: GST bill already made -> nothing goes again
  await ev(`sendOrderForBill('g3', false)`); await o.page.waitForTimeout(300);
  await ev(`(()=>{ const x = S.orders.find(y=>y.id==='g3'); x.billWant = false; x.billDone = { challan:{ no:'46', at:1, rev:1 }, gst:{ no:'G-7', at:1, rev:1 } }; __db.get('orders').set('g3', JSON.parse(JSON.stringify(x))); markOrderPacked('g3', null, true); })()`); await o.page.waitForTimeout(400);
  d = await D('g3'); ok('GST bill made: not sent again at Ready to Dispatch', d.st === 'packed' && d.rev === 1 && d.want === false, d);
  ok('GST bill made: no GST step line on the chip', await ev(`orderBillHtml(S.orders.find(x=>x.id==='g3')).indexOf('ot-bill-gst') < 0`));
  // g4: auto send off -- an order already sent still gets the signal
  await ev(`sendOrderForBill('g4', false)`); await o.page.waitForTimeout(300);
  await ev(`(()=>{ S.attendanceSettings.billAuto = false; markOrderPacked('g4', null, true); })()`); await o.page.waitForTimeout(400);
  d = await D('g4'); ok('auto send off: an order already sent still gets the signal', d.rev === 2 && d.gr === true, d);
  // g5: auto send off, never sent -> nothing; auto on, never sent -> first send already gstReady
  await ev(`markOrderPacked('g5', null, true)`); await o.page.waitForTimeout(400);
  d = await D('g5'); ok('auto send off, never sent: nothing sent', d.st === 'packed' && d.rev === undefined, d);
  await ev(`(()=>{ S.attendanceSettings.billAuto = true; const n = Date.now(); const it = (k, q)=>{ const x = findItem(k); return { key:k, name:x.name, size:x.size, qty:q }; }; const g6 = { id:'g6', orderNumber:'G6', customerId:'c2', customerName:'Gupta Stores', status:'ready', stockDeducted:true, createdAt:n, items:[it('Olife__1L', 12)] }; S.orders.push(g6); __db.get('orders').set('g6', JSON.parse(JSON.stringify(g6))); markOrderPacked('g6', null, true); })()`); await o.page.waitForTimeout(400);
  d = await D('g6'); ok('auto send on, first send at Ready to Dispatch: rev 1, gstReady true', d.rev === 1 && d.gr === true && d.want === true, d);
  // packed again with nothing new: no extra send
  await ev(`(()=>{ const x = S.orders.find(y=>y.id==='g6'); x.status = 'processed'; })()`);
  ok('dispatched after: no new signal needed', await ev(`billGstSignal(S.orders.find(x=>x.id==='g6')) === false`));
  const errs = o.errs.filter(e=>!/not-found/.test(e));
  ok('no page errors', errs.length === 0, errs);
  console.log(`RESULT ${fail ? 'FAIL' : 'PASS'} ${pass}/${pass+fail}`); await o.b.close(); process.exit(fail ? 1 : 0);
})();
