// ROUND 225: the loose box says its next step and a short shelf makes the scan open the case; the first 7 days every scanner
// may pick the item of an old case; the carton buttons are on the Cartons tab only.
// TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:00:00 node r225test.js ../../index.html
const { openOms } = require('./harness.js'); const F = process.argv[2];
let pass = 0, fail = 0; const ok = (n, c, i)=>{ if(c){ pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (i !== undefined ? ' -- ' + JSON.stringify(i).slice(0, 600) : '')); } };
(async()=>{
  const o = await openOms(F, { viewport:{ width:390, height:900 } }), ev = o.ev, pg = o.page, W = ms=>pg.waitForTimeout(ms);
  await o.login('a1'); await W(700);
  const as = un=>ev(`(()=>{ const u = S.users.find(x=>x.username === '${un}'); S.currentUser = Object.assign({}, u); return S.currentUser.role; })()`);
  const scan = (id, code)=>ev(`(()=>{ const i = document.getElementById('${id}Input'); if(!i) return false; i.value = '${code}'; i.dispatchEvent(new KeyboardEvent('keydown', { key:'Enter', bubbles:true })); return true; })()`);
  const flash = ()=>ev(`(()=>{ const f = document.getElementById('ctnRdFlash'); return f && !f.hidden ? f.className + ' | ' + f.textContent.replace(/\\s+/g, ' ') : ''; })()`);
  const doc = (c, id)=>ev(`(()=>{ const m = __db.get('${c}'); const d = m && m.get('${id}'); return d ? JSON.parse(JSON.stringify(d)) : null; })()`);
  const K = await ev(`(()=>{ const i = CATALOG_FLAT.find(x=>Number(x.caseSize) >= 12); return { key:i.key, cs:Number(i.caseSize), label:i.name + ' ' + i.size }; })()`);
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOn:true, ctnOnAt:Date.now() - 864e5 }, { merge:true })`); await W(400);
  await ev(`(()=>{ const n = Date.now(); const x = findItem('${K.key}');
    const O = { id:'OR1', orderNumber:'OR1', customerId:'c1', customerName:'Sagar Agency', customerCity:'Agra', status:'ready', stockDeducted:true, createdAt:n - 3600e3, createdBy:'Adeel', createdByUsername:'a1', items:[{ key:'${K.key}', name:x.name, size:x.size, qty:${K.cs + 6} }] };
    S.orders.push(O); __seed('orders', 'OR1', O);
    __seed('cartons', 'MAP004001', { code:'MAP004001', st:'stock', itemKey:'${K.key}', itemLabel:'${K.label}', pcs:${K.cs}, packedAt:n, packedByUsername:'p1', packedByName:'Imran', scannedAt:n, scannedByUsername:'p1' });
    __seed('cartonShelf', '${K.key}', { key:'${K.key}', pcs:2, byUsername:'p1' }); })()`); await W(300);
  await as('p1');
  await ev(`openCartonScanModal('OR1')`); await W(700);
  await ev(`document.querySelector('[data-box-kind="loose"]').click()`); await W(900);
  let nx = await ev(`(()=>{ const b = document.querySelector('#ctnShelfBox .ctn-next'); return b ? b.className + ' | ' + b.textContent.replace(/\\s+/g, ' ') : ''; })()`);
  ok('loose box, shelf 2 of 6: step 1 "Shelf is short. Open a case of …"', /is-open/.test(nx) && /Shelf is short/.test(nx) && nx.includes(K.label), nx);
  await scan('cartonScan', 'MAP004777'); await W(700);
  let f = await flash();
  ok('a new label while the shelf is short: refused, says open a case first, nothing saved', /is-bad/.test(f) && /First scan the label of a case/.test(f) && !(await doc('cartons', 'MAP004777')), f);
  await scan('cartonScan', 'MAP004001'); await W(900);
  const c1 = await doc('cartons', 'MAP004001');
  ok('scanning the case opens it (no button), its pieces go to the shelf', c1.st === 'open' && (await doc('cartonShelf', K.key)).pcs === 2 + K.cs, [c1.st, await doc('cartonShelf', K.key)]);
  nx = await ev(`(()=>{ const b = document.querySelector('#ctnShelfBox .ctn-next'); return b ? b.className + ' | ' + b.textContent.replace(/\\s+/g, ' ') : ''; })()`);
  ok('next step: "Take the pieces … stick a NEW label"', /is-ok/.test(nx) && /NEW label/.test(nx), nx);
  await scan('cartonScan', 'MAP004777'); await W(900);
  const lb = await doc('cartons', 'MAP004777');
  ok('the new label is the loose box of 6 pc, the shelf goes down', lb && lb.kind === 'loose' && lb.pcs === 6 && lb.orderId === 'OR1' && (await doc('cartonShelf', K.key)).pcs === 2 + K.cs - 6, [lb, await doc('cartonShelf', K.key)]);
  await ev(`document.getElementById('cancelModal').click()`); await W(500);
  // grace: first 7 days a packer picks the item of an old case
  await ev(`(()=>{ const n = Date.now(); const x = findItem('${K.key}'); const O = { id:'OR2', orderNumber:'OR2', customerId:'c1', customerName:'Sagar Agency', status:'ready', stockDeducted:true, createdAt:n, createdBy:'Adeel', createdByUsername:'a1', items:[{ key:'${K.key}', name:x.name, size:x.size, qty:${K.cs} }] }; S.orders.push(O); __seed('orders', 'OR2', O); })()`);
  await ev(`openCartonScanModal('OR2')`); await W(700);
  await scan('cartonScan', 'MAP004888'); await W(700);
  ok('first 7 days: a packer gets the old-case item buttons', await ev(`!!document.querySelector('[data-ctn-old]')`), await flash());
  await ev(`document.getElementById('cancelModal').click()`); await W(400);
  await ev(`fsDb.collection('attendanceSettings').doc('current').set({ ctnOnAt:Date.now() - 8 * 864e5 }, { merge:true })`); await W(400);
  await ev(`openCartonScanModal('OR2')`); await W(700);
  await scan('cartonScan', 'MAP004889'); await W(700);
  ok('after 7 days: a packer gets red, no old-case buttons', await ev(`!document.querySelector('[data-ctn-old]')`) && /is-bad/.test(await flash()), await flash());
  await ev(`document.getElementById('cancelModal').click()`); await W(400);
  // carton buttons only on the Cartons tab
  for(const un of ['p1', 'm1', 'a1']){ await as(un); await ev(`(()=>{ S.view = 'stock'; lastRenderedHtml = null; render(); })()`); await W(600);
    ok(`${un}: Stock tab has no carton buttons`, await ev(`!['toolGodownCheck','toolOldCases','toolOpenCase','toolShelf'].some(id=>document.getElementById(id))`)); }
  ok("What's new preview250 with hi + ur, build and meta match", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview250'); return !!e && e.items.every(i=>I18N.hi[i.t] && I18N.ur[i.t] && !!oi(i.ico)) && APP_BUILD.endsWith('preview250') && document.querySelector('meta[name="app-build"]').content === APP_BUILD; })()`));
  ok('no page errors', o.errs.length === 0, o.errs); await o.b.close(); console.log(`RESULT ${pass} passed, ${fail} failed`);
})();
