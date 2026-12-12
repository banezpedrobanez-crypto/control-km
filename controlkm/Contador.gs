/**
 * Contador de usuarios de Control de Kilometraje (solo para el autor)
 * diseñado y desarrollado por Pedro Bañez Paucar (PB) - 2026
 *
 * Seguro por diseño: no usa hojas, Drive ni Gmail de lectura.
 * Solo guarda un número al azar por usuario (sin nombre ni correo) dentro
 * del propio script, y cada 15 días te manda un resumen a tu correo.
 * Permisos: enviar correo, tareas automáticas y ver tu correo (para saber a quién mandarlo).
 */

var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var ZONA_RE = /^[A-Za-z_]+(\/[A-Za-z_\-]+){0,2}$/;

function doGet(e) {
  var p = (e && e.parameter) || {};
  var ev = String(p.e || ''), u = String(p.u || ''), zona = String(p.p || '');
  // solo acepta datos con la forma exacta que manda la app; lo demás se ignora
  if ((ev === 'nuevo' || ev === 'uso') && UUID_RE.test(u)) {
    if (!ZONA_RE.test(zona)) zona = '';
    var lock = LockService.getScriptLock();
    if (lock.tryLock(5000)) {
      try {
        var props = PropertiesService.getScriptProperties();
        var hoy = Utilities.formatDate(new Date(), 'UTC', 'yyyy-MM-dd');
        var k = 'u:' + u.toLowerCase(), v = props.getProperty(k);
        var d = v ? v.split('|') : [hoy, hoy, zona];
        d[1] = hoy; if (zona && !d[2]) d[2] = zona;
        props.setProperty(k, d.join('|'));
      } finally { lock.releaseLock(); }
    }
  }
  return ContentService.createTextOutput('ok');
}

/** Ejecutar una vez: programa el resumen cada 15 días y manda el primero. */
function INSTALAR() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'reporte') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('reporte').timeBased().everyDays(15).atHour(9).create();
  reporte();
}

function reporte() {
  var todo = PropertiesService.getScriptProperties().getProperties();
  var hoy = new Date();
  var dias = function (s) { return (hoy - new Date(s + 'T00:00:00Z')) / 86400000; };
  var total = 0, nuevos = 0, act15 = 0, act30 = 0, zonas = {};
  Object.keys(todo).forEach(function (k) {
    if (k.indexOf('u:') !== 0) return;
    var d = String(todo[k]).split('|');
    total++;
    if (dias(d[0]) <= 15) nuevos++;
    if (dias(d[1]) <= 15) act15++;
    if (dias(d[1]) <= 30) act30++;
    if (d[2]) zonas[d[2]] = (zonas[d[2]] || 0) + 1;
  });
  var top = Object.keys(zonas).sort(function (a, b) { return zonas[b] - zonas[a]; }).slice(0, 5)
    .map(function (z) { return '   • ' + z + ': ' + zonas[z]; }).join('\n') || '   (todavía nada)';
  MailApp.sendEmail({
    to: Session.getEffectiveUser().getEmail(),
    subject: '📊 Control de Kilometraje: ' + nuevos + ' usuarios nuevos en 15 días',
    body: 'Resumen de los últimos 15 días\n\n' +
      '• Usuarios nuevos: ' + nuevos + '\n' +
      '• Usaron la app (15 días): ' + act15 + '\n' +
      '• Usaron la app (30 días): ' + act30 + '\n' +
      '• Usuarios en total: ' + total + '\n\n' +
      'De dónde son (zona horaria):\n' + top + '\n\n' +
      'Las visitas a la página las ves en Cloudflare › Web Analytics.'
  });
}
