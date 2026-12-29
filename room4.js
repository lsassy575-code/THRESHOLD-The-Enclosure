// room4.js — Seamless Room 04 module ("Overseer Floor 01")
// Isolated at (270, 34) — matches index.html (x > 250) and room1.js overseerPortalCam.
// One-shot tiny-lamb assembly (9 -> 8 on shelf, 1 -> 2 in waiting area) + ordered Overseer terminal sequence.
window.initRoom4 = function (ctx) {
  const {
    scene,
    playCreak,
    playSlamTrap,
    isMuted,
    onDropBackToRoom1,
    onLowerSheep,
    onRetractRope,
    onSealHatch,
    onReleaseSubject,
    onContainSubject
  } = ctx;

  function getAudioCtx() {
    return ctx.audioCtx;
  }

  const ROOM4_CX = 270.0;
  const ROOM4_CZ = 34.0;
  const ROOM4_W = 11.0;
  const ROOM4_D = 11.0;
  const ROOM4_H = 3.8;
  const HATCH_R = 1.78;

  const R1_CX = 80.0;
  const R1_CZ = 34.0;

  let playerInRoom4 = false;
  let activeCameraRef = null;
  let messageText = '';
  let messageTimer = 0;
  let dropPending = false;

  // One-shot assembly state (runs ONCE when player enters Room 4)
  let assemblyState = 'idle'; // idle | pick | carry | enlarge | slide | done
  let assemblyTimer = 0;

  // Ordered Overseer terminal sequence:
  // 0 = ready to drop lamb
  // 1 = lamb dropped, ready to retract rope
  // 2 = rope retracted, ready to seal hatch & kill light
  // 3 = hatch sealed, awaiting RELEASE or CONTAIN
  // 4 = decision made (RELEASE or CONTAIN)
  let termStep = 0;
  let decisionText = '';

  const interactables = [];

  // ---------------------------------------------------------------------------
  // SFX
  // ---------------------------------------------------------------------------
  function playConsoleBeep(freq = 520) {
    const audioCtx = getAudioCtx();
    if (!audioCtx || isMuted()) return;
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.85, now + 0.14);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + 0.18);
  }

  // ---------------------------------------------------------------------------
  // Textures
  // ---------------------------------------------------------------------------
  function makeGridFloorTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx2 = c.getContext('2d');
    ctx2.fillStyle = '#363b40';
    ctx2.fillRect(0, 0, 256, 256);
    ctx2.strokeStyle = '#23272b';
    ctx2.lineWidth = 4;
    ctx2.strokeRect(2, 2, 252, 252);
    ctx2.strokeStyle = 'rgba(200, 220, 235, 0.08)';
    ctx2.lineWidth = 1;
    for (let i = 32; i < 256; i += 32) {
      ctx2.beginPath(); ctx2.moveTo(i, 0); ctx2.lineTo(i, 256); ctx2.stroke();
      ctx2.beginPath(); ctx2.moveTo(0, i); ctx2.lineTo(256, i); ctx2.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 5);
    return tex;
  }

  function makeScreenCanvas(title, line1, line2, accent = '#7af0ff') {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const ctx2 = c.getContext('2d');
    ctx2.fillStyle = '#0d161b';
    ctx2.fillRect(0, 0, 512, 256);
    ctx2.strokeStyle = accent;
    ctx2.lineWidth = 6;
    ctx2.strokeRect(10, 10, 492, 236);
    ctx2.fillStyle = accent;
    ctx2.font = 'bold 28px Courier New, monospace';
    ctx2.textAlign = 'center';
    ctx2.fillText(title, 256, 62);
    ctx2.fillStyle = '#d9f6fa';
    ctx2.font = '23px Courier New, monospace';
    ctx2.fillText(line1, 256, 130);
    ctx2.fillText(line2, 256, 176);
    return c;
  }

  function makeScreenTexture(title, line1, line2, accent = '#7af0ff') {
    return new THREE.CanvasTexture(makeScreenCanvas(title, line1, line2, accent));
  }

  function buildMiniSheep(scale = 1.0) {
    const g = new THREE.Group();
    const wMat = new THREE.MeshStandardMaterial({ color: 0xe6e0cf, roughness: 0.96 });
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
    g.scale.setScalar(scale);
    return g;
  }

  // ---------------------------------------------------------------------------
  // Room 4 Shell
  // ---------------------------------------------------------------------------
  const floorMat = new THREE.MeshStandardMaterial({
    map: makeGridFloorTexture(),
    roughness: 0.72,
    metalness: 0.25
  });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xc2c9ce, roughness: 0.85, metalness: 0.08 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x9fa8af, roughness: 0.9 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2c3238, roughness: 0.45, metalness: 0.75 });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xd4a42a, roughness: 0.65 });
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0x9be9ff,
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide
  });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM4_W, ROOM4_D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(ROOM4_CX, 0, ROOM4_CZ);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM4_W, ROOM4_D), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(ROOM4_CX, ROOM4_H, ROOM4_CZ);
  const wallN = new THREE.Mesh(new THREE.PlaneGeometry(ROOM4_W, ROOM4_H), wallMat);
  wallN.position.set(ROOM4_CX, ROOM4_H / 2, ROOM4_CZ - ROOM4_D / 2);
  const wallS = new THREE.Mesh(new THREE.PlaneGeometry(ROOM4_W, ROOM4_H), wallMat);
  wallS.rotation.y = Math.PI;
  wallS.position.set(ROOM4_CX, ROOM4_H / 2, ROOM4_CZ + ROOM4_D / 2);
  const wallW = new THREE.Mesh(new THREE.PlaneGeometry(ROOM4_D, ROOM4_H), wallMat);
  wallW.rotation.y = Math.PI / 2;
  wallW.position.set(ROOM4_CX - ROOM4_W / 2, ROOM4_H / 2, ROOM4_CZ);
  const wallE = new THREE.Mesh(new THREE.PlaneGeometry(ROOM4_D, ROOM4_H), wallMat);
  wallE.rotation.y = -Math.PI / 2;
  wallE.position.set(ROOM4_CX + ROOM4_W / 2, ROOM4_H / 2, ROOM4_CZ);
  scene.add(floor, ceil, wallN, wallS, wallW, wallE);

  const lightPanelMat = new THREE.MeshBasicMaterial({ color: 0xe6f8ff });
  [
    [ROOM4_CX - 2.6, ROOM4_CZ - 2.6],
    [ROOM4_CX + 2.6, ROOM4_CZ - 2.6],
    [ROOM4_CX - 2.6, ROOM4_CZ + 2.6],
    [ROOM4_CX + 2.6, ROOM4_CZ + 2.6]
  ].forEach(([lx, lz]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.7), lightPanelMat);
    p.rotation.x = Math.PI / 2;
    p.position.set(lx, ROOM4_H - 0.03, lz);
    scene.add(p);
  });

  const mainLight = new THREE.PointLight(0xdff4ff, 1.85, 22, 1.15);
  mainLight.position.set(ROOM4_CX, ROOM4_H - 0.4, ROOM4_CZ - 1.2);
  const fillLight = new THREE.PointLight(0xbfd8e8, 0.95, 18, 1.2);
  fillLight.position.set(ROOM4_CX, 2.2, ROOM4_CZ + 3.2);
  scene.add(mainLight, fillLight);

  // ---------------------------------------------------------------------------
  // Bird's-Eye Portal in the Center Floor -> 3/4 view of Room 1
  // ---------------------------------------------------------------------------
  const birdEyeRT = new THREE.WebGLRenderTarget(1024, 1024);
  const birdEyeCam = new THREE.PerspectiveCamera(78, 1.0, 0.1, 20);
  birdEyeCam.position.set(R1_CX, 4.25, R1_CZ + 1.85);
  birdEyeCam.up.set(0, 1, 0);
  birdEyeCam.lookAt(R1_CX, 0.75, R1_CZ);

  const birdEyeRecess = new THREE.Mesh(
    new THREE.CircleGeometry(HATCH_R, 32),
    new THREE.MeshBasicMaterial({ map: birdEyeRT.texture, color: 0xffffff })
  );
  birdEyeRecess.rotation.x = -Math.PI / 2;
  birdEyeRecess.position.set(ROOM4_CX, 0.02, ROOM4_CZ);
  scene.add(birdEyeRecess);

  // Steel seal lid that slides closed across the floor hatch at Step 3
  const sealLid = new THREE.Mesh(
    new THREE.CircleGeometry(HATCH_R + 0.02, 32),
    steelMat
  );
  sealLid.rotation.x = -Math.PI / 2;
  sealLid.position.set(ROOM4_CX, 0.04, ROOM4_CZ);
  sealLid.visible = false;
  scene.add(sealLid);

  const rimOuter = new THREE.Mesh(new THREE.TorusGeometry(HATCH_R + 0.1, 0.1, 10, 32), steelMat);
  rimOuter.rotation.x = Math.PI / 2;
  rimOuter.position.set(ROOM4_CX, 0.06, ROOM4_CZ);
  const hazardRing = new THREE.Mesh(new THREE.RingGeometry(HATCH_R + 0.16, HATCH_R + 0.42, 32), hazardMat);
  hazardRing.rotation.x = -Math.PI / 2;
  hazardRing.position.set(ROOM4_CX, 0.015, ROOM4_CZ);
  scene.add(rimOuter, hazardRing);

  const railPosts = 8;
  const railR = HATCH_R + 0.48;
  for (let i = 0; i < railPosts; i++) {
    const a = (i / railPosts) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.92, 8), steelMat);
    post.position.set(ROOM4_CX + Math.cos(a) * railR, 0.46, ROOM4_CZ + Math.sin(a) * railR);
    scene.add(post);
  }
  const topRail = new THREE.Mesh(new THREE.TorusGeometry(railR, 0.035, 8, 32), steelMat);
  topRail.rotation.x = Math.PI / 2;
  topRail.position.set(ROOM4_CX, 0.92, ROOM4_CZ);
  scene.add(topRail);

  const winchBar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 5.2), steelMat);
  winchBar.position.set(ROOM4_CX, ROOM4_H - 0.18, ROOM4_CZ);
  const winchDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.65, 14), steelMat);
  winchDrum.rotation.z = Math.PI / 2;
  winchDrum.position.set(ROOM4_CX, ROOM4_H - 0.55, ROOM4_CZ);
  const winchCable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 3.3, 8),
    new THREE.MeshBasicMaterial({ color: 0xd4be8a })
  );
  winchCable.position.set(ROOM4_CX, 1.65, ROOM4_CZ);
  scene.add(winchBar, winchDrum, winchCable);

  // ---------------------------------------------------------------------------
  // West Wall: Tiny Lamb Rack (3x3 glass cages; cage #4 gets emptied permanently)
  // ---------------------------------------------------------------------------
  const RACK_X = ROOM4_CX - 4.7;
  const RACK_Z = ROOM4_CZ - 0.8;
  const rackGroup = new THREE.Group();
  const rackBack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.75, 3.5), steelMat);
  rackBack.position.set(-0.32, 1.48, 0);
  rackGroup.add(rackBack);

  const cageSheep = [];
  const PICK_INDEX = 4; // middle cage on the shelf
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const cy = 0.6 + row * 0.86;
      const cz = -1.05 + col * 1.05;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.92), steelMat);
      shelf.position.set(0, cy - 0.22, cz);
      rackGroup.add(shelf);
      const glassPane = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.64, 0.82), glassMat);
      glassPane.position.set(0.02, cy + 0.12, cz);
      rackGroup.add(glassPane);
      const tiny = buildMiniSheep(0.2);
      tiny.position.set(0.02, cy - 0.19, cz);
      tiny.rotation.y = Math.PI / 2;
      rackGroup.add(tiny);
      cageSheep.push({ mesh: tiny, phase: Math.random() * Math.PI * 2 });
    }
  }
  rackGroup.position.set(RACK_X, 0, RACK_Z);
  scene.add(rackGroup);

  const rackLabelMat = new THREE.MeshBasicMaterial({
    map: makeScreenTexture('STOCK: MINI', '9 / 9 STAGED', 'STANDBY', '#7af0ff')
  });
  const rackLabel = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.55), rackLabelMat);
  rackLabel.rotation.y = Math.PI / 2;
  rackLabel.position.set(RACK_X - 0.22, 3.18, RACK_Z);
  scene.add(rackLabel);

  // ---------------------------------------------------------------------------
  // Laser Enlarger Pad + Robotic Arm (one-shot pick -> enlarge -> waiting bay)
  // ---------------------------------------------------------------------------
  const PAD_X = ROOM4_CX - 3.65;
  const PAD_Z = ROOM4_CZ + 2.55;

  const enlargerPad = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.18, 20), steelMat);
  enlargerPad.position.set(PAD_X, 0.09, PAD_Z);
  const padRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.9, 24),
    new THREE.MeshBasicMaterial({ color: 0x35d6ff, side: THREE.DoubleSide })
  );
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.set(PAD_X, 0.19, PAD_Z);

  const laserMount = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.32, 12), steelMat);
  laserMount.position.set(PAD_X, ROOM4_H - 0.24, PAD_Z);
  const laserBeamMat = new THREE.MeshBasicMaterial({
    color: 0x52f2ff,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide
  });
  const laserBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.72, ROOM4_H - 0.5, 16, 1, true), laserBeamMat);
  laserBeam.position.set(PAD_X, (ROOM4_H - 0.5) / 2 + 0.18, PAD_Z);
  scene.add(enlargerPad, padRing, laserMount, laserBeam);

  const armPivot = new THREE.Group();
  armPivot.position.set(ROOM4_CX - 3.65, 1.95, ROOM4_CZ + 0.85);
  const armBoom = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.8), steelMat);
  armBoom.position.set(0, 0, -0.85);
  const armDrop = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.75, 8), steelMat);
  armDrop.position.set(0, -0.38, -1.7);
  const armClaw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.32), hazardMat);
  armClaw.position.set(0, -0.78, -1.7);
  armPivot.add(armBoom, armDrop, armClaw);
  scene.add(armPivot);

  // Active specimen starts hidden; becomes the 2nd full-sized sheep in the waiting area
  const activeSpecimen = buildMiniSheep(0.2);
  activeSpecimen.visible = false;
  scene.add(activeSpecimen);

  // ---------------------------------------------------------------------------
  // South Wall: Waiting Area (starts with 1 sheep -> +1 enlarged = 2 sheep total)
  // ---------------------------------------------------------------------------
  const WAIT_Z = ROOM4_CZ + 4.35;
  const waitBayFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.9),
    new THREE.MeshBasicMaterial({ color: 0x262c30 })
  );
  waitBayFloor.rotation.x = -Math.PI / 2;
  waitBayFloor.position.set(ROOM4_CX - 1.1, 0.02, WAIT_Z);
  scene.add(waitBayFloor);

  const waitRail = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 0.08), hazardMat);
  waitRail.position.set(ROOM4_CX - 1.1, 0.72, WAIT_Z - 0.92);
  scene.add(waitRail);

  const waitingSheep1 = buildMiniSheep(0.72);
  waitingSheep1.position.set(ROOM4_CX - 0.15, 0, WAIT_Z);
  waitingSheep1.rotation.y = Math.PI;
  scene.add(waitingSheep1);

  // ---------------------------------------------------------------------------
  // North Wall: Ordered Overseer Sequence Terminal
  // ---------------------------------------------------------------------------
  const consoleGroup = new THREE.Group();
  const desk = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.05, 0.9), steelMat);
  desk.position.set(0, 0.525, 0);

  const monitorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.18, 0.12), steelMat);
  monitorFrame.position.set(0, 1.72, -0.25);

  const screenMat = new THREE.MeshBasicMaterial({
    map: makeScreenTexture('STEP 1 / 3: LOWER LAMB', 'CLICK [DROP] TO BEGIN', 'HATCH: OPEN', '#7af0ff')
  });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.02), screenMat);
  screenMesh.position.set(0, 1.72, -0.18);
  screenMesh.userData = { interact: 'overseerConsole', room: 'room4' };

  function makeDeskBtn(x, label, colorHex, emissiveHex, interactId) {
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, emissive: emissiveHex, roughness: 0.4 });
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.24), mat);
    btn.position.set(x, 1.11, 0.16);
    btn.userData = { interact: interactId, room: 'room4' };

    const lbl = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.22),
      new THREE.MeshBasicMaterial({ map: makeScreenTexture(label, '', '', '#d9f6fa') })
    );
    lbl.position.set(x, 1.24, -0.06);
    lbl.rotation.x = -0.35;
    consoleGroup.add(btn, lbl);
    interactables.push(btn);
    return { btn, mat };
  }

  const bLower = makeDeskBtn(-1.4, 'DROP', 0x3eb84d, 0x103b16, 'seqLower');
  const bRetract = makeDeskBtn(-0.7, 'ROPE', 0x3a6a8c, 0x0b1f2e, 'seqRetract');
  const bSeal = makeDeskBtn(0.0, 'SEAL', 0x5c5c5c, 0x121212, 'seqSeal');
  const bRelease = makeDeskBtn(0.85, 'RELEASE', 0x2f5e35, 0x081a0b, 'seqRelease');
  const bContain = makeDeskBtn(1.55, 'CONTAIN', 0x6e2b25, 0x1c0806, 'seqContain');

  consoleGroup.add(desk, monitorFrame, screenMesh);
  consoleGroup.position.set(ROOM4_CX, 0, ROOM4_CZ - 3.9);
  scene.add(consoleGroup);
  interactables.push(screenMesh);

  function updateTerminalUI() {
    if (screenMat.map) screenMat.map.dispose();
    if (termStep === 0) {
      screenMat.map = makeScreenTexture('STEP 1 / 3: LOWER LAMB', 'PRESS [DROP] TO LOWER', 'NEW SHEEP ON ROPE', '#7af0ff');
      bLower.mat.emissive.setHex(0x1f6e29);
      bRetract.mat.emissive.setHex(0x000000);
      bSeal.mat.emissive.setHex(0x000000);
      bRelease.mat.emissive.setHex(0x000000);
      bContain.mat.emissive.setHex(0x000000);
    } else if (termStep === 1) {
      screenMat.map = makeScreenTexture('STEP 2 / 3: WINCH ROPE', 'SHEEP DELIVERED', 'PRESS [ROPE] TO RETRACT', '#ffd166');
      bLower.mat.emissive.setHex(0x000000);
      bRetract.mat.emissive.setHex(0x1e5c8a);
      bSeal.mat.emissive.setHex(0x000000);
    } else if (termStep === 2) {
      screenMat.map = makeScreenTexture('STEP 3 / 3: SEAL HATCH', 'ROPE RETRACTED', 'PRESS [SEAL] — LIGHTS OFF', '#ffd166');
      bRetract.mat.emissive.setHex(0x000000);
      bSeal.mat.emissive.setHex(0x7a5c14);
    } else if (termStep === 3) {
      screenMat.map = makeScreenTexture('HATCH SEALED — CHOOSE', '[RELEASE] = OPEN DOOR', '[CONTAIN] = KEEP SHUT', '#ff8c7a');
      bSeal.mat.emissive.setHex(0x000000);
      bRelease.mat.emissive.setHex(0x1a7a2c);
      bContain.mat.emissive.setHex(0x7a1a14);
    } else {
      screenMat.map = makeScreenTexture('SEQUENCE COMPLETE', `ORDER: ${decisionText}`, 'CYCLE LOGGED', '#7af0ff');
      bRelease.mat.emissive.setHex(0x000000);
      bContain.mat.emissive.setHex(0x000000);
    }
    screenMat.needsUpdate = true;
  }

  // Locked bulkhead door on East wall hinting at Floor 02
  const lockDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.35, 1.4), steelMat);
  lockDoor.position.set(ROOM4_CX + ROOM4_W / 2 - 0.08, 1.175, ROOM4_CZ);
  lockDoor.userData = { interact: 'lockedFloor2', room: 'room4' };
  const lockLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.14, 0.34),
    new THREE.MeshBasicMaterial({ color: 0xd9382c })
  );
  lockLight.position.set(ROOM4_CX + ROOM4_W / 2 - 0.14, 2.52, ROOM4_CZ);
  scene.add(lockDoor, lockLight);
  interactables.push(lockDoor);

  return {
    interactables,
    enter(camera) {
      activeCameraRef = camera;
      playerInRoom4 = true;
      dropPending = false;
      camera.position.set(ROOM4_CX + 1.8, 1.65, ROOM4_CZ + 2.8);
      if (assemblyState === 'idle') {
        assemblyState = 'pick';
        assemblyTimer = 0;
      }
      termStep = 0;
      sealLid.visible = false;
      winchCable.visible = true;
      updateTerminalUI();
      messageText = 'ROOM 04 — COMPLETE THE OVERSEER SEQUENCE.';
      messageTimer = 4.5;
      playConsoleBeep(660);
    },
    renderPortal(renderer) {
      if (!playerInRoom4 || sealLid.visible) return;
      const prevTarget = renderer.getRenderTarget();
      birdEyeRecess.visible = false;
      renderer.setRenderTarget(birdEyeRT);
      renderer.clear();
      renderer.render(scene, birdEyeCam);
      birdEyeRecess.visible = true;
      renderer.setRenderTarget(prevTarget);
    },
    checkRoomCollision(x, z, radius) {
      const halfW = ROOM4_W / 2 - radius - 0.18;
      const halfD = ROOM4_D / 2 - radius - 0.18;
      if (Math.abs(x - ROOM4_CX) > halfW) return false;
      if (Math.abs(z - ROOM4_CZ) > halfD) return false;
      if (Math.hypot(x - ROOM4_CX, z - ROOM4_CZ) < railR + radius + 0.05) return false;
      if (z < ROOM4_CZ - 3.25 && Math.abs(x - ROOM4_CX) < 2.25) return false;
      if (x < ROOM4_CX - 3.9 && z > ROOM4_CZ - 2.7 && z < ROOM4_CZ + 1.2) return false;
      return true;
    },
    handleTransition(camera) {
      activeCameraRef = camera;
      if (dropPending) {
        dropPending = false;
        playerInRoom4 = false;
        if (typeof onDropBackToRoom1 === 'function') {
          onDropBackToRoom1(camera);
        }
      }
    },
    triggerInteract(type) {
      if (type === 'overseerConsole') {
        playConsoleBeep(540);
        messageText = 'FOLLOW STEPS IN ORDER: DROP -> ROPE -> SEAL -> DECIDE.';
        messageTimer = 3.5;
      } else if (type === 'seqLower') {
        if (termStep !== 0) { playConsoleBeep(240); return; }
        termStep = 1;
        playConsoleBeep(620);
        if (typeof onLowerSheep === 'function') onLowerSheep();
        updateTerminalUI();
        messageText = 'NEW SHEEP LOWERED INTO ENCLOSURE 01.';
        messageTimer = 3.0;
      } else if (type === 'seqRetract') {
        if (termStep !== 1) { playConsoleBeep(240); return; }
        termStep = 2;
        winchCable.visible = false;
        playCreak(false);
        if (typeof onRetractRope === 'function') onRetractRope();
        updateTerminalUI();
        messageText = 'ROPE RETRACTED.';
        messageTimer = 2.6;
      } else if (type === 'seqSeal') {
        if (termStep !== 2) { playConsoleBeep(240); return; }
        termStep = 3;
        sealLid.visible = true;
        playSlamTrap();
        if (typeof onSealHatch === 'function') onSealHatch();
        updateTerminalUI();
        messageText = 'SKYLIGHT SEALED & LIGHT OFF. CHOOSE: RELEASE OR CONTAIN.';
        messageTimer = 4.2;
      } else if (type === 'seqRelease') {
        if (termStep !== 3) { playConsoleBeep(240); return; }
        termStep = 4;
        decisionText = 'RELEASE';
        playConsoleBeep(760);
        if (typeof onReleaseSubject === 'function') onReleaseSubject();
        updateTerminalUI();
        messageText = 'DOOR BELOW UNLOCKED — SUBJECT RELEASED.';
        messageTimer = 4.2;
      } else if (type === 'seqContain') {
        if (termStep !== 3) { playConsoleBeep(240); return; }
        termStep = 4;
        decisionText = 'CONTAIN';
        playSlamTrap();
        if (typeof onContainSubject === 'function') onContainSubject();
        updateTerminalUI();
        messageText = 'DOOR BELOW SEALED — SUBJECT CONTAINED.';
        messageTimer = 4.2;
      } else if (type === 'lockedFloor2') {
        playCreak(true);
        playConsoleBeep(260);
        messageText = 'ACCESS DENIED — OVERSEER FLOOR 02 LOCKED.';
        messageTimer = 3.0;
      }
    },
    getPrompt(target) {
      if (messageTimer > 0) return messageText;
      if (target === 'seqLower') return termStep === 0 ? 'STEP 1: DROP NEW SHEEP' : 'STEP ALREADY DONE';
      if (target === 'seqRetract') return termStep === 1 ? 'STEP 2: RETRACT ROPE' : 'LOCKED — DROP SHEEP FIRST';
      if (target === 'seqSeal') return termStep === 2 ? 'STEP 3: SEAL HATCH & LIGHTS OFF' : 'LOCKED — RETRACT ROPE FIRST';
      if (target === 'seqRelease') return termStep === 3 ? 'RELEASE — OPEN DOOR IN ROOM 01' : 'AWAITING SEAL';
      if (target === 'seqContain') return termStep === 3 ? 'CONTAIN — KEEP DOOR SHUT' : 'AWAITING SEAL';
      if (target === 'overseerConsole') return 'OVERSEER TERMINAL';
      if (target === 'lockedFloor2') return 'FLOOR 02 — LOCKED';
      return '';
    },
    update(dt, tSec) {
      if (messageTimer > 0) messageTimer -= dt;
      if (winchCable.visible) winchDrum.rotation.x = tSec * 0.15;

      for (let i = 0; i < cageSheep.length; i++) {
        const s = cageSheep[i];
        if (!s.mesh.visible) continue;
        s.mesh.rotation.y = Math.PI / 2 + Math.sin(tSec * 1.1 + s.phase) * 0.18;
      }
      waitingSheep1.rotation.y = Math.PI + Math.sin(tSec * 0.6) * 0.1;

      // One-shot assembly: pick 1 lamb from cage #4 (never replaced) -> enlarge -> park in waiting bay (2 total)
      if (assemblyState !== 'idle' && assemblyState !== 'done') {
        assemblyTimer += dt;
        if (assemblyState === 'pick') {
          const p = Math.min(1, assemblyTimer / 1.8);
          armPivot.rotation.y = p * 0.55;
          if (p >= 1) {
            cageSheep[PICK_INDEX].mesh.visible = false; // permanently empty cage
            if (rackLabelMat.map) rackLabelMat.map.dispose();
            rackLabelMat.map = makeScreenTexture('STOCK: MINI', '8 / 9 STAGED', '1 DISPATCHED', '#ffd166');
            rackLabelMat.needsUpdate = true;
            assemblyState = 'carry';
            assemblyTimer = 0;
          }
        } else if (assemblyState === 'carry') {
          const p = Math.min(1, assemblyTimer / 2.0);
          armPivot.rotation.y = 0.55 + p * (Math.PI - 0.55);
          activeSpecimen.visible = true;
          activeSpecimen.scale.setScalar(0.2);
          const a = armPivot.rotation.y;
          activeSpecimen.position.set(
            armPivot.position.x - Math.sin(a) * 1.7,
            0.95 - p * 0.72,
            armPivot.position.z - Math.cos(a) * 1.7
          );
          if (p >= 1) {
            assemblyState = 'enlarge';
            assemblyTimer = 0;
          }
        } else if (assemblyState === 'enlarge') {
          const p = Math.min(1, assemblyTimer / 2.4);
          armPivot.rotation.y = Math.PI;
          activeSpecimen.position.set(PAD_X, 0.19, PAD_Z);
          activeSpecimen.rotation.y = tSec * 1.2;
          activeSpecimen.scale.setScalar(0.2 + p * 0.52);
          laserBeamMat.opacity = 0.35 + Math.sin(tSec * 28) * 0.12;
          if (p >= 1) {
            laserBeamMat.opacity = 0;
            assemblyState = 'slide';
            assemblyTimer = 0;
          }
        } else if (assemblyState === 'slide') {
          const p = Math.min(1, assemblyTimer / 1.8);
          activeSpecimen.scale.setScalar(0.72);
          activeSpecimen.rotation.y = Math.PI;
          activeSpecimen.position.set(
            PAD_X + p * (ROOM4_CX - 1.65 - PAD_X),
            0.19 * (1 - p),
            PAD_Z + p * (WAIT_Z - PAD_Z)
          );
          if (p >= 1) {
            assemblyState = 'done';
            activeSpecimen.position.set(ROOM4_CX - 1.65, 0, WAIT_Z);
            armPivot.rotation.y = 0;
          }
        }
      } else if (assemblyState === 'done') {
        activeSpecimen.rotation.y = Math.PI + Math.cos(tSec * 0.5) * 0.1;
      }
    }
  };
};
