// Round 189: an order edit's stock change commits with the order in one guarded transaction (net per item),
// a ready-stock save moves the baseline when it sends (a change never goes twice), Stock Log shows the minus sign.
// node r189test.js FILE [SHOT.png]
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
const SEED = `(()=>{
  __seed('stock','current',{ readyStock:{ 'Olife__1L':-146, 'Olife__500ml':50, 'Castor Oil__100ml':20 }, filledStock:{}, rawMaterial:{}, lowStock:{raw:{},filled:{},ready:{}}, watchStock:{raw:{},filled:{},ready:{}} });
  const n = Date.now(); const it = (k,q,more)=>Object.assign({ key:k, name:k.split('__')[0], size:k.split('__')[1], qty:q }, more||{});
  const O = (id, st, items, more)=>Object.assign({ id, orderNumber:id.toUpperCase(), customerId:'c1', customerName:'Sharma Traders', customerCity:'Agra', status:st, stockDeducted:true, fillingStatus:'pending', packagingStatus:'pending', createdAt:n-7200e3, createdBy:'Adeel', createdByUsername:'a1', items }, more||{});
  [O('e1','processing',[it('Olife__1L',10)]), O('e2','ready',[it('Olife__1L',20), it('Castor Oil__100ml',6)]), O('e3','processing',[it('Olife__1L',5), it('Olife__500ml',8,{cancelled:true, autoCancelledByReady:true})]),
   O('e4','processing',[it('Olife__1L',7)], { booked:true }), O('e5','processing',[it('Olife__1L',3)]), O('e6','processing',[it('Olife__1L',4)]), O('e7','processing',[it('Olife__1L',2)]),
   O('pn','pending',[it('Olife__1L',9)], { stockDeducted:false }), O('p1','pending',[it('Olife__1L',48)], { stockDeducted:false, customerId:'c2', customerName:'Gupta Stores' })].forEach(x=>__seed('orders', x.id, x));
})()`;
(async()=>{
  const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev = o.ev, pg = o.page;
  await ev(SEED);
  await o.login('a1'); await pg.waitForTimeout(900);
  await ev(`window.__alerts = []; window.showAlert = m=>{ __alerts.push(String(m)); }`);
  ok('build is preview214 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 214 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview214 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview214'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  const srv = k=>ev(`(__db.get('stock').get('current').readyStock||{})['${k}']`);
  const loc = k=>ev(`S.readyStock['${k}']`);
  const odoc = id=>ev(`JSON.parse(JSON.stringify(__db.get('orders').get('${id}') || null))`);
  const logN = ()=>ev(`S.stockMovementLog.length`);
  const lastLogs = n=>ev(`S.stockMovementLog.slice(-${n}).map(m=>[m.key, m.delta, m.totalAfter, m.note])`);
  async function edit(id, fn, wait){
    await ev(`openOrderModal(S.orders.find(x=>x.id==='${id}'))`); await pg.waitForTimeout(300);
    await ev(`(${fn})()`);
    await ev(`document.getElementById('submitOrderBtn').click()`); await pg.waitForTimeout(wait || 700);
  }
  // 1. the owner's case: stock snapshot late, then another ready-stock save, then an accept
  await ev(`fsDetachAllListeners(true)`); await pg.waitForTimeout(200);
  let L0 = await logN();
  await edit('e1', `()=>{ orderDraft[0].qty = 24; }`);
  ok('edit 10 → 24: server -14 once (-160)', await srv('Olife__1L') === -160, await srv('Olife__1L'));
  await ev(`(()=>{ S.readyStock['Olife__500ml'] += 5; safeSet('app:readyStock', S.readyStock); })()`); await pg.waitForTimeout(300);
  ok('another ready-stock save before the snapshot: the edit is NOT sent again', await srv('Olife__1L') === -160 && await srv('Olife__500ml') === 55, [await srv('Olife__1L'), await srv('Olife__500ml')]);
  await ev(`(()=>{ S.readyStock['Olife__500ml'] += 3; safeSet('app:readyStock', S.readyStock); })()`); await pg.waitForTimeout(300);
  ok('two saves in a row without a snapshot: each change once (+5 then +3 = 58)', await srv('Olife__500ml') === 58, await srv('Olife__500ml'));
  await ev(`attachFirestoreListeners({ relisten:true })`); await pg.waitForTimeout(900);
  await ev(`setOrderStatus('p1','processing')`); await pg.waitForTimeout(900);
  ok('accept 48 after it: -208 (was -222 before the fix)', await srv('Olife__1L') === -208, await srv('Olife__1L'));
  ok('this device agrees with the server', await loc('Olife__1L') === -208);
  await ev(`renderStockLogModal('Olife__1L','Olife 1L','ready')`); await pg.waitForTimeout(300);
  const rows = await ev(`[...document.querySelectorAll('.modal tbody tr')].map(r=>r.innerText.replace(/\\s+/g,' '))`);
  ok('Stock Log: no "does not add up" warning', await ev(`!/does not add up/.test(document.querySelector('.modal').innerText)`), rows);
  ok('Stock Log: Total after shows the minus sign (−208, −160)', /−208 pc/.test(rows[0] || '') && /−160 pc/.test(rows[1] || ''), rows);
  if(SHOT) await pg.locator('.modal').screenshot({ path: SHOT });
  await ev(`closeModal()`); await pg.waitForTimeout(200);
  // 2. one write for stock + order (a transaction): the order on the server has the new qty
  ok('order on the server: 24 pc', (await odoc('e1')).items[0].qty === 24);
  ok('one log row for the edit, net -14, total -160', (await ev(`S.stockMovementLog.filter(m=>/Order edited/.test(m.note)).map(m=>[m.delta, m.totalAfter])`)).join('|') === '-14,-160', await ev(`S.stockMovementLog.filter(m=>/Order edited/.test(m.note)).map(m=>[m.delta, m.totalAfter])`));
  // 3. the usual edits still move the right amount
  let s0 = await srv('Olife__1L'), c0 = await srv('Castor Oil__100ml');
  await edit('e2', `()=>{ orderDraft[0].qty = 15; orderDraft.splice(1, 1); }`);
  ok('ready order: 20 → 15 and Castor removed: Olife +5, Castor +6', await srv('Olife__1L') === s0 + 5 && await srv('Castor Oil__100ml') === c0 + 6, [await srv('Olife__1L'), await srv('Castor Oil__100ml')]);
  const e2rows = await ev(`S.stockMovementLog.filter(m=>/qty 20 → 15|item removed/.test(m.note)).map(m=>[m.key, m.delta, m.totalAfter]).sort()`);
  ok('… two log rows (one per changed item), totals = server', JSON.stringify(e2rows) === JSON.stringify([['Castor Oil__100ml', 6, c0 + 6], ['Olife__1L', 5, s0 + 5]]), e2rows);
  ok('… still In packing (status kept)', (await odoc('e2')).status === 'ready');
  s0 = await srv('Olife__1L'); let p0 = await srv('Olife__500ml');
  await edit('e3', `()=>{ orderDraft[0].qty = 19; }`);
  ok('cancelled line left alone: Olife -14, 500ml unchanged', await srv('Olife__1L') === s0 - 14 && await srv('Olife__500ml') === p0, [await srv('Olife__1L'), await srv('Olife__500ml')]);
  ok('… cancelled line still cancelled on the server', (await odoc('e3')).items[1].cancelled === true);
  s0 = await srv('Olife__1L');
  await edit('e4', `()=>{ orderDraft[0].qty = 21; }`);
  ok('booked order: -14, unbooked, bookWas kept', await srv('Olife__1L') === s0 - 14 && (await odoc('e4')).booked === false && !!(await odoc('e4')).bookWas, await odoc('e4'));
  ok('… the "booking removed" note shows', (await ev(`__alerts`)).some(a=>/booking was removed/.test(a)));
  // 4. customer-only edit: no stock write, no log row
  s0 = await srv('Olife__1L'); L0 = await logN();
  await edit('e5', `()=>{ document.getElementById('ordCustomer').value = 'Gupta Stores'; }`);
  ok('party changed only: stock untouched, no log row, order saved', await srv('Olife__1L') === s0 && await logN() === L0 && (await odoc('e5')).customerName === 'Gupta Stores', [await srv('Olife__1L'), await logN() - L0, (await odoc('e5')).customerName]);
  // 5. pending order: no stock
  s0 = await srv('Olife__1L');
  await edit('pn', `()=>{ orderDraft[0].qty = 30; }`);
  ok('pending order edit: stock untouched, order 30 pc', await srv('Olife__1L') === s0 && (await odoc('pn')).items[0].qty === 30);
  // 6. changed on another device (server copy differs, this device not told yet): refused, nothing moves
  s0 = await srv('Olife__1L'); L0 = await logN();
  await ev(`__db.get('orders').get('e6').items[0].qty = 40`); // the other device's edit, its snapshot not here yet
  await ev(`window.__toasts = []`);
  await edit('e6', `()=>{ orderDraft[0].qty = 18; }`, 900);
  ok('changed elsewhere: refused, server stock unchanged', await srv('Olife__1L') === s0, await srv('Olife__1L'));
  ok('… the other device\'s order kept (40 pc)', (await odoc('e6')).items[0].qty === 40);
  ok('… this device put back (stock + order)', await loc('Olife__1L') === s0 && await ev(`S.orders.find(x=>x.id==='e6').items[0].qty`) !== 18, [await loc('Olife__1L'), await ev(`S.orders.find(x=>x.id==='e6').items[0].qty`)]);
  ok('… no ledger row, a toast says so', await logN() === L0 && (await ev(`__toasts`)).some(x=>/changed on another device/.test(x)), await ev(`__toasts`));
  // 7. deleted on another device (this device not told yet): refused, stock not moved, nothing re-created
  s0 = await srv('Olife__1L'); L0 = await logN();
  await ev(`__db.get('orders').delete('e7')`);
  await edit('e7', `()=>{ orderDraft[0].qty = 12; }`, 900);
  ok('deleted elsewhere: stock unchanged, order not re-created, no log row', await srv('Olife__1L') === s0 && (await odoc('e7')) === null && await logN() === L0, [await srv('Olife__1L'), await odoc('e7'), await logN() - L0]);
  // 8. offline: falls back to the old queued writes, once
  await ev(`(()=>{ S.orders.push(JSON.parse(JSON.stringify(__db.get('orders').get('e5')))); })()`).catch(()=>{});
  s0 = await srv('Olife__1L');
  await ev(`window.__rt = fsDb.runTransaction; fsDb.runTransaction = ()=>Promise.reject(Object.assign(new Error('offline'), { code:'unavailable' }))`);
  await edit('e5', `()=>{ orderDraft[0].qty = 13; }`, 900);
  await ev(`fsDb.runTransaction = window.__rt`);
  ok('offline: stock -10 once, order saved (queued like before)', await srv('Olife__1L') === s0 - 10 && (await odoc('e5')).items[0].qty === 13, [await srv('Olife__1L') - s0, (await odoc('e5')).items[0].qty]);
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT r189test: ${pass} passed, ${fail} failed`);
  await o.b.close(); process.exit(fail ? 1 : 0);
})();
