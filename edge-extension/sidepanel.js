const toggleConfigBtn = document.getElementById("toggleConfigBtn");
const configSection = document.getElementById("configSection");
const webAppUrlInput = document.getElementById("webAppUrl");
const wspNameInput = document.getElementById("wspName");
const saveConfigBtn = document.getElementById("saveConfigBtn");
const wspBadge = document.getElementById("wspBadge");

const consultaForm = document.getElementById("consultaForm");
const dniInput = document.getElementById("dni");
const nombreInput = document.getElementById("nombre");
const telefonoInput = document.getElementById("telefono");

const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("fileInput");
const previewList = document.getElementById("previewList");

const sendAllBtn = document.getElementById("sendAllBtn");
const saveSheetOnlyBtn = document.getElementById("saveSheetOnlyBtn");
const statusMsg = document.getElementById("statusMsg");

let attachedImages = []; // { name, mimeType, dataBase64, dataUrl }

// Cargar configuración guardada en este perfil de Edge
chrome.storage.local.get(["webAppUrl", "wspName"], (res) => {
  if (res.webAppUrl) webAppUrlInput.value = res.webAppUrl;
  if (res.wspName) {
    wspNameInput.value = res.wspName;
    wspBadge.textContent = "WSP: " + res.wspName;
  } else {
    configSection.classList.remove("hidden");
  }
});

toggleConfigBtn.addEventListener("click", () => {
  configSection.classList.toggle("hidden");
});

saveConfigBtn.addEventListener("click", () => {
  const webAppUrl = webAppUrlInput.value.trim();
  const wspName = wspNameInput.value.trim();

  chrome.storage.local.set({ webAppUrl, wspName }, () => {
    wspBadge.textContent = wspName ? "WSP: " + wspName : "WSP: Sin configurar";
    configSection.classList.add("hidden");
    showStatus("Configuración guardada para este perfil.", "success");
  });
});

// Manejo de imágenes (clic, drag & drop, Ctrl+V)
dropZone.addEventListener("click", () => fileInput.click());

fileInput.addEventListener("change", (e) => {
  handleFiles(e.target.files);
  fileInput.value = "";
});

dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZone.classList.add("dragover");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("dragover");
});

dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("dragover");
  handleFiles(e.dataTransfer.files);
});

document.addEventListener("paste", (e) => {
  const items = e.clipboardData && e.clipboardData.items;
  if (!items) return;
  const files = [];
  for (const item of items) {
    if (item.type.startsWith("image/")) {
      const file = item.getAsFile();
      if (file) files.push(file);
    }
  }
  if (files.length > 0) {
    handleFiles(files);
  }
});

function handleFiles(fileList) {
  for (const file of fileList) {
    const isImage = file.type.startsWith("image/");
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isImage && !isPdf) continue;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      const base64 = dataUrl.split(",")[1];
      attachedImages.push({
        name: file.name || (isPdf ? `archivo_${attachedImages.length + 1}.pdf` : `imagen_${attachedImages.length + 1}.png`),
        mimeType: isPdf ? "application/pdf" : file.type,
        dataBase64: base64,
        dataUrl,
        isPdf
      });
      renderPreviews();
    };
    reader.readAsDataURL(file);
  }
}

function renderPreviews() {
  previewList.innerHTML = "";
  attachedImages.forEach((file, index) => {
    const item = document.createElement("div");
    item.className = "preview-item";

    if (file.isPdf) {
      const pdfEl = document.createElement("div");
      pdfEl.className = "preview-pdf";
      pdfEl.textContent = "PDF\n" + file.name.slice(0, 12);
      pdfEl.title = file.name;
      item.appendChild(pdfEl);
    } else {
      const imageEl = document.createElement("img");
      imageEl.src = file.dataUrl;
      item.appendChild(imageEl);
    }

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "preview-remove";
    removeBtn.textContent = "×";
    removeBtn.addEventListener("click", () => {
      attachedImages.splice(index, 1);
      renderPreviews();
    });

    item.appendChild(removeBtn);
    previewList.appendChild(item);
  });
}

// Envío de datos
consultaForm.addEventListener("submit", (e) => {
  e.preventDefault();
  enviarDatos({ guardarSheet: true, enviarMail: true });
});

saveSheetOnlyBtn.addEventListener("click", () => {
  if (!consultaForm.reportValidity()) return;
  enviarDatos({ guardarSheet: true, enviarMail: false });
});

async function enviarDatos({ guardarSheet, enviarMail }) {
  const { webAppUrl, wspName } = await chrome.storage.local.get(["webAppUrl", "wspName"]);

  if (!webAppUrl) {
    configSection.classList.remove("hidden");
    showStatus("Primero pegá la URL de Google Apps Script en Configuración (⚙️).", "error");
    return;
  }

  const payload = {
    dni: dniInput.value.trim(),
    nombre: nombreInput.value.trim(),
    telefono: telefonoInput.value.trim(),
    wsp: wspName || "Sin especificar",
    guardarSheet,
    enviarMail,
    imagenes: enviarMail
      ? attachedImages.map(({ name, mimeType, dataBase64 }) => ({ name, mimeType, dataBase64 }))
      : []
  };

  setLoading(true);
  showStatus("Enviando...", "info");

  try {
    // Se usa text/plain para evitar preflight CORS con Google Apps Script
    const response = await fetch(webAppUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });

    const result = await response.json();
    if (!result.ok) {
      throw new Error(result.error || "Error desconocido en Apps Script");
    }

    showStatus("✅ " + (result.mensaje || "Listo!"), "success");
    limpiarFormulario();
  } catch (err) {
    showStatus("❌ Error: " + err.message, "error");
  } finally {
    setLoading(false);
  }
}

function limpiarFormulario() {
  dniInput.value = "";
  nombreInput.value = "";
  telefonoInput.value = "";
  attachedImages = [];
  renderPreviews();
  dniInput.focus();
}

function setLoading(isLoading) {
  sendAllBtn.disabled = isLoading;
  saveSheetOnlyBtn.disabled = isLoading;
}

function showStatus(msg, type) {
  statusMsg.textContent = msg;
  statusMsg.className = "status " + type;
}
