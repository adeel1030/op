// In-browser fake of the Firebase compat SDK (auth, firestore, functions, storage) for OMS screenshots/tests.
module.exports = `(function(){ if(window.__fakeDbInstalled) return; window.__fakeDbInstalled = true;
  const auto = name => { const fn = function(){ return auto(name + '()'); };
    return new Proxy(fn, { get(t,k){ if(k==='then'||typeof k==='symbol') return undefined; if(k==='toString') return ()=>name; return auto(name+'.'+String(k)); }, apply(){ return auto(name+'()'); } }); };
  const store = new Map(); window.__db = store; window.__dbStats = { reads:0, writes:0, listens:0 };
  const clone = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));
  const coll = n => { if(!store.has(n)) store.set(n, new Map()); return store.get(n); };
  const FV = { serverTimestamp:()=>({__fv:'ts'}), increment:n=>({__fv:'inc', n}), delete:()=>({__fv:'del'}), arrayUnion:(...a)=>({__fv:'au', a}), arrayRemove:(...a)=>({__fv:'ar', a}) };
  const isFv = v => v && typeof v === 'object' && v.__fv;
  function applyVal(cur, v){ if(!isFv(v)) return clone(v); if(v.__fv==='ts') return Date.now(); if(v.__fv==='inc') return (Number(cur)||0) + v.n; if(v.__fv==='au') return [...new Set([...(cur||[]), ...v.a])]; if(v.__fv==='ar') return (cur||[]).filter(x=>!v.a.includes(x)); return undefined; }
  function setPath(obj, path, v){ const parts = path.split('.'); let o = obj; for(let i=0;i<parts.length-1;i++){ if(typeof o[parts[i]] !== 'object' || o[parts[i]] === null) o[parts[i]] = {}; o = o[parts[i]]; } const last = parts[parts.length-1]; const nv = applyVal(o[last], v); if(nv === undefined) delete o[last]; else o[last] = nv; }
  function deepMerge(base, data){ Object.keys(data).forEach(k=>{ const v = data[k]; if(v && typeof v === 'object' && !Array.isArray(v) && !isFv(v)){ if(typeof base[k] !== 'object' || base[k] === null || Array.isArray(base[k])) base[k] = {}; deepMerge(base[k], v); } else { const nv = applyVal(base[k], v); if(nv === undefined) delete base[k]; else base[k] = nv; } }); return base; }
  const listeners = new Set(); let pending = new Set(), flushT = null;
  function touched(c){ pending.add(c); if(flushT) return; flushT = setTimeout(()=>{ flushT = null; const cs = pending; pending = new Set(); listeners.forEach(l=>{ if(cs.has(l.coll)) fire(l); }); }, 0); }
  function write(c, id, fn){ const m = coll(c); const cur = m.has(id) ? clone(m.get(id)) : undefined; const next = fn(cur); if(next === undefined) m.delete(id); else m.set(id, next); __dbStats.writes++; touched(c); }
  // window.__ackDelay: ms until a write's promise resolves (the server's answer on a slow network); -1 = never (no network). The write itself shows at once, like real Firestore.
  function ack(){ const d = window.__ackDelay; if(!d) return Promise.resolve(); return new Promise(r=>{ if(d > 0) setTimeout(r, d); }); }
  function docRef(c, id){
    return { id, path: c + '/' + id, parent:{ id:c },
      get: ()=>{ __dbStats.reads++; return Promise.resolve(docSnap(c, id)); },
      set: (d, o)=>{ write(c, id, cur=> (o && (o.merge || o.mergeFields)) ? deepMerge(cur || {}, d) : deepMerge({}, d)); return ack(); },
      update: (d)=>{ if(!coll(c).has(id)) return Promise.reject(Object.assign(new Error('not-found'), { code:'not-found' })); write(c, id, cur=>{ Object.keys(d).forEach(k=>setPath(cur, k, d[k])); return cur; }); return ack(); },
      delete: ()=>{ write(c, id, ()=>undefined); return Promise.resolve(); },
      onSnapshot: (a, b, cErr)=>{ const cb = typeof a === 'function' ? a : b; const err = typeof a === 'function' ? b : cErr; return listen({ coll:c, docId:id, cb, err }); },
      collection: sub => collRef(c + '/' + id + '/' + sub) };
  }
  function docSnap(c, id){ const d = coll(c).get(id); return { id, exists: d !== undefined, data: ()=> d === undefined ? undefined : clone(d), get: f=> d ? d[f] : undefined, ref: docRef(c, id), metadata:{ fromCache:false, hasPendingWrites:false } }; }
  const getF = (d, f)=> f === '__name__' ? undefined : String(f).split('.').reduce((o,k)=>o == null ? undefined : o[k], d);
  function runQuery(q){
    let rows = [...coll(q.c).entries()].map(([id, d])=>({ id, d }));
    q.f.forEach(([f, op, val])=>{ rows = rows.filter(r=>{ const x = f === '__name__' ? r.id : getF(r.d, f);
      if(op==='==') return x === val; if(op==='!=') return x !== val && x !== undefined; if(op==='>=') return x != null && x >= val; if(op==='>') return x != null && x > val; if(op==='<=') return x != null && x <= val; if(op==='<') return x != null && x < val;
      if(op==='in') return val.includes(x); if(op==='not-in') return !val.includes(x); if(op==='array-contains') return Array.isArray(x) && x.includes(val); if(op==='array-contains-any') return Array.isArray(x) && x.some(y=>val.includes(y)); return true; }); });
    q.o.forEach(([f, dir])=>{}); if(q.o.length){ rows.sort((a,b)=>{ for(const [f, dir] of q.o){ const x = getF(a.d, f), y = getF(b.d, f); if(x === y) continue; const s = (x > y ? 1 : -1) * (dir === 'desc' ? -1 : 1); return s; } return 0; }); }
    if(q.after){ const i = rows.findIndex(r=>r.id === q.after); if(i >= 0) rows = rows.slice(i + 1); }
    if(q.lim) rows = rows.slice(0, q.lim);
    return rows;
  }
  function qSnap(q, rows){ const docs = rows.map(r=>({ id:r.id, exists:true, data:()=>clone(r.d), get:f=>r.d[f], ref:docRef(q.c, r.id) })); return { docs, size:docs.length, empty:!docs.length, forEach:f=>docs.forEach(f), docChanges:()=>docs.map(doc=>({ type:'added', doc })), metadata:{ fromCache:false, hasPendingWrites:false } }; }
  function fire(l){
    if(l.dead) return;
    if(l.docId != null){ const s = docSnap(l.coll, l.docId); const key = JSON.stringify(s.exists ? s.data() : null); if(key === l.last) return; l.last = key; __dbStats.reads++; try{ l.cb(s); }catch(e){ console.error(e); } return; }
    const rows = runQuery(l.q); const key = JSON.stringify(rows); if(key === l.last) return; l.last = key; __dbStats.reads += Math.max(1, rows.length);
    try{ l.cb(qSnap(l.q, rows)); }catch(e){ console.error(e); }
  }
  function listen(l){ __dbStats.listens++; listeners.add(l); setTimeout(()=>fire(l), 0); return ()=>{ l.dead = true; listeners.delete(l); }; }
  function query(c, f, o, lim, after){
    const q = { c, f, o, lim, after };
    return { where:(a,b,v)=>query(c, f.concat([[typeof a === 'object' ? '__name__' : a, b, v]]), o, lim, after), orderBy:(a, d)=>query(c, f, o.concat([[typeof a === 'object' ? '__name__' : a, d || 'asc']]), lim, after),
      limit:n=>query(c, f, o, n, after), limitToLast:n=>query(c, f, o, n, after), startAfter:s=>query(c, f, o, lim, s && s.id), startAt:()=>query(c, f, o, lim, after), endAt:()=>query(c, f, o, lim, after), endBefore:()=>query(c, f, o, lim, after),
      get:()=>{ const rows = runQuery(q); __dbStats.reads += Math.max(1, rows.length); return Promise.resolve(qSnap(q, rows)); },
      onSnapshot:(a, b, cErr)=>{ const cb = typeof a === 'function' ? a : b; const err = typeof a === 'function' ? b : cErr; return listen({ coll:c, q, cb, err }); } };
  }
  function collRef(c){ const base = query(c, [], [], 0, null); return Object.assign(base, { id:c, doc:id=>docRef(c, id || ('auto' + Math.random().toString(36).slice(2, 12))), add:d=>{ const id = 'auto' + Math.random().toString(36).slice(2, 12); return docRef(c, id).set(d).then(()=>docRef(c, id)); } }); }
  const db = { collection: collRef, doc: p=>{ const i = p.lastIndexOf('/'); return docRef(p.slice(0, i), p.slice(i + 1)); },
    enablePersistence: ()=>Promise.resolve(), disableNetwork: ()=>Promise.resolve(), enableNetwork: ()=>Promise.resolve(), settings: ()=>{}, clearPersistence: ()=>Promise.resolve(), waitForPendingWrites: ()=>Promise.resolve(),
    batch: ()=>{ const ops = []; const b = { set:(r,d,o)=>{ ops.push(()=>r.set(d,o)); return b; }, update:(r,d)=>{ ops.push(()=>r.update(d)); return b; }, delete:r=>{ ops.push(()=>r.delete()); return b; }, commit:()=>Promise.all(ops.map(f=>f())) }; return b; },
    runTransaction: async fn=>{ const ops = []; const tx = { get:r=>r.get(), set:(r,d,o)=>{ ops.push(()=>r.set(d,o)); return tx; }, update:(r,d)=>{ ops.push(()=>r.update(d)); return tx; }, delete:r=>{ ops.push(()=>r.delete()); return tx; } }; const out = await fn(tx); for(const f of ops) await f(); return out; } };
  window.__seed = (c, id, d)=>write(c, id, ()=>clone(d));
  window.__calls = [];
  const firestore = Object.assign(()=>db, { FieldValue: FV, FieldPath:{ documentId:()=>({ __docId:1 }) }, Timestamp:{ now:()=>({ toMillis:()=>Date.now() }), fromMillis:n=>({ toMillis:()=>n }) } });
  const functionsObj = { httpsCallable: name=>async data=>{ __calls.push({ name, data }); const h = (window.__fnHandlers || {})[name]; if(h) return { data: await h(data) }; return { data:{} }; }, useEmulator:()=>{} };
  // Optional real sign-in for login tests (off unless set): localStorage 'fake:pw' = JSON {username: password};
  // localStorage 'fake:authUid' = a uid already signed in when the page loads (a reload with a live session).
  const fakeUser = uid=>({ uid, email: uid + '@fake', getIdToken: ()=>Promise.resolve('tok'), getIdTokenResult: ()=>Promise.resolve({ claims:{ username: uid } }),
    reauthenticateWithCredential: c=>{ let pw = {}; try{ pw = JSON.parse(localStorage.getItem('fake:pw') || '{}'); }catch(e){} return c && pw[uid] === c.pw ? Promise.resolve({}) : Promise.reject({ code:'auth/wrong-password' }); },
    updatePassword: p=>{ try{ const pw = JSON.parse(localStorage.getItem('fake:pw') || '{}'); pw[uid] = p; localStorage.setItem('fake:pw', JSON.stringify(pw)); }catch(e){} return Promise.resolve(); } });
  let _authUser = null; try{ const a = localStorage.getItem('fake:authUid'); if(a) _authUser = fakeUser(a); }catch(e){}
  const authObj = new Proxy(auto('auth'), { get(t,k){ if(k==='onAuthStateChanged') return cb=>{ setTimeout(()=>cb(_authUser), _authUser ? 600 : 0); return ()=>{}; }; if(k==='currentUser') return _authUser; if(k==='setPersistence') return ()=>Promise.resolve();
    if(k==='signOut') return ()=>{ _authUser = null; try{ localStorage.removeItem('fake:authUid'); }catch(e){} return Promise.resolve(); };
    if(k==='signInWithEmailAndPassword'){ let pw = null; try{ pw = JSON.parse(localStorage.getItem('fake:pw') || 'null'); }catch(e){} if(pw) return (email, p)=>{ const un = String(email).split('@')[0]; if(!(un in pw)) return Promise.reject({ code:'auth/user-not-found' }); if(pw[un] !== p) return Promise.reject({ code:'auth/wrong-password' }); _authUser = fakeUser(un); try{ localStorage.setItem('fake:authUid', un); }catch(e){} return Promise.resolve({ user:_authUser }); }; }
    return t[k]; } });
  // Storage: window.__storage = Map(path -> {size, type}); __storageFail = true makes put() fail.
  const storageMap = new Map(); window.__storage = storageMap;
  const storageObj = { ref: path=>({ put: blob=>window.__storageFail ? Promise.reject(Object.assign(new Error('storage/unknown'), { code:'storage/unknown' })) : (storageMap.set(path, { size: blob && blob.size, type: blob && blob.type }), Promise.resolve({})),
    getDownloadURL: ()=>Promise.resolve('https://storage.fake/' + path), delete: ()=>{ storageMap.delete(path); return Promise.resolve(); } }) };
  const appObj = { functions:()=>functionsObj, firestore:()=>db, auth:()=>authObj, storage:()=>storageObj };
  const base = auto('firebase');
  window.firebase = new Proxy(base, { get(t,k){ if(k==='auth') return Object.assign(()=>authObj, { Auth:{ Persistence:{ LOCAL:'local', SESSION:'session' } }, EmailAuthProvider:{ credential:(email, pw)=>({ email, pw }) } }); if(k==='firestore') return firestore; if(k==='initializeApp') return ()=>appObj; if(k==='app') return ()=>appObj; if(k==='functions') return ()=>functionsObj; if(k==='storage') return ()=>storageObj; if(k==='apps') return [appObj]; return t[k]; } });
})();`;
