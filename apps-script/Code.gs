/**
 * REGISTRO DE INCIDENCIAS · ESCUELA 26-27
 * Backend (Google Apps Script) de la app móvil de incidencias.
 *
 * Trabaja directamente sobre la hoja de cálculo de Google donde está el
 * registro mes a mes. Hojas que usa:
 *   - "Octubre", "Noviembre", ... "Junio"  -> una fila por responsable+monitor (las mismas de siempre)
 *   - "Responsables"                      -> datos propios de cada responsable por mes
 *   - "_Accesos"    (se crea)  -> código de acceso de cada responsable y qué grupos ve
 *   - "_Monitores"  (se crea)  -> lista maestra de monitores por grupo y sus días fijos (L M X J V)
 *   - "_Festivos"   (se crea)  -> días sin actividad (no se premarcan en el calendario)
 *   - "_Ajustes"    (se crea)  -> temporada y meses cerrados
 *   - "_Dias"       (se crea)  -> qué días concretos marcó cada responsable (para poder reabrir)
 *   - "_Registro"   (se crea)  -> historial de quién guardó qué y cuándo
 *
 * Primer uso: ejecutar la función configurarInicial() desde el editor.
 */

/* ================================================================
 * URL DE LA EXCEL DEL REGISTRO
 * - Si has abierto este código desde la Excel (Extensiones → Apps Script),
 *   déjalo vacío: ''.
 * - Si el código está en un proyecto aparte, pega aquí la dirección de la
 *   Excel, por ejemplo:
 *   'https://docs.google.com/spreadsheets/d/XXXXXXXX/edit'
 * ================================================================ */
var URL_HOJA_REGISTRO = '';   // basta pegarla UNA vez: queda guardada aunque luego actualices el código

var VERSION_SERVIDOR = '2026-12-21.1';

var MESES = ['Octubre', 'Noviembre', 'Diciembre', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio'];
var MES_NUM = { Octubre: 10, Noviembre: 11, Diciembre: 12, Enero: 1, Febrero: 2, Marzo: 3, Abril: 4, Mayo: 5, Junio: 6 };
var DIAS = ['L', 'M', 'X', 'J', 'V'];

var H_ACCESOS = ['Código', 'Persona', 'Grupos (separados por ; o * = todos)', 'Nombre en hoja Responsables', 'Admin', 'Teléfono (WhatsApp)'];
var H_MONITORES = ['Grupo', 'Nombre', 'Primer Apellido', 'Segundo Apellido', 'L', 'M', 'X', 'J', 'V', 'Activo'];
var H_FESTIVOS = ['Fecha', 'Descripción'];
var H_AJUSTES = ['Clave', 'Valor', 'Nota'];
var H_DIAS = ['Mes', 'Grupo', 'Monitor', 'Días', 'Actualizado', 'Por'];
var H_REGISTRO = ['Fecha', 'Persona', 'Acción', 'Detalle'];

var CABECERA_MES = ['Responsable', 'Nombre', 'Primer Apellido', 'Segundo Apellido',
  'LUNES\n(nº viajes)', 'MARTES\n(nº viajes)', 'MIÉRCOLES\n(nº viajes)', 'JUEVES\n(nº viajes)', 'VIERNES\n(nº viajes)',
  'Nº PARTIDOS\nLIGA ', 'AUSENCIAS\n(Nº)', 'SUSTITUCIONES \n(Nº)',
  'KILÓMETROS ESPECIALES\nQUE LLEVES COCHE \n(formacion, liga, partidos, etc.)', 'PEAJES', 'OBSERVACIONES\nSUSTITUCIONES'];

// ---------------------------------------------------------------- utilidades

var _registro = null;
/** Hoja compartida del registro (meses + Responsables). */
function urlRegistro_() {
  var props = null;
  try { props = PropertiesService.getScriptProperties(); } catch (e) { }
  if (URL_HOJA_REGISTRO) {                       // si se pega, se guarda para siempre
    try { if (props && props.getProperty('URL_HOJA_REGISTRO') !== URL_HOJA_REGISTRO) props.setProperty('URL_HOJA_REGISTRO', URL_HOJA_REGISTRO); } catch (e) { }
    return URL_HOJA_REGISTRO;
  }
  try { return props ? props.getProperty('URL_HOJA_REGISTRO') || '' : ''; } catch (e) { return ''; }
}
function ss_() {
  if (!_registro) { var url = urlRegistro_(); _registro = url ? SpreadsheetApp.openByUrl(url) : SpreadsheetApp.getActiveSpreadsheet(); }
  if (!_registro) throw new Error('Este proyecto de Apps Script no está dentro de la Excel. Ábrelo desde la Excel (Extensiones → Apps Script) o pega la dirección de la Excel en URL_HOJA_REGISTRO, arriba del todo.');
  return _registro;
}
/** Hoja donde están _Accesos, _Monitores... (la propia Excel, salvo que el script viva en otra hoja). */
var _configuracion = null;
function cfg_() {
  if (!_configuracion) {
    var id = PropertiesService.getScriptProperties().getProperty('ID_CONFIGURACION_PRIVADA');
    _configuracion = id ? SpreadsheetApp.openById(id) : (SpreadsheetApp.getActiveSpreadsheet() || ss_());
  }
  return _configuracion;
}
// Ejecutar SOLO desde el editor de la hoja de configuración privada si el diagnóstico
// detecta que la web utiliza la hoja compartida. Nunca se copian ni borran pestañas.
function fijarConfiguracionPrivada() {
  var activa = SpreadsheetApp.getActiveSpreadsheet();
  if (!activa || activa.getId() === ss_().getId()) throw new Error('Abre el editor desde la hoja privada de configuración, no desde el registro compartido.');
  ['_Accesos','_Monitores','_Ajustes','_Dias'].forEach(function(n){
    if (!activa.getSheetByName(n)) throw new Error('Falta '+n+' en la configuración privada. No se ha cambiado nada.');
  });
  var props = PropertiesService.getScriptProperties(), anterior = props.getProperty('ID_CONFIGURACION_PRIVADA');
  if (anterior && anterior !== activa.getId()) throw new Error('Ya hay otra configuración fijada. No se modifica automáticamente.');
  // No cambiar de origen si se perdería la visibilidad de confirmaciones anteriores.
  var origen = ss_().getSheetByName('_Dias'), destino = activa.getSheetByName('_Dias'), existentes = {};
  filas_(destino).forEach(function(r){existentes[idDias_(r[0],r[1],r[2])] = r;});
  var faltan = filas_(origen).filter(function(r){
    if(!r[0] || !r[2]) return false;
    var d = existentes[idDias_(r[0],r[1],r[2])];
    return !d || JSON.stringify(leerDias_(d[3]))!==JSON.stringify(leerDias_(r[3])) ||
      !Number.isFinite(Date.parse(d[4])) || Date.parse(d[4]) < Date.parse(r[4]);
  }).length;
  if(faltan) throw new Error('Hay '+faltan+' confirmaciones en el registro compartido que no coinciden con la configuración privada. No se ha cambiado nada; compara y respalda ambos archivos primero.');
  props.setProperty('ID_CONFIGURACION_PRIVADA',activa.getId());
  _configuracion = activa;
  limpiarCache_(); MESES.forEach(invalidarMes_);
  return 'Configuración privada fijada. No se han movido ni borrado datos.';
}

function norm_(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toUpperCase().replace(/\s+/g, ' ').trim();
}

function claveMonitor_(nombre, ap1, ap2) { return norm_(nombre) + '|' + norm_(ap1) + '|' + norm_(ap2); }

function num_(v) {
  if (v === '' || v == null) return null;
  if (typeof v === 'number') return v;
  var n = parseFloat(String(v).replace(',', '.'));
  return isNaN(n) ? null : n;
}

function esVerdadero_(v) {
  if (v === true) return true;
  var s = norm_(v);
  return s === 'TRUE' || s === 'VERDADERO' || s === 'SI' || s === 'X' || s === '1';
}

function hoja_(nombre, cabecera) {
  var sh = cfg_().getSheetByName(nombre);
  if (!sh && cabecera) {
    sh = cfg_().insertSheet(nombre);
    sh.getRange(1, 1, 1, cabecera.length).setValues([cabecera]).setFontWeight('bold').setBackground('#1f2a44').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}

function filas_(sh) {
  if (!sh) return [];
  var ultima = sh.getLastRow();
  if (ultima < 2) return [];
  return sh.getRange(2, 1, ultima - 1, sh.getLastColumn()).getValues();
}

/** Lecturas de configuración en caché 60 s (acelera mucho cada llamada). */
function cacheado_(clave, fn, segundos) {
  var c = CacheService.getScriptCache(), v = c.get(clave);
  if (v) return JSON.parse(v);
  var r = fn();
  try { c.put(clave, JSON.stringify(r), segundos || 60); } catch (e) { }
  return r;
}
function filasCache_(nombre) {
  return cacheado_('f_' + nombre, function () {
    return filas_(hoja_(nombre)).map(function (r) { return r.map(function (v) { return v instanceof Date ? { d: v.getTime() } : v; }); });
  });
}
function limpiarCache_() { CacheService.getScriptCache().removeAll(['f__Accesos', 'f__Monitores', 'f__Festivos', 'f__Ajustes', 'f__Codigos', 'f__Maestro', 'f__Coordinadores']); }

function ajustes_() {
  var out = { TEMPORADA_INICIO: 2026, MESES_CERRADOS: '', MESES_ABIERTOS: '', CIERRE_AUTO_DIA: 3 };
  filasCache_('_Ajustes').forEach(function (r) { if (r[0]) out[String(r[0]).trim()] = r[1]; });
  out.TEMPORADA_INICIO = parseInt(out.TEMPORADA_INICIO, 10) || 2026;
  var lista = function (v) { return String(v || '').split(/[;,]/).map(function (s) { return norm_(s); }).filter(String); };
  out.manuales = lista(out.MESES_CERRADOS);
  out.abiertos = lista(out.MESES_ABIERTOS);
  out.cierreDia = parseInt(out.CIERRE_AUTO_DIA, 10); if (isNaN(out.cierreDia)) out.cierreDia = 3;
  // cierre automático: el mes se bloquea el día "cierreDia" del mes siguiente (0 = desactivado)
  // fechas puestas a mano por mes (CIERRE_FECHAS = "Noviembre=2026-11-27; ...") mandan sobre la regla automática
  out.fechasManuales = fechasCierre_(out.CIERRE_FECHAS);
  out.fechaCierre = {}; out.fechaManual = {}; out.cerrados = out.manuales.slice();
  var hoy = new Date();
  MESES.forEach(function (m) {
    var f, txt = out.fechasManuales[m];
    if (txt) { var q = txt.split('-'); f = new Date(+q[0], +q[1] - 1, +q[2]); out.fechaManual[m] = true; }
    else {
      if (!out.cierreDia) return;
      var y = MES_NUM[m] >= 9 ? out.TEMPORADA_INICIO : out.TEMPORADA_INICIO + 1;
      f = new Date(y, MES_NUM[m], out.cierreDia);           // mes siguiente (índice 0-based = MES_NUM)
    }
    out.fechaCierre[m] = txt || fmtFecha_(f);
    if (hoy >= f && out.abiertos.indexOf(norm_(m)) < 0 && out.cerrados.indexOf(norm_(m)) < 0) out.cerrados.push(norm_(m));
  });
  return out;
}

function fmtFecha_(f) { return f.getFullYear() + '-' + ('0' + (f.getMonth() + 1)).slice(-2) + '-' + ('0' + f.getDate()).slice(-2); }
function fechasCierre_(v) {
  var out = {};
  String(v || '').split(';').forEach(function (par) {
    var kv = par.split('='); if (kv.length < 2) return;
    var mes = MESES.filter(function (x) { return norm_(x) === norm_(kv[0]); })[0], f = String(kv[1]).trim();
    if (mes && /^\d{4}-\d{2}-\d{2}$/.test(f)) out[mes] = f;
  });
  return out;
}

/** Escribe (o crea) una clave en _Ajustes. */
function setAjuste_(clave, valor, nota) {
  var sh = hoja_('_Ajustes', H_AJUSTES), f = filas_(sh);
  for (var i = 0; i < f.length; i++) if (String(f[i][0]).trim() === clave) { sh.getRange(i + 2, 2).setValue(valor); return; }
  sh.appendRow([clave, valor, nota || '']);
}

function anioDeMes_(mes, aj) { return MES_NUM[mes] >= 9 ? aj.TEMPORADA_INICIO : aj.TEMPORADA_INICIO + 1; }

function log_(persona, accion, detalle) {
  try { hoja_('_Registro', H_REGISTRO).appendRow([new Date(), persona, accion, detalle]); } catch (e) { }
}

/** Localiza columnas de una hoja de mes por el texto de su cabecera (con valores por defecto). */
function columnasMes_(sh) {
  var cab = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 15)).getValues()[0].map(norm_);
  function busca(txt, def) {
    for (var i = 0; i < cab.length; i++) if (cab[i].indexOf(txt) >= 0) return i;
    return def;
  }
  return {
    grupo: 0, nombre: 1, ap1: 2, ap2: 3,
    dias: [busca('LUNES', 4), busca('MARTES', 5), busca('MIERCOLES', 6), busca('JUEVES', 7), busca('VIERNES', 8)],
    partidos: busca('PARTIDOS', 9), ausencias: busca('AUSENCIAS', 10), sust: busca('SUSTITUCIONES (', 11),
    km: busca('KILOMETROS', 12), peajes: busca('PEAJES', 13), obs: busca('OBSERVACIONES', 14)
  };
}

