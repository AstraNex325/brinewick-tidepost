// map.js — the full map of Brinewick (M): labelled landmarks, the three
// priced routes with their flood state (drowned causeway crossed in red),
// the dashed route line to Fever Village, the courier's marker, the task
// panel and the tide legend. With the tide-chart refit it also prints the
// exact flood time of every causeway.

import { WORLD, LANDMARKS, ROUTES, landmarkById } from './world.js';
import { causewayFloodState, floodTimeForRoute, formatClock, clockFace } from './tide.js';
import { questTrackerLines } from './tasks.js';
import { panel, text, wrapText, INK, ACCENT, TEAL } from './hud.js';
import { VIEW } from './render.js';

const MAP = { x: 36, y: 108, w: 856, h: 656 };

function mx(wx) { return MAP.x + 18 + (wx / WORLD.width) * (MAP.w - 36); }
function my(wy) { return MAP.y + 44 + (wy / WORLD.height) * (MAP.h - 70); }

function drawMapTerrain(ctx, state) {
  // parchment base
  panel(ctx, MAP.x, MAP.y, MAP.w, MAP.h, '#fdf3d8');
  // sea along the north
  ctx.fillStyle = '#7fd4e8';
  ctx.fillRect(MAP.x + 14, MAP.y + 40, MAP.w - 28, 34);
  text(ctx, 'THE OPEN SEA', MAP.x + MAP.w / 2, MAP.y + 63, { size: 17, bold: true, color: '#1778b4', align: 'center' });
  // lagoon
  ctx.fillStyle = '#46bcd9';
  ctx.beginPath();
  ctx.ellipse(mx(3950), my(620), 132, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'Lagoon', mx(3950), my(620) + 6, { size: 16, bold: true, color: '#ffffff', align: 'center' });
  // reed beds band
  ctx.fillStyle = 'rgba(127,207,122,0.55)';
  ctx.beginPath();
  ctx.roundRect(mx(1500), my(720), mx(3950) - mx(1500), my(1330) - my(720), 40);
  ctx.fill();
  text(ctx, 'REED BEDS', mx(2720), my(760), { size: 16, bold: true, color: '#2e7d32', align: 'center' });
  // mudflats band
  ctx.fillStyle = 'rgba(217,168,108,0.5)';
  ctx.beginPath();
  ctx.roundRect(mx(1150), my(1380), mx(4300) - mx(1150), my(2280) - my(1380), 44);
  ctx.fill();
  text(ctx, 'MUDFLATS', mx(2720), my(2220), { size: 16, bold: true, color: '#8d5a2b', align: 'center' });
  text(ctx, 'SALT PANS', mx(900), my(1750), { size: 16, bold: true, color: '#b08900', align: 'center' });
  text(ctx, 'SALT PANS', mx(4500), my(2600), { size: 16, bold: true, color: '#b08900', align: 'center' });
  // tide wash creeping from the north as the level rises
  const washH = state.tideLevel * 190;
  const grad = ctx.createLinearGradient(0, MAP.y + 40, 0, MAP.y + 40 + washH + 60);
  grad.addColorStop(0, 'rgba(53,182,217,0.5)');
  grad.addColorStop(1, 'rgba(53,182,217,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(MAP.x + 14, MAP.y + 40, MAP.w - 28, washH + 60);
}

function drawMapRoutes(ctx, state) {
  for (const route of ROUTES) {
    const flood = causewayFloodState(route, state.tideLevel);
    ctx.beginPath();
    route.points.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(mx(px), my(py)); else ctx.lineTo(mx(px), my(py));
    });
    ctx.strokeStyle = flood === 'drowned' ? '#c0392b' : flood === 'flooding' ? '#e67e22' : route.id === 'reed' ? '#3d9950' : '#c9a86a';
    ctx.lineWidth = route.id === state.routeHighlight ? 9 : 6;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
    if (flood === 'drowned' || flood === 'flooding') {
      const a = route.points[3], b = route.points[4] || route.points[3];
      const cx = mx((a[0] + b[0]) / 2), cy = my((a[1] + b[1]) / 2);
      ctx.strokeStyle = '#c0392b';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx - 18, cy - 18);
      ctx.lineTo(cx + 18, cy + 18);
      ctx.moveTo(cx + 18, cy - 18);
      ctx.lineTo(cx - 18, cy + 18);
      ctx.stroke();
      text(ctx, flood === 'drowned' ? 'DROWNED' : 'FLOODING', cx, cy - 30,
        { size: 19, bold: true, color: '#c0392b', align: 'center' });
    }
    // route label with its price / flood time, anchored clear of landmarks
    const anchors = { low: [2080, 2280], reed: [1420, 1680], high: [1900, 3260] };
    const anchor = anchors[route.id] || route.points[1];
    const lx = mx(anchor[0]), ly = my(anchor[1]);
    const floodClock = state.effects.tideChart
      ? `floods ${formatClock(floodTimeForRoute(route, state.tideClock))}`
      : `floods at tide ${Math.round(route.floodAt * 100)}%`;
    ctx.font = 'bold 16px system-ui, sans-serif';
    const label = `${route.name} · ${floodClock}`;
    const w = ctx.measureText(label).width + 20;
    panel(ctx, lx - w / 2, ly - 44, w, 30, 'rgba(255,251,235,0.95)');
    text(ctx, label, lx, ly - 23, { size: 16, bold: true, align: 'center' });
  }
  // dashed route line: courier -> Fever Village, the way still to go
  const fever = landmarkById('fever');
  ctx.beginPath();
  ctx.moveTo(mx(state.player.x), my(state.player.y));
  ctx.lineTo(mx(fever.x), my(fever.y));
  ctx.strokeStyle = '#d62828';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 10]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawMapLandmarks(ctx, state) {
  for (const l of LANDMARKS) {
    if (l.kind === 'worker' && (state.passenger || state.workerGone)) continue;
    const x = mx(l.x), y = my(l.y);
    // icon
    if (l.kind === 'lighthouse') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 7, y - 34, 14, 34);
      ctx.fillStyle = '#e4572e';
      ctx.fillRect(x - 7, y - 26, 14, 8);
      ctx.fillRect(x - 7, y - 12, 14, 8);
    } else if (l.kind === 'windmill') {
      ctx.strokeStyle = '#7c5527';
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const a = state.time * 0.65 + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(x, y - 18);
        ctx.lineTo(x + Math.cos(a) * 24, y - 18 + Math.sin(a) * 24);
        ctx.stroke();
      }
      ctx.fillStyle = '#f4ead5';
      ctx.fillRect(x - 9, y - 18, 18, 24);
    } else if (l.kind === 'fever') {
      ctx.fillStyle = '#d62828';
      ctx.beginPath();
      ctx.arc(x, y - 8, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 3, y - 18, 6, 20);
      ctx.fillRect(x - 10, y - 11, 20, 6);
    } else if (l.kind === 'apothecary') {
      ctx.fillStyle = TEAL;
      ctx.beginPath();
      ctx.arc(x, y - 8, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 3, y - 17, 6, 18);
      ctx.fillRect(x - 9, y - 11, 18, 6);
    } else if (l.kind === 'shrine') {
      ctx.fillStyle = '#d62828';
      ctx.fillRect(x - 16, y - 30, 32, 7);
      ctx.fillRect(x - 13, y - 23, 6, 24);
      ctx.fillRect(x + 7, y - 23, 6, 24);
    } else if (l.kind === 'workshop') {
      ctx.fillStyle = '#b5651d';
      ctx.beginPath();
      ctx.moveTo(x - 16, y + 2);
      ctx.lineTo(x, y - 20);
      ctx.lineTo(x + 16, y + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe8c9';
      ctx.fillRect(x - 12, y + 2, 24, 12);
    } else if (l.kind === 'worker') {
      ctx.fillStyle = '#9b5de5';
      ctx.beginPath();
      ctx.arc(x, y - 10, 11, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, '!', x, y - 3, { size: 17, bold: true, color: '#ffffff', align: 'center' });
    } else {
      ctx.fillStyle = '#457b9d';
      ctx.beginPath();
      ctx.arc(x, y - 6, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y - 6, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // label pill
    ctx.font = 'bold 16.5px system-ui, sans-serif';
    const w = ctx.measureText(l.name).width + 18;
    const labelY = y + 16;
    panel(ctx, x - w / 2, labelY, w, 27, 'rgba(255,251,235,0.96)');
    text(ctx, l.name, x, labelY + 19, { size: 16.5, bold: true, align: 'center' });
  }
  // courier marker
  const cx = mx(state.player.x), cy = my(state.player.y);
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  text(ctx, 'YOU', cx, cy + 5, { size: 12, bold: true, color: '#ffffff', align: 'center' });
  // waypoint flag
  if (state.waypoint) {
    const wx = mx(state.waypoint.x), wy = my(state.waypoint.y);
    ctx.fillStyle = '#e9c46a';
    ctx.beginPath();
    ctx.moveTo(wx, wy - 26);
    ctx.lineTo(wx + 24, wy - 18);
    ctx.lineTo(wx, wy - 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx, wy - 26);
    ctx.stroke();
  }
}

function drawMapSidePanel(ctx, state) {
  const x = 912, y = 108, w = 332, h = 656;
  panel(ctx, x, y, w, h);
  text(ctx, 'MAP OF BRINEWICK', x + 22, y + 42, { size: 24, bold: true });
  text(ctx, `${state.dayName}`, x + 22, y + 72, { size: 16.5, color: '#33545f' });
  text(ctx, `${clockFace(state.tideClock)} · spring tide ${Math.round(state.tideLevel * 100)}%`,
    x + 22, y + 98, { size: 17, bold: true, color: '#1778b4' });

  let cy = y + 140;
  text(ctx, 'TASKS', x + 22, cy, { size: 16, bold: true, color: ACCENT });
  cy += 12;
  for (const line of questTrackerLines(state.quests)) {
    cy += 24;
    cy = wrapText(ctx, `${line.done ? '✓' : line.main ? '★' : '•'} ${line.title}`, x + 22, cy, w - 44, 22,
      { size: 16.5, bold: line.main, color: line.done ? '#7a8a90' : INK });
    cy = wrapText(ctx, line.detail, x + 40, cy, w - 62, 20, { size: 14, color: '#4a6570' });
    cy += 6;
  }

  cy += 14;
  text(ctx, 'TIDE LEGEND', x + 22, cy, { size: 16, bold: true, color: ACCENT });
  cy += 30;
  const legend = [
    ['#c9a86a', 'Causeway dry'],
    ['#e67e22', 'Flooding — slow, crate gets wet'],
    ['#c0392b', 'DROWNED — deep water'],
    ['#3d9950', 'Reed Cut — sled only'],
    ['#d62828', 'Dashed — your way east'],
  ];
  for (const [color, label] of legend) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 22, cy - 5);
    ctx.lineTo(x + 58, cy - 5);
    ctx.stroke();
    cy = wrapText(ctx, label, x + 70, cy, w - 92, 19, { size: 14.5 });
    cy += 5;
  }
  cy += 10;
  text(ctx, 'ROUTES, PRICED', x + 22, cy, { size: 16, bold: true, color: ACCENT });
  cy += 28;
  for (const line of [
    'Low Causeway — short, drowns first',
    'Reed Cut — sled only, runners suffer',
    'High Salt Road — long, safe, toll 6',
    'or free at reputation 3+',
  ]) {
    text(ctx, line, x + 22, cy, { size: 15, color: '#33545f' });
    cy += 24;
  }
  text(ctx, 'M or ENTER — back to the flats', x + w / 2, y + h - 24,
    { size: 16, bold: true, align: 'center', color: '#4a6570' });
}

export function drawFullMap(ctx, state) {
  // bright sky backdrop so the map sits in the world, not on black
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#bfe8ff');
  grad.addColorStop(1, '#eaf9ff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'TIDEPOST OF BRINEWICK', VIEW.width / 2, 52, { size: 34, bold: true, align: 'center' });
  text(ctx, 'carry the fever medicine across the salt flats before the spring tide drowns the causeways',
    VIEW.width / 2, 84, { size: 18, align: 'center', color: '#33545f' });
  drawMapTerrain(ctx, state);
  drawMapRoutes(ctx, state);
  drawMapLandmarks(ctx, state);
  drawMapSidePanel(ctx, state);
  // compass
  const cx = MAP.x + MAP.w - 52, cy = MAP.y + 84;
  ctx.fillStyle = 'rgba(255,251,235,0.95)';
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 24);
  ctx.lineTo(cx - 8, cy + 4);
  ctx.lineTo(cx + 8, cy + 4);
  ctx.closePath();
  ctx.fill();
  text(ctx, 'N', cx, cy + 22, { size: 15, bold: true, align: 'center' });
}
