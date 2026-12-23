const APP_VERSION = "0.2.0";
const settingsDialog = document.querySelector("#settings-dialog");
const settingsError = document.querySelector("#settings-error");
const settingsStatus = document.querySelector("#settings-status");
const importFile = document.querySelector("#import-workout");
const chooseImport = document.querySelector("#choose-import");
const importFilename = document.querySelector("#import-filename");
const importPreview = document.querySelector("#import-preview");
const restoreAcknowledgement = document.querySelector("#restore-acknowledgement");
const restoreButton = document.querySelector("#confirm-restore");
const settingsDateFormatter = new Intl.DateTimeFormat("ca", { dateStyle: "medium", timeStyle: "short" });

let settingsSnapshot;
let pendingBackup;
let importSequence = 0;
let sessionExportDate;

function showSettingsStatus(message) {
  settingsStatus.textContent = message;
  settingsStatus.hidden = false;
  settingsStatus.scrollIntoView({ block: "nearest" });
}

function showSettingsError(error, fallback) {
  const message = error instanceof WorkoutStorageConflictError
    ? "Les dades han canviat en una altra pestanya. Torna a obrir Configuració per veure l’estat actual."
    : fallback;
  settingsStatus.hidden = true;
  showDataError(settingsError, message);
}

function showBackupCounts(container, data) {
  const counts = data ? workoutBackupSummary(data) : {};
  for (const field of container.querySelectorAll("[data-count]")) {
    const count = counts[field.dataset.count];
    field.textContent = count === undefined ? "—" : numberFormatter.format(count);
  }
}

function showLastExport() {
  let saved;
  try {
    const value = localStorage.getItem(WORKOUT_EXPORT_DATE_KEY);
    if (isBackupTimestamp(value)) saved = value;
  } catch {
    // Keep the in-session date if storage is unavailable.
  }
  const latest = saved && saved > (sessionExportDate ?? "") ? saved : sessionExportDate;
  const label = document.querySelector("#last-export");
  label.hidden = !latest;
  if (latest) label.textContent = `Última exportació iniciada · ${settingsDateFormatter.format(new Date(latest))}`;
}

function showRecoveryDetails() {
  let recovery;
  try {
    recovery = readWorkoutRecovery(localStorage);
  } catch {
    recovery = null;
  }
  document.querySelector("#prior-recovery").hidden = !recovery;
  if (recovery) {
    document.querySelector("#prior-recovery-date").textContent =
      `Còpia prèvia verificada · ${settingsDateFormatter.format(new Date(recovery.capturedAt))}`;
  }
}

function refreshSettings() {
  settingsSnapshot = undefined;
  let data;
  try {
    settingsSnapshot = readWorkoutSnapshot(localStorage);
    data = workoutDataFromSnapshot(settingsSnapshot);
  } catch (error) {
    const message = settingsSnapshot
      ? "Les dades actuals tenen un format invàlid. Pots restaurar una còpia vàlida si el navegador pot conservar les dades prèvies."
      : "El navegador no ha permès consultar les dades locals.";
    showSettingsError(error, message);
  }
  showBackupCounts(document.querySelector("#settings-counts"), data);
  document.querySelector("#export-workout").disabled = !data;
  document.querySelector("#download-before-restore").disabled = !data;
  importFile.disabled = !settingsSnapshot;
  chooseImport.disabled = !settingsSnapshot;
  showLastExport();
  showRecoveryDetails();
}

function startSettingsDownload(json, filename, exportedAt, message) {
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  sessionExportDate = exportedAt;
  try {
    localStorage.setItem(WORKOUT_EXPORT_DATE_KEY, exportedAt);
  } catch {
    message += " El navegador no ha pogut desar la data de l’exportació.";
  }
  showLastExport();
  showSettingsStatus(message);
}

function downloadCurrentWorkout() {
  settingsError.hidden = true;
  try {
    assertWorkoutSnapshot(localStorage, settingsSnapshot);
    const data = workoutDataFromSnapshot(settingsSnapshot);
    const exportedAt = new Date().toISOString();
    startSettingsDownload(serializeWorkoutBackup(data, exportedAt), `gym-track-backup-${todayDate()}.json`,
      exportedAt, "S’ha iniciat la descàrrega de la còpia.");
  } catch (error) {
    showSettingsError(error, "No s’ha pogut preparar la còpia de les dades actuals.");
  }
}