// ---------------------------------------------------------------- configuración inicial

/**
 * Crea las hojas de configuración a partir de los datos que ya hay.
 * Se puede volver a ejecutar: solo añade lo que falte, nunca borra.
 */
var HOJAS_PRIVADAS = ['_Accesos', '_Monitores', '_Festivos', '_Ajustes', '_Dias', '_Registro'];

/** Mueve las hojas de configuración de la hoja compartida a la privada (si estaban allí). */
function moverConfiguracionAPrivada_() {
  var reg = ss_(), cfg = cfg_(), movidas = [];
  if (reg.getId() === cfg.getId()) return movidas;
  HOJAS_PRIVADAS.forEach(function (n) {
    var vieja = reg.getSheetByName(n);
    if (!vieja) return;
    if (!cfg.getSheetByName(n)) { vieja.copyTo(cfg).setName(n); movidas.push(n); }
    reg.deleteSheet(vieja);
  });
  var s1 = cfg.getSheetByName('Hoja 1') || cfg.getSheetByName('Sheet1');
  if (s1 && cfg.getSheets().length > 1 && s1.getLastRow() === 0) cfg.deleteSheet(s1);
  return movidas;
}

/** Festivos y días sin escuela del calendario oficial 26-27 (solo lunes a viernes). */
var FESTIVOS_2627 = [
  ['2026-10-01', 'Antes del inicio de la EdF'], ['2026-10-12', 'Festivo (Pilar)'],
  ['2026-11-02', 'Sin actividad'],
  ['2026-12-01', 'Sin actividad'], ['2026-12-02', 'Sin actividad'], ['2026-12-03', 'San Francisco Javier'], ['2026-12-04', 'Sin actividad'],
  ['2026-12-07', 'Puente'], ['2026-12-08', 'Inmaculada'],
  ['2026-12-23', 'Vacaciones de Navidad'], ['2026-12-24', 'Vacaciones de Navidad'], ['2026-12-25', 'Navidad'],
  ['2026-12-28', 'Vacaciones de Navidad'], ['2026-12-29', 'Vacaciones de Navidad'], ['2026-12-30', 'Vacaciones de Navidad'], ['2026-12-31', 'Vacaciones de Navidad'],
  ['2027-01-01', 'Año Nuevo'], ['2027-01-04', 'Vacaciones de Navidad'], ['2027-01-05', 'Vacaciones de Navidad'], ['2027-01-06', 'Reyes'],
  ['2027-01-07', 'Vacaciones de Navidad'], ['2027-01-08', 'Vacaciones de Navidad'],
  ['2027-02-08', 'Sin actividad (semana blanca)'], ['2027-02-09', 'Sin actividad (semana blanca)'], ['2027-02-10', 'Sin actividad (semana blanca)'],
  ['2027-02-11', 'Sin actividad (semana blanca)'], ['2027-02-12', 'Sin actividad (semana blanca)'],
  ['2027-03-19', 'San José'], ['2027-03-23', 'Semana Santa'], ['2027-03-24', 'Semana Santa'], ['2027-03-25', 'Jueves Santo'], ['2027-03-26', 'Viernes Santo'],
  ['2027-03-29', 'Lunes de Pascua'], ['2027-03-30', 'Semana Santa'], ['2027-03-31', 'Semana Santa'], ['2027-04-01', 'Semana Santa'], ['2027-04-02', 'Semana Santa'],
  ['2027-05-17', 'Fin de la EdF'], ['2027-05-18', 'Fin de la EdF'], ['2027-05-19', 'Fin de la EdF'], ['2027-05-20', 'Fin de la EdF'], ['2027-05-21', 'Fin de la EdF'],
  ['2027-05-24', 'Fin de la EdF'], ['2027-05-25', 'Fin de la EdF'], ['2027-05-26', 'Fin de la EdF'], ['2027-05-27', 'Fin de la EdF'], ['2027-05-28', 'Fin de la EdF'],
  ['2027-05-31', 'Fin de la EdF']
];

/** Sustituye la hoja _Festivos por los días del calendario oficial 26-27. */
function cargarFestivosCalendario() {
  var sh = hoja_('_Festivos', H_FESTIVOS);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).clearContent();
  var f = FESTIVOS_2627.map(function (x) { var p = x[0].split('-'); return [new Date(+p[0], +p[1] - 1, +p[2]), x[1]]; });
  sh.getRange(2, 1, f.length, 2).setValues(f);
  sh.getRange(2, 1, f.length, 1).setNumberFormat('dd/mm/yyyy');
  limpiarCache_();
  return f.length + ' días sin actividad cargados.';
}

function configurarInicial() {
  var movidas = moverConfiguracionAPrivada_();
  var ss = ss_();
  var mesesExistentes = MESES.filter(function (m) { return ss.getSheetByName(m); });
  if (!mesesExistentes.length) throw new Error('No encuentro ninguna hoja de mes (Octubre, Noviembre...).');

  // --- Monitores y días fijos (unión de todos los meses existentes)
  var shMon = hoja_('_Monitores', H_MONITORES);
  var yaMon = {};
  filas_(shMon).forEach(function (r) { yaMon[norm_(r[0]) + '#' + claveMonitor_(r[1], r[2], r[3])] = true; });
  var nuevos = {}, orden = [];
  mesesExistentes.forEach(function (m) {
    var sh = ss.getSheetByName(m), c = columnasMes_(sh);
    filas_(sh).forEach(function (r) {
      if (!r[c.grupo] || !r[c.nombre]) return;
      var k = norm_(r[c.grupo]) + '#' + claveMonitor_(r[c.nombre], r[c.ap1], r[c.ap2]);
      if (yaMon[k]) return;
      if (!nuevos[k]) { nuevos[k] = [String(r[c.grupo]).trim(), r[c.nombre], r[c.ap1], r[c.ap2], false, false, false, false, false, true]; orden.push(k); }
      c.dias.forEach(function (col, i) {
        var v = r[col];
        if (v !== '' && v != null && v !== 0) nuevos[k][4 + i] = true;
      });
    });
  });
  if (orden.length) {
    var start = shMon.getLastRow() + 1;
    shMon.getRange(start, 1, orden.length, H_MONITORES.length).setValues(orden.map(function (k) { return nuevos[k]; }));
    shMon.getRange(start, 5, orden.length, 6).insertCheckboxes();
  }

  // --- Accesos: un código por responsable (los grupos con el mismo nombre de persona se juntan)
  var shAcc = hoja_('_Accesos', H_ACCESOS);
  if (!String(shAcc.getRange(1, 6).getValue() || '').trim()) shAcc.getRange(1, 6).setValue(H_ACCESOS[5]).setFontWeight('bold').setBackground('#1f2a44').setFontColor('#ffffff');
  var accExist = filas_(shAcc);
  var gruposCubiertos = {};
  accExist.forEach(function (r) { String(r[2]).split(';').forEach(function (g) { gruposCubiertos[norm_(g)] = true; }); });
  var nombresResp = {};
  filas_(ss.getSheetByName('Responsables')).forEach(function (r) { if (r[1]) nombresResp[norm_(r[1])] = String(r[1]).trim(); });
  var porPersona = {}, ordenP = [];
  filas_(shMon).forEach(function (r) {
    var g = String(r[0]).trim();
    if (!g || gruposCubiertos[norm_(g)]) return;
    var palabras = norm_(g).split(' ');
    var persona = palabras.slice(0, 2).join(' ');
    if (!porPersona[persona]) { porPersona[persona] = []; ordenP.push(persona); }
    if (porPersona[persona].indexOf(g) < 0) porPersona[persona].push(g);
  });
  var filasAcc = ordenP.map(function (p) {
    var nombreResp = nombresResp[p] || '';
    var bonito = nombreResp || p.toLowerCase().replace(/(^|\s)\S/g, function (t) { return t.toUpperCase(); });
    return [nuevoCodigo_(), bonito, porPersona[p].join('; '), nombreResp, false, ''];
  });
  if (!accExist.some(function (r) { return esVerdadero_(r[4]); })) {
    filasAcc.unshift([nuevoCodigo_(), 'Administración', '*', '', true, '']);
  }
  if (filasAcc.length) {
    var st = shAcc.getLastRow() + 1;
    shAcc.getRange(st, 1, filasAcc.length, H_ACCESOS.length).setValues(filasAcc);
    shAcc.getRange(st, 5, filasAcc.length, 1).insertCheckboxes();
  }

  // --- Festivos, ajustes y hojas auxiliares
  var shFes = hoja_('_Festivos', H_FESTIVOS);
  if (shFes.getLastRow() < 2) cargarFestivosCalendario();
  var shAj = hoja_('_Ajustes', H_AJUSTES);
  if (shAj.getLastRow() < 2) {
    shAj.getRange(2, 1, 2, 3).setValues([
      ['TEMPORADA_INICIO', 2026, 'Año en que empieza la temporada (octubre)'],
      ['MESES_CERRADOS', '', 'Meses que ya no se pueden editar desde la app, separados por ; (ej: Octubre; Noviembre)']
    ]);
  }
  hoja_('_Dias', H_DIAS);
  hoja_('_Registro', H_REGISTRO);
  try { if (typeof datosAsesoria_ === 'function') cargarDatosAsesoria(); } catch (e) { }
  limpiarCache_();
  return 'Configuración lista: ' + orden.length + ' monitores y ' + filasAcc.length + ' accesos nuevos.' +
    (movidas.length ? ' Movidas a esta hoja privada: ' + movidas.join(', ') + '.' : '');
}

function nuevoCodigo_() {
  var abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
  for (var i = 0; i < 6; i++) s += abc.charAt(Math.floor(Math.random() * abc.length));
  return s;
}

// ---------------------------------------------------------------- acceso

function usuario_(codigo) {
  var c = norm_(codigo);
  if (!c) throw new Error('Introduce tu código.');
  var filas = filasCache_('_Accesos');
  for (var i = 0; i < filas.length; i++) {
    var r = filas[i];
    if (norm_(r[0]) === c) {
      var admin = esVerdadero_(r[4]) || String(r[2]).trim() === '*';
      var grupos;
      if (admin) {
        var set = {};
        MESES.forEach(function (mm) { var sh = ss_().getSheetByName(mm); if (sh) filas_(sh).forEach(function (m) { if (m[0]) set[String(m[0]).trim()] = 1; }); });
        filasCache_('_Monitores').forEach(function (m) { if (m[0]) set[String(m[0]).trim()] = 1; });
        grupos = Object.keys(set).sort();
      } else {
        grupos = String(r[2]).split(';').map(function (g) { return g.trim(); }).filter(String);
      }
      // nombres de hoja Responsables a los que puede acceder en "Mis datos"
      var propios = admin
        ? uniq_(filas_(ss_().getSheetByName('Responsables')).map(function (x) { return String(x[1] || '').trim(); }).filter(String))
        : (String(r[3]).trim() ? [String(r[3]).trim()] : []);
      var contactos = admin ? filas.filter(function (x) { return x[0] && !(esVerdadero_(x[4]) || String(x[2]).trim() === '*'); }).map(function (x) {
        return { persona: String(x[1]).trim(), codigo: String(x[0]).trim(), telefono: String(x[5] || '').replace(/[^0-9+]/g, ''),
          grupos: String(x[2]).split(';').map(function (g) { return g.trim(); }).filter(String) };
      }) : [];
      return { persona: String(r[1]).trim(), grupos: grupos, admin: admin, responsables: propios, contactos: contactos };
    }
  }
  throw new Error('Código no válido.');
}

