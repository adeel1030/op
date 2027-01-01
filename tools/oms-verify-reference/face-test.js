// ROUND 209 -- attFace emulator test (copy to t/face.js; face.js + attend.js in ../functions/). Run from t/:
//   ../functions/node_modules/.bin/firebase emulators:exec --only firestore --project demo-oms "node face.js"
const path = require('path');
const M = p=>require(path.join(__dirname, '../functions/node_modules', p));
process.env.GCLOUD_PROJECT = 'demo-oms';
const admin = M('firebase-admin'); admin.initializeApp({ projectId:'demo-oms' });
const db = admin.firestore();
const { HttpsError } = M('firebase-functions/lib/v2/providers/https.js');
let T = Date.UTC(2026, 11, 30, 4, 45); // 10:15 AM IST
const requireAdmin = async req=>{ const s = await db.doc('users/' + req.auth.uid).get(); if((s.data() || {}).role !== 'admin') throw new HttpsError('permission-denied', 'Only admin can do this.'); return req.auth.uid; };
const F = require('../functions/face.js')(db, requireAdmin, ()=>T)._t, A = require('../functions/attend.js')(db, requireAdmin, ()=>T)._t;
let pass = 0, fail = 0; const ok = (c, m, i)=>{ if(c){ pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m, i === undefined ? '' : JSON.stringify(i)); } };
const req = (u, data)=>({ auth:u ? { uid:u, token:{ username:u } } : null, data, rawRequest:{ headers:{ 'x-forwarded-for':'122.161.5.9' }, ip:'169.254.1.1' } });
const face = (u, data)=>F.attFace(req(u, data)), err = p=>p.then(()=>'', e=>e.code || String(e));
// made-up faces: a base direction per person, small noise per picture
let seed = 7; const rnd = ()=>{ seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff - .5; };
const unit = l=>{ const a = Array.from({ length:128 }, rnd), n = Math.sqrt(a.reduce((s, x)=>s + x * x, 0)); return a.map(x=>x / n * l); };
const add = (a, b)=>a.map((x, i)=>x + b[i]), enc = a=>{ const b = Buffer.alloc(512); a.forEach((x, i)=>b.writeFloatLE(x, i * 4)); return b.toString('base64'); };
const P = {}; ['f1','f2','p1','x1'].forEach(k=>{ P[k] = unit(1); });
const pic = (k, off)=>enc(add(P[k], unit(off == null ? .2 : off))), pics = (k, n)=>Array.from({ length:n }, ()=>pic(k));
const TVD = 'b'.repeat(32), day = '2026-12-30', at = u=>db.doc(`attendance/${u}__${day}`).get().then(s=>s.exists ? s.data() : null);
(async ()=>{
  for(const [u, r, x] of [['a1','admin'],['m1','manager'],['f1','filling'],['f2','filling'],['p1','packaging'],['tv1','sales',{ tvScreen:true }]]) await db.doc('users/' + u).set(Object.assign({ username:u, name:'N ' + u, role:r }, x));
  await db.doc('attendanceSettings/current').set({ selfMarkStart:'10:00', selfMarkEnd:'12:00', other:1 });
  // saving a face
  ok(await err(face(null, { a:'who' })) !== '' && await err(face('f1', { a:'enrol' })) === 'permission-denied' && await err(face('m1', { a:'remove', un:'f1' })) === 'permission-denied', 'only the admin saves / removes a face');
  ok(await err(face('a1', { a:'enrol', id:'f1', d:pics('f1', 5) })) === 'failed-precondition', 'not without the person agreeing');
  ok(await err(face('a1', { a:'enrol', id:'f1', agreed:true, d:pics('f1', 2) })) === 'invalid-argument' && await err(face('a1', { a:'enrol', id:'f1', agreed:true, d:['abc', 'x', 5] })) === 'invalid-argument', 'too few / broken numbers are refused');
  ok(await err(face('a1', { a:'enrol', id:'nobody', agreed:true, d:pics('f1', 5) })) === 'not-found' && await err(face('a1', { a:'enrol', id:'tv1', agreed:true, d:pics('f1', 5) })) === 'failed-precondition', 'an unknown login / the TV: refused');
  let r = await face('a1', { a:'enrol', id:'f1', agreed:true, d:pics('f1', 3).concat(pics('f2', 2)) }); ok(r.why === 'mixed', 'two people in one saving: refused', r);
  r = await face('a1', { a:'enrol', id:'f1', agreed:true, d:pics('f1', 5) }); ok(r.ok, 'saved', r);
  let s = (await db.doc('attendanceSettings/current').get()).data(); ok(s.faceUsers.f1.at === T && s.other === 1 && !JSON.stringify(s).includes(P.f1[0]), 'the settings get the name only, the rest stays', s);
  r = await face('a1', { a:'enrol', id:'f2', agreed:true, d:pics('f1', 5) }); ok(r.why === 'like' && r.name === 'N f1', 'the same face under another name: refused, says who', r);
  r = await face('a1', { a:'enrol', id:'f2', agreed:true, d:pics('f2', 5) }); ok(r.ok, 'the second person');
  r = await face('a1', { a:'who', d:[pic('f2')] }); ok(r.ok && r.username === 'f2' && r.k < .48 && !await at('f2'), '"whose face is this" names, marks nothing', r);
  r = await face('a1', { a:'who', d:[pic('x1')] }); ok(r.why === 'unknown', 'a stranger is not named', r);
  // the TV
  ok(await err(face('f1', { a:'mark', dev:TVD, d:[pic('f1')] })) === 'permission-denied', 'a staff login cannot act as the TV');
  r = await face('tv1', { a:'tv', dev:TVD }); ok(r.why === 'tv', 'a TV the admin has not allowed: no');
  await A.attWifi(req('tv1', { a:'tv', dev:TVD })); let c = await A.attWifi(req('a1', { a:'get' })); await A.attWifi(req('a1', { a:'tvok', h:c.tvs[0].h, ok:true }));
  r = await face('tv1', { a:'tv', dev:TVD }); ok(r.ok, 'allowed: yes');
  r = await face('tv1', { a:'mark', dev:TVD, d:[pic('f1')] }); ok(r.why === 'off' && !await at('f1'), 'the switch is off: nothing is marked', r);
  await db.doc('attendanceSettings/current').set({ faceOn:true }, { merge:true });
  r = await face('tv1', { a:'mark', dev:'c'.repeat(32), d:[pic('f1')] }); ok(r.why === 'tv' && !await at('f1'), 'the TV login on another device: refused');
  r = await face('tv1', { a:'mark', dev:TVD, d:[pic('f1'), pic('f1')] }); let a = await at('f1');
  ok(r.ok && r.name === 'N f1' && a.type === 'present' && a.face === true && a.username === 'f1' && a.timestamp === T && a.id === 'f1__' + day && !a.markedByAdmin, 'marked present, at the server\'s time', a);
  T += 60000; r = await face('tv1', { a:'mark', dev:TVD, d:[pic('f1')] }); ok(r.why === 'already' && r.name === 'N f1' && r.entry.timestamp === T - 60000 && (await at('f1')).timestamp === T - 60000, 'a second time changes nothing');
  r = await face('tv1', { a:'mark', dev:TVD, d:[pic('x1')] }); ok(r.why === 'unknown', 'a stranger: not marked');
  r = await face('tv1', { a:'mark', dev:TVD, d:[enc(P.f1.map((x, i)=>(x + P.f2[i]) / 2 ))] }); ok(r.why === 'unsure' || r.why === 'unknown', 'halfway between two people: not marked', r);
  r = await face('tv1', { a:'mark', dev:TVD, d:[pic('f2'), pic('x1')] }); ok(!r.ok && !await at('f2'), 'two different faces in one try: not marked', r);
  await db.doc('attendance/f2__' + day).set({ username:'f2', type:'absent', selfAbsent:true, timestamp:777 });
  r = await face('tv1', { a:'mark', dev:TVD, d:[pic('f2')] }); ok(r.ok && (await at('f2')).type === 'present' && (await at('f2')).wasAbsent === 777, 'said not coming, stands at the camera: present', r); // ROUND 212
  await db.doc('attendance/f2__' + day).set({ username:'f2', type:'absent', markedByAdmin:true });
  r = await face('tv1', { a:'mark', dev:TVD, d:[pic('f2')] }); ok(r.why === 'already' && r.entry.type === 'absent' && (await at('f2')).type === 'absent', 'marked absent by the admin: stays');
  await db.doc('attendance/f2__' + day).delete();
  T += 3 * 3600e3; r = await face('tv1', { a:'mark', dev:TVD, d:[pic('f2')] }); ok(r.why === 'window' && !await at('f2'), 'after the marking time: no'); T -= 3 * 3600e3;
  await db.doc('users/f2').set({ leftOn:'2026-12-29' }, { merge:true }); r = await face('tv1', { a:'mark', dev:TVD, d:[pic('f2')] }); ok(r.why === 'notstaff' && !await at('f2'), 'left yesterday: no');
  await db.doc('users/f2').delete(); r = await face('tv1', { a:'mark', dev:TVD, d:[pic('f2')] }); ok(r.why === 'unknown', 'login deleted: no');
  // the photo of the day
  const J = n=>Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(n, 7)]).toString('base64'), photo = u=>db.doc('attPhotos/' + u).get().then(x=>x.exists ? x.data() : null);
  ok(!a.photo && !await photo('f1'), 'a mark without a photo works as before');
  const again = async p=>{ await db.doc('attendance/f1__' + day).delete(); return face('tv1', { a:'mark', dev:TVD, d:[pic('f1')], p }); };
  await db.doc('attPhotos/old1').set({ day:'2026-12-29', p:'x' });
  r = await again(J(9000)); let q = await photo('f1'); ok(r.ok && r.entry.photo === true && !r.entry.p && !JSON.stringify(await at('f1')).includes('/9j/') && q.day === day && q.p === J(9000), 'the photo is kept apart from the record', Object.keys(r.entry));
  ok(!await photo('old1'), "yesterday's photo that was left over is deleted at the first mark");
  r = await face('a1', { a:'photo', un:'f1' }); ok(r.ok && r.p === J(9000) && r.name === 'N f1' && r.at === T, 'the admin sees it');
  ok(await err(face('m1', { a:'photo', un:'f1' })) === 'permission-denied' && await err(face('f1', { a:'photo', un:'f1' })) === 'permission-denied', 'nobody else does'); ok(!(await face('a1', { a:'photo', un:'zz' })).ok && !(await face('a1', { a:'photo' })).ok, 'no photo: says so');
  await db.doc('attPhotos/f1').delete(); for(const bad of ['<script>' + 'a'.repeat(900), J(60000), 5, 'AAAA' + J(900)]){ r = await again(bad); if(!r.ok || r.entry.photo || await photo('f1')) ok(false, 'not a small JPEG: the mark counts, nothing is kept', String(bad).slice(0, 20)); } ok(r.ok && !await photo('f1'), 'not a small JPEG: the mark counts, nothing is kept');
  await again(J(5000)); r = await face('tv1', { a:'mark', dev:TVD, d:[pic('f1')], p:J(6000) }); ok(r.why === 'already' && (await photo('f1')).p === J(5000), 'already marked: the first photo stays');
  T += 86400e3; ok(!(await face('a1', { a:'photo', un:'f1' })).ok, 'the next day it is not shown any more'); T -= 86400e3;
  await db.doc('attPhotos/p1').set({ day, p:'x' }); ok(await F.cleanNight() === 2 && !(await db.collection('attPhotos').get()).size && await F.cleanNight() === 0, 'at night all of them are deleted'); ok(!!(await at('f1')), 'the attendance itself stays'); await again(J(5000));
  // removing
  r = await face('a1', { a:'remove', un:'f1' }); s = (await db.doc('attendanceSettings/current').get()).data(); const fs = (await db.doc('attWifiServer/faces').get()).data();
  ok(r.ok && !s.faceUsers.f1 && s.faceUsers.f2 && !fs.m.f1 && fs.m.f2, 'removed: name and numbers are gone, the others stay', Object.keys(fs.m));
  ok(!await photo('f1'), 'the photo of today too'); r = await face('a1', { a:'who', d:[pic('f1')] }); ok(r.why === 'unknown', 'and no longer recognised');
  r = await face('a1', { a:'enrol', id:'p1', agreed:true, d:pics('p1', 5) }); ok(r.ok && await err(face('a1', { a:'zz' })) === 'invalid-argument', 'an unknown action is refused');
  // ROUND 217: test faces (a name, no login)
  P.t1 = unit(1); const cfg = ()=>db.doc('attendanceSettings/current').get().then(x=>x.data()), nAtt = ()=>db.collection('attendance').get().then(x=>x.size);
  ok(await err(face('m1', { a:'enrol', test:'Test 1', agreed:true, d:pics('t1', 5) })) === 'permission-denied' && await err(face('a1', { a:'enrol', test:'Test 1', d:pics('t1', 5) })) === 'failed-precondition', 'test face: only the admin, and the person agrees');
  ok(await err(face('a1', { a:'enrol', test:'  ', agreed:true, d:pics('t1', 5) })) === 'invalid-argument', 'test face: a name is needed');
  r = await face('a1', { a:'enrol', test:' Test 1 ', agreed:true, d:pics('t1', 5) }); s = await cfg(); let fm = (await db.doc('attWifiServer/faces').get()).data().m;
  ok(r.ok && r.slug === 'test-1' && s.faceTests['test-1'].name === 'Test 1' && !s.faceUsers['test:test-1'] && fm['test_test-1'].t === 1 && fm['test_test-1'].un === 'test:test-1', 'test face saved with its name, the TV does not wait for it', r);
  let n0 = await nAtt(); r = await face('tv1', { a:'mark', dev:TVD, d:[pic('t1'), pic('t1')] }); ok(r.ok && r.test === true && r.name === 'Test 1' && !r.entry && await nAtt() === n0, 'the TV recognises it and writes no attendance', r);
  r = await face('a1', { a:'who', d:[pic('t1')] }); ok(r.ok && r.name === 'Test 1', 'whose face is this: the test name');
  r = await face('a1', { a:'enrol', test:'Admin', agreed:true, d:pics('p1', 5) }); ok(r.why === 'like' && r.name === 'N p1', 'a face already saved for somebody: refused');
  T += 3 * 3600e3; r = await face('tv1', { a:'mark', dev:TVD, d:[pic('t1')] }); ok(r.why === 'window', 'after the marking time: no answer for a test face either');
  await db.doc('attendanceSettings/current').set({ faceTestUntil:T + 600000 }, { merge:true }); r = await face('tv1', { a:'mark', dev:TVD, d:[pic('t1')] }); const r2 = await face('tv1', { a:'mark', dev:TVD, d:[pic('p1')] });
  ok(r.ok && r.test && r2.why === 'window' && await nAtt() === n0, 'test time on: a test face is answered, a real face still not after the marking time', [r, r2]);
  T -= 3 * 3600e3; await db.doc('attendanceSettings/current').set({ faceTestUntil:0 }, { merge:true });
  for(let i = 2; i <= 6; i++){ P['t' + i] = unit(1); r = await face('a1', { a:'enrol', test:'Test ' + i, agreed:true, d:pics('t' + i, 5) }); if(!r.ok) ok(false, 'test ' + i, r); }
  P.t7 = unit(1); r = await face('a1', { a:'enrol', test:'Test 7', agreed:true, d:pics('t7', 5) }); ok(r.why === 'full', 'at most 6 test faces', r);
  r = await face('a1', { a:'remove', un:'test:test-1' }); s = await cfg(); fm = (await db.doc('attWifiServer/faces').get()).data().m;
  ok(r.ok && !s.faceTests['test-1'] && s.faceTests['test-2'] && !fm['test_test-1'] && fm['test_test-2'] && s.faceUsers.p1, 'a test face removed: only that one', Object.keys(s.faceTests));
  for(let i = 2; i <= 6; i++) await face('a1', { a:'remove', un:'test:test-' + i });
  // ROUND 218: learning the TV, the log of tries, saving a face at the TV
  const fm2 = ()=>db.doc('attWifiServer/faces').get().then(x=>x.data().m), logs = async ()=>(await face('a1', { a:'log' })).l, dayDel = u=>db.doc(`attendance/${u}__${day}`).delete();
  for(const u of ['l1','q1','z1','z2']){ P[u] = unit(1); await db.doc('users/' + u).set({ username:u, name:'N ' + u, role:'filling' }); }
  r = await face('a1', { a:'enrol', id:'l1', agreed:true, d:pics('l1', 5) }); ok(r.ok && !r.name && Array.isArray((await fm2()).l1.l) && !(await fm2()).l1.l.length, 'saved: nothing learned yet, the answer as before', r);
  r = await face('tv1', { a:'mark', dev:TVD, d:[pic('l1', .1), pic('l1', .1)] }); let L = (await fm2()).l1.l;
  ok(r.ok && L.length === 1 && F.vec(L[0]), 'a clear mark keeps one picture of the TV', L.length);
  await dayDel('l1'); r = await face('tv1', { a:'mark', dev:TVD, d:[pic('l1', .42)] }); ok(r.ok && (await fm2()).l1.l.length === 1, 'a less clear mark: marked, nothing learned', r);
  let last = ''; for(let i = 0; i < 5; i++){ await dayDel('l1'); last = pic('l1', .1); await face('tv1', { a:'mark', dev:TVD, d:[last] }); }
  L = (await fm2()).l1.l; ok(L.length === 4 && L[3] === last, 'at most the last 4 are kept', L.length);
  r = await face('a1', { a:'enrol', id:'l1', agreed:true, d:pics('l1', 5) }); ok(r.ok && !(await fm2()).l1.l.length, 'saved again: the learned ones go');
  const sh = unit(.5), tvq = ()=>enc(add(add(P.q1, sh), unit(.1)));
  await face('a1', { a:'enrol', id:'q1', agreed:true, d:pics('q1', 5) }); r = await face('a1', { a:'who', d:[tvq()] }); ok(r.why === 'unknown', "the TV's camera far from the saved face: not recognised", r);
  await db.doc('attWifiServer/faces').set({ m:{ q1:{ l:[tvq(), tvq()] } } }, { merge:true }); r = await face('a1', { a:'who', d:[tvq()] }); ok(r.ok && r.username === 'q1', 'with learned pictures of the TV: recognised', r);
  // ROUND 219: one picture, the blink check after the mark
  await db.doc('attWifiServer/faceLog').delete(); await dayDel('p1');
  r = await face('tv1', { a:'mark', dev:TVD, d:[pic('p1')], ms:430 }); let E = await at('p1'); ok(r.ok && E.face && !E.live, 'one picture marks; no blink yet: nothing said', E);
  r = await face('tv1', { a:'live', dev:TVD, un:'p1', ok:false, ms:430 }); E = await at('p1'); let G0 = await logs();
  ok(r.ok && E.live.ok === false && E.live.at === T && G0.length === 1 && G0[0].w === 'live' && G0[0].n === 'N p1' && G0[0].ms === 430, 'no blink: kept on the mark, a line in the log', [E.live, G0]);
  r = await face('tv1', { a:'live', dev:TVD, un:'p1', ok:true }); ok(!r.ok && (await at('p1')).live.ok === false, 'said once: not changed later');
  await dayDel('p1'); r = await face('tv1', { a:'mark', dev:TVD, d:[pic('p1')], lv:1 }); E = await at('p1'); ok(r.ok && E.live.ok === true, 'a blink seen before the mark goes with it', E.live);
  await dayDel('p1'); await face('tv1', { a:'mark', dev:TVD, d:[pic('p1')] }); T += 181000; r = await face('tv1', { a:'live', dev:TVD, un:'p1', ok:true }); ok(!r.ok && !(await at('p1')).live, 'after 3 minutes: not kept'); T -= 181000;
  r = await face('tv1', { a:'live', dev:TVD, un:'p1', ok:true }); ok(r.ok && (await at('p1')).live.ok === true, 'within 3 minutes: kept');
  await db.doc(`attendance/f2__${day}`).set({ username:'f2', type:'present', markedAt:T, timestamp:T }); r = await face('tv1', { a:'live', dev:TVD, un:'f2', ok:false }); ok(!r.ok && !(await at('f2')).live, 'not a mark by face: untouched'); await dayDel('f2');
  ok(await err(face('f1', { a:'live', dev:TVD, un:'p1', ok:true })) === 'permission-denied' && (await face('tv1', { a:'live', dev:'c'.repeat(32), un:'p1', ok:false })).why === 'tv' && !(await face('tv1', { a:'live', dev:TVD, un:'../x', ok:false })).ok, 'only the allowed TV, a plain name');
  r = await face('tv1', { a:'stuck', dev:TVD, step:'blink', d:[pic('p1')], ms:900 }); G0 = await logs(); ok(G0[G0.length - 1].s === 'blink' && G0[G0.length - 1].ms === 900, 'stuck waiting for a blink: in the log', G0[G0.length - 1]);
  r = await face('tv1', { a:'mark', dev:TVD, d:[pic('x1')], ms:700 }); G0 = await logs(); ok(r.why === 'unknown' && G0[G0.length - 1].ms === 700, 'not recognised: the TV speed in the log');
  await dayDel('p1');
  // the log
  await db.doc('attWifiServer/faceLog').delete();
  r = await face('tv1', { a:'mark', dev:TVD, d:[enc(add(P.q1, unit(.62)))] }); let G = await logs();
  ok(r.why === 'unknown' && G.length === 1 && G[0].w === 'unknown' && G[0].n === 'N q1' && G[0].k > .48 && G[0].at === T, 'not recognised: in the log with the nearest name', G);
  r = await face('tv1', { a:'stuck', dev:TVD, step:'turn', d:[pic('p1'), pic('p1')], tf:3, nf:1, sec:31 }); G = await logs();
  ok(r.ok && G.length === 2 && G[1].w === 'stuck' && G[1].s === 'turn' && G[1].n === 'N p1' && G[1].tf === 3 && G[1].nf === 1 && G[1].sec === 31, 'stuck on the TV: who and where', G[1]);
  await face('tv1', { a:'stuck', dev:TVD, step:'<b>', d:[] }); await face('tv1', { a:'stuck', dev:TVD, step:'far', d:[pic('x1')] }); G = await logs();
  ok(G[2].s === 'front' && G[2].n === '' && G[3].s === 'far' && G[3].n === '', 'no picture / a stranger: no name', G.slice(2));
  ok(await err(face('f1', { a:'stuck', dev:TVD, d:[] })) === 'permission-denied' && (await face('tv1', { a:'stuck', dev:'c'.repeat(32), d:[] })).why === 'tv' && (await logs()).length === 4, 'only the allowed TV writes the log');
  ok(await err(face('m1', { a:'log' })) === 'permission-denied', 'only the admin reads the log');
  for(let i = 0; i < 64; i++) await face('tv1', { a:'stuck', dev:TVD, step:'front', d:[] }); ok((await logs()).length === 60, 'the log keeps the last 60');
  T += 86400e3; ok((await logs()).length === 0, 'the next day the log starts empty'); T -= 86400e3;
  // saving a face at the TV
  const job = x=>db.doc('attendanceSettings/current').set({ faceEnrol:Object.assign({ at:T, until:T + 180000, by:'a1', id:null, test:null, done:null, last:null }, x) }, { merge:true }), tvE = (d, x)=>face('tv1', Object.assign({ a:'enrol', tv:true, dev:TVD, at:T, d }, x));
  await db.doc('attendanceSettings/current').set({ faceEnrol:null }, { merge:true });
  r = await tvE(pics('z1', 5)); ok(r.why === 'nojob' && !(await fm2()).z1, 'no job from the admin: nothing saved', r);
  await job({ id:'z1', name:'N z1' });
  ok((await tvE(pics('z1', 5), { at:T - 1 })).why === 'nojob', 'another job: no');
  ok(await err(face('f1', { a:'enrol', tv:true, dev:TVD, at:T, d:pics('z1', 5) })) === 'permission-denied' && (await tvE(pics('z1', 5), { dev:'c'.repeat(32) })).why === 'tv', 'only the allowed TV');
  T += 181000; ok((await tvE(pics('z1', 5))).why === 'nojob', 'after 3 minutes: no'); T -= 181000;
  r = await tvE(pics('z1', 2)); s = await cfg(); ok(r.why === 'unclear' && s.faceEnrol.last.why === 'unclear' && s.faceEnrol.until > T, 'too few pictures: said, the job stays open', s.faceEnrol);
  r = await tvE(pics('p1', 5)); s = await cfg(); ok(r.why === 'like' && r.name === 'N p1' && s.faceEnrol.last.why === 'like' && !(await fm2()).z1, "somebody else's face: refused", r);
  r = await tvE(pics('z1', 5)); s = await cfg(); let z = (await fm2()).z1;
  ok(r.ok && r.name === 'N z1' && s.faceEnrol.done.ok && s.faceEnrol.until === 0 && s.faceUsers.z1.at === T && z.by === 'tv:a1' && z.agreed === T && z.d.length === 5, 'saved at the TV for the login of the job', [s.faceEnrol, z.by]);
  ok((await tvE(pics('z2', 5))).why === 'nojob' && !(await fm2()).z2, 'a job is used once');
  T += 1000; await job({ test:'Admin', name:'Admin' }); r = await tvE(pics('z2', 5)); s = await cfg(); ok(r.ok && s.faceTests.admin.name === 'Admin' && (await fm2()).test_admin.t === 1, 'a test face at the TV', r);
  await face('a1', { a:'remove', un:'test:admin' }); T -= 1000;
  await db.doc('attendanceSettings/current').set({ faceEnrol:{ at:T + 5, until:T + 180000, id:'z2', test:null, name:'N z2', by:'a1' } }, { merge:true }); r = await face('tv1', { a:'enrol', tv:true, dev:TVD, at:T + 5, d:pics('z2', 5) }); ok(r.ok && r.name === 'N z2', 'a new job over an old done one (merged): works', r); await face('a1', { a:'remove', un:'z2' });
  await db.doc('attendanceSettings/current').set({ faceOn:false }, { merge:true }); await job({ id:'z2', name:'N z2' }); ok((await tvE(pics('z2', 5))).why === 'nojob', 'the face switch off: no'); await db.doc('attendanceSettings/current').set({ faceOn:true, faceEnrol:null }, { merge:true });
  // only at the camera
  await db.doc('attendanceSettings/current').set({ attCamOnly:true, attWifi:false }, { merge:true });
  const ph = u=>A.attMark(req(u, { step:'mark', dev:'dev-of-' + u + '-0123456789' }));
  r = await ph('p1'); ok(r.why === 'cam' && !await at('p1'), 'camera only: the phone is refused', r);
  await db.doc('users/s1').set({ username:'s1', name:'S', role:'sales' }); r = await ph('s1'); ok(r.off === true, 'sales are free');
  await db.doc('attendanceSettings/current').set({ faceOn:false }, { merge:true }); r = await ph('p1'); ok(r.off === true, 'the face switch off: phones as before');
  console.log(`FACE RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
