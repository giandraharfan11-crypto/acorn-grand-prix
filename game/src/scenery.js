// scenery.js — vector roadside art and the layered background: sky, sun,
// clouds, mountain and hill silhouettes, trees, lamps, signs, grandstands.

import { roundRect, shade } from './karts.js';
import { drawAcorn } from './items.js';

export function drawBackground(ctx, W, H, g) {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  sky.addColorStop(0, '#4aa3e0');
  sky.addColorStop(0.55, '#87c5e8');
  sky.addColorStop(1, '#dff3e2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Sun with a warm halo.
  const sunX = W * 0.82 - (g.skyOffset * 0.4 % W), sunY = 96;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 130);
  halo.addColorStop(0, 'rgba(255,240,170,0.95)');
  halo.addColorStop(0.35, 'rgba(255,225,130,0.55)');
  halo.addColorStop(1, 'rgba(255,225,130,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(sunX, sunY, 42, 0, Math.PI * 2); ctx.fill();

  drawClouds(ctx, W, g);
  ridge(ctx, W, H, g.skyOffset * 0.6, H * 0.46, 120, '#7fa8c9', 0.011, 7);
  ridge(ctx, W, H, g.hillOffset, H * 0.54, 84, '#5d9e6e', 0.017, 13);
  ridge(ctx, W, H, g.treeOffset, H * 0.60, 46, '#3f7d4c', 0.03, 29);
}

function drawClouds(ctx, W, g) {
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 9; i++) {
    const speed = 6 + i * 2;
    let x = ((i * 337 + g.time * speed - g.skyOffset * (0.5 + i * 0.06)) % (W + 320) + W + 320) % (W + 320) - 160;
    const y = 44 + (i * 53) % 150;
    const s = 0.7 + (i % 4) * 0.28;
    for (const [ex, ey, rx, ry] of [[0, 0, 62, 22], [-38, 7, 40, 17], [42, 8, 44, 18], [4, -14, 40, 20]]) {
      ctx.beginPath();
      ctx.ellipse(x + ex * s, y + ey * s, rx * s, ry * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// A rolling silhouette ridge made of layered sine bumps.
function ridge(ctx, W, H, offset, baseY, amp, color, freq, seed) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 16) {
    const t = x + offset;
    const y = baseY
      - Math.abs(Math.sin(t * freq + seed)) * amp
      - Math.sin(t * freq * 2.7 + seed * 2) * amp * 0.22;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
}

// One roadside sprite. `w` is its screen width; it stands on groundY.
export function drawScenery(ctx, kind, cx, groundY, w, opts = {}) {
  if (w < 3) return;
  switch (kind) {
    case 'pine': drawPine(ctx, cx, groundY, w); break;
    case 'oak': drawOak(ctx, cx, groundY, w); break;
    case 'lamp': drawLamp(ctx, cx, groundY, w); break;
    case 'sign': drawSign(ctx, cx, groundY, w, opts.text || 'ACORN GP'); break;
    case 'chevron': drawChevron(ctx, cx, groundY, w, opts.dir || 1); break;
    case 'flowers': drawFlowers(ctx, cx, groundY, w); break;
    case 'rock': drawRock(ctx, cx, groundY, w); break;
    case 'balloon': drawBalloon(ctx, cx, groundY, w, opts.time || 0); break;
    case 'stand': drawGrandstand(ctx, cx, groundY, w); break;
    case 'tent': drawTent(ctx, cx, groundY, w); break;
    case 'flag': drawFlag(ctx, cx, groundY, w, opts.time || 0); break;
    case 'gantry': drawGantry(ctx, cx, groundY, w); break;
    default: break;
  }
}

function shadow(ctx, cx, groundY, w) {
  ctx.fillStyle = 'rgba(20,50,25,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, groundY, w * 0.42, w * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPine(ctx, cx, groundY, w) {
  shadow(ctx, cx, groundY, w);
  ctx.fillStyle = '#6d4a26';
  ctx.fillRect(cx - w * 0.045, groundY - w * 0.34, w * 0.09, w * 0.34);
  const tiers = [[1.0, 0.30], [0.78, 0.78], [0.55, 1.22], [0.32, 1.62]];
  for (let i = 0; i < tiers.length; i++) {
    const [tw, ty] = tiers[i];
    ctx.fillStyle = i % 2 ? '#2c7a3e' : '#35934c';
    ctx.beginPath();
    ctx.moveTo(cx - w * tw * 0.5, groundY - w * ty);
    ctx.lineTo(cx + w * tw * 0.5, groundY - w * ty);
    ctx.lineTo(cx, groundY - w * (ty + 0.62));
    ctx.closePath();
    ctx.fill();
  }
}

function drawOak(ctx, cx, groundY, w) {
  shadow(ctx, cx, groundY, w);
  ctx.strokeStyle = '#6d4a26';
  ctx.lineCap = 'round';
  ctx.lineWidth = w * 0.11;
  ctx.beginPath();
  ctx.moveTo(cx, groundY);
  ctx.quadraticCurveTo(cx - w * 0.05, groundY - w * 0.5, cx - w * 0.22, groundY - w * 0.78);
  ctx.moveTo(cx, groundY - w * 0.3);
  ctx.quadraticCurveTo(cx + w * 0.14, groundY - w * 0.62, cx + w * 0.3, groundY - w * 0.82);
  ctx.stroke();
  const blobs = [[0, -1.05, 0.52], [-0.36, -0.82, 0.38], [0.38, -0.86, 0.4], [0.05, -1.32, 0.4]];
  for (const [bx, by, br] of blobs) {
    const grad = ctx.createRadialGradient(cx + bx * w - br * w * 0.3, groundY + by * w - br * w * 0.3, br * w * 0.15, cx + bx * w, groundY + by * w, br * w);
    grad.addColorStop(0, '#6fbf57');
    grad.addColorStop(1, '#2f7d3c');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx + bx * w, groundY + by * w, br * w, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hanging acorns.
  if (w > 60) {
    drawAcorn(ctx, cx - w * 0.3, groundY - w * 0.78, w * 0.07);
    drawAcorn(ctx, cx + w * 0.34, groundY - w * 0.7, w * 0.06);
    drawAcorn(ctx, cx + w * 0.02, groundY - w * 1.28, w * 0.07);
  }
}

function drawLamp(ctx, cx, groundY, w) {
  ctx.strokeStyle = '#3c4654';
  ctx.lineWidth = Math.max(2, w * 0.05);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, groundY);
  ctx.lineTo(cx, groundY - w * 1.9);
  ctx.quadraticCurveTo(cx, groundY - w * 2.05, cx + w * 0.34, groundY - w * 2.02);
  ctx.stroke();
  ctx.fillStyle = '#fff2b8';
  ctx.beginPath();
  ctx.ellipse(cx + w * 0.38, groundY - w * 2.0, w * 0.13, w * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3c4654';
  ctx.lineWidth = Math.max(1.5, w * 0.03);
  ctx.stroke();
}

function drawSign(ctx, cx, groundY, w, text) {
  shadow(ctx, cx, groundY, w);
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(cx - w * 0.36, groundY - w * 0.72, w * 0.07, w * 0.72);
  ctx.fillRect(cx + w * 0.29, groundY - w * 0.72, w * 0.07, w * 0.72);
  const grad = ctx.createLinearGradient(0, groundY - w * 1.25, 0, groundY - w * 0.68);
  grad.addColorStop(0, '#2e7d46');
  grad.addColorStop(1, '#1d5c30');
  ctx.fillStyle = grad;
  roundRect(ctx, cx - w * 0.62, groundY - w * 1.28, w * 1.24, w * 0.6, w * 0.08);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = Math.max(2, w * 0.035);
  ctx.stroke();
  if (w > 46) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.min(w * 0.26, w * 0.9 / Math.max(4, text.length * 0.62))}px "Trebuchet MS", Verdana, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, groundY - w * 0.97);
    drawAcorn(ctx, cx - w * 0.54, groundY - w * 0.97, w * 0.085);
    drawAcorn(ctx, cx + w * 0.54, groundY - w * 0.97, w * 0.085);
  }
}

function drawChevron(ctx, cx, groundY, w, dir) {
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(cx - w * 0.04, groundY - w * 0.55, w * 0.08, w * 0.55);
  ctx.fillStyle = '#ffd23e';
  roundRect(ctx, cx - w * 0.42, groundY - w * 1.02, w * 0.84, w * 0.52, w * 0.07);
  ctx.fill();
  ctx.strokeStyle = '#22262e';
  ctx.lineWidth = Math.max(2, w * 0.04);
  ctx.stroke();
  ctx.strokeStyle = '#22262e';
  ctx.lineWidth = w * 0.13;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const off of [-0.16, 0.14]) {
    ctx.beginPath();
    ctx.moveTo(cx + (off - dir * 0.12) * w, groundY - w * 0.92);
    ctx.lineTo(cx + (off + dir * 0.12) * w, groundY - w * 0.76);
    ctx.lineTo(cx + (off - dir * 0.12) * w, groundY - w * 0.60);
    ctx.stroke();
  }
}

