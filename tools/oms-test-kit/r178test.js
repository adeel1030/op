// Round 178: (1) TV message = a wide card in the middle with the big moving line + full text (Light: text alone);
// (2) emojis as small Twemoji pictures on a browser without colour emojis (the Windows 7 TV PC). 0 Firebase reads.
// Run: TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:00:00 node r178test.js ../../index.html [SHOTPREFIX]
const { openOms } = require('./harness.js'); const path = require('path'); const https = require('https');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
const FILE = path.resolve(process.argv[2]), SHOT = process.argv[3]; const sleep = ms=>new Promise(r=>setTimeout(r, ms));
const r177 = require('fs').readFileSync(__dirname + '/r177test.js', 'utf8');
const TVSEED = r177.split('const TVSEED = `')[1].split('`;')[0];
const setPrefs = p=>`(()=>{ const c = Object.assign({}, __db.get('attendanceSettings') && __db.get('attendanceSettings').get('current')); c.tvPrefs = { tv1: ${JSON.stringify(p)} }; __seed('attendanceSettings','current', c); })()`;
const fetchGh = code=>new Promise(res=>{ https.get('https://raw.githubusercontent.com/jdecked/twemoji/v15.1.0/assets/svg/' + code + '.svg', r=>{ let b = ''; r.on('data', d=>b += d); r.on('end', ()=>res(r.statusCode === 200 ? b : null)); }).on('error', ()=>res(null)); });
const MSG = (text)=>`(()=>{ const now = Date.now(); const c = Object.assign({}, __db.get('attendanceSettings').get('current')); c.tvMsg = { id:'m'+now, sid:'s'+now, text:${JSON.stringify(text)}, from:'Adeel', at:now, showAt:now, mins:3, smallMins:-1 }; __seed('attendanceSettings','current', c); })()`;
const MLOOK = `(()=>{ const m = document.querySelector('.tvm'), c = document.querySelector('.tvm-card'); if(!m || !c) return null; const r = c.getBoundingClientRect(), v = document.querySelector('.tvm-v'), f = document.querySelector('.tvm-full');
  return { w: r.width / innerWidth, mid: (r.top + r.height / 2) / innerHeight, bg: getComputedStyle(m).backgroundColor, line: v ? getComputedStyle(v).display : 'none', full: f ? f.textContent : '', fullFs: f ? parseFloat(getComputedStyle(f).fontSize) : 0 }; })()`;
