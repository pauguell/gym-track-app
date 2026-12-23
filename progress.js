const PROGRESS_METRICS = {
  "weight-reps": [
    { key: "weight", label: "Pes màxim", unit: "kg" },
    { key: "volume", label: "Volum", unit: "kg × rep." },
    { key: "maxReps", label: "Rep. màximes", unit: "rep." }
  ],
  reps: [
    { key: "maxReps", label: "Rep. màximes", unit: "rep." },
    { key: "totalReps", label: "Rep. totals", unit: "rep." }
  ],
  duration: [
    { key: "maxDuration", label: "Durada màxima", unit: "s" },
    { key: "totalDuration", label: "Durada acumulada", unit: "s" }
  ]
};
const progressNumber = new Intl.NumberFormat("ca", { maximumFractionDigits: 2 });
const axisNumber = new Intl.NumberFormat("ca", { notation: "compact", maximumFractionDigits: 2 });
const progressDateFormatter = new Intl.DateTimeFormat("ca", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
});
const activityPeriod = document.querySelector("#activity-period");
const exercisePeriod = document.querySelector("#exercise-period");
const progressExerciseButton = document.querySelector("#progress-exercise");
const metricButtons = document.querySelector("#progress-metrics");
const trendCanvas = document.querySelector("#progress-trend-canvas");

let progressExercise;
let lifetime;
let currentMetric;
let trendPoints = [];
let trendIndex = 0;
let trendMaximum = 1;

function progressText(id, value) {
  document.getElementById(id).textContent = value;
}

function displayProgressNumber(value) {
  return value && value < 0.01 ? value.toExponential(2).replace(".", ",") : progressNumber.format(value);
}

function displayProgressValue(value, unit) {
  if (!Number.isFinite(value)) return "Fora de rang";
  if (unit !== "s") return `${displayProgressNumber(value)} ${unit}`;

  const { minutes, seconds } = durationParts(value);
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  const parts = [];
  if (hours) parts.push(`${displayProgressNumber(hours)} h`);
  if (remaining) parts.push(`${remaining} min`);
  if (seconds || !parts.length) parts.push(`${displayProgressNumber(seconds)} s`);
  return parts.join(" ");
}

function formatProgressDate(date) {
  return formatWorkoutDay(date, progressDateFormatter);
}

function setChartDates(container, first, last) {
  const labels = first === last ? [first] : [first, last];
  container.replaceChildren(...labels.map((date) => {
    const label = document.createElement("span");
    label.textContent = formatProgressDate(date);
    return label;
  }));
}

function renderActivity() {
  const result = activityStatistics(workoutData.sets, activityPeriod.value, todayDate());
  progressText("activity-days", progressNumber.format(result.dayCount));
  progressText("activity-sets", progressNumber.format(result.setCount));
  progressText("activity-exercises", progressNumber.format(result.exerciseCount));
  progressText("activity-average", progressNumber.format(result.average));
  document.querySelector("#activity-empty").hidden = result.dayCount > 0;
  document.querySelector("#activity-chart").hidden = !result.dayCount;
  if (!result.dayCount) return;

  const { buckets, weeksPerBucket } = result;
  progressText("activity-chart-caption", weeksPerBucket === 1
    ? "Dies entrenats per setmana" : `Dies entrenats per bloc de fins a ${weeksPerBucket} setmanes`);
  const bars = document.querySelector("#activity-bars");
  bars.style.setProperty("--bar-count", buckets.length);
  const max = Math.max(...buckets.map(({ value }) => value));
  function showBucket(index) {
    buttons.forEach((bar, i) => bar.classList.toggle("is-current", i === index));
    progressText("activity-value", buttons[index].getAttribute("aria-label"));
  }

  const buttons = buckets.map(({ start, end, value }, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "activity-bar";
    button.style.setProperty("--bar-height", `${100 * value / max}%`);
    const dates = start === end ? formatProgressDate(statisticsDate(start))
      : `${formatProgressDate(statisticsDate(start))} – ${formatProgressDate(statisticsDate(end))}`;
    const label = `${dates} · ${value} ${value === 1 ? "dia entrenat" : "dies entrenats"}`;
    button.setAttribute("aria-label", label);
    for (const event of ["pointerenter", "focus", "click"]) button.addEventListener(event, () => showBucket(index));
    return button;
  });
  bars.replaceChildren(...buttons);
  setChartDates(document.querySelector("#activity-dates"), statisticsDate(buckets[0].start), statisticsDate(buckets.at(-1).end));
  showBucket(buttons.length - 1);
}

function selectableProgressExercises() {
  const ids = new Set(workoutData.sets.map((set) => set.exerciseId));
  return workoutData.exercises.filter((exercise) => ids.has(exercise.id));
}