function drawFlowers(ctx, cx, groundY, w) {
  const colors = ['#ff7ab6', '#ffd23e', '#ffffff', '#ff8c42', '#c39bff'];
  for (let i = 0; i < 9; i++) {
    const fx = cx + ((i * 37) % 100 - 50) / 100 * w;
    const fy = groundY - ((i * 23) % 40) / 100 * w;
    const s = w * (0.07 + (i % 3) * 0.02);
    ctx.strokeStyle = '#2f7d3c';
    ctx.lineWidth = Math.max(1, s * 0.22);
    ctx.beginPath();
    ctx.moveTo(fx, fy + s * 1.4);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    ctx.fillStyle = colors[i % colors.length];
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * s * 0.62, fy + Math.sin(a) * s * 0.62, s * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffdf5e';
    ctx.beginPath();
    ctx.arc(fx, fy, s * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, cx, groundY, w) {
  shadow(ctx, cx, groundY, w);
  const grad = ctx.createLinearGradient(0, groundY - w * 0.7, 0, groundY);
  grad.addColorStop(0, '#aab4c0');
  grad.addColorStop(1, '#6e7885');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.5, groundY);
  ctx.lineTo(cx - w * 0.34, groundY - w * 0.52);
  ctx.lineTo(cx - w * 0.02, groundY - w * 0.72);
  ctx.lineTo(cx + w * 0.36, groundY - w * 0.44);
  ctx.lineTo(cx + w * 0.5, groundY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,50,60,0.35)';
  ctx.lineWidth = Math.max(1.5, w * 0.03);
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.02, groundY - w * 0.72);
  ctx.lineTo(cx + w * 0.08, groundY - w * 0.3);
  ctx.lineTo(cx - w * 0.16, groundY - w * 0.12);
  ctx.stroke();
}

