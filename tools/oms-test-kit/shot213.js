// Attendance page of the admin (ROUND 213): node shot213.js FILE OUTPREFIX [W] [H] [lang] [dark]
const { openOms } = require('./harness.js');
const [,, F, OUT, W, H, LANG, DARK] = process.argv;
const demo = ()=>{ const N = Date.now(), D = 86400000, dk0 = localDateKey(N);
  const P = [['p1','Bilal Hussain','packaging'],['f1','Imran Shaikh','filling'],['m1','Rafiq Ahmed','manager'],['s1','Sameer','sales'],['e1','Nadeem Akhtar','packaging'],['e2','Shahrukh Mansoori','filling'],['e3','Vikas Kumar','packaging'],['e4','Tasleem Bano','packaging'],['e5','Mohammad Arif','filling'],['e6','Suresh','packaging']];
  P.forEach(([u, n, r])=>{ __seed('users', u, { id:u, username:u, name:n, role:r, active:true }); });
  const d = __db.get('attendance'); if(d) [...d.keys()].forEach(k=>d.delete(k));
  for(let b = 0; b < 24; b++){ const ts0 = N - b * D, dk = localDateKey(ts0); if(isSundayDateKey(dk)) continue;
    P.forEach(([u, n], i)=>{ const h = (b * 7 + i * 3) % 11, ts = Date.parse(dk + 'T09:0' + (i % 10) + ':00'), id = attendanceDayId(u, dk), base = { id, username:u, name:n, timestamp:ts, markedAt:ts, lat:28.65, lng:77.24, note:'', fieldLocation:'' };
      if(b === 0 && i === 9) return;
      if(h === 5) __seed('attendance', id, Object.assign(base, { type:'absent', selfAbsent:true, why:'sick', whyText:'Fever', lat:null, lng:null }));
      else if(h === 8 && b) __seed('attendance', id, Object.assign(base, { type:'halfday', markedByAdmin:true, markedByUsername:'m1', markedByName:'Rafiq Ahmed', lat:null, lng:null }));
      else __seed('attendance', id, Object.assign(base, { type:'present' }, i % 3 === 1 ? { wifi:true, lat:null, lng:null } : i === 3 ? { fieldLocation:'Chandni Chowk, Delhi' } : {})); }); } };
module.exports = { demo };
if(require.main === module) (async()=>{ const o = await openOms(F, { dpr:2, viewport:{ width:+(W || 390), height:+(H || 844) } }), ev = o.ev; await ev(`(${demo})()`); await o.login('a1'); await o.page.waitForTimeout(800);
  await ev(`(()=>{ S.language = '${LANG || 'en'}'; if(${+(DARK || 0)}){ S.theme = 'green-dark'; applyDocumentPrefAttrs(); } if('${LANG}' === 'ur') document.documentElement.dir = 'rtl'; S.view = 'attendance'; lastRenderedHtml = null; render(); window.scrollTo(0, 0); })()`); await o.page.waitForTimeout(500);
  console.log('page height', await ev(`document.documentElement.scrollHeight`), 'days', await ev(`document.querySelectorAll('[data-att-day]').length`), 'errs', o.errs);
  await o.page.screenshot({ path:OUT + '-top.png' });
  const y = await ev(`(()=>{ const e = document.querySelector('.ad') || document.querySelector('.date-group-header, table'); return e ? e.getBoundingClientRect().top + scrollY - 70 : 400; })()`); await ev(`(document.querySelector('.content')||{}).scrollTop = 0`); await o.page.waitForTimeout(200); await o.page.screenshot({ path:OUT + '-list.png' });
  if(await ev(`!!document.querySelector('[data-att-day]')`)){ await o.page.click('[data-att-day] >> nth=2'); await o.page.waitForTimeout(300); await o.page.screenshot({ path:OUT + '-open.png' }); }
  await o.b.close(); })().catch(e=>{ console.log(e); process.exit(1); });
