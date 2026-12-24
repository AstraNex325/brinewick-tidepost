// recorder.js — tideRecorder: the brass tide-recorder bolted to the sled.
// It stamps a split at every landmark first reached, traces potency against
// the rising tide, and prints the whole day on the delivery report — the
// evidence behind the grade.

export function createTideRecorder() {
  return {
    splits: [],          // { landmarkId, name, clock, tideLevel, potency }
    seen: new Set(),
    routeTaken: 'open pans',
    routeSeconds: {},
    peakTide: 0,
    distanceTravelled: 0,
  };
}

export function recordLandmarkSplit(recorder, landmark, { clockFace, tideLevel, potencyValue }) {
  if (recorder.seen.has(landmark.id)) return null;
  recorder.seen.add(landmark.id);
  const split = {
    landmarkId: landmark.id, name: landmark.name,
    clock: clockFace, tideLevel, potency: Math.round(potencyValue),
  };
  recorder.splits.push(split);
  return split;
}

export function recordRouteSecond(recorder, routeId, dt) {
  if (!routeId) return;
  recorder.routeSeconds[routeId] = (recorder.routeSeconds[routeId] || 0) + dt;
  let best = null, bestSeconds = 0;
  for (const [id, seconds] of Object.entries(recorder.routeSeconds)) {
    if (seconds > bestSeconds) { bestSeconds = seconds; best = id; }
  }
  recorder.routeTaken = best || 'open pans';
}

export function recordTravel(recorder, distance, tideLevel) {
  recorder.distanceTravelled += distance;
  if (tideLevel > recorder.peakTide) recorder.peakTide = tideLevel;
}

export function recorderSplitLines(recorder) {
  return recorder.splits.map((s) =>
    `${s.clock}  ${s.name}  ·  tide ${Math.round(s.tideLevel * 100)}%  ·  potency ${s.potency}`);
}

export function recorderSummary(recorder, routeName) {
  return {
    routeTaken: routeName || recorder.routeTaken,
    peakTidePercent: Math.round(recorder.peakTide * 100),
    distanceKm: (recorder.distanceTravelled / 1000).toFixed(1),
    splits: recorder.splits.length,
  };
}
