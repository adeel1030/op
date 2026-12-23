// Function audit, batch 2B: messages (announcement, personal chat), preferences (language, font, theme, motion,
// shortcuts), password check, and every window / panel no test had opened yet: opens each, it must draw text and
// throw nothing. node audit4test.js FILE
const { openOms } = require('./harness.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,400):''));} };
(async()=>{
  const o = await openOms(process.argv[2], { viewport:{ width:1280, height:800 } }); const ev = o.ev, pg = o.page;
  await ev(`(()=>{ __seed('stock','current',{ readyStock:{ 'Olife__1L':20 }, filledStock:{ 'Olife__1L':5 }, rawMaterial:{ 'Olive Oil':50000 }, lowStock:{raw:{},filled:{},ready:{}}, watchStock:{raw:{},filled:{},ready:{}} });
    __seed('orders','q1',{ id:'q1', orderNumber:'Q1', customerId:'c1', customerName:'Sharma Traders', status:'processing', stockDeducted:true, createdAt:Date.now()-3600e3, items:[{ key:'Olife__1L', name:'Olife', size:'1L', qty:3 }] }); })()`);
  await o.login('a1'); await pg.waitForTimeout(1200);
  await ev(`window.__alerts = []; window.showAlert = m=>{ __alerts.push(String(m)); }; window.showConfirm = function(m, yes){ yes(); }; history.back = ()=>{}; history.go = ()=>{}; window.open = ()=>null; window.print = ()=>{};`);
  // messages
  const nMsg = ()=>ev(`(__db.get('chatMessages') ? [...__db.get('chatMessages').values()] : []).length`);
  const m0 = await nMsg();
  await ev(`sendAnnouncement('  Kal chhutti hai  ')`); await pg.waitForTimeout(500);
  await ev(`sendPersonalMessage('m1', 'Order Q1 dekh lo')`); await pg.waitForTimeout(500);
  const msgs = await ev(`[...(__db.get('chatMessages') || new Map()).values()].map(m=>[m.type, m.text, m.toUsername || ''])`);
  ok('announcement + personal message saved (text trimmed)', (await nMsg()) === m0 + 2 && msgs.some(m=>m[0]==='announcement' && m[1]==='Kal chhutti hai') && msgs.some(m=>m[0]==='personal' && m[2]==='m1'), msgs);
  await ev(`sendAnnouncement('   ')`); await pg.waitForTimeout(300);
  ok('empty message is not sent', (await nMsg()) === m0 + 2);
  await ev(`S.currentUser.role = 'packaging'; sendAnnouncement('not admin')`); await pg.waitForTimeout(300);
  ok('only the admin can send an announcement', (await nMsg()) === m0 + 2);
  await ev(`S.currentUser.role = 'admin'`);
  await ev(`openMessagesModal()`); await pg.waitForTimeout(400);
  ok('messages window opens and lists the announcement', await ev(`/Kal chhutti hai/.test((document.querySelector('.modal') || {}).innerText || '')`));
  await ev(`closeModal()`);
  // preferences
  await ev(`setAppLanguage('hi')`); await pg.waitForTimeout(400);
  ok('language Hindi: screen translated', await ev(`S.language === 'hi' && /[\\u0900-\\u097F]/.test(document.getElementById('root').innerText)`));
  await ev(`setAppLanguage('en')`); await pg.waitForTimeout(300);
  await ev(`setFontSize('xl')`); await pg.waitForTimeout(300);
  ok('font size XL applied', await ev(`S.fontSize === 'xl' || document.documentElement.className.indexOf('xl') !== -1 || getComputedStyle(document.documentElement).fontSize !== '16px'`));
  await ev(`setFontSize('md')`);
  const th0 = await ev(`S.theme`);
  await ev(`setThemeMode(!themeIsDark(S.theme))`); await pg.waitForTimeout(300);
  ok('theme light / dark switch', (await ev(`S.theme`)) !== th0, [th0, await ev(`S.theme`)]);
  await ev(`setTheme(${JSON.stringify(th0)})`);
  await ev(`setMotionLevel('light')`); ok('motion level saved', await ev(`motionLevel() === 'light'`)); await ev(`setMotionLevel('full')`);
  await ev(`setKeyboardShortcuts(false)`); ok('keyboard shortcuts off', await ev(`!shortcutsEnabled()`)); await ev(`setKeyboardShortcuts(true)`);
  // password check
  const pw = await ev(`(async()=>{ const u = { username:'zz' }; await setUserPassword(u, 'Seedha@123'); const good = await verifyPassword(u, 'Seedha@123'), bad = await verifyPassword(u, 'seedha@123'); return { good, bad, plain: JSON.stringify(u).indexOf('Seedha@123') !== -1 }; })()`);
  ok('password: right one passes, wrong case fails, never stored in plain text', pw.good === true && pw.bad === false && pw.plain === false, pw);
  // every window / panel no test had opened
  const W = [
    ['Keyboard shortcuts', `openShortcutsModal()`], ['App problems', `openProblemsModal()`], ['Old records', `openOldRecordsModal()`],
    ['Bottom bar pick', `openNavPickModal()`], ['Change password', `openChangePasswordModal()`], ['Customer orders', `openCustomerOrdersModal('c1')`],
    ['Combined stock product', `openCombinedProductModal(CATALOG_FLAT[0].cat, true)`], ['My entries today', `openMyEntriesTodayModal()`],
    ['Dispatch list', `openDispatchListModal()`], ['Notification kind', `openNotifKindDialog(NOTIFICATION_KINDS[0].key)`],
    ['Team permissions', `openTeamPermissionDialog('packaging')`], ['Retail / sample chooser', `openRetailChooserModal()`],
    ['Carton labels', `openCartonLabelsModal()`],
  ];
  for(const [name, call] of W){
    console.log('  .. ' + name);
    const e0 = o.errs.length;
    const r = await ev(`(async()=>{ try{ closeModal(true); }catch(e){} try{ await (${call}); }catch(e){ return 'THROW ' + e.message; } await new Promise(r=>setTimeout(r, 350)); const m = document.querySelector('.modal'); return m ? (m.innerText || '').trim().length : -1; })()`);
    ok('opens: ' + name, typeof r === 'number' && r > 10 && o.errs.length === e0, [r, o.errs.slice(e0)]);
  }
  try{ await ev(`closeModal(true)`); }catch(e){}
  const P = [ ['More panel', `renderMorePanel(['tasks','customers'])`], ['Preferences panel', `renderPreferencesPanel()`], ['Profile panel', `renderProfilePanel('admin')`], ['Notifications panel', `renderNotifPanel(getStockAlerts())`],
    ['Stock: Ready list', `renderReady()`], ['Stock: Filled list', `renderFilled()`], ['Data log', `renderLog()`] ];
  for(const [name, call] of P){
    const r = await ev(`(()=>{ try{ const h = ${call}; return typeof h === 'string' ? h.replace(/<[^>]+>/g,'').trim().length : -2; }catch(e){ return 'THROW ' + e.message; } })()`);
    ok('draws: ' + name, typeof r === 'number' && r > 10, r);
  }
  ok('no unexpected alerts', !(await ev(`__alerts`)).length, await ev(`__alerts`));
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT audit4test: ${pass} passed, ${fail} failed`);
  await o.b.close(); process.exit(fail ? 1 : 0);
})();
