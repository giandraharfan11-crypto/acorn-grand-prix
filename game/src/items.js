// items.js — pick-up items of the Acorn Grand Prix. Drive through a floating
// acorn crate, the roulette spins, then Space fires what you won. Items are
// weighted by race position so trailing racers get comeback tools.

import { drawLeaf, roundRect } from './karts.js';

export const ITEMS = {
  acorn:  { id: 'acorn',  name: 'Acorn Shot',    blurb: 'fires ahead, spins a rival' },
  soap:   { id: 'soap',   name: 'Soap Slick',    blurb: 'dropped behind, slippery!' },
  carrot: { id: 'carrot', name: 'Carrot Rocket', blurb: 'big boost with flames' },
  leaf:   { id: 'leaf',   name: 'Leaf Shield',   blurb: 'blocks one hit' },
  golden: { id: 'golden', name: 'Golden Acorn',  blurb: 'boost + shield together' },
};
export const ITEM_IDS = Object.keys(ITEMS);

// Position-weighted roulette table (place 1 is index 0 of 9 racers).
export function rollItem(place, total, rnd = Math.random) {
  const back = total <= 1 ? 0 : (place - 1) / (total - 1); // 0 leading, 1 last
  const table = [
    ['soap', 3.2 - back * 1.6],
    ['leaf', 2.6],
    ['acorn', 2.2 + back * 1.4],
    ['carrot', 0.7 + back * 3.4],
    ['golden', back > 0.62 ? 1.5 : 0],
  ];
  let sum = 0;
  for (const [, w] of table) sum += w;
  let pick = rnd() * sum;
  for (const [id, w] of table) {
    pick -= w;
    if (pick <= 0) return ITEMS[id];
  }
  return ITEMS.leaf;
}

// A floating item crate: wooden box, acorn emblem, bobbing and glowing.
export function drawItemCrate(ctx, cx, cy, size, time, taken) {
  if (taken) return;
  const bob = Math.sin(time * 3 + cx * 0.01) * size * 0.08;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.fillStyle = 'rgba(255,210,80,0.35)';
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,225,130,0.8)';
  ctx.lineWidth = Math.max(1.5, size * 0.045);
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  const s = size;
  const grad = ctx.createLinearGradient(0, -s / 2, 0, s / 2);
  grad.addColorStop(0, '#c98a45');
  grad.addColorStop(1, '#8a5a28');
  ctx.fillStyle = grad;
  roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.14);
  ctx.fill();
  ctx.strokeStyle = '#6d441c';
  ctx.lineWidth = Math.max(1.5, s * 0.055);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s / 2, -s * 0.16);
  ctx.lineTo(s / 2, -s * 0.16);
  ctx.moveTo(-s / 2, s * 0.2);
  ctx.lineTo(s / 2, s * 0.2);
  ctx.stroke();
  drawAcorn(ctx, 0, s * 0.04, s * 0.34);
  ctx.restore();
}

export function drawAcorn(ctx, x, y, s, golden = false) {
  ctx.save();
  ctx.translate(x, y);
  // Nut body.
  const grad = ctx.createLinearGradient(0, -s, 0, s);
  grad.addColorStop(0, golden ? '#ffe27a' : '#d99a4e');
  grad.addColorStop(1, golden ? '#e8a812' : '#9c6224');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-s * 0.72, -s * 0.25);
  ctx.quadraticCurveTo(-s * 0.78, s * 0.55, 0, s);
  ctx.quadraticCurveTo(s * 0.78, s * 0.55, s * 0.72, -s * 0.25);
  ctx.closePath();
  ctx.fill();
  // Cap with cross-hatching.
  ctx.fillStyle = golden ? '#c98a12' : '#6d441c';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.32, s * 0.86, s * 0.42, 0, Math.PI, 0);
  ctx.quadraticCurveTo(0, -s * 0.05, -s * 0.86, -s * 0.32);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = Math.max(1, s * 0.07);
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * s * 0.3, -s * 0.68);
    ctx.lineTo(i * s * 0.42, -s * 0.2);
    ctx.stroke();
  }
  // Stem.
  ctx.strokeStyle = '#5a3a18';
  ctx.lineWidth = Math.max(1.5, s * 0.13);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.68);
  ctx.quadraticCurveTo(s * 0.16, -s * 0.95, s * 0.34, -s * 1.02);
  ctx.stroke();
  ctx.restore();
}

export function drawCarrot(ctx, x, y, s, rot = 0.7) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = '#f28c1e';
  ctx.beginPath();
  ctx.moveTo(-s * 0.42, -s * 0.55);
  ctx.lineTo(s * 0.42, -s * 0.55);
  ctx.quadraticCurveTo(s * 0.2, s * 0.4, 0, s);
  ctx.quadraticCurveTo(-s * 0.2, s * 0.4, -s * 0.42, -s * 0.55);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,70,10,0.55)';
  ctx.lineWidth = Math.max(1, s * 0.08);
  for (const t of [-0.25, 0.05, 0.35]) {
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, t * s);
    ctx.lineTo(s * 0.05, t * s + s * 0.08);
    ctx.stroke();
  }
  drawLeaf(ctx, -s * 0.18, -s * 0.85, s * 0.42, -0.5);
  drawLeaf(ctx, s * 0.16, -s * 0.88, s * 0.46, 0.45);
  ctx.restore();
}

export function drawSoapBubbles(ctx, x, y, s, time) {
  ctx.save();
  ctx.translate(x, y);
  const bubbles = [[0, 0, 0.62], [-0.55, 0.22, 0.42], [0.55, 0.24, 0.46], [-0.2, -0.34, 0.36], [0.3, -0.3, 0.3]];
  for (let i = 0; i < bubbles.length; i++) {
    const [bx, by, br] = bubbles[i];
    const wob = Math.sin(time * 4 + i * 1.6) * s * 0.03;
    const grad = ctx.createRadialGradient(bx * s - br * s * 0.3, by * s + wob - br * s * 0.3, br * s * 0.1, bx * s, by * s + wob, br * s);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.55, 'rgba(170,225,255,0.75)');
    grad.addColorStop(1, 'rgba(120,180,255,0.45)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx * s, by * s + wob, br * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(1, s * 0.035);
    ctx.stroke();
  }
  ctx.restore();
}

// Icon used in the HUD item slot and the podium/legend.
export function drawItemIcon(ctx, id, x, y, s, time = 0) {
  if (id === 'acorn') drawAcorn(ctx, x, y, s * 0.52);
  else if (id === 'golden') {
    ctx.fillStyle = 'rgba(255,215,80,0.4)';
    ctx.beginPath(); ctx.arc(x, y, s * 0.62, 0, Math.PI * 2); ctx.fill();
    drawAcorn(ctx, x, y, s * 0.52, true);
  } else if (id === 'carrot') drawCarrot(ctx, x, y, s * 0.55);
  else if (id === 'soap') drawSoapBubbles(ctx, x, y, s * 0.6, time);
  else if (id === 'leaf') {
    drawLeaf(ctx, x - s * 0.16, y, s * 0.52, -0.45);
    drawLeaf(ctx, x + s * 0.2, y + s * 0.05, s * 0.44, 0.55);
  }
}

// Projectiles and dropped hazards live in track space (z along lap, x lane).
export function makeProjectile(owner, z, x) {
  return { kind: 'acorn', owner, z, x, speed: 17500, life: 6, spin: 0 };
}
export function makeSlick(owner, z, x) {
  return { kind: 'soap', owner, z, x, speed: 0, life: 26, spin: 0 };
}
