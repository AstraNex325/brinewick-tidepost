// refits.js — refitCatalog: between days the courier spends shells earned
// from grades and errands on gear that bends the other systems — a waxed
// crate against potency loss, broad runners against Reed Cut wear, a reed
// sail for speed, a tide chart that prints flood times on the map, and a
// storm lantern that keeps stamina up in the sealing light.

export const REFIT_CATALOG = [
  { id: 'waxedCrate', name: 'Waxed crate', shells: 45,
    effect: 'Wet ground spoils the medicine less than half as fast.' },
  { id: 'broadRunners', name: 'Broad runners', shells: 40,
    effect: 'Runner wear in mud and reeds is halved.' },
  { id: 'reedSail', name: 'Tall reed sail', shells: 55,
    effect: 'Sled speed +16% whenever the sail is sound.' },
  { id: 'tideChart', name: 'Tide chart', shells: 35,
    effect: 'Map prints the exact flood time of every causeway.' },
  { id: 'stormLantern', name: 'Storm lantern', shells: 30,
    effect: 'Stamina drains 30% slower; the sealing light cannot rush you.' },
];

export function refitById(id) {
  return REFIT_CATALOG.find((r) => r.id === id) || null;
}

export function createRefitOwnership() {
  return { waxedCrate: false, broadRunners: false, reedSail: false, tideChart: false, stormLantern: false };
}

// The flat effects object the other systems read.
export function refitEffects(owned) {
  return {
    waxedCrate: !!owned.waxedCrate,
    broadRunners: !!owned.broadRunners,
    reedSail: !!owned.reedSail,
    tideChart: !!owned.tideChart,
    stormLantern: !!owned.stormLantern,
    staminaDrainFactor: owned.stormLantern ? 0.7 : 1,
  };
}

export function buyRefit(owned, purse, refitId) {
  const refit = refitById(refitId);
  if (!refit) return { ok: false, reason: 'unknown' };
  if (owned[refitId]) return { ok: false, reason: 'owned', refit };
  if (purse.shells < refit.shells) return { ok: false, reason: 'shells', refit };
  purse.shells -= refit.shells;
  owned[refitId] = true;
  return { ok: true, refit };
}

export function affordableRefits(owned, purse) {
  return REFIT_CATALOG.filter((r) => !owned[r.id] && purse.shells >= r.shells);
}
