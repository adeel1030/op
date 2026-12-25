// ROUND 201: Home, "Batch & Labels": labels are ordered from the printer (list = the page of lab.maproductsindia.com, WhatsApp message, nothing saved about
// an order), the admin adds / changes / hides labels. TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:12:00 node r201test.js ../../index.html
const { openOms } = require('./harness.js'); const { chromium } = require('playwright');
let pass = 0, fail = 0; const ok = (n, c, x)=>{ c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' :: ' + JSON.stringify(x))); };
const id = n=>('1' + n.replace(/[^\w]/g, '_') + '____________________________').slice(0, 33);
const mk = (n, i, t, s, p)=>({ id:id(n), n, i, t, s, p, im:[[`${i} - ${n}.png`, id('p' + n)]] });
const CAT = [mk('Castor 100ml', 'Castor', 'L', '100ml', 16), mk('Castor 200ml', 'Castor', 'L', '200ml', 12), mk('Neem 50ml', 'Neem', 'L', '50ml', 33), mk('Clove 3ml', 'Clove', 'L', '3ml', 0), mk('Zeytin 100ml', 'Olive', 'L', '100ml', 16), mk('Zeytin 1L Long', 'Olive', 'L', '1L', 0), mk('Olive 100ml', 'Olive', 'L', '100ml', 16), mk('Indiherbo Kalonji 100ml', 'Kalonji', 'L', '100ml', 16), mk('Kalonji 100ml', 'Kalonji', 'L', '100ml', 16), mk('Castor 100ml 72pc', 'Castor', 'C', '100ml', 0), mk('Quote "x" ] 5ml', 'Til', 'L', '5ml', 9)];
const PAGE = l=>`<!doctype html><script>\nconst PRINTER_WHATSAPP = '';\nconst CAT=${JSON.stringify(l)};\n{\nconst x=[1];}</script>`;
const DATA = `(()=>{ const add = (name, size, rawCat)=>__seed('catalogItems', name + '__' + size, { key:name + '__' + size, name, size, cat:name, rawCat, mrp:100, caseSize:72, ml:sizeToMl(size) });
  add('Castor Oil','100 ml','Castor Oil'); add('Neem Oil','50 ml','Neem Oil'); add('Clove Oil','3 ml','Clove Oil'); add('Zeytin Outerbox','100mL','Pure Olive Oil'); add('Zeytin Green','100mL','Pure Olive Oil'); add('Zeytin Green','1L','Pure Olive Oil'); add('Oliva','100 ml','Pure Olive Oil'); add('Kalonji Oil','100 ml','Kalonji Oil'); add('Olife Gold','100mL','Pure Olive Oil'); })()`;
