// Round 141: TV reads -- one listener question, light listening on a TV, TV never in staff lists
const { openOms } = require('./harness.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
(async()=>{ const o = await openOms(process.argv[2], { viewport:{ width:1920, height:1080 } }); const ev=o.ev;
  await ev(`(()=>{ window.__colls=[]; const oc=fsDb.collection.bind(fsDb); fsDb.collection=n=>{ __colls.push(n); return oc(n); }; __seed('users','tv1',{ id:'tv1', username:'tv1', name:'TV SCREEN', role:'factory_tv' }); })()`);
  await o.page.waitForTimeout(300); await o.login('tv1'); await o.page.waitForTimeout(800);
  ok('TV device remembered', await ev(`localStorage.getItem('oms:tvDevice')==='1'`));
  await ev(`__colls.length=0; attachFirestoreListeners({ relisten:true })`); await o.page.waitForTimeout(500);
  const C = await ev(`[...new Set(__colls)]`);
  ok('TV does not download chat, clients, notes, tasks, transports, batch numbers', !['customers','chatMessages','orderNotes','tasks','stockTasks','transports','batchReferences','notificationPrefs'].some(c=>C.includes(c)), C);
  ok('TV still gets orders, stock, work log, catalog, users, settings', ['orders','activityLog','catalogItems','users','stock','attendanceSettings','holidays'].every(c=>C.includes(c)), C);
  ok('TV never gets admin-only lists', !['payrollRuns','payrollSettings','salaryAdvances','attendanceBooks','loginLog'].some(c=>C.includes(c)), C);
  await ev(`render()`); await o.page.waitForTimeout(400);
  ok('TV screen still shows (orders / plan)', await ev(`!!document.querySelector('.tv') && !!document.querySelector('.tv-side')`));
  // permissions snapshot must not re-attach a TV login again and again
  const l0 = await ev(`__dbStats.listens`);
  for(let i=0;i<4;i++){ await ev(`__seed('rolePermissions','sales',{ x:${i} })`); await o.page.waitForTimeout(250); }
  const l1 = await ev(`__dbStats.listens`);
  ok('permissions changes do not restart the TV\'s listeners', l1 - l0 < 3, { l0, l1 });
  // staff lists
  await o.login('a1'); await o.page.waitForTimeout(500);
  ok('admin login on the same device: TV flag cleared', await ev(`localStorage.getItem('oms:tvDevice')===null`));
  ok('TV not in attendance roster, staff lists, task assignment', await ev(`!attendanceRosterUsers(localDateKey(Date.now())).some(u=>u.username==='tv1') && !S.users.filter(isStaffUser).some(u=>u.username==='tv1')`));
  await ev(`(()=>{ S.view='attendance'; render(); })()`); await o.page.waitForTimeout(400);
  ok('attendance screen does not list TV SCREEN', await ev(`!/TV SCREEN/.test(document.getElementById('root').innerText)`));
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3));
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail?1:0); })();
