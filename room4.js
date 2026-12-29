// room4.js — Seamless Room 04 module ("Overseer Floor 01")
// Isolated at (270, 34) — matches index.html (x > 250) and room1.js overseerPortalCam.
// Syncs winchCable directly to Room 1's rope + replaces console controls with Experiment Results (100 subjects).
// Faces the laser enlarger pad automatically on arrival via onSetLook.
window.initRoom4 = function (ctx) {
  const {
    scene,
    playCreak,
    isMuted,
    getRoom1Stats,
    onSetLook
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

  // One-shot assembly state (runs ONCE when player enters Room 4)
  let assemblyState = 'idle'; // idle | pick | carry | enlarge | slide | done
  let assemblyTimer = 0;

  // Experiment Results leaderboard state
  // 0 = AROUND YOUR RANK, 1 = TOP 8 (FASTEST), 2 = BOTTOM 8 (OLD AGE)
  let viewPage = 0;
  let leaderboard = [];
  let playerRank = 1;
  let lastStats = { feedCount: 0, waitSeconds: 0 };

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
  // Experiment Leaderboard Generator (100 subjects total)
  // Lowest feeds / shortest wait rank near #1; longest feed until old age (10-12 yrs)
  // ---------------------------------------------------------------------------
  function formatDuration(sec) {
    if (sec >= 365 * 86400) {
      return `${(sec / (365 * 86400)).toFixed(1)} YRS`;
    }
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return m > 0 ? `${m}M ${String(s).padStart(2, '0')}S` : `${s}S`;
  }

  function buildLeaderboard(playerFeeds, playerWaitSec) {
    const entries = [];
    // Add 99 simulated subjects spanning 0 feeds up to 10-12 years (old age)
    for (let i = 1; i <= 99; i++) {
      let feeds = 0;
      let waitSec = 0;
      let note = '';
      if (i <= 10) {
        // Quickest subjects: 0 feeds, let it starve quickly (18s..38s)
        feeds = 0;
        waitSec = 17 + i * 2;
      } else if (i <= 40) {
        // Fed 1-3 times
        feeds = 1 + (i % 3);
        waitSec = 45 + (i - 10) * 14;
      } else if (i <= 78) {
        // Kept it alive much longer
        feeds = 4 + (i % 15);
        waitSec = 500 + (i - 40) * 85;
      } else {
        // Bottom subjects: fed until the sheep died of old age (10-12 years)
        const yrs = 10.0 + ((i - 78) / 21) * 2.0;
        feeds = 400 + (i - 78) * 14;
        waitSec = yrs * 365 * 86400;
        note = 'OLD AGE';
      }
      entries.push({
        id: `SUBJ-${String(100 + i).padStart(3, '0')}`,
        feeds,
        waitSec,
        note,
        isPlayer: false
      });
    }

    entries.push({
      id: 'YOU',
      feeds: playerFeeds,
      waitSec: playerWaitSec,
      note: playerFeeds === 0 ? 'NO FEED' : '',
      isPlayer: true
    });

    // Sort: fewest feeds first, then shortest wait time first
    entries.sort((a, b) => (a.feeds - b.feeds) || (a.waitSec - b.waitSec));

    let rank = 1;
    entries.forEach((e, idx) => {
      e.rank = idx + 1;
      if (e.isPlayer) rank = e.rank;
    });
    return { entries, rank };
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
    ctx2.font = 'bold 28px Courier New, monospace';
    ctx2.textAlign = 'center';
    ctx2.fillText(title, 256, 62);
    ctx2.fillStyle = '#d9f6fa';
    ctx2.font = '23px Courier New, monospace';
    ctx2.fillText(line1, 256, 130);
    ctx2.fillText(line2, 256, 176);
    return new THREE.CanvasTexture(c);
  }

  function makeLeaderboardTexture() {
    const c = document.createElement('canvas');
    c.width = 768; c.height = 384;
    const g = c.getContext('2d');

    g.fillStyle = '#0b1418';
    g.fillRect(0, 0, 768, 384);
    g.strokeStyle = '#7af0ff';
    g.lineWidth = 6;
    g.strokeRect(10, 10, 748, 364);

    // Header
    g.fillStyle = '#7af0ff';
    g.font = 'bold 24px Courier New, monospace';
    g.textAlign = 'left';
    const pageTitle = viewPage === 0
      ? `EXPERIMENT RESULTS — YOUR RANK: #${playerRank} / 100`
      : viewPage === 1
        ? 'TOP SUBJECTS (1 – 8) — FASTEST'
        : 'LONGEST SUBJECTS (93 – 100) — OLD AGE';
    g.fillText(pageTitle, 28, 46);

    g.fillStyle = '#ffd166';
    g.font = '18px Courier New, monospace';
    g.fillText(
      `YOUR DATA: FED ${lastStats.feedCount}x  |  WAIT ${formatDuration(lastStats.waitSeconds)}`,
      28, 78
    );

    g.strokeStyle = 'rgba(122, 240, 255, 0.35)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(24, 94); g.lineTo(744, 94); g.stroke();

    // Column headers
    g.fillStyle = '#8ecae6';
    g.font = 'bold 16px Courier New, monospace';
    g.fillText('RANK', 28, 118);
    g.fillText('SUBJECT', 110, 118);
    g.fillText('FEEDS', 280, 118);
    g.fillText('DURATION', 410, 118);
    g.fillText('NOTE', 590, 118);

    let startIdx = 0;
    if (viewPage === 0) startIdx = Math.max(0, Math.min(92, playerRank - 4));
    else if (viewPage === 1) startIdx = 0;
    else startIdx = 92;

    const slice = leaderboard.slice(startIdx, startIdx + 8);
    slice.forEach((row, i) => {
      const y = 148 + i * 26;
      if (row.isPlayer) {
        g.fillStyle = 'rgba(255, 209, 102, 0.2)';
        g.fillRect(22, y - 18, 724, 24);
        g.fillStyle = '#ffd166';
        g.font = 'bold 17px Courier New, monospace';
      } else {
        g.fillStyle = row.note === 'OLD AGE' ? '#ff9f8e' : '#d9f6fa';
        g.font = '16px Courier New, monospace';
      }
      g.fillText(`#${row.rank}`, 28, y);
      g.fillText(row.id, 110, y);
      g.fillText(`${row.feeds}x`, 280, y);
      g.fillText(formatDuration(row.waitSec), 410, y);
      g.fillText(row.note || '—', 590, y);
    });

    g.fillStyle = 'rgba(122, 240, 255, 0.7)';
    g.font = '14px Courier New, monospace';
    g.textAlign = 'center';
    g.fillText('CLICK SCREEN TO CYCLE: YOUR RANK / TOP 8 / OLD AGE (10–12 YRS)', 384, 360);

    return new THREE.CanvasTexture(c);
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
  const floorMat = new THREE.MeshStandardMaterial({ map: makeGridFloorTexture(), roughness: 0.72, metalness: 0.25 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xc2c9ce, roughness: 0.85, metalness: 0.08 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x9fa8af, roughness: 0.9 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2c3238, roughness: 0.45, metalness: 0.75 });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xd4a42a, roughness: 0.65 });
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x9be9ff, transparent: true, opacity: 0.2, side: THREE.DoubleSide });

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
  winchCable.visible = false; // synced directly to Room 1's live rope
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
  const PICK_INDEX = 4;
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
  // North Wall: Experiment Results Display (no manual control buttons)
  // ---------------------------------------------------------------------------
  const screenMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.55, 0.14), steelMat);
  boardFrame.position.set(ROOM4_CX, 1.95, ROOM4_CZ - 4.9);
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.25), screenMat);
  screenMesh.position.set(ROOM4_CX, 1.95, ROOM4_CZ - 4.82);
  screenMesh.userData = { interact: 'resultsScreen', room: 'room4' };
  scene.add(boardFrame, screenMesh);
  interactables.push(screenMesh);

  function refreshLeaderboardScreen() {
    if (typeof getRoom1Stats === 'function') {
      const s = getRoom1Stats();
      if (s) lastStats = s;
    }
    const built = buildLeaderboard(lastStats.feedCount, lastStats.waitSeconds);
    leaderboard = built.entries;
    playerRank = built.rank;
    if (screenMat.map) screenMat.map.dispose();
    screenMat.map = makeLeaderboardTexture();
    screenMat.needsUpdate = true;
  }

  // East wall door — placeholder for Room 5 (coming next)
  const lockDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.35, 1.4), steelMat);
  lockDoor.position.set(ROOM4_CX + ROOM4_W / 2 - 0.08, 1.175, ROOM4_CZ);
  lockDoor.userData = { interact: 'room5Door', room: 'room4' };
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
      camera.position.set(ROOM4_CX + 1.8, 1.65, ROOM4_CZ + 2.8);

      // Face the laser enlarger pad (with the glass cage rack visible right behind it)
      const dx = PAD_X - camera.position.x;
      const dz = (PAD_Z - 0.5) - camera.position.z;
      const targetYaw = Math.atan2(-dx, -dz);
      if (typeof onSetLook === 'function') {
        onSetLook(targetYaw, -0.06);
      }

      if (assemblyState === 'idle') {
        assemblyState = 'pick';
        assemblyTimer = 0;
      }
      viewPage = 0;
      refreshLeaderboardScreen();
      messageText = `EXPERIMENT COMPLETE — RANK #${playerRank} OF 100.`;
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
      if (Math.hypot(x - ROOM4_CX, z - ROOM4_CZ) < railR + radius + 0.05) return false;
      if (x < ROOM4_CX - 3.9 && z > ROOM4_CZ - 2.7 && z < ROOM4_CZ + 1.2) return false;
      return true;
    },
    handleTransition(camera) {
      activeCameraRef = camera;
    },
    triggerInteract(type) {
      if (type === 'resultsScreen') {
        viewPage = (viewPage + 1) % 3;
        refreshLeaderboardScreen();
        playConsoleBeep(580);
      } else if (type === 'room5Door') {
        playCreak(true);
        playConsoleBeep(260);
        messageText = 'ROOM 05 — COMING SOON.';
        messageTimer = 3.0;
      }
    },
    getPrompt(target) {
      if (messageTimer > 0) return messageText;
      if (target === 'resultsScreen') return 'CLICK/TAP TO CYCLE LEADERBOARD';
      if (target === 'room5Door') return 'ROOM 05 — LOCKED';
      return '';
    },
    update(dt, tSec) {
      if (messageTimer > 0) messageTimer -= dt;

      // Sync Room 4's winch rope directly to Room 1's actual rope state
      if (typeof getRoom1Stats === 'function') {
        const s = getRoom1Stats();
        if (s) {
          winchCable.visible = !!s.ropeVisible;
          if (winchCable.visible) {
            winchDrum.rotation.x = tSec * 0.2;
            const rise = Math.max(0, s.ropeY - 2.7);
            winchCable.position.y = 1.65 + rise * 0.85;
          }
        }
      }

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
            cageSheep[PICK_INDEX].mesh.visible = false;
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