function selectProgressExercise(exercise) {
  if (progressExercise?.id !== exercise.id || progressExercise.type !== exercise.type) {
    currentMetric = PROGRESS_METRICS[exercise.type].find(({ key }) => key === primaryMetric(exercise.type));
    document.querySelector("#progress-details").open = false;
  }
  progressExercise = exercise;
  lifetime = exerciseStatistics(workoutData.sets, exercise);
  progressExerciseButton.textContent = exercise.name + (exercise.archived ? " (arxivat)" : "");

  const latest = lifetime.latest;
  const sets = latest?.setCount;
  const latestValue = latest?.best ? ` · ${displayProgressSet(latest.best)}` : "";
  progressText("progress-latest", sets ? `${progressNumber.format(sets)} ${sets === 1 ? "sèrie" : "sèries"}${latestValue}` : "—");
  progressText("progress-latest-date", latest ? formatProgressDate(latest.date) : "");
  progressText("progress-best", lifetime.best ? displayProgressSet(lifetime.best) : "—");
  progressText("progress-best-date", lifetime.best ? formatProgressDate(lifetime.best.date) : "");
  renderMetricButtons();
  renderExercisePeriod();
}

function displayProgressSet(set) {
  return set.type === "duration" ? displayProgressValue(set.durationSeconds, "s") : formatSet(set);
}

function renderMetricButtons() {
  metricButtons.replaceChildren(...PROGRESS_METRICS[progressExercise.type].map((metric) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "category-chip";
    button.textContent = metric.label;
    button.setAttribute("aria-pressed", String(currentMetric === metric));
    button.addEventListener("click", () => {
      currentMetric = metric;
      for (const other of metricButtons.children) other.setAttribute("aria-pressed", String(button === other));
      renderExercisePeriod();
    });
    return button;
  }));
}

function renderProgressExtra(totals, comparable) {
  const maximum = (value, unit) => comparable ? displayProgressValue(value, unit) : "—";
  const entries = [
    ["Dies amb registres", progressNumber.format(totals.dayCount)],
    ["Sèries totals", progressNumber.format(totals.setCount)]
  ];
  if (progressExercise.type === "weight-reps") {
    entries.push(
      ["Volum acumulat", displayProgressValue(totals.totalVolume, "kg × rep.")],
      ["Millor volum en un dia", maximum(totals.bestVolume, "kg × rep.")],
      ["Pes màxim", maximum(totals.maxWeight, "kg")]
    );
  }
  if (progressExercise.type === "duration") {
    entries.push(
      ["Durada acumulada", displayProgressValue(totals.totalDuration, "s")],
      ["Durada màxima", maximum(totals.maxDuration, "s")]
    );
  } else {
    entries.push(
      ["Repeticions totals", progressNumber.format(totals.totalReps)],
      ["Repeticions màximes en una sèrie", maximum(totals.maxReps, "rep.")]
    );
  }

  document.querySelector("#progress-extra").replaceChildren(...entries.map(([label, value]) => {
    const row = document.createElement("div");
    const title = document.createElement("dt");
    title.textContent = label;
    const number = document.createElement("dd");
    number.textContent = value;
    row.append(title, number);
    return row;
  }));
}

function renderExercisePeriod() {
  const result = exercisePeriodStatistics(lifetime.days, exercisePeriod.value, todayDate(), currentMetric.key);
  renderProgressExtra(result.totals, result.points.length > 0);
  trendPoints = result.points.filter(({ value }) => Number.isFinite(value));
  const empty = document.querySelector("#progress-trend-empty");
  empty.hidden = trendPoints.length > 0;
  empty.textContent = result.points.length ? "Els valors superen el rang del gràfic."
    : "Encara no hi ha registres d’aquest tipus en el període.";
  document.querySelector("#progress-trend").hidden = !trendPoints.length;
  if (!trendPoints.length) return;

  progressText("progress-trend-caption", `${currentMetric.label} (${currentMetric.unit})`);
  trendMaximum = trendPoints.reduce((max, point) => Math.max(max, point.value), 0) || 1;
  setChartDates(document.querySelector("#progress-trend-dates"), trendPoints[0].date, trendPoints.at(-1).date);
  trendCanvas.setAttribute("aria-valuemin", "1");
  trendCanvas.setAttribute("aria-valuemax", String(trendPoints.length));
  selectTrendPoint(trendPoints.length - 1);
}

function renderProgress() {
  document.querySelector("#progress-load-error").hidden = Boolean(workoutData);
  document.querySelector("#progress-content").hidden = !workoutData;
  if (!workoutData) {
    progressText("progress-load-error", dataError.textContent);
    return;
  }

  renderActivity();
  const candidates = selectableProgressExercises();
  progressExerciseButton.disabled = !candidates.length;
  document.querySelector("#progress-exercise-empty").hidden = candidates.length > 0;
  document.querySelector("#exercise-progress").hidden = !candidates.length;
  if (!candidates.length) {
    progressExercise = undefined;
    progressExerciseButton.textContent = "Tria un exercici";
    return;
  }

  const latest = workoutData.sets.reduce((last, set) => compareDates(set.date, last.date) >= 0 ? set : last);
  const exercise = candidates.find(({ id }) => id === progressExercise?.id)
    ?? candidates.find(({ id }) => id === latest.exerciseId);
  selectProgressExercise(exercise);
}

