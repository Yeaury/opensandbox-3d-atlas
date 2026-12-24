import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  CAMERA_PRESETS,
  FASTLET_1_WORLD,
  NODE_A_ORIGIN,
  OSB_PLAZA_CENTER_WORLD,
  OSB_POD_BAY_WORLD,
  isWorkbenchLevel,
} from '../schema/spatial';
import { useAppStore, type WorldLabelScope } from '../store/useAppStore';

/* Static 3D spatial reference centers for 5-zone continuous campus LOD (zero per-frame allocations) */
const OSB_PLAZA_CENTER = new THREE.Vector3(...OSB_PLAZA_CENTER_WORLD);
const NODE_A_CENTER = new THREE.Vector3(NODE_A_ORIGIN[0], 3.0, NODE_A_ORIGIN[2]);
const FASTLET_1_CENTER = new THREE.Vector3(...FASTLET_1_WORLD);
const OSB_POD_CENTER = new THREE.Vector3(...OSB_POD_BAY_WORLD);

/* Conceptual zoom depth per view for directional microscope dive-in / pull-out glide */
const DEPTH_RANK: Record<string, number> = {
  L0: 0,
  'L1-OSB': 1,
  L1: 1,
  'L2-OSB': 2,
  L2: 2,
  'L3-OSB': 3,
  L3: 3,
};

/**
 * Industry-grade CAD / Blender / Spline / Figma 3D Camera Controller:
 * - Middle Mouse Button (press & drag wheel): Screen-space Hand Pan (`grabbing` cursor, suppresses browser autoscroll)
 * - Right Mouse Button / Shift+Left / Hold Space+Left: Screen-space Hand Pan
 * - Scroll Wheel: Smooth zoom directly toward mouse cursor (`zoomToCursor`)
 * - Left Mouse Drag:
 *     - Orbit mode: Smooth orbit around target pivot (use F to re-pivot onto any clicked 3D module!)
 *     - Fly mode: First-person look-around in place (like drone / game viewport)
 * - Anytime WASD / Arrow keys + Q/E (Shift to boost): Free 3D flight in both Orbit and Fly modes
 */
