/**
 * Rentabilidad · ¿mi negocio gana o pierde? · para cualquier empresa
 * diseñado y desarrollado por Pedro Bañez Paucar (PB) - 2026
 *
 * Junta tus ventas y tus gastos mes a mes y te dice cuánto ganaste,
 * tu margen, cuánto necesitas vender para no perder (punto de equilibrio)
 * y en qué se te va la plata (gastos fijos, variables y "hormiga").
 * Seguridad: permiso solo para ESTA hoja (spreadsheets.currentonly).
 */

var CLAVE_RE = 'CFG_RENTABILIDAD';
var CAMPOS_VEN = {
  fecha:   ['fecha', 'fecha de emision', 'fecha emision', 'fecha de venta', 'dia'],
  monto:   ['total', 'importe total', 'monto', 'venta', 'importe', 'total venta', 'monto total', 'precio total'],
  base:    ['base imponible', 'valor venta', 'subtotal', 'op gravada', 'gravada', 'base'],
  cliente: ['cliente', 'razon social', 'nombre', 'denominacion'],
  estado:  ['estado', 'situacion', 'anulado']
};
var CAMPOS_GAS = {
  fecha:     ['fecha', 'fecha de pago', 'fecha de emision', 'dia'],
  monto:     ['monto', 'total', 'importe', 'gasto', 'costo', 'valor', 'pago'],
  tipo:      ['tipo', 'tipo de gasto', 'clase', 'fijo variable', 'clasificacion'],
  categoria: ['categoria', 'rubro', 'cuenta', 'concepto'],
  detalle:   ['descripcion', 'detalle', 'proveedor', 'glosa', 'observacion', 'motivo']
};
var PAL_FIJO = ['alquiler', 'renta', 'sueldo', 'planilla', 'salario', 'luz', 'agua', 'internet', 'telefono', 'celular', 'contador', 'seguro', 'licencia', 'suscripcion', 'essalud', 'afp', 'local', 'arbitrio', 'cuota', 'prestamo', 'leasing', 'software', 'hosting', 'dominio'];
var PAL_VAR = ['compra', 'mercaderia', 'material', 'insumo', 'materia prima', 'combustible', 'gasolina', 'flete', 'envio', 'transporte', 'comision', 'recarga', 'repuesto', 'producto', 'proveedor', 'empaque', 'polvo', 'co2', 'mano de obra'];
var PAL_HOR = ['snack', 'cafe', 'gaseosa', 'agua mineral', 'galleta', 'taxi', 'delivery', 'propina', 'menu', 'almuerzo', 'golosina', 'cigarro', 'pasaje', 'moto taxi', 'mototaxi', 'impresion', 'copia', 'estacionamiento', 'cochera'];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('💰 Rentabilidad')
    .addItem('Abrir panel', 'abrirRent')
    .addItem('Configurar', 'configRent')
    .addToUi();
}
function abrirRent() { mostrarRe_('panel'); }
function configRent() { mostrarRe_('config'); }
function mostrarRe_(vista) {
  var t = HtmlService.createTemplateFromFile('PanelRentabilidad'); t.vista = vista;
  SpreadsheetApp.getUi().showModalDialog(t.evaluate().setWidth(1280).setHeight(860), 'Rentabilidad');
}
function doGet() {
  var t = HtmlService.createTemplateFromFile('PanelRentabilidad'); t.vista = 'panel';
  return t.evaluate().setTitle('Rentabilidad').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function detectarRe() {
  var c = cfgModulo_(CLAVE_RE);
  var ven = c ? Object.assign({}, c.ventas, { titulos: titulosDe(c.ventas.hoja, c.ventas.fila) }) : buscarHoja_(CAMPOS_VEN, ['fecha', 'monto'], []);
  var gas = c ? Object.assign({}, c.gastos, { titulos: titulosDe(c.gastos.hoja, c.gastos.fila) }) : null;
  if (!c) {
    // los gastos suelen estar en una pestaña que se llama "gastos", "costos" o "egresos"
    var ss = SpreadsheetApp.getActiveSpreadsheet(), excluir = ven ? [ven.hoja] : [];
    var nombres = ss.getSheets().map(function (h) { return h.getName(); });
    var pref = nombres.filter(function (n) { return /gasto|costo|egreso|compra/i.test(n) && excluir.indexOf(n) < 0; });
    gas = pref.length ? buscarHoja_(CAMPOS_GAS, ['fecha', 'monto'], nombres.filter(function (n) { return pref.indexOf(n) < 0; })) : null;
    if (!gas) gas = buscarHoja_(CAMPOS_GAS, ['fecha', 'monto'], excluir);
    if (ven && /gasto|costo|egreso/i.test(ven.hoja)) { ven = null; }
  }
  return { hojas: listaHojas_(), ventas: ven, gastos: gas,
    empresa: (c && c.empresa) || nombreLibroLimpio_(['rentabilidad', 'ventas', 'costos', 'gastos', 'finanzas', 'control']),
    conIgv: c ? c.conIgv : 'si', moneda: c ? c.moneda : 'S/', meta: c ? c.meta : '' };
}

function guardarRe(c) {
  if (!c.ventas || c.ventas.map.fecha === undefined || (c.ventas.map.monto === undefined && c.ventas.map.base === undefined)) throw new Error('Elige la fecha y el monto de tus ventas');
  if (c.gastos && (c.gastos.map.fecha === undefined || c.gastos.map.monto === undefined)) throw new Error('Elige la fecha y el monto de tus gastos');
  c.conIgv = c.conIgv === 'no' ? 'no' : 'si';
  c.moneda = String(c.moneda || 'S/').slice(0, 4);
  c.meta = Math.max(0, num_(c.meta) || 0);
  guardarModulo_(CLAVE_RE, c);
  return datosRe();
}
function guardarTemaRe(t) { var c = cfgModulo_(CLAVE_RE); if (c) { c.tema = t; guardarModulo_(CLAVE_RE, c); } }

/** fijo | variable | hormiga */
function clasificar_(tipo, texto, monto) {
  var t = norm_(tipo);
  if (/hormiga|chico|menor/.test(t)) return 'hormiga';
  if (/fijo/.test(t)) return 'fijo';
  if (/variable|var/.test(t)) return 'variable';
  var x = ' ' + norm_(texto) + ' ';
  var tiene = function (l) { return l.some(function (p) { return x.indexOf(' ' + p) >= 0; }); };
  if (tiene(PAL_HOR) && monto <= 60) return 'hormiga';
  if (tiene(PAL_FIJO)) return 'fijo';
  if (tiene(PAL_VAR)) return 'variable';
  if (monto > 0 && monto <= 30) return 'hormiga';
  return 'variable';
}

function datosRe(hoyFijo) {
  var c = cfgModulo_(CLAVE_RE);
  if (!c) return { sinConfig: true, deteccion: detectarRe() };
  var hoy = hoyFijo ? new Date(hoyFijo) : new Date();
  var div = c.conIgv === 'si' ? 1.18 : 1;
  var meses = [];
  for (var i = 11; i >= 0; i--) meses.push(mesClave_(new Date(hoy.getFullYear(), hoy.getMonth() - i, 1)));
  var M = {}; meses.forEach(function (k) { M[k] = { mes: k, ventas: 0, nVentas: 0, fijo: 0, variable: 0, hormiga: 0 }; });
  var clientes = {};
  leerFilas_(c.ventas).forEach(function (f) {
    if (/anulad|baja/i.test(String(f.estado || ''))) return;
    var d = fecha_(f.fecha); if (!d) return; var m = M[mesClave_(d)]; if (!m) return;
    var v = c.ventas.map.base !== undefined && num_(f.base) ? num_(f.base) : num_(f.monto) / div;
    if (!v) return;
    m.ventas += v; m.nVentas++;
    if (mesClave_(d) === meses[11] && f.cliente) clientes[String(f.cliente).trim()] = (clientes[String(f.cliente).trim()] || 0) + v;
  });
  var gastosMes = [], cats = {};
  if (c.gastos) leerFilas_(c.gastos).forEach(function (f) {
    var d = fecha_(f.fecha); if (!d) return; var k = mesClave_(d), m = M[k]; if (!m) return;
    var monto = Math.abs(num_(f.monto)); if (!monto) return;
    var texto = [f.categoria, f.detalle].join(' ');
    var tipo = clasificar_(f.tipo, texto, monto);
    m[tipo] += monto;
    if (k === meses[11]) {
      gastosMes.push({ d: d.getTime(), monto: monto, tipo: tipo, texto: String(f.detalle || f.categoria || '').trim() });
      var cat = String(f.categoria || '').trim() || (tipo === 'hormiga' ? 'Gastos hormiga' : tipo === 'fijo' ? 'Otros fijos' : 'Otros variables');
      cats[cat] = (cats[cat] || 0) + monto;
    }
  });
  meses.forEach(function (k) { var m = M[k];
    m.costos = m.fijo + m.variable + m.hormiga; m.utilidad = m.ventas - m.costos;
    m.margen = m.ventas ? m.utilidad / m.ventas : 0;
    var contrib = m.ventas ? 1 - (m.variable + m.hormiga) / m.ventas : 0;
    m.equilibrio = contrib > 0 ? m.fijo / contrib : null; });
  var act = M[meses[11]], ant = M[meses[10]];
  // proyección del mes en curso según días transcurridos
  var diasMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate(), dia = hoy.getDate();
  var proy = dia < diasMes ? act.ventas / dia * diasMes : act.ventas;
  var hormiga = gastosMes.filter(function (g) { return g.tipo === 'hormiga'; }).sort(function (a, b) { return b.monto - a.monto; });
  var ultimos12 = meses.map(function (k) { return M[k]; });
  var conVentas = ultimos12.filter(function (m) { return m.ventas || m.costos; });
  return { sinConfig: false, empresa: c.empresa, tema: c.tema || 'clasico', moneda: c.moneda, conIgv: c.conIgv, meta: c.meta, tieneGastos: !!c.gastos,
    meses: ultimos12, actual: act, anterior: ant, proyeccion: proy, dia: dia, diasMes: diasMes,
    mesesGanando: conVentas.filter(function (m) { return m.utilidad > 0; }).length, mesesConDatos: conVentas.length,
    categorias: Object.keys(cats).map(function (k) { return [k, cats[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8),
    hormiga: hormiga.slice(0, 50), totalHormiga: act.hormiga, nHormiga: hormiga.length,
    topClientes: Object.keys(clientes).map(function (k) { return [k, clientes[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6),
    consejos: consejos_(act, ant, c),
    actualizado: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy h:mm a') };
}

/** Consejos simples según los números del mes. */
function consejos_(a, b, c) {
  var out = [], mon = c.moneda + ' ';
  var r = function (n) { return Math.round(n).toLocaleString('es-PE'); };
  if (!a.ventas && !a.costos) return ['Aún no hay ventas ni gastos este mes.'];
  if (a.utilidad < 0 && a.equilibrio) out.push('Para no perder este mes necesitas vender ' + mon + r(a.equilibrio) + '. Te faltan ' + mon + r(a.equilibrio - a.ventas) + '.');
  if (a.ventas && a.hormiga / a.ventas > 0.03) out.push('Los gastos hormiga ya son ' + Math.round(a.hormiga / a.ventas * 100) + '% de lo que vendes (' + mon + r(a.hormiga) + '). Ponles un tope semanal.');
  if (b.fijo && a.fijo > b.fijo * 1.15) out.push('Tus gastos fijos subieron ' + Math.round((a.fijo / b.fijo - 1) * 100) + '% frente al mes pasado. Revisa qué cambió.');
  if (a.ventas && (a.variable / a.ventas) > 0.6) out.push('Tus costos variables se comen ' + Math.round(a.variable / a.ventas * 100) + '% de cada venta. Revisa precios o proveedores.');
  if (b.ventas && a.ventas < b.ventas * 0.8) out.push('Vas vendiendo menos que el mes pasado. Llama a tus clientes que más compran.');
  if (a.utilidad > 0 && a.margen >= 0.2) out.push('Buen mes: de cada ' + mon + '100 que vendes te quedan ' + mon + Math.round(a.margen * 100) + '.');
  if (!out.length) out.push('Todo dentro de lo normal. Sigue anotando tus gastos, hasta los pequeños.');
  return out.slice(0, 4);
}

/** Anotar un gasto rápido desde el panel. */
function registrarGasto(g) {
  var c = cfgModulo_(CLAVE_RE); if (!c || !c.gastos) throw new Error('Configura primero tu pestaña de gastos');
  var monto = Number(g.monto); if (!(monto > 0 && monto < 1e8)) throw new Error('Monto no válido');
  var limpio = function (s, n) { return String(s || '').replace(/^[=+@-]+/, '').trim().slice(0, n); };
  var m = c.gastos.map, h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(c.gastos.hoja);
  var fila = []; for (var i = 0; i < Math.max(h.getLastColumn(), 1); i++) fila.push('');
  var hoy = new Date(), pon = function (k, v) { if (m[k] !== undefined) fila[m[k]] = v; };
  pon('fecha', new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())); pon('monto', monto);
  pon('tipo', ['fijo', 'variable', 'hormiga'].indexOf(g.tipo) >= 0 ? g.tipo.toUpperCase() : '');
  pon('categoria', limpio(g.categoria, 60)); pon('detalle', limpio(g.detalle, 120));
  var lock = LockService.getDocumentLock(); lock.waitLock(20000);
  try { h.appendRow(fila); SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
  return datosRe();
}

function crearPlantillaRe() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss.getSheetByName('VENTAS') || ss.getSheetByName('GASTOS')) throw new Error('Ya existen las pestañas');
  var hoy = new Date(), y = hoy.getFullYear(), mo = hoy.getMonth();
  var v = ss.insertSheet('VENTAS', 0);
  v.getRange(1, 1, 4, 4).setValues([['FECHA', 'CLIENTE', 'COMPROBANTE', 'TOTAL'],
    [new Date(y, mo, 2), 'Cliente A', 'F001-1', 1180], [new Date(y, mo, 5), 'Cliente B', 'B001-1', 236], [new Date(y, mo - 1, 20), 'Cliente A', 'F001-0', 2360]]);
  v.getRange(1, 1, 1, 4).setFontWeight('bold'); v.setFrozenRows(1);
  var g = ss.insertSheet('GASTOS', 1);
  g.getRange(1, 1, 5, 5).setValues([['FECHA', 'TIPO', 'CATEGORÍA', 'DESCRIPCIÓN', 'MONTO'],
    [new Date(y, mo, 1), 'FIJO', 'Alquiler', 'Local', 800], [new Date(y, mo, 3), 'VARIABLE', 'Compras', 'Mercadería', 400],
    [new Date(y, mo, 4), 'HORMIGA', 'Movilidad', 'Taxi', 15], [new Date(y, mo - 1, 1), 'FIJO', 'Alquiler', 'Local', 800]]);
  g.getRange(1, 1, 1, 5).setFontWeight('bold'); g.setFrozenRows(1);
  return detectarRe();
}
