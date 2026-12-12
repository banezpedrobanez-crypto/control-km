const {chromium}=require('playwright'); const {hoja,crear}=require('./mock'); const {pagina,abrir}=require('./ui-util');
const filas=[['BASE'],[''],['N° CERT','FECHA EMISION','RAZON SOCIAL','RUC','CANT. EXTINTORES','TIPO DE SERVICIO']];
const nombres=['Minera Andes SAC','Bodega Rosita','Taller Juan','Colegio San Pedro','Clínica Lima','Grifo Norte','Hotel Sol','Restaurante Mar','Fábrica Textil','Panadería Luz','Constructora Alfa','Farmacia Vida','Hostal Inca','Mercado Central','Transportes Sur'];
const serv=['Recarga','Mantenimiento','Venta','Prueba hidrostática'];
let n=1; for(let m=0;m<20;m++) for(let i=0;i<nombres.length;i++){ if((i*7+m*3)%5===0) continue; const d=new Date(2025,m+4,1+((i*5+m)%27)); if(d>new Date(2026,11,12)) continue; filas.push(['C-'+(n++),d,nombres[i],i%3===0?'20'+String(100000000+i):'10'+String(400000000+i),1+(i*m)%12,serv[(i+m)%4]]); }
const g=crear([hoja('BASE',filas)],'Estadisticas GEXSA 2026',['comun/Detector.gs','estadisticas/Estadisticas.gs']);
(async()=>{ const b=await chromium.launch(), errores=[];
  let p=await abrir(b,g,1280,860,errores); await p.setContent(pagina('estadisticas/PanelEstadisticas.html',{vista:'panel'})); await p.waitForTimeout(1200);
  await p.screenshot({path:'/tmp/e1-config.png',fullPage:true});
  await p.click('#cg-ok'); await p.waitForTimeout(1200); await p.screenshot({path:'/tmp/e2-clasico.png',fullPage:true});
  await p.click('text=Holográfico'); await p.waitForTimeout(400); await p.screenshot({path:'/tmp/e3-holo.png',fullPage:true});
  await p.click('text=CLIENTES PERDIDOS'); await p.click('.g2 .card:nth-child(2) .chip'); await p.waitForTimeout(400); await p.screenshot({path:'/tmp/e4-lista.png',fullPage:true});
  const m=await abrir(b,g,390,844,errores); await m.setContent(pagina('estadisticas/PanelEstadisticas.html',{vista:'panel'})); await m.waitForTimeout(1200); await m.screenshot({path:'/tmp/e5-cel.png',fullPage:true});
  console.log('errores JS:',errores); await b.close(); })();
