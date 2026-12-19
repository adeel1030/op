// ROUND 168 screenshots: node shot168.js FILE OUTPREFIX
const { openOms } = require('./harness.js');
(async()=>{
  const o = await openOms(process.argv[2], { dpr:2 }); const ev = o.ev, P = process.argv[3];
  await o.login('a1'); await o.page.waitForTimeout(400);
  await ev(`(()=>{ const n = Date.now(), today = localDateKey(n); const x = findItem('Olife__1L');
    S.customers = [{ id:'c1', name:'Sharma Traders', gstin:'09ABCDE1234F1Z5', city:'Agra', transport:'VRL', discountPercent:10 }];
    S.orders = [ { id:'k1', orderNumber:'K1', customerId:'c1', customerName:'Sharma Traders', customerCity:'Agra', status:'packed', stockDeducted:true, createdAt:n - 864e5, dispatchOn:today, items:[{ key:'Olife__1L', name:x.name, size:x.size, qty:24 }] } ];
    const m = new Map(); m.set('k1', JSON.parse(JSON.stringify(S.orders[0]))); __db.set('orders', m); })()`);
  await ev(`(()=>{ S.view='verify'; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(700);
  await ev(`document.getElementById('vtBillCard').scrollIntoView({ block:'center' })`); await o.page.screenshot({ path:P + '_card_off.png' });
  await ev(`(()=>{ const b = document.getElementById('vtBillOn'); b.checked = true; b.dispatchEvent(new Event('change')); })()`); await o.page.waitForTimeout(600);
  await ev(`(()=>{ __db.get('verifyMeta') || __db.set('verifyMeta', new Map()); _vt.status = Object.assign({}, _vt.status || {}, { billPull:{ at:Date.now() - 300000, n:3, waiting:3 } }); lastRenderedHtml = null; render(); document.getElementById('vtBillCard').scrollIntoView({ block:'center' }); })()`); await o.page.waitForTimeout(400);
  await o.page.screenshot({ path:P + '_card_on.png' });
  await ev(`(()=>{ S.view='orders'; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(400);
  await ev(`(()=>{ const m = document.querySelector('[data-ot-more="k1"]'); if(m) m.click(); const b = document.querySelector('[data-bill-send="k1"]'); b.scrollIntoView({ block:'center' }); })()`); await o.page.waitForTimeout(300);
  await o.page.screenshot({ path:P + '_button.png' });
  await ev(`document.querySelector('[data-bill-send="k1"]').click()`); await o.page.waitForTimeout(500);
  await ev(`(()=>{ lastRenderedHtml = null; render(); document.querySelector('.ot-bill').scrollIntoView({ block:'center' }); })()`); await o.page.waitForTimeout(300);
  await o.page.screenshot({ path:P + '_waiting.png' });
  await ev(`(()=>{ const x = S.orders[0]; x.items[0].qty = 36; lastRenderedHtml = null; render(); document.querySelector('.ot-bill').scrollIntoView({ block:'center' }); })()`); await o.page.waitForTimeout(300);
  await o.page.screenshot({ path:P + '_changed.png' });
  console.log('errors', o.errs); await o.b.close();
})();
