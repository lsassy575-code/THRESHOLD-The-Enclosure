// room3.js — Seamless Room 03 module ("The Doorway Vault")
// Door 3 mounted flush against the NORTH face of pillar (row 4, col 3 -> x=12, z=16, front face z=14)
// Contains 12 doors: 11 dead ends, 1 real entrance into a crouch tunnel that slides & drops you into Room 1's inner ring.
// Escaped flies burst out of the corridor portal when the real door is opened (or immediately if left open), then vanish to recycle.
window.initRoom3 = function (ctx) {
  const { scene, makeWoodTexture, playCreak, onExitRoom3, onDropIntoRoom1 } = ctx;

  // Main maze placement for Door 3 (north face of pillar MAP[4][3], facing -Z)
  const DOOR3_WORLD_X = 12.0;
  const DOOR3_WORLD_Z = 14.0;

  // Isolated Room 3 coordinates (keep 180 < x < 250 so it never collides with Maze / Room 1 / Room 2 / Room 4)
  const ROOM3_CX = 200.0;
  const ROOM3_START_Z = 20.0;
  const HALL_W = 7.2;
  const HALL_LEN = 34.0;
  const HALL_H = 3.2;
  const HALL_RIGHT_X = ROOM3_CX + HALL_W / 2;

  // Tunnel leading from the single real door -> drops into Room 1's inner sheep pen
  const REAL_DOOR_INDEX = 7; // right side, 2nd slot from front (0..5 left, 6..11 right)
  const TUNNEL_START_X = HALL_RIGHT_X + 0.12;
  const TUNNEL_END_X = 222.0;
  const TUNNEL_DROP_X = HALL_RIGHT_X + 2.2; // auto-slide triggers a short crawl in
  const TUNNEL_H = 1.35;
  const TUNNEL_W = 1.24;

  // Room 1 inner enclosure center (for the live drop-in portal preview at the end of the tunnel)
  const R1_CX = 80.0;
  const R1_CZ = 34.0;

  let door3Open = false;
  let door3Angle = 0;
  let door3TargetAngle = 0;

  let exitDoorOpen = false;
  let exitDoorAngle = 0;
  let exitDoorTargetAngle = 0;

  let messageText = '';
  let messageTimer = 0;

  // Automatic forward push down the crawl space
  let isAutoSliding = false;
  let slideCameraRef = null;
  const SLIDE_SPEED = 7.5; // adjust faster/slower to taste

  const woodMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#463222'), roughness: 0.92 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#241911'), roughness: 0.96 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x352520, roughness: 1.0 });
  const hallWallMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#2e271d'), roughness: 0.95 });
  const hallFloorMat = new THREE.MeshStandardMaterial({ color: 0x242019, roughness: 1.0 });
  const tunnelMat = new THREE.MeshStandardMaterial({ color: 0x1b1813, roughness: 1.0 });

  const interactables = [];

  // ---------------------------------------------------------------------------
  // Door 3 Entrance (in main maze) + Live 3D Portal into Room 03 (facing -Z)
  // ---------------------------------------------------------------------------
  const door3PortalRT = new THREE.WebGLRenderTarget(1024, 1024);
  const door3PortalCam = new THREE.PerspectiveCamera(86, 1.36 / 2.38, 0.1, 60);
  door3PortalCam.position.set(ROOM3_CX, 1.45, ROOM3_START_Z + 0.6);
  door3PortalCam.lookAt(ROOM3_CX, 1.15, ROOM3_START_Z + 18.0);

  const door3PortalMat = new THREE.MeshBasicMaterial({
    map: door3PortalRT.texture,
    color: 0xffffff
  });
  const door3Recess = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 2.38), door3PortalMat);
  door3Recess.rotation.y = Math.PI;
  door3Recess.position.set(DOOR3_WORLD_X, 1.19, DOOR3_WORLD_Z - 0.02);
  door3Recess.visible = false;
  scene.add(door3Recess);

  const fTop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.16), darkWoodMat);
  fTop.position.set(DOOR3_WORLD_X, 2.42, DOOR3_WORLD_Z - 0.05);
  const fL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.48, 0.16), darkWoodMat);
  fL.position.set(DOOR3_WORLD_X - 0.73, 1.24, DOOR3_WORLD_Z - 0.05);
  const fR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.48, 0.16), darkWoodMat);
  fR.position.set(DOOR3_WORLD_X + 0.73, 1.24, DOOR3_WORLD_Z - 0.05);
  scene.add(fTop, fL, fR);

  const door3Pivot = new THREE.Group();
  door3Pivot.position.set(DOOR3_WORLD_X - 0.66, 1.19, DOOR3_WORLD_Z - 0.08);
  const door3Mesh = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.32, 0.09), woodMat);
  door3Mesh.position.set(0.66, 0, 0);
  door3Mesh.userData = { interact: 'door3', room: 'room3' };
  const door3Knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xb89b4d, metalness: 0.7, roughness: 0.3 })
  );
  door3Knob.position.set(1.12, -0.08, -0.08);
  door3Knob.userData = { interact: 'door3', room: 'room3' };
  door3Pivot.add(door3Mesh, door3Knob);
  scene.add(door3Pivot);
  interactables.push(door3Mesh, door3Knob);

  // ---------------------------------------------------------------------------
  // Room 3 Interior — 12 Doors (11 Dead Ends, 1 Tunnel Drop into Room 1)
  // ---------------------------------------------------------------------------
  const hFloor = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_LEN), hallFloorMat);
  hFloor.rotation.x = -Math.PI / 2;
  hFloor.position.set(ROOM3_CX, 0, ROOM3_START_Z + HALL_LEN / 2);
  const hCeil = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_LEN), hallFloorMat);
  hCeil.rotation.x = Math.PI / 2;
  hCeil.position.set(ROOM3_CX, HALL_H, ROOM3_START_Z + HALL_LEN / 2);

  const hWallL = new THREE.Mesh(new THREE.PlaneGeometry(HALL_LEN, HALL_H), hallWallMat);
  hWallL.rotation.y = Math.PI / 2;
  hWallL.position.set(ROOM3_CX - HALL_W / 2, HALL_H / 2, ROOM3_START_Z + HALL_LEN / 2);
  const hWallR = new THREE.Mesh(new THREE.PlaneGeometry(HALL_LEN, HALL_H), hallWallMat);
  hWallR.rotation.y = -Math.PI / 2;
  hWallR.position.set(HALL_RIGHT_X, HALL_H / 2, ROOM3_START_Z + HALL_LEN / 2);

  const hWallBack = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_H), hallWallMat);
  hWallBack.rotation.y = Math.PI;
  hWallBack.position.set(ROOM3_CX, HALL_H / 2, ROOM3_START_Z + HALL_LEN);
  const hWallFront = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_H), hallWallMat);
  hWallFront.position.set(ROOM3_CX, HALL_H / 2, ROOM3_START_Z);
  scene.add(hFloor, hCeil, hWallL, hWallR, hWallBack, hWallFront);

  [ROOM3_START_Z + 7, ROOM3_START_Z + 17, ROOM3_START_Z + 27].forEach((lz) => {
    const l = new THREE.PointLight(0xd9cfa2, 1.05, 16, 1.3);
    l.position.set(ROOM3_CX, HALL_H - 0.35, lz);
    scene.add(l);
  });

  // ---------------------------------------------------------------------------
  // Exit Door Inside Room 3 — Swings open to reveal live Sector 00 Maze Portal
  // ---------------------------------------------------------------------------
  const exitPortalRT = new THREE.WebGLRenderTarget(1024, 1024);
  const exitPortalCam = new THREE.PerspectiveCamera(78, 1.36 / 2.38, 0.1, 60);
  exitPortalCam.position.set(DOOR3_WORLD_X, 1.45, DOOR3_WORLD_Z - 0.25);
  exitPortalCam.lookAt(DOOR3_WORLD_X, 1.35, DOOR3_WORLD_Z - 12.0);

  const exitRecess = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 2.38),
    new THREE.MeshBasicMaterial({ map: exitPortalRT.texture, color: 0xffffff })
  );
  exitRecess.position.set(ROOM3_CX, 1.19, ROOM3_START_Z + 0.02);
  exitRecess.visible = false;
  scene.add(exitRecess);

  const efTop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.16), darkWoodMat);
  efTop.position.set(ROOM3_CX, 2.42, ROOM3_START_Z + 0.05);
  const efL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.48, 0.16), darkWoodMat);
  efL.position.set(ROOM3_CX - 0.73, 1.24, ROOM3_START_Z + 0.05);
  const efR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.48, 0.16), darkWoodMat);
  efR.position.set(ROOM3_CX + 0.73, 1.24, ROOM3_START_Z + 0.05);
  scene.add(efTop, efL, efR);

  const exitDoorPivot = new THREE.Group();
  exitDoorPivot.position.set(ROOM3_CX - 0.66, 1.19, ROOM3_START_Z + 0.08);
  const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.32, 0.09), darkWoodMat);
  exitDoor.position.set(0.66, 0, 0);
  exitDoor.userData = { interact: 'exitRoom3', room: 'room3' };
  const exitKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xb89b4d, metalness: 0.7, roughness: 0.3 })
  );
  exitKnob.position.set(1.12, -0.08, 0.08);
  exitKnob.userData = { interact: 'exitRoom3', room: 'room3' };
  exitDoorPivot.add(exitDoor, exitKnob);
  scene.add(exitDoorPivot);
  interactables.push(exitDoor, exitKnob);

  // ---------------------------------------------------------------------------
  // 12 Side Doors (6 left, 6 right). Only index 7 leads into the crouch tunnel.
  // ---------------------------------------------------------------------------
  const vaultDoors = [];
  let realDoorZ = ROOM3_START_Z + 10.0;

  for (let i = 0; i < 12; i++) {
    const isLeft = i < 6;
    const slot = i % 6;
    const dz = ROOM3_START_Z + 4.2 + slot * 4.8;
    const wallX = isLeft ? ROOM3_CX - HALL_W / 2 : HALL_RIGHT_X;
    const isReal = i === REAL_DOOR_INDEX;
    if (isReal) realDoorZ = dz;

    if (isReal) {
      const topHeader = new THREE.Mesh(
        new THREE.PlaneGeometry(1.26, 1.11),
        hallWallMat
      );
      topHeader.rotation.y = -Math.PI / 2;
      topHeader.position.set(wallX - 0.02, 1.11 + 1.11 / 2, dz);
      scene.add(topHeader);
    }

    const pivot = new THREE.Group();
    pivot.position.set(wallX + (isLeft ? 0.08 : -0.08), 1.1, dz - 0.62);
    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.18, 1.24), woodMat);
    doorMesh.position.set(0, 0, 0.62);
    doorMesh.userData = { interact: `vaultDoor_${i}`, room: 'room3' };

    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x9c8240, metalness: 0.7, roughness: 0.3 })
    );
    knob.position.set(isLeft ? 0.07 : -0.07, -0.06, 1.05);
    knob.userData = { interact: `vaultDoor_${i}`, room: 'room3' };

    pivot.add(doorMesh, knob);
    scene.add(pivot);
    interactables.push(doorMesh, knob);

    vaultDoors.push({
      id: `vaultDoor_${i}`,
      pivot,
      open: false,
      angle: 0,
      targetAngle: 0,
      isLeft,
      isReal,
      z: dz
    });
  }

  // ---------------------------------------------------------------------------
  // Crouch Tunnel from the Single Real Door -> Drops into Room 1's Inner Ring
  // ---------------------------------------------------------------------------
  const tunnelLen = TUNNEL_END_X - TUNNEL_START_X;
  const tunnelCenterX = TUNNEL_START_X + tunnelLen / 2;

  const tFloor = new THREE.Mesh(new THREE.PlaneGeometry(tunnelLen, TUNNEL_W), tunnelMat);
  tFloor.rotation.x = -Math.PI / 2;
  tFloor.position.set(tunnelCenterX, 0.01, realDoorZ);

  const tCeil = new THREE.Mesh(new THREE.PlaneGeometry(tunnelLen, TUNNEL_W), tunnelMat);
  tCeil.rotation.x = Math.PI / 2;
  tCeil.position.set(tunnelCenterX, TUNNEL_H, realDoorZ);

  const tWallN = new THREE.Mesh(new THREE.PlaneGeometry(tunnelLen, TUNNEL_H), tunnelMat);
  tWallN.position.set(tunnelCenterX, TUNNEL_H / 2, realDoorZ - TUNNEL_W / 2);

  const tWallS = new THREE.Mesh(new THREE.PlaneGeometry(tunnelLen, TUNNEL_H), tunnelMat);
  tWallS.rotation.y = Math.PI;
  tWallS.position.set(tunnelCenterX, TUNNEL_H / 2, realDoorZ + TUNNEL_W / 2);

  scene.add(tFloor, tCeil, tWallN, tWallS);

  const tunnelLight = new THREE.PointLight(0xd9cfa2, 1.35, 18, 1.25);
  tunnelLight.position.set(TUNNEL_START_X + 3.0, TUNNEL_H - 0.18, realDoorZ);
  scene.add(tunnelLight);

  // ---------------------------------------------------------------------------
  // Escaped Flies Swarm (armed by default on first visit + re-armed by Room 1;
  // bursts out of the corridor portal when real door opens, or immediately if left open)
  // ---------------------------------------------------------------------------
  const DOOR_FLY_COUNT = 110;
  const dFlyGeo = new THREE.BoxGeometry(0.05, 0.034, 0.05);
  const dFlyMat = new THREE.MeshBasicMaterial({ color: 0x050505 });
  const doorFlies = [];
  let doorFliesArmed = true;
  let doorFliesActive = false;

  for (let i = 0; i < DOOR_FLY_COUNT; i++) {
    const m = new THREE.Mesh(dFlyGeo, dFlyMat);
    m.visible = false;
    scene.add(m);
    doorFlies.push({
      mesh: m,
      vx: -(2.8 + Math.random() * 4.2),
      vy: (Math.random() - 0.15) * 1.4,
      vz: (Math.random() - 0.5) * 3.2,
      startY: 0.18 + Math.random() * 0.92,
      startZ: realDoorZ + (Math.random() - 0.5) * (TUNNEL_W - 0.2),
      phase: Math.random() * Math.PI * 2,
      delay: Math.random() * 0.45,
      elapsed: 0,
      life: 1.4 + Math.random() * 1.1
    });
  }

  function playDoorFliesBurst(duration = 3.2) {
    const audioCtx = ctx.audioCtx;
    if (!audioCtx || (ctx.isMuted && ctx.isMuted())) return;
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const now = audioCtx.currentTime;

    // Master envelope: quick burst in, slow fade out as flies scatter
    const master = audioCtx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(1.0, now + 0.14);
    master.gain.exponentialRampToValueAtTime(0.001, now + duration);
    master.connect(audioCtx.destination);

    // 1. Swarm buzz oscillators (detuned sawtooth pair)
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const oscFilter = audioCtx.createBiquadFilter();
    const oscGain = audioCtx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(182, now);
    osc2.frequency.setValueAtTime(218, now);
    osc1.frequency.linearRampToValueAtTime(148, now + duration);
    osc2.frequency.linearRampToValueAtTime(184, now + duration);

    oscFilter.type = 'bandpass';
    oscFilter.frequency.setValueAtTime(240, now);
    oscFilter.frequency.exponentialRampToValueAtTime(190, now + duration);
    oscFilter.Q.value = 3.2;

    oscGain.gain.setValueAtTime(0.16, now);

    osc1.connect(oscFilter);
    osc2.connect(oscFilter);
    oscFilter.connect(oscGain);
    oscGain.connect(master);
    osc1.start(now); osc2.start(now);
    osc1.stop(now + duration + 0.05); osc2.stop(now + duration + 0.05);

    // 2. Wing-flutter noise layer that fades out with the buzz
    const len = Math.floor(audioCtx.sampleRate * duration);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = Math.random() * 2 - 1;
    }
    const noise = audioCtx.createBufferSource();
    noise.buffer = buf;
    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(280, now);
    bp.frequency.exponentialRampToValueAtTime(640, now + 0.4);
    bp.frequency.exponentialRampToValueAtTime(180, now + duration);
    bp.Q.value = 3.8;
    const ng = audioCtx.createGain();
    ng.gain.setValueAtTime(0.24, now);
    noise.connect(bp); bp.connect(ng); ng.connect(master);
    noise.start(now);
  }

  function triggerDoorFliesBurst() {
    doorFliesArmed = false;
    doorFliesActive = true;
    playDoorFliesBurst();
    for (const f of doorFlies) {
      f.elapsed = 0;
      f.mesh.position.set(HALL_RIGHT_X + 0.15, f.startY, f.startZ);
      f.mesh.visible = false;
    }
  }

  // End-of-tunnel drop portal showing a live view down into Room 1's inner sheep pen
  const dropEndPortalRT = new THREE.WebGLRenderTarget(512, 512);
  const dropEndPortalCam = new THREE.PerspectiveCamera(78, TUNNEL_W / TUNNEL_H, 0.1, 25);
  dropEndPortalCam.position.set(R1_CX, 4.15, R1_CZ + 1.35);
  dropEndPortalCam.lookAt(R1_CX, 0.85, R1_CZ);

  const tBackDrop = new THREE.Mesh(
    new THREE.PlaneGeometry(TUNNEL_W, TUNNEL_H),
    new THREE.MeshBasicMaterial({ map: dropEndPortalRT.texture, color: 0xffffff })
  );
  tBackDrop.rotation.y = -Math.PI / 2;
  tBackDrop.position.set(TUNNEL_END_X, TUNNEL_H / 2, realDoorZ);
  scene.add(tBackDrop);

  // Live portal covering ONLY the bottom half (0 to 1.11) looking straight down the tunnel
  const tunnelPortalRT = new THREE.WebGLRenderTarget(512, 512);
  const tunnelPortalCam = new THREE.PerspectiveCamera(72, 1.26 / 1.11, 0.1, 30);
  tunnelPortalCam.position.set(TUNNEL_START_X + 0.08, 1.11 * 0.55, realDoorZ);
  tunnelPortalCam.lookAt(TUNNEL_END_X, 1.11 * 0.55, realDoorZ);

  const tunnelRecess = new THREE.Mesh(
    new THREE.PlaneGeometry(1.26, 1.11),
    new THREE.MeshBasicMaterial({ map: tunnelPortalRT.texture, color: 0xffffff })
  );
  tunnelRecess.rotation.y = -Math.PI / 2;
  tunnelRecess.position.set(HALL_RIGHT_X - 0.02, 1.11 / 2, realDoorZ);
  tunnelRecess.visible = false;
  scene.add(tunnelRecess);

  return {
    interactables,
    tunnelBounds: {
      minX: TUNNEL_START_X,
      maxX: TUNNEL_END_X,
      z: realDoorZ,
      halfW: TUNNEL_W / 2
    },
    armTunnelFlies() {
      const realDoor = vaultDoors[REAL_DOOR_INDEX];
      if (realDoor && realDoor.open) {
        // Door is already open — flies don't get caught behind it, they escape right through
        if (!doorFliesActive) triggerDoorFliesBurst();
        else doorFliesArmed = false;
      } else {
        doorFliesArmed = true;
      }
    },
    isSliding() {
      return isAutoSliding;
    },
    renderPortal(renderer) {
      const prevTarget = renderer.getRenderTarget();

      if (!door3Open && Math.abs(door3Angle) < 0.03) {
        door3Recess.visible = false;
      } else {
        door3Recess.visible = false;
        renderer.setRenderTarget(door3PortalRT);
        renderer.clear();
        renderer.render(scene, door3PortalCam);
        door3Recess.visible = true;
      }

      if (!exitDoorOpen && Math.abs(exitDoorAngle) < 0.03) {
        exitRecess.visible = false;
      } else {
        exitRecess.visible = false;
        renderer.setRenderTarget(exitPortalRT);
        renderer.clear();
        renderer.render(scene, exitPortalCam);
        exitRecess.visible = true;
      }

      const realDoor = vaultDoors[REAL_DOOR_INDEX];
      if (!realDoor.open && Math.abs(realDoor.angle) < 0.03) {
        tunnelRecess.visible = false;
      } else {
        tBackDrop.visible = false;
        renderer.setRenderTarget(dropEndPortalRT);
        renderer.clear();
        renderer.render(scene, dropEndPortalCam);
        tBackDrop.visible = true;

        tunnelRecess.visible = false;
        renderer.setRenderTarget(tunnelPortalRT);
        renderer.clear();
        renderer.render(scene, tunnelPortalCam);
        tunnelRecess.visible = true;
      }

      renderer.setRenderTarget(prevTarget);
    },
    isDoorOpenAt(x, z) {
      return door3Open && Math.abs(x - DOOR3_WORLD_X) < 0.75 && Math.abs(z - DOOR3_WORLD_Z) < 1.2;
    },
    isInTunnel(x, z) {
      return x >= HALL_RIGHT_X - 0.05 && x <= TUNNEL_END_X && Math.abs(z - realDoorZ) < TUNNEL_W / 2 + 0.1;
    },
    checkRoomCollision(x, z, radius) {
      const realDoor = vaultDoors[REAL_DOOR_INDEX];
      const inTunnelZ = Math.abs(z - realDoorZ) <= TUNNEL_W / 2 - radius - 0.04;

      if (x >= HALL_RIGHT_X - radius - 0.1 && x <= TUNNEL_END_X - radius - 0.1) {
        if (!inTunnelZ) return false;
        // Only block the thin doorway plane when closed so players inside the tunnel never freeze
        if (!realDoor.open && x >= HALL_RIGHT_X - radius - 0.06 && x <= HALL_RIGHT_X + 0.06) return false;
        return true;
      }

      if (Math.abs(x - ROOM3_CX) > HALL_W / 2 - radius - 0.1) return false;
      if (z < ROOM3_START_Z + radius + 0.15) return false;
      if (z > ROOM3_START_Z + HALL_LEN - radius - 0.15) return false;
      return true;
    },
    handleTransition(camera) {
      if (camera.position.x < 60 && door3Open &&
          Math.abs(camera.position.x - DOOR3_WORLD_X) < 0.72 &&
          camera.position.z < DOOR3_WORLD_Z + 0.4 && camera.position.z > DOOR3_WORLD_Z - 0.9) {
        camera.position.x = ROOM3_CX;
        camera.position.z = ROOM3_START_Z + 1.2;
        exitDoorOpen = true;
        exitDoorTargetAngle = -Math.PI * 0.68;
        exitDoorAngle = exitDoorTargetAngle;
        return;
      }

      if (camera.position.x > 180 && camera.position.x < 250 && exitDoorOpen &&
          Math.abs(camera.position.x - ROOM3_CX) < 0.75 &&
          camera.position.z < ROOM3_START_Z + 0.85) {
        camera.position.x = DOOR3_WORLD_X;
        camera.position.z = DOOR3_WORLD_Z - 1.35;
        if (typeof onExitRoom3 === 'function') onExitRoom3(camera);
        return;
      }

      // Start automatic forward push a short distance into the tunnel
      if (!isAutoSliding && camera.position.x >= TUNNEL_DROP_X && camera.position.x < TUNNEL_END_X - 0.8 &&
          Math.abs(camera.position.z - realDoorZ) < 0.75) {
        isAutoSliding = true;
        slideCameraRef = camera;
        messageText = 'SOMETHING PULLS YOU FORWARD...';
        messageTimer = 2.2;
      }
    },
    triggerInteract(type) {
      if (type === 'door3') {
        door3Open = !door3Open;
        door3TargetAngle = door3Open ? Math.PI * 0.68 : 0;
        playCreak(!door3Open);
        if (door3Open) {
          messageText = 'ROOM 03 — TWELVE DOORS. ONE TUNNEL.';
          messageTimer = 3.0;
        }
        return;
      }
      if (type === 'exitRoom3') {
        exitDoorOpen = !exitDoorOpen;
        exitDoorTargetAngle = exitDoorOpen ? -Math.PI * 0.68 : 0;
        playCreak(!exitDoorOpen);
        if (exitDoorOpen) {
          messageText = 'WALK THROUGH TO RETURN TO SECTOR 00';
          messageTimer = 2.5;
        }
        return;
      }
      const d = vaultDoors.find(item => item.id === type);
      if (d) {
        d.open = !d.open;
        d.targetAngle = d.open ? (d.isLeft ? Math.PI * 0.62 : -Math.PI * 0.62) : 0;
        playCreak(!d.open);
        if (d.open) {
          if (d.isReal) {
            if (doorFliesArmed && !doorFliesActive) {
              triggerDoorFliesBurst();
            }
            messageText = 'A LOW TUNNEL OPENS AHEAD. CROUCH TO ENTER.';
            messageTimer = 4.5;
          } else {
            messageText = 'DEAD END.';
            messageTimer = 1.8;
          }
        }
      }
    },
    getPrompt(target) {
      if (messageTimer > 0) return messageText;
      if (target === 'door3') return door3Open ? 'ENTER ROOM 03' : 'CLICK/TAP TO OPEN DOOR 03';
      if (target === 'exitRoom3') return exitDoorOpen ? 'WALK THROUGH TO SECTOR 00' : 'CLICK/TAP TO OPEN EXIT DOOR';
      if (target && target.startsWith('vaultDoor_')) return 'CLICK/TAP TO OPEN DOOR';
      return '';
    },
    update(dt, tSec = 0) {
      if (messageTimer > 0) messageTimer -= dt;
      door3Angle += (door3TargetAngle - door3Angle) * Math.min(1, dt * 7);
      door3Pivot.rotation.y = door3Angle;
      exitDoorAngle += (exitDoorTargetAngle - exitDoorAngle) * Math.min(1, dt * 7);
      exitDoorPivot.rotation.y = exitDoorAngle;
      for (const d of vaultDoors) {
        d.angle += (d.targetAngle - d.angle) * Math.min(1, dt * 7);
        d.pivot.rotation.y = d.angle;
      }

      // If flies are armed while the real door is left open, let them escape immediately
      if (doorFliesArmed && !doorFliesActive && vaultDoors[REAL_DOOR_INDEX].open) {
        triggerDoorFliesBurst();
      }

      if (doorFliesActive) {
        let anyLeft = false;
        for (const f of doorFlies) {
          f.elapsed += dt;
          if (f.elapsed < f.delay) {
            anyLeft = true;
            continue;
          }
          const t = f.elapsed - f.delay;
          if (t < f.life) {
            anyLeft = true;
            f.mesh.visible = true;
            f.mesh.position.x = (HALL_RIGHT_X + 0.15) + f.vx * t;
            f.mesh.position.y = Math.max(0.12, f.startY + f.vy * t + Math.sin(tSec * 18 + f.phase) * 0.14);
            f.mesh.position.z = f.startZ + f.vz * t + Math.cos(tSec * 15 + f.phase) * 0.16;
          } else {
            f.mesh.visible = false;
          }
        }
        if (!anyLeft) {
          doorFliesActive = false;
        }
      }

      if (isAutoSliding && slideCameraRef) {
        slideCameraRef.position.x += SLIDE_SPEED * dt;
        slideCameraRef.position.z += (realDoorZ - slideCameraRef.position.z) * Math.min(1, dt * 8);
        if (slideCameraRef.position.x >= TUNNEL_END_X - 0.8) {
          isAutoSliding = false;
          const cam = slideCameraRef;
          slideCameraRef = null;
          if (typeof onDropIntoRoom1 === 'function') {
            onDropIntoRoom1(cam);
          }
        }
      }
    }
  };
};
