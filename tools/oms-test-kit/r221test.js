const fs = require('fs'), path = require('path');
// ROUND 221: carton stock -- labels at packing, the item comes from the label at Ready to Dispatch, loose pieces from the shelf
// or an opened case, every box scanned before Processed & Dispatched, godown check (admin + manager), Nigrani, trail.
// TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:00:00 node r221test.js ../../index.html
const { openOms } = require('./harness.js'); const F = process.argv[2];
let pass = 0, fail = 0; const ok = (n, c, i)=>{ if(c){ pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (i !== undefined ? ' -- ' + JSON.stringify(i).slice(0, 600) : '')); } };
(async()=>{
  const o = await openOms(F, { viewport:{ width:390, height:900 } }), ev = o.ev, pg = o.page, W = ms=>pg.waitForTimeout(ms);
  await o.login('a1'); await W(700);
  const as = un=>ev(`(()=>{ const u = S.users.find(x=>x.username === '${un}'); S.currentUser = Object.assign({}, u); return S.currentUser.role; })()`);
  const scan = (id, code)=>ev(`(()=>{ const i = document.getElementById('${id}Input'); if(!i) return false; i.value = '${code}'; i.dispatchEvent(new KeyboardEvent('keydown', { key:'Enter', bubbles:true })); return true; })()`);
  const flash = id=>ev(`(()=>{ const f = document.getElementById('${id}'); return f && !f.hidden ? f.className + ' | ' + f.textContent.replace(/\\s+/g, ' ') : ''; })()`);
  const doc = (c, id)=>ev(`(()=>{ const m = __db.get('${c}'); const d = m && m.get('${id}'); return d ? JSON.parse(JSON.stringify(d)) : null; })()`);
  const yes = async()=>{ await ev(`(()=>{ const b = document.getElementById('appConfirmOkBtn'); if(b) b.click(); return !!b; })()`); await W(300); };
  const keys = await ev(`CATALOG_FLAT.filter(i=>Number(i.caseSize) >= 6).slice(0, 3).map(i=>({ key:i.key, cs:Number(i.caseSize), label:i.name + ' ' + i.size }))`);
  const [K, K2, K3] = keys;
  ok('three items with a case size in the catalog', !!(K && K2 && K3), keys);
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:true, ctnOnAt: Date.now() - 60000 }, { merge:true })`); await W(400);
  ok('switch on (ctnOn)', await ev(`ctnOn()`));

  // ---- 1) packing: the label window opens, loose pieces to the shelf ----
  await ev(`__seed('stock','current',{ readyStock:{}, filledStock:{ '${K.key}':10000 }, rawMaterial:{}, lowStock:{raw:{},filled:{},ready:{}}, watchStock:{raw:{},filled:{},ready:{}} })`); await W(500);
  await as('p1');
  await ev(`(()=>{ S.filledStock['${K.key}'] = 10000; openPackagingModal('${K.key}'); })()`); await W(400);
  await ev(`(()=>{ document.getElementById('packCases').value = '4'; document.getElementById('packQty').value = '2'; document.getElementById('packForm').requestSubmit(); })()`); await W(1800);
  const e1 = await ev(`(()=>{ const e = S.activityLog.filter(x=>x.kind === 'packaging' && x.key === '${K.key}').pop(); return e ? { id:e.id, qty:e.qty } : null; })()`);
  ok('packing entry saved (4 cases + 2 pc)', e1 && e1.qty === 4 * K.cs + 2, e1);
  ok('the label window opened with 0 / 4', /0 \/ 4/.test(await ev(`(document.getElementById('ctnPkNow') || {}).textContent || ''`)));
  let sh = await doc('cartonShelf', K.key); ok('2 loose pieces went to the shelf', sh && sh.pcs === 2, sh);
  for(const c of ['MAP000001', 'MAP000002', 'MAP000003', 'MAP000004']){ await scan('ctnPk', c); await W(350); }
  ok('4 cases scanned: 4 / 4', /4 \/ 4/.test(await ev(`document.getElementById('ctnPkNow').textContent`)));
  let c1 = await doc('cartons', 'MAP000001');
  ok('a labelled case is in the godown (st stock, item, entry, packer)', c1 && c1.st === 'stock' && c1.itemKey === K.key && c1.entryId === e1.id && c1.packedByUsername === 'p1' && c1.pcs === K.cs && !c1.orderId, c1);
  await scan('ctnPk', 'MAP000005'); await W(350);
  ok('a 5th case is refused (entry has only 4)', /is-warn/.test(await flash('ctnPkFlash')) && !(await doc('cartons', 'MAP000005')));
  await ev(`document.getElementById('ctnPkDone').click()`); await W(500);
  const e1b = await ev(`S.activityLog.find(x=>x.id === '${e1.id}').ctn`);
  ok('closing saves ctn {n:4, got:4} on the entry', e1b && e1b.n === 4 && e1b.got === 4, e1b);
  ok('Daily Work tag: Cases labelled 4/4', /Cases labelled 4\/4/.test(await ev(`ctnPackTagHtml(S.activityLog.find(x=>x.id === '${e1.id}'))`)));

  // ---- 2) Ready to Dispatch: the item comes from the label ----
  await ev(`(()=>{ const n = Date.now(); const it = (k, q)=>{ const x = findItem(k); return { key:k, name:x.name, size:x.size, qty:q }; };
    const mk = (id, items)=>({ id, orderNumber:id, customerId:'c1', customerName:'Sagar Agency', customerCity:'Agra', status:'ready', stockDeducted:true, createdAt:n - 3600e3, createdBy:'Adeel', createdByUsername:'a1', items });
    S.orders.push(mk('OR1', [it('${K.key}', ${2 * K.cs + 6}), it('${K2.key}', ${K2.cs})]), mk('OR2', [it('${K2.key}', ${K2.cs})]));
    S.orders.filter(x=>x.id === 'OR1' || x.id === 'OR2').forEach(x=>__seed('orders', x.id, x));
    const me = { packedAt:n, packedByUsername:'p1', packedByName:'Imran', lblAt:n, lblByUsername:'p1', lblByName:'Imran', scannedAt:n, scannedByUsername:'p1', scannedByName:'Imran' };
    __seed('cartons', 'MAP000010', Object.assign({ code:'MAP000010', st:'stock', itemKey:'${K3.key}', itemLabel:'${K3.label}', pcs:${K3.cs} }, me)); })()`);
  await as('p1');
  await ev(`openCartonScanModal('OR1')`); await W(600);
  ok('no item dropdown with carton stock on', await ev(`!document.getElementById('cartonItemSel')`));
  ok('big rows per item', await ev(`document.querySelectorAll('.ctn-rows .ctn-row').length`) === 2);
  await scan('cartonScan', 'MAP000001'); await W(500);
  ok('case from the godown: green, item from the label', /is-ok/.test(await flash('ctnRdFlash')) && (await flash('ctnRdFlash')).includes(K.label), await flash('ctnRdFlash'));
  c1 = await doc('cartons', 'MAP000001'); ok('the case moved to the order (st order, orderId, packer kept)', c1.st === 'order' && c1.orderId === 'OR1' && c1.packedByUsername === 'p1', c1);
  await scan('cartonScan', 'MAP000002'); await W(500);
  await scan('cartonScan', 'MAP000003'); await W(500);
  ok('a 3rd case of the item: amber "all scanned", not moved', /is-warn/.test(await flash('ctnRdFlash')) && (await doc('cartons', 'MAP000003')).st === 'stock', await flash('ctnRdFlash'));
  await scan('cartonScan', 'MAP000010'); await W(500);
  ok('a case of another item: red "not in this order"', /is-bad/.test(await flash('ctnRdFlash')) && /not in this order/.test(await flash('ctnRdFlash')) && (await doc('cartons', 'MAP000010')).st === 'stock', await flash('ctnRdFlash'));
  await scan('cartonScan', 'MAP000001'); await W(500);
  ok('the same case again: amber "already scanned"', /is-warn/.test(await flash('ctnRdFlash')));
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOnAt: Date.now() - 8 * 864e5 }, { merge:true })`); await W(400); // ROUND 225: past the first 7 days
  await scan('cartonScan', 'MAP000099'); await W(500);
  ok('an unknown label, packer: red, no old-case way (ROUND 223)', /is-bad/.test(await flash('ctnRdFlash')) && /no packing record/.test(await flash('ctnRdFlash')) && await ev(`!document.querySelector('[data-ctn-old]')`), await flash('ctnRdFlash'));
  await as('m1'); await scan('cartonScan', 'MAP000099'); await W(500);
  ok('an unknown label, manager: asks which item (old case)', /no packing record/.test(await flash('ctnRdFlash')) && await ev(`document.querySelectorAll('[data-ctn-old]').length`) === 1, await flash('ctnRdFlash'));
  await ev(`document.querySelector('[data-ctn-old]').click()`); await W(600); await as('p1');
  const c99 = await doc('cartons', 'MAP000099'); ok('old case added to the order with its item', c99 && c99.orderId === 'OR1' && c99.itemKey === K2.key, c99);
  // loose: 6 pc of K; the shelf has 2 -> open a case
  await ev(`document.querySelector('[data-box-kind="loose"]').click()`); await W(700);
  ok('loose box: the shelf shows 2 pc and the Open a case button', /2 pc/.test(await ev(`(document.getElementById('ctnShelfBox') || {}).textContent || ''`)) && await ev(`!!document.getElementById('ctnOpenBtn')`), await ev(`(document.getElementById('ctnShelfBox') || {}).textContent || ''`));
  await ev(`document.getElementById('ctnOpenBtn').click()`); await W(200);
  await scan('cartonScan', 'MAP000003'); await W(700);
  const c3 = await doc('cartons', 'MAP000003');
  ok('the opened case: st open, for the order', c3.st === 'open' && c3.openFor === 'OR1' && c3.openedByUsername === 'p1', c3);
  sh = await doc('cartonShelf', K.key); ok('its pieces went to the shelf (2 + case)', sh.pcs === 2 + K.cs, sh);
  const lpOn = await ev(`(()=>{ const i = document.querySelector('[data-lp-pcs="${K.key}"]'); return i ? i.value : null; })()`);
  ok('the loose list offers the 6 pc still to go', String(lpOn) === '6', lpOn);
  await scan('cartonScan', 'MAP000020'); await W(700);
  const c20 = await doc('cartons', 'MAP000020');
  ok('a NEW label = the loose box (6 pc of the item)', c20 && c20.kind === 'loose' && c20.orderId === 'OR1' && c20.pcs === 6, c20);
  sh = await doc('cartonShelf', K.key); ok('the shelf gave 6 pc', sh.pcs === 2 + K.cs - 6, sh);
  // undo of a case from the godown: back to the godown
  await ev(`document.querySelector('[data-carton-remove="MAP000002"]').click()`); await W(200); await yes(); await W(400);
  const c2 = await doc('cartons', 'MAP000002'); ok('Undo: the case goes back to the godown (not deleted)', c2 && c2.st === 'stock' && !c2.orderId, c2);
  await ev(`closeModal('instant')`); await W(300);

  // ---- 3) Processed & Dispatched needs every box ----
  await as('a1');
  await ev(`openDispatchModal('OR1')`); await W(700);
  ok('dispatch refused while a case is left: the gate lists it', await ev(`!!document.getElementById('ctnGateScan') && !document.getElementById('dispatchTransport')`) && /1 case/.test(await ev(`document.querySelector('.modal').textContent`)));
  await ev(`document.getElementById('ctnGateScan').click()`); await W(700);
  ok('the gate opens the scan window (dispatch flow), button off', await ev(`!!document.getElementById('cartonFlowGo') && document.getElementById('cartonFlowGo').disabled`));
  await scan('cartonScan', 'MAP000002'); await W(700);
  ok('all scanned: the button turns on', await ev(`!document.getElementById('cartonFlowGo').disabled`), await ev(`document.getElementById('cartonFlowGo').textContent`));
  await ev(`document.getElementById('cartonFlowGo').click()`); await W(900);
  ok('then the dispatch form opens', await ev(`!!document.getElementById('dispatchTransport')`));
  await ev(`closeModal('instant')`); await W(300);
  // admin: dispatch without the full scan, with a reason
  await ev(`openDispatchModal('OR2')`); await W(700);
  ok('OR2 (nothing scanned): gate with the admin way out', await ev(`!!document.getElementById('ctnSkipGo')`));
  await ev(`document.getElementById('ctnSkipWhy').value = 'old goods without labels'; document.getElementById('ctnSkipGo').click()`); await W(700);
  ok('the reason lets the admin on to the dispatch form', await ev(`!!document.getElementById('dispatchTransport')`));
  await ev(`(()=>{ document.getElementById('dispatchTransport').value = 'Shree Transport'; document.getElementById('dispatchSubmitBtn').click(); })()`); await W(1500);
  const o2 = await doc('orders', 'OR2'); ok('dispatched, with ctnSkip {why, left} on the order', o2 && o2.status === 'processed' && o2.ctnSkip && /old goods/.test(o2.ctnSkip.why) && /case/.test(o2.ctnSkip.left), o2 && { st:o2.status, k:o2.ctnSkip });
  await as('p1');
  await ev(`openDispatchModal('OR1')`); await W(700);
  ok('a non-admin has no way round the gate', await ev(`!document.getElementById('ctnSkipGo')`));
  await ev(`closeModal('instant')`); await W(300);

  // ---- 4) godown check (admin + manager) ----
  await as('p1'); await ev(`openGodownCheckModal('${K.key}')`); await W(400);
  ok('packing team: no godown check', !(await ev(`!!document.getElementById('gcItem')`)));
  await ev(`(()=>{ const b = document.querySelector('#appAlertOverlay .app-alert-ok-btn'); if(b) b.click(); })()`); await W(200);
  await as('m1'); await ev(`openGodownCheckModal('${K.key}')`); await W(900);
  ok('manager: the godown list = the cases still in the godown (MAP000004)', /0 \/ 1/.test(await ev(`(document.getElementById('gcNow') || {}).textContent || ''`)), await ev(`(document.getElementById('gcNow') || {}).textContent || ''`));
  await ev(`__seed('cartons', 'MAP000030', { code:'MAP000030', st:'stock', itemKey:'${K.key}', itemLabel:'${K.label}', pcs:${K.cs}, packedAt:Date.now() - 864e5, packedByUsername:'p1', packedByName:'Bilal', batch:'045 / Dec 2026', scannedAt:Date.now(), scannedByUsername:'p1' }); closeModal('instant'); openGodownCheckModal('${K.key}')`); await W(900);
  ok('two cases expected now', /0 \/ 2/.test(await ev(`document.getElementById('gcNow').textContent`)));
  await scan('gcScan', 'MAP000004'); await W(400);
  ok('a case of the list: found 1 / 2', /1 \/ 2/.test(await ev(`document.getElementById('gcNow').textContent`)) && /is-ok/.test(await flash('gcFlash')));
  await scan('gcScan', 'MAP000001'); await W(500);
  ok('a case already dispatched? no -- on an order not dispatched: amber', /is-warn/.test(await flash('gcFlash')) && /not dispatched yet/.test(await flash('gcFlash')), await flash('gcFlash'));
  await scan('gcScan', 'MAP000003'); await W(500);
  ok('the opened case found in the godown: red', /is-bad/.test(await flash('gcFlash')), await flash('gcFlash'));
  await ev(`document.getElementById('gcShelf').value = '7'`);
  await ev(`document.getElementById('gcFinish').click()`); await W(300); await yes(); await W(900);
  const ck = await ev(`(()=>{ const m = __db.get('cartonChecks'); return m ? [...m.values()].map(x=>JSON.parse(JSON.stringify(x))) : []; })()`);
  ok('check saved: 1 missing (MAP000030, with packer + batch), odd lines, shelf 7', ck.length === 1 && ck[0].miss.length === 1 && ck[0].miss[0].c === 'MAP000030' && ck[0].miss[0].pb === 'Bilal' && ck[0].odd.length === 2 && ck[0].shelf === 7 && ck[0].byUsername === 'm1', ck);
  ok('result window: 1 case missing', /1 case missing/.test(await ev(`document.querySelector('.modal').textContent`)));
  sh = await doc('cartonShelf', K.key); ok('the shelf is set to the counted 7', sh.pcs === 7, sh);
  await ev(`closeModal('instant')`); await W(200);

  // ---- 5) Nigrani + trail ----
  await as('a1');
  await ev(`__seed('activityLog', 'PK9', { id:'PK9', kind:'packaging', key:'${K.key}', itemLabel:'${K.label}', qty:${3 * K.cs}, at:Date.now() - 3600e3, by:'Imran', byUsername:'p1', ctn:{ n:3, got:1, at:Date.now() - 3600e3 } }); S.activityLog.push({ id:'PK9', kind:'packaging', key:'${K.key}', itemLabel:'${K.label}', qty:${3 * K.cs}, at:Date.now() - 3600e3, by:'Imran', byUsername:'p1', ctn:{ n:3, got:1 } })`);
  const wf = await ev(`watchFindings().filter(f=>/^ctn/.test(f.id)).map(f=>({ id:f.id, t:f.title, x:f.text }))`);
  ok('Nigrani: the godown check with the missing case', wf.some(f=>/^ctnk_/.test(f.id) && /MAP000030/.test(f.x)), wf);
  ok('Nigrani: packing with 2 cases not labelled', wf.some(f=>/^ctnl_PK9/.test(f.id) && /2 cases/.test(f.x)), wf);
  const tr = await ev(`lookupCarton('MAP000004').then(r=>cartonBillHtml(r))`);
  ok('Scan a carton: a case in the godown shows its trail (packed, found in the check)', /In the godown/.test(tr) && /Found in the godown check/.test(tr) && /Packed/.test(tr), tr.replace(/<[^>]+>/g, ' ').slice(0, 300));
  const tr1 = await ev(`lookupCarton('MAP000001').then(r=>cartonBillHtml(r))`);
  ok('a case on an order shows packed + Ready to Dispatch', /The trail of this case/.test(tr1) && /Ready to Dispatch/.test(tr1), tr1.replace(/<[^>]+>/g, ' ').slice(0, 300));
  // Cartons tab card
  await ev(`(()=>{ S.view = 'cartons'; lastRenderedHtml = null; render(); })()`); await W(900);
  ok('Cartons tab: the switch + godown check + checks Excel', await ev(`!!document.getElementById('ctnOnSw') && document.getElementById('ctnOnSw').checked && !!document.getElementById('ctnGc') && !!document.getElementById('ctnGcX')`));

  // ---- 6) switch off = as before ----
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:false }, { merge:true })`); await W(400);
  await ev(`(()=>{ S.orders.push({ id:'OR3', orderNumber:'OR3', customerId:'c1', customerName:'Sagar Agency', status:'ready', stockDeducted:true, createdAt:Date.now(), items:[{ key:'${K.key}', name:'x', size:'y', qty:${K.cs} }, { key:'${K2.key}', name:'x2', size:'y2', qty:${K2.cs} }] }); openCartonScanModal('OR3'); })()`); await W(500);
  ok('off: the item dropdown is back, no big rows', await ev(`!!document.getElementById('cartonItemSel') && !document.querySelector('.ctn-rows')`));
  await ev(`closeModal('instant'); openDispatchModal('OR3')`); await W(600);
  ok('off: dispatch opens at once', await ev(`!!document.getElementById('dispatchTransport')`));
  await ev(`closeModal('instant')`);
  // part 2: the camera scanner (the real decode with a camera video: scan221.js)
  ok('scanner: local contrast brings back bars under a shine (half the lines, full range)', await ev(`(()=>{ const W = 400, H = 20, im = new ImageData(W, H);
    for(let y = 0; y < H; y++) for(let x = 0; x < W; x++){ const bar = (x >> 2) % 2 === 0, glow = Math.max(0, 1 - Math.abs(x - 200) / 120), v = (bar ? 150 : 200) + glow * 50, i = (y * W + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = Math.min(255, v); im.data[i + 3] = 255; }
    const o = scanLocalNorm(im), px = x=>o.data[x * 4]; return o.height === 10 && o.width === W && px(200) < 60 && px(204) > 200 && px(40) < 60 && px(44) > 200; })()`));
  ok('scanner: zxing-wasm files are on the site, loaded only when needed', fs.existsSync(path.join(__dirname, '../../scan/zxing-reader.js')) && fs.existsSync(path.join(__dirname, '../../scan/zxing_reader.wasm')) && await ev(`typeof loadZxwOnce === 'function' && !window.ZXingWASM`));
  ok("What's new has preview246 with hi + ur, build and meta match", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview246'); return !!e && e.items.every(i=>I18N.hi[i.t] && I18N.ur[i.t] && !!oi(i.ico)) && document.querySelector('meta[name="app-build"]').content === APP_BUILD; })()`));
  ok('no page errors', o.errs.length === 0, o.errs); await o.b.close(); console.log(`RESULT ${pass} passed, ${fail} failed`);
})();
