// ROUND 224: Cartons tab for the manager and the packers; the manager fixes item / batch (entry_carton_fix), no delete, no print.
// TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:00:00 node r224test.js ../../index.html
const { openOms } = require('./harness.js'); const F = process.argv[2];
let pass = 0, fail = 0; const ok = (n, c, i)=>{ if(c){ pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (i !== undefined ? ' -- ' + JSON.stringify(i).slice(0, 600) : '')); } };
(async()=>{
  const o = await openOms(F, { viewport:{ width:390, height:900 } }), ev = o.ev, pg = o.page, W = ms=>pg.waitForTimeout(ms);
  await o.login('a1'); await W(700);
  const as = un=>ev(`(()=>{ const u = S.users.find(x=>x.username === '${un}'); S.currentUser = Object.assign({}, u); return S.currentUser.role; })()`);
  const scan = (id, code)=>ev(`(()=>{ const i = document.getElementById('${id}Input'); if(!i) return false; i.value = '${code}'; i.dispatchEvent(new KeyboardEvent('keydown', { key:'Enter', bubbles:true })); return true; })()`);
  const doc = (c, id)=>ev(`(()=>{ const m = __db.get('${c}'); const d = m && m.get('${id}'); return d ? JSON.parse(JSON.stringify(d)) : null; })()`);
  const yes = async()=>{ await ev(`(()=>{ const b = document.getElementById('appConfirmOkBtn'); if(b) b.click(); })()`); await W(500); };
  const tab = async un=>{ await as(un); await ev(`(()=>{ S.view = 'home'; render(); })()`); await W(300); const r0 = await ev(`__dbStats.reads`); await ev(`(()=>{ S.view = 'cartons'; lastRenderedHtml = null; render(); })()`); await W(700);
    return { reads: (await ev(`__dbStats.reads`)) - r0, ids: await ev(`[...document.querySelectorAll('#root button[id]')].map(b=>b.id).filter(x=>/^(cs|ct|ctn)/.test(x))`) }; };
  const K = await ev(`(CATALOG_FLAT.find(x=>Number(x.caseSize) >= 6) || {}).key`);
  await ev(`(()=>{ S.batchReferences = S.batchReferences || {}; S.batchReferences[findItem('${K}').cat] = 34; })()`);
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:true, ctnOnAt:Date.now() - 864e5 }, { merge:true })`); await W(400);
  await ev(`(()=>{ const n = Date.now(); ['MAP003001','MAP003002'].forEach(c=>__seed('cartons', c, { code:c, st:'stock', itemKey:'${K}', itemLabel:'x', pcs:12, batch:'045 / Dec 2026', packedAt:n, packedByUsername:'p1', packedByName:'Imran', scannedAt:n, scannedByUsername:'p1' })); })()`); await W(300);
  ok('tabs: manager and packers get Cartons, filling / sales do not', await ev(`ROLES.manager.tabs.includes('cartons') && ROLES.packaging.tabs.includes('cartons') && !ROLES.filling.tabs.includes('cartons') && !ROLES.sales.tabs.includes('cartons')`));
  let m = await tab('m1');
  ok('manager tab: scan, godown check, cases of an item, checks Excel; no print / reprint / box Excel / switch', ['csScan','csGc','csBulk','csGcX','csOld','csOpen','csShelf'].every(x=>m.ids.includes(x)) && !m.ids.some(x=>/^(ctLabels|ctReprint|ctExport|ctnOnSw|ctnBulk)$/.test(x)), m.ids);
  ok('manager tab: 0 reads on opening', m.reads === 0, m.reads);
  let p = await tab('p1');
  ok('packer tab: scan, old cases, open a case, shelf; no godown check / fix', ['csScan','csOld','csOpen','csShelf'].every(x=>p.ids.includes(x)) && !p.ids.some(x=>/^(csGc|csBulk|csGcX)$/.test(x)), p.ids);
  // lookup as packer: no edit, no reprint
  await ev(`document.getElementById('csScan').click()`); await W(400); await scan('cartonLookup', 'MAP003001'); await W(800);
  ok('packer Scan a carton: sees the case, no Edit / Print again', /MAP003001/.test(await ev(`document.getElementById('cartonLookupResult').textContent`)) && await ev(`!document.querySelector('[data-ctn-edit]') && !document.querySelector('[data-carton-reprint]')`));
  await ev(`closeModal('instant')`); await W(300);
  // manager: edit without delete / moving
  await tab('m1');
  await ev(`document.getElementById('csScan').click()`); await W(400); await scan('cartonLookup', 'MAP003001'); await W(800);
  ok('manager Scan a carton: Edit label, no Print again', await ev(`!!document.querySelector('[data-ctn-edit]') && !document.querySelector('[data-carton-reprint]')`));
  await ev(`document.querySelector('[data-ctn-edit]').click()`); await W(800);
  ok('manager edit window: no Delete, "Where is it?" hidden', await ev(`!document.getElementById('ceDel') && document.getElementById('ceSt').closest('.field').hidden`));
  await ev(`(()=>{ document.getElementById('ceBatch').value = '046 / Jan 2027'; document.getElementById('ceSave').click(); })()`); await W(700);
  const c1 = await doc('cartons', 'MAP003001');
  ok('manager: batch corrected in own name, case stays in the godown', c1.batch === '046 / Jan 2027' && c1.editByUsername === 'm1' && c1.st === 'stock', c1);
  await ev(`openCtnBulkModal('${K}')`); await W(900);
  ok('manager bulk: no Delete labels', await ev(`!document.getElementById('ckDel')`));
  await scan('ckScan', 'MAP003002'); await W(300);
  await ev(`(()=>{ const s = document.getElementById('ckMonth'); s.value = batchMonthKey(batchMonthShift(1)); s.dispatchEvent(new Event('change', { bubbles:true })); })()`);
  await ev(`document.getElementById('ckSetB').click()`); await W(300); await yes(); await W(700);
  ok('manager bulk: batch of the ticked case changed', (await doc('cartons', 'MAP003002')).batch !== '045 / Dec 2026', await doc('cartons', 'MAP003002'));
  await ev(`closeModal('instant')`); await W(300);
  ok('openCtnEditModal refused for a packer', await ev(`(()=>{ S.currentUser = Object.assign({}, S.users.find(x=>x.username === 'p1')); openCtnEditModal('MAP003001'); return !document.getElementById('modalOverlay'); })()`));
  ok('permission "Fix carton labels" in the Permission Manager list, manager yes / packer no by default', await ev(`ENTRY_MODULES.some(x=>x.key === 'entry_carton_fix') && DEFAULT_ENTRY_PERMS.manager.entry_carton_fix === true && !DEFAULT_ENTRY_PERMS.packaging.entry_carton_fix`));
  // admin keeps everything
  let a = await tab('a1');
  ok('admin tab unchanged: print, reprint, boxes Excel, switch', ['ctScan','ctLabels','ctReprint','ctExport','ctnOnSw'].every(x=>a.ids.includes(x) || x === 'ctnOnSw') && await ev(`!!document.getElementById('ctnOnSw')`), a.ids);
  ok("What's new preview249 with hi + ur, build and meta match", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview249'); return !!e && e.items.every(i=>I18N.hi[i.t] && I18N.ur[i.t] && !!oi(i.ico)) && APP_BUILD.endsWith('preview249') && document.querySelector('meta[name="app-build"]').content === APP_BUILD; })()`));
  ok('no page errors', o.errs.length === 0, o.errs); await o.b.close(); console.log(`RESULT ${pass} passed, ${fail} failed`);
})();
