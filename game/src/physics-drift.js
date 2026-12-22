// physics-drift.js — kart handling: grip model, 3-tier drift boost, off-road drag,
// boost pads, kart-vs-kart bumps. Input = {throttle, brake, steer(-1..1), drift}.
'use strict';
window.NF = window.NF || {};

NF.DRIFT_TIERS = [
  { charge: 0.55, boost: 0.65, color: '#19d3ff', label: 'BLUE SPARKS', short: 'BLUE' },
  { charge: 1.25, boost: 1.15, color: '#ff7a1a', label: 'ORANGE SPARKS', short: 'ORANGE' },
  { charge: 2.10, boost: 1.80, color: '#ff4dd2', label: 'MAGENTA MAX', short: 'MAGENTA' },
];

NF.stepKart = function (race, racer, input, dt) {
  const track = race.track;
  const near = NF.nearestSample(track, racer.x, racer.y, racer.sampleIdx);
  // Unwrap lap progress from sample-index movement.
  let delta = near.idx - racer.sampleIdx;
  if (delta > track.count / 2) delta -= track.count;
  if (delta < -track.count / 2) delta += track.count;
  racer.progress += delta;
  racer.sampleIdx = near.idx;
  racer.lateral = near.lateral;
  racer.onRoad = Math.abs(near.lateral) <= track.half + 8 || NF.onShortcut(track, racer.x, racer.y);

  const fx = Math.cos(racer.angle), fy = Math.sin(racer.angle);
  let fSpeed = racer.vx * fx + racer.vy * fy;          // forward speed
  let lSpeed = -racer.vx * fy + racer.vy * fx;         // lateral slide
  racer.speed = fSpeed;

  if (racer.spin > 0) {
    racer.spin -= dt;
    racer.angle += 11 * dt * (racer.spin > 0.55 ? 1 : 0.45);
    fSpeed *= Math.pow(0.12, dt); lSpeed *= Math.pow(0.12, dt);
    input = { throttle: 0, brake: 0, steer: 0, drift: false };
  }

  const boosting = racer.boost > 0;
  if (boosting) racer.boost -= dt;
  if (racer.slow > 0) racer.slow -= dt;
  let top = 392 * (racer.isPlayer ? 1 : racer.skill);
  if (boosting) top = 560;
  if (!racer.onRoad) top = Math.min(top, 205);          // gravel / slag drag
  if (racer.slow > 0) top = Math.min(top, 215);

  // Drift state machine: hold drift + steer at speed to charge 3 spark tiers.
  const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && fSpeed > 215 && racer.spin <= 0;
  if (wantDrift && !racer.drifting) {
    racer.drifting = true; racer.driftDir = Math.sign(input.steer); racer.driftCharge = 0;
  }
  if (racer.drifting) {
    if (!input.drift || fSpeed < 150) {
      // Release: cash the charge in as a boost.
      const tier = NF.DRIFT_TIERS.filter(t => racer.driftCharge >= t.charge).pop();
      if (tier) {
        racer.boost = Math.max(racer.boost, tier.boost);
        NF.spawnSparks(race, racer.x, racer.y, tier.color, 30, 300);
        if (racer.isPlayer) { NF.banner(race, tier.label + ' — BOOST!', tier.color); NF.audio.boost(); }
      }
      racer.drifting = false; racer.driftCharge = 0; racer.driftTier = 0;
    } else {
      racer.driftCharge += dt * (Math.abs(input.steer) > 0.7 ? 1.15 : 0.85);
      const tierIdx = NF.DRIFT_TIERS.filter(t => racer.driftCharge >= t.charge).length;
      if (tierIdx !== racer.driftTier) {
        racer.driftTier = tierIdx;
        if (racer.isPlayer && tierIdx > 0) NF.audio.driftTier(tierIdx);
      }
      if (race.rand() < 0.75) {
        const c = tierIdx ? NF.DRIFT_TIERS[tierIdx - 1].color : '#cfe8ff';
        NF.spawnSparks(race, racer.x - fx * 20, racer.y - fy * 20, c, 2, 150);
      }
    }
  }

  // Steering: sharper while drifting, scaled down at very low speed.
  const steerAuthority = Math.min(1, Math.abs(fSpeed) / 130);
  let turn = input.steer * (racer.drifting ? 2.55 : 1.95) * steerAuthority;
  if (racer.drifting) turn = racer.driftDir * 1.55 + input.steer * 0.95;
  if (fSpeed < -4) turn = -turn;
  racer.angle += turn * dt;

  // Engine / brake / reverse.
  if (input.throttle) fSpeed += (boosting ? 460 : 305) * dt;
  if (input.brake) fSpeed -= (fSpeed > 12 ? 430 : 190) * dt;
  fSpeed -= fSpeed * (racer.onRoad ? 0.32 : 1.15) * dt;   // rolling drag
  if (fSpeed > top) fSpeed -= (fSpeed - top) * 2.4 * dt;
  fSpeed = Math.max(-118, fSpeed);

  // Grip: kill lateral slide fast on tarmac, let it hang out while drifting.
  const grip = racer.drifting ? 2.1 : 9.5;
  lSpeed *= Math.exp(-grip * dt);
  if (racer.drifting) lSpeed += racer.driftDir * 130 * dt;

  const nfx = Math.cos(racer.angle), nfy = Math.sin(racer.angle);
  racer.vx = nfx * fSpeed - nfy * lSpeed;
  racer.vy = nfy * fSpeed + nfx * lSpeed;
  racer.x += racer.vx * dt;
  racer.y += racer.vy * dt;
  racer.wheelSpin += fSpeed * dt * 0.09;
  if (racer.flash > 0) racer.flash -= dt;

  // Boost pads: chevron strips across the racing line.
  for (const pad of track.pads) {
    if (Math.abs(pad.x - racer.x) < 62 && Math.abs(pad.y - racer.y) < 62) {
      const s = pad.s, along = (racer.x - pad.x) * s.tx + (racer.y - pad.y) * s.ty;
      const side = (racer.x - pad.x) * s.nx + (racer.y - pad.y) * s.ny;
      if (Math.abs(along) < 30 && Math.abs(side) < track.half * 0.72 && racer.boost < 0.7) {
        racer.boost = 0.85;
        NF.spawnSparks(race, racer.x, racer.y, track.def.edge2, 16, 240);
        if (racer.isPlayer) NF.audio.pad();
      }
    }
  }
};

// Soft kart-vs-kart bumps so the pack feels physical without pinball chaos.
NF.bumpKarts = function (race) {
  const list = race.racers;
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
    if (d2 > 52 * 52 || d2 < 0.01) continue;
    const d = Math.sqrt(d2), push = (52 - d) / 2, ux = dx / d, uy = dy / d;
    a.x -= ux * push; a.y -= uy * push;
    b.x += ux * push; b.y += uy * push;
    const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
    if (rel < 0) {
      a.vx += ux * rel * 0.55; a.vy += uy * rel * 0.55;
      b.vx -= ux * rel * 0.55; b.vy -= uy * rel * 0.55;
    }
  }
};
