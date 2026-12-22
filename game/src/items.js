// items.js — 6 pickup items, comeback-weighted roulette, slicks/drones/EMP effects.
'use strict';
window.NF = window.NF || {};

NF.ITEMS = {
  nitro:  { label: 'NITRO CAN',    icon: 'N2O', color: '#ff7a1a', hint: 'Big boost' },
  oil:    { label: 'OIL SLICK',    icon: 'OIL', color: '#b388ff', hint: 'Drop behind you' },
  drone:  { label: 'HOMING DRONE', icon: 'DRN', color: '#ff4d6d', hint: 'Hunts kart ahead' },
  shield: { label: 'SHIELD PLATE', icon: 'SHD', color: '#19d3ff', hint: 'Blocks one hit' },
  emp:    { label: 'EMP PULSE',    icon: 'EMP', color: '#ffe74d', hint: 'Zaps nearby karts' },
  magnet: { label: 'MAGNET SCRAP', icon: 'MAG', color: '#7CFFB2', hint: 'Vacuums scrap +speed' },
};
NF.ITEM_KEYS = Object.keys(NF.ITEMS);

// Comeback table: leaders get defence, trailers get the heavy artillery.
NF.rollItem = function (position, fieldSize, rand) {
  const back = fieldSize <= 1 ? 0 : (position - 1) / (fieldSize - 1); // 0 leader .. 1 last
  const table = [
    ['nitro', 22 + back * 10], ['oil', 20 - back * 6], ['drone', 4 + back * 26],
    ['shield', 24 - back * 10], ['emp', 2 + back * 18], ['magnet', 14],
  ];
  let sum = 0; for (const [, w] of table) sum += w;
  let roll = rand() * sum;
  for (const [key, w] of table) { roll -= w; if (roll <= 0) return key; }
  return 'nitro';
};

// Apply a hit to a racer: shield eats it, otherwise one clean spin.
NF.applyHit = function (race, victim, sourceLabel) {
  if (victim.finished || victim.spin > 0) return false;
  if (victim.shield > 0) {
    victim.shield = 0; victim.flash = 0.4;
    NF.banner(race, victim.isPlayer ? 'SHIELD BLOCKED THE HIT!' : victim.name + ' BLOCKED IT', '#19d3ff');
    NF.audio.hit(true);
    return false;
  }
  victim.spin = 1.15; victim.boost = 0; victim.drifting = false; victim.driftCharge = 0;
  NF.banner(race, victim.isPlayer ? 'SPUN OUT BY ' + sourceLabel + '!' : victim.name + ' SPUN OUT!', '#ff4d6d');
  NF.audio.hit(false);
  return true;
};

// Fire the held item. Returns true if consumed.
NF.useItem = function (race, racer) {
  if (!racer.item || racer.spin > 0 || race.phase !== 'racing') return false;
  const key = racer.item; racer.item = null;
  const fx = Math.cos(racer.angle), fy = Math.sin(racer.angle);
  if (key === 'nitro') {
    racer.boost = Math.max(racer.boost, 1.6);
    NF.spawnSparks(race, racer.x, racer.y, '#ff7a1a', 26, 260);
    if (racer.isPlayer) NF.audio.boost();
  } else if (key === 'oil') {
    race.slicks.push({ x: racer.x - fx * 44, y: racer.y - fy * 44, r: 30, age: 0, owner: racer.name });
    if (racer.isPlayer) NF.banner(race, 'OIL SLICK DROPPED', '#b388ff');
  } else if (key === 'drone') {
    race.drones.push({ x: racer.x + fx * 40, y: racer.y + fy * 40, angle: racer.angle, speed: 430,
                       owner: racer, age: 0 });
    if (racer.isPlayer) NF.banner(race, 'DRONE AWAY — HUNTING AHEAD', '#ff4d6d');
    NF.audio.launch();
  } else if (key === 'shield') {
    racer.shield = 12;
    if (racer.isPlayer) NF.banner(race, 'SHIELD PLATE UP', '#19d3ff');
  } else if (key === 'emp') {
    race.pulses.push({ x: racer.x, y: racer.y, r: 20, age: 0 });
    let zapped = 0;
    for (const other of race.racers) {
      if (other === racer) continue;
      if (Math.hypot(other.x - racer.x, other.y - racer.y) < 300) {
        if (NF.applyHit(race, other, 'EMP')) zapped++;
        else other.slow = Math.max(other.slow, 0.8);
      }
    }
    if (racer.isPlayer) NF.banner(race, zapped ? 'EMP ZAPPED ' + zapped + ' KART' + (zapped > 1 ? 'S' : '') : 'EMP PULSE FIRED', '#ffe74d');
    NF.audio.emp();
  } else if (key === 'magnet') {
    racer.magnet = 6;
    if (racer.isPlayer) NF.banner(race, 'MAGNET ON — SCRAP INCOMING', '#7CFFB2');
  }
  return true;
};

