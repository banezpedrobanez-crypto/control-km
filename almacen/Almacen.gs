/**
 * Almacén · Control de inventario para cualquier empresa
 * diseñado y desarrollado por Pedro Bañez Paucar (PB) - 2026
 *
 * Cómo se usa: en tu Google Sheets entra a Extensiones › Apps Script, pega este
 * archivo y Panel.html, guarda y recarga la hoja. Aparece el menú "📦 Almacén".
 * La app revisa tus pestañas, reconoce las columnas (producto, cantidad, mínimo...)
 * y arma el panel sola. Solo te pide el nombre de tu empresa.
 *
 * Seguridad: solo puede ver y editar ESTA hoja (permiso spreadsheets.currentonly).
 * No toca tu Drive, tu Gmail ni otras hojas.
 */

var VERSION_ALMACEN = '1.0';

/* ---------- Palabras que reconoce en los títulos de columna ---------- */
var CAMPOS = {
  producto:  ['producto', 'productos', 'descripcion', 'descripcion del producto', 'articulo', 'item', 'material', 'nombre', 'detalle', 'insumo', 'repuesto'],
  codigo:    ['codigo', 'cod', 'sku', 'codigo interno', 'referencia', 'ref', 'n parte', 'part number'],
  categoria: ['categoria', 'familia', 'grupo', 'tipo', 'linea', 'rubro', 'clase'],
  cantidad:  ['cantidad actual', 'stock actual', 'stock', 'existencia', 'existencias', 'saldo', 'cantidad', 'cant', 'disponible', 'inventario', 'unidades'],
  minimo:    ['minimo', 'stock minimo', 'cantidad minima', 'punto de reorden', 'reorden', 'min'],
  unidad:    ['unidad', 'unidad de medida', 'um', 'u m', 'und', 'medida'],
  precio:    ['precio', 'costo', 'costo unitario', 'precio unitario', 'valor', 'p unit', 'pu'],
  ubicacion: ['ubicacion', 'almacen', 'estante', 'anaquel', 'zona', 'lugar']
};
var CAMPOS_MOV = {
  fecha:    ['fecha', 'dia', 'fecha de movimiento'],
  tipo:     ['tipo', 'movimiento', 'tipo de movimiento', 'operacion', 'entrada salida', 'e s'],
  producto: CAMPOS.producto,
  cantidad: ['cantidad', 'cant', 'unidades', 'cantidad movida'],
  motivo:   ['motivo', 'razon', 'concepto', 'observacion', 'detalle'],
  doc:      ['cliente documento', 'cliente', 'documento', 'guia', 'factura', 'orden', 'proveedor'],
  quien:    ['quien', 'responsable', 'usuario', 'entregado a', 'recibido por', 'personal', 'trabajador']
};
var HOJA_MOV_NUEVA = 'MOVIMIENTOS';
var TITULOS_MOV_NUEVA = ['FECHA', 'TIPO', 'PRODUCTO', 'CANTIDAD', 'MOTIVO', 'CLIENTE / DOCUMENTO', 'QUIEN'];

/* ---------- Menú y aperturas ---------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('📦 Almacén')
    .addItem('Abrir panel', 'abrirPanel')
    .addItem('Configurar (volver a detectar)', 'abrirConfiguracion')
    .addToUi();
}

function abrirPanel() { mostrar_('panel'); }
function abrirConfiguracion() { mostrar_('config'); }

function mostrar_(vista) {
  var t = HtmlService.createTemplateFromFile('Panel');
  t.vista = vista; t.modo = 'hoja';
  var html = t.evaluate().setWidth(1280).setHeight(860);
  SpreadsheetApp.getUi().showModalDialog(html, nombreEmpresa_() + ' · Almacén');
}

/** Para usarla en el celular: Implementar › Aplicación web. */
function doGet() {
  var t = HtmlService.createTemplateFromFile('Panel');
  t.vista = 'panel'; t.modo = 'web';
  return t.evaluate()
    .setTitle(nombreEmpresa_() + ' · Almacén')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1');
}