function uniq_(a) { var s = {}; return a.filter(function (x) { return s[x] ? false : (s[x] = true); }); }

function comprobarGrupo_(u, grupo) {
  if (!u.grupos.some(function (g) { return norm_(g) === norm_(grupo); })) throw new Error('No tienes acceso a ese grupo.');
}

function comprobarMes_(mes, aj, escribir, admin) {
  if (MESES.indexOf(mes) < 0) throw new Error('Mes no válido.');
  if (escribir && !admin && aj.cerrados.indexOf(norm_(mes)) >= 0) throw new Error('El mes de ' + mes + ' está cerrado. Habla con Mikel si necesitas cambiar algo.');
}

function festivosDelMes_(mes, aj) {
  var y = anioDeMes_(mes, aj), m = MES_NUM[mes], out = {};
  filasCache_('_Festivos').forEach(function (r) {
    var d = r[0];
    if (d && d.d) d = new Date(d.d);
    if (!(d instanceof Date)) {
      var p = String(d).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (!p) return;
      d = new Date(+p[3], +p[2] - 1, +p[1]);
    }
    if (d.getFullYear() === y && d.getMonth() + 1 === m) out[d.getDate()] = String(r[1] || 'Festivo');
  });
  return out;
}

// ---------------------------------------------------------------- hoja de mes

/** Meses que salen en la app: los que ya tienen hoja + el mes en curso. */
function mesesDisponibles_() {
  var ss = ss_(), hoy = new Date().getMonth() + 1;
  return MESES.filter(function (m) { return ss.getSheetByName(m) || MES_NUM[m] === hoy; });
}

/** Hoja de mes que sirve de plantilla: la última que exista antes de "mes" (o la última que haya). */
function plantillaPara_(mes) {
  var ss = ss_(), i = MESES.indexOf(mes), tpl = null;
  for (var j = i - 1; j >= 0 && !tpl; j--) tpl = ss.getSheetByName(MESES[j]);
  for (var k = MESES.length - 1; k >= 0 && !tpl; k--) tpl = ss.getSheetByName(MESES[k]);
  return tpl;
}

/** Devuelve la hoja del mes; si no existe y crear=true, la crea DUPLICANDO la del mes anterior
 *  (mismo formato, anchos y lista de monitores) y vacía las columnas de datos. */
function hojaMes_(mes, crear) {
  var ss = ss_(), sh = ss.getSheetByName(mes);
  if (sh || !crear) return sh;
  var tpl = plantillaPara_(mes);
  if (tpl) {
    sh = tpl.copyTo(ss).setName(mes);
    ss.setActiveSheet(sh);
    ss.moveActiveSheet(tpl.getIndex() + 1);
    var c = columnasMes_(sh), cols = colsDatos_(c);
    if (sh.getLastRow() > 1) sh.getRange(2, cols.desde + 1, sh.getLastRow() - 1, cols.hasta - cols.desde + 1).clearContent();
  } else {
    sh = ss.insertSheet(mes);
    sh.getRange(1, 1, 1, CABECERA_MES.length).setValues([CABECERA_MES]).setFontWeight('bold').setWrap(true);
    sh.setFrozenRows(1);
  }
  log_('App', 'Crear hoja', mes + (tpl ? ' (copia de ' + tpl.getName() + ')' : ''));
  return sh;
}

/** Rango de columnas de datos (E..O normalmente), 0-based. */
function colsDatos_(c) {
  var todas = c.dias.concat([c.partidos, c.ausencias, c.sust, c.km, c.peajes, c.obs]);
  return { desde: Math.min.apply(null, todas), hasta: Math.max.apply(null, todas) };
}

/** Busca (o añade) la fila de un monitor dentro de la hoja de mes. Devuelve nº de fila (1-based). */
function filaMonitor_(sh, c, grupo, m, crear) {
  var datos = filas_(sh), k = claveMonitor_(m.nombre, m.ap1, m.ap2), g = norm_(grupo);
  var ultimaDelGrupo = -1;
  for (var i = 0; i < datos.length; i++) {
    if (norm_(datos[i][c.grupo]) === g) {
      ultimaDelGrupo = i;
      if (claveMonitor_(datos[i][c.nombre], datos[i][c.ap1], datos[i][c.ap2]) === k) return i + 2;
    }
  }
  if (!crear) return -1;
  // insertar justo debajo del último monitor del grupo (o al final)
  var fila;
  if (ultimaDelGrupo >= 0) { fila = ultimaDelGrupo + 3; sh.insertRowAfter(ultimaDelGrupo + 2); }
  else { fila = Math.max(sh.getLastRow(), 1) + 1; }
  sh.getRange(fila, 1, 1, 4).setValues([[grupo, m.nombre, m.ap1, m.ap2]]);
  return fila;
}

/** Días fijos por grupo+monitor desde _Monitores. */
function fijosMap_() {
  var out = {};
  filasCache_('_Monitores').forEach(function (r) {
    if (!r[1]) return;
    var f = [];
    for (var i = 0; i < 5; i++) if (esVerdadero_(r[4 + i])) f.push(i);
    out[norm_(r[0]) + '#' + claveMonitor_(r[1], r[2], r[3])] = f;
  });
  return out;
}

/** Filas del mes (o de la plantilla si el mes aún no tiene hoja). Devuelve {c, filas:[{fila, r}], existe}. */
function datosHojaMes_(mes) {
  var sh = hojaMes_(mes, false), existe = !!sh;
  if (!sh) sh = plantillaPara_(mes);
  if (!sh) return { c: null, filas: [], existe: false };
  return snapshotMes_(columnasMes_(sh), filas_(sh), existe);
}

// Snapshot de una sola lectura; se comparte dentro de la misma operación, nunca entre escrituras.
function snapshotMes_(c, rows, existe) {
  var filas = rows.map(function (r, i) { return { fila: i + 2, r: r }; })
    .filter(function (x) { return x.r[c.grupo] && x.r[c.nombre]; });
  return { c: c, filas: filas, existe: existe };
}

/** Monitores de un grupo según la hoja del mes (la plantilla manda). */
function monitoresDelGrupo_(mes, grupo, hm, fijos) {
  hm = hm || datosHojaMes_(mes); fijos = fijos || fijosMap_();
  var g = norm_(grupo), c = hm.c, vistos = {};
  if (!c) return [];
  return hm.filas.filter(function (x) { return norm_(x.r[c.grupo]) === g; }).map(function (x) {
    var r = x.r, key = claveMonitor_(r[c.nombre], r[c.ap1], r[c.ap2]);
    if (vistos[key]) return null; vistos[key] = 1;
    return { key: key, nombre: String(r[c.nombre]).trim(), ap1: String(r[c.ap1] || '').trim(), ap2: String(r[c.ap2] || '').trim(),
      fijos: fijos[g + '#' + key] || [], _r: hm.existe ? r : null };
  }).filter(Boolean);
}

// El separador final fuerza una representación textual (también es compatible con los lectores anteriores).
function codificarDias_(dias) { return dias.length ? dias.join(',') + ',' : 'SIN VIAJES'; }
function leerDias_(valor) {
  if (valor === '' || valor == null || valor === 'SIN VIAJES') return [];
  if (typeof valor !== 'string' && typeof valor !== 'number') return null;
  var texto = String(valor).trim().replace(/\s*,\s*/g,',');
  if (!/^\d{1,2}(,\d{1,2})*,?$/.test(texto)) return null;
  var dias = texto.split(',').filter(Boolean).map(Number);
  if (dias.some(function(d){return d < 1 || d > 31;}) || uniq_(dias).length !== dias.length) return null;
  return dias.sort(function(a,b){return a-b;});
}
function claveDias_(key) { return String(key == null ? '' : key).split('|').map(norm_).join('|'); }
function idDias_(mes,grupo,key) { return JSON.stringify([norm_(mes),norm_(grupo),claveDias_(key)]); }

function diasGuardados_(mes, grupo) {
  var out = {}, g = grupo == null ? null : norm_(grupo);
  filas_(hoja_('_Dias')).forEach(function (r) {
    if (norm_(r[0]) !== norm_(mes)) return;
    var rg = norm_(r[1]);
    if (g !== null && rg !== g) return;
    var reg = {
      dias: leerDias_(r[3]),
      actualizado: r[4] instanceof Date ? r[4].toISOString() : String(r[4] || ''), por: String(r[5] || '')
    };
    var key = claveDias_(r[2]);
    if (g === null) { (out[rg] = out[rg] || {})[key] = reg; } else out[key] = reg;
  });
  return out;
}

/** Datos de un mes para TODOS los grupos (se guarda en caché 60 s y se borra al guardar). */
// Protocolo compacto optativo. Los clientes anteriores conservan la respuesta original.
function compactarMes_(d) {
  var grupos = Object.create(null);
  var claves = ['key','nombre','ap1','ap2','fijos','datos','dias','actualizado','por','estado','km'];
  var clavesDatos = ['conteo','partidos','ausencias','sust','km','peajes','obs'];
  var gs=Object.keys(d.grupos);
  for(var i=0;i<gs.length;i++){
    var g=gs[i], rows=d.grupos[g], out=[];
    for(var j=0;j<rows.length;j++){
      var m=rows[j],v=m.datos;
      // Si evoluciona el esquema, devolver formato completo en lugar de perder campos.
      if(!v||Object.keys(m).some(function(k){return claves.indexOf(k)<0;})||Object.keys(v).some(function(k){return clavesDatos.indexOf(k)<0;}))return d;
      out.push([m.key,m.nombre,m.ap1,m.ap2,m.fijos,v.conteo,v.partidos,v.ausencias,v.sust,v.km,v.peajes,v.obs,m.dias,m.actualizado,m.por,m.estado,m.km||null]);
    }
    grupos[g]=out;
  }
  var compacto=Object.assign({},d,{formato:'mes-v1',grupos:grupos});
  delete compacto.monitores;
  return compacto;
}

