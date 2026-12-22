// main.js — Acorn Grand Prix game loop: pseudo-3D road projection, player
// physics (steer, drift, boost, off-road, collisions), items in flight,
// countdown / race / pause / finish states, keyboard + mouse input,
// deterministic ?shot= scenes for screenshots and a ?selftest=1 simulation.

import { buildTrack, findSegment, wrapZ, SEG_LEN, ROAD_HALF, TOTAL_LAPS } from './track.js';
import { RACERS, makeRacer, gridSlot, updateRivalAI, drawKart } from './karts.js';
import { ITEMS, rollItem, drawItemCrate, drawItemIcon, drawAcorn, drawSoapBubbles, makeProjectile, makeSlick } from './items.js';
import { drawBackground, drawScenery } from './scenery.js';
import { drawHUD, drawCountdown, drawTitle, drawPause, drawFinish, ordinal } from './hud.js';
import { RaceAudio } from './audio.js';

const W = 1280, H = 720;
const CAMERA_HEIGHT = 1150;
const CAMERA_DEPTH = 0.84;
const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
const DRAW_DISTANCE = 150;
const MAX_SPEED = 10200;
const ACCEL = 7600, BRAKING = -11500, DECEL = -1700;
const OFFROAD_DECEL = -9500, OFFROAD_LIMIT = 4300;
const CENTRIFUGAL = 0.30;
const FOG_DENSITY = 4.6;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const selftestMode = params.get('selftest') === '1';

const track = buildTrack();
const audio = new RaceAudio();

const g = {
  track, audio, totalLaps: TOTAL_LAPS, maxSpeed: MAX_SPEED,
  state: 'title', time: 0, raceTime: 0,
  racers: [], player: null, playerPlace: 7,
  countdown: 0, revving: false,
  roulette: 0, banner: '', bannerUntil: 0, bannerDur: 1, bannerColor: '#ffd23e',
  projectiles: [], slicks: [], particles: [],
  takenCrates: new Set(), padCooldown: 0,
  lapStart: 0, bestLap: 0, lastLapShown: 1,
  skyOffset: 0, hillOffset: 0, treeOffset: 0,
  hover: null, finalOrder: [], shake: 0,
};

const keys = new Set();
const mouse = { down: false, x: W / 2, y: H / 2, seen: false };

function resetRace() {
  g.racers = RACERS.map((def, i) => makeRacer(def, i, i === 0));
  g.player = g.racers[0];
  for (const r of g.racers) {
    const slot = gridSlot(r.index);
    r.progress = -slot.back;
    r.x = slot.x;
    r.z = wrapZ(track, r.progress);
    r.speed = 0;
  }
  g.raceTime = 0;
  g.roulette = 0;
  g.projectiles = [];
  g.slicks = [];
  g.particles = [];
  g.takenCrates = new Set();
  g.lapStart = 0;
  g.bestLap = 0;
  g.lastLapShown = 1;
  g.banner = '';
  g.finalOrder = [];
  updatePlaces();
}

function updatePlaces() {
  const order = [...g.racers].sort((a, b) => b.progress - a.progress);
  order.forEach((r, i) => { r.place = i + 1; });
  g.playerPlace = g.player.place;
  return order;
}

function showBanner(text, dur = 2.2, color = '#ffd23e') {
  g.banner = text;
  g.bannerDur = dur;
  g.bannerUntil = g.time + dur;
  g.bannerColor = color;
}

function segmentAt(z) { return findSegment(track, wrapZ(track, z)); }

