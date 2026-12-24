// choice.js — the forced choice the tide sets every day: Maren the
// salt-raker is stranded on a flooding pan. Rescue her and the medicine
// rides slower and later, but the flats remember it; press on and the
// potency is preserved while your name is not. Both prices are printed on
// the modal before the player commits — no hidden arithmetic.

export const STRANDED_WORKER_CHOICE = {
  id: 'maren-on-the-pan',
  title: 'Maren is stranded on the flooding pan',
  body: [
    'Maren the salt-raker waves from a shrinking white pan. The tide is',
    'already around her ankles. Your crate is fever medicine; the village',
    'is waiting; the water is not.',
  ],
  options: [
    {
      id: 'rescue', label: 'RESCUE MAREN',
      priceLines: [
        'Costs ~25 minutes of tide turning the sled around',
        'Extra weight: 18% slower until she steps off',
        'Reputation +2 — the flats remember',
        'She opens the reed gate shortcut to Fever Village',
      ],
    },
    {
      id: 'press-on', label: 'PRESS ON WITH THE MEDICINE',
      priceLines: [
        'Potency preserved — no minutes lost',
        'Reputation −2 — word travels faster than tide',
        'Fever Village pays 15% less: they will hear of it',
        'The reed gate stays woven shut',
      ],
    },
  ],
};

// Apply the choice to the courier state. `state` carries reputation,
// passengerWeight (speed factor), gateOpen, leftWorker, and the tide clock
// (rescue burns minutes). Returns the consequence lines for the report.
export function applyStrandedWorkerChoice(state, optionId) {
  if (optionId === 'rescue') {
    state.reputation += 2;
    state.passenger = 'Maren';
    state.passengerSpeedFactor = 0.82;
    state.gateOpen = true;
    state.leftWorker = false;
    if (state.tideClock) state.tideClock.elapsedSeconds += 25; // ~25 clock-minutes
    state.choiceMade = 'rescue';
    return [
      'You turned the sled and hauled Maren aboard, rake and all.',
      'She rides heavy and grateful, and points out the reed gate she keeps.',
    ];
  }
  state.reputation -= 2;
  state.passenger = null;
  state.passengerSpeedFactor = 1;
  state.gateOpen = false;
  state.leftWorker = true;
  state.choiceMade = 'press-on';
  return [
    'You poled past with your eyes on the crate. Maren stopped waving.',
    'By evening every kitchen on the flats will know the tide-post passed her by.',
  ];
}

export function choiceConsequenceLine(choiceMade) {
  if (choiceMade === 'rescue') return 'Choice: rescued Maren (+2 reputation, reed gate opened, slower ride)';
  if (choiceMade === 'press-on') return 'Choice: pressed on past Maren (−2 reputation, village pays 15% less)';
  return 'Choice: the pan was never crossed — Maren was not met today';
}