function selectTrendPoint(index) {
  if (!trendPoints.length) return;
  trendIndex = Math.max(0, Math.min(index, trendPoints.length - 1));
  const point = trendPoints[trendIndex];
  const label = `${formatProgressDate(point.date)} · ${displayProgressValue(point.value, currentMetric.unit)}`;
  progressText("progress-trend-value", label);
  trendCanvas.setAttribute("aria-valuenow", String(trendIndex + 1));
  trendCanvas.setAttribute("aria-valuetext", label);
  drawTrend();
}

function trendLayout() {
  const left = 44;
  const right = trendCanvas.clientWidth - 10;
  const first = trendPoints[0].day;
  const span = trendPoints.at(-1).day - first;
  return { left, right, first, span };
}

function drawTrend() {
  const width = trendCanvas.clientWidth;
  const height = trendCanvas.clientHeight;
  if (!width || !height || !trendPoints.length) return;
  const scale = window.devicePixelRatio || 1;
  trendCanvas.width = Math.round(width * scale);
  trendCanvas.height = Math.round(height * scale);
  const ctx = trendCanvas.getContext("2d");
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const { left, right, first, span } = trendLayout();
  const top = 14;
  const bottom = height - 14;
  const x = (point) => span ? left + (point.day - first) / span * (right - left) : (left + right) / 2;
  const y = (value) => bottom - value / trendMaximum * (bottom - top);

  const theme = getComputedStyle(trendCanvas);
  ctx.font = `11px ${theme.fontFamily}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillStyle = theme.getPropertyValue("--muted").trim();
  ctx.strokeStyle = theme.getPropertyValue("--divider").trim();
  for (const value of [0, trendMaximum / 2, trendMaximum]) {
    ctx.beginPath();
    ctx.moveTo(left, y(value));
    ctx.lineTo(right, y(value));
    ctx.stroke();
    ctx.fillText(value && value < 0.01 ? value.toExponential(0) : axisNumber.format(value), left - 6, y(value), left - 8);
  }

  const green = theme.getPropertyValue("--green").trim();
  const selected = trendPoints[trendIndex];
  ctx.beginPath();
  ctx.moveTo(x(selected), top);
  ctx.lineTo(x(selected), bottom);
  ctx.setLineDash([3, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = green;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x(trendPoints[0]), y(trendPoints[0].value));
  for (const point of trendPoints.slice(1)) ctx.lineTo(x(point), y(point.value));
  ctx.stroke();

  ctx.fillStyle = green;
  const markers = trendPoints.length <= 12 ? trendPoints : [selected];
  for (const point of markers) {
    ctx.beginPath();
    ctx.arc(x(point), y(point.value), point === selected ? 5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function findTrendPoint(event) {
  if (!trendPoints.length) return;
  const { left, right, first, span } = trendLayout();
  const day = first + span * (event.clientX - trendCanvas.getBoundingClientRect().left - left) / (right - left);
  let low = 0;
  let high = trendPoints.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const midpoint = (trendPoints[middle].day + trendPoints[middle + 1].day) / 2;
    if (day > midpoint) low = middle + 1;
    else high = middle;
  }
  if (low !== trendIndex) selectTrendPoint(low);
}

activityPeriod.addEventListener("change", renderActivity);
exercisePeriod.addEventListener("change", renderExercisePeriod);
progressExerciseButton.addEventListener("click", () => openExercisePicker(progressExerciseButton, {
  candidates: selectableProgressExercises(),
  selectedId: progressExercise?.id,
  status: "all",
  onSelect: selectProgressExercise
}));
trendCanvas.addEventListener("pointerdown", findTrendPoint);
trendCanvas.addEventListener("pointermove", (event) => {
  if (event.pointerType === "mouse" || event.buttons === 1) findTrendPoint(event);
});
trendCanvas.addEventListener("keydown", (event) => {
  const moves = { ArrowLeft: trendIndex - 1, ArrowDown: trendIndex - 1, ArrowRight: trendIndex + 1,
    ArrowUp: trendIndex + 1, Home: 0, End: trendPoints.length - 1 };
  if (!Object.hasOwn(moves, event.key)) return;
  event.preventDefault();
  selectTrendPoint(moves[event.key]);
});
new ResizeObserver(drawTrend).observe(trendCanvas);
document.fonts.ready.then(drawTrend);
