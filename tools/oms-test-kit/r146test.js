// Round 146: top bar and bottom bar always stay
const { openOms } = require('./harness.js'); const fs = require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,400):''));} };
(async()=>{ const o = await openOms(process.argv[2], { mobile:true }); const ev=o.ev;
  await ev(eval(SCEN)); await o.login('a1'); await o.page.waitForTimeout(400);
  for(const v of ['home','orders','plan']){
    await ev(`(()=>{ S.view='${v}'; render(); })()`); await o.page.waitForTimeout(300);
    await ev(`(()=>{ const c=document.querySelector('.content'); c.scrollTop = 1500; c.dispatchEvent(new Event('scroll')); })()`); await o.page.waitForTimeout(400);
    const r = await ev(`(()=>{ const tb=document.querySelector('.topbar'), nb=document.querySelector('.navbar'); const a=tb.getBoundingClientRect(), b=nb.getBoundingClientRect(); return { cond: tb.classList.contains('tb-condensed'), tbTop:Math.round(a.top), tbH:Math.round(a.height), label: getComputedStyle(tb.querySelector('.screen-label') || tb).opacity, nbBottom:Math.round(b.bottom), nbH:Math.round(b.height), vh: innerHeight }; })()`);
    ok(`${v}: scrolled down -- top bar full and in place, bottom bar in place`, !r.cond && r.tbTop === 0 && r.tbH >= 55 && r.nbH > 40 && Math.abs(r.nbBottom - r.vh) <= 2, r);
    await ev(`(()=>{ lastRenderedHtml=null; render(); })()`); await o.page.waitForTimeout(300);
    ok(`${v}: still full after a data refresh`, await ev(`!document.querySelector('.topbar').classList.contains('tb-condensed')`));
  }
  await ev(`document.documentElement.classList.add('kb-open')`); await o.page.waitForTimeout(200);
  ok('keyboard up: bottom bar stays', await ev(`getComputedStyle(document.querySelector('.navbar')).display !== 'none'`));
  await ev(`document.documentElement.classList.remove('kb-open')`);
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3));
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail?1:0); })();
