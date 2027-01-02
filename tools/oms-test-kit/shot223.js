// ROUND 223 screenshots. node shot223.js FILE OUTPREFIX [old]  (old = a build before ROUND 223: only the Ready to Dispatch picture)
const { openOms } = require('./harness.js'); const F = process.argv[2], OUT = process.argv[3], OLD = process.argv[4] === 'old';
(async()=>{
  const o = await openOms(F, { dpr:2, viewport:{ width:390, height:844 } }), ev = o.ev, pg = o.page, W = ms=>pg.waitForTimeout(ms);
  await o.login('a1'); await W(700);
  const shot = async n=>{ await W(500); await pg.screenshot({ path: OUT + n + '.png' }); };
  const as = un=>ev(`(()=>{ S.currentUser = Object.assign({}, S.users.find(x=>x.username === '${un}')); })()`);
  const scan = (id, code)=>ev(`(()=>{ const i = document.getElementById('${id}Input'); i.value = '${code}'; i.dispatchEvent(new KeyboardEvent('keydown', { key:'Enter', bubbles:true })); })()`);
  const top = ()=>ev(`(()=>{ const m = document.querySelector('.modal'); if(m) m.scrollTop = 0; })()`);
  const K = await ev(`CATALOG_FLAT.filter(x=>Number(x.caseSize) >= 6 && Number(x.caseSize) <= 48).slice(0, 3).map(i=>({ key:i.key, cs:Number(i.caseSize), label:i.name + ' ' + i.size }))`);
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:true, ctnOnAt: Date.now() - 864e5 }, { merge:true })`); await W(400);
  await ev(`(()=>{ const n = Date.now(); const u = (un, nm)=>{ const x = S.users.find(y=>y.username === un); if(x) x.name = nm; }; u('p1', 'Imran'); u('m1', 'Bilal');
    const E = (id, k, lab, cases, by, byName, ago, got)=>{ const e = { id, kind:'packaging', key:k, itemLabel:lab, qty:cases * ${K[0].cs}, at:n - ago * 60000, by:byName, byUsername:by, batch:'001 / Jan 2027', ctn: got == null ? undefined : { n:cases, got, at:n } }; if(got == null) delete e.ctn; S.activityLog.push(e); __seed('activityLog', id, e); };
    E('PE1', '${K[0].key}', '${K[0].label}', 4, 'p1', 'Imran', 50, 2);
    E('PE2', '${K[1].key}', '${K[1].label}', 3, 'p1', 'Imran', 20, 0);
    E('PE3', '${K[2].key}', '${K[2].label}', 2, 'm1', 'Bilal', 90, 2);
    const it = (k, q)=>{ const x = findItem(k); return { key:k, name:x.name, size:x.size, qty:q }; };
    const O = { id:'OR1', orderNumber:'02012027-011GM', customerId:'c1', customerName:'Borocelle INDIA', customerCity:'Lucknow', status:'ready', stockDeducted:true, createdAt:n - 3600e3, createdBy:'Adeel', createdByUsername:'a1', items:[it('${K[0].key}', ${3 * K[0].cs})] };
    S.orders.push(O); __seed('orders', 'OR1', O);
    const me = { packedAt:n - 50 * 60000, packedByUsername:'p1', packedByName:'Imran', lblAt:n, lblByUsername:'p1', lblByName:'Imran', scannedAt:n, scannedByUsername:'p1', scannedByName:'Imran', entryId:'PE1', batch:'001 / Jan 2027' };
    ['MAP000901','MAP000902'].forEach(c=>__seed('cartons', c, Object.assign({ code:c, st:'stock', itemKey:'${K[0].key}', itemLabel:'${K[0].label}', pcs:${K[0].cs} }, me)));
    __seed('cartons', 'MAP000950', Object.assign({}, me, { code:'MAP000950', st:'stock', itemKey:'${K[1].key}', itemLabel:'${K[1].label}', pcs:${K[1].cs}, entryId:'PE9' }));
    __seed('cartonShelf', '${K[0].key}', { key:'${K[0].key}', label:'${K[0].label}', pcs:${2 * K[0].cs + 5}, byUsername:'p1' });
    __seed('cartonShelf', '${K[1].key}', { key:'${K[1].key}', label:'${K[1].label}', pcs:7, byUsername:'p1' }); })()`); await W(500);
  // Ready to Dispatch: a new label
  await as('p1');
  await ev(`openCartonScanModal('OR1')`); await W(700);
  await scan('cartonScan', 'MAP000901'); await W(500); await scan('cartonScan', 'MAP000902'); await W(500); await scan('cartonScan', 'MAP000977'); await W(700); await top();
  await shot('2-new-label');
  if(OLD){ await o.b.close(); return; }
  await ev(`document.querySelector('[data-ctn-link]').click()`); await W(900); await top();
  await shot('3-linked');
  await ev(`closeModal('instant')`); await W(300);
  // packer Home
  await ev(`(()=>{ S.view = 'home'; render(); })()`); await W(900);
  await ev(`(()=>{ const c = document.querySelector('.ctn-home'); if(c) c.scrollIntoView({ block:'start' }); window.scrollBy(0, -70); })()`); await W(400);
  await shot('1-home');
  // open a case
  await ev(`openCtnOpenModal()`); await W(500);
  await ev(`document.querySelector('[data-ow="damage"]').click()`); await scan('owScan', 'MAP000950'); await W(800); await top();
  await shot('4-open-case');
  await ev(`closeModal('instant')`); await W(300);
  // shelf (admin)
  await as('a1'); await ev(`openCtnShelfModal()`); await W(900);
  await shot('5-shelf');
  await ev(`closeModal('instant')`); await W(300);
  // admin edit
  await ev(`openCtnEditModal('MAP000901')`); await W(900);
  await shot('6-edit');
  await ev(`closeModal('instant')`); await W(300);
  // godown check
  await as('m1'); await ev(`openGodownCheckModal('${K[1].key}')`); await W(1200);
  await ev(`(()=>{ const r = document.querySelector('.ctn-unl'); if(r) r.scrollIntoView({ block:'center' }); })()`); await W(300);
  await shot('7-godown');
  await o.b.close();
})();
