import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { L2_FASTLET_LOCAL_BOXES } from '../../schema/spatial';
import { THEME_TOKENS } from '../../theme/tokens';
import { accentEmissiveProps, anodizedMetalProps } from '../../theme/materials';
import { useAppStore } from '../../store/useAppStore';
import { useEntityModelState } from '../../primitives/ArchShell';
import { SelectionBeacon } from '../../primitives/SelectionBeacon';
import { SpatialTag } from '../../primitives/SpatialTag';
import { FlamePrismRelief } from '../../primitives/SvgRelief';

export interface BladeRackV2Props {
  reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
  balloonInflateRatio: number;
  scenarioActive: boolean;
  egressActive: boolean;
}

type BladeRole = 'active' | 'idle-reclaim' | 'paused';

interface BladeSlot {
  x: number;
  y: number;
  z: number;
  role: BladeRole;
  phase: number;
}

/**
 * Builds a single shared chamfered vertical server-blade BufferGeometry with an integrated
 * front-left vertical pull-handle ridge so all 24 / 160 blades render in ONE InstancedMesh draw call.
 */
function createServerBladeGeometry(bw: number, bh: number, bd: number): THREE.ExtrudeGeometry {
  const bev = Math.min(0.018, bw * 0.055, bh * 0.035);
  const hw = bw / 2 - bev;
  const hd = bd / 2 - bev;
  const handleW = Math.max(0.05, bw * 0.22);
  const handleExt = Math.min(0.038, bd * 0.048);

  // 2D shape in (x, y) extruded along +Z then rotated -90° around X so:
  // shape +X -> 3D +X, shape -Y -> 3D +Z (front of rack!), extrude +Z -> 3D +Y (blade height)
  const shape = new THREE.Shape();
  shape.moveTo(-hw, hd);
  shape.lineTo(-hw, -hd - handleExt);
  shape.lineTo(-hw + handleW, -hd - handleExt);
  shape.lineTo(-hw + handleW, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw, hd);
  shape.closePath();

  const depth = Math.max(0.05, bh - bev * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: bev,
    bevelSize: bev,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export const BladeRackV2: React.FC<BladeRackV2Props> = ({
  reclaimState,
  balloonInflateRatio,
  scenarioActive,
  egressActive,
}) => {
  const highDensityVMs = useAppStore((s) => s.highDensityVMs);

  const rackState = useEntityModelState('fcvm-rack', 'vm', scenarioActive);
  const heroState = useEntityModelState('firecracker-vmm', 'vm', false);

  const { theme, isDark, tokens, showLabels, isHighlighted: isRackHighlighted, interaction: rackInteraction } =
    rackState;
  const { isHighlighted: isHeroHighlighted, interaction: heroInteraction } = heroState;

  const rackBox = L2_FASTLET_LOCAL_BOXES['fcvm-rack'];
  const [rw, rh, rd] = rackBox.size; // [3.8, 3.1, 4.8]

  // Deterministic 24-blade (4x2x3) <-> 160-blade (8x4x5) grid (excluding 1 Hero Sample FCVM slot)
  const layout = useMemo(() => {
    const nx = highDensityVMs ? 8 : 4;
    const ny = highDensityVMs ? 4 : 2;
    const nz = highDensityVMs ? 5 : 3;

    const spanX = highDensityVMs ? 3.44 : 3.32;
    const spanY = highDensityVMs ? 2.6 : 2.36;
    const spanZ = highDensityVMs ? 4.24 : 4.02;

    const pitchX = spanX / nx;
    const pitchY = spanY / ny;
    const pitchZ = spanZ / nz;

    // Crisp vertical server-blade proportions (height > width)
    const bladeSize: [number, number, number] = highDensityVMs ? [0.29, 0.5, 0.65] : [0.58, 0.96, 1.04];
    const heroSize: [number, number, number] = highDensityVMs ? [0.36, 0.56, 0.72] : [0.66, 1.02, 1.1];

    const slots: BladeSlot[] = [];
    let heroPos: [number, number, number] = [0, 0, 0];

    for (let iy = 0; iy < ny; iy++) {
      for (let iz = 0; iz < nz; iz++) {
        for (let ix = 0; ix < nx; ix++) {
          const x = -spanX / 2 + (ix + 0.5) * pitchX;
          const y = -spanY / 2 + (iy + 0.5) * pitchY;
          const z = -spanZ / 2 + (iz + 0.5) * pitchZ;

          // Front-top-left corner is the Hero Sample FCVM
          if (ix === 0 && iy === ny - 1 && iz === nz - 1) {
            heroPos = [x, y, z];
            continue;
          }

          // Deterministic state distribution: ~52% Active, ~33% Idle-Reclaimable, ~15% Paused
          const hash = (ix * 17 + iy * 31 + iz * 43 + 7) % 20;
          const role: BladeRole = hash < 10 ? 'active' : hash < 17 ? 'idle-reclaim' : 'paused';
          const phase = ix * 0.65 + iy * 1.1 + iz * 0.85;
          slots.push({ x, y, z, role, phase });
        }
      }
    }

    const shelfYs: number[] = [];
    for (let iy = 1; iy < ny; iy++) {
      shelfYs.push(-spanY / 2 + iy * pitchY);
    }

    return { nx, ny, nz, bladeSize, heroSize, heroPos, slots, shelfYs };
  }, [highDensityVMs]);

  // Dispose custom server-blade ExtrudeGeometry cleanly whenever density changes or on unmount
  const bladeGeo = useMemo(
    () => createServerBladeGeometry(layout.bladeSize[0], layout.bladeSize[1], layout.bladeSize[2]),
    [layout.bladeSize],
  );

  useEffect(() => {
    return () => {
      bladeGeo.dispose();
    };
  }, [bladeGeo]);

  const bodyMeshRef = useRef<THREE.InstancedMesh>(null);
  const ledMeshRef = useRef<THREE.InstancedMesh>(null);
  const heroGroupRef = useRef<THREE.Group>(null);
  const heroMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const heroLedMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const animRef = useRef({
    reclaimState,
    balloonInflateRatio,
    scenarioActive,
    egressActive,
    theme,
    isHeroHighlighted,
    reclaimBlend: 0,
    pressureBlend: 0,
    wasReclaimAnimating: false,
  });
  animRef.current.reclaimState = reclaimState;
  animRef.current.balloonInflateRatio = balloonInflateRatio;
  animRef.current.scenarioActive = scenarioActive;
  animRef.current.egressActive = egressActive;
  animRef.current.theme = theme;
  animRef.current.isHeroHighlighted = isHeroHighlighted;

  const scratch = useMemo(
    () => ({
      dummy: new THREE.Object3D(),
      ledDummy: new THREE.Object3D(),
      cNeutral: new THREE.Color(),
      cDarkNeutral: new THREE.Color(),
      cActive: new THREE.Color(),
      cNetwork: new THREE.Color(),
      cIdleCalm: new THREE.Color(),
      cReclaim: new THREE.Color(),
      cCritical: new THREE.Color(),
      cPaused: new THREE.Color(),
      cBody: new THREE.Color(),
      cLed: new THREE.Color(),
    }),
    [],
  );

  // Initialize dual InstancedMesh matrices & restrained anodized colors on mount / density / theme switch
  useLayoutEffect(() => {
    const bodyMesh = bodyMeshRef.current;
    const ledMesh = ledMeshRef.current;
    if (!bodyMesh || !ledMesh) return;

    const tk = THEME_TOKENS[theme];
    const [bw, bh, bd] = layout.bladeSize;
    const ledXOffset = bw * 0.12;
    const ledZOffset = bd / 2 + 0.012;
    const ledYOffset = bh * 0.24;

    scratch.cNeutral.set(tk.materials.anodizedBase);
    scratch.cDarkNeutral.set(tk.materials.anodizedDark);
    scratch.cActive.set(tk.status.healthy);
    scratch.cNetwork.set(tk.categories.network.primary);
    scratch.cIdleCalm.copy(scratch.cActive).lerp(scratch.cNetwork, 0.42);
    scratch.cPaused.set(tk.status.paused);

    for (let i = 0; i < layout.slots.length; i++) {
      const s = layout.slots[i];
      const zShift = s.role === 'paused' ? -0.04 : 0;

      scratch.dummy.position.set(s.x, s.y, s.z + zShift);
      scratch.dummy.scale.set(1, 1, 1);
      scratch.dummy.updateMatrix();
      bodyMesh.setMatrixAt(i, scratch.dummy.matrix);

      scratch.ledDummy.position.set(s.x + ledXOffset, s.y + ledYOffset, s.z + zShift + ledZOffset);
      scratch.ledDummy.scale.set(1, 1, 1);
      scratch.ledDummy.updateMatrix();
      ledMesh.setMatrixAt(i, scratch.ledDummy.matrix);

      const baseLed =
        s.role === 'active' ? scratch.cActive : s.role === 'paused' ? scratch.cPaused : scratch.cIdleCalm;

      if (s.role === 'paused') {
        scratch.cBody.copy(scratch.cDarkNeutral);
      } else {
        // Restrained industrial materiality: neutral anodized graphite/aluminum with subtle status tint only
        scratch.cBody.copy(scratch.cNeutral).lerp(baseLed, theme === 'dark' ? 0.13 : 0.08);
      }
      bodyMesh.setColorAt(i, scratch.cBody);
      ledMesh.setColorAt(i, baseLed);
    }

    bodyMesh.instanceMatrix.needsUpdate = true;
    ledMesh.instanceMatrix.needsUpdate = true;
    if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
    if (ledMesh.instanceColor) ledMesh.instanceColor.needsUpdate = true;
  }, [layout, scratch, theme]);

  // 60fps per-instance status LEDs & VirtIO Balloon reclaim squeeze animation (zero allocations, zero setState)
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const t = clock.getElapsedTime();
    const st = animRef.current;
    const tk = THEME_TOKENS[st.theme];
    const dark = st.theme === 'dark';

    const bodyMesh = bodyMeshRef.current;
    const ledMesh = ledMeshRef.current;

    const targetReclaim = st.reclaimState === 'reclaiming' || st.reclaimState === 'pressure-gate' ? 1 : 0;
    const targetPressure = st.reclaimState === 'pressure-gate' ? 1 : 0;
    st.reclaimBlend += (targetReclaim - st.reclaimBlend) * Math.min(1, dt * 5.5);
    st.pressureBlend += (targetPressure - st.pressureBlend) * Math.min(1, dt * 5.5);

    if (bodyMesh && ledMesh) {
      const [bw, bh, bd] = layout.bladeSize;
      const ledXOffset = bw * 0.12;
      const ledZOffset = bd / 2 + 0.012;
      const ledYOffset = bh * 0.24;

      scratch.cNeutral.set(tk.materials.anodizedBase);
      scratch.cDarkNeutral.set(tk.materials.anodizedDark);
      scratch.cActive.set(tk.status.healthy);
      scratch.cNetwork.set(tk.categories.network.primary);
      scratch.cIdleCalm.copy(scratch.cActive).lerp(scratch.cNetwork, 0.42);
      scratch.cReclaim.set(tk.status.reclaiming);
      scratch.cCritical.set(tk.status.critical);
      scratch.cPaused.set(tk.status.paused);

      const isReclaimAnim = st.reclaimBlend > 0.005;
      const needsResetMatrix = !isReclaimAnim && st.wasReclaimAnimating;

      for (let i = 0; i < layout.slots.length; i++) {
        const s = layout.slots[i];

        if (s.role === 'active') {
          const pulse = 0.5 + 0.5 * Math.sin(t * (st.scenarioActive || st.egressActive ? 4.8 : 2.1) + s.phase);
          scratch.cLed.copy(scratch.cActive);
          // Restrained neutral anodized body with whisper-subtle live emerald breath
          scratch.cBody.copy(scratch.cNeutral).lerp(scratch.cActive, (dark ? 0.12 : 0.07) + pulse * (dark ? 0.08 : 0.04));
        } else if (s.role === 'idle-reclaim') {
          const pulse = 0.5 + 0.5 * Math.sin(t * 5.2 + s.phase);
          scratch.cLed.copy(scratch.cIdleCalm).lerp(scratch.cReclaim, st.reclaimBlend);
          if (st.pressureBlend > 0.01) {
            scratch.cLed.lerp(scratch.cCritical, st.pressureBlend * (0.4 + pulse * 0.55));
          }
          const bodyAccent =
            (dark ? 0.11 : 0.06) + st.reclaimBlend * ((dark ? 0.26 : 0.18) + pulse * (dark ? 0.16 : 0.1));
          scratch.cBody.copy(scratch.cNeutral).lerp(scratch.cLed, bodyAccent);

          if (isReclaimAnim) {
            // Gentle VirtIO Balloon memory-reclaim compression squeeze on idle-reclaimable blades
            const squeeze = 1 - st.reclaimBlend * st.balloonInflateRatio * (0.075 + pulse * 0.08);
            const scaleY = 0.94 + squeeze * 0.06;
            scratch.dummy.position.set(s.x, s.y, s.z);
            scratch.dummy.scale.set(squeeze, scaleY, squeeze);
            scratch.dummy.updateMatrix();
            bodyMesh.setMatrixAt(i, scratch.dummy.matrix);

            scratch.ledDummy.position.set(
              s.x + ledXOffset * squeeze,
              s.y + ledYOffset * scaleY,
              s.z + ledZOffset * squeeze,
            );
            scratch.ledDummy.scale.set(squeeze, 1, 1);
            scratch.ledDummy.updateMatrix();
            ledMesh.setMatrixAt(i, scratch.ledDummy.matrix);
          } else if (needsResetMatrix) {
            scratch.dummy.position.set(s.x, s.y, s.z);
            scratch.dummy.scale.set(1, 1, 1);
            scratch.dummy.updateMatrix();
            bodyMesh.setMatrixAt(i, scratch.dummy.matrix);

            scratch.ledDummy.position.set(s.x + ledXOffset, s.y + ledYOffset, s.z + ledZOffset);
            scratch.ledDummy.scale.set(1, 1, 1);
            scratch.ledDummy.updateMatrix();
            ledMesh.setMatrixAt(i, scratch.ledDummy.matrix);
          }
        } else {
          // Paused VM: cool recessed neutral anodized slate
          scratch.cLed.copy(scratch.cPaused);
          scratch.cBody.copy(scratch.cDarkNeutral);
        }

        bodyMesh.setColorAt(i, scratch.cBody);
        ledMesh.setColorAt(i, scratch.cLed);
      }

      if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
      if (ledMesh.instanceColor) ledMesh.instanceColor.needsUpdate = true;
      if (isReclaimAnim || needsResetMatrix) {
        bodyMesh.instanceMatrix.needsUpdate = true;
        ledMesh.instanceMatrix.needsUpdate = true;
        st.wasReclaimAnimating = isReclaimAnim;
      }
    }

    // Animate Hero Sample FCVM subtle hover & luminous cyan beacon
    if (heroGroupRef.current) {
      const lift = (st.isHeroHighlighted ? 0.065 : 0) + Math.sin(t * 2.8) * 0.02;
      heroGroupRef.current.position.y = layout.heroPos[1] + lift;
    }
    if (heroMatRef.current) {
      const base = st.isHeroHighlighted ? 0.24 : 0.1;
      const pulse = Math.sin(t * 3.8) * 0.05;
      heroMatRef.current.emissiveIntensity = dark ? base + pulse : (base + pulse) * 0.45;
    }
    if (heroLedMatRef.current) {
      heroLedMatRef.current.emissiveIntensity = (dark ? 1.95 : 0.85) + Math.sin(t * 4.8) * (dark ? 0.55 : 0.25);
    }
  });

  const [hw, hh, hd] = layout.heroSize;
  const rackAccent = tokens.categories.vm.primary;
  const heroCyan = tokens.categories.control.primary;

  const darkTrayProps = anodizedMetalProps(tokens, {
    variant: 'dark',
    highlighted: isRackHighlighted,
    accentColor: rackAccent,
  });

  const brushedRackProps = anodizedMetalProps(tokens, {
    variant: 'brushed',
    highlighted: isRackHighlighted,
    accentColor: rackAccent,
  });

  const cornerPostPositions: Array<[number, number]> = [
    [-rw / 2 + 0.045, -rd / 2 + 0.045],
    [rw / 2 - 0.045, -rd / 2 + 0.045],
    [-rw / 2 + 0.045, rd / 2 - 0.045],
    [rw / 2 - 0.045, rd / 2 - 0.045],
  ];

  return (
    <group position={rackBox.pos}>
      {/* ===================== CHAMFERED INDUSTRIAL BLADE RACK STRUCTURE ===================== */}
      {/* Bottom chamfered rack plinth tray (clickable -> 'fcvm-rack') */}
      <RoundedBox
        args={[rw - 0.02, 0.075, rd - 0.02]}
        radius={0.024}
        smoothness={2}
        position={[0, -rh / 2 + 0.038, 0]}
        receiveShadow
        {...rackInteraction}
      >
        <meshPhysicalMaterial {...darkTrayProps} />
        {isRackHighlighted && <Edges color={rackAccent} threshold={22} />}
      </RoundedBox>

      {/* Open brushed-metal top perimeter collar frame (keeps Hero FlamePrismRelief 100% unobstructed) */}
      <group position={[0, rh / 2 - 0.038, 0]} raycast={() => null}>
        {/* Front & back top crossbars */}
        <mesh position={[0, 0, rd / 2 - 0.045]}>
          <boxGeometry args={[rw - 0.04, 0.068, 0.075]} />
          <meshPhysicalMaterial {...brushedRackProps} />
        </mesh>
        <mesh position={[0, 0, -rd / 2 + 0.045]}>
          <boxGeometry args={[rw - 0.04, 0.068, 0.075]} />
          <meshPhysicalMaterial {...brushedRackProps} />
        </mesh>
        {/* Left & right top sidebeams */}
        <mesh position={[-rw / 2 + 0.045, 0, 0]}>
          <boxGeometry args={[0.075, 0.068, rd - 0.16]} />
          <meshPhysicalMaterial {...brushedRackProps} />
        </mesh>
        <mesh position={[rw / 2 - 0.045, 0, 0]}>
          <boxGeometry args={[0.075, 0.068, rd - 0.16]} />
          <meshPhysicalMaterial {...brushedRackProps} />
        </mesh>
      </group>

      {/* 4 machined brushed-metal vertical corner posts */}
      {cornerPostPositions.map(([px, pz], idx) => (
        <mesh key={idx} position={[px, 0, pz]} castShadow raycast={() => null}>
          <boxGeometry args={[0.072, rh - 0.06, 0.072]} />
          <meshPhysicalMaterial {...brushedRackProps} />
        </mesh>
      ))}

      {/* Subtle horizontal brushed shelf guide rails (left, right, back edge per tier) */}
      {layout.shelfYs.map((sy, idx) => (
        <group key={idx} position={[0, sy, 0]} raycast={() => null}>
          <mesh position={[-rw / 2 + 0.055, 0, 0]}>
            <boxGeometry args={[0.04, 0.026, rd - 0.16]} />
            <meshPhysicalMaterial {...brushedRackProps} />
          </mesh>
          <mesh position={[rw / 2 - 0.055, 0, 0]}>
            <boxGeometry args={[0.04, 0.026, rd - 0.16]} />
            <meshPhysicalMaterial {...brushedRackProps} />
          </mesh>
          <mesh position={[0, 0, -rd / 2 + 0.055]}>
            <boxGeometry args={[rw - 0.16, 0.026, 0.04]} />
            <meshPhysicalMaterial {...brushedRackProps} />
          </mesh>
        </group>
      ))}

      {/* Subtle selection boundary wireframe when rack is highlighted */}
      <SelectionBeacon size={[rw, rh, rd]} color={rackAccent} active={rackState.isSelected} />
      {isRackHighlighted && !rackState.isSelected && (
        <mesh raycast={() => null}>
          <boxGeometry args={[rw, rh, rd]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          <Edges scale={1.002} threshold={15} color={rackAccent} />
        </mesh>
      )}

      {/* ===================== INSTANCEDMESH #1: RESTRAINED ANODIZED SERVER BLADES ===================== */}
      <instancedMesh
        key={highDensityVMs ? 'fcvm-v2-body-dense' : 'fcvm-v2-body-std'}
        ref={bodyMeshRef}
        geometry={bladeGeo}
        args={[undefined, undefined, layout.slots.length]}
        castShadow
        receiveShadow
        {...rackInteraction}
      >
        <meshPhysicalMaterial
          color="#ffffff"
          emissive={reclaimState !== 'idle' ? tokens.status.reclaiming : tokens.categories.vm.emissive}
          emissiveIntensity={isDark ? (reclaimState !== 'idle' ? 0.12 : 0.06) : 0.02}
          metalness={isDark ? 0.56 : 0.2}
          roughness={isDark ? 0.34 : 0.42}
          clearcoat={isDark ? 0.2 : 0.12}
          clearcoatRoughness={0.3}
        />
      </instancedMesh>

      {/* ===================== INSTANCEDMESH #2: CRISP FRONT STATUS LED STRIPS ===================== */}
      <instancedMesh
        key={highDensityVMs ? 'fcvm-v2-led-dense' : 'fcvm-v2-led-std'}
        ref={ledMeshRef}
        args={[undefined, undefined, layout.slots.length]}
        raycast={() => null}
      >
        <boxGeometry
          args={[
            layout.bladeSize[0] * 0.56,
            Math.max(0.036, layout.bladeSize[1] * 0.095),
            0.024,
          ]}
        />
        <meshBasicMaterial />
      </instancedMesh>

      {/* ==================== HERO SAMPLE FCVM (Front-Top-Left Specimen for L3) ==================== */}
      <group ref={heroGroupRef} position={layout.heroPos}>
        {/* Chamfered anodized Hero FCVM chassis */}
        <RoundedBox
          args={[hw, hh, hd]}
          radius={Math.min(0.045, hw * 0.08)}
          smoothness={3}
          castShadow
          receiveShadow
          {...heroInteraction}
        >
          <meshPhysicalMaterial
            ref={heroMatRef}
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: true,
              accentColor: heroCyan,
            })}
          />
          <Edges scale={1.012} threshold={20} color={heroCyan} />
        </RoundedBox>

        {/* Hero front-left vertical brushed pull-handle matching blade industrial family */}
        <mesh
          position={[-hw * 0.36, 0, hd / 2 + 0.022]}
          castShadow
          raycast={() => null}
        >
          <boxGeometry args={[Math.max(0.055, hw * 0.15), hh * 0.82, 0.042]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', highlighted: true, accentColor: heroCyan })} />
        </mesh>

        {/* Hero front glowing cyan beacon bar */}
        <mesh position={[hw * 0.1, hh * 0.24, hd / 2 + 0.022]} raycast={() => null}>
          <boxGeometry args={[hw * 0.62, Math.max(0.055, hh * 0.13), 0.03]} />
          <meshStandardMaterial
            ref={heroLedMatRef}
            {...accentEmissiveProps(tokens, heroCyan, { active: true })}
          />
        </mesh>

        {/* Bright cyan outer selection halo frame */}
        <SelectionBeacon size={[hw, hh, hd]} color={heroCyan} active={heroState.isSelected} />
        <mesh raycast={() => null}>
          <boxGeometry args={[hw + 0.08, hh + 0.08, hd + 0.08]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          <Edges color={isHeroHighlighted ? heroCyan : tokens.categories.vm.edge} />
        </mesh>

        {/* Top-mounted glowing miniature Firecracker FlamePrismRelief */}
        <FlamePrismRelief
          tokens={tokens}
          scale={highDensityVMs ? 0.2 : 0.34}
          active
          position={[0, hh / 2 + (highDensityVMs ? 0.13 : 0.22), 0.06]}
          rotation={[0, 0.28, 0]}
        />

        {/* Crisp Hero Sample FCVM floating badge (L2 scope) */}
        {showLabels && (
          <SpatialTag
            position={[0, hh / 2 + (highDensityVMs ? 0.52 : 0.72), 0.1]}
            anchorPosition={[0, hh / 2 + 0.04, 0.06]}
            accentColor={tokens.categories.vm.primary}
            highlighted={isHeroHighlighted}
            entityId="firecracker-vmm"
            scope="L2"
            zIndex={isHeroHighlighted ? 22 : 15}
          >
            <div
              className="spatial-label"
              style={{
                background: tokens.scene.labelBg,
                border: `1px solid ${tokens.categories.vm.primary}`,
                color: tokens.scene.labelText,
                transform: isHeroHighlighted ? 'scale(1.06)' : 'scale(1)',
              }}
            >
              <div className="spatial-label-title" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: tokens.categories.vm.primary,
                    display: 'inline-block',
                    flexShrink: 0,
                  }}
                />
                <span>样本 FCVM · 点顶部 L3 看显微剖面</span>
              </div>
            </div>
          </SpatialTag>
        )}
      </group>

      {/* ===================== RACK HEADER FLOATING LABEL (L2 SCOPE) ===================== */}
      {showLabels && (
        <SpatialTag
          position={[1.05, rh / 2 + 0.38, -1.55]}
          anchorPosition={[0.75, rh / 2 - 0.04, -1.25]}
          accentColor={tokens.categories.vm.primary}
          highlighted={isRackHighlighted}
          entityId="fcvm-rack"
          scope="L2"
          zIndex={isRackHighlighted ? 20 : 12}
        >
          <div
            className="spatial-label"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isRackHighlighted ? tokens.categories.vm.primary : tokens.scene.labelBorder}`,
              color: tokens.scene.labelText,
            }}
          >
            <div className="spatial-label-title" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: tokens.categories.vm.primary,
                  display: 'inline-block',
                }}
              />
              <span>Firecracker MicroVM 阵列</span>
              <span
                className="mono"
                style={{
                  fontSize: 9,
                  padding: '1px 4px',
                  borderRadius: 4,
                  background: tokens.categories.vm.badgeBg,
                  color: tokens.categories.vm.badgeText,
                }}
              >
                {highDensityVMs ? '160 刀片 · 800 VM/Pod' : '24 刀片'}
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              Active 绿 · L1 Reclaim 紫 · Paused 灰
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};
