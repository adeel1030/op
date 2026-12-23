// Function audit, batch 10: announcement read receipts (+ a failed one), salary portal (staff + admin), employment
// ended card, attendance "marked by", keyboard (search / new / open / note / hint), search highlight, preferences
// (theme, scan sound), bottom-bar pick, unassigned task label, day type, stock count value, verify Ref lookup,
// a new party from Quick order (city required). node audit12test.js FILE
const { openOms } = require('./harness.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
const K='Olife__1L';
(async()=>{
  const o = await openOms(process.argv[2], { viewport:{ width:1280, height:800 } }); const ev = o.ev, pg = o.page;
  const n = Date.parse('2026-12-21T12:00:00');
  await ev(`(()=>{
    __seed('stock','current',{ readyStock:{ '${K}':20 }, filledStock:{}, rawMaterial:{}, lowStock:{raw:{},filled:{},ready:{}}, watchStock:{raw:{},filled:{},ready:{}} });
    __seed('orders','q1',{ id:'q1', orderNumber:'Q1', customerId:'c1', customerName:'Sharma Traders', status:'processing', stockDeducted:true, createdAt:${n}-3600e3, items:[{ key:'${K}', name:'Olife', size:'1L', qty:2 }] });
    __seed('payrollSettings','p1',{ username:'p1', payCycle:'monthly', payBasis:'daily', payRate:500, paidLeavePerMonth:0 });
    __seed('salaryAdvances','ad1',{ id:'ad1', username:'p1', name:'Bilal Hussain', amount:1000, maxCut:400, givenOn:'2026-12-02', at:${n}-19*864e5, by:'Adeel Khan' });
    ['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18','2026-12-19'].forEach(dk=>{ const t = Date.parse(dk + 'T10:00:00'); __seed('attendance','p1__' + dk, { id:'p1__' + dk, username:'p1', name:'Bilal Hussain', type:'present', timestamp:t, markedAt:t, markedByAdmin:true, markedByName:'Adeel Khan' }); });
    __seed('tasks','tk1',{ id:'tk1', title:'Godown saaf karna', status:'open', assignedTo:null, createdAt:${n}-3600e3, createdBy:'Adeel Khan' });
    __seed('verifyDocs','MAP_CIR_26-27_0009',{ ref:'MAP/CIR/26-27/0009', doc_type:'circular', title:'Rate change', status:'active', issue_date:'2026-12-05', updated_at:${n}-90*864e5 });
  })()`);
  await o.login('a1'); await pg.waitForTimeout(1200);
  const quiet = `window.__alerts = []; window.showAlert = m=>{ __alerts.push(String(m)); }; window.showConfirm = function(m, yes){ yes(); }; history.back = ()=>{}; history.go = ()=>{};`;
  await ev(quiet);
  // ---- announcements: read receipt (+ a failed one)
  await ev(`sendAnnouncement('Kal 9 baje meeting')`); await pg.waitForTimeout(500);
  await ev(`(()=>{ S.currentUser = Object.assign({}, S.users.find(u=>u.username==='p1')); S.chatView = 'announcements'; openMessagesModal(); })()`); await pg.waitForTimeout(800);
  const a1 = await ev(`[...__db.get('chatMessages').values()].find(m=>m.text==='Kal 9 baje meeting')`);
  ok('Bilal opens Messages: announcement marked read on the server', (a1.readBy || []).includes('p1'), a1);
  await ev(`closeModal(true)`);
  await ev(`(()=>{ S.currentUser = Object.assign({}, S.users.find(u=>u.username==='a1')); sendAnnouncement('Second notice'); })()`); await pg.waitForTimeout(500);
  await ev(`(()=>{ const real = fsDb.collection.bind(fsDb); window.__realColl = real; fsDb.collection = name=>{ const c = real(name); if(name !== 'chatMessages') return c; const d0 = c.doc.bind(c); return Object.assign(Object.create(c), { doc: id=>Object.assign(Object.create(d0(id)), { set: ()=>Promise.reject(Object.assign(new Error('permission-denied'), { code:'permission-denied' })) }) }); };
    S.currentUser = Object.assign({}, S.users.find(u=>u.username==='p1')); openMessagesModal(); })()`); await pg.waitForTimeout(2600);
  const a2 = await ev(`({ local: S.chatMessages.find(m=>m.text==='Second notice').readBy || [], probs: __toasts.filter(m=>/read receipt/.test(m)).length })`);
  ok('read receipt refused twice: local "read" undone, problem noted once', !a2.local.includes('p1') && a2.probs >= 1, a2);
  await ev(`(()=>{ fsDb.collection = __realColl; closeModal(true); })()`);
  // ---- salary portal: Bilal's own sheet
  await ev(`(()=>{ S.view = 'salary'; render(); })()`); await pg.waitForTimeout(500);
  const sp = await ev(`document.getElementById('root').innerText`);
  ok("Bilal's salary page: his own sheet, days present, the advance", /Bilal Hussain|days present|present/i.test(sp) && /advance/i.test(sp) && !/Rafiq Ahmed/.test(sp), sp.slice(0, 600));
  const sf = await ev(`payrollSoFarWithCut(liveUserRecord(S.currentUser), Date.now())`);
  ok('to be paid as of now: 7 days (6 + today) × ₹500 = ₹3,500, less advance ₹400 (cap)', sf && sf.presentDays === 7 && sf.amount === 3500 && sf.advanceCut === 400, sf && [sf.presentDays, sf.amount, sf.advanceCut]);
  // ---- admin salary page
  await ev(`(()=>{ S.currentUser = Object.assign({}, S.users.find(u=>u.username==='a1')); S.view = 'salary'; render(); })()`); await pg.waitForTimeout(500);
  ok('admin salary page: advance can still be edited (nothing cut yet)', await ev(`!!document.querySelector('[data-adv-edit="ad1"]')`) && await ev(`advanceIsEditable(S.salaryAdvances['ad1'])`));
  // ---- attendance marked by the admin, seen by the worker
  await ev(`markAttendanceForUser('f1', localDateKey(Date.now()), 'present')`); await pg.waitForTimeout(500);
  await ev(`(()=>{ S.currentUser = Object.assign({}, S.users.find(u=>u.username==='f1')); S.view = 'checkin'; render(); })()`); await pg.waitForTimeout(500);
  ok('Imran sees "attendance marked by Adeel Khan"', /Adeel Khan/.test(await ev(`document.getElementById('root').innerText`)), (await ev(`document.getElementById('root').innerText`)).slice(0, 400));
  await ev(`(()=>{ S.currentUser = Object.assign({}, S.users.find(u=>u.username==='a1')); S.view = 'attendance'; render(); })()`); await pg.waitForTimeout(500);
  ok('admin attendance list: "marked by" shown in place of a map link', /Adeel Khan/.test(await ev(`document.getElementById('root').innerText`)));
  // ---- employment ended
  await ev(`(()=>{ const u = S.users.find(x=>x.username==='s1'); u.leftOn = '2026-12-10'; S.currentUser = Object.assign({}, u); S.view = 'home'; render(); })()`); await pg.waitForTimeout(400);
  ok('left on 10/12: only "Your employment has ended" + Log out', /Your employment has ended/.test(await ev(`document.getElementById('root').innerText`)) && await ev(`!!document.getElementById('employmentEndedLogoutBtn')`));
  await ev(`(()=>{ S.users.find(x=>x.username==='s1').leftOn = null; S.currentUser = Object.assign({}, S.users.find(u=>u.username==='a1')); })()`);
  // ---- keyboard
  await ev(`(()=>{ S.view = 'orders'; render(); })()`); await pg.waitForTimeout(500);
  ok('"/" on Orders (no search box there): nothing happens', (await ev(`runShortcutAction('search')`)) === false);
  await ev(`(()=>{ S.view = 'customers'; render(); })()`); await pg.waitForTimeout(400);
  ok('"/" on Customers: cursor goes to its search box', (await ev(`runShortcutAction('search')`)) && (await ev(`document.activeElement && document.activeElement.id`)) === 'search_customers');
  await ev(`(()=>{ document.activeElement.blur(); S.view = 'orders'; render(); })()`); await pg.waitForTimeout(300);
  ok('"n" new: the new order window opens', (await ev(`runShortcutAction('create')`)) && await ev(`!!document.querySelector('#modalOverlay .modal')`));
  await ev(`closeModal(true)`); await pg.waitForTimeout(300);
  await ev(`runShortcutAction('sel:next')`);
  ok('"e" on the picked order opens its edit window', (await ev(`runShortcutAction('openselected')`)) && await ev(`!!document.querySelector('#modalOverlay .modal')`));
  await ev(`closeModal(true)`); await pg.waitForTimeout(300); await ev(`runShortcutAction('sel:next')`);
  ok('"m" on the picked order opens its note', (await ev(`runShortcutAction('noteselected')`)) && await ev(`!!document.querySelector('#modalOverlay .modal')`));
  await ev(`closeModal(true)`); await pg.waitForTimeout(300);
  await ev(`(()=>{ S.view = 'stock'; render(); })()`); await pg.waitForTimeout(300);
  ok('"q" quick order on Stock: a hint, nothing opens', (await ev(`runShortcutAction('quickorder')`)) === false && !(await ev(`!!document.querySelector('#modalOverlay .modal')`)));
  // ---- search highlight
  await ev(`(()=>{ S.view = 'customers'; render(); })()`); await pg.waitForTimeout(300);
  await ev(`runShortcutAction('search')`); await pg.keyboard.type('Sharma'); await pg.waitForTimeout(700);
  await ev(`(()=>{ document.activeElement.blur(); S.view = 'stock'; render(); S.view = 'customers'; render(); })()`); await pg.waitForTimeout(700);
  ok('Customers search kept on return and "Sharma" highlighted', (await ev(`document.getElementById('search_customers').value`)) === 'Sharma' && await ev(`!!document.querySelector('#root mark')`), await ev(`[document.getElementById('search_customers').value, document.querySelectorAll('#root mark').length]`));
  // ---- preferences
  await ev(`(()=>{ S.profileOpen = true; render(); })()`); await pg.waitForTimeout(400);
  const th0 = await ev(`S.theme`);
  await ev(`(()=>{ const s = document.getElementById('themeSelect'); const opt = [...s.options].find(x=>x.value !== s.value); s.value = opt.value; s.dispatchEvent(new Event('change')); })()`); await pg.waitForTimeout(400);
  ok('theme dropdown changes the colour family', (await ev(`S.theme`)) !== th0, [th0, await ev(`S.theme`)]);
  await ev(`(()=>{ S.profileOpen = true; render(); const s = document.getElementById('scanSoundSelect'); s.value = [...s.options].find(x=>/^(0|off|false)$/i.test(x.value)).value; s.dispatchEvent(new Event('change')); })()`); await pg.waitForTimeout(300);
  ok('scan sound turned off on this device', (await ev(`localStorage.getItem('oms:scanSound')`)) === '0' && !(await ev(`scanSoundOn()`)));
  await ev(`(()=>{ S.profileOpen = false; render(); })()`);
  // ---- bottom bar pick
  await ev(`openNavPickModal()`); await pg.waitForTimeout(300);
  await ev(`document.getElementById('navPickSave').click()`); await pg.waitForTimeout(500);
  ok('bottom bar choice saved (window closes, no error)', !(await ev(`!!document.querySelector('#modalOverlay .modal')`)) && o.errs.length === 0, o.errs);
  // ---- tasks
  await ev(`(()=>{ S.view = 'tasks'; render(); })()`); await pg.waitForTimeout(400);
  ok('task with nobody on it reads "— unassigned —"', /unassigned/i.test(await ev(`document.getElementById('root').innerText`)));
  // ---- day type
  await ev(`openMarkHolidayModal('2026-12-21')`); await pg.waitForTimeout(300);
  await ev(`(()=>{ document.getElementById('dayTypeSel').value = 'working'; document.getElementById('confirmHolidayBtn').click(); })()`); await pg.waitForTimeout(300);
  ok('Monday set to "working": already normal, nothing changes', /already a normal working day/.test(await ev(`__alerts.join('|')`)));
  await ev(`(()=>{ closeModal(true); openMarkHolidayModal('2026-12-27'); document.getElementById('dayTypeSel').value = 'working'; document.getElementById('dayTypeSel').dispatchEvent(new Event('change')); document.getElementById('confirmHolidayBtn').click(); })()`); await pg.waitForTimeout(500);
  ok('Sunday 27/12 made a working day', await ev(`isWorkingDay('2026-12-27')`) && !!(await ev(`S.holidays['2026-12-27']`)));
  // ---- stock count value
  await ev(`(()=>{ closeModal(true); S.stockView = 'ready'; openStockCountModal(); })()`); await pg.waitForTimeout(400);
  await ev(`(()=>{ const s = document.getElementById('scPool'); if(s && s.value !== 'ready'){ s.value = 'ready'; s.dispatchEvent(new Event('change')); } })()`); await pg.waitForTimeout(300);
  await ev(`(()=>{ document.getElementById('scSearch').value = 'Olife 1L'; document.getElementById('scSearch').dispatchEvent(new Event('input')); })()`); await pg.waitForTimeout(300);
  await ev(`(()=>{ const i = [...document.querySelectorAll('[data-sc-count]')].find(x=>/Olife/.test(x.closest('tr').innerText) && /1L/.test(x.closest('tr').innerText)); i.value = '23'; i.dispatchEvent(new Event('input')); })()`); await pg.waitForTimeout(300);
  const sc = await ev(`document.querySelector('#modalOverlay .modal').innerText`);
  ok('stock count: Olife 1L 20 → 23 shows +3 and its value', /\+3/.test(sc) && /₹/.test(sc), sc.slice(0, 500));
  await ev(`closeModal(true)`);
  // ---- verify: a Ref not in the loaded list
  await ev(`(()=>{ S.view = 'verify'; render(); })()`); await pg.waitForTimeout(800);
  await ev(`(()=>{ _vt.rows = _vt.rows.filter(r=>r.ref !== 'MAP/CIR/26-27/0009'); render(); })()`); await pg.waitForTimeout(300);
  await pg.fill('#vtSearch', 'MAP/CIR/26-27/0009'); await pg.press('#vtSearch', 'Enter'); await pg.waitForTimeout(900);
  ok('verify: typing a Ref + Enter fetches it and opens it', /Rate change|MAP\/CIR\/26-27\/0009/.test(await ev(`(document.querySelector('#modalOverlay .modal') || {}).innerText || ''`)));
  await ev(`closeModal(true)`);
  // ---- new party from Quick order: city is required
  await ev(`(()=>{ S.view = 'orders'; render(); openChatOrderModal(); })()`); await pg.waitForTimeout(300);
  await pg.fill('#chatOrderText', 'Naya Kirana - Olife 1L x2'); await ev(`document.getElementById('chatParseBtn').click()`); await pg.waitForTimeout(300);
  await ev(`document.getElementById('chatConfirmBtn').click()`); await pg.waitForTimeout(600);
  for(let i = 0; i < 6 && !(await ev(`!!document.getElementById('appPromptInput')`)); i++) await pg.waitForTimeout(300);
  await ev(`document.getElementById('appPromptOkBtn').click()`); await pg.waitForTimeout(400);
  ok('empty city refused: "City is required", asked again', /City is required/.test(await ev(`__alerts.join('|')`)) && await ev(`!!document.getElementById('appPromptInput')`), await ev(`__alerts`));
  await pg.fill('#appPromptInput', 'Indore'); await ev(`document.getElementById('appPromptOkBtn').click()`); await pg.waitForTimeout(400);
  await pg.fill('#appPromptInput', '5'); await ev(`document.getElementById('appPromptOkBtn').click()`); await pg.waitForTimeout(900);
  const nc = await ev(`[...__db.get('customers').values()].find(c=>c.name==='Naya Kirana')`);
  const no = await ev(`[...__db.get('orders').values()].find(x=>x.customerName==='Naya Kirana')`);
  ok('new party saved (Indore, 5%) and its order created', nc && nc.city === 'Indore' && nc.discountPercent === 5 && no && no.items[0].qty === 2, [nc, no && no.items]);
  // ---- small screen helpers
  await ev(`fmShowChip('rtd', 'Dispatched · Q1')`); await pg.waitForTimeout(200);
  ok('light motion: a small "Dispatched" chip shows', /Dispatched · Q1/.test(await ev(`(document.querySelector('.fm-chip') || {}).innerText || ''`)));
  await pg.waitForTimeout(2000);
  ok('… and goes by itself', !(await ev(`!!document.querySelector('.fm-chip')`)));
  await ev(`(()=>{ S.currentUser = Object.assign({}, S.users.find(u=>u.username==='a1')); S.chatView = 'announcements'; openMessagesModal(); })()`); await pg.waitForTimeout(500);
  const h0 = await ev(`document.getElementById('newAnnouncementText').offsetHeight`);
  await pg.click('#newAnnouncementText'); await pg.keyboard.type('Line 1'); for(let i = 2; i <= 6; i++){ await pg.keyboard.press('Shift+Enter'); await pg.keyboard.type('Line ' + i); }
  await pg.waitForTimeout(300);
  ok('announcement box grows with the text', (await ev(`document.getElementById('newAnnouncementText').offsetHeight`)) > h0, [h0, await ev(`document.getElementById('newAnnouncementText').offsetHeight`)]);
  await ev(`closeModal(true)`);
  await ev(`(()=>{ const dk = localDateKey(Date.now()); __db.get('attendance').delete('s1__' + dk); S.attendance = (S.attendance || []).filter(a=>!(a.username==='s1' && localDateKey(a.timestamp)===dk)); S.attendanceTeam = (S.attendanceTeam || []).filter(a=>!(a.username==='s1' && localDateKey(a.timestamp)===dk));
    _attMarking = Date.now(); _attMarkMsg = 'Getting your location…'; S.currentUser = Object.assign({}, S.users.find(u=>u.username==='s1')); S.view = 'checkin'; render(); })()`); await pg.waitForTimeout(400);
  ok('while marking: button busy + "Getting your location…"', await ev(`!!document.getElementById('checkBtn') && document.getElementById('checkBtn').disabled && /Getting your location/.test(document.getElementById('geoMsg').innerText)`), await ev(`(document.getElementById('root').innerText || '').slice(0, 300)`));
  await ev(`(()=>{ _attMarking = Date.now() - 60000; render(); })()`); await pg.waitForTimeout(300);
  ok('a stuck mark (over 45 s) stops counting as busy', !(await ev(`attMarkingBusy()`)) && !/Getting your location/.test(await ev(`(document.getElementById('geoMsg') || {}).innerText || ''`)));
  await ev(`(()=>{ _attMarking = 0; S.currentUser = Object.assign({}, S.users.find(u=>u.username==='a1')); })()`);
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT audit12test: ${pass} passed, ${fail} failed`);
  await o.b.close(); process.exit(fail ? 1 : 0);
})();
