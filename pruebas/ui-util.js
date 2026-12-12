// Utilidades para probar paneles en navegador · PB 2026
const fs=require('fs');
const STUB=`<script>window.google={script:{run:(function mk(ok,bad){ return new Proxy({},{get(_,k){ if(k==='withSuccessHandler') return f=>mk(f,bad); if(k==='withFailureHandler') return f=>mk(ok,f); return (...a)=>{ window.__srv(k,JSON.parse(JSON.stringify(a))).then(r=>{ if(r.err) bad&&bad(new Error(r.err)); else ok&&ok(JSON.parse(JSON.stringify(r.ok===undefined?null:r.ok))); }); }; }}); })()}};</script>`;
function pagina(archivo, vars){ let s=fs.readFileSync(__dirname+'/../'+archivo,'utf8');
  s=s.replace(/<\?!= incluir\('(\w+)'\) \?>/g,(_,n)=>fs.readFileSync(__dirname+'/../comun/'+n+'.html','utf8'));
  s=s.replace(/<\?= JSON\.stringify\((\w+)\) \?>/g,(_,k)=>JSON.stringify(vars[k]));
  return s.replace('<body>','<body>'+STUB); }
async function abrir(b,g,w,h,errores){ const p=await b.newPage({viewport:{width:w,height:h}}); p.on('pageerror',e=>errores.push(e.message));
  await p.exposeFunction('__srv',(fn,args)=>{ try{ return {ok:g[fn].apply(null,args)}; }catch(e){ return {err:e.message}; } }); return p; }
module.exports={pagina,abrir};
