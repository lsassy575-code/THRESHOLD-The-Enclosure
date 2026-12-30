// room1.js — Seamless Room 01 module ("The Enclosure")
// Two-way live 3D RenderTarget portal + inner-pen-only FEED button + tunnel drop-in ceiling portal
// + live Overseer Floor (Room 4) skylight portal + auto-snap climbable rope escape + tunnel-linked shadow creature
// + ordered Overseer release sequence + temporary-enlargement sheep shrink after 5 feeds + stats for Room 4
// + buried human skulls & leaning skeleton by the feed station
// + redesigned hunched shadow creature that dashes for Door 2 from either Room 1 or Room 4 exit
window.initRoom1 = function (ctx) {
  const {
    scene,
    makeWoodTexture,
    playCreak,
    playSlamTrap,
    playRadioChatter,
    isMuted,
    onCreatureDash,
    onEscapeToRoom4,
    onFliesEnterTunnel
  } = ctx;

  function getAudioCtx() {
    return ctx.audioCtx;
  }

  const HATCH_WORLD_X = 20;
  const HATCH_WORLD_Z = 22.0;
  const TUNNEL_ORIGIN_X = 80;
  const TUNNEL_ORIGIN_Z = 22.0;
  const RITUAL_CX = 80;
  const RITUAL_CZ = 34.0;
  const INNER_FENCE_R = 2.6;
  const OUTER_FENCE_R = 4.05;
  const ROOM_WALL_R = 6.2;
  const tunnelW = 1.65;
  const tunnelH = 1.28;
  const tunnelLen = 7.6;
  const roomH = 4.6;
  const STAND_Y = 1.65;

  // Coordinates of Room 3's tunnel end (for the ceiling drop-in portal view)
  const R3_TUNNEL_END_X = 220.6;
  const R3_TUNNEL_Z = 29.0; // realDoorZ for REAL_DOOR_INDEX = 7 (20 + 4.2 + 1 * 4.8)

  // Coordinates of Room 4 (Overseer Floor) for the skylight portal view
  const ROOM4_CX = 270.0;
  const ROOM4_CZ = 34.0;

  // Fast sheep lifecycle timings (~42s to skylight open, 26s hazmat/rope-climb window)
  const DECAY_TIME_SCALE = 1.0;
  const T_STARVE = 18;    // 0 -> 18s: starving to 0% health
  const T_SIDE = 22;      // 18 -> 22s: tips onto side (4s)
  const T_BACK = 26;      // 22 -> 26s: rolls onto back (4s)
  const T_SWARM = 38;     // 26 -> 38s: flies swarm & sheep turns black (12s)
  const T_DISPERSE = 42;  // 38 -> 42s: flies fly up into ceiling portal & skeleton reveals (4s)
  const T_HAZMAT = 68;    // 42 -> 68s: lower sheep -> retract rope -> seal hatch -> release

  // Temporary enlargement wear-off (feeding 5+ times reveals the sheep is originally tiny!)
  const SHRINK_FEED_THRESHOLD = 5;
  const SHEEP_MINI_SCALE = 0.26;
  let sheepScale = 1.0;
  let sheepShrank = false;

  let hatchOpen = false;
  let hatchAngle = 0;
  let hatchTargetAngle = 0;

  const DOOR_OPEN_ANGLE = -Math.PI * 0.48;
  const DOOR_SEALED_ANGLE = 0;
  let trapDoorClosed = false;
  let trapDoorAngle = DOOR_OPEN_ANGLE;
  let trapDoorTargetAngle = DOOR_OPEN_ANGLE;

  let playerInsideRing = false;
  let playerInInnerPen = false;
  let trappedElapsed = 0;
  let cyclePhase = 'alive'; // alive | dying_side | dying_back | swarm | disperse | hazmat
  let radioBeepTimer = 0;
  let bleatTimer = 2.2;
  let messageText = '';
  let messageTimer = 0;

  // Rope climb / fall state (for inner-pen escape up to Room 4)
  let isClimbingRope = false;
  let isFallingFromRope = false;
  let climbY = STAND_Y;
  let fallVelY = 0;
  let ropeSnapped = false;
  let activeCameraRef = null;
  let playedRetractSound = false;
  let playedSealSound = false;

  // Track one-shot sound triggers per cycle
  let playedCollapseSound = false;
  let playedScatterSound = false;
  let activeSheep = null;

  // False-objective FEED mechanic state + Experiment stats for Room 4
  let sheepEatTimer = 0;
  let feedCount = 0;
  let starveWaitSec = 0;
  let starveWaitLocked = false;
  const pellets = [];

  // Tunnel-linked creature state (STRICTLY ONE-TIME)
  let creatureArmed = false;
  let creatureFinishing = false;
  let creatureFinishTimer = 0;
  let creatureDone = false;
  let playerTunnelZ = 28.5;
  let dashStartX = 18.8;
  let dashStartZ = 14.5;
  let dashDuration = 0.75;

  // Internal fly swarm audio nodes
  let flyNodes = null;

  // ---------------------------------------------------------------------------
  // Procedural Sound Effects (uses live audioCtx + mute button)
  // ---------------------------------------------------------------------------
  function playSheepBleat(dying = false) {
    const audioCtx = getAudioCtx();
    if (!audioCtx || isMuted()) return;
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const now = audioCtx.currentTime;

    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const lfo = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    const g = audioCtx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    // Higher pitch if the sheep has shrunk back to mini lamb size
    const pitchMult = sheepShrank ? 1.55 : 1.0;
    const baseFreq = (dying ? 205 : (310 + Math.random() * 55)) * pitchMult;
    osc1.frequency.setValueAtTime(baseFreq, now);
    osc1.frequency.exponentialRampToValueAtTime(dying ? 90 * pitchMult : baseFreq * 0.86, now + (dying ? 1.5 : 0.55));
    osc2.frequency.setValueAtTime(baseFreq * 1.98, now);
    osc2.frequency.exponentialRampToValueAtTime(dying ? 175 * pitchMult : baseFreq * 1.7, now + (dying ? 1.5 : 0.55));

    lfo.frequency.value = dying ? 6.5 : 15.5;
    lfoGain.gain.value = dying ? 18 : 28;
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);

    filter.type = 'bandpass';
    filter.frequency.value = (dying ? 480 : 880) * (sheepShrank ? 1.35 : 1.0);
    filter.Q.value = 1.9;

    const dur = dying ? 1.55 : 0.58;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(dying ? 0.16 : 0.14, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(audioCtx.destination);
    osc1.start(now); osc2.start(now); lfo.start(now);
    osc1.stop(now + dur + 0.06); osc2.stop(now + dur + 0.06); lfo.stop(now + dur + 0.06);
  }

  function playShrinkSfx() {
    const audioCtx = getAudioCtx();
    if (!audioCtx || isMuted()) return;
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 1.15);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + 1.25);
  }

  function ensureFlyNodes() {
    const audioCtx = getAudioCtx();
    if (!audioCtx || flyNodes) return;
    const master = audioCtx.createGain();
    master.gain.value = 0;
    master.connect(audioCtx.destination);

    const f1 = audioCtx.createOscillator();
    const f1g = audioCtx.createGain();
    f1.type = 'sawtooth';
    f1.frequency.value = 175;
    f1g.gain.value = 0;
    f1.connect(f1g); f1g.connect(master);
    f1.start();

    const f2 = audioCtx.createOscillator();
    const f2g = audioCtx.createGain();
    f2.type = 'sawtooth';
    f2.frequency.value = 212;
    f2g.gain.value = 0;
    f2.connect(f2g); f2g.connect(master);
    f2.start();

    const len = audioCtx.sampleRate * 2;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const noise = audioCtx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 195;
    bp.Q.value = 4.5;
    const ng = audioCtx.createGain();
    ng.gain.value = 0;
    noise.connect(bp); bp.connect(ng); ng.connect(master);
    noise.start();

    flyNodes = { master, f1, f1g, f2, f2g, bp, ng };
  }

  function updateFlyAudio(activeCount, tSec, muted) {
    const audioCtx = getAudioCtx();
    if (!audioCtx) return;
    ensureFlyNodes();
    if (!flyNodes) return;
    const now = audioCtx.currentTime;
    if (muted || activeCount <= 0) {
      flyNodes.master.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    flyNodes.master.gain.setTargetAtTime(1.0, now, 0.08);
    flyNodes.f1.frequency.setTargetAtTime(168 + Math.sin(tSec * 9.3) * 18, now, 0.04);
    flyNodes.f1g.gain.setTargetAtTime(activeCount >= 1 ? 0.032 : 0, now, 0.1);
    flyNodes.f2.frequency.setTargetAtTime(208 + Math.cos(tSec * 12.1) * 24, now, 0.04);
    flyNodes.f2g.gain.setTargetAtTime(activeCount >= 2 ? 0.03 : 0, now, 0.1);
    const swarmP = Math.max(0, Math.min(1, (activeCount - 3) / (FLY_COUNT - 3)));
    flyNodes.bp.frequency.setTargetAtTime(185 + swarmP * 140 + Math.sin(tSec * 6.0) * 15, now, 0.1);
    flyNodes.ng.gain.setTargetAtTime(Math.pow(swarmP, 1.35) * 0.22, now, 0.15);
  }

  function playFeedBeep() {
    const audioCtx = getAudioCtx();
    if (!audioCtx || isMuted()) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.07);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + 0.24);
  }

  function playHeavyThud() {
    const audioCtx = getAudioCtx();
    if (!audioCtx || isMuted()) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(85, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.45);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + 0.52);
  }

  function playRopeSnap() {
    const audioCtx = getAudioCtx();
    if (!audioCtx || isMuted()) return;
    const now = audioCtx.currentTime;
    const len = Math.floor(audioCtx.sampleRate * 0.16);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.2));
    const src = audioCtx.createBufferSource(); src.buffer = buf;
    const hp = audioCtx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(hp); hp.connect(g); g.connect(audioCtx.destination);
    src.start(now);
  }

  function playFliesScatter() {
    const audioCtx = getAudioCtx();
    if (!audioCtx || isMuted()) return;
    const now = audioCtx.currentTime;
    const len = Math.floor(audioCtx.sampleRate * 0.65);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    const src = audioCtx.createBufferSource(); src.buffer = buf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(350, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.6);
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    src.connect(filter); filter.connect(g); g.connect(audioCtx.destination);
    src.start(now);
  }

  function playOverlordDrone() {
    const audioCtx = getAudioCtx();
    if (!audioCtx || isMuted()) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(52, now);
    osc.frequency.linearRampToValueAtTime(48, now + 3.0);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.8);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.2);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + 3.3);
  }

  function playCreatureGlimpseSfx() {
    const audioCtx = getAudioCtx();
    if (!audioCtx || isMuted()) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(88, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.45);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + 0.5);
  }

  // ---------------------------------------------------------------------------
  // Helper: Canvas sign texture
  // ---------------------------------------------------------------------------
  function makeSignTexture(line1, line2, bg = '#2b2416', fg = '#f2e49e') {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 192;
    const ctx2 = c.getContext('2d');
    ctx2.fillStyle = bg;
    ctx2.fillRect(0, 0, 512, 192);
    ctx2.strokeStyle = fg;
    ctx2.lineWidth = 8;
    ctx2.strokeRect(10, 10, 492, 172);
    ctx2.fillStyle = fg;
    ctx2.font = 'bold 34px Courier New, monospace';
    ctx2.textAlign = 'center';
    ctx2.textBaseline = 'middle';
    ctx2.fillText(line1, 256, 70);
    ctx2.font = 'bold 30px Courier New, monospace';
    ctx2.fillText(line2, 256, 126);
    return new THREE.CanvasTexture(c);
  }

  // ---------------------------------------------------------------------------
  // Hatch in the First Room Wall (Live 3D Portal into Room 01)
  // ---------------------------------------------------------------------------
  const woodMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#594025'), roughness: 0.9 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#332415'), roughness: 0.95 });

  const portalRT = new THREE.WebGLRenderTarget(512, 512);
  const portalCam = new THREE.PerspectiveCamera(68, 1.0, 0.1, 40);
  portalCam.position.set(TUNNEL_ORIGIN_X, 0.64, TUNNEL_ORIGIN_Z - 0.1);
  portalCam.lookAt(TUNNEL_ORIGIN_X, 0.64, RITUAL_CZ);

  const hatchRecess = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.24),
    new THREE.MeshBasicMaterial({ map: portalRT.texture })
  );
  hatchRecess.rotation.y = Math.PI;
  hatchRecess.position.set(HATCH_WORLD_X, 0.62, HATCH_WORLD_Z - 0.02);
  scene.add(hatchRecess);

  // ---------------------------------------------------------------------------
  // Exit Portal at the back of the tunnel (looks back into the main yellow maze)
  // ---------------------------------------------------------------------------
  const exitPortalRT = new THREE.WebGLRenderTarget(512, 512);
  const exitPortalCam = new THREE.PerspectiveCamera(72, tunnelW / tunnelH, 0.1, 40);
  exitPortalCam.position.set(HATCH_WORLD_X, 0.78, HATCH_WORLD_Z - 0.15);
  exitPortalCam.lookAt(HATCH_WORLD_X, 0.9, HATCH_WORLD_Z - 10);

  const tunnelExitPortal = new THREE.Mesh(
    new THREE.PlaneGeometry(tunnelW, tunnelH),
    new THREE.MeshBasicMaterial({ map: exitPortalRT.texture })
  );
  tunnelExitPortal.position.set(TUNNEL_ORIGIN_X, tunnelH / 2, TUNNEL_ORIGIN_Z - 0.38);
  scene.add(tunnelExitPortal);

  // ---------------------------------------------------------------------------
  // Tall Hunched Shadow Creature (jagged silhouette, claws, crooked head & spines)
  // ---------------------------------------------------------------------------
  const creatureGroup = new THREE.Group();
  const cMat = new THREE.MeshBasicMaterial({ color: 0x050404 });
  const cEdgeMat = new THREE.MeshBasicMaterial({ color: 0x171412 });

  // Narrow twisted pelvis & hunched ribcage
  const cPelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.28, 7), cMat);
  cPelvis.position.set(0, 1.04, 0);

  const cSpine = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.92, 6), cMat);
  cSpine.position.set(0, 1.48, -0.1);
  cSpine.rotation.x = -0.34;

  const cChest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.24), cMat);
  cChest.position.set(0, 1.82, -0.22);
  cChest.rotation.x = -0.28;

  // Jagged back spines protruding up the hunch
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.2 + (i % 2) * 0.12, 4), cMat);
    sp.position.set((i % 2 === 0 ? -0.04 : 0.04), 1.32 + i * 0.16, 0.04 - i * 0.04);
    sp.rotation.x = 0.72;
    creatureGroup.add(sp);
  }

  // Long crooked neck, distorted skull & gaping drooping jaw
  const cNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.42, 6), cMat);
  cNeck.position.set(0.02, 2.04, -0.34);
  cNeck.rotation.x = -0.58;
  cNeck.rotation.z = -0.16;

  const cHead = new THREE.Mesh(new THREE.SphereGeometry(0.165, 10, 10), cMat);
  cHead.scale.set(0.78, 1.32, 0.92);
  cHead.position.set(0.04, 2.18, -0.52);
  cHead.rotation.z = 0.24;

  const cJaw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.14), cEdgeMat);
  cJaw.position.set(0.05, 1.98, -0.54);
  cJaw.rotation.x = 0.35;

  // Subtle uneven horns/tendrils
  const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.36, 4), cMat);
  hornL.position.set(-0.07, 2.4, -0.5);
  hornL.rotation.set(0.2, 0, 0.45);
  const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.28, 4), cMat);
  hornR.position.set(0.13, 2.38, -0.49);
  hornR.rotation.set(-0.15, 0, -0.52);

  // Asymmetric tiny pinprick eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf5f0d5 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), eyeMat);
  eyeL.position.set(-0.01, 2.24, -0.66);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.023, 6, 6), eyeMat);
  eyeR.position.set(0.09, 2.19, -0.65);

  // Long double-jointed arms with splayed claws reaching near the carpet
  const cArmL = new THREE.Group();
  cArmL.position.set(-0.24, 1.84, -0.22);
  const uArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.82, 5), cMat);
  uArmL.position.set(-0.06, -0.38, -0.06);
  uArmL.rotation.z = 0.16;
  const fArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.014, 0.88, 5), cMat);
  fArmL.position.set(-0.12, -1.16, -0.18);
  fArmL.rotation.x = -0.22;
  for (let c = -1; c <= 1; c++) {
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.18, 4), cMat);
    claw.position.set(-0.12 + c * 0.03, -1.62, -0.28);
    claw.rotation.x = Math.PI + 0.35;
    cArmL.add(claw);
  }
  cArmL.add(uArmL, fArmL);

  const cArmR = new THREE.Group();
  cArmR.position.set(0.24, 1.84, -0.22);
  const uArmR = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.86, 5), cMat);
  uArmR.position.set(0.06, -0.4, -0.04);
  uArmR.rotation.z = -0.18;
  const fArmR = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.014, 0.92, 5), cMat);
  fArmR.position.set(0.14, -1.2, -0.16);
  fArmR.rotation.x = -0.18;
  for (let c = -1; c <= 1; c++) {
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.18, 4), cMat);
    claw.position.set(0.14 + c * 0.03, -1.68, -0.26);
    claw.rotation.x = Math.PI + 0.35;
    cArmR.add(claw);
  }
  cArmR.add(uArmR, fArmR);

  // Bent digitigrade legs
  const cLegL = new THREE.Group();
  const thighL = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.034, 0.62, 6), cMat);
  thighL.position.set(-0.12, 0.82, -0.06);
  thighL.rotation.x = -0.22;
  const shinL = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.02, 0.64, 6), cMat);
  shinL.position.set(-0.12, 0.31, 0.02);
  shinL.rotation.x = 0.24;
  cLegL.add(thighL, shinL);

  const cLegR = new THREE.Group();
  const thighR = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.034, 0.62, 6), cMat);
  thighR.position.set(0.12, 0.82, 0.04);
  thighR.rotation.x = -0.18;
  const shinR = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.02, 0.64, 6), cMat);
  shinR.position.set(0.12, 0.31, 0.06);
  shinR.rotation.x = 0.2;
  cLegR.add(thighR, shinR);

  creatureGroup.add(
    cPelvis, cSpine, cChest, cNeck, cHead, cJaw,
    hornL, hornR, eyeL, eyeR, cArmL, cArmR, cLegL, cLegR
  );
  creatureGroup.visible = false;
  scene.add(creatureGroup);

  const frameBarH = new THREE.BoxGeometry(1.38, 0.12, 0.14);
  const frameBarV = new THREE.BoxGeometry(0.12, 1.34, 0.14);
  const fTop = new THREE.Mesh(frameBarH, darkWoodMat); fTop.position.set(HATCH_WORLD_X, 1.27, HATCH_WORLD_Z - 0.05);
  const fBot = new THREE.Mesh(frameBarH, darkWoodMat); fBot.position.set(HATCH_WORLD_X, 0.04, HATCH_WORLD_Z - 0.05);
  const fL = new THREE.Mesh(frameBarV, darkWoodMat); fL.position.set(HATCH_WORLD_X - 0.63, 0.65, HATCH_WORLD_Z - 0.05);
  const fR = new THREE.Mesh(frameBarV, darkWoodMat); fR.position.set(HATCH_WORLD_X + 0.63, 0.65, HATCH_WORLD_Z - 0.05);
  scene.add(fTop, fBot, fL, fR);

  const hatchPivot = new THREE.Group();
  hatchPivot.position.set(HATCH_WORLD_X - 0.57, 0.63, HATCH_WORLD_Z - 0.08);
  const hatchDoor = new THREE.Mesh(new THREE.BoxGeometry(1.14, 1.16, 0.08), woodMat);
  hatchDoor.position.set(0.57, 0, 0);
  hatchDoor.userData = { interact: 'hatch' };
  const hatchKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xb89b4d, metalness: 0.7, roughness: 0.3 })
  );
  hatchKnob.position.set(1.0, 0, -0.07);
  hatchKnob.userData = { interact: 'hatch' };
  hatchPivot.add(hatchDoor, hatchKnob);
  scene.add(hatchPivot);

  // ---------------------------------------------------------------------------
  // Crouch Tunnel & Medieval Two-Fence Enclosure
  // ---------------------------------------------------------------------------
  const tunnelMat = new THREE.MeshStandardMaterial({ color: 0x3b311f, roughness: 1.0 });
  const tFloor = new THREE.Mesh(new THREE.PlaneGeometry(tunnelW, tunnelLen), tunnelMat);
  tFloor.rotation.x = -Math.PI / 2;
  tFloor.position.set(TUNNEL_ORIGIN_X, 0.01, TUNNEL_ORIGIN_Z + tunnelLen / 2 - 0.4);
  const tCeil = new THREE.Mesh(new THREE.PlaneGeometry(tunnelW, tunnelLen), tunnelMat);
  tCeil.rotation.x = Math.PI / 2;
  tCeil.position.set(TUNNEL_ORIGIN_X, tunnelH, TUNNEL_ORIGIN_Z + tunnelLen / 2 - 0.4);
  const tLeft = new THREE.Mesh(new THREE.PlaneGeometry(tunnelLen, tunnelH), tunnelMat);
  tLeft.rotation.y = Math.PI / 2;
  tLeft.position.set(TUNNEL_ORIGIN_X - tunnelW / 2, tunnelH / 2, TUNNEL_ORIGIN_Z + tunnelLen / 2 - 0.4);
  const tRight = new THREE.Mesh(new THREE.PlaneGeometry(tunnelLen, tunnelH), tunnelMat);
  tRight.rotation.y = -Math.PI / 2;
  tRight.position.set(TUNNEL_ORIGIN_X + tunnelW / 2, tunnelH / 2, TUNNEL_ORIGIN_Z + tunnelLen / 2 - 0.4);
  scene.add(tFloor, tCeil, tLeft, tRight);

  const roomWallMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#2e251a'), roughness: 0.96, side: THREE.BackSide });
  const roomFloorMat = new THREE.MeshStandardMaterial({ color: 0x3b3324, roughness: 1.0 });
  const roomFloor = new THREE.Mesh(new THREE.CircleGeometry(ROOM_WALL_R + 0.4, 32), roomFloorMat);
  roomFloor.rotation.x = -Math.PI / 2;
  roomFloor.position.set(RITUAL_CX, 0, RITUAL_CZ);
  const roomCeil = new THREE.Mesh(new THREE.CircleGeometry(ROOM_WALL_R + 0.4, 32), roomFloorMat);
  roomCeil.rotation.x = Math.PI / 2;
  roomCeil.position.set(RITUAL_CX, roomH, RITUAL_CZ);

  const halfGapAngle = Math.asin((tunnelW / 2) / ROOM_WALL_R);
  const mainWall = new THREE.Mesh(
    new THREE.CylinderGeometry(
      ROOM_WALL_R, ROOM_WALL_R, roomH,
      32, 1, true,
      Math.PI + halfGapAngle,
      Math.PI * 2 - halfGapAngle * 2
    ),
    roomWallMat
  );
  mainWall.position.set(RITUAL_CX, roomH / 2, RITUAL_CZ);

  const headerH = roomH - tunnelH;
  const tunnelHeader = new THREE.Mesh(
    new THREE.CylinderGeometry(
      ROOM_WALL_R, ROOM_WALL_R, headerH,
      6, 1, true,
      Math.PI - halfGapAngle,
      halfGapAngle * 2
    ),
    roomWallMat
  );
  tunnelHeader.position.set(RITUAL_CX, tunnelH + headerH / 2, RITUAL_CZ);

  scene.add(roomFloor, roomCeil, mainWall, tunnelHeader);

  // ---------------------------------------------------------------------------
  // Ceiling Portal #1: Black square showing inside of Room 3's crouch tunnel
  // ---------------------------------------------------------------------------
  const dropFrameMat = new THREE.MeshBasicMaterial({ color: 0x050404 });
  const dropFrame = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 1.52), dropFrameMat);
  dropFrame.rotation.x = Math.PI / 2;
  dropFrame.position.set(RITUAL_CX, roomH - 0.03, RITUAL_CZ + 1.35);
  scene.add(dropFrame);

  const dropPortalRT = new THREE.WebGLRenderTarget(512, 512);
  const dropPortalCam = new THREE.PerspectiveCamera(80, 1.0, 0.1, 25);
  dropPortalCam.position.set(R3_TUNNEL_END_X, 0.65, R3_TUNNEL_Z);
  dropPortalCam.lookAt(R3_TUNNEL_END_X - 10, 0.65, R3_TUNNEL_Z);

  const dropPortalRecess = new THREE.Mesh(
    new THREE.PlaneGeometry(1.26, 1.26),
    new THREE.MeshBasicMaterial({ map: dropPortalRT.texture, color: 0xffffff })
  );
  dropPortalRecess.rotation.x = Math.PI / 2;
  dropPortalRecess.position.set(RITUAL_CX, roomH - 0.04, RITUAL_CZ + 1.35);
  scene.add(dropPortalRecess);

  // ---------------------------------------------------------------------------
  // Ceiling Portal #2: Overseer Floor (Room 4) live view inside the skylight
  // ---------------------------------------------------------------------------
  const overseerPortalRT = new THREE.WebGLRenderTarget(512, 512);
  const overseerPortalCam = new THREE.PerspectiveCamera(78, 1.0, 0.1, 30);
  overseerPortalCam.position.set(ROOM4_CX, 0.35, ROOM4_CZ);
  overseerPortalCam.lookAt(ROOM4_CX, 3.2, ROOM4_CZ - 3.5);

  const sheepLight = new THREE.PointLight(0xffe9b5, 2.3, 18, 1.25);
  sheepLight.position.set(RITUAL_CX, 3.8, RITUAL_CZ);
  scene.add(sheepLight);

  function buildSheep() {
    const g = new THREE.Group();
    const wMat = new THREE.MeshStandardMaterial({ color: 0xe6e0cf, roughness: 0.98 });
    const sMat = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.9 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.72, 1.35), wMat);
    b.position.set(0, 0.85, 0);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.52), sMat);
    h.position.set(0, 1.12, -0.78);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.34), wMat);
    cap.position.set(0, 1.36, -0.7);
    [[-0.28, -0.42], [0.28, -0.42], [-0.28, 0.42], [0.28, 0.42]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 0.16), sMat);
      leg.position.set(lx, 0.275, lz);
      g.add(leg);
    });
    g.add(b, h, cap);
    return { group: g, body: b, head: h, woolMat: wMat };
  }

  const sheep1 = buildSheep();
  sheep1.group.position.set(RITUAL_CX, 0, RITUAL_CZ);
  scene.add(sheep1.group);
  activeSheep = sheep1;

  // Floating 3D Health Bar above the sheep
  const healthBarGroup = new THREE.Group();
  const hbBg = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.18, 0.04),
    new THREE.MeshBasicMaterial({ color: 0x1a1612 })
  );
  const hbFillMat = new THREE.MeshBasicMaterial({ color: 0x52c44d });
  const hbFill = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 0.11, 0.06),
    hbFillMat
  );
  healthBarGroup.add(hbBg, hbFill);
  healthBarGroup.position.set(RITUAL_CX, 2.05, RITUAL_CZ);
  scene.add(healthBarGroup);

  // False-Objective Sign
  const signTex = makeSignTexture('KEEP THE SHEEP ALIVE', '— FEED IT —');
  const signRadius = ROOM_WALL_R - 0.08;
  const signArc = 0.85;
  const signGeo = new THREE.CylinderGeometry(
    signRadius, signRadius, 1.05,
    24, 1, true,
    Math.PI - signArc / 2,
    signArc
  );
  signGeo.scale(-1, 1, 1);
  const signMesh = new THREE.Mesh(
    signGeo,
    new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
  );
  signMesh.position.set(RITUAL_CX, 3.85, RITUAL_CZ);
  scene.add(signMesh);

  // ---------------------------------------------------------------------------
  // Single-Sided Flat-Screen Food Dispenser (clickable from INNER pen only)
  // ---------------------------------------------------------------------------
  const dispenserGroup = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b3d40, metalness: 0.7, roughness: 0.3 });
  const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.25, 0.16), metalMat);
  dBody.position.y = 1.15;

  const feedScreenTex = makeSignTexture('PRESS', 'FEED', '#1a4220', '#b6ffb8');
  const feedScreenMat = new THREE.MeshBasicMaterial({
    map: feedScreenTex,
    color: 0x444444
  });

  const feedBtnMat = new THREE.MeshStandardMaterial({
    color: 0x2b332c,
    emissive: 0x000000,
    roughness: 0.4
  });

  // Inner-pen side (+Z, facing the sheep & trapped player)
  const feedBtnLabelInner = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.32), feedScreenMat);
  feedBtnLabelInner.position.set(0, 1.48, 0.09);

  const feedBtnInner = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.05), feedBtnMat);
  feedBtnInner.position.set(0, 1.12, 0.1);
  feedBtnInner.userData = { interact: 'feedBtn' };

  const dChute = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.22), metalMat);
  dChute.position.set(0, 0.74, 0.12);
  dChute.rotation.x = 0.55;

  dispenserGroup.add(dBody, dChute, feedBtnInner, feedBtnLabelInner);

  const FEEDER_ANG = Math.atan2(1.55, -2.48);
  const FEEDER_R = INNER_FENCE_R - 0.26; // sits flush against inside edge of the posts
  const FEEDER_ROT_Y = Math.atan2(-Math.sin(FEEDER_ANG), -Math.cos(FEEDER_ANG));
  const FEEDER_X = RITUAL_CX + Math.sin(FEEDER_ANG) * FEEDER_R;
  const FEEDER_Z = RITUAL_CZ + Math.cos(FEEDER_ANG) * FEEDER_R;

  dispenserGroup.position.set(FEEDER_X, 0, FEEDER_Z);
  dispenserGroup.rotation.y = FEEDER_ROT_Y;
  scene.add(dispenserGroup);

  const pelletGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
  const pelletMat = new THREE.MeshStandardMaterial({ color: 0xc49a45, roughness: 0.9 });
  function spawnFoodPellets() {
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(pelletGeo, pelletMat);
      m.position.set(
        RITUAL_CX + Math.sin(FEEDER_ANG) * (FEEDER_R - 0.3) + (Math.random() - 0.5) * 0.14,
        0.78,
        RITUAL_CZ + Math.cos(FEEDER_ANG) * (FEEDER_R - 0.3)
      );
      scene.add(m);
      pellets.push({
        mesh: m,
        vx: (-0.85 - Math.random() * 0.65),
        vy: (1.2 + Math.random() * 0.8),
        vz: (1.6 + Math.random() * 0.7),
        life: 1.4
      });
    }
  }

  // Sheep skeleton reveal
  const skeletonGroup = new THREE.Group();
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xf4f2e8,
    roughness: 0.55,
    transparent: true,
    opacity: 1
  });
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 8), boneMat);
  spine.rotation.x = Math.PI / 2; spine.position.set(0, 0.26, 0);
  skeletonGroup.add(spine);
  for (let i = -3; i <= 3; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.032, 6, 12, Math.PI * 1.45), boneMat);
    rib.position.set(0, 0.32, i * 0.14);
    rib.rotation.z = -Math.PI * 0.22;
    skeletonGroup.add(rib);
  }
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.44), boneMat);
  skull.position.set(0, 0.28, -0.76);
  skeletonGroup.add(skull);
  [[-0.28, -0.4], [0.28, -0.4], [-0.28, 0.4], [0.28, 0.4]].forEach(([lx, lz]) => {
    const boneLeg = new THREE.CylinderGeometry(0.04, 0.04, 0.52, 6);
    const legMesh = new THREE.Mesh(boneLeg, boneMat);
    legMesh.position.set(lx, 0.48, lz);
    skeletonGroup.add(legMesh);
  });
  skeletonGroup.position.set(RITUAL_CX, 0, RITUAL_CZ);
  skeletonGroup.visible = false;
  scene.add(skeletonGroup);

  // ---------------------------------------------------------------------------
  // Human Remains (separate material so they never fade with the sheep bones)
  // ---------------------------------------------------------------------------
  const oldBoneMat = new THREE.MeshStandardMaterial({ color: 0xd6cfb8, roughness: 0.85 });
  const eyeSocketMat = new THREE.MeshBasicMaterial({ color: 0x18130e });

  function makeHumanSkull() {
    const g = new THREE.Group();
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 10), oldBoneMat);
    cranium.scale.set(0.92, 1.0, 1.08);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.14), oldBoneMat);
    jaw.position.set(0, -0.09, 0.06);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), eyeSocketMat);
    eyeL.position.set(-0.048, -0.015, 0.13);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), eyeSocketMat);
    eyeR.position.set(0.048, -0.015, 0.13);
    g.add(cranium, jaw, eyeL, eyeR);
    return g;
  }

  // Half-buried human skulls dug into the dirt floor (inner pen & outer ring)
  const skullSpots = [
    [RITUAL_CX - 1.35, RITUAL_CZ + 0.85, 0.03, 0.4, -0.35, 0.25],
    [RITUAL_CX + 1.15, RITUAL_CZ + 1.25, 0.02, -0.25, 1.1, -0.4],
    [RITUAL_CX - 0.65, RITUAL_CZ - 1.45, 0.04, 0.15, 2.3, 0.3],
    [RITUAL_CX + 2.85, RITUAL_CZ + 1.75, 0.03, -0.3, -1.4, 0.2],
    [RITUAL_CX - 3.1,  RITUAL_CZ - 0.95, 0.02, 0.35, 0.7, -0.3],
    [RITUAL_CX + 0.35, RITUAL_CZ + 3.15, 0.04, -0.2, 2.9, 0.15]
  ];
  skullSpots.forEach(([sx, sz, sy, rx, ry, rz]) => {
    const sk = makeHumanSkull();
    sk.position.set(sx, sy, sz);
    sk.rotation.set(rx, ry, rz);
    scene.add(sk);
  });

  // Human skeleton slumped/leaning against the feed station
  const feederSkeleton = new THREE.Group();
  const hPelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.18), oldBoneMat);
  hPelvis.position.set(0, 0.1, 0.16);
  const hSpine = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.62, 7), oldBoneMat);
  hSpine.position.set(0, 0.42, 0.06);
  hSpine.rotation.x = 0.22; // leans back against dispenser
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.14 - i * 0.012, 0.018, 6, 10, Math.PI * 1.35), oldBoneMat);
    rib.position.set(0, 0.36 + i * 0.085, 0.11 - i * 0.015);
    rib.rotation.x = Math.PI / 2 + 0.22;
    rib.rotation.z = Math.PI * 0.18;
    feederSkeleton.add(rib);
  }
  const hSkull = makeHumanSkull();
  hSkull.position.set(0.02, 0.84, 0.01);
  hSkull.rotation.set(0.32, 0.18, -0.14);

  // Arms slumped down to the floor
  const hArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.56, 6), oldBoneMat);
  hArmL.position.set(-0.22, 0.38, 0.14);
  hArmL.rotation.set(-0.2, 0, 0.22);
  const hArmR = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.56, 6), oldBoneMat);
  hArmR.position.set(0.22, 0.38, 0.16);
  hArmR.rotation.set(-0.25, 0, -0.2);

  // Legs stretched forward along the ground
  const hLegL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.72, 6), oldBoneMat);
  hLegL.position.set(-0.12, 0.07, 0.52);
  hLegL.rotation.x = Math.PI / 2;
  hLegL.rotation.z = 0.14;
  const hLegR = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.72, 6), oldBoneMat);
  hLegR.position.set(0.14, 0.07, 0.5);
  hLegR.rotation.x = Math.PI / 2;
  hLegR.rotation.z = -0.22;

  feederSkeleton.add(hPelvis, hSpine, hSkull, hArmL, hArmR, hLegL, hLegR);
  // Placed right against the side/front base of the feed station
  feederSkeleton.position.set(
    RITUAL_CX + Math.sin(FEEDER_ANG) * (FEEDER_R - 0.22),
    0,
    RITUAL_CZ + Math.cos(FEEDER_ANG) * (FEEDER_R - 0.22)
  );
  feederSkeleton.rotation.y = FEEDER_ROT_Y;
  scene.add(feederSkeleton);

  // Flies swarm
  const FLY_COUNT = 140;
  const flyGeo = new THREE.BoxGeometry(0.055, 0.035, 0.055);
  const flyMat = new THREE.MeshBasicMaterial({ color: 0x050505 });
  const flies = [];
  for (let i = 0; i < FLY_COUNT; i++) {
    const m = new THREE.Mesh(flyGeo, flyMat);
    m.visible = false;
    scene.add(m);
    flies.push({
      mesh: m,
      radius: 0.35 + Math.random() * 0.9,
      height: 0.15 + Math.random() * 0.85,
      speed: 2.5 + Math.random() * 4.5,
      phase: Math.random() * Math.PI * 2
    });
  }

  // Overlords & Live Skylight Portal Rig (leads up into Room 4)
  const overlordGroup = new THREE.Group();
  overlordGroup.visible = false;

  const brightBeam = new THREE.Mesh(
    new THREE.ConeGeometry(2.8, 5.2, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, side: THREE.DoubleSide })
  );
  brightBeam.position.set(RITUAL_CX, 2.5, RITUAL_CZ);
  overlordGroup.add(brightBeam);

  const skylightRing = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 2.1, 24),
    new THREE.MeshBasicMaterial({ color: 0x161412, side: THREE.DoubleSide })
  );
  skylightRing.rotation.x = Math.PI / 2;
  skylightRing.position.set(RITUAL_CX, roomH - 0.04, RITUAL_CZ);
  overlordGroup.add(skylightRing);

  const overseerPortalRecess = new THREE.Mesh(
    new THREE.CircleGeometry(1.78, 24),
    new THREE.MeshBasicMaterial({ map: overseerPortalRT.texture, color: 0xffffff, side: THREE.DoubleSide })
  );
  overseerPortalRecess.rotation.x = Math.PI / 2;
  overseerPortalRecess.position.set(RITUAL_CX, roomH - 0.05, RITUAL_CZ);
  overlordGroup.add(overseerPortalRecess);

  const silMat = new THREE.MeshBasicMaterial({ color: 0x090806 });
  function makeOverlord(ox, oz) {
    const w = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.92, 0.34), silMat);
    torso.position.y = 0.85;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), silMat);
    head.position.y = 1.52;
    w.add(torso, head);
    w.position.set(RITUAL_CX + ox, 3.82, RITUAL_CZ + oz);
    return w;
  }
  overlordGroup.add(makeOverlord(-0.82, -0.35), makeOverlord(0.82, 0.35));

  const rope = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 4.5, 8),
    new THREE.MeshBasicMaterial({ color: 0xd4be8a })
  );
  rope.position.set(RITUAL_CX, 2.7, RITUAL_CZ);
  rope.userData = { interact: 'climbRope' };
  const ropeHitbox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 4.5, 8),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  ropeHitbox.position.set(RITUAL_CX, 2.7, RITUAL_CZ);
  ropeHitbox.userData = { interact: 'climbRope' };
  overlordGroup.add(rope, ropeHitbox);
  scene.add(overlordGroup);

  const sheep2 = buildSheep();
  sheep2.group.position.set(RITUAL_CX, 3.6, RITUAL_CZ);
  sheep2.group.visible = false;
  scene.add(sheep2.group);

  // Inner & outer wooden poles
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.14, 2.15, 8);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const pole = new THREE.Mesh(poleGeo, woodMat);
    pole.position.set(RITUAL_CX + Math.cos(a) * INNER_FENCE_R, 1.075, RITUAL_CZ + Math.sin(a) * INNER_FENCE_R);
    scene.add(pole);
  }
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2;
    const px = RITUAL_CX + Math.cos(a) * OUTER_FENCE_R;
    const pz = RITUAL_CZ + Math.sin(a) * OUTER_FENCE_R;
    if (pz < RITUAL_CZ - 3.3 && Math.abs(px - RITUAL_CX) < 0.72) continue;
    const pole = new THREE.Mesh(poleGeo, darkWoodMat);
    pole.position.set(px, 1.075, pz);
    scene.add(pole);
  }

  // The ONE Trap Door
  const trapDoorPivot = new THREE.Group();
  trapDoorPivot.position.set(RITUAL_CX - 0.72, 1.35, RITUAL_CZ - OUTER_FENCE_R);
  const trapDoorWidth = OUTER_FENCE_R - INNER_FENCE_R;
  const trapDoorMesh = new THREE.Mesh(new THREE.BoxGeometry(trapDoorWidth, 2.7, 0.12), woodMat);
  trapDoorMesh.position.set(trapDoorWidth / 2, 0, 0);
  trapDoorMesh.userData = { interact: 'trapDoor' };
  const trapDoorBar = new THREE.Mesh(new THREE.BoxGeometry(trapDoorWidth - 0.04, 0.14, 0.18), darkWoodMat);
  trapDoorBar.position.set(trapDoorWidth / 2, 0.1, 0);
  trapDoorBar.userData = { interact: 'trapDoor' };
  trapDoorPivot.add(trapDoorMesh, trapDoorBar);
  trapDoorPivot.rotation.y = trapDoorAngle;
  scene.add(trapDoorPivot);

  function resetCycleToAlive(snapped = false, releaseOuter = false) {
    const nextSheep = (activeSheep === sheep1) ? sheep2 : sheep1;
    activeSheep.group.visible = false;
    activeSheep = nextSheep;
    activeSheep.group.position.set(RITUAL_CX, 0, RITUAL_CZ);
    activeSheep.group.rotation.set(0, 0, 0);
    activeSheep.group.scale.setScalar(1.0);
    activeSheep.woolMat.color.setHex(0xe6e0cf);
    activeSheep.group.visible = true;

    sheepScale = 1.0;
    sheepShrank = false;
    skeletonGroup.scale.setScalar(1.0);
    skeletonGroup.visible = false;
    boneMat.opacity = 1;
    overlordGroup.visible = false;
    rope.visible = true;
    ropeHitbox.visible = true;
    sheepLight.intensity = playerInInnerPen ? 0.85 : 2.3;
    sheepLight.color.setHex(playerInInnerPen ? 0xc96f55 : 0xffe9b5);
    for (let i = 0; i < FLY_COUNT; i++) flies[i].mesh.visible = false;

    trappedElapsed = 0;
    cyclePhase = 'alive';
    playedCollapseSound = false;
    playedScatterSound = false;
    playedRetractSound = false;
    playedSealSound = false;
    bleatTimer = 2.2;
    isClimbingRope = false;
    ropeSnapped = snapped;

    if (playerInInnerPen) {
      trapDoorClosed = true;
      trapDoorTargetAngle = DOOR_SEALED_ANGLE;
      hatchOpen = false;
      hatchTargetAngle = 0;
    } else if (releaseOuter) {
      if (!creatureDone) creatureArmed = true;
      trapDoorClosed = false;
      trapDoorTargetAngle = DOOR_OPEN_ANGLE;
      hatchOpen = true;
      hatchTargetAngle = Math.PI * 0.68;
      if (!activeCameraRef || activeCameraRef.position.x <= 250) {
        messageText = 'OVERLORDS RELEASED YOU — EXIT OPEN.';
        messageTimer = 6.5;
        playCreak(false);
      }
    }
  }

  return {
    interactables: [hatchDoor, hatchKnob, trapDoorMesh, trapDoorBar, feedBtnInner, rope, ropeHitbox],
    getExperimentStats() {
      return {
        feedCount,
        waitSeconds: Math.round(starveWaitSec),
        sheepShrank,
        ropeVisible: overlordGroup.visible && rope.visible,
        ropeY: rope.position.y,
        phase: cyclePhase
      };
    },
    dropIntoInnerPen(camera) {
      activeCameraRef = camera;
      playerInInnerPen = true;
      playerInsideRing = true;
      trapDoorClosed = true;
      trapDoorTargetAngle = DOOR_SEALED_ANGLE;
      hatchOpen = false;
      hatchTargetAngle = 0;
      isClimbingRope = false;
      isFallingFromRope = true;
      ropeSnapped = false;
      climbY = roomH - 0.5;
      fallVelY = 0;
      camera.position.set(RITUAL_CX, climbY, RITUAL_CZ + 1.35);
      sheepLight.intensity = 0.85;
      sheepLight.color.setHex(0xc96f55);
      messageText = 'TRAPPED IN THE ENCLOSURE. WAIT FOR THE OVERLORDS.';
      messageTimer = 5.0;
    },
    isPlayerInInnerPen() {
      return playerInInnerPen;
    },
    isClimbing() {
      return isClimbingRope || isFallingFromRope;
    },
    triggerCreatureDash() {
      if (creatureDone || creatureFinishing) return;
      dashStartX = creatureGroup.visible ? creatureGroup.position.x : 18.8;
      dashStartZ = creatureGroup.visible ? creatureGroup.position.z : 14.5;
      dashDuration = 0.72;
      creatureArmed = false;
      creatureFinishing = true;
      creatureFinishTimer = 0;
      creatureGroup.visible = true;
      playCreatureGlimpseSfx();
      if (typeof onCreatureDash === 'function') onCreatureDash();
    },
    renderPortal(renderer) {
      const prevTarget = renderer.getRenderTarget();

      if (!hatchOpen) {
        tunnelExitPortal.visible = false;
      } else {
        hatchRecess.visible = false;
        renderer.setRenderTarget(portalRT);
        renderer.clear();
        renderer.render(scene, portalCam);
        hatchRecess.visible = true;

        tunnelExitPortal.visible = false;
        renderer.setRenderTarget(exitPortalRT);
        renderer.clear();
        renderer.render(scene, exitPortalCam);
        tunnelExitPortal.visible = true;
      }

      if (activeCameraRef && activeCameraRef.position.x > 65 && activeCameraRef.position.x < 120) {
        dropPortalRecess.visible = false;
        renderer.setRenderTarget(dropPortalRT);
        renderer.clear();
        renderer.render(scene, dropPortalCam);
        dropPortalRecess.visible = true;
      }

      if (overlordGroup.visible) {
        overseerPortalRecess.visible = false;
        renderer.setRenderTarget(overseerPortalRT);
        renderer.clear();
        renderer.render(scene, overseerPortalCam);
        overseerPortalRecess.visible = true;
      }

      renderer.setRenderTarget(prevTarget);
    },
    isHatchOpenAndCrouchedAtDoor(x, z, isCrouching) {
      return hatchOpen && isCrouching && Math.abs(x - HATCH_WORLD_X) < 0.65 && z > 21.0 && z < 23.0;
    },
    checkRoomCollision(x, z, radius, isCrouching) {
      if (isClimbingRope || isFallingFromRope) return false;
      if (playerInInnerPen) {
        const dist = Math.hypot(x - RITUAL_CX, z - RITUAL_CZ);
        return dist < INNER_FENCE_R - radius - 0.08;
      }
      if (z < 28.9) {
        if (trapDoorClosed && z > 28.7) return false;
        if (z < 21.6) return false;
        if (Math.abs(x - TUNNEL_ORIGIN_X) > tunnelW / 2 - radius) return false;
        if (!isCrouching) return false;
        return true;
      }
      const dist = Math.hypot(x - RITUAL_CX, z - RITUAL_CZ);
      if (dist < INNER_FENCE_R + radius + 0.08) return false;
      if (dist > ROOM_WALL_R - radius - 0.15) return false;
      if (trapDoorClosed && dist > OUTER_FENCE_R - radius - 0.08) return false;
      const inDoorGap = (z < RITUAL_CZ - 3.3 && Math.abs(x - RITUAL_CX) < 0.68);
      if (playerInsideRing && !inDoorGap && dist > OUTER_FENCE_R - radius - 0.08) return false;
      return true;
    },
    handleTransition(camera, isCrouching) {
      activeCameraRef = camera;

      // Auto-snap onto the rope as soon as the player walks close enough inside the inner pen
      if (cyclePhase === 'hazmat' && playerInInnerPen && !isClimbingRope && !isFallingFromRope && !ropeSnapped && rope.visible) {
        const distToRope = Math.hypot(camera.position.x - RITUAL_CX, camera.position.z - RITUAL_CZ);
        if (distToRope < 1.15) {
          isClimbingRope = true;
          isFallingFromRope = false;
          climbY = camera.position.y;
          camera.position.x = RITUAL_CX;
          camera.position.z = RITUAL_CZ + 0.35;
          messageText = 'CLIMBING... HURRY!';
          messageTimer = 3.0;
          playCreak(false);
        }
      }

      if (camera.position.x > 65 && camera.position.x < 120) {
        playerTunnelZ = camera.position.z;
      }
      if (camera.position.x < 40 && hatchOpen && isCrouching &&
          Math.abs(camera.position.x - HATCH_WORLD_X) < 0.62 && camera.position.z > 21.82) {
        camera.position.x = TUNNEL_ORIGIN_X;
        camera.position.z = TUNNEL_ORIGIN_Z + 0.35;
      } else if (camera.position.x > 65 && camera.position.x < 120 && !trapDoorClosed && !playerInInnerPen && camera.position.z < 21.85) {
        camera.position.x = HATCH_WORLD_X;
        camera.position.z = 21.45;
        if (creatureArmed && !creatureDone && !creatureFinishing) {
          dashStartX = 23.7;
          dashStartZ = 10.5;
          dashDuration = 0.28;
          creatureFinishing = true;
          creatureFinishTimer = 0;
          playCreatureGlimpseSfx();
          if (typeof onCreatureDash === 'function') onCreatureDash();
        }
      }
      if (camera.position.x > 65 && camera.position.x < 120 && !playerInInnerPen) {
        const dist = Math.hypot(camera.position.x - RITUAL_CX, camera.position.z - RITUAL_CZ);
        if (dist < OUTER_FENCE_R - 0.35 && dist > INNER_FENCE_R) {
          playerInsideRing = true;
        }
      }
    },
    triggerInteract(type) {
      if (type === 'hatch' && !trapDoorClosed && !playerInInnerPen) {
        hatchOpen = !hatchOpen;
        hatchTargetAngle = hatchOpen ? Math.PI * 0.68 : 0;
        playCreak(!hatchOpen);
      } else if (type === 'trapDoor' && !trapDoorClosed && cyclePhase === 'alive' && !playerInInnerPen) {
        trapDoorClosed = true;
        trapDoorTargetAngle = DOOR_SEALED_ANGLE;
        hatchOpen = false;
        hatchTargetAngle = 0;
        trappedElapsed = 0;
        playedCollapseSound = false;
        playedScatterSound = false;
        playedRetractSound = false;
        playedSealSound = false;
        bleatTimer = 1.6;
        sheepLight.intensity = 0.85;
        sheepLight.color.setHex(0xc96f55);
        messageText = 'KEEP THE SHEEP ALIVE.';
        messageTimer = 5.0;
        playSlamTrap();
      } else if (type === 'feedBtn' && playerInInnerPen && trapDoorClosed && cyclePhase === 'alive') {
        feedCount++;
        trappedElapsed = Math.max(0, trappedElapsed - 5);
        sheepEatTimer = 1.2;
        playFeedBeep();
        spawnFoodPellets();
        playSheepBleat(false);

        if (!sheepShrank && feedCount >= SHRINK_FEED_THRESHOLD) {
          sheepShrank = true;
          playShrinkSfx();
          messageText = 'ENLARGEMENT WEARING OFF... THE SHEEP IS SHRINKING!';
          messageTimer = 4.2;
        } else {
          messageText = 'SHEEP FED (+HEALTH)';
          messageTimer = 1.8;
        }
      } else if (type === 'climbRope' && cyclePhase === 'hazmat' && playerInInnerPen && !isClimbingRope && !ropeSnapped && rope.visible) {
        isClimbingRope = true;
        isFallingFromRope = false;
        climbY = activeCameraRef ? activeCameraRef.position.y : STAND_Y;
        messageText = 'CLIMBING... HURRY!';
        messageTimer = 3.0;
        playCreak(false);
      }
    },
    getPrompt(target) {
      if (messageTimer > 0) return messageText;
      if (target === 'climbRope' && cyclePhase === 'hazmat' && playerInInnerPen && !isClimbingRope && rope.visible) {
        return 'CLICK/TAP TO CLIMB ROPE';
      }
      if (target === 'hatch') return hatchOpen ? 'CLICK/TAP TO CLOSE (C TO CROUCH)' : 'CLICK/TAP TO OPEN HATCH';
      if (target === 'trapDoor' && !trapDoorClosed && cyclePhase === 'alive') return 'CLICK/TAP TO PUSH DOOR PAST';
      if (target === 'feedBtn') {
        return (playerInInnerPen && trapDoorClosed && cyclePhase === 'alive') ? 'CLICK/TAP TO FEED SHEEP' : 'FEEDER OFFLINE';
      }
      return '';
    },
    update(dt, tSec) {
      if (messageTimer > 0) messageTimer -= dt;
      hatchAngle += (hatchTargetAngle - hatchAngle) * Math.min(1, dt * 7);
      hatchPivot.rotation.y = hatchAngle;
      trapDoorAngle += (trapDoorTargetAngle - trapDoorAngle) * Math.min(1, dt * 9);
      trapDoorPivot.rotation.y = trapDoorAngle;

      // Smoothly shrink the active sheep (and its future skeleton) when enlargement wears off
      const targetScale = sheepShrank ? SHEEP_MINI_SCALE : 1.0;
      sheepScale += (targetScale - sheepScale) * Math.min(1, dt * 2.2);
      activeSheep.group.scale.setScalar(sheepScale);
      skeletonGroup.scale.setScalar(sheepScale);

      if (isClimbingRope && activeCameraRef) {
        climbY += dt * 0.62;
        activeCameraRef.position.y = climbY;
        if (climbY >= roomH - 0.35) {
          isClimbingRope = false;
          playerInInnerPen = false;
          if (typeof onEscapeToRoom4 === 'function') {
            onEscapeToRoom4(activeCameraRef);
          } else {
            messageText = 'YOU REACHED ROOM 04 — OVERSEER FLOOR.';
            messageTimer = 4.0;
          }
          return;
        }
      }

      if (isFallingFromRope && activeCameraRef) {
        fallVelY -= 14.5 * dt;
        climbY += fallVelY * dt;
        if (climbY <= STAND_Y) {
          climbY = STAND_Y;
          fallVelY = 0;
          isFallingFromRope = false;
          playHeavyThud();
        }
        activeCameraRef.position.y = climbY;
      }

      const feederActive = playerInInnerPen && trapDoorClosed && cyclePhase === 'alive';
      if (feederActive) {
        feedBtnMat.color.setHex(0x3eb84d);
        feedBtnMat.emissive.setHex(0x1a5c22);
        feedScreenMat.color.setHex(0xffffff);
      } else {
        feedBtnMat.color.setHex(0x2b332c);
        feedBtnMat.emissive.setHex(0x000000);
        feedScreenMat.color.setHex(0x444444);
      }

      if (creatureArmed && !creatureDone && !creatureFinishing) {
        creatureGroup.visible = true;
        const p = Math.max(0, Math.min(1, (28.5 - playerTunnelZ) / (28.5 - 21.85)));
        creatureGroup.position.x = 18.8 + p * (23.7 - 18.8);
        creatureGroup.position.z = 14.5 + p * (10.5 - 14.5);
        creatureGroup.position.y = Math.abs(Math.sin(p * Math.PI * 6)) * 0.1;
        creatureGroup.rotation.y = -0.68;
        cSpine.rotation.z = Math.sin(tSec * 9.5) * 0.09;
        cHead.rotation.z = 0.24 + Math.cos(tSec * 13.0) * 0.16;
        cArmL.rotation.x = Math.sin(tSec * 8.0) * 0.18;
        cArmR.rotation.x = -Math.sin(tSec * 8.0) * 0.18;
      } else if (creatureFinishing && !creatureDone) {
        creatureFinishTimer += dt;
        const fp = Math.min(1, creatureFinishTimer / dashDuration);
        creatureGroup.position.x = dashStartX + fp * (24.3 - dashStartX);
        creatureGroup.position.z = dashStartZ + fp * (9.6 - dashStartZ);
        creatureGroup.position.y = Math.abs(Math.sin(fp * Math.PI * 9)) * 0.22;
        creatureGroup.rotation.y = Math.atan2(-(24.3 - dashStartX), -(9.6 - dashStartZ));
        cSpine.rotation.z = Math.sin(tSec * 28) * 0.18;
        cHead.rotation.z = Math.cos(tSec * 36) * 0.32;
        cArmL.rotation.x = Math.sin(tSec * 32) * 0.65;
        cArmR.rotation.x = -Math.sin(tSec * 32) * 0.65;
        if (fp >= 1) {
          creatureDone = true;
          creatureFinishing = false;
          creatureGroup.visible = false;
        }
      }

      for (let i = pellets.length - 1; i >= 0; i--) {
        const pl = pellets[i];
        pl.vy -= 9.8 * dt;
        pl.mesh.position.x += pl.vx * dt;
        pl.mesh.position.y += pl.vy * dt;
        pl.mesh.position.z += pl.vz * dt;
        if (pl.mesh.position.y < 0.05) {
          pl.mesh.position.y = 0.05;
          pl.vx *= 0.3; pl.vz *= 0.3; pl.vy = 0;
        }
        pl.life -= dt;
        if (pl.life <= 0) {
          scene.remove(pl.mesh);
          pellets.splice(i, 1);
        }
      }

      if (cyclePhase === 'alive') {
        healthBarGroup.visible = true;
        // Track the health bar right above the sheep even as it shrinks down
        healthBarGroup.position.y = 0.65 + sheepScale * 1.4;
        const hp = Math.max(0, Math.min(1, 1 - trappedElapsed / T_STARVE));
        hbFill.scale.x = Math.max(0.001, hp);
        hbFill.position.x = -(1 - hp) * 0.61;
        if (hp > 0.55) hbFillMat.color.setHex(0x52c44d);
        else if (hp > 0.25) hbFillMat.color.setHex(0xe8c43a);
        else hbFillMat.color.setHex(0xd63a30);
      } else {
        healthBarGroup.visible = false;
      }

      if (cyclePhase === 'alive') {
        activeSheep.group.rotation.y = Math.sin(tSec * 0.45) * 0.14;
        if (sheepEatTimer > 0) {
          sheepEatTimer -= dt;
          activeSheep.head.position.y = 0.72 + Math.abs(Math.sin(tSec * 14)) * 0.18;
        } else {
          activeSheep.head.position.y = 1.12;
        }
        activeSheep.body.scale.y = 1 + Math.sin(tSec * 2.1) * 0.025;
        if (trapDoorClosed) {
          bleatTimer -= dt;
          if (bleatTimer <= 0) {
            bleatTimer = 2.6 + Math.random() * 3.0;
            playSheepBleat(false);
          }
        }
      }

      if (!trapDoorClosed && cyclePhase !== 'hazmat') {
        updateFlyAudio(0, tSec, isMuted());
        return;
      }
      trappedElapsed += dt * DECAY_TIME_SCALE;

      if (cyclePhase === 'alive' && !starveWaitLocked) {
        starveWaitSec += dt;
      } else if (cyclePhase !== 'alive') {
        starveWaitLocked = true;
      }

      if (trappedElapsed >= T_STARVE && trappedElapsed < T_SIDE) {
        if (cyclePhase !== 'dying_side') {
          cyclePhase = 'dying_side';
          playSheepBleat(true);
        }
        updateFlyAudio(0, tSec, isMuted());
        const p = (trappedElapsed - T_STARVE) / (T_SIDE - T_STARVE);
        activeSheep.group.rotation.z = p * (Math.PI / 2);
        activeSheep.group.position.y = -p * 0.25 * sheepScale;
      } else if (trappedElapsed >= T_SIDE && trappedElapsed < T_BACK) {
        if (cyclePhase !== 'dying_back') {
          cyclePhase = 'dying_back';
          if (!playedCollapseSound) {
            playedCollapseSound = true;
            playHeavyThud();
          }
        }
        updateFlyAudio(0, tSec, isMuted());
        const p = (trappedElapsed - T_SIDE) / (T_BACK - T_SIDE);
        activeSheep.group.rotation.z = (Math.PI / 2) + p * (Math.PI / 2);
        activeSheep.group.position.y = (-0.25 + p * 1.15) * sheepScale;
      } else if (trappedElapsed >= T_BACK && trappedElapsed < T_SWARM) {
        cyclePhase = 'swarm';
        const p = (trappedElapsed - T_BACK) / (T_SWARM - T_BACK);
        const activeCount = Math.min(FLY_COUNT, Math.max(1, Math.floor(Math.pow(p, 2.0) * FLY_COUNT)));
        activeSheep.woolMat.color.lerpColors(new THREE.Color(0xe6e0cf), new THREE.Color(0x090807), Math.min(1, p * 1.25));
        updateFlyAudio(activeCount, tSec, isMuted());
        for (let i = 0; i < FLY_COUNT; i++) {
          const f = flies[i];
          f.mesh.visible = i < activeCount;
          if (f.mesh.visible) {
            const r = f.radius * (1 - p * 0.55) * Math.max(0.35, sheepScale);
            f.mesh.position.set(
              RITUAL_CX + Math.cos(tSec * f.speed + f.phase) * r,
              0.12 + (0.23 + Math.sin(tSec * f.speed * 1.3 + f.phase) * 0.35 + (f.height * (1 - p * 0.45))) * Math.max(0.35, sheepScale),
              RITUAL_CZ + Math.sin(tSec * f.speed + f.phase) * r
            );
          }
        }
      } else if (trappedElapsed >= T_SWARM && trappedElapsed < T_DISPERSE) {
        if (cyclePhase !== 'disperse') {
          cyclePhase = 'disperse';
          activeSheep.group.visible = false;
          skeletonGroup.visible = true;
          boneMat.opacity = 1;
          if (!playedScatterSound) {
            playedScatterSound = true;
            playFliesScatter();
            if (typeof onFliesEnterTunnel === 'function') onFliesEnterTunnel();
          }
        }
        updateFlyAudio(0, tSec, isMuted());
        const targetX = RITUAL_CX;
        const targetY = roomH - 0.04;
        const targetZ = RITUAL_CZ + 1.35;
        for (let i = 0; i < FLY_COUNT; i++) {
          const f = flies[i];
          if (!f.mesh.visible) continue;
          const dx = targetX - f.mesh.position.x;
          const dy = targetY - f.mesh.position.y;
          const dz = targetZ - f.mesh.position.z;
          const dist = Math.hypot(dx, dy, dz);
          const spd = 2.8 + (i % 6) * 0.65;
          if (dist < 0.35) {
            f.mesh.visible = false;
          } else {
            f.mesh.position.x += (dx / dist) * spd * dt;
            f.mesh.position.y += (dy / dist) * spd * dt;
            f.mesh.position.z += (dz / dist) * spd * dt;
          }
        }
      } else if (trappedElapsed >= T_DISPERSE && trappedElapsed < T_HAZMAT) {
        if (cyclePhase !== 'hazmat') {
          cyclePhase = 'hazmat';
          playedRetractSound = false;
          playedSealSound = false;
          overlordGroup.visible = true;
          rope.visible = true;
          ropeHitbox.visible = true;
          ropeSnapped = false;
          const nextSheep = (activeSheep === sheep1) ? sheep2 : sheep1;
          nextSheep.group.rotation.set(0, 0, 0);
          nextSheep.group.scale.setScalar(1.0);
          nextSheep.woolMat.color.setHex(0xe6e0cf);
          nextSheep.group.position.set(RITUAL_CX, 3.6, RITUAL_CZ);
          nextSheep.group.visible = true;
          sheepLight.color.setHex(0xffffff);
          sheepLight.intensity = 4.2;
          messageText = playerInInnerPen
            ? 'THE SKYLIGHT IS OPEN — CLIMB THE ROPE!'
            : 'OVERLORDS ARE LOWERING A NEW SHEEP...';
          messageTimer = 5.5;
          playOverlordDrone();
        }
        const p = (trappedElapsed - T_DISPERSE) / (T_HAZMAT - T_DISPERSE);
        const nextSheep = (activeSheep === sheep1) ? sheep2 : sheep1;

        if (p < 0.72) {
          const lp = p / 0.72;
          nextSheep.group.position.y = 3.6 * (1 - lp);
          rope.position.y = 2.7 + (1 - lp) * 0.8;
          ropeHitbox.position.y = rope.position.y;
          boneMat.opacity = Math.max(0, 1 - lp * 1.45);
          if (boneMat.opacity <= 0) skeletonGroup.visible = false;
        } else if (p < 0.86) {
          nextSheep.group.position.y = 0;
          skeletonGroup.visible = false;
          if (!playedRetractSound) {
            playedRetractSound = true;
            playCreak(false);
            if (isClimbingRope) {
              isClimbingRope = false;
              isFallingFromRope = true;
              fallVelY = 0;
              playRopeSnap();
              messageText = 'ROPE CUT! TRY AGAIN.';
              messageTimer = 4.0;
            }
          }
          const rp = (p - 0.72) / 0.14;
          rope.position.y = 2.7 + rp * 4.2;
          ropeHitbox.position.y = rope.position.y;
        } else {
          nextSheep.group.position.y = 0;
          rope.visible = false;
          ropeHitbox.visible = false;
          if (!playedSealSound) {
            playedSealSound = true;
            overlordGroup.visible = false;
            sheepLight.intensity = 0.85;
            sheepLight.color.setHex(0xc96f55);
            playSlamTrap();
          }
        }

        radioBeepTimer -= dt;
        if (radioBeepTimer <= 0 && overlordGroup.visible) {
          radioBeepTimer = 2.8 + Math.random() * 2.5;
          playRadioChatter();
        }
      } else if (trappedElapsed >= T_HAZMAT && cyclePhase === 'hazmat') {
        if (playerInInnerPen) {
          resetCycleToAlive(ropeSnapped, false);
        } else {
          resetCycleToAlive(false, true);
        }
      }
    }
  };
};
