import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import { SpatialTag } from '../../primitives/SpatialTag';
import { useEntityModelState } from '../../primitives/ArchShell';
import { SelectionBeacon } from '../../primitives/SelectionBeacon';
import type { ThemeTokens } from '../../theme/tokens';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
  getSilkscreenTexture,
} from '../../theme/materials';

export interface IndustrialBalloonProps {
  anchor: [number, number, number];
  balloonInflateRatio: number;
  reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
  statsPollingSec: 65535 | 2;
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

/**
 * Deck 02 Right: Industrial VirtIO Balloon Pressure Chamber (`podcgroup-reclaimer`).
 * Combines the iconic animated dual-layer icosahedron bladder + counter-rotating geodesic
 * wireframe + equatorial polling ring (65535s <-> 2s) with a machined brushed-metal
 * bottom pneumatic inflation valve neck & collar, front circular analog pressure gauge
 * (`gauge-scale` texture + live rotating needle), and >=90% 429 GATE critical state.
 */
export const IndustrialBalloon: React.FC<IndustrialBalloonProps> = ({
  anchor,
  balloonInflateRatio,
  reclaimState,
  statsPollingSec,
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const { cat, isSelected, isHighlighted, interaction } = useEntityModelState(
    'podcgroup-reclaimer',
    'memory',
    scenarioActive || reclaimState !== 'idle',
  );
  const isDark = tokens.mode === 'dark';

  const gaugeTex = useMemo(
    () => getSilkscreenTexture(tokens.mode, 'gauge-scale'),
    [tokens.mode],
  );

  // Pre-allocated THREE.Color instances — zero per-frame allocations in useFrame
  const colors = useMemo(
    () => ({
      violet: new THREE.Color(tokens.categories.memory.primary),
      violetEmissive: new THREE.Color(tokens.categories.memory.emissive),
      amber: new THREE.Color(tokens.status.warning),
      critical: new THREE.Color(tokens.status.critical),
      working: new THREE.Color(),
      workingEmissive: new THREE.Color(),
    }),
    [tokens],
  );

  const minR = 0.38;
  const maxR = 0.96;

  const ratioTargetRef = useRef(balloonInflateRatio);
  ratioTargetRef.current = balloonInflateRatio;
  const reclaimStateRef = useRef(reclaimState);
  reclaimStateRef.current = reclaimState;
  const anchorYRef = useRef(anchor[1]);
  anchorYRef.current = anchor[1];

  const smoothRadiusRef = useRef(minR + balloonInflateRatio * (maxR - minR));
  const smoothNeedleFracRef = useRef(
    reclaimState === 'pressure-gate' ? 0.94 : Math.min(0.86, 0.22 + balloonInflateRatio * 0.64),
  );

  const balloonGroupRef = useRef<THREE.Group>(null);
  const innerMeshRef = useRef<THREE.Mesh>(null);
  const innerMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const outerCageRef = useRef<THREE.Mesh>(null);
  const outerCageMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const eqRingRef = useRef<THREE.Mesh>(null);
  const eqRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const needlePivotRef = useRef<THREE.Group>(null);
  const needleMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const alpha = 1 - Math.exp(-5.8 * dt);
    const state = reclaimStateRef.current;
    const clampedRatio = Math.max(0, Math.min(1, ratioTargetRef.current));

    const targetRadius = minR + clampedRatio * (maxR - minR);
    smoothRadiusRef.current += (targetRadius - smoothRadiusRef.current) * alpha;
    const baseR = smoothRadiusRef.current;

    // Breathing oscillation (stronger when reclaiming or at 429 pressure gate)
    const breath = state !== 'idle' ? Math.sin(t * 4.4) * 0.028 : Math.sin(t * 1.4) * 0.008;
    const outerR = Math.min(maxR, Math.max(0.36, baseR + breath));
    const innerR = outerR * 0.92;

    // Smoothly lift bladder center as it inflates so it seats cleanly above the valve neck and clears Deck 3
    const expandProgress = Math.max(0, Math.min(1, (baseR - minR) / (maxR - minR)));
    const centerY = anchorYRef.current + 0.05 + expandProgress * 0.24;

    if (balloonGroupRef.current) {
      balloonGroupRef.current.position.y = centerY;
    }

    if (innerMeshRef.current) {
      innerMeshRef.current.scale.setScalar(innerR);
      innerMeshRef.current.rotation.y += dt * (state !== 'idle' ? 0.35 : 0.12);
    }

    if (outerCageRef.current) {
      outerCageRef.current.scale.setScalar(outerR);
      outerCageRef.current.rotation.y -= dt * (state !== 'idle' ? 0.55 : 0.18);
      outerCageRef.current.rotation.x = Math.sin(t * 0.9) * 0.14;
    }

    // Color shift: violet base -> violet/amber pulse when reclaiming -> critical crimson at >=90% 429 GATE
    const blendFactor =
      state === 'pressure-gate'
        ? 0.58 + Math.sin(t * 5.6) * 0.28
        : state === 'reclaiming'
          ? 0.22 + (0.5 + 0.5 * Math.sin(t * 3.8)) * 0.28
          : 0;

    colors.working.copy(colors.violet);
    if (state === 'pressure-gate') {
      colors.working.lerp(colors.critical, blendFactor);
    } else if (state === 'reclaiming') {
      colors.working.lerp(colors.amber, blendFactor);
    }

    colors.workingEmissive.copy(colors.violetEmissive).lerp(
      state === 'pressure-gate' ? colors.critical : colors.amber,
      blendFactor * 0.78,
    );

    if (innerMatRef.current) {
      innerMatRef.current.color.copy(colors.working);
      innerMatRef.current.emissive.copy(colors.workingEmissive);
      const pulseGlow =
        state === 'pressure-gate'
          ? 1.2 + Math.sin(t * 6.0) * 0.38
          : state === 'reclaiming'
            ? 0.85 + Math.sin(t * 4.4) * 0.25
            : 0.28;
      innerMatRef.current.emissiveIntensity = isDark ? pulseGlow : pulseGlow * 0.42;
    }

    if (outerCageMatRef.current) {
      outerCageMatRef.current.color.copy(colors.working);
      outerCageMatRef.current.emissive.copy(colors.working);
      outerCageMatRef.current.emissiveIntensity =
        state !== 'idle' ? (isDark ? 1.3 : 0.45) : isDark ? 0.5 : 0.18;
    }

    if (eqRingRef.current && eqRingMatRef.current) {
      const ringScale = outerR * 1.07;
      eqRingRef.current.scale.set(ringScale, ringScale, 1);
      eqRingRef.current.rotation.z = t * (state !== 'idle' ? 1.2 : 0.25);
      const blink =
        state !== 'idle' ? 1.1 + Math.pow(0.5 + 0.5 * Math.sin(t * 6.2), 2) * 1.1 : 0.35;
      eqRingMatRef.current.color.copy(colors.working);
      eqRingMatRef.current.emissive.copy(colors.working);
      eqRingMatRef.current.emissiveIntensity = isDark ? blink : blink * 0.4;
    }

    // Analog pressure gauge needle sweep matching gauge-scale ticks (frac 0 -> +135deg, frac 1 -> -135deg)
    const targetNeedleFrac =
      state === 'pressure-gate'
        ? 0.94 + Math.sin(t * 9.0) * 0.025
        : state === 'reclaiming'
          ? Math.min(0.86, 0.62 + clampedRatio * 0.24) + Math.sin(t * 4.5) * 0.015
          : 0.2 + clampedRatio * 0.45;
    smoothNeedleFracRef.current += (targetNeedleFrac - smoothNeedleFracRef.current) * alpha;
    if (needlePivotRef.current) {
      const clampedFrac = Math.max(0.04, Math.min(0.98, smoothNeedleFracRef.current));
      needlePivotRef.current.rotation.z = Math.PI * 0.75 - clampedFrac * Math.PI * 1.5;
    }
    if (needleMatRef.current) {
      needleMatRef.current.color.copy(
        state === 'pressure-gate' ? colors.critical : colors.working,
      );
      needleMatRef.current.emissive.copy(
        state === 'pressure-gate' ? colors.critical : colors.working,
      );
    }
  });

