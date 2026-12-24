// tasks.js — the quest tracker: one main task (the medicine, always) plus
// side errands villagers press on the courier. Errands pay shells and
// reputation, but every detour is paid for in tide and potency — that trade
// is the game.

export const MAIN_TASK = {
  id: 'medicine',
  title: 'Carry the fever medicine to Fever Village',
  detail: 'Before the spring tide seals the village causeway.',
};

export const ERRAND_CATALOG = [
  {
    id: 'shrine-bell', title: 'The lost shrine bell',
    giverId: 'shrine', pickupId: 'windmill', targetId: 'shrine',
    offer: 'The Bell Shrine lost its hand-bell in the reed beds by the Windmill of Reeds.',
    stageText: ['Find the hand-bell at the Windmill of Reeds', 'Carry the hand-bell back to Bell Shrine'],
    shells: 18, reputation: 1,
  },
  {
    id: 'eel-baskets', title: 'Eel baskets for the fever pots',
    giverId: 'eel', pickupId: 'eel', targetId: 'fever',
    offer: 'Eel Village has baskets of eels for the fever village soup pots — same road as you.',
    stageText: ['Collect the eel baskets at Eel Village', 'Deliver the eel baskets to Fever Village'],
    shells: 14, reputation: 1,
  },
  {
    id: 'keeper-letter', title: 'A letter for the lighthouse keeper',
    giverId: 'saltgate', pickupId: 'saltgate', targetId: 'lighthouse',
    offer: 'A sealed letter for the keeper of the Leaning Lighthouse. North is a long way back.',
    stageText: ['Take the sealed letter at Saltgate Apothecary', 'Deliver the letter to the Leaning Lighthouse'],
    shells: 22, reputation: 2,
  },
];

export function errandById(id) {
  return ERRAND_CATALOG.find((e) => e.id === id) || null;
}

export function createQuestTracker() {
  return {
    main: { ...MAIN_TASK, done: false },
    errands: ERRAND_CATALOG.map((e) => ({ id: e.id, stage: 'offered' })), // offered|fetch|deliver|done
    completedToday: [],
  };
}

export function errandState(tracker, id) {
  return tracker.errands.find((e) => e.id === id) || null;
}

// Errands on offer at a landmark right now (giver here, not yet accepted).
export function errandsOfferedAt(tracker, landmarkId) {
  return ERRAND_CATALOG.filter((e) =>
    e.giverId === landmarkId && errandState(tracker, e.id).stage === 'offered');
}

// What E would do for errands at this landmark: accept, pick up, or deliver.
export function errandActionAt(tracker, landmarkId) {
  for (const e of ERRAND_CATALOG) {
    const state = errandState(tracker, e.id);
    if (state.stage === 'fetch' && e.pickupId === landmarkId) return { type: 'pickup', errand: e };
    if (state.stage === 'deliver' && e.targetId === landmarkId) return { type: 'deliver', errand: e };
  }
  const offered = errandsOfferedAt(tracker, landmarkId);
  if (offered.length) return { type: 'accept', errand: offered[0] };
  return null;
}

export function advanceErrand(tracker, id, purse) {
  const errand = errandById(id);
  const state = errandState(tracker, id);
  if (!errand || !state) return null;
  if (state.stage === 'offered') {
    state.stage = errand.pickupId === errand.giverId ? 'deliver' : 'fetch';
    return { message: `Errand taken: ${errand.title}`, shells: 0, reputation: 0 };
  }
  if (state.stage === 'fetch') {
    state.stage = 'deliver';
    return { message: `Picked up — now to the ${'destination'}.`, shells: 0, reputation: 0, errand };
  }
  if (state.stage === 'deliver') {
    state.stage = 'done';
    tracker.completedToday.push(id);
    if (purse) purse.shells += errand.shells;
    return {
      message: `${errand.title} done: +${errand.shells} shells, reputation +${errand.reputation}`,
      shells: errand.shells, reputation: errand.reputation, errand,
    };
  }
  return null;
}

// Lines for the HUD quest tracker and the map task panel.
export function questTrackerLines(tracker) {
  const lines = [{ title: tracker.main.title, detail: tracker.main.detail, main: true, done: tracker.main.done }];
  for (const e of ERRAND_CATALOG) {
    const state = errandState(tracker, e.id);
    if (state.stage === 'fetch') lines.push({ title: e.title, detail: e.stageText[0], main: false, done: false });
    else if (state.stage === 'deliver') lines.push({ title: e.title, detail: e.stageText[1], main: false, done: false });
    else if (state.stage === 'done') lines.push({ title: e.title, detail: 'Done — paid in shells and thanks.', main: false, done: true });
  }
  return lines;
}

// Where the current errand stage wants the courier to go (for the waypoint
// line when the player tracks an errand instead of the medicine).
export function errandTargetId(tracker, id) {
  const errand = errandById(id);
  const state = errandState(tracker, id);
  if (!errand || !state || state.stage === 'done' || state.stage === 'offered') return null;
  return state.stage === 'fetch' ? errand.pickupId : errand.targetId;
}
