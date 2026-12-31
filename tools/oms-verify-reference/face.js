// M A Products INDIA -- ROUND 209: attendance by face, at the webcam of the factory TV.
//   attFace (admin)     enrol / remove / who (whose face is this? marks nothing) / photo (today's photo of one person)
//           (TV login)  tv (may this TV do it?) / mark (whose face is this -> writes the attendance record)
// A face is kept as numbers only (a few times 128 numbers; no photo, no video), in attWifiServer/faces, which nobody can read:
// the TV sends the numbers of the face it sees, the comparing is done here. Who has a face saved (names only) is in
// attendanceSettings/current.faceUsers, so the app knows for whom the TV has to wait.
// ROUND 210 -- "aj ka photo b save kro or End of the Day delete krdo": a mark brings one small photo (about 10 KB), kept in
// attPhotos/{username}: one per person, so it can never grow. attPhotoClean deletes all of them at 11:55 PM; the first marks of
// a new day delete older ones too, should a night have been missed. Nobody can read attPhotos; the admin asks this function.
// ROUND 217 -- "Kuch faces test k liye b add kro, jese Admin, test 1, test 2 ... nam likhne ka option": a test face has a name and no
// login (id test_<slug>, un test:<slug>, t:1). A mark finds it like any face but writes nothing: { ok:true, test:true, name }.
// Its name is in attendanceSettings/current.faceTests {slug:{name, at}} (not faceUsers, so the TV never waits for it). While the admin's
// faceTestUntil (time) has not passed, a test face is answered outside the marking time too.
// Only a TV the admin has allowed (the same list as the factory Wi-Fi, attWifiServer/config.tvs) can mark.
'use strict';
const crypto = require('crypto');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');

// ROUND 212: somebody who told us in the morning that they are not coming may still be marked present here; an admin's / manager's mark never gives way
const selfAbsent = x=>!!x && x.type === 'absent' && x.selfAbsent === true && x.markedByAdmin !== true;
const DEF = { selfMarkStart:'10:00', selfMarkEnd:'12:00' }; // the same defaults as the app
const SAME = 0.48;    // farther than this = somebody else (0.6 is the model's own limit; ours is stricter)
const CLEAR = 0.04;   // the next person must be at least this much farther, else "not sure"
const LIKE = 0.42;    // a new face this close to somebody else's saved one is refused
const MAX_PEOPLE = 80;
const MAX_TESTS = 6;
const slugOf = n=>String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
const MAX_PHOTO = 56000; // base64 characters, about 42 KB
const sha = s=>crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 32);
const ist = ms=>new Date(ms + 330 * 60000);
const dayIST = ms=>ist(ms).toISOString().slice(0, 10);
const minIST = ms=>{ const d = ist(ms); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
const hhmm = s=>{ const p = String(s || '0:0').split(':'); return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0); };
const str = (v, n)=>String(v == null ? '' : v).slice(0, n);

// 128 little-endian floats as base64 -> array; null = not a face's numbers
function vec(s){
  if(typeof s !== 'string' || s.length < 680 || s.length > 700) return null;
  const b = Buffer.from(s, 'base64'); if(b.length !== 512) return null;
  const a = []; let n = 0;
  for(let i = 0; i < 128; i++){ const x = b.readFloatLE(i * 4); if(!Number.isFinite(x)) return null; a.push(x); n += x * x; }
  n = Math.sqrt(n); return n > 0.3 && n < 5 ? a : null;
}
const dist = (a, b)=>{ let s = 0; for(let i = 0; i < 128; i++){ const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s); };
// how far a person is from the faces just seen: the average over them of that person's nearest saved one
function far(p, seen){ const own = (p.d || []).map(vec).filter(Boolean); return own.length ? seen.reduce((s, v)=>s + Math.min(...own.map(o=>dist(o, v))), 0) / seen.length : 9; }
function match(m, seen){
  const l = Object.keys(m).map(k=>({ p:m[k], k:far(m[k], seen) })).sort((a, b)=>a.k - b.k), a = l[0], b = l[1];
  if(!a || a.k > SAME) return { why:'unknown' };
  if(b && b.k - a.k < CLEAR) return { why:'unsure' };
  return { p:a.p, k:Math.round(a.k * 100) / 100 };
}

const jpg = s=>typeof s === 'string' && s.length > 400 && s.length <= MAX_PHOTO && /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(s) ? s : ''; // a JPEG as base64, else nothing

