// Simulador mínimo de Google Sheets para probar Almacen.gs
// diseñado y desarrollado por Pedro Bañez Paucar (PB) - 2026
const fs=require('fs'), vm=require('vm');
function hoja(nombre, filas, formulas){ // filas: matriz; formulas: {"r,c":"=..."}
  const h={_n:nombre,_v:filas.map(r=>r.slice()),_f:formulas||{},frozen:0};
  const ancho=()=>Math.max(0,...h._v.map(r=>r.length));
  h.getName=()=>h._n;
  h.getLastRow=()=>{ for(let i=h._v.length-1;i>=0;i--) if(h._v[i].some(x=>x!==''&&x!=null)) return i+1; return 0; };
  h.getLastColumn=()=>ancho();
  h.setFrozenRows=n=>{h.frozen=n;};
  h.appendRow=row=>{ h._v[h.getLastRow()]=row.slice(); };
  h.getRange=(r,c,nr,nc)=>{ nr=nr||1; nc=nc||1; const rg={
    getValues:()=>Array.from({length:nr},(_,i)=>Array.from({length:nc},(_,j)=>{const row=h._v[r-1+i]||[]; const v=row[c-1+j]; return v===undefined?'':v;})),
    getFormulas:()=>Array.from({length:nr},(_,i)=>Array.from({length:nc},(_,j)=>h._f[(r+i)+','+(c+j)]||'')),
    getValue:()=>rg.getValues()[0][0],
    setValue:v=>{ if(h._f[r+','+c]) throw new Error('escribió encima de una fórmula'); (h._v[r-1]=h._v[r-1]||[])[c-1]=v; },
    setValues:vals=>{ vals.forEach((row,i)=>row.forEach((v,j)=>{(h._v[r-1+i]=h._v[r-1+i]||[])[c-1+j]=v;})); return rg; },
    setFontWeight:()=>rg };
    return rg; };
  return h;
}
function crear(hojas, nombreLibro, archivos){
  const props={}, libro={ getSheets:()=>hojas, getSheetByName:n=>hojas.find(h=>h.getName()===n)||null, getName:()=>nombreLibro||'Libro',
    insertSheet:(n,i)=>{ const h=hoja(n,[]); if(i===0) hojas.unshift(h); else hojas.push(h); return h; } };
  const ctx={ SpreadsheetApp:{getActiveSpreadsheet:()=>libro,flush(){},getUi:()=>({createMenu:()=>({addItem(){return this},addToUi(){}}),showModalDialog(){}})},
    PropertiesService:{getDocumentProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{props[k]=v;}})},
    LockService:{getDocumentLock:()=>({waitLock(){},releaseLock(){}})},
    Session:{getScriptTimeZone:()=>'America/Lima'},
    Utilities:{formatDate:(d)=>d.toISOString(),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(a,s)=>Array.from(require('crypto').createHash('sha256').update(s).digest()).map(b=>b>127?b-256:b)}, Object, CacheService:{getScriptCache:()=>({get:k=>props['c_'+k]||null,put:(k,v)=>{props['c_'+k]=v;}})},
    HtmlService:{}, console };
  vm.createContext(ctx); (archivos||[]).forEach(a=>vm.runInContext(fs.readFileSync(__dirname+'/../'+a,'utf8'),ctx,{filename:a}));
  ctx._hojas=hojas; ctx._props=props; return ctx;
}
module.exports={hoja,crear};
