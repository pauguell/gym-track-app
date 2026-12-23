const exercisePicker = document.querySelector("#exercise-picker");
const pickerSearch = document.querySelector("#picker-search");
const pickerChips = document.querySelector("#picker-category-chips");
const pickerList = document.querySelector("#picker-list");

let pickerSession;
let pickerCategory = "";

function updateExercisePickerLabel(target) {
  const select = target.elements.exercise;
  const button = target.querySelector(".exercise-picker-trigger");
  const name = select.value ? select.selectedOptions[0].textContent : "Tria un exercici";
  button.textContent = name;
  button.setAttribute("aria-label", select.value ? `Exercici · ${name}. Canvia l’exercici` : name);
}

function renderPickerExercises() {
  const { candidates, status, selectedId, onSelect } = pickerSession;
  const matches = filterExercises(candidates, pickerSearch.value, pickerCategory, status);
  const categories = new Map(workoutData.categories.map(({ id, name }) => [id, name]));
  const options = matches.map((exercise) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "picker-option";
    if (selectedId === exercise.id) button.setAttribute("aria-current", "true");
    const name = document.createElement("strong");
    name.textContent = exercise.name;
    const details = document.createElement("small");
    const archived = exercise.archived ? " · Arxivat" : "";
    details.textContent = `${categories.get(exercise.categoryId) ?? "Sense categoria"} · ${RECORD_TYPE_LABELS[exercise.type]}${archived}`;
    button.append(name, details);
    button.addEventListener("click", () => {
      onSelect(exercise);
      exercisePicker.close();
    });
    item.append(button);
    return item;
  });
  pickerList.replaceChildren(...options);
  document.querySelector("#picker-empty").hidden = options.length > 0;
  document.querySelector(".picker-results").scrollTop = 0;
}

function openExercisePicker(trigger, { candidates, selectedId, status = "active", onSelect }) {
  if (trigger.matches(":disabled") || exercisePicker.open) return;

  pickerSession = { trigger, candidates, selectedId, status, onSelect };
  pickerCategory = "";
  pickerSearch.value = "";
  renderCategoryChips(pickerChips, pickerCategory, (key) => {
    pickerCategory = key;
    renderPickerExercises();
  });
  renderPickerExercises();
  exercisePicker.showModal();
}

function initializeExercisePicker(...forms) {
  for (const target of forms) {
    const button = target.querySelector(".exercise-picker-trigger");
    target.elements.exercise.addEventListener("change", () => updateExercisePickerLabel(target));
    button.addEventListener("click", () => {
      const select = target.elements.exercise;
      const ids = new Set(Array.from(select.options, (option) => option.value));
      openExercisePicker(button, {
        candidates: workoutData.exercises.filter((exercise) => ids.has(exercise.id)),
        selectedId: select.value,
        onSelect(exercise) {
          if (select.value === exercise.id) return;
          select.value = exercise.id;
          select.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });
    });
  }

  pickerSearch.addEventListener("input", renderPickerExercises);
  pickerSearch.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || pickerList.children.length !== 1) return;
    event.preventDefault();
    pickerList.querySelector("button").click();
  });
  document.querySelector("#close-exercise-picker").addEventListener("click", () => exercisePicker.close());
  exercisePicker.addEventListener("close", () => {
    pickerSession?.trigger.focus({ preventScroll: true });
  });
}
