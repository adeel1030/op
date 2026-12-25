// ROUND 199: short / low items as small tiles (Short / Low windows + the three stock pages) and the Packing / Filling /
// Raw oil buttons on top of the windows. TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:12:00 node r199test.js ../../index.html
const { openOms } = require('./harness.js');
let pass = 0, fail = 0; const ok = (n, c, x)=>{ c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' :: ' + JSON.stringify(x))); };
const DATA = `(()=>{ S.readyStock = { 'Olife__1L':-20, 'Olife__500ml':-50, 'Castor Oil__100ml':-7, 'Castor Oil__200ml':5, 'Almond Oil__50ml':900, 'Mustard Oil__1L':900 };
  S.filledStock = { 'Olife__1L':30, 'Olife__500ml':10, 'Castor Oil__100ml':0, 'Castor Oil__200ml':80, 'Almond Oil__50ml':4, 'Mustard Oil__1L':50 };
  S.lowStock = { raw:{ 'Mustard Oil':50000 }, filled:{ 'Almond Oil__50ml':24 }, ready:{ 'Castor Oil__200ml':48 } }; S.watchStock = { raw:{}, filled:{}, ready:{} };
  RAW_CATEGORIES.forEach(c=>{ S.rawMaterial[c] = 900000; }); S.rawMaterial['Castor Oil'] = 200; S.rawMaterial['Mustard Oil'] = 30000; S.stockTasks = []; })()`;
