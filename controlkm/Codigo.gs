/**
 * Control de Kilometraje y Mantenimiento
 * diseñado y desarrollado por Pedro Bañez Paucar (PB) - 2026
 *
 * Se publica como aplicación web con "Ejecutar como: el usuario que accede".
 * Así cada persona usa SU Google: su hoja, su Drive y su Gmail. Nada pasa por
 * la cuenta del autor, salvo un "+1" anónimo para el contador de usuarios.
 *
 * Propiedades del script (las pone el autor una vez):
 *   GEMINI_API_KEY  clave de Gemini para leer fotos (opcional; si falta usa OCR de Drive)
 *   CONTADOR_URL    URL /exec del contador del autor (opcional)
 */

var APP = {
  NOMBRE: 'Control de Kilometraje',
  HOJA: 'Control de Kilometraje y Mantenimiento',
  CARPETA: 'Control de Kilometraje - Fotos',
  MAX_SALTO: 1500,
  MAX_VEHICULOS: 1,   // versión gratis: un solo vehículo (moto o carro)
  VERSION: '1.0'
};

var COLS = {
  Vehiculos: ['ID', 'Tipo', 'Nombre', 'Placa', 'Km inicial', 'Creado'],
  Viajes: ['ID', 'Fecha', 'Vehículo', 'Km salida', 'Km llegada', 'Recorrido', 'Motivo', 'Foto', 'Estado', 'Lector'],
  Gasolina: ['ID', 'Fecha', 'Vehículo', 'Monto', 'Galones', 'Grifo', 'Origen', 'Clave', 'Estado', 'Foto'],
  Mantenimiento: ['ID', 'Vehículo', 'Nombre', 'Cada km', 'Último km', 'Última fecha'],
  Config: ['Clave', 'Valor']
};

/* ============ Página ============ */

function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('Control de Kilometraje y Mantenimiento')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover')
    .setFaviconUrl('https://controlkilometraje.pages.dev/icon-192.png');
  // sin ALLOWALL: otra página no puede meter la app dentro de un marco (evita engaños de clic)
}

/* ============ Hoja propia del usuario ============ */

function libro_() {
  var props = PropertiesService.getUserProperties();
  var id = props.getProperty('HOJA_ID');
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (e) { /* la borró: se crea otra */ }
  }
  var ss = SpreadsheetApp.create(APP.HOJA);
  Object.keys(COLS).forEach(function (n, i) {
    var h = i === 0 ? ss.getSheets()[0].setName(n) : ss.insertSheet(n);
    h.getRange(1, 1, 1, COLS[n].length).setValues([COLS[n]])
      .setFontWeight('bold').setBackground('#0B1220').setFontColor('#FFFFFF');
    h.setFrozenRows(1);
  });
  props.setProperty('HOJA_ID', ss.getId());
  return ss;
}

function hoja_(n) { return libro_().getSheetByName(n); }

function filas_(n) {
  var h = hoja_(n), u = h.getLastRow();
  if (u < 2) return [];
  return h.getRange(2, 1, u - 1, COLS[n].length).getValues();
}

function agregar_(n, fila) { hoja_(n).appendRow(fila); }

