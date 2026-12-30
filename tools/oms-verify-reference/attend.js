// M A Products INDIA -- ROUND 205: attendance only from the factory's Wi-Fi.
// A web page cannot read the NAME of a Wi-Fi, but the server sees the internet connection a request comes from.
//   attMark  (every login)  step 'check' | 'mark'. Writes the attendance record itself; with the switch on, the
//            Firestore rules refuse a self-mark written by the phone (sales are free, admin / manager mark others as before).
//   attWifi  (admin)        get / set / del / tvok / addTry / clearTries
//            (TV login)     tv: the factory TV keeps the number current when the broadband company changes it.
// Everything is in attWifiServer/* (server only). The on / off switch is attendanceSettings/current.attWifi.
'use strict';
const crypto = require('crypto');
const { onCall, HttpsError } = require('firebase-functions/v2/https');

const DAY = 864e5, MAX_NETS = 12, MAX_TRIES = 25, MAX_TVS = 5;
// ROUND 212: somebody who told us in the morning that they are not coming may still be marked present here; an admin's / manager's mark never gives way
const selfAbsent = x=>!!x && x.type === 'absent' && x.selfAbsent === true && x.markedByAdmin !== true;
const DEF = { selfMarkStart:'10:00', selfMarkEnd:'12:00' }; // the same defaults as the app
const sha = s=>crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 32);
const ist = ms=>new Date(ms + 330 * 60000);
const dayIST = ms=>ist(ms).toISOString().slice(0, 10);
const minIST = ms=>{ const d = ist(ms); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
const hhmm = s=>{ const p = String(s || '0:0').split(':'); return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0); };
const str = (v, n)=>String(v == null ? '' : v).slice(0, n);

// 'v4:122.161.5.9' (the whole address) or 'v6:2401:4900:1c2a:5' (the first 64 bits: one home / office line). '' = not a public address.
function netKey(ip){
  let s = String(ip || '').trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/%.*$/, '');
  const m = /^(?:::ffff:)?(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
  if(m){
    const a = m.slice(1).map(Number);
    if(a.some(x=>x > 255)) return '';
    if(a[0] === 0 || a[0] === 10 || a[0] === 127 || a[0] >= 224 || (a[0] === 169 && a[1] === 254) || (a[0] === 192 && a[1] === 168) || (a[0] === 172 && a[1] >= 16 && a[1] <= 31) || (a[0] === 100 && a[1] >= 64 && a[1] <= 127)) return '';
    return 'v4:' + a.join('.');
  }
  if(!/^[0-9a-f:]+$/.test(s) || s.indexOf(':') < 0 || s.split('::').length > 2) return '';
  const two = s.split('::'), l = two[0] ? two[0].split(':') : [], r = two.length > 1 && two[1] ? two[1].split(':') : [];
  if(l.concat(r).some(x=>!/^[0-9a-f]{1,4}$/.test(x))) return '';
  const full = two.length > 1 ? l.concat(new Array(Math.max(0, 8 - l.length - r.length)).fill('0'), r) : l;
  if(full.length !== 8) return '';
  const h = full.map(x=>parseInt(x, 16));
  if(h[0] < 0x2000 || h[0] > 0x3fff) return ''; // public IPv6 only
  return 'v6:' + h.slice(0, 4).map(x=>x.toString(16)).join(':');
}
// Google adds the caller's address at the END of X-Forwarded-For; whatever a phone writes there itself comes before it.
// hop = how many addresses the admin's own request had when the Wi-Fi was set, so a made-up header never counts.
function ipsOf(req){ return String((req && req.headers && req.headers['x-forwarded-for']) || '').split(',').map(s=>s.trim()).filter(Boolean); }
function callerKey(req, hop){
  const list = ipsOf(req);
  if(!list.length) return netKey(req && req.ip);
  return netKey(list[Math.max(0, list.length - Math.max(1, Number(hop) || 1))]);
}

