<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<title>THRESHOLD</title>
<style>
  * {
    box-sizing: border-box;
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
    touch-action: none;
  }
  html, body {
    margin: 0; padding: 0; width: 100%; height: 100%;
    overflow: hidden; background: #0d0c08;
    font-family: 'Courier New', Courier, monospace; color: #e6dfb8;
  }
  #game-canvas { display: block; width: 100%; height: 100%; }
  #vignette {
    position: fixed; inset: 0; pointer-events: none; z-index: 5;
    background: radial-gradient(circle at center, transparent 48%, rgba(12, 10, 5, 0.72) 100%);
  }
  #crosshair {
    position: fixed; top: 50%; left: 50%; width: 6px; height: 6px;
    margin: -3px 0 0 -3px; border-radius: 50%;
    background: rgba(240, 232, 180, 0.55);
    box-shadow: 0 0 6px rgba(240, 232, 180, 0.35);
    pointer-events: none; z-index: 10; display: none;
    transition: transform 0.1s, background 0.1s;
  }
  #crosshair.interactive { transform: scale(1.8); background: rgba(255, 210, 110, 0.95); }
  #prompt {
    position: fixed; top: 56%; left: 50%; transform: translateX(-50%);
    font-size: 12px; letter-spacing: 0.18em; color: #f5e6a3;
    text-shadow: 0 0 8px rgba(0, 0, 0, 0.9); pointer-events: none;
    z-index: 15; opacity: 0; transition: opacity 0.2s;
    text-transform: uppercase; text-align: center;
  }
  #prompt.visible { opacity: 1; }
  #hud-top {
    position: fixed; top: max(12px, env(safe-area-inset-top));
    right: max(12px, env(safe-area-inset-right)); display: flex; gap: 8px; z-index: 30;
  }
  .hud-btn {
    background: rgba(24, 21, 12, 0.55); border: 1px solid rgba(214, 198, 125, 0.38);
    color: #e6dfb8; font-family: inherit; font-size: 11px; letter-spacing: 0.12em;
    padding: 7px 11px; border-radius: 4px; cursor: pointer;
    backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
  }
  .hud-btn.active { background: rgba(214, 198, 125, 0.25); border-color: rgba(240, 226, 150, 0.85); }
  #overlay {
    position: fixed; inset: 0; z-index: 40; display: flex; flex-direction: column;
    align-items: center; justify-content: center; background: rgba(14, 12, 7, 0.86);
    text-align: center; padding: 24px;
  }
  #overlay h1 {
    font-size: clamp(2rem, 6vw, 3.6rem); letter-spacing: 0.32em; margin: 0 0 10px 0;
    font-weight: 400; color: #ede3a8; text-shadow: 0 0 22px rgba(235, 215, 120, 0.3);
  }
  #overlay .subtitle { font-size: 12px; letter-spacing: 0.24em; opacity: 0.65; margin-bottom: 30px; text-transform: uppercase; }
  #enter-btn {
    background: transparent; border: 1px solid #d6c67d; color: #ede3a8;
    font-family: inherit; font-size: 14px; letter-spacing: 0.28em;
    padding: 13px 38px; cursor: pointer; transition: background 0.2s, color 0.2s;
  }
  #enter-btn:hover { background: #d6c67d; color: #12100a; }
  .controls-hint { margin-top: 28px; font-size: 11px; letter-spacing: 0.1em; opacity: 0.6; line-height: 1.9; max-width: 480px; }
  #touch-controls { position: fixed; inset: 0; z-index: 20; pointer-events: none; display: none; }
  #touch-controls.visible { display: block; }
  #look-zone { position: fixed; top: 0; right: 0; width: 56%; height: 100%; pointer-events: auto; }
  #dpad {
    position: fixed; bottom: max(24px, env(safe-area-inset-bottom)); left: max(20px, env(safe-area-inset-left));
    width: 156px; height: 156px; pointer-events: auto;
    display: grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(3, 1fr); gap: 6px;
  }
  .dpad-btn {
    background: rgba(28, 25, 14, 0.42); border: 1px solid rgba(220, 204, 130, 0.34);
    border-radius: 10px; display: flex; align-items: center; justify-content: center;
    color: rgba(240, 228, 170, 0.8); font-size: 18px;
    backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
    transition: background 0.08s, transform 0.08s;
  }
  .dpad-btn.active { background: rgba(220, 204, 130, 0.36); border-color: rgba(245, 232, 165, 0.9); transform: scale(0.95); }
  .dpad-spacer { pointer-events: none; }
  #dpad-center { border-radius: 50%; background: rgba(28, 25, 14, 0.25); border: 1px dashed rgba(220, 204, 130, 0.22); }
  .action-btn {
    position: fixed; right: max(24px, env(safe-area-inset-right)); width: 66px; height: 66px;
    border-radius: 50%; pointer-events: auto; background: rgba(28, 25, 14, 0.46);
    border: 1px solid rgba(220, 204, 130, 0.38); color: #ede3a8; font-family: inherit;
    font-size: 10px; letter-spacing: 0.12em; display: flex; align-items: center; justify-content: center;
    backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
  }
  .action-btn.active { background: rgba(220, 204, 130, 0.35); border-color: rgba(245, 232, 165, 0.95); }
  #sprint-btn { bottom: max(36px, env(safe-area-inset-bottom)); }
  #crouch-btn { bottom: max(114px, calc(env(safe-area-inset-bottom) + 78px)); }
