// room2.js — Seamless Room 02 module ("The Hall of Dead Ends")
// Door 2 mounted flush against the SOUTH face of pillar (row 2, col 6 -> x=24, z=8, front face z=10)
window.initRoom2 = function (ctx) {
  const { scene, makeWoodTexture, playCreak, onExitRoom2, onEnterRoom2 } = ctx;

  // Door 2 flush against the SOUTH face of pillar (row 2, col 6 -> x=24, z=8, front face z=10)
  // Visible straight ahead when looking out of Room 1's exit portal!
  const DOOR2_WORLD_X = 24.0;
  const DOOR2_WORLD_Z = 10.0;

  // Isolated Room 2 coordinates
  const ROOM2_CX = 140;
  const ROOM2_START_Z = 20.0;
  const HALL_W = 5.4;
  const HALL_LEN = 26.0;
  const HALL_H = 3.2;

  let door2Open = false;
  let door2Angle = 0;
  let door2TargetAngle = 0;
  let exitOpen = false;
  let exitAngle = 0;
  let exitTargetAngle = 0;
  let pendingExitTeleport = false;

  let messageText = '';
  let messageTimer = 0;
  let footprintsRevealed = false;

  const woodMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#4e3824'), roughness: 0.92 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#2c1f14'), roughness: 0.96 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: 1.0 });
  const hallWallMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#332b20'), roughness: 0.95 });
  const hallFloorMat = new THREE.MeshStandardMaterial({ color: 0x2a251d, roughness: 1.0 });

  const interactables = [];

  // ---------------------------------------------------------------------------
  // Door 2 Entrance + Live 3D RenderTarget Portal into Room 02
  // ---------------------------------------------------------------------------
  const door2PortalRT = new THREE.WebGLRenderTarget(1024, 1024);
  const door2PortalCam = new THREE.PerspectiveCamera(88, 1.36 / 2.38, 0.1, 60);
  door2PortalCam.position.set(ROOM2_CX, 1.45, ROOM2_START_Z + 0.5);
  door2PortalCam.lookAt(ROOM2_CX, 1.15, ROOM2_START_Z + 14.0);

  const door2PortalMat = new THREE.MeshBasicMaterial({
    map: door2PortalRT.texture,
    color: 0xc2b89d
  });
  const door2Recess = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 2.38),
    door2PortalMat
  );
  door2Recess.position.set(DOOR2_WORLD_X, 1.19, DOOR2_WORLD_Z + 0.12);
  door2Recess.visible = false;
  scene.add(door2Recess);

  const fTop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.18), darkWoodMat);
  fTop.position.set(DOOR2_WORLD_X, 2.42, DOOR2_WORLD_Z + 0.16);
  const fL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.48, 0.18), darkWoodMat);
  fL.position.set(DOOR2_WORLD_X - 0.73, 1.24, DOOR2_WORLD_Z + 0.16);
  const fR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.48, 0.18), darkWoodMat);
  fR.position.set(DOOR2_WORLD_X + 0.73, 1.24, DOOR2_WORLD_Z + 0.16);
  scene.add(fTop, fL, fR);

  const door2Pivot = new THREE.Group();
  door2Pivot.position.set(DOOR2_WORLD_X - 0.66, 1.19, DOOR2_WORLD_Z + 0.2);
  const door2Mesh = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.32, 0.09), woodMat);
  door2Mesh.position.set(0.66, 0, 0);
  door2Mesh.userData = { interact: 'door2', room: 'room2' };
  const door2Knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xb89b4d, metalness: 0.7, roughness: 0.3 })
  );
  door2Knob.position.set(1.12, -0.08, 0.08);
  door2Knob.userData = { interact: 'door2', room: 'room2' };
  door2Pivot.add(door2Mesh, door2Knob);
  scene.add(door2Pivot);
  interactables.push(door2Mesh, door2Knob);

  // ---------------------------------------------------------------------------
  // Room 2 Interior — The Hall of 8 Doors (7 Dead Ends, 1 Real Door)
  // ---------------------------------------------------------------------------
  const hFloor = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_LEN), hallFloorMat);
  hFloor.rotation.x = -Math.PI / 2;
  hFloor.position.set(ROOM2_CX, 0, ROOM2_START_Z + HALL_LEN / 2);
  const hCeil = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_LEN), hallFloorMat);
  hCeil.rotation.x = Math.PI / 2;
  hCeil.position.set(ROOM2_CX, HALL_H, ROOM2_START_Z + HALL_LEN / 2);

  const hWallL = new THREE.Mesh(new THREE.PlaneGeometry(HALL_LEN, HALL_H), hallWallMat);
  hWallL.rotation.y = Math.PI / 2;
  hWallL.position.set(ROOM2_CX - HALL_W / 2, HALL_H / 2, ROOM2_START_Z + HALL_LEN / 2);
  const hWallR = new THREE.Mesh(new THREE.PlaneGeometry(HALL_LEN, HALL_H), hallWallMat);
  hWallR.rotation.y = -Math.PI / 2;
  hWallR.position.set(ROOM2_CX + HALL_W / 2, HALL_H / 2, ROOM2_START_Z + HALL_LEN / 2);

  const hWallBack = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_H), hallWallMat);
  hWallBack.rotation.y = Math.PI;
  hWallBack.position.set(ROOM2_CX, HALL_H / 2, ROOM2_START_Z + HALL_LEN);
  const hWallFront = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_H), hallWallMat);
  hWallFront.position.set(ROOM2_CX, HALL_H / 2, ROOM2_START_Z);
  scene.add(hFloor, hCeil, hWallL, hWallR, hWallBack, hWallFront);

  // Subtle eerie corridor lights (offset past the portal sightline)
  [ROOM2_START_Z + 7.5, ROOM2_START_Z + 14.5, ROOM2_START_Z + 22.0].forEach((lz) => {
    const l = new THREE.PointLight(0xd9cfa2, 1.0, 14, 1.3);
    l.position.set(ROOM2_CX, HALL_H - 0.35, lz);
    scene.add(l);
  });

  // Live portal looking back out to the main lobby when you turn around inside Room 2
  const exitPortalRT = new THREE.WebGLRenderTarget(512, 512);
  const exitPortalCam = new THREE.PerspectiveCamera(80, 1.32 / 2.24, 0.1, 60);
  exitPortalCam.position.set(DOOR2_WORLD_X, 1.4, DOOR2_WORLD_Z + 3.2);
  exitPortalCam.lookAt(DOOR2_WORLD_X, 1.25, DOOR2_WORLD_Z + 14.0);

  const exitRecess = new THREE.Mesh(
    new THREE.PlaneGeometry(1.32, 2.24),
    new THREE.MeshBasicMaterial({ map: exitPortalRT.texture })
  );
  exitRecess.position.set(ROOM2_CX, 1.15, ROOM2_START_Z + 0.04);
  exitRecess.visible = false;
  scene.add(exitRecess);

  const exitPivot = new THREE.Group();
  exitPivot.position.set(ROOM2_CX - 0.65, 1.15, ROOM2_START_Z + 0.1);
  const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 0.1), darkWoodMat);
  exitDoor.position.set(0.65, 0, 0);
  exitDoor.userData = { interact: 'exitRoom2', room: 'room2' };
  exitPivot.add(exitDoor);
  scene.add(exitPivot);
  interactables.push(exitDoor);

  // 8 Side Doors (4 left, 4 right). Only index 2 on the left side is the real way forward.
  const REAL_DOOR_INDEX = 2; // left side, 3rd door down
  const hallDoors = [];

  for (let i = 0; i < 8; i++) {
    const isLeft = i < 4;
    const slot = i % 4;
    const dz = ROOM2_START_Z + 4.5 + slot * 5.2;
    const wallX = isLeft ? ROOM2_CX - HALL_W / 2 : ROOM2_CX + HALL_W / 2;
    const isReal = i === REAL_DOOR_INDEX;

    // Backing behind each door: dark open void for real door, solid brick for dead ends
    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.26, 2.22),
      isReal ? new THREE.MeshBasicMaterial({ color: 0x050504 }) : brickMat
    );
    backing.rotation.y = isLeft ? Math.PI / 2 : -Math.PI / 2;
    backing.position.set(wallX + (isLeft ? 0.02 : -0.02), 1.11, dz);
    scene.add(backing);

    const pivot = new THREE.Group();
    pivot.position.set(wallX + (isLeft ? 0.08 : -0.08), 1.1, dz - 0.62);
    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.18, 1.24), woodMat);
    doorMesh.position.set(0, 0, 0.62);
    doorMesh.userData = { interact: `hallDoor_${i}`, room: 'room2' };

    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x9c8240, metalness: 0.7, roughness: 0.3 })
    );
    knob.position.set(isLeft ? 0.07 : -0.07, -0.06, 1.05);
    knob.userData = { interact: `hallDoor_${i}`, room: 'room2' };

    pivot.add(doorMesh, knob);
    scene.add(pivot);
    interactables.push(doorMesh, knob);

    hallDoors.push({
      id: `hallDoor_${i}`,
      pivot,
      open: false,
      angle: 0,
      targetAngle: 0,
      isLeft,
      isReal
    });
  }

  // ---------------------------------------------------------------------------
  // Strange Three-Toed Creature Footprints (hidden until revealed)
  // ---------------------------------------------------------------------------
  const footprintGroup = new THREE.Group();
  footprintGroup.visible = false;
  const printMat = new THREE.MeshBasicMaterial({
    color: 0x0b0a09,
    transparent: true,
    opacity: 0.78,
    depthWrite: false
  });

  function makeFootprint(x, z, rotY) {
    const g = new THREE.Group();
    const heel = new THREE.Mesh(new THREE.CircleGeometry(0.08, 8), printMat);
    heel.rotation.x = -Math.PI / 2;
    g.add(heel);
    [-0.45, 0, 0.45].forEach((a) => {
      const toe = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.14), printMat);
      toe.rotation.x = -Math.PI / 2;
      toe.rotation.z = -a;
      toe.position.set(Math.sin(a) * 0.12, 0.001, -Math.cos(a) * 0.13);
      g.add(toe);
    });
    g.position.set(x, 0.02, z);
    g.rotation.y = rotY;
    return g;
  }

  // Trail in the main maze curving from left-center straight into Door 2 at (24.0, 10.0)
  const mazeSteps = 12;
  for (let i = 0; i < mazeSteps; i++) {
    const t = i / (mazeSteps - 1);
    const side = (i % 2 === 0 ? -0.18 : 0.18);
    const fx = 17.5 + t * (DOOR2_WORLD_X - 17.5);
    const fz = 16.5 + t * (DOOR2_WORLD_Z + 0.5 - 16.5) + side;
    footprintGroup.add(makeFootprint(fx, fz, -Math.atan2(DOOR2_WORLD_X - 17.5, 16.5 - (DOOR2_WORLD_Z + 0.5))));
  }

  // Trail inside Room 2 curving straight up to the real door (left side, 3rd door)
  const targetDoorZ = ROOM2_START_Z + 4.5 + 2 * 5.2;
  const hallSteps = 14;
  for (let i = 0; i < hallSteps; i++) {
    const t = i / (hallSteps - 1);
    const side = (i % 2 === 0 ? -0.2 : 0.2);
    const fz = ROOM2_START_Z + 1.0 + t * (targetDoorZ - (ROOM2_START_Z + 1.0));
    const curveX = Math.pow(t, 2.2) * (-HALL_W / 2 + 0.35);
    const fx = ROOM2_CX + curveX + (t < 0.85 ? side : 0);
    const yaw = t > 0.72 ? Math.PI / 2 : 0;
    footprintGroup.add(makeFootprint(fx, fz, yaw));
  }

  scene.add(footprintGroup);

  return {
    interactables,
    renderPortal(renderer) {
      const prevTarget = renderer.getRenderTarget();

      if (door2Open || Math.abs(door2Angle) >= 0.03) {
        door2Recess.visible = false;
        exitRecess.visible = false;
        renderer.setRenderTarget(door2PortalRT);
        renderer.clear();
        renderer.render(scene, door2PortalCam);
        door2Recess.visible = true;
      } else {
        door2Recess.visible = false;
      }

      if (exitOpen || Math.abs(exitAngle) >= 0.03) {
        door2Recess.visible = false;
        exitRecess.visible = false;
        renderer.setRenderTarget(exitPortalRT);
        renderer.clear();
        renderer.render(scene, exitPortalCam);
        exitRecess.visible = true;
      } else {
        exitRecess.visible = false;
      }

      renderer.setRenderTarget(prevTarget);
    },
    revealFootprints() {
      footprintsRevealed = true;
      footprintGroup.visible = true;
    },
    isDoorOpenAt(x, z) {
      return door2Open && Math.abs(x - DOOR2_WORLD_X) < 0.75 && Math.abs(z - DOOR2_WORLD_Z) < 1.2;
    },
    checkRoomCollision(x, z, radius) {
      if (Math.abs(x - ROOM2_CX) > HALL_W / 2 - radius - 0.1) return false;
      if (z < ROOM2_START_Z + radius + 0.15) return false;
      if (z > ROOM2_START_Z + HALL_LEN - radius - 0.15) return false;
      return true;
    },
    handleTransition(camera) {
      if (pendingExitTeleport) {
        pendingExitTeleport = false;
        camera.position.x = DOOR2_WORLD_X;
        camera.position.z = DOOR2_WORLD_Z + 1.65;
        camera.rotation.y = 0;
        if (typeof onExitRoom2 === 'function') onExitRoom2(camera);
        return;
      }

      if (camera.position.x < 60 && door2Open &&
          Math.abs(camera.position.x - DOOR2_WORLD_X) < 0.78 &&
          camera.position.z > DOOR2_WORLD_Z - 0.4 && camera.position.z < DOOR2_WORLD_Z + 1.0) {
        camera.position.x = ROOM2_CX;
        camera.position.z = ROOM2_START_Z + 1.5;
        camera.rotation.y = Math.PI;
        if (typeof onEnterRoom2 === 'function') onEnterRoom2(camera);
      }
    },
    triggerInteract(type) {
      if (type === 'door2') {
        door2Open = !door2Open;
        door2TargetAngle = door2Open ? -Math.PI * 0.68 : 0;
        playCreak(!door2Open);
        if (door2Open && !footprintsRevealed) {
          messageText = 'ROOM 02 — SOMETHING WAS HERE.';
          messageTimer = 3.0;
        }
        return;
      }
      if (type === 'exitRoom2') {
        if (!exitOpen) {
          exitOpen = true;
          exitTargetAngle = -Math.PI * 0.62;
          playCreak(false);
          messageText = 'MAIN LOBBY VISIBLE — CLICK AGAIN TO EXIT';
          messageTimer = 2.5;
          return;
        }
        playCreak(true);
        messageText = 'RETURNING TO SECTOR 00...';
        messageTimer = 1.5;
        door2Open = true;
        door2TargetAngle = -Math.PI * 0.68;
        pendingExitTeleport = true;
        return;
      }
      const d = hallDoors.find(item => item.id === type);
      if (d) {
        d.open = !d.open;
        d.targetAngle = d.open ? (d.isLeft ? Math.PI * 0.62 : -Math.PI * 0.62) : 0;
        playCreak(!d.open);
        if (d.open) {
          if (d.isReal) {
            messageText = 'FRESH MARKS. THE WAY FORWARD...';
            messageTimer = 4.5;
          } else {
            messageText = 'DEAD END.';
            messageTimer = 2.0;
          }
        }
      }
    },
    getPrompt(target) {
      if (messageTimer > 0) return messageText;
      if (target === 'door2') return door2Open ? 'ENTER ROOM 02' : 'CLICK/TAP TO OPEN DOOR 02';
      if (target === 'exitRoom2') return exitOpen ? 'EXIT TO SECTOR 00' : 'CLICK/TAP TO OPEN EXIT DOOR';
      if (target && target.startsWith('hallDoor_')) return 'CLICK/TAP TO OPEN DOOR';
      return '';
    },
    update(dt) {
      if (messageTimer > 0) messageTimer -= dt;
      door2Angle += (door2TargetAngle - door2Angle) * Math.min(1, dt * 7);
      door2Pivot.rotation.y = door2Angle;
      exitAngle += (exitTargetAngle - exitAngle) * Math.min(1, dt * 7);
      exitPivot.rotation.y = exitAngle;
      for (const d of hallDoors) {
        d.angle += (d.targetAngle - d.angle) * Math.min(1, dt * 7);
        d.pivot.rotation.y = d.angle;
      }
    }
  };
};
