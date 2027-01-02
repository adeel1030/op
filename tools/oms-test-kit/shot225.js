// ROUND 225 screenshot: the loose box with a short shelf. node shot225.js FILE OUT.png
const { openOms } = require('./harness.js'); const [F, OUT] = process.argv.slice(2);
(async()=>{
  const o = await openOms(F, { dpr:2, viewport:{ width:390, height:844 } }), ev = o.ev, W = ms=>o.page.waitForTimeout(ms);
  await o.login('a1'); await W(600);
  const K = await ev(`(()=>{ const i = CATALOG_FLAT.find(x=>Number(x.caseSize) >= 12); return { key:i.key, cs:Number(i.caseSize), label:i.name + ' ' + i.size }; })()`);
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:true, ctnOnAt:Date.now() - 864e5 }, { merge:true })`); await W(300);
  await ev(`(()=>{ const n = Date.now(); const x = findItem('${K.key}');
    const O = { id:'OR1', orderNumber:'02012027-014GM', customerId:'c1', customerName:'Sagar Agency', customerCity:'Agra', status:'ready', stockDeducted:true, createdAt:n - 3600e3, createdBy:'Adeel', createdByUsername:'a1', items:[{ key:'${K.key}', name:x.name, size:x.size, qty:${K.cs + 6} }] };
    S.orders.push(O); __seed('orders', 'OR1', O); __seed('cartonShelf', '${K.key}', { key:'${K.key}', pcs:2, byUsername:'p1' });
    S.currentUser = Object.assign({}, S.users.find(y=>y.username === 'p1')); })()`); await W(300);
  await ev(`openCartonScanModal('OR1')`); await W(700);
  await ev(`document.querySelector('[data-box-kind="loose"]').click()`); await W(1000);
  await ev(`(()=>{ const b = document.getElementById('cartonLoosePick'); if(b) b.scrollIntoView({ block:'start' }); })()`); await W(400);
  await o.page.screenshot({ path: OUT }); console.log('errors', JSON.stringify(o.errs)); await o.b.close();
})();
