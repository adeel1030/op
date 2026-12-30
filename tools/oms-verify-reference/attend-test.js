// ROUND 205 -- attMark / attWifi emulator test (copy to t/attend.js; attend.js in ../functions/). Run from t/:
//   ../functions/node_modules/.bin/firebase emulators:exec --only firestore --project demo-oms "node attend.js"
const path = require('path');
const M = p=>require(path.join(__dirname, '../functions/node_modules', p));
process.env.GCLOUD_PROJECT = 'demo-oms';
const admin = M('firebase-admin'); admin.initializeApp({ projectId:'demo-oms' });
const db = admin.firestore();
const { HttpsError } = M('firebase-functions/lib/v2/providers/https.js');
let T = Date.UTC(2026, 11, 29, 4, 45); // 29/12/2026 10:15 AM IST
const requireAdmin = async req=>{ const s = await db.doc('users/' + req.auth.uid).get(); if((s.data() || {}).role !== 'admin') throw new HttpsError('permission-denied', 'Only admin can do this.'); return req.auth.uid; };
const F = require('../functions/attend.js')(db, requireAdmin, ()=>T)._t;
let pass = 0, fail = 0; const ok = (c, m, i)=>{ if(c){ pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m, i === undefined ? '' : JSON.stringify(i)); } };
const req = (u, xff, data)=>({ auth:u ? { uid:u, token:{ username:u } } : null, data, rawRequest:{ headers:{ 'x-forwarded-for':xff }, ip:'169.254.1.1' } });
const mark = (u, xff, data)=>F.attMark(req(u, xff, Object.assign({ step:'mark', dev:'dev-of-' + u + '-0123456789' }, data)));
const wifi = (u, xff, data)=>F.attWifi(req(u, xff, data));
const err = p=>p.then(()=>'', e=>e.code || String(e));
const FAC = '122.161.5.9', FAC6 = '2401:4900:1c2a:5:aa:bb:cc:dd', HOME = '122.161.77.3', JIO6 = '2409:4050:e1f:9::1';
const TVD = 'a'.repeat(32), day = '2026-12-29';
(async ()=>{
  ok(F.netKey('122.161.5.9') === 'v4:122.161.5.9' && F.netKey('::ffff:122.161.5.9') === 'v4:122.161.5.9', 'IPv4 key');
  ok(F.netKey(FAC6) === 'v6:2401:4900:1c2a:5' && F.netKey('2401:4900:1c2a:5::1') === 'v6:2401:4900:1c2a:5' && F.netKey('2401:4900::1') === 'v6:2401:4900:0:0', 'IPv6 key = the first 64 bits');
  ok(['', 'x', '10.1.1.1', '192.168.1.5', '172.20.0.1', '100.70.1.1', '169.254.1.1', '127.0.0.1', '999.1.1.1', 'fe80::1', '::1', '1:2:3', '2401:::1'].every(x=>F.netKey(x) === ''), 'private / broken addresses give nothing');
  for(const [u, r, x] of [['a1','admin'],['m1','manager'],['s1','sales'],['f1','filling'],['f2','filling'],['p1','packaging'],['tv1','sales',{ tvScreen:true }],['tv2','factory_tv']]) await db.doc('users/' + u).set(Object.assign({ username:u, name:'N ' + u, role:r }, x));
  await db.doc('attendanceSettings/current').set({ selfMarkStart:'10:00', selfMarkEnd:'12:00' });
  let r = await mark('f1', HOME); ok(r.off === true && !(await db.doc(`attendance/f1__${day}`).get()).exists, 'switch off: the phone marks as before', r);
  await db.doc('attendanceSettings/current').set({ attWifi:true }, { merge:true });
  ok(await err(F.attMark(req(null, FAC, {}))) === 'unauthenticated', 'no login: refused');
  ok(await err(mark('ghost', FAC)) === 'permission-denied', 'a login without a staff record: refused');
  r = await mark('f1', FAC); ok(r.ok === false && r.why === 'wifi', 'no Wi-Fi set yet: nobody passes', r);
  ok(await err(wifi('m1', FAC, { a:'set' })) === 'permission-denied' && await err(wifi('f1', FAC, { a:'get' })) === 'permission-denied', 'only the admin sets / sees the Wi-Fi');
  T += 120000;
  r = await wifi('a1', FAC, { a:'set', alt:[FAC6, '192.168.1.4', 'junk'] });
  ok(r.nets.length === 2 && r.hereOk && r.here === 'v4:' + FAC, 'admin sets it: both numbers of the line kept (IPv4 + IPv6)', r);
  r = await mark('f1', FAC, { step:'check' }); ok(r.ok === true && !(await db.doc(`attendance/f1__${day}`).get()).exists, 'check only: nothing written');
  r = await mark('f1', FAC, { lat:28.65, lng:77.22, note:'x' }); let a = (await db.doc(`attendance/f1__${day}`).get()).data();
  ok(r.ok && a.username === 'f1' && a.name === 'N f1' && a.type === 'present' && a.wifi === true && a.timestamp === T && a.lat === 28.65 && a.id === `f1__${day}` && !a.markedByAdmin, 'factory Wi-Fi: present, at the server\'s time', a);
  r = await mark('f1', FAC); ok(r.why === 'already' && r.entry.id === a.id, 'a second mark changes nothing');
  r = await mark('p1', '2401:4900:1c2a:5:1:2:3:4'); ok(r.ok, 'another phone of the same line over IPv6: present', r);
  r = await mark('f2', HOME); ok(r.why === 'wifi' && !(await db.doc(`attendance/f2__${day}`).get()).exists, 'from home: refused, nothing written', r);
  r = await mark('f2', JIO6); ok(r.why === 'wifi', 'mobile data: refused');
  r = await mark('f2', `${FAC}, ${HOME}`); ok(r.why === 'wifi', 'a made-up X-Forwarded-For does not help', r);
  r = await mark('f2', `${FAC}, ${FAC}, ${JIO6}`); ok(r.why === 'wifi', 'two made-up ones neither');
  r = await mark('f2', FAC, { dev:'dev-of-f1-0123456789' }); ok(r.why === 'phone' && r.name === 'N f1', 'a second person on one phone the same day: refused', r);
  await db.doc('attendanceSettings/current').set({ attOnePhone:false }, { merge:true });
  r = await mark('f2', FAC, { dev:'dev-of-f1-0123456789' }); ok(r.ok, 'allowed when the admin turns that off');
  r = await mark('s1', JIO6); ok(r.off === true, 'sales are free');
  r = await wifi('a1', FAC, { a:'get' });
  ok(r.tries.length === 3 && r.tries.every(x=>x.u && x.name && x.at) && r.tries.find(x=>x.k === 'v4:' + HOME).n >= 1, 'the admin sees who tried from outside', r.tries);
  // ROUND 212: "not coming today", then came after all
  await db.doc('users/f7').set({ username:'f7', name:'N f7', role:'filling' }); await db.doc(`attendance/f7__${day}`).set({ username:'f7', type:'absent', selfAbsent:true, why:'sick', timestamp:777 });
  r = await mark('f7', HOME); ok(r.why === 'wifi' && (await db.doc(`attendance/f7__${day}`).get()).data().type === 'absent', 'said not coming, tries from home: still absent', r);
  r = await mark('f7', FAC); a = (await db.doc(`attendance/f7__${day}`).get()).data(); ok(r.ok && a.type === 'present' && a.wasAbsent === 777 && !a.selfAbsent, 'on the factory Wi-Fi: present', a);
  await db.doc(`attendance/f7__${day}`).set({ username:'f7', type:'absent', selfAbsent:true, markedByAdmin:true }); r = await mark('f7', FAC); ok(r.why === 'already', 'an absence by the admin stays');
  const n0 = (await wifi('a1', FAC, { a:'get' })).tries; ok(n0.length === 4, 'the try from home is on the admin\'s list'); 
  T += 3 * 3600e3; r = await mark('m1', FAC); ok(r.why === 'window', 'after 12:00: closed (server clock)'); T -= 3 * 3600e3;
  // the TV keeps the number current
  ok(await err(wifi('f1', HOME, { a:'tv', dev:TVD })) === 'permission-denied', 'staff cannot act as the TV');
  r = await wifi('tv1', HOME, { a:'tv', dev:TVD }); ok(r.wait === true, 'a new TV waits for the admin');
  r = await mark('m1', HOME); ok(r.why === 'wifi', 'a TV login opened at home changes nothing');
  r = await wifi('a1', FAC, { a:'get' }); ok(r.tvs.length === 1 && r.tvs[0].ok === false && r.nets.length === 2, 'the admin sees the waiting TV', r.tvs);
  r = await wifi('a1', FAC, { a:'tvok', h:r.tvs[0].h, ok:true }); ok(r.tvs[0].ok === true, 'admin allows it');
  const NEW = '122.161.200.44', NEW6 = '2401:4900:9999:7::3'; T += 4 * DAY();
  r = await wifi('tv1', NEW6, { a:'tv', dev:TVD, alt:[NEW] }); ok(r.saved, 'the broadband number changed: the TV sends the new one');
  let c = (await db.doc('attWifiServer/config').get()).data(); ok(c.nets.some(n=>n.k === 'v4:' + NEW) && c.nets.some(n=>n.k === 'v6:2401:4900:9999:7'), 'both new numbers kept', c.nets);
  r = await mark('m1', NEW); ok(r.ok, 'staff pass with the new number the same minute');
  r = await wifi('tv1', NEW6, { a:'tv', dev:TVD, alt:[NEW] }); ok(r.ok && !r.saved, 'nothing new: no write');
  T += 5 * DAY(); await wifi('tv1', '122.161.201.1', { a:'tv', dev:TVD }); c = (await db.doc('attWifiServer/config').get()).data();
  ok(!c.nets.some(n=>n.k === 'v4:' + NEW) && c.nets.some(n=>n.k === 'v4:' + FAC), 'the TV\'s old number goes after 3 days, the admin\'s stays 30', c.nets);
  // the admin's buttons
  T = Date.UTC(2027, 0, 8, 5, 0); await mark('f1', '122.161.9.9'); await mark('f2', '122.161.9.9');
  ok(await err(wifi('a1', FAC, { a:'addTry', k:'v4:1.1.1.1' })) === 'not-found', 'only a number from the list can be added');
  r = await wifi('a1', FAC, { a:'addTry', k:'v4:122.161.9.9' }); ok(r.nets[0].k === 'v4:122.161.9.9' && !r.tries.some(x=>x.k === 'v4:122.161.9.9'), '"This is our Wi-Fi" on a refused try');
  r = await mark('f2', '122.161.9.9'); ok(r.ok, 'then they pass', r);
  r = await wifi('a1', FAC, { a:'del', k:'v4:122.161.9.9' }); ok(!r.nets.some(n=>n.k === 'v4:122.161.9.9'), 'admin removes one');
  r = await wifi('a1', FAC, { a:'clearTries' }); ok(r.tries.length === 0, 'list cleared');
  r = await wifi('a1', FAC, { a:'tvok', h:r.tvs[0].h, ok:false }); ok(r.tvs.length === 0, 'TV removed');
  ok(await err(wifi('a1', FAC, { a:'x' })) === 'invalid-argument', 'unknown action refused');
  // Google puts one more hop in front of us: the count from the admin's own request is used
  await wifi('a1', `${FAC}, 35.191.0.1`, { a:'set' }); T += DAY();
  r = await mark('f1', `${FAC}, 35.191.0.1`); ok(r.ok, 'one more proxy: still the right address');
  r = await mark('f2', `${FAC}, ${HOME}, 35.191.0.1`); ok(r.why === 'wifi', 'and still not fooled by a made-up one', r);
  console.log(`ATTEND RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
function DAY(){ return 864e5; }
