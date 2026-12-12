/* Plantilla de página web para cualquier empresa
   diseñado y desarrollado por Pedro Bañez Paucar (PB) - 2026
   armarPagina(datos) devuelve el index.html listo para subir a Cloudflare Pages. */
function armarPagina(d){
  function e(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  var tel=String(d.whatsapp||'').replace(/\D/g,''); if(tel.length===9) tel='51'+tel;
  var wa=tel?'https://wa.me/'+tel+'?text='+encodeURIComponent('Hola '+d.empresa+', quiero información'):'';
  var servicios=(d.servicios||[]).filter(function(s){return s.t;});
  var holo=d.tema==='holo';
  var url=String(d.url||'').replace(/\/$/,'');
  var ld={'@context':'https://schema.org','@type':'LocalBusiness',name:d.empresa,description:d.descripcion,telephone:tel?'+'+tel:undefined,email:d.correo||undefined,url:url||undefined,
    address:d.direccion?{'@type':'PostalAddress',streetAddress:d.direccion,addressLocality:d.ciudad||undefined,addressCountry:d.pais||'PE'}:undefined,areaServed:d.ciudad||undefined};
  var css=holo?
   ':root{--bg:#07061A;--card:rgba(255,255,255,.07);--bd:rgba(255,255,255,.16);--tx:#F2F0FF;--sub:#B9B3E0;--ac:#3BC9FF;--btn:linear-gradient(90deg,#7C5CFF,#3BC9FF);--btx:#07061A;--r:24px;--f:Sora}'
  :':root{--bg:#0B1220;--card:#111A2E;--bd:#1F2A44;--tx:#E6EDF7;--sub:#8A9BB8;--ac:'+(d.color||'#22C55E')+';--btn:'+(d.color||'#22C55E')+';--btx:#06110A;--r:12px;--f:Inter}';
  return '<!DOCTYPE html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'+
  '<meta name="author" content="Pedro Bañez Paucar">\n<!-- diseñado y desarrollado por Pedro Bañez Paucar (PB) - 2026 -->\n'+
  '<title>'+e(d.empresa)+(d.ciudad?' | '+e(d.lema||'')+' en '+e(d.ciudad):' | '+e(d.lema||''))+'</title>\n'+
  '<meta name="description" content="'+e(d.descripcion)+'">\n'+(url?'<link rel="canonical" href="'+e(url)+'/">\n':'')+
  '<meta property="og:title" content="'+e(d.empresa)+'">\n<meta property="og:description" content="'+e(d.descripcion)+'">\n<meta property="og:type" content="website">\n'+(url?'<meta property="og:url" content="'+e(url)+'/">\n':'')+
  '<meta name="theme-color" content="'+(holo?'#07061A':'#0B1220')+'">\n'+
  '<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; style-src \'self\' \'unsafe-inline\' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src \'self\' data: https:; script-src \'none\'; form-action \'none\'; base-uri \'none\'">\n'+
  '<link href="https://fonts.googleapis.com/css2?family='+(holo?'Sora':'Inter')+':wght@400;600;800&display=swap" rel="stylesheet">\n'+
  '<script type="application/ld+json">'+JSON.stringify(ld).replace(/</g,'\\u003c')+'<\/script>\n'+
  '<style>\n'+css+'\n*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--tx);font-family:var(--f),system-ui,sans-serif;line-height:1.6;overflow-x:hidden}\n'+
  'a{color:inherit}.w{max-width:1120px;margin:0 auto;padding:0 20px}.luz{position:fixed;border-radius:50%;filter:blur(130px);pointer-events:none;z-index:0;display:'+(holo?'block':'none')+'}\n'+
  'header{position:sticky;top:0;z-index:5;backdrop-filter:blur(14px);background:color-mix(in srgb,var(--bg) 80%,transparent);border-bottom:1px solid var(--bd)}\n'+
  'header .w{display:flex;align-items:center;justify-content:space-between;height:68px}.logo{font-weight:800;font-size:20px;text-decoration:none}.logo span{color:var(--ac)}\n'+
  'nav a{margin-left:22px;text-decoration:none;color:var(--sub);font-weight:600;font-size:14px}nav a:hover{color:var(--tx)}\n'+
  '.btn{display:inline-block;padding:14px 26px;border-radius:999px;background:var(--btn);color:var(--btx);font-weight:800;text-decoration:none;'+(holo?'box-shadow:0 0 30px rgba(140,110,255,.5)':'')+'}\n'+
  '.btn2{display:inline-block;padding:13px 24px;border-radius:999px;border:1px solid var(--bd);text-decoration:none;font-weight:700}\n'+
  'main{position:relative;z-index:1}.hero{padding:110px 0 90px}.hero h1{font-size:clamp(34px,6vw,62px);line-height:1.08;margin:0 0 18px;max-width:820px}.hero h1 span{color:var(--ac)}\n'+
  '.hero p{font-size:19px;color:var(--sub);max-width:620px;margin:0 0 30px}.acc{display:flex;gap:12px;flex-wrap:wrap}\n'+
  'section{padding:80px 0;border-top:1px solid var(--bd)}h2{font-size:clamp(26px,4vw,38px);margin:0 0 12px}.sub{color:var(--sub)}\n'+
  '.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;margin-top:34px}\n'+
  '.card{background:var(--card);border:1px solid var(--bd);border-radius:var(--r);padding:24px;'+(holo?'backdrop-filter:blur(16px)':'')+'}\n'+
  '.card h3{margin:0 0 8px;font-size:19px}.card p{margin:0;color:var(--sub);font-size:15px}.num{font-size:13px;font-weight:800;color:var(--ac);letter-spacing:2px}\n'+
  '.pq{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-top:30px}.pq div{border-left:3px solid var(--ac);padding:4px 0 4px 16px}\n'+
  '.contacto{display:grid;grid-template-columns:1.2fr 1fr;gap:30px;align-items:center}.dato{margin:10px 0;font-size:16px}.dato b{display:block;font-size:12px;color:var(--sub);letter-spacing:1.5px}\n'+
  'footer{padding:30px 0;color:var(--sub);font-size:13px;border-top:1px solid var(--bd)}\n'+
  '.flota{position:fixed;right:18px;bottom:18px;z-index:9;width:60px;height:60px;border-radius:50%;background:#25D366;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 24px rgba(0,0,0,.4)}\n'+
  '@media(max-width:760px){nav{display:none}.hero{padding:70px 0 60px}.contacto{grid-template-columns:1fr}section{padding:60px 0}}\n'+
  '@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}\n</style>\n</head>\n<body>\n'+
  '<div class="luz" style="width:560px;height:560px;background:#6D3BFF;opacity:.45;top:-200px;left:-160px"></div><div class="luz" style="width:480px;height:480px;background:#00C2FF;opacity:.28;top:40%;right:-200px"></div>\n'+
  '<header><div class="w"><a class="logo" href="#">'+e(d.empresa).replace(/^(\S+)/,'<span>$1</span>')+'</a><nav><a href="#servicios">Servicios</a><a href="#nosotros">Nosotros</a><a href="#contacto">Contacto</a></nav>'+(wa?'<a class="btn" style="padding:10px 18px;font-size:14px" href="'+e(wa)+'" target="_blank" rel="noopener">Cotizar</a>':'')+'</div></header>\n<main>\n'+
  '<section class="hero" style="border:0"><div class="w"><div class="num">'+e((d.ciudad||'').toUpperCase())+'</div><h1>'+e(d.titular||d.lema).replace(/\*(.+?)\*/,'<span>$1</span>')+'</h1><p>'+e(d.descripcion)+'</p><div class="acc">'+(wa?'<a class="btn" href="'+e(wa)+'" target="_blank" rel="noopener">Escríbenos por WhatsApp</a>':'')+'<a class="btn2" href="#servicios">Ver servicios</a></div></div></section>\n'+
  '<section id="servicios"><div class="w"><h2>Servicios</h2><p class="sub">'+e(d.introServicios||'Lo que hacemos por tu empresa.')+'</p><div class="grid">'+servicios.map(function(s,i){ return '<article class="card"><div class="num">'+String(i+1).padStart(2,'0')+'</div><h3>'+e(s.t)+'</h3><p>'+e(s.d)+'</p></article>'; }).join('')+'</div></div></section>\n'+
  '<section id="nosotros"><div class="w"><h2>¿Por qué elegirnos?</h2><p class="sub">'+e(d.nosotros)+'</p><div class="pq">'+(d.ventajas||[]).filter(String).map(function(v){ return '<div>'+e(v)+'</div>'; }).join('')+'</div></div></section>\n'+
  '<section id="contacto"><div class="w contacto"><div><h2>Hablemos</h2><p class="sub">Te respondemos el mismo día.</p>'+(wa?'<a class="btn" href="'+e(wa)+'" target="_blank" rel="noopener">Cotizar por WhatsApp</a>':'')+'</div><div class="card">'+
   (tel?'<div class="dato"><b>WHATSAPP / TELÉFONO</b><a href="tel:+'+tel+'">+'+tel.replace(/^(\d{2})(\d{3})(\d{3})(\d{3})$/,'$1 $2 $3 $4')+'</a></div>':'')+(d.correo?'<div class="dato"><b>CORREO</b><a href="mailto:'+e(d.correo)+'">'+e(d.correo)+'</a></div>':'')+
   (d.direccion?'<div class="dato"><b>DIRECCIÓN</b>'+e(d.direccion)+(d.ciudad?', '+e(d.ciudad):'')+'</div>':'')+(d.horario?'<div class="dato"><b>HORARIO</b>'+e(d.horario)+'</div>':'')+'</div></div></section>\n</main>\n'+
  '<footer><div class="w">© '+new Date().getFullYear()+' '+e(d.empresa)+(d.ruc?' · RUC '+e(d.ruc):'')+'</div></footer>\n'+
  (wa?'<a class="flota" href="'+e(wa)+'" target="_blank" rel="noopener" aria-label="WhatsApp"><svg width="30" height="30" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.4z"/></svg></a>\n':'')+
  '</body>\n</html>\n';
}
if(typeof module!=='undefined') module.exports={armarPagina:armarPagina};
