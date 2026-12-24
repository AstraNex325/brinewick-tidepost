// damage.js — sledDamage: the mud-sled wears by parts. Runners grind in the
// Reed Cut, the sail tears at speed, the crate cracks in deep water — and a
// cracked crate drains medicinePotency faster (see potency.js). Workshops
// mend parts for shells and minutes; both prices are shown before you pay.

export const SLED_PARTS = [
  { id: 'runners', label: 'Runners', mendShells: 9, mendMinutes: 14,
    effect: 'Worn runners drag: sled speed falls.' },
  { id: 'sail', label: 'Reed sail', mendShells: 8, mendMinutes: 11,
    effect: 'A torn sail poles slower and drains stamina faster.' },
  { id: 'crate', label: 'Medicine crate', mendShells: 7, mendMinutes: 9,
    effect: 'A cracked crate leaks potency every minute.' },
];

export function createSledDamage() {
  return { runners: 0, sail: 0, crate: 0 }; // 0 sound .. 100 wrecked
}

// Wear for one step of sledding. terrainWear comes from TERRAIN in world.js;
// broad runners (refit) halve runner wear; speedFactor 0..1 of full pace.
export function stepSledDamage(damage, dt, { terrainWear = 0, speedFactor = 1, deepWater = false, broadRunners = false } = {}) {
  if (speedFactor <= 0.02) return damage;
  const runnerRate = terrainWear * (broadRunners ? 0.45 : 1);
  damage.runners = Math.min(100, damage.runners + runnerRate * 0.55 * speedFactor * dt);
  damage.sail = Math.min(100, damage.sail + (0.05 + terrainWear * 0.22) * speedFactor * dt);
  const crateRate = deepWater ? 0.35 : terrainWear * 0.18;
  damage.crate = Math.min(100, damage.crate + crateRate * speedFactor * dt);
  return damage;
}

// How the damage bites back into the other systems.
export function sledSpeedFactor(damage, refitEffects = {}) {
  const runnerDrag = 1 - (damage.runners / 100) * 0.42;
  const sailDrag = 1 - (damage.sail / 100) * 0.30;
  const sailBoost = refitEffects.reedSail ? 1.16 : 1;
  return Math.max(0.35, runnerDrag * sailDrag * sailBoost);
}

export function crateCrackedFraction(damage) {
  return Math.max(0, (damage.crate - 25) / 75); // cracks start leaking past 25
}

export function polingStaminaFactor(damage) {
  return 1 + (damage.sail / 100) * 0.8;
}

export function repairQuote(damage, partId) {
  const part = SLED_PARTS.find((p) => p.id === partId);
  if (!part) return null;
  const wear = damage[partId];
  if (wear < 4) return { part, wear, shells: 0, minutes: 0, needed: false };
  const frac = wear / 100;
  return {
    part, wear,
    shells: Math.max(2, Math.round(part.mendShells * frac)),
    minutes: Math.max(3, Math.round(part.mendMinutes * frac)),
    needed: true,
  };
}

export function repairAllQuote(damage) {
  const rows = SLED_PARTS.map((p) => repairQuote(damage, p.id));
  return {
    rows,
    shells: rows.reduce((s, r) => s + r.shells, 0),
    minutes: rows.reduce((s, r) => s + r.minutes, 0),
    needed: rows.some((r) => r.needed),
  };
}

// Pay and mend. Returns false (and changes nothing) if the courier cannot
// afford it — workshops do not run a tab for the tide-post.
export function applyRepair(damage, partId, purse) {
  const quote = repairQuote(damage, partId);
  if (!quote || !quote.needed) return { ok: false, reason: 'sound', quote };
  if (purse.shells < quote.shells) return { ok: false, reason: 'shells', quote };
  purse.shells -= quote.shells;
  damage[partId] = 0;
  return { ok: true, quote };
}

export function damageSummary(damage) {
  const worst = Math.max(damage.runners, damage.sail, damage.crate);
  if (worst < 15) return 'sound';
  if (worst < 40) return 'scuffed';
  if (worst < 70) return 'strained';
  return 'near wrecked';
}
