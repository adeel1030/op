const { openOms } = require('./harness.js'); const fs = require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
(async()=>{ const o = await openOms(process.argv[2], { dpr:2 }); await o.ev(eval(SCEN)); await o.login('a1'); await o.ev(`(()=>{ S.view='orders'; render(); })()`); await o.page.waitForTimeout(400);
 const r = await o.ev(`['now','late','pend'].map(id=>{ const el=document.querySelector('.order-tile[data-order-id="'+id+'"] .ot-eta'); return [id, el ? el.innerText.replace(/\\n/g,' | ') : null, !!(el && el.querySelector('.ot-eta-plan.past'))]; })`);
 console.log(JSON.stringify(r));
 const good = /Estimated dispatch.*\| Planned dispatch: (Today|Tomorrow)/.test(r[0][1]) && /Planned dispatch/.test(r[1][1]) && r[1][2] && !/Planned/.test(r[2][1]);
 console.log(good ? 'ok OMS' : 'FAIL OMS', o.errs);
 await o.ev(`document.querySelector('.order-tile[data-order-id="now"]').scrollIntoView({block:'center'})`); await o.page.screenshot({ path:(process.argv[3] || '.') + '/eta_planned_tile.png' }); await o.b.close(); })();