// ---------------------------------------------------------------- physics
function updatePlayer(dt, autopilot = false) {
  const p = g.player;
  const seg = segmentAt(p.progress + PLAYER_Z);
  const speedRatio = p.speed / MAX_SPEED;

  let steer = 0, gas = false, brake = false, driftKey = false;
  if (autopilot) {
    const ahead = segmentAt(p.progress + 3000);
    const wantX = -Math.sign(ahead.curve) * Math.min(0.6, Math.abs(ahead.curve) * 0.13);
    steer = Math.max(-1, Math.min(1, (wantX - p.x) * 2.4 + ahead.curve * speedRatio * 0.16));
    gas = true;
    brake = Math.abs(ahead.curve) > 4.4 && speedRatio > 0.86;
    driftKey = Math.abs(ahead.curve) > 3.6 && speedRatio > 0.7;
    if (p.item && Math.random() < dt * 0.5) useItem(p);
  } else {
    if (keys.has('ArrowLeft') || keys.has('KeyA')) steer -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) steer += 1;
    gas = keys.has('ArrowUp') || keys.has('KeyW');
    brake = keys.has('ArrowDown') || keys.has('KeyS');
    driftKey = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (mouse.down) {
      gas = true;
      const rel = (mouse.x - W / 2) / (W / 2);
      if (Math.abs(rel) > 0.07) steer = Math.max(-1, Math.min(1, rel * 1.7));
    }
  }

  // Drift: hold Shift while steering at speed, release for a mini-boost.
  if (driftKey && steer !== 0 && p.speed > MAX_SPEED * 0.52 && p.spin <= 0) {
    if (p.drifting === 0) p.driftCharge = 0;
    p.drifting = Math.sign(steer);
    p.driftCharge = Math.min(1.25, p.driftCharge + dt / 1.05);
    spawnSmoke(p.drifting);
  } else if (p.drifting !== 0) {
    if (p.driftCharge >= 0.5) {
      p.boost = Math.max(p.boost, 0.55 + p.driftCharge * 0.75);
      audio.sfx('driftBoost');
      showBanner('DRIFT BOOST!', 1.1, '#ff9d2e');
    }
    p.drifting = 0;
    p.driftCharge = 0;
  }

  const dx = dt * 2.15 * Math.min(1.25, Math.max(0.25, speedRatio));
  const steerPower = p.drifting !== 0 ? 1.45 : 1;
  if (p.spin <= 0) p.x += dx * steer * steerPower;
  p.x -= dx * speedRatio * seg.curve * CENTRIFUGAL * (p.drifting !== 0 ? 0.45 : 1);
  p.steerVis += (steer - p.steerVis) * Math.min(1, dt * 10);
  p.lean += ((p.drifting !== 0 ? p.drifting * 0.9 : steer * 0.55) - p.lean) * Math.min(1, dt * 8);

  // Longitudinal speed.
  const topSpeed = p.boost > 0 ? MAX_SPEED * 1.38 : MAX_SPEED;
  if (p.spin > 0) {
    p.speed += (MAX_SPEED * 0.14 - p.speed) * Math.min(1, dt * 3.2);
  } else if (gas) {
    p.speed += ACCEL * dt * (p.boost > 0 ? 1.5 : 1);
  } else if (brake) {
    p.speed += BRAKING * dt;
  } else {
    p.speed += DECEL * dt;
  }
  if (p.drifting !== 0) p.speed -= 900 * dt;

  // Off-road grass slows you, unless you are on the dirt shortcut chord.
  const onShortcut = seg.shortcutSide !== 0 && Math.sign(p.x) === seg.shortcutSide && Math.abs(p.x) > 0.9;
  if (Math.abs(p.x) > 1 && !onShortcut && p.speed > OFFROAD_LIMIT) {
    p.speed += OFFROAD_DECEL * dt;
    g.shake = Math.min(1, g.shake + dt * 6);
    if (Math.random() < dt * 22) spawnSmoke(0, '#8a6b42');
  }
  p.x = Math.max(-2.35, Math.min(2.35, p.x));
  p.speed = Math.max(-2600, Math.min(topSpeed, p.speed));
  if (p.boost > 0 && p.speed < MAX_SPEED * 1.1) p.speed += 5200 * dt;

  advanceRacer(p, dt);
  checkPickups(p, seg);
}

function advanceRacer(r, dt) {
  const before = r.progress;
  r.progress += r.speed * dt;
  r.z = wrapZ(track, r.progress);
  r.lap = Math.max(1, Math.min(TOTAL_LAPS, Math.floor(r.progress / track.trackLength) + 1));
  r.shield = Math.max(0, r.shield - dt);
  r.boost = Math.max(0, r.boost - dt);
  r.spin = Math.max(0, r.spin - dt);
  if (!r.finished && r.progress >= TOTAL_LAPS * track.trackLength) {
    r.finished = true;
    r.finishTime = g.raceTime;
    if (r.isPlayer) finishRace();
    else if (g.state === 'race') showBanner(`${r.name} finished!`, 1.8, '#ffffff');
  }
  return before;
}

function checkPickups(p, seg) {
  // Item crates on this segment.
  if (seg.crates && !p.item && g.roulette <= 0) {
    seg.crates.forEach((cx, i) => {
      const key = `${p.lap}:${seg.index}:${i}`;
      if (!g.takenCrates.has(key) && Math.abs(p.x - cx) < 0.36) {
        g.takenCrates.add(key);
        g.roulette = 0.85;
        audio.sfx('pickup');
      }
    });
  }
  // Boost pads.
  if (seg.boostPad && Math.abs(p.x) < 0.88 && g.padCooldown <= 0 && p.speed > 2000) {
    p.boost = Math.max(p.boost, 0.9);
    g.padCooldown = 1.4;
    audio.sfx('pad');
    showBanner('BOOST PAD!', 0.9, '#6ee7ff');
  }
}