function drawBalloon(ctx, cx, groundY, w, time) {
  const bob = Math.sin(time * 0.8 + cx * 0.01) * w * 0.08;
  const cy = groundY - w * 2.5 + bob;
  const stripes = ['#e63b2e', '#ffd23e', '#2e9e4f', '#2764d8', '#ff7ab6'];
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.55, w * 0.68, 0, 0, Math.PI * 2);
  ctx.clip();
  stripes.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(cx - w * 0.55 + i * w * 0.22, cy - w * 0.7, w * 0.22, w * 1.4);
  });
  ctx.restore();
  ctx.strokeStyle = 'rgba(60,40,20,0.7)';
  ctx.lineWidth = Math.max(1.5, w * 0.025);
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.3, cy + w * 0.58);
  ctx.lineTo(cx - w * 0.13, cy + w * 0.95);
  ctx.moveTo(cx + w * 0.3, cy + w * 0.58);
  ctx.lineTo(cx + w * 0.13, cy + w * 0.95);
  ctx.stroke();
  ctx.fillStyle = '#8a5a28';
  roundRect(ctx, cx - w * 0.16, cy + w * 0.92, w * 0.32, w * 0.26, w * 0.04);
  ctx.fill();
}

function drawGrandstand(ctx, cx, groundY, w) {
  shadow(ctx, cx, groundY, w * 1.4);
  const top = groundY - w * 1.15;
  // Roof.
  ctx.fillStyle = '#e63b2e';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.85, top);
  ctx.lineTo(cx + w * 0.85, top);
  ctx.lineTo(cx + w * 0.68, top - w * 0.3);
  ctx.lineTo(cx - w * 0.68, top - w * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) {
    if (i % 2) ctx.fillRect(cx - w * 0.85 + i * w * 0.283, top - w * 0.02, w * 0.14, w * 0.04);
  }
  // Crowd tiers: rows of coloured dots.
  const crowd = ['#ffd23e', '#ff7ab6', '#4f8ff7', '#7ac74f', '#ffffff', '#f28c1e'];
  for (let row = 0; row < 4; row++) {
    const y = top + w * (0.16 + row * 0.2);
    ctx.fillStyle = shade('#d8dee8', -row * 14);
    ctx.fillRect(cx - w * 0.78, y, w * 1.56, w * 0.2);
    if (w > 70) {
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = crowd[(i * 3 + row * 7) % crowd.length];
        ctx.beginPath();
        ctx.arc(cx - w * 0.7 + i * w * 0.093, y + w * 0.09, w * 0.035, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.fillStyle = '#5a6572';
  ctx.fillRect(cx - w * 0.8, groundY - w * 0.1, w * 1.6, w * 0.1);
}

function drawTent(ctx, cx, groundY, w) {
  shadow(ctx, cx, groundY, w);
  const stripes = ['#ffffff', '#e63b2e'];
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = stripes[i % 2];
    ctx.beginPath();
    ctx.moveTo(cx, groundY - w * 1.15);
    ctx.lineTo(cx - w * 0.75 + i * w * 0.25, groundY - w * 0.42);
    ctx.lineTo(cx - w * 0.75 + (i + 1) * w * 0.25, groundY - w * 0.42);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#f3e5cf';
  ctx.fillRect(cx - w * 0.68, groundY - w * 0.42, w * 1.36, w * 0.42);
  ctx.fillStyle = '#7a4a21';
  ctx.fillRect(cx - w * 0.14, groundY - w * 0.34, w * 0.28, w * 0.34);
  drawFlag(ctx, cx, groundY - w * 1.12, w * 0.4, 0);
}

function drawFlag(ctx, cx, groundY, w, time) {
  ctx.strokeStyle = '#e8edf2';
  ctx.lineWidth = Math.max(2, w * 0.045);
  ctx.beginPath();
  ctx.moveTo(cx, groundY);
  ctx.lineTo(cx, groundY - w * 1.7);
  ctx.stroke();
  const wave = Math.sin(time * 5 + cx * 0.02) * w * 0.06;
  ctx.fillStyle = '#2e9e4f';
  ctx.beginPath();
  ctx.moveTo(cx, groundY - w * 1.7);
  ctx.quadraticCurveTo(cx + w * 0.34, groundY - w * 1.62 + wave, cx + w * 0.66, groundY - w * 1.5 + wave);
  ctx.quadraticCurveTo(cx + w * 0.34, groundY - w * 1.34, cx, groundY - w * 1.3);
  ctx.closePath();
  ctx.fill();
  if (w > 50) drawAcorn(ctx, cx + w * 0.26, groundY - w * 1.5 + wave * 0.5, w * 0.11);
}

// Start/finish gantry spanning the road: posts, chequered banner, lights.
function drawGantry(ctx, cx, groundY, w) {
  const half = w * 1.28;
  const top = groundY - w * 1.5;
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#3c4654';
    ctx.fillRect(cx + sx * half - w * 0.05, top, w * 0.1, groundY - top);
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(cx + sx * half - w * 0.05, groundY - w * 0.3, w * 0.1, w * 0.12);
  }
  ctx.fillStyle = '#1d5c30';
  roundRect(ctx, cx - half - w * 0.12, top - w * 0.42, half * 2 + w * 0.24, w * 0.46, w * 0.06);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = Math.max(2, w * 0.03);
  ctx.stroke();
  if (w > 90) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${w * 0.2}px "Trebuchet MS", Verdana, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ACORN GRAND PRIX', cx, top - w * 0.19);
    drawAcorn(ctx, cx - half + w * 0.12, top - w * 0.19, w * 0.16);
    drawAcorn(ctx, cx + half - w * 0.12, top - w * 0.19, w * 0.16);
  }
  // Chequered strip under the banner.
  const sq = w * 0.14;
  for (let i = 0; i * sq < half * 2; i++) {
    ctx.fillStyle = i % 2 ? '#16181d' : '#f5f5f0';
    ctx.fillRect(cx - half + i * sq, top + w * 0.04, sq, sq * 0.8);
  }
}
