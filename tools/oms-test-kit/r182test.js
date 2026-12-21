// Round 182: Tally: Filling / Packing. With the switch (attendanceSettings/current.workOn) on, the admin's Book in Daily
// Work sends a filling / packing entry to Office Pro (tallyWant + tallySent, own field write); Book again = take back
// (before Office Pro took it) or Undo (after); the function workPull writes tallyTook / tally / booked / tallyMsg.
// Locked for edit / delete while with Office Pro. Switch off = Book works as before. node r182test.js FILE [SHOTPREFIX]
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
(async()=>{
  const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1, viewport:{ width:390, height:844 } }); const ev = o.ev, pg = o.page;
  await o.login('a1'); await pg.waitForTimeout(400);
  ok('build is preview207 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 207 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview207 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview207'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  // seed today's entries: 2 filling of one item, 1 packing, 1 purchase
  await ev(`(()=>{ const n = Date.now();
    __seed('activityLog','tf1',{ id:'tf1', kind:'filling', key:'Olife__1L', itemLabel:'Olife 1L', qty:120, rawCat:'Olive Oil', mlPer:1000, method:'manual', at:n-3*3600e3, by:'Imran Shaikh', byUsername:'f1' });
    __seed('activityLog','tf2',{ id:'tf2', kind:'filling', key:'Olife__1L', itemLabel:'Olife 1L', qty:60, rawCat:'Olive Oil', mlPer:1000, actualMl:61000, at:n-2*3600e3, by:'Imran Shaikh', byUsername:'f1' });
    __seed('activityLog','tp1',{ id:'tp1', kind:'packaging', key:'Olife__1L', itemLabel:'Olife 1L', qty:96, batch:'045 / Dec 2026', at:n-3600e3, by:'Bilal Hussain', byUsername:'p1' });
    __seed('activityLog','tu1',{ id:'tu1', kind:'purchase', cat:'Olive Oil', ml:35000, at:n-4*3600e3, by:'Adeel Khan', byUsername:'a1' });
    window.__confirms = []; showConfirm = function(m, yes){ __confirms.push(String(m)); yes(); };
    S.dailyWorkDate = localDateKey(n); S.view='dailywork'; lastRenderedHtml = null; render(); })()`); await pg.waitForTimeout(800);
  const doc = id => ev(`JSON.parse(JSON.stringify(__db.get('activityLog').get('${id}') || null))`);
  const book = id => ev(`document.querySelector('[data-book="activityLog|${id}"]').click()`);
  const rerender = ()=>ev(`(()=>{ lastRenderedHtml = null; render(); })()`);
  // 1. switch OFF: Book works as before (booked true, no tally fields)
  ok('switch off by default', await ev(`workOn() === false`));
  await book('tf1'); await pg.waitForTimeout(400);
  let d = await doc('tf1');
  ok('switch off: Book marks the entry booked, no tally fields', d.booked === true && !d.tallySent && !('tallyWant' in d), d);
  await book('tf1'); await pg.waitForTimeout(400); d = await doc('tf1');
  ok('switch off: Undo unbooks as before', d.booked === false && !d.tallySent, d);
  // 2. Document Verification card + switch on
  await ev(`(()=>{ S.view='verify'; lastRenderedHtml = null; render(); })()`); await pg.waitForTimeout(700);
  const C0 = await ev(`(()=>{ const c = document.getElementById('vtWorkCard'); return c ? c.innerText : null; })()`);
  ok('Document Verification has the "Tally: Filling / Packing" card (Off, WORK-DEPLOY note, address)', C0 && /Tally: Filling \/ Packing: Off/.test(C0) && /WORK-DEPLOY\.bat/.test(C0) && /workPull/.test(C0), C0);
  ok('card sits after Tally bills and before Office Pro copy', await ev(`(()=>{ const a = document.getElementById('vtBillCard'), b = document.getElementById('vtWorkCard'), c = document.getElementById('vtMirrorCard'); return !!(a && b && c) && (a.compareDocumentPosition(b) & 4) && (b.compareDocumentPosition(c) & 4); })()`));
  await ev(`(()=>{ const x = document.getElementById('vtWorkOn'); x.checked = true; x.dispatchEvent(new Event('change')); })()`); await pg.waitForTimeout(700);
  ok('switch on: saved to attendanceSettings/current.workOn', await ev(`workOn() === true && (__db.get('attendanceSettings').get('current') || {}).workOn === true`));
  // 3. Book = send to Office Pro
  await ev(`(()=>{ S.view='dailywork'; lastRenderedHtml = null; render(); })()`); await pg.waitForTimeout(500);
  const doneN = ()=>ev(`Number((/(\\d+) of/.exec(document.querySelector('.dw-booked').innerText) || [])[1])`);
  const done0 = await doneN();
  // reads of a plain Book (switch off) on another entry, for comparison: the listener re-delivers the same way
  await ev(`S.attendanceSettings.workOn = false`); let rA = await ev(`__dbStats.reads`); await book('tu1'); await pg.waitForTimeout(500); const plainReads = (await ev(`__dbStats.reads`)) - rA;
  await book('tu1'); await pg.waitForTimeout(500); await ev(`S.attendanceSettings.workOn = true`);
  const w0 = await ev(`__dbStats.writes`), r0 = await ev(`__dbStats.reads`);
  await book('tf1'); await pg.waitForTimeout(500);
  d = await doc('tf1');
  ok('Book: tallyWant true + tallySent {op book, rev, by, byName, how}', d.tallyWant === true && d.tallySent && d.tallySent.op === 'book' && d.tallySent.rev > 1e9 && d.tallySent.by === 'a1' && d.tallySent.byName === 'Adeel Khan' && d.tallySent.how === 'Manual', d.tallySent);
  ok('Book: NOT marked booked (Office Pro books it)', d.booked !== true, d);
  ok('Book: one write, no more reads than a plain Book', (await ev(`__dbStats.writes`)) - w0 === 1 && (await ev(`__dbStats.reads`)) - r0 <= plainReads, { w: (await ev(`__dbStats.writes`)) - w0, r: (await ev(`__dbStats.reads`)) - r0, plainReads });
  ok('toast "Sent to Office Pro"', (await ev(`__toasts`)).some(x=>/Sent to Office Pro/.test(x)), await ev(`__toasts`));
  await rerender(); await pg.waitForTimeout(200);
  const row = id => ev(`(()=>{ const b = document.querySelector('[data-book="activityLog|${id}"]') || document.querySelector('[data-tally-wait="${id}"]'); const r = b && b.closest('.dwr'); return r ? { txt:r.innerText, btns:[...r.querySelectorAll('button')].map(x=>x.innerText + (x.disabled ? '[dis]' : '')) } : null; })()`);
  let R = await row('tf1');
  ok('row: chip "Sent to Office Pro", button "Take back", no Edit / Delete', R && /Sent to Office Pro/.test(R.txt) && R.btns.length === 1 && /Take back/.test(R.btns[0]), R);
  ok('counted as done in "N of M booked"', (await doneN()) === done0 + 1, { done0, now: await doneN() });
  // 4. take back before Office Pro took it
  await book('tf1'); await pg.waitForTimeout(500); d = await doc('tf1');
  ok('Take back: tallyWant / tallySent removed, entry open again', !('tallyWant' in d) && !d.tallySent && d.booked !== true, d);
  ok('Take back asked first', (await ev(`__confirms`)).some(x=>/Take this entry back from Office Pro/.test(x)));
  // 5. send again; Office Pro takes it (ack) -> take back refused
  await book('tf1'); await pg.waitForTimeout(400);
  await ev(`(()=>{ const e = __db.get('activityLog').get('tf1'); __seed('activityLog','tf1', Object.assign({}, e, { tallyWant:false, tallyTook:{ at:Date.now(), rev:e.tallySent.rev } })); })()`); await pg.waitForTimeout(500);
  ok('after ack the phone sees "took"', await ev(`tallyState(S.activityLog.find(x=>x.id==='tf1')) === 'took'`));
  await rerender(); await pg.waitForTimeout(200); R = await row('tf1');
  ok('row: "In Office Pro — approval pending" + Undo', R && /In Office Pro/.test(R.txt) && /Undo/.test(R.btns[0]), R);
  // a stale phone that still thinks "sent": take back is refused by the transaction
  await ev(`(()=>{ const e = S.activityLog.find(x=>x.id==='tf1'); e.tallyWant = true; delete e.tallyTook; window.__toasts.length = 0; tallyBookClick(e); })()`); await pg.waitForTimeout(500);
  d = await doc('tf1');
  ok('stale "sent": take back refused (Office Pro already took it), nothing removed', d.tallySent && d.tallyTook && (await ev(`__toasts`)).some(x=>/already taken it/.test(x)), { d, t: await ev(`__toasts`) });
  // 6. Office Pro books tf1 + tf2 in one voucher (tf2 sent first)
  await book('tf2'); await pg.waitForTimeout(400);
  await ev(`(()=>{ ['tf1','tf2'].forEach(id=>{ const e = __db.get('activityLog').get(id); __seed('activityLog', id, Object.assign({}, e, { tallyWant:false, tallyTook:{ at:Date.now(), rev:e.tallySent.rev }, booked:true, tally:{ no:'SJ-45', at:Date.now(), n:2, rev:e.tallySent.rev } })); }); })()`); await pg.waitForTimeout(500);
  await rerender(); await pg.waitForTimeout(200); R = await row('tf2');
  ok('booked by Office Pro: chip "Tally voucher SJ-45 (2 entries together)" + Booked', R && /Tally voucher SJ-45 \(2 entries together\)/.test(R.txt) && /Booked/.test(R.txt) && /Undo/.test(R.btns[0]), R);
  // 7. Undo after booking -> op undo, rev bigger
  const rev1 = (await doc('tf2')).tallySent.rev;
  await ev(`window.__fakeNow = 0`); await pg.waitForTimeout(1100);
  await book('tf2'); await pg.waitForTimeout(500); d = await doc('tf2');
  ok('Undo: tallyWant true, tallySent.op undo, rev not smaller, tally kept until Office Pro undoes it', d.tallyWant === true && d.tallySent.op === 'undo' && d.tallySent.rev >= rev1 && d.tally && d.tally.no === 'SJ-45', d);
  ok('Undo asked first (voucher wording)', (await ev(`__confirms`)).some(x=>/Undo this entry in Tally/.test(x)));
  await rerender(); await pg.waitForTimeout(200); R = await row('tf2');
  ok('row: "Undo sent to Office Pro" + disabled button', R && /Undo sent to Office Pro/.test(R.txt) && /\[dis\]/.test(R.btns[0]), R);
  // Office Pro undid it (function "undone"): all tally fields gone, booked false
  await ev(`(()=>{ const e = Object.assign({}, __db.get('activityLog').get('tf2')); ['tallyWant','tallySent','tallyTook','tally','tallyMsg'].forEach(k=>delete e[k]); e.booked = false; __seed('activityLog','tf2', e); })()`); await pg.waitForTimeout(500);
  await rerender(); await pg.waitForTimeout(200); R = await row('tf2');
  ok('after "undone": the entry is open again (Book + Edit)', R && /Book/.test(R.btns.join(' ')) && !/Office Pro/.test(R.txt), R);
  // 8. Office Pro's note
  await ev(`(()=>{ const e = __db.get('activityLog').get('tf1'); __seed('activityLog','tf1', Object.assign({}, e, { tallyMsg:{ text:'Item missing in Tally: Olife 1L', at:Date.now() } })); })()`); await pg.waitForTimeout(500);
  await rerender(); await pg.waitForTimeout(200); R = await row('tf1');
  ok('Office Pro problem note shows on the row', R && /Office Pro: Item missing in Tally: Olife 1L/.test(R.txt), R);
  // 9. locks: edit / delete refused while with Office Pro
  await ev(`(()=>{ window.__alerts = []; const a = showAlert; showAlert = function(m){ __alerts.push(String(m)); }; editDailyEntry('activityLog','tf1'); deleteDailyEntry('activityLog','tf1'); })()`); await pg.waitForTimeout(300);
  ok('edit + delete refused while with Office Pro', (await ev(`__alerts`)).length === 2 && !(await ev(`!!document.getElementById('editLogSave')`)) && !!(await doc('tf1')), await ev(`__alerts`));
  ok('Home recent activity treats it as booked', await ev(`(getMyEntries('a1').concat(getMyEntries('f1')).find(x=>x.refId==='tf1') || {}).booked === true`));
  // 10. Book all remaining: packing goes to Office Pro, purchase is booked as before
  if(SHOT){ await ev(`(()=>{ const e = __db.get('activityLog').get('tf1'); const c = Object.assign({}, e); delete c.tallyMsg; __seed('activityLog','tf1', c); })()`); await pg.waitForTimeout(400); }
  await ev(`(()=>{ __toasts.length = 0; lastRenderedHtml = null; render(); })()`); await pg.waitForTimeout(200);
  await ev(`document.getElementById('dwBookAllBtn').click()`); await pg.waitForTimeout(600);
  const dp = await doc('tp1'), du = await doc('tu1'), d2 = await doc('tf2');
  ok('Book all: packing + the open filling sent to Office Pro (not booked)', dp.tallyWant === true && dp.tallySent.op === 'book' && dp.booked !== true && d2.tallyWant === true, { dp, d2 });
  ok('Book all: purchase booked as before (no tally fields)', du.booked === true && !du.tallySent, du);
  ok('Book all toast says how many went to Office Pro', (await ev(`__toasts`)).some(x=>/2 sent to Office Pro/.test(x)), await ev(`__toasts`));
  ok('everything counted done (no "Book all remaining" left)', await ev(`(()=>{ lastRenderedHtml = null; render(); const t = document.querySelector('.dw-booked').innerText; const m = /(\\d+) of (\\d+)/.exec(t); return !!m && m[1] === m[2] && !document.getElementById('dwBookAllBtn'); })()`), await ev(`document.querySelector('.dw-booked').innerText`));
  if(SHOT){ await pg.waitForTimeout(300); await ev(`document.getElementById('dwsec-filling').scrollIntoView({ block:'start' })`); await pg.waitForTimeout(300); await pg.screenshot({ path: SHOT + '_daily.png' }); }
  // 11. a non-admin owner sees no Edit / Delete on an entry with Office Pro
  const f = await openOms(process.argv[2]); await f.login('f1');
  await f.ev(`(()=>{ const n = Date.now(); __seed('activityLog','x1',{ id:'x1', kind:'filling', key:'Olife__1L', itemLabel:'Olife 1L', qty:12, rawCat:'Olive Oil', mlPer:1000, at:n-600e3, by:'Imran Shaikh', byUsername:'f1', tallyWant:true, tallySent:{ at:n, by:'a1', byName:'Adeel Khan', rev:1, op:'book', how:'' } });
    __seed('activityLog','x2',{ id:'x2', kind:'filling', key:'Olife__1L', itemLabel:'Olife 1L', qty:6, rawCat:'Olive Oil', mlPer:1000, at:n-300e3, by:'Imran Shaikh', byUsername:'f1' }); })()`); await f.page.waitForTimeout(600);
  const F = await f.ev(`(()=>{ S.dailyWorkDate = localDateKey(Date.now()); S.view='dailywork'; lastRenderedHtml = null; render(); return [...document.querySelectorAll('.dwr')].map(r=>({ txt:r.innerText, edit:!!r.querySelector('[data-edit-entry]'), id:(r.querySelector('[data-edit-entry]') || {}).getAttribute ? r.querySelector('[data-edit-entry]').getAttribute('data-edit-entry') : '' })); })()`);
  const fx1 = F.find(r=>/Sent to Office Pro/.test(r.txt)), fx2 = F.find(r=>r.edit);
  ok('filling user: entry with Office Pro has no Edit / Delete; the other one still has Edit', !!fx1 && !fx1.edit && !!fx2 && /x2/.test(fx2.id), F);
  await f.b.close();
  // 12. Hindi
  await ev(`(()=>{ S.language='hi'; S.view='verify'; lastRenderedHtml = null; render(); })()`); await pg.waitForTimeout(600);
  ok('Hindi: card title translated', await ev(`/फिलिंग \\/ पैकिंग/.test(document.getElementById('vtWorkCard').innerText)`));
  if(SHOT){ await ev(`(()=>{ S.language='en'; _vt.status = Object.assign({}, _vt.status, { workPull:{ at:Date.now() - 180000, n:3, waiting:3 } }); lastRenderedHtml = null; render(); })()`); await pg.waitForTimeout(500); await ev(`document.getElementById('vtWorkCard').scrollIntoView({ block:'center' })`); await pg.waitForTimeout(300); await pg.screenshot({ path: SHOT + '_card.png' }); }
  await ev(`S.language='en'`);
  const errs = o.errs.filter(e=>!/not-found/.test(e));
  ok('no page errors', errs.length === 0, errs);
  console.log(`RESULT ${fail ? 'FAIL' : 'PASS'} ${pass}/${pass+fail}`); await o.b.close(); process.exit(fail ? 1 : 0);
})();
