// Round 168: Tally bills -- "Send for bill", auto send at Ready to dispatch, status chip, switch on the verify page
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,700):''));} };
const SEED = `(()=>{
  const n = Date.now(), DAY = 864e5, today = localDateKey(n);
  const O = (id, key, qty, st, more)=>{ const x = findItem(key); return Object.assign({ id, orderNumber:id.toUpperCase(), customerId:'c1', customerName:'Sharma Traders', customerCity:'Agra', status:st, stockDeducted: st !== 'pending', createdAt:n - DAY, dispatchOn:today, items:[{ key, name:x.name, size:x.size, qty }] }, more || {}); };
  S.customers = [{ id:'c1', name:'Sharma Traders', gstin:'09ABCDE1234F1Z5', city:'Agra', address:'Main Road', phone:'9999999999', transport:'VRL', discountPercent:10 }];
  S.orders = [O('k1', 'Olife__1L', 30, 'processing'), O('k2', 'Olife__1L', 24, 'ready'), O('k3', 'Castor Oil__100ml', 60, 'ready'), O('k4', 'Olife__1L', 12, 'pending'), O('k5', 'Olife__1L', 12, 'processed')];
  const ord = new Map(); S.orders.forEach(o=>ord.set(o.id, JSON.parse(JSON.stringify(o)))); __db.set('orders', ord);
  const cus = new Map(); S.customers.forEach(c=>cus.set(c.id, JSON.parse(JSON.stringify(c)))); __db.set('customers', cus);
  return today;
})()`;
const doc = id=>`JSON.parse(JSON.stringify(__db.get('orders').get('${id}') || null))`;
(async()=>{
  const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev = o.ev;
  await o.login('a1'); await o.page.waitForTimeout(400);
  await ev(SEED); await o.page.waitForTimeout(300);
  const reOrders = `(()=>{ S.view='orders'; lastRenderedHtml = null; render(); })()`;
  ok('build is preview193 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 193 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview193 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview193'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  // ---- off by default
  await ev(reOrders); await o.page.waitForTimeout(300);
  ok('off by default: no Send for bill button, no chip', await ev(`!billOn() && !document.querySelector('[data-bill-send]') && !document.querySelector('.ot-bill')`));
  await ev(`markOrderPacked('k3', null, true)`); await o.page.waitForTimeout(300);
  ok('off: Ready to dispatch writes nothing for the bill', await ev(`(()=>{ const d = ${doc('k3')}; return d.status === 'packed' && d.billWant === undefined && d.billSent === undefined; })()`));
  // ---- switch on the verify page
  await ev(`(()=>{ S.view='verify'; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(600);
  ok('verify page: Tally bills card, Off, auto box disabled, address shown', await ev(`(()=>{ const c = document.getElementById('vtBillCard'); return !!c && !document.getElementById('vtBillOn').checked && document.getElementById('vtBillAuto').disabled && c.innerText.includes('billPull') && /BILL-DEPLOY/.test(c.innerText); })()`));
  await ev(`(()=>{ const b = document.getElementById('vtBillOn'); b.checked = true; b.dispatchEvent(new Event('change')); })()`); await o.page.waitForTimeout(500);
  ok('turned on: saved in attendanceSettings/current (billOn true), auto on by default', await ev(`__db.get('attendanceSettings').get('current').billOn === true && billOn() && billAutoOn()`));
  if(SHOT){ await ev(`document.getElementById('vtBillCard').scrollIntoView()`); await o.page.screenshot({ path: SHOT + '_card.png' }); }
  // ---- buttons by status
  await ev(reOrders); await o.page.waitForTimeout(300);
  const B = await ev(`[...document.querySelectorAll('[data-bill-send]')].map(b=>b.dataset.billSend).sort()`);
  const B2 = await ev(`S.orders.filter(billCanSend).map(x=>x.id).sort()`);
  ok('Send for bill on accepted orders (processing / ready / packed / processed), not on pending', B.indexOf('k1') >= 0 && B.indexOf('k4') < 0 && B2.join() === 'k1,k2,k3,k5', [B, B2]);
  // ---- manual send
  const rb0 = await ev(`__dbStats.reads`); await ev(`fsDb.collection('orders').doc('k4').set({ zz:1 }, { merge:true })`); await o.page.waitForTimeout(400);
  const base = (await ev(`__dbStats.reads`)) - rb0; // what any one order write costs (the open listeners see the change)
  const w0 = await ev(`__dbStats.writes`), r0 = await ev(`__dbStats.reads`);
  await ev(`document.querySelector('[data-bill-send="k1"]').click()`); await o.page.waitForTimeout(400);
  const D1 = await ev(doc('k1'));
  ok('manual send: billWant + billSent rev 1 + by', D1.billWant === true && D1.billSent && D1.billSent.rev === 1 && D1.billSent.by === 'a1' && !!D1.billSent.sig, D1 && D1.billSent);
  ok('billPay: party from the customer (GSTIN, city, discount) + items (sku, qty, case size, MRP)', D1.billPay.party.name === 'Sharma Traders' && D1.billPay.party.gstin === '09ABCDE1234F1Z5' && D1.billPay.party.omsDiscountPct === 10 && D1.billPay.party.city === 'Agra'
    && D1.billPay.items.length === 1 && D1.billPay.items[0].sku === 'Olife__1L' && D1.billPay.items[0].qty === 30 && D1.billPay.items[0].caseSize > 0, D1.billPay);
  const WR = { w:(await ev(`__dbStats.writes`)) - w0, r:(await ev(`__dbStats.reads`)) - r0 };
  WR.base = base;
  ok('one write, no extra reads (same as any order write)', WR.w === 1 && WR.r <= base, WR);
  await ev(reOrders); await o.page.waitForTimeout(300);
  ok('chip: sent, waiting for the office software; button says Send again', await ev(`(()=>{ const c = document.querySelector('[data-order-id="k1"] .ot-bill, .ot-bill'); return !!c && /waiting for the office/.test(c.innerText) && /again/.test(document.querySelector('[data-bill-send="k1"]').innerText); })()`));
  await ev(`showToast = (m)=>{ window.__toast = m; }; document.querySelector('[data-bill-send="k1"]').click()`); await o.page.waitForTimeout(200);
  ok('pressed again while waiting: no write, says already waiting', await ev(`/already waiting/i.test(window.__toast) && ${doc('k1')}.billSent.rev === 1`));
  // ---- the office software took it (billPull writes) -> chip
  await ev(`(()=>{ const x = S.orders.find(q=>q.id==='k1'); x.billWant = false; x.billTook = { at:Date.now(), rev:1 }; })()`); await ev(reOrders); await o.page.waitForTimeout(200);
  ok('chip: taken by the office software', await ev(`/taken by the office/.test(document.querySelector('.ot-bill').innerText)`));
  await ev(`(()=>{ const x = S.orders.find(q=>q.id==='k1'); x.billDone = { gst:{ no:'GST-123', at:Date.now(), rev:1 }, challan:{ no:'45', at:Date.now(), rev:1 } }; })()`); await ev(reOrders); await o.page.waitForTimeout(200);
  ok('chip: Billed: GST GST-123 · Challan 45', await ev(`(()=>{ const c = document.querySelector('.ot-bill'); return c.classList.contains('ot-bill-billed') && /Billed: GST GST-123 · Challan 45/.test(c.innerText); })()`));
  if(SHOT){ await ev(`document.querySelector('.ot-bill').scrollIntoView({block:'center'})`); await o.page.screenshot({ path: SHOT + '_chip.png' }); }
  await ev(`window.__conf = null; showConfirm = (m, y)=>{ window.__conf = m; }; document.querySelector('[data-bill-send="k1"]').click()`); await o.page.waitForTimeout(200);
  ok('send again after billed: asks first', await ev(`/already billed/i.test(window.__conf || '')`));
  // ---- items changed after sending
  await ev(`(()=>{ const x = S.orders.find(q=>q.id==='k1'); x.items[0].qty = 36; })()`); await ev(reOrders); await o.page.waitForTimeout(200);
  ok('chip: changed after sending', await ev(`/Changed after sending/.test(document.querySelector('.ot-bill').innerText)`));
  await ev(`document.querySelector('[data-bill-send="k1"]').click()`); await o.page.waitForTimeout(400);
  const D2 = await ev(doc('k1'));
  ok('changed order goes again as rev 2 with the new qty (no question)', D2.billWant === true && D2.billSent.rev === 2 && D2.billPay.items[0].qty === 36, D2.billSent);
  // ---- auto at Ready to dispatch (ROUND 169: one write with the packing fields)
  const wp0 = await ev(`__dbStats.writes`);
  await ev(`markOrderPacked('k2', null, true)`); await o.page.waitForTimeout(400);
  ok('auto: packing + bill go in ONE write', (await ev(`__dbStats.writes`)) - wp0 === 1, await ev(`__dbStats.writes`) - wp0);
  const D3 = await ev(doc('k2'));
  ok('auto: Ready to dispatch sends for bill (rev 1)', D3.status === 'packed' && D3.billWant === true && D3.billSent.rev === 1 && D3.billPay.items[0].qty === 24, D3);
  // already sent + unchanged -> not again
  await ev(`(()=>{ const x = S.orders.find(q=>q.id==='k2'); x.status = 'ready'; x.billWant = false; x.billTook = { at:1, rev:1 }; __db.get('orders').get('k2').billWant = false; })()`);
  const at0 = D3.billSent.at;
  await ev(`markOrderPacked('k2', null, true)`); await o.page.waitForTimeout(400);
  const D4 = await ev(doc('k2'));
  ok('auto: sent before and unchanged -> not sent again', D4.billWant === false && D4.billSent.at === at0 && D4.billSent.rev === 1, D4.billSent);
  // changed -> auto goes again as rev 2
  await ev(`(()=>{ const x = S.orders.find(q=>q.id==='k2'); x.status = 'ready'; x.items[0].qty = 48; })()`);
  await ev(`markOrderPacked('k2', null, true)`); await o.page.waitForTimeout(400);
  const D5 = await ev(doc('k2'));
  ok('auto: changed -> goes again (rev 2)', D5.billWant === true && D5.billSent.rev === 2 && D5.billPay.items[0].qty === 48, D5.billSent);
  // auto off
  await ev(`saveMachineSettings({ billAuto:false })`); await o.page.waitForTimeout(300);
  await ev(`(()=>{ const x = S.orders.find(q=>q.id==='k3'); x.status = 'ready'; })()`);
  await ev(`markOrderPacked('k3', null, true)`); await o.page.waitForTimeout(400);
  ok('auto off: Ready to dispatch does not send', await ev(`${doc('k3')}.billWant === undefined`));
  // a failed write (rules not deployed) does not break the packing write
  await ev(`saveMachineSettings({ billAuto:true })`); await o.page.waitForTimeout(200);
  // the joint write refused (e.g. rules) -> the packing fields are saved alone
  await ev(`(()=>{ const x = S.orders.find(q=>q.id==='k3'); x.status = 'ready'; x.items[0].qty = 72; window.__realColl = fsDb.collection.bind(fsDb);
    fsDb.collection = function(n){ const c = window.__realColl(n); if(n !== 'orders') return c; const realDoc = c.doc.bind(c);
      c.doc = function(id){ const d = realDoc(id); const realSet = d.set.bind(d); d.set = function(f, o2){ return (f && f.billWant) ? Promise.reject({ code:'permission-denied' }) : realSet(f, o2); }; return d; }; return c; }; })()`);
  await ev(`markOrderPacked('k3', null, true)`); await o.page.waitForTimeout(500);
  await ev(`fsDb.collection = window.__realColl`);
  const D6 = await ev(doc('k3'));
  ok('joint write refused: the packing is still saved (status packed), no bill fields', D6.status === 'packed' && D6.billWant === undefined, D6);
  if(SHOT){ await ev(reOrders); await o.page.waitForTimeout(300); await o.page.screenshot({ path: SHOT + '_orders.png' }); }
  ok('no page errors', o.errs.length === 0, o.errs);
  await o.b.close();
  // ---- other roles
  const f = await openOms(process.argv[2]); await f.login('f1'); await f.ev(SEED); await f.ev(`saveMachineSettings({ billOn:true })`).catch(()=>{}); await f.ev(`(()=>{ S.attendanceSettings = Object.assign({}, S.attendanceSettings, { billOn:true }); S.view='orders'; lastRenderedHtml = null; render(); })()`); await f.page.waitForTimeout(300);
  ok('filling login: no Send for bill button, no chip', await f.ev(`!document.querySelector('[data-bill-send]') && !billCanSend(S.orders[0])`));
  await f.b.close();
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); console.log('RESULT: crashed'); process.exit(1); });