const STOCK = `(()=>{ S.readyStock = { 'Castor Oil__100 ml':-432, 'Neem Oil__50 ml':-340, 'Clove Oil__3 ml':-750, 'Olife Gold__100mL':-72, 'Kalonji Oil__100 ml':40 }; S.filledStock = { 'Neem Oil__50 ml':10 }; S.lowStock = { raw:{}, filled:{}, ready:{} }; S.watchStock = { raw:{}, filled:{}, ready:{} }; RAW_CATEGORIES.forEach(c=>{ S.rawMaterial[c] = 9e6; }); })()`;
const RD = `S.view = 'home'; lastRenderedHtml = null; render();`;
(async()=>{
  const file = process.argv[2], br = await chromium.launch({ args:['--allow-file-access-from-files'] });
  const run = async(user, pf, fn)=>{ const o = await openOms(file, { viewport:(pf && pf.vp) || { width:390, height:844 }, browser:br }), net = { n:0, list:CAT, down:false }; const pg = o.page;
    await pg.route('**/lab.maproductsindia.com/**', r=>{ net.n++; net.down ? r.abort() : r.fulfill({ status:200, contentType:'text/html', headers:{ 'access-control-allow-origin':'*' }, body:PAGE(net.list) }); });
    await pg.route('**/raw.githubusercontent.com/**', r=>r.abort()); await pg.route('**/lh3.googleusercontent.com/**', r=>r.abort());
    await o.ev(DATA); await o.login(user); await pg.waitForTimeout(400); await o.ev(`window.__open = []; window.open = u=>{ __open.push(u); }; ${STOCK}; ${RD} void 0`); await fn(o.ev, pg, net, o); ok(`${user}: no page errors`, o.errs.length === 0, o.errs); await o.ctx.close(); };
  const rows = q=>`[...document.querySelectorAll(${JSON.stringify(q || '#lbBox .lb-r')})].map(r=>r.dataset.lb + '|' + r.querySelector('.lb-n').innerText.replace(/\\s+/g, ' ').trim() + '|' + r.querySelector('[data-lb-n]').value)`;
  const tiles = `[...document.querySelectorAll('[data-quick-action]')].map(e=>e.dataset.quickAction)`;
  const openLabels = async pg=>{ await pg.click('[data-quick-action="batchlabels"]'); await pg.waitForTimeout(250); await pg.click('[data-choose="labels"]'); await pg.waitForTimeout(500); };
  await Promise.all([
  run('m1', null, async(ev, pg, net)=>{
    const T = await ev(tiles); ok('manager: ONE button Batch & Labels', T.includes('batchlabels') && !T.includes('batch') && !T.includes('labels'), T);
    await pg.click('[data-quick-action="batchlabels"]'); await pg.waitForTimeout(250); await pg.click('[data-choose="batch"]'); await pg.waitForTimeout(300); ok('Batch opens the batch window', await ev(`!!document.getElementById('batchItemSel')`)); await ev(`closeModal('instant')`);
    // a window that opens the next one: closing the second must not leave the app (Retail / Samples did since ROUND 92)
    await ev('window.__alive = 1'); for(const [tile, pick] of [['retailsamples', 'sale'], ['batchlabels', 'labels']]){ await pg.click(`[data-quick-action="${tile}"]`); await pg.waitForTimeout(300); await pg.click(`[data-choose="${pick}"]`); await pg.waitForTimeout(500);
      const st = await ev('JSON.stringify(history.state)'); await pg.click('#cancelModal'); await pg.waitForTimeout(900); ok(`${tile}: opened from the chooser, closed: still in the app`, st === '{"omsBackDepth":1}' && await ev('window.__alive === 1 && !!S.currentUser && !document.getElementById("modalOverlay")').catch(()=>false), st); }
    await pg.click('[data-quick-action="batchlabels"]'); await pg.waitForTimeout(300); await pg.click('[data-choose="labels"]'); await pg.waitForTimeout(500); await pg.goBack().catch(()=>{}); await pg.waitForTimeout(700); ok("the phone's back button closes only the window", await ev('window.__alive === 1 && !document.getElementById("modalOverlay")').catch(()=>false));
    const w0 = await ev(`JSON.stringify(__dbStats)`); await openLabels(pg);
    let N = await ev(`[...document.querySelectorAll('.lb-r')].filter(r=>r.dataset.need).map(r=>r.dataset.lb + '|' + r.dataset.need)`);
    ok('needed: pieces still to fill (filled stock counted), most first', N.join() === [id('Clove 3ml') + '|750', id('Castor 100ml') + '|432', id('Neem 50ml') + '|330'].join(), N);
    ok('an item without a label file is named', /No label file here for: Olife Gold 100mL/.test(await ev(`document.getElementById('lbBox').innerText`)));
    ok('labels and carton stickers apart, with counts', await ev(`[...document.querySelectorAll('.lb-tab')].map(e=>e.innerText.trim()).join('|')`) === 'Labels 10|Carton stickers 1');
    await pg.click('[data-lb-all]'); await pg.waitForTimeout(200); let R = await ev(rows());
    ok('Add all: 432 pc = 27 sheets of 16, 330 pc = 10 of 33; no sheet size = left to the person', R[1].endsWith('|27') && R[2].endsWith('|10') && R[0].endsWith('|') && /432 pc$/.test(R[1].split('|')[1]), R);
    ok('the bar shows files, sheets, pieces', (await ev(`document.querySelector('.lb-f span').innerText.replace(/\\s+/g, ' ')`)) === '2 label files · 37 sheets 762 pc', await ev(`document.querySelector('.lb-f span').innerText`));
    await pg.fill('#lbSearch', 'zeytin 1l'); await pg.waitForTimeout(150); R = await ev(rows('#lbList .lb-r')); ok('search', R.length === 1 && /Zeytin 1L Long/.test(R[0]), R);
    ok('typing keeps the search box', await ev(`document.activeElement.id`) === 'lbSearch'); await pg.click('#lbList [data-lb-a]'); await pg.waitForTimeout(100); await pg.fill('#lbSearch', '');
    await pg.click('[data-lb-prod="Castor"]'); await pg.waitForTimeout(150); R = await ev(rows('#lbList .lb-r')); ok('product button: only Castor', R.length === 2 && R.every(x=>/Castor/.test(x)), R); await pg.click('[data-lb-prod=""]');
    await pg.click('[data-lb-type="C"]'); await pg.waitForTimeout(150); await pg.fill('#lbList [data-lb-n]', '5'); await pg.waitForTimeout(100); await pg.click('[data-lb-type="L"]'); await pg.waitForTimeout(100);
    await pg.click(`#lbList .lb-r[data-lb="${id('Castor 200ml')}"] [data-lb-open]`); await pg.waitForTimeout(150); await pg.fill('#lbList [data-lb-pc]', '100'); await pg.waitForTimeout(100);
    ok('pieces typed: 100 of 12 = 9 sheets', await ev(`document.querySelector('#lbList .lb-r[data-lb="${id('Castor 200ml')}"] [data-lb-n]').value`) === '9'); ok('a manager cannot change the list', await ev(`!document.querySelector('[data-lb-edit], [data-lb-view="admin"]')`));
    ok('needed row and list row of one label agree', await ev(`[...document.querySelectorAll('.lb-r[data-lb="${id('Castor 100ml')}"] [data-lb-n]')].map(e=>e.value).join()`) === '27,27');
    await pg.click('[data-lb-go]'); await pg.waitForTimeout(200); R = await ev(rows()); ok('Check the list: only what was picked', R.length === 5, R); ok('says that no printer number is set', /printer number is not set/i.test(await ev(`document.getElementById('lbBox').innerText`)));
    await pg.fill('#lbNote', 'Saturday tak chahiye'); await pg.click('[data-lb-go]'); await pg.waitForTimeout(500);
    const u = await ev('__open[0]') || '', tx = decodeURIComponent(u.split('text=')[1] || '');
    ok('WhatsApp opens once', u.startsWith('https://wa.me/?text=') && await ev('__open.length') === 1, u.slice(0, 60));
    ok('message: company, number, name, date', /^\*M A Products INDIA - Label Print Order\*\nOrder: \*LO-20261221-12\d\d\*\nBy: .+\nDate: 21\/12\/2026 \(Mon\) 12:\d\d PM\n/.test(tx), tx.slice(0, 200));
    ok('message: item, sheets, pieces, file link', tx.includes(`Castor 100ml (Label) - *27 sheets* (432 pcs)\n   https://drive.google.com/file/d/${id('Castor 100ml')}/view`) && tx.includes('Castor 100ml 72pc (Carton Sticker) - *5 sheets*\n') && tx.includes('Zeytin 1L Long (Label) - *1 sheet*\n'), tx);
    ok('message: total and note', tx.endsWith('*Total: 5 files, 52 sheets*\nNote: Saturday tak chahiye'), tx.slice(-90));
    ok('nothing is saved or read in Firebase', await ev(`JSON.stringify(__dbStats)`) === w0, [w0, await ev(`JSON.stringify(__dbStats)`)]);
    await openLabels(pg); ok('the list is empty after sending', await ev(`!document.querySelector('.lb-f')`)); await pg.click('[data-lb-last]'); await pg.waitForTimeout(200); ok('it can be brought back', (await ev(rows())).length === 5);
    ok('the page is read once in 5 minutes', net.n === 1, net.n);
    net.down = true; await ev(`LB.at = 0; closeModal('instant')`); await openLabels(pg); await pg.waitForTimeout(400); ok('no internet: the last list, and it says so', await ev(`document.querySelectorAll('#lbList .lb-r').length === 10`)); 
  }),
  run('a1', null, async(ev, pg, net)=>{
    net.down = true; await openLabels(pg); await pg.waitForTimeout(400); ok('first time without internet: a plain message', /could not be loaded/.test(await ev(`document.getElementById('lbBox').innerText`)));
    net.down = false; await pg.click('[data-lb-retry]'); await pg.waitForTimeout(500); ok('Try again loads it', await ev(`document.querySelectorAll('#lbList .lb-r').length`) === 10);
    await pg.click('[data-lb-view="admin"]'); await pg.waitForTimeout(150); await pg.fill('#lbPhone', '98765 4321'); await pg.click('[data-lb-phone]'); await pg.waitForTimeout(200); ok('a short number is refused', await ev(`!!document.querySelector('.app-alert-overlay, #appAlertOverlay') && !(S.attendanceSettings || {}).labelPrinter`)); await ev(`document.getElementById('appAlertOverlay').remove()`);
    await pg.fill('#lbPhone', '98765 43210'); await pg.click('[data-lb-phone]'); await pg.waitForTimeout(300); ok('printer number: saved, 91 added', await ev(`labPhone()`) === '919876543210' && (await ev(`__db.attendanceSettings.current.labelPrinter`).catch(()=>'')) !== undefined);
    // a new label
    await pg.click('[data-lb-edit=""]'); await pg.waitForTimeout(200); await pg.fill('#lbN', 'Olife Gold 100ml'); await pg.fill('#lbI', 'Olive'); await pg.fill('#lbS', '100 ml'); await pg.fill('#lbP', '20'); await pg.fill('#lbId', 'https://example.com/x'); await pg.click('#lbForm [type="submit"]'); await pg.waitForTimeout(250);
    ok('a link that is not a Drive file is refused', await ev(`!!document.getElementById('appAlertOverlay') && !labEdits().length`)); await ev(`document.getElementById('appAlertOverlay').remove()`);
    await pg.fill('#lbId', 'https://drive.google.com/file/d/1NEWolifeGOLD_100-abcdefghijk/view?usp=sharing'); await pg.fill('#lbIm', 'https://drive.google.com/open?id=1NEWphotoGOLD_100-abcdefghijk'); await pg.click('#lbForm [type="submit"]'); await pg.waitForTimeout(500);
    const E = await ev(`labEdits()`); ok('new label saved, with no array inside an array (Firestore)', E.length === 1 && E[0].b === '1NEWolifeGOLD_100-abcdefghijk' && E[0].ph === '1NEWphotoGOLD_100-abcdefghijk' && E[0].p === 20 && !Object.values(E[0]).some(Array.isArray), E);
    await pg.click('[data-lb-view="order"]'); await pg.waitForTimeout(200); let N = await ev(`[...document.querySelectorAll('.lb-r')].filter(r=>r.dataset.need).map(r=>r.dataset.lb + '|' + r.dataset.need)`);
    ok('the new label is used for its item at once', N.includes('1NEWolifeGOLD_100-abcdefghijk|72') && !/No label file/.test(await ev(`document.getElementById('lbBox').innerText`)), N);
    // change one of the site: only the difference is kept
    await ev(`LB.edit = ${JSON.stringify(id('Clove 3ml'))}; LB.view = 'edit'; labDraw()`); await pg.fill('#lbP', '60'); await pg.click('#lbForm [type="submit"]'); await pg.waitForTimeout(500);
    ok('changed label: only the sheet count is kept', JSON.stringify(await ev(`labEdits().find(e=>e.b === ${JSON.stringify(id('Clove 3ml'))})`)) === JSON.stringify({ b:id('Clove 3ml'), p:60 }), await ev(`labEdits()`)); ok('750 pc = 13 sheets now', await ev(`labNeeds(labList()).rows[0].sh`) === 13);
    await ev(`LB.edit = ${JSON.stringify(id('Neem 50ml'))}; LB.view = 'edit'; labDraw()`); await pg.click('[data-lb-off]'); await pg.waitForTimeout(500); ok('Hide: gone from the list, kept for the admin', await ev(`!labList().some(x=>x.n === 'Neem 50ml') && labList(true).some(x=>x.n === 'Neem 50ml' && x.off)`));
    await ev(`LB.edit = ${JSON.stringify(id('Neem 50ml'))}; LB.view = 'edit'; labDraw()`); await pg.click('[data-lb-off]'); await pg.waitForTimeout(500); ok('Show again: nothing left over', await ev(`labList().some(x=>x.n === 'Neem 50ml') && labEdits().length === 2`), await ev(`labEdits()`));
    await ev(`LB.edit = '1NEWolifeGOLD_100-abcdefghijk'; LB.view = 'edit'; labDraw()`); await pg.click('[data-lb-off]'); await pg.waitForTimeout(250); await pg.click('#appConfirmOkBtn, .app-alert-box button:last-child'); await pg.waitForTimeout(500); ok('Delete an own label', await ev(`labEdits().length === 1 && !labList(true).some(x=>x.n === 'Olife Gold 100ml')`), await ev(`labEdits()`));
    // the site gets a new label: it shows here by itself
    net.list = CAT.concat([mk('Neem 200ml', 'Neem', 'L', '200ml', 12)]); await ev(`LB.at = 0; closeModal('instant')`); await openLabels(pg); await pg.waitForTimeout(500); ok('a label added on the lab site shows here', await ev(`[...document.querySelectorAll('#lbList .lb-n')].some(e=>/Neem 200ml/.test(e.innerText))`));
    ok('Zeytin 100ml label belongs to Outerbox, not to Green; 1L to Green; Kalonji not Indiherbo', JSON.stringify(await ev(`['Zeytin Outerbox__100mL','Zeytin Green__100mL','Zeytin Green__1L','Kalonji Oil__100 ml','Oliva__100 ml'].map(k=>{ const x = labForItem(findItem(k), labList()); return x ? x.n : null; })`)) === JSON.stringify(['Zeytin 100ml', null, 'Zeytin 1L Long', 'Kalonji 100ml', 'Olive 100ml']));
    for(const l of ['hi', 'ur']){ await ev(`S.language = '${l}'; lastRenderedHtml = null; render(); openLabelsModal()`); await pg.waitForTimeout(400); const x = await ev(`document.querySelector('#modalOverlay .modal').innerText`); ok(`${l}: names stay as on the label, the words are translated`, /Castor 100ml/.test(x) && !/Needed for|All files|to fill|on a sheet|Carton stickers/.test(x), x.slice(0, 500));
      ok(`${l}: nothing wider than the window`, await ev(`(()=>{ const m = document.querySelector('#modalOverlay .modal'); return m.scrollWidth <= m.clientWidth + 1; })()`)); }
  }),
  run('s1', null, async ev=>{ const T = await ev(tiles); ok('sales: no Labels', !T.some(x=>/label/.test(x)), T); await ev('openLabelsModal()'); ok('sales: the window does not open', await ev(`!document.getElementById('lbBox')`)); }),
  run('p1', { vp:{ width:1280, height:800 } }, async(ev, pg)=>{ let T = await ev(tiles); ok('packing team: no Labels', !T.some(x=>/label/.test(x)), T); await ev(`S.rolePermissions.packaging = Object.assign({}, S.rolePermissions.packaging, { entry_labels:true }); ${RD}`); await pg.waitForTimeout(200); T = await ev(tiles); ok('given in the Permission Manager: Labels alone', T.includes('labels'), T); await pg.click('[data-quick-action="labels"]'); await pg.waitForTimeout(500); ok('opens directly, two columns on a computer', await ev(`getComputedStyle(document.querySelector('.lb-g')).gridTemplateColumns.split(' ').length`) === 2); })
  ]);
  await br.close(); console.log(`RESULT r201: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error('FAIL crash', e); process.exit(1); });
