// Function audit, batch 8: admin tools. Problem report (staff → admin), team permissions confirm, expense balance
// audit + repair, opening balance, expenses screen, salary booking, domino date change, retail entry edit (stock),
// task confirm, double accept on two devices (rollback), reset all data (password), photo resize, month PDF,
// learned-speed check, merge refusal text. node audit10test.js FILE   (needs jspdf + xlsx, see libs.js)
const { openOms } = require('./harness.js'); const { addLibs } = require('./libs.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
const K='Olife__1L';
(async()=>{
  const o = await openOms(process.argv[2], { viewport:{ width:1280, height:800 } }); const ev = o.ev, pg = o.page;
  const n = Date.parse('2026-12-21T12:00:00');
  await ev(`(()=>{
    __seed('stock','current',{ readyStock:{ '${K}':20 }, filledStock:{}, rawMaterial:{}, lowStock:{raw:{},filled:{},ready:{}}, watchStock:{raw:{},filled:{},ready:{}} });
    __seed('expenses','x1',{ id:'x1', type:'opening_balance', amount:15000, targetBalance:45000, byUsername:'m1', byName:'Manager', at:${n}-8e6 });
    __seed('expenses','x2',{ id:'x2', type:'expense', amount:1200, description:'Diesel', byUsername:'m1', byName:'Manager', at:${n}-7e6 });
    __seed('expenses','x3',{ id:'x3', type:'settlement', amount:2000, description:'Paid', byUsername:'m1', byName:'Manager', at:${n}-6e6 });
    __seed('expenseBalances','m1',{ balance:40000 });
    __seed('payrollRuns','p1__2026-12-19',{ id:'p1__2026-12-19', username:'p1', name:'Bilal Hussain', startKey:'2026-12-13', endKey:'2026-12-19', amount:2250, netPaid:2250, paidAt:${n}-864e5 });
    __seed('dominoPrints','dm1',{ id:'dm1', impressions:5000, durationMin:90, byUsername:'a1', byName:'Adeel Khan', at:${n}-3600e3 });
    __seed('retailSales','rs1',{ id:'rs1', type:'sale', items:[{ key:'${K}', itemLabel:'Olife 1L', qty:4 }], totalAmount:1800, byUsername:'a1', byName:'Adeel Khan', at:${n}-3600e3, booked:false });
    __seed('orders','t1',{ id:'t1', orderNumber:'T1', customerId:'c1', customerName:'Sharma Traders', status:'processing', stockDeducted:true, fillingStatus:'pending', packagingStatus:'pending', createdAt:${n}-3600e3, items:[{ key:'${K}', name:'Olife', size:'1L', qty:3 }] });
    __seed('orders','t2',{ id:'t2', orderNumber:'T2', customerId:'c2', customerName:'Gupta Stores', status:'processing', stockDeducted:true, acceptClaimedBy:'m1', createdAt:${n}-3000e3, items:[{ key:'${K}', name:'Olife', size:'1L', qty:6 }] });
  })()`);
  await o.login('p1'); await pg.waitForTimeout(1000);
  await ev(`window.__alerts = []; window.showAlert = m=>{ __alerts.push(String(m)); }; window.showConfirm = function(m, yes){ yes(); }; history.back = ()=>{}; history.go = ()=>{};`);
  // ---- problem report from staff to admin
  await ev(`problemLog('save', 'err', 'Save failed', 'orders')`);
  await ev(`openProblemsModal('me')`); await pg.waitForTimeout(400);
  ok('staff: problem list shows the problem', /Save failed/.test(await ev(`document.querySelector('.prob-list').innerText`)));
  await ev(`document.getElementById('probSendBtn').click()`); await pg.waitForTimeout(700);
  const rep = await ev(`[...__db.get('chatMessages').values()].filter(m=>m.type==='problem')`);
  ok('staff: Send → report goes to the admin with the problem', rep.length === 1 && rep[0].toUsername === 'a1' && rep[0].report.items[0].t === 'Save failed', rep);
  ok('nothing new = nothing sent again', (await ev(`(sendProblemReport(), [...__db.get('chatMessages').values()].filter(m=>m.type==='problem').length)`)) === 1);
  await ev(`closeModal(true)`);
  await o.login('a1'); await pg.waitForTimeout(800);
  await ev(`window.__alerts = []; window.showAlert = m=>{ __alerts.push(String(m)); }; window.showConfirm = function(m, yes){ yes(); }; history.back = ()=>{}; history.go = ()=>{};`);
  await ev(`openProblemsModal('staff')`); await pg.waitForTimeout(500);
  ok("admin: staff reports tab shows Bilal's report", /Bilal Hussain/.test(await ev(`document.querySelector('.prob-list').innerText`)) && /Save failed/.test(await ev(`document.querySelector('.prob-list').innerHTML`)));
  await ev(`closeModal(true)`);
  // ---- team permissions
  await ev(`openTeamPermissionDialog('packaging')`); await pg.waitForTimeout(300);
  await ev(`(()=>{ const c = document.querySelector('[data-teamperm-entry="entry_order_stage"]'); c.checked = true; const v = document.querySelector('[data-teamperm-view="orders"]'); v.checked = false; document.getElementById('reviewPermsBtn').click(); })()`); await pg.waitForTimeout(300);
  const pc = await ev(`document.querySelector('#modalOverlay .modal').innerText`);
  ok('permissions: confirm window lists the choice and warns "Orders is not ticked"', /Are you sure/.test(pc) && /Move orders forward is ticked but Orders is not/.test(pc), pc.slice(-500));
  await ev(`document.getElementById('applyPermsBtn').click()`); await pg.waitForTimeout(500);
  const rp = await ev(`(__db.get('rolePermissions') && __db.get('rolePermissions').get('packaging')) || (__db.get('settings') && null)`);
  ok('permissions: saved for the packaging team only', !!(await ev(`S.rolePermissions.packaging && S.rolePermissions.packaging.entry_order_stage === true && S.rolePermissions.packaging.orders === false`)), rp);
  // ---- expense balance audit + repair
  await ev(`openBalanceAuditModal()`); await pg.waitForTimeout(400);
  await ev(`document.querySelector('[data-ba-check="m1"]').click()`); await pg.waitForTimeout(900);
  const ba = await ev(`document.getElementById('balAuditBody').innerText`);
  ok('balance audit: stored ₹40,000 but entries say ₹44,200', /44,200/.test(ba) && /40,000/.test(ba), ba);
  await ev(`document.querySelector('[data-ba-fix="m1"]').click()`); await pg.waitForTimeout(900);
  ok('repair: balance set to ₹44,200 on the server, entries untouched', (await ev(`__db.get('expenseBalances').get('m1').balance`)) === 44200 && (await ev(`__db.get('expenses').size`)) === 3, await ev(`__db.get('expenseBalances').get('m1')`));
  await ev(`closeModal(true)`);
  // ---- opening balance
  await ev(`openOpeningBalanceModal('m1')`); await pg.waitForTimeout(300);
  await pg.fill('#obTarget', '50000'); await pg.waitForTimeout(200);
  ok('opening balance: preview says it will ADD ₹5,800', /5,800/.test(await ev(`document.getElementById('obDeltaPreview').innerText`)) && /ADD/.test(await ev(`document.getElementById('obDeltaPreview').innerText`)), await ev(`document.getElementById('obDeltaPreview').innerText`));
  await ev(`document.querySelector('#openingBalForm button[type=submit]').click()`); await pg.waitForTimeout(900);
  const ob = await ev(`[...__db.get('expenses').values()].find(x=>x.type==='opening_balance' && x.targetBalance===50000)`);
  ok('opening balance saved: +₹5,800, month key 2026-12, balance ₹50,000', ob && ob.amount === 5800 && ob.periodKey === '2026-12' && (await ev(`__db.get('expenseBalances').get('m1').balance`)) === 50000, [ob, await ev(`__db.get('expenseBalances').get('m1')`)]);
  // ---- expenses screen
  await ev(`(()=>{ S.view='expenses'; S.expenseAdminSel='m1'; render(); })()`); await pg.waitForTimeout(600);
  const exs = await ev(`document.getElementById('root').innerText`);
  ok('expenses screen: diesel ₹1,200 and the settlement shown', /Diesel/.test(exs) && /1,200/.test(exs) && /2,000/.test(exs), exs.slice(0, 500));
  // ---- salary booking
  ok('salary paid record: book it', (await ev(`toggleSalaryBooked('run', 'p1__2026-12-19')`)) === true);
  await pg.waitForTimeout(400);
  ok('… saved booked on the server', (await ev(`__db.get('payrollRuns').get('p1__2026-12-19').booked`)) === true);
  ok('… booking it again by "Book all" does nothing', (await ev(`toggleSalaryBooked('run', 'p1__2026-12-19', true)`)) === false);
  // ---- domino date
  await ev(`openChangeEntryDateModal('dominoPrints', 'dm1')`); await pg.waitForTimeout(300);
  await pg.fill('#entryDateInput', '2026-12-19'); await ev(`document.getElementById('saveEntryDateBtn').click()`); await pg.waitForTimeout(600);
  ok('domino: admin moves the date to 19/12, time of day kept', (await ev(`(()=>{ const d = new Date(__db.get('dominoPrints').get('dm1').at); return localDateKey(d.getTime()) + ' ' + d.getHours(); })()`)) === '2026-12-19 11');
  ok('domino: own entry undo only the same day', await ev(`canUndoOwnDomino({ byUsername:'a1', at:Date.now()-3600e3 }) && !canUndoOwnDomino({ byUsername:'a1', at:Date.now()-2*864e5 }) && !canUndoOwnDomino({ byUsername:'p1', at:Date.now() })`));
  // ---- retail entry edit (4 → 6 pc)
  await ev(`editRetailEntry('rs1')`); await pg.waitForTimeout(400);
  await ev(`(()=>{ retailDraft[0].qty = 6; document.getElementById('submitRetailBtn').click(); })()`); await pg.waitForTimeout(800);
  ok('retail edit 4 → 6 pc: 2 more out of Ready (20 → 18), entry saved', (await ev(`__db.get('stock').get('current').readyStock['${K}']`)) === 18 && (await ev(`__db.get('retailSales').get('rs1').items[0].qty`)) === 6, [await ev(`__db.get('stock').get('current').readyStock`), await ev(`__alerts`)]);
  // ---- task confirm
  await ev(`ackTask('t1', 'filling')`); await pg.waitForTimeout(500);
  ok('task confirmed: filling done saved on the order', (await ev(`__db.get('orders').get('t1').fillingStatus`)) === 'done');
  // ---- double accept on two devices: this device lost
  await ev(`verifyAcceptClaimOrRollback('t2')`); await pg.waitForTimeout(800);
  ok('order accepted on another device first: this device gives its 6 pc back (18 → 24)', (await ev(`__db.get('stock').get('current').readyStock['${K}']`)) === 24 && (await ev(`S.readyStock['${K}']`)) === 24);
  await ev(`(()=>{ const d = __db.get('orders').get('t1'); d.acceptClaimedBy = null; })()`);
  await ev(`verifyAcceptClaimOrRollback('t1')`); await pg.waitForTimeout(600);
  ok('order nobody else claimed: this device keeps it, stock unchanged', (await ev(`__db.get('orders').get('t1').acceptClaimedBy`)) === 'a1' && (await ev(`__db.get('stock').get('current').readyStock['${K}']`)) === 24);
  // ---- reset all data
  await ev(`(()=>{ S.currentUser.password = 'Admin@123'; delete S.currentUser.passwordHash; delete S.currentUser.passwordSalt; window.__fnCalls = []; window.__fnHandlers = { resetAllDataExceptUsers: ()=>{ __fnCalls.push('reset'); return { ok:true }; } }; })()`);
  await ev(`resetAllDataExceptUsers()`); await pg.waitForTimeout(300);
  await pg.fill('#appAlertOverlay input', 'wrong'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(500);
  ok('reset: wrong password refused, nothing erased', /Incorrect password/.test(await ev(`__alerts.join('|')`)) && (await ev(`__fnCalls.length`)) === 0 && (await ev(`S.orders.length`)) > 0);
  await ev(`resetAllDataExceptUsers()`); await pg.waitForTimeout(300);
  await pg.fill('#appAlertOverlay input', 'Admin@123'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(900);
  ok('reset: right password + confirm → server reset called, screen emptied', (await ev(`__fnCalls.length`)) === 1 && (await ev(`S.orders.length`)) === 0 && (await ev(`S.users.length`)) > 0);
  // ---- photo resize
  const img = await ev(`(async()=>{ const c = document.createElement('canvas'); c.width = 900; c.height = 600; const g = c.getContext('2d'); for(let i=0;i<4000;i++){ g.fillStyle = 'hsl(' + (i*37 % 360) + ',80%,50%)'; g.fillRect((i*53)%900, (i*29)%600, 14, 14); }
    const blob = await new Promise(r=>c.toBlob(r, 'image/png')); const f = new File([blob], 'p.png', { type:'image/png' });
    const d = await resizeImageFileSafe(f); const im = new Image(); await new Promise(r=>{ im.onload = r; im.src = d; }); return { len:d.length, jpg:d.indexOf('data:image/jpeg') === 0, w:im.width, h:im.height, src:f.size }; })()`);
  ok('profile photo: big picture shrunk to a small JPEG (≤128 px)', img.jpg && img.w <= 128 && img.h <= 128 && img.len < img.src, img);
  // ---- month PDF
  await addLibs(pg);
  await ev(`exportMonthPdf(2026, 11)`); await pg.waitForTimeout(1500);
  const mp = await ev(`__pdfs`);
  ok('month report PDF (December 2026) made', mp.length === 1 && /[.]pdf$/.test(mp[0].name) && mp[0].pages >= 1, mp);
  // ---- small checks
  ok('learned speeds: a new item = save now, same items = wait', await ev(`ppLearnedHasNew({ fill:{ i:{ a:1 } } }, { fill:{ i:{ a:2, b:3 } } }) && !ppLearnedHasNew({ fill:{ i:{ a:1 } } }, { fill:{ i:{ a:5 } } })`));
  ok('merge refusal text for a booked / dispatched order', /undo the booking/.test(await ev(`mergeBlockText('booked')`)) && /dispatched/.test(await ev(`mergeBlockText('dispatched')`)));
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT audit10test: ${pass} passed, ${fail} failed`);
  await o.b.close(); process.exit(fail ? 1 : 0);
})();
