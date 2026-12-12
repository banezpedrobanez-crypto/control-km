const {hoja,crear}=require('./mock'); const A=require('assert'); const F=['comun/Detector.gs','qr/QrEquipos.gs'];
const d=(y,m,dd)=>new Date(y,m-1,dd);
const filas=[['CONTROL DE EXTINTORES'],['N° SERIE','DESCRIPCIÓN','AGENTE','UBICACIÓN','CLIENTE','FECHA DE RECARGA','OBSERVACIONES'],
 ['A-1','Extintor 6kg','PQS','Cocina','Hotel Sol',d(2026,6,1),'ok'],['A-2','Extintor 4kg','CO2','Sala','Hotel Sol',d(2025,12,20),''],['A-3','Extintor 9kg','PQS','Patio','Hotel Sol',d(2025,10,1),'<script>x</script>'],['A-4','Botiquín','','','','',''],['','','','','','','']];
const c=crear([hoja('EXT',filas)],'QR Extintores GEXSA',F);
const det=c.detectarQr(); A.equal(det.equipos.hoja,'EXT'); A.equal(det.equipos.fila,2); A.ok(det.equipos.map.revision!==undefined && det.equipos.map.cliente!==undefined,JSON.stringify(det.equipos.map));
c.guardarQr({empresa:'GEXSA',equipos:det.equipos,mesesVigencia:12,avisoDias:30,telefono:'987 654 321',urlFicha:'https://script.google.com/macros/s/ABC_d-1/exec'});
const r=c.datosQr('2026-12-12T12:00:00'); A.equal(r.equipos.length,4);
A.deepEqual(JSON.parse(JSON.stringify(r.cuenta)),{VIGENTE:1,'POR VENCER':1,VENCIDO:1,'SIN FECHA':1});
let f=c.fichaPublica('a-2','2026-12-12T12:00:00'); A.equal(f.estado,'POR VENCER'); A.ok(!f.campos.some(x=>x[0].startsWith('Cliente')),'cliente es privado por defecto');
A.ok(c.fichaPublica('../x"').error); A.ok(c.fichaPublica('').error); A.ok(c.fichaPublica('ZZZ').error);
c.guardarPublicos(['cliente','obs']); f=c.fichaPublica('A-3'); A.ok(f.campos.some(x=>x[0].startsWith('Cliente'))); A.equal(f.campos[0][0],'Código');
c.registrarRevision('A-3'); A.equal(c.datosQr().equipos[2].estado,'VIGENTE');
const c2=crear([hoja('Hoja 1',[])],'Libro',F); A.ok(!c2.detectarQr().equipos); const d2=c2.crearPlantillaQr(); A.equal(d2.equipos.hoja,'EQUIPOS');
console.log('TODO OK');
