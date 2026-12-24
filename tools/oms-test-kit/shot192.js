// ROUND 192 screenshots: node shot192.js FILE OUTPREFIX [W] [H] [light|dark] [n|l|xl] [lang]   -> one PNG per page of the Rangoli TV
const { openOms } = require('./harness.js');
(async()=>{ const [,, F, out, W, H, theme, size, lang] = process.argv;
  const o = await openOms(F, { viewport:{ width:+(W || 1366), height:+(H || 768) }, deviceScaleFactor:+(process.env.DSF || 1) }), ev = o.ev, pg = o.page;
  await ev(require('./demo192.js'));
  await ev(`saveMachineSettings({ machineDown:{ pneu:{ at:Date.now(), note:'Belt' } }, tvPrefs:{ tv1:{ look:'rangoli', theme:'${theme || 'light'}', size:'${size || 'n'}', lang:'${lang || 'en'}', at:Date.now(), snd:true } } })`);
  await o.login('tv1'); await pg.waitForTimeout(3000);
  const ks = await ev(`[...document.querySelectorAll('.tn-pg')].map(p=>p.dataset.k)`); console.log(ks.join(' '));
  for(let i = 0; i < ks.length; i++){ await ev(`tnShow('${ks[i]}', true)`); await pg.waitForTimeout(700);
    const over = await ev(`(()=>{ const r = []; document.querySelectorAll('.tn-pg.on .tn-cd, .tn-pg.on .tn-tb').forEach(c=>{ if(c.scrollHeight > c.clientHeight + 1) r.push('TALL ' + c.innerText.slice(0, 24).replace(/\\n/g, '|') + ' ' + (c.scrollHeight - c.clientHeight)); }); document.querySelectorAll('.tn-stage *').forEach(e=>{ if(e.closest('svg') || e.closest('.tv-msgpill') || !e.clientWidth) return; if(e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') r.push('CUT ' + e.className + ' ' + e.textContent.slice(0, 30)); }); return r; })()`);
    console.log(ks[i], over.length ? JSON.stringify(over.slice(0, 6)) : 'fits'); await pg.screenshot({ path:`${out}${i}.png` }); }
  if(o.errs.length) console.log('ERRORS', o.errs); await o.b.close(); })();
