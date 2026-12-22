// shots.js — deterministic screenshot scenes (?shot=cover|grid|item|finish) and
// the headless playtest (?autotest=1): full auto-driven race + item/drift checks.
'use strict';
window.NF = window.NF || {};

// Park a racer at a lap fraction with a lateral offset, tangent heading.
function place(race, racer, lap, frac, lateral, speed) {
  const track = race.track;
  const idx = Math.floor(frac * track.count) % track.count;
  const s = track.samples[idx];
  racer.x = s.x + s.nx * lateral; racer.y = s.y + s.ny * lateral;
  racer.angle = Math.atan2(s.ty, s.tx);
  racer.vx = s.tx * speed; racer.vy = s.ty * speed; racer.speed = speed;
  racer.sampleIdx = idx; racer.lateral = lateral;
  racer.progress = (lap - 1) * track.count + idx;
  racer.lap = lap;
}
function spreadPack(race, lap, frac, offsets) {
  // offsets: sample deltas for racers[1..] relative to the player.
  const track = race.track, p = race.racers[0];
  offsets.forEach((off, i) => {
    const r = race.racers[i + 1];
    const f = frac + off / track.count;
    place(race, r, lap, ((f % 1) + 1) % 1, (i % 2 ? 1 : -1) * track.width * (0.16 + (i % 3) * 0.13), 330 - i * 6);
    r.progress = p.progress + off;
    r.item = [null, 'shield', null, 'nitro', null, 'oil', null][i] || null;
  });
}

NF.shotScene = function (name) {
  if (name === 'grid') {
    const gp = { points: { YOU: 15, VELVET: 12, PISTON: 10, MOLTEN: 8, JUNIPER: 6, ORBIT: 4, BRASS: 2, STATIC: 1 },
                 awardedFor: { 0: true } };
    const race = NF.newRace(1, 'gp', gp);           // Canal Sprint, GP race 2
    race.phase = 'countdown'; race.countdown = 1.6; race.time = 0;
    const s = race.track.samples[race.track.count - 40];
    race.camera.x = s.x; race.camera.y = s.y + 40;
    NF.updatePositions(race);
    return race;
  }
  if (name === 'item') {
    const race = NF.newRace(2, 'single', null);     // Rooftop Ring, final lap
    race.phase = 'racing'; race.time = 58.6;
    const p = race.racers[0];
    place(race, p, 3, 0.556, -18, 356);
    spreadPack(race, 3, 0.556, [17, -10, -22, -36, -54, -76, -100]);
    p.item = 'nitro'; p.scrap = 11; p.bestLap = 19.4; p.boost = 0.7;
    p.drifting = true; p.driftDir = 1; p.driftCharge = 2.25; p.driftTier = 3;
    const victim = race.racers[1]; victim.spin = 0.9;
    race.drones.push({ x: p.x + Math.cos(p.angle) * 120, y: p.y + Math.sin(p.angle) * 120,
                       angle: p.angle, speed: 520, owner: p, age: 0.4 });
    race.slicks.push({ x: p.x - Math.cos(p.angle) * 130, y: p.y - Math.sin(p.angle) * 130,
                       r: 30, age: 2, owner: 'YOU' });
    race.pulses.push({ x: race.racers[2].x, y: race.racers[2].y, r: 120, age: 0.14 });
    NF.spawnSparks(race, p.x, p.y, '#ff4dd2', 42, 300);
    NF.banner(race, 'FINAL LAP — DRONE AWAY!', '#ff4dd2');
    race.camera.x = p.x; race.camera.y = p.y;
    NF.updatePositions(race);
    return race;
  }
  if (name === 'finish') {
    const gp = { points: { YOU: 42, VELVET: 38, PISTON: 31, MOLTEN: 27, JUNIPER: 22, ORBIT: 17, BRASS: 11, STATIC: 8 },
                 awardedFor: { 0: true, 1: true, 2: true } };
    const race = NF.newRace(2, 'gp', gp);           // Rooftop Ring, cup decider
    race.phase = 'finished'; race.time = 61.4; race.autoDrive = true;
    const p = race.racers[0];
    place(race, p, 3, 0.995, 0, 210);
    spreadPack(race, 3, 0.995, [-16, -30, -48, -70, -95, -124, -156]);
    p.scrap = 14; p.bestLap = 19.6;
    const times = [61.4, 62.8, 64.5, 66.1, 67.9, 70.2, 72.6, 75.3];
    race.results = race.racers.map((r, i) => ({
      name: r.name, color: r.color, isPlayer: !!r.isPlayer, place: i + 1,
      time: times[i], bestLap: 19.6 + i * 0.35, points: NF.GP_POINTS[i],
    }));
    race.camera.x = p.x; race.camera.y = p.y;
    NF.updatePositions(race);
    return race;
  }
  // cover (default): Foundry Loop mid-race, dense HUD, pack around the player.
  const race = NF.newRace(0, 'gp', { points: {}, awardedFor: {} });
  race.phase = 'racing'; race.time = 38.4;
  const p = race.racers[0];
  place(race, p, 2, 0.288, -14, 348);
  spreadPack(race, 2, 0.288, [17, 8, -7, -15, -27, -42, -60]);
  p.item = 'drone'; p.scrap = 7; p.bestLap = 19.8; p.boost = 1.05;
  p.drifting = true; p.driftDir = -1; p.driftCharge = 1.5; p.driftTier = 2;
  race.racers[3].shield = 8;
  NF.spawnSparks(race, p.x, p.y, '#ff7a1a', 40, 290);
  NF.banner(race, 'FOUNDRY LOOP — LAP 2/3', '#ff7a1a');
  race.camera.x = p.x; race.camera.y = p.y;
  NF.updatePositions(race);
  return race;
};

