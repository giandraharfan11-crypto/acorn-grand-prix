// karts.js — the nine racers of the Acorn Grand Prix: names, colours, driver
// helmets, the vector kart sprite drawn from behind, and rival AI steering.

export const RACERS = [
  { name: 'You',    body: '#e63b2e', trim: '#ffd23e', helmet: '#ffd23e', ears: 'fox',    skill: 1.0 },
  { name: 'Bramble', body: '#2e9e4f', trim: '#e8f7d4', helmet: '#7ac74f', ears: 'leaf',   skill: 0.955 },
  { name: 'Pippa',   body: '#ff7ab6', trim: '#ffffff', helmet: '#ffb3d1', ears: 'rabbit', skill: 0.945 },
  { name: 'Cobalt',  body: '#2764d8', trim: '#bfe0ff', helmet: '#4f8ff7', ears: 'cat',    skill: 0.962 },
  { name: 'Marmalade', body: '#f28c1e', trim: '#fff1d6', helmet: '#ffb347', ears: 'fox',  skill: 0.938 },
  { name: 'Violet',  body: '#7b3fd4', trim: '#e4d4ff', helmet: '#a678e8', ears: 'cat',    skill: 0.95 },
  { name: 'Biscuit', body: '#b5793a', trim: '#ffe9c9', helmet: '#d9a45b', ears: 'bear',   skill: 0.928 },
  { name: 'Minty',   body: '#19b8a6', trim: '#d8fff7', helmet: '#5fe0cf', ears: 'rabbit', skill: 0.942 },
  { name: 'Pepper',  body: '#3a3f4a', trim: '#ff5d5d', helmet: '#5a6172', ears: 'bear',   skill: 0.933 },
];

export function makeRacer(def, index, isPlayer) {
  return {
    def, index, isPlayer,
    name: def.name,
    z: 0,               // position along the lap, world units
    x: 0,               // lateral offset, road-half units (-1..1 on road)
    speed: 0,
    lap: 1,
    progress: 0,        // total race distance, for position ranking
    finished: false,
    finishTime: 0,
    item: null,
    shield: 0,          // seconds of leaf shield left
    boost: 0,           // seconds of boost left
    spin: 0,            // seconds of spin-out left
    driftCharge: 0,
    drifting: 0,        // -1/0/1 drift direction
    lean: 0,            // visual body roll
    steerVis: 0,
    lanePhase: index * 1.7,
    itemTimer: 4 + index * 1.3,
    wobble: 0,
  };
}

// Grid slots: two columns behind the start line, player in the middle.
export function gridSlot(index) {
  const order = [6, 0, 1, 2, 3, 4, 5, 7, 8]; // player (0) starts 7th of 9
  const slot = order[index];
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  return { back: 900 + row * 850, x: col === 0 ? -0.42 : 0.42, slot };
}

// Rival AI: pick a target speed from the bend ahead, wander between lanes,
// grab crates, use items, and rubber-band gently so comebacks stay possible.
export function updateRivalAI(r, dt, ctx) {
  const { track, playerProgress, time, maxSpeed } = ctx;
  const ahead = ctx.segmentAt(r.z + 2600);
  const bend = Math.abs(ahead.curve);
  let target = maxSpeed * r.def.skill * (1 - Math.min(0.38, bend * 0.068));
  const gap = r.progress - playerProgress;
  if (gap > 9000) target *= 0.94;        // leader eases off a touch
  if (gap < -9000) target *= 1.045;      // tail gets a helping paw
  if (r.boost > 0) target = maxSpeed * 1.32;
  if (r.spin > 0) target = maxSpeed * 0.12;
  const accel = r.speed < target ? 5200 : 9000;
  r.speed += Math.sign(target - r.speed) * Math.min(Math.abs(target - r.speed), accel * dt);

  // Racing line: lean to the inside of the bend, plus slow lane wander.
  const inside = -Math.sign(ahead.curve) * Math.min(0.55, bend * 0.11);
  const wander = Math.sin(time * 0.35 + r.lanePhase) * 0.38;
  const wantX = Math.max(-0.82, Math.min(0.82, inside + wander));
  const steerRate = 0.85 * dt * (0.4 + r.speed / maxSpeed);
  r.x += Math.max(-steerRate, Math.min(steerRate, wantX - r.x));
  r.lean = (wantX - r.x) * 0.6;
  r.steerVis = Math.max(-1, Math.min(1, (wantX - r.x) * 2));
  r.drifting = bend > 3.4 && r.speed > maxSpeed * 0.62 ? Math.sign(ahead.curve) : 0;
}

