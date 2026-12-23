// Function audit, batch 1B: Daily Work entry edit / delete (purchase, filling, packing) moves raw / filled / ready
// stock right; retail sale delete credits back; expense add / delete keeps the balance. Server + device + ledger.
// node audit2test.js FILE
const { openOms } = require('./harness.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
const K='Olife__1L', RAW='Olive Oil';
(async()=>{
  const o = await openOms(process.argv[2]); const ev = o.ev, pg = o.page;
  await ev(`(()=>{
    __seed('stock','current',{ readyStock:{ '${K}':50 }, filledStock:{ '${K}':30 }, rawMaterial:{ '${RAW}':100000 }, lowStock:{raw:{},filled:{},ready:{}}, watchStock:{raw:{},filled:{},ready:{}} });
    const n = Date.now() - 600e3, by = { by:'Adeel Khan', byUsername:'a1' };
    [ Object.assign({ id:'pu1', kind:'purchase', cat:'${RAW}', ml:20000, at:n }, by),
      Object.assign({ id:'fi1', kind:'filling', key:'${K}', itemLabel:'Olife 1L', qty:10, mlPer:1000, rawCat:'${RAW}', at:n+1000 }, by),
      Object.assign({ id:'pa1', kind:'packaging', key:'${K}', itemLabel:'Olife 1L', qty:12, at:n+2000 }, by),
      Object.assign({ id:'fi2', kind:'filling', key:'${K}', itemLabel:'Olife 1L', qty:5, mlPer:1000, rawCat:'${RAW}', at:n+3000 }, by) ].forEach(e=>__seed('activityLog', e.id, e));
    __seed('retailSales','rs1', { id:'rs1', type:'sale', items:[{ key:'${K}', itemLabel:'Olife 1L', name:'Olife', size:'1L', qty:4 }], totalAmount:1800, at:n+4000, by:'Adeel Khan', byUsername:'a1' });
  })()`);
  await o.login('a1'); await pg.waitForTimeout(1200);
  await ev(`window.__alerts = []; window.showAlert = m=>{ __alerts.push(String(m)); }; window.showConfirm = function(m, yes){ yes(); }`);
  const pools = ()=>ev(`(()=>{ const s = __db.get('stock').get('current'); return { raw:s.rawMaterial['${RAW}'], filled:s.filledStock['${K}'], ready:s.readyStock['${K}'],
    draw:S.rawMaterial['${RAW}'], dfilled:S.filledStock['${K}'], dready:S.readyStock['${K}'] }; })()`);
  const same = (p, raw, filled, ready)=>p.raw === raw && p.filled === filled && p.ready === ready && p.draw === raw && p.dfilled === filled && p.dready === ready;
  const gaps = ()=>ev(`(()=>{ const out = []; [['${RAW}','raw'],['${K}','filled'],['${K}','ready']].forEach(([k, pool])=>{
      const rows = S.stockMovementLog.filter(m=>m.key===k && (m.pool || (pool==='raw'?'raw':'ready'))===pool).sort((a,b)=>a.at-b.at);
      for(let i=1;i<rows.length;i++){ if(rows[i-1].totalAfter==null || rows[i].totalAfter==null) continue; const g = rows[i].totalAfter - (rows[i-1].totalAfter + rows[i].delta); if(Math.abs(g) > 0.001) out.push({ k, pool, g, note:rows[i].note }); } }); return out; })()`);
  const editEntry = async (id, val)=>{ await ev(`openEditLogModal(S.activityLog.find(x=>x.id==='${id}'), { allowUntilBooked:true })`); await pg.waitForTimeout(300);
    await ev(`(()=>{ document.getElementById('editLogVal').value = '${val}'; const a = document.getElementById('editLogActualL'); if(a) a.value = ''; document.getElementById('editLogSave').click(); })()`); await pg.waitForTimeout(800); };
  let p = await pools();
  ok('start: raw 100 L, filled 30, ready 50', same(p, 100000, 30, 50), p);
  // filling 10 -> 14: raw -4 L, filled +4
  await editEntry('fi1', 14); p = await pools();
  ok('edit filling 10 → 14: oil −4 L, filled +4', same(p, 96000, 34, 50), p);
  // packing 12 -> 8: filled +4, ready -4
  await editEntry('pa1', 8); p = await pools();
  ok('edit packing 12 → 8: filled +4, ready −4', same(p, 96000, 38, 46), p);
  // purchase 20 L -> 25 L
  await editEntry('pu1', 25); p = await pools();
  ok('edit purchase 20 → 25 L: oil +5 L', same(p, 101000, 38, 46), p);
  ok('entries on the server changed', await ev(`(()=>{ const g = id=>__db.get('activityLog').get(id); return g('fi1').qty===14 && g('pa1').qty===8 && g('pu1').ml===25000; })()`));
  // delete filling fi2 (5): raw +5 L, filled -5
  await ev(`deleteDailyEntry('activityLog','fi2')`); await pg.waitForTimeout(800); p = await pools();
  ok('delete filling 5: oil +5 L, filled −5, entry gone', same(p, 106000, 33, 46) && !(await ev(`__db.get('activityLog').has('fi2')`)), p);
  // delete packing pa1 (8): filled +8, ready -8
  await ev(`deleteDailyEntry('activityLog','pa1')`); await pg.waitForTimeout(800); p = await pools();
  ok('delete packing 8: filled +8, ready −8', same(p, 106000, 41, 38), p);
  // a delete that would push filled below 0 is refused: filled 41, delete filling fi1 (14) is fine; make filled small first
  await ev(`(()=>{ S.filledStock['${K}'] = 3; safeSet('app:filledStock', S.filledStock); })()`); await pg.waitForTimeout(500);
  await ev(`window.__alerts = []; deleteDailyEntry('activityLog','fi1')`); await pg.waitForTimeout(800); p = await pools();
  ok('delete filling 14 with only 3 filled left: refused, nothing moved', same(p, 106000, 3, 38) && (await ev(`__alerts`)).length === 1 && await ev(`__db.get('activityLog').has('fi1')`), [p, await ev(`__alerts`)]);
  // retail delete: +4 ready
  await ev(`deleteRetailEntry('rs1')`); await pg.waitForTimeout(800); p = await pools();
  ok('delete retail sale 4: ready +4, entry gone', p.ready === 42 && p.dready === 42 && !(await ev(`__db.get('retailSales').has('rs1')`)), p);
  ok('stock ledger adds up (raw, filled, ready)', !(await gaps()).length, await gaps());
  // expenses: add 500, add 300, settle 200, delete the 300 -> balance 300
  const bal = ()=>ev(`(()=>{ const d = __db.get('expenseBalances') && __db.get('expenseBalances').get('m1'); return d ? d.balance : 0; })()`);
  const b0 = await bal();
  for(const [id, amt, type] of [['x1',500,'expense'],['x2',300,'expense'],['x3',200,'settlement']]){
    await ev(`(()=>{ const e = { id:'${id}', type:'${type}', amount:${amt}, note:'test', byUsername:'m1', by:'Rafiq Ahmed', at:Date.now() }; S.expenses.push(e); commitNewExpense(e); })()`); await pg.waitForTimeout(400);
  }
  ok('expenses: +500 +300 −200 settle = balance +600', (await bal()) === b0 + 600, [b0, await bal()]);
  await ev(`(()=>{ const e = S.expenses.find(x=>x.id==='x2'); S.expenses = S.expenses.filter(x=>x.id!=='x2'); commitExpenseDelete(e); })()`); await pg.waitForTimeout(600);
  ok('delete the 300 expense: balance +300, row gone', (await bal()) === b0 + 300 && !(await ev(`__db.get('expenses').has('x2')`)), await bal());
  await ev(`(()=>{ const e = { id:'x2', type:'expense', amount:300, byUsername:'m1' }; commitExpenseDelete(e); })()`); await pg.waitForTimeout(600);
  ok('deleting it again (another device did it first) does not move the balance twice', (await bal()) === b0 + 300, await bal());
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT audit2test: ${pass} passed, ${fail} failed`);
  await o.b.close(); process.exit(fail ? 1 : 0);
})();
