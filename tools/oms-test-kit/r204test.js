// Round 204: work of the day + plan in one card that opens / closes; every dropdown is the app's own (dropdownWatch).
// node r204test.js FILE [SHOTDIR]
const { openOms } = require('./harness.js'); const fs = require('fs');
const SETUP = eval('(' + fs.readFileSync(__dirname + '/r156test.js', 'utf8').match(/const SETUP = (\(extra\)=>`[\s\S]*?`);/)[1] + ')');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,900):''));} };
(async()=>{ const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1, viewport:{ width:390, height:844 } }), ev = o.ev, pg = o.page, w = ms=>pg.waitForTimeout(ms), shot = async n=>{ if(SHOT) await pg.screenshot({ path:SHOT + '/' + n + '.png' }); };
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:23, planShiftStart:9, planShiftEnd:18 }))`);
  await o.login('a1'); await w(300); await ev(SETUP(`{ planPins:[], planApproveHour:20 }`)); await ev(`saveMachineSettings(Object.assign({}, S.attendanceSettings))`); await w(200);
  const home = async()=>{ await ev(`S.view = 'home'; render(); window.scrollTo(0, 0)`); await w(300); };
  const card = ()=>ev(`(()=>{ const c = document.querySelector('#root .fold[class*=wl-card]'); if(!c) return null; const v = e=>!!e && e.offsetParent !== null; return { n:document.querySelectorAll('#root .wl-card, #root .card.prp-home').length, open:c.classList.contains('is-open'), aria:c.querySelector('.fold-h').getAttribute('aria-expanded'), h:Math.round(c.getBoundingClientRect().height), txt:c.innerText.replace(/\\s+/g, ' '), plan:v(c.querySelector('.prp-home')), work:v(c.querySelector('[data-wl-open]')), sum:v(c.querySelector('.fold-s')), over:document.documentElement.scrollWidth - innerWidth }; })()`);
  await home(); let c = await card();
  ok('Home, nothing chosen: ONE card with the work and the plan, open', c && c.n === 1 && c.open && c.aria === 'true' && c.plan && c.work && /Work and plan/.test(c.txt) && /Choose the work/.test(c.txt) && /Production plan/.test(c.txt), c);
  const at = `Date.now()`; await ev(`wlSave(localDateKey(Date.now()), { f:[{ k:'Castor Oil__100ml', q:600, a:${at} }, { k:'Almond Oil__50ml', q:400, a:${at} }], p:[{ k:'Castor Oil__100ml', q:166, a:${at} }] })`); await w(200); await home(); c = await card();
  ok('with a list: who chose it, the bars, Fill / Pack of the plan and the approval reminder', /Chosen by/.test(c.txt) && /0\/2 items done/.test(c.txt) && /Fill/.test(c.txt) && /Approve the plan for/.test(c.txt) && c.over <= 0, c);
  await shot('home_open'); const hOpen = c.h;
  const r0 = await ev(`[__dbStats.reads, __dbStats.writes]`); await pg.click('#root .fold-h'); await w(300); c = await card();
  ok('a tap closes it: short, one line with the work and the warnings', !c.open && c.aria === 'false' && !c.plan && !c.work && c.sum && c.h < hOpen / 2 && /Filling 0\/1,000 pc/.test(c.txt) && /Packing 0\/166 pc/.test(c.txt) && /Approve the plan for/.test(c.txt), [hOpen, c]);
  await shot('home_closed'); 
  await ev(`S.theme = 'green-dark'; applyDocumentPrefAttrs()`); await w(300); const lum = `(q=>{ const m = getComputedStyle(document.querySelector(q)).color.match(/[\\d.]+/g).map(Number); return m[0] * .3 + m[1] * .59 + m[2] * .11; })`;
  const dk = await ev(`[document.documentElement.classList.contains('dark'), ${lum}('#root .fold-t > b'), ${lum}('#root .fold-s .wait')]`); ok('dark theme: light text on the card', dk[0] && dk[1] > 150 && dk[2] > 150, dk); await shot('dark_closed');
  await pg.click('#root .fold-h'); await w(300); await shot('dark_open'); await pg.click('#root .fold-h'); await ev(`S.theme = 'green'; applyDocumentPrefAttrs()`); await w(200); ok('back to the light theme', !(await ev(`document.documentElement.classList.contains('dark')`)));
  ok('it stays closed after going to another page (kept on this device), 0 reads / writes', !c.open && (await ev(`localStorage.getItem('oms:fold_homework')`)) === '0' && JSON.stringify(await ev(`[__dbStats.reads, __dbStats.writes]`)) === JSON.stringify(r0), c);
  await pg.click('#root .fold-h'); await w(200); await pg.click('#root .prp-home'); await w(400);
  ok('open again, a tap on the plan opens the Production plan page', await ev(`S.view`) === 'plan');
  c = await card(); await pg.click('#root .wl-card .fold-h'); await w(200); const c2 = await card();
  ok('plan page: the work card opens and closes on its own', c.open && !c2.open && (await ev(`localStorage.getItem('oms:fold_homework')`)) === '1', [c, c2]);
  await pg.click('#root .wl-card .fold-h'); await pg.click('#root [data-wl-open]'); await w(300); ok('Change the list still opens the window', await ev(`!!document.querySelector('.wl-box')`)); await ev(`closeModal('instant')`); await w(200);
  await o.page.setViewportSize({ width:1366, height:800 }); await home(); const d = await ev(`(()=>{ const a = document.querySelector('.wp-w').getBoundingClientRect(), b = document.querySelector('.wp-p').getBoundingClientRect(); return [a.top, b.top, a.right, b.left]; })()`);
  ok('computer: work left, plan right, side by side', Math.abs(d[0] - d[1]) < 2 && d[2] <= d[3], d); await shot('home_pc'); await o.page.setViewportSize({ width:390, height:844 });
  // ---- dropdowns
  await ev(`(()=>{ const c = findItem('Castor Oil__100ml').cat; S.batchReferences[c] = 34; fsSetStaticSubKey('batchReferences', c, 34); })()`); await w(200);
  const nat = ()=>ev(`[...document.querySelectorAll('select, input[list]')].filter(e=>e.offsetParent).map(e=>e.id || e.className)`);
  await ev(`openPackagingModal('Castor Oil__100ml')`); await w(400);
  const pk = await ev(`(()=>{ const s = document.getElementById('packBatchSel'), t = s && s.closest('.idd-wrap').querySelector('.idd-trigger'); return s ? { n:!!s.offsetParent, v:s.value, t:t.querySelector('.idd-trigger-text').textContent } : null; })()`);
  ok('packing: Batch is the app\'s own dropdown and shows the full batch', pk && !pk.n && /^\d{3} \/ Dec 2026$/.test(pk.t), pk);
  const TR = `document.getElementById('packBatchSel').closest('.idd-wrap').querySelector('.idd-trigger')`;
  await ev(`${TR}.click()`); await w(200); const li = await ev(`[...document.getElementById('packBatchSel').closest('.idd-wrap').querySelectorAll('.idd-item')].map(e=>e.textContent)`);
  ok('its list shows months only (3)', li.length === 3 && li.every(x=>!/^\d{3} \//.test(x)), li); await ev(`document.getElementById('packBatchSel').closest('.idd-wrap').scrollIntoView({ block:'center' })`); await w(100); await shot('batch');
  await pg.click('.pk-batch-l .idd-item:nth-child(3)'); await w(150);
  const p2 = await ev(`[document.getElementById('packBatchSel').value, ${TR}.textContent]`); ok('January picked: value 2027-01, box shows the full January batch', p2[0] === '2027-01' && /^\d{3} \/ Jan 2027/.test(p2[1]), p2);
  await ev(`(()=>{ const i = document.getElementById('packItem'); if(i) i.dispatchEvent(new Event('change', { bubbles:true })); })()`); await w(150);
  const p3 = await ev(`[document.getElementById('packBatchSel').value, ${TR}.textContent, !!document.getElementById('packBatchSel').offsetParent]`); ok('the part drawn again: still the app\'s dropdown, still January', p3[0] === '2027-01' && /Jan 2027/.test(p3[1]) && !p3[2], p3);
  await ev(`closeModal('instant')`); await w(200);
  await ev(`(()=>{ const O = { id:'bx', orderNumber:'BX', customerName:'Batch Party', status:'ready', stockDeducted:true, createdAt:Date.now(), items:[{ key:'Castor Oil__100ml', name:'Castor Oil', size:'100ml', qty:5 }] }; S.orders.push(O); openPackBatchModal('bx', ()=>{}); })()`); await w(400);
  const b2 = await ev(`(()=>{ const s = document.querySelector('[data-pb-bm]'); return s ? [!!s.offsetParent, s.closest('.idd-wrap').querySelector('.idd-trigger-text').textContent] : null; })()`); ok('Ready to dispatch: the batch month is the app\'s own dropdown', b2 && !b2[0] && /Dec 2026/.test(b2[1]), b2); await shot('ready'); await ev(`closeModal('instant')`); await w(200);
  await ev(`openPlanEdit(ppApproveTarget())`); await w(400);
  const pe = await ev(`(async()=>{ const s = document.getElementById('peItem'), l = document.getElementById('peLine'), t = e=>e.closest('.idd-wrap').querySelector('.idd-trigger-text').textContent; const a = t(l); s.value = 'Castor Oil__100ml'; const x = t(s); s.dispatchEvent(new Event('change', { bubbles:true })); await new Promise(r=>setTimeout(r, 60)); l.disabled = true; await new Promise(r=>setTimeout(r, 60)); return [a, x, t(l), l.options[l.selectedIndex].textContent, l.closest('.idd-wrap').querySelector('.idd-trigger').classList.contains('idd-disabled-trigger')]; })()`);
  ok('a box follows: a value set by code, new options, disabled', /Castor Oil 100ml/.test(pe[1]) && pe[2] === pe[3] && pe[4], pe); await ev(`closeModal('instant')`); await w(200);
  const dyn = await ev(`(async()=>{ const h = document.createElement('div'); h.innerHTML = '<select id="zz1"><option value="1">One</option><option value="2">Two</option></select>'; document.getElementById('root').appendChild(h); const s = document.createElement('select'); s.id = 'zz2'; s.innerHTML = '<option value="a">A</option>'; h.appendChild(s); await new Promise(r=>setTimeout(r, 60)); const ch = []; const z = document.getElementById('zz1'); z.addEventListener('change', ()=>ch.push(z.value)); const wr = z.closest('.idd-wrap'); wr.querySelector('.idd-trigger').click(); wr.querySelectorAll('.idd-item')[1].click(); const r = [!!z.offsetParent, !!document.getElementById('zz2').offsetParent, document.querySelectorAll('#zz1, #zz2').length, h.querySelectorAll('.idd-wrap').length, ch.join(), wr.querySelector('.idd-trigger-text').textContent]; h.remove(); return r; })()`);
  ok('any dropdown added later becomes the app\'s own by itself, once, and still fires one change', JSON.stringify(dyn) === JSON.stringify([false, false, 2, 2, '2', 'Two']), dyn);
  const left = []; for(const v of await ev(`roleDef('admin').tabs.slice()`)){ await ev(`S.view = ${JSON.stringify(v)}; lastRenderedHtml = null; render()`); await w(150); (await nat()).forEach(x=>left.push(v + ': ' + x)); }
  for(const k of await ev(`PP_TOOLS.map(x=>x.k || x[0])`)){ await ev(`S.view = 'plan'; render(); openPlanTool(${JSON.stringify(k)})`); await w(200); (await nat()).forEach(x=>left.push('tool ' + k + ': ' + x)); await ev(`closeModal('instant')`); await w(80); }
  ok('no dropdown of the browser on any page or planning tool', left.length === 0, left);
  // ---- others
  await ev(`localStorage.setItem('oms:fold_homework', '1'); S.language = 'hi'; lastRenderedHtml = null`); await home(); c = await card(); await shot('home_hi'); ok('Hindi: the card is translated', /काम और प्लान/.test(c.txt), c); await ev(`S.language = 'en'`);
  await ev(`S.currentUser = Object.assign({}, S.currentUser, { role:'filling' }); lastRenderedHtml = null`); await home(); const f = await ev(`[document.querySelectorAll('#root .card.prp-home').length, document.querySelectorAll('#root .fold').length]`); ok('a filling login keeps its plan card as before', f[0] === 1 && f[1] === 0, f);
  const errs = o.errs.filter(e=>!/ERR_|net::|Failed to load/.test(String(e))); ok('no page errors', errs.length === 0, errs.slice(0, 3));
  console.log(`RESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
