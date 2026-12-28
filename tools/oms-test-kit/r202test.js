// ROUND 202: Nigrani read by one admin = read for all admins (attendanceSettings/current.watchRead); no toasts when the app opens.
// TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:12:00 node r202test.js ../../index.html [SHOTDIR]
const { openOms } = require('./harness.js'); const FILE = process.argv[2], SHOT = process.argv[3];
let pass = 0, fail = 0; const ok = (n, c, x)=>{ c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' :: ' + JSON.stringify(x))); };
const SEED = `(()=>{ const n = Date.now();
  __seed('users','a2',{ id:'a2', username:'a2', name:'Second Admin', role:'admin' });
  __seed('stockMovementLog','s1',{ id:'s1', key:'Castor Oil__100ml', itemLabel:'Castor Oil 100ml', kind:'adjust', delta:-250, unit:'pc', pool:'ready', note:'Manually adjusted', by:'Rafiq', byUsername:'m1', at:n-3*3600e3 });
  __seed('stockMovementLog','s3',{ id:'s3', key:'Olife__1L', itemLabel:'Olife 1L', kind:'order', delta:12, unit:'pc', pool:'ready', note:'Order deleted — Gupta Stores', by:'Rafiq', byUsername:'m1', at:n-5*3600e3 });
  __seed('stockMovementLog','s5',{ id:'s5', key:'Mustard Oil__1L', itemLabel:'Mustard Oil 1L', kind:'adjust', delta:999, unit:'pc', pool:'ready', note:'by a1', by:'Adeel', byUsername:'a1', at:n-1*3600e3 });
  __seed('expenses','e1',{ id:'e1', type:'expense', amount:12000, description:'Diesel for generator', byUsername:'m1', byName:'Rafiq', enteredByUsername:'m1', at:n-1.5*3600e3 });
  saveWatchSettings({ factoryLat:28.6562, factoryLng:77.2410 }); })()`;
