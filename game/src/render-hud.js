// render-hud.js — big readable HUD (position, lap, item, minimap, leaderboard,
// boost/drift gauges), title menu, countdown grid card and finish podium.
'use strict';
window.NF = window.NF || {};
NF.buttons = [];

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || 'rgba(8,12,22,0.82)';
  NF.rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2;
  NF.rr(ctx, x, y, w, h, 14); ctx.stroke();
}
function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = (weight || 900) + ' ' + size + 'px Arial, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color || '#ffffff';
  ctx.fillText(str, x, y);
}
NF.hudText = text;

NF.drawMinimap = function (ctx, race, x, y, w, h) {
  const track = race.track;
  panel(ctx, x, y, w, h);
  const sx = w / track.bounds.w, sy = h / track.bounds.h;
  ctx.save();
  ctx.translate(x, y); ctx.scale(sx, sy);
  ctx.beginPath();
  const s = track.samples;
  ctx.moveTo(s[0].x, s[0].y);
  for (let i = 2; i < track.count; i += 3) ctx.lineTo(s[i].x, s[i].y);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 46; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = track.def.edge; ctx.lineWidth = 15; ctx.stroke();
  ctx.restore();
  for (const racer of race.racers) {
    const dx = x + racer.x * sx, dy = y + racer.y * sy;
    ctx.fillStyle = racer.color;
    ctx.strokeStyle = racer.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.7)';
    ctx.lineWidth = racer.isPlayer ? 3.5 : 2;
    ctx.beginPath(); ctx.arc(dx, dy, racer.isPlayer ? 9 : 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
};

NF.drawHUD = function (ctx, race, view) {
  const p = race.racers[0], def = race.track.def;
  // Top-left: position + lap + clock block.
  panel(ctx, 18, 16, 252, 158);
  text(ctx, NF.ordinal(p.position), 36, 92, 66, '#ffd23f');
  text(ctx, '/ ' + race.racers.length, 172, 92, 34, '#cfe3ff');
  text(ctx, 'LAP ' + Math.min(p.lap, NF.LAPS) + ' / ' + NF.LAPS, 36, 132, 32, '#ffffff');
  text(ctx, NF.fmtTime(race.time) + '  BEST ' + NF.fmtTime(p.bestLap), 36, 162, 21, '#9fd8ff');
  // Scrap counter.
  panel(ctx, 18, 184, 252, 46);
  text(ctx, '⚙ SCRAP × ' + p.scrap + (p.magnet > 0 ? '  MAGNET ON' : ''), 36, 216, 24, '#ffd23f');

  // Top-centre: track banner + live event banner.
  panel(ctx, view.w / 2 - 300, 16, 600, 54);
  text(ctx, def.name + '  ·  ' + (race.mode === 'gp' ? 'GRAND PRIX RACE ' + (race.trackIndex + 1) + '/3'
       : race.mode === 'timetrial' ? 'TIME TRIAL' : 'SINGLE RACE'),
       view.w / 2, 53, 27, def.accent, 'center');
  if (race.time < race.bannerUntil && race.bannerText) {
    const tw = Math.max(430, race.bannerText.length * 21 + 60);
    panel(ctx, view.w / 2 - tw / 2, 80, tw, 58, 'rgba(8,12,22,0.88)');
    text(ctx, race.bannerText, view.w / 2, 120, 34, race.bannerColor, 'center');
  }

  // Top-right: live leaderboard, all 8 racers.
  const lx = view.w - 286, ly = 16;
  panel(ctx, lx, ly, 268, 44 + race.racers.length * 35);
  text(ctx, race.mode === 'timetrial' ? 'GHOST LAP' : 'LEADERBOARD', lx + 18, ly + 33, 23, '#9fd8ff');
  race.standings.forEach((r, i) => {
    const ry = ly + 68 + i * 35;
    if (r.isPlayer) { ctx.fillStyle = 'rgba(255,210,63,0.22)'; NF.rr(ctx, lx + 8, ry - 25, 252, 32, 8); ctx.fill(); }
    ctx.fillStyle = r.color; NF.rr(ctx, lx + 16, ry - 19, 22, 22, 5); ctx.fill();
    text(ctx, (i + 1) + '. ' + r.name, lx + 48, ry, 24, r.isPlayer ? '#ffd23f' : '#ffffff');
    const gap = r.finished ? NF.fmtTime(r.finishTime)
      : i === 0 ? 'LEAD' : '+' + ((race.standings[0].progress - r.progress) / race.track.count * (race.track.length / 330)).toFixed(1) + 's';
    text(ctx, gap, lx + 252, ry, 20, '#9fd8ff', 'right');
  });

  // Bottom-left: minimap.
  NF.drawMinimap(ctx, race, 18, view.h - 196, 268, 178);

  // Bottom-centre: held item slot.
  const ix = view.w / 2 - 150, iy = view.h - 118;
  panel(ctx, ix, iy, 300, 100, p.item ? 'rgba(20,16,8,0.9)' : 'rgba(8,12,22,0.82)');
  if (p.item) {
    const item = NF.ITEMS[p.item];
    ctx.fillStyle = item.color; NF.rr(ctx, ix + 16, iy + 16, 68, 68, 12); ctx.fill();
    text(ctx, item.icon, ix + 50, iy + 60, 26, '#101318', 'center');
    text(ctx, item.label, ix + 98, iy + 46, 27, item.color);
    text(ctx, item.hint + '  [SPACE]', ix + 98, iy + 78, 20, '#cfe3ff');
  } else {
    text(ctx, 'ITEM SLOT EMPTY', ix + 150, iy + 46, 26, '#8fa8c4', 'center');
    text(ctx, 'grab a ? crate', ix + 150, iy + 78, 20, '#8fa8c4', 'center');
  }
  if (p.shield > 0) text(ctx, '🛡 SHIELD ' + Math.ceil(p.shield) + 's', ix + 150, iy - 14, 23, '#19d3ff', 'center');

  // Bottom-right: speed + boost gauge + drift charge.
  const gx = view.w - 312, gy = view.h - 196;
  panel(ctx, gx, gy, 294, 178);
  const kmh = Math.round(Math.abs(p.speed) * 0.42);
  text(ctx, kmh + '', gx + 272, gy + 74, 64, p.boost > 0 ? '#ff7a1a' : '#ffffff', 'right');
  text(ctx, 'km/h', gx + 272, gy + 102, 21, '#9fd8ff', 'right');
  text(ctx, 'BOOST', gx + 20, gy + 40, 21, '#ff7a1a');
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; NF.rr(ctx, gx + 20, gy + 50, 150, 20, 9); ctx.fill();
  const boostFrac = Math.max(0, Math.min(1, p.boost / 1.8));
  if (boostFrac > 0) {
    ctx.fillStyle = '#ff7a1a'; NF.rr(ctx, gx + 20, gy + 50, 150 * boostFrac, 20, 9); ctx.fill();
  }
  text(ctx, 'DRIFT', gx + 20, gy + 106, 21, '#19d3ff');
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; NF.rr(ctx, gx + 20, gy + 116, 254, 20, 9); ctx.fill();
  const tierColors = ['#19d3ff', '#ff7a1a', '#ff4dd2'];
  NF.DRIFT_TIERS.forEach((tier, i) => {
    const segX = gx + 20 + i * 86;
    if (p.driftCharge >= tier.charge) {
      ctx.fillStyle = tierColors[i]; NF.rr(ctx, segX, gy + 116, 82, 20, 9); ctx.fill();
    } else if (p.drifting && p.driftTier === i) {
      const prev = i ? NF.DRIFT_TIERS[i - 1].charge : 0;
      const frac = Math.max(0, Math.min(1, (p.driftCharge - prev) / (tier.charge - prev)));
      ctx.fillStyle = tierColors[i]; ctx.globalAlpha = 0.75;
      NF.rr(ctx, segX, gy + 116, 82 * frac, 20, 9); ctx.fill(); ctx.globalAlpha = 1;
    }
  });
  text(ctx, p.drifting ? (p.driftTier ? NF.DRIFT_TIERS[p.driftTier - 1].short + ' SPARKS — RELEASE!' : 'CHARGING…')
       : 'SHIFT + STEER = DRIFT', gx + 20, gy + 164, 20, p.driftTier ? tierColors[p.driftTier - 1] : '#8fa8c4');
};

// Countdown overlay: grid card with cup standings + goals checklist.
NF.drawCountdown = function (ctx, race, view) {
  const def = race.track.def;
  ctx.fillStyle = 'rgba(4,6,14,0.42)'; ctx.fillRect(0, 0, view.w, view.h);
  panel(ctx, view.w / 2 - 400, 54, 800, 150, 'rgba(8,12,22,0.92)');
  text(ctx, def.name, view.w / 2, 122, 58, def.accent, 'center');
  text(ctx, def.sub, view.w / 2, 158, 24, '#cfe3ff', 'center');
  text(ctx, NF.LAPS + ' LAPS · ' + race.racers.length + ' RACERS · 6 ITEMS · SHORTCUT: ' + race.track.shortcut.name,
       view.w / 2, 190, 23, '#ffd23f', 'center');

  // Left card: goals. Right card: cup standings / grid order.
  panel(ctx, 40, 250, 330, 252, 'rgba(8,12,22,0.92)');
  text(ctx, 'RACE GOALS', 64, 292, 27, '#7CFFB2');
  const goals = ['☐ Finish in the top 3', '☐ Drift-boost 3 corners', '☐ Hit a rival with an item',
                 '☐ Take the ' + race.track.shortcut.name, '☐ Collect 10 scrap ⚙'];
  goals.forEach((g, i) => text(ctx, g, 64, 334 + i * 36, 23, '#ffffff'));

  panel(ctx, view.w - 370, 250, 330, 252, 'rgba(8,12,22,0.92)');
  const gp = race.mode === 'gp' && race.gp;
  text(ctx, gp ? 'CUP STANDINGS' : 'STARTING GRID', view.w - 346, 292, 27, '#ffd23f');
  const rows = gp
    ? Object.entries(race.gp.points).sort((a, b) => b[1] - a[1]).slice(0, 5)
        .map(([name, pts], i) => (i + 1) + '. ' + name + ' — ' + pts + ' pts')
    : race.racers.slice(0, 5).map((r, i) => (i + 1) + '. ' + r.name);
  rows.forEach((row, i) => text(ctx, row, view.w - 346, 334 + i * 36, 24, '#ffffff'));
  if (gp) text(ctx, 'RACE ' + (race.trackIndex + 1) + ' OF 3', view.w - 346, 334 + 5 * 36, 23, '#9fd8ff');

  const shown = Math.max(1, Math.ceil(race.countdown));
  text(ctx, shown + '', view.w / 2, 470, 150, '#ffd23f', 'center');
  text(ctx, 'ARROWS / WASD drive · SHIFT drift · SPACE item', view.w / 2, 672, 26, '#ffffff', 'center');
};

// Finish overlay: podium of the top 3 + full results + GP points.
NF.drawFinish = function (ctx, race, view, onButton) {
  ctx.fillStyle = 'rgba(4,6,14,0.55)'; ctx.fillRect(0, 0, view.w, view.h);
  const results = race.results || [];
  const playerRes = results.find(r => r.isPlayer);
  text(ctx, race.mode === 'timetrial' ? 'TIME TRIAL COMPLETE'
       : playerRes && playerRes.place === 1 ? '🏆 YOU WIN THE ' + race.track.def.name + '!'
       : 'FINISH — ' + (playerRes ? NF.ordinal(playerRes.place) : '') + ' PLACE',
       view.w / 2, 84, 52, '#ffd23f', 'center');
  if (playerRes) text(ctx, 'Your time ' + NF.fmtTime(playerRes.time) + ' · Best lap ' + NF.fmtTime(playerRes.bestLap) +
                      ' · Scrap ⚙ ' + race.racers[0].scrap, view.w / 2, 126, 27, '#cfe3ff', 'center');

  // Podium blocks with the top-3 karts parked on them.
  const podium = [[262, 348, 2], [492, 276, 1], [722, 392, 3]];
  for (const [px, py, place] of podium) {
    const res = results[place - 1];
    ctx.fillStyle = place === 1 ? '#8a6a10' : place === 2 ? '#5a6572' : '#7a4a22';
    NF.rr(ctx, px - 105, py, 210, 470 - py + 60, 10); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; NF.rr(ctx, px - 105, py, 210, 18, 9); ctx.fill();
    text(ctx, place + '', px, py + 92, 64, '#ffffff', 'center');
    if (res) {
      const ghost = { ...NF.ROSTER.find(r => r.name === res.name), x: px, y: py - 52,
                      angle: -0.12, boost: place === 1 ? 1 : 0, shield: 0, spin: 0, flash: 0, grid: place };
      ctx.save(); ctx.translate(px, py - 52); ctx.scale(1.55, 1.55); ctx.translate(-px, -(py - 52));
      NF.drawKart(ctx, ghost, race.time); ctx.restore();
      text(ctx, res.name, px, py - 118, 32, res.color, 'center');
      text(ctx, NF.fmtTime(res.time), px, py - 86, 24, '#ffffff', 'center');
    }
  }

  // Results table (right) or cup table after race 3.
  const tx = view.w - 430, ty = 160;
  panel(ctx, tx, ty, 392, 56 + results.length * 38, 'rgba(8,12,22,0.94)');
  const cupDone = race.mode === 'gp' && race.trackIndex === 2;
  text(ctx, cupDone ? '🏆 FINAL CUP TABLE' : race.mode === 'gp' ? 'RACE RESULT + POINTS' : 'RACE RESULT',
       tx + 20, ty + 38, 25, '#ffd23f');
  const rows = cupDone
    ? Object.entries(race.gp.points).sort((a, b) => b[1] - a[1])
        .map(([name, pts], i) => ({ label: (i + 1) + '. ' + name, value: pts + ' pts',
          color: (NF.ROSTER.find(r => r.name === name) || {}).color, isPlayer: name === 'YOU' }))
    : results.map(r => ({ label: r.place + '. ' + r.name, value: NF.fmtTime(r.time) +
        (race.mode === 'gp' ? '  +' + r.points : ''), color: r.color, isPlayer: r.isPlayer }));
  rows.forEach((row, i) => {
    const ry = ty + 80 + i * 38;
    if (row.isPlayer) { ctx.fillStyle = 'rgba(255,210,63,0.22)'; NF.rr(ctx, tx + 8, ry - 27, 376, 35, 8); ctx.fill(); }
    ctx.fillStyle = row.color || '#fff'; NF.rr(ctx, tx + 18, ry - 20, 22, 22, 5); ctx.fill();
    text(ctx, row.label, tx + 50, ry, 25, row.isPlayer ? '#ffd23f' : '#ffffff');
    text(ctx, row.value, tx + 372, ry, 23, '#9fd8ff', 'right');
  });

  const nextLabel = race.mode === 'gp' && race.trackIndex < 2
    ? 'NEXT RACE: ' + NF.TRACK_DEFS[race.trackIndex + 1].name + ' ▶' : 'BACK TO MENU';
  NF.button(ctx, view.w / 2 - 240, 596, 480, 66, nextLabel, '#ff7a1a', onButton, 'next');
  text(ctx, 'ENTER / click to continue', view.w / 2, 692, 21, '#8fa8c4', 'center');
};

NF.button = function (ctx, x, y, w, h, label, color, onButton, id) {
  const hover = NF.mouse && NF.mouse.x >= x && NF.mouse.x <= x + w && NF.mouse.y >= y && NF.mouse.y <= y + h;
  ctx.fillStyle = hover ? color : 'rgba(8,12,22,0.92)';
  NF.rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 3.5; NF.rr(ctx, x, y, w, h, 14); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 11, 27, hover ? '#101318' : '#ffffff', 'center');
  NF.buttons.push({ x, y, w, h, id, action: onButton });
};

