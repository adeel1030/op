// ROUND 224 screenshots: the Cartons tab of the manager and of a packer, the manager's edit window. node shot224.js FILE OUTPREFIX
const { openOms } = require('./harness.js'); const [F, OUT] = process.argv.slice(2);
(async()=>{
  const o = await openOms(F, { dpr:2, viewport:{ width:390, height:844 } }), ev = o.ev, W = ms=>o.page.waitForTimeout(ms);
  await o.login('a1'); await W(600);
  const K = await ev(`(CATALOG_FLAT.find(x=>Number(x.caseSize) >= 6) || {}).key`);
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:true, ctnOnAt:Date.now() - 864e5 }, { merge:true })`); await W(300);
  await ev(`(()=>{ const n = Date.now(); const u = (un, nm)=>{ const x = S.users.find(y=>y.username === un); if(x) x.name = nm; }; u('p1', 'Imran'); u('m1', 'Bilal');
    const e = { id:'PE1', kind:'packaging', key:'${K}', itemLabel:findItem('${K}').name + ' ' + findItem('${K}').size, qty:4 * Number(findItem('${K}').caseSize), at:n - 3600e3, by:'Imran', byUsername:'p1', batch:'001 / Jan 2027', ctn:{ n:4, got:1, at:n } }; S.activityLog.push(e); __seed('activityLog', 'PE1', e);
    __seed('cartons', 'MAP003001', { code:'MAP003001', st:'stock', itemKey:'${K}', itemLabel:e.itemLabel, pcs:12, batch:'045 / Dec 2026', packedAt:n, packedByUsername:'p1', packedByName:'Imran', scannedAt:n, scannedByUsername:'p1' }); })()`); await W(300);
  const open = async un=>{ await ev(`(()=>{ S.currentUser = Object.assign({}, S.users.find(x=>x.username === '${un}')); S.view = 'cartons'; lastRenderedHtml = null; render(); window.scrollTo(0, 0); })()`); await W(900); };
  await open('m1'); await o.page.screenshot({ path: OUT + 'manager.png' });
  await open('p1'); await o.page.screenshot({ path: OUT + 'packer.png' });
  await open('m1'); await ev(`openCtnEditModal('MAP003001')`); await W(900); await o.page.screenshot({ path: OUT + 'manager-edit.png' });
  console.log('errors', JSON.stringify(o.errs)); await o.b.close();
})();