function updateRivals(dt) {
  for (const r of g.racers) {
    if (r.isPlayer) continue;
    updateRivalAI(r, dt, {
      track, playerProgress: g.player.progress, time: g.time,
      maxSpeed: MAX_SPEED, segmentAt,
    });
    advanceRacer(r, dt);
    // Rivals collect crates they drive through.
    const seg = segmentAt(r.progress);
    if (seg.crates && !r.item && Math.random() < dt * 2.2) {
      for (const cx of seg.crates) {
        if (Math.abs(r.x - cx) < 0.4) {
          r.item = rollItem(r.place || 5, g.racers.length);
          r.itemTimer = 2.5 + Math.random() * 4;
          break;
        }
      }
    }
    if (seg.boostPad && Math.abs(r.x) < 0.85 && r.speed > 2000) r.boost = Math.max(r.boost, 0.8);
    if (r.item) {
      r.itemTimer -= dt;
      if (r.itemTimer <= 0) useItem(r);
    }
  }
  // Gentle rival separation so they do not stack into one kart.
  for (let i = 1; i < g.racers.length; i++) {
    for (let j = i + 1; j < g.racers.length; j++) {
      const a = g.racers[i], b = g.racers[j];
      if (Math.abs(a.progress - b.progress) < 620 && Math.abs(a.x - b.x) < 0.5) {
        const push = (a.x <= b.x ? -1 : 1) * dt * 0.55;
        a.x = Math.max(-0.9, Math.min(0.9, a.x + push));
        b.x = Math.max(-0.9, Math.min(0.9, b.x - push));
      }
    }
  }
}

function collideWithRivals() {
  const p = g.player;
  for (const r of g.racers) {
    if (r.isPlayer) continue;
    const dz = r.progress - p.progress;
    if (Math.abs(dz) < 680 && Math.abs(r.x - p.x) < 0.52) {
      if (dz > 0 && p.speed > r.speed) {
        p.speed = r.speed * 0.94;
        audio.sfx('bump');
        g.shake = Math.min(1, g.shake + 0.5);
      }
      const push = (p.x <= r.x ? -1 : 1) * 0.012;
      p.x += push;
      r.x -= push * 0.6;
      if (r.spin <= 0 && p.boost > 0) { r.speed *= 0.82; }
    }
  }
}

// ------------------------------------------------------------------- items
export function useItem(r) {
  if (!r.item || r.spin > 0) return;
  const item = r.item;
  r.item = null;
  if (item.id === 'acorn') {
    g.projectiles.push(makeProjectile(r, r.progress + 900, r.x));
    if (r.isPlayer) { audio.sfx('fire'); showBanner('ACORN SHOT!', 1.2, '#ffd23e'); }
  } else if (item.id === 'soap') {
    g.slicks.push(makeSlick(r, r.progress - 950, r.x));
    if (r.isPlayer) { audio.sfx('drop'); showBanner('SOAP SLICK DROPPED!', 1.2, '#aee6ff'); }
  } else if (item.id === 'carrot') {
    r.boost = Math.max(r.boost, 2.3);
    if (r.isPlayer) { audio.sfx('boost'); showBanner('CARROT ROCKET!', 1.3, '#ff9d2e'); }
  } else if (item.id === 'leaf') {
    r.shield = 9;
    if (r.isPlayer) { audio.sfx('shield'); showBanner('LEAF SHIELD!', 1.2, '#8df0a0'); }
  } else if (item.id === 'golden') {
    r.boost = Math.max(r.boost, 2.0);
    r.shield = 7;
    if (r.isPlayer) { audio.sfx('boost'); showBanner('GOLDEN ACORN!', 1.4, '#ffe27a'); }
  }
}

function hitRacer(r, byName) {
  if (r.spin > 0) return;
  if (r.shield > 0) {
    r.shield = 0;
    if (r.isPlayer) { audio.sfx('shield'); showBanner('SHIELD BLOCKED IT!', 1.4, '#8df0a0'); }
    return;
  }
  r.spin = 1.15;
  r.speed *= 0.22;
  r.drifting = 0;
  r.driftCharge = 0;
  if (r.isPlayer) {
    audio.sfx('hit');
    audio.sfx('spin');
    showBanner(`SPUN OUT BY ${byName.toUpperCase()}!`, 1.8, '#ff8c7a');
    g.shake = 1;
  } else if (byName === 'You') {
    audio.sfx('hit');
    showBanner(`YOU SPUN ${r.name.toUpperCase()}!`, 1.6, '#ffd23e');
  }
}

