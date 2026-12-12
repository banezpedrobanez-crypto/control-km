const {chromium}=require('playwright'); const {hoja,crear}=require('./mock'); const {pagina,abrir}=require('./ui-util');
const ven=[['FECHA','CLIENTE','TOTAL']], gas=[['FECHA','TIPO','CATEGORÍA','DESCRIPCIÓN','MONTO']];
for(let m=0;m<12;m++){ const y=2026, mo=m; for(let i=0;i<6;i++) ven.push([new Date(y,mo,1+i*4),['Minera','Hotel','Clínica','Colegio'][i%4],800+((m*7+i*13)%9)*250]);
  gas.push([new Date(y,mo,1),'FIJO','Alquiler','Local',1500],[new Date(y,mo,2),'FIJO','Sueldos','Planilla',2200],[new Date(y,mo,5),'VARIABLE','Compras','Polvo PQS',600+m*90],[new Date(y,mo,8),'','Movilidad','Taxi',12+m],[new Date(y,mo,9),'','Otros','Snack',6]); }
const g=crear([hoja('VENTAS',ven),hoja('GASTOS',gas)],'Rentabilidad Mi Negocio',['comun/Detector.gs','rentabilidad/Rentabilidad.gs']);
(async()=>{ const b=await chromium.launch(), errores=[];
  const p=await abrir(b,g,1280,860,errores); await p.setContent(pagina('rentabilidad/PanelRentabilidad.html',{vista:'panel'})); await p.waitForTimeout(1200);
  await p.screenshot({path:'/tmp/r0.png',fullPage:true}); await p.click('#cg-ok'); await p.waitForTimeout(1000);
  await p.click('text=Holográfico'); await p.waitForTimeout(300); await p.screenshot({path:'/tmp/r1.png',fullPage:true});
  await p.click('text=+ Anotar gasto'); await p.screenshot({path:'/tmp/r2.png'});
  const m=await abrir(b,g,390,844,errores); await m.setContent(pagina('rentabilidad/PanelRentabilidad.html',{vista:'panel'})); await m.waitForTimeout(1200); await m.screenshot({path:'/tmp/r3.png',fullPage:true});
  console.log('errores JS:',errores); await b.close(); })();
