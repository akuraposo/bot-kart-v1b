// render-world.js — pre-rendered neon-industrial circuit backdrop (foundry roofs,
// canals, slag) plus dynamic drawing: karts, item boxes, slicks, drones, sparks.
'use strict';
window.NF = window.NF || {};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
NF.rr = rr;

function roadPath(ctx, track) {
  ctx.beginPath();
  const s = track.samples;
  ctx.moveTo(s[0].x, s[0].y);
  for (let i = 1; i < track.count; i += 2) ctx.lineTo(s[i].x, s[i].y);
  ctx.closePath();
}
function offsetPath(ctx, track, lateral) {
  ctx.beginPath();
  const s = track.samples;
  ctx.moveTo(s[0].x + s[0].nx * lateral, s[0].y + s[0].ny * lateral);
  for (let i = 2; i < track.count; i += 2) ctx.lineTo(s[i].x + s[i].nx * lateral, s[i].y + s[i].ny * lateral);
  ctx.closePath();
}

// Static layer: drawn once per circuit onto an offscreen canvas.
NF.prerenderTrack = function (track) {
  const def = track.def, W = track.bounds.w, H = track.bounds.h;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const rand = NF.rng(777 + track.count);

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, def.ground2); grad.addColorStop(0.55, def.ground); grad.addColorStop(1, def.sky);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

  // Paved yard slabs + speckle so the ground never reads as empty.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 2;
  for (let x = 0; x <= W; x += 160) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 160) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(rand() * W, rand() * H, 3 + rand() * 7, 3 + rand() * 7);
  }

  const clearOfRoad = (x, y, pad) => {
    for (let i = 0; i < track.count; i += 6) {
      const s = track.samples[i];
      const dx = x - s.x, dy = y - s.y;
      if (dx * dx + dy * dy < (track.half + pad) * (track.half + pad)) return false;
    }
    return !NF.onShortcut(track, x, y);
  };

  // Molten / neon canal pools in the infield and outfield.
  for (let i = 0; i < 44; i++) {
    const x = 120 + rand() * (W - 240), y = 120 + rand() * (H - 240);
    if (!clearOfRoad(x, y, 60)) continue;
    const r = 34 + rand() * 74;
    const g2 = ctx.createRadialGradient(x, y, 4, x, y, r);
    g2.addColorStop(0, def.water); g2.addColorStop(0.7, def.water + 'aa'); g2.addColorStop(1, 'transparent');
    ctx.fillStyle = g2;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.5, r * 0.72, rand() * 3, 0, Math.PI * 2); ctx.fill();
  }

  // Foundry sheds / dock warehouses / rooftop blocks with neon roof trim + lit windows.
  for (let i = 0; i < 340; i++) {
    const w = 70 + rand() * 180, h = 56 + rand() * 140;
    const x = 40 + rand() * (W - w - 80), y = 40 + rand() * (H - h - 80);
    if (!clearOfRoad(x + w / 2, y + h / 2, Math.max(w, h) * 0.34)) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, x + 10, y + 14, w, h, 8); ctx.fill();
    ctx.fillStyle = def.building[i % def.building.length]; rr(ctx, x, y, w, h, 8); ctx.fill();
    ctx.strokeStyle = def.roof[i % def.roof.length]; ctx.lineWidth = 3;
    ctx.globalAlpha = 0.85; rr(ctx, x + 3, y + 3, w - 6, h - 6, 6); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; rr(ctx, x + 14, y + 14, w - 28, 16, 4); ctx.fill();
    for (let wx = x + 16; wx < x + w - 18; wx += 26) for (let wy = y + 42; wy < y + h - 16; wy += 26) {
      if (rand() < 0.45) continue;
      ctx.fillStyle = rand() < 0.7 ? 'rgba(255,210,63,0.75)' : 'rgba(25,211,255,0.7)';
      ctx.fillRect(wx, wy, 11, 8);
    }
    if (rand() < 0.4) { // chimney / antenna stack
      const cx = x + w * (0.25 + rand() * 0.5), cy = y + h * 0.5;
      ctx.fillStyle = '#1a1218'; ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = def.accent; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = def.water; ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Shortcut alley pavement + sign.
  const sc = track.shortcut;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(sc.pts[0][0], sc.pts[0][1]);
  for (const p of sc.pts.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = track.width * 0.72 + 14; ctx.stroke();
  ctx.strokeStyle = def.road; ctx.lineWidth = track.width * 0.72; ctx.stroke();
  ctx.setLineDash([22, 18]); ctx.strokeStyle = def.edge2; ctx.lineWidth = 5; ctx.stroke(); ctx.setLineDash([]);

  // Main road ribbon: dark shoulder, asphalt, neon edges, centre dashes.
  roadPath(ctx, track);
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = track.width + 26; ctx.stroke();
  roadPath(ctx, track);
  ctx.strokeStyle = def.road; ctx.lineWidth = track.width; ctx.stroke();
  // Asphalt wear bands.
  for (const lat of [-track.half * 0.45, track.half * 0.45]) {
    offsetPath(ctx, track, lat);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = track.width * 0.34; ctx.stroke();
  }
  for (const side of [-1, 1]) {
    offsetPath(ctx, track, side * (track.half - 5));
    ctx.strokeStyle = def.edge; ctx.lineWidth = 7;
    ctx.shadowColor = def.edge; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0;
    offsetPath(ctx, track, side * (track.half - 17));
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3; ctx.stroke();
  }
  offsetPath(ctx, track, 0);
  ctx.setLineDash([34, 30]); ctx.strokeStyle = 'rgba(255,255,255,0.34)'; ctx.lineWidth = 6; ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < track.count; i += 11) {
    const s = track.samples[i];
    for (const side of [-1, 1]) {
      const lx2 = s.x + s.nx * side * (track.half + 20), ly2 = s.y + s.ny * side * (track.half + 20);
      ctx.fillStyle = def.edge2; ctx.shadowColor = def.edge2; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(lx2, ly2, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    }
  }

  // Start / finish checker band + gantry posts.
  const s0 = track.samples[0];
  ctx.save();
  ctx.translate(s0.x, s0.y); ctx.rotate(Math.atan2(s0.ty, s0.tx));
  const cols = 8, cell = track.width / cols;
  for (let rI = 0; rI < 2; rI++) for (let cI = 0; cI < cols; cI++) {
    ctx.fillStyle = (rI + cI) % 2 ? '#f5f7fa' : '#101318';
    ctx.fillRect(-cell / 1.4 + rI * cell / 1.4, -track.half + cI * cell, cell / 1.4, cell);
  }
  ctx.restore();

  // Boost-pad chevrons (static base; pulse drawn dynamically).
  for (const pad of track.pads) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(Math.atan2(pad.s.ty, pad.s.tx));
    ctx.fillStyle = def.edge2;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(-16, k * track.half * 0.5 - 20); ctx.lineTo(20, k * track.half * 0.5);
      ctx.lineTo(-16, k * track.half * 0.5 + 20); ctx.lineTo(-4, k * track.half * 0.5);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // Track-name paint on the infield + shortcut sign.
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.rotate(-0.04);
  ctx.font = '900 92px Arial, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fillText(def.name, 0, 0);
  ctx.restore();
  const mid = sc.pts[1];
  ctx.font = '900 30px Arial, sans-serif'; ctx.textAlign = 'center';
  ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText('» ' + sc.name + ' »', mid[0], mid[1] - track.width * 0.42);
  ctx.fillStyle = def.edge2;
  ctx.fillText('» ' + sc.name + ' »', mid[0], mid[1] - track.width * 0.42);

  track.staticLayer = c;
  return c;
};

// One kart, drawn facing +x in local space. Big and colour-coded for readability.
NF.drawKart = function (ctx, racer, time) {
  ctx.save();
  ctx.translate(racer.x, racer.y);
  ctx.rotate(racer.angle + (racer.spin > 0 ? Math.sin(time * 22) * 0.4 : 0));
  // Shadow + boost flames.
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath(); ctx.ellipse(3, 8, 32, 20, 0, 0, Math.PI * 2); ctx.fill();
  if (racer.boost > 0) {
    const flick = 40 + Math.sin(time * 46 + racer.grid) * 12;
    for (const oy of [-10, 10]) {
      const g = ctx.createLinearGradient(-26, oy, -26 - flick - 22, oy);
      g.addColorStop(0, '#fff3b0'); g.addColorStop(0.4, '#ff7a1a'); g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-24, oy - 6); ctx.lineTo(-26 - flick - 22, oy); ctx.lineTo(-24, oy + 6);
      ctx.closePath(); ctx.fill();
    }
  }
  // Wheels.
  ctx.fillStyle = '#0c0e12';
  for (const [wx, wy] of [[17, -19], [17, 19], [-17, -20], [-17, 20]]) {
    rr(ctx, wx - 9, wy - 6, 18, 12, 4); ctx.fill();
    ctx.fillStyle = racer.color; ctx.fillRect(wx - 2, wy - 6, 4, 12); ctx.fillStyle = '#0c0e12';
  }
  // Body: nose, chassis, side pods, spoiler.
  ctx.fillStyle = racer.dark; rr(ctx, -28, -17, 58, 34, 12); ctx.fill();
  ctx.fillStyle = racer.flash > 0 ? '#ffffff' : racer.color; rr(ctx, -27, -16, 56, 32, 11); ctx.fill();
  ctx.beginPath(); ctx.moveTo(14, -13); ctx.lineTo(38, 0); ctx.lineTo(14, 13); ctx.closePath();
  ctx.fillStyle = racer.color; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.moveTo(20, -6); ctx.lineTo(36, 0); ctx.lineTo(20, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = racer.dark; rr(ctx, -33, -22, 9, 44, 4); ctx.fill();
  ctx.fillStyle = racer.color; rr(ctx, -33, -22, 9, 44, 4);
  ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1;
  // Cockpit + driver helmet + racing stripe.
  ctx.fillStyle = '#141a24'; rr(ctx, -14, -11, 26, 22, 8); ctx.fill();
  ctx.fillStyle = '#f2f6ff'; ctx.beginPath(); ctx.arc(-1, 0, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = racer.color; ctx.beginPath(); ctx.arc(-1, 0, 9.5, -0.9, 0.9); ctx.fill();
  ctx.fillStyle = 'rgba(10,16,26,0.9)'; rr(ctx, 2, -6, 7, 12, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(-26, -3, 12, 6);
  ctx.restore();

  // Shield bubble + spin stars (screen-aligned).
  if (racer.shield > 0) {
    ctx.save(); ctx.translate(racer.x, racer.y);
    ctx.strokeStyle = 'rgba(25,211,255,0.9)'; ctx.lineWidth = 4;
    ctx.fillStyle = 'rgba(25,211,255,0.13)';
    ctx.beginPath(); ctx.arc(0, 0, 44 + Math.sin(time * 6) * 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (racer.spin > 0) {
    ctx.save(); ctx.translate(racer.x, racer.y - 40);
    ctx.font = '900 26px Arial'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe74d';
    ctx.fillText('✦ ✦ ✦', Math.sin(time * 14) * 6, 0);
    ctx.restore();
  }
};

NF.drawWorld = function (ctx, race, view) {
  const track = race.track, def = track.def;
  if (!track.staticLayer) NF.prerenderTrack(track);
  const cam = race.camera;
  ctx.fillStyle = def.sky; ctx.fillRect(0, 0, view.w, view.h);
  ctx.save();
  ctx.translate(view.w / 2, view.h / 2); ctx.scale(1.14, 1.14); ctx.translate(-cam.x, -cam.y);
  ctx.drawImage(track.staticLayer, 0, 0);

  // Oil slicks.
  for (const slick of race.slicks) {
    ctx.fillStyle = 'rgba(16,10,28,0.88)';
    ctx.beginPath(); ctx.ellipse(slick.x, slick.y, slick.r + 8, slick.r * 0.78, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(179,136,255,0.95)'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(slick.x - 9, slick.y - 7, 11, 5, 0.4, 0, Math.PI * 2); ctx.fill();
  }
  // Scrap coins.
  for (const coin of track.scrap) {
    if (coin.taken) continue;
    const bob = Math.sin(race.time * 4 + coin.x * 0.02) * 2.5;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(coin.x, coin.y + 8, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(coin.x, coin.y + bob, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8a5a00'; ctx.font = '900 15px Arial'; ctx.textAlign = 'center';
    ctx.fillText('⚙', coin.x, coin.y + bob + 5);
  }
  // Item boxes: spinning neon crates with a bold ? — readable before you hit them.
  for (const box of track.boxes) {
    if (box.taken > 0) continue;
    const bob = Math.sin(race.time * 3.4 + box.x * 0.015) * 4;
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(Math.sin(race.time * 2.2 + box.y) * 0.16);
    ctx.shadowColor = def.accent; ctx.shadowBlur = 18;
    ctx.fillStyle = '#101826'; rr(ctx, -21, -21, 42, 42, 9); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = def.accent; ctx.lineWidth = 4; rr(ctx, -21, -21, 42, 42, 9); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.5; rr(ctx, -14, -14, 28, 28, 6); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 30px Arial'; ctx.textAlign = 'center';
    ctx.fillText('?', 0, 11);
    ctx.restore();
  }
  // EMP pulse rings.
  for (const pulse of race.pulses) {
    ctx.strokeStyle = 'rgba(255,231,77,' + Math.max(0, 0.9 - pulse.age * 2) + ')';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(pulse.x, pulse.y, pulse.r, 0, Math.PI * 2); ctx.stroke();
  }
  // Karts sorted by y for a hint of depth; player ring + arrow on top.
  const sorted = [...race.racers].sort((a, b) => a.y - b.y);
  for (const racer of sorted) NF.drawKart(ctx, racer, race.time);
  const p = race.racers[0];
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4;
  ctx.setLineDash([12, 9]); ctx.lineDashOffset = -race.time * 60;
  ctx.beginPath(); ctx.arc(0, 0, 50, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  const bobY = -72 + Math.sin(race.time * 5) * 5;
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.moveTo(-13, bobY); ctx.lineTo(13, bobY); ctx.lineTo(0, bobY + 18); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Rival name + place tags.
  ctx.font = '900 19px Arial'; ctx.textAlign = 'center';
  for (const racer of race.racers) {
    if (racer.isPlayer) continue;
    const label = racer.position + ' ' + racer.name;
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText(label, racer.x, racer.y - 46);
    ctx.fillStyle = racer.color; ctx.fillText(label, racer.x, racer.y - 46);
  }
  // Homing drones.
  for (const drone of race.drones) {
    ctx.save(); ctx.translate(drone.x, drone.y); ctx.rotate(drone.angle);
    ctx.fillStyle = 'rgba(255,77,109,0.25)';
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-52, -13); ctx.lineTo(-52, 13); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff4d6d'; rr(ctx, -15, -11, 32, 22, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(8, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#101318'; ctx.beginPath(); ctx.arc(10, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Particles.
  for (const part of race.particles) {
    ctx.globalAlpha = Math.max(0, 1 - part.age / part.life);
    ctx.fillStyle = part.color;
    ctx.beginPath(); ctx.arc(part.x, part.y, part.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Vignette for focus.
  const vg = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.42, view.w / 2, view.h / 2, view.h * 0.95);
  vg.addColorStop(0, 'transparent'); vg.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, view.w, view.h);
};