</style>
</head>
<body>

<canvas id="game-canvas"></canvas>
<div id="vignette"></div>
<div id="crosshair"></div>
<div id="prompt"></div>

<div id="hud-top">
  <button class="hud-btn" id="touch-toggle">TOUCH</button>
  <button class="hud-btn" id="mute-btn">SFX: ON</button>
</div>

<div id="touch-controls">
  <div id="look-zone"></div>
  <div id="dpad" aria-label="Directional Pad">
    <div class="dpad-spacer"></div>
    <div class="dpad-btn" data-dir="up">&#9650;</div>
    <div class="dpad-spacer"></div>
    <div class="dpad-btn" data-dir="left">&#9664;</div>
    <div class="dpad-btn" id="dpad-center"></div>
    <div class="dpad-btn" data-dir="right">&#9654;</div>
    <div class="dpad-spacer"></div>
    <div class="dpad-btn" data-dir="down">&#9660;</div>
    <div class="dpad-spacer"></div>
  </div>
  <button class="action-btn" id="crouch-btn">CROUCH</button>
  <button class="action-btn" id="sprint-btn">RUN</button>
</div>

<div id="overlay">
  <h1>THRESHOLD</h1>
  <div class="subtitle">Sector 00 &mdash; Transitional Space</div>
  <button id="enter-btn">ENTER</button>
  <div class="controls-hint">
    PC: WASD to move &bull; Shift to sprint &bull; C to crouch &bull; Click to interact &bull; Mouse to look<br />
    Mobile: D-pad (left) &bull; Drag to look (right) &bull; Tap doors &bull; RUN / CROUCH toggles
  </div>
</div>

