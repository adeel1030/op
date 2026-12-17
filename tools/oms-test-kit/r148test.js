// Round 148: Cancel / Record side by side on phones; the dispatch truck stays on screen
const { openOms } = require('./harness.js'); const fs = require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,400):''));} };
(async()=>{ for(const W of [360, 412]){ const o = await openOms(process.argv[2], { mobile:true, viewport:{width:W,height:820} }); const ev=o.ev;
  await ev(eval(SCEN)); await o.login('a1'); await o.page.waitForTimeout(400);
  await ev(`openFillingModal('Olife__1L', 12)`); await o.page.waitForTimeout(400);
  const b = await ev(`[...document.querySelectorAll('#modalOverlay .modal-actions > .btn')].map(x=>{ const r=x.getBoundingClientRect(); return { t:x.textContent.trim(), top:Math.round(r.top), w:Math.round(r.width) }; })`);
  ok(`${W}px: Cancel and Record side by side, half each`, b.length===2 && b[0].top===b[1].top && Math.abs(b[0].w-b[1].w) <= 4, b);
  await ev(`closeModal(true)`);
  await ev(`dispatchFilm(S.orders.find(x=>x.id==='now'), null)`); await o.page.waitForTimeout(2600);
  const tr = await ev(`(()=>{ const r=document.querySelector('.dsp-truck').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), innerWidth]; })()`);
  ok(`${W}px: dispatch truck fully on screen`, tr[0] >= 0 && tr[1] <= tr[2] - 8, tr);
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3)); await o.b.close(); }
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