function datosMesTodos_(mes, aj, snapshot) {
  var hm = snapshot || datosHojaMes_(mes), fijos = fijosMap_(), c = hm.c, y = anioDeMes_(mes, aj), mn = MES_NUM[mes];
  if (!c) return { anio: y, mesNum: mn, grupos: {} };
  var todosDias = diasGuardados_(mes, null), grupos = [], porGrupo = {}, bajas = bajas_();
  // km por viaje de cada día (pestaña _Maestro): por responsable+persona y, si no, por persona
  var kmR = {}, kmP = {};
  try {
    filasCache_('_Maestro').forEach(function (r) {
      if (!r[1]) return;
      var km = [5, 6, 7, 8, 9].map(function (i) { var v = numTexto_(r[i]).n; return v > 0 ? redondea_(v) : 0; });
      if (!km.some(Boolean)) return;
      var kp = nN_(r[1] + ' ' + r[2] + ' ' + r[3]);
      kmR[nN_(r[0]) + '|' + kp] = km; if (!kmP[kp]) kmP[kp] = km;
    });
  } catch (e) { }
  hm.filas.forEach(function (x) { var g = String(x.r[c.grupo]).trim(); if (grupos.indexOf(g) < 0) grupos.push(g); });
  grupos.forEach(function (g) {
    var dias = todosDias[norm_(g)] || {};
    porGrupo[g] = monitoresDelGrupo_(mes, g, hm, fijos).map(function (m) {
      var r = m._r, d = dias[claveDias_(m.key)];
      if (d && (!Array.isArray(d.dias) || d.dias.some(function(dd){return dd > new Date(y,mn,0).getDate();}))) d = null;
      delete m._r;
      m.datos = { conteo: [null, null, null, null, null], partidos: null, ausencias: null, sust: null, km: null, peajes: null, obs: '' };
      if (r) {
        m.datos.conteo = c.dias.map(function (col) { var v = r[col]; return v === '' || v == null ? null : (num_(v) == null ? String(v) : num_(v)); });
        m.datos.partidos = num_(r[c.partidos]); m.datos.ausencias = num_(r[c.ausencias]); m.datos.sust = num_(r[c.sust]);
        m.datos.km = num_(r[c.km]); m.datos.peajes = num_(r[c.peajes]); m.datos.obs = String(r[c.obs] || '');
      }
      // ¿alguien cambió los viajes directamente en la hoja? entonces manda la hoja
      if (d) {
        var cnt = [0, 0, 0, 0, 0];
        d.dias.forEach(function (dd) { var w = new Date(y, mn - 1, dd).getDay(); if (w >= 1 && w <= 5) cnt[w - 1]++; });
        var igual = m.datos.conteo.every(function (v, i) { return (typeof v === 'number' ? v : 0) === cnt[i] || (v !== null && typeof v !== 'number'); });
        if (!igual) d = null;
      }
      m.dias = d ? d.dias : null;
      m.actualizado = d ? d.actualizado : '';
      m.por = d ? d.por : '';
      var conDatos = r && [c.partidos, c.ausencias, c.sust, c.km, c.peajes, c.obs].concat(c.dias)
        .some(function (col) { var v = r[col]; return v !== '' && v != null && String(v).toLowerCase() !== 'x'; });
      m.estado = d ? 'guardado' : (conDatos ? 'enhoja' : 'pendiente');
      var kp2 = nN_(m.nombre + ' ' + m.ap1 + ' ' + m.ap2), kmd = kmR[nN_(g) + '|' + kp2] || kmP[kp2];
      if (kmd) { m.km = kmd; if (!m.fijos.length) m.fijos = [0, 1, 2, 3, 4].filter(function (i) { return kmd[i] > 0; }); }
      return m;
    }).filter(function (m) { return !(m.estado === 'pendiente' && bajas[nN_(m.nombre + ' ' + m.ap1 + ' ' + m.ap2)]); });
  });
  return { anio: y, mesNum: mn, grupos: porGrupo };
}


// ================================================================ ASESORÍA (cierre mensual automático)
// Replica el Generador_de_observaciones: viajes × km por viaje + km especiales (214),
// sábados/ausencias/sustituciones × nivel (285/265/219), peajes (606). 397 vacío.
var H_MAESTRO = ['Responsable', 'Nombre', 'Primer apellido', 'Segundo apellido', 'Nivel (€/sesión)', 'Km/viaje L', 'Km/viaje M', 'Km/viaje X', 'Km/viaje J', 'Km/viaje V'];
var H_CODIGOS = ['Nombre completo', 'Nombre asesoría (APELLIDOS, Nombre)', 'Código asesoría', 'Estado (OK / Baja)', 'Nota'];
var H_COORD = ['Nombre en hoja Responsables', 'Nombre asesoría', 'Código asesoría', 'Tarifa (€/sesión)'];
var H_ORDEN = ['Código', 'Nombre (asesoría)'];
var H_AJ_AS = ['Mes', 'Código', 'Nombre', 'Tipo', 'Cantidad', 'Motivo', 'Fecha', 'Por', 'Id'];
var TIPO_COMPLEMENTO = 'Complemento (€)', TIPO_PLUS = 'Plus distancia (km)';

/** Carga (una vez) las pestañas de la asesoría con los datos de DatosAsesoria.gs. No pisa lo que ya exista. */
function cargarDatosAsesoria() {
  if (typeof datosAsesoria_ !== 'function') throw new Error('Falta el archivo DatosAsesoria.gs en el proyecto.');
  var d = datosAsesoria_(), hechos = [];
  function llenar(nombre, cab, filas) {
    var sh = hoja_(nombre, cab);
    if (sh.getLastRow() > 1 || !filas.length) return;
    sh.getRange(2, 1, filas.length, cab.length).setValues(filas.map(function (r) { var x = r.slice(0, cab.length); while (x.length < cab.length) x.push(''); return x; }));
    hechos.push(nombre + ' (' + filas.length + ')');
  }
  llenar('_Maestro', H_MAESTRO, d.maestro);
  llenar('_Codigos', H_CODIGOS, d.codigos);
  llenar('_Coordinadores', H_COORD, d.coordinadores);
  llenar('_OrdenAsesoria', H_ORDEN, d.orden);
  hoja_('_ComplementosAsesoria', H_AJ_AS);
  var aj = hoja_('_Ajustes', H_AJUSTES), tiene = filas_(aj).some(function (r) { return r[0] === 'ORDEN_ASESORIA_MES'; });
  if (!tiene) aj.appendRow(['ORDEN_ASESORIA_MES', d.ordenMes || '', 'Mes de la última lista de la asesoría cargada']);
  limpiarCache_();
  return hechos.length ? 'Cargado: ' + hechos.join(', ') : 'Las pestañas ya tenían datos; no se ha cambiado nada.';
}

function numTexto_(v) {
  if (typeof v === 'number') return { n: v, texto: false };
  var s = String(v == null ? '' : v).trim();
  if (!s) return { n: 0, texto: false };
  var m = s.replace('€', '').match(/-?\d+(?:[.,]\d+)?/);
  return { n: m ? parseFloat(m[0].replace(',', '.')) : 0, texto: true };
}
function nN_(t) { return norm_(t).replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim(); }
function redondea_(x) { return Math.round(x * 100) / 100; }

/** Índices de códigos: por nombre completo y por nombre de la asesoría. */
function indicesCodigos_() {
  var porCompleto = {}, porAses = {};
  filasCache_('_Codigos').forEach(function (r) {
    if (!r[0] && !r[1]) return;
    var o = { codigo: String(r[2] || '').trim(), ases: String(r[1] || '').trim(), estado: norm_(r[3]) === 'BAJA' ? 'Baja' : 'OK', completo: String(r[0] || '').trim() };
    if (r[0]) porCompleto[nN_(r[0])] = o;
    if (r[1]) porAses[nN_(r[1])] = o;
  });
  return { completo: porCompleto, ases: porAses };
}
function codigoDe_(idx, nombre, ap1, ap2) {
  return idx.completo[nN_(nombre + ' ' + ap1 + ' ' + ap2)] || idx.ases[nN_(ap1 + ' ' + ap2 + ', ' + nombre)] || null;
}
/** Personas de baja (para no mostrarlas en la app). */
function bajas_() {
  var b = {};
  filasCache_('_Codigos').forEach(function (r) { if (norm_(r[3]) === 'BAJA' && r[0]) b[nN_(r[0])] = 1; });
  return b;
}

