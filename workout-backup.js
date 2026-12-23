const WORKOUT_BACKUP_FORMAT = "gym-track-backup";
const WORKOUT_RECOVERY_KEY = "gymTrackRestoreBackup";
const WORKOUT_RECOVERY_RESERVE_KEY = "gymTrackRestoreBackupReserve";
const WORKOUT_EXPORT_DATE_KEY = "gymTrackLastExportAt";

class WorkoutBackupError extends Error {}
class WorkoutRecoveryError extends Error {}

function isBackupTimestamp(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value;
}

function serializeWorkoutBackup(data, exportedAt) {
  validateWorkoutData(data);
  if (!isBackupTimestamp(exportedAt)) throw new WorkoutBackupError("Invalid export date.");
  return JSON.stringify({ format: WORKOUT_BACKUP_FORMAT, schemaVersion: SCHEMA_VERSION, exportedAt, data }, null, 2);
}

function parseWorkoutBackup(text) {
  const backup = parseStoredData(text);
  if (!isRecord(backup) || backup.format !== WORKOUT_BACKUP_FORMAT ||
      backup.schemaVersion !== SCHEMA_VERSION || !isBackupTimestamp(backup.exportedAt)) {
    throw new WorkoutBackupError("Unsupported backup format.");
  }
  validateWorkoutData(backup.data);
  return backup;
}

function workoutBackupSummary(data) {
  return {
    days: new Set(data.sets.map((set) => set.date)).size,
    sets: data.sets.length,
    exercises: data.exercises.length,
    categories: data.categories.length
  };
}

function readWorkoutSnapshot(storage) {
  return { json: storage.getItem(WORKOUT_DATA_KEY), legacy: storage.getItem(LEGACY_SETS_KEY) };
}

function assertWorkoutSnapshot(storage, expected) {
  const current = readWorkoutSnapshot(storage);
  if (current.json !== expected.json || current.legacy !== expected.legacy) {
    throw new WorkoutStorageConflictError();
  }
}

function workoutDataFromSnapshot({ json, legacy }) {
  const data = json !== null ? parseStoredData(json)
    : legacy === null ? createWorkoutData() : migrateLegacySets(parseStoredData(legacy));
  validateWorkoutData(data);
  return data;
}

function latestWorkoutRecovery(storage) {
  let latest;
  for (const key of [WORKOUT_RECOVERY_KEY, WORKOUT_RECOVERY_RESERVE_KEY]) {
    const raw = storage.getItem(key);
    if (raw === null) continue;

    let copy;
    try {
      copy = parseStoredData(raw);
    } catch (error) {
      if (error instanceof WorkoutDataError) continue;
      throw error;
    }
    if (!isRecord(copy) || !isBackupTimestamp(copy.capturedAt) ||
        (copy.json !== null && typeof copy.json !== "string") ||
        (copy.legacy !== null && typeof copy.legacy !== "string")) continue;
    if (!latest || copy.capturedAt >= latest.copy.capturedAt) latest = { key, raw, copy };
  }
  return latest;
}

function readWorkoutRecovery(storage) {
  return latestWorkoutRecovery(storage)?.copy ?? null;
}

function removeRecoveryIfUnchanged(storage, obsolete, retained) {
  try {
    if (storage.getItem(retained.key) === retained.raw && storage.getItem(obsolete.key) === obsolete.raw) {
      storage.removeItem(obsolete.key);
    }
  } catch {
    // Both snapshots can remain if cleanup is unavailable.
  }
}

function restoreWorkoutBackup(storage, data, expected, capturedAt) {
  validateWorkoutData(data);
  if (!isBackupTimestamp(capturedAt)) throw new WorkoutRecoveryError("Invalid recovery date.");
  assertWorkoutSnapshot(storage, expected);

  const previous = latestWorkoutRecovery(storage);
  const key = previous?.key === WORKOUT_RECOVERY_KEY ? WORKOUT_RECOVERY_RESERVE_KEY : WORKOUT_RECOVERY_KEY;
  const raw = JSON.stringify({ capturedAt, id: crypto.randomUUID(), json: expected.json,
    legacy: expected.json === null ? expected.legacy : null });
  const next = { key, raw };
  try {
    storage.setItem(key, raw);
    if (storage.getItem(key) !== raw) throw new WorkoutRecoveryError();
  } catch {
    if (previous) removeRecoveryIfUnchanged(storage, next, previous);
    throw new WorkoutRecoveryError("Unable to write and verify the recovery copy.");
  }

  let json;
  try {
    assertWorkoutSnapshot(storage, expected);
    json = saveWorkoutData(storage, data, expected.json);
  } catch (error) {
    if (previous) removeRecoveryIfUnchanged(storage, next, previous);
    throw error;
  }

  if (previous) removeRecoveryIfUnchanged(storage, previous, next);
  return json;
}
