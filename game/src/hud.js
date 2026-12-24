// hud.js — the courier's instruments, all visible while playing: tide gauge
// with flooded-causeway warnings, medicine potency, sled damage by part,
// stamina, shells and reputation, the quest tracker, a minimap with the
// route line, and the priced choice / repair modals. High-contrast cream
// panels, big type — readable shrunk to a contact sheet.

import { WORLD, LANDMARKS, ROUTES, landmarkById } from './world.js';
import { causewayFloodState, floodWarnings, clockFace, dayPhase } from './tide.js';
import { questTrackerLines } from './tasks.js';
import { SLED_PARTS, repairAllQuote } from './damage.js';
import { STRANDED_WORKER_CHOICE } from './choice.js';
import { VIEW } from './render.js';

export const INK = '#16323f';
export const PANEL = 'rgba(255,251,235,0.96)';
export const ACCENT = '#e4572e';
export const TEAL = '#2a9d8f';

export function panel(ctx, x, y, w, h, fill = PANEL) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

export function bar(ctx, x, y, w, h, frac, color, back = '#e7ddc4') {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fillStyle = back;
  ctx.fill();
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 2) {
    ctx.beginPath();
    ctx.roundRect(x, y, fw, h, h / 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.strokeStyle = 'rgba(22,50,63,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function text(ctx, str, x, y, { size = 17, bold = false, color = INK, align = 'left' } = {}) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function wrapText(ctx, str, x, y, maxWidth, lineHeight, opts = {}) {
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    ctx.font = `${opts.bold ? 'bold ' : ''}${opts.size || 17}px system-ui, sans-serif`;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, cy, opts);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) text(ctx, line, x, cy, opts);
  return cy + lineHeight;
}

