/**
 * Control de flota (kilometraje de empresa) · para cualquier empresa
 * diseñado y desarrollado por Pedro Bañez Paucar (PB) - 2026
 *
 * Lee tus vehículos y los recorridos de tus conductores, y te dice:
 * km recorridos, gasto de combustible, rendimiento (km por galón),
 * qué carro toca mantenimiento y qué SOAT o revisión técnica vence.
 * Los conductores anotan su recorrido desde el celular con un PIN.
 * Seguridad:
 *  - Permiso solo para ESTA hoja (spreadsheets.currentonly).
 *  - El enlace de conductores solo AGREGA recorridos; no muestra datos de nadie.
 *  - El PIN se guarda cifrado (SHA-256) y hay bloqueo tras 5 intentos fallidos.
 */

var CLAVE_FL = 'CFG_FLOTA';
var CAMPOS_VEH = {
  placa:     ['placa', 'n placa', 'matricula', 'unidad', 'codigo'],
  vehiculo:  ['vehiculo', 'modelo', 'marca', 'descripcion', 'marca modelo', 'tipo'],
  kmActual:  ['km actual', 'kilometraje actual', 'kilometraje', 'km', 'odometro'],
  kmMant:    ['proximo mantenimiento', 'km proximo mantenimiento', 'prox mantenimiento', 'mantenimiento km', 'km mantenimiento', 'proximo cambio de aceite'],
  soat:      ['soat', 'vence soat', 'vencimiento soat', 'fecha soat'],
  revision:  ['revision tecnica', 'vence revision tecnica', 'citv', 'inspeccion tecnica'],
  conductor: ['conductor', 'chofer', 'responsable', 'asignado']
};
var CAMPOS_REC = {
  fecha:     ['fecha', 'dia'],
  placa:     ['placa', 'unidad', 'vehiculo', 'matricula'],
  conductor: ['conductor', 'chofer', 'nombre', 'responsable'],
  kmIni:     ['km inicial', 'km inicio', 'kilometraje inicial', 'km salida', 'km de salida', 'odometro inicial'],
  kmFin:     ['km final', 'km fin', 'kilometraje final', 'km llegada', 'km de llegada', 'odometro final'],
  km:        ['km recorridos', 'recorrido', 'kilometros', 'km recorrido', 'distancia'],
  galones:   ['galones', 'gal', 'litros', 'combustible gal', 'cantidad combustible'],
  soles:     ['monto combustible', 'combustible s', 'soles', 'importe', 'gasto combustible', 'combustible', 'monto', 'costo'],
  destino:   ['destino', 'ruta', 'motivo', 'cliente', 'detalle', 'observaciones']
};

function onOpen() {
  SpreadsheetApp.getUi().createMenu('🚚 Flota')
    .addItem('Abrir panel', 'abrirFlota')
    .addItem('Configurar', 'configFlota')
    .addToUi();
}
function abrirFlota() { mostrarFl_('panel'); }
function configFlota() { mostrarFl_('config'); }
function mostrarFl_(vista) {
  var t = HtmlService.createTemplateFromFile('PanelFlota'); t.vista = vista;
  SpreadsheetApp.getUi().showModalDialog(t.evaluate().setWidth(1280).setHeight(860), 'Control de flota');
}

