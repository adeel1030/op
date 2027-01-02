// ROUND 226 screenshots: the admin's Cartons tab (Work for today + carton stock vs app stock) and one item's window. node shot226.js FILE OUTPREFIX
const { openOms } = require('./harness.js'); const [F, OUT] = process.argv.slice(2);
(async()=>{
  const o = await openOms(F, { dpr:2, viewport:{ width:390, height:1100 } }), ev = o.ev, W = ms=>o.page.waitForTimeout(ms);
  await o.login('a1'); await W(600);
  const Ks = await ev(`CATALOG_FLAT.filter(i=>Number(i.caseSize) >= 12 && Number(i.caseSize) <= 48).slice(0, 4).map(i=>({ key:i.key, cs:Number(i.caseSize) }))`);
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:true, ctnOnAt:Date.now() - 60 * 864e5 }, { merge:true })`); await W(300);
  await ev(`(()=>{ const n = Date.now(); const K = ${JSON.stringify(Ks)}; const u = (un, nm)=>{ const x = S.users.find(y=>y.username === un); if(x) x.name = nm; }; u('p1', 'Imran');
    const it = k=>findItem(k);
    K.forEach((k, i)=>__seed('cartonShelf', k.key, { key:k.key, cs:[5, 12, 3, 8][i], pcs:[10, 0, 7, 0][i], csAt:n, byUsername:'a1' }));
    S.readyStock[K[0].key] = 2 * K[0].cs + 10; S.readyStock[K[1].key] = 10 * K[1].cs + 6 - 0; S.readyStock[K[2].key] = 3 * K[2].cs + 7; S.readyStock[K[3].key] = 8 * K[3].cs;
    const mk = (id, nm, st, k, q, sc)=>{ const O = { id, orderNumber:id, customerId:'c1', customerName:nm, customerCity:'Agra', status:st, stockDeducted:true, createdAt:n - 3600e3, createdBy:'Adeel', createdByUsername:'a1', items:[{ key:k.key, name:it(k.key).name, size:it(k.key).size, qty:q }], ctnScan: sc ? { by:{ [k.key]:[sc, 0] }, n:sc } : undefined }; if(!sc) delete O.ctnScan; S.orders.push(O); __seed('orders', id, O); };
    mk('OR1', 'Sagar Agency', 'packed', K[0], 2 * K[0].cs, 2); mk('OR2', 'Borocelle INDIA', 'ready', K[0], 3 * K[0].cs, 0); mk('OR3', 'Shifa Traders', 'packed', K[2], K[2].cs, 0);
    S.readyStock[K[0].key] -= 0;
    S.retailSales = (S.retailSales || []).concat([{ id:'RS1', type:'sale', at:n - 3600e3, items:[{ key:K[0].key, itemLabel:'x', qty:6 }], by:'Adeel', byUsername:'a1' }]);
    const e = { id:'PE1', kind:'packaging', key:K[1].key, itemLabel:it(K[1].key).name + ' ' + it(K[1].key).size, qty:K[1].cs * 3, at:n - 7200e3, by:'Imran', byUsername:'p1', ctn:{ n:3, got:2, at:n } }; S.activityLog.push(e); __seed('activityLog', 'PE1', e);
    S.readyStock[K[0].key] = 2 * K[0].cs + 4; })()`); await W(300);
  await ev(`(()=>{ S.view = 'cartons'; lastRenderedHtml = null; render(); })()`); await W(600);
  await ev(`document.getElementById('ctnCmpGo').click()`); await W(1000);
  await ev(`(()=>{ const c = document.querySelector('.ctn-todo'); if(c) c.scrollIntoView({ block:'start' }); window.scrollBy(0, -70); })()`); await W(400);
  await o.page.screenshot({ path: OUT + 'tab.png' });
  await ev(`document.querySelector('[data-ctn-item]').click()`); await W(900);
  await o.page.screenshot({ path: OUT + 'item.png' });
  console.log('errors', JSON.stringify(o.errs)); await o.b.close();
})();
