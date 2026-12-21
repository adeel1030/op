// Round 176: "Send for bill" -- the first send for everyone who may move the order; "Send for bill again" for the admin only.
// The automatic sends (Ready to Dispatch, the GST signal) still go for everyone.
// Run in the day: TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:00:00 node r176test.js ../../index.html [SHOTPREFIX]
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
const SEED = `(()=>{ const n = Date.now(); const it = (k, q)=>{ const x = findItem(k); return { key:k, name:x.name, size:x.size, qty:q }; };
  S.attendanceSettings = Object.assign({}, S.attendanceSettings, { billOn:true, billAuto:true });
  const mk = (id, st, extra)=>Object.assign({ id, orderNumber:id.toUpperCase(), customerId:'c1', customerName:'Sharma Traders', status:st, stockDeducted:true, createdAt:n - 864e5, items:[it('Olife__1L', 12), it('Mustard Oil__1L', 12)] }, extra || {});
  S.orders = [ mk('h1', 'processing'), mk('h2', 'processing'), mk('h3', 'ready') ];
  const m = new Map(); S.orders.forEach(x=>m.set(x.id, JSON.parse(JSON.stringify(x)))); __db.set('orders', m); S.view='orders'; S.orderFilter='all'; lastRenderedHtml = null; render(); })()`;
const btn = (ev, id)=>ev(`(()=>{ const b = document.querySelector('[data-bill-send="${id}"]'); return b ? b.textContent.replace(/[^A-Za-z ]/g, '').trim() : null; })()`);
const D = (ev, id)=>ev(`(()=>{ const d = __db.get('orders').get('${id}'); return d ? { st:d.status, want:d.billWant, rev:d.billSent && d.billSent.rev, gr:d.billPay && d.billPay.gstReady, by:d.billSent && d.billSent.by } : null; })()`);
const edit = (ev, id)=>ev(`(()=>{ const x = S.orders.find(y=>y.id==='${id}'); x.billWant = false; x.items[0].qty = 24; __db.get('orders').set('${id}', JSON.parse(JSON.stringify(x))); lastRenderedHtml = null; render(); })()`);
const view = (o, id)=>o.ev(`(()=>{ lastRenderedHtml = null; render(); const tile = document.querySelector('[data-order-id="${id}"]'); if(!tile) return; const m = tile.querySelector('[data-ot-more]'); if(m && m.getAttribute('aria-expanded') !== 'true') m.click(); const x = tile.querySelector('.ot-bill') || tile.querySelector('.ot-eta-lines') || tile; x.scrollIntoView({ block:'start' }); window.scrollBy(0, -150); })()`);
(async()=>{
  // ---- manager (order-stage permission, not admin)
  let o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1, viewport:{ width:390, height:844 } }); let ev = o.ev;
  await o.login('m1'); await o.page.waitForTimeout(400);
  ok('build is preview201 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 201 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview201 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview201'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  ok('manager may move orders (seed)', await ev(`S.currentUser.role === 'manager' && canMoveOrderStage('manager')`));
  await ev(SEED); await o.page.waitForTimeout(400);
  ok('manager: never sent -> "Send for bill" button', await btn(ev, 'h1') === 'Send for bill', await btn(ev, 'h1'));
  if(SHOT){ await view(o, 'h1'); await o.page.waitForTimeout(250); await o.page.screenshot({ path: SHOT + '_m_first.png' }); }
  await ev(`document.querySelector('[data-bill-send="h1"]').click()`); await o.page.waitForTimeout(500);
  let d = await D(ev, 'h1'); ok('manager: first send works (rev 1, by m1)', d.rev === 1 && d.want === true && d.by === 'm1', d);
  await ev(`(()=>{ lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(250);
  ok('manager: after the first send the button is gone', await btn(ev, 'h1') === null);
  ok('manager: the bill chip still shows', await ev(`!!document.querySelector('.ot-bill')`));
  await edit(ev, 'h1'); await o.page.waitForTimeout(300);
  ok('manager: changed after sending -> still no button', await btn(ev, 'h1') === null);
  ok('manager: chip says "the admin will send it again"', await ev(`orderBillHtml(S.orders.find(x=>x.id==='h1')).indexOf('Changed after sending — the admin will send it again') >= 0`));
  if(SHOT){ await view(o, 'h1'); await o.page.waitForTimeout(250); await o.page.screenshot({ path: SHOT + '_m_after.png' }); }
  await ev(`(()=>{ const old = showToast; showToast = (m)=>{ window.__toast = m; }; billSendClick('h1'); showToast = old; })()`); await o.page.waitForTimeout(400);
  d = await D(ev, 'h1'); ok('manager: billSendClick refuses a second send (still rev 1)', d.rev === 1 && d.want === false, d);
  ok('manager: toast says only the admin', await ev(`window.__toast === 'Only the admin can send this order for bill again.'`));
  // automatic sends still work for a manager: h2 sent once, then Ready to Dispatch -> the GST signal
  await ev(`sendOrderForBill('h2', false)`); await o.page.waitForTimeout(300);
  await ev(`(()=>{ const x = S.orders.find(y=>y.id==='h2'); x.status = 'ready'; x.billWant = false; __db.get('orders').set('h2', JSON.parse(JSON.stringify(x))); markOrderPacked('h2', null, true); })()`); await o.page.waitForTimeout(500);
  d = await D(ev, 'h2'); ok('manager: Ready to Dispatch still sends the GST signal by itself (rev 2, gstReady)', d.st === 'packed' && d.rev === 2 && d.gr === true && d.want === true, d);
  // auto first send at Ready to Dispatch
  await ev(`markOrderPacked('h3', null, true)`); await o.page.waitForTimeout(500);
  d = await D(ev, 'h3'); ok('manager: auto first send at Ready to Dispatch still works', d.st === 'packed' && d.rev === 1 && d.want === true, d);
  ok('manager: no page errors', o.errs.filter(e=>!/not-found/.test(e)).length === 0, o.errs);
  await o.b.close();
  // ---- admin
  o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1, viewport:{ width:390, height:844 } }); ev = o.ev;
  await o.login('a1'); await o.page.waitForTimeout(400);
  await ev(SEED); await o.page.waitForTimeout(400);
  ok('admin: never sent -> "Send for bill"', await btn(ev, 'h1') === 'Send for bill');
  await ev(`sendOrderForBill('h1', false)`); await o.page.waitForTimeout(400);
  await edit(ev, 'h1'); await o.page.waitForTimeout(300);
  ok('admin: after sending -> "Send for bill again"', await btn(ev, 'h1') === 'Send for bill again', await btn(ev, 'h1'));
  ok('admin: chip says "send again"', await ev(`orderBillHtml(S.orders.find(x=>x.id==='h1')).indexOf('Changed after sending — send again') >= 0`));
  if(SHOT){ await view(o, 'h1'); await o.page.waitForTimeout(250); await o.page.screenshot({ path: SHOT + '_a_again.png' }); }
  await ev(`document.querySelector('[data-bill-send="h1"]').click()`); await o.page.waitForTimeout(500);
  d = await D(ev, 'h1'); ok('admin: send again works (rev 2)', d.rev === 2 && d.want === true, d);
  ok('admin: no page errors', o.errs.filter(e=>!/not-found/.test(e)).length === 0, o.errs);
  console.log(`RESULT ${fail ? 'FAIL' : 'PASS'} ${pass}/${pass+fail}`); await o.b.close(); process.exit(fail ? 1 : 0);
})();
