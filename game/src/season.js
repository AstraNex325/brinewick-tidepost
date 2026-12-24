// season.js — seasonLog: three days of spring tide, each higher and faster
// than the last. The log is the courier's career in miniature: grades,
// shells, choices, and whether the fever village got its medicine.

export const SEASON_DAYS = [
  { day: 1, name: 'Day 1 — First Spring Tide', tideStart: 0.04, tideRate: 1.0,
    feverNote: 'Twelve houses feverish. The apothecary mixes a strong batch.' },
  { day: 2, name: 'Day 2 — The Higher Tide', tideStart: 0.11, tideRate: 1.22,
    feverNote: 'The tide starts higher and runs faster. Word of yesterday travels with you.' },
  { day: 3, name: 'Day 3 — The Sealing Tide', tideStart: 0.18, tideRate: 1.45,
    feverNote: 'The highest spring tide of the season. Everything you bought gets tested.' },
];

export function dayParams(dayNumber) {
  return SEASON_DAYS[Math.max(0, Math.min(SEASON_DAYS.length - 1, dayNumber - 1))];
}

export function createSeasonLog() {
  return { entries: [], totalShellsEarned: 0, deliveries: 0, rescues: 0 };
}

export function recordSeasonDay(log, entry) {
  log.entries.push(entry);
  log.totalShellsEarned += entry.shellsEarned || 0;
  if (entry.delivered) log.deliveries += 1;
  if (entry.choiceMade === 'rescue') log.rescues += 1;
  return log;
}

export function seasonTotals(log) {
  const grades = log.entries.map((e) => e.grade).join(' · ') || '—';
  return {
    daysPlayed: log.entries.length,
    deliveries: log.deliveries,
    rescues: log.rescues,
    totalShellsEarned: log.totalShellsEarned,
    grades,
  };
}

// The season verdict: what Brinewick calls you when the third tide falls.
export function seasonVerdict(log, reputation) {
  const t = seasonTotals(log);
  if (t.deliveries === 3 && t.rescues >= 2 && reputation >= 4) return 'Tide-Post Legend of Brinewick';
  if (t.deliveries === 3) return 'The Courier Who Always Came';
  if (t.deliveries === 2) return 'A Reliable Pair of Runners';
  if (t.deliveries === 1) return 'The Tide Won Twice';
  return 'The Flats Keep Their Secrets';
}
