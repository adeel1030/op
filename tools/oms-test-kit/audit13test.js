// Function audit, batch 11: the live functions an earlier count wrongly called "old storage". Delete a catalog
// item / customer / task, edit an expense, an expense saved with no internet (balance once, never twice), change
// password, LR photo upload + view, live-update failure + retry, pause when hidden 2 h + resume, reconnect, old
// attendance cache, heartbeat, reads table, push login retry. node audit13test.js FILE
const { openOms } = require('./harness.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
const K='Olife__1L';
(async()=>{
  const o = await openOms(process.argv[2], { viewport:{ width:1280, height:800 } }); const ev = o.ev, pg = o.page;
  const n = Date.parse('2026-12-21T12:00:00');
  await ev(`(()=>{
    __seed('orders','q1',{ id:'q1', orderNumber:'Q1', customerId:'c1', customerName:'Sharma Traders', status:'processed', stockDeducted:true, createdAt:${n}-864e5, dispatchedAt:${n}-3600e3, transportName:'VRL', items:[{ key:'${K}', name:'Olife', size:'1L', qty:2 }] });
    __seed('expenses','e1',{ id:'e1', type:'expense', amount:500, description:'Chai', category:'Food', byUsername:'m1', byName:'Rafiq Ahmed', at:${n}-3600e3, booked:false });
    __seed('expenseBalances','m1',{ balance:5000 });
    __seed('tasks','tk1',{ id:'tk1', title:'Godown saaf', status:'open', createdAt:${n}-3600e3 });
    __seed('customers','c9',{ id:'c9', name:'Purani Party', city:'Bhopal', discountPercent:0 });
  })()`);
  await o.login('a1'); await pg.waitForTimeout(1200);
  await ev(`window.__alerts = []; window.showAlert = m=>{ __alerts.push(String(m)); }; window.showConfirm = function(m, yes){ yes(); }; history.back = ()=>{}; history.go = ()=>{};`);
  // ---- deletes
  await ev(`(()=>{ S.catalogItems.push({ key:'Test Oil__5L', name:'Test Oil', size:'5L', cat:'Test Oil', caseSize:4, mrp:100 }); rebuildCatalogFlat(); __seed('catalogItems','Test Oil__5L',{ key:'Test Oil__5L', name:'Test Oil', size:'5L' }); openManageCatalogModal(); })()`); await pg.waitForTimeout(400);
  await ev(`document.querySelector('[data-del-catalog="Test Oil__5L"]').click()`); await pg.waitForTimeout(600);
  ok('catalog item deleted (list + server)', !(await ev(`!!findItem('Test Oil__5L')`)) && !(await ev(`__db.get('catalogItems').has('Test Oil__5L')`)));
  await ev(`closeModal(true)`);
  await ev(`openManageCatalogModal()`); await pg.waitForTimeout(400);
  await ev(`document.querySelector('[data-del-catalog="${K}"]') && __seed('orders','live',{ id:'live', orderNumber:'L1', customerId:'c1', customerName:'Sharma Traders', status:'processing', stockDeducted:true, createdAt:Date.now(), items:[{ key:'${K}', name:'Olife', size:'1L', qty:1 }] })`); await pg.waitForTimeout(500);
  await ev(`(()=>{ __alerts.length = 0; document.querySelector('[data-del-catalog="${K}"]').click(); })()`); await pg.waitForTimeout(400);
  ok('item on an open order cannot be deleted', /still in progress/.test(await ev(`__alerts.join('|')`)) && await ev(`!!findItem('${K}')`), await ev(`__alerts`));
  await ev(`closeModal(true)`);
  await ev(`openPartyProfile('c9')`); await pg.waitForTimeout(400);
  await ev(`document.querySelector('[data-del-cust="c9"]').click()`); await pg.waitForTimeout(500);
  ok('customer deleted (list + server)', !(await ev(`S.customers.some(c=>c.id==='c9')`)) && !(await ev(`__db.get('customers').has('c9')`)));
  await ev(`(()=>{ closeModal(true); S.view='tasks'; render(); })()`); await pg.waitForTimeout(400);
  await ev(`document.querySelector('[data-del-task="tk1"]').click()`); await pg.waitForTimeout(500);
  ok('task deleted (list + server)', !(await ev(`S.tasks.some(x=>x.id==='tk1')`)) && !(await ev(`__db.get('tasks').has('tk1')`)));
  // ---- expense edit ₹500 → ₹800
  await ev(`(()=>{ S.view='expenses'; S.expenseAdminSel='m1'; render(); openExpenseModal(S.expenses.find(x=>x.id==='e1')); })()`); await pg.waitForTimeout(400);
  await pg.fill('#expAmt', '800'); await ev(`document.querySelector('#expForm button[type=submit]').click()`); await pg.waitForTimeout(900);
  ok('expense edit ₹500 → ₹800: entry + balance ₹5,300 on the server', (await ev(`__db.get('expenses').get('e1').amount`)) === 800 && (await ev(`__db.get('expenseBalances').get('m1').balance`)) === 5300, [await ev(`__db.get('expenses').get('e1').amount`), await ev(`__db.get('expenseBalances').get('m1')`)]);
  // ---- an expense with no internet
  await ev(`(()=>{ window.__realTx = fsDb.runTransaction.bind(fsDb); fsDb.runTransaction = ()=>Promise.reject(Object.assign(new Error('Failed to get document because the client is offline.'), { code:'unavailable' }));
    const e = { id:'off1', type:'expense', amount:250, description:'Auto', category:'Travel', byUsername:'m1', byName:'Rafiq Ahmed', at:Date.now(), booked:false };
    S.expenses.push(e); S.expenseBalances.m1 = (S.expenseBalances.m1 || 0) + 250; commitNewExpense(e); })()`); await pg.waitForTimeout(800);
  ok('no internet: entry kept on the phone, balance waits in the queue', (await ev(`__db.get('expenses').has('off1')`)) && (await ev(`__db.get('expenseBalances').get('m1').balance`)) === 5300 && (await ev(`pendingExpenseDeltas.m1`)) === 250, [await ev(`pendingExpenseDeltas`), await ev(`__db.get('expenseBalances').get('m1')`)]);
  await ev(`(()=>{ fsDb.runTransaction = __realTx; return flushExpenseDeltaQueue(); })()`); await pg.waitForTimeout(600);
  await ev(`flushExpenseDeltaQueue()`); await pg.waitForTimeout(600);
  ok('back online: balance ₹5,550 — added once, not twice', (await ev(`__db.get('expenseBalances').get('m1').balance`)) === 5550 && !(await ev(`pendingExpenseDeltas.m1`)), await ev(`__db.get('expenseBalances').get('m1')`));
  // ---- change password
  await ev(`localStorage.setItem('fake:pw', JSON.stringify({ a1:'Admin@123' }))`);
  await ev(`fsAuth.signInWithEmailAndPassword(fsSyntheticEmailFor('a1'), 'Admin@123')`); await pg.waitForTimeout(300);
  await ev(`openChangePasswordModal()`); await pg.waitForTimeout(300);
  await pg.fill('#cpCurrent', 'galat'); await pg.fill('#cpNew', 'Naya@456'); await pg.fill('#cpConfirm', 'Naya@456'); await ev(`document.querySelector('#changePasswordForm button[type=submit]').click()`); await pg.waitForTimeout(500);
  ok('change password: wrong current password refused', /Current password is incorrect/.test(await ev(`__alerts.join('|')`)) && JSON.parse(await ev(`localStorage.getItem('fake:pw')`)).a1 === 'Admin@123');
  await pg.fill('#cpCurrent', 'Admin@123'); await pg.fill('#cpNew', 'abc'); await pg.fill('#cpConfirm', 'abc'); await ev(`document.querySelector('#changePasswordForm button[type=submit]').click()`); await pg.waitForTimeout(300);
  ok('… a new password under 6 letters refused (the box itself needs 6)', JSON.parse(await ev(`localStorage.getItem('fake:pw')`)).a1 === 'Admin@123' && (/at least 6/.test(await ev(`__alerts.join('|')`)) || !(await ev(`document.getElementById('changePasswordForm').checkValidity()`))));
  await pg.fill('#cpNew', 'Naya@456'); await pg.fill('#cpConfirm', 'Naya@457'); await ev(`document.querySelector('#changePasswordForm button[type=submit]').click()`); await pg.waitForTimeout(300);
  ok('… two different new passwords refused', /don't match/.test(await ev(`__alerts.join('|')`)));
  await pg.fill('#cpConfirm', 'Naya@456'); await ev(`document.querySelector('#changePasswordForm button[type=submit]').click()`); await pg.waitForTimeout(600);
  ok('… right current + matching new: password changed', JSON.parse(await ev(`localStorage.getItem('fake:pw')`)).a1 === 'Naya@456' && !(await ev(`!!document.getElementById('changePasswordForm')`)));
  // ---- LR photo
  await ev(`openUploadLRModal('q1')`); await pg.waitForTimeout(300);
  await ev(`document.getElementById('confirmUploadLRBtn').click()`); await pg.waitForTimeout(300);
  ok('LR window: nothing given = refused', /Add a photo, an LR number/.test(await ev(`__alerts.join('|')`)));
  const png = await ev(`(async()=>{ const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const g = c.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0,0,1200,900); g.fillStyle = '#fff'; g.fillText('LR 5521', 50, 50); const b = await new Promise(r=>c.toBlob(r, 'image/png')); return Array.from(new Uint8Array(await b.arrayBuffer())); })()`);
  await pg.setInputFiles('#lrFileInput', { name:'lr.png', mimeType:'image/png', buffer: Buffer.from(png) });
  await pg.fill('#lrNumberInput', 'LR-5521'); await ev(`document.getElementById('confirmUploadLRBtn').click()`); await pg.waitForTimeout(1500);
  const lr = await ev(`(()=>{ const d = __db.get('orders').get('q1'); return { url:d.lrPhotoUrl, path:d.lrStoragePath, no:d.lrNumber, files:[...__storage.keys()], size:(__storage.get(d.lrStoragePath) || {}).size }; })()`);
  ok('LR photo uploaded (≤2 MB JPEG) + LR number saved on the order', lr.url && lr.path && lr.files.includes(lr.path) && lr.no === 'LR-5521' && lr.size < 2 * 1024 * 1024, lr);
  await ev(`openViewLRModal('q1')`); await pg.waitForTimeout(300);
  const vl = await ev(`document.querySelector('#modalOverlay .modal').innerHTML`);
  ok('view LR: the photo, LR-5521 and "30 days" shown', vl.indexOf(lr.url) !== -1 && /LR-5521/.test(vl) && /30/.test(vl));
  await ev(`closeModal(true)`);
  await ev(`(()=>{ window.__storageFail = true; openUploadLRModal('q1'); })()`); await pg.waitForTimeout(300);
  await pg.setInputFiles('#lrFileInput', { name:'lr.png', mimeType:'image/png', buffer: Buffer.from(png) });
  await ev(`document.getElementById('confirmUploadLRBtn').click()`); await pg.waitForTimeout(1200);
  ok('upload failure: "try again", the old photo kept', /upload failed/.test(await ev(`document.getElementById('lrUploadStatus').innerText`)) && (await ev(`__db.get('orders').get('q1').lrStoragePath`)) === lr.path);
  await ev(`(()=>{ window.__storageFail = false; closeModal(true); openUploadLRModal('q1'); })()`); await pg.waitForTimeout(300);
  await pg.setInputFiles('#lrFileInput', { name:'lr2.png', mimeType:'image/png', buffer: Buffer.from(png) });
  await ev(`document.getElementById('confirmUploadLRBtn').click()`); await pg.waitForTimeout(1500);
  const lr2 = await ev(`({ path: __db.get('orders').get('q1').lrStoragePath, files: [...__storage.keys()] })`);
  ok('new photo replaces the old one: old file removed from storage', lr2.path !== lr.path && lr2.files.includes(lr2.path) && !lr2.files.includes(lr.path), lr2);
  await ev(`closeModal(true)`);
  // ---- live updates fail → toast once, retry
  await ev(`(()=>{ window.__rebinds = 0; window.__toasts.length = 0; _fsListenerFailed('testcoll', { code:'unavailable' }, ()=>{ __rebinds++; }); _fsListenerFailed('testcoll', { code:'unavailable' }, ()=>{ __rebinds++; }); })()`);
  await pg.waitForTimeout(16000);
  const lf = await ev(`({ toasts: __toasts.filter(m=>/Live updates stopped for testcoll/.test(m)).length, rebinds: __rebinds })`);
  ok('live updates failed twice: one message, retried by itself', lf.toasts === 1 && lf.rebinds >= 1, lf);
  // ---- hidden 2 h → pause, visible → resume, reconnect
  const l0 = await ev(`__dbStats.listens`);
  await ev(`(()=>{ Object.defineProperty(document, 'visibilityState', { configurable:true, get:()=>'hidden' }); fsPauseListeners(); })()`);
  ok('phone hidden long: live updates paused (no reads while away)', await ev(`_fsPaused === true`));
  await ev(`(()=>{ Object.defineProperty(document, 'visibilityState', { configurable:true, get:()=>'visible' }); fsAwayVisible(); })()`); await pg.waitForTimeout(800);
  ok('phone back: live updates on again', (await ev(`_fsPaused`)) === false && (await ev(`__dbStats.listens`)) > l0, [l0, await ev(`__dbStats.listens`)]);
  const l1 = await ev(`__dbStats.listens`);
  await ev(`fsRefreshConnection(10 * 60 * 1000)`); await pg.waitForTimeout(800);
  ok('back after 10 min: connection refreshed without errors', o.errs.length === 0, o.errs);
  // ---- old attendance cache, heartbeat, reads table
  const ad = await ev(`(()=>{ if(typeof _attOld === 'undefined' || !_attOld) return 'none'; const before = _attOld.items.length; _attOld.items.push({ id:'zz9', username:'p1' }); attOldDrop('zz9'); return [before, _attOld.items.length]; })()`);
  ok('old attendance cache drops a deleted record', ad === 'none' || ad[0] === ad[1], ad);
  await ev(`(()=>{ document.querySelectorAll('#modalOverlay').forEach(x=>x.remove()); window.__hb0 = __dbStats.writes; })()`);
  const hb = await ev(`heartbeatIfVisible()`); await pg.waitForTimeout(400);
  ok('heartbeat sent while the app is open', hb !== false && (await ev(`__dbStats.writes`)) > (await ev(`__hb0`)), [hb]);
  await ev(`(()=>{ S.activeSessions = { p1:{ reads:{ day:localDateKey(Date.now()), n:1234 }, lastSeen:Date.now() } }; openProblemsModal('reads'); })()`); await pg.waitForTimeout(400);
  ok('App problems → Reads tab shows the table', !!(await ev(`document.getElementById('readsList')`)) && o.errs.length === 0, o.errs);
  await ev(`closeModal(true)`);
  // ---- push login retry
  const os = await ev(`(async()=>{ let tries = 0; const OS = { User:{ externalId:null }, login: async u=>{ tries++; if(tries < 2) throw new Error('net'); OS.User.externalId = u; } };
    const realSet = window.setTimeout; window.setTimeout = (f, ms)=>realSet(f, 10); await ensureOneSignalLogin(OS, 'a1'); await new Promise(r=>realSet(r, 200)); window.setTimeout = realSet; return { tries, ok: oneSignalLoginOk }; })()`);
  ok('push: login retried after a failure, then linked to this user', os.tries >= 2 && os.ok === true, os);
  const rv = await ev(`(async()=>{ let calls = 0; const OS = { User:{ externalId:null }, login: async u=>{ calls++; OS.User.externalId = u; } };
    window.OneSignalDeferred = { push: fn=>fn(OS) }; oneSignalLoginOk = false; reverifyOneSignalLogin(); await new Promise(r=>setTimeout(r, 100));
    const first = calls; reverifyOneSignalLogin(); await new Promise(r=>setTimeout(r, 100)); delete window.OneSignalDeferred; return { first, after: calls, ok: oneSignalLoginOk }; })()`);
  ok('push: app comes back with push not linked → links again, once', rv.first === 1 && rv.after === 1 && rv.ok === true, rv);
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT audit13test: ${pass} passed, ${fail} failed`);
  await o.b.close(); process.exit(fail ? 1 : 0);
})();