/* ---------- Configuración guardada en la propia hoja ---------- */

function cfg_() {
  var s = PropertiesService.getDocumentProperties().getProperty('CFG_ALMACEN');
  return s ? JSON.parse(s) : null;
}
function guardarCfg_(c) { PropertiesService.getDocumentProperties().setProperty('CFG_ALMACEN', JSON.stringify(c)); }
function nombreEmpresa_() { var c = cfg_(); return (c && c.empresa) || 'Mi empresa'; }
function libro_() { return SpreadsheetApp.getActiveSpreadsheet(); }

/* ---------- Detección automática ---------- */

function norm_(s) {
  return String(s == null ? '' : s).toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Qué tan bien un título calza con un campo (0 = nada, 3 = exacto). */
function puntaje_(titulo, lista) {
  var t = norm_(titulo);
  if (!t) return 0;
  var best = 0;
  lista.forEach(function (p, i) {
    var extra = (lista.length - i) / (lista.length * 10); // los primeros de la lista pesan un poco más
    if (t === p) best = Math.max(best, 3 + extra);
    else if ((' ' + t + ' ').indexOf(' ' + p + ' ') >= 0) best = Math.max(best, 2 + extra);
    else if (p.length >= 4 && t.indexOf(p) >= 0) best = Math.max(best, 1 + extra);
  });
  return best;
}

/** Asigna cada campo a la mejor columna sin repetir columnas. */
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

/** Busca la fila de títulos en las primeras 20 filas de una pestaña. */
function filaTitulos_(valores, campos) {
  var mejor = { fila: -1, puntos: 0, map: {} };
  for (var r = 0; r < Math.min(20, valores.length); r++) {
    var fila = valores[r].map(function (v) { return typeof v === 'string' ? v : (v instanceof Date ? '' : String(v)); });
    var textos = fila.filter(function (v) { return v && isNaN(Number(v)); }).length;
    if (textos < 2) continue;
    var map = mapear_(fila, campos);
    var puntos = Object.keys(map).length;
    if (puntos > mejor.puntos) mejor = { fila: r, puntos: puntos, map: map };
  }
  return mejor;
}

/** Revisa todas las pestañas y propone la configuración. */
function detectar() {
  var ss = libro_(), hojas = ss.getSheets();
  var inv = null, mov = null, lista = [];
  hojas.forEach(function (h) {
    var n = h.getName(), ur = Math.min(h.getLastRow(), 20), uc = h.getLastColumn();
    if (ur < 1 || uc < 1) { lista.push({ nombre: n, titulos: [] }); return; }
    var vals = h.getRange(1, 1, ur, uc).getValues();
    var fi = filaTitulos_(vals, CAMPOS), fm = filaTitulos_(vals, CAMPOS_MOV);
    var titulosInv = fi.fila >= 0 ? vals[fi.fila].map(String) : [];
    lista.push({ nombre: n, titulos: titulosInv });
    // inventario: necesita producto y cantidad
    if (fi.map.producto !== undefined && fi.map.cantidad !== undefined) {
      var puntosInv = fi.puntos + (fi.map.minimo !== undefined ? 1 : 0) - (fm.map.fecha !== undefined ? 2 : 0);
      if (!inv || puntosInv > inv.puntos) inv = { hoja: n, fila: fi.fila + 1, map: fi.map, puntos: puntosInv, titulos: titulosInv };
    }
    // movimientos: fecha + producto + cantidad (+ tipo)
    if (fm.map.fecha !== undefined && fm.map.producto !== undefined && fm.map.cantidad !== undefined) {
      var puntosMov = fm.puntos + (fm.map.tipo !== undefined ? 2 : 0);
      if (!mov || puntosMov > mov.puntos) mov = { hoja: n, fila: fm.fila + 1, map: fm.map, puntos: puntosMov, titulos: vals[fm.fila].map(String) };
    }
  });
  if (inv && mov && inv.hoja === mov.hoja) {
    // la misma pestaña no puede ser las dos cosas: se queda con la que más calza
    if (mov.puntos >= inv.puntos) inv = null; else mov = null;
  }
  var guardada = cfg_();
  if (guardada) {
    // al volver a configurar se muestra lo que ya eligió el usuario
    inv = Object.assign({}, guardada.inventario, { titulos: titulosDe(guardada.inventario.hoja, guardada.inventario.fila) });
    mov = guardada.movimientos ? Object.assign({}, guardada.movimientos, { titulos: titulosDe(guardada.movimientos.hoja, guardada.movimientos.fila) }) : null;
  }
  return { hojas: lista, inventario: inv, movimientos: mov, empresa: (guardada || {}).empresa || nombreLibro_(), responsable: (guardada || {}).responsable || '' };
}

function nombreLibro_() {
  var n = libro_().getName().replace(/control|inventario|almacen|almacén|stock|\d{4}|[-_·]/gi, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^(de|del|la|el)\s+|\s+(de|del|la|el)$/gi, '').replace(/\s+(de|del)\s+(de|del)\s+/gi, ' ').trim();
  return n || 'Mi empresa';
}

/** Para empresas que recién empiezan: crea una pestaña INVENTARIO lista para llenar. */
function crearPlantilla() {
  var ss = libro_();
  var h = ss.getSheetByName('INVENTARIO') || ss.insertSheet('INVENTARIO', 0);
  if (h.getLastRow() === 0) {
    h.getRange(1, 1, 4, 8).setValues([
      ['CÓDIGO', 'PRODUCTO', 'CATEGORÍA', 'UNIDAD', 'STOCK', 'MÍNIMO', 'PRECIO', 'UBICACIÓN'],
      ['P-001', 'Producto de ejemplo 1', 'Categoría A', 'und', 25, 10, 5.5, 'Estante 1'],
      ['P-002', 'Producto de ejemplo 2', 'Categoría A', 'und', 8, 10, 12, 'Estante 1'],
      ['P-003', 'Producto de ejemplo 3', 'Categoría B', 'caja', 0, 5, 30, 'Estante 2']
    ]);
    h.getRange(1, 1, 1, 8).setFontWeight('bold');
    h.setFrozenRows(1);
  }
  return detectar();
}

/** Lee los títulos de una pestaña concreta (cuando el usuario elige otra en la configuración). */
function titulosDe(hoja, fila) {
  var h = libro_().getSheetByName(hoja);
  if (!h || h.getLastColumn() < 1) return [];
  return h.getRange(Number(fila) || 1, 1, 1, h.getLastColumn()).getValues()[0].map(String);
}

/** Guarda lo que el usuario confirmó en la pantalla de configuración. */
function guardarConfiguracion(c) {
  if (!c || !c.inventario || !c.inventario.hoja) throw new Error('Elige la pestaña de tu inventario');
  if (c.inventario.map.producto === undefined || c.inventario.map.cantidad === undefined) throw new Error('Indica qué columna es el producto y cuál es la cantidad');
  var ss = libro_();
  var hi = ss.getSheetByName(c.inventario.hoja);
  if (!hi) throw new Error('No existe la pestaña ' + c.inventario.hoja);
  if (c.crearMovimientos && !c.movimientos) {
    var hm = ss.getSheetByName(HOJA_MOV_NUEVA) || ss.insertSheet(HOJA_MOV_NUEVA);
    if (hm.getLastRow() === 0) {
      hm.getRange(1, 1, 1, TITULOS_MOV_NUEVA.length).setValues([TITULOS_MOV_NUEVA]).setFontWeight('bold');
      hm.setFrozenRows(1);
    }
    c.movimientos = { hoja: HOJA_MOV_NUEVA, fila: 1, map: { fecha: 0, tipo: 1, producto: 2, cantidad: 3, motivo: 4, doc: 5, quien: 6 } };
  }
  c.stockConFormula = cantidadEsFormula_(hi, c.inventario);
  c.empresa = String(c.empresa || '').trim() || 'Mi empresa';
  c.responsable = String(c.responsable || '').trim();
  c.version = VERSION_ALMACEN;
  guardarCfg_(c);
  return datos();
}

/** Si la cantidad se calcula sola (fórmulas), la app no la sobrescribe. */
function cantidadEsFormula_(h, inv) {
  var desde = inv.fila + 1, n = Math.min(20, h.getLastRow() - inv.fila);
  if (n < 1) return false;
  var f = h.getRange(desde, inv.map.cantidad + 1, n, 1).getFormulas();
  if (f.some(function (x) { return x[0]; })) return true;
  // ARRAYFORMULA puesta en la fila de títulos o arriba
  var arriba = h.getRange(1, inv.map.cantidad + 1, inv.fila, 1).getFormulas();
  return arriba.some(function (x) { return /arrayformula/i.test(x[0]); });
}

/* ---------- Datos para el panel ---------- */

function datos() {
  var c = cfg_();
  if (!c) return { sinConfig: true, deteccion: detectar() };
  var ss = libro_(), h = ss.getSheetByName(c.inventario.hoja);
  if (!h) return { sinConfig: true, deteccion: detectar(), aviso: 'No encuentro la pestaña "' + c.inventario.hoja + '". Revisa la configuración.' };
  var m = c.inventario.map, desde = c.inventario.fila + 1, n = h.getLastRow() - c.inventario.fila;
  var filas = n > 0 ? h.getRange(desde, 1, n, h.getLastColumn()).getValues() : [];
  var prods = [];
  filas.forEach(function (f, i) {
    var nombre = String(f[m.producto] == null ? '' : f[m.producto]).trim();
    if (!nombre) return;
    var cant = num_(f[m.cantidad]);
    var min = m.minimo !== undefined ? num_(f[m.minimo]) : null;
    var estado = cant <= 0 ? 'SIN' : (min !== null && min > 0 && cant <= min) ? 'BAJO' : 'OK';
    prods.push({
      fila: desde + i, nombre: nombre,
      codigo: m.codigo !== undefined ? String(f[m.codigo] || '') : '',
      cat: m.categoria !== undefined ? (String(f[m.categoria] || '').trim() || 'Sin categoría') : 'General',
      cant: cant, min: min, unidad: m.unidad !== undefined ? String(f[m.unidad] || '') : '',
      precio: m.precio !== undefined ? num_(f[m.precio]) : null,
      ubic: m.ubicacion !== undefined ? String(f[m.ubicacion] || '') : '',
      estado: estado
    });
  });
  return {
    sinConfig: false, version: VERSION_ALMACEN,
    empresa: c.empresa, responsable: c.responsable, tema: c.tema || 'clasico',
    tieneMinimo: m.minimo !== undefined, tienePrecio: m.precio !== undefined,
    tieneMovimientos: !!c.movimientos,
    productos: prods, movimientos: ultimosMov_(c, 40), quienes: quienes_(c),
    actualizado: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy h:mm a")
  };
}

function num_(v) {
  if (typeof v === 'number') return v;
  var n = Number(String(v == null ? '' : v).replace(/[^\d.,-]/g, '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.'));
  return isFinite(n) ? n : 0;
}

function hojaMov_(c) { return c.movimientos ? libro_().getSheetByName(c.movimientos.hoja) : null; }

function ultimosMov_(c, cuantos) {
  var h = hojaMov_(c);
  if (!h) return [];
  var m = c.movimientos.map, desde = c.movimientos.fila + 1, total = h.getLastRow() - c.movimientos.fila;
  if (total < 1) return [];
  var n = Math.min(cuantos, total), ini = desde + total - n;
  var vals = h.getRange(ini, 1, n, h.getLastColumn()).getValues();
  return vals.map(function (f) {
    var tipo = m.tipo !== undefined ? String(f[m.tipo] || '').toUpperCase() : '';
    return {
      fecha: f[m.fecha] instanceof Date ? f[m.fecha].getTime() : String(f[m.fecha] || ''),
      tipo: /SAL|EGR|OUT|-/.test(tipo) ? 'SALIDA' : /ENT|ING|IN|\+/.test(tipo) ? 'ENTRADA' : tipo,
      producto: String(f[m.producto] || ''), cantidad: num_(f[m.cantidad]),
      quien: m.quien !== undefined ? String(f[m.quien] || '') : ''
    };
  }).filter(function (x) { return x.producto; }).reverse();
}

function quienes_(c) {
  var h = hojaMov_(c);
  if (!h || c.movimientos.map.quien === undefined) return [];
  var desde = c.movimientos.fila + 1, n = h.getLastRow() - c.movimientos.fila;
  if (n < 1) return [];
  var set = {};
  h.getRange(desde, c.movimientos.map.quien + 1, n, 1).getValues().forEach(function (r) {
    var q = String(r[0] || '').trim().toUpperCase(); if (q) set[q] = 1;
  });
  return Object.keys(set).sort();
}

/* ---------- Registrar entrada o salida ---------- */

function registrarMovimiento(mv) {
  var c = cfg_();
  if (!c) throw new Error('Primero configura la app');
  var tipo = mv.tipo === 'SALIDA' ? 'SALIDA' : 'ENTRADA';
  var cant = Number(mv.cantidad);
  if (!(cant > 0) || cant > 10000000) throw new Error('Cantidad no válida');
  var nombre = String(mv.producto || '').trim();
  if (!nombre) throw new Error('Elige un producto');
  var lock = LockService.getDocumentLock(); lock.waitLock(20000);
  try {
    var ss = libro_(), h = ss.getSheetByName(c.inventario.hoja), m = c.inventario.map;
    var desde = c.inventario.fila + 1, n = h.getLastRow() - c.inventario.fila;
    var col = h.getRange(desde, m.producto + 1, Math.max(n, 1), 1).getValues();
    var fila = -1;
    for (var i = 0; i < col.length; i++) if (norm_(col[i][0]) === norm_(nombre)) { fila = desde + i; break; }
    if (fila < 0) throw new Error('El producto "' + nombre + '" no está en el inventario');
    var celda = h.getRange(fila, m.cantidad + 1);
    var actual = num_(celda.getValue());
    if (tipo === 'SALIDA' && cant > actual) throw new Error('Solo hay ' + actual + ' de "' + nombre + '"');
    var hm = hojaMov_(c);
    if (hm) {
      var mm = c.movimientos.map, ancho = Math.max(hm.getLastColumn(), Math.max.apply(null, Object.keys(mm).map(function (k) { return mm[k]; })) + 1);
      var nueva = new Array(ancho).join('.').split('.').map(function () { return ''; });
      var hoy = new Date(); hoy.setHours(0, 0, 0, 0);
      nueva[mm.fecha] = hoy;
      if (mm.tipo !== undefined) nueva[mm.tipo] = tipo;
      nueva[mm.producto] = col[fila - desde][0];
      nueva[mm.cantidad] = mm.tipo !== undefined ? cant : (tipo === 'SALIDA' ? -cant : cant);
      if (mm.motivo !== undefined) nueva[mm.motivo] = String(mv.motivo || '');
      if (mm.doc !== undefined) nueva[mm.doc] = String(mv.doc || '');
      if (mm.quien !== undefined) nueva[mm.quien] = String(mv.quien || '').trim().toUpperCase();
      hm.appendRow(nueva);
    }
    if (!c.stockConFormula) celda.setValue(tipo === 'SALIDA' ? actual - cant : actual + cant);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return datos();
}

/** Recuerda el diseño elegido (Clásico u Holográfico). */
function guardarTema(t) {
  var c = cfg_(); if (!c) return;
  c.tema = t === 'holo' ? 'holo' : 'clasico'; guardarCfg_(c);
}