function downloadWorkoutRecovery() {
  settingsError.hidden = true;
  try {
    const recovery = readWorkoutRecovery(localStorage);
    if (!recovery) throw new WorkoutRecoveryError();
    const exportedAt = new Date().toISOString();
    let data;
    try {
      data = workoutDataFromSnapshot(recovery);
    } catch (error) {
      if (!(error instanceof WorkoutDataError)) throw error;
    }

    if (data) {
      startSettingsDownload(serializeWorkoutBackup(data, exportedAt), `gym-track-backup-${todayDate()}.json`,
        exportedAt, "S’ha iniciat la descàrrega de la còpia prèvia.");
    } else {
      const raw = JSON.stringify({ format: "gym-track-recovery-raw", ...recovery }, null, 2);
      startSettingsDownload(raw, `gym-track-recovery-${todayDate()}.json`, exportedAt,
        "S’ha iniciat la descàrrega de les dades prèvies en brut per a la recuperació manual.");
    }
  } catch (error) {
    showSettingsError(error, "No s’ha pogut llegir o descarregar la còpia prèvia.");
  }
}

function clearImport(clearFile = true) {
  importSequence++;
  pendingBackup = undefined;
  importPreview.hidden = true;
  restoreAcknowledgement.checked = false;
  restoreButton.disabled = true;
  if (clearFile) {
    importFile.value = "";
    importFilename.textContent = "Cap fitxer seleccionat";
  }
}

async function previewWorkoutBackup() {
  const file = importFile.files[0];
  clearImport(false);
  settingsError.hidden = true;
  settingsStatus.hidden = true;
  importFilename.textContent = file?.name ?? "Cap fitxer seleccionat";
  if (!file) return;

  const sequence = importSequence;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
    if (sequence !== importSequence) return;
    pendingBackup = parseWorkoutBackup(text);
  } catch (error) {
    if (sequence !== importSequence) return;
    const message = error instanceof WorkoutBackupError
      ? "El format, la versió o la data de la còpia no són compatibles amb Gym Track."
      : "No s’ha pogut llegir el JSON o el fitxer conté registres invàlids. Les dades actuals es conserven.";
    showSettingsError(error, message);
    return;
  }

  document.querySelector("#backup-export-date").textContent =
    `Exportada el ${settingsDateFormatter.format(new Date(pendingBackup.exportedAt))}`;
  showBackupCounts(document.querySelector("#import-counts"), pendingBackup.data);
  importPreview.hidden = false;
}

function confirmWorkoutRestore() {
  if (!pendingBackup || !restoreAcknowledgement.checked) return;
  settingsError.hidden = true;
  settingsStatus.hidden = true;

  const { data } = pendingBackup;
  let json;
  try {
    json = restoreWorkoutBackup(localStorage, data, settingsSnapshot, new Date().toISOString());
  } catch (error) {
    const message = error instanceof WorkoutRecoveryError
      ? "No s’ha pogut crear i verificar la còpia prèvia. Les dades actuals es conserven."
      : "No s’ha pogut restaurar la còpia. Comprova l’espai disponible al navegador. Les dades actuals es conserven.";
    showSettingsError(error, message);
    restoreAcknowledgement.checked = false;
    restoreButton.disabled = true;
    showRecoveryDetails();
    return;
  }

  applyRestoredWorkoutData(data, json);
  clearImport();
  refreshSettings();
  showSettingsStatus("Còpia restaurada. La còpia prèvia està disponible per descarregar.");
}

document.querySelector("#settings-version").textContent = APP_VERSION;
document.querySelector("#open-settings").addEventListener("click", () => {
  settingsError.hidden = true;
  settingsStatus.hidden = true;
  clearImport();
  settingsDialog.showModal();
  refreshSettings();
});
document.querySelector("#close-settings").addEventListener("click", () => settingsDialog.close());
settingsDialog.addEventListener("close", () => {
  if (!settingsDialog.open) clearImport();
});
document.querySelector("#export-workout").addEventListener("click", downloadCurrentWorkout);
document.querySelector("#download-before-restore").addEventListener("click", downloadCurrentWorkout);
document.querySelector("#download-recovery").addEventListener("click", downloadWorkoutRecovery);
chooseImport.addEventListener("click", () => importFile.click());
importFile.addEventListener("change", previewWorkoutBackup);
restoreAcknowledgement.addEventListener("change", () => { restoreButton.disabled = !restoreAcknowledgement.checked; });
restoreButton.addEventListener("click", confirmWorkoutRestore);
document.querySelector("#cancel-restore").addEventListener("click", () => {
  clearImport();
  settingsError.hidden = true;
  settingsStatus.hidden = true;
  chooseImport.focus();
});
