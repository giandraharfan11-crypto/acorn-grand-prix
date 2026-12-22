// hud.js — everything drawn over the track: lap and position plates, speed
// gauge, item slot, minimap, banners, title menu, pause and finish podium.

import { drawItemIcon, ITEMS } from './items.js';
import { drawKart, roundRect } from './karts.js';

export const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
export const formatTime = (t) => {
  if (!isFinite(t) || t < 0) return '--:--.-';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
};

function plate(ctx, x, y, w, h, fill = 'rgba(16,34,22,0.78)') {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function bigText(ctx, text, x, y, size, color = '#ffffff', align = 'left') {
  ctx.font = `900 ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 9);
  ctx.strokeStyle = 'rgba(10,30,16,0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// Main race HUD. `g` is the game state from main.js.
export function drawHUD(ctx, W, H, g) {
  const p = g.player;
  // Lap plate, top-left.
  plate(ctx, 22, 20, 204, 106);
  bigText(ctx, 'LAP', 42, 44, 25, '#bfe8a8');
  bigText(ctx, `${Math.min(p.lap, g.totalLaps)}/${g.totalLaps}`, 122, 46, 44);
  ctx.font = '700 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#e8f7d4';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`TIME ${formatTime(g.raceTime)}`, 42, 82);
  if (g.bestLap) ctx.fillText(`BEST LAP ${formatTime(g.bestLap)}`, 42, 106);

  // Position plate under the lap plate, with the live order.
  plate(ctx, 22, 138, 204, 54 + g.racers.length * 24);
  bigText(ctx, 'POS', 40, 164, 25, '#bfe8a8');
  bigText(ctx, `${ordinal(g.playerPlace)}`, 104, 166, 42, g.playerPlace === 1 ? '#ffd23e' : '#ffffff');
  bigText(ctx, `/ ${g.racers.length}`, 192, 170, 22, '#cfe8c9');
  const order = [...g.racers].sort((a, b) => b.progress - a.progress);
  order.forEach((r, i) => {
    const y = 204 + i * 24;
    ctx.fillStyle = r.def.body;
    roundRect(ctx, 38, y - 8, 16, 16, 4);
    ctx.fill();
    ctx.font = `${r.isPlayer ? '900' : '700'} 17px "Trebuchet MS", Verdana, sans-serif`;
    ctx.fillStyle = r.isPlayer ? '#ffd23e' : '#eef7e6';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${r.name}${r.finished ? ' ✓' : ''}`, 62, y);
  });

  // Item slot, top-right: roulette spins icons, then the won item + name.
  plate(ctx, W - 238, 20, 216, 118);
  bigText(ctx, 'ITEM', W - 130, 44, 23, '#bfe8a8', 'center');
  if (g.roulette > 0) {
    const ids = ['acorn', 'soap', 'carrot', 'leaf', 'golden'];
    const id = ids[Math.floor(g.time * 14) % ids.length];
    drawItemIcon(ctx, id, W - 130, 92, 52, g.time);
    bigText(ctx, '...', W - 130, 126, 20, '#ffffff', 'center');
  } else if (p.item) {
    drawItemIcon(ctx, p.item.id, W - 186, 90, 54, g.time);
    ctx.font = '900 21px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    wrapName(ctx, p.item.name, W - 152, 74, 118);
    ctx.font = '700 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('SPACE to use', W - 152, 124);
  } else {
    ctx.font = '700 18px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.textAlign = 'center';
    ctx.fillText('grab a crate!', W - 130, 92);
  }
  if (p.shield > 0) bigText(ctx, 'SHIELD ON', W - 130, 158, 19, '#8df0a0', 'center');

  drawSpeedGauge(ctx, W - 118, H - 108, g);
  drawMinimap(ctx, 118, H - 118, 168, 168, g);

  // Drift charge bar above the player kart.
  if (p.drifting !== 0 || p.driftCharge > 0.05) {
    const w = 190, x = W / 2 - w / 2, y = H - 196;
    plate(ctx, x - 8, y - 24, w + 16, 44, 'rgba(16,34,22,0.6)');
    bigText(ctx, p.driftCharge >= 1 ? 'DRIFT BOOST READY!' : 'DRIFT', W / 2, y - 8, 17,
      p.driftCharge >= 1 ? '#ffd23e' : '#bfe8a8', 'center');
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, x, y + 4, w, 10, 5);
    ctx.fill();
    ctx.fillStyle = p.driftCharge >= 1 ? '#ffd23e' : '#ff9d2e';
    roundRect(ctx, x, y + 4, w * Math.min(1, p.driftCharge), 10, 5);
    ctx.fill();
  }

  // Centre banner messages (Final Lap!, item names, wrong-way hints).
  if (g.banner && g.time < g.bannerUntil) {
    const t = 1 - (g.bannerUntil - g.time) / g.bannerDur;
    const pop = 1 + Math.max(0, 0.25 - t) * 1.2;
    ctx.save();
    ctx.translate(W / 2, 168);
    ctx.scale(pop, pop);
    bigText(ctx, g.banner, 0, 0, 52, g.bannerColor || '#ffd23e', 'center');
    ctx.restore();
  }
}

