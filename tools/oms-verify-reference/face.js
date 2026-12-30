// M A Products INDIA -- ROUND 209: attendance by face, at the webcam of the factory TV.
//   attFace (admin)     enrol / remove / who (whose face is this? marks nothing)
//           (TV login)  tv (may this TV do it?) / mark (whose face is this -> writes the attendance record)
// A face is kept as numbers only (a few times 128 numbers; no photo, no video), in attWifiServer/faces, which nobody can read:
// the TV sends the numbers of the face it sees, the comparing is done here. Who has a face saved (names only) is in
// attendanceSettings/current.faceUsers, so the app knows for whom the TV has to wait.
// Only a TV the admin has allowed (the same list as the factory Wi-Fi, attWifiServer/config.tvs) can mark.
'use strict';
const crypto = require('crypto');
const { onCall, HttpsError } = require('firebase-functions/v2/https');

const DEF = { selfMarkStart:'10:00', selfMarkEnd:'12:00' }; // the same defaults as the app
const SAME = 0.48;    // farther than this = somebody else (0.6 is the model's own limit; ours is stricter)
const CLEAR = 0.04;   // the next person must be at least this much farther, else "not sure"
const LIKE = 0.42;    // a new face this close to somebody else's saved one is refused
const MAX_PEOPLE = 80;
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

module.exports = (db, requireAdmin, clock)=>{
  const now = clock || (()=>Date.now()), admin = require('firebase-admin'), del = ()=>admin.firestore.FieldValue.delete();
  const cfgRef = db.collection('attWifiServer').doc('config'), faceRef = db.collection('attWifiServer').doc('faces');
  const setRef = db.collection('attendanceSettings').doc('current');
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

  async function mark(d){
    const t = now(), day = dayIST(t), st = Object.assign({}, DEF, (await setRef.get()).data() || {}), m = minIST(t);
    if(st.faceOn !== true) return { ok:false, why:'off' };
    if(m < hhmm(st.selfMarkStart) || m > hhmm(st.selfMarkEnd)) return { ok:false, why:'window' };
    const r = match(faces(await faceRef.get()), vecs(d.d, 1, 3));
    if(!r.p) return { ok:false, why:r.why };
    const us = await db.collection('users').doc(r.p.id).get(), u = us.exists ? us.data() : null;
    if(!u || str(u.username, 80) !== r.p.un) return { ok:false, why:'unknown' }; // that login was deleted
    if((u.joinedOn && day < u.joinedOn) || (u.leftOn && day > u.leftOn)) return { ok:false, why:'notstaff', name:str(u.name || r.p.un, 80) };
    const id = r.p.un + '__' + day, ref = db.collection('attendance').doc(id), name = str(u.name || r.p.un, 80);
    const entry = { id, username:r.p.un, name, type:'present', lat:null, lng:null, timestamp:t, note:'', fieldLocation:'', markedAt:t, face:true };
    return db.runTransaction(async tx=>{
      const a = await tx.get(ref);
      if(a.exists) return { ok:false, why:'already', name, username:r.p.un, entry:a.data() };
      tx.set(ref, entry); return { ok:true, name, username:r.p.un, entry };
    });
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
    if(d.a === 'enrol'){
      if(d.agreed !== true) throw new HttpsError('failed-precondition', 'The person has to agree first.');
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
        tx.set(setRef, { faceUsers:{ [un]:del() } }, { merge:true });
        return { ok:true };
      });
    }
    throw new HttpsError('invalid-argument', 'unknown action');
  }
  return { attFace:onCall(attFace), _t:{ attFace, vec, dist, match } };
};
