// Round 184: an order sent for bill (not changed since) counts as booked in Daily Work; changed after sending =
// "Send for bill again" (admin) in place of Rebook; Book all remaining sends those again; delete of a sent order is
// admin only with a warning. Switch off = as before. node r184test.js FILE [SHOTPREFIX]
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
const SEED = `(()=>{
  const n = Date.now();
  const K = CATALOG_FLAT.map(x=>x.key).slice(0, 6);
  const it = (k, q)=>{ const x = findItem(k); return { key:k, name:x.name, size:x.size, qty:q }; };
  S.customers = [{ id:'c1', name:'Daa Traders', city:'Agra', discountPercent:10 }];
  const O = (id, more)=>Object.assign({ id, orderNumber:id.toUpperCase(), customerId:'c1', customerName:'Daa Traders', customerCity:'Agra', status:'processing', stockDeducted:false, createdAt:n - 3600e3, createdBy:'Sohail Khan', createdByUsername:'s1', items:[it(K[0], 12), it(K[1], 24)] }, more || {});
  S.orders = [O('b1'), O('b2'), O('b3')];
  const ord = new Map(); S.orders.forEach(o=>ord.set(o.id, JSON.parse(JSON.stringify(o)))); __db.set('orders', ord);
  const cus = new Map(); S.customers.forEach(c=>cus.set(c.id, JSON.parse(JSON.stringify(c)))); __db.set('customers', cus);
  S.dailyWorkDate = localDateKey(n);
  window.__confirms = []; showConfirm = function(m, yes){ __confirms.push(String(m)); yes(); };
  return K;
})()`;
const doc = id=>`JSON.parse(JSON.stringify(__db.get('orders').get('${id}') || null))`;
(async()=>{
  const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1, viewport:{ width:390, height:844 } }); const ev = o.ev, pg = o.page;
  await o.login('a1'); await pg.waitForTimeout(400);
  const K = await ev(SEED); await pg.waitForTimeout(300);
  ok('build is preview209 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 209 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview209 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview209'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  const dw = ()=>ev(`(()=>{ S.view='dailywork'; lastRenderedHtml = null; render(); })()`);
  const row = id => ev(`(()=>{ const b = document.querySelector('[data-book="orders|${id}"],[data-edit-entry="orders|${id}"],[data-dw-bill="${id}"]'); const r = b && b.closest('.dwr'); return r ? { txt:r.innerText, booked:r.classList.contains('is-booked'), btns:[...r.querySelectorAll('button')].map(x=>x.innerText.trim()) } : null; })()`);
  const counts = ()=>ev(`(()=>{ const m = /(\\d+) of (\\d+)/.exec((document.querySelector('.dw-booked') || {}).innerText || ''); return m ? [Number(m[1]), Number(m[2])] : null; })()`);
  // 1. switch off: as before
  await dw(); await pg.waitForTimeout(300);
  let R = await row('b1');
  ok('switch off: order row has Book', R && R.btns.some(x=>/Book/.test(x)), R);
  await ev(`(()=>{ const b = S.orders.find(x=>x.id==='b3'); b.billSent = { at:Date.now(), by:'a1', rev:1, sig:billSig(billPayFor(b)) }; b.billWant = true; })()`);
  await dw(); await pg.waitForTimeout(200);
  ok('switch off: an order sent earlier still needs Book (as before)', await ev(`!dwDone(S.orders.find(x=>x.id==='b3'))`) && (await row('b3')).btns.some(x=>/Book/.test(x)));
  await ev(`(()=>{ const b = S.orders.find(x=>x.id==='b3'); delete b.billSent; delete b.billWant; })()`);
  // turn on
  await ev(`saveMachineSettings({ billOn:true })`).catch(()=>{}); await ev(`S.attendanceSettings = Object.assign({}, S.attendanceSettings, { billOn:true })`);
  await dw(); await pg.waitForTimeout(300);
  const c0 = await counts();
  // 2. send for bill
  const w0 = await ev(`__dbStats.writes`), r0 = await ev(`__dbStats.reads`);
  await ev(`sendOrderForBill('b1', false)`); await pg.waitForTimeout(400);
  const wN = (await ev(`__dbStats.writes`)) - w0;
  await dw(); await pg.waitForTimeout(300);
  R = await row('b1');
  ok('sent: one write (the send), as before', wN === 1, wN);
  ok('sent: row shows "Sent for bill" + ✅ Booked look, no Book button', R && /Sent for bill/.test(R.txt) && R.booked && !R.btns.some(x=>/Book/.test(x)), R);
  ok('sent: admin keeps Edit (behind ⋯)', await ev(`(()=>{ return !!document.querySelector('[data-edit-entry="orders|b1"]') && !document.querySelector('[data-book="orders|b1"]'); })()`));
  const c1 = await counts();
  ok('counted as booked in "N of M booked"', c1 && c0 && c1[0] === c0[0] + 1 && c1[1] === c0[1], { c0, c1 });
  ok('counted done in the Orders section and dwDone', await ev(`dwDone(S.orders.find(x=>x.id==='b1')) && orderBillDone(S.orders.find(x=>x.id==='b1'))`));
  ok('not marked booked in the database (the Challan books it)', (await ev(doc('b1'))).booked !== true);
  // taken / billed chip
  await ev(`(()=>{ const b = S.orders.find(x=>x.id==='b1'); b.billWant = false; b.billTook = { at:Date.now(), rev:1 }; })()`); await dw(); await pg.waitForTimeout(150);
  ok('chip: taken by the office software', /taken by the office software/.test((await row('b1')).txt));
  // 3. booked + edited after sending: open again, highlight, "Send for bill again"
  await ev(`(()=>{ const b = S.orders.find(x=>x.id==='b1'); b.bookWas = bookSnapOf(b, b.customerName); b.items[1].qty = 48; __db.get('orders').set('b1', JSON.parse(JSON.stringify(b))); })()`);
  await dw(); await pg.waitForTimeout(300);
  R = await row('b1');
  ok('edited after sending: not done any more', await ev(`!dwDone(S.orders.find(x=>x.id==='b1'))`));
  ok('edited after sending: chip "Changed after sending — send for bill again" + highlight of the change', R && /Changed after sending — send for bill again/.test(R.txt) && /48/.test(R.txt) && !R.booked, R);
  ok('edited after sending: button "Send for bill again" in place of Book / Rebook', R && R.btns.some(x=>/Send for bill again/.test(x)) && !R.btns.some(x=>/✅ Book/.test(x)), R);
  ok('order tile: no "book it again" note (the bill chip says send again)', await ev(`(()=>{ S.view='orders'; S.orderFilter='all'; lastRenderedHtml=null; render(); return !document.querySelector('.ot-rebook'); })()`));
  await dw(); await pg.waitForTimeout(200);
  await ev(`document.querySelector('[data-dw-bill="b1"]').click()`); await pg.waitForTimeout(500);
  const d1 = await ev(doc('b1'));
  ok('Send for bill again: new rev with the new items, billWant true', d1.billWant === true && d1.billSent.rev === 2 && d1.billPay.items[1].qty === 48, d1.billSent);
  await dw(); await pg.waitForTimeout(300); R = await row('b1');
  ok('after sending again: done, no highlight, no Rebook', await ev(`dwDone(S.orders.find(x=>x.id==='b1')) && bookDiff(S.orders.find(x=>x.id==='b1')) === null`) && R && !/Changed after sending/.test(R.txt) && !R.btns.some(x=>/Book/.test(x)), R);
  // 4. Book all remaining: b2 not sent -> booked; b3 sent then changed -> sent again
  await ev(`(()=>{ const b = S.orders.find(x=>x.id==='b3'); b.billSent = { at:Date.now(), by:'a1', rev:1, sig:billSig(billPayFor(b)) }; b.billWant = false; b.billTook = { at:Date.now(), rev:1 }; __db.get('orders').set('b3', JSON.parse(JSON.stringify(b))); b.items[0].qty = 60; __db.get('orders').set('b3', JSON.parse(JSON.stringify(b))); })()`);
  await dw(); await pg.waitForTimeout(300);
  await ev(`document.getElementById('dwBookAllBtn').click()`); await pg.waitForTimeout(600);
  const d2 = await ev(doc('b2')), d3 = await ev(doc('b3')), d1b = await ev(doc('b1'));
  ok('Book all: an order not sent is booked as before', d2.booked === true, d2.booked);
  ok('Book all: an order changed after sending is sent again (rev 2), not booked', d3.booked !== true && d3.billWant === true && d3.billSent.rev === 2 && d3.billPay.items[0].qty === 60, d3.billSent);
  ok('Book all: an order already sent is left alone (no new rev, not booked)', d1b.billSent.rev === 2 && d1b.booked !== true);
  ok('Book all toast says "sent for bill again"', (await ev(`__toasts`)).some(x=>/1 sent for bill again/.test(x)), await ev(`__toasts`));
  await dw(); await pg.waitForTimeout(300); const c2 = await counts();
  ok('every order of the day counts as done', await ev(`['b1','b2','b3'].every(id=>dwDone(S.orders.find(x=>x.id===id)))`) && c2 && c2[0] === c2[1], c2);
  // 5. delete
  ok('admin may delete a sent order', await ev(`canDeleteOrder(S.orders.find(x=>x.id==='b1'))`));
  await ev(`(()=>{ __confirms.length = 0; showConfirm = function(m){ __confirms.push(String(m)); }; deleteOrderFlow('b1'); })()`);
  ok('admin delete of a sent order warns to cancel its bill in Office Pro', (await ev(`__confirms`)).some(x=>/cancel its bill in Office Pro/.test(x)), await ev(`__confirms`));
  await ev(`(()=>{ __confirms.length = 0; deleteOrderFlow('b2'); })()`);
  ok('delete of an order not sent: the usual question only', (await ev(`__confirms`)).length === 1 && !/Office Pro/.test((await ev(`__confirms`))[0]));
  ok('creator (sales) may not delete a sent order', await ev(`(()=>{ const me = S.currentUser; S.currentUser = Object.assign({}, me, { username:'s1', role:'sales' }); const o1 = Object.assign({}, S.orders.find(x=>x.id==='b1'), { status:'processing' }); const a = canDeleteOrder(o1); const b = canDeleteOrder(Object.assign({}, o1, { billSent:null, billWant:false })); S.currentUser = me; return a === false && b === true; })()`), await ev(`(()=>{ const me = S.currentUser; S.currentUser = Object.assign({}, me, { username:"s1", role:"sales" }); const o = S.orders.find(x=>x.id==="b1"); const r = [canDeleteOrder(o), canDeleteOrder(Object.assign({}, o, { billSent:null })), o.status, o.createdByUsername, o.booked]; S.currentUser = me; return r; })()`));
  ok('Hindi / Urdu for the new words', await ev(`['Sent for bill','Changed after sending — send for bill again','sent for bill again','It was sent for bill — cancel its bill in Office Pro too.'].every(k=>{ S.language='hi'; const h = t(k); S.language='ur'; const u = t(k); S.language='en'; return h !== k && u !== k; })`));
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT ${pass}/${pass+fail}`); await o.b.close(); process.exit(fail?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
