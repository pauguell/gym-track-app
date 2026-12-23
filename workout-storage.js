const WORKOUT_DATA_KEY = "gymTrackData";
const LEGACY_SETS_KEY = "gymTrackSets";
const SCHEMA_VERSION = 1;
const SET_TYPES = ["weight-reps", "reps", "duration"];
const CATEGORY_ICONS = Object.freeze({
  chest: "Pit", back: "Esquena", shoulders: "Espatlles", biceps: "Bíceps",
  triceps: "Tríceps", forearms: "Avantbraços", abs: "Abdominals", glutes: "Glutis",
  quadriceps: "Quàdriceps", hamstrings: "Isquiotibials", calves: "Bessons", "full-body": "Cos sencer",
  strength: "Força", cardio: "Cardio", endurance: "Resistència", mobility: "Mobilitat",
  functional: "Funcional", running: "Córrer", cycling: "Bicicleta", warmup: "Escalfament", other: "Altres"
});

class WorkoutDataError extends Error {}
class WorkoutStorageConflictError extends Error {}

function createWorkoutData() {
  const exercises = [
    { id: "lat-raise", name: "Elevacions Laterals" },
    { id: "bench-press", name: "Press de banca" },
    { id: "deadlift", name: "Pes mort" }
  ].map((exercise) => ({
    ...exercise,
    categoryId: null,
    type: "weight-reps",
    archived: false
  }));

  return { schemaVersion: SCHEMA_VERSION, categories: [], exercises, sets: [] };
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNonEmptyText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isCategoryIcon(key) {
  return typeof key === "string" && Object.hasOwn(CATEGORY_ICONS, key);
}

function isWorkoutDate(value) {
  const parts = typeof value === "string" && /^(\d{4,})-(\d{2})-(\d{2})$/.exec(value);
  if (!parts || (parts[1].length > 4 && parts[1].startsWith("0"))) return false;
  const year = Number(parts[1]);
  if (year === 0) return false;
  const month = Number(parts[2]);
  const day = Number(parts[3]);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function validateRecords(records, isValid) {
  if (!Array.isArray(records)) throw new WorkoutDataError("Expected an array.");

  const ids = new Set();
  for (const record of records) {
    if (!isRecord(record) || !isNonEmptyText(record.id) || ids.has(record.id) || !isValid(record)) {
      throw new WorkoutDataError("Invalid record or duplicate ID.");
    }
    ids.add(record.id);
  }
  return ids;
}

function hasValidSetValues(set) {
  if (set.type === "duration") {
    return Number.isFinite(set.durationSeconds) && set.durationSeconds > 0 &&
      !Object.hasOwn(set, "weight") && !Object.hasOwn(set, "reps");
  }

  if (!Number.isInteger(set.reps) || set.reps <= 0 || Object.hasOwn(set, "durationSeconds")) {
    return false;
  }

  if (set.type === "weight-reps") {
    return Number.isFinite(set.weight) && set.weight >= 0;
  }

  return set.type === "reps" && !Object.hasOwn(set, "weight");
}

function validateWorkoutData(data) {
  if (!isRecord(data) || data.schemaVersion !== SCHEMA_VERSION) {
    throw new WorkoutDataError("Unsupported workout data schema.");
  }

  const categoryIds = validateRecords(data.categories, (category) =>
    isNonEmptyText(category.name) && (!Object.hasOwn(category, "icon") || isCategoryIcon(category.icon))
  );
  const exerciseIds = validateRecords(data.exercises, (exercise) =>
    isNonEmptyText(exercise.name) &&
    (exercise.categoryId === null || categoryIds.has(exercise.categoryId)) &&
    SET_TYPES.includes(exercise.type) &&
    typeof exercise.archived === "boolean"
  );
  validateRecords(data.sets, (set) =>
    isWorkoutDate(set.date) &&
    exerciseIds.has(set.exerciseId) &&
    isNonEmptyText(set.exerciseName) &&
    hasValidSetValues(set)
  );
}

function parseStoredData(json) {
  try {
    return JSON.parse(json);
  } catch {
    throw new WorkoutDataError("Invalid stored JSON.");
  }
}

function migrateLegacySets(legacySets) {
  if (!Array.isArray(legacySets)) throw new WorkoutDataError("Invalid legacy sets.");

  const data = createWorkoutData();
  const exerciseIds = new Set(data.exercises.map((exercise) => exercise.id));

  data.sets = legacySets.map((set) => {
    if (!isRecord(set)) throw new WorkoutDataError("Invalid legacy set.");

    if (!exerciseIds.has(set.exercise)) {
      data.exercises.push({
        id: set.exercise,
        name: set.exerciseName,
        categoryId: null,
        type: "weight-reps",
        archived: true
      });
      exerciseIds.add(set.exercise);
    }

    return {
      id: set.id,
      date: set.date,
      exerciseId: set.exercise,
      exerciseName: set.exerciseName,
      type: "weight-reps",
      weight: set.weight,
      reps: set.reps
    };
  });

  return data;
}

function saveWorkoutData(storage, data, previousJSON) {
  validateWorkoutData(data);
  const json = JSON.stringify(data);

  // Avoid replacing a snapshot that changed since it was loaded.
  if (storage.getItem(WORKOUT_DATA_KEY) !== previousJSON) {
    throw new WorkoutStorageConflictError();
  }

  storage.setItem(WORKOUT_DATA_KEY, json);
  return json;
}

function loadWorkoutData(storage) {
  const json = storage.getItem(WORKOUT_DATA_KEY);
  if (json !== null) {
    const data = parseStoredData(json);
    validateWorkoutData(data);
    return { data, json };
  }

  const legacyJSON = storage.getItem(LEGACY_SETS_KEY);
  if (legacyJSON === null) return { data: createWorkoutData(), json: null };

  const data = migrateLegacySets(parseStoredData(legacyJSON));
  return { data, json: saveWorkoutData(storage, data, null) };
}
