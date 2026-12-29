// room4.js — Seamless Room 04 module ("Overseer Floor 01")
// Isolated at (270, 34) — matches index.html (x > 250) and room1.js overseerPortalCam.
// Reached by climbing the rope out of Room 1's inner sheep pen during the hazmat phase.
window.initRoom4 = function (ctx) {
  const {
    scene,
    playCreak,
    playSlamTrap,
    isMuted,
    onDropBackToRoom1
  } = ctx;

  function getAudioCtx() {
    return ctx.audioCtx;
  }

  // Isolated Room 4 coordinates (matches room1.js)
  const ROOM4_CX = 270.0;
  const ROOM4_CZ = 34.0;
  const ROOM4_W = 11.0;
  const ROOM4_D = 11.0;
  const ROOM4_H = 3.8;
  const HATCH_R = 1.78;

  // Room 1 enclosure center (for the observation portal looking down at the sheep)
  const R1_CX = 80.0;
  const R1_CZ = 34.0;

  let playerInRoom4 = false;
  let activeCameraRef = null;
  let messageText = '';
  let messageTimer = 0;

  let hatchOpen = true;
  let dropPending = false;

  const interactables = [];

  // ---------------------------------------------------------------------------
  // Subtle Console Beep SFX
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
  // Helper: Procedural Steel / Console Canvas Textures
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

  function makeScreenTexture(title, line1, line2, accent = '#7af0ff') {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const ctx2 = c.getContext('2d');
    ctx2.fillStyle = '#0d161b';
    ctx2.fillRect(0, 0, 512, 256);
    ctx2.strokeStyle = accent;
    ctx2.lineWidth = 6;
    ctx2.strokeRect(10, 10, 492, 236);
    ctx2.fillStyle = accent;
    ctx2.font = 'bold 30px Courier New, monospace';
    ctx2.textAlign = 'center';
    ctx2.fillText(title, 256, 62);
    ctx2.fillStyle = '#d9f6fa';
    ctx2.font = '24px Courier New, monospace';
    ctx2.fillText(line1, 256, 134);
    ctx2.fillText(line2, 256, 178);
    return new THREE.CanvasTexture(c);
  }

  // ---------------------------------------------------------------------------
  // Room 4 Shell — Sterile Cool-Lit Observation Deck
  // ---------------------------------------------------------------------------
  const floorMat = new THREE.MeshStandardMaterial({
    map: makeGridFloorTexture(),
    roughness: 0.72,
    metalness: 0.25
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xc2c9ce,
    roughness: 0.85,
    metalness: 0.08
  });
  const ceilMat = new THREE.MeshStandardMaterial({
    color: 0x9fa8af,
    roughness: 0.9
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x2c3238,
    roughness: 0.45,
    metalness: 0.75
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    color: 0xd4a42a,
    roughness: 0.65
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

  // Cool fluorescent ceiling panels & lights (visible looking up through Room 1's skylight)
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
  // Bird's-Eye Portal in the Center Floor -> 3/4 angled view of Room 1 sheep
  // ---------------------------------------------------------------------------
  const birdEyeRT = new THREE.WebGLRenderTarget(1024, 1024);
  const birdEyeCam = new THREE.PerspectiveCamera(78, 1.0, 0.1, 20);
  // Positioned slightly south of center inside Room 1's ceiling for a readable 3/4 view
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

  // Heavy steel rim & hazard ring framing the observation opening
  const rimOuter = new THREE.Mesh(
    new THREE.TorusGeometry(HATCH_R + 0.1, 0.1, 10, 32),
    steelMat
  );
  rimOuter.rotation.x = Math.PI / 2;
  rimOuter.position.set(ROOM4_CX, 0.06, ROOM4_CZ);

  const hazardRing = new THREE.Mesh(
    new THREE.RingGeometry(HATCH_R + 0.16, HATCH_R + 0.42, 32),
    hazardMat
  );
  hazardRing.rotation.x = -Math.PI / 2;
  hazardRing.position.set(ROOM4_CX, 0.015, ROOM4_CZ);
  scene.add(rimOuter, hazardRing);

  // Low safety railing posts around the bird's-eye pit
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

  // Overhead pulley / winch rig directly above the opening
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
  // Overseer Control Console (North wall — visible from Room 1 skylight below)
  // ---------------------------------------------------------------------------
  const consoleGroup = new THREE.Group();
  const desk = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.05, 0.85), steelMat);
  desk.position.set(0, 0.525, 0);

  const monitorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 0.12), steelMat);
  monitorFrame.position.set(0, 1.68, -0.25);

  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 0.94),
    new THREE.MeshBasicMaterial({
      map: makeScreenTexture('ENCLOSURE 01 — ACTIVE', 'SPECIMEN: REPLACED', 'CYCLE: CONTINUOUS')
    })
  );
  screenMesh.position.set(0, 1.68, -0.18);
  screenMesh.userData = { interact: 'overseerConsole', room: 'room4' };

  const dropBtn = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.14, 0.26),
    new THREE.MeshStandardMaterial({ color: 0xc93b2f, emissive: 0x3b0c08, roughness: 0.4 })
  );
  dropBtn.position.set(1.05, 1.1, 0.12);
  dropBtn.userData = { interact: 'dropHatch', room: 'room4' };

  const dropLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.65, 0.32),
    new THREE.MeshBasicMaterial({
      map: makeScreenTexture('HATCH', 'DROP IN', '', '#ff7b6b')
    })
  );
  dropLabel.position.set(1.05, 1.38, -0.12);
  dropLabel.rotation.x = -0.3;

  consoleGroup.add(desk, monitorFrame, screenMesh, dropBtn, dropLabel);
  consoleGroup.position.set(ROOM4_CX, 0, ROOM4_CZ - 3.9);
  scene.add(consoleGroup);
  interactables.push(screenMesh, dropBtn);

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
      camera.position.set(ROOM4_CX, 1.65, ROOM4_CZ + 3.15);
      messageText = 'ROOM 04 — OVERSEER FLOOR 01.';
      messageTimer = 4.5;
      playConsoleBeep(660);
    },
    renderPortal(renderer) {
      if (!playerInRoom4) return;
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
      // Keep player outside the central bird's-eye hatch railing
      const distCenter = Math.hypot(x - ROOM4_CX, z - ROOM4_CZ);
      if (distCenter < railR + radius + 0.05) return false;
      // Keep player from walking through the north console desk
      if (z < ROOM4_CZ - 3.3 && Math.abs(x - ROOM4_CX) < 1.95) return false;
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
        playConsoleBeep(580);
        messageText = 'LOG 01: SUBJECTS KEEP PRESSING "FEED". NONE ESCAPE.';
        messageTimer = 4.2;
      } else if (type === 'dropHatch') {
        hatchOpen = true;
        dropPending = true;
        playSlamTrap();
        messageText = 'DROPPING BACK INTO ENCLOSURE 01...';
        messageTimer = 2.0;
      } else if (type === 'lockedFloor2') {
        playCreak(true);
        playConsoleBeep(260);
        messageText = 'ACCESS DENIED — OVERSEER FLOOR 02 LOCKED.';
        messageTimer = 3.0;
      }
    },
    getPrompt(target) {
      if (messageTimer > 0) return messageText;
      if (target === 'overseerConsole') return 'CLICK/TAP TO READ LOG';
      if (target === 'dropHatch') return 'CLICK/TAP TO DROP BACK TO ROOM 01';
      if (target === 'lockedFloor2') return 'FLOOR 02 — LOCKED';
      return '';
    },
    update(dt, tSec) {
      if (messageTimer > 0) messageTimer -= dt;
      winchDrum.rotation.x = tSec * 0.15;
    }
  };
};
