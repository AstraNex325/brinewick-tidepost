// render.js — the oblique 2.5D view of Brinewick: a horizon band of sea,
// hills and the leaning lighthouse across the top, squashed-y ground below,
// tall landmark sprites with shadows that pull the courier forward, gulls,
// animated windmill sails and water shimmer. Bright by design: the flats
// are white salt, blue tide and green reed, readable at thumbnail size.

import { WORLD, LANDMARKS, ROUTES, TERRAIN, terrainAt, patchNoise, NARROW_REED_PATHS, MAREN_GATE, TOLL_GATE } from './world.js';
import { causewayFloodState } from './tide.js';

export const VIEW = { width: 1280, height: 800, horizon: 104, squash: 0.86 };

export function project(state, x, y) {
  return {
    x: x - state.cam.x + VIEW.width / 2,
    y: 452 + (y - state.cam.y) * VIEW.squash,
  };
}

export function unproject(state, sx, sy) {
  return {
    x: sx - VIEW.width / 2 + state.cam.x,
    y: (sy - 452) / VIEW.squash + state.cam.y,
  };
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

// --- horizon: sky, sea, hills, distant silhouettes, sun -------------------
function drawHorizon(ctx, state) {
  const phase = state.dayPhaseId || 'morning';
  const sky = { dawn: '#ffe3b3', morning: '#bfe8ff', noon: '#a8dcff', afternoon: '#ffd9a0', sealing: '#ffc98f' }[phase] || '#bfe8ff';
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.horizon + 30);
  grad.addColorStop(0, sky);
  grad.addColorStop(1, '#eaf9ff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.horizon + 30);
  // sun, travelling with the clock
  const sunX = 140 + (state.tideClock.elapsedSeconds / 300) * 1000;
  ellipse(ctx, sunX, 44, 30, 30, '#fff3b0');
  ellipse(ctx, sunX, 44, 22, 22, '#ffd93d');
  // distant hills, parallax against the camera
  ctx.fillStyle = '#8ec9a7';
  ctx.beginPath();
  ctx.moveTo(0, VIEW.horizon);
  for (let sx = 0; sx <= VIEW.width; sx += 64) {
    const wx = sx + state.cam.x * 0.08;
    ctx.lineTo(sx, VIEW.horizon - 26 - Math.abs(Math.sin(wx * 0.004)) * 34);
  }
  ctx.lineTo(VIEW.width, VIEW.horizon);
  ctx.closePath();
  ctx.fill();
  // the sea strip with shimmer
  ctx.fillStyle = '#35b6d9';
  ctx.fillRect(0, VIEW.horizon - 14, VIEW.width, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  for (let i = 0; i < 40; i++) {
    const sx = ((i * 173 + state.time * 22) % (VIEW.width + 60)) - 30;
    ctx.fillRect(sx, VIEW.horizon - 11 + (i % 3) * 4, 26, 2);
  }
  // distant silhouettes: lighthouse and windmill on the skyline
  const lhX = 820 - state.cam.x * 0.12 + 300;
  if (lhX > -80 && lhX < VIEW.width + 80) {
    ctx.save();
    ctx.translate(lhX, VIEW.horizon - 8);
    ctx.rotate(0.1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-9, -86, 18, 86);
    ctx.fillStyle = '#e4572e';
    ctx.fillRect(-9, -70, 18, 14);
    ctx.fillRect(-9, -38, 18, 14);
    ctx.fillStyle = '#264653';
    ctx.fillRect(-12, -98, 24, 13);
    ctx.restore();
  }
  const wmX = 2050 - state.cam.x * 0.12 - 500;
  if (wmX > -80 && wmX < VIEW.width + 80) {
    ctx.fillStyle = '#f4ead5';
    ctx.beginPath();
    ctx.moveTo(wmX - 16, VIEW.horizon - 6);
    ctx.lineTo(wmX - 7, VIEW.horizon - 62);
    ctx.lineTo(wmX + 7, VIEW.horizon - 62);
    ctx.lineTo(wmX + 16, VIEW.horizon - 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8d6e63';
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const a = state.time * 0.7 + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(wmX, VIEW.horizon - 62);
      ctx.lineTo(wmX + Math.cos(a) * 40, VIEW.horizon - 62 + Math.sin(a) * 40);
      ctx.stroke();
    }
  }
}

// --- ground ---------------------------------------------------------------
function drawGround(ctx, state) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, VIEW.horizon, VIEW.width, VIEW.height - VIEW.horizon);
  ctx.clip();
  const step = 44;
  const x0 = Math.floor((state.cam.x - 720) / step) * step;
  const x1 = state.cam.x + 720;
  const y0 = Math.floor((state.cam.y - 560) / step) * step;
  const y1 = state.cam.y + 560;
  for (let wy = y0; wy < y1; wy += step) {
    for (let wx = x0; wx < x1; wx += step) {
      if (wx < 0 || wy < 0 || wx > WORLD.width || wy > WORLD.height) {
        const p = project(state, wx, wy);
        ctx.fillStyle = '#2fa8cf';
        ctx.fillRect(p.x, p.y, step + 1, step * VIEW.squash + 1);
        continue;
      }
      const key = terrainAt(wx + step / 2, wy + step / 2, state.tideLevel);
      const p = project(state, wx, wy);
      ctx.fillStyle = TERRAIN[key].color;
      ctx.fillRect(p.x, p.y, step + 1, step * VIEW.squash + 1);
      const n = patchNoise(wx, wy, 3);
      if (key === 'saltpan' && n > 0.62) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(p.x + 10 + n * 30, p.y + 12, 22, 4);
      }
      if ((key === 'shallow' || key === 'deep' || key === 'lagoon') && n > 0.5) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        const shimmer = ((state.time * 30 + wx) % 40);
        ctx.fillRect(p.x + 8 + shimmer, p.y + 16 + n * 26, 24, 3);
      }
      if (key === 'mudflat' && n > 0.66) {
        ellipse(ctx, p.x + 40, p.y + 32, 20, 6, 'rgba(160,105,55,0.45)');
      }
    }
  }
  // route corridors: plank causeways, flooded ones under blue water
  for (const route of ROUTES) {
    const flood = causewayFloodState(route, state.tideLevel);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    route.points.forEach(([x, y], i) => {
      const p = project(state, x, y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = route.id === 'reed' ? '#a8dba8' : '#e6cf9a';
    ctx.lineWidth = 92;
    ctx.stroke();
    ctx.strokeStyle = route.id === 'reed' ? '#5da85d' : '#c9a86a';
    ctx.lineWidth = 92;
    ctx.setLineDash([4, 46]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (flood === 'flooding' || flood === 'drowned') {
      ctx.beginPath();
      route.points.forEach(([x, y], i) => {
        const p = project(state, x, y);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = flood === 'drowned' ? 'rgba(23,120,180,0.78)' : 'rgba(53,182,217,0.55)';
      ctx.lineWidth = 96;
      ctx.stroke();
    }
    // route name written along the corridor, mid-way
    const mid = route.points[Math.floor(route.points.length / 2)];
    const mp = project(state, mid[0], mid[1]);
    if (mp.x > -160 && mp.x < VIEW.width + 160 && mp.y > VIEW.horizon && mp.y < VIEW.height) {
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const label = flood === 'drowned' ? `${route.name} — DROWNED` : route.name;
      const w = ctx.measureText(label).width + 18;
      roundRect(ctx, mp.x - w / 2, mp.y - 40, w, 26, 13,
        flood === 'drowned' ? '#c0392b' : 'rgba(255,251,235,0.92)', '#264653');
      ctx.fillStyle = flood === 'drowned' ? '#ffffff' : '#264653';
      ctx.fillText(label, mp.x, mp.y - 22);
    }
  }
  // narrow reed paths (foot only)
  ctx.strokeStyle = 'rgba(255,251,235,0.85)';
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  for (const [a, b] of NARROW_REED_PATHS) {
    const pa = project(state, a[0], a[1]);
    const pb = project(state, b[0], b[1]);
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }
  ctx.restore();
}

// --- small dressing -------------------------------------------------------
function drawDecor(ctx, state, d) {
  const p = project(state, d.x, d.y);
  if (p.x < -90 || p.x > VIEW.width + 90 || p.y < VIEW.horizon + 6 || p.y > VIEW.height + 60) return;
  const s = d.s;
  if (d.kind === 'house') {
    ellipse(ctx, p.x + 8, p.y + 4, 52 * s, 12 * s, 'rgba(38,70,83,0.22)');
    ctx.fillStyle = '#fff8e7';
    ctx.fillRect(p.x - 38 * s, p.y - 52 * s, 76 * s, 52 * s);
    ctx.fillStyle = d.roof || '#e4572e';
    ctx.beginPath();
    ctx.moveTo(p.x - 46 * s, p.y - 52 * s);
    ctx.lineTo(p.x, p.y - 92 * s);
    ctx.lineTo(p.x + 46 * s, p.y - 52 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#264653';
    ctx.fillRect(p.x - 9 * s, p.y - 34 * s, 18 * s, 34 * s);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(p.x - 30 * s, p.y - 42 * s, 14 * s, 14 * s);
    ctx.fillRect(p.x + 16 * s, p.y - 42 * s, 14 * s, 14 * s);
  } else if (d.kind === 'reed' || d.kind === 'tuft') {
    ctx.strokeStyle = d.kind === 'reed' ? '#3d9950' : '#7fbf5a';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      const sway = Math.sin(state.time * 1.6 + d.x * 0.01 + i) * 4;
      ctx.beginPath();
      ctx.moveTo(p.x + i * 6 * s, p.y);
      ctx.quadraticCurveTo(p.x + i * 7 * s, p.y - 26 * s, p.x + i * 8 * s + sway, p.y - 44 * s);
      ctx.stroke();
    }
    if (d.kind === 'reed') {
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(p.x - 3, p.y - 52 * s, 6, 16 * s);
    }
  } else if (d.kind === 'crystal') {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.moveTo(p.x - 14 * s, p.y);
    ctx.lineTo(p.x - 4 * s, p.y - 30 * s);
    ctx.lineTo(p.x + 6 * s, p.y - 18 * s);
    ctx.lineTo(p.x + 14 * s, p.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#bfe3ee';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (d.kind === 'rock') {
    ellipse(ctx, p.x, p.y - 6 * s, 20 * s, 13 * s, '#9db2ba');
    ellipse(ctx, p.x - 6 * s, p.y - 12 * s, 12 * s, 8 * s, '#c3d4da');
  } else if (d.kind === 'basket') {
    ctx.fillStyle = '#b07d4f';
    ctx.beginPath();
    ctx.moveTo(p.x - 16 * s, p.y - 20 * s);
    ctx.lineTo(p.x + 16 * s, p.y - 20 * s);
    ctx.lineTo(p.x + 11 * s, p.y);
    ctx.lineTo(p.x - 11 * s, p.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7c5527';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

// --- people ---------------------------------------------------------------
export function drawPerson(ctx, x, y, { coat = '#e4572e', skin = '#f2c29b', hat = '#264653', scale = 1, walkPhase = 0, flip = 1, waving = false, time = 0 } = {}) {
  const s = scale;
  ellipse(ctx, x + 6 * s, y + 3, 20 * s, 6 * s, 'rgba(38,70,83,0.28)');
  const bob = Math.abs(Math.sin(walkPhase)) * 3 * s;
  const legSwing = Math.sin(walkPhase) * 9 * s;
  ctx.strokeStyle = '#264653';
  ctx.lineWidth = 6 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y - 24 * s - bob);
  ctx.lineTo(x + legSwing * flip, y);
  ctx.moveTo(x, y - 24 * s - bob);
  ctx.lineTo(x - legSwing * flip, y);
  ctx.stroke();
  // coat
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(x - 13 * s, y - 20 * s - bob);
  ctx.lineTo(x - 10 * s, y - 52 * s - bob);
  ctx.lineTo(x + 10 * s, y - 52 * s - bob);
  ctx.lineTo(x + 13 * s, y - 20 * s - bob);
  ctx.closePath();
  ctx.fill();
  // arms
  ctx.strokeStyle = coat;
  ctx.lineWidth = 6 * s;
  ctx.beginPath();
  if (waving) {
    const wave = Math.sin(time * 7) * 10 * s;
    ctx.moveTo(x + 9 * s, y - 48 * s - bob);
    ctx.lineTo(x + 24 * s + wave, y - 72 * s - bob);
    ctx.moveTo(x - 9 * s, y - 48 * s - bob);
    ctx.lineTo(x - 18 * s, y - 28 * s - bob);
  } else {
    ctx.moveTo(x + 9 * s, y - 48 * s - bob);
    ctx.lineTo(x + (16 * s - legSwing * 0.6) * flip, y - 28 * s - bob);
    ctx.moveTo(x - 9 * s, y - 48 * s - bob);
    ctx.lineTo(x - (16 * s - legSwing * 0.6) * flip, y - 28 * s - bob);
  }
  ctx.stroke();
  // head + hat
  ellipse(ctx, x, y - 62 * s - bob, 11 * s, 12 * s, skin);
  ctx.fillStyle = hat;
  ctx.beginPath();
  ctx.ellipse(x, y - 70 * s - bob, 16 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 9 * s, y - 82 * s - bob, 18 * s, 12 * s);
}

// The courier, on foot with the medicine crate on their back, or poling the
// mud-sled: runners, reed sail, crate lashed amidships, Maren aboard if rescued.
export function drawCourierAndSled(ctx, state) {
  const p = state.player;
  const sp = project(state, state.sled.x, state.sled.y);
  const pp = project(state, p.x, p.y);
  const flip = p.facing >= 0 ? 1 : -1;
  const drawSled = (cx, cy, withCourier) => {
    ellipse(ctx, cx + 10, cy + 8, 78, 15, 'rgba(38,70,83,0.30)');
    // runners
    ctx.strokeStyle = '#7c5527';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const off of [-16, 14]) {
      ctx.beginPath();
      ctx.moveTo(cx - 72 * flip, cy + off);
      ctx.lineTo(cx + 58 * flip, cy + off);
      ctx.quadraticCurveTo(cx + 84 * flip, cy + off - 4, cx + 88 * flip, cy + off - 20);
      ctx.stroke();
    }
    // deck planks
    ctx.fillStyle = '#c98f4e';
    ctx.beginPath();
    ctx.moveTo(cx - 64 * flip, cy - 8);
    ctx.lineTo(cx + 66 * flip, cy - 8);
    ctx.lineTo(cx + 52 * flip, cy + 12);
    ctx.lineTo(cx - 52 * flip, cy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8d5a2b';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 24 * flip, cy - 8);
      ctx.lineTo(cx + i * 20 * flip, cy + 12);
      ctx.stroke();
    }
    // mast + reed sail (tears show as damage grows)
    const sailWear = state.sledDamage.sail / 100;
    ctx.strokeStyle = '#7c5527';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx + 18 * flip, cy - 8);
    ctx.lineTo(cx + 18 * flip, cy - 128);
    ctx.stroke();
    ctx.fillStyle = '#fff6dd';
    ctx.beginPath();
    ctx.moveTo(cx + 20 * flip, cy - 126);
    ctx.lineTo(cx + (20 - 74 * (1 - sailWear * 0.35)) * flip, cy - 30);
    ctx.lineTo(cx + 20 * flip, cy - 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d9b36c';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.moveTo(cx + 20 * flip, cy - 126);
    ctx.lineTo(cx + (20 - 40) * flip, cy - 112);
    ctx.lineTo(cx + 20 * flip, cy - 100);
    ctx.closePath();
    ctx.fill();
    // medicine crate, white with a red cross; drips when soaked
    const crateX = cx - 38 * flip;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(crateX - 24, cy - 52, 48, 44);
    ctx.strokeStyle = '#264653';
    ctx.lineWidth = 3;
    ctx.strokeRect(crateX - 24, cy - 52, 48, 44);
    ctx.fillStyle = '#d62828';
    ctx.fillRect(crateX - 5, cy - 46, 10, 32);
    ctx.fillRect(crateX - 16, cy - 35, 32, 10);
    if (state.potency.soaked > 25) {
      ctx.fillStyle = '#35b6d9';
      for (let i = 0; i < 4; i++) {
        const dripY = cy - 6 + ((state.time * 60 + i * 17) % 22);
        ellipse(ctx, crateX - 16 + i * 11, dripY, 3, 5, '#35b6d9');
      }
    }
    if (state.passenger) {
      drawPerson(ctx, cx - 62 * flip, cy - 2, {
        coat: '#9b5de5', hat: '#e9c46a', scale: 0.92, walkPhase: 0, flip, time: state.time,
      });
    }
    if (withCourier) {
      drawPerson(ctx, cx + 34 * flip, cy - 4, {
        coat: '#e4572e', hat: '#264653', scale: 1.18,
        walkPhase: p.walkPhase, flip, time: state.time,
      });
      // poling oar
      ctx.strokeStyle = '#7c5527';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx + 44 * flip, cy - 44);
      ctx.lineTo(cx + 78 * flip, cy + 16);
      ctx.stroke();
    }
  };
  if (p.mode === 'sled') {
    drawSled(pp.x, pp.y, true);
  } else {
    drawSled(sp.x, sp.y, false);
    drawPerson(ctx, pp.x, pp.y, {
      coat: '#e4572e', hat: '#264653', scale: 1.05,
      walkPhase: p.walkPhase, flip, time: state.time,
    });
    // crate on the courier's back while on foot
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(pp.x - 30 * flip - 13, pp.y - 66, 26, 26);
    ctx.strokeStyle = '#264653';
    ctx.lineWidth = 2;
    ctx.strokeRect(pp.x - 30 * flip - 13, pp.y - 66, 26, 26);
    ctx.fillStyle = '#d62828';
    ctx.fillRect(pp.x - 30 * flip - 3, pp.y - 62, 6, 18);
    ctx.fillRect(pp.x - 30 * flip - 9, pp.y - 56, 18, 6);
  }
}

// --- landmarks: tall sprites that pull you forward -------------------------
function drawLandmark(ctx, state, l) {
  const p = project(state, l.x, l.y);
  if (p.x < -260 || p.x > VIEW.width + 260 || p.y < VIEW.horizon - 320 || p.y > VIEW.height + 160) return;
  const t = state.time;
  ellipse(ctx, p.x + 14, p.y + 8, 86, 16, 'rgba(38,70,83,0.24)');
  if (l.kind === 'apothecary') {
    ctx.fillStyle = '#fff8e7';
    ctx.fillRect(p.x - 78, p.y - 118, 156, 118);
    ctx.fillStyle = '#2a9d8f';
    ctx.beginPath();
    ctx.moveTo(p.x - 92, p.y - 118);
    ctx.lineTo(p.x, p.y - 182);
    ctx.lineTo(p.x + 92, p.y - 118);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#264653';
    ctx.fillRect(p.x - 18, p.y - 72, 36, 72);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(p.x - 62, p.y - 96, 30, 30);
    ctx.fillRect(p.x + 32, p.y - 96, 30, 30);
    // big green cross sign
    ellipse(ctx, p.x, p.y - 150, 30, 30, '#ffffff');
    ctx.fillStyle = '#2a9d8f';
    ctx.fillRect(p.x - 7, p.y - 170, 14, 40);
    ctx.fillRect(p.x - 20, p.y - 157, 40, 14);
    // salt sacks and crates outside
    ctx.fillStyle = '#ffffff';
    ellipse(ctx, p.x - 96, p.y - 8, 24, 15, '#ffffff');
    ellipse(ctx, p.x + 96, p.y - 8, 24, 15, '#ffffff');
    ctx.strokeStyle = '#c9d6da';
    ctx.stroke();
  } else if (l.kind === 'lighthouse') {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(0.09); // it leans, famously
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.lineTo(-22, -250);
    ctx.lineTo(22, -250);
    ctx.lineTo(34, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.fillRect(-29, -196, 58, 40);
    ctx.fillRect(-25, -116, 50, 40);
    ctx.fillRect(-22, -40, 44, 34);
    ctx.fillStyle = '#264653';
    ctx.fillRect(-28, -286, 56, 38);
    ctx.fillStyle = '#ffe66d';
    ctx.fillRect(-18, -278, 36, 22);
    ctx.beginPath();
    ctx.moveTo(-34, -286);
    ctx.lineTo(0, -322);
    ctx.lineTo(34, -286);
    ctx.closePath();
    ctx.fillStyle = '#264653';
    ctx.fill();
    ctx.restore();
    // lamp beam sweeping
    const beam = Math.sin(t * 0.5) * 0.5;
    ctx.fillStyle = 'rgba(255,230,109,0.30)';
    ctx.beginPath();
    ctx.moveTo(p.x + 24, p.y - 300);
    ctx.lineTo(p.x + 24 + Math.cos(beam) * 330, p.y - 300 + Math.sin(beam) * 130 - 40);
    ctx.lineTo(p.x + 24 + Math.cos(beam) * 330, p.y - 300 + Math.sin(beam) * 130 + 40);
    ctx.closePath();
    ctx.fill();
  } else if (l.kind === 'windmill') {
    ctx.fillStyle = '#f4ead5';
    ctx.beginPath();
    ctx.moveTo(p.x - 52, p.y);
    ctx.lineTo(p.x - 30, p.y - 190);
    ctx.lineTo(p.x + 30, p.y - 190);
    ctx.lineTo(p.x + 52, p.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c9b896';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#8d6e63';
    ctx.beginPath();
    ctx.moveTo(p.x - 38, p.y - 190);
    ctx.lineTo(p.x, p.y - 232);
    ctx.lineTo(p.x + 38, p.y - 190);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#264653';
    ctx.fillRect(p.x - 15, p.y - 58, 30, 58);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(p.x - 12, p.y - 150, 24, 24);
    // animated reed sails
    for (let i = 0; i < 4; i++) {
      const a = t * 0.65 + (i * Math.PI) / 2;
      const tipX = p.x + Math.cos(a) * 128;
      const tipY = p.y - 205 + Math.sin(a) * 128;
      ctx.strokeStyle = '#7c5527';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 205);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,246,221,0.95)';
      ctx.save();
      ctx.translate(tipX, tipY);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillRect(-6, -52, 34, 58);
      ctx.restore();
    }
    ellipse(ctx, p.x, p.y - 205, 13, 13, '#264653');
  } else if (l.kind === 'shrine') {
    // stepped stone platform (the sled cannot climb these)
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ['#d8d2c0', '#e8e2d2', '#f4efe0'][i];
      ctx.fillRect(p.x - 110 + i * 22, p.y - 18 - i * 20, 220 - i * 44, 20);
    }
    // vermilion gate
    ctx.fillStyle = '#d62828';
    ctx.fillRect(p.x - 74, p.y - 196, 16, 140);
    ctx.fillRect(p.x + 58, p.y - 196, 16, 140);
    ctx.fillRect(p.x - 102, p.y - 222, 204, 20);
    ctx.fillRect(p.x - 82, p.y - 176, 164, 14);
    // the great bell
    ctx.fillStyle = '#e9c46a';
    ctx.beginPath();
    ctx.moveTo(p.x - 30, p.y - 96);
    ctx.quadraticCurveTo(p.x - 34, p.y - 150, p.x, p.y - 162);
    ctx.quadraticCurveTo(p.x + 34, p.y - 150, p.x + 30, p.y - 96);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b08900';
    ctx.lineWidth = 3;
    ctx.stroke();
    ellipse(ctx, p.x, p.y - 92, 34, 8, '#b08900');
  } else if (l.kind === 'village' || l.kind === 'fever') {
    const fever = l.kind === 'fever';
    // signpost with hanging sign
    ctx.strokeStyle = '#7c5527';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y - 150);
    ctx.stroke();
    roundRect(ctx, p.x - 62, p.y - 196, 124, 52, 10, fever ? '#d62828' : '#2a9d8f', '#264653');
    ctx.fillStyle = '#ffffff';
    if (fever) {
      ctx.fillRect(p.x - 6, p.y - 188, 12, 36);
      ctx.fillRect(p.x - 18, p.y - 176, 36, 12);
    } else {
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('EEL', p.x, p.y - 160);
    }
    // well / soup pot
    ellipse(ctx, p.x + 70, p.y - 6, 34, 12, '#9db2ba');
    ctx.fillStyle = '#264653';
    ctx.fillRect(p.x + 44, p.y - 44, 52, 38);
    ellipse(ctx, p.x + 70, p.y - 44, 26, 8, fever ? '#f4a261' : '#7fd4e8');
    if (fever) {
      // steam over the soup pots, and a flag that says "we wait"
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 3; i++) {
        const sy = p.y - 62 - ((t * 26 + i * 22) % 58);
        ellipse(ctx, p.x + 58 + i * 13, sy, 9, 13, 'rgba(255,255,255,0.7)');
      }
    }
  } else if (l.kind === 'workshop') {
    ctx.fillStyle = '#ffe8c9';
    ctx.fillRect(p.x - 84, p.y - 104, 168, 104);
    ctx.fillStyle = '#b5651d';
    ctx.beginPath();
    ctx.moveTo(p.x - 98, p.y - 104);
    ctx.lineTo(p.x, p.y - 166);
    ctx.lineTo(p.x + 98, p.y - 104);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#264653';
    ctx.fillRect(p.x - 56, p.y - 76, 112, 76);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(p.x - 48, p.y - 68, 96, 10);
    // a sled up on the rack outside, mid-mend
    ctx.strokeStyle = '#7c5527';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(p.x + 62, p.y - 26);
    ctx.lineTo(p.x + 150, p.y - 26);
    ctx.moveTo(p.x + 74, p.y - 26);
    ctx.lineTo(p.x + 74, p.y);
    ctx.moveTo(p.x + 138, p.y - 26);
    ctx.lineTo(p.x + 138, p.y);
    ctx.stroke();
    ctx.fillStyle = '#c98f4e';
    ctx.fillRect(p.x + 66, p.y - 42, 88, 14);
    // hanging sign: crossed runners
    roundRect(ctx, p.x - 40, p.y - 196, 80, 44, 9, '#fff8e7', '#264653');
    ctx.strokeStyle = '#b5651d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(p.x - 26, p.y - 162);
    ctx.lineTo(p.x + 26, p.y - 184);
    ctx.moveTo(p.x - 26, p.y - 184);
    ctx.lineTo(p.x + 26, p.y - 162);
    ctx.stroke();
  } else if (l.kind === 'worker') {
    if (!state.passenger && !state.workerGone) {
      // her shrinking white pan, tide lapping at the edges
      ellipse(ctx, p.x, p.y + 4, 92, 26, '#ffffff');
      ellipse(ctx, p.x, p.y + 4, 118, 34, 'rgba(53,182,217,0.45)');
      drawPerson(ctx, p.x, p.y - 2, {
        coat: '#9b5de5', hat: '#e9c46a', scale: 1.05, waving: true, time: t,
      });
      // her salt rake stuck upright
      ctx.strokeStyle = '#7c5527';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(p.x + 44, p.y);
      ctx.lineTo(p.x + 52, p.y - 74);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x + 30, p.y - 74);
      ctx.lineTo(p.x + 74, p.y - 74);
      ctx.stroke();
    }
  }
  // name label pill — landmarks are labelled in the world, always
  if (l.kind !== 'worker' || (!state.passenger && !state.workerGone)) {
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = l.name;
    const w = ctx.measureText(label).width + 24;
    const labelY = p.y + 26;
    roundRect(ctx, p.x - w / 2, labelY - 22, w, 30, 15, 'rgba(255,251,235,0.94)', '#264653');
    ctx.fillStyle = '#16323f';
    ctx.fillText(label, p.x, labelY);
  }
}

function drawGulls(ctx, state) {
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const gx = ((i * 271 + state.time * (26 + i * 3)) % (VIEW.width + 160)) - 80;
    const gy = 130 + (i % 4) * 44 + Math.sin(state.time * 1.3 + i * 2) * 12;
    const flap = Math.sin(state.time * 7 + i * 1.7) * 7;
    ctx.beginPath();
    ctx.moveTo(gx - 16, gy + flap);
    ctx.quadraticCurveTo(gx - 5, gy - 6, gx, gy);
    ctx.quadraticCurveTo(gx + 5, gy - 6, gx + 16, gy + flap);
    ctx.stroke();
  }
}

function drawObjectiveBeacon(ctx, state) {
  const target = state.objective;
  if (!target) return;
  const p = project(state, target.x, target.y);
  const pulse = 1 + Math.sin(state.time * 4) * 0.14;
  ctx.strokeStyle = '#d62828';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 6, 92 * pulse, 26 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  // bouncing marker above the destination
  const bobY = Math.sin(state.time * 4) * 8;
  ctx.fillStyle = '#d62828';
  ctx.beginPath();
  ctx.moveTo(p.x - 17, p.y - 252 + bobY);
  ctx.lineTo(p.x + 17, p.y - 252 + bobY);
  ctx.lineTo(p.x, p.y - 216 + bobY);
  ctx.closePath();
  ctx.fill();
  ellipse(ctx, p.x, p.y - 268 + bobY, 17, 17, '#d62828');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(p.x - 3, p.y - 278 + bobY, 6, 20);
  ctx.fillRect(p.x - 10, p.y - 271 + bobY, 20, 6);
}

function drawWaypointAndRouteMarkers(ctx, state) {
  // chevrons along the highlighted route, pointing the way east
  const route = ROUTES.find((r) => r.id === state.routeHighlight);
  if (route) {
    ctx.fillStyle = 'rgba(214,40,40,0.85)';
    for (let i = 1; i < route.points.length; i++) {
      const [ax, ay] = route.points[i - 1];
      const [bx, by] = route.points[i];
      const segLen = Math.hypot(bx - ax, by - ay);
      const steps = Math.floor(segLen / 330);
      for (let s = 1; s <= steps; s++) {
        const wx = ax + ((bx - ax) * s) / (steps + 1);
        const wy = ay + ((by - ay) * s) / (steps + 1);
        const p = project(state, wx, wy);
        if (p.x < -40 || p.x > VIEW.width + 40 || p.y < VIEW.horizon || p.y > VIEW.height + 40) continue;
        const ang = Math.atan2((by - ay) * VIEW.squash, bx - ax);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(-10, -13);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-10, 13);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }
  if (state.waypoint) {
    const p = project(state, state.waypoint.x, state.waypoint.y);
    ctx.strokeStyle = '#264653';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y - 54);
    ctx.stroke();
    ctx.fillStyle = '#e9c46a';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 54);
    ctx.lineTo(p.x + 34, p.y - 44);
    ctx.lineTo(p.x, p.y - 34);
    ctx.closePath();
    ctx.fill();
    ellipse(ctx, p.x, p.y + 2, 16, 5, 'rgba(38,70,83,0.35)');
  }
  // Maren's reed gate: woven shut, or swung open
  const gate = project(state, MAREN_GATE.x, MAREN_GATE.y);
  if (gate.x > -160 && gate.x < VIEW.width + 160 && gate.y > VIEW.horizon - 80 && gate.y < VIEW.height + 80) {
    ctx.save();
    ctx.translate(gate.x, gate.y);
    if (state.gateOpen) ctx.rotate(-0.7);
    ctx.fillStyle = state.gateOpen ? '#a8dba8' : '#5da85d';
    ctx.fillRect(-8, -96, 16, 96);
    for (let i = 0; i < 5; i++) ctx.fillRect(-64, -92 + i * 20, 128, 9);
    ctx.restore();
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#16323f';
    ctx.fillText(state.gateOpen ? 'Reed gate — OPEN' : 'Reed gate — woven shut', gate.x, gate.y + 24);
  }
  // toll gate on the High Salt Road
  const toll = project(state, TOLL_GATE.x, TOLL_GATE.y);
  if (toll.x > -200 && toll.x < VIEW.width + 200 && toll.y > VIEW.horizon - 80 && toll.y < VIEW.height + 80) {
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(toll.x - 66, toll.y - 104, 14, 104);
    ctx.fillRect(toll.x + 52, toll.y - 104, 14, 104);
    ctx.fillStyle = '#e9c46a';
    ctx.fillRect(toll.x - 80, toll.y - 132, 160, 34);
    ctx.fillStyle = '#264653';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TOLL 6 SHELLS', toll.x, toll.y - 108);
  }
}

