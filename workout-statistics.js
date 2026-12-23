const MILLISECONDS_PER_DAY = 86400000;
const MAX_ACTIVITY_BARS = 14;

function statisticsDay(date) {
  const [year, month, day] = date.split("-").map(Number);
  const utc = new Date(0);
  utc.setUTCFullYear(year, month - 1, day);
  return utc.getTime() / MILLISECONDS_PER_DAY;
}

function statisticsDate(day) {
  const date = new Date(day * MILLISECONDS_PER_DAY);
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  return [year, String(date.getUTCMonth() + 1).padStart(2, "0"), String(date.getUTCDate()).padStart(2, "0")].join("-");
}

function statisticsWindow(period, today, firstDay, lastDay) {
  const end = statisticsDay(today);
  if (period === "all") return { start: firstDay, end: Math.max(end, lastDay ?? end) };
  return { start: end - Number(period) + 1, end };
}

function activityStatistics(sets, period, today) {
  const datedSets = sets.map((set) => ({ day: statisticsDay(set.date), exerciseId: set.exerciseId }));
  let first = Infinity;
  let last = -Infinity;
  for (const { day } of datedSets) {
    if (day < first) first = day;
    if (day > last) last = day;
  }
  const { start, end } = statisticsWindow(period, today, first, last);
  const days = new Set();
  const exercises = new Set();
  let setCount = 0;
  for (const { day, exerciseId } of datedSets) {
    if (!Number.isFinite(day) || day < start || day > end) continue;
    days.add(day);
    exercises.add(exerciseId);
    setCount++;
  }
  if (!days.size) return { dayCount: 0, setCount: 0, exerciseCount: 0, average: 0, buckets: [], weeksPerBucket: 1 };

  // Day zero is a Thursday. Align the chart to Monday.
  const firstMonday = start - (((start + 3) % 7 + 7) % 7);
  const weeks = Math.floor((end - firstMonday) / 7) + 1;
  const weeksPerBucket = Math.ceil(weeks / MAX_ACTIVITY_BARS);
  const width = weeksPerBucket * 7;
  const buckets = Array.from({ length: Math.ceil(weeks / weeksPerBucket) }, (_, index) => {
    const bucketStart = firstMonday + index * width;
    return { start: Math.max(start, bucketStart), end: Math.min(end, bucketStart + width - 1), value: 0 };
  });
  for (const day of days) buckets[Math.floor((day - firstMonday) / width)].value++;

  return { dayCount: days.size, setCount, exerciseCount: exercises.size,
    average: days.size * 7 / (end - start + 1), buckets, weeksPerBucket };
}

function primaryMetric(type) {
  if (type === "weight-reps") return "weight";
  return type === "reps" ? "maxReps" : "maxDuration";
}

function primaryValue(set) {
  if (set.type === "weight-reps") return set.weight;
  return set.type === "reps" ? set.reps : set.durationSeconds;
}

function isBetterSet(set, best) {
  if (!best) return true;
  const difference = primaryValue(set) - primaryValue(best);
  if (difference) return difference > 0;
  return set.type === "weight-reps" && set.reps > best.reps;
}

function exerciseStatistics(sets, exercise) {
  const byDay = new Map();
  for (const set of sets) {
    if (set.exerciseId !== exercise.id) continue;
    const day = statisticsDay(set.date);
    if (!Number.isFinite(day)) continue;
    if (!byDay.has(day)) {
      byDay.set(day, { day, date: set.date, setCount: 0, recorded: false, best: null,
        weight: 0, volume: 0, maxReps: 0, totalReps: 0, maxDuration: 0, totalDuration: 0 });
    }

    const summary = byDay.get(day);
    summary.setCount++;
    if (set.type !== exercise.type) continue;

    summary.recorded = true;
    if (isBetterSet(set, summary.best)) summary.best = set;
    if (set.type === "duration") {
      summary.maxDuration = Math.max(summary.maxDuration, set.durationSeconds);
      summary.totalDuration += set.durationSeconds;
      continue;
    }

    summary.maxReps = Math.max(summary.maxReps, set.reps);
    summary.totalReps += set.reps;
    if (set.type === "weight-reps") {
      summary.weight = Math.max(summary.weight, set.weight);
      summary.volume += set.weight * set.reps;
    }
  }

  const days = [...byDay.values()].sort((a, b) => a.day - b.day);
  let best = null;
  for (const day of days) {
    if (day.best && (!best || !isBetterSet(best, day.best))) best = day.best;
  }
  return { days, latest: days.at(-1), best };
}

function exercisePeriodStatistics(days, period, today, metric) {
  const { start, end } = statisticsWindow(period, today, days[0]?.day, days.at(-1)?.day);
  const totals = { dayCount: 0, setCount: 0, totalVolume: 0, bestVolume: 0, maxWeight: 0,
    totalReps: 0, maxReps: 0, totalDuration: 0, maxDuration: 0 };
  const points = [];
  for (const day of days) {
    if (day.day < start || day.day > end) continue;
    totals.dayCount++;
    totals.setCount += day.setCount;
    if (!day.recorded) continue;

    totals.totalVolume += day.volume;
    totals.bestVolume = Math.max(totals.bestVolume, day.volume);
    totals.maxWeight = Math.max(totals.maxWeight, day.weight);
    totals.totalReps += day.totalReps;
    totals.maxReps = Math.max(totals.maxReps, day.maxReps);
    totals.totalDuration += day.totalDuration;
    totals.maxDuration = Math.max(totals.maxDuration, day.maxDuration);
    points.push({ day: day.day, date: day.date, value: day[metric] });
  }
  return { points, totals };
}
