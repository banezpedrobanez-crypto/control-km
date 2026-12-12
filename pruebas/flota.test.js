const {hoja,crear}=require('./mock'); const A=require('assert'); const F=['comun/Detector.gs','flota/Flota.gs'];
const d=(y,m,dd)=>new Date(y,m-1,dd);
const veh=[['PLACA','MARCA/MODELO','KILOMETRAJE','KM PROXIMO MANTENIMIENTO','VENCE SOAT','REVISIÓN TÉCNICA'],['abc 123','Hilux',85000,85300,d(2026,12,20),d(2027,5,1)],['XYZ-789','H100',120000,130000,d(2026,11,1),'']];
const rec=[['REGISTRO DE SALIDAS'],['FECHA','PLACA','CHOFER','KM SALIDA','KM LLEGADA','GALONES','SOLES','DESTINO'],
 [d(2026,12,1),'ABC-123','Juan',85000,85200,5,90,'Lima'],[d(2026,12,3),'XYZ-789','Luis',120000,120300,10,170,'Callao'],[d(2026,11,5),'ABC-123','Juan',84000,84500,12,200,'Ica']];
const c=crear([hoja('VEHICULOS',veh),hoja('SALIDAS',rec)],'Control flota Transportes Sur',F);
const det=c.detectarFl(); A.equal(det.vehiculos.hoja,'VEHICULOS'); A.equal(det.recorridos.hoja,'SALIDAS'); A.equal(det.recorridos.fila,2);
A.ok(det.recorridos.map.kmIni!==undefined&&det.recorridos.map.kmFin!==undefined&&det.recorridos.map.galones!==undefined&&det.recorridos.map.soles!==undefined,JSON.stringify(det.recorridos.map));
A.ok(det.vehiculos.map.kmMant!==undefined&&det.vehiculos.map.soat!==undefined,JSON.stringify(det.vehiculos.map));
A.throws(()=>c.guardarFl({empresa:'T',recorridos:det.recorridos,vehiculos:det.vehiculos,pin:'12a'}));
c.guardarFl({empresa:'Transportes Sur',recorridos:det.recorridos,vehiculos:det.vehiculos,pin:'4321',kmCadaMant:5000});
A.ok(!JSON.stringify(c._props).includes('4321'),'PIN no se guarda en claro');
let r=c.datosFl('2026-12-12T12:00:00'); A.equal(r.actual.km,500); A.equal(r.actual.soles,260); A.equal(Math.round(r.rendimiento*10),333);
A.equal(r.vehiculos.length,2); A.ok(r.alertas.some(a=>a.placa==='ABC 123'&&a.tipo==='mant'),JSON.stringify(r.alertas)); A.ok(r.alertas.some(a=>a.tipo==='soat'&&a.grave));
A.throws(()=>c.registrarConductor({pin:'0000',placa:'ABC123',conductor:'x',kmIni:1,kmFin:2}),/PIN/);
for(let i=0;i<4;i++) try{c.registrarConductor({pin:'1'});}catch(e){}
A.throws(()=>c.registrarConductor({pin:'4321',placa:'ABC123',conductor:'x',kmIni:1,kmFin:2}),/intentos/);
delete c._props['c_fl_fallos'];
A.throws(()=>c.registrarConductor({pin:'4321',placa:'ABC123',conductor:'Juan',kmIni:500,kmFin:400}),/km/);
A.equal(c.registrarConductor({pin:'4321',placa:'abc-123',conductor:'=Juan',kmIni:85200,kmFin:85350,destino:'=HYPERLINK("x")'}),'ok');
const ult=c._hojas[1]._v[c._hojas[1].getLastRow()-1]; A.equal(ult[1],'ABC-123'); A.equal(ult[2],'Juan'); A.ok(!String(ult[7]).startsWith('='));
r=c.datosFl(); A.equal(r.vehiculos.find(v=>v.placa==='ABC 123').kmActual>=85000,true);
const c2=crear([hoja('Hoja 1',[])],'Libro',F); A.ok(!c2.detectarFl().recorridos); const d2=c2.crearPlantillaFl(); A.equal(d2.recorridos.hoja,'RECORRIDOS'); A.equal(d2.vehiculos.hoja,'VEHICULOS');
console.log('TODO OK');