function wrapName(ctx, name, x, y, maxW) {
  const words = name.split(' ');
  let line = '', ly = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      ctx.fillText(line, x, ly);
      line = word; ly += 24;
    } else line = line ? `${line} ${word}` : word;
  }
  ctx.fillText(line, x, ly);
}

function drawSpeedGauge(ctx, cx, cy, g) {
  const ratio = Math.min(1.35, g.player.speed / g.maxSpeed);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(16,34,22,0.78)';
  ctx.beginPath(); ctx.arc(0, 0, 84, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2; ctx.stroke();
  const a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.arc(0, 0, 62, a0, a1); ctx.stroke();
  ctx.strokeStyle = ratio > 1 ? '#ff7a2e' : '#ffd23e';
  ctx.beginPath(); ctx.arc(0, 0, 62, a0, a0 + (a1 - a0) * Math.min(1, ratio / 1.35)); ctx.stroke();
  const kmh = Math.round(g.player.speed / 62);
  bigText(ctx, String(kmh), 0, -8, 46, '#ffffff', 'center');
  bigText(ctx, 'km/h', 0, 28, 19, '#bfe8a8', 'center');
  if (g.player.boost > 0) bigText(ctx, 'BOOST!', 0, 56, 20, '#ff9d2e', 'center');
  ctx.restore();
}

function drawMinimap(ctx, cx, cy, w, h, g) {
  plate(ctx, cx - w / 2 - 10, cy - h / 2 - 10, w + 20, h + 20, 'rgba(16,34,22,0.66)');
  const pts = g.track.mapPoints;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const x = cx - w / 2 + p.x * w, y = cy - h / 2 + p.y * h;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60,90,60,0.9)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Start tick.
  const s = pts[0];
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(cx - w / 2 + s.x * w - 5, cy - h / 2 + s.y * h - 5, 10, 10);
  for (const r of g.racers) {
    const idx = Math.floor(((r.z % g.track.trackLength) + g.track.trackLength) % g.track.trackLength / g.track.trackLength * pts.length) % pts.length;
    const p = pts[idx];
    const x = cx - w / 2 + p.x * w, y = cy - h / 2 + p.y * h;
    ctx.fillStyle = r.def.body;
    ctx.strokeStyle = r.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = r.isPlayer ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  bigText(ctx, 'MAP', cx, cy - h / 2 - 24, 17, '#bfe8a8', 'center');
}

export function drawCountdown(ctx, W, H, value) {
  ctx.fillStyle = 'rgba(10,26,14,0.28)';
  ctx.fillRect(0, 0, W, H);
  const label = value > 0 ? String(Math.ceil(value)) : 'GO!';
  const frac = value > 0 ? value - Math.floor(value) : 0.5;
  const scale = 1 + (1 - frac) * 0.35;
  ctx.save();
  ctx.translate(W / 2, H / 2 - 60);
  ctx.scale(scale, scale);
  bigText(ctx, label, 0, 0, 150, value > 0 ? '#ffffff' : '#7be382', 'center');
  ctx.restore();
  if (value > 0) bigText(ctx, 'Hold ↑ / W to rev — release on GO for a rocket start!', W / 2, H / 2 + 70, 26, '#ffe9a8', 'center');
}

// Title menu over the live grid scene.
export function drawTitle(ctx, W, H, g) {
  ctx.fillStyle = 'rgba(12,32,18,0.42)';
  ctx.fillRect(0, 0, W, H);
  // Chequered ribbon.
  for (let i = 0; i < 32; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#16181d' : '#f5f5f0';
      ctx.fillRect(i * (W / 32), 54 + j * 22, W / 32, 22);
    }
  }
  bigText(ctx, 'ACORN GRAND PRIX', W / 2, 150, 84, '#ffd23e', 'center');
  bigText(ctx, '9 karts · 3 laps · crates, drifts and a dirt shortcut', W / 2, 206, 30, '#eaffdd', 'center');

  drawButton(ctx, W / 2 - 170, 248, 340, 72, '▶  START RACE', g.hover === 'start');
  drawButton(ctx, W / 2 - 170, 336, 340, 56, g.audio.muted ? 'SOUND: OFF' : 'SOUND: ON', g.hover === 'sound');

  plate(ctx, W / 2 - 430, 420, 860, 238);
  bigText(ctx, 'HOW TO RACE', W / 2, 452, 27, '#bfe8a8', 'center');
  ctx.font = '700 23px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#f2f9ea';
  ctx.textAlign = 'center';
  const lines = [
    '↑ ↓ ← → or WASD drive · Shift + steer to drift, release for boost',
    'Space fires your item · P pause · R restart · Mouse: hold = gas, move = steer',
    'Grab floating acorn crates: Acorn Shot, Soap Slick, Carrot Rocket,',
    'Leaf Shield and the Golden Acorn. Blue chevron pads boost you.',
    'Cut the hairpin on the dirt inside — it does not slow you down!',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 492 + i * 34));
}