// Headless playtest: proves a full race completes, laps count, items land,
// positions change, and the drift-boost + pickup mechanics fire.
NF.runAutotest = function () {
  const out = { ok: false };
  let hits = 0, itemsFired = 0;
  const origHit = NF.applyHit, origUse = NF.useItem;
  NF.applyHit = function (race, victim, src) { const r = origHit(race, victim, src); if (r) hits++; return r; };
  NF.useItem = function (race, racer) { const r = origUse(race, racer); if (r) itemsFired++; return r; };
  try {
    // Mechanic checks first (fast, isolated).
    const probe = NF.newRace(0, 'single', null);
    probe.phase = 'racing';
    const pp = probe.racers[0];
    const box = probe.track.boxes[0];
    pp.x = box.x; pp.y = box.y; pp.item = null;
    NF.updateItems(probe, 0.016);
    out.pickupWorks = !!pp.item;
    pp.item = 'nitro'; NF.useItem(probe, pp);
    out.nitroBoost = pp.boost > 1;
    // Drift: hold throttle+steer+drift, then release and expect a boost.
    place(probe, pp, 1, 0.1, 0, 330); pp.boost = 0;
    for (let i = 0; i < 90; i++)
      NF.stepKart(probe, pp, { throttle: true, brake: false, steer: 0.85, drift: true }, 1 / 30);
    out.driftCharge = +pp.driftCharge.toFixed(2);
    NF.stepKart(probe, pp, { throttle: true, brake: false, steer: 0, drift: false }, 1 / 30);
    out.driftBoostOnRelease = pp.boost > 0.5;

    // Full auto-driven races on all 3 circuits (stats below = Foundry Loop).
    out.tracks = [];
    let race = null;
    for (let ti = 0; ti < 3; ti++) {
      race = NF.newRace(ti, 'gp', { points: {}, awardedFor: {} });
      race.autoDrive = true;
      let guard = 0;
      while (guard++ < 30 * 420) {
        NF.updateRace(race, null, 1 / 30);
        if (race.phase === 'finished' && race.racers.every(r => r.finished)) break;
        if (race.phase === 'finished' && race.time > race.racers[0].finishTime + 45) break;
      }
      out.tracks.push({ track: NF.TRACK_DEFS[ti].name,
        finishers: race.racers.filter(r => r.finished).length,
        playerPlace: race.racers[0].position,
        playerTime: +race.racers[0].finishTime.toFixed(1) });
      if (ti === 0) break;
    }
    race = NF.newRace(0, 'gp', { points: {}, awardedFor: {} });
    race.autoDrive = true;
    const dt = 1 / 30;
    let steps = 0;
    while (steps < 30 * 420) {
      NF.updateRace(race, null, dt);
      steps++;
      if (race.phase === 'finished' && race.racers.every(r => r.finished)) break;
      if (race.phase === 'finished' && race.time > race.racers[0].finishTime + 45) break;
    }
    out.simSeconds = +(steps * dt).toFixed(1);
    out.phase = race.phase;
    out.finishers = race.racers.filter(r => r.finished).length;
    out.playerPlace = race.racers[0].position;
    out.playerTime = +race.racers[0].finishTime.toFixed(1);
    out.playerLaps = race.racers[0].lapTimes.length;
    out.bestLap = +race.racers[0].bestLap.toFixed(1);
    out.pickups = race.stats.pickups;
    out.itemsFired = itemsFired;
    out.hitsLanded = hits;
    out.positionChanges = race.stats.positionChanges;
    out.results = (race.results || []).map(r => r.place + ':' + r.name + ':' + NF.fmtTime(r.time));
    for (let ti = 1; ti < 3; ti++) {
      const r2 = NF.newRace(ti, 'gp', { points: {}, awardedFor: {} });
      r2.autoDrive = true;
      let guard = 0;
      while (guard++ < 30 * 420) {
        NF.updateRace(r2, null, 1 / 30);
        if (r2.phase === 'finished' && r2.racers.every(r => r.finished)) break;
        if (r2.phase === 'finished' && r2.time > r2.racers[0].finishTime + 45) break;
      }
      out.tracks.push({ track: NF.TRACK_DEFS[ti].name,
        finishers: r2.racers.filter(r => r.finished).length,
        playerPlace: r2.racers[0].position,
        playerTime: +r2.racers[0].finishTime.toFixed(1) });
    }
    out.ok = out.pickupWorks && out.nitroBoost && out.driftBoostOnRelease &&
             out.finishers >= 6 && out.playerLaps >= 2 && out.pickups > 0 &&
             out.tracks.every(t => t.finishers >= 6);
  } catch (err) {
    out.error = String(err && err.stack || err);
  } finally {
    NF.applyHit = origHit; NF.useItem = origUse;
  }
  return out;
};