function calcularAsesoria_(mes, sinAnterior) {
  var aj = ajustes_(), sh = ss_().getSheetByName(mes);
  // nº de lunes, martes... del mes (para detectar más viajes de los posibles)
  var anioM = anioDeMes_(mes, aj), numM = MES_NUM[mes], diasSem = [0, 0, 0, 0, 0];
  for (var dd = 1; dd <= new Date(anioM, numM, 0).getDate(); dd++) { var wd = new Date(anioM, numM - 1, dd).getDay(); if (wd >= 1 && wd <= 5) diasSem[wd - 1]++; }
  var NOMBRES_DIA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes'];
  if (!sh) throw new Error('Todavía no existe la hoja de ' + mes + '.');
  var c = columnasMes_(sh), filasMes = filas_(sh), idx = indicesCodigos_();
  var kR = {}, kP = {};
  filasCache_('_Maestro').forEach(function (r) {
    if (!r[1]) return;
    var m = { nivel: numTexto_(r[4]).n, nivelOk: r[4] !== '' && r[4] != null, km: [5, 6, 7, 8, 9].map(function (i) { return numTexto_(r[i]).n; }) };
    kR[nN_(r[0]) + '|' + nN_(r[1] + ' ' + r[2] + ' ' + r[3])] = m;
    var kp = nN_(r[1] + ' ' + r[2] + ' ' + r[3]); if (!kP[kp]) kP[kp] = m;
  });
  var porCod = {}, avisos = [], personas = {};
  var ordenFilas = filas_(hoja_('_OrdenAsesoria', H_ORDEN)).filter(function (r) { return r[0] !== '' && r[0] != null; });
  var porApNom = {};
  ordenFilas.forEach(function (r) {
    var partes = String(r[1] || '').split(','), ap = nN_(partes[0]).split(' ')[0], nom = nN_(partes.slice(1).join(' ')).split(' ')[0];
    var k = ap + '|' + nom; porApNom[k] = porApNom[k] ? 'DUPLICADO' : { codigo: String(r[0]).trim(), ases: String(r[1]).trim() };
  });
  function deLista(ap1, nombre) {
    var o = porApNom[nN_(ap1).split(' ')[0] + '|' + nN_(nombre).split(' ')[0]];
    return o && o !== 'DUPLICADO' ? { codigo: o.codigo, ases: o.ases, estado: 'OK', auto: true } : null;
  }
  // estado de confirmación (✓ de los responsables) por persona
  var conf = {};
  try {
    var dm = datosMesTodos_(mes, aj, snapshotMes_(c, filasMes, true));
    Object.keys(dm.grupos).forEach(function (g) { dm.grupos[g].forEach(function (m) {
      var k = nN_(m.nombre + ' ' + m.ap1 + ' ' + m.ap2), o = conf[k] || (conf[k] = { total: 0, ok: 0 });
      o.total++; if (m.estado === 'guardado') o.ok++;
    }); });
  } catch (e) { }
  var estados = {};
  function marcaEstado(clave, persona) {
    var o = conf[nN_(persona)]; if (!o) return;
    var e = estados[clave] || (estados[clave] = { total: 0, ok: 0 }); e.total += o.total; e.ok += o.ok; conf[nN_(persona)] = { total: 0, ok: 0 };
  }
  function acumula(clave, nombre, v) {
    var t = porCod[clave] || (porCod[clave] = { nombre: nombre, v: [0, 0, 0, 0, 0, 0] });
    for (var i = 0; i < 6; i++) t.v[i] += v[i];
  }
  var revisados = {};
  filas_(hoja_('_RevisadosAsesoria', ['Mes', 'Clave', 'Persona', 'Aviso', 'Por', 'Fecha'])).forEach(function (r) { if (norm_(r[0]) === norm_(mes)) revisados[String(r[1])] = { por: String(r[4] || ''), fecha: r[5] instanceof Date ? r[5].toISOString() : '' }; });
  function aviso(tipo, texto, quien, grupo, codigo) {
    var clave = tipo + '|' + nN_(quien || '') + (tipo === 'raro' || tipo === 'cambio' ? '|' + nN_(texto).slice(0, 60) : '');
    avisos.push({ tipo: tipo, texto: texto, persona: quien || '', grupo: grupo || '', codigo: codigo || '', clave: clave, revisado: !!revisados[clave], revisadoPor: revisados[clave] ? revisados[clave].por : '' });
  }

  filasMes.forEach(function (r) {
    if (!r[c.grupo] || !r[c.nombre]) return;
    var g = String(r[c.grupo]).trim(), n = String(r[c.nombre]).trim(), a1 = String(r[c.ap1] || '').trim(), a2 = String(r[c.ap2] || '').trim();
    var quien = (n + ' ' + a1 + ' ' + a2).trim();
    var m = kR[nN_(g) + '|' + nN_(n + ' ' + a1 + ' ' + a2)] || kP[nN_(n + ' ' + a1 + ' ' + a2)];
    var viajes = c.dias.map(function (col) { return typeof r[col] === 'number' ? r[col] : 0; });
    var conX = c.dias.filter(function (col) { return String(r[col]).trim().toLowerCase() === 'x'; }).length;
    var sab = numTexto_(r[c.partidos]).n, aus = numTexto_(r[c.ausencias]).n, sus = numTexto_(r[c.sust]).n;
    var esp = numTexto_(r[c.km]), pea = numTexto_(r[c.peajes]);
    var hayAlgo = viajes.some(Boolean) || sab || aus || sus || esp.n || pea.n;
    var obs = String(r[c.obs] || '').trim();
    var cc0 = (codigoDe_(idx, n, a1, a2) || {}).codigo || '';
    viajes.forEach(function (v, i) { if (v > diasSem[i]) aviso('raro', v + ' viajes los ' + NOMBRES_DIA[i] + ', pero el mes solo tiene ' + diasSem[i], quien, g, cc0); });
    if (esp.n > 0 && !obs) aviso('raro', esp.n + ' km especiales sin explicar en observaciones', quien, g, cc0);
    if (sus > 0 && !obs) aviso('raro', sus + ' sustitución(es) sin indicar a quién sustituye', quien, g, cc0);
    if (aus > Math.max.apply(null, diasSem) * 2) aviso('raro', aus + ' ausencias: parecen demasiadas para un mes', quien, g, cc0);
    var cod = codigoDe_(idx, n, a1, a2);
    if (!cod || !cod.codigo) cod = deLista(a1, n) || cod;
    if (cod && cod.estado === 'Baja' && hayAlgo) aviso('baja', 'Marcado como baja pero tiene datos este mes. Si corresponde pagarlo y no está en la lista de la asesoría, añádelo a mano', quien, g, cod.codigo);
    var cc = cod && cod.codigo ? cod.codigo : '';
    if (!m) aviso('maestro', 'No está en el Generador: sin nivel ni km por viaje', quien, g, cc);
    if (conX) aviso('x', 'Días con «x» sin rellenar (cuentan como 0 viajes)', quien, g, cc);
    if (esp.texto) aviso('texto', 'Km especiales escritos como texto, leído ' + esp.n, quien, g, cc);
    if (pea.texto) aviso('texto', 'Peajes escritos como texto, leído ' + pea.n, quien, g, cc);
    var nivel = m ? m.nivel : 0, km = m ? m.km : [0, 0, 0, 0, 0];
    if ((sab || aus || sus) && !(m && m.nivelOk)) aviso('nivel', 'Tiene sábados/ausencias/sustituciones pero no tiene nivel (€/sesión)', quien, g, cc);
    var kmViajes = 0; for (var i = 0; i < 5; i++) kmViajes += km[i] * viajes[i];
    var v = [0, sab * nivel, -(aus * nivel), sus * nivel, kmViajes + esp.n, pea.n];
    if (!cod || !cod.codigo) { if (hayAlgo) aviso('codigo', 'Sin código de la asesoría', quien, g); acumula('SIN|' + nN_(quien), (a1 + ' ' + a2 + ', ' + n).toUpperCase(), v); marcaEstado('SIN|' + nN_(quien), quien); }
    else { acumula(cod.codigo, cod.ases, v); marcaEstado(cod.codigo, quien); }
    personas[cod && cod.codigo ? cod.codigo : quien] = 1;
  });

  // coordinadores (pestaña Responsables)
  var shR = ss_().getSheetByName('Responsables'), filasR = filas_(shR), M = norm_(mes);
  filasCache_('_Coordinadores').forEach(function (cr) {
    if (!cr[0]) return;
    var km = 0, par = 0, sust = 0, pea = 0, hay = false;
    filasR.forEach(function (r) {
      if (norm_(r[0]) === M && nN_(r[1]) === nN_(cr[0])) { hay = true; km += numTexto_(r[2]).n; par += numTexto_(r[3]).n; sust += numTexto_(r[4]).n; pea += numTexto_(r[6]).n; }
    });
    var t = numTexto_(cr[3]).n, cod = String(cr[2] || '').trim();
    if (!cod) { var nn = nN_(cr[0]).split(' '), dl = deLista(nn.slice(1).join(' '), nn[0]); if (dl) { cod = dl.codigo; cr = [cr[0], dl.ases, cod, cr[3]]; } }
    var v = [0, par * t, -(Math.max(-sust, 0) * t), Math.max(sust, 0) * t, km, pea];
    if (!cod) { if (hay && (km || par || sust || pea)) aviso('codigo', 'Coordinador sin código de la asesoría', String(cr[0]), 'Coordinadores'); acumula('SIN|' + nN_(cr[0]), String(cr[1] || cr[0]).toUpperCase(), v); }
    else acumula(cod, String(cr[1] || cr[0]), v);
    if (hay) { var ec = estados[cod || ('SIN|' + nN_(cr[0]))] || (estados[cod || ('SIN|' + nN_(cr[0]))] = { total: 0, ok: 0, coord: true }); ec.coord = true; }
  });

  // complementos y plus distancia puestos a mano por administración
  var complementos = [];
  filas_(hoja_('_ComplementosAsesoria', H_AJ_AS)).forEach(function (r) {
    if (norm_(r[0]) !== M || !r[1]) return;
    var cant = numTexto_(r[4]).n, cod = String(r[1]).trim();
    var v = [0, 0, 0, 0, 0, 0];
    if (r[3] === TIPO_PLUS) v[4] = (cant * 0.05) / 0.17; else v[3] = cant;
    acumula(cod, String(r[2] || ''), v);
    complementos.push({ id: String(r[8] || ''), codigo: cod, nombre: String(r[2] || ''), tipo: r[3] || TIPO_COMPLEMENTO, cantidad: cant, motivo: String(r[5] || ''),
      fecha: r[6] instanceof Date ? r[6].toISOString() : String(r[6] || ''), por: String(r[7] || '') });
  });

  // ordenar como la lista de la asesoría
  var orden = ordenFilas, enOrden = {};
  var filas = orden.map(function (r) {
    var cod = String(r[0]).trim(); enOrden[cod] = 1;
    var t = porCod[cod];
    return [cod, String(r[1] || (t && t.nombre) || '')].concat((t ? t.v : [0, 0, 0, 0, 0, 0]).map(redondea_));
  });
  var extras = [];
  Object.keys(porCod).forEach(function (k) {
    if (enOrden[k]) return;
    var t = porCod[k];
    if (!t.v.some(function (x) { return Math.abs(x) > 0.004; })) return;
    extras.push([k.indexOf('SIN|') === 0 ? '' : k, t.nombre].concat(t.v.map(redondea_)));
    var esBaja = idx.ases[nN_(t.nombre)] && idx.ases[nN_(t.nombre)].estado === 'Baja';
    if (k.indexOf('SIN|') !== 0 && !esBaja) aviso('lista', 'Tiene importes pero no está en la lista de la asesoría (código ' + k + ')', t.nombre, '', k);
  });
  var tot = [0, 0, 0, 0, 0, 0];
  filas.concat(extras).forEach(function (f) { for (var i = 0; i < 6; i++) tot[i] += f[2 + i]; });
  // comparativa con el mes anterior
  var anterior = null, mesAnt = MESES[MESES.indexOf(mes) - 1];
  if (!sinAnterior && mesAnt && ss_().getSheetByName(mesAnt)) {
    try {
      var A = calcularAsesoria_(mesAnt, true); anterior = { mes: mesAnt, v: {} };
      A.filas.concat(A.extras).forEach(function (f) { if (f[0]) anterior.v[f[0]] = f.slice(2); });
      filas.concat(extras).forEach(function (f) {
        if (!f[0]) return;
        var a = anterior.v[f[0]] || [0, 0, 0, 0, 0, 0], v = f.slice(2), cambios = [];
        if (v[4] - a[4] >= 100 && v[4] >= a[4] * 1.8) cambios.push('km ' + Math.round(v[4]) + ' (antes ' + Math.round(a[4]) + ')');
        var est = estados[f[0]], confirmado = est && est.total && est.ok >= est.total;
        if (confirmado && a[4] - v[4] >= 150 && v[4] <= a[4] * 0.4) cambios.push('km ' + Math.round(v[4]) + ' (antes ' + Math.round(a[4]) + ')');
        if (v[2] - a[2] <= -60) cambios.push('ausencias ' + v[2] + ' € (antes ' + a[2] + ' €)');
        if (v[3] - a[3] >= 60) cambios.push('complemento ' + v[3] + ' € (antes ' + a[3] + ' €)');
        if (v[5] - a[5] >= 20) cambios.push('peajes ' + v[5] + ' € (antes ' + a[5] + ' €)');
        if (cambios.length) aviso('cambio', 'Mucho cambio respecto a ' + mesAnt + ': ' + cambios.join(', '), f[1], '', f[0]);
      });
    } catch (e) { anterior = null; }
  }
  return { mes: mes, ordenMes: String(aj.ORDEN_ASESORIA_MES || ''), filas: filas, extras: extras, avisos: avisos, anterior: anterior,
    totales: tot.map(redondea_), personas: Object.keys(personas).length, complementos: complementos, estados: estados };
}

// ================================================================ VERIFICACIÓN REAL DE GUARDADO
function datosVerificables_(r,c) {
  return c.dias.concat([c.partidos,c.ausencias,c.sust,c.km,c.peajes]).map(function(col){
    var v = r[col]; if (v === '' || v == null) return 0;
    var n = num_(v); return n == null ? String(v).trim() : n;
  }).concat([String(r[c.obs] || '').trim()]);
}
function comprobarPersistencia_(esperados,out) {
  var meses = {};
  Object.keys(esperados).forEach(function(k){var e=esperados[k]; (meses[e.mes] = meses[e.mes] || []).push(e);});
  Object.keys(meses).forEach(function(mes){
    var hm = datosHojaMes_(mes), confirmaciones = diasGuardados_(mes,null), filas = {};
    if(hm.c) hm.filas.forEach(function(x){
      var c=hm.c,r=x.r,k=idDias_(mes,r[c.grupo],claveMonitor_(r[c.nombre],r[c.ap1],r[c.ap2]));
      if(!(k in filas)) filas[k]=datosVerificables_(r,c);
    });
    meses[mes].forEach(function(e){
      var k=idDias_(mes,e.grupo,e.key), d=(confirmaciones[norm_(e.grupo)] || {})[claveDias_(e.key)];
      var motivo = !d ? 'No aparece el registro en _Dias' :
        !Array.isArray(d.dias) ? 'Formato de días inválido en _Dias' :
        JSON.stringify(d.dias)!==JSON.stringify(e.dias) ? 'Los días leídos no coinciden con los enviados' :
        !Number.isFinite(Date.parse(d.actualizado)) || Math.abs(Date.parse(d.actualizado)-e.fecha)>1000 || norm_(d.por)!==norm_(e.por) ? 'La fecha o el responsable de la confirmación no coinciden' :
        !filas[k] ? 'No se encuentra la fila mensual' :
        JSON.stringify(filas[k])!==JSON.stringify(e.datos) ? 'Los importes o viajes leídos no coinciden con los enviados' : '';
      e.indices.forEach(function(i){
        if(motivo) out[i]={ok:false,error:'CONFIRMACION NO VERIFICADA: '+motivo+'. Revisa la hoja antes de volver a guardar.'};
        else if(out[i] && out[i].ok) out[i].data.confirmado=true;
      });
    });
  });
}