export function drawButton(ctx, x, y, w, h, label, hover) {
  ctx.fillStyle = hover ? '#ffb02e' : '#e63b2e';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
  bigText(ctx, label, x + w / 2, y + h / 2 + 1, Math.min(34, h * 0.46), '#ffffff', 'center');
  return { x, y, w, h };
}

export function drawPause(ctx, W, H, g) {
  ctx.fillStyle = 'rgba(10,26,14,0.62)';
  ctx.fillRect(0, 0, W, H);
  bigText(ctx, 'PAUSED', W / 2, 250, 76, '#ffffff', 'center');
  drawButton(ctx, W / 2 - 160, 310, 320, 64, 'RESUME', g.hover === 'resume');
  drawButton(ctx, W / 2 - 160, 390, 320, 64, 'RESTART RACE', g.hover === 'restart');
  drawButton(ctx, W / 2 - 160, 470, 320, 64, g.audio.muted ? 'SOUND: OFF' : 'SOUND: ON', g.hover === 'sound');
  bigText(ctx, 'P or Esc also resumes', W / 2, 580, 23, '#cfe8c9', 'center');
}

// Finish: chequered banner, podium with the top three karts, full results.
export function drawFinish(ctx, W, H, g) {
  ctx.fillStyle = 'rgba(12,32,18,0.55)';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 32; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#16181d' : '#f5f5f0';
      ctx.fillRect(i * (W / 32), 30 + j * 20, W / 32, 20);
    }
  }
  const place = g.playerPlace;
  bigText(ctx, place === 1 ? '🏆 YOU WIN THE ACORN CUP!' : `FINISH — ${ordinal(place).toUpperCase()} PLACE`,
    W / 2, 112, 58, place === 1 ? '#ffd23e' : '#ffffff', 'center');
  bigText(ctx, `Your time ${formatTime(g.player.finishTime)} · best lap ${formatTime(g.bestLap)}`,
    W / 2, 158, 27, '#eaffdd', 'center');

  const order = g.finalOrder;
  const podium = [order[1], order[0], order[2]]; // 2nd, 1st, 3rd left to right
  const heights = [86, 128, 62];
  const labels = ['2', '1', '3'];
  podium.forEach((r, i) => {
    if (!r) return;
    const x = W / 2 + (i - 1) * 230;
    const baseY = 542;
    const hgt = heights[i];
    ctx.fillStyle = ['#c0c8d4', '#ffd23e', '#d99a4e'][i];
    roundRect(ctx, x - 92, baseY - hgt, 184, hgt, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
    bigText(ctx, labels[i], x, baseY - hgt / 2, 56, 'rgba(40,30,10,0.75)', 'center');
    drawKart(ctx, x, baseY - hgt + 6, i === 1 ? 150 : 124, r.def,
      { number: r.index + 1, shield: r.isPlayer && r.shield > 0, time: g.time });
    bigText(ctx, r.name, x, baseY - hgt - (i === 1 ? 150 : 124) * 1.34, 27,
      r.isPlayer ? '#ffd23e' : '#ffffff', 'center');
  });
  drawConfetti(ctx, W, H, g.time);

  // Results list on the right.
  plate(ctx, W - 330, 196, 296, 40 + order.length * 30);
  bigText(ctx, 'RESULTS', W - 182, 224, 24, '#bfe8a8', 'center');
  order.forEach((r, i) => {
    const y = 258 + i * 30;
    ctx.fillStyle = r.def.body;
    roundRect(ctx, W - 306, y - 9, 18, 18, 4);
    ctx.fill();
    ctx.font = `${r.isPlayer ? '900' : '700'} 20px "Trebuchet MS", Verdana, sans-serif`;
    ctx.fillStyle = r.isPlayer ? '#ffd23e' : '#f2f9ea';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${r.name}`, W - 280, y);
    ctx.textAlign = 'right';
    ctx.fillText(formatTime(r.finishTime), W - 52, y);
  });

  drawButton(ctx, W / 2 - 300, 586, 280, 64, 'RACE AGAIN', g.hover === 'again');
  drawButton(ctx, W / 2 + 20, 586, 280, 64, 'TITLE MENU', g.hover === 'menu');
}

function drawConfetti(ctx, W, H, time) {
  const colors = ['#ffd23e', '#e63b2e', '#2e9e4f', '#2764d8', '#ff7ab6', '#19b8a6'];
  for (let i = 0; i < 90; i++) {
    const seed = i * 137.5;
    const x = ((seed * 7.3) % W + Math.sin(time * 1.4 + seed) * 26 + W) % W;
    const y = ((seed * 3.1 + time * (46 + (i % 5) * 13)) % (H + 40)) - 20;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * (1 + (i % 4) * 0.5) + seed);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(-6, -3, 12, 6);
    ctx.restore();
  }
}

export { ITEMS };
