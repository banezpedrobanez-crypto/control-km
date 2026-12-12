/**
 * QR para equipos y activos · para cualquier empresa
 * diseñado y desarrollado por Pedro Bañez Paucar (PB) - 2026
 *
 * Cada equipo (extintor, máquina, laptop, botiquín...) recibe una etiqueta QR.
 * Quien escanea ve una ficha con sus datos y si está vigente o vencido.
 * Seguridad:
 *  - Permiso solo para ESTA hoja (spreadsheets.currentonly).
 *  - La ficha pública muestra SOLO las columnas que tú marques como públicas.
 *  - El código del QR se valida (solo letras, números, guiones) antes de buscar.
 */

var CLAVE_QR = 'CFG_QR';
var CAMPOS_QR = {
  codigo:    ['codigo', 'cod', 'id', 'n serie', 'serie', 'nro', 'numero', 'n', 'codigo qr', 'item'],
  equipo:    ['equipo', 'descripcion', 'nombre', 'activo', 'producto', 'tipo de equipo', 'articulo'],
  tipo:      ['tipo', 'clase', 'categoria', 'agente', 'modelo', 'capacidad'],
  ubicacion: ['ubicacion', 'area', 'lugar', 'sede', 'ambiente', 'piso', 'zona'],
  cliente:   ['cliente', 'empresa', 'razon social', 'responsable', 'propietario', 'encargado', 'asignado a'],
  revision:  ['ultima revision', 'fecha de revision', 'ultimo mantenimiento', 'fecha mantenimiento', 'fecha de recarga', 'ultima recarga', 'fecha revision', 'revision'],
  vence:     ['vencimiento', 'fecha de vencimiento', 'proxima revision', 'proximo mantenimiento', 'vence', 'proxima recarga', 'vigencia'],
  estado:    ['estado', 'condicion', 'situacion'],
  obs:       ['observaciones', 'obs', 'notas', 'comentario', 'comentarios']
};
var PUBLICOS_DEF = ['codigo', 'equipo', 'tipo', 'ubicacion', 'revision', 'vence', 'estado'];
var ID_RE = /^[A-Za-z0-9][A-Za-z0-9._\-\/ ]{0,40}$/;

function onOpen() {
  SpreadsheetApp.getUi().createMenu('🏷️ QR Equipos')
    .addItem('Abrir panel', 'abrirQr')
    .addItem('Configurar', 'configQr')
    .addToUi();
}
function abrirQr() { mostrarQr_('panel'); }
function configQr() { mostrarQr_('config'); }
function mostrarQr_(vista) {
  var t = HtmlService.createTemplateFromFile('PanelQr'); t.vista = vista;
  SpreadsheetApp.getUi().showModalDialog(t.evaluate().setWidth(1280).setHeight(860), 'QR de equipos');
}