// ================================================================ GUARDADO EN BLOQUE
/** Guarda muchos monitores de una vez: lee cada hoja una sola vez y escribe solo las filas que cambian. */
function guardarVariosMonitores_(codigo, lista) {
  var u = usuario_(codigo), aj = ajustes_(), out = new Array(lista.length), ahora = new Date();
  var porMes = {};
  lista.forEach(function (p, i) { (porMes[p.mes] = porMes[p.mes] || []).push(i); });
  var shD = hoja_('_Dias', H_DIAS), fd = filas_(shD), idxD = {}, idxNuevos = {}, nuevosD = [], cambiosD = [], logs = [];
  fd.forEach(function (r, i) { idxD[idDias_(r[0],r[1],r[2])] = i; });
  var esperados = {};

  try {
  Object.keys(porMes).forEach(function (mes) {
    var ids = porMes[mes];
    try { comprobarMes_(mes, aj, true, u.admin); }
    catch (e) { ids.forEach(function (i) { out[i] = { ok: false, error: e.message }; }); return; }
    var sh = hojaMes_(mes, true), c = columnasMes_(sh), cd = colsDatos_(c), ancho = cd.hasta - cd.desde + 1;
    var datos = filas_(sh), idx = {};
    datos.forEach(function (r, i) {
      if (!r[c.grupo] || !r[c.nombre]) return;
      var k = norm_(r[c.grupo]) + '#' + claveMonitor_(r[c.nombre], r[c.ap1], r[c.ap2]);
      if (!(k in idx)) idx[k] = i;
    });
    var y = anioDeMes_(mes, aj), mn = MES_NUM[mes], diasMes = new Date(y, mn, 0).getDate(), cambiadas = {};
    ids.forEach(function (i) {
      var p = lista[i];
      try {
        comprobarGrupo_(u, p.grupo);
        var fi = idx[norm_(p.grupo) + '#' + p.key];
        if (fi === undefined) throw new Error('Ese monitor no está en tu grupo este mes.');
        var dias = uniq_((p.dias || []).map(Number).filter(function (d) { return d >= 1 && d <= diasMes; })).sort(function (a, b) { return a - b; });
        var conteo = [0, 0, 0, 0, 0];
        dias.forEach(function (d) { var wd = new Date(y, mn - 1, d).getDay(); if (wd >= 1 && wd <= 5) conteo[wd - 1]++; });
        var r = datos[fi];
        function put(col, x) { r[col] = (x === null || x === undefined || x === '') ? '' : x; }
        c.dias.forEach(function (col, k) { put(col, conteo[k] > 0 ? conteo[k] : ''); });
        put(c.partidos, num_(p.partidos)); put(c.ausencias, num_(p.ausencias)); put(c.sust, num_(p.sust));
        put(c.km, num_(p.km)); put(c.peajes, num_(p.peajes)); put(c.obs, String(p.obs || '').trim());
        cambiadas[fi] = true;
        var kd = idDias_(mes,p.grupo,p.key), filaD = [mes, p.grupo, p.key, codificarDias_(dias), ahora, u.persona];
        esperados[kd] = {mes:mes,grupo:p.grupo,key:p.key,dias:dias,datos:datosVerificables_(r,c),fecha:ahora.getTime(),por:u.persona,indices:(esperados[kd] || {indices:[]}).indices.concat(i)};
        if (kd in idxD) cambiosD.push({ fila: idxD[kd] + 2, v: filaD.slice(3) });
        else if (kd in idxNuevos) nuevosD[idxNuevos[kd]] = filaD;
        else { idxNuevos[kd] = nuevosD.length; nuevosD.push(filaD); }
        var res = [], nm = r[c.nombre] + ' ' + (r[c.ap1] || '') + ' ' + (r[c.ap2] || '');
        if (num_(p.ausencias)) res.push(num_(p.ausencias) + ' aus.'); if (num_(p.sust)) res.push(num_(p.sust) + ' sust.');
        if (num_(p.partidos)) res.push(num_(p.partidos) + ' liga'); if (num_(p.km)) res.push(num_(p.km) + ' km'); if (num_(p.peajes)) res.push(num_(p.peajes) + ' € peajes');
        logs.push({i:i,fila:[ahora, u.persona, 'Guardar monitor', mes + ' · ' + p.grupo + ' · ' + nm.trim() + ' · ' + conteo.reduce(function (a, b) { return a + b; }, 0) + ' viajes' + (res.length ? ' · ' + res.join(', ') : ' · sin incidencias')]});
        out[i] = { ok: true, data: { ok: true, conteo: conteo, actualizado: ahora.toISOString() } };
      } catch (e) { out[i] = { ok: false, error: e.message }; }
    });
    // escribir por tramos de filas seguidas (solo columnas de datos)
    var filas = Object.keys(cambiadas).map(Number).sort(function (a, b) { return a - b; });
    for (var a = 0; a < filas.length;) {
      var b = a; while (b + 1 < filas.length && filas[b + 1] === filas[b] + 1) b++;
      var bloque = [];
      for (var k = a; k <= b; k++) bloque.push(datos[filas[k]].slice(cd.desde, cd.hasta + 1));
      sh.getRange(filas[a] + 2, cd.desde + 1, bloque.length, ancho).setValues(bloque);
      a = b + 1;
    }
  });
  // No depender del formato regional de la columna D de _Dias.
  cambiosD.forEach(function (x) { shD.getRange(x.fila, 4, 1, 3).setValues([x.v]); });
  if (nuevosD.length) shD.getRange(shD.getLastRow() + 1, 1, nuevosD.length, 6).setValues(nuevosD);
  // No devolver OK ni publicar una caché hasta persistir los datos y _Dias.
  SpreadsheetApp.flush();
  try { comprobarPersistencia_(esperados, out); }
  catch (e) { Object.keys(esperados).forEach(function(k){esperados[k].indices.forEach(function(i){out[i]={ok:false,error:'CONFIRMACION NO VERIFICADA: se escribieron los datos, pero falló su lectura posterior. Revisa la hoja antes de reenviar.'};});}); }
  if (logs.length) try { var shR = hoja_('_Registro', H_REGISTRO); shR.getRange(shR.getLastRow() + 1, 1, logs.length, 4).setValues(logs.map(function(x){if(!out[x.i]||!out[x.i].ok){x.fila[2]='Confirmación no verificada';x.fila[3]+=' · '+(out[x.i]&&out[x.i].error||'Sin respuesta');}return x.fila;})); } catch (e) { }
  return out;
  } finally {
    Object.keys(porMes).forEach(invalidarMes_);
  }
}

// ================================================================ DÍAS FIJOS DE VIAJE
/** Marca en _Monitores como "días fijos" los días en que cada monitor tiene km por viaje (_Maestro).
 *  Quien no tiene km no tiene viajes que marcar. */
function rellenarDiasFijosDesdeKm() {
  var kmR = {}, kmP = {};
  filas_(hoja_('_Maestro', H_MAESTRO)).forEach(function (r) {
    if (!r[1]) return;
    var km = [5, 6, 7, 8, 9].map(function (i) { return numTexto_(r[i]).n > 0; });
    var kp = nN_(r[1] + ' ' + r[2] + ' ' + r[3]); kmR[nN_(r[0]) + '|' + kp] = km; if (!kmP[kp]) kmP[kp] = km;
  });
  var sh = hoja_('_Monitores', H_MONITORES), f = filas_(sh), con = 0;
  if (!f.length) return 'No hay monitores.';
  var vals = f.map(function (r) {
    var kp = nN_(r[1] + ' ' + r[2] + ' ' + r[3]), km = kmR[nN_(r[0]) + '|' + kp] || kmP[kp] || [false, false, false, false, false];
    if (km.some(Boolean)) con++;
    return km;
  });
  sh.getRange(2, 5, vals.length, 5).setValues(vals);
  setAjuste_('DIAS_FIJOS_DESDE_KM', new Date(), 'Días fijos rellenados desde los km por viaje del Generador');
  limpiarCache_();
  MESES.forEach(function (m) { invalidarMes_(m); });
  return 'Días fijos de viaje marcados para ' + con + ' monitores con desplazamiento (el resto sin días fijos).';
}

// ================================================================ SERVIDOR DESPIERTO
/** Se ejecuta cada 5 minutos (de 7 a 23 h): deja preparados en memoria los datos del mes en curso para que la app responda al instante. */
function mantenerDespierto() {
  var h = new Date().getHours(); if (h < 7 || h > 23) return;
  limpiarCache_();
  var aj = ajustes_(), hoy = new Date().getMonth() + 1;
  MESES.forEach(function (m) {
    if (MES_NUM[m] !== hoy && MES_NUM[m] !== (hoy === 1 ? 12 : hoy - 1)) return;
    if (!ss_().getSheetByName(m)) return;
    try { conBloqueo_(function () { CacheService.getScriptCache().put('mes_v45_' + m, JSON.stringify(datosMesTodos_(m, aj)), 420); }); } catch (e) { }
  });
  ['_Accesos', '_Monitores', '_Festivos', '_Ajustes', '_Codigos', '_Maestro'].forEach(function (n) { try { filasCache_(n); } catch (e) { } });
}
/** Ejecutar UNA vez desde el editor: crea el activador de mantenerDespierto. */
function activarDespertador() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'mantenerDespierto') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('mantenerDespierto').timeBased().everyMinutes(5).create();
  mantenerDespierto();
  return 'Servidor despierto activado (cada 5 minutos, de 7 a 23 h).';
}

// ---------------------------------------------------------------- bloqueo (reentrante dentro de una misma llamada)
var _bloqueado = false;
function conBloqueo_(fn) {
  if (_bloqueado) return fn();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw new Error('OCUPADO: El Excel está ocupado guardando otros cambios. Se reintentará solo en unos segundos.');
  _bloqueado = true;
  try { return fn(); } finally { _bloqueado = false; lock.releaseLock(); }
}
function invalidarMes_(mes) {
  try { CacheService.getScriptCache().removeAll(['resumen', 'mes_' + mes, 'mes_v44_' + mes, 'mes_v45_' + mes]); } catch (e) { }
}

/** Vista previa autoritativa del siguiente mes: nunca salta un hueco. */
function siguienteMesGestion_() {
  var ss = ss_(), existentes = MESES.filter(function(m){return !!ss.getSheetByName(m);});
  var i = MESES.findIndex(function(m){return existentes.indexOf(m)<0;});
  if (i < 0) return {mes:null, origen:null, existentes:existentes};
  var mes = MESES[i], origen = i > 0 ? MESES[i-1] : null;
  if (!origen) throw new Error('Falta la plantilla inicial de Octubre. Revisa el registro antes de crear meses.');
  return {mes:mes, origen:origen, anio:anioDeMes_(mes, ajustes_()), existentes:existentes};
}

/** Crea SOLO el mes confirmado, bajo el mismo bloqueo que los guardados.
 * No modifica ni borra ninguna hoja previa. Publica el nombre definitivo al final. */
function crearMesGestion_(mes, origen, persona) {
  return conBloqueo_(function(){
    if (MESES.indexOf(mes)<0) throw new Error('Mes no válido.');
    var ss=ss_();
    if (ss.getSheetByName(mes)) return {mes:mes, creado:false, meses:mesesDisponibles_()};
    var plan=siguienteMesGestion_();
    if (plan.mes!==mes || plan.origen!==origen) throw new Error('La planificación ha cambiado. Vuelve a consultar el siguiente mes.');
    var tpl=ss.getSheetByName(origen), c=columnasMes_(tpl);
    var columnas=c.dias.concat([c.partidos,c.ausencias,c.sust,c.km,c.peajes,c.obs]);
    if (columnas.some(function(n,i){return n!==i+4;}) || tpl.getLastColumn()<15 || tpl.getLastRow()<2) throw new Error('La plantilla no tiene la estructura E–O esperada. No se ha creado ninguna hoja.');
    var cab=tpl.getRange(1,1,1,15).getValues()[0].map(norm_);
    var esperadas=['LUNES','MARTES','MIERCOLES','JUEVES','VIERNES','PARTIDOS','AUSENCIAS','SUSTITUCIONES','KILOMETROS','PEAJES','OBSERVACIONES'];
    if(esperadas.some(function(v,i){return cab[i+4].indexOf(v)<0;})) throw new Error('Las cabeceras de la plantilla no coinciden con el registro esperado. No se ha creado ninguna hoja.');
    // El calendario y los días fijos se calculan para el mes nuevo; las confirmaciones
    // se guardan por mes en _Dias y jamás se copian ni se eliminan.
    if (filas_(hoja_('_Dias')).some(function(r){return norm_(r[0])===norm_(mes);})) throw new Error('Ya existen confirmaciones para '+mes+' sin hoja. Revisa el registro; no se ha creado nada.');
    var n=tpl.getLastRow()-1, datos=tpl.getRange(2,1,n,15).getValues();
    var formulas=tpl.getRange(2,5,n,11).getFormulas();
    var rangos=[];
    // E–O son entradas de incidencias. No borrar fórmulas de totales ni copiar una
    // fórmula de incidencias de un monitor sin revisar su intención.
    datos.forEach(function(r,i){
      var monitor=!!(r[c.grupo]&&r[c.nombre]);
      if(monitor && formulas[i].some(Boolean)) throw new Error('Hay fórmulas en las entradas de un monitor (fila '+(i+2)+'). Revisa la plantilla antes de crear el mes.');
      var inicio=-1;
      for(var j=0;j<=11;j++){
        var borrar=j<11&&!formulas[i][j];
        if(borrar&&inicio<0) inicio=j;
        if(!borrar&&inicio>=0){rangos.push(String.fromCharCode(69+inicio)+(i+2)+':'+String.fromCharCode(68+j)+(i+2));inicio=-1;}
      }
    });
    if(!datos.some(function(r){return r[c.grupo]&&r[c.nombre];})) throw new Error('La plantilla no contiene monitores.');
    var copia=null;
    try {
      copia=tpl.copyTo(ss);
      if(rangos.length) copia.getRangeList(rangos).clearContent();
      SpreadsheetApp.flush();
      if(ss.getSheetByName(mes)) throw new Error('El mes se ha creado en otra operación. Vuelve a consultar.');
      copia.setName(mes);
      SpreadsheetApp.flush();
    } catch(e) {
      // Si falla, solo se elimina la copia de esta operación, nunca el original.
      if(copia) try {ss.deleteSheet(copia);} catch(limpieza) {throw new Error('La creación falló y quedó una copia sin terminar; revisa las pestañas antes de reintentar.');}
      throw e;
    }
    invalidarMes_(mes);
    log_(persona,'Crear hoja',mes+' (copia de '+origen+')');
    return {mes:mes,creado:true,meses:mesesDisponibles_()};
  });
}

