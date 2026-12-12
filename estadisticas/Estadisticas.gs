/**
 * Estadísticas de atenciones · para cualquier empresa
 * diseñado y desarrollado por Pedro Bañez Paucar (PB) - 2026
 *
 * Lee la pestaña donde anotas tus ventas, servicios o atenciones (cualquier nombre
 * de columnas) y arma solo los números mes a mes: clientes atendidos, nuevos,
 * los que vuelven, los que se perdieron y a quién llamar este mes.
 * Solo LEE tu hoja: no cambia nada.
 * Seguridad: permiso solo para ESTA hoja (spreadsheets.currentonly).
 */

var CLAVE_EST = 'CFG_ESTADISTICAS';
var CAMPOS_EST = {
  fecha:    ['fecha', 'fecha de atencion', 'fecha de emision', 'fecha emision', 'fecha servicio', 'dia', 'fecha de venta'],
  cliente:  ['cliente', 'razon social', 'nombre del cliente', 'nombre cliente', 'empresa', 'cliente razon social', 'senor es', 'nombre'],
  ruc:      ['ruc', 'ruc dni', 'dni', 'documento', 'nro documento', 'n documento'],
  cantidad: ['cantidad', 'cant', 'unidades', 'items', 'n de equipos', 'equipos', 'extintores'],
  monto:    ['total', 'monto', 'importe', 'importe total', 'venta', 'valor venta', 'precio total', 'monto total'],
  servicio: ['servicio', 'tipo de servicio', 'tipo', 'producto', 'concepto', 'descripcion', 'detalle'],
  codigo:   ['codigo', 'comprobante', 'numero', 'n certificado', 'certificado', 'serie', 'factura', 'boleta']
};

