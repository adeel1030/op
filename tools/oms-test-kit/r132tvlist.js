const { openOms } = require('./harness.js');
(async()=>{ const o = await openOms(process.argv[2], { viewport:{ width:1920, height:1080 } });
 await o.ev(`(()=>{ window.__colls=new Set(); const oc=fsDb.collection.bind(fsDb); fsDb.collection=n=>{ __colls.add(n); return oc(n); }; __seed('users','tv1',{ id:'tv1', username:'tv1', name:'TV', role:'admin', tvScreen:true }); })()`);
 await o.page.waitForTimeout(300); await o.login('tv1'); await o.page.waitForTimeout(500); await o.ev(`render()`); await o.page.waitForTimeout(300);
 const r = await o.ev(`({ colls:[...__colls], tv: !!document.querySelector('.tv') })`);
 const bad = ['payrollRuns','payrollSettings','salaryAdvances','attendanceBooks'].filter(c=>r.colls.includes(c));
 console.log(r.tv && !bad.length ? 'ok TV admin-role login: no admin-only lists, TV shown' : 'FAIL', bad, o.errs.slice(0,2));
 await o.login('a1'); const r2 = await o.ev(`[...__colls]`); console.log(['payrollRuns','attendanceBooks'].every(c=>r2.includes(c)) ? 'ok real admin still gets them' : 'FAIL admin', ); await o.b.close(); })();