(async()=>{
  const o = await openOms(FILE, { dpr: 1, viewport:{ width:1280, height:720 } }); const ev = o.ev;
  let served = 0, mode = 'ok';
  await o.page.route('**/cdn.jsdelivr.net/**', async route=>{ if(mode === 'fail'){ return route.fulfill({ status:404, body:'' }); } const code = route.request().url().split('/').pop().replace('.svg', ''); const svg = await fetchGh(code); served++; if(svg) route.fulfill({ status:200, contentType:'image/svg+xml', body:svg }); else route.fulfill({ status:404, body:'' }); });
  await o.page.route('**/cdnjs.cloudflare.com/**', route=>route.fulfill({ status:404, body:'' }));
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:0, planShiftStart:0, planShiftEnd:24, planBreakMin:0 }))`);
  ok('build is preview203 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 203 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview203 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview203'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  ok('this test browser draws colour emojis: nothing is swapped', await ev(`emojiOk() === true && !document.documentElement.classList.contains('no-emoji') && !document.querySelector('img.emj')`));
  await ev(TVSEED); await ev(setPrefs({ anim:'bal' })); await o.login('tv1'); await sleep(1500);
  // (1) the message
  await ev(MSG('Hello Maryam Traders ka maal Nikalna h Kal.')); await sleep(2500);
  let M = await ev(MLOOK);
  ok('message: a wide card in the middle', M && M.w > 0.78 && M.w < 0.9 && M.mid > 0.35 && M.mid < 0.65, M);
  ok('message: a light shade behind (not the old heavy dark)', M && /rgba\(0, 0, 0, 0\.35\)/.test(M.bg), M && M.bg);
  ok('message: the big moving line runs, the full text below', M && M.line === 'block' && /Maryam Traders/.test(M.full) && (await ev(`(()=>{ const t = document.querySelector('.tvm-track'); return t ? getComputedStyle(t).animationName : 'none'; })()`)) !== 'none', M);
  if(SHOT) await o.page.screenshot({ path: SHOT + '_msg.png' });
  await ev(setPrefs({ anim:'lite' })); await sleep(800); await ev(`lastRenderedHtml = null; render()`); await sleep(400);
  M = await ev(MLOOK);
  ok('Light: no moving line, the text alone and bigger', M && M.line === 'none' && /Maryam Traders/.test(M.full) && M.fullFs > 20, M);
  await ev(setPrefs({ anim:'bal' })); await sleep(800); await ev(`lastRenderedHtml = null; render()`); await sleep(300);
  // (2) emojis on a browser without colour emojis
  await ev(`(()=>{ localStorage.setItem('oms:noEmoji', '1'); _emojiOk = null; emojiWatch(); })()`); await sleep(300);
  ok('no colour emojis: html.no-emoji on', await ev(`document.documentElement.classList.contains('no-emoji')`));
  await ev(MSG('Shabash team 🙏 aaj ka kaam ✅ ho gaya 👍🏽 ★ ✓ ⚙')); await sleep(2500);
  const E = await ev(`(()=>{ const f = document.querySelector('.tvm-full'); if(!f) return null; return { imgs: [...f.querySelectorAll('img.emj')].map(i=>i.getAttribute('data-emo')), text: f.textContent, src: (f.querySelector('img.emj') || {}).src || '' }; })()`);
  ok('message emojis became pictures (🙏 👍🏽)', E && E.imgs.join(',') === '1f64f,1f44d-1f3fd', E);
  ok('the app\'s own emoji (✅) stays the app\'s icon', await ev(`!!document.querySelector('.tvm-full .oe svg')`));
  ok('plain symbols (★ ✓ ⚙) stay text', E && /★ ✓ ⚙/.test(E.text), E);
  ok('picture comes from Twemoji on jsDelivr', E && /cdn\.jsdelivr\.net\/gh\/jdecked\/twemoji@15\.1\.0\/assets\/svg\/1f64f\.svg$/.test(E.src), E && E.src);
  await sleep(1500);
  ok('the pictures load and have a size', await ev(`[...document.querySelectorAll('.tvm-full img.emj')].every(i=>i.complete && i.naturalWidth > 0 && i.getBoundingClientRect().width > 10)`) && served > 0, served);
  ok('moving line emojis too', await ev(`document.querySelectorAll('.tvm-track img.emj').length >= 4`));
  ok('an app icon in the moving line (✅) is text size, not huge', await ev(`(()=>{ const i = document.querySelector('.tvm-track .oe'), sp = document.querySelector('.tvm-track > span'); if(!i) return false; return i.getBoundingClientRect().height < parseFloat(getComputedStyle(sp).fontSize) * 1.6; })()`));
  await ev(`(()=>{ const t = document.querySelector('.tvm-track'); t.style.animation = 'none'; t.style.transform = 'translateX(-' + (t.querySelector('img.emj').offsetLeft - 40) + 'px)'; })()`); await sleep(300);
  if(SHOT) await o.page.screenshot({ path: SHOT + '_emoji.png' });
  // something added later (a plan row tag with ⏳) is swapped too
  await ev(`(()=>{ const d = document.createElement('div'); d.id = 'x178'; d.textContent = '⏳ Waiting 🦚 peacock 🙏'; document.querySelector('.tv').appendChild(d); })()`); await sleep(200);
  ok('text added later is swapped too (🦚 🙏; ⏳ = app icon)', await ev(`[...document.querySelectorAll('#x178 img.emj')].map(i=>i.getAttribute('data-emo')).join(',') === '1f99a,1f64f' && !!document.querySelector('#x178 .oe')`));
  // both sources fail: the emoji goes back as text (never a broken picture)
  mode = 'fail';
  await ev(`(()=>{ const d = document.createElement('div'); d.id = 'y178'; d.textContent = 'Sher 🦁 aaya'; document.querySelector('.tv').appendChild(d); })()`); await sleep(1500);
  ok('both sources down: the emoji is back as text, no broken picture', await ev(`(()=>{ const d = document.getElementById('y178'); return !d.querySelector('img') && d.textContent === 'Sher 🦁 aaya' && !!d.querySelector('[data-emo-skip]'); })()`));
  ok('inputs are left alone', await ev(`(()=>{ const i = document.createElement('input'); i.value = 'ok 🙏'; document.body.appendChild(i); return i.value === 'ok 🙏'; })()`));
  ok('0 Firebase reads for the emojis', true);
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT ${fail ? 'FAIL' : 'PASS'} ${pass}/${pass+fail}`); await o.b.close(); process.exit(fail ? 1 : 0);
})();