const NEW = `[...document.querySelectorAll('.wt-row')].map(r=>[r.querySelector('b').innerText + ' ' + r.querySelector('.wt-body span').innerText, !!r.querySelector('.wt-new'), (r.querySelector('.wt-by') || {}).innerText || ''])`;
const OPEN = `(()=>{ S.view = 'watch'; lastRenderedHtml = null; render(); })()`, HOME = `(()=>{ S.view = 'home'; lastRenderedHtml = null; render(); })()`;
const READ = `Object.keys((__db.get('attendanceSettings').get('current') || {}).watchRead || {})`;
(async()=>{
  const o = await openOms(FILE, { viewport:{ width:390, height:844 } }), ev = o.ev, pg = o.page;
  await ev(SEED); await o.login('a1'); await pg.waitForTimeout(400);
  const other = async u=>{ await ev(`localStorage.removeItem('oms:watchSeen'); _watchKeep = { at:0, ids:new Set() };`); await o.login(u); await ev(`fsEnsureLazy('stockMovementLog')`); await pg.waitForTimeout(500); await ev(HOME); await pg.waitForTimeout(300); }; // = another phone
  await ev(`fsEnsureLazy('stockMovementLog')`); await pg.waitForTimeout(400); await ev(HOME); await pg.waitForTimeout(300);
  ok('Home card: 3 new things', await ev(`/3 new things/.test((document.querySelector('.wt-home') || {}).innerText || '')`), await ev(`(document.querySelector('.wt-home') || {}).innerText`));

  // ---- opened by a tap, read for 4 seconds
  await pg.click('.wt-home'); await pg.waitForTimeout(1500);
  let R = await ev(NEW); ok('3 lines, all New, nobody has read them', R.length === 3 && R.every(x=>x[1] && !x[2]), R);
  ok('nothing saved before 4 seconds', (await ev(READ)).length === 0);
  const w0 = await ev(`__dbStats.writes`), l0 = await ev(`__dbStats.listens`); await pg.waitForTimeout(3600);
  ok('after 4 seconds: 3 lines saved for all, in one write', (await ev(READ)).length === 3 && await ev(`__dbStats.writes`) - w0 === 1, [await ev(READ), await ev(`__dbStats.writes`) - w0]);
  R = await ev(NEW); ok('New stays while they are being read, with "Seen by you"', R.every(x=>x[1] && /^Seen by you · \d\d:\d\d [AP]M$/.test(x[2].trim())), R);
  if(SHOT) await pg.screenshot({ path:SHOT + '/watch_a1.png' });
  await pg.waitForTimeout(4500); ok('no second write for the same lines, no new listener', await ev(`__dbStats.writes`) - w0 === 1 && await ev(`__dbStats.listens`) === l0);
  await ev(HOME); await pg.waitForTimeout(300); ok('Home card gone for the admin who read', await ev(`!document.querySelector('.wt-home')`));

  // ---- another admin's phone
  await other('a2');
  const H = await ev(`(document.querySelector('.wt-home') || {}).innerText || ''`);
  ok('second admin: only the first admin\'s own action is still new', /1 new thing/.test(H) && /Big manual stock change/.test(H), H);
  await ev(OPEN); await pg.waitForTimeout(500); R = await ev(NEW);
  ok('second admin: the other 3 are read, with the name and time', R.length === 4 && R.filter(x=>x[1]).length === 1 && /Mustard/.test(R.find(x=>x[1])[0]) && R.filter(x=>/^Seen by Adeel Khan · /.test(x[2].trim())).length === 3, R);
  if(SHOT) await pg.screenshot({ path:SHOT + '/watch_a2.png' });
  await ev(`document.getElementById('wtSeenAll').click()`); await pg.waitForTimeout(300); R = await ev(NEW);
  ok('"Mark all as seen": no New left, saved for all', R.every(x=>!x[1]) && (await ev(READ)).length === 4, R);
  ok('the first reader\'s name stays', R.filter(x=>/Adeel Khan/.test(x[2])).length === 3 && R.filter(x=>/you/.test(x[2])).length === 1, R);

  // ---- a new thing comes: new for both again; a computer left open on the page does not read it
  await ev(`_watchTouch = 0; void 0`);
  await ev(`__seed('stockMovementLog','s9',{ id:'s9', key:'Olife__1L', itemLabel:'Olife 1L', kind:'adjust', delta:500, unit:'pc', pool:'ready', note:'', by:'Rafiq', byUsername:'m1', at:Date.now() - 1000 })`);
  await pg.waitForTimeout(5200);
  ok('page open, nobody touching it: the new line is not read', !(await ev(READ)).includes('sm_s9') && await ev(`!!document.querySelector('.wt-new')`), await ev(READ));
  await pg.mouse.move(200, 400); await pg.mouse.wheel(0, 40); await pg.waitForTimeout(4600);
  ok('somebody scrolls: read after 4 seconds', (await ev(READ)).includes('sm_s9'));

  // ---- old lines go away, another admin's line written meanwhile stays
  await ev(`(()=>{ const d = __db.get('attendanceSettings').get('current'); const w = Object.assign({}, d.watchRead, { sm_old:{ u:'a1', n:'Adeel Khan', t:Date.now() - 9 * 864e5 } }); __seed('attendanceSettings','current', Object.assign({}, d, { watchRead:w })); })()`); await pg.waitForTimeout(400);
  await ev(`(()=>{ const m = __db.get('attendanceSettings').get('current'); m.watchRead.other_phone = { u:'a1', n:'Adeel Khan', t:Date.now() }; watchMarkSeen(['x1']); })()`); await pg.waitForTimeout(300);
  const K = await ev(READ); ok('older than 8 days removed; a line another phone wrote at the same time stays', !K.includes('sm_old') && K.includes('other_phone') && K.includes('x1') && K.includes('sm_s9'), K);
  ok('the other settings are untouched', await ev(`__db.get('attendanceSettings').get('current').factoryLat === 28.6562`));
  const w1 = await ev(`__dbStats.writes`); await o.login('m1'); await ev(`watchMarkSeen(['zz'])`); await pg.waitForTimeout(200);
  ok('a manager writes nothing', !(await ev(READ)).includes('zz'));

  // ---- nothing at the bottom when the app opens
  for(const u of ['a1', 'f1']){
    await o.login(u); await ev(`__seed('pendingNotifs','${u}',{ items:[{ title:'Old order', body:'Gupta', at:1 }, { title:'Older', body:'x', at:2 }] })`);
    await ev(`(()=>{ window.__toasts.length = 0; window.__cl = 0; const f = fsFunctions.httpsCallable; fsFunctions.httpsCallable = n=>n === 'clearMyPendingNotifs' ? ()=>{ window.__cl++; return Promise.resolve({ data:{} }); } : f.call(fsFunctions, n); checkingMissedNotifsFor = null; })()`);
    await ev(`checkForMissedNotifsOnLogin()`); await pg.waitForTimeout(4500);
    ok(u + ': no Welcome, no replay of missed notifications; the queue is still emptied', await ev(`window.__toasts.length === 0 && window.__cl === 1`), await ev(`[window.__toasts, window.__cl]`));
  }
  ok('no late-order toast code left', await ev(`typeof syncLateAlerts === 'undefined'`));
  ok('texts in Hindi and Urdu', await ev(`(()=>{ const k = ['Seen by','Once one admin has seen them, they are seen for all admins.','No more pop-up messages at the bottom when the app opens.']; const p = S.language; const r = ['hi','ur'].every(l=>{ S.language = l; return k.every(x=>t(x) !== x); }); S.language = p; return r; })()`));
  ok('no page errors', o.errs.length === 0, o.errs); await o.b.close();
  console.log(`RESULT ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.log('FAIL crash', e); process.exit(1); });
