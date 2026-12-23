// Function audit, batch 1 (orders + stock): new order in OMS, delete (accepted / pending), hold / unhold,
// Mark Ready now + undo, Ready to Dispatch, dispatch + undo, reject, merge. After EVERY step: server ready stock
// = base - every reserved line on the server, the device agrees, and the Stock Log has no "does not add up".
// node audit1test.js FILE
const { openOms } = require('./harness.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
const K1='Olife__1L', K2='Castor Oil__100ml', K3='Almond Oil__50ml';
const SEED = `(()=>{
  __seed('stock','current',{ readyStock:{ '${K1}':40, '${K2}':10, '${K3}':-25 }, filledStock:{}, rawMaterial:{}, lowStock:{raw:{},filled:{},ready:{}}, watchStock:{raw:{},filled:{},ready:{}} });
  const n = Date.now(); const it = (k,q)=>({ key:k, name:k.split('__')[0], size:k.split('__')[1], qty:q });
  const O = (id, st, items, more)=>Object.assign({ id, orderNumber:id.toUpperCase(), customerId:'c1', customerName:'Sharma Traders', customerCity:'Agra', status:st, stockDeducted:st!=='pending', fillingStatus:'pending', packagingStatus:'pending', createdAt:n-7200e3, createdBy:'Adeel', createdByUsername:'a1', items }, more||{});
  [O('a1o','processing',[it('${K1}',10), it('${K2}',4)]), O('a2o','processing',[it('${K1}',6)]), O('pn','pending',[it('${K1}',8)], { customerId:'c2', customerName:'Gupta Stores' }),
   O('m1','processing',[it('${K2}',3)], { customerId:'c3', customerName:'Verma & Sons' }), O('m2','processing',[it('${K2}',2), it('${K1}',1)], { customerId:'c3', customerName:'Verma & Sons', createdAt:n-3600e3 }),
   O('pr','pending',[it('${K2}',5)], { customerId:'c2', customerName:'Gupta Stores' }), O('sh','processing',[it('${K3}',30), it('${K1}',2)], { customerId:'c2', customerName:'Gupta Stores' })].forEach(x=>__seed('orders', x.id, x));
})()`;
(async()=>{
  const o = await openOms(process.argv[2]); const ev = o.ev, pg = o.page;
  await ev(SEED);
  await o.login('a1'); await pg.waitForTimeout(1000);
  await ev(`window.__alerts = []; window.showAlert = m=>{ __alerts.push(String(m)); }; window.showConfirm = function(m, yes){ (window.__confirms = window.__confirms || []).push(String(m)); yes(); }`);
  // base = stock + everything reserved at the start (seeded orders hold their stock already in this story)
  const BASE = { [K1]: 40 + 10 + 6 + 1 + 2, [K2]: 10 + 4 + 3 + 2, [K3]: -25 + 30 };
  const inv = async (label)=>{
    await pg.waitForTimeout(700);
    const r = await ev(`(()=>{ const B = ${JSON.stringify(BASE)}; const want = Object.assign({}, B);
      [...__db.get('orders').values()].forEach(o=>{ if(o.stockDeducted !== true) return; (o.items||[]).forEach(i=>{ if(!i.cancelled && i.key in want) want[i.key] -= Number(i.qty)||0; }); });
      const srv = __db.get('stock').get('current').readyStock;
      const bad = Object.keys(want).filter(k=>(srv[k]||0) !== want[k] || (S.readyStock[k]||0) !== want[k]).map(k=>({ k, want:want[k], server:srv[k], device:S.readyStock[k] }));
      const gaps = []; Object.keys(want).forEach(k=>{ const rows = S.stockMovementLog.filter(m=>m.key===k && (m.pool||'ready')==='ready').sort((a,b)=>a.at-b.at);
        for(let i=1;i<rows.length;i++){ if(rows[i-1].totalAfter==null || rows[i].totalAfter==null) continue; const g = rows[i].totalAfter - (rows[i-1].totalAfter + rows[i].delta); if(Math.abs(g) > 0.001) gaps.push({ k, g, note:rows[i].note }); } });
      return { bad, gaps }; })()`);
    ok(label + ': stock = base − reserved (server + device), ledger adds up', !r.bad.length && !r.gaps.length, r);
  };
  const doc = id=>ev(`JSON.parse(JSON.stringify(__db.get('orders').get('${id}') || null))`);
  await inv('start');
  // 1. new order typed in OMS (accepted at once)
  await ev(`openOrderModal()`); await pg.waitForTimeout(300);
  await ev(`(()=>{ document.getElementById('ordCustomer').value = 'Sharma Traders'; orderDraft.push({ key:'${K1}', name:'Olife', size:'1L', qty:7 }); renderDraftList(); document.getElementById('submitOrderBtn').click(); })()`); await pg.waitForTimeout(1200);
  const nw = await ev(`(()=>{ const o = [...__db.get('orders').values()].find(x=>x.items && x.items[0] && x.items[0].qty === 7 && x.customerName === 'Sharma Traders'); return o ? { id:o.id, st:o.status, sd:o.stockDeducted, num:o.orderNumber } : null; })()`);
  ok('new order in OMS: saved, accepted, stock reserved, has a number', nw && nw.sd === true && ['processing','ready'].includes(nw.st) && !!nw.num, nw);
  await inv('after new order');
  // 2. delete accepted
  await ev(`deleteOrderFlow('a2o')`); await pg.waitForTimeout(900);
  ok('delete accepted order: gone from the server', (await doc('a2o')) === null);
  await inv('after delete (accepted)');
  // 3. delete pending
  await ev(`deleteOrderFlow('pn')`); await pg.waitForTimeout(900);
  ok('delete pending order: gone', (await doc('pn')) === null);
  await inv('after delete (pending)');
  // 4. hold / unhold
  await ev(`holdOrderFlow('a1o')`); await pg.waitForTimeout(900);
  let d = await doc('a1o');
  ok('hold: status hold, stock released', d.status === 'hold' && d.stockDeducted === false, d && [d.status, d.stockDeducted]);
  await inv('after hold');
  await ev(`unholdOrderFlow('a1o')`); await pg.waitForTimeout(900);
  d = await doc('a1o');
  ok('unhold: back to its stage, stock reserved again', d.status !== 'hold' && d.stockDeducted === true, d && [d.status, d.stockDeducted]);
  await inv('after unhold');
  // 5. Mark Ready now (Almond short: 30 wanted, 5 free) + undo
  await ev(`markOrderReadyNow('sh')`); await pg.waitForTimeout(900);
  d = await doc('sh');
  ok('Mark Ready now: short line cancelled, status ready', d.status === 'ready' && d.items.find(i=>i.key===K3).cancelled === true, d && d.items);
  await inv('after Mark Ready now');
  await ev(`undoMarkOrderReady('sh')`); await pg.waitForTimeout(900);
  d = await doc('sh');
  ok('Undo Mark Ready: line back, status processing', d.status === 'processing' && !d.items.find(i=>i.key===K3).cancelled, d && [d.status, d.items]);
  await inv('after undo Mark Ready');
  // 6. Ready to dispatch -> dispatch -> undo dispatch (stock never moves)
  await ev(`(()=>{ const o = S.orders.find(x=>x.id==='a1o'); o.status = 'ready'; fsSaveOrderStatusFields(o); })()`); await pg.waitForTimeout(500);
  await ev(`markOrderPacked('a1o', null, true)`); await pg.waitForTimeout(900);
  await ev(`(()=>{ const b = document.querySelector('#pbSave, [data-pb-save], .modal .btn-primary'); if(b && document.querySelector('[data-pb-bm]')) b.click(); })()`); await pg.waitForTimeout(900);
  d = await doc('a1o');
  ok('Ready to dispatch: status packed', d.status === 'packed', d && d.status);
  await inv('after Ready to dispatch');
  await ev(`openDispatchModal('a1o')`); await pg.waitForTimeout(500);
  await ev(`(()=>{ document.getElementById('dispatchTransport').value = 'VRL'; document.getElementById('dispatchCases').value = '3'; document.getElementById('dispatchSubmitBtn').click(); })()`); await pg.waitForTimeout(1500);
  d = await doc('a1o');
  ok('dispatch: processed, transport + cases saved', d.status === 'processed' && d.transportName === 'VRL' && Number(d.totalCases) === 3, d && [d.status, d.transportName, d.totalCases]);
  await inv('after dispatch');
  await ev(`undoDispatch('a1o')`); await pg.waitForTimeout(900);
  d = await doc('a1o');
  ok('undo dispatch: back to packed, dispatch fields cleared', d.status === 'packed' && !d.transportName && !d.dispatchedAt, d && [d.status, d.transportName, d.dispatchedAt]);
  await inv('after undo dispatch');
  // 7. reject (only a New order can be rejected; an accepted one is put on hold or deleted)
  await ev(`setOrderStatus('sh','rejected')`); await pg.waitForTimeout(500);
  ok('reject on an accepted order does nothing (by design)', (await doc('sh')).status === 'processing');
  await ev(`setOrderStatus('pr','rejected')`); await pg.waitForTimeout(900);
  d = await doc('pr');
  ok('reject New order: rejected, no stock moved', d.status === 'rejected' && d.stockDeducted === false, d && [d.status, d.stockDeducted]);
  await inv('after reject');
  await ev(`setOrderStatus('pr','processing')`); await pg.waitForTimeout(500);
  ok('a rejected order cannot be accepted again by a stale button', (await doc('pr')).status === 'rejected');
  // 8. merge two orders of one party
  const r = await ev(`mergeOrders(['m1','m2'])`); await pg.waitForTimeout(900);
  const m1 = await doc('m1'), m2 = await doc('m2');
  const left = m1 || m2, gone = m1 ? m2 : m1;
  ok('merge: one order left with both lines (Castor 5 + Olife 1), the other gone', r && r.ok !== false && left && !gone && JSON.stringify(left.items.map(i=>[i.key, i.qty]).sort()) === JSON.stringify([[K2,5],[K1,1]].sort()), { r, m1, m2 });
  await inv('after merge');
  ok('no unexpected alerts', !(await ev(`__alerts`)).length, await ev(`__alerts`));
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT audit1test: ${pass} passed, ${fail} failed`);
  await o.b.close(); process.exit(fail ? 1 : 0);
})();
