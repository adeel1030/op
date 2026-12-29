// ROUND 205 -- attendance rule with the "factory Wi-Fi only" switch. Copy to t/at.js and attendance-rule.test.rules to t/at.rules. From t/:
//   ../functions/node_modules/.bin/firebase emulators:exec --only firestore --project demo-oms "node at.js"
const path = require('path'), fs = require('fs');
const M = p=>require(path.join(__dirname, '../functions/node_modules', p));
const { initializeTestEnvironment, assertSucceeds, assertFails } = M('@firebase/rules-unit-testing');
let pass = 0, fail = 0;
const ok = (c, m)=>{ if(c){ pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m); } };
const yes = p=>assertSucceeds(p).then(()=>1, ()=>0), no = p=>assertFails(p).then(()=>1, ()=>0);
(async ()=>{
  const env = await initializeTestEnvironment({ projectId:'demo-oms-at', firestore:{ host:'127.0.0.1', port:8085, rules: fs.readFileSync(path.join(__dirname, 'at.rules'), 'utf8') } });
  const raw = f=>env.withSecurityRulesDisabled(c=>f(c.firestore()));
  await raw(async db=>{ for(const [u, r] of [['a1','admin'],['m1','manager'],['f1','filling'],['p1','packaging'],['s1','sales']]) await db.doc('users/' + u).set({ role:r }); });
  const sw = on=>raw(db=>db.doc('attendanceSettings/current').set(on === null ? { selfMarkStart:'10:00' } : { attWifi:on }));
  const as = u=>env.authenticatedContext(u, { username:u }).firestore();
  let n = 0;
  const self = (u, x)=>as(u).doc(`attendance/${u}__d${++n}`).set(Object.assign({ username:u, type:'present', timestamp:1 }, x));
  const other = (by, u)=>as(by).doc(`attendance/${u}__d${++n}`).set({ username:u, type:'present', markedByAdmin:true, markedByUsername:by });
  ok(await yes(self('f1')), 'no settings yet: self-mark as before');
  await sw(null); ok(await yes(self('f1')) && await yes(self('s1')), 'switch never set: as before');
  await sw(false); ok(await yes(self('p1')), 'switch off: as before');
  await sw(true);
  ok(await no(self('f1')) && await no(self('p1')) && await no(self('m1')), 'switch on: filling / packing / manager cannot write their own mark');
  ok(await no(self('f1', { wifi:true })), 'a made-up "wifi" field does not help');
  ok(await yes(self('s1')), 'sales still can');
  ok(await yes(self('a1')), 'admin still can');
  ok(await yes(other('m1', 'f1')) && await yes(other('a1', 'p1')), 'manager / admin mark somebody else as before');
  ok(await no(other('m1', 'm1')) && await no(other('f1', 'p1')), 'a manager cannot mark themselves that way, staff nobody');
  await raw(db=>db.doc('attendance/f1__x').set({ username:'f1', type:'absent' }));
  ok(await no(as('f1').doc('attendance/f1__x').set({ username:'f1', type:'present' })) && await yes(as('a1').doc('attendance/f1__x').set({ username:'f1', type:'present', markedByAdmin:true })), 'a mark is changed by the admin only (as before)');
  await raw(db=>db.doc('attendance/f1__own').set({ username:'f1', type:'present', wifi:true }));
  const mg = t=>({ username:'f1', type:t, markedByAdmin:true, markedByUsername:'m1' }), own = as('m1').doc('attendance/f1__own');
  ok(await no(own.set(mg('absent'))) && await no(own.set(mg('halfday'))) && await no(own.update({ type:'absent' })) && await no(own.delete()), 'a manager cannot change or delete a mark the employee made');
  ok(await yes(as('a1').doc('attendance/f1__own').set({ username:'f1', type:'absent', markedByAdmin:true })), 'the admin can');
  ok(await no(as('a1').doc('attWifiServer/config').get()) && await no(as('f1').doc('attWifiServer/config').set({ nets:[] })), 'the Wi-Fi numbers are read / written by the server only');
  await env.cleanup();
  console.log(`RULES RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
