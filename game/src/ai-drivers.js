// ai-drivers.js — rival brains: racing line, corner braking, drift use,
// item timing, mild rubber-banding and shortcut gambles.
'use strict';
window.NF = window.NF || {};

NF.aiInput = function (race, racer, dt) {
  const track = race.track;
  racer.aiWander += dt * 0.35;
  // Look ahead along the spline; aim for a point offset toward the apex.
  const look = Math.round(16 + Math.abs(racer.speed) * 0.085);
  const idx = ((racer.sampleIdx + look) % track.count + track.count) % track.count;
  const s = track.samples[idx];
  const apex = Math.max(-0.62, Math.min(0.62, (s.nx * 0 + (track.samples[(idx + 26) % track.count].curve)) * 0));
  let offset = racer.aiOffset + Math.sin(racer.aiWander) * track.width * 0.1 + apex;
  // Faster rivals hug the inside of the coming bend.
  const bend = track.samples[(idx + 20) % track.count];
  const cross = s.tx * bend.ty - s.ty * bend.tx;
  offset += Math.sign(cross) * Math.min(track.width * 0.3, bend.curve * track.width * 0.34) * racer.skill;
  offset = Math.max(-track.half * 0.72, Math.min(track.half * 0.72, offset));
  const tx = s.x + s.nx * offset, ty = s.y + s.ny * offset;

  const want = Math.atan2(ty - racer.y, tx - racer.x);
  let diff = want - racer.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.6));

  // Brake for curvature ahead; leaders ease off a touch, trailers push (rubber band).
  const curveAhead = Math.max(
    track.samples[(racer.sampleIdx + 24) % track.count].curve,
    track.samples[(racer.sampleIdx + 44) % track.count].curve);
  const player = race.racers[0];
  const gap = (racer.progress - player.progress) / track.count; // laps ahead of player
  let pace = 1 - Math.min(0.34, curveAhead * 0.42);
  pace *= 1 - Math.max(-0.045, Math.min(0.05, gap * 0.16));
  const targetSpeed = 392 * racer.skill * pace;
  const brake = racer.speed > targetSpeed + 26 && curveAhead > 0.34;
  const throttle = !brake || racer.speed < targetSpeed - 40;

  // Drift the long sweepers, release on exit.
  const drift = curveAhead > 0.42 && curveAhead < 0.95 && racer.speed > 255 && Math.abs(steer) > 0.45;

  // Item timing: fire after a personal cooldown, sooner when aggressive.
  racer.itemCooldown -= dt;
  if (racer.item && racer.itemCooldown <= 0 && race.phase === 'racing') {
    const nearRival = race.racers.some(o => o !== racer &&
      Math.hypot(o.x - racer.x, o.y - racer.y) < 320);
    const straight = curveAhead < 0.3;
    const fire = racer.item === 'nitro' ? straight
      : racer.item === 'emp' ? nearRival
      : racer.item === 'drone' ? racer.position > 1
      : true;
    if (fire && race.rand() < 0.35 + racer.aggro * 0.6) {
      NF.useItem(race, racer);
      racer.itemCooldown = 3.5 + race.rand() * 4;
    } else racer.itemCooldown = 0.7;
  }

  // Unstick: if barely moving while racing, reverse out briefly.
  if (race.phase === 'racing' && Math.abs(racer.speed) < 26 && racer.spin <= 0) racer.stuck += dt;
  else racer.stuck = 0;
  if (racer.stuck > 1.1 && racer.stuck < 1.9)
    return { throttle: false, brake: true, steer: -steer, drift: false };

  return { throttle, brake, steer, drift };
};
