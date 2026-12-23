// Function audit, batch 6: login check (plain → hashed upgrade), self attendance (once a day, Sunday closed),
// personal message read receipt, carton scan lookup, document verification states, expense balance audit,
// new party name from text. node audit8test.js FILE
const { openOms } = require('./harness.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
(async()=>{
  const o = await openOms(process.argv[2]); const ev = o.ev, pg = o.page;
  await ev(`__seed('orders','r1',{ id:'r1', orderNumber:'R1', customerId:'c1', customerName:'Sharma Traders', status:'ready', stockDeducted:true, createdAt:Date.now()-3600e3, items:[{ key:'Olife__1L', name:'Olife', size:'1L', qty:6 }] })`);
  await o.login('a1'); await pg.waitForTimeout(1200);
  await ev(`window.__alerts = []; window.showAlert = m=>{ __alerts.push(String(m)); }; window.showConfirm = function(m, yes){ yes(); }; history.back = ()=>{}; history.go = ()=>{}; window.__tt = []; const _st = showToast; window.showToast = function(m){ __tt.push(String(m)); };`);
  // login
  const lg = await ev(`(async()=>{ const u = S.users.find(x=>x.username==='s1'); u.password = 'Old@pass1'; delete u.passwordHash; delete u.passwordSalt;
    const bad = await findMatchingUser('s1', 'old@pass1'); const good = await findMatchingUser('  S1 ', 'Old@pass1');
    return { bad, good: !!good, hashed: !!u.passwordHash && !u.password, again: !!(await findMatchingUser('s1', 'Old@pass1')), none: await findMatchingUser('nobody', 'x') }; })()`);
  ok('login: wrong password refused, right one (any case / spaces in the ID) works', lg.bad === null && lg.good && lg.none === null, lg);
  ok('login: old plain password turned into a hash on first login, still works', lg.hashed && lg.again, lg);
  // carton scan
  await ev(`addCartonToOrder('MAP000201', 'r1', 'Olife__1L', 'carton')`); await pg.waitForTimeout(600);
  const lc = await ev(`lookupCarton('MAP000201').then(r=>({ found:r.found, order:(r.order || r.o || {}).id || r.orderId || (r.carton || {}).orderId || null, keys:Object.keys(r) }))`);
  ok('carton scan: the code finds its order', lc.found === true && lc.order === 'r1', lc);
  ok('carton scan: unknown code = not found', (await ev(`lookupCarton('MAP999999').then(r=>r.found)`)) === false);
  // verification states
  const vs = await ev(`[vtState({ status:'revoked' }), vtState({ status:'replaced' }), vtState({ valid_from:'2027-01-05' }), vtState({ valid_until:'2026-12-01' }), vtState({ valid_from:'2026-12-01', valid_until:'2027-03-31' })]`);
  ok('document states: revoked / replaced / not yet / expired / active', JSON.stringify(vs) === JSON.stringify(['revoked','replaced','not_yet','expired','active']), vs);
  // expense audit
  const ea = await ev(`(()=>{ const n = Date.now(); return [
    expenseAuditOf([{ type:'expense', amount:500, at:n-5e6 }]),
    expenseAuditOf([{ type:'expense', amount:999, at:n-9e6 }, { type:'opening_balance', amount:15000, targetBalance:45000, at:n-8e6 }, { type:'expense', amount:1200, at:n-7e6 }, { type:'settlement', amount:2000, at:n-6e6 }]) ]; })()`);
  ok('expense audit: no checkpoint = not trusted', ea[0].trustworthy === false && ea[0].reason === 'no_checkpoint', ea[0]);
  ok('expense audit: checkpoint ₹45,000 + ₹1,200 − ₹2,000 = ₹44,200 (older entry left out)', ea[1].trustworthy && ea[1].total === 44200 && ea[1].counted === 2, ea[1]);
  ok('balances agree within a paisa', await ev(`balancesAgree(100, 100.001) && !balancesAgree(100, 101)`));
  // party name from text
  ok('new party name from "Name - items"', (await ev(`guessNewPartyName('Raju Kirana Store - Olife 1L x5')`)) === 'Raju Kirana Store' && (await ev(`guessNewPartyName('olife 1l x5')`)) === null);
  // personal message + read receipt
  await ev(`sendPersonalMessage('f1', 'Kal 8 baje aana')`); await pg.waitForTimeout(600);
  const mid = await ev(`[...__db.get('chatMessages').values()].find(m=>m.text==='Kal 8 baje aana').id`);
  await ev(`(()=>{ S.currentUser = Object.assign({}, S.users.find(u=>u.username==='f1')); })()`); await pg.waitForTimeout(300);
  ok('Imran sees the message unread', await ev(`!!S.chatMessages.find(m=>m.id==='${mid}' && !m.read)`));
  await ev(`(()=>{ S.chatView = 'personal'; S.chatActiveThread = null; openMessagesModal(); })()`); await pg.waitForTimeout(400);
  const th = await ev(`(()=>{ const el = document.querySelector('[data-open-thread="a1"]'); if(el) el.click(); return !!el; })()`); await pg.waitForTimeout(700);
  ok('opening the chat shows the message and marks it read on the server', th && /Kal 8 baje aana/.test(await ev(`(document.querySelector('#modalOverlay .modal') || {}).innerText || ''`)) && (await ev(`!!__db.get('chatMessages').get('${mid}').read`)), [th, await ev(`__db.get('chatMessages').get('${mid}')`)]);
  await ev(`closeModal(true)`);
  // self attendance (Imran, Monday 21/12)
  const today = await ev(`localDateKey(Date.now())`);
  await ev(`recordPresent(null, null, '', null)`); await pg.waitForTimeout(700);
  ok('self attendance: Imran marked present today', (await ev(`attendanceStatusFor('f1','${today}').status`)) === 'present', [await ev(`attendanceStatusFor('f1','${today}')`), await ev(`__tt`)]);
  const n0 = await ev(`[...__db.get('attendance').values()].filter(a=>a.username==='f1').length`);
  await ev(`recordPresent(null, null, '', null)`); await pg.waitForTimeout(500);
  ok('second tap: no second attendance', (await ev(`[...__db.get('attendance').values()].filter(a=>a.username==='f1').length`)) === n0 && await ev(`attendanceLockedFor('f1','${today}')`));
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT audit8test: ${pass} passed, ${fail} failed`);
  await o.b.close(); process.exit(fail ? 1 : 0);
})();
