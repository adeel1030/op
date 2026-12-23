// Function audit, batch 4: keyboard shortcuts, document-verification text, monthly salary, temp login names /
// passwords, barcode, problem report, old-record rows, item from text. node audit6test.js FILE
const { openOms } = require('./harness.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
(async()=>{
  const o = await openOms(process.argv[2], { viewport:{ width:1280, height:800 } }); const ev = o.ev, pg = o.page;
  await ev(`(()=>{ ['a1','b2'].forEach((id,i)=>__seed('orders', id, { id, orderNumber:'K'+i, customerId:'c1', customerName:'Sharma Traders', status:'processing', stockDeducted:true, createdAt:Date.now()-(i+1)*3600e3, items:[{ key:'Olife__1L', name:'Olife', size:'1L', qty:2 }] })); })()`);
  await o.login('a1'); await pg.waitForTimeout(1200);
  await ev(`window.__alerts = []; window.showAlert = m=>{ __alerts.push(String(m)); }; window.showConfirm = function(m, yes){ yes(); }; history.back = ()=>{}; history.go = ()=>{};`);
  // keyboard
  await ev(`runShortcutAction('go:orders')`); await pg.waitForTimeout(400);
  ok('shortcut: go to Orders', (await ev(`S.view`)) === 'orders', await ev(`S.view`));
  await ev(`runShortcutAction('go:stock')`); await pg.waitForTimeout(400);
  await ev(`runShortcutAction('stock:2')`); await pg.waitForTimeout(400);
  ok('shortcut: Stock, then its 2nd sub-tab', (await ev(`S.view`)) === 'stock' && (await ev(`S.stockView`)) !== null, [await ev(`S.view`), await ev(`S.stockView`)]);
  await ev(`runShortcutAction('help')`); await pg.waitForTimeout(400);
  ok('shortcut: help opens the shortcut list', await ev(`!!document.querySelector('#modalOverlay .modal') && /shortcut/i.test(document.querySelector('#modalOverlay .modal').innerText)`));
  await ev(`closeModal(true)`); await pg.waitForTimeout(200);
  await ev(`runShortcutAction('go:orders')`); await pg.waitForTimeout(400);
  const s1 = await ev(`(runShortcutAction('sel:next'), S.kbdSelectedOrder || (document.querySelector('.kbd-sel, [data-kbd-sel="1"]') || {}).outerHTML || null)`);
  ok('shortcut: select next order (no error)', o.errs.length === 0, o.errs);
  await pg.keyboard.press('Shift+Slash'); await pg.waitForTimeout(500);
  ok('real key "?" opens the shortcut list', await ev(`!!document.querySelector('#modalOverlay .modal')`));
  await ev(`closeModal(true)`);
  await ev(`setKeyboardShortcuts(false)`); await pg.waitForTimeout(300); await ev(`closeModal(true)`);
  await pg.keyboard.press('Shift+Slash'); await pg.waitForTimeout(500);
  ok('shortcuts off: "?" does nothing', !(await ev(`!!document.querySelector('#modalOverlay .modal')`)));
  await ev(`setKeyboardShortcuts(true)`);
  // typing in a box never fires a shortcut
  await ev(`(()=>{ const i = document.createElement('input'); i.id='zzIn'; document.body.appendChild(i); i.focus(); })()`);
  await pg.keyboard.type('?g'); await pg.waitForTimeout(400);
  ok('typing "?" in a box: no shortcut, letters typed', !(await ev(`!!document.querySelector('#modalOverlay .modal')`)) && (await ev(`document.getElementById('zzIn').value`)) === '?g');
  // verification text
  const q = await ev(`vtParseQrText('M A Products INDIA\\nRef: MAP/LTR/26-27/0003\\nVerification Code: 6F7Z-V47C')`);
  ok('old QR text: ref + code read', q && q.ref === 'MAP/LTR/26-27/0003' && /6F7Z-?V47C/.test(q.code), q);
  const q2 = await ev(`vtParseQrText('https://order.maproductsindia.com/verify?ref=MAP%2FINV%2F26-27%2F0042&code=ABCD-2345')`);
  ok('new QR link: ref + code read', q2 && q2.ref === 'MAP/INV/26-27/0042' && /ABCD-?2345/.test(q2.code), q2);
  ok('ref key has no slash', (await ev(`vtRefKey('MAP/LTR/26-27/0003')`)) === 'MAP_LTR_26-27_0003');
  // monthly salary periods
  const mp = await ev(`payrollMonthlyPeriods(Date.now(), 2)`);
  ok('monthly periods: November 2026, then October', mp[0].startKey === '2026-11-01' && mp[0].endKey === '2026-11-30' && mp[1].startKey === '2026-10-01' && mp[1].endKey === '2026-10-31', mp);
  const cur = await ev(`payrollCurrentPeriodFor('monthly', Date.now())`);
  ok('this month so far = 1–31 Dec', cur && cur.startKey === '2026-12-01' && cur.endKey === '2026-12-31', cur);
  // temp login
  const pw = await ev(`[generateTempPassword(), generateTempPassword()]`);
  ok('temp password: 14 letters, no look-alike (0 O 1 l I), different each time', pw.every(p=>p.length === 14 && !/[0O1lI]/.test(p)) && pw[0] !== pw[1], pw);
  const un = await ev(`[suggestTempUsername('Ramésh Kumar', []), suggestTempUsername('Ramesh Kumar', ['ramesh_kumar']), isUsableTempUsername('ramesh_kumar'), isUsableTempUsername('_x'), isUsableTempUsername('a b')]`);
  ok('temp username: from the name, taken one gets a number, bad ones refused', un[0] === 'ramesh_kumar' && un[1] !== 'ramesh_kumar' && /^ramesh_kumar/.test(un[1]) && un[2] === true && un[3] === false && un[4] === false, un);
  ok('new team key is unique', (await ev(`slugifyTeamName('Packaging')`)) !== 'packaging');
  // barcode
  const bc = await ev(`(()=>{ const v = code128Values('MAP000101'); let bad = null; try{ code128Values('MAP\\u00e9'); }catch(e){ bad = e.message; } return { v, sum: v[v.length - 2], mods: code128Modules('MAP000101').length, bad }; })()`);
  const chk = bc.v.slice(0, -2).reduce((s, x, i)=>s + x * (i || 1), 0) % 103;
  ok('carton barcode (Code 128): start B, right check digit, stop', bc.v[0] === 104 && bc.v[bc.v.length - 1] === 106 && bc.sum === chk && bc.mods > 50, bc);
  ok('barcode refuses a letter it cannot hold', !!bc.bad);
  // problem report text
  const pr = await ev(`probReportText([{ at:Date.now(), lvl:'err', t:'Save failed', d:'orders', n:3 }])`);
  ok('problem report text: who + device + the problem ×3', /OMS problem report — Adeel/.test(pr) && /Save failed — orders/.test(pr) && /×3/.test(pr), pr);
  // old records rows
  const ah = await ev(`(()=>{ const r = { id:'x1', orderNumber:'1001', customerName:'Old Party', createdAt:Date.now()-90*864e5, status:'processed', items:[{ key:'Olife__1L', name:'Olife', size:'1L', qty:4, price:450 }], transportName:'VRL', lrNumber:'5521' };
    return { row: archiveOrderRowHtml(r, true).replace(/<[^>]+>/g,' '), sum: archiveSummaryHtml('orders', [r]).replace(/<[^>]+>/g,' ') }; })()`);
  ok('old order row shows party, no., item, transport, LR', /Old Party/.test(ah.row) && /1001/.test(ah.row) && /Olife/.test(ah.row) && /VRL/.test(ah.row) && /5521/.test(ah.row), ah);
  ok('old orders summary has a count', /1/.test(ah.sum), ah.sum);
  // item from text
  const it = await ev(`[ (resolveItemFromText('olife 1l') || {}).key, (resolveItemFromText('  Castor Oil 100ml ') || {}).key, resolveItemFromText('') ]`);
  ok('item from text', it[0] === 'Olife__1L' && it[1] === 'Castor Oil__100ml' && it[2] === null, it);
  ok('no unexpected alerts', !(await ev(`__alerts`)).length, await ev(`__alerts`));
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT audit6test: ${pass} passed, ${fail} failed`);
  await o.b.close(); process.exit(fail ? 1 : 0);
})();
