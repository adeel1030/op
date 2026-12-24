// ROUND 193: an order's items by state (To fill, To pack, Packed, cancelled) on the tile, the desktop detail and both TV looks; the Classic
// TV card in solid colour blocks. TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:12:00 node r193test.js ../../index.html
const { openOms } = require('./harness.js'); const DEMO = require('./demo192.js'), F = process.argv[2];
let pass = 0, fail = 0; const ok = (n, c, i)=>{ if(c){ pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (i !== undefined ? ' -- ' + JSON.stringify(i).slice(0, 700) : '')); } };
const ORD = `(sel, cls)=>[...document.querySelectorAll(sel)].map(c=>[...c.querySelectorAll(cls)].map(x=>x.classList.contains('is-f') ? 0 : x.classList.contains('is-p') ? 1 : x.classList.contains('is-k') ? 2 : 3)).every(r=>r.every((v, i)=>!i || r[i-1] <= v))`;
async function admin(){
  const o = await openOms(F, { viewport:{ width:390, height:900 } }), ev = o.ev, W = ms=>o.page.waitForTimeout(ms);
  await ev(DEMO); await o.login('a1'); await ev(`S.view='orders'; render()`); await W(800);
  const st = id=>ev(`(()=>{ const sh = computeFifoShortages(), o = S.orders.find(x=>x.id === '${id}'); return orderItemStates(o, sh).map(x=>[x.i.key, x.st, x.sh]); })()`);
  const b8 = await st('b8'); ok('24-item order: all items, what is left first', b8.length === 24 && b8[0][1] === 'f' && b8[23][1] === 'k', b8.slice(0, 4));
  ok('every tile: To fill, To pack, Packed in that order, every item there', await ev(`(${ORD})('.order-tile', '.oti') && [...document.querySelectorAll('.order-tile[data-order-id]')].every(c=>c.querySelectorAll('.oti').length === S.orders.find(x=>x.id === c.dataset.orderId).items.length)`));
  ok('state and shortage agree with computeFifoShortages for every item', await ev(`(()=>{ const sh = computeFifoShortages(); return S.orders.every(o=>orderItemStates(o, sh).every(x=>x.st === 'x' || !o.stockDeducted || o.status === 'packed' || o.status === 'processed' || ((x.st !== 'k') === (sh.get(o.id + '::' + x.i.key) > 0)))); })()`));
  ok('filled stock is never promised twice', await ev(`(()=>{ const sh = computeFifoShortages(), use = {}; S.orders.forEach(o=>{ if(o.stockDeducted) orderItemStates(o, sh).forEach(x=>{ if(x.st === 'p') use[x.i.key] = (use[x.i.key] || 0) + x.sh; }); }); return Object.keys(use).length > 0 && Object.keys(use).every(k=>use[k] <= S.filledStock[k]); })()`));
  const tile = await ev(`(()=>{ const c = document.querySelector('.order-tile[data-order-id="b8"]'); return { sum:c.querySelector('.ot-stsum').textContent.replace(/\\s+/g, ' '), first:c.querySelector('.oti').textContent.replace(/\\s+/g, ' ') }; })()`);
  ok('tile: counts add up to 24; first row "To fill" with "short by"', (tile.sum.match(/\d+/g) || []).reduce((a, b)=>a + +b, 0) === 24 && /To fill\s*short by/.test(tile.first), tile);
  ok('a packed order: ticks, no counts', await ev(`(()=>{ const c = document.querySelector('.order-tile[data-order-id="b1"]'); return !c.querySelector('.oti-tag') && c.querySelectorAll('.oti-ok').length === 2; })()`));
  ok('nothing wider than the phone', await ev(`[...document.querySelectorAll('.order-tile *')].every(e=>e.getBoundingClientRect().right <= innerWidth + 1)`));
  // an entry moves the item down
  const k0 = 'Sesame Oil__500ml', a1 = async()=>(await st('a1')).find(x=>x[0] === k0);
  ok('before: Sesame 500ml of Gupta Stores is To fill, on top', (await a1())[1] === 'f' && (await st('a1'))[0][0] === k0, await st('a1'));
  await ev(`__seed('stock','current', Object.assign({}, __db.get('stock').get('current'), { filledStock:Object.assign({}, S.filledStock, { '${k0}':500 }) }))`); await W(900); ok('filling entry: it is To pack', (await a1())[1] === 'p', await a1());
  await ev(`__seed('stock','current', Object.assign({}, __db.get('stock').get('current'), { readyStock:Object.assign({}, S.readyStock, { '${k0}':200 }), filledStock:Object.assign({}, S.filledStock, { '${k0}':0 }) }))`); await W(900); ok('packing entry: it is Packed', (await a1())[1] === 'k', await a1());
  ok('a cancelled item is last and struck out', await ev(`(()=>{ const o = JSON.parse(JSON.stringify(S.orders.find(x=>x.id === 'b4'))); o.items[0].cancelled = true; const l = orderItemStates(o, computeFifoShortages()); const d = document.createElement('div'); d.innerHTML = renderOrderTile(o, true); return l[l.length - 1].st === 'x' && d.querySelectorAll('.oti')[5].classList.contains('is-cancel'); })()`));
  ok('the stored order keeps its own sequence; no write was made by looking', await ev(`JSON.stringify(S.orders.find(x=>x.id === 'b4').items.map(i=>i.key)) === JSON.stringify(__db.get('orders').get('b4').items.map(i=>i.key))`));
  const wn = await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview218'); return ['hi','ur'].map(l=>{ S.language = l; const r = e.items.every(i=>t(i.t) !== i.t); S.language = 'en'; return r; }); })()`); ok("What's new has preview218 with hi + ur", wn[0] && wn[1], wn);
  ok('build 218 (APP_BUILD and meta)', await ev(`/preview(218|219|2[2-9]\\d)$/.test(APP_BUILD) && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  for(const th of ['green','green-dark','lux-dark']){ await ev(`S.theme='${th}'; applyDocumentPrefAttrs()`); await W(300);
    const c = await ev(`(()=>{ const P = c=>c.match(/[\\d.]+/g).map(Number), L = c=>{ const a = c.slice(0, 3).map(v=>{ v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; }; return ['f','p','k'].map(k=>{ const e = document.querySelector('.oti-tag.' + k), cs = getComputedStyle(e), x = L(P(cs.color)), y = L(P(cs.backgroundColor)); return [(Math.max(x, y) + .05) / (Math.min(x, y) + .05), y]; }); })()`);
    ok('theme ' + th + ': tag words 4.5:1 or better, ' + (/dark/.test(th) ? 'dark' : 'light') + ' tags', c.every(x=>x[0] >= 4.5 && (/dark/.test(th) ? x[1] < .2 : x[1] > .6)), c); }
  await ev(`S.theme='green'; applyDocumentPrefAttrs()`);
  await o.page.setViewportSize({ width:1440, height:900 }); await ev(`S.ordersSel='b8'; lastRenderedHtml=null; render()`); await W(700);
  ok('desktop detail: the table has the same sequence as the tile', await ev(`(()=>{ const p = document.querySelector('.op-detail'); const a = [...p.querySelectorAll('.oti-name')].map(x=>x.firstChild.textContent.trim()), b = [...p.querySelectorAll('tbody td:first-child')].map(x=>x.firstChild.textContent.trim()).slice(0, 24); return a.length === 24 && JSON.stringify(a) === JSON.stringify(b); })()`));
  ok('no page errors (admin)', o.errs.length === 0, o.errs); await o.b.close();
}
const FIT = `(()=>{ const out = []; document.querySelectorAll('[data-tv-car]').forEach(vp=>vp.querySelectorAll('.tv-tile:not(.tv-clone)').forEach(c=>{ const nm = c.querySelector('.tv-th b').textContent; if(c.offsetHeight > vp.clientHeight + 1) out.push([nm, 'cut', c.offsetHeight, vp.clientHeight]); const cr = c.getBoundingClientRect(); c.querySelectorAll('.tv-sb, .tv-iq, .tv-in, .tv-sb span').forEach(e=>{ const q = e.getBoundingClientRect(); if(q.right > cr.right + 1 || q.left < cr.left - 1) out.push([nm, e.className, 'out']); }); const s = c.querySelector('.tv-s3'); if(s && parseFloat(getComputedStyle(c.querySelector('.tv-sb b')).fontSize) < innerWidth * .0095) out.push([nm, 'small plate', getComputedStyle(c.querySelector('.tv-sb b')).fontSize]); })); return out; })()`;
async function tv(){
  const o = await openOms(F, { viewport:{ width:1366, height:768 } }), ev = o.ev, W = ms=>o.page.waitForTimeout(ms), setP = p=>ev(`saveMachineSettings({ tvPrefs:{ tv1:Object.assign({ at:Date.now(), lang:'en', theme:'dark' }, ${JSON.stringify(p)}) } })`);
  await ev(DEMO); await setP({}); await o.login('tv1'); await W(2500);
  ok('Classic: every item of every order is in a block, blocks in the order fill, pack, packed', await ev(`[...document.querySelectorAll('.tv-tile:not(.tv-clone)')].every(c=>{ const x = S.orders.find(z=>z.customerName === c.querySelector('.tv-th b').textContent), b = [...c.querySelectorAll('.tv-s3')].map(s=>'fpk'.indexOf(s.classList[1])); return x && c.querySelectorAll('.tv-si').length === x.items.length && [...c.querySelectorAll('.tv-sb b')].reduce((s, e)=>s + +e.textContent, 0) === x.items.length && b.every((v, i)=>!i || b[i-1] < v); })`));
  let f = await ev(FIT); ok('1366x768: no card cut, plates large enough to read from far', !f.length, f);
  const con = `(()=>{ const P = c=>c.match(/[\\d.]+/g).map(Number), L = c=>{ const a = c.slice(0, 3).map(v=>{ v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; }; return ['f','p','k'].map(k=>{ const e = document.querySelector('.tv-s3.' + k + ' .tv-sb'); if(!e) return 0; const cs = getComputedStyle(e), x = L(P(cs.color)), y = L(P(cs.backgroundColor)); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }); })()`;
  let c = await ev(con); ok('dark: plate words 4.5:1 or better', c.every(x=>x >= 4.5), c);
  await setP({ theme:'light', at:Date.now() + 1000 }); await W(1500); c = await ev(con); ok('light: plate words 4.5:1 or better', c.every(x=>x >= 4.5), c);
  for(const [w, h] of [[768,1366],[1080,1920],[1280,1024],[1920,1080]]){ await o.page.setViewportSize({ width:w, height:h }); await W(400); await ev(`lastRenderedHtml=null; render()`); await W(1600); f = await ev(FIT); ok(w + 'x' + h + ': no card cut', !f.length, f); }
  await o.page.setViewportSize({ width:1366, height:768 });
  for(const l of ['hi','ur']){ await setP({ lang:l, size:'xl', at:Date.now() + (l === 'hi' ? 2000 : 3000) }); await W(1800); f = await ev(FIT); ok('language ' + l + ', biggest text: no card cut', !f.length, f); }
  await setP({ look:'rangoli', at:Date.now() + 5000 }); await W(1800);
  ok('Rangoli: same states, what is left first', await ev(`(${ORD})('.tn-cd', '.tn-it') && document.querySelectorAll('.tn-it.is-f').length > 0`));
  ok('no page errors (TV)', o.errs.length === 0, o.errs); await o.b.close();
}
Promise.all([admin(), tv()]).then(()=>console.log(`RESULT ${pass} passed, ${fail} failed`));
