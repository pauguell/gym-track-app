const RECORD_TYPE_LABELS = {
  "weight-reps": "Pes + repeticions",
  reps: "Només repeticions",
  duration: "Durada"
};
const catalogRow = document.querySelector("#catalog-row");
const catalogList = document.querySelector("#catalog-list");
const catalogSearch = document.querySelector("#catalog-search");
const catalogChips = document.querySelector("#catalog-category-chips");
const archiveFilter = document.querySelector("#catalog-status-filter");
const filterToggle = document.querySelector("#catalog-filter-toggle");
const catalogStatus = document.querySelector("#catalog-status");
const exerciseEditor = document.querySelector("#exercise-editor");
const exerciseEditorSlot = document.querySelector("#exercise-editor-slot");
const categoryEditor = document.querySelector("#category-editor");
const categoryManager = document.querySelector("#category-manager");
const catalogCollator = new Intl.Collator("ca", { sensitivity: "base" });

let catalogCategory = "";
let editingExerciseId = null;
let editingCategoryId = null;
let exerciseEditorTrigger;
let categoryEditorTrigger;
let categoryManagerTrigger;
let quickCategory = false;

function tidyCatalogName(name) {
  return name.normalize("NFC").trim().replace(/\s+/g, " ");
}

function searchKey(name) {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("ca");
}

function sortedByName(records) {
  return [...records].sort((a, b) => catalogCollator.compare(a.name, b.name));
}

function exerciseHasSets(id) {
  return workoutData.sets.some((set) => set.exerciseId === id);
}

function categoryKey(id) {
  return id === null ? "uncategorized" : "category:" + id;
}

function filterExercises(exercises, query, selectedCategory, status = "active") {
  const search = searchKey(tidyCatalogName(query));
  return sortedByName(exercises.filter((exercise) =>
    (status === "all" || exercise.archived === (status === "archived")) &&
    (!selectedCategory || selectedCategory === categoryKey(exercise.categoryId)) &&
    searchKey(exercise.name).includes(search)
  ));
}

function addCategoryIcon(element, key) {
  if (!isCategoryIcon(key)) return;
  const image = document.createElement("img");
  image.className = "category-icon";
  image.src = `assets/category-icons/${key}.png`;
  image.alt = "";
  image.width = 24;
  image.height = 24;
  element.prepend(image);
  return image;
}

function renderCategoryHeading(heading, name, icon) {
  heading.textContent = name;
  heading.classList.toggle("category-with-icon", Boolean(addCategoryIcon(heading, icon)));
}

function exerciseCategoryIcon(exercise) {
  return workoutData.categories.find(({ id }) => id === exercise.categoryId)?.icon;
}

function renderCategoryIconOptions() {
  const options = [["", "Sense icona"], ...Object.entries(CATEGORY_ICONS)];
  document.querySelector("#category-icon-options").replaceChildren(...options.map(([key, name]) => {
    const option = document.createElement("label");
    option.className = "category-icon-option";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "categoryIcon";
    input.value = key;
    input.checked = key === "";
    const label = document.createElement("span");
    label.textContent = name;
    addCategoryIcon(option, key);
    if (!key) {
      const noIcon = document.createElement("span");
      noIcon.className = "category-no-icon";
      noIcon.setAttribute("aria-hidden", "true");
      option.append(noIcon);
    }
    option.append(input, label);
    return option;
  }));
}

function renderCategoryChips(container, selected, selectCategory) {
  const categories = [
    { key: "", name: "Totes" },
    ...sortedByName(workoutData.categories).map(({ id, name, icon }) => ({ key: categoryKey(id), name, icon })),
    { key: "uncategorized", name: "Sense categoria" }
  ];
  const buttons = categories.map(({ key, name, icon }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "category-chip";
    button.textContent = name;
    addCategoryIcon(button, icon);
    button.setAttribute("aria-pressed", String(key === selected));
    button.addEventListener("click", () => {
      for (const chip of container.children) chip.setAttribute("aria-pressed", String(chip === button));
      selectCategory(key);
    });
    return button;
  });
  const scrollLeft = container.scrollLeft;
  container.replaceChildren(...buttons);
  container.scrollLeft = scrollLeft;
}

