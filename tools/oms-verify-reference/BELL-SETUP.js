// M A Products INDIA -- run by BELL-DEPLOY.bat: checks, backs up and adds the bell to functions/index.js and firebase.json.
// Running it again changes nothing. It never opens or prints any key.
'use strict';
const fs = require('fs'), path = require('path');
const here = __dirname, f = p=>path.join(here, p);
const stop = m=>{ console.log('\n  RUKO: ' + m + '\n  Kuch deploy nahi hua. Is window ka screenshot Claude ko bhejo.\n'); process.exit(1); };
(async ()=>{
  for(const p of ['functions/index.js', 'functions/core.js', 'functions/bell.js', 'firebase.json', 'database.rules.json', '.firebaserc']) if(!fs.existsSync(f(p))) stop('file nahi mili: ' + p + '  (ZIP ko oms-verify folder ke ANDAR kholna hai)');
  const project = (JSON.parse(fs.readFileSync(f('.firebaserc'), 'utf8')).projects || {}).default;
  if(project !== 'oms-m-a-products-india') stop('yeh OMS ka Firebase project nahi hai: ' + project);
  const core = fs.readFileSync(f('functions/core.js'), 'utf8');
  for(const w of ['overLimit', 'safeEq', 'sha256', 'verifyServer']) if(!core.includes(w)) stop('core.js mein "' + w + '" nahi mila');

  // the Realtime Database must exist (locked = 401). Only the address is asked, no data is read.
  const url = (fs.readFileSync(f('functions/bell.js'), 'utf8').match(/const DB_URL = '([^']+)'/) || [])[1];
  if(!process.env.BELL_SKIP_NET){
    let st = 0; try{ st = (await fetch(url + '/bell.json')).status; }catch(e){ stop('internet nahi chal raha, ya database ka pata galat hai: ' + url); }
    if(st !== 401 && st !== 403 && st !== 200) stop('Realtime Database abhi nahi bana (jawab ' + st + ').\n  Firebase console > Realtime Database > Create database > Singapore > Locked mode > Enable.\n  Wahan likha pata yahi hona chahiye: ' + url);
  }
  const back = path.join(here, '..', '_purani-files', 'oms-verify-backup-2026-12-27-before-bell');
  if(!fs.existsSync(back)){
    fs.mkdirSync(path.join(back, 'functions'), { recursive: true });
    for(const p of ['functions/index.js', 'firebase.json', 'firestore.rules']) if(fs.existsSync(f(p))) fs.copyFileSync(f(p), path.join(back, p));
    console.log('  Backup: ' + path.resolve(back));
  }
  let ix = fs.readFileSync(f('functions/index.js'), 'utf8');
  if(!ix.includes("require('./bell')")){
    if(!/const core = require\('\.\/core'\)/.test(ix) || !/\bdb\b/.test(ix)) stop('index.js alag dikh rahi hai (core / db nahi mila)');
    const nl = ix.includes('\r\n') ? '\r\n' : '\n';
    ix = ix.replace(/\s*$/, nl) + ['', '// Office Pro bell (27/12/2026): one tiny record of three times in the Realtime Database, see bell.js.', "const bell = require('./bell')(db, core);",
      'exports.officeBell = bell.officeBell;', 'exports.bellOrders = bell.bellOrders;', 'exports.bellWork = bell.bellWork;', 'exports.bellCopy = bell.bellCopy;', ''].join(nl);
    fs.writeFileSync(f('functions/index.js'), ix); console.log('  index.js: ghanti jod di.');
  } else console.log('  index.js: pehle se judi hai.');
  const raw = fs.readFileSync(f('firebase.json'), 'utf8'), fj = JSON.parse(raw);
  if(!fj.database){
    const nl = raw.includes('\r\n') ? '\r\n' : '\n', out = raw.replace('{', '{' + nl + '  "database": { "rules": "database.rules.json" },');
    if((JSON.parse(out).database || {}).rules !== 'database.rules.json') stop('firebase.json badal nahi payi');
    fs.writeFileSync(f('firebase.json'), out); console.log('  firebase.json: database ke rules jod diye.');
  } else if(fj.database.rules !== 'database.rules.json') stop('firebase.json mein database pehle se kisi aur file par hai');
  else console.log('  firebase.json: pehle se judi hai.');
  console.log('  Sab theek hai.');
})().catch(e=>stop(e && e.message));