// ---------------------------------------------------------------- acciones de la API

var ACCIONES = {

  planMes: function(p) {
    if (!usuario_(p.codigo).admin) throw new Error('Solo administración puede gestionar meses.');
    return conBloqueo_(siguienteMesGestion_);
  },
  crearMes: function(p) {
    var u=usuario_(p.codigo);
    if (!u.admin) throw new Error('Solo administración puede crear meses.');
    return crearMesGestion_(p.mes,p.origen,u.persona);
  },

  login: function (p) {
    var u = usuario_(p.codigo), aj = ajustes_();
    if (u.admin && !aj.DIAS_FIJOS_DESDE_KM) { try { rellenarDiasFijosDesdeKm(); aj = ajustes_(); } catch (e) { } }
    var hoy = new Date(), mesHoy = null;
    MESES.forEach(function (m) { if (MES_NUM[m] === hoy.getMonth() + 1) mesHoy = m; });
    var disponibles=mesesDisponibles_();
    return {
      persona: u.persona, grupos: u.grupos, admin: u.admin, responsables: u.responsables, contactos: u.contactos,
      meses: disponibles,
      mesActual: disponibles.indexOf(mesHoy)>=0 ? mesHoy : disponibles[disponibles.length-1],
      cerrados: MESES.filter(function (m) { return aj.cerrados.indexOf(norm_(m)) >= 0; }),
      cierreDia: aj.cierreDia, fechaCierre: aj.fechaCierre, fechaManual: aj.fechaManual, version: VERSION_SERVIDOR
    };
  },

  mes: function (p) {
    var u = usuario_(p.codigo), aj = ajustes_();
    comprobarMes_(p.mes, aj, false);
    var grupos = p.grupo ? [p.grupo] : u.grupos;
    grupos.forEach(function (g) { comprobarGrupo_(u, g); });
    // La lectura y la publicación de caché comparten el bloqueo de los guardados.
    var todo = conBloqueo_(function () {
      if (p.fresco) invalidarMes_(p.mes);
      return cacheado_('mes_v45_' + p.mes, function () { return datosMesTodos_(p.mes, aj); }, 300);
    });
    var porGrupo = {};
    grupos.forEach(function (g) {
      var k = Object.keys(todo.grupos).filter(function (x) { return norm_(x) === norm_(g); })[0];
      porGrupo[g] = k ? todo.grupos[k] : [];
    });
    var respuesta = {
      mes: p.mes, anio: todo.anio, mesNum: todo.mesNum, festivos: festivosDelMes_(p.mes, aj),
      cerrado: aj.cerrados.indexOf(norm_(p.mes)) >= 0, grupos: porGrupo,
      grupo: p.grupo || null, monitores: p.grupo ? porGrupo[p.grupo] : undefined
    };
    return p.compacto===1 ? compactarMes_(respuesta) : respuesta;
  },

  /** Diagnóstico de solo lectura, limitado a administración y al mes/grupo solicitado. */
  diagnosticoConfirmaciones: function(p) {
    var u=usuario_(p.codigo), aj=ajustes_();
    if(!u.admin) throw new Error('Solo para administración.');
    comprobarMes_(p.mes,aj,false); comprobarGrupo_(u,p.grupo);
    return conBloqueo_(function(){
      var hm=datosHojaMes_(p.mes), c=hm.c, grupo=norm_(p.grupo), rows=filas_(hoja_('_Dias')), registros={}, duplicados=0;
      rows.forEach(function(r){
        if(norm_(r[0])!==norm_(p.mes)||norm_(r[1])!==grupo)return;
        var k=claveDias_(r[2]); if(k in registros)duplicados++;
        registros[k]=r;
      });
      var dm=datosMesTodos_(p.mes,aj,hm), g=Object.keys(dm.grupos).find(function(k){return norm_(k)===grupo;}), lista=g?dm.grupos[g]:[];
      var problemas=lista.filter(function(m){return m.estado==='enhoja';}).map(function(m){
        var r=registros[claveDias_(m.key)], dias=r?leerDias_(r[3]):null;
        return {nombre:[m.nombre,m.ap1,m.ap2].filter(Boolean).join(' '),
          motivo:!r?'No hay confirmación en _Dias':dias===null?'Formato de días no válido en _Dias':'Los viajes de la hoja no coinciden con la confirmación',
          tipoDias:r?(r[3] instanceof Date?'fecha':typeof r[3]):'sin registro',
          dias:dias,conteo:m.datos.conteo,fecha:r?(r[4] instanceof Date?r[4].toISOString():String(r[4]||'')):''};
      });
      var cfg=cfg_(), registro=ss_();
      return {version:VERSION_SERVIDOR,mes:p.mes,grupo:p.grupo,
        configuracionCompartida:cfg.getId()===registro.getId(),
        configuracionFijada:!!PropertiesService.getScriptProperties().getProperty('ID_CONFIGURACION_PRIVADA'),
        total:lista.length,confirmados:lista.filter(function(m){return m.estado==='guardado';}).length,
        filasDias:Object.keys(registros).length,duplicados:duplicados,problemas:problemas};
    });
  },

  /** Resumen de toda la temporada (solo administración). */
  resumen: function (p) {
    var u = usuario_(p.codigo);
    if (!u.admin) throw new Error('Solo para administración.');
    var c0 = CacheService.getScriptCache(), v = c0.get('resumen');
    if (v) return JSON.parse(v);
    var ss = ss_(), out = { meses: [], filas: {}, resp: [], generado: new Date().toISOString() };
    MESES.forEach(function (mes) {
      var sh = ss.getSheetByName(mes); if (!sh) return;
      var c = columnasMes_(sh);
      out.meses.push(mes);
      out.filas[mes] = filas_(sh).filter(function (r) { return r[c.grupo] && r[c.nombre]; }).map(function (r) {
        var viajes = c.dias.reduce(function (a, col) { return a + (num_(r[col]) || 0); }, 0);
        return [String(r[c.grupo]).trim(), (String(r[c.nombre]).trim() + ' ' + String(r[c.ap1] || '').trim()).trim(),
          viajes, num_(r[c.ausencias]) || 0, num_(r[c.sust]) || 0, num_(r[c.partidos]) || 0, num_(r[c.km]) || 0, num_(r[c.peajes]) || 0];
      });
    });
    var shR = ss.getSheetByName('Responsables');
    if (shR) filas_(shR).forEach(function (r) {
      if (!r[0] || !r[1]) return;
      var mes = MESES.filter(function (m) { return norm_(m) === norm_(r[0]); })[0];
      if (mes) out.resp.push([mes, String(r[1]).trim(), num_(r[2]) || 0, num_(r[3]) || 0, num_(r[4]) || 0, num_(r[6]) || 0]);
    });
    try { c0.put('resumen', JSON.stringify(out), 120); } catch (e) { }
    return out;
  },

  /** Bloquear / desbloquear meses (solo administración). meses: lista; cerrar: true/false. */
  bloquear: function (p) {
    var u = usuario_(p.codigo);
    if (!u.admin) throw new Error('Solo para administración.');
    var lista = (p.meses || []).filter(function (m) { return MESES.indexOf(m) >= 0; });
    return conBloqueo_(function () {
      var aj = ajustes_(), cerr = {}, abie = {};
      aj.manuales.forEach(function (m) { var k = MESES.filter(function (x) { return norm_(x) === m; })[0]; if (k) cerr[k] = 1; });
      aj.abiertos.forEach(function (m) { var k = MESES.filter(function (x) { return norm_(x) === m; })[0]; if (k) abie[k] = 1; });
      lista.forEach(function (m) { if (p.cerrar) { cerr[m] = 1; delete abie[m]; } else { delete cerr[m]; abie[m] = 1; } });
      setAjuste_('MESES_CERRADOS', MESES.filter(function (m) { return cerr[m]; }).join('; '), 'Meses bloqueados a mano');
      setAjuste_('MESES_ABIERTOS', MESES.filter(function (m) { return abie[m]; }).join('; '), 'Meses reabiertos a mano aunque haya pasado su cierre automático');
      limpiarCache_();
      lista.forEach(function (m) { invalidarMes_(m); });
      log_(u.persona, p.cerrar ? 'Bloquear' : 'Desbloquear', lista.join(', '));
      var nuevo = ajustes_();
      return { cerrados: MESES.filter(function (m) { return nuevo.cerrados.indexOf(norm_(m)) >= 0; }), cierreDia: nuevo.cierreDia, fechaCierre: nuevo.fechaCierre };
    });
  },

  /** Fecha de bloqueo de un mes puesta a mano ('' = volver a la regla automática). */
  fechaCierre: function (p) {
    var u = usuario_(p.codigo);
    if (!u.admin) throw new Error('Solo para administración.');
    if (MESES.indexOf(p.mes) < 0) throw new Error('Mes no válido.');
    var f = String(p.fecha || '').trim();
    if (f && !/^\d{4}-\d{2}-\d{2}$/.test(f)) throw new Error('Fecha no válida.');
    return conBloqueo_(function () {
      var aj = ajustes_(), fechas = aj.fechasManuales;
      if (f) fechas[p.mes] = f; else delete fechas[p.mes];
      setAjuste_('CIERRE_FECHAS', MESES.filter(function (m) { return fechas[m]; }).map(function (m) { return m + '=' + fechas[m]; }).join('; '), 'Fecha de bloqueo de cada mes puesta a mano (manda sobre el cierre automático)');
      // con una fecha nueva, el mes sigue esa fecha: se quita de "reabiertos" y, si es futura, de "bloqueados a mano"
      var futura = f && f > fmtFecha_(new Date());
      var quitar = function (lista) { return lista.filter(function (x) { return x !== norm_(p.mes); }); };
      var nombres = function (l) { return MESES.filter(function (m) { return l.indexOf(norm_(m)) >= 0; }).join('; '); };
      setAjuste_('MESES_ABIERTOS', nombres(quitar(aj.abiertos)), 'Meses reabiertos a mano aunque haya pasado su cierre automático');
      if (!f || futura) setAjuste_('MESES_CERRADOS', nombres(quitar(aj.manuales)), 'Meses bloqueados a mano');
      limpiarCache_(); invalidarMes_(p.mes);
      log_(u.persona, 'Fecha de cierre', p.mes + ' → ' + (f || 'automática'));
      var n = ajustes_();
      return { cerrados: MESES.filter(function (m) { return n.cerrados.indexOf(norm_(m)) >= 0; }), cierreDia: n.cierreDia, fechaCierre: n.fechaCierre, fechaManual: n.fechaManual };
    });
  },

  /** Día de cierre automático (0 = desactivado). */
  cierreAuto: function (p) {
    var u = usuario_(p.codigo);
    if (!u.admin) throw new Error('Solo para administración.');
    var d = Math.max(0, Math.min(28, parseInt(p.dia, 10) || 0));
    setAjuste_('CIERRE_AUTO_DIA', d, 'Día del mes siguiente en que se bloquea cada mes (0 = sin cierre automático)');
    limpiarCache_();
    var nuevo = ajustes_();
    return { cierreDia: d, cerrados: MESES.filter(function (m) { return nuevo.cerrados.indexOf(norm_(m)) >= 0; }), fechaCierre: nuevo.fechaCierre };
  },

  asesoria: function (p) {
    var u = usuario_(p.codigo);
    if (!u.admin) throw new Error('Solo para administración.');
    if (p.fresco) limpiarCache_();
    comprobarMes_(p.mes, ajustes_(), false);
    return calcularAsesoria_(p.mes);
  },

  /** Historial de cambios de un monitor (quién y cuándo), desde _Registro. */
  historial: function (p) {
    var u = usuario_(p.codigo);
    comprobarGrupo_(u, p.grupo);
    var nom = nN_(p.nombre || ''), g = nN_(p.grupo || ''), out = [];
    var sh = hoja_('_Registro', H_REGISTRO), n = sh.getLastRow();
    if (n < 2) return { cambios: [] };
    var desde = Math.max(2, n - 3000), f = sh.getRange(desde, 1, n - desde + 1, 4).getValues();
    for (var i = f.length - 1; i >= 0 && out.length < 30; i--) {
      var det = nN_(f[i][3]);
      if (det.indexOf(nom) >= 0 && (!g || det.indexOf(g) >= 0)) {
        var partes = String(f[i][3]).split(' · ');
        out.push({ fecha: f[i][0] instanceof Date ? f[i][0].toISOString() : String(f[i][0]), por: String(f[i][1]), accion: String(f[i][2]), mes: partes[0] || '', detalle: partes.slice(3).join(' · ') });
      }
    }
    return { cambios: out };
  },

  /** Marcar / desmarcar un aviso como revisado (solo administración). */
  revisado: function (p) {
    var u = usuario_(p.codigo);
    if (!u.admin) throw new Error('Solo para administración.');
    return conBloqueo_(function () {
      var sh = hoja_('_RevisadosAsesoria', ['Mes', 'Clave', 'Persona', 'Aviso', 'Por', 'Fecha']), f = filas_(sh);
      for (var i = f.length - 1; i >= 0; i--) if (norm_(f[i][0]) === norm_(p.mes) && String(f[i][1]) === String(p.clave)) sh.deleteRow(i + 2);
      if (!p.quitar) sh.appendRow([p.mes, p.clave, p.persona || '', p.texto || '', u.persona, new Date()]);
      return { ok: true };
    });
  },

  /** Guardar la lista (código + nombre) de la asesoría, en su orden. */
  ordenAsesoria: function (p) {
    var u = usuario_(p.codigo);
    if (!u.admin) throw new Error('Solo para administración.');
    var lista = (p.lista || []).filter(function (r) { return r && String(r[0]).trim(); });
    if (lista.length < 5) throw new Error('La lista parece incompleta (' + lista.length + ' filas).');
    return conBloqueo_(function () {
      var sh = hoja_('_OrdenAsesoria', H_ORDEN);
      if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).clearContent();
      sh.getRange(2, 1, lista.length, 2).setValues(lista.map(function (r) { return [String(r[0]).trim(), String(r[1] || '').trim()]; }));
      var aj = hoja_('_Ajustes', H_AJUSTES), f = filas_(aj), hecho = false;
      for (var i = 0; i < f.length; i++) if (f[i][0] === 'ORDEN_ASESORIA_MES') { aj.getRange(i + 2, 2).setValue(p.mes || ''); hecho = true; }
      if (!hecho) aj.appendRow(['ORDEN_ASESORIA_MES', p.mes || '', 'Mes de la última lista de la asesoría cargada']);
      limpiarCache_();
      log_(u.persona, 'Lista asesoría', (p.mes || '') + ' · ' + lista.length + ' personas');
      return { filas: lista.length };
    });
  },

  /** Añadir o borrar un complemento / plus distancia manual (solo administración). */
  complemento: function (p) {
    var u = usuario_(p.codigo);
    if (!u.admin) throw new Error('Solo para administración.');
    return conBloqueo_(function () {
      var sh = hoja_('_ComplementosAsesoria', H_AJ_AS);
      if (p.borrar) {
        var f = filas_(sh);
        for (var i = f.length - 1; i >= 0; i--) if (String(f[i][8]) === String(p.borrar)) { sh.deleteRow(i + 2); log_(u.persona, 'Borrar complemento', f[i][2] + ' ' + f[i][4]); return { ok: true }; }
        throw new Error('No encontrado.');
      }
      if (MESES.indexOf(p.mes) < 0) throw new Error('Mes no válido.');
      var cant = numTexto_(p.cantidad).n;
      if (!p.codigoAsesoria || !cant) throw new Error('Falta la persona o la cantidad.');
      if (p.editar) {
        var fe = filas_(sh);
        for (var j = 0; j < fe.length; j++) if (String(fe[j][8]) === String(p.editar)) {
          sh.getRange(j + 2, 2, 1, 5).setValues([[String(p.codigoAsesoria), p.nombre || '', p.tipo === TIPO_PLUS ? TIPO_PLUS : TIPO_COMPLEMENTO, cant, p.motivo || '']]);
          sh.getRange(j + 2, 7, 1, 2).setValues([[new Date(), u.persona]]);
          log_(u.persona, 'Editar complemento', p.mes + ' · ' + p.nombre + ' · ' + fe[j][4] + ' → ' + cant);
          return { id: p.editar };
        }
        throw new Error('No encontrado (puede que lo hayan borrado).');
      }
      var id = Utilities.getUuid ? Utilities.getUuid() : String(Date.now());
      sh.appendRow([p.mes, String(p.codigoAsesoria), p.nombre || '', p.tipo === TIPO_PLUS ? TIPO_PLUS : TIPO_COMPLEMENTO, cant, p.motivo || '', new Date(), u.persona, id]);
      log_(u.persona, 'Complemento', p.mes + ' · ' + p.nombre + ' · ' + cant);
      return { id: id };
    });
  },

  /** Varios guardados en una sola llamada (más rápido desde el móvil). */
  lote: function (p) {
    var items = p.items || [], res = new Array(items.length);
    conBloqueo_(function () {
      // los monitores se guardan todos juntos (una lectura y pocas escrituras); el resto, uno a uno
      var mon = [];
      items.forEach(function (it, i) { if (it.action === 'guardarMonitor') mon.push(i); });
      if (mon.length) {
        var r = guardarVariosMonitores_(p.codigo, mon.map(function (i) { return items[i].params || {}; }));
        mon.forEach(function (i, j) { res[i] = r[j]; });
      }
      items.forEach(function (it, i) {
        if (res[i]) return;
        if (it.action !== 'guardarMisDatos') { res[i] = { ok: false, error: 'Acción no permitida' }; return; }
        var q = it.params || {}; q.codigo = p.codigo;
        try { res[i] = { ok: true, data: ACCIONES[it.action](q) }; }
        catch (e) { res[i] = { ok: false, error: e && e.message ? e.message : String(e) }; }
      });
    });
    return res;
  },

  /** login + datos del mes en una sola llamada (arranque rápido) */
  inicio: function (p) {
    var l = ACCIONES.login(p);
    var mes = p.mes && l.meses.indexOf(p.mes) >= 0 ? p.mes : l.mesActual;
    l.datos = ACCIONES.mes({ codigo: p.codigo, mes: mes, compacto:p.compacto, fresco:true });
    return l;
  },

  guardarMonitor: function (p) {
    // Mismo camino de escritura y lectura para el modo individual y por lotes.
    return conBloqueo_(function(){
      var r = guardarVariosMonitores_(p.codigo,[p])[0];
      if(!r || !r.ok) throw new Error(r && r.error || 'Confirmación no verificada.');
      return r.data;
    });
  },

  misDatos: function (p) {
    var u = usuario_(p.codigo);
    var nombre = p.responsable || u.responsables[0];
    if (!nombre || u.responsables.indexOf(nombre) < 0) throw new Error('No tienes datos propios configurados.');
    var sh = ss_().getSheetByName('Responsables'), M = norm_(p.mes);
    var r = filas_(sh).filter(function (x) { return norm_(x[0]) === M && norm_(x[1]) === norm_(nombre); })[0];
    return {
      responsable: nombre,
      km: r ? num_(r[2]) : null, partidos: r ? num_(r[3]) : null, sust: r ? num_(r[4]) : null,
      obs: r ? String(r[5] || '') : '', peajes: r ? num_(r[6]) : null,
      cerrado: ajustes_().cerrados.indexOf(M) >= 0
    };
  },

  guardarMisDatos: function (p) {
    var u = usuario_(p.codigo), aj = ajustes_();
    comprobarMes_(p.mes, aj, true, u.admin);
    var nombre = p.responsable || u.responsables[0];
    if (!nombre || u.responsables.indexOf(nombre) < 0) throw new Error('No tienes datos propios configurados.');
    return conBloqueo_(function () {
      var sh = ss_().getSheetByName('Responsables'), M = norm_(p.mes), datos = filas_(sh), fila = -1;
      for (var i = 0; i < datos.length; i++) if (norm_(datos[i][0]) === M && norm_(datos[i][1]) === norm_(nombre)) { fila = i + 2; break; }
      var valores = [[num_(p.km) == null ? '' : num_(p.km), num_(p.partidos) == null ? '' : num_(p.partidos),
        num_(p.sust) == null ? '' : num_(p.sust), String(p.obs || '').trim(), num_(p.peajes) == null ? '' : num_(p.peajes)]];
      if (fila < 0) {
        // añadir al final del bloque de ese mes
        var ultimo = -1;
        for (var j = 0; j < datos.length; j++) if (norm_(datos[j][0]) === M) ultimo = j;
        if (ultimo >= 0) { fila = ultimo + 3; sh.insertRowAfter(ultimo + 2); } else fila = sh.getLastRow() + 1;
        sh.getRange(fila, 1, 1, 2).setValues([[p.mes.toUpperCase(), nombre]]);
      }
      sh.getRange(fila, 3, 1, 5).setValues(valores);
      invalidarMes_(p.mes);
      log_(u.persona, 'Guardar mis datos', p.mes + ' · ' + nombre);
      return { ok: true };
    });
  }
};

