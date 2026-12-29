// room3.js — Seamless Room 03 module ("The Doorway Vault")
// Door 3 mounted flush against the NORTH face of pillar (row 4, col 3 -> x=12, z=16, front face z=14)
// Contains 12 doors: 11 dead ends, 1 real entrance into a crouch tunnel leading to Room 4.
window.initRoom3 = function (ctx) {
  const { scene, makeWoodTexture, playCreak, onExitRoom3, onEnterRoom4Tunnel } = ctx;

  // Main maze placement for Door 3 (north face of pillar MAP[4][3], facing -Z)
  const DOOR3_WORLD_X = 12.0;
  const DOOR3_WORLD_Z = 14.0;

  // Isolated Room 3 coordinates (keep x > 180 so it never collides with Maze / Room 1 / Room 2)
  const ROOM3_CX = 200.0;
  const ROOM3_START_Z = 20.0;
  const HALL_W = 7.2;
  const HALL_LEN = 34.0;
  const HALL_H = 3.2;

  // Tunnel leading from the single real door into Room 4
  const REAL_DOOR_INDEX = 7; // right side, 2nd slot from front (0..5 left, 6..11 right)
  const TUNNEL_START_X = ROOM3_CX + HALL_W / 2;
  const TUNNEL_END_X = 222.0;
  const TUNNEL_H = 1.35;
  const TUNNEL_W = 1.8;

  let door3Open = false;
  let door3Angle = 0;
  let door3TargetAngle = 0;
  let pendingExitTeleport = false;
  let tunnelEntered = false;

  let messageText = '';
  let messageTimer = 0;

  const woodMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#463222'), roughness: 0.92 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#241911'), roughness: 0.96 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x352520, roughness: 1.0 });
  const hallWallMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#2e271d'), roughness: 0.95 });
  const hallFloorMat = new THREE.MeshStandardMaterial({ color: 0x242019, roughness: 1.0 });
  const tunnelMat = new THREE.MeshStandardMaterial({ color: 0x1b1813, roughness: 1.0 });

  const interactables = [];

  // ---------------------------------------------------------------------------
  // Door 3 Entrance + Live 3D RenderTarget Portal into Room 03 (facing -Z)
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
  // Room 3 Interior — 12 Doors (11 Dead Ends, 1 Tunnel Entrance to Room 4)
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
  hWallR.position.set(ROOM3_CX + HALL_W / 2, HALL_H / 2, ROOM3_START_Z + HALL_LEN / 2);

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

  const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 0.1), darkWoodMat);
  exitDoor.position.set(ROOM3_CX, 1.1, ROOM3_START_Z + 0.08);
  exitDoor.userData = { interact: 'exitRoom3', room: 'room3' };
  scene.add(exitDoor);
  interactables.push(exitDoor);

  const vaultDoors = [];
  let realDoorZ = ROOM3_START_Z + 10.0;

  for (let i = 0; i < 12; i++) {
    const isLeft = i < 6;
    const slot = i % 6;
    const dz = ROOM3_START_Z + 4.2 + slot * 4.8;
    const wallX = isLeft ? ROOM3_CX - HALL_W / 2 : ROOM3_CX + HALL_W / 2;
    const isReal = i === REAL_DOOR_INDEX;
    if (isReal) realDoorZ = dz;

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.26, 2.22),
      isReal ? new THREE.MeshBasicMaterial({ color: 0x060504 }) : brickMat
    );
    backing.rotation.y = isLeft ? Math.PI / 2 : -Math.PI / 2;
    backing.position.set(wallX + (isLeft ? 0.02 : -0.02), 1.11, dz);
    scene.add(backing);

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
  // Crouch Tunnel from the Single Real Door -> Room 4
  // ---------------------------------------------------------------------------
  const tunnelLen = TUNNEL_END_X - TUNNEL_START_X;
  const tunnelCenterX = TUNNEL_START_X + tunnelLen / 2;

  const tFloor = new THREE.Mesh(new THREE.BoxGeometry(tunnelLen, 0.2, TUNNEL_W), tunnelMat);
  tFloor.position.set(tunnelCenterX, -0.1, realDoorZ);
  const tCeil = new THREE.Mesh(new THREE.BoxGeometry(tunnelLen, 0.2, TUNNEL_W), tunnelMat);
  tCeil.position.set(tunnelCenterX, TUNNEL_H + 0.1, realDoorZ);
  const tWallN = new THREE.Mesh(new THREE.BoxGeometry(tunnelLen, TUNNEL_H, 0.2), tunnelMat);
  tWallN.position.set(tunnelCenterX, TUNNEL_H / 2, realDoorZ - TUNNEL_W / 2);
  const tWallS = new THREE.Mesh(new THREE.BoxGeometry(tunnelLen, TUNNEL_H, 0.2), tunnelMat);
  tWallS.position.set(tunnelCenterX, TUNNEL_H / 2, realDoorZ + TUNNEL_W / 2);
  scene.add(tFloor, tCeil, tWallN, tWallS);

  const tunnelLight = new THREE.PointLight(0xa89b6e, 0.85, 14, 1.4);
  tunnelLight.position.set(tunnelCenterX, TUNNEL_H - 0.2, realDoorZ);
  scene.add(tunnelLight);

  return {
    interactables,
    tunnelBounds: {
      minX: TUNNEL_START_X - 0.4,
      maxX: TUNNEL_END_X,
      z: realDoorZ,
      halfW: TUNNEL_W / 2
    },
    renderPortal(renderer) {
      if (!door3Open && Math.abs(door3Angle) < 0.03) {
        door3Recess.visible = false;
        return;
      }
      door3Recess.visible = false;
      const prevTarget = renderer.getRenderTarget();
      renderer.setRenderTarget(door3PortalRT);
      renderer.clear();
      renderer.render(scene, door3PortalCam);
      door3Recess.visible = true;
      renderer.setRenderTarget(prevTarget);
    },
    isDoorOpenAt(x, z) {
      return door3Open && Math.abs(x - DOOR3_WORLD_X) < 0.75 && Math.abs(z - DOOR3_WORLD_Z) < 1.2;
    },
    isInTunnel(x, z) {
      return x >= TUNNEL_START_X - 0.3 && x <= TUNNEL_END_X && Math.abs(z - realDoorZ) < TUNNEL_W / 2;
    },
    checkRoomCollision(x, z, radius) {
      // Inside the crouch tunnel to Room 4
      if (x >= TUNNEL_START_X - 0.5 && x <= TUNNEL_END_X) {
        return Math.abs(z - realDoorZ) <= TUNNEL_W / 2 - radius - 0.08;
      }
      // Inside Room 3 main hall
      if (Math.abs(x - ROOM3_CX) > HALL_W / 2 - radius - 0.1) return false;
      if (z < ROOM3_START_Z + radius + 0.15) return false;
      if (z > ROOM3_START_Z + HALL_LEN - radius - 0.15) return false;
      return true;
    },
    handleTransition(camera) {
      if (pendingExitTeleport) {
        pendingExitTeleport = false;
        camera.position.x = DOOR3_WORLD_X;
        camera.position.z = DOOR3_WORLD_Z - 1.35;
        if (typeof onExitRoom3 === 'function') onExitRoom3(camera);
        return;
      }

      // Enter Room 3 from main maze (north side, z < 14.0)
      const realDoor = vaultDoors[REAL_DOOR_INDEX];
      if (camera.position.x < 60 && door3Open &&
          Math.abs(camera.position.x - DOOR3_WORLD_X) < 0.72 &&
          camera.position.z < DOOR3_WORLD_Z + 0.4 && camera.position.z > DOOR3_WORLD_Z - 0.9) {
        camera.position.x = ROOM3_CX;
        camera.position.z = ROOM3_START_Z + 1.2;
        return;
      }

      // Enter crouch tunnel through the single real door
      if (realDoor.open &&
          camera.position.x >= ROOM3_CX + HALL_W / 2 - 0.65 &&
          camera.position.x <= ROOM3_CX + HALL_W / 2 + 0.25 &&
          Math.abs(camera.position.z - realDoorZ) < 0.65) {
        camera.position.x = TUNNEL_START_X + 0.65;
        camera.position.z = realDoorZ;
        if (!tunnelEntered) {
          tunnelEntered = true;
          messageText = 'CROUCH — TUNNEL LEADS TO ROOM 04.';
          messageTimer = 3.5;
          if (typeof onEnterRoom4Tunnel === 'function') onEnterRoom4Tunnel();
        }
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
        playCreak(true);
        messageText = 'RETURNING TO SECTOR 00...';
        messageTimer = 1.5;
        door3Open = true;
        door3TargetAngle = Math.PI * 0.68;
        pendingExitTeleport = true;
        return;
      }
      const d = vaultDoors.find(item => item.id === type);
      if (d) {
        d.open = !d.open;
        d.targetAngle = d.open ? (d.isLeft ? Math.PI * 0.62 : -Math.PI * 0.62) : 0;
        playCreak(!d.open);
        if (d.open) {
          if (d.isReal) {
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
      if (target === 'exitRoom3') return 'CLICK/TAP TO EXIT TO SECTOR 00';
      if (target && target.startsWith('vaultDoor_')) return 'CLICK/TAP TO OPEN DOOR';
      return '';
    },
    update(dt) {
      if (messageTimer > 0) messageTimer -= dt;
      door3Angle += (door3TargetAngle - door3Angle) * Math.min(1, dt * 7);
      door3Pivot.rotation.y = door3Angle;
      for (const d of vaultDoors) {
        d.angle += (d.targetAngle - d.angle) * Math.min(1, dt * 7);
        d.pivot.rotation.y = d.angle;
      }
    }
  };
};