// Title menu: 3 track cards, 3 modes, item legend, controls.
NF.drawMenu = function (ctx, view, menu, onPick) {
  const grad = ctx.createLinearGradient(0, 0, 0, view.h);
  grad.addColorStop(0, '#1c0f24'); grad.addColorStop(0.6, '#241118'); grad.addColorStop(1, '#0b1e2b');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, view.w, view.h);
  // Skyline silhouette + neon signs.
  const rand = NF.rng(4242);
  for (let x = 0; x < view.w; x += 64) {
    const h = 90 + rand() * 190;
    ctx.fillStyle = 'rgba(10,8,20,0.9)'; ctx.fillRect(x, view.h - h, 58, h);
    for (let wy = view.h - h + 16; wy < view.h - 18; wy += 26)
      if (rand() < 0.5) { ctx.fillStyle = rand() < 0.6 ? 'rgba(255,210,63,0.8)' : 'rgba(25,211,255,0.8)';
                          ctx.fillRect(x + 10 + rand() * 30, wy, 9, 7); }
  }
  text(ctx, 'NEON FOUNDRY GP', view.w / 2, 96, 76, '#ff7a1a', 'center');
  text(ctx, '8 racers · 3 tracks · 3 laps · 6 items · drift-boost showdown', view.w / 2, 140, 27, '#cfe3ff', 'center');

  NF.TRACK_DEFS.forEach((def, i) => {
    const x = 90 + i * 380, y = 178, w = 340, h = 196;
    const selected = menu.track === i;
    panel(ctx, x, y, w, h, selected ? 'rgba(30,20,10,0.95)' : 'rgba(8,12,22,0.9)');
    if (selected) { ctx.strokeStyle = def.accent; ctx.lineWidth = 4; NF.rr(ctx, x, y, w, h, 14); ctx.stroke(); }
    text(ctx, def.name, x + w / 2, y + 48, 32, def.accent, 'center');
    text(ctx, def.sub, x + w / 2, y + 80, 19, '#cfe3ff', 'center');
    // Mini outline.
    const track = menu.previewTracks[i];
    ctx.save(); ctx.translate(x + 40, y + 92); ctx.scale((w - 80) / track.bounds.w, 76 / track.bounds.h);
    ctx.beginPath();
    const s = track.samples;
    ctx.moveTo(s[0].x, s[0].y);
    for (let k = 2; k < track.count; k += 4) ctx.lineTo(s[k].x, s[k].y);
    ctx.closePath();
    ctx.strokeStyle = def.edge; ctx.lineWidth = 60; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
    text(ctx, 'shortcut: ' + def.shortcut.name, x + w / 2, y + h - 16, 20, '#ffd23f', 'center');
    NF.buttons.push({ x, y, w, h, id: 'track' + i, action: () => onPick('track', i) });
  });

  const modes = [
    ['🏆 GRAND PRIX', '3 races · points cup', 'gp', '#ffd23f'],
    ['🏁 SINGLE RACE', 'pick a track, 8 karts', 'single', '#19d3ff'],
    ['⏱ TIME TRIAL', 'solo vs your best lap', 'timetrial', '#7CFFB2'],
  ];
  modes.forEach(([label, sub, mode, color], i) => {
    const x = 90 + i * 380, y = 402;
    NF.button(ctx, x, y, 340, 62, label, color, () => onPick('mode', mode), 'mode-' + mode);
    text(ctx, sub, x + 170, y + 92, 20, '#9fd8ff', 'center');
  });

  // Item legend.
  panel(ctx, 90, 516, 1100, 92);
  text(ctx, 'ITEMS', 116, 552, 23, '#ffd23f');
  NF.ITEM_KEYS.forEach((key, i) => {
    const item = NF.ITEMS[key], x = 116 + i * 178;
    ctx.fillStyle = item.color; NF.rr(ctx, x, 564, 34, 34, 8); ctx.fill();
    text(ctx, item.icon, x + 17, 588, 15, '#101318', 'center');
    text(ctx, item.label.split(' ')[0], x + 42, 588, 19, '#ffffff');
  });
  text(ctx, 'ARROWS / WASD drive · SHIFT drift (3 spark tiers) · SPACE use item · P pause · M mute',
       view.w / 2, 652, 24, '#ffffff', 'center');
  text(ctx, 'Comeback items favour the back of the pack — no lead is safe.', view.w / 2, 686, 21, '#8fa8c4', 'center');
};
