// Round 181: "koi b entry dal k enter dbate hi pura page refresh pr ja rha h".
// (1) The update window (new version) took the focus on "Update now"; an Enter meant for an entry pressed Update = reload.
//     Now it waits until no entry window is open / nobody is typing, and ignores Enter / Space for its first 2 s.
// (2) A <form> whose Save handler was not wired would submit natively = reload. A capture-phase listener stops that.
const { openOms } = require('./harness.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
(async()=>{
  const o = await openOms(process.argv[2], { viewport:{ width:1280, height:800 } }); const ev = o.ev, pg = o.page;
  let loads = 0; pg.on('load', ()=>loads++);
  await o.login('a1'); await pg.waitForTimeout(500);
  const alive = async ()=>{ try{ return await ev(`window.__alive === 1`); }catch(e){ return false; } };
  ok('build is preview206 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 206 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview206 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview206'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  await ev(`(()=>{ if(!(__db.has('stock') && __db.get('stock').has('current'))) __seed('stock','current',{ rawMaterial:{}, filledStock:{}, readyStock:{} });
    S.rawMaterial = Object.assign({}, S.rawMaterial); S.rawMaterial[findItem('Olife__1L').rawCat] = 9e6; safeSet('app:rawMaterial', S.rawMaterial); })()`); await pg.waitForTimeout(300);
  // (2) a form with NO handler (as if its window failed to wire): Enter must not reload
  await ev(`window.__alive = 1; showModal('<h3>x</h3><form id="r181Form"><input id="r181In" type="text"><div class="modal-actions"><button type="submit" class="btn btn-primary">Save</button></div></form>')`); await pg.waitForTimeout(300);
  await pg.click('#r181In'); await pg.keyboard.type('abc'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(1200);
  ok('a form with no Save handler: Enter does NOT reload the page', (await alive()) && loads === 0, { loads });
  await ev(`document.querySelector('#r181Form button[type=submit]').click()`); await pg.waitForTimeout(800);
  ok('…nor a tap on its Save', (await alive()) && loads === 0);
  await ev(`closeModal()`); await pg.waitForTimeout(600);
  // a normal entry still saves with Enter (its own handler still runs)
  const nF = await ev(`S.activityLog.filter(x=>x.kind==='filling').length`);
  await ev(`openFillingModal('Olife__1L')`); await pg.waitForTimeout(400);
  await pg.click('#fillQty'); await pg.keyboard.type('6'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(2500);
  ok('filling with Enter: saved once, no reload', (await ev(`S.activityLog.filter(x=>x.kind==='filling').length`)) === nF + 1 && (await alive()) && loads === 0);
  await ev(`try{ closeModal(); }catch(e){}`); await pg.waitForTimeout(1500);
  // (1) a new version while an entry is being typed: the window waits
  await ev(`openFillingModal('Olife__1L')`); await pg.waitForTimeout(400);
  await pg.click('#fillQty'); await pg.keyboard.type('4');
  await ev(`updateGateWhenFree('2026-12-31-firestore-preview999')`); await pg.waitForTimeout(2000);
  ok('new version while an entry window is open: no update window yet', !(await ev(`!!document.getElementById('updateBar')`)));
  await pg.keyboard.press('Enter'); await pg.waitForTimeout(2500);
  ok('…Enter saves the entry (no reload)', (await alive()) && loads === 0 && (await ev(`S.activityLog.filter(x=>x.kind==='filling').length`)) === nF + 2);
  ok('…and no second check meanwhile (_updateBarShown)', await ev(`_updateBarShown === true`));
  await ev(`try{ closeModal(); }catch(e){} try{ document.activeElement && document.activeElement.blur(); }catch(e){}`);
  let shown = false; for(let i = 0; i < 16 && !shown; i++){ await pg.waitForTimeout(500); shown = await ev(`!!document.getElementById('updateBar')`); }
  ok('…once the entry is closed and nobody types, the update window shows', shown);
  // an Enter right when it shows (typed for something else) does not reload
  await ev(`document.getElementById('updateGoBtn') && document.getElementById('updateGoBtn').focus()`);
  await pg.keyboard.press('Enter'); await pg.waitForTimeout(800);
  ok('an Enter in the first 2 s does NOT press Update', (await alive()) && loads === 0);
  ok('the update window is still there', await ev(`!!document.getElementById('updateBar')`));
  // a TV shows it at once (unchanged)
  ok('TV path: shows at once (code)', await ev(`/tvModeActive\\(\\)[^]*?showUpdateBar\\(deployed\\); return;/.test(updateGateWhenFree.toString())`));
  const errs = o.errs.filter(e=>!/not-found/.test(e));
  ok('no page errors', errs.length === 0, errs);
  console.log(`RESULT ${fail ? 'FAIL' : 'PASS'} ${pass}/${pass+fail}`); await o.b.close(); process.exit(fail ? 1 : 0);
})();
