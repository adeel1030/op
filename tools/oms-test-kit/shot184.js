// Round 184 screenshot: Daily Work orders with "Tally bills" on -- one sent for bill, one changed after sending, one not sent.
// node shot184.js FILE OUT.png
const { openOms } = require('./harness.js');
(async()=>{
  const o = await openOms(process.argv[2], { dpr:2, viewport:{ width:390, height:844 } }); const ev = o.ev, pg = o.page;
  await o.login('a1'); await pg.waitForTimeout(400);
  await ev(`(()=>{ const n = Date.now(); const K = CATALOG_FLAT.map(x=>x.key);
    const it = (k, q)=>{ const x = findItem(k); return { key:k, name:x.name, size:x.size, qty:q }; };
    S.customers = [{ id:'c1', name:'Daa Traders', city:'Agra' }, { id:'c2', name:'Sharma Traders', city:'Delhi' }, { id:'c3', name:'Khan Brothers', city:'Lucknow' }];
    const O = (id, c, more)=>Object.assign({ id, orderNumber:id, customerId:c.id, customerName:c.name, customerCity:c.city, status:'processing', stockDeducted:false, createdAt:n - 3600e3, createdBy:'Sohail Khan', createdByUsername:'s1', items:[it(K[0], 12), it(K[1], 24)] }, more || {});
    S.orders = [O('o1', S.customers[0]), O('o2', S.customers[1]), O('o3', S.customers[2])];
    const ord = new Map(); S.orders.forEach(x=>ord.set(x.id, JSON.parse(JSON.stringify(x)))); __db.set('orders', ord);
    S.attendanceSettings = Object.assign({}, S.attendanceSettings, { billOn:true });
    const a = S.orders[0]; a.billSent = { at:n, by:'a1', rev:1, sig:billSig(billPayFor(a)) }; a.billWant = false; a.billTook = { at:n, rev:1 };
    const b = S.orders[1]; b.billSent = { at:n, by:'a1', rev:1, sig:billSig(billPayFor(b)) }; b.billWant = false; b.billTook = { at:n, rev:1 }; b.bookWas = bookSnapOf(b, b.customerName); b.items[1].qty = 48;
    ord.set('o1', JSON.parse(JSON.stringify(a))); ord.set('o2', JSON.parse(JSON.stringify(b)));
    S.dailyWorkDate = localDateKey(n); S.view = 'dailywork'; lastRenderedHtml = null; render(); })()`);
  await pg.waitForTimeout(800);
  await ev(`(()=>{ const r = document.querySelector('[data-book="orders|o1"],[data-edit-entry="orders|o1"]'); const card = r && r.closest('.card'); if(card) card.scrollIntoView({ block:'start' }); window.scrollBy(0, -70); })()`);
  await pg.waitForTimeout(400);
  await pg.screenshot({ path: process.argv[3] });
  await o.b.close();
})().catch(e=>{ console.error(e); process.exit(1); });