export const CameraRig: React.FC = () => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, gl } = useThree();

  const level = useAppStore((s) => s.level);
  const cameraGoal = useAppStore((s) => s.cameraGoal);
  const navMode = useAppStore((s) => s.navMode);
  const handToolActive = useAppStore((s) => s.handToolActive);

  // Smooth cubic ease-out camera transition state (zero exponential tail crawl)
  const animRef = useRef<{
    active: boolean;
    elapsed: number;
    duration: number;
    startPos: THREE.Vector3;
    startLook: THREE.Vector3;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  }>({
    active: false,
    elapsed: 0,
    duration: 0.52,
    startPos: new THREE.Vector3(...CAMERA_PRESETS.L0.position),
    startLook: new THREE.Vector3(...CAMERA_PRESETS.L0.target),
    targetPos: new THREE.Vector3(...CAMERA_PRESETS.L0.position),
    targetLook: new THREE.Vector3(...CAMERA_PRESETS.L0.target),
  });

  // Track active stage & depth so cross-workbench switches glide with directional dive-in / pull-out continuity
  const stageKeyFor = (lv: typeof level): string => (isWorkbenchLevel(lv) ? lv : 'world');
  const prevStageRef = useRef<string>(stageKeyFor(level));
  const prevLevelRef = useRef<typeof level>(level);

  // Active keyboard keys for WASD/QE free flight
  const keysRef = useRef<Set<string>>(new Set());
  // Spacebar temporary hand pan state
  const spaceHandRef = useRef(false);
  // Active mouse drag state for Fly mode & cursor feedback
  const dragRef = useRef<{
    active: boolean;
    button: number;
    lastX: number;
    lastY: number;
    yaw: number;
    pitch: number;
  }>({
    active: false,
    button: -1,
    lastX: 0,
    lastY: 0,
    yaw: 0,
    pitch: 0,
  });

  // Reusable math vectors (zero allocations in useFrame)
  const forwardVec = useRef(new THREE.Vector3());
  const rightVec = useRef(new THREE.Vector3());
  const upVec = useRef(new THREE.Vector3(0, 1, 0));
  const moveDelta = useRef(new THREE.Vector3());
  const lookSampleVec = useRef(new THREE.Vector3());
  const eulerRef = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));

  const computeLodZoneForPose = (pos: THREE.Vector3, look: THREE.Vector3): WorldLabelScope => {
    const distFastlet = pos.distanceTo(FASTLET_1_CENTER);
    const targetFastlet = look.distanceTo(FASTLET_1_CENTER);
    const distOsbPod = pos.distanceTo(OSB_POD_CENTER);
    const targetOsbPod = look.distanceTo(OSB_POD_CENTER);

    const hitL2 = distFastlet <= 23.5 && targetFastlet <= 4.0;
    const hitL2Osb = distOsbPod <= 24.5 && targetOsbPod <= 4.0;
    if (hitL2 && hitL2Osb) {
      return targetFastlet <= targetOsbPod ? 'L2' : 'L2-OSB';
    }
    if (hitL2) return 'L2';
    if (hitL2Osb) return 'L2-OSB';

    const distNodeA = pos.distanceTo(NODE_A_CENTER);
    const targetNodeA = look.distanceTo(NODE_A_CENTER);
    if (distNodeA <= 46.0 && targetNodeA <= 8.5) return 'L1';

    const distOsbPlaza = pos.distanceTo(OSB_PLAZA_CENTER);
    const inOsbPlazaFootprint =
      look.x >= -28.5 && look.x <= 7.5 && look.z >= -21.5 && look.z <= -7.5;
    if (distOsbPlaza <= 60.0 && (look.distanceTo(OSB_PLAZA_CENTER) <= 9.5 || inOsbPlazaFootprint)) {
      return 'L1-OSB';
    }
    return 'L0';
  };

  const beginFlight = (
    destPos: [number, number, number],
    destLook: [number, number, number],
    portalCut: boolean,
    drillingIn = true,
  ) => {
    const ctrl = controlsRef.current;
    const anim = animRef.current;
    anim.targetPos.set(...destPos);
    anim.targetLook.set(...destLook);

    // Pre-commit target LOD zone ONCE before flight starts so zero mid-flight React/chassis re-renders occur!
    const st = useAppStore.getState();
    if (!isWorkbenchLevel(st.level)) {
      st.setCameraLodZone(computeLodZoneForPose(anim.targetPos, anim.targetLook));
    }

    if (portalCut) {
      // Smooth directional dive-in (1.18x -> 1.0x) or pull-out (0.87x -> 1.0x) glide across workbenches
      const startScale = drillingIn ? 1.18 : 0.87;
      const yBias = drillingIn ? 0.65 : -0.3;
      anim.startLook.copy(anim.targetLook);
      anim.startPos
        .copy(anim.targetPos)
        .sub(anim.targetLook)
        .multiplyScalar(startScale)
        .add(anim.targetLook);
      anim.startPos.y += yBias;
      camera.position.copy(anim.startPos);
      if (ctrl && st.navMode === 'orbit') {
        ctrl.target.copy(anim.startLook);
        ctrl.enableDamping = false;
        ctrl.update();
      } else {
        camera.lookAt(anim.startLook);
      }
      anim.elapsed = 0;
      anim.duration = 0.38;
      anim.active = true;
      return;
    }

    anim.startPos.copy(camera.position);
    if (ctrl && st.navMode === 'orbit') {
      anim.startLook.copy(ctrl.target);
      ctrl.enableDamping = false;
    } else {
      camera.getWorldDirection(forwardVec.current);
      anim.startLook.copy(camera.position).addScaledVector(forwardVec.current, 14);
    }

    const moveDist = anim.startPos.distanceTo(anim.targetPos);
    anim.elapsed = 0;
    anim.duration = Math.max(0.32, Math.min(0.56, 0.3 + moveDist * 0.008));
    anim.active = true;
  };

  // Fly to level default camera whenever user manually switches levels
  // (skipped when an explicit positive cameraGoal was dispatched atomically in the same store transition)
  useEffect(() => {
    const nextStage = stageKeyFor(level);
    const crossedPortal = prevStageRef.current !== nextStage;
    const goal = useAppStore.getState().cameraGoal;
    if (goal && goal.nonce > 0) return;
    const drillingIn = (DEPTH_RANK[level] ?? 0) >= (DEPTH_RANK[prevLevelRef.current] ?? 0);
    prevStageRef.current = nextStage;
    prevLevelRef.current = level;
    const preset = CAMERA_PRESETS[level];
    beginFlight(preset.position, preset.target, crossedPortal, drillingIn);
  }, [level]);

  // Trigger smooth flight on explicit flyTo / resetCamera / Focus (F) / CAD Top-Front-Side / Scenario jumps
  useEffect(() => {
    if (!cameraGoal) return;
    const st = useAppStore.getState();
    const nextStage = stageKeyFor(st.level);
    const crossedPortal = prevStageRef.current !== nextStage;
    const drillingIn = (DEPTH_RANK[st.level] ?? 0) >= (DEPTH_RANK[prevLevelRef.current] ?? 0);
    prevStageRef.current = nextStage;
    prevLevelRef.current = st.level;

    if (cameraGoal.nonce < 0) {
      const preset = CAMERA_PRESETS[st.level];
      beginFlight(preset.position, preset.target, crossedPortal, drillingIn);
    } else {
      beginFlight(cameraGoal.position, cameraGoal.target, crossedPortal, drillingIn);
    }
  }, [cameraGoal]);

  // Keep OrbitControls target aligned seamlessly when toggling between Fly and Orbit modes
  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    if (navMode === 'orbit') {
      camera.getWorldDirection(forwardVec.current);
      const dist = Math.max(6, Math.min(26, camera.position.length() * 0.45));
      ctrl.target.copy(camera.position).addScaledVector(forwardVec.current, dist);
      ctrl.update();
    } else {
      eulerRef.current.setFromQuaternion(camera.quaternion, 'YXZ');
      dragRef.current.yaw = eulerRef.current.y;
      dragRef.current.pitch = eulerRef.current.x;
    }
  }, [navMode, camera]);

  // Cancel auto-flight immediately if user manually interacts with OrbitControls
  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const onStart = () => {
      if (animRef.current.active) {
        animRef.current.active = false;
        ctrl.enableDamping = true;
      }
    };
    ctrl.addEventListener('start', onStart);
    return () => {
      ctrl.removeEventListener('start', onStart);
    };
  }, []);

  // Mouse cursor feedback (grab / grabbing hand on middle-click, right-click, Space+drag) & Fly-mode mouse look/pan
  useEffect(() => {
    const dom = gl.domElement;

    const updateIdleCursor = () => {
      const isHand = useAppStore.getState().handToolActive || spaceHandRef.current;
      dom.style.cursor = isHand ? 'grab' : 'auto';
    };

    // Suppress annoying browser middle-click autoscroll icon & context menu on canvas
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 1) {
        e.preventDefault();
      }
    };
    const onAuxClick = (e: MouseEvent) => {
      if (e.button === 1) {
        e.preventDefault();
      }
    };
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onPointerDown = (e: PointerEvent) => {
      const state = useAppStore.getState();
      const isHand = state.handToolActive || spaceHandRef.current;
      const isPanButton = e.button === 1 || e.button === 2 || (e.button === 0 && (isHand || e.shiftKey));

      if (isPanButton) {
        dom.style.cursor = 'grabbing';
      }

      if (state.navMode === 'fly') {
        animRef.current.active = false;
        if (controlsRef.current) controlsRef.current.enableDamping = true;
        eulerRef.current.setFromQuaternion(camera.quaternion, 'YXZ');
        dragRef.current = {
          active: true,
          button: e.button,
          lastX: e.clientX,
          lastY: e.clientY,
          yaw: eulerRef.current.y,
          pitch: eulerRef.current.x,
        };
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const state = useAppStore.getState();
      if (state.navMode !== 'fly' || !dragRef.current.active) return;

      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;

      const isHand = state.handToolActive || spaceHandRef.current;
      const isPan = dragRef.current.button === 1 || dragRef.current.button === 2 || isHand || e.shiftKey;

      if (isPan) {
        // Screen-space hand pan in Fly mode
        const panScale = 0.025;
        camera.getWorldDirection(forwardVec.current);
        rightVec.current.crossVectors(forwardVec.current, camera.up).normalize();
        const camUp = new THREE.Vector3().crossVectors(rightVec.current, forwardVec.current).normalize();
        camera.position.addScaledVector(rightVec.current, -dx * panScale);
        camera.position.addScaledVector(camUp, dy * panScale);
      } else if (dragRef.current.button === 0) {
        // First-person look-around in place
        const lookSpeed = 0.0032;
        dragRef.current.yaw -= dx * lookSpeed;
        dragRef.current.pitch = Math.max(
          -Math.PI * 0.48,
          Math.min(Math.PI * 0.48, dragRef.current.pitch - dy * lookSpeed),
        );
        eulerRef.current.set(dragRef.current.pitch, dragRef.current.yaw, 0, 'YXZ');
        camera.quaternion.setFromEuler(eulerRef.current);
      }
    };

    const onPointerUp = () => {
      dragRef.current.active = false;
      updateIdleCursor();
    };

    // Scroll wheel forward/backward glide in Fly mode
    const onWheel = (e: WheelEvent) => {
      if (useAppStore.getState().navMode !== 'fly') return;
      e.preventDefault();
      animRef.current.active = false;
      if (controlsRef.current) controlsRef.current.enableDamping = true;
      camera.getWorldDirection(forwardVec.current);
      const step = -Math.sign(e.deltaY) * Math.min(2.2, Math.abs(e.deltaY) * 0.015);
      camera.position.addScaledVector(forwardVec.current, step);
    };

    // Keyboard WASD / QE / Arrows + Spacebar temporary hand pan
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const code = e.code;
      if (code === 'Space') {
        e.preventDefault();
        if (!spaceHandRef.current) {
          spaceHandRef.current = true;
          useAppStore.getState().setHandToolActive(true);
          updateIdleCursor();
        }
        return;
      }

      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'KeyQ' ||
        code === 'KeyE' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight'
      ) {
        keysRef.current.add(code);
        animRef.current.active = false;
        if (controlsRef.current) controlsRef.current.enableDamping = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'Space') {
        if (spaceHandRef.current) {
          spaceHandRef.current = false;
          useAppStore.getState().setHandToolActive(false);
          updateIdleCursor();
        }
        return;
      }
      keysRef.current.delete(code);
    };

    const onWindowBlur = () => {
      keysRef.current.clear();
      dragRef.current.active = false;
      if (spaceHandRef.current) {
        spaceHandRef.current = false;
        useAppStore.getState().setHandToolActive(false);
      }
      dom.style.cursor = 'auto';
    };

    dom.addEventListener('mousedown', onMouseDown);
    dom.addEventListener('auxclick', onAuxClick);
    dom.addEventListener('contextmenu', onContextMenu);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);

    updateIdleCursor();

    return () => {
      dom.removeEventListener('mousedown', onMouseDown);
      dom.removeEventListener('auxclick', onAuxClick);
      dom.removeEventListener('contextmenu', onContextMenu);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      dom.style.cursor = 'auto';
    };
  }, [gl, camera]);

  // Sync cursor & OrbitControls mouseButtons when user toggles Hand Tool (or holds Space)
  useEffect(() => {
    gl.domElement.style.cursor = handToolActive ? 'grab' : 'auto';
    const ctrl = controlsRef.current;
    if (ctrl) {
      ctrl.mouseButtons = {
        LEFT: handToolActive ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.PAN,
        RIGHT: THREE.MOUSE.PAN,
      };
    }
  }, [handToolActive, gl]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const ctrl = controlsRef.current;

    // 1. Anytime WASD / Arrow / Q-E free 3D flight
    const keys = keysRef.current;
    if (keys.size > 0) {
      const isFly = useAppStore.getState().navMode === 'fly';
      const boost = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 2.4 : 1.0;
      const baseSpeed = useAppStore.getState().level === 'L0' ? 18 : 11;
      const speed = baseSpeed * boost * dt;

      camera.getWorldDirection(forwardVec.current);
      if (!isFly) {
        // In Orbit mode keep W/S gliding horizontally unless flying vertically with Q/E
        forwardVec.current.y = 0;
        if (forwardVec.current.lengthSq() > 0.0001) {
          forwardVec.current.normalize();
        }
      }
      rightVec.current.crossVectors(forwardVec.current, upVec.current).normalize();

      moveDelta.current.set(0, 0, 0);
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveDelta.current.add(forwardVec.current);
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveDelta.current.sub(forwardVec.current);
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveDelta.current.add(rightVec.current);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveDelta.current.sub(rightVec.current);
      if (keys.has('KeyE')) moveDelta.current.y += 1;
      if (keys.has('KeyQ')) moveDelta.current.y -= 1;

      if (moveDelta.current.lengthSq() > 0) {
        moveDelta.current.normalize().multiplyScalar(speed);
        camera.position.add(moveDelta.current);
        if (ctrl && !isFly) {
          ctrl.target.add(moveDelta.current);
          ctrl.update();
        }
      }
    }

    // 2. Continuous real-time 3D distance + gaze-target LOD tracker during manual exploration (paused during scripted flight!)
    const st = useAppStore.getState();
    if (!isWorkbenchLevel(st.level) && !animRef.current.active) {
      let gazeTarget: THREE.Vector3;
      if (ctrl && st.navMode === 'orbit') {
        gazeTarget = ctrl.target;
      } else {
        camera.getWorldDirection(forwardVec.current);
        gazeTarget = lookSampleVec.current.copy(camera.position).addScaledVector(forwardVec.current, 12);
      }

      const distFastlet = camera.position.distanceTo(FASTLET_1_CENTER);
      const targetFastlet = gazeTarget.distanceTo(FASTLET_1_CENTER);
      const distOsbPod = camera.position.distanceTo(OSB_POD_CENTER);
      const targetOsbPod = gazeTarget.distanceTo(OSB_POD_CENTER);
      const distNodeA = camera.position.distanceTo(NODE_A_CENTER);
      const targetNodeA = gazeTarget.distanceTo(NODE_A_CENTER);
      const distOsbPlaza = camera.position.distanceTo(OSB_PLAZA_CENTER);
      const targetOsbPlaza = gazeTarget.distanceTo(OSB_PLAZA_CENTER);

      const inOsbPlazaEnter =
        distOsbPlaza <= 60.0 &&
        (targetOsbPlaza <= 9.5 ||
          (gazeTarget.x >= -28.5 && gazeTarget.x <= 7.5 && gazeTarget.z >= -21.5 && gazeTarget.z <= -7.5));
      const outOsbPlazaExit =
        distOsbPlaza > 64.0 ||
        (targetOsbPlaza > 11.5 &&
          (gazeTarget.x < -30.5 || gazeTarget.x > 9.5 || gazeTarget.z < -23.0 || gazeTarget.z > -6.0));

      const enterL2 = distFastlet <= 23.5 && targetFastlet <= 4.0;
      const enterL2Osb = distOsbPod <= 24.5 && targetOsbPod <= 4.0;
      const enterL1 = distNodeA <= 46.0 && targetNodeA <= 8.5;

      const cur = st.cameraLodZone;
      let next: WorldLabelScope = cur;

      if (cur === 'L2') {
        if (enterL2Osb && targetOsbPod < targetFastlet - 0.6) {
          next = 'L2-OSB';
        } else if (distFastlet > 26.0 || targetFastlet > 4.8) {
          next = enterL2Osb ? 'L2-OSB' : enterL1 ? 'L1' : inOsbPlazaEnter ? 'L1-OSB' : 'L0';
        }
      } else if (cur === 'L2-OSB') {
        if (enterL2 && targetFastlet < targetOsbPod - 0.6) {
          next = 'L2';
        } else if (distOsbPod > 27.0 || targetOsbPod > 4.8) {
          next = enterL2 ? 'L2' : enterL1 ? 'L1' : inOsbPlazaEnter ? 'L1-OSB' : 'L0';
        }
      } else if (cur === 'L1') {
        if (enterL2 && (!enterL2Osb || targetFastlet <= targetOsbPod)) {
          next = 'L2';
        } else if (enterL2Osb) {
          next = 'L2-OSB';
        } else if (distNodeA > 50.0 || targetNodeA > 10.0) {
          next = inOsbPlazaEnter ? 'L1-OSB' : 'L0';
        }
      } else if (cur === 'L1-OSB') {
        if (enterL2 && (!enterL2Osb || targetFastlet <= targetOsbPod)) {
          next = 'L2';
        } else if (enterL2Osb) {
          next = 'L2-OSB';
        } else if (enterL1) {
          next = 'L1';
        } else if (outOsbPlazaExit) {
          next = 'L0';
        }
      } else {
        if (enterL2 && (!enterL2Osb || targetFastlet <= targetOsbPod)) {
          next = 'L2';
        } else if (enterL2Osb) {
          next = 'L2-OSB';
        } else if (enterL1) {
          next = 'L1';
        } else if (inOsbPlazaEnter) {
          next = 'L1-OSB';
        }
      }

      if (next !== cur) {
        st.setCameraLodZone(next);
      }
    }

    // 3. Snappy cubic ease-out flight animation (zero damping drag, zero slow exponential tail)
    const anim = animRef.current;
    if (!anim.active) return;

    anim.elapsed += dt;
    const u = Math.min(1, anim.elapsed / anim.duration);
    const ease = 1 - Math.pow(1 - u, 3);

    camera.position.lerpVectors(anim.startPos, anim.targetPos, ease);

    if (ctrl && st.navMode === 'orbit') {
      ctrl.target.lerpVectors(anim.startLook, anim.targetLook, ease);
      ctrl.update();
      if (u >= 1) {
        camera.position.copy(anim.targetPos);
        ctrl.target.copy(anim.targetLook);
        ctrl.enableDamping = true;
        ctrl.update();
        anim.active = false;
      }
    } else {
      lookSampleVec.current.lerpVectors(anim.startLook, anim.targetLook, ease);
      camera.lookAt(lookSampleVec.current);
      if (u >= 1) {
        camera.position.copy(anim.targetPos);
        camera.lookAt(anim.targetLook);
        if (ctrl) ctrl.enableDamping = true;
        anim.active = false;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={navMode === 'orbit'}
      enableDamping
      dampingFactor={0.08}
      screenSpacePanning
      zoomToCursor
      panSpeed={1.15}
      zoomSpeed={1.05}
      rotateSpeed={0.82}
      minDistance={1.8}
      maxDistance={210}
      maxPolarAngle={Math.PI * 0.82}
      mouseButtons={{
        LEFT: handToolActive ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.PAN,
        RIGHT: THREE.MOUSE.PAN,
      }}
    />
  );
};