function saveCatalog(changes, errorElement) {
  if (!saveData({ ...workoutData, ...changes }, errorElement, "Comprova el nom, la categoria i les dades del catàleg.")) {
    return false;
  }

  if (changes.exercises) refreshWorkoutCatalog();
  else if (changes.categories) refreshWorkoutCategoryIcons();
  return true;
}

function renderCatalog() {
  const categories = sortedByName(workoutData.categories);
  if (catalogCategory.startsWith("category:") && !categories.some(({ id }) => categoryKey(id) === catalogCategory)) {
    catalogCategory = "";
  }
  const select = exerciseEditor.elements.category;
  const selected = select.value;
  select.replaceChildren(select.options[0], ...categories.map(({ id, name }) => new Option(name, id)));
  if (categories.some((category) => category.id === selected)) select.value = selected;

  renderCategoryChips(catalogChips, catalogCategory, (key) => {
    catalogCategory = key;
    renderExerciseCatalog();
  });
  renderCategories(categories);
  renderExerciseCatalog();
}

function selectedCatalogStatus() {
  return archiveFilter.querySelector(":checked").value;
}

function updateFilterIndicator() {
  const status = selectedCatalogStatus();
  filterToggle.querySelector(".filter-indicator").hidden = status === "active";
  const labels = { active: "", archived: " · Arxivats", all: " · Actius i arxivats" };
  filterToggle.setAttribute("aria-label", "Filtres addicionals" + labels[status]);
}

function lockCatalogControls(locked) {
  for (const control of [catalogSearch, archiveFilter, filterToggle, document.querySelector("#new-exercise"), document.querySelector("#manage-categories")]) {
    control.disabled = locked;
  }
  for (const button of catalogChips.children) button.disabled = locked;
  for (const button of catalogList.querySelectorAll(".catalog-edit, .catalog-toggle")) button.disabled = locked;
}

function catalogEntryFor(id) {
  return Array.from(catalogList.children).find((row) => row.dataset.catalogExercise === id);
}

function renderExerciseCatalog() {
  const status = selectedCatalogStatus();
  const categories = new Map(workoutData.categories.map((category) => [category.id, category]));
  const matches = filterExercises(workoutData.exercises, catalogSearch.value, catalogCategory, status);

  const rows = matches.map((exercise) => {
    const row = catalogRow.content.firstElementChild.cloneNode(true);
    row.dataset.catalogExercise = exercise.id;
    const category = categories.get(exercise.categoryId);
    renderCategoryHeading(row.querySelector("h3"), exercise.name, category?.icon);
    const archived = exercise.archived && status === "all" ? " · Arxivat" : "";
    row.querySelector(".catalog-meta").textContent = `${category?.name ?? "Sense categoria"} · ${RECORD_TYPE_LABELS[exercise.type]}${archived}`;

    const history = row.querySelector(".catalog-history");
    history.href = "#historial?" + new URLSearchParams({ exercici: exercise.id });
    history.setAttribute("aria-label", `Historial de ${exercise.name}`);

    const edit = row.querySelector(".catalog-edit");
    edit.setAttribute("aria-label", `Edita ${exercise.name}`);
    edit.setAttribute("aria-expanded", String(editingExerciseId === exercise.id));
    edit.addEventListener("click", () => openExerciseEditor(edit, exercise));

    const toggle = row.querySelector(".catalog-toggle");
    toggle.textContent = exercise.archived ? "Reactiva" : "Arxiva";
    toggle.setAttribute("aria-label", `${toggle.textContent} ${exercise.name}`);
    toggle.addEventListener("click", () => toggleArchived(exercise));

    if (editingExerciseId === exercise.id) {
      row.prepend(exerciseEditor);
      exerciseEditorTrigger = edit;
    }
    return row;
  });

  catalogList.replaceChildren(...rows);
  lockCatalogControls(!exerciseEditor.hidden);
  const empty = document.querySelector("#catalog-empty");
  empty.hidden = rows.length > 0;
  empty.textContent = catalogSearch.value.trim() || catalogCategory
    ? "No hi ha exercicis que coincideixin amb els filtres."
    : { active: "No hi ha exercicis actius.", archived: "No hi ha exercicis arxivats.", all: "No hi ha exercicis." }[status];
}

