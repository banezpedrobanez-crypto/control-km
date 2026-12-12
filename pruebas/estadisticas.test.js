// Prueba Estadísticas · diseñado y desarrollado por Pedro Bañez Paucar (PB) - 2026
const {hoja,crear}=require('./mock'); const A=require('assert');
const F=['comun/Detector.gs','estadisticas/Estadisticas.gs'];
// Caso 1: estilo GEXSA (títulos en fila 3, RUC, extintores)
const filas=[['BASE DE CERTIFICADOS'],[''],['N° CERTIFICADO','FECHA DE EMISIÓN','RAZÓN SOCIAL','RUC','CANT. EXTINTORES','TIPO DE SERVICIO']];
const d=(y,m,dd)=>new Date(y,m-1,dd);
filas.push(['C-1',d(2025,11,10),'Minera Andes S.A.C.','20111111111',10,'Recarga']);
filas.push(['C-2',d(2025,12,5),'Bodega Rosita','10444444444',1,'Recarga']);
filas.push(['C-3',d(2026,11,15),'MINERA ANDES SAC','20111111111',12,'Mantenimiento']);
filas.push(['C-4',d(2026,12,2),'Taller Juan','',2,'Venta']);
filas.push(['C-5','05/12/2026','Taller Juan','',1,'Recarga']);
filas.push(['C-6',d(2024,6,1),'Colegio Viejo','20999999999',5,'Recarga']);
filas.push(['', '', '', '', '', '']);
let c=crear([hoja('Notas',[['hola']]),hoja('BASE',filas)],'Estadisticas GEXSA 2026',F);
let det=c.detectarEst(); A.equal(det.registros.hoja,'BASE'); A.equal(det.registros.fila,3);
A.ok(det.registros.map.ruc!==undefined && det.registros.map.cantidad!==undefined && det.registros.map.servicio!==undefined, JSON.stringify(det.registros.map));
A.equal(det.empresa,'GEXSA');
c.guardarEst({empresa:'GEXSA',registros:{hoja:'BASE',fila:3,map:det.registros.map},mesesSinVolver:12,corporativos:''});
let r=c.datosEst('2026-12-12T12:00:00');
A.equal(r.totalClientes,4,'junta Minera Andes por RUC'); A.equal(r.actual.atenciones,2); A.equal(r.actual.nClientes,1);
A.equal(r.actual.nuevos,1); A.equal(r.anterior.vuelven,1,'Minera vuelve en nov');
A.equal(r.nPerdidos,1);
console.log('perdidos',r.perdidos.map(x=>x.nombre),'llamar',r.llamar.map(x=>x.nombre));
A.ok(r.perdidos.some(x=>x.nombre==='Colegio Viejo'));
A.ok(r.llamar.some(x=>x.nombre==='Bodega Rosita'),'cumple 12 meses en dic');
A.equal(r.tipo.corporativos,1); A.equal(r.top[0].nombre,'MINERA ANDES SAC');
// Caso 2: hoja simple de ventas
c=crear([hoja('Ventas',[['Fecha','Cliente','Producto','Total'],['2026-12-01','Ana','Pan','10,50'],['2026-11-20','Luis','Leche','1.200,00'],['2026-12-03','Ana','Pan',5]])],'Mis ventas',F);
det=c.detectarEst(); A.equal(det.registros.hoja,'Ventas');
c.guardarEst({empresa:'Tienda',registros:det.registros,mesesSinVolver:6,corporativos:'luis'});
r=c.datosEst('2026-12-12T12:00:00'); A.ok(r.tieneMonto); A.equal(r.actual.monto,15.5); A.equal(r.anterior.monto,1200); A.equal(r.tipo.corporativos,1);
// Caso 3: nada reconocible
c=crear([hoja('X',[['a','b'],[1,2]])],'Libro',F); r=c.datosEst(); A.ok(r.sinConfig && !r.deteccion.registros);
console.log('TODO OK');
