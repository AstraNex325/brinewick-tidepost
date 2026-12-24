// main.js — TIDEPOST OF BRINEWICK: carry the fever medicine across the salt
// flats on foot and by mud-sled before the spring tide drowns the causeways.
// The loop: title -> a day on the flats (tide, potency, damage, stamina,
// routes, errands, one forced choice) -> delivery report with grade stamp
// and tide-recorder splits -> refits -> next, higher tide -> season verdict.

import { WORLD, LANDMARKS, ROUTES, landmarkById, terrainInfoAt, routeChoiceAt, onNarrowReedPath, generateDecor, generateVillagers, stepVillager, mulberry32, TOLL_GATE, MAREN_GATE } from './world.js';
import { createTideClock, stepTideClock, tideLevelAt, clockFace, dayPhase, feverVillageSealed, floodWarnings } from './tide.js';
import { createMedicinePotency, stepMedicinePotency, paymentForDelivery } from './potency.js';
import { createSledDamage, stepSledDamage, sledSpeedFactor, crateCrackedFraction, polingStaminaFactor, applyRepair } from './damage.js';
import { createQuestTracker, errandActionAt, advanceErrand } from './tasks.js';
import { applyStrandedWorkerChoice, choiceConsequenceLine } from './choice.js';
import { REFIT_CATALOG, createRefitOwnership, refitEffects, buyRefit } from './refits.js';
import { SEASON_DAYS, dayParams, createSeasonLog, recordSeasonDay, seasonTotals, seasonVerdict } from './season.js';
import { createTideRecorder, recordLandmarkSplit, recordRouteSecond, recordTravel, recorderSplitLines, recorderSummary } from './recorder.js';
import { createInput, CONTROLS_LINE } from './input.js';
import { drawWorld, unproject, VIEW } from './render.js';
import { drawHud, drawChoiceModal, drawRepairModal, panel, text, wrapText, bar, INK, ACCENT, TEAL } from './hud.js';
import { drawFullMap } from './map.js';
import { soundBank, ensureAudio, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const input = createInput(canvas, VIEW.width, VIEW.height);

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shotNumber = Number(params.get('shot') || 0);

const state = {
  screen: 'title', time: 0, frozen: false, seed,
  day: 1, dayName: SEASON_DAYS[0].name,
  tideClock: createTideClock(dayParams(1)), tideLevel: 0, dayPhaseId: 'dawn',
  player: { x: 520, y: 2680, mode: 'sled', facing: 1, walkPhase: 0 },
  sled: { x: 520, y: 2680 },
  cam: { x: 700, y: 2620 },
  potency: createMedicinePotency(), sledDamage: createSledDamage(),
  stamina: 100, purse: { shells: 30 }, reputation: 0,
  quests: createQuestTracker(), recorder: createTideRecorder(),
  season: createSeasonLog(), ownedRefits: createRefitOwnership(),
  effects: refitEffects(createRefitOwnership()),
  passenger: null, passengerSpeedFactor: 1, gateOpen: false,
  leftWorker: false, choiceMade: null, choiceSeen: false, workerGone: false,
  routeHighlight: 'low', routeName: 'Low Causeway', terrainLabel: 'Village lane',
  objective: { x: 4680, y: 1420 }, waypoint: null,
  decor: generateDecor(seed), villagers: generateVillagers(seed),
  prompt: null, toast: null, toastTimer: 0, repairAt: null,
  report: null, reportTimer: 0, tollPaid: false,
  choiceButtons: [], repairButtons: [], reportButtons: [],
  warnedRoutes: new Set(), soundTimer: 0, blockToastTimer: 0,
};
const villagerRand = mulberry32(seed * 31 + 7);

function toast(message, seconds = 4) {
  state.toast = message;
  state.toastTimer = seconds;
}

function startDay(day) {
  state.day = day;
  const paramsForDay = dayParams(day);
  state.dayName = paramsForDay.name;
  state.tideClock = createTideClock(paramsForDay);
  state.tideLevel = tideLevelAt(state.tideClock);
  state.dayPhaseId = dayPhase(state.tideClock).id;
  state.effects = refitEffects(state.ownedRefits);
  state.potency = createMedicinePotency(state.effects);
  state.stamina = 100;
  const start = landmarkById('saltgate');
  state.player = { x: start.x + 90, y: start.y + 40, mode: 'sled', facing: 1, walkPhase: 0 };
  state.sled = { x: state.player.x, y: state.player.y };
  state.cam = { x: state.player.x + 190, y: state.player.y - 40 };
  state.quests = createQuestTracker();
  state.recorder = createTideRecorder();
  state.passenger = null;
  state.passengerSpeedFactor = 1;
  state.leftWorker = false;
  state.choiceMade = null;
  state.choiceSeen = false;
  state.workerGone = false;
  state.tollPaid = false;
  state.waypoint = null;
  state.routeHighlight = 'low';
  state.routeName = 'Low Causeway';
  state.objective = { x: landmarkById('fever').x, y: landmarkById('fever').y };
  state.warnedRoutes = new Set();
  state.report = null;
  recordLandmarkSplit(state.recorder, start, {
    clockFace: clockFace(state.tideClock), tideLevel: state.tideLevel, potencyValue: 100,
  });
}

function newSeason() {
  state.purse = { shells: 30 };
  state.reputation = 0;
  state.ownedRefits = createRefitOwnership();
  state.sledDamage = createSledDamage();
  state.season = createSeasonLog();
  state.gateOpen = false;
  startDay(1);
}

function nearestLandmark(maxDistance = 260) {
  let best = null, bestD = maxDistance;
  for (const l of LANDMARKS) {
    const d = Math.hypot(l.x - state.player.x, l.y - state.player.y);
    if (d < bestD) { bestD = d; best = l; }
  }
  return best;
}

function finishDay(delivered, reason) {
  const payment = paymentForDelivery({
    potencyValue: state.potency.value, reputation: state.reputation,
    leftWorker: state.leftWorker, delivered,
  });
  state.purse.shells += payment.shells;
  state.quests.main.done = delivered;
  const route = ROUTES.find((r) => r.id === state.recorder.routeTaken);
  const summary = recorderSummary(state.recorder, route ? route.name : 'Open pans');
  const errandsDone = state.quests.completedToday.map((id) => id);
  state.report = {
    day: state.day, delivered, reason,
    grade: payment.grade, potencyValue: Math.round(state.potency.value), payment,
    routeName: summary.routeTaken, choiceMade: state.choiceMade,
    peakTidePercent: summary.peakTidePercent, distanceKm: summary.distanceKm,
    splits: recorderSplitLines(state.recorder),
    trace: state.potency.trace.map((p) => Math.round(p.value)),
    errandsDone, shellsEarned: payment.shells,
  };
  recordSeasonDay(state.season, {
    day: state.day, delivered, grade: payment.grade.grade,
    shellsEarned: payment.shells, choiceMade: state.choiceMade,
  });
  state.reportTimer = 0;
  state.screen = 'report';
  if (delivered) { soundBank.stamp(); soundBank.coin(); } else soundBank.fail();
}

function deliverMedicine() {
  finishDay(true,
    `Delivered to Fever Village at ${clockFace(state.tideClock)}, tide ${Math.round(state.tideLevel * 100)}% and rising.`);
}

function interact() {
  const near = nearestLandmark(270);
  const sledDistance = Math.hypot(state.sled.x - state.player.x, state.sled.y - state.player.y);
  if (near && near.id === 'fever') { deliverMedicine(); return; }
  if (near) {
    const action = errandActionAt(state.quests, near.id);
    if (action) {
      const result = advanceErrand(state.quests, action.errand.id, state.purse);
      if (result) {
        state.reputation += result.reputation || 0;
        toast(action.type === 'accept' ? `Errand taken: ${action.errand.title}` : result.message, 5);
        soundBank.coin();
        return;
      }
    }
    if (near.kind === 'workshop') {
      state.repairAt = near;
      state.screen = 'repair';
      return;
    }
    if (near.id === 'shrine') {
      state.stamina = 100;
      state.tideClock.elapsedSeconds += 8; // resting costs tide-minutes
      soundBank.bell();
      toast('You ring the shrine bell and rest. Stamina full; the tide did not wait.', 5);
      return;
    }
    if (near.id === 'eel') {
      if (state.purse.shells >= 5 && state.stamina < 95) {
        state.purse.shells -= 5;
        state.stamina = Math.min(100, state.stamina + 60);
        soundBank.coin();
        toast('Eel noodles at the stall: stamina restored for 5 shells.', 4);
        return;
      }
      toast('Eel Village: noodle stalls (5 shells), gossip, eel baskets.', 4);
      return;
    }
    if (near.id === 'saltgate') {
      toast('The apothecary presses the crate into your hands: "East. Before the tide."', 5);
      return;
    }
    if (near.id === 'lighthouse') {
      toast('The keeper leans out: "Lamp\'s lit. Mind the Low Causeway after midday."', 5);
      return;
    }
  }
  if (state.player.mode === 'sled') {
    state.player.mode = 'foot';
    state.sled.x = state.player.x;
    state.sled.y = state.player.y;
    toast('You step off the sled. Foot can climb steps and thread narrow reed paths.', 4);
  } else if (sledDistance < 150) {
    state.player.mode = 'sled';
    toast('Aboard the mud-sled: fast on mud and shallow tide, barred from steps.', 4);
  }
}

function computePrompt() {
  const near = nearestLandmark(270);
  if (near && near.id === 'fever') return 'E — DELIVER the fever medicine';
  if (near) {
    const action = errandActionAt(state.quests, near.id);
    if (action) {
      if (action.type === 'accept') return `E — errand: ${action.errand.title}`;
      if (action.type === 'pickup') return `E — pick up: ${action.errand.title}`;
      return `E — deliver: ${action.errand.title}`;
    }
    if (near.kind === 'workshop') return `E — ${near.name}: mend the sled`;
    if (near.id === 'shrine') return 'E — ring the bell and rest (stamina)';
    if (near.id === 'eel') return 'E — eel noodles, 5 shells (stamina)';
  }
  if (state.player.mode === 'sled') return 'E — step off the sled';
  const sledDistance = Math.hypot(state.sled.x - state.player.x, state.sled.y - state.player.y);
  if (sledDistance < 150) return 'E — board the mud-sled';
  return null;
}

function updatePlay(dt) {
  state.tideLevel = stepTideClock(state.tideClock, dt);
  const phase = dayPhase(state.tideClock);
  state.dayPhaseId = phase.id;
  for (const warning of floodWarnings(state.tideLevel)) {
    if (!state.warnedRoutes.has(warning)) {
      state.warnedRoutes.add(warning);
      toast(`⚠ ${warning}`, 5);
      soundBank.warning();
    }
  }

  const move = input.moveVector();
  const terrain = terrainInfoAt(state.player.x, state.player.y, state.tideLevel);
  state.terrainLabel = `${terrain.label}${state.player.mode === 'sled' ? ' · sled' : ' · on foot'}`;
  const route = routeChoiceAt(state.player.x, state.player.y);
  if (route) {
    state.routeHighlight = route.id;
    state.routeName = route.name;
    recordRouteSecond(state.recorder, route.id, dt);
  } else {
    state.routeName = 'Open pans';
  }

  const sprinting = input.sprinting() && state.stamina > 1 && move.active;
  let speed = 0;
  if (state.player.mode === 'sled') {
    speed = 92 * terrain.sled * sledSpeedFactor(state.sledDamage, state.effects);
    if (terrain.sled === 0 || onNarrowReedPath(state.player.x, state.player.y)) {
      speed = 0;
      if (move.active && state.blockToastTimer <= 0) {
        toast('The sled cannot climb steps or thread narrow reed paths — go on foot (E).', 4);
        state.blockToastTimer = 6;
      }
    }
    if (sprinting) speed *= 1.38;
  } else {
    speed = 60 * terrain.foot * (sprinting ? 1.55 : 1);
    if (route && route.id === 'reed') {
      speed *= 0.45; // the Reed Cut is sled water, too deep to wade fast
      if (move.active && state.blockToastTimer <= 0) {
        toast('The Reed Cut is sled-only water — wading is slow and soaks the crate.', 4);
        state.blockToastTimer = 6;
      }
    }
  }
  speed *= state.passengerSpeedFactor;
  if (state.stamina <= 1) speed *= 0.72;

  const oldX = state.player.x, oldY = state.player.y;
  if (move.active && speed > 0) {
    state.player.x += move.x * speed * dt;
    state.player.y += move.y * speed * dt;
    if (move.x !== 0) state.player.facing = move.x > 0 ? 1 : -1;
    state.player.walkPhase += dt * (state.player.mode === 'sled' ? 5 : 9);
  }
  state.player.x = Math.max(70, Math.min(WORLD.width - 70, state.player.x));
  state.player.y = Math.max(360, Math.min(WORLD.height - 70, state.player.y));

  // Maren's reed gate is a wall until she opens it
  if (!state.gateOpen && Math.hypot(state.player.x - MAREN_GATE.x, state.player.y - MAREN_GATE.y) < MAREN_GATE.radius) {
    state.player.x = oldX; state.player.y = oldY;
    if (state.blockToastTimer <= 0) {
      toast('The reed gate is woven shut. Only Maren the salt-raker keeps its knot.', 4);
      state.blockToastTimer = 6;
    }
  }
  // toll gate on the High Salt Road
  if (!state.tollPaid && Math.hypot(state.player.x - TOLL_GATE.x, state.player.y - TOLL_GATE.y) < TOLL_GATE.radius) {
    if (state.reputation >= 3) {
      state.tollPaid = true;
      toast('The toll keeper waves you through: "Tide-post rides free." (reputation 3+)', 5);
    } else if (state.purse.shells >= TOLL_GATE.shells) {
      state.purse.shells -= TOLL_GATE.shells;
      state.tollPaid = true;
      soundBank.coin();
      toast(`Toll paid: ${TOLL_GATE.shells} shells for the High Salt Road.`, 4);
    } else {
      state.player.x = oldX; state.player.y = oldY;
      if (state.blockToastTimer <= 0) {
        toast('Toll gate: 6 shells, or a reputation of 3+. You have neither — turn back.', 5);
        state.blockToastTimer = 6;
      }
    }
  }

  const travelled = Math.hypot(state.player.x - oldX, state.player.y - oldY);
  recordTravel(state.recorder, travelled, state.tideLevel);
  if (state.player.mode === 'sled') {
    state.sled.x = state.player.x;
    state.sled.y = state.player.y;
  }

  // stamina: sprinting and poling drain it; food and rest restore it
  const drainFactor = state.effects.staminaDrainFactor;
  if (move.active && state.player.mode === 'foot' && sprinting) state.stamina -= 10 * drainFactor * dt;
  else if (move.active && state.player.mode === 'sled') {
    const pole = (sprinting ? 7.5 : 1.6) * polingStaminaFactor(state.sledDamage);
    state.stamina -= pole * drainFactor * dt;
  } else if (state.player.mode === 'foot') state.stamina += 6 * dt;
  else state.stamina += 2.5 * dt;
  state.stamina = Math.max(0, Math.min(100, state.stamina));

  // the interlock: terrain wets the crate, cracks leak it, noon cooks it
  stepMedicinePotency(state.potency, dt, {
    heat: phase.heat, wet: terrain.wet,
    crateCracked: crateCrackedFraction(state.sledDamage),
  });
  if (state.player.mode === 'sled' && travelled > 0) {
    stepSledDamage(state.sledDamage, dt, {
      terrainWear: terrain.wear,
      speedFactor: Math.min(1, speed / 95),
      deepWater: terrain.key === 'deep' || terrain.key === 'lagoon',
      broadRunners: state.effects.broadRunners,
    });
  }

  // recorder splits at first arrival
  const near = nearestLandmark(250);
  if (near && near.kind !== 'worker') {
    const split = recordLandmarkSplit(state.recorder, near, {
      clockFace: clockFace(state.tideClock), tideLevel: state.tideLevel,
      potencyValue: state.potency.value,
    });
    if (split && near.id !== 'saltgate') toast(`${near.name} — ${near.blurb}`, 5);
  }

  // the forced choice finds you on the flooding pan
  const worker = landmarkById('worker');
  if (!state.choiceSeen && Math.hypot(state.player.x - worker.x, state.player.y - worker.y) < 320) {
    state.choiceSeen = true;
    state.screen = 'choice';
    soundBank.choice();
  }

  for (const v of state.villagers) stepVillager(v, dt, villagerRand);

  // ambient sound, sparingly
  state.soundTimer -= dt;
  if (state.soundTimer <= 0) {
    state.soundTimer = 2.5 + Math.random() * 3;
    if (move.active && state.player.mode === 'sled') soundBank.pole();
    else if (move.active) soundBank.step();
    else if (Math.random() < 0.4) soundBank.gull();
  }

  if (state.potency.value <= 0) {
    finishDay(false, 'The medicine spoiled on the flats. Fever Village gets an apology, not a cure.');
  } else if (feverVillageSealed(state.tideLevel)) {
    finishDay(false, 'The spring tide sealed Fever Village. The causeway is a river now.');
  }
  state.prompt = computePrompt();
}

function chooseWorker(optionId) {
  const lines = applyStrandedWorkerChoice(state, optionId);
  if (optionId === 'rescue') { state.workerGone = true; soundBank.rescue(); }
  toast(lines[0], 6);
  state.screen = 'play';
}

function handleClicks() {
  if (!input.click) return;
  ensureAudio();
  const { x, y } = input.click;
  const inside = (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  if (state.screen === 'title') { state.screen = 'play'; return; }
  if (state.screen === 'choice') {
    const button = state.choiceButtons.find(inside);
    if (button) chooseWorker(button.id);
    return;
  }
  if (state.screen === 'repair') {
    const button = state.repairButtons.find(inside);
    if (button) repairPart(button.id);
    return;
  }
  if (state.screen === 'report') {
    const button = state.reportButtons.find(inside);
    if (button) {
      if (button.id === 'next') advanceFromReport();
      else buyRefitById(button.id);
    }
    return;
  }
  if (state.screen === 'play' && y > VIEW.horizon) {
    state.waypoint = unproject(state, x, y);
    toast('Waypoint set — the flag marks it in the world and on the map.', 3);
  }
}

function repairPart(partId) {
  const result = applyRepair(state.sledDamage, partId, state.purse);
  if (result.ok) {
    state.tideClock.elapsedSeconds += result.quote.minutes * 0.5; // minutes of tide
    soundBank.coin();
    toast(`${result.quote.part.label} mended: ${result.quote.shells} shells, ${result.quote.minutes} minutes.`, 4);
  } else if (result.reason === 'shells') {
    toast('Not enough shells. Workshops do not run a tab for the tide-post.', 4);
  }
}

function buyRefitById(refitId) {
  const result = buyRefit(state.ownedRefits, state.purse, refitId);
  if (result.ok) {
    state.effects = refitEffects(state.ownedRefits);
    soundBank.coin();
    toast(`${result.refit.name} fitted for tomorrow's tide.`, 4);
  } else if (result.reason === 'shells') {
    toast('Not enough shells for that refit yet.', 3);
  }
}

function advanceFromReport() {
  if (state.day >= 3) {
    state.screen = 'season';
  } else {
    startDay(state.day + 1);
    state.screen = 'play';
    toast(`${state.dayName}. ${dayParams(state.day).feverNote}`, 6);
  }
}

function update(dt) {
  if (state.frozen) return;
  state.time += dt;
  if (state.toastTimer > 0) state.toastTimer -= dt;
  if (state.blockToastTimer > 0) state.blockToastTimer -= dt;
  handleClicks();

  if (input.wasPressed('n')) toast(toggleMute() ? 'Sound off.' : 'Sound on.', 2);

  if (state.screen === 'title') {
    if (input.wasPressed('enter')) { ensureAudio(); state.screen = 'play'; }
  } else if (state.screen === 'play') {
    if (input.wasPressed('m')) state.screen = 'map';
    else if (input.wasPressed('e')) { ensureAudio(); interact(); }
    else updatePlay(dt);
  } else if (state.screen === 'map') {
    if (input.wasPressed('m') || input.wasPressed('enter') || input.wasPressed('escape')) state.screen = 'play';
  } else if (state.screen === 'choice') {
    if (input.wasPressed('1')) chooseWorker('rescue');
    else if (input.wasPressed('2')) chooseWorker('press-on');
  } else if (state.screen === 'repair') {
    if (input.wasPressed('enter') || input.wasPressed('escape') || input.wasPressed('e')) state.screen = 'play';
    else if (input.wasPressed('1')) repairPart('runners');
    else if (input.wasPressed('2')) repairPart('sail');
    else if (input.wasPressed('3')) repairPart('crate');
  } else if (state.screen === 'report') {
    state.reportTimer += dt;
    if (input.wasPressed('enter')) advanceFromReport();
    else {
      REFIT_CATALOG.forEach((refit, i) => {
        if (input.wasPressed(String(i + 1))) buyRefitById(refit.id);
      });
    }
  } else if (state.screen === 'season') {
    if (input.wasPressed('enter')) {
      newSeason();
      state.screen = 'title';
    }
  }

  // camera follows with lookahead toward facing
  const targetX = state.player.x + state.player.facing * 150;
  const targetY = state.player.y - 30;
  state.cam.x += (targetX - state.cam.x) * Math.min(1, dt * 4);
  state.cam.y += (targetY - state.cam.y) * Math.min(1, dt * 4);
  state.cam.x = Math.max(560, Math.min(WORLD.width - 560, state.cam.x));
  state.cam.y = Math.max(430, Math.min(WORLD.height - 430, state.cam.y));
  input.endFrame();
}

// --- screens ---------------------------------------------------------------
function drawTitle() {
  drawWorld(ctx, state);
  ctx.fillStyle = 'rgba(234,249,255,0.42)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 150, 96, 980, 560);
  text(ctx, 'TIDEPOST OF BRINEWICK', VIEW.width / 2, 178, { size: 58, bold: true, align: 'center' });
  wrapText(ctx, 'carry the fever medicine across the salt flats on foot and by mud-sled before the spring tide drowns the causeways',
    VIEW.width / 2 - 400, 222, 800, 32, { size: 24, align: 'center', color: '#33545f' });
  const chips = ['SPRING TIDE', 'POTENCY', 'SLED DAMAGE', 'STAMINA', '3 PRICED ROUTES', 'ERRANDS', 'REFITS'];
  let chipX = VIEW.width / 2 - 430;
  ctx.font = 'bold 16px system-ui, sans-serif';
  for (const chip of chips) {
    const w = ctx.measureText(chip).width + 26;
    panel(ctx, chipX, 300, w, 38, '#e6f4ea');
    text(ctx, chip, chipX + w / 2, 325, { size: 16, bold: true, align: 'center', color: '#1e7a46' });
    chipX += w + 12;
  }
  const lines = [
    'Three days of spring tide. Each dawn the apothecary hands you a crate of',
    'fever medicine; each day the tide rises faster, drowns the Low Causeway',
    'first, and seals Fever Village by afternoon. Choose your route, mind the',
    'crate, mend the sled, run errands if the tide allows — and when Maren is',
    'stranded on her flooding pan, decide what the tide-post is for.',
  ];
  let ly = 392;
  for (const line of lines) {
    text(ctx, line, VIEW.width / 2, ly, { size: 20, align: 'center' });
    ly += 30;
  }
  text(ctx, CONTROLS_LINE, VIEW.width / 2, 566, { size: 17, bold: true, align: 'center', color: '#33545f' });
  panel(ctx, VIEW.width / 2 - 190, 584, 380, 54, ACCENT);
  text(ctx, 'ENTER — take the crate east', VIEW.width / 2, 620, { size: 22, bold: true, align: 'center', color: '#ffffff' });
}

function drawReport() {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#bfe8ff');
  grad.addColorStop(1, '#fff3d6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const report = state.report;
  text(ctx, `DAY ${report.day} — DELIVERY REPORT`, VIEW.width / 2, 56, { size: 36, bold: true, align: 'center' });

  // left: grade, payment, recorder
  panel(ctx, 36, 84, 660, 680);
  // grade stamp, slamming in
  const stampScale = state.frozen ? 1 : Math.min(1, state.reportTimer * 3);
  ctx.save();
  ctx.translate(150, 196);
  ctx.rotate(-0.16);
  ctx.scale(2 - stampScale, 2 - stampScale);
  ctx.strokeStyle = report.grade.color;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, report.delivered ? report.grade.grade : '✕', 0, 34, { size: 92, bold: true, align: 'center', color: report.grade.color });
  ctx.restore();
  text(ctx, report.grade.label, 262, 168, { size: 28, bold: true, color: report.grade.color });
  wrapText(ctx, report.reason, 262, 202, 410, 26, { size: 18, color: '#33545f' });
  text(ctx, `Potency on arrival: ${report.potencyValue} / 100`, 262, 262, { size: 19, bold: true });
  bar(ctx, 262, 272, 380, 16, report.potencyValue / 100, report.grade.color);

  let cy = 330;
  const pay = report.payment;
  const payLines = [
    [`Grade ${pay.grade.grade} payment`, `${pay.grade.shells} shells`],
    [`Reputation bonus`, `+${pay.reputationBonus} shells`],
  ];
  if (pay.coldShoulder) payLines.push(['Cold shoulder (Maren left behind)', `−${pay.coldShoulder} shells`]);
  payLines.push([`TOTAL PAID`, `${pay.shells} shells`]);
  for (const [label, value] of payLines) {
    const bold = label === 'TOTAL PAID';
    text(ctx, label, 64, cy, { size: 18, bold });
    text(ctx, value, 668, cy, { size: 18, bold, align: 'right', color: bold ? TEAL : INK });
    cy += 30;
  }
  cy += 8;
  cy = wrapText(ctx, `Route taken: ${report.routeName} · ${report.distanceKm} km · tide peaked ${report.peakTidePercent}%`,
    64, cy, 600, 24, { size: 17, bold: true, color: '#1778b4' });
  cy += 6;
  cy = wrapText(ctx, choiceConsequenceLine(report.choiceMade), 64, cy, 600, 24, { size: 16.5, color: '#33545f' });
  cy += 10;
  text(ctx, 'TIDE RECORDER — landmark splits', 64, cy, { size: 16, bold: true, color: ACCENT });
  cy += 28;
  for (const split of report.splits.slice(0, 7)) {
    text(ctx, split, 64, cy, { size: 16.5 });
    cy += 25;
  }
  // potency trace sparkline
  cy += 12;
  text(ctx, 'Potency trace against the tide', 64, cy, { size: 15, bold: true, color: '#4a6570' });
  const trace = report.trace.length > 1 ? report.trace : [100, report.potencyValue];
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  trace.forEach((value, i) => {
    const tx = 64 + (i / (trace.length - 1)) * 560;
    const ty = cy + 66 - (value / 100) * 52;
    if (i === 0) ctx.moveTo(tx, ty); else ctx.lineTo(tx, ty);
  });
  ctx.stroke();
  ctx.strokeStyle = 'rgba(192,57,43,0.6)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(64, cy + 66 - 0.4 * 52);
  ctx.lineTo(624, cy + 66 - 0.4 * 52);
  ctx.stroke();
  ctx.setLineDash([]);

  // right: season log + refit catalog
  panel(ctx, 720, 84, 524, 680);
  text(ctx, 'SEASON LOG — 3 spring tides', 748, 126, { size: 20, bold: true });
  let sy = 162;
  for (const dayDef of SEASON_DAYS) {
    const entry = state.season.entries.find((e) => e.day === dayDef.day);
    const label = entry
      ? `Day ${dayDef.day}: grade ${entry.grade} · ${entry.delivered ? 'delivered' : 'lost'} · ${entry.shellsEarned} shells${entry.choiceMade === 'rescue' ? ' · rescued Maren' : entry.choiceMade === 'press-on' ? ' · left Maren' : ''}`
      : `Day ${dayDef.day}: ${dayDef.name.split('—')[1].trim()} — still to come`;
    text(ctx, label, 748, sy, { size: 16.5, bold: dayDef.day === report.day, color: entry ? INK : '#7a8a90' });
    sy += 28;
  }
  sy += 16;
  text(ctx, `REFITS — spend shells before tomorrow (you have ${state.purse.shells})`, 748, sy, { size: 18, bold: true, color: ACCENT });
  sy += 18;
  state.reportButtons = [];
  REFIT_CATALOG.forEach((refit, i) => {
    const owned = state.ownedRefits[refit.id];
    const afford = state.purse.shells >= refit.shells;
    const ry = sy + i * 76;
    panel(ctx, 748, ry, 468, 66, owned ? '#e6f4ea' : afford ? '#ffffff' : '#f1ead8');
    text(ctx, `${i + 1}. ${refit.name}`, 768, ry + 28, { size: 19, bold: true });
    text(ctx, owned ? 'FITTED ✓' : `${refit.shells} shells`, 1196, ry + 28,
      { size: 18, bold: true, align: 'right', color: owned ? '#1e7a46' : afford ? TEAL : '#b08900' });
    text(ctx, refit.effect, 768, ry + 52, { size: 14.5, color: '#4a6570' });
    state.reportButtons.push({ id: refit.id, x: 748, y: ry, w: 468, h: 66 });
  });
  const nextY = sy + REFIT_CATALOG.length * 76 + 14;
  panel(ctx, 748, nextY, 468, 56, ACCENT);
  text(ctx, report.day >= 3 ? 'ENTER — the season verdict' : `ENTER — dawn of day ${report.day + 1}, a higher tide`,
    982, nextY + 36, { size: 20, bold: true, align: 'center', color: '#ffffff' });
  state.reportButtons.push({ id: 'next', x: 748, y: nextY, w: 468, h: 56 });
}

function drawSeasonEnd() {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#ffe3b3');
  grad.addColorStop(1, '#eaf9ff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawWorld(ctx, state);
  ctx.fillStyle = 'rgba(234,249,255,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 240, 120, 800, 540);
  const totals = seasonTotals(state.season);
  text(ctx, 'THE THIRD TIDE FALLS', VIEW.width / 2, 196, { size: 40, bold: true, align: 'center' });
  text(ctx, seasonVerdict(state.season, state.reputation), VIEW.width / 2, 256,
    { size: 34, bold: true, align: 'center', color: ACCENT });
  const lines = [
    `Deliveries: ${totals.deliveries} of 3 days · grades ${totals.grades}`,
    `Shells earned across the season: ${totals.totalShellsEarned}`,
    `Times Maren was rescued: ${totals.rescues} · final reputation ${state.reputation >= 0 ? '+' : ''}${state.reputation}`,
    '',
    'The pans dry white again. The apothecary is already mixing',
    'tomorrow\'s batch, and the tide, as always, is coming back.',
  ];
  let ly = 330;
  for (const line of lines) {
    text(ctx, line, VIEW.width / 2, ly, { size: 21, align: 'center' });
    ly += 36;
  }
  panel(ctx, VIEW.width / 2 - 210, 572, 420, 54, TEAL);
  text(ctx, 'ENTER — a new season of tides', VIEW.width / 2, 608, { size: 21, bold: true, align: 'center', color: '#ffffff' });
}

function draw() {
  if (state.screen === 'title') drawTitle();
  else if (state.screen === 'map') drawFullMap(ctx, state);
  else if (state.screen === 'report') drawReport();
  else if (state.screen === 'season') drawSeasonEnd();
  else {
    drawWorld(ctx, state);
    drawHud(ctx, state);
    if (state.screen === 'choice') state.choiceButtons = drawChoiceModal(ctx, state);
    if (state.screen === 'repair') state.repairButtons = drawRepairModal(ctx, state);
  }
  if (shotNumber && !window.__shotReady) window.__shotReady = true;
}

// boot
newSeason();
if (shotNumber >= 1 && shotNumber <= 4) {
  stageShot(state, shotNumber, { startDay });
} else {
  state.screen = 'title';
}
document.title = 'Tidepost of Brinewick — fever medicine across the salt flats';

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