module.exports = (db, requireAdmin, clock)=>{
  const now = clock || (()=>Date.now()), admin = require('firebase-admin'), del = ()=>admin.firestore.FieldValue.delete();
  const cfgRef = db.collection('attWifiServer').doc('config'), faceRef = db.collection('attWifiServer').doc('faces');
  const setRef = db.collection('attendanceSettings').doc('current');
  const photos = db.collection('attPhotos');
  const faces = s=>(s.exists && s.data().m) || {};
  const vecs = (l, min, max)=>{ const v = (Array.isArray(l) ? l : []).slice(0, max).map(vec).filter(Boolean); if(v.length < min) throw new HttpsError('invalid-argument', 'The face was not read clearly.'); return v; };

  async function tvLogin(req){
    if(!req.auth) throw new HttpsError('unauthenticated', 'Please log in.');
    const uid = req.auth.uid, un = (req.auth.token && req.auth.token.username) || uid;
    let u = await db.collection('users').doc(uid).get();
    if(!u.exists && un !== uid) u = await db.collection('users').doc(un).get();
    const d = u.exists ? u.data() : {};
    if(!(d.role === 'factory_tv' || d.tvScreen)) throw new HttpsError('permission-denied', 'Only the factory TV does this.');
  }
  async function tvAllowed(dev){ dev = str(dev, 80); if(dev.length < 32) return false; const c = await cfgRef.get(), h = sha(dev); return ((c.exists && c.data().tvs) || []).some(x=>x.h === h && x.ok === true); }

  async function clean(before){ // the photos of the days before this one
    const q = await photos.where('day', '<', before).get(); if(q.empty) return 0;
    const b = db.batch(); q.docs.forEach(x=>b.delete(x.ref)); await b.commit(); return q.size;
  }
  async function mark(d){
    const t = now(), day = dayIST(t), st = Object.assign({}, DEF, (await setRef.get()).data() || {}), m = minIST(t);
    if(st.faceOn !== true) return { ok:false, why:'off' };
    const testing = Number(st.faceTestUntil) > t, shut = m < hhmm(st.selfMarkStart) || m > hhmm(st.selfMarkEnd);
    if(shut && !testing) return { ok:false, why:'window' };
    const r = match(faces(await faceRef.get()), vecs(d.d, 1, 3));
    if(r.p && r.p.t) return { ok:true, test:true, name:str(r.p.name, 80), k:r.k }; // ROUND 217: a test face, nothing is written
    if(shut) return { ok:false, why:'window' };
    if(!r.p) return { ok:false, why:r.why };
    const us = await db.collection('users').doc(r.p.id).get(), u = us.exists ? us.data() : null;
    if(!u || str(u.username, 80) !== r.p.un) return { ok:false, why:'unknown' }; // that login was deleted
    if((u.joinedOn && day < u.joinedOn) || (u.leftOn && day > u.leftOn)) return { ok:false, why:'notstaff', name:str(u.name || r.p.un, 80) };
    const id = r.p.un + '__' + day, ref = db.collection('attendance').doc(id), name = str(u.name || r.p.un, 80);
    const entry = { id, username:r.p.un, name, type:'present', lat:null, lng:null, timestamp:t, note:'', fieldLocation:'', markedAt:t, face:true }, ph = jpg(d.p);
    if(ph) entry.photo = true;
    const r2 = await db.runTransaction(async tx=>{
      const a = await tx.get(ref);
      if(a.exists && !selfAbsent(a.data())) return { ok:false, why:'already', name, username:r.p.un, entry:a.data() };
      if(a.exists) entry.wasAbsent = a.data().timestamp || t;
      tx.set(ref, entry); if(ph) tx.set(photos.doc(r.p.un), { day, at:t, name, p:ph }); return { ok:true, name, username:r.p.un, entry };
    });
    if(r2.ok) try{ await clean(day); }catch(e){ console.warn('old photos', e); }
    return r2;
  }
  async function attFace(req){
    const d = req.data || {};
    if(d.a === 'tv' || d.a === 'mark'){
      await tvLogin(req);
      if(!await tvAllowed(d.dev)) return { ok:false, why:'tv' };
      return d.a === 'tv' ? { ok:true } : mark(d);
    }
    const by = await requireAdmin(req);
    if(d.a === 'who'){
      const r = match(faces(await faceRef.get()), vecs(d.d, 1, 3));
      return r.p ? { ok:true, name:r.p.name, username:r.p.un, k:r.k } : { ok:false, why:r.why };
    }
    if(d.a === 'photo'){
      const s = d.un ? await photos.doc(str(d.un, 80)).get() : null, x = s && s.exists ? s.data() : null;
      return x && x.day === dayIST(now()) ? { ok:true, p:x.p, at:x.at, name:x.name } : { ok:false };
    }
    if(d.a === 'enrol'){
      if(d.agreed !== true) throw new HttpsError('failed-precondition', 'The person has to agree first.');
      if(typeof d.test === 'string'){ // ROUND 217: a test face, a name and no login
        const name = str(d.test.trim(), 40), slug = slugOf(name); if(!slug) throw new HttpsError('invalid-argument', 'Write a name.');
        const id = 'test_' + slug, un = 'test:' + slug, v = vecs(d.d, 3, 6), t = now();
        if(v.some(a=>v.some(b=>dist(a, b) > 0.6))) return { ok:false, why:'mixed' };
        return db.runTransaction(async tx=>{
          const m = faces(await tx.get(faceRef)), st = (await tx.get(setRef)).data() || {}, tests = st.faceTests || {};
          const other = Object.keys(m).filter(k=>k !== id).map(k=>m[k]).find(p=>far(p, v) < LIKE);
          if(other) return { ok:false, why:'like', name:other.name };
          if(!m[id] && (Object.keys(m).length >= MAX_PEOPLE || Object.keys(tests).length >= MAX_TESTS)) return { ok:false, why:'full' };
          tx.set(faceRef, { m:{ [id]:{ id, un, name, t:1, d:d.d.slice(0, 6), at:t, by:str(by, 80), agreed:t } } }, { merge:true });
          tx.set(setRef, { faceTests:{ [slug]:{ name, at:t } } }, { merge:true });
          return { ok:true, slug };
        });
      }
      const id = str(d.id, 128), us = id ? await db.collection('users').doc(id).get() : null, u = us && us.exists ? us.data() : null;
      if(!u || !u.username) throw new HttpsError('not-found', 'That login was not found.');
      if(u.role === 'factory_tv' || u.tvScreen) throw new HttpsError('failed-precondition', 'A TV has no face.');
      const v = vecs(d.d, 3, 6), un = str(u.username, 80), name = str(u.name || un, 80), t = now();
      if(v.some(a=>v.some(b=>dist(a, b) > 0.6))) return { ok:false, why:'mixed' };
      return db.runTransaction(async tx=>{
        const m = faces(await tx.get(faceRef));
        const other = Object.keys(m).filter(k=>k !== id).map(k=>m[k]).find(p=>far(p, v) < LIKE);
        if(other) return { ok:false, why:'like', name:other.name };
        if(!m[id] && Object.keys(m).length >= MAX_PEOPLE) return { ok:false, why:'full' };
        tx.set(faceRef, { m:{ [id]:{ id, un, name, d:d.d.slice(0, 6), at:t, by:str(by, 80), agreed:t } } }, { merge:true });
        tx.set(setRef, { faceUsers:{ [un]:{ at:t } } }, { merge:true });
        return { ok:true };
      });
    }
    if(d.a === 'remove'){
      const un = str(d.un, 80); if(!un) throw new HttpsError('invalid-argument', 'who?');
      return db.runTransaction(async tx=>{
        const m = faces(await tx.get(faceRef)), gone = {};
        Object.keys(m).filter(k=>m[k].un === un).forEach(k=>{ gone[k] = del(); });
        if(Object.keys(gone).length) tx.set(faceRef, { m:gone }, { merge:true });
        if(un.indexOf('test:') === 0) tx.set(setRef, { faceTests:{ [un.slice(5)]:del() } }, { merge:true }); // ROUND 217
        else { tx.set(setRef, { faceUsers:{ [un]:del() } }, { merge:true }); tx.delete(photos.doc(un)); }
        return { ok:true };
      });
    }
    throw new HttpsError('invalid-argument', 'unknown action');
  }
  // every night, also when the TV PC is off. Its own region: Cloud Scheduler is surely offered in Mumbai.
  const cleanNight = ()=>clean('9999');
  const attPhotoClean = onSchedule({ schedule:'55 23 * * *', timeZone:'Asia/Kolkata', region:'asia-south1', retryCount:3 }, async ()=>{ console.log('photos deleted:', await cleanNight()); });
  return { attFace:onCall(attFace), attPhotoClean, _t:{ attFace, vec, dist, match, clean, cleanNight } };
};
