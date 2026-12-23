const form = document.querySelector("#set-form");
const dateInput = document.querySelector("#workout-date");
const exerciseInput = form.elements.exercise;
const workoutList = document.querySelector("#workout-list");
const dataError = document.querySelector("#data-error");
const workoutStatus = document.querySelector("#workout-status");
const exerciseCard = document.querySelector("#exercise-card");
const setRow = document.querySelector("#set-row");
const inlineForm = document.querySelector("#inline-set-template").content.firstElementChild.cloneNode(true);
const inlineExercise = inlineForm.elements.exercise;

const views = document.querySelectorAll("[data-view]");
const navLinks = document.querySelectorAll(".nav-links a");
const dayFormatter = new Intl.DateTimeFormat("ca", {
  weekday: "long", day: "numeric", month: "long", timeZone: "UTC"
});
const numberFormatter = new Intl.NumberFormat("ca", { maximumSignificantDigits: 21 });

let workoutData;
let savedWorkoutJSON;
let workoutDate;
let inlineSession = null;

function showView(focusHeading) {
  const [viewId, query] = window.location.hash.slice(1).split("?");
  const selectedView = Array.from(views).find((view) => view.dataset.view === viewId) ?? views[0];
  const params = new URLSearchParams(query);

  if (exercisePicker.open) exercisePicker.close();
  if (selectedView.dataset.view !== "exercicis" && categoryManager.open) categoryManager.close();
  for (const view of views) view.hidden = view !== selectedView;
  for (const link of navLinks) {
    if (link.hash === `#${selectedView.dataset.view}`) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  }

  if (selectedView.dataset.view === "historial") renderHistory(params.get("exercici"));
  if (selectedView.dataset.view === "progres") renderProgress();
  const day = params.get("data");
  if (selectedView.dataset.view === "entrena" && isWorkoutDate(day)) {
    dateInput.value = day;
    changeDate();
  }

  if (focusHeading) {
    selectedView.querySelector("h1").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function todayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function workoutDateUtc(value) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

function formatWorkoutDay(value, formatter = dayFormatter) {
  const date = workoutDateUtc(value);
  return Number.isFinite(date.getTime())
    ? formatter.format(date)
    : value || "Tria una data";
}

function showDayLabel() {
  document.querySelector("#day-label").textContent = formatWorkoutDay(dateInput.value);
}

function showDataError(errorElement, message) {
  errorElement.textContent = message;
  errorElement.hidden = false;
  errorElement.scrollIntoView({ block: "nearest" });
}

function saveData(nextData, errorElement, invalidMessage) {
  try {
    savedWorkoutJSON = saveWorkoutData(localStorage, nextData, savedWorkoutJSON);
  } catch (error) {
    if (error instanceof WorkoutDataError) {
      showDataError(errorElement, invalidMessage);
    } else if (error instanceof WorkoutStorageConflictError) {
      showDataError(errorElement, "Les dades han canviat en una altra pestanya. Recarrega la pàgina abans de desar.");
    } else {
      showDataError(errorElement, "No s'han pogut desar els canvis. Torna-ho a provar.");
    }
    return false;
  }

  workoutData = nextData;
  errorElement.hidden = true;
  return true;
}

function saveSets(sets, errorElement) {
  return saveData({ ...workoutData, sets }, errorElement, "Comprova la data i els valors de la sèrie.");
}

function isLoggableExercise(exercise) {
  return exercise && !exercise.archived;
}

function compareDates(first, second) {
  // HTML date inputs also accept years longer than four digits.
  const a = first.replace(/^0+(?=\d)/, "");
  const b = second.replace(/^0+(?=\d)/, "");
  if (a.length !== b.length) return a.length - b.length;
  return a === b ? 0 : a > b ? 1 : -1;
}

function latestSetFor(exerciseId, date, type) {
  if (!exerciseId || !date) return undefined;

  let latest;
  for (const set of workoutData.sets) {
    if (set.exerciseId !== exerciseId || set.type !== type || compareDates(set.date, date) > 0) continue;
    if (!latest || compareDates(set.date, latest.date) >= 0) latest = set;
  }
  return latest;
}

function durationParts(total) {
  const decimal = String(total).match(/\.(\d+)$/)?.[1];
  const whole = Math.floor(total);
  return {
    minutes: Math.floor(whole / 60),
    seconds: decimal ? Number(`${whole % 60}.${decimal}`) : total % 60
  };
}

function fillSetValues(target, type, set, suggested = false) {
  target.dataset.setType = type;
  for (const field of target.querySelectorAll("[data-metric]")) {
    const metric = field.dataset.metric;
    field.hidden = metric === "duration" ? type !== "duration" : type !== "weight-reps" && type !== metric;
    for (const input of field.querySelectorAll("input")) input.disabled = field.hidden;
  }

  target.elements.weight.value = set?.weight ?? "";
  target.elements.reps.value = set?.reps ?? "";
  const time = set?.type === "duration" ? durationParts(set.durationSeconds) : {};
  target.elements.minutes.value = time.minutes ?? "";
  target.elements.seconds.value = time.seconds ?? "";
  target.querySelector(".suggestion").hidden = !suggested || !set;
}

function fillSuggestedValues(target, exercise) {
  const type = exercise?.type ?? "weight-reps";
  fillSetValues(target, type, latestSetFor(exercise?.id, workoutDate, type), true);
}

function updateBottomSuggestion() {
  const exercise = workoutData.exercises.find((entry) => entry.id === exerciseInput.value);
  fillSuggestedValues(form, exercise);
  form.querySelector('button[type="submit"]').disabled = !exercise;
  updateExercisePickerLabel(form);
}

function populateExerciseOptions(select, historicalSet) {
  select.replaceChildren(select.options[0]);
  for (const exercise of sortedByName(workoutData.exercises)) {
    if (isLoggableExercise(exercise) && (!historicalSet || exercise.type === historicalSet.type)) {
      select.add(new Option(exercise.name, exercise.id));
    }
  }

  if (historicalSet && !Array.from(select.options).some((option) => option.value === historicalSet.exerciseId)) {
    const exercise = workoutData.exercises.find((entry) => entry.id === historicalSet.exerciseId);
    const name = exercise.archived ? `${historicalSet.exerciseName} (arxivat)` : historicalSet.exerciseName;
    select.add(new Option(name, historicalSet.exerciseId));
  }
}

function refreshWorkoutCatalog() {
  closeInline();
  const previous = exerciseInput.value;
  const exercise = workoutData.exercises.find((entry) => entry.id === previous && isLoggableExercise(entry));
  populateExerciseOptions(exerciseInput);
  exerciseInput.value = exercise?.id ?? "";
  updateExercisePickerLabel(form);
  if (!exercise || exercise.type !== form.dataset.setType || !form.querySelector(".suggestion").hidden) {
    updateBottomSuggestion();
  }
  renderWorkout();
}

function refreshWorkoutCategoryIcons() {
  for (const card of workoutList.children) {
    const exercise = workoutData.exercises.find(({ id }) => id === card.dataset.exerciseId);
    renderCategoryHeading(card.querySelector("h3"), exercise.name, exerciseCategoryIcon(exercise));
  }
}

function refreshBottomSuggestion(...exerciseIds) {
  if (exerciseIds.includes(exerciseInput.value) && !form.querySelector(".suggestion").hidden) {
    updateBottomSuggestion();
  }
}

function lockOtherForms(locked) {
  document.querySelector("#set-fields").disabled = locked;
  document.querySelector("#composer-paused").hidden = !locked;
  for (const button of workoutList.querySelectorAll(".edit-set, .delete-set, .button-add-set")) {
    button.disabled = locked;
  }
}

function openInline(trigger, exerciseId, set) {
  if (inlineSession) return;
  inlineSession = { trigger, exerciseId, set };

  inlineForm.querySelector(".form-error").hidden = true;
  inlineForm.querySelector("h4").textContent = set ? "Edita la sèrie" : "Nova sèrie";
  inlineForm.querySelector(".inline-exercise").hidden = !set;
  inlineExercise.disabled = !set;

  if (set) {
    populateExerciseOptions(inlineExercise, set);
    inlineExercise.value = exerciseId;
    updateExercisePickerLabel(inlineForm);
    fillSetValues(inlineForm, set.type, set);
    const entry = trigger.closest(".set-entry");
    entry.dataset.editing = "";
    entry.prepend(inlineForm);
  } else {
    fillSuggestedValues(inlineForm, workoutData.exercises.find((exercise) => exercise.id === exerciseId));
    trigger.before(inlineForm);
    trigger.hidden = true;
  }

  trigger.setAttribute("aria-expanded", "true");
  lockOtherForms(true);
  const target = inlineForm.querySelector(".suggestion").hidden
    ? inlineForm.querySelector("input:not(:disabled)")
    : inlineForm.querySelector('button[type="submit"]');
  target.focus({ preventScroll: true });
  inlineForm.scrollIntoView({ block: "nearest" });
}

function closeInline(refocus = false) {
  if (!inlineSession) return;

  const { trigger } = inlineSession;
  inlineForm.remove();
  trigger.closest(".set-entry")?.removeAttribute("data-editing");
  trigger.hidden = false;
  trigger.setAttribute("aria-expanded", "false");
  inlineSession = null;
  lockOtherForms(false);
  if (refocus) trigger.focus();
}

function formatSet(set) {
  if (set.type === "duration") {
    const { minutes, seconds } = durationParts(set.durationSeconds);
    const clockSeconds = `${numberFormatter.format(seconds)} s`;
    return minutes ? `${numberFormatter.format(minutes)} min ${clockSeconds}` : clockSeconds;
  }
  const reps = numberFormatter.format(set.reps);
  if (set.type === "reps") return `${reps} rep.`;
  return `${numberFormatter.format(set.weight)} kg × ${reps} rep.`;
}

function createSetMetric(value, unit) {
  const metric = document.createElement("span");
  metric.className = "set-metric";
  const detail = document.createElement("span");
  detail.className = "set-unit";
  detail.textContent = unit;
  metric.append(numberFormatter.format(value), " ", detail);
  return metric;
}

function createSetEntry(set, index, groupName) {
  const entry = setRow.content.firstElementChild.cloneNode(true);
  entry.dataset.setId = set.id;
  entry.querySelector(".set-number").textContent = index + 1;
  const values = entry.querySelector(".set-values");
  if (set.type === "duration") {
    const { minutes, seconds } = durationParts(set.durationSeconds);
    if (minutes) values.append(createSetMetric(minutes, "min"), " ");
    values.append(createSetMetric(seconds, "s"));
  } else {
    if (set.type === "weight-reps") {
      const separator = document.createElement("span");
      separator.className = "set-separator";
      separator.textContent = "×";
      values.append(createSetMetric(set.weight, "kg"), " ", separator, " ");
    }
    values.append(createSetMetric(set.reps, "rep."));
  }

  if (set.exerciseName !== groupName) {
    const name = entry.querySelector(".set-name");
    name.textContent = set.exerciseName;
    name.hidden = false;
  }

  return entry;
}

function renderSet(set, index, groupName) {
  const entry = createSetEntry(set, index, groupName);
  const edit = entry.querySelector(".edit-set");
  edit.setAttribute("aria-label", `Edita la sèrie ${index + 1} de ${set.exerciseName}`);
  edit.addEventListener("click", () => openInline(edit, set.exerciseId, set));

  const remove = entry.querySelector(".delete-set");
  remove.setAttribute("aria-label", `Elimina la sèrie ${index + 1} de ${set.exerciseName}`);
  remove.addEventListener("click", () => {
    if (inlineSession || dateInput.value !== workoutDate) return;
    const errorElement = entry.closest(".exercise-card").querySelector(".exercise-error");
    const sets = workoutData.sets.filter((stored) => stored.id !== set.id);
    if (!saveSets(sets, errorElement)) return;

    refreshBottomSuggestion(set.exerciseId);
    renderWorkout();
    document.querySelector("#day-workout-heading").focus({ preventScroll: true });
    workoutStatus.textContent = `Sèrie de ${set.exerciseName} eliminada.`;
  });

  return entry;
}

function createExerciseCard(exerciseId, name, setCount, icon) {
  const card = exerciseCard.content.firstElementChild.cloneNode(true);
  card.dataset.exerciseId = exerciseId;
  renderCategoryHeading(card.querySelector("h3"), name, icon);
  card.querySelector(".exercise-set-count").textContent = setCount === 1 ? "1 sèrie" : `${setCount} sèries`;
  return card;
}

function renderExercise(exerciseId, sets) {
  const exercise = workoutData.exercises.find((entry) => entry.id === exerciseId);
  const name = exercise.name;
  const card = createExerciseCard(exerciseId, name, sets.length, exerciseCategoryIcon(exercise));

  card.querySelector(".exercise-footer").hidden = !isLoggableExercise(exercise);
  const addSet = card.querySelector(".button-add-set");
  addSet.setAttribute("aria-label", `Afegeix una sèrie de ${name}`);
  addSet.addEventListener("click", () => openInline(addSet, exerciseId));

  const setList = card.querySelector(".set-list");
  sets.forEach((set, index) => setList.append(renderSet(set, index, name)));
  return card;
}

function groupWorkoutSets(sets, date) {
  const groups = new Map();
  let setCount = 0;
  for (const set of sets) {
    if (set.date !== date) continue;
    if (!groups.has(set.exerciseId)) groups.set(set.exerciseId, []);
    groups.get(set.exerciseId).push(set);
    setCount++;
  }
  return { groups, setCount };
}

function renderDaySummary(summary, { groups, setCount }) {
  const [exercises, sets] = summary.children;
  exercises.querySelector("dd").textContent = groups.size;
  exercises.querySelector("dt").textContent = groups.size === 1 ? "Exercici" : "Exercicis";
  sets.querySelector("dd").textContent = setCount;
  sets.querySelector("dt").textContent = setCount === 1 ? "Sèrie" : "Sèries";
}

function renderWorkout() {
  const day = groupWorkoutSets(workoutData.sets, workoutDate);
  renderDaySummary(document.querySelector("#workout-summary"), day);
  workoutList.replaceChildren();
  for (const [exerciseId, sets] of day.groups) workoutList.append(renderExercise(exerciseId, sets));
}

function changeDate() {
  if (dateInput.value === workoutDate) return;

  workoutDate = dateInput.value;
  showDayLabel();
  if (!workoutData) return;

  if (exercisePicker.open) exercisePicker.close();
  closeInline();
  form.querySelector(".form-error").hidden = true;
  updateBottomSuggestion();
  renderWorkout();
}

function showLoadedWorkoutData() {
  dataError.hidden = true;
  document.querySelector("#catalog-load-error").hidden = true;
  document.querySelector("#catalog-content").hidden = false;
  lockOtherForms(false);
  document.querySelector("#workout-summary").hidden = false;
  document.querySelector("#day-workout").hidden = false;
  refreshWorkoutCatalog();
  renderCatalog();
}

function applyRestoredWorkoutData(data, json) {
  closeInline();
  closeExerciseEditor();
  closeCategoryEditor();
  form.reset();
  form.querySelector(".form-error").hidden = true;
  workoutStatus.textContent = "";
  workoutData = data;
  savedWorkoutJSON = json;
  showLoadedWorkoutData();
  showView(false);
}

function initializeWorkout() {
  workoutDate = todayDate();
  dateInput.value = workoutDate;
  showDayLabel();
  try {
    const loaded = loadWorkoutData(localStorage);
    workoutData = loaded.data;
    savedWorkoutJSON = loaded.json;
  } catch (error) {
    if (error instanceof WorkoutDataError) {
      dataError.textContent = "Les dades desades tenen un format invàlid o incompatible. S'ha desactivat l'edició per protegir el registre.";
    } else {
      dataError.textContent = "No s'han pogut carregar les dades del navegador. Recarrega la pàgina per tornar-ho a provar.";
    }
    dataError.hidden = false;
    const catalogError = document.querySelector("#catalog-load-error");
    catalogError.textContent = dataError.textContent;
    catalogError.hidden = false;
    return;
  }

  showLoadedWorkoutData();
}

function readSetValues(target, type, errorElement, previousSet) {
  if (type !== "duration") {
    const reps = target.elements.reps.valueAsNumber;
    return type === "reps" ? { reps } : { weight: target.elements.weight.valueAsNumber, reps };
  }

  const minuteInput = target.elements.minutes;
  const secondInput = target.elements.seconds;
  const minutes = minuteInput.value === "" ? 0 : minuteInput.valueAsNumber;
  const seconds = secondInput.value === "" ? 0 : secondInput.valueAsNumber;
  const previous = previousSet ? durationParts(previousSet.durationSeconds) : undefined;
  const unchanged = minutes === previous?.minutes && seconds === previous?.seconds;
  const durationSeconds = unchanged ? previousSet.durationSeconds : minutes * 60 + seconds;
  if (minuteInput.validity.badInput || secondInput.validity.badInput ||
      !Number.isInteger(minutes) || minutes < 0 || !Number.isFinite(seconds) || seconds < 0 || seconds >= 60 ||
      !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    showDataError(errorElement, "Introdueix una durada positiva amb minuts enters i segons de 0 a menys de 60.");
    return;
  }

  return { durationSeconds };
}

function persistForm(target, exerciseId, previousSet) {
  if (dateInput.value !== workoutDate) {
    changeDate();
    return;
  }

  const errorElement = target.querySelector(".form-error");
  if (!isWorkoutDate(workoutDate)) {
    showDataError(errorElement, "Tria una data vàlida.");
    dateInput.focus();
    return;
  }

  const exercise = workoutData.exercises.find((entry) => entry.id === exerciseId);
  const sameExercise = exercise && previousSet?.exerciseId === exercise.id;
  if (!sameExercise && !isLoggableExercise(exercise)) {
    showDataError(errorElement, "Tria un exercici.");
    return;
  }

  const type = previousSet?.type ?? exercise.type;
  if (!sameExercise && type !== exercise.type) {
    showDataError(errorElement, "Tria un exercici amb el mateix tipus de registre que la sèrie.");
    return;
  }

  const values = readSetValues(target, type, errorElement, previousSet);
  if (!values) return;

  const set = {
    ...previousSet,
    id: previousSet?.id ?? crypto.randomUUID(),
    date: workoutDate,
    exerciseId: exercise.id,
    exerciseName: sameExercise ? previousSet.exerciseName : exercise.name,
    type,
    ...values
  };

  const sets = previousSet
    ? workoutData.sets.map((entry) => entry.id === set.id ? set : entry)
    : [...workoutData.sets, set];

  if (!saveSets(sets, errorElement)) return;

  workoutStatus.textContent = previousSet
    ? `Canvis desats a la sèrie de ${set.exerciseName}.`
    : `Sèrie de ${set.exerciseName} afegida.`;
  return set;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!workoutData || inlineSession) return;
  if (!persistForm(form, exerciseInput.value)) return;

  updateBottomSuggestion();
  renderWorkout();
});

inlineForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!inlineSession) return;

  const { exerciseId, set: previousSet } = inlineSession;
  const set = persistForm(inlineForm, previousSet ? inlineExercise.value : exerciseId, previousSet);
  if (!set) return;

  closeInline();
  refreshBottomSuggestion(exerciseId, set.exerciseId);
  renderWorkout();

  if (previousSet) {
    const entry = Array.from(workoutList.querySelectorAll(".set-entry"))
      .find((row) => row.dataset.setId === set.id);
    entry?.querySelector(".edit-set").focus();
  } else {
    const card = Array.from(workoutList.querySelectorAll(".exercise-card"))
      .find((entry) => entry.dataset.exerciseId === set.exerciseId);
    card?.querySelector(".button-add-set").focus();
  }
});

inlineForm.querySelector(".cancel-inline").addEventListener("click", () => closeInline(true));

dateInput.addEventListener("change", changeDate);
document.querySelector("#today").addEventListener("click", () => {
  dateInput.value = todayDate();
  changeDate();
});

exerciseInput.addEventListener("change", updateBottomSuggestion);
for (const target of [form, inlineForm]) {
  const suggestion = target.querySelector(".suggestion");
  for (const field of target.querySelectorAll("[data-metric] input")) {
    field.addEventListener("input", () => { suggestion.hidden = true; });
  }
}

window.addEventListener("hashchange", () => showView(true));
initializeExercisePicker(form, inlineForm);
initializeCatalog();
initializeWorkout();
showView(false);