/** Enlace para conductores: solo un formulario para anotar su recorrido. */
function doGet() {
  var c = cfgModulo_(CLAVE_FL);
  var t = HtmlService.createTemplateFromFile('Conductor');
  t.info = JSON.stringify({ empresa: c ? c.empresa : '', listo: !!(c && c.pinHash),
    placas: c ? placas_(c) : [] }).replace(/</g, '\\u003c');
  return t.evaluate().setTitle('Registrar recorrido').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function detectarFl() {
  var c = cfgModulo_(CLAVE_FL);
  var veh = c && c.vehiculos ? Object.assign({}, c.vehiculos, { titulos: titulosDe(c.vehiculos.hoja, c.vehiculos.fila) }) : buscarHoja_(CAMPOS_VEH, ['placa'], []);
  var rec = c ? Object.assign({}, c.recorridos, { titulos: titulosDe(c.recorridos.hoja, c.recorridos.fila) })
              : buscarHoja_(CAMPOS_REC, ['fecha', 'placa'], veh ? [veh.hoja] : []);
  if (rec && rec.map.km === undefined && (rec.map.kmIni === undefined || rec.map.kmFin === undefined)) rec = null;
  if (veh && rec && veh.hoja === rec.hoja) veh = null;
  return { hojas: listaHojas_(), vehiculos: veh, recorridos: rec,
    empresa: (c && c.empresa) || nombreLibroLimpio_(['flota', 'kilometraje', 'control', 'vehiculos', 'movilidad']),
    kmCadaMant: c ? c.kmCadaMant : 5000, pin: '' };
}

function sha_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function guardarFl(c) {
  if (!c.recorridos || c.recorridos.map.fecha === undefined || c.recorridos.map.placa === undefined) throw new Error('Elige la fecha y la placa de tus recorridos');
  if (c.recorridos.map.km === undefined && (c.recorridos.map.kmIni === undefined || c.recorridos.map.kmFin === undefined)) throw new Error('Elige km recorridos, o km inicial y km final');
  var ant = cfgModulo_(CLAVE_FL) || {};
  var pin = String(c.pin || '').trim();
  if (pin && !/^\d{4,8}$/.test(pin)) throw new Error('El PIN debe tener de 4 a 8 números');
  c.pinHash = pin ? sha_('pb|' + pin) : (ant.pinHash || '');
  delete c.pin;
  c.kmCadaMant = Math.max(500, Math.min(50000, Number(c.kmCadaMant) || 5000));
  guardarModulo_(CLAVE_FL, c);
  return datosFl();
}
function guardarTemaFl(t) { var c = cfgModulo_(CLAVE_FL); if (c) { c.tema = t; guardarModulo_(CLAVE_FL, c); } }

function placas_(c) {
  var s = {};
  if (c.vehiculos) leerFilas_(c.vehiculos).forEach(function (f) { var p = String(f.placa || '').toUpperCase().trim(); if (p) s[p] = 1; });
  if (!Object.keys(s).length) leerFilas_(c.recorridos).forEach(function (f) { var p = normPlaca_(f.placa); if (p) s[p] = 1; });
  return Object.keys(s).sort();
}
function normPlaca_(p) { return String(p == null ? '' : p).toUpperCase().replace(/[^A-Z0-9]/g, ''); }

function recorridos_(c) {
  var m = c.recorridos.map;
  return leerFilas_(c.recorridos).map(function (f) {
    var d = fecha_(f.fecha), placa = normPlaca_(f.placa), ver = String(f.placa || '').toUpperCase().trim();
    if (!d || !placa) return null;
    var ini = num_(f.kmIni), fin = num_(f.kmFin);
    var km = m.km !== undefined && f.km !== '' && f.km != null ? num_(f.km) : (fin && ini && fin >= ini ? fin - ini : 0);
    return { d: d, mes: mesClave_(d), placa: placa, ver: ver, conductor: String(f.conductor || '').trim(), km: km || 0, kmFin: fin || 0,
      gal: m.galones !== undefined ? num_(f.galones) : 0, soles: m.soles !== undefined ? num_(f.soles) : 0, destino: String(f.destino || '').trim() };
  }).filter(Boolean).sort(function (a, b) { return a.d - b.d; });
}

function datosFl(hoyFijo) {
  var c = cfgModulo_(CLAVE_FL);
  if (!c) return { sinConfig: true, deteccion: detectarFl() };
  var hoy = hoyFijo ? new Date(hoyFijo) : new Date();
  var recs = recorridos_(c);
  var meses = [];
  for (var i = 5; i >= 0; i--) meses.push(mesClave_(new Date(hoy.getFullYear(), hoy.getMonth() - i, 1)));
  var porMes = {}; meses.forEach(function (k) { porMes[k] = { mes: k, km: 0, gal: 0, soles: 0, viajes: 0 }; });
  var porPlaca = {}, porCond = {}, mesAct = meses[5];
  recs.forEach(function (r) {
    var p = porMes[r.mes]; if (p) { p.km += r.km; p.gal += r.gal; p.soles += r.soles; p.viajes++; }
    var v = porPlaca[r.placa] || (porPlaca[r.placa] = { placa: r.ver, kmMes: 0, galMes: 0, solesMes: 0, kmUlt: 0, ultimo: 0, conductor: '' });
    if (r.mes === mesAct) { v.kmMes += r.km; v.galMes += r.gal; v.solesMes += r.soles; }
    if (r.kmFin > v.kmUlt) v.kmUlt = r.kmFin; v.ultimo = r.d.getTime(); if (r.conductor) v.conductor = r.conductor;
    if (r.conductor && r.mes === mesAct) { var k = porCond[r.conductor] || (porCond[r.conductor] = { nombre: r.conductor, km: 0, viajes: 0 }); k.km += r.km; k.viajes++; }
  });
  // datos de la pestaña de vehículos
  var alertas = [], vehiculos = [];
  var fichas = c.vehiculos ? leerFilas_(c.vehiculos) : [];
  var vistos = {};
  fichas.forEach(function (f) {
    var placa = normPlaca_(f.placa); if (!placa) return; vistos[placa] = 1;
    var v = porPlaca[placa] || { placa: placa, kmMes: 0, galMes: 0, solesMes: 0, kmUlt: 0, ultimo: 0, conductor: '' };
    var kmAct = Math.max(num_(f.kmActual) || 0, v.kmUlt || 0);
    var kmMant = num_(f.kmMant) || 0, ver = String(f.placa).toUpperCase().trim();
    var item = { placa: ver, vehiculo: String(f.vehiculo || '').trim(), conductor: String(f.conductor || v.conductor || '').trim(), kmActual: kmAct,
      kmMes: v.kmMes, galMes: v.galMes, solesMes: v.solesMes, rendimiento: v.galMes ? v.kmMes / v.galMes : 0, ultimo: v.ultimo,
      faltaMant: kmMant ? kmMant - kmAct : null, soat: fechaMs_(f.soat), revision: fechaMs_(f.revision) };
    vehiculos.push(item);
    if (item.faltaMant !== null && item.faltaMant <= 500) alertas.push({ placa: ver, tipo: 'mant', texto: item.faltaMant < 0 ? 'Mantenimiento pasado por ' + Math.round(-item.faltaMant) + ' km' : 'Mantenimiento en ' + Math.round(item.faltaMant) + ' km', grave: item.faltaMant < 0 });
    [['soat', 'SOAT'], ['revision', 'Revisión técnica']].forEach(function (x) {
      if (!item[x[0]]) return; var dias = Math.floor((item[x[0]] - hoy) / 864e5);
      if (dias <= 30) alertas.push({ placa: ver, tipo: x[0], texto: dias < 0 ? x[1] + ' vencido hace ' + (-dias) + ' días' : x[1] + ' vence en ' + dias + ' días', grave: dias < 0 });
    });
  });
  Object.keys(porPlaca).forEach(function (p) { if (vistos[p]) return; var v = porPlaca[p];
    vehiculos.push({ placa: v.placa, vehiculo: '', conductor: v.conductor, kmActual: v.kmUlt, kmMes: v.kmMes, galMes: v.galMes, solesMes: v.solesMes, rendimiento: v.galMes ? v.kmMes / v.galMes : 0, ultimo: v.ultimo, faltaMant: null, soat: null, revision: null }); });
  vehiculos.sort(function (a, b) { return b.kmMes - a.kmMes; });
  alertas.sort(function (a, b) { return (b.grave ? 1 : 0) - (a.grave ? 1 : 0); });
  var act = porMes[mesAct], ant = porMes[meses[4]];
  return { sinConfig: false, empresa: c.empresa, tema: c.tema || 'clasico', pinListo: !!c.pinHash,
    tieneGal: c.recorridos.map.galones !== undefined, tieneSoles: c.recorridos.map.soles !== undefined,
    meses: meses.map(function (k) { return porMes[k]; }), actual: act, anterior: ant,
    rendimiento: act.gal ? act.km / act.gal : 0, costoKm: act.km && act.soles ? act.soles / act.km : 0,
    vehiculos: vehiculos, conductores: Object.keys(porCond).map(function (k) { return porCond[k]; }).sort(function (a, b) { return b.km - a.km; }),
    alertas: alertas, ultimos: recs.slice(-8).reverse().map(function (r) { return { d: r.d.getTime(), placa: r.ver, conductor: r.conductor, km: r.km, soles: r.soles, destino: r.destino }; }),
    actualizado: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy h:mm a') };
}
function fechaMs_(v) { var d = fecha_(v); return d ? d.getTime() : null; }

/** Agrega un recorrido (desde el panel o desde el celular del conductor). */
function agregarRecorrido_(c, r) {
  var placa = String(r.placa || '').toUpperCase().replace(/\s+/g, '').trim();
  if (!/^[A-Z0-9-]{3,10}$/.test(placa)) throw new Error('Placa no válida');
  var cond = String(r.conductor || '').replace(/[<>=+@]/g, '').trim().slice(0, 60);
  if (!cond) throw new Error('Escribe tu nombre');
  var ini = Number(r.kmIni), fin = Number(r.kmFin);
  if (!(ini >= 0 && fin > ini && fin - ini < 3000)) throw new Error('Revisa los km: el final debe ser mayor que el inicial');
  var gal = Math.max(0, Number(r.galones) || 0), soles = Math.max(0, Number(r.soles) || 0);
  var destino = String(r.destino || '').replace(/^[=+@-]+/, '').trim().slice(0, 120);
  var m = c.recorridos.map, h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(c.recorridos.hoja);
  var ancho = Math.max(h.getLastColumn(), 1), fila = [];
  for (var i = 0; i < ancho; i++) fila.push('');
  var hoy = new Date();
  var pon = function (k, v) { if (m[k] !== undefined) fila[m[k]] = v; };
  pon('fecha', new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())); pon('placa', placa); pon('conductor', cond);
  pon('kmIni', ini); pon('kmFin', fin); pon('km', fin - ini); pon('galones', gal || ''); pon('soles', soles || ''); pon('destino', destino);
  var lock = LockService.getDocumentLock(); lock.waitLock(20000);
  try { h.appendRow(fila); SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
  return true;
}
function registrarRecorrido(r) { var c = cfgModulo_(CLAVE_FL); if (!c) throw new Error('Configura primero'); agregarRecorrido_(c, r); return datosFl(); }

/** Lo llama el formulario del conductor. Pide PIN y bloquea tras 5 fallos por 15 minutos. */
function registrarConductor(r) {
  var c = cfgModulo_(CLAVE_FL);
  if (!c || !c.pinHash) throw new Error('El administrador aún no activó este enlace.');
  var cache = CacheService.getScriptCache(), fallos = Number(cache.get('fl_fallos') || 0);
  if (fallos >= 5) throw new Error('Demasiados intentos. Espera 15 minutos.');
  if (sha_('pb|' + String(r.pin || '')) !== c.pinHash) { cache.put('fl_fallos', String(fallos + 1), 900); throw new Error('PIN incorrecto'); }
  agregarRecorrido_(c, r);
  return 'ok';
}

function crearPlantillaFl() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss.getSheetByName('VEHICULOS') || ss.getSheetByName('RECORRIDOS')) throw new Error('Ya existen las pestañas');
  var hoy = new Date();
  var v = ss.insertSheet('VEHICULOS', 0);
  v.getRange(1, 1, 3, 6).setValues([['PLACA', 'VEHÍCULO', 'KM ACTUAL', 'PRÓXIMO MANTENIMIENTO', 'SOAT', 'REVISIÓN TÉCNICA'],
    ['ABC-123', 'Toyota Hilux', 85200, 90000, new Date(hoy.getFullYear(), hoy.getMonth() + 1, 15), new Date(hoy.getFullYear(), hoy.getMonth() + 6, 1)],
    ['XYZ-789', 'Hyundai H100', 120300, 120000, new Date(hoy.getFullYear(), hoy.getMonth() + 8, 1), new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 10)]]);
  v.getRange(1, 1, 1, 6).setFontWeight('bold'); v.setFrozenRows(1);
  var r = ss.insertSheet('RECORRIDOS', 1);
  r.getRange(1, 1, 3, 8).setValues([['FECHA', 'PLACA', 'CONDUCTOR', 'KM INICIAL', 'KM FINAL', 'GALONES', 'MONTO COMBUSTIBLE', 'DESTINO'],
    [new Date(hoy.getFullYear(), hoy.getMonth(), 1), 'ABC-123', 'Juan', 85000, 85200, 5, 90, 'Cliente Lima'],
    [new Date(hoy.getFullYear(), hoy.getMonth(), 2), 'XYZ-789', 'Luis', 120000, 120300, 9, 160, 'Almacén Callao']]);
  r.getRange(1, 1, 1, 8).setFontWeight('bold'); r.setFrozenRows(1);
  return detectarFl();
}
