// tide.js — the spring tide, the disaster that prices every route. The
// tideClock runs from dawn; tideLevel rises on an accelerating curve, drowns
// the Low Causeway first, then the Reed Cut, and finally seals Fever Village
// itself. Everything that floods reads its threshold from here.

import { ROUTES } from './world.js';

// A day on the flats: 06:00 dawn at the apothecary to the 16:00 sealing tide.
// Real seconds are compressed; the clock face is what the player plans by.
export const DAY_START_MINUTES = 6 * 60;
export const DAY_END_MINUTES = 16 * 60;
export const DAY_LENGTH_SECONDS = 300; // five real minutes a day

export function createTideClock(dayParams = {}) {
  return {
    elapsedSeconds: 0,
    startLevel: dayParams.tideStart ?? 0.04,
    rateMultiplier: dayParams.tideRate ?? 1,
    peakLevel: dayParams.tideStart ?? 0.04,
  };
}

// springTide: level 0..1. The curve is gentle at dawn and steep by midday —
// the water does not negotiate, and it accelerates.
export function tideLevelAt(clock) {
  const t = Math.min(1, (clock.elapsedSeconds / DAY_LENGTH_SECONDS) * clock.rateMultiplier);
  const curve = Math.pow(t, 1.35);
  return Math.min(1, clock.startLevel + (1 - clock.startLevel) * curve);
}

export function stepTideClock(clock, dt) {
  clock.elapsedSeconds += dt;
  const level = tideLevelAt(clock);
  if (level > clock.peakLevel) clock.peakLevel = level;
  return level;
}

export function clockMinutes(clock) {
  const frac = Math.min(1, clock.elapsedSeconds / DAY_LENGTH_SECONDS);
  return DAY_START_MINUTES + frac * (DAY_END_MINUTES - DAY_START_MINUTES);
}

export function formatClock(minutes) {
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function clockFace(clock) {
  return formatClock(clockMinutes(clock));
}

// When (clock face) will a route drown? Invert the tide curve. The tide
// chart refit prints these on the map; without it the player guesses.
export function floodTimeForRoute(route, clock) {
  const target = (route.floodAt - clock.startLevel) / (1 - clock.startLevel);
  if (target <= 0) return DAY_START_MINUTES;
  if (target >= 1) return DAY_END_MINUTES;
  const t = Math.pow(target, 1 / 1.35) / clock.rateMultiplier;
  return DAY_START_MINUTES + t * (DAY_END_MINUTES - DAY_START_MINUTES);
}

export function causewayFloodState(route, tideLevel) {
  if (tideLevel >= route.floodAt + 0.16) return 'drowned';
  if (tideLevel >= route.floodAt) return 'flooding';
  if (tideLevel >= route.floodAt - 0.09) return 'threatened';
  return 'dry';
}

export function floodWarnings(tideLevel) {
  const warnings = [];
  for (const route of ROUTES) {
    const state = causewayFloodState(route, tideLevel);
    if (state === 'drowned') warnings.push(`${route.name} is DROWNED`);
    else if (state === 'flooding') warnings.push(`${route.name} is flooding now`);
    else if (state === 'threatened') warnings.push(`${route.name} floods soon`);
  }
  return warnings;
}

// Fever Village seals when the tide passes this level: the day is lost even
// with a perfect crate, because there is no dry door left to knock on.
export const FEVER_SEAL_LEVEL = 0.95;

export function feverVillageSealed(tideLevel) {
  return tideLevel >= FEVER_SEAL_LEVEL;
}

// Day phase for sky tint and the noon-heat potency penalty. Kept bright:
// dawn gold, noon white-blue, afternoon amber — never murk.
export function dayPhase(clock) {
  const minutes = clockMinutes(clock);
  if (minutes < 8 * 60) return { id: 'dawn', label: 'Dawn', heat: 0.6 };
  if (minutes < 11 * 60) return { id: 'morning', label: 'Morning', heat: 1.0 };
  if (minutes < 13.5 * 60) return { id: 'noon', label: 'Noon heat', heat: 1.9 };
  if (minutes < 15 * 60) return { id: 'afternoon', label: 'Afternoon', heat: 1.3 };
  return { id: 'sealing', label: 'Sealing tide', heat: 0.9 };
}