const RD = `lastRenderedHtml = null; render();`;
(async()=>{
  const file = process.argv[2];
  const run = async(user, vp, fn)=>{ const o = await openOms(file, { viewport:vp }); await o.login(user); await o.page.waitForTimeout(400); await o.ev(`window.showAlert = ()=>{}; void 0`); await o.ev(DATA); await fn(o.ev, o.page); ok(user + ': no page errors', o.errs.length === 0, o.errs); await o.b.close(); };
  const tiles = `[...document.querySelectorAll('.modal .am-t')].map(e=>e.dataset.alertKind + '|' + e.dataset.alertId + '|' + e.innerText.replace(/\\s+/g, ' ').trim())`;
  const lanes = `[...document.querySelectorAll('.am-b')].map(e=>e.dataset.alertLane + ':' + e.innerText.replace(/\\s+/g, ' ').trim() + (e.classList.contains('on') ? '*' : '') + (e.disabled ? '-' : ''))`;
  const admin = run('a1', { width:390, height:844 }, async(ev, pg)=>{
    await ev(`S.view = 'home'; S.alertPanelOpen = null; ${RD}`); await pg.click('[data-alert-tier="urgent"]'); await pg.waitForTimeout(500);
    let l = await ev(lanes), T = await ev(tiles);
    ok('Short window: All, Packing 3, Filling 2, Raw oil 1', JSON.stringify(l) === JSON.stringify(['all:All*', 'ready:3 Packing', 'filled:2 Filling', 'raw:1 Raw oil']), l);
    ok('All shows packing first, then filling, then raw oil', T.map(x=>x.split('|')[0]).join() === 'ready,ready,ready,filled,filled,raw', T);
    ok('packing tile: need + enough filled (green)', T.some(x=>/^ready\|Olife__1L\|Olife 1L 20 pc Filled 30 ✓$/.test(x)), T);
    ok('packing tile: not enough filled (no tick)', T.some(x=>/^ready\|Olife__500ml\|Olife 500ml 50 pc Filled 10$/.test(x)), T);
    ok('filling tile: only what is still missing (50 - 10)', T.some(x=>/^filled\|Olife__500ml\|Olife 500ml 40 pc$/.test(x)), T);
    ok('raw oil tile: litres to buy (7 x 100 mL - 200 mL)', T.some(x=>/^raw\|Castor Oil\|Castor Oil 500 mL$/.test(x)), T);
    const cmp = await ev(`(()=>{ const a = getStockAlerts(), c = k=>a[k].filter(x=>x.level === 'critical').length; return [c('ready'), c('filled'), c('raw')]; })()`);
    ok('the numbers are those of getStockAlerts', cmp.join() === '3,2,1', cmp);
    await pg.click('[data-alert-lane="ready"]'); await pg.waitForTimeout(300); T = await ev(tiles);
    ok('Packing button: only packing', T.length === 3 && T.every(x=>x.startsWith('ready|')), T);
    await pg.click('[data-alert-lane="filled"]'); await pg.waitForTimeout(300); T = await ev(tiles); l = await ev(lanes);
    ok('Filling button: only filling, marked', T.length === 2 && T.every(x=>x.startsWith('filled|')) && /filled:.*\*$/.test(l[2]), [T, l]);
    ok('the choice is kept on the phone', await ev(`localStorage.getItem('oms:alertLane')`) === 'filled');
    await pg.click('.modal .am-t[data-alert-id="Olife__500ml"]'); await pg.waitForTimeout(500);
    ok('a tap on a filling tile opens Filling for that item', await ev(`!!document.querySelector('#modalOverlay form') && /filling/i.test(document.querySelector('#modalOverlay h3').innerText) && /Olife/.test(document.querySelector('#modalOverlay').innerHTML)`));
    await ev(`closeModal(); S.alertPanelOpen = null; ${RD}`); await pg.waitForTimeout(400);
    await pg.click('[data-alert-tier="low"]'); await pg.waitForTimeout(500); T = await ev(tiles);
    ok('Low window opens on the kept choice', T.length === 1 && /^filled\|Almond Oil__50ml\|Almond Oil 50ml 4 pc left Min 24 pc$/.test(T[0]), T);
    await pg.click('[data-alert-lane="all"]'); await pg.waitForTimeout(300); T = await ev(tiles);
    ok('Low, All: left + min + filled ready to pack', T.some(x=>/^ready\|Castor Oil__200ml\|Castor Oil 200ml 5 pc left Min 48 pc Filled 80 ✓$/.test(x)), T);
    ok('Low, All: raw oil in litres', T.some(x=>/^raw\|Mustard Oil\|Mustard Oil 30.00 L left Min 50.00 L$/.test(x)), T);
    // nothing to fill in the Short window, but Filling was kept: falls back to All, the empty button is off
    await ev(`S.alertLane = 'filled'; S.filledStock['Olife__500ml'] = 90; S.filledStock['Castor Oil__100ml'] = 90; S.alertPanelOpen = 'urgent'; ${RD}`); await pg.waitForTimeout(300); l = await ev(lanes); T = await ev(tiles);
    ok('kept choice with nothing in it: All, that button off', l[0] === 'all:All*' && l[2] === 'filled:0 Filling-' && T.length === 3, [l, T]);
    // the bell: short and low together, one row of buttons with the sum
    await ev(DATA); await ev(`S.alertLane = 'all'; S.alertPanelOpen = 'all'; ${RD}`); await pg.waitForTimeout(300); l = await ev(lanes);
    ok('bell window: one row of buttons, short + low counted', JSON.stringify(l) === JSON.stringify(['all:All*', 'ready:4 Packing', 'filled:3 Filling', 'raw:2 Raw oil']), l);
    ok('bell window: both headings', /Short Stock/.test(await ev(`document.querySelector('.modal').innerText`)) && /Low Stock/.test(await ev(`document.querySelector('.modal').innerText`)));
    // tasks given: one note in the heading
    const hd = await ev(`(()=>{ const L = getStockAlerts().ready.filter(a=>a.level === 'critical'), f = n=>{ S.stockTasks = L.slice(0, n).map((a, i)=>({ id:'t' + i, status:'open', kind:'ready', itemId:a.id })); const d = document.createElement('div'); d.innerHTML = renderAlertSection('ready', L); return d.querySelector('.am-h').textContent.replace(/\\s+/g, ' ').trim(); }; return [f(0), f(2), f(3)]; })()`);
    ok('heading: how many are given to the team', /^Packing 3$/.test(hd[0]) && /✓ 2\/3 Assigned to packaging team/.test(hd[1]) && /✓ Assigned to packaging team/.test(hd[2]), hd);
    // stock pages
    await ev(`S.stockTasks = []; S.alertPanelOpen = null; S.view = 'stock'; S.stockView = 'ready'; ${RD}`); await pg.waitForTimeout(500);
    const box = await ev(`[...document.querySelectorAll('.am-box')].map(b=>({ h:b.querySelector('.am-bh').innerText.trim(), n:b.querySelectorAll('.am-t').length }))`);
    ok('Ready page: 3 short, 1 low', box.length === 2 && /3 item\(s\) short/.test(box[0].h) && box[0].n === 3 && /1 item\(s\) running low/.test(box[1].h) && box[1].n === 1, box);
    const g = await ev(`[...document.querySelectorAll('.am-box .am-t')].map(e=>{ const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.height), e.scrollWidth - e.clientWidth]; })`);
    ok('phone: two tiles in a row, small, nothing cut', g[0][1] === g[1][1] && g[0][0] < g[1][0] && g.every(x=>x[2] <= 72 && x[3] <= 1), g);
    await pg.click('.am-box .am-t[data-alert-id="Olife__1L"]'); await pg.waitForTimeout(500);
    ok('a tap on a Ready tile opens Packing', await ev(`!!document.querySelector('#packForm')`)); await ev(`closeModal()`);
    for(const [v, k] of [['filled', 'filled'], ['raw', 'raw']]){ await ev(`S.stockView = '${v}'; ${RD}`); await pg.waitForTimeout(300);
      const n = await ev(`[[...document.querySelectorAll('.am-box .am-t')].map(e=>e.dataset.alertKind), getStockAlerts()['${k}'].length]`); ok(v + ' page: every item, right kind', n[0].length === n[1] && n[1] > 0 && n[0].every(x=>x === k), n); }
    for(const lg of ['hi', 'ur']){ await ev(`S.language = '${lg}'; applyDocumentPrefAttrs(); S.view = 'stock'; S.stockView = 'ready'; S.alertPanelOpen = 'all'; ${RD}`); await pg.waitForTimeout(500);
      const x = await ev(`[...document.querySelectorAll('.am-btns, .am-h, .am-bh, .am-q')].map(e=>e.innerText).join(' ')`); ok(lg + ': no English left', !/Packing|Filling|Raw oil|left|Min|Filled|running|short/.test(x), x);
      ok(lg + ': nothing cut', await ev(`[...document.querySelectorAll('.am-t')].every(e=>e.scrollWidth <= e.clientWidth + 1)`)); }
  });
  const desk = run('m1', { width:1280, height:800 }, async(ev, pg)=>{
    await ev(`S.view = 'stock'; S.stockView = 'ready'; ${RD}`); await pg.waitForTimeout(400);
    ok('computer: 3 short tiles in one row', await ev(`new Set([...document.querySelector('.am-box').querySelectorAll('.am-t')].map(e=>Math.round(e.getBoundingClientRect().top))).size`) === 1);
    await ev(`S.alertPanelOpen = 'urgent'; ${RD}`); ok('manager: buttons', (await ev(lanes)).length === 4);
  });
  const team = (u, k, need)=>run(u, { width:390, height:844 }, async(ev, pg)=>{
    await ev(`S.alertLane = '${k === 'ready' ? 'filled' : 'ready'}'; S.view = 'home'; S.alertPanelOpen = 'urgent'; ${RD}`); await pg.waitForTimeout(400); const T = await ev(tiles);
    ok(u + ': only own work, no buttons', (await ev(lanes)).length === 0 && T.length === need && T.every(x=>x.startsWith(k + '|')), T);
  });
  await Promise.all([admin, desk, team('p1', 'ready', 3), team('f1', 'filled', 2)]);
  console.log(`RESULT r199: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error('FAIL crash', e); process.exit(1); });
