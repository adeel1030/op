// Real jsPDF + SheetJS for tests that make a PDF / Excel file (the harness stubs every outside script).
// Looks in this kit's node_modules, then in OMS_LIBS (a node_modules folder). Install: npm i jspdf@2.5.1 xlsx@0.18.5
// After addLibs(page): window.__pdfs = [{name, pages}], window.__xls = [{name, sheets, rows:[n per sheet]}].
const path = require('path'), fs = require('fs');
function find(rel){
  for(const base of [path.join(__dirname, 'node_modules'), process.env.OMS_LIBS].filter(Boolean)){
    const p = path.join(base, rel); if(fs.existsSync(p)) return p;
  }
  return null;
}
async function addLibs(page){
  const pdf = find('jspdf/dist/jspdf.umd.min.js'), xls = find('xlsx/dist/xlsx.full.min.js');
  if(!pdf || !xls) throw new Error('jspdf / xlsx not found: npm i jspdf@2.5.1 xlsx@0.18.5 (or set OMS_LIBS)');
  await page.route(/xlsx[^/]*\.min\.js/, r=>r.fulfill({ contentType:'application/javascript', body: fs.readFileSync(xls, 'utf8') +
    `;window.__xls=window.__xls||[];XLSX.writeFile=function(wb,n){__xls.push({name:n,sheets:wb.SheetNames.slice(),rows:wb.SheetNames.map(function(s){return XLSX.utils.sheet_to_json(wb.Sheets[s],{header:1}).length;})});};` }));
  await page.addScriptTag({ path: pdf });
  await page.evaluate(`window.__pdfs = []; window.jspdf.jsPDF.API.save = function(n){ __pdfs.push({ name:n, pages:this.getNumberOfPages() }); return this; };`);
  return true;
}
module.exports = { addLibs };