  const chamberW = 2.85;
  const chamberH = 2.06;
  const chamberD = 3.6;
  // For anchor[1] = 0.55 -> chamberCenterY = 0.82 -> spans [-0.21, +1.85] between Deck 2 (-0.23) & Deck 3 (1.93)
  const chamberCenterY = anchor[1] + 0.27;

  const chamberEdgeColor =
    reclaimState === 'pressure-gate'
      ? tokens.status.critical
      : reclaimState === 'reclaiming'
        ? tokens.status.warning
        : isHighlighted
          ? cat.primary
          : cat.edge;

  const badgeStatusText =
    reclaimState === 'pressure-gate'
      ? '429 GATE'
      : reclaimState === 'reclaiming'
        ? 'RECLAIM'
        : 'PARKED';

  const cornerTieRods: Array<[number, number]> = [
    [-chamberW / 2 + 0.06, -chamberD / 2 + 0.06],
    [chamberW / 2 - 0.06, -chamberD / 2 + 0.06],
    [-chamberW / 2 + 0.06, chamberD / 2 - 0.06],
    [chamberW / 2 - 0.06, chamberD / 2 - 0.06],
  ];

  return (
    <group>
      {/* Gleaming Glass Pressure Chamber + Pneumatic Valve Neck + Analog Pressure Gauge */}
      <group position={[anchor[0], chamberCenterY, anchor[2]]}>
        {/* Non-blocking frosted glass pressure chamber walls */}
        <mesh raycast={() => null}>
          <boxGeometry args={[chamberW, chamberH, chamberD]} />
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              highlighted: isHighlighted,
              accentColor: chamberEdgeColor,
              opacity: isDark ? 0.1 : 0.16,
            })}
          />
          <Edges scale={1.001} color={chamberEdgeColor} threshold={15} />
        </mesh>

        {/* 4 brushed-aluminum vertical pressure tie-rod columns */}
        {cornerTieRods.map(([rx, rz], idx) => (
          <mesh key={idx} position={[rx, 0, rz]} {...interaction}>
            <cylinderGeometry args={[0.036, 0.036, chamberH, 10]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'brushed',
                highlighted: isHighlighted,
                accentColor: chamberEdgeColor,
              })}
            />
          </mesh>
        ))}

        {/* Top machined circular pressure manifold collar */}
        <group position={[0, chamberH / 2 - 0.035, 0]} {...interaction}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.84, 0.056, 12, 32]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          <mesh position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.74, 0.022, 10, 32]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, chamberEdgeColor, {
                active: reclaimState !== 'idle',
              })}
            />
          </mesh>
        </group>

        {/* Machined Metallic Bottom Pneumatic Inflation Valve Neck & Collar */}
        <group position={[0, -chamberH / 2, 0]} {...interaction}>
          {/* Heavy stepped brushed base pedestal flange */}
          <mesh position={[0, 0.065, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.98, 1.08, 0.13, 28]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
          </mesh>
          {/* Outer machined perimeter ring */}
          <mesh position={[0, 0.125, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.02, 0.042, 12, 36]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          {/* Central ribbed pneumatic inflation valve neck */}
          <mesh position={[0, 0.24, 0]} castShadow>
            <cylinderGeometry args={[0.3, 0.42, 0.24, 20]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          {/* Dual brass/gold pneumatic seal collar rings */}
          {[0.18, 0.31].map((ry, rIdx) => (
            <mesh key={rIdx} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
              <torusGeometry args={[rIdx === 0 ? 0.38 : 0.31, 0.026, 10, 24]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold' })} />
            </mesh>
          ))}
          {/* -X intake manifold boss aligned with Firecracker Unix API Socket conduit */}
          <mesh position={[-1.12, 0.65, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.14, 0.17, 0.38, 16]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
        </group>

        {/* Front-Mounted Circular Industrial Analog Pressure Gauge Dial (`gauge-scale` + live needle) */}
        <group position={[0, -chamberH / 2 + 0.44, chamberD / 2 + 0.06]} {...interaction}>
          {/* Machined mounting stem */}
          <mesh position={[0, -0.26, -0.04]} castShadow>
            <cylinderGeometry args={[0.075, 0.095, 0.22, 12]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          {/* Circular brushed-aluminum dial casing */}
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.37, 0.39, 0.11, 28]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'brushed',
                highlighted: isHighlighted,
                accentColor: chamberEdgeColor,
              })}
            />
          </mesh>
          {/* Front chamfered bezel rim */}
          <mesh position={[0, 0, 0.056]}>
            <torusGeometry args={[0.34, 0.032, 10, 28]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
          </mesh>
          {/* Circular analog pressure dial face (`gauge-scale` CanvasTexture) */}
          <mesh position={[0, 0, 0.058]}>
            <circleGeometry args={[0.32, 32]} />
            <meshStandardMaterial
              map={gaugeTex ?? undefined}
              roughness={0.35}
              metalness={0.05}
              emissive={isDark ? '#1e293b' : '#000000'}
              emissiveMap={gaugeTex ?? undefined}
              emissiveIntensity={isDark ? 0.55 : 0}
            />
          </mesh>
          {/* Live rotating 3D indicator needle */}
          <group ref={needlePivotRef} position={[0, 0, 0.068]}>
            <mesh position={[0, 0.105, 0]} raycast={() => null}>
              <boxGeometry args={[0.024, 0.23, 0.012]} />
              <meshStandardMaterial
                ref={needleMatRef}
                {...accentEmissiveProps(tokens, chamberEdgeColor, { active: true })}
              />
            </mesh>
            {/* Center brass pivot pin */}
            <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
              <cylinderGeometry args={[0.042, 0.042, 0.022, 14]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold' })} />
            </mesh>
          </group>
          {/* Protective glass watch crystal over dial */}
          <mesh position={[0, 0, 0.082]} raycast={() => null}>
            <circleGeometry args={[0.325, 28]} />
            <meshPhysicalMaterial
              {...frostedGlassProps(tokens, { opacity: isDark ? 0.14 : 0.18 })}
            />
          </mesh>
        </group>
      </group>

      {/* Iconic Animated Dual-Layer Icosahedron Bladder + Geodesic Wireframe + Equatorial Polling Ring */}
      <group ref={balloonGroupRef} position={[anchor[0], anchor[1] + 0.05, anchor[2]]}>
        {/* Glossy clearcoat icosahedron bladder */}
        <mesh ref={innerMeshRef} castShadow {...interaction}>
          <icosahedronGeometry args={[1, 2]} />
          <meshPhysicalMaterial
            ref={innerMatRef}
            color={cat.primary}
            emissive={cat.emissive}
            emissiveIntensity={0.45}
            roughness={0.22}
            metalness={isDark ? 0.22 : 0.08}
            clearcoat={0.68}
            clearcoatRoughness={0.18}
            transparent
            opacity={isDark ? 0.88 : 0.9}
          />
        </mesh>

        {/* Counter-rotating geodesic wireframe containment cage */}
        <mesh ref={outerCageRef} raycast={() => null}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            ref={outerCageMatRef}
            color={cat.edge}
            emissive={cat.primary}
            emissiveIntensity={0.65}
            wireframe
            transparent
            opacity={isDark ? 0.82 : 0.72}
          />
        </mesh>

        {/* Equatorial stats_polling (65535s <-> 2s) telemetry pulse ring */}
        <mesh ref={eqRingRef} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <torusGeometry args={[1, 0.028, 12, 42]} />
          <meshStandardMaterial
            ref={eqRingMatRef}
            color={cat.primary}
            emissive={cat.primary}
            emissiveIntensity={0.9}
            roughness={0.2}
          />
        </mesh>
      </group>

      <SelectionBeacon size={[2.25, 1.85, 2.25]} color={chamberEdgeColor} active={isSelected} position={[anchor[0], anchor[1] + 0.35, anchor[2]]} />

      {/* Floating SpatialTag pulled cleanly onto right wing inside Deck 02 band with CAD leader to Balloon bladder */}
      {showLabels && (
        <SpatialTag
          position={[anchor[0] + 2.45, 0.92, 0.65]}
          anchorPosition={[anchor[0] + 0.65, 0.84, 0.28]}
          accentColor={chamberEdgeColor}
          highlighted={isHighlighted}
          entityId="podcgroup-reclaimer"
          scope="deck2"
          zIndex={isHighlighted ? 20 : 12}
        >
          <div
            className="spatial-label"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${chamberEdgeColor}`,
              color: tokens.scene.labelText,
              transform: isHighlighted ? 'scale(1.05)' : 'scale(1)',
            }}
          >
            <div
              className="spatial-label-title"
              style={{ display: 'flex', alignItems: 'center', gap: 5 }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: chamberEdgeColor,
                  display: 'inline-block',
                }}
              />
              <span>VirtIO Balloon</span>
              <span
                className="mono"
                style={{
                  fontSize: 9,
                  padding: '1px 4px',
                  borderRadius: 4,
                  background: cat.badgeBg,
                  color: chamberEdgeColor,
                }}
              >
                {badgeStatusText}
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              stats_polling: {statsPollingSec}s · {Math.round(balloonInflateRatio * 100)}% inflated
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};
