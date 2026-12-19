// Round 171: a booked order that is edited is unbooked and its changes are highlighted in Daily Work until booked
// again; the order card shows "Approx. ≈ ₹" until the bill is made, then the bill's real total (billDone.*.total)
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
const SEED = `(()=>{
  const n = Date.now();
  const K = CATALOG_FLAT.map(x=>x.key).slice(0, 6);
  const it = (k, q)=>{ const x = findItem(k); return { key:k, name:x.name, size:x.size, qty:q }; };
  S.customers = [{ id:'c1', name:'Sharma Traders', city:'Agra', discountPercent:10 }];
  const O = (id, more)=>Object.assign({ id, orderNumber:id.toUpperCase(), customerId:'c1', customerName:'Sharma Traders', customerCity:'Agra', status:'processing', stockDeducted:false, createdAt:n - 3600e3, createdBy:'Admin', createdByUsername:'a1', items:[it(K[0], 12), it(K[1], 24), it(K[2], 6)] }, more || {});
  S.orders = [O('e1', { booked:true }), O('e2'), O('e3', { status:'processed', billDone:{ challan:{ no:'45', at:n, rev:1, total:10450.5 } } })];
  const ord = new Map(); S.orders.forEach(o=>ord.set(o.id, JSON.parse(JSON.stringify(o)))); __db.set('orders', ord);
  const cus = new Map(); S.customers.forEach(c=>cus.set(c.id, JSON.parse(JSON.stringify(c)))); __db.set('customers', cus);
  S.dailyWorkDate = localDateKey(n);
  return K;
})()`;
const doc = id=>`JSON.parse(JSON.stringify(__db.get('orders').get('${id}') || null))`;
(async()=>{
  const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev = o.ev, page = o.page;
  await o.login('a1'); await page.waitForTimeout(400);
  const K = await ev(SEED); await page.waitForTimeout(300);
  ok('build is preview196 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 196 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview196 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview196'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  // ---- value on the card
  await ev(`(()=>{ S.view='orders'; S.orderFilter = 'all'; lastRenderedHtml = null; render(); })()`); await page.waitForTimeout(400);
  const v2 = await ev(`orderValueHtml(S.orders.find(x=>x.id==='e2'))`);
  const fin = await ev(`orderFinalValue(S.orders.find(x=>x.id==='e2'))`);
  ok('no bill yet: "Approx. ≈ ₹" (MRP less the party discount), no MRP / Net words', /Approx\./.test(v2) && v2.includes('≈ ₹' + fin.toLocaleString('en-IN')) && !/MRP/.test(v2) && !/off\)/.test(v2), v2);
  const v3 = await ev(`orderValueHtml(S.orders.find(x=>x.id==='e3'))`);
  ok('challan made with total: "Challan ₹10,450.5", no approx', /Challan/.test(v3) && v3.includes('₹10,450.5') && !/Approx/.test(v3), v3);
  const v4 = await ev(`orderValueHtml({ items:[], billDone:{ challan:{ no:'45', total:5000 }, gst:{ no:'G1', total:5900 } } })`);
  ok('both bills: both totals', /Challan/.test(v4) && /GST bill/.test(v4) && v4.includes('₹5,000') && v4.includes('₹5,900'), v4);
  const v5 = await ev(`orderValueHtml(Object.assign({}, S.orders.find(x=>x.id==='e2'), { billDone:{ challan:{ no:'45' } } }))`);
  ok('billed without a total (old office software): still Approx.', /Approx\./.test(v5), v5);
  ok('plain text (print / export) unchanged: MRP → final', await ev(`/→/.test(orderValueHtml(S.orders.find(x=>x.id==='e2'), true))`));
  ok('order tile shows the approx value', await ev(`(()=>{ const tl = document.querySelector('[data-ot-detail="e2"]'); const card = tl && tl.closest('.order-tile'); return !!card && /Approx\\./.test(card.innerText); })()`));
  // ---- edit a booked order through the real edit window
  await ev(`openOrderModal(S.orders.find(x=>x.id==='e1'))`); await page.waitForTimeout(500);
  await ev(`(()=>{ orderDraft[1].qty = 48; orderDraft.splice(2, 1); const x = findItem('${K[3]}'); orderDraft.push({ key:x.key, name:x.name, size:x.size, qty:10 }); })()`);
  await ev(`document.getElementById('submitOrderBtn').click()`); await page.waitForTimeout(700);
  const d1 = await ev(doc('e1'));
  ok('edit: order unbooked, bookWas = what was booked (3 items, old qty)', d1 && d1.booked === false && d1.bookWas && d1.bookWas.items.length === 3 && d1.bookWas.items[1].q === 24 && d1.bookWas.p === 'Sharma Traders', d1 && d1.bookWas);
  await ev(`(()=>{ const b = document.querySelector('#modalOverlay .btn, .modal .btn-primary'); })()`);
  await ev(`try{ closeModal(); }catch(e){}`); await page.waitForTimeout(200);
  // second edit before booking again keeps the first snapshot
  await ev(`openOrderModal(S.orders.find(x=>x.id==='e1'))`); await page.waitForTimeout(400);
  await ev(`(()=>{ orderDraft[0].qty = 13; })()`); await ev(`document.getElementById('submitOrderBtn').click()`); await page.waitForTimeout(600);
  const d1b = await ev(doc('e1'));
  ok('second edit before booking: first snapshot kept', d1b.bookWas && d1b.bookWas.items[0].q === 12 && d1b.bookWas.items.length === 3, d1b.bookWas);
  const bd = await ev(`bookDiff(S.orders.find(x=>x.id==='e1'))`);
  ok('diff: 1 new, 2 changed, 1 removed', bd && Object.keys(bd.add).length === 1 && Object.keys(bd.chg).length === 2 && bd.del.length === 1, bd);
  // ---- Daily Work highlights
  await ev(`try{ closeModal(); }catch(e){}`);
  await ev(`(()=>{ S.view='dailywork'; lastRenderedHtml = null; render(); })()`); await page.waitForTimeout(500);
  const row = await ev(`(()=>{ const b = document.querySelector('[data-book="orders|e1"]'); const r = b && b.closest('.dwr'); return r ? { html: r.innerHTML, add: r.querySelectorAll('.dwr-add').length, chg: r.querySelectorAll('.dwr-chg').length, del: r.querySelectorAll('.dwr-del').length, tag: !!r.querySelector('.dwr-chgtag') } : null; })()`);
  ok('Daily Work: new / changed / removed lines highlighted + "Changed after booking" tag', row && row.add === 1 && row.chg === 2 && row.del === 1 && row.tag, row && { add: row.add, chg: row.chg, del: row.del, tag: row.tag });
  ok('changed qty shows old → new (24 → 48)', row && /<s>×24<\/s> → ×48/.test(row.html));
  const other = await ev(`(()=>{ const b = document.querySelector('[data-book="orders|e2"]'); const r = b && b.closest('.dwr'); return r ? r.querySelectorAll('.dwr-hl').length : -1; })()`);
  ok('an order never booked: nothing highlighted', other === 0, other);
  if(SHOT){ await ev(`[...document.querySelectorAll('button')].filter(b=>b.offsetParent && /^OK$/.test(b.textContent.trim())).forEach(b=>b.click())`); await page.waitForTimeout(300); await ev(`document.querySelector('[data-book="orders|e1"]').closest('.dwr').scrollIntoView({ block:'center' })`); await page.waitForTimeout(200); await page.screenshot({ path: SHOT + '_dw.png' }); }
  // ---- tile note
  await ev(`(()=>{ S.view='orders'; lastRenderedHtml = null; render(); })()`); await page.waitForTimeout(400);
  ok('order tile (admin): "Changed after booking — book it again in Daily Work"', await ev(`(()=>{ const tl = document.querySelector('[data-ot-detail="e1"]'); const card = tl && tl.closest('.order-tile'); return !!card && !!card.querySelector('.ot-rebook'); })()`));
  if(SHOT){ await ev(`[...document.querySelectorAll('button')].filter(b=>b.offsetParent && /^OK$/.test(b.textContent.trim())).forEach(b=>b.click())`); await page.waitForTimeout(300); await ev(`document.querySelector('[data-ot-detail="e1"]').closest('.order-tile').scrollIntoView({ block:'center' })`); await page.waitForTimeout(200); await page.screenshot({ path: SHOT + '_tile.png' }); }
  // ---- book again
  await ev(`(()=>{ S.view='dailywork'; lastRenderedHtml = null; render(); })()`); await page.waitForTimeout(400);
  await ev(`document.querySelector('[data-book="orders|e1"]').click()`); await page.waitForTimeout(500);
  const d2 = await ev(doc('e1'));
  ok('booked again in one click: bookWas removed, no highlight left', d2.booked === true && d2.bookWas === undefined && await ev(`bookDiff(S.orders.find(x=>x.id==='e1')) === null`), d2);
  // an edit of an order that is not booked stores nothing
  await ev(`openOrderModal(S.orders.find(x=>x.id==='e2'))`); await page.waitForTimeout(400);
  await ev(`(()=>{ orderDraft[0].qty = 99; })()`); await ev(`document.getElementById('submitOrderBtn').click()`); await page.waitForTimeout(500);
  ok('edit of an unbooked order: no bookWas', await ev(`(${doc('e2')}).bookWas === undefined`));
  const errs = o.errs.filter(e=>!/not-found/.test(e));
  ok('no page errors', errs.length === 0, errs);
  console.log(`RESULT ${fail ? 'FAIL' : 'PASS'} ${pass}/${pass+fail}`); await o.b.close(); process.exit(fail ? 1 : 0);
})();
