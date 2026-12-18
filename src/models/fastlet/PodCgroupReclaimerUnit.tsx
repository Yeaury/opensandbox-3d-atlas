import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps } from '../../primitives/ArchShell';
import { RecycleTriadRelief } from '../../primitives/SvgRelief';
import { THEME_TOKENS } from '../../theme/tokens';
import { accentEmissiveProps, anodizedMetalProps, getSilkscreenTexture } from '../../theme/materials';
import { useAppStore } from '../../store/useAppStore';

export interface PodCgroupReclaimerUnitProps extends BaseModelProps {
  reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
  effectiveWatermarkPct: number;
}

const FLANGE_BOLTS: Array<[number, number]> = [
  [0.11, 0.11],
  [-0.11, 0.11],
  [0.11, -0.11],
  [-0.11, -0.11],
];

const CHANNEL_SEGMENTS = 5;

export const PodCgroupReclaimerUnit: React.FC<PodCgroupReclaimerUnitProps> = ({
  reclaimState,
  effectiveWatermarkPct,
  ...baseProps
}) => {
  const [w, h, d] = baseProps.size;
  const plinthH = 0.18;
  const bodyW = w - 0.16;
  const bodyH = h - plinthH - 0.24;
  const bodyD = d - 0.18;
  const bodyY = -h / 2 + plinthH + bodyH / 2;

  const ch1Refs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const ch2Refs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const triadGroupRef = useRef<THREE.Group>(null);
  const flangeRingRef = useRef<THREE.MeshStandardMaterial>(null);

  const stateRef = useRef({ reclaimState, effectiveWatermarkPct });
  stateRef.current = { reclaimState, effectiveWatermarkPct };

  const scratch = useMemo(
    () => ({
      cActive: new THREE.Color(),
      cMuted: new THREE.Color(),
      cOut: new THREE.Color(),
    }),
    [],
  );

  const themeMode = useAppStore((s) => s.theme);
  const gateAccent =
    reclaimState === 'pressure-gate' || effectiveWatermarkPct >= 90
      ? THEME_TOKENS[themeMode].status.critical
      : undefined;

  return (
    <ArchShell
      {...baseProps}
      fullBox={false}
      plinthHeight={plinthH}
      tagAccentColor={baseProps.tagAccentColor ?? gateAccent}
    >
      {(state) => {
        const { theme, isDark, tokens, cat, isHighlighted, xrayMode, interaction } = state;
        const ventTex = getSilkscreenTexture(theme, 'vent-grille');
        const isGate = reclaimState === 'pressure-gate' || effectiveWatermarkPct >= 90;
        const isReclaiming = reclaimState === 'reclaiming';
        const activeCol = isGate
          ? tokens.status.critical
          : isReclaiming
            ? tokens.status.reclaiming
            : cat.primary;

        return (
          <ReclaimerInner
            theme={theme}
            isDark={isDark}
            tokens={tokens}
            activeCol={activeCol}
            isGate={isGate}
            isReclaiming={isReclaiming}
            isHighlighted={isHighlighted}
            xrayMode={xrayMode}
            dimmed={Boolean(baseProps.dimmed)}
            ventTex={ventTex}
            interaction={interaction}
            bodyDims={[bodyW, bodyH, bodyD, bodyY]}
            ch1Refs={ch1Refs}
            ch2Refs={ch2Refs}
            triadGroupRef={triadGroupRef}
            flangeRingRef={flangeRingRef}
            stateRef={stateRef}
            scratch={scratch}
          />
        );
      }}
    </ArchShell>
  );
};

