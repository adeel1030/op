// Round 188: Catalog window -- after typing in the search, Close and the top ✕ still work (the search redraws only the list).
// node r188test.js FILE [OUT.png]
const { openOms } = require('./harness.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
(async()=>{ const o = await openOms(process.argv[2], { dpr: process.argv[3] ? 2 : 1 }); const ev=o.ev, pg=o.page;
  await o.login('a1'); await pg.waitForTimeout(500);
  ok('build is preview213 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 213 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  const open = async ()=>{ await ev(`openManageCatalogModal()`); await pg.waitForTimeout(500); };
  const rows = ()=>ev(`document.querySelectorAll('#catalogListBox [data-edit-catalog]').length`);
  const gone = ()=>ev(`!document.getElementById('modalOverlay') || !document.querySelector('#modalOverlay .modal')`);
  // 1. type, then Close
  await open();
  const all = await rows();
  ok('Catalog window opens with its list, Close and ✕', all > 2 && await ev(`!!document.getElementById('cancelModal') && !!document.getElementById('modalCloseX')`), all);
  await pg.click('#catalogSearchInput'); await pg.keyboard.type('olife', { delay:40 }); await pg.waitForTimeout(300);
  const f = await rows();
  ok('search filters the list', f > 0 && f < all, { all, f });
  ok('the search box keeps the focus and the text while typing', await ev(`document.activeElement && document.activeElement.id === 'catalogSearchInput' && document.activeElement.value === 'olife'`));
  ok('Close and ✕ are still there after typing', await ev(`!!document.getElementById('cancelModal') && !!document.getElementById('modalCloseX')`));
  if(process.argv[3]){ await pg.screenshot({ path: process.argv[3] }); }
  await pg.click('#cancelModal'); await pg.waitForTimeout(700);
  ok('Close works after typing in the search', await gone());
  // 2. type, then ✕
  await open(); await pg.click('#catalogSearchInput'); await pg.keyboard.type('castor', { delay:40 }); await pg.waitForTimeout(300);
  await pg.click('#modalCloseX'); await pg.waitForTimeout(700);
  ok('✕ works after typing in the search', await gone());
  // 3. type, clear, then Close
  await open(); await pg.click('#catalogSearchInput'); await pg.keyboard.type('xyz'); await pg.waitForTimeout(200);
  ok('no match: "No items match."', /No items match/.test(await ev(`document.getElementById('catalogListBox').innerText`)));
  for(let i = 0; i < 3; i++) await pg.keyboard.press('Backspace'); await pg.waitForTimeout(200);
  ok('cleared: the whole list is back', (await rows()) === all);
  await pg.click('#cancelModal'); await pg.waitForTimeout(700);
  ok('Close works after typing and clearing', await gone());
  // 4. Edit / Add from a filtered list still work
  await open(); await pg.click('#catalogSearchInput'); await pg.keyboard.type('olife'); await pg.waitForTimeout(300);
  await pg.click('#catalogListBox [data-edit-catalog]'); await pg.waitForTimeout(600);
  ok('Edit from the filtered list opens the item', await ev(`!!document.getElementById('ciWebHide') || /Product name/i.test((document.querySelector('#modalOverlay .modal') || {}).innerText || '')`));
  await ev(`closeModal()`); await pg.waitForTimeout(500);
  await open(); await pg.click('#catalogSearchInput'); await pg.keyboard.type('mus'); await pg.waitForTimeout(300);
  await pg.click('#addCatalogItemBtn2'); await pg.waitForTimeout(600);
  ok('+ Add item from a filtered list opens a new item', await ev(`!!document.querySelector('#modalOverlay .modal') && !document.getElementById('catalogSearchInput')`));
  await ev(`closeModal()`); await pg.waitForTimeout(500);
  // 5. Hindi: the list redraw stays translated
  await ev(`(()=>{ S.language = 'hi'; render(); })()`); await open(); await pg.click('#catalogSearchInput'); await pg.keyboard.type('o'); await pg.waitForTimeout(300);
  ok('Hindi: rows after a search are still in Hindi', await ev(`[...document.querySelectorAll('#catalogListBox [data-edit-catalog]')].every(b=>b.innerText.trim() === t('Edit')) && t('Edit') !== 'Edit'`));
  await pg.click('#cancelModal'); await pg.waitForTimeout(700);
  ok('Hindi: Close works after a search', await gone());
  await ev(`(()=>{ S.language = 'en'; render(); })()`);
  ok("What's new has preview213 with hi / ur", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview213'); return !!e && e.items.every(i=>OI[i.ico] && I18N.hi[i.t] && I18N.ur[i.t]); })()`));
  ok('no page errors', !o.errs.length, o.errs);
  console.log(`RESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(2); });
