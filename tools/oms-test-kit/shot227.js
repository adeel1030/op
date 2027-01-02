// ROUND 227 screenshots: the label window with "rest loose on the shelf", the admin's "Only loose" switch. node shot227.js FILE OUTPREFIX
const { openOms } = require('./harness.js'); const [F, OUT] = process.argv.slice(2);
(async()=>{
  const o = await openOms(F, { dpr:2, viewport:{ width:390, height:844 } }), ev = o.ev, W = ms=>o.page.waitForTimeout(ms);
  await o.login('a1'); await W(600);
  const K = await ev(`(()=>{ const i = CATALOG_FLAT.find(x=>Number(x.caseSize) === 48) || CATALOG_FLAT.find(x=>Number(x.caseSize) >= 12); return { key:i.key, cs:Number(i.caseSize) }; })()`);
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:true, ctnOnAt:Date.now() - 60 * 864e5 }, { merge:true })`); await W(300);
  await ev(`(()=>{ const n = Date.now(); const it = findItem('${K.key}'); const u = S.users.find(y=>y.username === 'p1'); if(u) u.name = 'Imran';
    const e = { id:'PE1', kind:'packaging', key:'${K.key}', itemLabel:it.name + ' ' + it.size, qty:10 * ${K.cs}, at:n - 600e3, by:'Imran', byUsername:'p1', batch:'001 / Jan 2027', ctn:{ n:10, got:8, at:n } }; S.activityLog.push(e); __seed('activityLog', 'PE1', e);
    for(let i = 1; i <= 8; i++) __seed('cartons', 'MAP00700' + i, { code:'MAP00700' + i, st:'stock', itemKey:'${K.key}', itemLabel:e.itemLabel, pcs:${K.cs}, entryId:'PE1', packedAt:n, packedByUsername:'p1', scannedAt:n, scannedByUsername:'p1' });
    S.currentUser = Object.assign({}, S.users.find(y=>y.username === 'p1')); })()`); await W(300);
  await ev(`openPackCartonModal('PE1')`); await W(1000);
  await o.page.screenshot({ path: OUT + 'label.png' });
  await ev(`closeModal('instant')`); await W(300);
  await ev(`(()=>{ S.currentUser = Object.assign({}, S.users.find(y=>y.username === 'a1')); openCtnItemModal('${K.key}'); })()`); await W(800);
  await ev(`(()=>{ const m = document.querySelector('.modal'); const x = document.getElementById('ciLoose'); if(m && x) x.closest('label').scrollIntoView({ block:'center' }); })()`); await W(400);
  await o.page.screenshot({ path: OUT + 'loose-only.png' });
  console.log('errors', JSON.stringify(o.errs)); await o.b.close();
})();