export function drawWorld(ctx, state) {
  drawHorizon(ctx, state);
  drawGround(ctx, state);
  drawWaypointAndRouteMarkers(ctx, state);
  // depth-sorted entities: decor, landmarks, villagers, courier
  const entities = [];
  for (const d of state.decor) entities.push({ y: d.y, draw: () => drawDecor(ctx, state, d) });
  for (const l of LANDMARKS) entities.push({ y: l.y, draw: () => drawLandmark(ctx, state, l) });
  for (const v of state.villagers) {
    entities.push({
      y: v.y,
      draw: () => {
        const p = project(state, v.x, v.y);
        if (p.x < -60 || p.x > VIEW.width + 60 || p.y < VIEW.horizon - 40 || p.y > VIEW.height + 60) return;
        drawPerson(ctx, p.x, p.y, { coat: v.coat, hat: '#f4ead5', scale: 0.88, walkPhase: v.phase, time: state.time });
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(22,50,63,0.85)';
        ctx.fillText(v.name, p.x, p.y + 18);
      },
    });
  }
  entities.push({ y: state.player.y + 1, draw: () => drawCourierAndSled(ctx, state) });
  entities.sort((a, b) => a.y - b.y);
  for (const e of entities) e.draw();
  drawObjectiveBeacon(ctx, state);
  drawGulls(ctx, state);
}
