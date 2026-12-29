// End-to-end crawl: every tab of a role, every button on it, modals, overflow, errors, reads
const { openOms } = require('./harness.js'); const fs = require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
const [,, FILE, ROLE, VP, OUT] = process.argv;
const vp = VP === 'desk' ? { viewport:{ width:1366, height:800 } } : { mobile:true, viewport:{ width:390, height:844 } };
const SKIP = /log ?out|sign out|logout|delete account|reset (all|everything)|wipe|reload|update now|install|exit tv|clear all data/i;
(async()=>{
  const o = await openOms(FILE, vp); const ev = o.ev; const rep = { role:ROLE, vp:VP, views:{}, errors:[], reads:{}, overflow:[], issues:[] };
  await o.page.route('**/*', r=>r.request().isNavigationRequest() && r.request().frame() === o.page.mainFrame() ? (rep.issues.push({ issue:'navigation', url:r.request().url().slice(0,80), last:global.__last }), r.abort()) : r.fallback());
  await ev(eval(SCEN));
  await ev(`(()=>{ __seed('users','tv1',{ id:'tv1', username:'tv1', name:'TV SCREEN', role:'factory_tv' }); window.open = ()=>null; window.print = ()=>{}; history.back = ()=>{}; history.go = ()=>{}; try{ URL.createObjectURL = ()=>'blob:x'; }catch(e){} HTMLAnchorElement.prototype.click = function(){}; })()`);
  const r0 = await ev(`({ r:__dbStats.reads, l:__dbStats.listens })`);
  await o.login(ROLE); await o.page.waitForTimeout(2500);
  // ROUND 204 -- a dropdown of the browser on screen, or an in-app one whose box does not show its choice
  await ev(`(()=>{ window.__drop = {}; setInterval(()=>{ document.querySelectorAll('select').forEach(e=>{ const h = ((document.querySelector('#modalOverlay h3') || {}).textContent || S.view).trim().slice(0, 40), n = h + ' / ' + (e.id || e.className || [...e.attributes].map(a=>a.name).join(' ')); window.__dropN = window.__dropN || {}; window.__dropN[n] = 1;
    if(e.offsetParent) window.__drop['NATIVE ' + n] = 1; else { const w = e.closest('.idd-wrap'), t = w && w.querySelector('.idd-trigger-text'), op = e.options[e.selectedIndex]; if(t && t.offsetParent && op && t.textContent.trim() !== (op.dataset.full || op.textContent).trim()) window.__drop['STALE ' + n + ' [' + t.textContent + ' | ' + op.textContent + ']'] = 1; } }); }, 120); })()`);
  const r1 = await ev(`({ r:__dbStats.reads, l:__dbStats.listens })`);
  rep.reads.login = { reads:r1.r - r0.r, listens:r1.l - r0.l };
  await o.page.waitForTimeout(20000);
  const r2 = await ev(`({ r:__dbStats.reads, l:__dbStats.listens })`);
  rep.reads.idle20s = { reads:r2.r - r1.r, listens:r2.l - r1.l };
  const tabs = await ev(`(roleDef(S.currentUser.role).tabs || []).slice()`);
  rep.tabs = tabs;
  const errAt = ()=>o.errs.length;
  for(const v of tabs){
    const e0 = errAt();
    await ev(`(()=>{ closeModal && closeModal(true); S.view=${JSON.stringify(v)}; lastRenderedHtml=null; render(); })()`); await o.page.waitForTimeout(400);
    const info = await ev(`(()=>{ const c=document.querySelector('#root .content') || document.getElementById('root'); const W=innerWidth;
      const wide=[...document.querySelectorAll('#root *')].filter(e=>{ const r=e.getBoundingClientRect(); if(!(r.width>0) || r.right <= W+2) return false; let p=e.parentElement; while(p && p.id!=='root'){ const s=getComputedStyle(p); if(/hidden|clip|auto|scroll/.test(s.overflowX)) return false; p=p.parentElement; } return true; }).slice(0,4).map(e=>(e.className||e.tagName).toString().slice(0,40)+':'+Math.round(e.getBoundingClientRect().right));
      return { text:(c.innerText||'').length, docW:document.documentElement.scrollWidth, W, wide, btns:[...(c.querySelectorAll('button, [role=button]'))].filter(b=>b.offsetParent).length }; })()`);
    rep.views[v] = { textLen:info.text, buttons:info.btns, errors:[] };
    if(info.docW > info.W + 1 || info.wide.length) rep.overflow.push({ view:v, docW:info.docW, wide:info.wide });
    if(info.text < 20) rep.issues.push({ view:v, issue:'nearly empty view' });
    const n = Math.min(info.btns, 45);
    for(let i=0;i<n;i++){
      const e1 = errAt();
      const lab = await ev(`(()=>{ closeModal && closeModal(true); document.querySelectorAll('#appAlertOverlay, .fm, .dsp, .lux-burst, #tvMsgBig, #tvNotes').forEach(x=>x.remove()); if(typeof _tvPreview!=='undefined' && _tvPreview && S.currentUser.role!=='factory_tv'){ exitTvPreview(); }
        S.view=${JSON.stringify(v)}; lastRenderedHtml=null; render(); const c=document.querySelector('#root .content') || document.getElementById('root');
        const bs=[...c.querySelectorAll('button, [role=button]')].filter(b=>b.offsetParent); const b=bs[${i}]; if(!b) return null; const t=(b.textContent||b.getAttribute('aria-label')||b.title||b.id||'').trim().replace(/\\s+/g,' ').slice(0,40);
        if(${SKIP}.test(t)) return '[skip] '+t; const sig=()=>{ const h=document.body.innerHTML; let x=0; for(let k=0;k<h.length;k+=7) x=(x*31+h.charCodeAt(k))|0; return [x, S.view, (window.__toasts||[]).length, __dbStats.writes, (document.querySelector('#root .content')||{}).scrollTop, location.hash, (window.__alerts||[]).length].join('|'); };
        window.__sig0 = sig(); window.__sigFn = sig; try{ b.click(); }catch(e){ return 'THROW '+t+': '+e.message; } return t; })()`);
      if(lab === null) break;
      global.__last = v + ' / ' + lab; process.stderr.write('> ' + global.__last + '\n');
      await o.page.waitForTimeout(lab && lab.startsWith('[skip]') ? 0 : 350);
      if(lab && !lab.startsWith('[skip]')){
        const m = await ev(`(()=>{ const md=document.querySelector('#modalOverlay .modal'); if(!md) return null; return { sw:md.scrollWidth, cw:md.clientWidth, h:(md.querySelector('h3')||{}).textContent || '' }; })()`);
        if(m && m.sw > m.cw + 2) rep.overflow.push({ view:v, button:lab, modal:m.h, sw:m.sw, cw:m.cw });
      }
      if(lab && !lab.startsWith('[skip]') && !lab.startsWith('THROW')){ await o.page.waitForTimeout(250); const same = await ev(`window.__sigFn() === window.__sig0`); if(same) (rep.dead = rep.dead || []).push(v + ' / ' + lab); }
      if(errAt() > e1) rep.views[v].errors.push({ button:lab, errs:o.errs.slice(e1) });
      if(process.env.DEEP && lab && !lab.startsWith('[skip]') && !lab.startsWith('THROW')){
        const nm = await ev(`(()=>{ const md=document.querySelector('#modalOverlay .modal'); if(!md) return 0; return [...md.querySelectorAll('button, [role=button]')].filter(b=>b.offsetParent && b.id!=='modalCloseX').length; })()`);
        rep.deep = rep.deep || 0;
        for(let j=0;j<Math.min(nm, 25);j++){
          const e2 = errAt();
          const l2 = await ev(`(()=>{ closeModal && closeModal(true); document.querySelectorAll('#appAlertOverlay, .fm, .dsp, .lux-burst, #tvMsgBig, #tvNotes').forEach(x=>x.remove()); if(typeof _tvPreview!=='undefined' && _tvPreview && S.currentUser.role!=='factory_tv'){ exitTvPreview(); }
            S.view=${JSON.stringify(v)}; lastRenderedHtml=null; render(); const c=document.querySelector('#root .content') || document.getElementById('root');
            const bs=[...c.querySelectorAll('button, [role=button]')].filter(b=>b.offsetParent); const b=bs[${i}]; if(!b) return null; try{ b.click(); }catch(e){} return 'ok'; })()`);
          if(!l2) break; await o.page.waitForTimeout(300);
          const l3 = await ev(`(()=>{ const md=document.querySelector('#modalOverlay .modal'); if(!md) return null; const bs=[...md.querySelectorAll('button, [role=button]')].filter(b=>b.offsetParent && b.id!=='modalCloseX'); const b=bs[${j}]; if(!b) return null; const t=(b.textContent||b.getAttribute('aria-label')||b.title||'').trim().replace(/\s+/g,' ').slice(0,40); if(${SKIP}.test(t)) return '[skip] '+t; try{ b.click(); }catch(e){ return 'THROW '+t+': '+e.message; } return t; })()`);
          if(l3 === null) break; rep.deep++;
          process.stderr.write('>> ' + lab + ' :: ' + l3 + '\n'); global.__last = v + ' / ' + lab + ' :: ' + l3;
          await o.page.waitForTimeout(300);
          const m2 = await ev(`(()=>{ const md=document.querySelector('#modalOverlay .modal'); if(!md) return null; return { sw:md.scrollWidth, cw:md.clientWidth, h:(md.querySelector('h3')||{}).textContent || '' }; })()`);
          if(m2 && m2.sw > m2.cw + 2) rep.overflow.push({ view:v, button:lab + ' :: ' + l3, modal:m2.h, sw:m2.sw, cw:m2.cw });
          if(errAt() > e2) rep.views[v].errors.push({ button:lab + ' :: ' + l3, errs:o.errs.slice(e2) });
        }
      }
      if(lab && lab.startsWith('THROW')) rep.views[v].errors.push({ button:lab });
    }
    if(errAt() > e0 && !rep.views[v].errors.length) rep.views[v].errors.push({ render:o.errs.slice(e0) });
  }
  // reads after crawling everything, then idle again (nothing should keep re-listening)
  const r3 = await ev(`({ r:__dbStats.reads, l:__dbStats.listens })`);
  await ev(`(()=>{ closeModal && closeModal(true); S.view='home'; render(); })()`); await o.page.waitForTimeout(15000);
  const r4 = await ev(`({ r:__dbStats.reads, l:__dbStats.listens })`);
  rep.reads.crawl = { reads:r3.r - r2.r, listens:r3.l - r2.l }; rep.reads.idleAfter15s = { reads:r4.r - r3.r, listens:r4.l - r3.l };
  rep.reads.meter = await ev(`fsMeterSummary()`);
  rep.dropdowns = await ev(`({ seen:Object.keys(window.__dropN || {}), bad:Object.keys(window.__drop || {}) })`); console.log('dropdowns seen', rep.dropdowns.seen.length, 'bad', JSON.stringify(rep.dropdowns.bad));
  rep.errors = o.errs;
  fs.writeFileSync(OUT, JSON.stringify(rep, null, 1));
  console.log(ROLE, VP, 'dead', JSON.stringify(rep.dead || []), 'deep', rep.deep || 0, 'views', tabs.length, 'errors', o.errs.length, 'overflow', rep.overflow.length, 'reads', JSON.stringify(rep.reads.login), JSON.stringify(rep.reads.idle20s), JSON.stringify(rep.reads.idleAfter15s));
  await o.b.close();
})().catch(e=>{ console.error('CRASH', e.message); process.exit(2); });
