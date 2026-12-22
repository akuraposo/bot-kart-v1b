// main.js — boot, keyboard/mouse input, screen flow (menu → race → results),
// fixed-step loop, and ?shot= / ?autotest= entry points.
'use strict';
window.NF = window.NF || {};

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { w: 1280, h: 720 };
const params = new URLSearchParams(location.search);

const app = {
  screen: 'menu',           // 'menu' | 'race'
  menu: { track: 0, previewTracks: NF.TRACK_DEFS.map(d => NF.buildTrack(d)) },
  race: null, gp: null, paused: false, muted: false,
  keys: {}, itemQueued: false,
};
NF.mouse = { x: -99, y: -99 };

function startRace(mode, trackIndex, gp) {
  app.race = NF.newRace(trackIndex, mode, gp || null);
  app.screen = 'race';
  app.paused = false;
  NF.audio.unlock();
}
function startMode(mode) {
  if (mode === 'gp') {
    app.gp = { points: {}, awardedFor: {} };
    for (const r of NF.ROSTER) app.gp.points[r.name] = 0;
    startRace('gp', 0, app.gp);
  } else {
    startRace(mode, app.menu.track, null);
  }
}
function nextAfterFinish() {
  const race = app.race;
  if (race.mode === 'gp' && race.trackIndex < 2) startRace('gp', race.trackIndex + 1, app.gp);
  else { app.screen = 'menu'; app.race = null; }
}

function playerInput() {
  const k = app.keys;
  const steer = (k.ArrowLeft || k.KeyA ? -1 : 0) + (k.ArrowRight || k.KeyD ? 1 : 0);
  return {
    throttle: !!(k.ArrowUp || k.KeyW),
    brake: !!(k.ArrowDown || k.KeyS),
    steer,
    drift: !!(k.ShiftLeft || k.ShiftRight),
  };
}

addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  app.keys[e.code] = true;
  NF.audio.unlock();
  if (e.code === 'Space' || e.code === 'Enter') {
    if (app.screen === 'race' && app.race.phase === 'finished') nextAfterFinish();
    else app.itemQueued = true;
  }
  if (e.code === 'KeyP' && app.screen === 'race') app.paused = !app.paused;
  if (e.code === 'Escape' && app.screen === 'race') { app.screen = 'menu'; app.race = null; }
  if (app.screen === 'menu') {
    if (e.code === 'Digit1') app.menu.track = 0;
    if (e.code === 'Digit2') app.menu.track = 1;
    if (e.code === 'Digit3') app.menu.track = 2;
    if (e.code === 'KeyG') startMode('gp');
    if (e.code === 'KeyR') startMode('single');
    if (e.code === 'KeyT') startMode('timetrial');
  }
});
addEventListener('keyup', e => { app.keys[e.code] = false; });

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) * view.w / rect.width,
           y: (e.clientY - rect.top) * view.h / rect.height };
}
canvas.addEventListener('mousemove', e => { NF.mouse = canvasPos(e); });
canvas.addEventListener('click', e => {
  NF.audio.unlock();
  const pos = canvasPos(e);
  for (const btn of NF.buttons) {
    if (pos.x >= btn.x && pos.x <= btn.x + btn.w && pos.y >= btn.y && pos.y <= btn.y + btn.h) {
      btn.action();
      return;
    }
  }
  // Clicking the item slot (or anywhere mid-race) fires the held item.
  if (app.screen === 'race' && app.race && app.race.phase === 'racing') app.itemQueued = true;
});

function draw() {
  NF.buttons = [];
  if (app.screen === 'menu') {
    NF.drawMenu(ctx, view, app.menu, (kind, value) => {
      if (kind === 'track') app.menu.track = value;
      else startMode(value);
    });
    return;
  }
  const race = app.race;
  NF.drawWorld(ctx, race, view);
  if (race.phase === 'racing') NF.drawHUD(ctx, race, view);
  if (race.phase === 'countdown') NF.drawCountdown(ctx, race, view);
  if (race.phase === 'finished') NF.drawFinish(ctx, race, view, nextAfterFinish);
  if (app.paused) {
    ctx.fillStyle = 'rgba(4,6,14,0.6)'; ctx.fillRect(0, 0, view.w, view.h);
    NF.hudText(ctx, 'PAUSED', view.w / 2, view.h / 2, 72, '#ffd23f', 'center');
    NF.hudText(ctx, 'P resume · ESC menu', view.w / 2, view.h / 2 + 56, 28, '#ffffff', 'center');
  }
}

// Fixed-step simulation (120 Hz substeps keep the grip model stable).
let last = performance.now(), accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (app.screen === 'race' && app.race && !app.paused && !app.frozen) {
    accumulator += dt;
    const step = 1 / 120;
    while (accumulator >= step) {
      if (app.itemQueued) {
        app.itemQueued = false;
        if (app.race.phase === 'racing') NF.useItem(app.race, app.race.racers[0]);
      }
      NF.updateRace(app.race, playerInput(), step);
      accumulator -= step;
    }
  }
  draw();
  if (!window.__firstFrame) window.__firstFrame = true;
}

// Entry points: normal play, deterministic screenshot scene, headless playtest.
if (params.has('shot')) {
  app.race = NF.shotScene(params.get('shot') || 'cover');
  app.screen = 'race';
  app.frozen = true;
} else if (params.has('autotest')) {
  const result = NF.runAutotest();
  const el = document.getElementById('autotest-result');
  el.textContent = 'AUTOTEST ' + JSON.stringify(result);
  document.title = result.ok ? 'AUTOTEST OK' : 'AUTOTEST FAIL';
  console.log('AUTOTEST', JSON.stringify(result));
}
requestAnimationFrame(frame);
