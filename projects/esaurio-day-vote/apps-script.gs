/**
 * e·Saurio Day · Votación — backend en Google Sheets
 *
 * 1. Creá una Google Sheet vacía.
 * 2. Extensiones → Apps Script. Borrá lo que haya y pegá este archivo.
 * 3. Implementar → Nueva implementación → Tipo: Aplicación web.
 *      Ejecutar como: Yo · Quién tiene acceso: Cualquier persona.
 * 4. Copiá la URL (termina en /exec) y pegala en config.js → scriptUrl.
 *
 * Se crean solas dos pestañas:
 *  - "Cantantes": cargá en la columna A el nombre y en la B la canción
 *    (opcional), a medida que se anotan. La landing lo lee en vivo.
 *  - "Votos": Fecha · Voto · Dispositivo.
 * "Dispositivo" es un código aleatorio generado en el celular: sirve para
 * no contar dos veces el mismo teléfono, no identifica a nadie.
 */

const SHEET_NAME = 'Votos';
const CANTANTES = 'Cantantes';
const VOTACION_ABIERTA = true; // poné false para cerrar la votación

function doGet() {
  return json(Object.assign({ ok: true, abierta: VOTACION_ABIERTA, personas: cantantes() }, resultados()));
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const voto = limpiar(body.voto, 80);
    const device = limpiar(body.device, 64);

    if (!VOTACION_ABIERTA) return json(Object.assign({ ok: false, error: 'cerrada' }, resultados()));
    if (!voto) return json({ ok: false, error: 'vacio' });

    const sh = hoja();
    const last = sh.getLastRow();
    if (device && last > 1) {
      const devices = sh.getRange(2, 3, last - 1, 1).getValues().map(function (r) { return r[0]; });
      if (devices.indexOf(device) > -1) {
        return json(Object.assign({ ok: false, error: 'ya_voto' }, resultados()));
      }
    }

    sh.appendRow([new Date(), voto, device]);
    return json(Object.assign({ ok: true }, resultados()));
  } catch (err) {
    return json({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function resultados() {
  const sh = hoja();
  const last = sh.getLastRow();
  const counts = {};
  let total = 0;
  if (last > 1) {
    sh.getRange(2, 2, last - 1, 1).getValues().forEach(function (r) {
      const v = String(r[0]).replace(/^'/, '');
      if (!v) return;
      counts[v] = (counts[v] || 0) + 1;
      total++;
    });
  }
  return { counts: counts, total: total };
}

function cantantes() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(CANTANTES);
  if (!sh) {
    sh = ss.insertSheet(CANTANTES);
    sh.appendRow(['Nombre', 'Canción']);
    sh.setFrozenRows(1);
  }
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 2).getValues()
    .map(function (r) { return { nombre: String(r[0]).trim(), detalle: String(r[1]).trim() }; })
    .filter(function (p) { return p.nombre; });
}

function hoja() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(['Fecha', 'Voto', 'Dispositivo']);
    sh.setFrozenRows(1);
  }
  return sh;
}

// Recorta y evita que un texto se interprete como fórmula en la hoja.
function limpiar(v, max) {
  let s = String(v == null ? '' : v).trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