function onOpen() {
  SpreadsheetApp.getUi().createMenu('📊 Estadísticas')
    .addItem('Abrir panel', 'abrirEstadisticas')
    .addItem('Configurar', 'configEstadisticas')
    .addToUi();
}
function abrirEstadisticas() { mostrarEst_('panel'); }
function configEstadisticas() { mostrarEst_('config'); }
function mostrarEst_(vista) {
  var t = HtmlService.createTemplateFromFile('PanelEstadisticas'); t.vista = vista;
  SpreadsheetApp.getUi().showModalDialog(t.evaluate().setWidth(1280).setHeight(860), 'Estadísticas');
}
function doGet() {
  var t = HtmlService.createTemplateFromFile('PanelEstadisticas'); t.vista = 'panel';
  return t.evaluate().setTitle('Estadísticas').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function detectarEst() {
  var c = cfgModulo_(CLAVE_EST);
  var reg = c ? Object.assign({}, c.registros, { titulos: titulosDe(c.registros.hoja, c.registros.fila) })
              : buscarHoja_(CAMPOS_EST, ['fecha', 'cliente'], []);
  return {
    hojas: listaHojas_(), registros: reg,
    empresa: (c && c.empresa) || nombreLibroLimpio_(['estadisticas', 'base', 'certificados', 'ventas', 'registro', 'control']),
    mesesSinVolver: c ? c.mesesSinVolver : 12,
    corporativos: c ? c.corporativos : ''
  };
}

function guardarEst(c) {
  if (!c.registros || c.registros.map.fecha === undefined || c.registros.map.cliente === undefined) throw new Error('Elige las columnas de fecha y cliente');
  c.mesesSinVolver = Math.max(1, Math.min(60, Number(c.mesesSinVolver) || 12));
  c.corporativos = String(c.corporativos || '');
  guardarModulo_(CLAVE_EST, c);
  return datosEst();
}

function guardarTemaEst(t) { var c = cfgModulo_(CLAVE_EST); if (c) { c.tema = t; guardarModulo_(CLAVE_EST, c); } }

/** Clave para juntar un mismo cliente escrito de distintas formas. */
function claveCliente_(nombre, ruc) {
  var r = String(ruc || '').replace(/\D/g, '');
  if (r.length >= 8) return 'R' + r;
  return 'N' + norm_(nombre).replace(/\b(s a c|s a|sac|sa|eirl|e i r l|srl|s r l|sociedad anonima cerrada)\b/g, '').replace(/\s+/g, ' ').trim();
}

function datosEst(hoyFijo) {
  var c = cfgModulo_(CLAVE_EST);
  if (!c) return { sinConfig: true, deteccion: detectarEst() };
  var filas = leerFilas_(c.registros);
  var hoy = hoyFijo ? new Date(hoyFijo) : new Date();
  var corp = String(c.corporativos || '').split(/[\n,;]+/).map(norm_).filter(String);
  var regs = [];
  filas.forEach(function (f) {
    var d = fecha_(f.fecha), nom = String(f.cliente == null ? '' : f.cliente).trim();
    if (!d || !nom) return;
    regs.push({ d: d, mes: mesClave_(d), nombre: nom, k: claveCliente_(nom, f.ruc), ruc: String(f.ruc || '').replace(/\D/g, ''),
      cant: c.registros.map.cantidad !== undefined ? (num_(f.cantidad) || 0) : 1,
      monto: c.registros.map.monto !== undefined ? num_(f.monto) : 0,
      serv: c.registros.map.servicio !== undefined ? String(f.servicio || '').trim() : '' });
  });
  regs.sort(function (a, b) { return a.d - b.d; });

  // primera y última visita por cliente
  var cli = {};
  regs.forEach(function (r) {
    var x = cli[r.k] || (cli[r.k] = { nombre: r.nombre, ruc: r.ruc, primera: r.d, ultima: r.d, visitas: 0, cant: 0, monto: 0, meses: {} });
    x.ultima = r.d; x.nombre = r.nombre; x.cant += r.cant; x.monto += r.monto; x.meses[r.mes] = 1;
  });
  var esCorp = function (x) {
    var n = norm_(x.nombre);
    if (corp.length) return corp.some(function (p) { return n.indexOf(p) >= 0; });
    return /^20\d{9}$/.test(x.ruc); // en Perú, RUC 20 = empresa
  };

  // por mes (últimos 12)
  var meses = [];
  for (var i = 11; i >= 0; i--) meses.push(mesClave_(new Date(hoy.getFullYear(), hoy.getMonth() - i, 1)));
  var porMes = {};
  meses.forEach(function (m) { porMes[m] = { mes: m, atenciones: 0, cant: 0, monto: 0, clientes: {}, nuevos: 0, vuelven: 0 }; });
  regs.forEach(function (r) {
    var p = porMes[r.mes]; if (!p) return;
    p.atenciones++; p.cant += r.cant; p.monto += r.monto; p.clientes[r.k] = 1;
  });
  meses.forEach(function (m) {
    var p = porMes[m];
    Object.keys(p.clientes).forEach(function (k) { if (mesClave_(cli[k].primera) === m) p.nuevos++; else p.vuelven++; });
    p.nClientes = Object.keys(p.clientes).length; delete p.clientes;
  });

  // últimos 12 meses: ranking, servicios, corporativos
  var desde = new Date(hoy.getFullYear(), hoy.getMonth() - 11, 1);
  var rank = {}, serv = {}, tipo = { corporativos: 0, pequenos: 0 };
  regs.forEach(function (r) {
    if (r.d < desde) return;
    var x = rank[r.k] || (rank[r.k] = { nombre: cli[r.k].nombre, atenciones: 0, cant: 0, monto: 0 });
    x.atenciones++; x.cant += r.cant; x.monto += r.monto;
    if (r.serv) serv[r.serv] = (serv[r.serv] || 0) + r.cant;
  });
  Object.keys(rank).forEach(function (k) { if (esCorp(cli[k])) tipo.corporativos++; else tipo.pequenos++; });
  var criterio = c.registros.map.monto !== undefined ? 'monto' : (c.registros.map.cantidad !== undefined ? 'cant' : 'atenciones');
  var top = Object.keys(rank).map(function (k) { return rank[k]; }).sort(function (a, b) { return b[criterio] - a[criterio]; }).slice(0, 10);

  // perdidos y a quién llamar
  // "llamar": su última atención fue en este mismo mes hace N meses; "perdidos": antes de eso
  var mesLlamar = new Date(hoy.getFullYear(), hoy.getMonth() - c.mesesSinVolver, 1);
  var claveLlamar = mesClave_(mesLlamar);
  var perdidos = [], llamar = [];
  Object.keys(cli).forEach(function (k) {
    var x = cli[k], item = { nombre: x.nombre, ruc: x.ruc, ultima: x.ultima.getTime(), visitas: Object.keys(x.meses).length, monto: x.monto, cant: x.cant, corporativo: esCorp(x) };
    if (mesClave_(x.ultima) === claveLlamar) llamar.push(item);
    else if (x.ultima < mesLlamar) perdidos.push(item);
  });
  perdidos.sort(function (a, b) { return b.visitas - a.visitas || b.ultima - a.ultima; });
  llamar.sort(function (a, b) { return a.ultima - b.ultima; });

  var mesAct = porMes[meses[11]], mesAnt = porMes[meses[10]];
  return {
    sinConfig: false, empresa: c.empresa, tema: c.tema || 'clasico',
    tieneMonto: c.registros.map.monto !== undefined, tieneCantidad: c.registros.map.cantidad !== undefined, tieneServicio: c.registros.map.servicio !== undefined,
    mesesSinVolver: c.mesesSinVolver, totalRegistros: regs.length, totalClientes: Object.keys(cli).length,
    desdeFecha: regs.length ? regs[0].d.getTime() : null,
    meses: meses.map(function (m) { return porMes[m]; }), actual: mesAct, anterior: mesAnt,
    top: top, criterio: criterio,
    servicios: Object.keys(serv).map(function (s) { return [s, serv[s]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8),
    tipo: tipo, perdidos: perdidos.slice(0, 300), nPerdidos: perdidos.length, llamar: llamar.slice(0, 300),
    actualizado: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy h:mm a')
  };
}