// The minimap: whole flats, routes coloured by flood state, landmarks as
// dots, courier as a red arrow, drowned causeway crossed in red.
export function drawMinimap(ctx, state, x, y, w, h) {
  panel(ctx, x, y, w, h, 'rgba(234,249,255,0.96)');
  const mx = (wx) => x + 10 + (wx / WORLD.width) * (w - 20);
  const my = (wy) => y + 26 + (wy / WORLD.height) * (h - 40);
  text(ctx, 'BRINEWICK — M for map', x + 12, y + 20, { size: 14, bold: true });
  // sea + lagoon
  ctx.fillStyle = '#7fd4e8';
  ctx.fillRect(x + 10, y + 26, w - 20, 12);
  ctx.beginPath();
  ctx.ellipse(mx(3950), my(620), 44, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const route of ROUTES) {
    const flood = causewayFloodState(route, state.tideLevel);
    ctx.beginPath();
    route.points.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(mx(px), my(py)); else ctx.lineTo(mx(px), my(py));
    });
    ctx.strokeStyle = flood === 'drowned' ? '#c0392b' : flood === 'flooding' ? '#e67e22' : '#c9a86a';
    ctx.lineWidth = route.id === state.routeHighlight ? 5 : 3;
    ctx.stroke();
    if (flood === 'drowned') {
      const mid = route.points[Math.floor(route.points.length / 2)];
      ctx.strokeStyle = '#c0392b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(mx(mid[0]) - 9, my(mid[1]) - 9);
      ctx.lineTo(mx(mid[0]) + 9, my(mid[1]) + 9);
      ctx.moveTo(mx(mid[0]) + 9, my(mid[1]) - 9);
      ctx.lineTo(mx(mid[0]) - 9, my(mid[1]) + 9);
      ctx.stroke();
    }
  }
  for (const l of LANDMARKS) {
    if (l.kind === 'worker' && (state.passenger || state.workerGone)) continue;
    ctx.fillStyle = l.id === 'fever' ? '#d62828' : '#264653';
    ctx.beginPath();
    ctx.arc(mx(l.x), my(l.y), l.id === 'fever' ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // courier arrow
  const cx = mx(state.player.x), cy = my(state.player.y);
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.moveTo(cx + 10, cy);
  ctx.lineTo(cx - 7, cy - 7);
  ctx.lineTo(cx - 3, cy);
  ctx.lineTo(cx - 7, cy + 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawHud(ctx, state) {
  // top-left: day, clock, tide gauge, flood warnings
  panel(ctx, 16, 118, 348, 172);
  text(ctx, `${state.dayName}`, 32, 146, { size: 19, bold: true });
  text(ctx, `${clockFace(state.tideClock)} · ${dayPhase(state.tideClock).label}`, 32, 172, { size: 17 });
  text(ctx, `SPRING TIDE ${Math.round(state.tideLevel * 100)}%`, 32, 200, { size: 17, bold: true, color: '#1778b4' });
  bar(ctx, 32, 208, 316, 18, state.tideLevel, state.tideLevel > 0.7 ? '#c0392b' : '#35b6d9');
  // flood threshold ticks on the gauge
  for (const route of ROUTES) {
    const tx = 32 + route.floodAt * 316;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, 206);
    ctx.lineTo(tx, 230);
    ctx.stroke();
  }
  const warnings = floodWarnings(state.tideLevel);
  if (warnings.length) {
    text(ctx, `⚠ ${warnings[0]}`, 32, 254, { size: 16, bold: true, color: '#c0392b' });
    if (warnings[1]) text(ctx, `⚠ ${warnings[1]}`, 32, 276, { size: 16, bold: true, color: '#c0392b' });
  } else {
    text(ctx, 'All causeways dry — for now.', 32, 254, { size: 16, color: TEAL });
  }

  // top-right: minimap
  drawMinimap(ctx, state, VIEW.width - 332, 118, 316, 196);

  // bottom-left: potency, stamina, sled damage, purse
  panel(ctx, 16, VIEW.height - 196, 384, 180);
  const pot = state.potency.value;
  text(ctx, `MEDICINE POTENCY ${Math.round(pot)}`, 32, VIEW.height - 166, { size: 18, bold: true, color: pot < 40 ? '#c0392b' : INK });
  bar(ctx, 32, VIEW.height - 158, 250, 18, pot / 100, pot >= 70 ? TEAL : pot >= 40 ? '#e9c46a' : '#c0392b');
  const gradeHint = pot >= 85 ? 'grade S pace' : pot >= 70 ? 'grade A pace' : pot >= 55 ? 'grade B pace' : pot >= 40 ? 'grade C pace' : 'grade D — hurry';
  text(ctx, gradeHint, 292, VIEW.height - 143, { size: 15, bold: true });
  if (state.potency.soaked > 20) {
    text(ctx, `crate soaked ${Math.round(state.potency.soaked)}%`, 292, VIEW.height - 122, { size: 14, color: '#1778b4' });
  }
  text(ctx, `STAMINA ${Math.round(state.stamina)}`, 32, VIEW.height - 118, { size: 16, bold: true });
  bar(ctx, 32, VIEW.height - 110, 250, 14, state.stamina / 100, '#f4a261');
  text(ctx, state.player.mode === 'sled' ? 'mud-sled' : 'on foot', 292, VIEW.height - 97, { size: 15, bold: true });
  text(ctx, 'SLED DAMAGE', 32, VIEW.height - 76, { size: 15, bold: true });
  SLED_PARTS.forEach((part, i) => {
    const wear = state.sledDamage[part.id];
    const bx = 32 + i * 122;
    text(ctx, part.label.replace('Medicine ', ''), bx, VIEW.height - 56, { size: 13 });
    bar(ctx, bx, VIEW.height - 50, 108, 11, wear / 100, wear > 65 ? '#c0392b' : wear > 35 ? '#e67e22' : '#95c98a');
  });
  text(ctx, `Shells ${state.purse.shells} · Reputation ${state.reputation >= 0 ? '+' : ''}${state.reputation}`, 32, VIEW.height - 24, { size: 16, bold: true });

  // bottom-right: quest tracker + distance to objective
  const lines = questTrackerLines(state.quests);
  const qh = 72 + lines.length * 42;
  panel(ctx, VIEW.width - 432, VIEW.height - 16 - qh, 416, qh);
  text(ctx, 'TIDE-POST TASKS', VIEW.width - 416, VIEW.height - qh + 12, { size: 15, bold: true, color: ACCENT });
  let qy = VIEW.height - qh + 38;
  for (const line of lines) {
    text(ctx, `${line.done ? '✓' : line.main ? '★' : '•'} ${line.title}`, VIEW.width - 416, qy, {
      size: 16, bold: line.main, color: line.done ? '#7a8a90' : INK,
    });
    text(ctx, line.detail, VIEW.width - 398, qy + 19, { size: 13.5, color: '#4a6570' });
    qy += 42;
  }
  const fever = landmarkById('fever');
  const dist = Math.round(Math.hypot(fever.x - state.player.x, fever.y - state.player.y) / 10) * 10;
  text(ctx, `Fever Village ${dist} m east · route: ${state.routeName}`, VIEW.width - 416, qy + 2, { size: 15, bold: true, color: '#1778b4' });

  // interact prompt, centre-bottom
  if (state.prompt) {
    ctx.font = 'bold 19px system-ui, sans-serif';
    const w = ctx.measureText(state.prompt).width + 36;
    panel(ctx, VIEW.width / 2 - w / 2, VIEW.height - 92, w, 44, 'rgba(22,50,63,0.94)');
    text(ctx, state.prompt, VIEW.width / 2, VIEW.height - 63, { size: 19, bold: true, color: '#ffffff', align: 'center' });
  }
  // toast message
  if (state.toast && state.toastTimer > 0) {
    ctx.font = 'bold 18px system-ui, sans-serif';
    const w = Math.min(860, ctx.measureText(state.toast).width + 40);
    panel(ctx, VIEW.width / 2 - w / 2, 122, w, 46);
    text(ctx, state.toast, VIEW.width / 2, 152, { size: 18, bold: true, align: 'center' });
  }
  // terrain + mode readout, centre-top under the horizon (toast takes the slot)
  if (!state.toast || state.toastTimer <= 0) {
    text(ctx, `${state.terrainLabel}${state.passenger ? ` · Maren aboard` : ''}`, VIEW.width / 2, 140,
      { size: 16, bold: true, align: 'center', color: INK });
  }
}

// The forced-choice modal: both prices in the open, big click targets.
// Returns the button rectangles so main.js can route mouse clicks.
export function drawChoiceModal(ctx, state) {
  ctx.fillStyle = 'rgba(22,50,63,0.32)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = 56, y = 118, w = 806, h = 564;
  panel(ctx, x, y, w, h);
  text(ctx, 'THE TIDE SETS A PRICE', x + w / 2, y + 52, { size: 20, bold: true, color: ACCENT, align: 'center' });
  text(ctx, STRANDED_WORKER_CHOICE.title, x + w / 2, y + 96, { size: 33, bold: true, align: 'center' });
  let by = y + 134;
  for (const line of STRANDED_WORKER_CHOICE.body) {
    text(ctx, line, x + w / 2, by, { size: 19, align: 'center', color: '#33545f' });
    by += 28;
  }
  const buttons = [];
  STRANDED_WORKER_CHOICE.options.forEach((option, i) => {
    const bx = x + 36 + i * (w / 2 - 18);
    const bw = w / 2 - 54;
    const byy = y + 240;
    const bh = 238;
    const rescue = option.id === 'rescue';
    panel(ctx, bx, byy, bw, bh, rescue ? '#e6f4ea' : '#fdecea');
    text(ctx, option.label, bx + bw / 2, byy + 42, {
      size: rescue ? 25 : 21, bold: true, align: 'center', color: rescue ? '#1e7a46' : '#c0392b',
    });
    let ly = byy + 76;
    for (const price of option.priceLines) {
      ly = wrapText(ctx, `• ${price}`, bx + 20, ly, bw - 40, 22, { size: 15.5 });
      ly += 2;
    }
    text(ctx, rescue ? 'Press 1 or click' : 'Press 2 or click', bx + bw / 2, byy + bh - 16,
      { size: 15, bold: true, align: 'center', color: '#4a6570' });
    buttons.push({ id: option.id, x: bx, y: byy, w: bw, h: bh });
  });
  text(ctx, `Potency now ${Math.round(state.potency.value)} · tide ${Math.round(state.tideLevel * 100)}% · reputation ${state.reputation >= 0 ? '+' : ''}${state.reputation}`,
    x + w / 2, y + h - 22, { size: 17, bold: true, align: 'center' });
  return buttons;
}

// Workshop repair modal: per-part wear, shells and minutes priced openly.
export function drawRepairModal(ctx, state) {
  ctx.fillStyle = 'rgba(22,50,63,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = 300, y = 170, w = 680, h = 440;
  panel(ctx, x, y, w, h);
  text(ctx, state.repairAt.name.toUpperCase(), x + w / 2, y + 54, { size: 30, bold: true, align: 'center' });
  text(ctx, 'Mending costs shells and tide-minutes. Both are priced before you pay.',
    x + w / 2, y + 88, { size: 17, align: 'center', color: '#33545f' });
  const quote = repairAllQuote(state.sledDamage);
  const buttons = [];
  quote.rows.forEach((row, i) => {
    const ry = y + 122 + i * 78;
    panel(ctx, x + 36, ry, w - 72, 66, row.needed ? '#ffffff' : '#eef3ee');
    text(ctx, `${i + 1}. ${row.part.label} — wear ${Math.round(row.wear)}%`, x + 58, ry + 28, { size: 19, bold: true });
    text(ctx, row.needed ? `${row.shells} shells · ${row.minutes} minutes · ${row.part.effect}` : 'Sound. Nothing to mend.',
      x + 58, ry + 52, { size: 15, color: '#4a6570' });
    buttons.push({ id: row.part.id, x: x + 36, y: ry, w: w - 72, h: 66 });
  });
  text(ctx, `Your shells: ${state.purse.shells} · ENTER or ESC to leave`, x + w / 2, y + h - 26,
    { size: 17, bold: true, align: 'center' });
  return buttons;
}
