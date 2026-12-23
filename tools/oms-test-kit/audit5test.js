// Function audit, batch 3: goods return (+ undo), stock count (apply + undo), order note (save / delete),
// attendance mark by admin, chat-style order text, carton add / remove. Stock checked on server + device + ledger.
// node audit5test.js FILE
const { openOms } = require('./harness.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
const K='Olife__1L', K2='Castor Oil__100ml';
(async()=>{
  const o = await openOms(process.argv[2]); const ev = o.ev, pg = o.page;
  await ev(`(()=>{
    __seed('stock','current',{ readyStock:{ '${K}':20, '${K2}':10 }, filledStock:{ '${K}':8 }, rawMaterial:{ 'Olive Oil':50000 }, lowStock:{raw:{},filled:{},ready:{}}, watchStock:{raw:{},filled:{},ready:{}} });
    __seed('orders','r1',{ id:'r1', orderNumber:'R1', customerId:'c1', customerName:'Sharma Traders', status:'ready', stockDeducted:true, createdAt:Date.now()-3600e3, items:[{ key:'${K}', name:'Olife', size:'1L', qty:6 }] });
  })()`);
  await o.login('a1'); await pg.waitForTimeout(1200);
  await ev(`window.__alerts = []; window.showAlert = m=>{ __alerts.push(String(m)); }; window.showConfirm = function(m, yes){ yes(); }; history.back = ()=>{}; history.go = ()=>{};`);
  const st = ()=>ev(`(()=>{ const s = __db.get('stock').get('current'); return { r:s.readyStock['${K}'], r2:s.readyStock['${K2}'], f:s.filledStock['${K}'], raw:s.rawMaterial['Olive Oil'], dr:S.readyStock['${K}'], dr2:S.readyStock['${K2}'], df:S.filledStock['${K}'], draw:S.rawMaterial['Olive Oil'] }; })()`);
  const agree = s=>s.r===s.dr && s.r2===s.dr2 && s.f===s.df && s.raw===s.draw;
  // goods return: 5 good + 2 damaged Olife, 3 good Castor
  await ev(`saveGoodsReturn({ id:'gr1', orderId:'r1', customerName:'Sharma Traders', reason:'Damaged in transit', at:Date.now(), byUsername:'a1', byName:'Adeel Khan', creditValue:2500,
    items:[{ key:'${K}', itemLabel:'Olife 1L', good:5, damaged:2 }, { key:'${K2}', itemLabel:'Castor Oil 100ml', good:3, damaged:0 }] })`); await pg.waitForTimeout(700);
  let s = await st();
  ok('goods return: only GOOD pieces back in Ready (Olife +5, Castor +3)', s.r === 25 && s.r2 === 13 && agree(s), s);
  ok('… return saved', await ev(`__db.get('goodsReturns') && __db.get('goodsReturns').has('gr1')`));
  await ev(`undoGoodsReturn('gr1')`); await pg.waitForTimeout(700);
  s = await st();
  ok('undo return: pieces taken back out, return gone', s.r === 20 && s.r2 === 10 && agree(s) && !(await ev(`__db.get('goodsReturns').has('gr1')`)), s);
  // undo refused when the pieces are gone
  await ev(`saveGoodsReturn({ id:'gr2', customerName:'Gupta Stores', at:Date.now(), byUsername:'a1', byName:'Adeel Khan', creditValue:900, items:[{ key:'${K2}', itemLabel:'Castor Oil 100ml', good:4, damaged:0 }] })`); await pg.waitForTimeout(500);
  await ev(`(()=>{ S.readyStock['${K2}'] = 2; safeSet('app:readyStock', S.readyStock); })()`); await pg.waitForTimeout(500);
  await ev(`window.__alerts = []`);
  const u2 = await ev(`undoGoodsReturn('gr2')`); await pg.waitForTimeout(400);
  ok('undo refused when the returned pieces are no longer in stock (nothing moves)', u2 === false && (await st()).r2 === 2 && (await ev(`__alerts`)).length === 1, await ev(`__alerts`));
  // stock count: filled Olife system 8, counted 11 (+3); raw olive system 50 L counted 47.5 L (-2.5 L)
  await ev(`(()=>{ const rec = { id:'sc1', pool:'filled', status:'applied', at:Date.now(), countedByName:'Adeel Khan', lines:[{ key:'${K}', label:'Olife 1L', system:8, counted:11, mrp:450 }] };
    S.stockCounts = (S.stockCounts || []).concat([rec]); savePartitionForItem('stockCounts', rec); applyCountToStock(rec, 1);
    const r2 = { id:'sc2', pool:'raw', status:'applied', at:Date.now(), countedByName:'Adeel Khan', lines:[{ key:'Olive Oil', label:'Olive Oil', system:50, counted:47.5, mrp:0 }] };
    S.stockCounts = S.stockCounts.concat([r2]); savePartitionForItem('stockCounts', r2); applyCountToStock(r2, 1); })()`); await pg.waitForTimeout(700);
  s = await st();
  ok('stock count: Filled 8 → 11, oil 50 → 47.5 L', s.f === 11 && s.raw === 47500 && agree(s), s);
  await ev(`undoStockCount('sc1')`); await pg.waitForTimeout(500); await ev(`undoStockCount('sc2')`); await pg.waitForTimeout(700);
  s = await st();
  ok('undo counts: back to 8 and 50 L, counts gone', s.f === 8 && s.raw === 50000 && agree(s) && !(await ev(`__db.get('stockCounts').has('sc1')`)), s);
  // ledger
  const gaps = await ev(`(()=>{ const out = []; [['${K}','ready'],['${K2}','ready'],['${K}','filled'],['Olive Oil','raw']].forEach(([k, pool])=>{
      const rows = S.stockMovementLog.filter(m=>m.key===k && (m.pool || 'ready')===pool).sort((a,b)=>a.at-b.at);
      for(let i=1;i<rows.length;i++){ if(rows[i-1].totalAfter==null || rows[i].totalAfter==null) continue; const g = rows[i].totalAfter - (rows[i-1].totalAfter + rows[i].delta); if(Math.abs(g) > 0.001) out.push({ k, pool, g, note:rows[i].note }); } }); return out; })()`);
  ok('stock ledger adds up', !gaps.length, gaps);
  // order note
  await ev(`fsSaveOrderNote('r1', 'Blue cartons only')`); await pg.waitForTimeout(500);
  ok('order note saved and shown', (await ev(`orderNoteText('r1')`)) === 'Blue cartons only' && await ev(`!!__db.get('orderNotes') && !!__db.get('orderNotes').get('r1')`), await ev(`orderNoteText('r1')`));
  await ev(`fsDeleteOrderNote('r1')`); await pg.waitForTimeout(500);
  ok('order note deleted', !(await ev(`orderNoteText('r1')`)) && !(await ev(`__db.get('orderNotes').has('r1')`)));
  // attendance by admin
  const today = await ev(`localDateKey(Date.now())`);
  const ar = await ev(`markAttendanceForUser('f1', '${today}', 'absent')`); await pg.waitForTimeout(600);
  ok('admin marks Imran absent today', !ar && (await ev(`attendanceStatusFor('f1','${today}').status`)) === 'absent', [ar, await ev(`attendanceStatusFor('f1','${today}').status`)]);
  await ev(`markAttendanceForUser('f1', '${today}', 'halfday')`); await pg.waitForTimeout(600);
  ok('… then half day', (await ev(`attendanceStatusFor('f1','${today}').status`)) === 'halfday');
  // chat-style order text
  const p = await ev(`parseOrderText('Sharma Traders - Olife 1L x12, Castor Oil 100ml 2pc')`);
  ok('order from text: party + items read', p.customerName === 'Sharma Traders' && p.items.some(i=>i.key===K && i.qty===12) && p.items.some(i=>i.key===K2 && i.qty===2), p);
  // cartons
  const add = await ev(`addCartonToOrder('MAP000101', 'r1', '${K}', 'carton')`); await pg.waitForTimeout(600);
  ok('carton scanned onto the order', add && !add.error && await ev(`!!__db.get('cartons') && !!__db.get('cartons').get('MAP000101')`), [add, await ev(`__db.get('cartons') ? [...__db.get('cartons').keys()] : null`)]);
  await ev(`removeCartonFromOrder('MAP000101', 'r1')`); await pg.waitForTimeout(800);
  const cdoc = await ev(`(()=>{ const c = __db.get('cartons') && __db.get('cartons').get('MAP000101'); return c ? JSON.parse(JSON.stringify(c)) : null; })()`);
  ok('carton removed from the order', !cdoc || !cdoc.orderId, cdoc);
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT audit5test: ${pass} passed, ${fail} failed`);
  await o.b.close(); process.exit(fail ? 1 : 0);
})();