function buscarFila_(n, id) {
  var h = hoja_(n), u = h.getLastRow();
  if (u < 2) return -1;
  var ids = h.getRange(2, 1, u - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return -1;
}

function config_() {
  var c = {};
  filas_('Config').forEach(function (f) { c[f[0]] = f[1]; });
  return c;
}

function ponerConfig_(clave, valor) {
  var h = hoja_('Config'), fila = buscarFila_('Config', clave);
  if (fila > 0) h.getRange(fila, 2).setValue(valor); else h.appendRow([clave, valor]);
}

function uid_() { return Utilities.getUuid().slice(0, 8); }

function carpeta_() {
  var props = PropertiesService.getUserProperties();
  var id = props.getProperty('CARPETA_ID');
  if (id) { try { var x = Drive.Files.get(id); if (!x.labels || !x.labels.trashed) return id; } catch (e) {} }
  var f = Drive.Files.insert({ title: APP.CARPETA, mimeType: 'application/vnd.google-apps.folder' });
  props.setProperty('CARPETA_ID', f.id);
  return f.id;
}

/** Guarda una foto en la carpeta de la app. Solo usa archivos creados por la app (permiso drive.file). */
function guardarFoto_(base64, mime, nombre) {
  var blob = Utilities.newBlob(Utilities.base64Decode(base64), mime || 'image/jpeg', nombre);
  return Drive.Files.insert({ title: nombre, mimeType: mime || 'image/jpeg', parents: [{ id: carpeta_() }] }, blob).id;
}

/* ============ Lo que pide la app ============ */

/** Primera llamada: dice si ya está configurado y trae todo. */
function iniciar(zona) {
  var c = config_();
  if (!c.nombre) return { nuevo: true, correo: Session.getActiveUser().getEmail() };
  if (zona && !c.zona) ponerConfig_('zona', zona);
  contar_('uso');
  return datos();
}

/** Bienvenida: nombre, vehículo, moneda, unidad. */
function configurar(d) {
  var lock = LockService.getUserLock(); lock.waitLock(20000);
  try {
    ponerConfig_('nombre', String(d.nombre || '').trim() || 'Amigo');
    ponerConfig_('moneda', d.moneda || 'PEN');
    ponerConfig_('unidad', d.unidad || 'km');
    ponerConfig_('idioma', d.idioma || 'es');
    ponerConfig_('zona', d.zona || Session.getScriptTimeZone());
    ponerConfig_('avisosCorreo', d.avisosCorreo === false ? 'NO' : 'SI');
    var vid = filas_('Vehiculos').length ? String(filas_('Vehiculos')[0][0]) : crearVehiculo_(d);
    ponerConfig_('vehiculo', vid);
    activarRevisionCorreo_();
    contar_('nuevo', d.pais || '');
  } finally { lock.releaseLock(); }
  return datos();
}

function agregarVehiculo(d) {
  if (filas_('Vehiculos').length >= APP.MAX_VEHICULOS) throw new Error('Por ahora la app es para un solo vehículo.');
  var vid = crearVehiculo_(d);
  ponerConfig_('vehiculo', vid);
  return datos();
}

function crearVehiculo_(d) {
  var vid = uid_();
  var km = Math.max(0, Math.floor(Number(d.km) || 0));
  agregar_('Vehiculos', [vid, d.tipo || 'Moto', String(d.vehiculo || 'Mi vehículo').trim(), String(d.placa || '').trim().toUpperCase(), km, new Date()]);
  var moto = (d.tipo || 'Moto') === 'Moto';
  var base = [
    ['Cambio de aceite', Number(d.aceite) || (moto ? 2000 : 5000)],
    [moto ? 'Cadena (limpiar y lubricar)' : 'Filtro de aire', moto ? 500 : 15000],
    ['Llantas (revisar)', moto ? 5000 : 10000],
    ['Frenos (revisar)', moto ? 3000 : 10000]
  ];
  base.forEach(function (b) { agregar_('Mantenimiento', [uid_(), vid, b[0], b[1], km, new Date()]); });
  return vid;
}

/** Editar los datos del único vehículo (nombre, placa). */
function editarVehiculo(nombre, placa) {
  var c = config_(), fila = buscarFila_('Vehiculos', c.vehiculo);
  if (fila > 0) hoja_('Vehiculos').getRange(fila, 3, 1, 2).setValues([[String(nombre || '').trim() || 'Mi vehículo', String(placa || '').trim().toUpperCase()]]);
  return datos();
}

function cambiarConfig(clave, valor) {
  var permitidas = ['nombre', 'moneda', 'unidad', 'idioma', 'tema', 'avisosCorreo'];
  if (permitidas.indexOf(clave) < 0) throw new Error('No permitido');
  ponerConfig_(clave, valor);
  return datos();
}

/** Todo lo que muestra la app para el vehículo activo. */
function datos() {
  var c = config_();
  var vehs = filas_('Vehiculos').map(function (f) {
    return { id: String(f[0]), tipo: f[1], nombre: f[2], placa: f[3], kmInicial: Number(f[4]) || 0 };
  });
  var vid = String(c.vehiculo || (vehs[0] && vehs[0].id) || '');
  var veh = vehs.filter(function (v) { return v.id === vid; })[0] || vehs[0] || null;
  if (!veh) return { nuevo: true };

  var viajes = filas_('Viajes').filter(function (f) { return String(f[2]) === veh.id; }).map(function (f) {
    return { id: String(f[0]), fecha: ms_(f[1]), salida: num_(f[3]), llegada: num_(f[4]), recorrido: num_(f[5]), motivo: f[6], foto: f[7], estado: f[8], lector: f[9] };
  });
  var gas = filas_('Gasolina').filter(function (f) { return String(f[2]) === veh.id || !f[2]; }).map(function (f) {
    return { id: String(f[0]), fecha: ms_(f[1]), monto: num_(f[3]), galones: num_(f[4]), grifo: f[5], origen: f[6], estado: f[8], foto: f[9] };
  });
  var kmActual = ultimoKm_(veh, viajes);
  var mant = filas_('Mantenimiento').filter(function (f) { return String(f[1]) === veh.id; }).map(function (f) {
    var cada = num_(f[3]), ult = num_(f[4]);
    return { id: String(f[0]), nombre: f[2], cada: cada, ultimo: ult, fecha: ms_(f[5]), faltan: ult + cada - kmActual };
  });
  return {
    nuevo: false, version: APP.VERSION,
    config: { nombre: c.nombre, moneda: c.moneda || 'PEN', unidad: c.unidad || 'km', idioma: c.idioma || 'es', tema: c.tema || 'auto', avisosCorreo: c.avisosCorreo !== 'NO' },
    vehiculos: vehs, vehiculo: veh, kmActual: kmActual,
    viajes: viajes.slice(-300), gasolina: gas.slice(-300), mantenimiento: mant,
    hoja: libro_().getUrl()
  };
}

function ultimoKm_(veh, viajes) {
  var km = veh.kmInicial || 0;
  (viajes || []).forEach(function (v) { if (v.llegada && v.llegada > km) km = v.llegada; });
  return km;
}

function num_(v) { var n = Number(v); return isFinite(n) ? n : 0; }
function ms_(v) { return v instanceof Date ? v.getTime() : (v ? new Date(v).getTime() : 0); }

/* ============ Viajes con foto (se lee en el servidor) ============ */

/**
 * Guarda la foto, la lee con los lectores en cadena y anota el viaje.
 * Todo en una sola llamada: aunque la persona cierre la app, el servidor termina.
 */
function registrarConFoto(base64, mime, motivo, tempId) {
  var c = config_(), vid = String(c.vehiculo);
  var veh = datosVehiculo_(vid);
  var viajes = filas_('Viajes').filter(function (f) { return String(f[2]) === vid; }).map(function (f) { return { llegada: num_(f[4]) }; });
  var ultimo = ultimoKm_(veh, viajes);

  var foto = '';
  try {
    var nombre = 'tablero_' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd_HHmmss') + '.jpg';
    foto = guardarFoto_(base64, mime, nombre);
  } catch (e) { foto = ''; }

  var r = leerOdometro_(base64, mime, ultimo, (viajes.length === 0 && !veh.kmInicial) ? null : ultimo);
  var id = tempId || uid_();
  var estado = r.km !== null ? 'OK' : 'FALTA_KM';
  var rec = r.km !== null ? Math.max(0, r.km - ultimo) : '';
  agregar_('Viajes', [id, new Date(), vid, ultimo, r.km !== null ? r.km : '', rec, motivo || '', foto, estado, r.lector || '']);
  return { id: id, km: r.km, recorrido: rec, estado: estado, lector: r.lector, aviso: r.aviso, datos: datos() };
}

/** Anotar o corregir el km a mano. */
function guardarKmManual(id, km, motivo) {
  var c = config_(), vid = String(c.vehiculo);
  km = Math.floor(Number(km));
  if (!isFinite(km) || km < 0) throw new Error('Kilometraje no válido');
  var h = hoja_('Viajes');
  var fila = id ? buscarFila_('Viajes', id) : -1;
  if (fila > 0) {
    var salida = num_(h.getRange(fila, 4).getValue());
    h.getRange(fila, 5, 1, 2).setValues([[km, Math.max(0, km - salida)]]);
    h.getRange(fila, 9, 1, 2).setValues([['OK', 'manual']]);
    if (motivo) h.getRange(fila, 7).setValue(motivo);
  } else {
    var veh = datosVehiculo_(vid);
    var viajes = filas_('Viajes').filter(function (f) { return String(f[2]) === vid; }).map(function (f) { return { llegada: num_(f[4]) }; });
    var ult = ultimoKm_(veh, viajes);
    agregar_('Viajes', [uid_(), new Date(), vid, ult, km, Math.max(0, km - ult), motivo || '', '', 'OK', 'manual']);
  }
  return datos();
}

function borrarViaje(id) {
  var fila = buscarFila_('Viajes', id);
  if (fila > 0) hoja_('Viajes').deleteRow(fila);
  return datos();
}

function datosVehiculo_(vid) {
  var f = filas_('Vehiculos').filter(function (x) { return String(x[0]) === String(vid); })[0];
  return f ? { id: String(f[0]), kmInicial: num_(f[4]) } : { id: vid, kmInicial: 0 };
}

/* ============ Lectores en cadena ============ */

/**
 * 1) Gemini (varios modelos, el primero que responda)  2) OCR de Google Drive.
 * Cada resultado se revisa: debe ser mayor que el último km y no saltar de más.
 * Si un lector lee algo raro, se prueba el siguiente.
 */
function leerOdometro_(base64, mime, ultimo, ultimoParaValidar) {
  var intentos = [], aviso = '';
  // Lector 1: Gemini
  try {
    var t1 = geminiTexto_(base64, mime,
      'Foto del tablero de un vehículo (moto o carro). Lee SOLO el odómetro TOTAL (ODO). ' +
      'No leas TRIP, velocidad, hora, voltaje, temperatura ni gasolina. Ignora decimales. ' +
      'Responde solo JSON: {"km": 12345}. Si no se ve claro: {"km": null}.');
    if (t1 !== null) {
      var n = kmDeJson_(t1);
      var e1 = elegirKm_(n !== null ? [n] : numerosCandidatos_(t1), ultimoParaValidar, APP.MAX_SALTO);
      if (e1 && e1.km !== null) return { km: e1.km, lector: 'gemini' };
      intentos.push('gemini');
    }
  } catch (e) { aviso = String(e.message || e); }
  // Lector 2: OCR de Google Drive (gratis, en la cuenta del usuario)
  try {
    var t2 = ocrDrive_(base64, mime);
    var e2 = elegirKm_(numerosCandidatos_(t2), ultimoParaValidar, APP.MAX_SALTO);
    if (e2 && e2.km !== null) return { km: e2.km, lector: 'drive' };
    intentos.push('drive');
  } catch (e) { aviso = aviso || String(e.message || e); }
  return { km: null, lector: intentos.join('+'), aviso: aviso || 'No se pudo leer el número' };
}

function kmDeJson_(t) {
  try {
    var o = JSON.parse(String(t).replace(/```json|```/g, '').trim());
    if (o && o.km !== null && o.km !== undefined) {
      var l = String(o.km).replace(/[^\d.]/g, '');
      var n = Math.floor(Number(l));
      return isFinite(n) && l !== '' ? n : null;
    }
  } catch (e) {}
  return null;
}

function claveGemini_() { return PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY'); }

/** Pregunta a Gemini; prueba varios modelos hasta que uno responda. */
function geminiTexto_(base64, mime, instruccion) {
  var clave = claveGemini_();
  if (!clave) return null;
  var cuerpo = {
    contents: [{ parts: [{ text: instruccion }, { inline_data: { mime_type: mime || 'image/jpeg', data: base64 } }] }],
    generationConfig: { temperature: 0, maxOutputTokens: 80, thinkingConfig: { thinkingBudget: 0 } }
  };
  var cache = CacheService.getScriptCache();
  var guardado = cache.get('MODELO_OK');
  var lista = modelosGemini_(clave);
  if (guardado) lista = [guardado].concat(lista.filter(function (m) { return m !== guardado; }));
  for (var i = 0; i < lista.length && i < 5; i++) {
    var r = llamarGemini_(clave, lista[i], cuerpo);
    if (r.getResponseCode() === 200) {
      cache.put('MODELO_OK', lista[i], 21600);
      var j = JSON.parse(r.getContentText());
      var partes = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
      return partes.map(function (p) { return p.text || ''; }).join('');
    }
  }
  throw new Error('Ningún modelo de IA respondió');
}

function llamarGemini_(clave, modelo, cuerpo) {
  var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + modelo + ':generateContent';
  var op = { method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': clave }, muteHttpExceptions: true };
  op.payload = JSON.stringify(cuerpo);
  var r = UrlFetchApp.fetch(url, op);
  if (r.getResponseCode() === 400 && cuerpo.generationConfig.thinkingConfig) {
    var copia = JSON.parse(JSON.stringify(cuerpo)); delete copia.generationConfig.thinkingConfig;
    op.payload = JSON.stringify(copia); r = UrlFetchApp.fetch(url, op);
  }
  return r;
}

/** Lista de modelos que leen fotos, primero los "flash" (rápidos y con más cuota gratis). */
function modelosGemini_(clave) {
  var cache = CacheService.getScriptCache();
  var c = cache.get('MODELOS');
  if (c) return JSON.parse(c);
  var lista = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];
  try {
    var r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',
      { headers: { 'x-goog-api-key': clave }, muteHttpExceptions: true });
    if (r.getResponseCode() === 200) {
      var fuera = /embedding|aqa|imagen|veo|tts|audio|image|learnlm|gemma|lyria|banana|robotics|computer-use|transcribe|live|native/i;
      var todos = (JSON.parse(r.getContentText()).models || [])
        .filter(function (m) { return (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0; })
        .map(function (m) { return String(m.name).replace(/^models\//, ''); })
        .filter(function (n) { return /gemini/i.test(n) && !fuera.test(n); });
      var tipo = function (n) { return /flash/i.test(n) && !/lite/i.test(n) ? 0 : /lite/i.test(n) ? 1 : /pro/i.test(n) ? 2 : 3; };
      var prev = function (n) { return /preview|exp/i.test(n) ? 1 : 0; };
      todos.sort(function (a, b) { return tipo(a) - tipo(b) || prev(a) - prev(b) || a.localeCompare(b); });
      if (todos.length) lista = todos.slice(0, 6);
    }
  } catch (e) {}
  cache.put('MODELOS', JSON.stringify(lista), 21600);
  return lista;
}

/** OCR gratis de Google Drive: sube la foto como Documento de Google y lee su texto. */
function ocrDrive_(base64, mime) {
  var blob = Utilities.newBlob(Utilities.base64Decode(base64), mime || 'image/jpeg', 'ocr.jpg');
  var doc = Drive.Files.insert({ title: 'ocr_temporal', mimeType: mime || 'image/jpeg' }, blob, { ocr: true, ocrLanguage: 'es' });
  try {
    var r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v2/files/' + encodeURIComponent(doc.id) + '/export?mimeType=text%2Fplain',
      { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    return r.getResponseCode() === 200 ? r.getContentText() : '';
  } finally {
    try { Drive.Files.remove(doc.id); } catch (e) {}
  }
}

/* ============ Gasolina ============ */

function guardarGasolina(d) {
  var c = config_();
  var monto = Number(d.monto), gal = d.galones === '' || d.galones === null || d.galones === undefined ? '' : Number(d.galones);
  if (!(monto > 0)) throw new Error('Escribe el monto');
  agregar_('Gasolina', [uid_(), d.fecha ? new Date(d.fecha) : new Date(), String(c.vehiculo), monto, gal, String(d.grifo || '').trim(), d.origen || 'MANUAL', '', 'CONFIRMADO', d.foto || '']);
  return datos();
}

/** Foto de la boleta o del surtidor: guarda la foto y saca monto y galones. */
function gasolinaConFoto(base64, mime) {
  var c = config_(), foto = '';
  try { foto = guardarFoto_(base64, mime, 'gasolina_' + Date.now() + '.jpg'); } catch (e) {}
  var r = null, lector = '';
  try {
    var t = geminiTexto_(base64, mime, 'Foto de una boleta o de la pantalla de un surtidor de gasolina. ' +
      'Responde solo JSON: {"monto": 30.00, "galones": 2.15, "grifo": "PRIMAX"}. Usa null en lo que no se vea.');
    if (t) {
      var o = JSON.parse(String(t).replace(/```json|```/g, '').trim());
      if (o && (o.monto || o.galones)) { r = { monto: Number(o.monto) || null, galones: Number(o.galones) || null, grifo: o.grifo || '' }; lector = 'gemini'; }
    }
  } catch (e) {}
  if (!r) {
    try { var t2 = ocrDrive_(base64, mime); var b = leerBoletaTexto_(t2); if (b) { r = b; lector = 'drive'; } } catch (e) {}
  }
  if (r && r.monto) {
    agregar_('Gasolina', [uid_(), new Date(), String(c.vehiculo), r.monto, r.galones || '', r.grifo || '', 'FOTO', '', 'CONFIRMADO', foto]);
    return { ok: true, monto: r.monto, galones: r.galones, lector: lector, datos: datos() };
  }
  return { ok: false, foto: foto, datos: datos() };
}

function confirmarGasolina(id, si) {
  var fila = buscarFila_('Gasolina', id);
  if (fila > 0) hoja_('Gasolina').getRange(fila, 9).setValue(si ? 'CONFIRMADO' : 'DESCARTADO');
  return datos();
}

/* ============ Gasolina desde Gmail (en segundo plano) ============ */

function activarRevisionCorreo_() {
  var ya = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'revisarCorreo'; });
  if (!ya) ScriptApp.newTrigger('revisarCorreo').timeBased().everyHours(1).create();
}

/** Corre solo cada hora en la cuenta del usuario. Lo nuevo queda "por confirmar". */
function revisarCorreo() {
  var c = config_();
  if (!c.nombre) return 0;
  var ya = {};
  filas_('Gasolina').forEach(function (f) { if (f[7]) ya[String(f[7])] = true; });
  var consulta = '("consumo" OR "compra" OR "cargo" OR "pago con tu tarjeta") (S/ OR PEN OR USD OR $) newer_than:3d';
  var lista = Gmail.Users.Messages.list('me', { q: consulta, maxResults: 40 });
  var nuevos = [];
  (lista.messages || []).forEach(function (ref) {
    if (ya[ref.id]) return;
    var msg = Gmail.Users.Messages.get('me', ref.id, { format: 'full' });
    var cuerpo = textoGmail_(msg.payload);
    var d = leerAvisoBCP_(cuerpo) || leerAvisoGeneral_(cuerpo);
    if (!d || !esGrifo_(d.empresa)) return;
    var clave = d.operacion ? 'op' + d.operacion : ref.id;
    if (ya[clave]) return;
    ya[clave] = true; ya[ref.id] = true;
    agregar_('Gasolina', [uid_(), new Date(Number(msg.internalDate)), String(c.vehiculo), d.monto, '', d.empresa, 'GMAIL', clave, 'POR_CONFIRMAR', '']);
    nuevos.push(d);
  });
  if (nuevos.length && c.avisosCorreo !== 'NO') avisarUsuario_(nuevos, c);
  return nuevos.length;
}

function revisarCorreoAhora() { revisarCorreo(); return datos(); }

function avisarUsuario_(nuevos, c) {
  try {
    var lineas = nuevos.map(function (d) { return '• ' + d.monto.toFixed(2) + ' en ' + d.empresa; }).join('\n');
    MailApp.sendEmail({
      to: Session.getEffectiveUser().getEmail(),
      subject: '⛽ ¿Es correcto este consumo de gasolina?',
      body: 'Hola ' + (c.nombre || '') + ', encontré esto en tu correo:\n\n' + lineas +
        '\n\nAbre Control de Kilometraje y toca "Sí" o "No" para confirmarlo.'
    });
  } catch (e) {}
}

/** Junta el texto de un correo (texto plano o HTML) que da la API de Gmail. */
function textoGmail_(parte) {
  if (!parte) return '';
  var t = '';
  if (parte.body && parte.body.data) {
    var crudo = Utilities.newBlob(Utilities.base64DecodeWebSafe(parte.body.data)).getDataAsString('UTF-8');
    if (/html/i.test(parte.mimeType || '')) crudo = crudo.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&');
    t += ' ' + crudo;
  }
  (parte.parts || []).forEach(function (p) { t += ' ' + textoGmail_(p); });
  return t;
}

/* ============ Mantenimiento ============ */

function marcarMantenimiento(id, km) {
  var fila = buscarFila_('Mantenimiento', id);
  if (fila > 0) hoja_('Mantenimiento').getRange(fila, 5, 1, 2).setValues([[Math.floor(Number(km)) || 0, new Date()]]);
  return datos();
}

function agregarMantenimiento(nombre, cada, ultimo) {
  var c = config_();
  agregar_('Mantenimiento', [uid_(), String(c.vehiculo), String(nombre).trim(), Math.floor(Number(cada)) || 1000, Math.floor(Number(ultimo)) || 0, new Date()]);
  return datos();
}

function borrarMantenimiento(id) {
  var fila = buscarFila_('Mantenimiento', id);
  if (fila > 0) hoja_('Mantenimiento').deleteRow(fila);
  return datos();
}

/* ============ Contador anónimo para el autor ============ */

function contar_(evento, pais) {
  var url = PropertiesService.getScriptProperties().getProperty('CONTADOR_URL');
  if (!url) return;
  var props = PropertiesService.getUserProperties();
  var hoy = Utilities.formatDate(new Date(), 'UTC', 'yyyy-MM-dd');
  if (evento === 'uso' && props.getProperty('ULTIMO_USO') === hoy) return;
  var anon = props.getProperty('ANON_ID');
  if (!anon) { anon = Utilities.getUuid(); props.setProperty('ANON_ID', anon); }
  try {
    UrlFetchApp.fetch(url + '?e=' + encodeURIComponent(evento) + '&u=' + encodeURIComponent(anon) + '&p=' + encodeURIComponent(pais || ''), { muteHttpExceptions: true });
    if (evento === 'uso') props.setProperty('ULTIMO_USO', hoy);
  } catch (e) {}
}


/**
 * Control de Kilometraje y Mantenimiento — lectura de textos
 * diseñado y desarrollado por Pedro Bañez Paucar (PB) - 2026
 *
 * Funciones puras (sin Google): eligen el kilometraje correcto de lo que
 * lee la IA o el OCR, y sacan el consumo de los avisos del banco y de las
 * boletas del grifo. Se prueban fuera de Google antes de publicar.
 */

var GRIFOS_RE = /GRIFO|PRIMAX|REPSOL|PETROPERU|PETRO PERU|PECSA|COESTI|GAZEL|TERPEL|ESTACION DE SERV|EST\.? ?SERV|E\.?S\.? |COMBUSTIBLE|GASOLINER|PETROL|ENERGIGAS|LLAMAGAS|PURANGAS|GNV|GLP/i;

var NO_GRIFO_RE = /PEDIDOSYA|RAPPI|PLIN|YAPE|TEMU|ALIEXPRESS|AMAZON|SHEIN|TAMBO|OXXO|PLAZA ?VEA|TOTTUS|METRO|WONG|VIVANDA|MAKRO|INKAFARMA|MIFARMA|BOTICA|FARMACIA|NETFLIX|SPOTIFY|GOOGLE|APPLE|STEAM|MICROSOFT|OPENAI|UBER|DIDI|INDRIVE|CABIFY|CINEPLANET|CINEMARK|KFC|BEMBOS|CHIFA|PIZZA|BURGER|MC ?DONALD|STARBUCKS|RESTAURANT|CEVICH|BODEGA|SODIMAC|PROMART|SAGA|RIPLEY|OECHSLE|FALABELLA|CLARO|MOVISTAR|ENTEL|BITEL|PAYPAL|MERCADO ?PAGO|CANVA|HOTEL/i;

/* ---------- Kilometraje ---------- */

/** Saca todos los números que pueden ser un odómetro (3 a 7 cifras). */
function numerosCandidatos_(texto) {
  var t = String(texto || '');
  // fuera horas (12:45), decimales de velocidad o voltaje (12.6V), porcentajes
  t = t.replace(/\b\d{1,2}:\d{2}\b/g, ' ')
       .replace(/\b\d{1,3}[.,]\d\s*(V|v|°|ºC|C)\b/g, ' ')
       .replace(/\b\d{1,3}\s*%/g, ' ');
  var salida = [];
  var re = /\d[\d .,]{1,10}\d|\d{3,7}/g, m;
  while ((m = re.exec(t)) !== null) {
    var limpio = m[0].replace(/[ .,]/g, '');
    // si el punto o coma separa un decimal final (12345.6), quítalo
    var dec = m[0].match(/^(\d{3,7})[.,](\d)$/);
    if (dec) limpio = dec[1];
    if (/^\d{3,7}$/.test(limpio)) salida.push(Number(limpio));
  }
  return salida;
}

/**
 * Elige el kilometraje más creíble.
 * - ultimo: el último km guardado (o null si es la primera vez)
 * - maxSalto: cuánto puede subir de una foto a otra como máximo
 * Devuelve { km, seguro } o null.
 */
function elegirKm_(candidatos, ultimo, maxSalto) {
  var lista = (candidatos || []).filter(function (n) { return isFinite(n) && n >= 0; });
  if (!lista.length) return null;
  var tope = maxSalto || 1500;
  if (ultimo === null || ultimo === undefined || ultimo === '') {
    // sin historia: el número más grande suele ser el odómetro total
    var mayor = Math.max.apply(null, lista);
    return { km: mayor, seguro: lista.length === 1 };
  }
  var u = Number(ultimo);
  var validos = lista.filter(function (n) { return n >= u && n <= u + tope; });
  if (validos.length) {
    validos.sort(function (a, b) { return a - b; });
    // el más cercano por encima del último
    return { km: validos[0], seguro: true };
  }
  return { km: null, seguro: false, descartados: lista };
}

/* ---------- Avisos del banco ---------- */

/** Aviso de consumo del BCP (el mismo que ya funciona en tu app). */
function leerAvisoBCP_(texto) {
  var liso = String(texto || '').replace(/\*/g, ' ').replace(/\s+/g, ' ').trim();
  if (!liso) return null;
  var monto = null, empresa = null;
  var m = liso.match(/consumo de S\/\s*([\d.,]+).{0,80}?\sen\s+(.{2,60}?)\s*(?:\.\s|Por tu seguridad)/i);
  if (m) { monto = m[1]; empresa = m[2]; }
  if (!monto) monto = (liso.match(/Total del consumo\s*S\/\s*([\d.,]+)/i) || [])[1] || null;
  if (!empresa) empresa = (liso.match(/Empresa\s+(.{2,60}?)\s+N[úu]mero de operaci/i) || [])[1] || null;
  var oper = (liso.match(/N[úu]mero de operaci[óo]n\s*:?\s*(\d+)/i) || [])[1] || '';
  if (!monto || !empresa) return null;
  var valor = Number(String(monto).replace(/,/g, ''));
  if (!isFinite(valor) || valor <= 0) return null;
  return { empresa: empresa.replace(/\s+/g, ' ').trim().replace(/[.,;]+$/, ''), monto: valor, operacion: oper };
}

/** Avisos de otros bancos (Interbank, BBVA, Scotiabank...): busca monto y comercio. */
function leerAvisoGeneral_(texto) {
  var liso = String(texto || '').replace(/\*/g, ' ').replace(/\s+/g, ' ').trim();
  if (!liso) return null;
  var monto = (liso.match(/(?:S\/|PEN|S\/\.)\s*([\d]{1,4}(?:[.,]\d{3})*(?:[.,]\d{2}))/i) || [])[1];
  if (!monto) return null;
  var empresa = (liso.match(/(?:comercio|establecimiento|empresa|lugar)\s*:?\s+([A-Z0-9][A-Z0-9 .*&\-]{2,40}?)(?=\s+el\s|\s+con\s|\s+por\s|[.,;]|\s*$)/i) || [])[1] ||
                (liso.match(/\sen\s+([A-Z0-9][A-Z0-9 .*&\-]{2,40}?)(?:\s+el\s|\s+con\s|[.,])/i) || [])[1];
  if (!empresa) return null;
  var oper = (liso.match(/(?:operaci[óo]n|referencia|n[úu]mero)\s*:?\s*(\d{4,})/i) || [])[1] || '';
  var v = monto.replace(/[.,](\d{2})$/, 'D$1').replace(/[.,]/g, '').replace('D', '.');
  var valor = Number(v);
  if (!isFinite(valor) || valor <= 0) return null;
  return { empresa: empresa.trim(), monto: valor, operacion: oper };
}

/** ¿El consumo es de un grifo? */
function esGrifo_(empresa, propios) {
  var e = String(empresa || '').toUpperCase();
  if (NO_GRIFO_RE.test(e)) return false;
  if (GRIFOS_RE.test(e)) return true;
  var pelado = e.replace(/[^A-Z0-9]/g, '');
  for (var i = 0; i < (propios || []).length; i++) {
    var c = String(propios[i]).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (c.length >= 3 && pelado.indexOf(c) >= 0) return true;
  }
  return false;
}

/* ---------- Boleta o pantalla del grifo ---------- */

/** Saca monto (S/) y galones del texto de una boleta o del surtidor. */
function leerBoletaTexto_(texto) {
  var t = String(texto || '').replace(/\s+/g, ' ');
  var monto = null, galones = null;
  var mt = t.match(/(?:TOTAL|IMPORTE|SOLES|S\/)\s*(?:A PAGAR)?\s*:?\s*S?\/?\s*(\d{1,4}[.,]\d{2})/i);
  if (mt) monto = Number(mt[1].replace(',', '.'));
  var mg = t.match(/(?:GALONES|VOLUMEN|GLNS?|GAL)\s*:?\s*(\d{1,3}[.,]\d{1,3})/i) ||
           t.match(/(\d{1,3}[.,]\d{1,3})\s*(?:GALONES|GLNS?|GLS|GAL)\b/i);
  if (mg) galones = Number(mg[1].replace(',', '.'));
  if (monto === null) {
    var nums = (t.match(/\d{1,4}[.,]\d{2}\b/g) || []).map(function (x) { return Number(x.replace(',', '.')); })
      .filter(function (x) { return x >= 3 && x <= 2000; });
    if (nums.length) monto = Math.max.apply(null, nums);
  }
  if (monto === null && galones === null) return null;
  return { monto: monto, galones: galones };
}