function ejecutar_(accion, params) {
  try {
    if (!ACCIONES[accion]) throw new Error('Acción desconocida: ' + accion);
    return { ok: true, data: ACCIONES[accion](params || {}) };
  } catch (e) {
    return { ok: false, error: e && e.message ? e.message : String(e) };
  }
}

// ---------------------------------------------------------------- puntos de entrada web

/** Llamadas desde la app alojada fuera (GitHub Pages, etc.). */
function doPost(e) {
  var body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) { }
  var res = ejecutar_(body.action, body);
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

/** Abrir la URL del script en el navegador sirve la propia app. */
function doGet(e) {
  if (e && e.parameter && e.parameter.ping) {
    return ContentService.createTextOutput(JSON.stringify({ ok: true, version: VERSION_SERVIDOR })).setMimeType(ContentService.MimeType.JSON);
  }
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Incidencias Escuela 26-27')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Llamadas desde la app servida por el propio script (google.script.run). */
function apiRun(accion, paramsJson) {
  return JSON.stringify(ejecutar_(accion, JSON.parse(paramsJson || '{}')));
}

/** Menú en la hoja para Mikel. */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('App incidencias')
    .addItem('Configurar / actualizar hojas de la app', 'menuConfigurar_')
    .addItem('Crear hoja del mes siguiente', 'menuMesSiguiente_')
    .addItem('Cargar festivos del calendario 26-27', 'menuFestivos_')
    .addItem('Cargar datos de la asesoría (Generador)', 'menuAsesoria_')
    .addItem('Marcar días fijos de viaje (según km)', 'menuDiasFijos_')
    .addItem('Activar servidor despierto', 'menuDespertador_')
    .addItem('Aplicar cambios de configuración ya', 'limpiarCache_')
    .addToUi();
}
function menuDiasFijos_() { SpreadsheetApp.getUi().alert(rellenarDiasFijosDesdeKm()); }
function menuDespertador_() { SpreadsheetApp.getUi().alert(activarDespertador()); }
function menuAsesoria_() { SpreadsheetApp.getUi().alert(cargarDatosAsesoria()); }
function menuFestivos_() { SpreadsheetApp.getUi().alert(cargarFestivosCalendario()); }
function menuMesSiguiente_() {
  var ui=SpreadsheetApp.getUi(), plan=conBloqueo_(siguienteMesGestion_);
  if(!plan.mes) return ui.alert('Ya están creados todos los meses.');
  if(ui.alert('Crear '+plan.mes+' '+plan.anio+' a partir de '+plan.origen+' sin incidencias anteriores?',ui.ButtonSet.YES_NO)!==ui.Button.YES) return;
  var r=crearMesGestion_(plan.mes,plan.origen,'Administración (hoja)');
  ui.alert(r.creado?'Creada la hoja "'+plan.mes+'".':'La hoja ya existía; no se ha modificado.');
}
function menuConfigurar_() { SpreadsheetApp.getUi().alert(configurarInicial()); }
