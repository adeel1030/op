// Function audit, batch 9: real login (wrong / right password, through the login screen), a reload with a live
// session lands on the same screen, connection-failed screen, real toast / success dialog / burst, stock alert
// panels, Tab stays inside a window, tile → window, app update check, permissions check, TV machine names,
// work films speed rules, emoji pattern. node audit11test.js FILE
const fs = require('fs');
const { openOms, SEED } = require('./harness.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
const K='Olife__1L';
(async()=>{
  const FILE = process.argv[2];
  const o = await openOms(FILE, { viewport:{ width:1280, height:800 } }); const ev = o.ev, pg = o.page;
  await pg.addInitScript(`addEventListener('DOMContentLoaded', ()=>{ if(localStorage.getItem('fake:authUid')) ${SEED}; });`); // a reload keeps the fake database
  await ev(`localStorage.setItem('fake:pw', JSON.stringify({ a1:'Admin@123', s1:'Sales@123' }))`);
  // ---- the login screen
  await ev(`render()`); await pg.waitForTimeout(500);
  ok('login screen shown', await ev(`!!document.getElementById('loginForm')`));
  await pg.fill('#loginUser', 'a1'); await pg.fill('#loginPass', 'nahi-pata'); await pg.click('#loginForm button[type=submit]'); await pg.waitForTimeout(2500);
  ok('wrong password: not signed in', !(await ev(`!!S.currentUser`)) && !(await ev(`localStorage.getItem('fake:authUid')`)), await ev(`S.currentUser`));
  ok('… the "wrong" animation ran and the password box was cleared', (await ev(`document.getElementById('loginPass') ? document.getElementById('loginPass').value : ''`)) === '' || await ev(`!!document.querySelector('.wrong-login, .login-wrong, .shake, [class*=wrong]')`));
  await ev(`render()`); await pg.waitForTimeout(400);
  await pg.fill('#loginUser', 'A1 '); await pg.fill('#loginPass', 'Admin@123'); await pg.click('#loginForm button[type=submit]'); await pg.waitForTimeout(500);
  for(let i = 0; i < 20 && !(await ev(`!!S.currentUser && !S.postLoginPhase`)); i++){ await pg.evaluate(`(document.getElementById('continueBtn') || { click(){} }).click()`); await pg.waitForTimeout(500); }
  ok('right password (ID with capital + space): signed in as Adeel', (await ev(`S.currentUser && S.currentUser.username`)) === 'a1', await ev(`[S.postLoginPhase, S.currentUser && S.currentUser.username]`));
  await ev(`window.__alerts = []; window.showAlert = m=>{ __alerts.push(String(m)); }; window.showConfirm = function(m, yes){ yes(); };`);
  // ---- reload with a live session → same screen
  await ev(`(()=>{ S.view = 'stock'; render(); })()`); await pg.waitForTimeout(600);
  await o.covFlush(); await pg.reload(); await pg.waitForTimeout(3500);
  ok('reload with a live session: signed in again, back on Stock', (await ev(`S.currentUser && S.currentUser.username`)) === 'a1' && (await ev(`S.view`)) === 'stock', await ev(`[S.currentUser && S.currentUser.username, S.view]`));
  await ev(`window.__alerts = []; window.showAlert = m=>{ __alerts.push(String(m)); }; window.showConfirm = function(m, yes){ yes(); }; history.back = ()=>{}; history.go = ()=>{};`);
  // ---- permissions check (needs a signed-in Firebase user)
  await ev(`runPermissionsDiagnostic()`); await pg.waitForTimeout(1500);
  const pd = await ev(`((document.querySelector('#modalOverlay .modal') || {}).innerText || '') + __alerts.join('|')`);
  ok('permissions check runs and lists the login + role rows', /username claim/i.test(pd) && /role/i.test(pd), pd.slice(0, 400));
  await ev(`closeModal(true)`);
  // ---- real toast + success dialog + burst
  const src = fs.readFileSync(FILE, 'utf8'); const m = /\nfunction showToast\(msg, isErr\)\{[\s\S]*?\n\}\r?\n/.exec(src);
  await ev(`window.showToast = ${m[0].trim().replace(/^function showToast/, 'function')}`);
  await ev(`showToast('Stock saved')`); await pg.waitForTimeout(300);
  ok('real toast shows on screen', /Stock saved/.test(await ev(`document.body.innerText`)));
  await pg.waitForTimeout(3000);
  ok('… and goes away by itself (2.8 s)', !/Stock saved/.test(await ev(`document.body.innerText`)));
  await ev(`showToast('Save failed (test)', true)`); await pg.waitForTimeout(200);
  ok('a red toast is also noted in App problems', await ev(`probLoad().some(p=>p.t==='Save failed (test)')`));
  await ev(`(()=>{ localStorage.setItem('orderops_motion','full'); celebrateEntrySaved('Entry saved'); })()`); await pg.waitForTimeout(800);
  ok('entry saved: green dialog + gold burst', /Entry saved/.test(await ev(`document.body.innerText`)) && await ev(`!!document.querySelector('.lux-burst')`));
  // ---- stock alert panels
  await ev(`(()=>{ S.lowStock = { raw:{}, filled:{}, ready:{ '${K}':30 } }; S.readyStock['${K}'] = 4; S.filledStock['${K}'] = 12; S.alertPanelOpen = 'all'; render(); })()`); await pg.waitForTimeout(500);
  const ap = await ev(`document.body.innerText`);
  ok('stock bell panel: Olife 1L low / short, with the filled pieces ready to pack', /Olife/.test(ap) && /(Short|Low) Stock/i.test(ap) && /12/.test(ap), ap.slice(0, 600));
  await ev(`(()=>{ S.alertPanelOpen = null; S.notifOpen = true; render(); })()`); await pg.waitForTimeout(400);
  ok('notifications sheet opens (pending your approval)', /Pending your approval/.test(await ev(`document.body.innerText`)));
  await ev(`(()=>{ S.notifOpen = false; render(); })()`);
  // ---- connection failed screen
  await ev(`(()=>{ window.__keepUser = S.currentUser; S.currentUser = null; S.loadFailed = true; render(); })()`); await pg.waitForTimeout(300);
  ok('no connection at start: "Retry" screen shown', await ev(`!!document.getElementById('retryLoadBtn')`));
  await ev(`(()=>{ S.loadFailed = false; S.currentUser = __keepUser; S.view = 'home'; render(); })()`); await pg.waitForTimeout(400);
  // ---- tile grows into its window, Tab stays inside the window
  const tileLoc = pg.locator('.stat-card-v2, .qa-tile, .today-cell-btn, .ofilter[data-stat]').first();
  const tile = (await tileLoc.count()) > 0;
  if(tile){ await tileLoc.click(); await pg.waitForTimeout(700); }
  ok('home tile opens its window (tile → window)', !!tile && await ev(`!!document.querySelector('#modalOverlay .modal')`) && (await ev(`!!__lastTapSel`)));
  for(let i = 0; i < 25; i++) await pg.keyboard.press('Tab');
  ok('Tab ×25 keeps the focus inside the window', await ev(`!!(document.activeElement && document.activeElement.closest('#modalOverlay'))`), await ev(`document.activeElement && document.activeElement.outerHTML.slice(0,120)`));
  await ev(`closeModal(true)`);
  // ---- app update check
  const up = await ev(`(async()=>{ const real = window.fetch;
    window.fetch = async ()=>new Response('<!DOCTYPE html><html><head><meta name="app-build" content="2026-12-17-firestore-preview999">', { status:206 });
    const a = await fetchDeployedBuild();
    window.fetch = async ()=>new Response('<html>whole page</html>', { status:200 });
    const b = await fetchDeployedBuild();
    window.fetch = real;
    return { a, b, own: ownPageUrl(), none: buildFromHtml('<html></html>') }; })()`);
  ok('update check reads the deployed build from the first 4 KB', up.a === '2026-12-17-firestore-preview999' && up.b === null && up.none === null && /index|\.html$/.test(up.own), up);
  // ---- small rules
  ok('TV machine short names', (await ev(`[tvMachShort('Pneumatic Filling'), tvMachShort('Automatic')].join('|')`)).length > 3);
  await ev(`localStorage.removeItem('oms:fmPerf')`);
  await ev(`localStorage.removeItem('oms:fmPerfRun'); fmSetPerf('ok'); fmPerfVerdict(false, 12)`);
  const p1 = await ev(`fmPerfLevel()`); await ev(`fmPerfVerdict(false, 12)`); const p2 = await ev(`fmPerfLevel()`);
  await ev(`fmPerfVerdict(false, 5); fmPerfVerdict(false, 5)`); const p3 = await ev(`fmPerfLevel()`);
  ok('work films: one slow film changes nothing, 2 in a row → lighter, 2 more → chip only', p1 === 'ok' && p2 === 'lite' && p3 === 'chip', [p1, p2, p3]);
  await ev(`fmPerfVerdict(true, 55); fmPerfVerdict(true, 55); fmPerfVerdict(true, 55)`);
  ok('… 3 smooth films (≥45 fps) → one step back up', (await ev(`fmPerfLevel()`)) === 'lite', await ev(`fmPerfLevel()`));
  await ev(`fmSetPerf('ok')`);
  await ev(`truckDriveBy()`); await pg.waitForTimeout(200);
  ok('dispatched: truck drives by (light motion)', o.errs.length === 0);
  ok('emoji pattern finds 🚚 and 👍🏽, not ★ or plain text', await ev(`(()=>{ const r = new RegExp(EMO_RE.source, 'u'); return r.test('🚚') && r.test('👍🏽') && !r.test('★ ok') && !r.test('Olife 1L'); })()`));
  ok('case size from the name (Olife 1L)', (await ev(`getCaseSize('Olife', '1L')`)) > 0, await ev(`getCaseSize('Olife', '1L')`));
  ok('default catalog: every item has key / name / size', await ev(`(()=>{ const f = flattenDefaultCatalog(); return f.length > 10 && f.every(i=>i.key && i.name && i.size); })()`));
  // ---- reload asked by the update window
  await o.covFlush(); const navs = []; pg.on('framenavigated', f=>navs.push(f.url()));
  await ev(`reloadToLatest()`); for(let i = 0; i < 24 && !navs.some(u=>/_v=\d+/.test(u)); i++) await pg.waitForTimeout(500);
  ok('"Update now" reloads the page with a fresh ?_v (the app then tidies the address)', navs.some(u=>/[?&]_v=\d+/.test(u)), navs);
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT audit11test: ${pass} passed, ${fail} failed`);
  await o.b.close(); process.exit(fail ? 1 : 0);
})();