function updateItems(dt) {
  for (const pr of g.projectiles) {
    pr.life -= dt;
    // Slight homing toward the nearest racer ahead.
    let target = null, best = 11000;
    for (const r of g.racers) {
      if (r === pr.owner) continue;
      const gap = r.progress - pr.z;
      if (gap > -300 && gap < best) { best = gap; target = r; }
    }
    if (target) pr.x += Math.max(-dt * 1.5, Math.min(dt * 1.5, target.x - pr.x));
    pr.z += pr.speed * dt;
    pr.spin += dt * 9;
    for (const r of g.racers) {
      if (r === pr.owner) continue;
      if (Math.abs(r.progress - pr.z) < 560 && Math.abs(r.x - pr.x) < 0.52) {
        hitRacer(r, pr.owner.name);
        pr.life = 0;
        break;
      }
    }
  }
  g.projectiles = g.projectiles.filter((pr) => pr.life > 0);
  for (const sl of g.slicks) {
    sl.life -= dt;
    for (const r of g.racers) {
      if (r === sl.owner) continue;
      if (Math.abs(r.progress - sl.z) < 520 && Math.abs(r.x - sl.x) < 0.5 && r.speed > 1500) {
        hitRacer(r, sl.owner.name);
        sl.life = 0;
        break;
      }
    }
  }
  g.slicks = g.slicks.filter((sl) => sl.life > 0);
}

function spawnSmoke(dir, color = 'rgba(240,240,240,0.75)') {
  g.particles.push({
    x: W / 2 + dir * 118 + (Math.random() - 0.5) * 60,
    y: H - 34,
    vx: -dir * (60 + Math.random() * 90),
    vy: -30 - Math.random() * 55,
    life: 0.55 + Math.random() * 0.4,
    size: 13 + Math.random() * 20,
    color,
  });
  if (g.particles.length > 220) g.particles.splice(0, g.particles.length - 220);
}

function updateParticles(dt) {
  for (const pt of g.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.size += dt * 46;
  }
  g.particles = g.particles.filter((pt) => pt.life > 0);
}

// ------------------------------------------------------------- race flow
function startCountdown() {
  resetRace();
  g.state = 'countdown';
  g.countdown = 3.6;
  g.lastCount = 4;
}

function finishRace() {
  const p = g.player;
  // Estimate remaining rivals' times so the podium and results are complete.
  for (const r of g.racers) {
    if (!r.finished) {
      const remain = TOTAL_LAPS * track.trackLength - r.progress;
      r.finishTime = g.raceTime + remain / Math.max(4200, r.speed * 0.92);
      r.estimated = true;
    }
  }
  g.finalOrder = [...g.racers].sort((a, b) => a.finishTime - b.finishTime);
  g.playerPlace = g.finalOrder.indexOf(p) + 1;
  g.state = 'finish';
  audio.sfx('fanfare');
  audio.setEngine(0, false);
}

function updateRace(dt, autopilot = false) {
  g.raceTime += dt;
  g.padCooldown = Math.max(0, g.padCooldown - dt);
  if (g.roulette > 0) {
    g.roulette -= dt;
    if (Math.random() < dt * 16) audio.sfx('roulette');
    if (g.roulette <= 0) {
      g.player.item = rollItem(g.playerPlace, g.racers.length);
      audio.sfx('itemReady');
      showBanner(`GOT ${g.player.item.name.toUpperCase()}!`, 1.5, '#ffffff');
    }
  }
  const lapBefore = g.player.lap;
  updatePlayer(dt, autopilot);
  updateRivals(dt);
  collideWithRivals();
  updateItems(dt);
  updatePlaces();

  // Lap bookkeeping and banners.
  const p = g.player;
  if (p.progress >= 0 && g.lapStart === 0 && g.raceTime > 1) g.lapStart = g.raceTime;
  if (p.lap !== lapBefore && g.state === 'race') {
    const lapTime = g.raceTime - g.lapStart;
    if (lapTime > 5 && (!g.bestLap || lapTime < g.bestLap)) g.bestLap = lapTime;
    g.lapStart = g.raceTime;
    if (p.lap === TOTAL_LAPS) { showBanner('FINAL LAP!', 2.4, '#ffd23e'); audio.sfx('finalLap'); }
    else { showBanner(`LAP ${p.lap} — ${ordinal(g.playerPlace)}`, 2.0, '#ffffff'); audio.sfx('lap'); }
  }
  const seg = segmentAt(p.progress + PLAYER_Z);
  const speedRatio = p.speed / MAX_SPEED;
  g.skyOffset += seg.curve * speedRatio * dt * 14;
  g.hillOffset += seg.curve * speedRatio * dt * 30;
  g.treeOffset += seg.curve * speedRatio * dt * 58;
  audio.setEngine(Math.abs(speedRatio), g.state === 'race');
  audio.updateMusic(g.state === 'race');
}

function update(dt) {
  g.time += dt;
  g.shake = Math.max(0, g.shake - dt * 2.6);
  updateParticles(dt);
  if (g.state === 'countdown') {
    g.countdown -= dt;
    const shown = Math.ceil(g.countdown - 0.6);
    if (shown !== g.lastCount && shown >= 1 && shown <= 3) {
      g.lastCount = shown;
      audio.sfx('count');
    }
    g.revving = keys.has('ArrowUp') || keys.has('KeyW') || mouse.down;
    if (g.countdown <= 0.6) {
      g.state = 'race';
      g.raceTime = 0;
      audio.sfx('go');
      if (g.revving) {
        g.player.boost = 1.15;
        showBanner('ROCKET START!', 1.6, '#7be382');
      } else {
        showBanner('GO!', 1.1, '#7be382');
      }
    }
  } else if (g.state === 'race') {
    updateRace(dt);
  }
}

