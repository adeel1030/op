// Round 179: "kbi kbi entries dalne k bd late animation ati h or window b khuli rhti h (double entry ka khatra)".
// The Filling / Packing windows waited for the server's answer to the stock write. On a slow network (fakedb
// window.__ackDelay ms) or none (-1) they stayed open although the entry was saved. Now: at most 1.2 s, a note
// "saved on this phone", "Saving…" on the button, no second entry, never closing another window.
const { openOms } = require('./harness.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
(async()=>{
  const o = await openOms(process.argv[2], { viewport:{ width:390, height:844 } }); const ev = o.ev, pg = o.page;
  if(process.env.DBG) { pg.on('framenavigated', f=>{ if(f === pg.mainFrame()) console.log('NAV', f.url().slice(0,80), new Error().stack.split('\n')[2]); }); pg.on('console', m=>console.log('CON', m.text().slice(0,200))); }
  await o.login('a1'); await pg.waitForTimeout(400);
  ok('build is preview204 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 204 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview204 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview204'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  await ev(`(()=>{ if(!(__db.has('stock') && __db.get('stock').has('current'))) __seed('stock','current',{ rawMaterial:{}, filledStock:{}, readyStock:{} });
    window.__toasts = []; const _st = showToast; showToast = function(m){ __toasts.push(String(m)); return _st.apply(this, arguments); };
    S.rawMaterial = Object.assign({}, S.rawMaterial); S.rawMaterial[findItem('Olife__1L').rawCat] = 9e6; safeSet('app:rawMaterial', S.rawMaterial);
    S.filledStock = Object.assign({}, S.filledStock, { 'Olife__1L':5000 }); safeSet('app:filledStock', S.filledStock); })()`); await pg.waitForTimeout(300);
  const isOpen = id => ev(`(()=>{ const m = document.getElementById('modalOverlay'); return !!document.getElementById('${id}') && !!m && !m.classList.contains('closing'); })()`);
  const nAct = kind => ev(`S.activityLog.filter(x=>x.kind==='${kind}').length`);
  const SLOW = /Saved on this phone/;
  const waitNote = async ()=>{ for(let i = 0; i < 40; i++){ if((await ev(`__toasts`)).some(x=>SLOW.test(x))) return true; await pg.waitForTimeout(250); } return false; }; // shown after the work film
  // 1. normal network: closes at once, no "saved on this phone" note
  await ev(`window.__ackDelay = 0; __toasts.length = 0; openFillingModal('Olife__1L')`); await pg.waitForTimeout(300);
  let n0 = await nAct('filling');
  await ev(`(()=>{ document.getElementById('fillQty').value='10'; document.querySelector('#fillForm button[type=submit]').click(); })()`); await pg.waitForTimeout(400);
  ok('normal network: filling window closes at once', !(await isOpen('fillForm')));
  await pg.waitForTimeout(2600);
  ok('normal network: one entry, no "saved on this phone" note', (await nAct('filling')) === n0 + 1 && !(await ev(`__toasts`)).some(x=>SLOW.test(x)), await ev(`__toasts`));
  await ev(`closeModal()`); await pg.waitForTimeout(1800);
  // 2. no network at all: closes within ~1.2 s, note shown, entry kept
  await ev(`window.__ackDelay = -1; __toasts.length = 0; openFillingModal('Olife__1L')`); await pg.waitForTimeout(300);
  n0 = await nAct('filling');
  await ev(`(()=>{ document.getElementById('fillQty').value='10'; document.querySelector('#fillForm button[type=submit]').click(); })()`); await pg.waitForTimeout(500);
  const B = await ev(`(()=>{ const b = document.querySelector('#fillForm button[type=submit]'); return b && { dis:b.disabled, txt:b.textContent, cls:b.className }; })()`);
  ok('while waiting the button says "Saving…" and is disabled', B && B.dis && /Saving/.test(B.txt) && /is-saving/.test(B.cls), B);
  await ev(`document.querySelector('#fillForm button[type=submit]').click(); document.getElementById('fillForm').dispatchEvent(new Event('submit', { cancelable:true }))`); // impatient second tap + Enter
  await pg.waitForTimeout(1100);
  ok('no network: the window is closed after ~1.2 s (was: open for ever)', !(await isOpen('fillForm')));
  await pg.waitForTimeout(3000);
  ok('no network: exactly ONE entry (second tap / Enter ignored)', (await nAct('filling')) === n0 + 1, { n0, n: await nAct('filling') });
  ok('no network: note "Saved on this phone … do not enter it again" (after the work film)', (await waitNote()) && (await ev(`__toasts`)).some(x=>SLOW.test(x) && /Do not enter it again/.test(x)), await ev(`__toasts`));
  ok('the stock moved on this phone at once', await ev(`S.filledStock['Olife__1L'] >= 5020`), await ev(`S.filledStock['Olife__1L']`));
  await ev(`closeModal()`); await pg.waitForTimeout(1800);
  // 3. packing, slow network (6 s)
  await ev(`window.__ackDelay = 6000; __toasts.length = 0; openPackagingModal('Olife__1L')`); await pg.waitForTimeout(300);
  n0 = await nAct('packaging');
  await ev(`(()=>{ document.getElementById('packQty').value='12'; document.querySelector('#packForm button[type=submit]').click(); })()`); await pg.waitForTimeout(1700);
  ok('slow network (6 s): packing window closed within 1.7 s', !(await isOpen('packForm')));
  await pg.waitForTimeout(2500);
  ok('slow network: one packing entry + the note', (await waitNote()) && (await nAct('packaging')) === n0 + 1, await ev(`__toasts`));
  await ev(`closeModal()`); await pg.waitForTimeout(5000);
  // 4. window closed by hand while saving, another one opened: the late finish must not close the new one
  await ev(`window.__ackDelay = -1; __toasts.length = 0; openFillingModal('Olife__1L')`); await pg.waitForTimeout(300);
  await ev(`(()=>{ document.getElementById('fillQty').value='5'; document.querySelector('#fillForm button[type=submit]').click(); })()`); await pg.waitForTimeout(300);
  await ev(`document.getElementById('cancelModal').click()`); await pg.waitForTimeout(500); await ev(`openPackagingModal('Olife__1L')`); await pg.waitForTimeout(1600);
  ok('closed by hand + another window opened: the other window stays open', await isOpen('packForm'));
  ok('…and the entry still says it was recorded (toast)', (await ev(`__toasts`)).some(x=>/Filling recorded/.test(x)), await ev(`__toasts`));
  await ev(`closeModal()`); await pg.waitForTimeout(400);
  // 5. a refused write inside the time still stops (as before): window stays, error shown
  await ev(`window.__ackDelay = 0; __toasts.length = 0; __db.get('stock').delete('current'); openFillingModal('Olife__1L')`); await pg.waitForTimeout(300);
  await ev(`(()=>{ document.getElementById('fillQty').value='3'; document.querySelector('#fillForm button[type=submit]').click(); })()`); await pg.waitForTimeout(900);
  ok('a refused write: window stays open with the error (unchanged)', (await isOpen('fillForm')) && (await ev(`__toasts`)).some(x=>/Something went wrong/.test(x)), await ev(`__toasts`));
  ok('…and the button works again (not stuck on Saving…)', await ev(`(()=>{ const b = document.querySelector('#fillForm button[type=submit]'); return b && !b.disabled && !/Saving/.test(b.textContent); })()`));
  await ev(`closeModal(); __seed('stock','current',{ rawMaterial:{}, filledStock:{}, readyStock:{} })`);
  // 6. other guarded saves are unchanged: a purchase still closes at once
  await ev(`window.__ackDelay = -1; openPurchaseModal ? openPurchaseModal() : null`); await pg.waitForTimeout(300);
  if(await ev(`!!document.getElementById('purchaseForm')`)){
    await ev(`(()=>{ const c = document.getElementById('purCat'); c.value = c.options[1].value; c.dispatchEvent(new Event('change')); document.getElementById('purQty').value = '10'; document.querySelector('#purchaseForm button[type=submit]').click(); })()`); await pg.waitForTimeout(500);
    ok('purchase (never waited) still closes at once', !(await isOpen('purchaseForm')));
  } else ok('purchase window found', false);
  await ev(`window.__ackDelay = 0`); await pg.waitForTimeout(500);
  const errs = o.errs.filter(e=>!/not-found/.test(e));
  ok('no page errors', errs.length === 0, errs);
  console.log(`RESULT ${fail ? 'FAIL' : 'PASS'} ${pass}/${pass+fail}`); await o.b.close(); process.exit(fail ? 1 : 0);
})();
