// Round 155: "What's new" -- every build since the one this phone last saw, each with its version number, in en / hi / ur
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,400):''));} };
(async()=>{
  const o = await openOms(process.argv[2], { viewport:{ width:390, height:844 } }); const ev = o.ev;
  await o.login('m1'); await o.page.waitForTimeout(600);
  // the list itself
  ok('newest entry is this build', await ev(`wnNum(WHATS_NEW[0].build) === wnNum(APP_BUILD)`), await ev(`[WHATS_NEW[0].build, APP_BUILD]`));
  ok('builds unique and newest first', await ev(`WHATS_NEW.every((e,i,a)=>i===0 || wnNum(a[i-1].build) > wnNum(e.build))`));
  ok('meta app-build = APP_BUILD', await ev(`document.querySelector('meta[name="app-build"]').content === APP_BUILD`));
  ok('every line has Hindi and Urdu', await ev(`(()=>{ const miss=[]; const keep=S.language; for(const l of ['hi','ur']){ S.language=l; WHATS_NEW.forEach(e=>e.items.forEach(it=>{ if(t(it.t)===it.t) miss.push(l+': '+it.t); })); } S.language=keep; return miss.length===0 || miss; })()`));
  ok('every icon exists', await ev(`WHATS_NEW.every(e=>e.items.every(it=>!!OI[it.ico]))`));
  // which entries a phone gets after an update
  // (ROUND 169: the window shows the newest 15, so the checks below start from a recent build: the 3rd newest in the list)
  const BASE = await ev(`'2026-12-19-firestore-' + WHATS_NEW[2].build`), V0 = await ev(`wnNum(WHATS_NEW[0].build)`), V1 = await ev(`wnNum(WHATS_NEW[1].build)`), VB = await ev(`wnNum(WHATS_NEW[2].build)`);
  ok('from a recent build: every newer build only (the current one first)', await ev(`(()=>{ const l = whatsNewSince('${BASE}').map(e=>wnNum(e.build)); return l[0]===wnNum(APP_BUILD) && l.includes(${V1}) && l.every(n=>n>${VB}) && l.length === 2; })()`));
  ok('from preview177: newest first, at most 15, none older', await ev(`(()=>{ const l = whatsNewSince('2026-12-17-firestore-preview177').map(e=>wnNum(e.build)); return l[0]===wnNum(APP_BUILD) && l.length <= 15 && l.every(n=>n>177); })()`));
  ok('from preview155: the newest builds (none older)', await ev(`(()=>{ const l = whatsNewSince('2026-12-16-firestore-preview155').map(e=>wnNum(e.build)); const all = WHATS_NEW.filter(e=>wnNum(e.build)>155).map(e=>wnNum(e.build)); return l[0]===wnNum(APP_BUILD) && l.length===Math.min(15, all.length) && l[l.length-1]===all[l.length-1]; /* ROUND 160: the window shows the newest 15 */ })()`));
  ok('from a build not in the list (preview170): only newer ones', await ev(`whatsNewSince('2026-12-17-firestore-preview170').every(e=>wnNum(e.build) > 170)`));
  ok('already on this build: nothing', await ev(`whatsNewSince(APP_BUILD).length === 0`));
  // the window after an update
  await ev(`(()=>{ localStorage.setItem('oms:seenBuild','${BASE}'); _wnTries=0; maybeShowWhatsNew(); })()`); await o.page.waitForTimeout(700);
  const txt = await ev(`(document.querySelector('.wn') || {}).innerText || ''`);
  ok('window opens after the update', !!txt, txt.slice(0, 80));
  ok('shows the two newer versions', new RegExp('Version ' + V0, 'i').test(txt) && new RegExp('Version ' + V1, 'i').test(txt) && !new RegExp('Version ' + VB + '\\b', 'i').test(txt.replace(/^[^\n]*\n[^\n]*\n/, '')), txt.slice(0, 300));
  ok('header shows the current version', await ev(`new RegExp('Version ' + wnNum(APP_BUILD), 'i').test(document.querySelector('.wn-head').innerText)`));
  ok('every newer entry tagged New, none dimmed', await ev(`(()=>{ const n = WHATS_NEW.filter(e=>wnNum(e.build)>${VB}).length; return n >= 2 && document.querySelectorAll('.wn-rel').length===n && document.querySelectorAll('.wn-rel .wn-tag').length===n && !document.querySelector('.wn-rel.older'); })()`));
  ok('seen build saved', await ev(`localStorage.getItem('oms:seenBuild') === APP_BUILD`));
  ok('window fits the phone (no sideways scroll)', await ev(`(()=>{ const m=document.querySelector('.modal'); return m && m.scrollWidth <= m.clientWidth + 1; })()`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '/wn_update.png' });
  await ev(`closeModal()`); await o.page.waitForTimeout(300);
  // from Profile: the full recent history, versions on every entry
  await ev(`openWhatsNewModal()`); await o.page.waitForTimeout(500);
  ok('Profile: recent history with a version on every entry', await ev(`(()=>{ const r=[...document.querySelectorAll('.wn-rel')]; return r.length >= 10 && r.every(x=>/Version \\d+/i.test(x.querySelector('.wn-date').innerText)); })()`));
  ok('Profile: only the current build is tagged New', await ev(`document.querySelectorAll('.wn-rel .wn-tag').length===1`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '/wn_profile.png' });
  await ev(`closeModal()`); await o.page.waitForFunction(()=>!document.getElementById('modalOverlay'), null, { timeout:5000 }).catch(()=>{});
  // Hindi + Urdu
  for(const l of ['hi','ur']){
    await ev(`(()=>{ S.language='${l}'; localStorage.setItem('oms:seenBuild','${BASE}'); _wnTries=0; maybeShowWhatsNew(); })()`); await o.page.waitForTimeout(700);
    const tx = await ev(`(document.querySelector('.wn') || {}).innerText || ''`);
    ok(l+': window in '+l+' with version numbers', (l==='hi' ? /[\u0900-\u097F]/ : /[\u0600-\u06FF]/).test(tx) && new RegExp(String(V0)).test(tx) && new RegExp(String(V1)).test(tx), tx.slice(0, 200));
    if(SHOT) await o.page.screenshot({ path: SHOT + '/wn_' + l + '.png' });
    await ev(`closeModal()`); await o.page.waitForFunction(()=>!document.getElementById('modalOverlay'), null, { timeout:5000 }).catch(()=>{});
  }
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3));
  await o.b.close();
  console.log(`RESULT ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
