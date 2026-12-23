// Function audit, batch 2A: salary. Weekly daily-rate salary from attendance (present / half day / absent),
// an advance cut with its cap, Mark paid (the record, net paid), never paid twice, Undo paid gives the advance back.
// node audit3test.js FILE   (OMS_NOW=2026-12-21T12:00:00 TZ=Asia/Kolkata: Monday; last week = 13–19 Dec)
const { openOms } = require('./harness.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
(async()=>{
  const o = await openOms(process.argv[2]); const ev = o.ev, pg = o.page;
  const per = await ev(`payrollWeeklyPeriods(Date.now(), 1)[0]`);
  await ev(`(()=>{
    __seed('payrollSettings','p1', { username:'p1', payCycle:'weekly', payBasis:'daily', payRate:500, paidLeavePerMonth:0 });
    const marks = { 0:'present', 1:'present', 2:'present', 3:'present', 4:'halfday', 5:'absent' };
    const s = new Date('${per.startKey}T12:00:00');
    for(let i=1;i<=6;i++){ const d = new Date(s.getTime() + i*864e5); const dk = localDateKey(d.getTime()); const ty = marks[i-1];
      __seed('attendance', 'p1__' + dk, { id:'p1__' + dk, username:'p1', name:'Bilal Hussain', type:ty, timestamp:d.getTime(), markedAt:d.getTime(), markedByAdmin:true }); }
  })()`);
  await o.login('a1'); await pg.waitForTimeout(1500);
  await ev(`window.__alerts = []; window.showAlert = m=>{ __alerts.push(String(m)); }; window.showConfirm = function(m, yes){ yes(); }`);
  ok('last week = Sun–Sat (' + per.startKey + ' → ' + per.endKey + ')', /-13$/.test(per.startKey) && /-19$/.test(per.endKey), per);
  const line = ()=>ev(`(()=>{ const l = payrollDueLines(Date.now()).find(x=>x.username==='p1' && x.endKey==='${per.endKey}'); return l ? payrollNetLines([l])[0] : null; })()`);
  let L = await line();
  ok('salary: 4 present + 1 half day = 4.5 days × ₹500 = ₹2,250', L && L.presentDays === 4.5 && L.absentDays === 1 && L.amount === 2250, L && { p:L.presentDays, a:L.absentDays, amt:L.amount, wd:L.workingDays });
  // advance 1,000 with a cap of 600 a salary
  await ev(`saveSalaryAdvance({ id:'ad1', username:'p1', name:'Bilal Hussain', amount:1000, maxCut:600, givenOn:'${per.startKey}', at:Date.now() - 9*864e5, by:'Adeel Khan' })`); await pg.waitForTimeout(700);
  L = await line();
  ok('advance ₹1,000 (cap ₹600): this salary cuts ₹600, net ₹1,650', L && L.advanceCut === 600 && L.net === 1650, L && { cut:L.advanceCut, net:L.net });
  const paid = await ev(`markPayrollPaid('p1','${per.endKey}')`); await pg.waitForTimeout(700);
  const rec = await ev(`JSON.parse(JSON.stringify(__db.get('payrollRuns') && __db.get('payrollRuns').get(payrollRunId('p1','${per.endKey}')) || null))`);
  ok('Mark paid: record saved (₹2,250 earned, ₹600 cut, ₹1,650 paid)', paid === true && rec && rec.amount === 2250 && rec.advanceDeducted === 600 && rec.netPaid === 1650, rec);
  ok('paid line leaves the due list', !(await line()));
  ok('advance now ₹400 outstanding', (await ev(`advanceLedgerFor('p1').outstanding`)) === 400, await ev(`advanceLedgerFor('p1')`));
  ok('Mark paid again: refused (never paid twice)', (await ev(`markPayrollPaid('p1','${per.endKey}')`)) === false);
  ok('an advance already cut cannot be changed', (await ev(`advanceIsUntouched(S.salaryAdvances['ad1'])`)) === false);
  await ev(`undoPayrollPaid(payrollRunId('p1','${per.endKey}'))`); await pg.waitForTimeout(700);
  ok('Undo paid: record gone, owed again, advance back to ₹1,000', !(await ev(`__db.get('payrollRuns') && __db.get('payrollRuns').has(payrollRunId('p1','${per.endKey}'))`)) && !!(await line()) && (await ev(`advanceLedgerFor('p1').outstanding`)) === 1000);
  // a non-admin cannot pay
  await ev(`S.currentUser.role = 'manager'`);
  ok('manager cannot mark salary paid', (await ev(`markPayrollPaid('p1','${per.endKey}')`)) === false);
  await ev(`S.currentUser.role = 'admin'`);
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT audit3test: ${pass} passed, ${fail} failed`);
  await o.b.close(); process.exit(fail ? 1 : 0);
})();