interface ReclaimerInnerProps {
  theme: 'dark' | 'light';
  isDark: boolean;
  tokens: (typeof THEME_TOKENS)['dark'];
  activeCol: string;
  isGate: boolean;
  isReclaiming: boolean;
  isHighlighted: boolean;
  xrayMode: boolean;
  dimmed: boolean;
  ventTex: THREE.CanvasTexture | null;
  interaction: {
    onClick: (e: { stopPropagation: () => void; delta?: number }) => void;
    onPointerOver: (e: { stopPropagation: () => void }) => void;
    onPointerOut: (e: { stopPropagation: () => void }) => void;
  };
  bodyDims: [number, number, number, number];
  ch1Refs: React.MutableRefObject<Array<THREE.MeshStandardMaterial | null>>;
  ch2Refs: React.MutableRefObject<Array<THREE.MeshStandardMaterial | null>>;
  triadGroupRef: React.RefObject<THREE.Group | null>;
  flangeRingRef: React.RefObject<THREE.MeshStandardMaterial | null>;
  stateRef: React.MutableRefObject<{
    reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
    effectiveWatermarkPct: number;
  }>;
  scratch: {
    cActive: THREE.Color;
    cMuted: THREE.Color;
    cOut: THREE.Color;
  };
}

const ReclaimerInner: React.FC<ReclaimerInnerProps> = ({
  theme,
  isDark,
  tokens,
  activeCol,
  isGate,
  isReclaiming,
  isHighlighted,
  xrayMode,
  dimmed,
  ventTex,
  interaction,
  bodyDims,
  ch1Refs,
  ch2Refs,
  triadGroupRef,
  flangeRingRef,
  stateRef,
  scratch,
}) => {
  const [bodyW, bodyH, bodyD, bodyY] = bodyDims;
  const topY = bodyY + bodyH / 2;

  const themeRef = useRef(theme);
  themeRef.current = theme;

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const t = clock.getElapsedTime();
    const { reclaimState: rs, effectiveWatermarkPct: pct } = stateRef.current;
    const tk = THEME_TOKENS[themeRef.current];
    const dark = themeRef.current === 'dark';

    const gate = rs === 'pressure-gate' || pct >= 90;
    const reclaiming = rs === 'reclaiming';
    const litRatio = THREE.MathUtils.clamp((pct - 40) / 52, 0.15, 1);
    const litCount = Math.max(1, Math.ceil(litRatio * CHANNEL_SEGMENTS));

    // Channel 1: VirtIO Balloon inflation pulse bar
    scratch.cActive.set(gate ? tk.status.critical : reclaiming ? tk.status.reclaiming : tk.categories.memory.primary);
    scratch.cMuted.set(tk.materials.anodizedDark);

    for (let i = 0; i < CHANNEL_SEGMENTS; i++) {
      const m1 = ch1Refs.current[i];
      if (m1) {
        const isLit = i < litCount;
        const wave = 0.5 + 0.5 * Math.sin(t * (gate ? 7.5 : reclaiming ? 4.8 : 2.0) - i * 0.75);
        scratch.cOut.copy(isLit ? scratch.cActive : scratch.cMuted);
        m1.color.copy(scratch.cOut);
        m1.emissive.copy(scratch.cActive);
        m1.emissiveIntensity = dimmed
          ? 0.04
          : isLit
            ? (dark ? 0.95 : 0.4) + wave * (gate ? 0.95 : reclaiming ? 0.65 : 0.22)
            : dark
              ? 0.1
              : 0.04;
      }

      // Channel 2: cgroup memory.reclaim pulse bar (sweeping out-of-phase)
      const m2 = ch2Refs.current[i];
      if (m2) {
        const isLit = i < litCount;
        const wave2 = 0.5 + 0.5 * Math.sin(t * (gate ? 8.5 : reclaiming ? 5.6 : 2.3) + i * 0.85);
        m2.color.copy(isLit ? scratch.cActive : scratch.cMuted);
        m2.emissive.copy(scratch.cActive);
        m2.emissiveIntensity = dimmed
          ? 0.04
          : isLit
            ? (dark ? 0.85 : 0.36) + wave2 * (gate ? 1.05 : reclaiming ? 0.72 : 0.18)
            : dark
              ? 0.08
              : 0.03;
      }
    }

    if (triadGroupRef.current) {
      const speed = gate ? 2.6 : reclaiming ? 1.45 : 0.22;
      triadGroupRef.current.rotation.z -= dt * speed;
    }

    if (flangeRingRef.current) {
      flangeRingRef.current.color.copy(scratch.cActive);
      flangeRingRef.current.emissive.copy(scratch.cActive);
      flangeRingRef.current.emissiveIntensity = dimmed
        ? 0.04
        : gate
          ? (dark ? 1.85 : 0.82) + Math.sin(t * 7.8) * 0.55
          : reclaiming
            ? (dark ? 1.35 : 0.58) + Math.sin(t * 4.5) * 0.32
            : dark
              ? 0.58
              : 0.24;
    }
  });

  const baseMatProps = anodizedMetalProps(tokens, {
    variant: 'base',
    highlighted: isHighlighted,
    accentColor: activeCol,
    dimmed,
    xray: xrayMode,
  });

  const darkMatProps = anodizedMetalProps(tokens, {
    variant: 'dark',
    highlighted: isHighlighted,
    accentColor: activeCol,
    dimmed,
  });

  const brushedMatProps = anodizedMetalProps(tokens, {
    variant: 'brushed',
    highlighted: isHighlighted,
    accentColor: activeCol,
    dimmed,
  });

  const ventMatProps = anodizedMetalProps(tokens, {
    variant: 'base',
    map: ventTex,
    dimmed,
    roughnessOffset: 0.12,
  });

  return (
    <group>
      {/* Main chamfered anodized controller body */}
      <RoundedBox
        args={[bodyW, bodyH, bodyD]}
        radius={0.07}
        smoothness={3}
        position={[0, bodyY, 0]}
        castShadow={!dimmed}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial {...baseMatProps} />
        {isHighlighted && !dimmed && <Edges scale={1.003} threshold={22} color={activeCol} />}
      </RoundedBox>

      {/* Side & front recessed thermal louver vent grilles (vent-grille CanvasTexture) */}
      <mesh position={[-bodyW / 2 - 0.008, bodyY, 0]} rotation={[0, -Math.PI / 2, 0]} raycast={() => null}>
        <planeGeometry args={[bodyD * 0.72, bodyH * 0.64]} />
        <meshPhysicalMaterial {...ventMatProps} />
      </mesh>
      <mesh position={[0, bodyY - 0.04, bodyD / 2 + 0.008]} raycast={() => null}>
        <planeGeometry args={[bodyW * 0.68, bodyH * 0.52]} />
        <meshPhysicalMaterial {...ventMatProps} />
      </mesh>
      {/* Front upper brushed bezel trim */}
      <mesh position={[0, bodyY + bodyH * 0.36, bodyD / 2 + 0.016]} raycast={() => null}>
        <boxGeometry args={[bodyW * 0.82, 0.065, 0.032]} />
        <meshPhysicalMaterial {...brushedMatProps} />
      </mesh>

      {/* ===================== TOP DUAL-CHANNEL RECLAIM INDICATOR DECK ===================== */}
      <group position={[0, topY + 0.055, 0]}>
        {/* Recessed machined dark telemetry deck frame */}
        <RoundedBox args={[bodyW * 0.88, 0.11, bodyD * 0.86]} radius={0.035} smoothness={2} {...interaction}>
          <meshPhysicalMaterial {...darkMatProps} />
        </RoundedBox>

        {/* Brushed aluminum center spine separating Channel 1 & Channel 2 */}
        <mesh position={[0, 0.058, 0]} raycast={() => null}>
          <boxGeometry args={[0.075, 0.028, bodyD * 0.78]} />
          <meshPhysicalMaterial {...brushedMatProps} />
        </mesh>

        {/* Channel 1 (Left / -X): VirtIO Balloon segmented pulse bar */}
        {Array.from({ length: CHANNEL_SEGMENTS }).map((_, i) => {
          const z = -0.58 + i * 0.29;
          return (
            <mesh key={`c1-${i}`} position={[-0.42, 0.062, z]} raycast={() => null}>
              <boxGeometry args={[0.48, 0.036, 0.21]} />
              <meshStandardMaterial
                ref={(el) => {
                  ch1Refs.current[i] = el;
                }}
                {...accentEmissiveProps(tokens, activeCol, { active: isReclaiming || isGate, dimmed })}
              />
            </mesh>
          );
        })}

        {/* Channel 2 (Right / +X): cgroup memory.reclaim segmented pulse bar */}
        {Array.from({ length: CHANNEL_SEGMENTS }).map((_, i) => {
          const z = -0.58 + i * 0.29;
          return (
            <mesh key={`c2-${i}`} position={[0.42, 0.062, z]} raycast={() => null}>
              <boxGeometry args={[0.48, 0.036, 0.21]} />
              <meshStandardMaterial
                ref={(el) => {
                  ch2Refs.current[i] = el;
                }}
                {...accentEmissiveProps(tokens, activeCol, { active: isReclaiming || isGate, dimmed })}
              />
            </mesh>
          );
        })}

        {/* Sculpted Recycle Triad rotating emblem on top-front deck hub */}
        <group position={[0, 0.125, 0.56]} rotation={[-Math.PI / 2, 0, 0]}>
          <group ref={triadGroupRef}>
            <RecycleTriadRelief
              tokens={tokens}
              color={activeCol}
              scale={0.44}
              active={isReclaiming || isGate}
              dimmed={dimmed}
            />
          </group>
        </group>
      </group>

      {/* ===================== +X / +Z PRESSURE MANIFOLD COUPLING FLANGE ===================== */}
      {/* Aligned with pod-local [-1.45, 0.91, 1.35] (reclaimer-local [+1.00, -0.01, 0]) where gauge pipe docks */}
      <group position={[bodyW / 2 + 0.04, -0.01, 0]} {...interaction}>
        {/* Main square-bolted brushed mounting plate on +X face */}
        <mesh castShadow>
          <boxGeometry args={[0.075, 0.36, 0.36]} />
          <meshPhysicalMaterial {...brushedMatProps} />
        </mesh>
        {/* Cylindrical pipe socket boss */}
        <mesh position={[0.06, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.115, 0.135, 0.1, 24]} />
          <meshPhysicalMaterial {...darkMatProps} />
        </mesh>
        {/* Glowing pressure coupling seal ring */}
        <mesh position={[0.105, 0, 0]} rotation={[0, Math.PI / 2, 0]} raycast={() => null}>
          <torusGeometry args={[0.088, 0.016, 10, 24]} />
          <meshStandardMaterial
            ref={flangeRingRef}
            {...accentEmissiveProps(tokens, activeCol, { active: isReclaiming || isGate, dimmed })}
          />
        </mesh>
        {/* 4 corner hex mounting bolts */}
        {FLANGE_BOLTS.map(([by, bz], idx) => (
          <mesh key={idx} position={[0.045, by, bz]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.02, 0.02, 0.024, 6]} />
            <meshPhysicalMaterial {...darkMatProps} />
          </mesh>
        ))}
      </group>

      {/* Secondary front-right (+Z/+X corner) pressure bleed port */}
      <group position={[bodyW * 0.34, bodyY + 0.08, bodyD / 2 + 0.04]} raycast={() => null}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.072, 0.082, 0.075, 16]} />
          <meshPhysicalMaterial {...brushedMatProps} />
        </mesh>
        <mesh position={[0, 0, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.036, 0.036, 0.02, 12]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, activeCol, { active: isReclaiming || isGate, dimmed })}
          />
        </mesh>
      </group>
    </group>
  );
};
