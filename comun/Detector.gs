/**
 * Detector · núcleo común de los sistemas para cualquier empresa
 * diseñado y desarrollado por Pedro Bañez Paucar (PB) - 2026
 *
 * Reconoce solo las pestañas y columnas de una hoja de Google, sin importar
 * cómo las haya escrito cada empresa (con tildes, mayúsculas, abreviaturas...).
 */

function norm_(s) {
  return String(s == null ? '' : s).toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function puntaje_(titulo, lista) {
  var t = norm_(titulo);
  if (!t) return 0;
  var best = 0;
  lista.forEach(function (p, i) {
    var extra = (lista.length - i) / (lista.length * 10);
    if (t === p) best = Math.max(best, 3 + extra);
    else if ((' ' + t + ' ').indexOf(' ' + p + ' ') >= 0) best = Math.max(best, 2 + extra);
    else if (p.length >= 4 && t.indexOf(p) >= 0) best = Math.max(best, 1 + extra);
  });
  return best;
}

function mapear_(titulos, campos) {
  var cand = [];
  Object.keys(campos).forEach(function (campo) {
    titulos.forEach(function (tt, col) {
      var p = puntaje_(tt, campos[campo]);
      if (p > 0) cand.push({ campo: campo, col: col, p: p });
    });
  });
  cand.sort(function (a, b) { return b.p - a.p; });
  var map = {}, usadas = {};
  cand.forEach(function (c) {
    if (map[c.campo] === undefined && !usadas[c.col]) { map[c.campo] = c.col; usadas[c.col] = true; }
  });
  return map;
}

function filaTitulos_(valores, campos) {
  var mejor = { fila: -1, puntos: 0, map: {} };
  for (var r = 0; r < Math.min(20, valores.length); r++) {
    var fila = valores[r].map(function (v) { return typeof v === 'string' ? v : (esFecha_(v) ? '' : String(v)); });
    var textos = fila.filter(function (v) { return v && isNaN(Number(v)); }).length;
    if (textos < 2) continue;
    var map = mapear_(fila, campos);
    var puntos = Object.keys(map).length;
    if (puntos > mejor.puntos) mejor = { fila: r, puntos: puntos, map: map };
  }
  return mejor;
}

/**
 * Busca la mejor pestaña para un grupo de campos.
 * requeridos: campos que sí o sí debe tener. excluir: nombres de pestañas a saltar.
 */
function buscarHoja_(campos, requeridos, excluir) {
  var mejor = null;
  SpreadsheetApp.getActiveSpreadsheet().getSheets().forEach(function (h) {
    if ((excluir || []).indexOf(h.getName()) >= 0) return;
    var ur = Math.min(h.getLastRow(), 20), uc = h.getLastColumn();
    if (ur < 1 || uc < 1) return;
    var vals = h.getRange(1, 1, ur, uc).getValues();
    var f = filaTitulos_(vals, campos);
    if (!requeridos.every(function (k) { return f.map[k] !== undefined; })) return;
    if (!mejor || f.puntos > mejor.puntos) mejor = { hoja: h.getName(), fila: f.fila + 1, map: f.map, puntos: f.puntos, titulos: vals[f.fila].map(String) };
  });
  return mejor;
}

function listaHojas_() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheets().map(function (h) { return h.getName(); });
}

function titulosDe(hoja, fila) {
  var h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(hoja);
  if (!h || h.getLastColumn() < 1) return [];
  return h.getRange(Number(fila) || 1, 1, 1, h.getLastColumn()).getValues()[0].map(String);
}

/** Lee las filas de datos de una pestaña configurada como objetos {campo: valor}. */
function leerFilas_(conf) {
  var h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(conf.hoja);
  if (!h) return [];
  var n = h.getLastRow() - conf.fila;
  if (n < 1) return [];
  var vals = h.getRange(conf.fila + 1, 1, n, h.getLastColumn()).getValues();
  return vals.map(function (f, i) {
    var o = { _fila: conf.fila + 1 + i };
    Object.keys(conf.map).forEach(function (k) { o[k] = f[conf.map[k]]; });
    return o;
  });
}

function num_(v) {
  if (typeof v === 'number') return v;
  var s = String(v == null ? '' : v).replace(/[^\d.,-]/g, '');
  if (/,\d{1,2}$/.test(s) && s.indexOf('.') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,(?=\d{3}\b)/g, '').replace(',', '.');
  var n = Number(s);
  return isFinite(n) ? n : 0;
}

/** Convierte cualquier fecha (Date, 31/12/2026, 2026-12-31) a Date o null. */
function fecha_(v) {
  if (esFecha_(v) && !isNaN(v)) return new Date(v.getTime());
  var s = String(v || '').trim();
  var m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
  if (m) { var y = Number(m[3]); if (y < 100) y += 2000; var d = new Date(y, Number(m[2]) - 1, Number(m[1])); return isNaN(d) ? null : d; }
  m = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/);
  if (m) { var d2 = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])); return isNaN(d2) ? null : d2; }
  if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400000));
  return null;
}

function mesClave_(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }

function cfgModulo_(clave) {
  var s = PropertiesService.getDocumentProperties().getProperty(clave);
  return s ? JSON.parse(s) : null;
}
function guardarModulo_(clave, c) { PropertiesService.getDocumentProperties().setProperty(clave, JSON.stringify(c)); }

function nombreLibroLimpio_(palabras) {
  var re = new RegExp('(' + palabras.join('|') + ')|\\d{4}|[-_·]', 'gi');
  var n = SpreadsheetApp.getActiveSpreadsheet().getName().replace(re, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^(de|del|la|el)\s+|\s+(de|del|la|el)$/gi, '').trim();
  return n || 'Mi empresa';
}

/** Para unir archivos HTML (estilos y funciones comunes) dentro de cada panel. */
function incluir(nombre) { return HtmlService.createHtmlOutputFromFile(nombre).getContent(); }

function esFecha_(v) { return Object.prototype.toString.call(v) === '[object Date]'; }
