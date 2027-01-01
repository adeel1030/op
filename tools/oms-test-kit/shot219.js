// ROUND 219 screenshots: node shot219.js FILE OUTPREFIX  (TV: quick mark + "Blink once", Blink mode, zoom towards a face; the admin window; the list tags)
const { spawnSync } = require('child_process'), path = require('path');
const r = spawnSync(process.execPath, [path.join(__dirname, 'r219test.js'), process.argv[2] || '../../index.html', process.argv[3] || 'shot219-'], { stdio:'inherit' });
process.exit(r.status || 0);