function openExerciseEditor(trigger, exercise) {
  if (!exerciseEditor.hidden) return;

  editingExerciseId = exercise?.id ?? null;
  exerciseEditorTrigger = trigger;
  exerciseEditor.elements.exerciseName.value = exercise?.name ?? "";
  const category = exerciseEditor.elements.category;
  category.options[0].textContent = exercise ? "Sense categoria" : "Tria una categoria";
  category.required = !exercise;
  category.value = exercise?.categoryId ?? "";
  exerciseEditor.elements.recordType.value = exercise?.type ?? "weight-reps";
  const locked = Boolean(exercise && exerciseHasSets(exercise.id));
  exerciseEditor.elements.recordType.disabled = locked;
  document.querySelector("#type-locked").hidden = !locked;
  document.querySelector("#exercise-editor-heading").textContent = exercise ? "Edita l’exercici" : "Nou exercici";
  exerciseEditor.querySelector('button[type="submit"]').textContent = exercise ? "Desa" : "Desa l’exercici";
  exerciseEditor.querySelector(".form-error").hidden = true;
  exerciseEditor.classList.toggle("catalog-inline-editor", Boolean(exercise));
  exerciseEditorSlot.hidden = Boolean(exercise);
  if (exercise) {
    trigger.setAttribute("aria-expanded", "true");
    trigger.closest(".catalog-item").prepend(exerciseEditor);
  }
  exerciseEditor.hidden = false;
  lockCatalogControls(true);

  exerciseEditor.elements.exerciseName.focus({ preventScroll: true });
  exerciseEditor.scrollIntoView({ block: "nearest" });
}

function closeExerciseEditor(refocus = false) {
  exerciseEditor.hidden = true;
  exerciseEditorSlot.append(exerciseEditor);
  exerciseEditorSlot.hidden = true;
  exerciseEditorTrigger?.setAttribute("aria-expanded", "false");
  editingExerciseId = null;
  lockCatalogControls(false);
  if (refocus) exerciseEditorTrigger?.focus({ preventScroll: true });
}

function saveExercise(event) {
  event.preventDefault();
  if (exerciseEditor.hidden) return;

  const errorElement = exerciseEditor.querySelector(".form-error");
  const previous = workoutData.exercises.find((exercise) => exercise.id === editingExerciseId);
  const name = tidyCatalogName(exerciseEditor.elements.exerciseName.value);
  const categoryId = exerciseEditor.elements.category.value || null;
  const type = exerciseEditor.elements.recordType.value;
  const validCategory = categoryId === null ? Boolean(previous) : workoutData.categories.some((category) => category.id === categoryId);
  if (!name || !validCategory || !SET_TYPES.includes(type)) {
    showDataError(errorElement, "Comprova el nom, la categoria i el tipus de registre.");
    return;
  }
  if (previous && type !== previous.type && exerciseHasSets(previous.id)) {
    showDataError(errorElement, "No es pot canviar el tipus d’un exercici amb sèries registrades.");
    return;
  }

  const exercise = { id: previous?.id ?? crypto.randomUUID(), name, categoryId, type, archived: previous?.archived ?? false };
  const exercises = previous
    ? workoutData.exercises.map((entry) => entry.id === exercise.id ? exercise : entry)
    : [...workoutData.exercises, exercise];
  const scrollY = window.scrollY;
  if (!saveCatalog({ exercises }, errorElement)) return;

  closeExerciseEditor();
  if (!previous) {
    catalogSearch.value = "";
    catalogCategory = "";
    archiveFilter.querySelector('[value="active"]').checked = true;
    updateFilterIndicator();
  }
  renderCatalog();

  if (previous) {
    window.scrollTo({ top: scrollY });
    const edit = catalogEntryFor(exercise.id)?.querySelector(".catalog-edit");
    (edit ?? catalogSearch).focus({ preventScroll: true });
  } else {
    document.querySelector("#new-exercise").focus({ preventScroll: true });
  }
  catalogStatus.textContent = `Exercici ${name} desat.`;
}

function toggleArchived(exercise) {
  if (!exerciseEditor.hidden) return;

  const exercises = workoutData.exercises.map((entry) => entry.id === exercise.id
    ? { ...entry, archived: !entry.archived }
    : entry);
  if (!saveCatalog({ exercises }, document.querySelector("#catalog-error"))) return;

  renderExerciseCatalog();
  const toggle = catalogEntryFor(exercise.id)?.querySelector(".catalog-toggle");
  (toggle ?? filterToggle).focus({ preventScroll: true });
  catalogStatus.textContent = exercise.archived ? `${exercise.name} reactivat.` : `${exercise.name} arxivat.`;
}

