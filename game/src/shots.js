// shots.js — staging states for the four screenshots (?shot=N&seed=7). Each
// stages a real moment of the game with the real systems set to honest
// mid-day values, then freezes the simulation so the render is stable:
//   1 map      — full map: landmarks, route line, drowned Low Causeway, tasks
//   2 causeway — sledding a flooding causeway under the full HUD
//   3 choice   — Maren on the pan, both prices on the modal
//   4 report   — delivery grade, tide-recorder splits, season log, refits

import { landmarkById } from './world.js';
import { tideLevelAt } from './tide.js';
import { paymentForDelivery } from './potency.js';
import { errandState } from './tasks.js';
import { recordSeasonDay } from './season.js';

function setTideElapsed(state, seconds) {
  state.tideClock.elapsedSeconds = seconds;
  state.tideLevel = tideLevelAt(state.tideClock);
  state.tideClock.peakLevel = state.tideLevel;
}

function placeCourier(state, x, y, mode = 'sled') {
  state.player.x = x;
  state.player.y = y;
  state.player.mode = mode;
  state.player.facing = 1;
  state.player.walkPhase = 1.2;
  state.sled.x = x;
  state.sled.y = y;
  state.cam.x = x + 190; // lookahead: the road ahead, not the road behind
  state.cam.y = y - 40;
}

export function stageShot(state, shotNumber, helpers) {
  state.frozen = true;
  state.time = 12.3;
  helpers.startDay(1);
  const fever = landmarkById('fever');
  state.objective = { x: fever.x, y: fever.y };
  state.purse.shells = 47;
  state.reputation = 1;

  if (shotNumber === 1) {
    // Midday on the Low Causeway — and the causeway has just drowned.
    placeCourier(state, 3450, 1520, 'sled');
    setTideElapsed(state, 194); // tide ~57%: Low Causeway drowned
    state.potency.value = 74;
    state.potency.soaked = 38;
    state.stamina = 66;
    state.sledDamage = { runners: 34, sail: 22, crate: 28 };
    state.routeHighlight = 'low';
    state.routeName = 'Low Causeway (drowned)';
    errandState(state.quests, 'eel-baskets').stage = 'deliver';
    state.screen = 'map';
  } else if (shotNumber === 2) {
    // Poling the sled east as the Low Causeway starts to flood, Bell Shrine
    // ahead to the south-east, Maren's pan to the north.
    placeCourier(state, 2180, 1780, 'sled');
    setTideElapsed(state, 158); // tide ~44%: flooding, not yet drowned
    state.potency.value = 78;
    state.potency.soaked = 24;
    state.stamina = 62;
    state.sledDamage = { runners: 38, sail: 24, crate: 31 };
    state.routeHighlight = 'low';
    state.routeName = 'Low Causeway';
    state.terrainLabel = 'Shallow tide on the Low Causeway — pole hard!';
    state.waypoint = { x: 3150, y: 1560 };
    errandState(state.quests, 'eel-baskets').stage = 'deliver';
    state.toast = '⚠ Low Causeway is flooding — the Reed Cut is still open';
    state.toastTimer = 99;
    state.screen = 'play';
  } else if (shotNumber === 3) {
    // The forced choice, with Maren waving on her pan behind the modal.
    placeCourier(state, 1880, 1680, 'sled');
    setTideElapsed(state, 166); // tide ~47%
    state.potency.value = 76;
    state.potency.soaked = 30;
    state.stamina = 58;
    state.sledDamage = { runners: 41, sail: 27, crate: 33 };
    state.routeHighlight = 'low';
    state.routeName = 'Low Causeway';
    state.terrainLabel = 'Mudflat — Maren\'s pan is flooding';
    state.screen = 'choice';
  } else if (shotNumber === 4) {
    // End of day 1: delivered grade A after rescuing Maren, refits on offer.
    placeCourier(state, fever.x - 120, fever.y + 60, 'sled');
    setTideElapsed(state, 226);
    state.potency.value = 74;
    state.passenger = null;
    state.gateOpen = true;
    state.choiceMade = 'rescue';
    state.reputation = 3;
    state.purse.shells = 138;
    state.ownedRefits.waxedCrate = true;
    const payment = paymentForDelivery({ potencyValue: 74, reputation: 3, leftWorker: false, delivered: true });
    state.report = {
      day: 1, delivered: true, reason: 'Delivered to Fever Village at 13:32, ahead of the sealing tide.',
      grade: payment.grade, potencyValue: 74, payment,
      routeName: 'Low Causeway → Reed gate shortcut',
      choiceMade: 'rescue', peakTidePercent: 71, distanceKm: '5.4',
      splits: [
        '06:00  Saltgate Apothecary  ·  tide 4%  ·  potency 100',
        '07:41  Sledwright of Saltgate  ·  tide 14%  ·  potency 93',
        '09:18  Windmill of Reeds  ·  tide 31%  ·  potency 86',
        '10:52  Bell Shrine  ·  tide 47%  ·  potency 79',
        '12:07  Eel Village  ·  tide 59%  ·  potency 76',
        '13:32  Fever Village  ·  tide 71%  ·  potency 74',
      ],
      trace: [100, 97, 94, 91, 88, 85, 82, 80, 78, 76, 75, 74],
      errandsDone: ['Eel baskets for the fever pots (+14 shells)'],
      shellsEarned: payment.shells + 14,
    };
    recordSeasonDay(state.season, {
      day: 1, delivered: true, grade: payment.grade.grade,
      shellsEarned: state.report.shellsEarned, choiceMade: 'rescue',
    });
    state.screen = 'report';
  }
  return state;
}
