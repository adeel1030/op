// ROUND 223: cases packed without a label (Home card, a new label at Ready to Dispatch goes on that entry, godown check,
// entry edit / delete, lock switch), open a case in the godown, the loose pieces shelf, the admin's label edit / "without labels".
// TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:00:00 node r223test.js ../../index.html
const { openOms } = require('./harness.js'); const F = process.argv[2];
let pass = 0, fail = 0; const ok = (n, c, i)=>{ if(c){ pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (i !== undefined ? ' -- ' + JSON.stringify(i).slice(0, 600) : '')); } };
(async()=>{
  const o = await openOms(F, { viewport:{ width:390, height:900 } }), ev = o.ev, pg = o.page, W = ms=>pg.waitForTimeout(ms);
  await o.login('a1'); await W(700);
  const as = un=>ev(`(()=>{ const u = S.users.find(x=>x.username === '${un}'); S.currentUser = Object.assign({}, u); return S.currentUser.role; })()`);
  const scan = (id, code)=>ev(`(()=>{ const i = document.getElementById('${id}Input'); if(!i) return false; i.value = '${code}'; i.dispatchEvent(new KeyboardEvent('keydown', { key:'Enter', bubbles:true })); return true; })()`);
  const flash = id=>ev(`(()=>{ const f = document.getElementById('${id}'); return f && !f.hidden ? f.className + ' | ' + f.textContent.replace(/\\s+/g, ' ') : ''; })()`);
  const doc = (c, id)=>ev(`(()=>{ const m = __db.get('${c}'); const d = m && m.get('${id}'); return d ? JSON.parse(JSON.stringify(d)) : null; })()`);
  const yes = async()=>{ const r = await ev(`(()=>{ const b = document.getElementById('appConfirmOkBtn'); if(b) b.click(); return !!b; })()`); await W(400); return r; };
  const alertTxt = ()=>ev(`(()=>{ const m = document.querySelector('#appAlertOverlay .app-alert-message'); const t = m ? m.textContent : ''; const b = document.querySelector('#appAlertOverlay .app-alert-ok-btn, #appAlertOverlay button'); if(b) b.click(); return t; })()`);
  const [K] = await ev(`CATALOG_FLAT.filter(i=>Number(i.caseSize) >= 6).slice(0, 1).map(i=>({ key:i.key, cs:Number(i.caseSize), label:i.name + ' ' + i.size }))`);
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:true, ctnOnAt: Date.now() - 60000 }, { merge:true })`); await W(400);
  await ev(`__seed('stock','current',{ readyStock:{}, filledStock:{ '${K.key}':10000 }, rawMaterial:{}, lowStock:{raw:{},filled:{},ready:{}}, watchStock:{raw:{},filled:{},ready:{}} })`); await W(500);

  // ---- 1) packing, 2 of 4 labelled, "Scan later" ----
  await as('p1');
  await ev(`(()=>{ S.filledStock['${K.key}'] = 10000; openPackagingModal('${K.key}'); })()`); await W(400);
  await ev(`(()=>{ document.getElementById('packCases').value = '4'; document.getElementById('packQty').value = '0'; document.getElementById('packForm').requestSubmit(); })()`); await W(1800);
  const eid = await ev(`(S.activityLog.filter(x=>x.kind === 'packaging' && x.key === '${K.key}').pop() || {}).id`);
  await scan('ctnPk', 'MAP000501'); await W(400); await scan('ctnPk', 'MAP000502'); await W(400);
  await ev(`document.getElementById('ctnPkLater').click()`); await W(600);
  ok('entry: 2 of 4 labelled', await ev(`JSON.stringify([ctnPackGot(S.activityLog.find(x=>x.id === '${eid}')), ctnPackShort(S.activityLog.find(x=>x.id === '${eid}'))])`) === '[2,2]');
  // ---- 2) Home card ----
  await ev(`(()=>{ S.view = 'home'; render(); })()`); await W(700);
  let hc = await ev(`(()=>{ const c = document.querySelector('.ctn-home'); return c ? c.textContent.replace(/\\s+/g, ' ') : ''; })()`);
  ok('packer Home: card "Case labels" with the entry 2 / 4', /Case labels/.test(hc) && /2 \/ 4/.test(hc) && hc.includes(K.label), hc);
  ok('packer Home: "You 2 cases without a label"', /You 2 cases without a label/.test(hc), hc);
  await ev(`document.querySelector('.ctn-home [data-ctn-pack]').click()`); await W(700);
  ok('tap opens the label window of that entry', /2 \/ 4/.test(await ev(`(document.getElementById('ctnPkNow') || {}).textContent || ''`)));
  await ev(`closeModal('instant')`); await W(300);
  await as('a1'); await ev(`(()=>{ S.view = 'home'; render(); })()`); await W(700);
  hc = await ev(`(()=>{ const c = document.querySelector('.ctn-home'); return c ? c.textContent.replace(/\\s+/g, ' ') : ''; })()`);
  ok("admin Home: the packer's name and what is left", hc.length > 0 && /2 cases without a label/.test(hc) && !/You 2/.test(hc), hc);

  // ---- 3) Ready to Dispatch: a new label goes on the entry ----
  await ev(`(()=>{ const n = Date.now(); const x = findItem('${K.key}'); const O = { id:'OR1', orderNumber:'OR1', customerId:'c1', customerName:'Sagar Agency', customerCity:'Agra', status:'ready', stockDeducted:true, createdAt:n - 3600e3, createdBy:'Adeel', createdByUsername:'a1', items:[{ key:'${K.key}', name:x.name, size:x.size, qty:${3 * K.cs} }] }; S.orders.push(O); __seed('orders', 'OR1', O); })()`); await W(300);
  await as('p1');
  await ev(`openCartonScanModal('OR1')`); await W(700);
  await scan('cartonScan', 'MAP000501'); await W(500); await scan('cartonScan', 'MAP000502'); await W(500);
  await scan('cartonScan', 'MAP000777'); await W(600);
  let f = await flash('ctnRdFlash');
  ok('a new label: amber, button for the packing entry without labels', /is-warn/.test(f) && /packed without a label/.test(f) && await ev(`!!document.querySelector('[data-ctn-link="${eid}"]')`) && await ev(`!document.querySelector('[data-ctn-old]')`), f);
  await ev(`document.querySelector('[data-ctn-link]').click()`); await W(800);
  f = await flash('ctnRdFlash');
  ok('tap: green, "Label added to the packing of"', /is-ok/.test(f) && /Label added to the packing of/.test(f), f);
  const c777 = await doc('cartons', 'MAP000777');
  ok('the case: on the order, from that entry (packer, batch), late label', c777 && c777.st === 'order' && c777.orderId === 'OR1' && c777.entryId === eid && c777.packedByUsername === 'p1' && c777.late === 1 && c777.itemKey === K.key, c777);
  ok('the entry counts 3 of 4 now (same write)', (await doc('activityLog', eid)).ctn.got === 3, (await doc('activityLog', eid)).ctn);
  await ev(`document.getElementById('cancelModal').click()`); await W(500);

  // ---- 4) godown check: cases packed without a label are listed apart ----
  await as('m1');
  await ev(`openGodownCheckModal('${K.key}')`); await W(900);
  const gu = await ev(`(()=>{ const r = document.querySelector('.ctn-unl'); return r ? r.textContent.replace(/\\s+/g, ' ') : ''; })()`);
  ok('godown check: "1 case packed without a label" with the packer', /1 case packed without a label/.test(gu), gu);
  await ev(`closeModal('instant')`); await W(300);

  // ---- 5) lock switch ----
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnLock:true }, { merge:true })`); await W(400);
  await ev(`(()=>{ const e = S.activityLog.find(x=>x.id === '${eid}'); e.at = Date.now() - 3 * 3600e3; })()`);
  await as('p1');
  await ev(`openPackagingModal('${K.key}')`); await W(500);
  const lk = await ev(`(()=>{ const m = document.querySelector('#appAlertOverlay .app-alert-message'); return m ? m.textContent : ''; })()`);
  ok('lock on: no packing form, "First label the cases of your earlier packing"', /First label the cases/.test(lk) && await ev(`!document.getElementById('packForm')`), lk);
  await yes(); await W(400);
  ok('"Label now" opens the label window', await ev(`!!document.getElementById('ctnPkNow')`));
  await ev(`closeModal('instant')`); await W(300);
  await as('a1'); await ev(`openPackagingModal('${K.key}')`); await W(500);
  ok('the admin is not held back', await ev(`!!document.getElementById('packForm')`));
  await ev(`closeModal('instant')`); await W(300);
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnLock:false }, { merge:true })`); await W(300);

  // ---- 6) packer cannot delete / shrink a labelled entry ----
  await as('p1');
  await ev(`(()=>{ const e = S.activityLog.find(x=>x.id === '${eid}'); e.at = Date.now() - 60000; deleteDailyEntry('activityLog', '${eid}'); })()`); await W(400);
  const da = await alertTxt(); await W(200);
  ok('packer: delete refused (cases carry a label)', /carry a label/.test(da) && /Only the admin can delete/.test(da) && await ev(`!!S.activityLog.find(x=>x.id === '${eid}')`), da);

  // ---- 7) admin: the rest without a label ----
  await as('a1');
  await ev(`openPackCartonModal('${eid}')`); await W(700);
  await ev(`(()=>{ document.querySelector('.ctn-skip').open = true; document.getElementById('ctnPkWhy').value = 'went loose'; document.getElementById('ctnPkWaive').click(); })()`); await W(700);
  const ew = (await doc('activityLog', eid)).ctn;
  ok('admin: closed without labels (got = n, w 1 with the reason)', ew && ew.got === 4 && ew.w && ew.w.n === 1 && ew.w.why === 'went loose', ew);
  ok('no short entries any more; tag says "1 without label (admin)"', await ev(`ctnShortEntries().length === 0 && /3\\/4 · 1 without label \\(admin\\)/.test(ctnPackTagHtml(S.activityLog.find(x=>x.id === '${eid}')))`), await ev(`ctnPackTagHtml(S.activityLog.find(x=>x.id === '${eid}'))`));
  await as('m1'); ok('Nigrani line for it (for the other admins)', await ev(`watchFindings().some(x=>x.id === 'ctnw_${eid}' && /went loose/.test(x.text))`)); await as('a1');

  // ---- 8) open a case in the godown ----
  await ev(`(()=>{ const n = Date.now(); const me = { packedAt:n, packedByUsername:'p1', packedByName:'Imran', lblAt:n, lblByUsername:'p1', lblByName:'Imran', scannedAt:n, scannedByUsername:'p1', scannedByName:'Imran' };
    ['MAP000601','MAP000602'].forEach(c=>__seed('cartons', c, Object.assign({ code:c, st:'stock', itemKey:'${K.key}', itemLabel:'${K.label}', pcs:${K.cs} }, me))); __seed('cartonShelf', '${K.key}', { key:'${K.key}', pcs:0, byUsername:'p1' }); })()`); await W(300);
  await as('p1');
  await ev(`openCtnOpenModal()`); await W(500);
  await ev(`document.querySelector('[data-ow="damage"]').click()`); await scan('owScan', 'MAP000601'); await W(700);
  let c6 = await doc('cartons', 'MAP000601');
  ok('damaged: the case is opened with the reason, nothing to the shelf', c6.st === 'open' && c6.openWhy === 'damage' && (await doc('cartonShelf', K.key)).pcs === 0, [c6, await doc('cartonShelf', K.key)]);
  ok('damaged: note to correct the stock', /correct the stock/.test(await flash('owFlash')));
  await ev(`document.querySelector('[data-ow="loose"]').click()`); await scan('owScan', 'MAP000602'); await W(700);
  ok('loose: the pieces go to the shelf', (await doc('cartonShelf', K.key)).pcs === K.cs, await doc('cartonShelf', K.key));
  ok('where text names the reason', await ev(`/Damaged/.test(ctnWhereText(__db.get('cartons').get('MAP000601')))`));
  await ev(`closeModal('instant')`); await W(300);

  // ---- 9) shelf: a full case of loose pieces packed and labelled ----
  await ev(`__seed('cartonShelf', '${K.key}', { key:'${K.key}', pcs:${2 * K.cs + 3}, byUsername:'p1' })`); await W(200);
  await ev(`openCtnShelfModal()`); await W(800);
  ok('shelf: the item with "2 full cases can be packed"', /2 full cases can be packed/.test(await ev(`document.getElementById('shBody').textContent`)), await ev(`document.getElementById('shBody').textContent`));
  ok('packer: no count box (admin only)', await ev(`!document.querySelector('[data-sh-set]')`));
  await ev(`document.querySelector('[data-sh-pack]').click()`); await W(400);
  await scan('shScan', 'MAP000701'); await W(800);
  const c7 = await doc('cartons', 'MAP000701');
  ok('a new godown case from the shelf (shelf:1, packed by the packer)', c7 && c7.st === 'stock' && c7.shelf === 1 && c7.pcs === K.cs && c7.packedByUsername === 'p1', c7);
  ok('shelf goes down by one case', (await doc('cartonShelf', K.key)).pcs === K.cs + 3, await doc('cartonShelf', K.key));
  await ev(`closeModal('instant')`); await W(300);
  await as('a1'); await ev(`openCtnShelfModal()`); await W(800);
  await ev(`(()=>{ const i = document.querySelector('[data-sh-v]'); i.value = '5'; document.querySelector('[data-sh-set]').click(); })()`); await W(600);
  ok('admin: sets the shelf count', (await doc('cartonShelf', K.key)).pcs === 5);
  await ev(`closeModal('instant')`); await W(300);

  // ---- 10) admin edits a label ----
  await ev(`openCtnEditModal('MAP000701')`); await W(700);
  await ev(`(()=>{ document.getElementById('cePcs').value = '${K.cs - 1}'; document.getElementById('ceBatch').value = '045 / Dec 2026'; document.getElementById('ceSave').click(); })()`); await W(700);
  const c7b = await doc('cartons', 'MAP000701');
  ok('admin: pieces and batch changed, who and when kept', c7b.pcs === K.cs - 1 && c7b.batch === '045 / Dec 2026' && c7b.editByUsername === 'a1', c7b);
  await ev(`openCtnEditModal('MAP000601')`); await W(700);
  await ev(`(()=>{ document.getElementById('ceSt').value = 'stock'; document.getElementById('ceSave').click(); })()`); await W(700);
  const c6b = await doc('cartons', 'MAP000601');
  ok('admin: an opened case back to the godown', c6b.st === 'stock' && !c6b.openWhy, c6b);
  await ev(`openCtnEditModal('MAP000701')`); await W(700);
  await ev(`document.getElementById('ceDel').click()`); await W(300); await yes(); await W(500);
  ok('admin: delete a label', !(await doc('cartons', 'MAP000701')));

  // ---- 11) admin: fewer cases on a labelled entry ----
  await ev(`(()=>{ S.filledStock['${K.key}'] = 10000; openPackagingModal('${K.key}'); })()`); await W(400);
  await ev(`(()=>{ document.getElementById('packCases').value = '3'; document.getElementById('packQty').value = '0'; document.getElementById('packForm').requestSubmit(); })()`); await W(1800);
  const e2 = await ev(`(S.activityLog.filter(x=>x.kind === 'packaging' && x.key === '${K.key}').pop() || {}).id`);
  for(const c of ['MAP000801', 'MAP000802', 'MAP000803']){ await scan('ctnPk', c); await W(400); }
  await ev(`document.getElementById('ctnPkDone').click()`); await W(600);
  await ev(`openEditLogModal(S.activityLog.find(x=>x.id === '${e2}'), { allowUntilBooked:true })`); await W(500);
  await ev(`(()=>{ document.getElementById('editLogVal').value = '${K.cs}'; document.getElementById('editLogSave').click(); })()`); await W(400);
  const ct = await ev(`(()=>{ const m = document.querySelector('#appAlertOverlay .app-alert-message'); return m ? m.textContent : ''; })()`);
  ok('admin: asks before the labels go', /2 labelled cases leave the godown list/.test(ct), ct);
  await yes(); await W(1200);
  const left = await ev(`['MAP000801','MAP000802','MAP000803'].filter(c=>__db.get('cartons').get(c)).length`);
  ok('2 newest labels removed, 1 kept; entry says 1 / 1', left === 1 && (await doc('activityLog', e2)).ctn.got === 1, [left, (await doc('activityLog', e2)).ctn]);
  // admin delete: its labels go too
  await ev(`deleteDailyEntry('activityLog', '${e2}')`); await W(400); await yes(); await W(1200);
  ok('admin: delete the entry, its godown label goes too', await ev(`!S.activityLog.find(x=>x.id === '${e2}') && ['MAP000801','MAP000802','MAP000803'].every(c=>!__db.get('cartons').get(c))`));

  // ---- 12) Cartons tab reads nothing on open; Excel on tap; Edit label also with the switch off ----
  await ev(`(()=>{ S.view = 'home'; render(); })()`); await W(400);
  const r0 = await ev(`__dbStats.reads`);
  await ev(`(()=>{ S.view = 'cartons'; lastRenderedHtml = null; render(); })()`); await W(900);
  ok('Cartons tab: 0 reads on open, no box list / labels list', (await ev(`__dbStats.reads`)) - r0 === 0 && await ev(`!document.getElementById('ctTable') && !!document.getElementById('ctExport') && !!document.getElementById('ctnGcX')`), (await ev(`__dbStats.reads`)) - r0);
  await ev(`(()=>{ window.__xls = []; window.loadXlsxOnce = ()=>Promise.resolve({ utils:{ book_new:()=>({ s:[] }), aoa_to_sheet:a=>({ a }), book_append_sheet:(wb, ws, n)=>wb.s.push([n, ws.a.length]) }, writeFile:(wb, n)=>__xls.push([n, wb.s]) }); })()`);
  await ev(`document.getElementById('ctExport').click()`); await W(900);
  let xl = await ev(`__xls`);
  ok('boxes Excel: read on tap, 2 sheets', xl.length === 1 && xl[0][1].length === 2 && xl[0][1][0][1] > 1, xl);
  await ev(`__seed('cartonChecks', 'CK1', { id:'CK1', at:Date.now() - 864e5, key:'${K.key}', label:'${K.label}', byUsername:'m1', byName:'Bilal', exp:3, found:['A'], miss:[{ c:'MAP000999', pb:'Imran', pa:Date.now(), b:'001 / Jan 2027' }], odd:[] })`);
  await ev(`document.getElementById('ctnGcX').click()`); await W(900);
  xl = await ev(`__xls`);
  ok('godown checks Excel: one row with the missing case', xl.length === 2 && /godown-checks/.test(xl[1][0]) && xl[1][1][0][1] === 2, xl);
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:false }, { merge:true })`); await W(400);
  await ev(`openCartonLookupModal()`); await W(400); await scan('cartonLookup', 'MAP000777'); await W(900);
  ok('switch off: Scan a carton still has "Edit label" (admin)', await ev(`!!document.querySelector('[data-ctn-edit="MAP000777"]')`));
  await ev(`closeModal('instant')`); await W(300);
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:true }, { merge:true })`); await W(400);

  // ---- 13) admin: many cases of one item together (owner: "11 peti dec ki thi or 30 Jan ki, sb ek sath dec me hi scan ho gye") ----
  await ev(`(()=>{ const n = Date.now(); const e = { id:'BE1', kind:'packaging', key:'${K.key}', itemLabel:'${K.label}', qty:${5 * K.cs}, at:n, by:'Imran', byUsername:'p1', ctn:{ n:5, got:5, at:n } }; S.activityLog.push(e); __seed('activityLog', 'BE1', e);
    for(let i = 1; i <= 5; i++){ const c = 'MAP00100' + i; __seed('cartons', c, { code:c, st:'stock', itemKey:'${K.key}', itemLabel:'${K.label}', pcs:${K.cs}, batch:'045 / Dec 2026', entryId:'BE1', packedAt:n, packedByUsername:'p1', packedByName:'Imran', scannedAt:n, scannedByUsername:'p1' }); } })()`); await W(300);
  await ev(`(()=>{ S.batchReferences = S.batchReferences || {}; S.batchReferences[findItem('${K.key}').cat] = 34; })()`);
  await ev(`openCtnBulkModal('${K.key}')`); await W(900);
  ok('bulk: the Dec group lists the 5 cases', /045 \/ Dec 2026 · 5 cases/.test(await ev(`document.getElementById('ckList').textContent`)), await ev(`document.getElementById('ckList').textContent`));
  for(const c of ['MAP001001', 'MAP001002', 'MAP001003']){ await scan('ckScan', c); await W(300); }
  ok('bulk: 3 ticked by scanning, actions shown', /3 \/ \d+ ticked/.test(await ev(`document.getElementById('ckCount').textContent`)) && await ev(`!document.getElementById('ckActs').hidden`), await ev(`document.getElementById('ckCount').textContent`));
  const mk = await ev(`(()=>{ const s = document.getElementById('ckMonth'); s.value = batchMonthKey(batchMonthShift(1)); s.dispatchEvent(new Event('change', { bubbles:true })); return s.value; })()`);
  await ev(`document.getElementById('ckSetB').click()`); await W(300); await yes(); await W(900);
  const nb = await ev(`batchTextFor('${K.key}', batchMonthTs('${mk}'))`);
  ok('bulk: the 3 cases got the new batch, the 2 others kept Dec', nb && (await doc('cartons', 'MAP001001')).batch === nb && (await doc('cartons', 'MAP001003')).batch === nb && (await doc('cartons', 'MAP001004')).batch === '045 / Dec 2026', [nb, await doc('cartons', 'MAP001001')]);
  await ev(`document.querySelector('[data-ck-c="MAP001004"]').click(); document.querySelector('[data-ck-c="MAP001005"]').click();`); await W(300);
  await ev(`document.getElementById('ckDel').click()`); await W(300); await yes(); await W(900);
  ok('bulk: 2 labels deleted, their entry shows 3 / 5 again', !(await doc('cartons', 'MAP001004')) && !(await doc('cartons', 'MAP001005')) && (await doc('activityLog', 'BE1')).ctn.got === 3, (await doc('activityLog', 'BE1')).ctn);
  await ev(`closeModal('instant')`); await W(300);

  // ---- 14) tools and switch ----
  await ev(`(()=>{ S.view = 'stock'; render(); })()`); await W(700);
  ok('Stock tools: no carton buttons any more (Cartons tab, ROUND 225)', await ev(`!document.getElementById('toolOpenCase') && !document.getElementById('toolShelf') && !document.getElementById('toolGodownCheck')`));
  ok("What's new preview248 with hi + ur, build and meta match", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview248'); return !!e && e.items.every(i=>I18N.hi[i.t] && I18N.ur[i.t] && !!oi(i.ico)) && document.querySelector('meta[name="app-build"]').content === APP_BUILD; })()`));
  ok('no page errors', o.errs.length === 0, o.errs); await o.b.close(); console.log(`RESULT ${pass} passed, ${fail} failed`);
})();