function renderCategories(categories) {
  const rows = categories.map((category) => {
    const row = catalogRow.content.firstElementChild.cloneNode(true);
    row.dataset.catalogCategory = category.id;
    renderCategoryHeading(row.querySelector("h3"), category.name, category.icon);
    const count = workoutData.exercises.filter((exercise) => exercise.categoryId === category.id).length;
    row.querySelector(".catalog-meta").textContent = count === 1 ? "1 exercici" : `${count} exercicis`;
    row.querySelector(".catalog-history").remove();

    const edit = row.querySelector(".catalog-edit");
    edit.setAttribute("aria-label", `Edita la categoria ${category.name}`);
    edit.addEventListener("click", () => openCategoryEditor(edit, category));

    const remove = row.querySelector(".catalog-toggle");
    remove.textContent = "Elimina";
    remove.setAttribute("aria-label", `Elimina la categoria ${category.name}`);
    remove.addEventListener("click", () => deleteCategory(category));
    return row;
  });

  document.querySelector("#category-list").replaceChildren(...rows);
  document.querySelector("#category-empty").hidden = rows.length > 0;
}

function openCategoryManager(trigger, quick = false) {
  categoryManagerTrigger = trigger;
  quickCategory = quick;
  document.querySelector("#category-manager-heading").textContent = quick ? "Crea una categoria" : "Gestiona les categories";
  document.querySelector("#managed-categories").hidden = quick;
  const newCategory = document.querySelector("#new-category");
  newCategory.hidden = quick;
  categoryManager.showModal();
  if (quick) openCategoryEditor(trigger);
  else newCategory.focus();
}

function openCategoryEditor(trigger, category) {
  editingCategoryId = category?.id ?? null;
  categoryEditorTrigger = trigger;
  categoryEditor.elements.categoryName.value = category?.name ?? "";
  categoryEditor.elements.categoryIcon.value = category?.icon ?? "";
  document.querySelector("#category-editor-heading").textContent = category ? "Edita la categoria" : "Nova categoria";
  document.querySelector("#category-editor-heading").hidden = quickCategory;
  categoryEditor.querySelector(".form-error").hidden = true;
  document.querySelector("#category-error").hidden = true;
  categoryEditor.hidden = false;
  categoryEditor.elements.categoryName.focus();
}

function closeCategoryEditor(refocus = false) {
  categoryEditor.hidden = true;
  editingCategoryId = null;
  if (!refocus) return;
  const target = categoryEditorTrigger?.isConnected ? categoryEditorTrigger : document.querySelector("#new-category");
  target.focus();
}

function saveCategory(event) {
  event.preventDefault();
  if (categoryEditor.hidden) return;

  const errorElement = categoryEditor.querySelector(".form-error");
  const name = tidyCatalogName(categoryEditor.elements.categoryName.value);
  if (!name) {
    showDataError(errorElement, "Introdueix un nom per a la categoria.");
    return;
  }

  const duplicate = workoutData.categories.some((category) => category.id !== editingCategoryId &&
    tidyCatalogName(category.name).toLocaleLowerCase("ca") === name.toLocaleLowerCase("ca"));
  if (duplicate) {
    showDataError(errorElement, "Ja hi ha una categoria amb aquest nom.");
    return;
  }

  const category = { id: editingCategoryId ?? crypto.randomUUID(), name };
  const icon = categoryEditor.elements.categoryIcon.value;
  if (icon) category.icon = icon;
  const categories = editingCategoryId
    ? workoutData.categories.map((entry) => entry.id === category.id ? category : entry)
    : [...workoutData.categories, category];
  if (!saveCatalog({ categories }, errorElement)) return;

  renderCatalog();
  closeCategoryEditor(!quickCategory);
  if (quickCategory) {
    exerciseEditor.elements.category.value = category.id;
    categoryManager.close();
  }
  document.querySelector("#category-error").hidden = true;
  catalogStatus.textContent = `Categoria ${name} desada.`;
}