// -------------------------------------------------------------- rendering
function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + (p.screen.scale * p.camera.x * W) / 2);
  p.screen.y = Math.round(H / 2 - (p.screen.scale * p.camera.y * H) / 2);
  p.screen.w = Math.round((p.screen.scale * ROAD_HALF * W) / 2);
}

function polygon(x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

const COLORS = {
  grass: ['#57a84b', '#4c9a41'],
  rumble: ['#e63b2e', '#f5f5f0'],
  road: ['#5b6068', '#565b63'],
  lane: '#f5f5f0',
  dirt: '#a97c4c',
  fog: '#cfe8dd',
};

function renderSegment(seg) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const band = seg.colorBand;
  // Grass base across the whole width.
  ctx.fillStyle = COLORS.grass[band];
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  // Dirt shortcut chord on one side.
  if (seg.shortcutSide !== 0) {
    const s = seg.shortcutSide;
    polygon(
      p1.x + s * p1.w * 1.02, p1.y, p1.x + s * p1.w * 1.85, p1.y,
      p2.x + s * p2.w * 1.85, p2.y, p2.x + s * p2.w * 1.02, p2.y,
      band ? '#b8895a' : '#a97c4c',
    );
  }
  const r1 = p1.w / 7, r2 = p2.w / 7;
  polygon(p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, COLORS.rumble[band]);
  polygon(p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, COLORS.rumble[band]);
  polygon(p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, COLORS.road[band]);

  if (seg.index <= 1) {
    // Chequered start/finish line across the road.
    const cells = 10;
    for (let i = 0; i < cells; i++) {
      const t1 = -1 + (i / cells) * 2, t2 = -1 + ((i + 1) / cells) * 2;
      polygon(
        p1.x + t1 * p1.w, p1.y, p1.x + t2 * p1.w, p1.y,
        p2.x + t2 * p2.w, p2.y, p2.x + t1 * p2.w, p2.y,
        (i + seg.index) % 2 ? '#16181d' : '#f5f5f0',
      );
    }
  } else if (band === 0) {
    // Lane dashes.
    const l1 = p1.w / 34, l2 = p2.w / 34;
    for (const laneX of [-0.36, 0.36]) {
      polygon(
        p1.x + laneX * p1.w - l1, p1.y, p1.x + laneX * p1.w + l1, p1.y,
        p2.x + laneX * p2.w + l2, p2.y, p2.x + laneX * p2.w - l2, p2.y,
        COLORS.lane,
      );
    }
  }

  if (seg.boostPad) {
    // Glowing blue chevron boost pad.
    const pulse = 0.75 + Math.sin(g.time * 7 + seg.index) * 0.25;
    ctx.fillStyle = `rgba(64,196,255,${0.55 * pulse})`;
    polygon(p1.x - p1.w * 0.82, p1.y, p1.x + p1.w * 0.82, p1.y,
      p2.x + p2.w * 0.82, p2.y, p2.x - p2.w * 0.82, p2.y, ctx.fillStyle);
    ctx.strokeStyle = `rgba(190,240,255,${pulse})`;
    ctx.lineWidth = Math.max(1, p1.w / 60);
    ctx.beginPath();
    ctx.moveTo(p1.x - p1.w * 0.5, p1.y);
    ctx.lineTo(p1.x, (p1.y + p2.y) / 2);
    ctx.lineTo(p1.x + p1.w * 0.5, p1.y);
    ctx.stroke();
  }

  if (seg.fog > 0.02) {
    ctx.globalAlpha = Math.min(0.92, seg.fog);
    ctx.fillStyle = COLORS.fog;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    ctx.globalAlpha = 1;
  }
}

const SPRITE_WIDTH = {
  pine: 0.5, oak: 0.62, lamp: 0.2, sign: 0.8, chevron: 0.44,
  flowers: 0.4, rock: 0.55, balloon: 0.7, stand: 1.15, tent: 0.95, flag: 0.28, gantry: 0.78,
};

