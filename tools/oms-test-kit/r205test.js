// Round 205: attendance only on the factory's Wi-Fi. The switch (attendanceSettings/current.attWifi) makes the phone ask the
// Cloud Function attMark, which writes the mark; refused = a box that says what to do; sales / admin / switch off = as before.
// Admin window (attWifi: set, tries, TV, numbers), the TV's own tick, Nigrani. node r205test.js FILE [SHOTPREFIX]
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
(async()=>{
  const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1, viewport:{ width:390, height:844 } }); const ev = o.ev, pg = o.page, w = ms=>pg.waitForTimeout(ms);
  // file:// has no location and is not https: stand-ins for the page's checks
  const geo = (ms, code)=>ev(`(()=>{ window.__geoN = window.__geoN || 0; Object.defineProperty(navigator, 'permissions', { configurable:true, value:{ query:()=>Promise.resolve({ state:'granted' }) } });
    Object.defineProperty(navigator, 'geolocation', { configurable:true, value:{ getCurrentPosition:(y, n)=>{ __geoN++; setTimeout(()=>${code ? `n({ code:${code} })` : `y({ coords:{ latitude:28.65, longitude:77.22, accuracy:12 } })`}, ${ms}); } } }); })()`);
  // the page is file:// in the kit: the real click handler runs with only that one check taken out
  const go = ()=>ev(`(()=>{ if(!window.__bc){ const src = bindCheckin.toString(); window.__bc = (0, eval)('(' + src.split("location.protocol === 'file:'").join('false') + ')'); }
    if(!document.getElementById('checkBtn')){ S.view = 'checkin'; lastRenderedHtml = null; render(); }
    const b = document.getElementById('checkBtn'), f = b.cloneNode(true); f.disabled = false; b.replaceWith(f); const fl = document.getElementById('fieldLocationInput'); if(fl) fl.value = 'Karol Bagh'; __bc(); f.click(); })()`);
  const view = ()=>ev(`(()=>{ S.view = 'checkin'; lastRenderedHtml = null; render(); })()`);
  const box = ()=>ev(`(document.getElementById('attNoBox') || {}).innerText || ''`);
  const doc = u=>ev(`JSON.parse(JSON.stringify(__db.get('attendance') && __db.get('attendance').get(attendanceDayId('${u}', localDateKey(Date.now()))) || null))`);
  const clear = u=>ev(`(()=>{ const id = attendanceDayId('${u}', localDateKey(Date.now())); if(__db.get('attendance')) __db.get('attendance').delete(id); S.attendance = S.attendance.filter(a=>a.id !== id); invalidateAttendanceIndex(); })()`);
  const cfg = p=>ev(`saveMachineSettings(${JSON.stringify(p)})`);
  const calls = n=>ev(`__calls.filter(c=>c.name === '${n}').map(c=>c.data)`);
  const shot = async n=>{ if(SHOT) await pg.screenshot({ path:SHOT + n + '.png' }); };

  await o.login('f1'); await w(400); await geo(20);
  ok('build is preview230 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 230 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview230 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview230'), l = S.language; if(!e) return false; const r = e.items.every(i=>{ S.language = 'hi'; const h = t(i.t); S.language = 'ur'; const u = t(i.t); return OI[i.ico] && h !== i.t && u !== i.t; }); S.language = l; return r; })()`));
  await ev(`(()=>{ __fnHandlers = window.__fnHandlers = window.__fnHandlers || {}; window.__ans = null; __fnHandlers.attMark = d=>{ if(__ans === 'throw') throw Object.assign(new Error('internal'), { code:'functions/internal' }); if(typeof __ans === 'function') return __ans(d); return __ans; }; })()`);
  await cfg({ selfMarkStart:'00:00', selfMarkEnd:'23:59' });
  // 1. switch off: as before
  await clear('f1'); await view(); ok('switch off: no Wi-Fi line on the card', !(await ev(`!!document.querySelector('.aw-hint')`)));
  await go(); await w(300); let d = await doc('f1');
  ok('switch off: the phone writes the mark itself, the server is not asked', d && d.type === 'present' && !d.wifi && (await calls('attMark')).length === 0, d);
  // 2. on, factory Wi-Fi
  await clear('f1'); await cfg({ attWifi:true, attWifiName:'Airtel_MA_Office' }); await view();
  ok('switch on: the card says only on the factory Wi-Fi, with its name', /Only on the factory Wi-Fi: Airtel_MA_Office/.test(await ev(`document.querySelector('.aw-hint').innerText`)));
  await shot('emp-before');
  const T = `(d=>d.step === 'check' ? { ok:true } : { ok:true, entry:{ id:attendanceDayId('f1', localDateKey(Date.now())), username:'f1', name:'Imran Shaikh', type:'present', lat:d.lat, lng:d.lng, timestamp:Date.now(), markedAt:Date.now(), note:d.note, fieldLocation:'', wifi:true } })`;
  const w0 = await ev(`__dbStats.writes`); await ev(`(()=>{ __ans = ${T}; })()`); await go(); await w(300);
  let c = await calls('attMark'); d = await ev(`attendanceRecordFor('f1', localDateKey(Date.now()))`);
  ok('it asks the server twice (check, then mark) with the place and the phone id', c.length === 2 && c[0].step === 'check' && c[1].step === 'mark' && c[1].lat === 28.65 && c[1].dev.length === 32 && c[0].dev === c[1].dev, c);
  ok('the mark shows at once; the phone itself writes nothing', d && d.wifi === true && (await ev(`__dbStats.writes`)) === w0 && !(await ev(`attMarkingBusy()`)) && /Marked present today/.test(await ev(`document.querySelector('#root').innerText`)), d);
  // 3. from home: told at once, before the location is found
  await clear('f1'); await ev(`(()=>{ __ans = { ok:false, why:'wifi' }; try{ closeModal(); }catch(e){} document.querySelectorAll('.fm').forEach(x=>x.remove()); })()`); await geo(900); await view(); await go(); await w(250);
  let b = await box(); ok('from home: refused at once, with what to do', /not on the factory Wi-Fi/.test(b) && /Airtel_MA_Office/.test(b) && /Mobile data can stay on/.test(b) && await ev(`document.querySelectorAll('.aw-no li').length`) === 2, b);
  ok('the button is free again', !(await ev(`attMarkingBusy()`)) && await ev(`!document.getElementById('checkBtn').disabled || location.protocol === 'file:'`));
  await shot('emp-refused');
  const n1 = (await calls('attMark')).length; await w(1000);
  ok('the location that comes later marks nothing', !(await doc('f1')) && (await calls('attMark')).length === n1 && !(await ev(`!!attendanceRecordFor('f1', localDateKey(Date.now()))`)));
  // 4. the other answers
  await geo(20); await ev(`(()=>{ __ans = d=>d.step === 'check' ? { ok:true } : { ok:false, why:'phone', name:'Bilal Hussain' }; })()`); await go(); await w(250);
  ok('another person on this phone today: says who', /already marked attendance today for\s*Bilal Hussain/.test(await box()), await box()); await shot('emp-phone');
  await ev(`(()=>{ __ans = 'throw'; })()`); await go(); await w(250); ok('server error: could not be checked, nothing marked', /could not be checked/.test(await box()) && !(await doc('f1')));
  await ev(`(()=>{ __ans = { ok:true }; Object.defineProperty(navigator, 'onLine', { configurable:true, value:false }); })()`); await go(); await w(250);
  ok('no internet: the same, at once', /could not be checked/.test(await box())); await ev(`Object.defineProperty(navigator, 'onLine', { configurable:true, value:true })`);
  await ev(`(()=>{ __toasts.length = 0; __ans = { ok:false, why:'window' }; })()`); await go(); await w(250); ok('outside the marking time (server clock): said', /only be self-marked between/.test(JSON.stringify(await ev(`__toasts`))));
  await ev(`(()=>{ __ans = ${T}; })()`); await geo(20, 1); await go(); await w(250); c = await calls('attMark');
  ok('location refused but on the factory Wi-Fi: still marked', c[c.length - 1].note === 'geo-error-1' && await ev(`attendanceRecordFor('f1', localDateKey(Date.now())).wifi === true`));
  await clear('f1'); await geo(20); await ev(`(()=>{ __ans = { off:true }; })()`); await go(); await w(300); d = await doc('f1'); ok('switched off a moment ago: the phone writes it as before', d && d.type === 'present' && !d.wifi);
  await clear('f1'); await ev(`(()=>{ __ans = { ok:false, why:'already', entry:{ id:attendanceDayId('f1', localDateKey(Date.now())), username:'f1', name:'x', type:'present', timestamp:Date.now(), markedAt:Date.now() } }; __toasts.length = 0; })()`); await go(); await w(250);
  ok('marked on another device already: shown as marked, no red message', await ev(`!!attendanceRecordFor('f1', localDateKey(Date.now())) && !__toasts.length`));
  for(const l of ['hi','ur']){ await clear('f1'); await ev(`(()=>{ S.language = '${l}'; __ans = { ok:false, why:'wifi' }; })()`); await view(); await go(); await w(250); b = await box(); ok(`${l}: the box is translated`, b && !/[a-z]{4,}/.test(b.replace(/Airtel_MA_Office/g, '')), b); if(l === 'hi') await shot('emp-refused-hi'); }
  await ev(`S.language = 'en'`);
  // 5. sales free
  await o.login('s1'); await w(400); const n2 = (await calls('attMark')).length; await clear('s1'); await view();
  ok('sales: no Wi-Fi line', !(await ev(`!!document.querySelector('.aw-hint') || attWifiNeeded()`))); await go(); await w(300); d = await doc('s1');
  ok('sales mark as before, the server is not asked', d && d.type === 'present' && (await calls('attMark')).length === n2, d);
  // 6. admin window
  await o.login('a1'); await w(400);
  await cfg({ attWifi:false, attWifiName:'' });
  await ev(`(()=>{ const n = Date.now(); window.__srv = { here:'v4:122.161.5.9', hereOk:false, nets:[], tries:[], tvs:[] }; window.stunAddrs = stunAddrs = ()=>Promise.resolve(['122.161.5.9', '2401:4900:1c2a:5::9']); window.__conf = []; window.__realConfirm = showConfirm; showConfirm = (m, y)=>{ __conf.push(m); y(); };
    __fnHandlers.attWifi = d=>{ const s = __srv; if(d.a === 'set'){ s.nets = [{ k:'v4:122.161.5.9', at:n, by:'a1' }, { k:'v6:2401:4900:1c2a:5', at:n, by:'a1' }]; s.hereOk = true; } if(d.a === 'del') s.nets = s.nets.filter(x=>x.k !== d.k); if(d.a === 'clearTries') s.tries = []; if(d.a === 'addTry'){ s.nets.unshift({ k:d.k, at:n, by:'a1' }); s.tries = s.tries.filter(x=>x.k !== d.k); } if(d.a === 'tvok') s.tvs = d.ok ? s.tvs.map(x=>Object.assign({}, x, { ok:true })) : []; return JSON.parse(JSON.stringify(s)); };
    S.view = 'attendance'; lastRenderedHtml = null; render(); })()`); await w(200);
  const vw = await ev(`(()=>{ const b = document.getElementById('attWifiBtn'); return !!b; })()`); if(!vw) await ev(`(()=>{ for(const v of ['attendance','checkin','map','attmap']){ S.view = v; lastRenderedHtml = null; render(); if(document.getElementById('attWifiBtn')) break; } })()`);
  ok('Attendance has the "Factory Wi-Fi" button', await ev(`!!document.getElementById('attWifiBtn')`)); await shot('admin-page');
  await ev(`document.getElementById('attWifiBtn').click()`); await w(250);
  const bt = ()=>ev(`document.getElementById('awBox').innerText`);
  ok('nothing set yet: the switch cannot be turned on', await ev(`document.getElementById('awOn').disabled && document.getElementById('awSet').innerText.includes('set this Wi-Fi')`), await bt()); await shot('admin-1');
  await ev(`document.getElementById('awSet').click()`); await w(250); c = await calls('attWifi');
  ok('set: asks first, sends both kinds of number', c.some(x=>x.a === 'set' && x.alt.length === 2) && (await ev(`__conf.length`)) === 1 && /on the factory Wi-Fi now/.test(await bt()), c);
  await ev(`document.getElementById('awOn').click()`); await w(300);
  ok('switch on: asked, saved in attendanceSettings/current', await ev(`attWifiOn() && __db.get('attendanceSettings').get('current').attWifi === true && __conf.length === 2 && document.getElementById('awOn').checked`));
  await ev(`(()=>{ const i = document.getElementById('awName'); i.value = ' Airtel_MA '; i.dispatchEvent(new Event('change', { bubbles:true })); })()`); await w(250); ok('Wi-Fi name saved', await ev(`attWifiName() === 'Airtel_MA'`));
  await ev(`document.getElementById('awOne').click()`); await w(250); ok('one phone, one person: can be turned off', await ev(`S.attendanceSettings.attOnePhone === false`)); await ev(`document.getElementById('awOne').click()`); await w(250);
  await ev(`(()=>{ const n = Date.now(); __srv.tries = [{ u:'f1', name:'Imran Shaikh', k:'v4:49.36.1.2', at:n - 6e5 }, { u:'p1', name:'Bilal Hussain', k:'v4:122.161.9.9', at:n - 3e5 }, { u:'m1', name:'Rafiq Ansari', k:'v4:122.161.9.9', at:n - 2e5 }]; __srv.tvs = [{ h:'h1', name:'Factory TV', at:n - 1e5, ok:false }]; return attWifiDo({ a:'get' }); })()`); await w(200);
  b = await bt(); ok('who tried from outside is listed, the same internet together', /Bilal Hussain, Rafiq Ansari/.test(b) && /Imran Shaikh/.test(b) && await ev(`document.querySelectorAll('[data-aw-try]').length`) === 2, b);
  await shot('admin-2'); if(SHOT) await ev(`document.querySelector('[data-aw-tv]').scrollIntoView({ block:'center' })`); await shot('admin-3');
  ok('no sideways scroll at 390 px', await ev(`document.documentElement.scrollWidth <= 391 && [...document.querySelectorAll('#awBox *')].every(e=>{ const r = e.getBoundingClientRect(); return !r.width || r.right <= 391; })`));
  await ev(`document.querySelector('[data-aw-tv]').click()`); await w(200); ok('the TV is allowed with one tap', /Factory TV\s*Allowed/.test(await bt()), await bt());
  await ev(`document.querySelector('[data-aw-try="v4:122.161.9.9"]').click()`); await w(200); ok('"This is our Wi-Fi" adds that number and clears its tries', await ev(`__srv.nets.length === 3 && document.querySelectorAll('[data-aw-try]').length === 1`));
  await ev(`document.querySelector('[data-aw-del="v4:122.161.9.9"]').click()`); await w(200); ok('a number can be removed', await ev(`__srv.nets.length === 2`));
  await ev(`(()=>{ document.querySelectorAll('#appAlertOverlay').forEach(x=>x.remove()); __fnHandlers.attWifi = ()=>{ throw Object.assign(new Error('nf'), { code:'functions/not-found' }); }; openAttWifiModal(); })()`); await w(250);
  ok('functions not deployed yet: says which file to run', /ATTENDANCE-WIFI-DEPLOY\.bat/.test(await bt()), await bt()); await ev(`document.getElementById('cancelModal').click()`); await w(200); ok('Close works', !(await ev(`!!document.getElementById('awBox')`)));
  ok('admin marks nothing through the Wi-Fi check', await ev(`attWifiNeeded() === false`));
  // 7. Nigrani + badge
  ok('Nigrani: no "without a location" line for a mark checked by the Wi-Fi', await ev(`(()=>{ const n = Date.now(), k = S.attendance; S.attendance = [{ id:'x1', username:'f1', type:'present', timestamp:n, note:'geo-error-1', lat:0, lng:0, wifi:true }, { id:'x2', username:'p1', type:'present', timestamp:n, note:'geo-error-1', lat:0, lng:0 }]; invalidateAttendanceIndex(); const l = watchFindings().filter(f=>f.type === 'noloc').map(f=>f.id); S.attendance = k; invalidateAttendanceIndex(); return l.join() === 'an_x2'; })()`));
  // 8. the TV
  await ev(`(()=>{ window.__tvc = []; __fnHandlers.attWifi = d=>{ __tvc.push(d); return { ok:true }; }; _awTv = { at:0, sig:'', look:0, busy:false }; attWifiTvTick(); })()`); await w(150); ok('an admin phone never acts as the TV', await ev(`__tvc.length === 0`));
  await ev(`(()=>{ window.__isTv = isTvUser; isTvUser = ()=>true; attWifiTvTick(); })()`); await w(150); ok('the TV sends its numbers', await ev(`__tvc.length === 1 && __tvc[0].a === 'tv' && __tvc[0].alt.length === 2 && __tvc[0].dev.length === 32`));
  await ev(`(()=>{ _awTv.look = 0; attWifiTvTick(); })()`); await w(150); ok('the same number: the server is not asked again', await ev(`__tvc.length === 1`));
  await ev(`(()=>{ stunAddrs = ()=>Promise.resolve(['122.161.200.44']); _awTv.look = 0; attWifiTvTick(); })()`); await w(150); ok('a new number goes at once', await ev(`__tvc.length === 2 && __tvc[1].alt[0] === '122.161.200.44'`));
  ok('no page errors', !o.errs.length, o.errs);
  console.log(`RESULT: ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