function deleteCategory(category) {
  const count = workoutData.exercises.filter((exercise) => exercise.categoryId === category.id).length;
  const impact = count === 0
    ? "La categoria és buida."
    : count === 1 ? "L’exercici associat passarà a «Sense categoria»."
    : `Els ${count} exercicis associats passaran a «Sense categoria».`;
  if (!window.confirm(`Vols eliminar la categoria «${category.name}»? ${impact} Es conservaran els exercicis i totes les sèries.`)) return;

  const categories = workoutData.categories.filter((entry) => entry.id !== category.id);
  const exercises = workoutData.exercises.map((exercise) => exercise.categoryId === category.id
    ? { ...exercise, categoryId: null }
    : exercise);
  if (!saveCatalog({ categories, exercises }, document.querySelector("#category-error"))) return;

  if (catalogCategory === categoryKey(category.id)) catalogCategory = "uncategorized";
  if (editingCategoryId === category.id) closeCategoryEditor();
  renderCatalog();
  document.querySelector("#new-category").focus({ preventScroll: true });
  catalogStatus.textContent = `Categoria ${category.name} eliminada.`;
}

function renderExerciseHistory(exerciseId) {
  const exercise = workoutData?.exercises.find((entry) => entry.id === exerciseId);
  const history = document.querySelector("#exercise-history");
  history.hidden = !exercise;
  if (!exercise) return false;

  renderCategoryHeading(document.querySelector("#history-exercise-name"), exercise.name, exerciseCategoryIcon(exercise));
  const days = new Map();
  for (const set of workoutData.sets) {
    if (set.exerciseId !== exercise.id) continue;
    if (!days.has(set.date)) days.set(set.date, []);
    days.get(set.date).push(set);
  }

  const cards = [...days].sort(([a], [b]) => compareDates(b, a)).map(([date, sets]) => {
    const card = document.createElement("article");
    card.className = "card history-card";
    const head = document.createElement("div");
    head.className = "catalog-entry";
    const title = document.createElement("h3");
    title.textContent = formatWorkoutDay(date, historyDayFormatter);
    const link = document.createElement("a");
    link.className = "button button-subtle";
    link.href = "#entrena?" + new URLSearchParams({ data: date });
    link.textContent = "Obre el dia";
    head.append(title, link);

    const list = document.createElement("ul");
    list.className = "history-sets";
    for (const set of sets) {
      const item = document.createElement("li");
      item.textContent = set.exerciseName === exercise.name
        ? formatSet(set)
        : `${set.exerciseName} · ${formatSet(set)}`;
      list.append(item);
    }
    card.append(head, list);
    return card;
  });

  document.querySelector("#history-no-sets").hidden = cards.length > 0;
  document.querySelector("#exercise-history-list").replaceChildren(...cards);
  return true;
}

function initializeCatalog() {
  renderCategoryIconOptions();
  const newExercise = document.querySelector("#new-exercise");
  newExercise.addEventListener("click", () => openExerciseEditor(newExercise));
  document.querySelector("#cancel-exercise").addEventListener("click", () => closeExerciseEditor(true));
  exerciseEditor.addEventListener("submit", saveExercise);

  const manage = document.querySelector("#manage-categories");
  const quickCreate = document.querySelector("#create-category-from-exercise");
  const newCategory = document.querySelector("#new-category");
  manage.addEventListener("click", () => openCategoryManager(manage));
  quickCreate.addEventListener("click", () => openCategoryManager(quickCreate, true));
  newCategory.addEventListener("click", () => openCategoryEditor(newCategory));
  document.querySelector("#cancel-category").addEventListener("click", () => {
    if (quickCategory) categoryManager.close();
    else closeCategoryEditor(true);
  });
  document.querySelector("#close-category-manager").addEventListener("click", () => categoryManager.close());
  categoryManager.addEventListener("close", () => {
    closeCategoryEditor();
    categoryManagerTrigger?.focus({ preventScroll: true });
  });
  categoryEditor.addEventListener("submit", saveCategory);

  filterToggle.addEventListener("click", () => {
    archiveFilter.hidden = !archiveFilter.hidden;
    filterToggle.setAttribute("aria-expanded", String(!archiveFilter.hidden));
  });
  archiveFilter.addEventListener("change", () => {
    updateFilterIndicator();
    renderExerciseCatalog();
  });
  catalogSearch.addEventListener("input", renderExerciseCatalog);
}