/** Ficha pública: ?id=CODIGO. Sin id muestra un aviso, nunca la lista completa. */
function doGet(e) {
  var id = String((e && e.parameter && e.parameter.id) || '').trim();
  var t = HtmlService.createTemplateFromFile('Ficha');
  t.ficha = JSON.stringify(fichaPublica(id)).replace(/</g, '\\u003c');
  return t.evaluate().setTitle('Ficha del equipo').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function urlFichas_() {
  var c = cfgModulo_(CLAVE_QR);
  if (c && c.urlFicha) return c.urlFicha;
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}

function detectarQr() {
  var c = cfgModulo_(CLAVE_QR);
  var eq = c ? Object.assign({}, c.equipos, { titulos: titulosDe(c.equipos.hoja, c.equipos.fila) })
             : buscarHoja_(CAMPOS_QR, ['codigo'], []);
  if (eq && eq.map && eq.map.equipo === undefined && eq.map.tipo === undefined) eq = null;
  return { hojas: listaHojas_(), equipos: eq,
    empresa: (c && c.empresa) || nombreLibroLimpio_(['qr', 'equipos', 'activos', 'inventario', 'control', 'extintores']),
    mesesVigencia: c ? c.mesesVigencia : 12, avisoDias: c ? c.avisoDias : 30,
    telefono: c ? c.telefono : '', urlFicha: c ? (c.urlFicha || '') : '' };
}

function guardarQr(c) {
  if (!c.equipos || c.equipos.map.codigo === undefined) throw new Error('Elige la columna del código');
  c.mesesVigencia = Math.max(1, Math.min(120, Number(c.mesesVigencia) || 12));
  c.avisoDias = Math.max(1, Math.min(180, Number(c.avisoDias) || 30));
  c.telefono = String(c.telefono || '').replace(/[^\d+ ]/g, '').slice(0, 20);
  c.urlFicha = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(String(c.urlFicha || '').trim()) ? String(c.urlFicha).trim() : '';
  if (!c.publicos) c.publicos = PUBLICOS_DEF;
  guardarModulo_(CLAVE_QR, c);
  return datosQr();
}
function guardarTemaQr(t) { var c = cfgModulo_(CLAVE_QR); if (c) { c.tema = t; guardarModulo_(CLAVE_QR, c); } }
function guardarPublicos(lista) {
  var c = cfgModulo_(CLAVE_QR); if (!c) throw new Error('Configura primero');
  c.publicos = (lista || []).filter(function (k) { return CAMPOS_QR[k]; });
  if (c.publicos.indexOf('codigo') < 0) c.publicos.unshift('codigo');
  guardarModulo_(CLAVE_QR, c); return c.publicos;
}

function estadoDe_(vence, hoy, avisoDias) {
  if (!vence) return 'SIN FECHA';
  var dias = Math.floor((vence - hoy) / 864e5);
  if (dias < 0) return 'VENCIDO';
  if (dias <= avisoDias) return 'POR VENCER';
  return 'VIGENTE';
}

function equipos_(c, hoy) {
  return leerFilas_(c.equipos).map(function (f) {
    var cod = String(f.codigo == null ? '' : f.codigo).trim();
    if (!cod) return null;
    var rev = fecha_(f.revision), ven = fecha_(f.vence);
    if (!ven && rev) ven = new Date(rev.getFullYear(), rev.getMonth() + c.mesesVigencia, rev.getDate());
    return { fila: f._fila, codigo: cod, equipo: str_(f.equipo), tipo: str_(f.tipo), ubicacion: str_(f.ubicacion), cliente: str_(f.cliente),
      estadoHoja: str_(f.estado), obs: str_(f.obs), revision: rev ? rev.getTime() : null, vence: ven ? ven.getTime() : null,
      estado: estadoDe_(ven, hoy, c.avisoDias) };
  }).filter(Boolean);
}
function str_(v) { return esFecha_(v) ? Utilities.formatDate(v, Session.getScriptTimeZone(), 'dd/MM/yyyy') : String(v == null ? '' : v).trim(); }

function datosQr(hoyFijo) {
  var c = cfgModulo_(CLAVE_QR);
  if (!c) return { sinConfig: true, deteccion: detectarQr() };
  var hoy = hoyFijo ? new Date(hoyFijo) : new Date();
  var lista = equipos_(c, hoy);
  var cuenta = { VIGENTE: 0, 'POR VENCER': 0, VENCIDO: 0, 'SIN FECHA': 0 };
  lista.forEach(function (e) { cuenta[e.estado]++; });
  return { sinConfig: false, empresa: c.empresa, tema: c.tema || 'clasico', urlFicha: urlFichas_(), publicos: c.publicos || PUBLICOS_DEF,
    tiene: Object.keys(CAMPOS_QR).filter(function (k) { return c.equipos.map[k] !== undefined; }),
    equipos: lista, cuenta: cuenta, mesesVigencia: c.mesesVigencia, avisoDias: c.avisoDias,
    actualizado: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy h:mm a') };
}

/** Lo único que ve quien escanea el QR. */
function fichaPublica(id, hoyFijo) {
  var c = cfgModulo_(CLAVE_QR);
  if (!c) return { error: 'Este sistema aún no está configurado.' };
  if (!id) return { error: 'Escanea el código QR pegado en el equipo.', empresa: c.empresa };
  if (!ID_RE.test(id)) return { error: 'Código no válido.', empresa: c.empresa };
  var hoy = hoyFijo ? new Date(hoyFijo) : new Date();
  var e = equipos_(c, hoy).filter(function (x) { return norm_(x.codigo) === norm_(id); })[0];
  if (!e) return { error: 'No encontramos el equipo ' + id + '.', empresa: c.empresa, telefono: c.telefono };
  var pub = c.publicos || PUBLICOS_DEF, out = { empresa: c.empresa, telefono: c.telefono, campos: [] };
  var nombres = { codigo: 'Código', equipo: 'Equipo', tipo: 'Tipo', ubicacion: 'Ubicación', cliente: 'Cliente / responsable', revision: 'Última revisión', vence: 'Próxima revisión', estado: 'Estado en hoja', obs: 'Observaciones' };
  pub.forEach(function (k) {
    if (c.equipos.map[k] === undefined && k !== 'vence') return;
    var v = k === 'estado' ? e.estadoHoja : e[k];
    if (k === 'revision' || k === 'vence') v = v ? Utilities.formatDate(new Date(v), Session.getScriptTimeZone(), 'dd/MM/yyyy') : '';
    if (v) out.campos.push([nombres[k], String(v)]);
  });
  out.titulo = e.equipo || e.tipo || e.codigo; out.estado = e.estado; out.codigo = e.codigo;
  out.dias = e.vence ? Math.floor((e.vence - hoy) / 864e5) : null;
  return out;
}

/** Marca que hoy se revisó el equipo. No escribe sobre fórmulas. */
function registrarRevision(codigo) {
  var c = cfgModulo_(CLAVE_QR); if (!c) throw new Error('Configura primero');
  if (c.equipos.map.revision === undefined) throw new Error('Tu hoja no tiene columna de última revisión');
  var lock = LockService.getDocumentLock(); lock.waitLock(20000);
  try {
    var e = equipos_(c, new Date()).filter(function (x) { return x.codigo === codigo; })[0];
    if (!e) throw new Error('No encontré ese código');
    var h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(c.equipos.hoja), hoy = new Date();
    var celda = h.getRange(e.fila, c.equipos.map.revision + 1);
    if (celda.getFormulas()[0][0]) throw new Error('La columna de revisión tiene fórmula; cámbiala en la hoja');
    celda.setValue(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()));
    if (c.equipos.map.vence !== undefined) {
      var cv = h.getRange(e.fila, c.equipos.map.vence + 1);
      if (!cv.getFormulas()[0][0]) cv.setValue(new Date(hoy.getFullYear(), hoy.getMonth() + c.mesesVigencia, hoy.getDate()));
    }
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return datosQr();
}

/** Crea una pestaña EQUIPOS de ejemplo si el libro está vacío. */
function crearPlantillaQr() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss.getSheetByName('EQUIPOS')) throw new Error('Ya existe la pestaña EQUIPOS');
  var h = ss.insertSheet('EQUIPOS', 0);
  var hoy = new Date();
  h.getRange(1, 1, 4, 7).setValues([
    ['CÓDIGO', 'EQUIPO', 'TIPO', 'UBICACIÓN', 'RESPONSABLE', 'ÚLTIMA REVISIÓN', 'OBSERVACIONES'],
    ['EQ-001', 'Extintor 6 kg', 'PQS', 'Recepción', 'Administración', new Date(hoy.getFullYear(), hoy.getMonth() - 2, 10), ''],
    ['EQ-002', 'Laptop Lenovo', 'Cómputo', 'Oficina 2', 'Ventas', new Date(hoy.getFullYear() - 1, hoy.getMonth(), 1), 'Revisar batería'],
    ['EQ-003', 'Botiquín', 'Primeros auxilios', 'Almacén', 'Almacén', new Date(hoy.getFullYear(), hoy.getMonth() - 11, 20), '']
  ]);
  h.getRange(1, 1, 1, 7).setFontWeight('bold'); h.setFrozenRows(1);
  return detectarQr();
}
