// ============================================================================
// CONFIGURACIÓN — Editá estas dos líneas antes de publicar
// ============================================================================
const EMAIL_DESTINO = "tu-correo-destino@gmail.com"; // <-- Poné acá el mail fijo donde enviás las consultas
const HOJA_PRECALIFICADOS = "Precalificados"; // <-- Hoja cuando solo guardás (sin enviar mail)
const HOJA_EN_EVALUACION = "En evaluación";   // <-- Hoja cuando enviás por Gmail

// ============================================================================
// NO HACE FALTA EDITAR DEBAJO DE ESTA LÍNEA
// ============================================================================

// Ejecutá esta función UNA VEZ desde el editor de Apps Script para autorizar permisos de Sheets y Gmail
function autorizarPermisos() {
  SpreadsheetApp.getActiveSpreadsheet().getName();
  GmailApp.getAliases();
}

function doPost(e) {
  try {
    const raw = e.postData && e.postData.contents ? e.postData.contents : "{}";
    const data = JSON.parse(raw);

    const dni = (data.dni || "").toString().trim();
    const nombre = (data.nombre || "").toString().trim();
    const telefono = (data.telefono || "").toString().trim();
    const wsp = (data.wsp || "").toString().trim();
    const guardarSheet = data.guardarSheet !== false;
    const enviarMail = data.enviarMail !== false;
    const imagenes = Array.isArray(data.imagenes) ? data.imagenes : [];

    const resultados = [];

    // 1. Guardar en Google Sheets (según si se envía por Gmail o solo se guarda)
    if (guardarSheet) {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const nombreHojaDestino = enviarMail ? HOJA_EN_EVALUACION : HOJA_PRECALIFICADOS;
      const sheet = ss.getSheetByName(nombreHojaDestino);
      if (!sheet) {
        throw new Error("No se encontró la hoja: " + nombreHojaDestino);
      }

      const fechaHora = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm");
      // Columnas: Fecha | Nombre y Apellido | Documento | Celular | Estado | Observaciones | Celular/CBU
      sheet.appendRow([fechaHora, nombre, dni, telefono, "Paso2", "", wsp]);
      resultados.push("Guardado en '" + nombreHojaDestino + "'");
    }

    // 2. Enviar por Gmail
    if (enviarMail) {
      if (!EMAIL_DESTINO || EMAIL_DESTINO === "tu-correo-destino@gmail.com") {
        throw new Error("Falta configurar EMAIL_DESTINO en el script de Google Apps Script.");
      }

      const asunto = dni + " - " + nombre + " nueva consulta";
      const cuerpo = [
        "Nueva consulta precalificada:",
        "",
        "• Nombre y Apellido: " + nombre,
        "• DNI: " + dni,
        "• Teléfono: " + (telefono || "-"),
        "• WhatsApp: " + (wsp || "-")
      ].join("\n");

      const adjuntos = imagenes.map(function (img, idx) {
        const bytes = Utilities.base64Decode(img.dataBase64);
        const mime = img.mimeType || "image/png";
        const fileName = img.name || ("imagen_" + (idx + 1) + ".png");
        return Utilities.newBlob(bytes, mime, fileName);
      });

      GmailApp.sendEmail(EMAIL_DESTINO, asunto, cuerpo, {
        attachments: adjuntos
      });
      resultados.push("Mail enviado");
    }

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, mensaje: resultados.join(" y ") }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