module.exports = (db, requireAdmin, clock)=>{
  const now = clock || (()=>Date.now());
  const cfgRef = db.collection('attWifiServer').doc('config'), devRef = db.collection('attWifiServer').doc('devs');
  const setRef = db.collection('attendanceSettings').doc('current');
  const cfgOf = s=>Object.assign({ hop:1, nets:[], tvs:[], tries:[] }, s.exists ? s.data() : {});

  async function who(req){
    if(!req.auth) throw new HttpsError('unauthenticated', 'Please log in.');
    const uid = req.auth.uid, un = (req.auth.token && req.auth.token.username) || uid;
    let u = await db.collection('users').doc(uid).get();
    if(!u.exists && un !== uid) u = await db.collection('users').doc(un).get();
    if(!u.exists) throw new HttpsError('permission-denied', 'This login was not found.');
    return { un, u:u.data() };
  }
  function addNet(nets, k, by, how, t){
    const old = nets.find(n=>n.k === k), row = Object.assign({}, old, { k, at:t, by, how: old && old.how !== 'tv' ? old.how : how });
    return [row].concat(nets.filter(n=>n.k !== k)).slice(0, MAX_NETS);
  }
  const altKeys = d=>(Array.isArray(d.alt) ? d.alt : []).slice(0, 4).map(x=>netKey(str(x, 60))).filter(Boolean);

  async function attMark(req){
    const d = req.data || {}, me = await who(req), t = now(), day = dayIST(t);
    const st = Object.assign({}, DEF, (await setRef.get()).data() || {});
    if(me.u.role === 'admin' || me.u.role === 'sales') return { off:true };
    if(st.faceOn === true && st.attCamOnly === true) return { ok:false, why:'cam' }; // ROUND 209 -- only at the camera of the factory TV
    if(st.attWifi !== true) return { off:true };
    const id = me.un + '__' + day, attRef = db.collection('attendance').doc(id);
    const m = minIST(t);
    if(m < hhmm(st.selfMarkStart) || m > hhmm(st.selfMarkEnd)) return { ok:false, why:'window' };
    const cur = await attRef.get();
    if(cur.exists && !selfAbsent(cur.data())) return { ok:false, why:'already', entry:cur.data() };
    const cfg = cfgOf(await cfgRef.get()), k = callerKey(req.rawRequest, cfg.hop);
    if(!k || !cfg.nets.some(n=>n.k === k)){
      await db.runTransaction(async tx=>{
        const c = cfgOf(await tx.get(cfgRef)), old = c.tries.find(x=>x.u === me.un && x.k === k && t - x.at < 6 * 3600e3);
        const row = { u:me.un, name:str(me.u.name || me.un, 60), k, at:t, n:(old ? old.n || 1 : 0) + 1 };
        if(old && t - old.at < 60000) return; // the same tap again: nothing new to write
        tx.set(cfgRef, { tries:[row].concat(c.tries.filter(x=>x !== old)).filter(x=>t - x.at < 14 * DAY).slice(0, MAX_TRIES) }, { merge:true });
      });
      return { ok:false, why:'wifi' };
    }
    if(d.step === 'check') return { ok:true };
    const dev = str(d.dev, 80), h = dev.length >= 16 ? sha(dev) : '';
    const num = (v, max)=>{ const n = Number(v); return Number.isFinite(n) && Math.abs(n) <= max ? n : 0; };
    const entry = { id, username:me.un, name:str(me.u.name || me.un, 80), type:'present', lat:num(d.lat, 90), lng:num(d.lng, 180), timestamp:t, note:str(d.note, 60), fieldLocation:'', markedAt:t, wifi:true };
    return db.runTransaction(async tx=>{
      const a = await tx.get(attRef), ds = await tx.get(devRef);
      if(a.exists && !selfAbsent(a.data())) return { ok:false, why:'already', entry:a.data() };
      const dd = ds.exists && ds.data().day === day ? ds.data() : { day, m:{} };
      const other = h && dd.m[h];
      if(st.attOnePhone !== false && other && other.u !== me.un) return { ok:false, why:'phone', name:other.name };
      if(a.exists) entry.wasAbsent = a.data().timestamp || t;
      tx.set(attRef, entry);
      if(h) tx.set(devRef, { day, m:Object.assign({}, dd.m, { [h]:{ u:me.un, name:entry.name } }) });
      return { ok:true, entry };
    });
  }

  function view(c, req){
    const k = callerKey(req.rawRequest, c.hop), t = now();
    return { here:k, hereOk:!!k && c.nets.some(n=>n.k === k), nets:c.nets, tries:c.tries.filter(x=>t - x.at < 14 * DAY), tvs:c.tvs.map(x=>({ h:x.h, name:x.name, at:x.at, ok:!!x.ok })) };
  }
  async function attWifi(req){
    const d = req.data || {}, t = now();
    if(d.a === 'tv'){
      const me = await who(req);
      if(!(me.u.role === 'factory_tv' || me.u.tvScreen)) throw new HttpsError('permission-denied', 'Only the factory TV does this.');
      const dev = str(d.dev, 80);
      if(dev.length < 32) throw new HttpsError('invalid-argument', 'no device id');
      const h = sha(dev);
      return db.runTransaction(async tx=>{
        const c = cfgOf(await tx.get(cfgRef)), tv = c.tvs.find(x=>x.h === h);
        if(!tv || !tv.ok){ // a new TV waits for the admin's yes: the TV login alone, opened at home, must not count
          if(tv && t - tv.at < 6 * 3600e3) return { ok:false, wait:true };
          const row = { h, u:me.un, name:str(me.u.name || me.un, 60), at:t, ok:false };
          tx.set(cfgRef, { tvs:c.tvs.filter(x=>x.ok).concat(c.tvs.filter(x=>!x.ok && x.h !== h && t - x.at < 3 * DAY), row).slice(-MAX_TVS) }, { merge:true });
          return { ok:false, wait:true };
        }
        const keys = [callerKey(req.rawRequest, c.hop)].concat(altKeys(d)).filter((x, i, a)=>x && a.indexOf(x) === i);
        if(!keys.some(k=>{ const n = c.nets.find(x=>x.k === k); return !n || t - n.at > 6 * 3600e3; })) return { ok:true }; // nothing new: no write
        let nets = c.nets; keys.forEach(k=>{ nets = addNet(nets, k, tv.name, 'tv', t); });
        // an old number may belong to somebody else's house later: the TV's own go after 3 days, the admin's after 30
        nets = nets.filter(n=>t - n.at < (n.how === 'tv' ? 3 : 30) * DAY);
        tx.set(cfgRef, { nets, tvs:c.tvs.map(x=>x.h === h ? Object.assign({}, x, { at:t }) : x) }, { merge:true });
        return { ok:true, saved:true };
      });
    }
    const by = await requireAdmin(req);
    return db.runTransaction(async tx=>{
      const c = cfgOf(await tx.get(cfgRef)), put = {};
      if(d.a === 'set'){
        put.hop = Math.max(1, ipsOf(req.rawRequest).length);
        const k = callerKey(req.rawRequest, put.hop);
        if(!k) throw new HttpsError('failed-precondition', 'The internet number could not be read.');
        put.nets = c.nets; [k].concat(altKeys(d)).forEach(x=>{ put.nets = addNet(put.nets, x, by, 'admin', t); });
      } else if(d.a === 'del') put.nets = c.nets.filter(n=>n.k !== d.k);
      else if(d.a === 'addTry'){
        if(!c.tries.some(x=>x.k && x.k === d.k)) throw new HttpsError('not-found', 'That try is no longer in the list.');
        put.nets = addNet(c.nets, d.k, by, 'admin', t); put.tries = c.tries.filter(x=>x.k !== d.k);
      } else if(d.a === 'clearTries') put.tries = [];
      else if(d.a === 'tvok') put.tvs = d.ok ? c.tvs.map(x=>x.h === d.h ? Object.assign({}, x, { ok:true }) : x) : c.tvs.filter(x=>x.h !== d.h);
      else if(d.a !== 'get') throw new HttpsError('invalid-argument', 'unknown action');
      if(Object.keys(put).length) tx.set(cfgRef, put, { merge:true });
      return view(Object.assign({}, c, put), req);
    });
  }
  return { attMark:onCall(attMark), attWifi:onCall(attWifi), _t:{ attMark, attWifi, netKey, callerKey } };
};