// Draw one kart from behind at screen (cx, cyGround), `w` pixels wide.
// opts: lean, drift angle, boost flames, shield ring, spin rotation, number.
export function drawKart(ctx, cx, cyGround, w, def, opts = {}) {
  const h = w * 0.72;
  const lean = opts.lean || 0;
  const drift = opts.drift || 0;
  ctx.save();
  ctx.translate(cx, cyGround);
  // Soft shadow first, unrotated.
  ctx.fillStyle = 'rgba(20,40,20,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.02, w * 0.52, h * 0.10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(lean * 0.06 + drift * 0.16 + (opts.spinAngle || 0));
  const u = w / 100; // unit: kart is 100 units wide

  // Boost flames behind the exhausts.
  if (opts.boost) {
    for (const sx of [-26, 26]) {
      const fl = (opts.flame || 1) * (0.8 + Math.random() * 0.45);
      const grad = ctx.createLinearGradient(0, -14 * u, 0, (26 * fl) * u);
      grad.addColorStop(0, '#fff6b0');
      grad.addColorStop(0.45, '#ffb02e');
      grad.addColorStop(1, 'rgba(255,80,30,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo((sx - 8) * u, -16 * u);
      ctx.lineTo((sx + 8) * u, -16 * u);
      ctx.lineTo(sx * u, 17 * fl * u);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Rear wheels with hubcaps.
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#1d1f24';
    roundRect(ctx, (sx * 50 - 13) * u, -34 * u, 26 * u, 34 * u, 8 * u);
    ctx.fill();
    ctx.fillStyle = '#454b57';
    roundRect(ctx, (sx * 50 - 8) * u, -27 * u, 16 * u, 20 * u, 5 * u);
    ctx.fill();
    ctx.fillStyle = def.trim;
    ctx.beginPath();
    ctx.arc(sx * 50 * u, -17 * u, 4.6 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spoiler on two struts.
  ctx.fillStyle = shade(def.body, -38);
  ctx.fillRect(-30 * u, -62 * u, 7 * u, 18 * u);
  ctx.fillRect(23 * u, -62 * u, 7 * u, 18 * u);
  ctx.fillStyle = def.body;
  roundRect(ctx, -52 * u, -74 * u, 104 * u, 13 * u, 6 * u);
  ctx.fill();
  ctx.fillStyle = def.trim;
  roundRect(ctx, -52 * u, -74 * u, 104 * u, 5 * u, 3 * u);
  ctx.fill();

  // Body shell.
  const bodyGrad = ctx.createLinearGradient(0, -58 * u, 0, -6 * u);
  bodyGrad.addColorStop(0, shade(def.body, 34));
  bodyGrad.addColorStop(0.55, def.body);
  bodyGrad.addColorStop(1, shade(def.body, -34));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-44 * u, -8 * u);
  ctx.quadraticCurveTo(-48 * u, -40 * u, -30 * u, -50 * u);
  ctx.lineTo(30 * u, -50 * u);
  ctx.quadraticCurveTo(48 * u, -40 * u, 44 * u, -8 * u);
  ctx.quadraticCurveTo(0, 2 * u, -44 * u, -8 * u);
  ctx.closePath();
  ctx.fill();
  // Racing stripe and number plate.
  ctx.fillStyle = def.trim;
  ctx.fillRect(-7 * u, -50 * u, 14 * u, 40 * u);
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, -15 * u, -40 * u, 30 * u, 24 * u, 5 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = Math.max(1, 1.6 * u);
  ctx.stroke();
  ctx.fillStyle = '#22262e';
  ctx.font = `900 ${19 * u}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(opts.number ?? 1), 0, -27 * u);

  // Exhaust pipes.
  for (const sx of [-26, 26]) {
    ctx.fillStyle = '#8d97a5';
    roundRect(ctx, (sx - 6) * u, -20 * u, 12 * u, 9 * u, 3 * u);
    ctx.fill();
    ctx.fillStyle = '#2c3038';
    ctx.beginPath();
    ctx.ellipse(sx * u, -12 * u, 4.4 * u, 2.6 * u, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Seat back and driver torso.
  ctx.fillStyle = shade(def.body, -52);
  roundRect(ctx, -19 * u, -66 * u, 38 * u, 24 * u, 8 * u);
  ctx.fill();
  ctx.fillStyle = def.body;
  roundRect(ctx, -15 * u, -78 * u, 30 * u, 26 * u, 10 * u);
  ctx.fill();
  ctx.fillStyle = def.trim;
  ctx.fillRect(-15 * u, -64 * u, 30 * u, 5 * u);

  // Arms to the wheel.
  ctx.strokeStyle = shade(def.body, -12);
  ctx.lineWidth = 8 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-13 * u, -70 * u);
  ctx.lineTo(-24 * u, -56 * u);
  ctx.moveTo(13 * u, -70 * u);
  ctx.lineTo(24 * u, -56 * u);
  ctx.stroke();

  drawHelmet(ctx, u, def);

  // Leaf shield: orbiting leaves in a translucent ring.
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(120,230,140,0.75)';
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.ellipse(0, -46 * u, 58 * u, 50 * u, 0, 0, Math.PI * 2);
    ctx.stroke();
    const t = opts.time || 0;
    for (let i = 0; i < 5; i++) {
      const a = t * 3.2 + (i / 5) * Math.PI * 2;
      drawLeaf(ctx, Math.cos(a) * 58 * u, -46 * u + Math.sin(a) * 50 * u, 11 * u, a + 0.7);
    }
  }
  ctx.restore();
}

function drawHelmet(ctx, u, def) {
  const cy = -92 * u;
  // Ears first, behind the shell.
  ctx.fillStyle = def.helmet;
  if (def.ears === 'rabbit') {
    for (const sx of [-1, 1]) {
      ctx.save();
      ctx.translate(sx * 9 * u, cy - 14 * u);
      ctx.rotate(sx * 0.16);
      ctx.beginPath();
      ctx.ellipse(0, -15 * u, 6 * u, 19 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffc7dd';
      ctx.beginPath();
      ctx.ellipse(0, -15 * u, 3 * u, 13 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = def.helmet;
    }
  } else if (def.ears === 'fox' || def.ears === 'cat') {
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sx * 5 * u, cy - 12 * u);
      ctx.lineTo(sx * 17 * u, cy - 30 * u);
      ctx.lineTo(sx * 19 * u, cy - 6 * u);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(sx * 10 * u, cy - 12 * u);
      ctx.lineTo(sx * 16 * u, cy - 24 * u);
      ctx.lineTo(sx * 17 * u, cy - 9 * u);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = def.helmet;
    }
  } else if (def.ears === 'bear') {
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(sx * 15 * u, cy - 13 * u, 8 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.arc(sx * 15 * u, cy - 13 * u, 4 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.helmet;
    }
  } else if (def.ears === 'leaf') {
    drawLeaf(ctx, 0, cy - 24 * u, 16 * u, -0.5);
    drawLeaf(ctx, 8 * u, cy - 20 * u, 12 * u, 0.5);
  }
  // Shell with a glossy highlight and a back stripe.
  const grad = ctx.createRadialGradient(-8 * u, cy - 10 * u, 4 * u, 0, cy, 24 * u);
  grad.addColorStop(0, shade(def.helmet, 46));
  grad.addColorStop(1, shade(def.helmet, -26));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, cy, 21 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = def.body;
  ctx.fillRect(-4.5 * u, cy - 21 * u, 9 * u, 40 * u);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-9 * u, cy - 11 * u, 6 * u, 4 * u, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

export function drawLeaf(ctx, x, y, s, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = '#3fae4a';
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.quadraticCurveTo(s * 0.9, -s * 0.2, 0, s);
  ctx.quadraticCurveTo(-s * 0.9, -s * 0.2, 0, -s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,80,30,0.6)';
  ctx.lineWidth = Math.max(1, s * 0.09);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.85);
  ctx.lineTo(0, s * 0.85);
  ctx.stroke();
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

// Lighten (positive) or darken (negative) a #rrggbb colour by an amount.
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amt);
  const g = clamp(((n >> 8) & 0xff) + amt);
  const b = clamp((n & 0xff) + amt);
  return `rgb(${r},${g},${b})`;
}