<script src="https://unpkg.com/three@0.160.0/build/three.min.js"></script>
<script src="room1.js"></script>
<script>
(() => {
  const isTouchDevice = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  let touchEnabled = isTouchDevice;
  let isPlaying = false;
  let isMuted = false;

  const WALL_HEIGHT = 3.2;
  const TILE_SIZE = 4.0;
  const STAND_HEIGHT = 1.65;
  const CROUCH_HEIGHT = 0.78;
  const PLAYER_RADIUS = 0.34;
  const WALK_SPEED = 3.6;
  const SPRINT_SPEED = 6.2;
  const CROUCH_SPEED = 1.9;
  let isCrouching = false;

  const MAP = [
    [1,1,1,1,1,1,1,1,1,1,1,1],
    [1,0,0,0,1,0,0,0,0,0,0,1],
    [1,0,1,0,1,0,1,1,0,1,0,1],
    [1,0,0,0,0,0,0,0,0,1,0,1],
    [1,1,0,1,0,0,0,1,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,1,0,1],
    [1,0,1,0,0,1,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,1,0,1,0,1],
    [1,0,1,1,0,1,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,1,0,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1]
  ];

  function makeWallpaperTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c4b46b'; ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 32) {
      ctx.fillStyle = x % 64 === 0 ? 'rgba(130, 114, 48, 0.16)' : 'rgba(235, 222, 148, 0.10)';
      ctx.fillRect(x, 0, 16, 512);
    }
    ctx.strokeStyle = 'rgba(105, 92, 38, 0.18)'; ctx.lineWidth = 2;
    for (let y = 24; y < 512; y += 64) {
      for (let x = 16; x < 512; x += 64) {
        ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.lineTo(x + 8, y);
        ctx.lineTo(x, y + 10); ctx.lineTo(x - 8, y); ctx.closePath(); ctx.stroke();
      }
    }
    const grad = ctx.createLinearGradient(0, 340, 0, 512);
    grad.addColorStop(0, 'rgba(62, 52, 20, 0)'); grad.addColorStop(1, 'rgba(42, 34, 12, 0.55)');
    ctx.fillStyle = grad; ctx.fillRect(0, 340, 512, 172);
    ctx.fillStyle = '#3b321b'; ctx.fillRect(0, 482, 512, 30);
    ctx.fillStyle = '#251f10'; ctx.fillRect(0, 480, 512, 3);
    for (let i = 0; i < 4500; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,250,210,0.06)' : 'rgba(40,32,12,0.07)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  function makeWoodTexture(base = '#594228') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(30,18,8,0.28)' : 'rgba(130,98,60,0.18)';
      ctx.fillRect(Math.random() * 256, 0, 2 + Math.random() * 5, 256);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function makeCarpetTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#736535'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) {
      const r = Math.random();
      ctx.fillStyle = r < 0.33 ? 'rgba(48, 40, 18, 0.35)' : r < 0.66 ? 'rgba(130, 114, 58, 0.28)' : 'rgba(92, 80, 36, 0.32)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(14, 14);
    return tex;
  }

  function makeCeilingTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#b9ad78'; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#6f6642'; ctx.lineWidth = 4; ctx.strokeRect(0, 0, 256, 256);
    ctx.beginPath(); ctx.moveTo(128, 0); ctx.lineTo(128, 256); ctx.moveTo(0, 128); ctx.lineTo(256, 128); ctx.stroke();
    for (let i = 0; i < 3000; i++) {
      ctx.fillStyle = 'rgba(65, 58, 32, 0.25)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(22, 22);
    return tex;
  }

  let audioCtx = null, humGain = null, buzzGain = null;
  function initAudio() {
    if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    humGain = audioCtx.createGain();
    humGain.gain.value = isMuted ? 0 : 0.045;
    humGain.connect(audioCtx.destination);
    [60, 120].forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'sine'; osc.frequency.value = freq;
      const filter = audioCtx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = idx === 0 ? 180 : 300;
      const g = audioCtx.createGain(); g.gain.value = idx === 0 ? 0.5 : 0.35;
      osc.connect(filter); filter.connect(g); g.connect(humGain); osc.start();
    });
    buzzGain = audioCtx.createGain(); buzzGain.gain.value = 0;
    const bf = audioCtx.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 210; bf.Q.value = 3;
    const b1 = audioCtx.createOscillator(); b1.type = 'sawtooth'; b1.frequency.value = 185;
    const b2 = audioCtx.createOscillator(); b2.type = 'sawtooth'; b2.frequency.value = 232;
    b1.connect(bf); b2.connect(bf); bf.connect(buzzGain); buzzGain.connect(audioCtx.destination);
    b1.start(); b2.start();
  }

  function playFootstep(sprinting) {
    if (!audioCtx || isMuted) return;
    const now = audioCtx.currentTime;
    const len = Math.floor(audioCtx.sampleRate * 0.08);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    const n = audioCtx.createBufferSource(); n.buffer = buf;
    const f = audioCtx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.value = isCrouching ? 210 : (sprinting ? 480 : 340);
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(isCrouching ? 0.045 : (sprinting ? 0.14 : 0.08), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    n.connect(f); f.connect(g); g.connect(audioCtx.destination); n.start(now);
  }

  function playCreak(low = false) {
    if (!audioCtx || isMuted) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(low ? 95 : 180, now);
    osc.frequency.exponentialRampToValueAtTime(low ? 55 : 115, now + 0.32);
    const f = audioCtx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 260;
    const g = audioCtx.createGain(); g.gain.setValueAtTime(0.06, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(f); f.connect(g); g.connect(audioCtx.destination); osc.start(now); osc.stop(now + 0.36);
  }

  function playSlamTrap() {
    if (!audioCtx || isMuted) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator(); osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now); osc.frequency.exponentialRampToValueAtTime(28, now + 0.7);
    const g = audioCtx.createGain(); g.gain.setValueAtTime(0.45, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    osc.connect(g); g.connect(audioCtx.destination); osc.start(now); osc.stop(now + 0.9);
  }

  function playRadioChatter() {
    if (!audioCtx || isMuted) return;
    const now = audioCtx.currentTime;
    const len = Math.floor(audioCtx.sampleRate * 0.28);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (Math.sin(i * 0.08) > 0 ? 0.7 : 0.25);
    const s = audioCtx.createBufferSource(); s.buffer = buf;
    const bp = audioCtx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1350; bp.Q.value = 2;
    const g = audioCtx.createGain(); g.gain.setValueAtTime(0.08, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    s.connect(bp); bp.connect(g); g.connect(audioCtx.destination); s.start(now);
  }

  const canvas = document.getElementById('game-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x16140b);
  scene.fog = new THREE.FogExp2(0x1a170c, 0.068);

  const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 60);
  camera.rotation.order = 'YXZ';
  camera.position.set(5 * TILE_SIZE, STAND_HEIGHT, 5 * TILE_SIZE);
  let yaw = Math.PI, pitch = -0.12;

  scene.add(new THREE.AmbientLight(0xd9c982, 0.52));

  const mapW = MAP[0].length * TILE_SIZE;
  const mapH = MAP.length * TILE_SIZE;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(mapW, mapH), new THREE.MeshStandardMaterial({ map: makeCarpetTexture(), roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(mapW / 2 - TILE_SIZE / 2, 0, mapH / 2 - TILE_SIZE / 2); scene.add(floor);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(mapW, mapH), new THREE.MeshStandardMaterial({ map: makeCeilingTexture(), roughness: 0.9 }));
  ceiling.rotation.x = Math.PI / 2; ceiling.position.set(mapW / 2 - TILE_SIZE / 2, WALL_HEIGHT, mapH / 2 - TILE_SIZE / 2); scene.add(ceiling);

  const wallGeo = new THREE.BoxGeometry(TILE_SIZE, WALL_HEIGHT, TILE_SIZE);
  const wallMat = new THREE.MeshStandardMaterial({ map: makeWallpaperTexture(), roughness: 0.85, metalness: 0.05 });
  const panelGeo = new THREE.PlaneGeometry(1.6, 0.65);
  const lights = [];

  for (let z = 0; z < MAP.length; z++) {
    for (let x = 0; x < MAP[z].length; x++) {
      const wx = x * TILE_SIZE, wz = z * TILE_SIZE;
      if (MAP[z][x] === 1) {
        const wall = new THREE.Mesh(wallGeo, wallMat); wall.position.set(wx, WALL_HEIGHT / 2, wz); scene.add(wall);
      } else if ((x + z) % 2 === 0) {
        const isFlicker = (x === 3 && z === 5) || (x === 7 && z === 4) || (x === 5 && z === 8);
        const panelMat = new THREE.MeshBasicMaterial({ color: 0xf7f1c6 });
        const panel = new THREE.Mesh(panelGeo, panelMat); panel.rotation.x = Math.PI / 2; panel.position.set(wx, WALL_HEIGHT - 0.02, wz); scene.add(panel);
        if (x % 2 === 1 && z % 2 === 1) {
          const light = new THREE.PointLight(0xf3e8a6, 1.35, 13, 1.4); light.position.set(wx, WALL_HEIGHT - 0.35, wz); scene.add(light);
          lights.push({ light, panelMat, baseIntensity: 1.35, flicker: isFlicker, seed: Math.random() * 100 });
        }
      }
    }
  }

  // Initialize seamless Room 1 right inside the same 3D scene
  const room1 = window.initRoom1({
    scene,
    makeWoodTexture,
    playCreak,
    playSlamTrap,
    playRadioChatter,
    get audioCtx() { return audioCtx; },
    isMuted: () => isMuted
  });

  function isWallAtMaze(x, z) {
    if (room1.isHatchOpenAndCrouchedAtDoor(x, z, isCrouching)) return false;
    const gx = Math.round(x / TILE_SIZE), gz = Math.round(z / TILE_SIZE);
    if (gz < 0 || gz >= MAP.length || gx < 0 || gx >= MAP[0].length) return true;
    return MAP[gz][gx] === 1;
  }

  function canMoveTo(x, z) {
    if (x > 65) return room1.checkRoomCollision(x, z, PLAYER_RADIUS, isCrouching);
    return !isWallAtMaze(x - PLAYER_RADIUS, z - PLAYER_RADIUS) &&
           !isWallAtMaze(x + PLAYER_RADIUS, z - PLAYER_RADIUS) &&
           !isWallAtMaze(x - PLAYER_RADIUS, z + PLAYER_RADIUS) &&
           !isWallAtMaze(x + PLAYER_RADIUS, z + PLAYER_RADIUS);
  }

  const raycaster = new THREE.Raycaster();
  const centerVec = new THREE.Vector2(0, 0);
  const promptEl = document.getElementById('prompt');
  const crosshair = document.getElementById('crosshair');

  function getTargetInteractable(sx = null, sy = null) {
    const v = sx !== null ? new THREE.Vector2((sx / window.innerWidth) * 2 - 1, -(sy / window.innerHeight) * 2 + 1) : centerVec;
    raycaster.setFromCamera(v, camera);
    const hits = raycaster.intersectObjects(room1.interactables, false);
    return (hits.length > 0 && hits[0].distance < 3.4) ? hits[0].object.userData.interact : null;
  }

  window.addEventListener('mousedown', () => {
    if (!isPlaying || touchEnabled || document.pointerLockElement !== canvas) return;
    const t = getTargetInteractable();
    if (t) room1.triggerInteract(t);
  });
  window.addEventListener('touchstart', (e) => {
    if (!isPlaying || !touchEnabled || e.target.closest('#dpad, .action-btn, .hud-btn')) return;
    const touch = e.changedTouches[0];
    const t = getTargetInteractable(touch.clientX, touch.clientY);
    if (t) room1.triggerInteract(t);
  }, { passive: true });

  const keys = { up: false, down: false, left: false, right: false, sprint: false };
  const touchMove = { up: false, down: false, left: false, right: false };
  let touchSprint = false;
  const crouchBtn = document.getElementById('crouch-btn');
  function toggleCrouch() { isCrouching = !isCrouching; crouchBtn.classList.toggle('active', isCrouching); }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = true;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = true;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.sprint = true;
    if (e.code === 'KeyC' && !e.repeat) toggleCrouch();
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = false;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = false;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.sprint = false;
  });
  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== canvas) return;
    yaw -= e.movementX * 0.0022;
    pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, pitch - e.movementY * 0.0022));
  });

  const overlay = document.getElementById('overlay'), enterBtn = document.getElementById('enter-btn');
  const touchControls = document.getElementById('touch-controls'), touchToggle = document.getElementById('touch-toggle');
  const muteBtn = document.getElementById('mute-btn'), sprintBtn = document.getElementById('sprint-btn');
  function updateTouchUI() { touchControls.classList.toggle('visible', touchEnabled && isPlaying); touchToggle.classList.toggle('active', touchEnabled); }

  enterBtn.addEventListener('click', () => {
    initAudio(); isPlaying = true; overlay.style.display = 'none'; crosshair.style.display = 'block';
    updateTouchUI(); if (!touchEnabled && canvas.requestPointerLock) canvas.requestPointerLock();
  });
  document.addEventListener('pointerlockchange', () => {
    if (!touchEnabled && document.pointerLockElement !== canvas && isPlaying) {
      isPlaying = false; overlay.style.display = 'flex'; crosshair.style.display = 'none';
      enterBtn.textContent = 'RESUME'; updateTouchUI();
    }
  });
  touchToggle.addEventListener('click', (e) => { e.stopPropagation(); touchEnabled = !touchEnabled; updateTouchUI(); });
  muteBtn.addEventListener('click', (e) => {
    e.stopPropagation(); isMuted = !isMuted; muteBtn.textContent = isMuted ? 'SFX: OFF' : 'SFX: ON';
    if (humGain && audioCtx) humGain.gain.setTargetAtTime(isMuted ? 0 : 0.045, audioCtx.currentTime, 0.05);
  });

  const dpad = document.getElementById('dpad');
  const dpadBtns = { up: dpad.querySelector('[data-dir="up"]'), down: dpad.querySelector('[data-dir="down"]'), left: dpad.querySelector('[data-dir="left"]'), right: dpad.querySelector('[data-dir="right"]') };
  let dpadTouchId = null;
  function clearDpad() { touchMove.up = touchMove.down = touchMove.left = touchMove.right = false; Object.values(dpadBtns).forEach(b => b.classList.remove('active')); }
  function updateDpad(cx, cy) {
    const r = dpad.getBoundingClientRect(), dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2), dz = 14;
    touchMove.up = dy < -dz; touchMove.down = dy > dz; touchMove.left = dx < -dz; touchMove.right = dx > dz;
    dpadBtns.up.classList.toggle('active', touchMove.up); dpadBtns.down.classList.toggle('active', touchMove.down);
    dpadBtns.left.classList.toggle('active', touchMove.left); dpadBtns.right.classList.toggle('active', touchMove.right);
  }
  dpad.addEventListener('touchstart', (e) => { e.preventDefault(); if (dpadTouchId !== null) return; dpadTouchId = e.changedTouches[0].identifier; updateDpad(e.changedTouches[0].clientX, e.changedTouches[0].clientY); }, { passive: false });
  dpad.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === dpadTouchId) { updateDpad(t.clientX, t.clientY); break; } }, { passive: false });
  dpad.addEventListener('touchend', (e) => { for (const t of e.changedTouches) if (t.identifier === dpadTouchId) { dpadTouchId = null; clearDpad(); break; } });
  dpad.addEventListener('touchcancel', (e) => { for (const t of e.changedTouches) if (t.identifier === dpadTouchId) { dpadTouchId = null; clearDpad(); break; } });

  const lookZone = document.getElementById('look-zone');
  let lookId = null, lx = 0, ly = 0;
  lookZone.addEventListener('touchstart', (e) => { e.preventDefault(); if (lookId !== null) return; lookId = e.changedTouches[0].identifier; lx = e.changedTouches[0].clientX; ly = e.changedTouches[0].clientY; }, { passive: false });
  lookZone.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === lookId) { yaw -= (t.clientX - lx) * 0.0045; pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, pitch - (t.clientY - ly) * 0.0045)); lx = t.clientX; ly = t.clientY; break; } }, { passive: false });
  lookZone.addEventListener('touchend', (e) => { for (const t of e.changedTouches) if (t.identifier === lookId) { lookId = null; break; } });
  lookZone.addEventListener('touchcancel', (e) => { for (const t of e.changedTouches) if (t.identifier === lookId) { lookId = null; break; } });

  sprintBtn.addEventListener('touchstart', (e) => { e.preventDefault(); touchSprint = !touchSprint; sprintBtn.classList.toggle('active', touchSprint); }, { passive: false });
  crouchBtn.addEventListener('touchstart', (e) => { e.preventDefault(); toggleCrouch(); }, { passive: false });
  window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });

  let lastTime = performance.now(), bobTimer = 0, lastStepSin = 0, currentHeight = STAND_HEIGHT;
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) / 1000, 0.05); lastTime = now;
    const tSec = now * 0.001;
    for (const l of lights) {
      if (l.flicker) {
        const wave = Math.sin(tSec * 24 + l.seed) * Math.sin(tSec * 7.3 + l.seed);
        const dim = wave > 0.65 ? 0.25 : 1.0;
        l.light.intensity = l.baseIntensity * dim;
        l.panelMat.color.setHex(dim < 1 ? 0x6b6548 : 0xf7f1c6);
      }
    }

    room1.update(dt, tSec, buzzGain);

    if (isPlaying) {
      room1.handleTransition(camera, isCrouching);
      const forward = (keys.up || touchMove.up ? 1 : 0) - (keys.down || touchMove.down ? 1 : 0);
      const strafe = (keys.right || touchMove.right ? 1 : 0) - (keys.left || touchMove.left ? 1 : 0);
      const sprinting = !isCrouching && (keys.sprint || touchSprint);
      const speed = isCrouching ? CROUCH_SPEED : (sprinting ? SPRINT_SPEED : WALK_SPEED);
      const inTunnel = camera.position.x > 65 && camera.position.z < 28.9;
      currentHeight += ((inTunnel ? CROUCH_HEIGHT : (isCrouching ? CROUCH_HEIGHT : STAND_HEIGHT)) - currentHeight) * Math.min(1, dt * 10);

      if (forward !== 0 || strafe !== 0) {
        const len = Math.hypot(forward, strafe), nf = forward / len, ns = strafe / len;
        const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
        const vx = (-sinY * nf + cosY * ns) * speed * dt, vz = (-cosY * nf - sinY * ns) * speed * dt;
        if (canMoveTo(camera.position.x + vx, camera.position.z)) camera.position.x += vx;
        if (canMoveTo(camera.position.x, camera.position.z + vz)) camera.position.z += vz;
        bobTimer += dt * (isCrouching ? 6 : (sprinting ? 12.5 : 8.5));
        const stepSin = Math.sin(bobTimer);
        if (stepSin < -0.7 && lastStepSin >= -0.7) playFootstep(sprinting);
        lastStepSin = stepSin;
        camera.position.y = currentHeight + Math.abs(stepSin) * (isCrouching ? 0.025 : 0.055);
      } else {
        camera.position.y += (currentHeight - camera.position.y) * Math.min(1, dt * 8);
      }
      camera.rotation.y = yaw; camera.rotation.x = pitch;

      const target = getTargetInteractable();
      crosshair.classList.toggle('interactive', !!target);
      const msg = room1.getPrompt(target);
      if (msg) { promptEl.textContent = msg; promptEl.classList.add('visible'); }
      else { promptEl.classList.remove('visible'); }
    }
    renderer.render(scene, camera);
  }
  updateTouchUI();
  requestAnimationFrame(animate);
})();
</script>
</body>
</html>
