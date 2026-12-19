import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { CAMERA_PRESETS, FASTLET_1_WORLD, NODE_A_ORIGIN } from '../schema/spatial';
import { useAppStore, type WorldLabelScope } from '../store/useAppStore';

/* Static 3D spatial reference centers for continuous distance-based LOD (zero per-frame allocations) */
const NODE_A_CENTER = new THREE.Vector3(NODE_A_ORIGIN[0], 3.0, NODE_A_ORIGIN[2]);
const FASTLET_1_CENTER = new THREE.Vector3(FASTLET_1_WORLD[0], FASTLET_1_WORLD[1], FASTLET_1_WORLD[2]);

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

  // Smooth camera transition target
  const animRef = useRef<{
    active: boolean;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  }>({
    active: false,
    targetPos: new THREE.Vector3(...CAMERA_PRESETS.L0.position),
    targetLook: new THREE.Vector3(...CAMERA_PRESETS.L0.target),
  });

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

  // Fly to level default camera whenever user manually switches L0/L1/L2/L3
  // (skipped when an explicit positive cameraGoal was dispatched atomically in the same store transition)
  useEffect(() => {
    const goal = useAppStore.getState().cameraGoal;
    if (goal && goal.nonce > 0) return;
    const preset = CAMERA_PRESETS[level];
    animRef.current.targetPos.set(...preset.position);
    animRef.current.targetLook.set(...preset.target);
    animRef.current.active = true;
  }, [level]);

  // Trigger smooth flight on explicit flyTo / resetCamera / Focus (F) / CAD Top-Front-Side clicks
  useEffect(() => {
    if (!cameraGoal) return;
    if (cameraGoal.nonce < 0) {
      const preset = CAMERA_PRESETS[useAppStore.getState().level];
      animRef.current.targetPos.set(...preset.position);
      animRef.current.targetLook.set(...preset.target);
    } else {
      animRef.current.targetPos.set(...cameraGoal.position);
      animRef.current.targetLook.set(...cameraGoal.target);
    }
    animRef.current.active = true;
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
      animRef.current.active = false;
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

    // 2. Continuous real-time 3D distance + gaze-target LOD tracker inside unified L0-L2 world (with hysteresis)
    const st = useAppStore.getState();
    if (st.level !== 'L3') {
      let gazeTarget: THREE.Vector3;
      if (ctrl && st.navMode === 'orbit') {
        gazeTarget = ctrl.target;
      } else {
        camera.getWorldDirection(forwardVec.current);
        gazeTarget = lookSampleVec.current.copy(camera.position).addScaledVector(forwardVec.current, 12);
      }

      const distFastlet = camera.position.distanceTo(FASTLET_1_CENTER);
      const distNodeA = camera.position.distanceTo(NODE_A_CENTER);
      const targetFastlet = gazeTarget.distanceTo(FASTLET_1_CENTER);
      const targetNodeA = gazeTarget.distanceTo(NODE_A_CENTER);

      const cur = st.cameraLodZone;
      let next: WorldLabelScope = cur;

      if (cur === 'L2') {
        if (distFastlet > 24.5 || targetFastlet > 5.4) {
          next = distNodeA <= 37.5 && targetNodeA <= 8.2 ? 'L1' : 'L0';
        }
      } else if (cur === 'L1') {
        if (distFastlet <= 22.0 && targetFastlet <= 4.6) {
          next = 'L2';
        } else if (distNodeA > 39.0 || targetNodeA > 8.6) {
          next = 'L0';
        }
      } else {
        if (distFastlet <= 22.0 && targetFastlet <= 4.6) {
          next = 'L2';
        } else if (distNodeA <= 36.5 && targetNodeA <= 7.5) {
          next = 'L1';
        }
      }

      if (next !== cur) {
        st.setCameraLodZone(next);
      }
    }

    // 3. Smooth flight animation when switching L0–L3, pressing F (Focus), or CAD views
    if (!animRef.current.active) return;

    const alpha = 1 - Math.exp(-5.8 * dt);
    camera.position.lerp(animRef.current.targetPos, alpha);

    if (ctrl && useAppStore.getState().navMode === 'orbit') {
      ctrl.target.lerp(animRef.current.targetLook, alpha);
      ctrl.update();
      if (
        camera.position.distanceTo(animRef.current.targetPos) < 0.04 &&
        ctrl.target.distanceTo(animRef.current.targetLook) < 0.04
      ) {
        camera.position.copy(animRef.current.targetPos);
        ctrl.target.copy(animRef.current.targetLook);
        ctrl.update();
        animRef.current.active = false;
      }
    } else {
      camera.lookAt(animRef.current.targetLook);
      if (camera.position.distanceTo(animRef.current.targetPos) < 0.04) {
        camera.position.copy(animRef.current.targetPos);
        camera.lookAt(animRef.current.targetLook);
        animRef.current.active = false;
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
      maxDistance={165}
      maxPolarAngle={Math.PI * 0.82}
      mouseButtons={{
        LEFT: handToolActive ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.PAN,
        RIGHT: THREE.MOUSE.PAN,
      }}
    />
  );
};