// Per-frame item world: box respawn, pickups, slicks, drones, pulses, magnet pull.
NF.updateItems = function (race, dt) {
  const track = race.track;
  for (const box of track.boxes) if (box.taken > 0) box.taken -= dt;
  for (const racer of race.racers) {
    if (!racer.item && racer.spin <= 0) {
      for (const box of track.boxes) {
        if (box.taken > 0) continue;
        if (Math.hypot(box.x - racer.x, box.y - racer.y) < 42) {
          box.taken = 6;
          racer.item = NF.rollItem(racer.position, race.racers.length, race.rand);
          if (racer.isPlayer) {
            NF.banner(race, 'ITEM: ' + NF.ITEMS[racer.item].label, NF.ITEMS[racer.item].color);
            NF.audio.pickup();
          }
          break;
        }
      }
    }
    // Scrap coins: +1 each, every 5 scrap = a mini-boost. Magnet vacuums them in.
    for (const coin of track.scrap) {
      if (coin.taken) continue;
      const d = Math.hypot(coin.x - racer.x, coin.y - racer.y);
      if (racer.magnet > 0 && d < 240 && d > 4) {
        coin.x += (racer.x - coin.x) / d * 420 * dt;
        coin.y += (racer.y - coin.y) / d * 420 * dt;
      }
      if (d < 36) {
        coin.taken = true; racer.scrap++;
        if (racer.scrap % 5 === 0) racer.boost = Math.max(racer.boost, 0.55);
        if (racer.isPlayer) NF.audio.coin();
      }
    }
    if (racer.magnet > 0) { racer.magnet -= dt; racer.boost = Math.max(racer.boost, 0.12); }
    if (racer.shield > 0) racer.shield -= dt;
  }
  // Oil slicks spin whoever touches them (not the owner, briefly).
  for (const slick of race.slicks) {
    slick.age += dt;
    for (const racer of race.racers) {
      if (racer.name === slick.owner && slick.age < 1.2) continue;
      if (Math.hypot(slick.x - racer.x, slick.y - racer.y) < slick.r + 16) {
        if (NF.applyHit(race, racer, 'OIL')) slick.age = 99;
      }
    }
  }
  race.slicks = race.slicks.filter(s => s.age < 26);
  // Homing drones chase the nearest racer ahead of the owner.
  for (const drone of race.drones) {
    drone.age += dt;
    let target = null, best = Infinity;
    for (const racer of race.racers) {
      if (racer === drone.owner || racer.finished) continue;
      const ahead = racer.progress - drone.owner.progress;
      if (ahead > -40 && ahead < best) { best = ahead; target = racer; }
    }
    if (target) {
      const want = Math.atan2(target.y - drone.y, target.x - drone.x);
      let diff = want - drone.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      drone.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, diff));
      if (Math.hypot(target.x - drone.x, target.y - drone.y) < 40) {
        NF.applyHit(race, target, 'DRONE');
        NF.spawnSparks(race, drone.x, drone.y, '#ff4d6d', 30, 320);
        drone.age = 99;
      }
    }
    drone.speed = Math.min(640, drone.speed + 380 * dt);
    drone.x += Math.cos(drone.angle) * drone.speed * dt;
    drone.y += Math.sin(drone.angle) * drone.speed * dt;
  }
  race.drones = race.drones.filter(d => d.age < 7);
  for (const pulse of race.pulses) { pulse.age += dt; pulse.r += 900 * dt; }
  race.pulses = race.pulses.filter(p => p.age < 0.45);
};
