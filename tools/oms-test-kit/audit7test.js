// Function audit, batch 5: goods return through its window (with the over-limit refusal), Stock sub-tabs and
// Data log drawn + wired, transport rename everywhere, "not a duplicate", salary slip print, customer delete warning.
// node audit7test.js FILE
const { openOms } = require('./harness.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
const K='Olife__1L';
(async()=>{
  const o = await openOms(process.argv[2], { viewport:{ width:1280, height:800 } }); const ev = o.ev, pg = o.page;
  await ev(`(()=>{
    __seed('stock','current',{ readyStock:{ '${K}':20 }, filledStock:{ '${K}':5 }, rawMaterial:{ 'Olive Oil':50000 }, lowStock:{raw:{},filled:{},ready:{}}, watchStock:{raw:{},filled:{},ready:{}} });
    __seed('orders','d1',{ id:'d1', orderNumber:'D1', customerId:'c1', customerName:'Sharma Traders', status:'processed', stockDeducted:true, transportName:'VRL Logistics', createdAt:Date.now()-2*864e5, dispatchedAt:Date.now()-864e5, items:[{ key:'${K}', name:'Olife', size:'1L', qty:6 }] });
    __seed('orders','o2',{ id:'o2', orderNumber:'O2', customerId:'c1', customerName:'Sharma Traders', status:'processing', stockDeducted:true, transportName:'VRL Logistics', createdAt:Date.now()-3600e3, items:[{ key:'${K}', name:'Olife', size:'1L', qty:2 }] });
    __seed('orders','o3',{ id:'o3', orderNumber:'O3', customerId:'c1', customerName:'Sharma Traders', status:'processing', stockDeducted:true, createdAt:Date.now()-3500e3, items:[{ key:'${K}', name:'Olife', size:'1L', qty:2 }] });
    __seed('transports','VRL Logistics',{ name:'VRL Logistics' });
    __seed('payrollRuns','p1__2026-12-19',{ id:'p1__2026-12-19', username:'p1', name:'Bilal Hussain', startKey:'2026-12-13', endKey:'2026-12-19', cycle:'weekly', amount:2250, advanceDeducted:600, netPaid:1650, presentDays:4.5, paidAt:Date.now()-864e5, paidBy:'Adeel Khan' });
  })()`);
  await o.login('a1'); await pg.waitForTimeout(1200);
  await ev(`window.__alerts = []; window.showAlert = m=>{ __alerts.push(String(m)); }; window.showConfirm = function(m, yes){ yes(); }; history.back = ()=>{}; history.go = ()=>{}; window.print = ()=>{ window.__printed = (window.__printed || 0) + 1; };`);
  // goods return through the window
  await ev(`openGoodsReturnModal('d1')`); await pg.waitForTimeout(400);
  await pg.fill('[data-ret-good="0"]', '9'); await pg.click('#returnForm button[type=submit]'); await pg.waitForTimeout(300);
  ok('return window: more than was sent (9 of 6) refused', (await ev(`__alerts.join('|')`)).indexOf('more than was sent') !== -1 && (await ev(`S.readyStock['${K}']`)) === 20, await ev(`__alerts`));
  await pg.fill('[data-ret-good="0"]', '3'); await pg.fill('[data-ret-dmg="0"]', '1'); await pg.click('#returnForm button[type=submit]'); await pg.waitForTimeout(700);
  const ret = await ev(`(()=>{ const r = [...(__db.get('goodsReturns') || new Map()).values()][0]; return r ? { good:r.items[0].good, dmg:r.items[0].damaged, credit:r.creditValue, ord:r.orderId } : null; })()`);
  ok('return window: 3 good + 1 damaged saved, +3 in Ready', ret && ret.good === 3 && ret.dmg === 1 && ret.ord === 'd1' && (await ev(`__db.get('stock').get('current').readyStock['${K}']`)) === 23, ret);
  // stock sub tabs + data log
  for(const sv of ['ready','filled','raw','combined']){
    const e0 = o.errs.length;
    await ev(`(()=>{ S.view='stock'; S.stockView='${sv}'; render(); })()`); await pg.waitForTimeout(400);
    ok('Stock → ' + sv + ' draws', (await ev(`document.getElementById('root').innerText.length`)) > 100 && o.errs.length === e0, o.errs.slice(e0));
  }
  await ev(`(()=>{ S.view='log'; render(); })()`); await pg.waitForTimeout(400);
  ok('Data log draws', (await ev(`document.getElementById('root').innerText.length`)) > 50);
  // transport rename
  await ev(`renameTransportEverywhere('VRL Logistics', 'VRL Logistic Ltd')`); await pg.waitForTimeout(800);
  const tr = await ev(`({ list:S.transports.slice(), o2:__db.get('orders').get('o2').transportName, d1:__db.get('orders').get('d1').transportName, oldDoc:__db.get('transports').has('VRL Logistics') })`);
  ok('transport rename: list + open order changed, old name gone', tr.list.indexOf('VRL Logistic Ltd') !== -1 && tr.list.indexOf('VRL Logistics') === -1 && tr.o2 === 'VRL Logistic Ltd' && !tr.oldDoc, tr);
  // duplicates
  const dk = await ev(`(()=>{ _dupCache = null; const g = duplicateOrderGroups(); return [...g.keys()]; })()`);
  if(dk.length){
    await ev(`markNotDuplicate(${JSON.stringify(dk[0])})`); await pg.waitForTimeout(600);
    ok('"Not a duplicate": both orders marked, no longer flagged', (await ev(`(()=>{ _dupCache = null; const g = duplicateOrderGroups().get(${JSON.stringify(dk[0])}); return !!(g && g.flagged); })()`)) === false && (await ev(`!!__db.get('orders').get('o2').dupOk`)), dk);
  } else ok('two same-party same-items orders are flagged as possible duplicates', false, dk);
  // salary slip
  await ev(`printSalarySlip('p1__2026-12-19')`); await pg.waitForTimeout(500);
  const slip = await ev(`(document.getElementById('printArea') || {}).innerText || ''`);
  ok('salary slip prints with name and net paid', /Bilal Hussain/.test(slip) && /1,650|1650/.test(slip), slip.slice(0, 300));
  await ev(`(()=>{ document.getElementById('printArea').innerHTML=''; S.currentUser = Object.assign({}, S.users.find(u=>u.username==='f1')); })()`);
  await ev(`printSalarySlip('p1__2026-12-19')`); await pg.waitForTimeout(300);
  ok("another staff member cannot print someone else's slip", !((await ev(`(document.getElementById('printArea') || {}).innerText || ''`)).trim()));
  await ev(`S.currentUser = Object.assign({}, S.users.find(u=>u.username==='a1'))`);
  ok('customer delete warns about orders in progress', /2 order/.test(await ev(`customerDeleteWarning('c1')`)), await ev(`customerDeleteWarning('c1')`));
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT audit7test: ${pass} passed, ${fail} failed`);
  await o.b.close(); process.exit(fail ? 1 : 0);
})();