function renderWorld() {
  drawBackground(ctx, W, H, g);
  const p = g.player;
  const position = wrapZ(track, p.progress - PLAYER_Z); // camera sits behind the kart
  const baseSegment = findSegment(track, position);
  const basePercent = (position % SEG_LEN) / SEG_LEN;
  const playerSegment = findSegment(track, wrapZ(track, p.progress));
  const playerPercent = (wrapZ(track, p.progress) % SEG_LEN) / SEG_LEN;
  const playerY = playerSegment.p1.world.y
    + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;

  let maxy = H;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const drawn = [];
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = track.segments[(baseSegment.index + n) % track.segments.length];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.exp(-FOG_DENSITY * Math.pow(n / DRAW_DISTANCE, 2) * 3.2) ** -1 - 1;
    seg.fog = 1 - Math.exp(-Math.pow(n / DRAW_DISTANCE, 2) * 4.4);
    seg.clip = maxy;
    project(seg.p1, p.x * ROAD_HALF - x, playerY + CAMERA_HEIGHT, position - (seg.looped ? track.trackLength : 0));
    project(seg.p2, p.x * ROAD_HALF - x - dx, playerY + CAMERA_HEIGHT, position - (seg.looped ? track.trackLength : 0));
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) {
      seg.hidden = true;
      continue;
    }
    seg.hidden = false;
    renderSegment(seg);
    drawn.push(seg);
    maxy = seg.p1.screen.y;
  }

  // Sprites, crates, hazards and rival karts, far to near.
  const racersBySeg = new Map();
  for (const r of g.racers) {
    if (r.isPlayer) continue;
    const idx = segmentAt(r.progress).index;
    if (!racersBySeg.has(idx)) racersBySeg.set(idx, []);
    racersBySeg.get(idx).push(r);
  }
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    const scale = seg.p1.screen.scale;
    const unit = (scale * W) / 2 * ROAD_HALF; // pixels per road-half unit
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, seg.clip);
    ctx.clip();
    for (const spr of seg.sprites) {
      const destX = seg.p1.screen.x + scale * spr.offset * ROAD_HALF * W / 2;
      const w = unit * (SPRITE_WIDTH[spr.kind] || 0.8) * (spr.scale || 1);
      drawScenery(ctx, spr.kind, destX, seg.p1.screen.y, w,
        { text: spr.text, dir: spr.dir, time: g.time });
    }
    if (seg.crates) {
      seg.crates.forEach((cx, i) => {
        const taken = g.takenCrates.has(`${g.player.lap}:${seg.index}:${i}`);
        const destX = seg.p1.screen.x + scale * cx * ROAD_HALF * W / 2;
        drawItemCrate(ctx, destX, seg.p1.screen.y - unit * 0.24, unit * 0.19, g.time, taken);
      });
    }
    for (const sl of g.slicks) {
      if (segmentAt(sl.z).index === seg.index) {
        const destX = seg.p1.screen.x + scale * sl.x * ROAD_HALF * W / 2;
        drawSoapBubbles(ctx, destX, seg.p1.screen.y - unit * 0.08, unit * 0.34, g.time);
      }
    }
    for (const pr of g.projectiles) {
      if (segmentAt(pr.z).index === seg.index) {
        const destX = seg.p1.screen.x + scale * pr.x * ROAD_HALF * W / 2;
        ctx.save();
        ctx.translate(destX, seg.p1.screen.y - unit * 0.26);
        ctx.rotate(Math.sin(pr.spin) * 0.7);
        drawAcorn(ctx, 0, 0, unit * 0.1);
        ctx.restore();
      }
    }
    const here = racersBySeg.get(seg.index) || [];
    here.sort((a, b) => a.progress - b.progress);
    for (const r of here) {
      if (r.progress < g.player.progress - 500) continue; // behind us: no foreground giants
      const destX = seg.p1.screen.x + scale * r.x * ROAD_HALF * W / 2;
      const kartW = unit * 0.34;
      if (kartW < 6) continue;
      drawKart(ctx, destX, seg.p1.screen.y, kartW, r.def, {
        number: r.index + 1,
        lean: r.lean,
        drift: r.drifting,
        boost: r.boost > 0,
        shield: r.shield > 0,
        spinAngle: r.spin > 0 ? (1.15 - r.spin) * Math.PI * 2 : 0,
        time: g.time,
      });
      if (kartW > 64) {
        ctx.font = `900 ${Math.max(13, kartW * 0.13)}px "Trebuchet MS", Verdana, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(10,30,16,0.8)';
        const label = `${r.place || ''} ${r.name}`;
        ctx.strokeText(label, destX, seg.p1.screen.y - kartW * 1.02);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, destX, seg.p1.screen.y - kartW * 1.02);
      }
    }
    ctx.restore();
  }

  // Particles (drift smoke) then the player's own kart, big in frame.
  for (const pt of g.particles) {
    ctx.globalAlpha = Math.min(0.8, pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (g.state !== 'finish') {
    const bounce = Math.abs(p.speed) > 300
      ? Math.sin(g.time * 26) * Math.min(3, Math.abs(p.speed) / MAX_SPEED * 3) : 0;
    const shakeX = g.shake > 0 ? (Math.random() - 0.5) * g.shake * 12 : 0;
    const shakeY = g.shake > 0 ? (Math.random() - 0.5) * g.shake * 8 : 0;
    drawKart(ctx, W / 2 + p.steerVis * 16 + shakeX, H - 48 + bounce + shakeY, 302, p.def, {
      number: 1,
      lean: p.lean,
      drift: p.drifting,
      boost: p.boost > 0,
      shield: p.shield > 0,
      spinAngle: p.spin > 0 ? (1.15 - p.spin) * Math.PI * 2 : 0,
      time: g.time,
    });
    if (p.boost > 0) drawSpeedLines();
  }
}

function drawSpeedLines() {
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    const y = ((i * 173 + g.time * 900) % H);
    const x = side > 0 ? W - 30 - (i % 4) * 46 : 30 + (i % 4) * 46;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - side * 8, y + 74);
    ctx.stroke();
  }
}

function render() {
  ctx.clearRect(0, 0, W, H);
  renderWorld();
  if (g.state === 'title') {
    drawTitle(ctx, W, H, g);
  } else if (g.state === 'countdown') {
    drawHUD(ctx, W, H, g);
    drawCountdown(ctx, W, H, g.countdown - 0.6);
  } else if (g.state === 'race') {
    drawHUD(ctx, W, H, g);
  } else if (g.state === 'pause') {
    drawHUD(ctx, W, H, g);
    drawPause(ctx, W, H, g);
  } else if (g.state === 'finish') {
    drawFinish(ctx, W, H, g);
  }
}

// ------------------------------------------------------------------ input
const BUTTONS = {
  title: [
    ['start', W / 2 - 170, 248, 340, 72],
    ['sound', W / 2 - 170, 336, 340, 56],
  ],
  pause: [
    ['resume', W / 2 - 160, 310, 320, 64],
    ['restart', W / 2 - 160, 390, 320, 64],
    ['sound', W / 2 - 160, 470, 320, 64],
  ],
  finish: [
    ['again', W / 2 - 300, 586, 280, 64],
    ['menu', W / 2 + 20, 586, 280, 64],
  ],
};

function buttonAt(x, y) {
  for (const [name, bx, by, bw, bh] of BUTTONS[g.state] || []) {
    if (x >= bx && x <= bx + bw && y >= by && y <= by + bh) return name;
  }
  return null;
}

function pressButton(name) {
  audio.ensure();
  audio.sfx('click');
  if (name === 'start' || name === 'again' || name === 'restart') startCountdown();
  else if (name === 'resume') g.state = 'race';
  else if (name === 'menu') { resetRace(); g.state = 'title'; }
  else if (name === 'sound') audio.setMuted(!audio.muted);
}

function canvasPoint(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) / rect.width * W,
    y: (ev.clientY - rect.top) / rect.height * H,
  };
}

canvas.addEventListener('pointermove', (ev) => {
  const pt = canvasPoint(ev);
  mouse.x = pt.x; mouse.y = pt.y; mouse.seen = true;
  g.hover = buttonAt(pt.x, pt.y);
});
canvas.addEventListener('pointerdown', (ev) => {
  const pt = canvasPoint(ev);
  mouse.x = pt.x; mouse.y = pt.y;
  audio.ensure();
  const btn = buttonAt(pt.x, pt.y);
  if (btn) { pressButton(btn); return; }
  mouse.down = true;
});
window.addEventListener('pointerup', () => { mouse.down = false; });

window.addEventListener('keydown', (ev) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(ev.code)) ev.preventDefault();
  if (ev.repeat) return;
  keys.add(ev.code);
  audio.ensure();
  if (ev.code === 'Space' && g.state === 'race') useItem(g.player);
  if (ev.code === 'Enter' && g.state === 'title') startCountdown();
  if (ev.code === 'Enter' && g.state === 'finish') startCountdown();
  if ((ev.code === 'KeyP' || ev.code === 'Escape')) {
    if (g.state === 'race') { g.state = 'pause'; audio.setEngine(0, false); }
    else if (g.state === 'pause') g.state = 'race';
  }
  if (ev.code === 'KeyR' && (g.state === 'race' || g.state === 'pause' || g.state === 'finish')) startCountdown();
  if (ev.code === 'KeyM') { audio.ensure(); audio.setMuted(!audio.muted); }
});
window.addEventListener('keyup', (ev) => keys.delete(ev.code));

// ------------------------------------------------- screenshot scenes
function placeRacer(r, progress, x, speed) {
  r.progress = progress;
  r.x = x;
  r.speed = speed;
  r.z = wrapZ(track, progress);
  r.lap = Math.max(1, Math.min(TOTAL_LAPS, Math.floor(progress / track.trackLength) + 1));
}

function arrangeShot(name) {
  resetRace();
  const L = track.trackLength;
  const p = g.player;
  g.time = 12.4;
  if (name === 'grid') {
    g.state = 'countdown';
    g.countdown = 3.1;
    g.raceTime = 0;
    p.x = -0.42; // left column of the grid, right column in frame beside us
  } else if (name === 'race') {
    // Cover: lap 2, boosting through the pine wiggle toward item crates,
    // two rivals ahead, the pack behind, carrot rocket in hand.
    g.state = 'race';
    g.raceTime = 16.4;
    g.bestLap = 11.9;
    const base = L + 196 * SEG_LEN;
    placeRacer(p, base, -0.18, MAX_SPEED * 0.96);
    p.item = ITEMS.carrot;
    p.boost = 1.4;
    const offsets = [0, 3400, 1700, -1600, -2900, -4600, -6400, -8300, -10500];
    const lanes = [-0.18, 0.34, -0.44, 0.52, -0.6, 0.18, -0.3, 0.62, -0.52];
    g.racers.forEach((r, i) => {
      if (!r.isPlayer) placeRacer(r, base + offsets[i], lanes[i], MAX_SPEED * (0.9 - i * 0.012));
    });
    g.racers[3].boost = 1.2;
    showBanner('LAP 2 — 3rd', 30, '#ffffff');
    g.bannerUntil = g.time + 30;
  } else if (name === 'item') {
    // Items in action: shield up, acorn in flight, soap slick on the road.
    g.state = 'race';
    g.raceTime = 27.8;
    g.bestLap = 11.6;
    const base = L + 336 * SEG_LEN;
    placeRacer(p, base, 0.22, MAX_SPEED * 0.9);
    p.item = ITEMS.acorn;
    p.shield = 6;
    const offsets = [0, 1500, 2900, 4300, -1800, -3600, -5600, -7900, -10200];
    const lanes = [0.22, -0.55, 0.52, -0.18, 0.55, -0.62, 0.15, -0.25, 0.6];
    g.racers.forEach((r, i) => {
      if (!r.isPlayer) placeRacer(r, base + offsets[i], lanes[i], MAX_SPEED * (0.9 - i * 0.012));
    });
    g.projectiles.push(makeProjectile(p, base + 1500, -0.28));
    g.slicks.push(makeSlick(g.racers[2], base + 2300, 0.1));
    g.racers[1].spin = 0.8;
    g.racers[1].speed *= 0.4;
    showBanner('ACORN SHOT!', 30, '#ffd23e');
    g.bannerUntil = g.time + 30;
  } else if (name === 'finish') {
    g.state = 'race';
    g.raceTime = 38.4;
    g.bestLap = 11.8;
    const base = TOTAL_LAPS * L + 1400;
    placeRacer(p, base, 0, MAX_SPEED * 0.7);
    p.finished = true;
    p.finishTime = 38.4;
    const gaps = [0, 1.4, 2.6, 4.2, 6.0, 7.7, 9.8, 12.1, 14.9];
    g.racers.forEach((r, i) => {
      if (r.isPlayer) return;
      placeRacer(r, TOTAL_LAPS * L - gaps[i] * 6200, (i % 3 - 1) * 0.42, MAX_SPEED * 0.8);
      r.finishTime = 38.4 + gaps[i];
      r.finished = i < 4;
    });
    g.finalOrder = [...g.racers].sort((a, b) => a.finishTime - b.finishTime);
    g.playerPlace = 1;
    g.state = 'finish';
  }
  updatePlaces();
  if (name === 'finish') g.playerPlace = 1;
}

// ------------------------------------------------------------- self-test
function runSelftest() {
  resetRace();
  g.state = 'race';
  g.raceTime = 0;
  g.player.boost = 1.0;
  const dt = 1 / 60;
  let steps = 0;
  let sawItem = false;
  let maxLap = 1;
  while (steps < 60 * 300 && !g.player.finished) {
    g.time += dt;
    updateRace(dt, true);
    if (g.player.item || g.roulette > 0) sawItem = true;
    maxLap = Math.max(maxLap, g.player.lap);
    steps++;
    if (g.state === 'finish') break;
  }
  const pass = g.player.finished && maxLap === TOTAL_LAPS && sawItem
    && g.finalOrder.length === g.racers.length;
  const msg = pass
    ? `SELFTEST PASS time=${g.player.finishTime.toFixed(1)} place=${g.playerPlace} steps=${steps}`
    : `SELFTEST FAIL finished=${g.player.finished} lap=${maxLap} item=${sawItem} progress=${Math.round(g.player.progress)}`;
  document.title = msg;
  const el = document.getElementById('selftest');
  el.hidden = false;
  el.textContent = msg;
  window.__selftest = msg;
}

// ------------------------------------------------------------------ boot
resetRace();
if (shotMode) arrangeShot(shotMode);
if (selftestMode) runSelftest();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotMode && !selftestMode) update(dt);
  else if (shotMode === 'finish') g.time += dt * 0.6; // confetti falls
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
