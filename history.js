const historyDayFormatter = new Intl.DateTimeFormat("ca", { dateStyle: "long", timeZone: "UTC" });
const historyFullDateFormatter = new Intl.DateTimeFormat("ca", { dateStyle: "full", timeZone: "UTC" });
const historyMonthFormatter = new Intl.DateTimeFormat("ca", { month: "long", year: "numeric", timeZone: "UTC" });
const calendarDays = document.querySelector("#calendar-days");
const lastCalendarDay = new Date(8640000000000000);
let selectedHistoryDate;

function calendarDate(year, month, day) {
  const date = new Date(0);
  date.setUTCFullYear(year, month, day);
  return date;
}

function calendarDateKey(date) {
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isLastCalendarMonth(year, month) {
  return year === lastCalendarDay.getUTCFullYear() && month === lastCalendarDay.getUTCMonth();
}

function calendarMonthLength(year, month) {
  return isLastCalendarMonth(year, month)
    ? lastCalendarDay.getUTCDate()
    : calendarDate(year, month + 1, 0).getUTCDate();
}

function renderCalendar(selected, focusDay) {
  const year = selected.getUTCFullYear();
  const month = selected.getUTCMonth();
  const firstDay = calendarDate(year, month, 1);
  const dayCount = calendarMonthLength(year, month);
  const mondayOffset = (firstDay.getUTCDay() + 6) % 7;
  const today = todayDate();
  const trainedDays = new Set(workoutData.sets.map((set) => set.date));

  document.querySelector("#calendar-month").textContent = historyMonthFormatter.format(firstDay);
  document.querySelector("#calendar-prev").disabled = year === 1 && month === 0;
  document.querySelector("#calendar-next").disabled = isLastCalendarMonth(year, month);
  calendarDays.replaceChildren();
  for (let index = 0; index < mondayOffset; index++) calendarDays.append(document.createElement("span"));

  let selectedButton;
  for (let day = 1; day <= dayCount; day++) {
    const date = calendarDate(year, month, day);
    const key = calendarDateKey(date);
    const trained = trainedDays.has(key);
    const isSelected = key === selectedHistoryDate;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "calendar-day";
    button.dataset.date = key;
    button.toggleAttribute("data-trained", trained);
    button.setAttribute("aria-label", historyFullDateFormatter.format(date) + (trained ? " · Amb sèries" : ""));
    button.setAttribute("aria-pressed", String(isSelected));
    if (key === today) button.setAttribute("aria-current", "date");
    button.tabIndex = isSelected ? 0 : -1;

    const number = document.createElement("span");
    number.textContent = day;
    button.append(number);
    calendarDays.append(button);
    if (isSelected) selectedButton = button;
  }

  if (focusDay) selectedButton?.focus();
}

function renderHistoryExercise(id, sets, archived, icon) {
  const name = sets[0].exerciseName;
  const card = createExerciseCard(id, name, sets.length, icon);
  card.querySelector(".exercise-footer").remove();
  card.querySelector(".exercise-error").remove();
  if (archived) card.querySelector(".exercise-set-count").append(" · Arxivat");

  const list = card.querySelector(".set-list");
  sets.forEach((set, index) => {
    const entry = createSetEntry(set, index, name);
    entry.querySelector(".set-actions").remove();
    list.append(entry);
  });
  return card;
}

function renderHistoryDay() {
  const day = groupWorkoutSets(workoutData.sets, selectedHistoryDate);
  const exercises = new Map(workoutData.exercises.map((exercise) => [exercise.id, exercise]));
  const icons = new Map(workoutData.categories.map(({ id, icon }) => [id, icon]));
  document.querySelector("#history-day-heading").textContent = formatWorkoutDay(selectedHistoryDate, historyFullDateFormatter);
  renderDaySummary(document.querySelector("#history-summary"), day);
  document.querySelector("#history-day-empty").hidden = day.setCount > 0;
  document.querySelector("#history-day-sets").replaceChildren(
    ...Array.from(day.groups, ([id, sets]) => {
      const exercise = exercises.get(id);
      return renderHistoryExercise(id, sets, exercise?.archived, icons.get(exercise?.categoryId));
    })
  );

  const link = document.querySelector("#history-open-workout");
  link.textContent = day.setCount ? "Edita entrenament" : "Registra entrenament";
  link.href = "#entrena?" + new URLSearchParams({ data: selectedHistoryDate });
}

function selectHistoryDay(date, focusDay = false) {
  if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() < 1) return;
  selectedHistoryDate = calendarDateKey(date);
  renderCalendar(date, focusDay);
  renderHistoryDay();
}

function shiftHistoryMonth(amount) {
  const selected = workoutDateUtc(selectedHistoryDate);
  const year = selected.getUTCFullYear();
  const month = selected.getUTCMonth() + amount;
  const maxDay = calendarMonthLength(year, month);
  selectHistoryDay(calendarDate(year, month, Math.min(selected.getUTCDate(), maxDay)));
}

function renderHistory(exerciseId) {
  const monthly = document.querySelector("#monthly-history");
  const loadError = document.querySelector("#history-load-error");
  const exerciseHistory = renderExerciseHistory(exerciseId);
  document.querySelector("#history-calendar-link").hidden = !exerciseHistory;
  monthly.hidden = exerciseHistory || !workoutData;
  loadError.hidden = Boolean(workoutData);
  if (!workoutData) loadError.textContent = dataError.textContent;
  if (!monthly.hidden) selectHistoryDay(workoutDateUtc(selectedHistoryDate ?? todayDate()));
}

document.querySelector("#calendar-prev").addEventListener("click", () => shiftHistoryMonth(-1));
document.querySelector("#calendar-next").addEventListener("click", () => shiftHistoryMonth(1));
document.querySelector("#calendar-today").addEventListener("click", () => selectHistoryDay(workoutDateUtc(todayDate())));

calendarDays.addEventListener("click", (event) => {
  const button = event.target.closest(".calendar-day");
  if (button) selectHistoryDay(workoutDateUtc(button.dataset.date), true);
});

calendarDays.addEventListener("keydown", (event) => {
  const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
  if (!offset) return;
  event.preventDefault();
  const date = workoutDateUtc(selectedHistoryDate);
  date.setUTCDate(date.getUTCDate() + offset);
  selectHistoryDay(date, true);
});
