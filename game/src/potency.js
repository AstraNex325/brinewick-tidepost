// potency.js — medicinePotency: the fever medicine spoils as you carry it.
// Time, noon heat, a wet crate and a cracked crate all drain it; the grade
// it arrives with (S/A/B/C/D) is what Fever Village pays for. This is the
// clock that makes detours a decision instead of a stroll.

export function createMedicinePotency(refitEffects = {}) {
  return {
    value: 100,
    soaked: 0, // accumulated wetness 0..100, shown as the crate dripping
    waxed: !!refitEffects.waxedCrate,
    trace: [{ t: 0, value: 100 }],
    traceTimer: 0,
  };
}

// One second of carrying. `wet` is terrain wetness (0 dry pan .. 2.6 deep
// water); `crateCracked` is 0..1 from sledDamage; `heat` from the tide
// clock's day phase. Returns the potency lost this step.
export function stepMedicinePotency(potency, dt, { heat = 1, wet = 0, crateCracked = 0 } = {}) {
  const waxFactor = potency.waxed ? 0.45 : 1;
  const timeDecay = 0.15 * heat;                       // the medicine ages
  const wetDecay = wet * 0.30 * waxFactor;              // tide water spoils it
  const crackDecay = crateCracked * 0.10;               // a cracked crate leaks strength
  const lost = (timeDecay + wetDecay + crackDecay) * dt;
  potency.value = Math.max(0, potency.value - lost);
  if (wet > 0) potency.soaked = Math.min(100, potency.soaked + wet * 9 * dt * waxFactor);
  else potency.soaked = Math.max(0, potency.soaked - 2.2 * dt);
  potency.traceTimer += dt;
  if (potency.traceTimer >= 6) {
    potency.traceTimer = 0;
    potency.trace.push({ t: potency.trace.length * 6, value: potency.value });
  }
  return lost;
}

export const DELIVERY_GRADES = [
  { grade: 'S', min: 85, shells: 120, label: 'S — fresh as dawn', color: '#e4572e' },
  { grade: 'A', min: 70, shells: 92, label: 'A — strong medicine', color: '#2a9d8f' },
  { grade: 'B', min: 55, shells: 64, label: 'B — still works', color: '#457b9d' },
  { grade: 'C', min: 40, shells: 38, label: 'C — weak but welcome', color: '#b08900' },
  { grade: 'D', min: 0.01, shells: 16, label: 'D — barely medicine', color: '#8d6e63' },
  { grade: '—', min: 0, shells: 0, label: 'Spoiled — nothing to deliver', color: '#666666' },
];

export function deliveryGradeForPotency(value) {
  for (const row of DELIVERY_GRADES) {
    if (value >= row.min && (row.min > 0 || value <= 0)) {
      if (row.grade === '—' && value > 0) continue;
      return row;
    }
  }
  return DELIVERY_GRADES[DELIVERY_GRADES.length - 1];
}

// What the village pays: grade price, reputation bonus, and the cold
// shoulder if word travelled that you left Maren on the pan.
export function paymentForDelivery({ potencyValue, reputation = 0, leftWorker = false, delivered = true }) {
  if (!delivered) return { shells: 0, grade: deliveryGradeForPotency(0), reputationBonus: 0, coldShoulder: 0 };
  const grade = deliveryGradeForPotency(potencyValue);
  const reputationBonus = Math.max(0, reputation) * 4;
  const coldShoulder = leftWorker ? Math.round(grade.shells * 0.15) : 0;
  return {
    shells: Math.max(0, grade.shells + reputationBonus - coldShoulder),
    grade, reputationBonus, coldShoulder,
  };
}

export function potencyBand(value) {
  if (value >= 85) return 'fresh';
  if (value >= 70) return 'strong';
  if (value >= 55) return 'fading';
  if (value >= 40) return 'weak';
  if (value > 0) return 'spoiling';
  return 'spoiled';
}
