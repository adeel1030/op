// Round 161: (1) old-browser CSS fallbacks for the factory Android TV (inset, clamp, flex gap, color-mix);
// (2) one TV login on up to N screens at once (admin: TV settings, default 3); every other login stays one device.
const { openOms } = require('./harness.js'); const fs = require('fs'); const path = require('path');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
const FILE = path.resolve(process.argv[2]); const HTML = fs.readFileSync(FILE, 'utf8');
const sleep = ms=>new Promise(r=>setTimeout(r, ms));
(async()=>{
  const css = (HTML.match(/<style[^>]*>[\s\S]*?<\/style>/g) || []).join('\n');
  const insets = css.match(/[{;]\s*inset:[^;}]*/g) || [], withFb = css.match(/left:[^;{}]*;inset:/g) || [];
  ok('every inset has top / right / bottom / left before it (old browsers)', insets.length > 20 && insets.length === withFb.length, { insets: insets.length, withFb: withFb.length });
  const clamps = css.match(/[{;]\s*[a-z-]+:\s*clamp\(/g) || [], clampFb = css.match(/([a-z-]+):[^;{}]*;\1:clamp\(/g) || [];
  ok('every clamp() has a plain value before it', clamps.length > 5 && clamps.length === clampFb.length, { clamps: clamps.length, fb: clampFb.length });
  ok('flex-gap and color-mix fallbacks are in the CSS', /html\.no-fgap \.tv \.tv-mi > \* \+ \*/.test(css) && /html\.no-fgap \.tv > \* \+ \*/.test(css) && /html\.no-cmix \.tv\.tv-g\.tv-g \.tv-tile\{/.test(css) && /html\.no-cmix \.tv \.tv-batt \.tv-bbody/.test(css));
  const o = await openOms(FILE, { viewport:{ width:1280, height:800 } }); const ev = o.ev;
  ok('a new browser gets neither fallback class', await ev(`!document.documentElement.classList.contains('no-fgap') && !document.documentElement.classList.contains('no-cmix')`));
  await ev(`__seed('users','tv1',{ id:'tv1', username:'tv1', name:'Factory TV', role:'factory_tv', tvScreen:true })`);
  await o.login('a1'); await sleep(600);
  // admin: TV settings has the screens row; save 2, then back to 3
  await ev(`openTvPrefs('tv1')`); await sleep(300);
  const row = await ev(`(()=>{ const g = document.querySelector('.tvp-seg[data-tvp="dev"]'); return g ? { n: g.querySelectorAll('button').length, on: (g.querySelector('.btn-primary') || {}).textContent } : null; })()`);
  ok('TV settings: "Screens on this login at once" 1-5, default 3', row && row.n === 5 && row.on === '3', row);
  await ev(`document.querySelector('.tvp-seg[data-tvp="dev"] button[data-v="2"]').click(); document.getElementById('tvpSave').click()`); await sleep(700);
  ok('admin saves 2 screens (attendanceSettings, no new collection)', await ev(`(S.attendanceSettings.tvPrefs.tv1 || {}).dev === 2 && sessDeviceLimit('tv1') === 2 && sessDeviceLimit('p1') === 1`));
  await ev(`(()=>{ const all = Object.assign({}, S.attendanceSettings.tvPrefs); all.tv1 = Object.assign({}, all.tv1, { dev:3 }); return saveMachineSettings({ tvPrefs: all }); })()`); await sleep(500);
  ok('back to 3', await ev(`sessDeviceLimit('tv1') === 3`));
  // TV screens: this page = screen A; B and C log in elsewhere -> A stays; D -> A (the oldest) is out
  const R0 = await ev('__dbStats.reads');
  await ev(`(()=>{ S.currentUser = Object.assign({}, S.users.find(u=>u.username==='tv1')); issueNewSessionToken('tv1', true, 'login'); })()`); await sleep(400);
  const state = ()=>ev(`({ warn: !!document.getElementById('appAlertOverlay'), user: !!S.currentUser, toks: Object.keys((__db.get('activeSessions').get('tv1') || {}).toks || {}).length })`);
  await ev(`issueNewSessionToken('tv1', false, 'login')`); await sleep(30); await ev(`issueNewSessionToken('tv1', false, 'login')`); await sleep(400);
  await ev(`checkSessionStillValid()`); let st = await state();
  ok('TV: 3 screens on one ID, the first one keeps working', !st.warn && st.user && st.toks === 3, st);
  await ev(`sendHeartbeat()`); await sleep(300); st = await state();
  ok('heartbeat does not touch the screens list', st.toks === 3, st);
  await sleep(30); await ev(`issueNewSessionToken('tv1', false, 'login')`); await sleep(400); await ev(`checkSessionStillValid()`); st = await state();
  ok('TV: a 4th screen signs out the oldest (it gets the usual 5-second choice)', st.warn, st);
  await ev(`(()=>{ const x = document.getElementById('appAlertOverlay'); if(x) x.remove(); _sessionWarningActive = false; })()`);
  // keeping it here takes a new place (pushes out the next oldest), no endless warnings
  await ev(`issueNewSessionToken('tv1', true, 'login')`); await sleep(400); await ev(`checkSessionStillValid()`); st = await state();
  ok('TV: "keep it here" gives this screen a place again', !st.warn && st.user, st);
  // admin Force logout ends every screen at once
  await sleep(30); await ev(`issueNewSessionToken('tv1', false, 'forceLogout')`); await sleep(400); await ev(`checkSessionStillValid()`); st = await state();
  ok('TV: Force logout signs out every screen', !st.user, st);
  // ordinary staff: still one device (ROUND 18)
  await ev(`(()=>{ const x = document.getElementById('appAlertOverlay'); if(x) x.remove(); _sessionWarningActive = false; S.currentUser = Object.assign({}, S.users.find(u=>u.username==='p1')); issueNewSessionToken('p1', true, 'login'); })()`); await sleep(400);
  await sleep(30); await ev(`issueNewSessionToken('p1', false, 'login')`); await sleep(400); await ev(`checkSessionStillValid()`); st = await state();
  ok('staff login: a second device still gets the one-device warning', st.warn, st);
  ok('no extra Firestore reads for the screens feature', (await ev('__dbStats.reads')) - R0 <= 2, (await ev('__dbStats.reads')) - R0);
  const tr = await ev(`(()=>{ const o={}; ['hi','ur'].forEach(l=>{ S.language=l; o[l]=['Screens on this login at once','How many TVs can stay signed in with this one ID. One more signs out the oldest.'].concat(WHATS_NEW.find(e=>e.build==='preview186').items.map(i=>i.t)).filter(k=>t(k)===k); }); S.language='en'; return o; })()`);
  ok('Hindi + Urdu for the new text', !tr.hi.length && !tr.ur.length, tr);
  ok('What\'s new: preview186 listed, current build on top, meta matches', await ev(`WHATS_NEW.some(e=>e.build==='preview186') && APP_BUILD.endsWith(WHATS_NEW[0].build) && document.querySelector('meta[name=app-build]').content===APP_BUILD`));
  // TV login: straight to the TV, no "Tap to Continue"; staff still get it
  const seq = async un=>{ await ev(`(()=>{ const x = document.getElementById('appAlertOverlay'); if(x) x.remove(); S.currentUser = null; S.postLoginPhase = null; S.pendingUser = null; render(); startPostLoginSequence(Object.assign({}, S.users.find(u=>u.username==='${un}'))); })()`);
    await sleep(3200); return ev(`({ btn: !!document.getElementById('continueBtn'), user: S.currentUser ? S.currentUser.username : null, tv: tvModeActive() })`); };
  let q = await seq('tv1');
  ok('TV login: no "Tap to Continue", the TV screen starts by itself', !q.btn && q.user === 'tv1' && q.tv, q);
  q = await seq('p1');
  ok('staff login: "Tap to Continue" still shows', q.btn && !q.user, q);
  ok('no page errors', !o.errs.length, o.errs);
  console.log(`RESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail ? 1 : 0);
})();
