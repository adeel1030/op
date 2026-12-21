// Round 180: Office Pro copy -- Document Verification gets a card with its own read key (callable mirrorNewKey), turn off,
// the last copy (verifyMeta/status.mirror) and the officeMirror address. The app reads nothing new.
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
(async()=>{
  const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1, viewport:{ width:390, height:844 } }); const ev = o.ev, pg = o.page;
  await o.login('a1'); await pg.waitForTimeout(400);
  ok('build is preview205 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 205 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview205 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview205'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  // not set up yet
  await ev(`(()=>{ window.__fnCalls = []; window.__fnHandlers = { mirrorNewKey: d=>{ __fnCalls.push(d || {}); return d && d.off ? { off:true, at:Date.now() } : { key:'mapr_TESTKEY123', at:Date.now() }; } };
    window.__confirms = []; showConfirm = function(m, yes){ __confirms.push(String(m)); yes(); };
    S.view='verify'; lastRenderedHtml = null; render(); })()`); await pg.waitForTimeout(700);
  const C0 = await ev(`(()=>{ const c = document.getElementById('vtMirrorCard'); return c ? { txt:c.innerText, off:!!document.getElementById('vtMirrorOff') } : null; })()`);
  ok('card on Document Verification (admin)', !!C0 && /Office Pro copy/.test(C0.txt), C0);
  ok('not set up yet: key Off, Never, the address, the bat hint, no Turn off button', C0 && /Read key\s*Off/.test(C0.txt) && /Never/.test(C0.txt) && C0.txt.includes('/officeMirror') && /MIRROR-DEPLOY\.bat/.test(C0.txt) && !C0.off, C0);
  // make a key
  await ev(`document.getElementById('vtMirrorKey').click()`); await pg.waitForTimeout(600);
  const K = await ev(`(()=>{ const m = document.getElementById('vtMKeyTxt'); return { key: m && m.textContent, modal: (document.querySelector('.modal') || {}).innerText || '', calls: __fnCalls, confirms: __confirms.length }; })()`);
  ok('New read key: calls mirrorNewKey, shows the key once with the address', K.key === 'mapr_TESTKEY123' && K.calls.length === 1 && !K.calls[0].off && K.modal.includes('/officeMirror') && /shown only this once/.test(K.modal), K);
  ok('first key: no "make a new key?" question', K.confirms === 0, K);
  if(SHOT) await pg.screenshot({ path: SHOT + '_key.png' });
  await ev(`closeModal(true)`); await pg.waitForTimeout(400);
  const C1 = await ev(`(()=>{ const c = document.getElementById('vtMirrorCard'); return c ? { txt:c.innerText, off:!!document.getElementById('vtMirrorOff') } : null; })()`);
  ok('after: key Set, Turn off shown, the "only reads" note', C1 && /Read key\s*Set/.test(C1.txt) && C1.off && /only reads/.test(C1.txt), C1);
  // a second key asks first
  await ev(`document.getElementById('vtMirrorKey').click()`); await pg.waitForTimeout(500);
  ok('a new key when one is set asks first (old one stops)', await ev(`__confirms.length === 1 && /old key stops working/.test(__confirms[0]) && __fnCalls.length === 2`));
  await ev(`closeModal(true)`); await pg.waitForTimeout(400);
  // last copy from the status doc
  await ev(`(()=>{ _vt.status = Object.assign({}, _vt.status, { mirrorKeySet:true, mirrorKeyAt:Date.now() - 864e5, mirror:{ at:Date.now() - 120000, action:'changes', n:3 } }); lastRenderedHtml = null; render(); })()`); await pg.waitForTimeout(400);
  const C2 = await ev(`document.getElementById('vtMirrorCard').innerText`);
  ok('last copy: "2 min ago · new changes · 3"', /Last copy by Office Pro/.test(C2) && /new changes/.test(C2) && /· 3/.test(C2), C2);
  if(SHOT){ await ev(`document.getElementById('vtMirrorCard').scrollIntoView({ block:'center' })`); await pg.waitForTimeout(300); await pg.screenshot({ path: SHOT + '_card.png' }); }
  // turn off
  await ev(`document.getElementById('vtMirrorOff').click()`); await pg.waitForTimeout(500);
  ok('Turn off: asks, calls mirrorNewKey {off:true}, card back to Off', await ev(`__confirms.length === 2 && /Turn off the Office Pro copy/.test(__confirms[1]) && __fnCalls[2] && __fnCalls[2].off === true && /Read key\\s*Off/.test(document.getElementById('vtMirrorCard').innerText)`));
  ok('toast: Office Pro copy: Off', await ev(`__toasts.some(x=>/Office Pro copy: Off/.test(x))`));
  // a failing call (functions not deployed yet) shows the error, nothing breaks
  await ev(`(()=>{ __fnHandlers.mirrorNewKey = ()=>{ throw Object.assign(new Error('not-found'), { code:'functions/not-found' }); }; __alerts.length = 0; document.getElementById('vtMirrorKey').click(); })()`); await pg.waitForTimeout(500);
  { const F = await ev(`({ key: !!document.getElementById('vtMKeyTxt'), alerts: (document.getElementById('appAlertOverlay') || {}).innerText || '', modal: (document.querySelector('.modal') || {}).innerText || '' })`); ok('functions not deployed yet: an error message, no key modal', !F.key && /not set up yet|could not be reach/i.test(F.alerts), F); }
  await ev(`(()=>{ const a = document.getElementById('appAlertOverlay'); if(a) a.remove(); closeModal(true); })()`); await pg.waitForTimeout(300);
  // Hindi
  await ev(`(()=>{ S.language='hi'; lastRenderedHtml = null; render(); })()`); await pg.waitForTimeout(400);
  ok('Hindi: card title translated', await ev(`/ऑफिस प्रो कॉपी/.test(document.getElementById('vtMirrorCard').innerText)`));
  await ev(`(()=>{ S.language='en'; lastRenderedHtml = null; render(); })()`);
  // no new reads: the card reads only what the page already loaded
  ok('the app reads nothing new (no mirrorLog / officeMirror use in the page)', await ev(`!/collection\\('mirrorLog'\\)/.test(document.documentElement.innerHTML) && typeof MIRROR_URL === 'string'`));
  const errs = o.errs.filter(e=>!/not-found/.test(e));
  ok('no page errors', errs.length === 0, errs);
  console.log(`RESULT ${fail ? 'FAIL' : 'PASS'} ${pass}/${pass+fail}`); await o.b.close(); process.exit(fail ? 1 : 0);
})();
