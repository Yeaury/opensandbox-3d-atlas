import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import { L2_WATERMARK_GAUGE_LOCAL } from '../../schema/spatial';
import { THEME_TOKENS } from '../../theme/tokens';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
  getSilkscreenTexture,
} from '../../theme/materials';
import { useEntityModelState } from '../../primitives/ArchShell';
import { SpatialTag } from '../../primitives/SpatialTag';

export interface ExternalWatermarkGaugeProps {
  effectiveWatermarkPct: number;
  reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
  statsPollingSec: 65535 | 2;
  showL2Labels: boolean;
}

const GAUGE_HEIGHT = 3.1;
const GAUGE_FILL_MAX = 2.72;
const GAUGE_FILL_BOTTOM = -GAUGE_FILL_MAX / 2;
const GAUGE_RADIUS = 0.25;
const GAUGE_RING_RADIUS = 0.31;

/** Three symmetric brushed-steel guard rods leaving a 120° clear front-right window for L2 camera */
const GUARD_ROD_ANGLES = [
  (-50 * Math.PI) / 180,
  (70 * Math.PI) / 180,
  (190 * Math.PI) / 180,
];

const FLANGE_BOLT_ANGLES = Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2 + Math.PI / 6);

export const ExternalWatermarkGauge: React.FC<ExternalWatermarkGaugeProps> = ({
  effectiveWatermarkPct,
  reclaimState,
  statsPollingSec,
  showL2Labels,
}) => {
  const { theme, isDark, tokens, isHighlighted, showLabels, interaction } = useEntityModelState(
    'podcgroup-reclaimer',
    'memory',
    reclaimState !== 'idle',
  );

  const gaugeScaleTex = useMemo(() => getSilkscreenTexture(theme, 'gauge-scale'), [theme]);

  // Machined metallic orthogonal pressure manifold pipe with smooth rounded 90° bend
  // Gauge upper-back [0, 0.96, -0.25] -> PodCgroup Reclaimer front-right coupling [-1.63, 0.96, -0.97]
  // (Pod-local [-0.82, -0.05, 2.32] + [-1.63, 0.96, -0.97] = [-2.45, 0.91, 1.35])
  const pipeGeometry = useMemo(() => {
    const path = new THREE.CurvePath<THREE.Vector3>();
    const pStart = new THREE.Vector3(0, 0.96, -0.25);
    const pElbowIn = new THREE.Vector3(0, 0.96, -0.75);
    const pElbowCtrl = new THREE.Vector3(0, 0.96, -0.97);
    const pElbowOut = new THREE.Vector3(-0.22, 0.96, -0.97);
    const pEnd = new THREE.Vector3(-1.63, 0.96, -0.97);

    path.add(new THREE.LineCurve3(pStart, pElbowIn));
    path.add(new THREE.QuadraticBezierCurve3(pElbowIn, pElbowCtrl, pElbowOut));
    path.add(new THREE.LineCurve3(pElbowOut, pEnd));

    return new THREE.TubeGeometry(path, 40, 0.052, 14, false);
  }, []);

  useEffect(() => {
    return () => {
      pipeGeometry.dispose();
    };
  }, [pipeGeometry]);

  const fillMeshRef = useRef<THREE.Mesh>(null);
  const fillMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const capMeshRef = useRef<THREE.Mesh>(null);
  const capMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ring75MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ring90MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const unionLedMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const dialNeedleRef = useRef<THREE.Group>(null);

  const animRef = useRef({
    ratio: THREE.MathUtils.clamp(effectiveWatermarkPct / 100, 0.05, 1),
    effectiveWatermarkPct,
    reclaimState,
    theme,
  });
  animRef.current.effectiveWatermarkPct = effectiveWatermarkPct;
  animRef.current.reclaimState = reclaimState;
  animRef.current.theme = theme;

  const scratch = useMemo(
    () => ({
      cHealthy: new THREE.Color(),
      cReclaim: new THREE.Color(),
      cCritical: new THREE.Color(),
      cTarget: new THREE.Color(),
      cCurrent: new THREE.Color(),
      initialized: false,
    }),
    [],
  );

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const t = clock.getElapsedTime();
    const st = animRef.current;
    const tk = THEME_TOKENS[st.theme];
    const dark = st.theme === 'dark';

    const targetRatio = THREE.MathUtils.clamp(st.effectiveWatermarkPct / 100, 0.05, 1.0);
    st.ratio += (targetRatio - st.ratio) * Math.min(1, dt * 5.5);

    scratch.cHealthy.set(tk.status.healthy);
    scratch.cReclaim.set(tk.status.reclaiming);
    scratch.cCritical.set(tk.status.critical);

    // Strictly align red 429 gate with reclaimState === 'pressure-gate' or >= 90%
    const isPressureGate = st.reclaimState === 'pressure-gate' || st.effectiveWatermarkPct >= 90;
    const isReclaiming = st.reclaimState === 'reclaiming' || st.effectiveWatermarkPct >= 75;

    if (isPressureGate) {
      scratch.cTarget.copy(scratch.cCritical);
    } else if (isReclaiming) {
      const recT = THREE.MathUtils.clamp((st.ratio - 0.72) / 0.06, 0, 1);
      scratch.cTarget.copy(scratch.cHealthy).lerp(scratch.cReclaim, Math.max(0.75, recT));
    } else if (st.ratio >= 0.72) {
      const warnT = THREE.MathUtils.clamp((st.ratio - 0.72) / 0.03, 0, 1);
      scratch.cTarget.copy(scratch.cHealthy).lerp(scratch.cReclaim, warnT * 0.35);
    } else {
      scratch.cTarget.copy(scratch.cHealthy);
    }

    if (!scratch.initialized) {
      scratch.cCurrent.copy(scratch.cTarget);
      scratch.initialized = true;
    } else {
      scratch.cCurrent.lerp(scratch.cTarget, Math.min(1, dt * 6.5));
    }

    const activeHeight = Math.max(0.06, GAUGE_FILL_MAX * st.ratio);
    const fillCenterY = GAUGE_FILL_BOTTOM + activeHeight / 2;
    const topMeniscusY = GAUGE_FILL_BOTTOM + activeHeight;

    if (fillMeshRef.current) {
      fillMeshRef.current.scale.set(1, st.ratio, 1);
      fillMeshRef.current.position.y = fillCenterY;
    }

    if (fillMatRef.current) {
      fillMatRef.current.color.copy(scratch.cCurrent);
      fillMatRef.current.emissive.copy(scratch.cCurrent);
      const baseEmissive = dark ? 0.88 : 0.34;
      const pulse = isPressureGate
        ? Math.sin(t * 7.8) * 0.52
        : isReclaiming
          ? Math.sin(t * 4.6) * 0.3
          : Math.sin(t * 2.0) * 0.08;
      fillMatRef.current.emissiveIntensity = Math.max(0.14, baseEmissive + pulse);
    }

    if (capMeshRef.current) {
      capMeshRef.current.position.y = topMeniscusY;
    }
    if (capMatRef.current) {
      capMatRef.current.color.copy(scratch.cCurrent);
      capMatRef.current.emissive.copy(scratch.cCurrent);
      capMatRef.current.emissiveIntensity = dark ? 1.9 : 0.78;
    }

    if (ring75MatRef.current) {
      const active75 = isReclaiming || isPressureGate;
      ring75MatRef.current.emissiveIntensity = active75
        ? (dark ? 1.6 : 0.68) + Math.sin(t * 5.2) * (dark ? 0.6 : 0.24)
        : dark
          ? 0.55
          : 0.22;
    }

    if (ring90MatRef.current) {
      ring90MatRef.current.emissiveIntensity = isPressureGate
        ? (dark ? 2.1 : 0.92) + Math.sin(t * 8.2) * (dark ? 0.85 : 0.32)
        : dark
          ? 0.48
          : 0.2;
    }

    if (unionLedMatRef.current) {
      unionLedMatRef.current.color.copy(scratch.cCurrent);
      unionLedMatRef.current.emissive.copy(scratch.cCurrent);
      unionLedMatRef.current.emissiveIntensity = isPressureGate
        ? (dark ? 1.9 : 0.8) + Math.sin(t * 7.5) * 0.5
        : isReclaiming
          ? (dark ? 1.3 : 0.55) + Math.sin(t * 4.5) * 0.3
          : dark
            ? 0.55
            : 0.22;
    }

    if (dialNeedleRef.current) {
      // Matches drawSilkscreen('gauge-scale') 270° arc: 0% at bottom-left (+135°), 100% at bottom-right (-135°)
      dialNeedleRef.current.rotation.z = Math.PI * 0.75 - st.ratio * Math.PI * 1.5;
    }
  });

  const y72 = GAUGE_FILL_BOTTOM + GAUGE_FILL_MAX * 0.72;
  const y75 = GAUGE_FILL_BOTTOM + GAUGE_FILL_MAX * 0.75;
  const y90 = GAUGE_FILL_BOTTOM + GAUGE_FILL_MAX * 0.9;

  const isGateState = reclaimState === 'pressure-gate' || effectiveWatermarkPct >= 90;
  const badgeColor = isGateState
    ? tokens.status.critical
    : reclaimState === 'reclaiming'
      ? tokens.status.reclaiming
      : tokens.status.healthy;

  const stateTag = isGateState
    ? '429 GATE'
    : reclaimState === 'reclaiming'
      ? `L1 RECLAIM · ${statsPollingSec}s`
      : `IDLE · ${statsPollingSec}s`;

  const brushedProps = anodizedMetalProps(tokens, {
    variant: 'brushed',
    highlighted: isHighlighted,
    accentColor: badgeColor,
  });

  const darkFlangeProps = anodizedMetalProps(tokens, {
    variant: 'dark',
    highlighted: isHighlighted,
    accentColor: badgeColor,
  });

  return (
    <group position={L2_WATERMARK_GAUGE_LOCAL}>
      {/* ===================== PRESSURE MANIFOLD PIPE TO RECLAIMER ===================== */}
      <mesh geometry={pipeGeometry} castShadow {...interaction}>
        <meshPhysicalMaterial {...brushedProps} />
      </mesh>

      {/* Gauge-side machined union nut & glowing telemetry collar */}
      <mesh position={[0, 0.96, -0.29]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.088, 0.088, 0.09, 6]} />
        <meshPhysicalMaterial {...darkFlangeProps} />
      </mesh>
      <mesh position={[0, 0.96, -0.35]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[0.068, 0.014, 10, 20]} />
        <meshStandardMaterial
          ref={unionLedMatRef}
          {...accentEmissiveProps(tokens, badgeColor, { active: reclaimState !== 'idle' })}
        />
      </mesh>

      {/* Reclaimer bulkhead coupling collar where pipe docks into podcgroup-reclaimer (+X wall) */}
      <mesh position={[-0.63, 0.96, -0.97]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.095, 0.095, 0.08, 6]} />
        <meshPhysicalMaterial {...brushedProps} />
      </mesh>

      {/* ===================== BOTTOM FLANGED ENDCAP & BOLT RING ===================== */}
      <group position={[0, -GAUGE_HEIGHT / 2, 0]} {...interaction}>
        {/* Wide base plinth flange */}
        <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[GAUGE_RADIUS + 0.11, GAUGE_RADIUS + 0.13, 0.09, 32]} />
          <meshPhysicalMaterial {...darkFlangeProps} />
          {isHighlighted && <Edges color={badgeColor} threshold={24} />}
        </mesh>
        {/* Brushed compression collar */}
        <mesh position={[0, 0.125, 0]} castShadow>
          <cylinderGeometry args={[GAUGE_RADIUS + 0.055, GAUGE_RADIUS + 0.075, 0.08, 32]} />
          <meshPhysicalMaterial {...brushedProps} />
        </mesh>
        {/* 6 flange hex bolts */}
        {FLANGE_BOLT_ANGLES.map((ang, i) => (
          <mesh
            key={i}
            position={[Math.sin(ang) * (GAUGE_RADIUS + 0.088), 0.1, Math.cos(ang) * (GAUGE_RADIUS + 0.088)]}
          >
            <cylinderGeometry args={[0.018, 0.018, 0.032, 6]} />
            <meshPhysicalMaterial {...brushedProps} />
          </mesh>
        ))}

        {/* Front-facing industrial pressure dial gauge medallion (gauge-scale CanvasTexture) */}
        <group position={[0.06, 0.15, GAUGE_RADIUS + 0.135]} rotation={[-0.14, 0.24, 0]}>
          {/* Machined circular bezel casing */}
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.145, 0.152, 0.065, 28]} />
            <meshPhysicalMaterial {...brushedProps} />
          </mesh>
          {/* Dark dial backing rim */}
          <mesh position={[0, 0, 0.033]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.128, 0.128, 0.008, 28]} />
            <meshPhysicalMaterial {...darkFlangeProps} />
          </mesh>
          {/* Silkscreened pressure scale face */}
          <mesh position={[0, 0, 0.039]}>
            <circleGeometry args={[0.122, 28]} />
            <meshStandardMaterial
              map={gaugeScaleTex ?? undefined}
              color="#ffffff"
              roughness={0.35}
              metalness={0.08}
            />
          </mesh>
          {/* Live mechanical dial needle */}
          <group ref={dialNeedleRef} position={[0, 0, 0.044]}>
            <mesh position={[0, 0.036, 0]}>
              <boxGeometry args={[0.012, 0.082, 0.006]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, badgeColor, { active: true })}
              />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.018, 0.018, 0.012, 12]} />
              <meshPhysicalMaterial {...brushedProps} />
            </mesh>
          </group>
        </group>
      </group>

      {/* ===================== TOP FLANGED ENDCAP & VENT CROWN ===================== */}
      <group position={[0, GAUGE_HEIGHT / 2, 0]} {...interaction}>
        <mesh position={[0, -0.055, 0]} castShadow>
          <cylinderGeometry args={[GAUGE_RADIUS + 0.11, GAUGE_RADIUS + 0.1, 0.085, 32]} />
          <meshPhysicalMaterial {...darkFlangeProps} />
          {isHighlighted && <Edges color={badgeColor} threshold={24} />}
        </mesh>
        <mesh position={[0, -0.125, 0]} castShadow>
          <cylinderGeometry args={[GAUGE_RADIUS + 0.07, GAUGE_RADIUS + 0.055, 0.075, 32]} />
          <meshPhysicalMaterial {...brushedProps} />
        </mesh>
        {/* Top machined pressure relief valve cap */}
        <mesh position={[0, 0.025, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.125, 0.075, 16]} />
          <meshPhysicalMaterial {...brushedProps} />
        </mesh>
        <mesh position={[0, 0.075, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 0.03, 6]} />
          <meshPhysicalMaterial {...darkFlangeProps} />
        </mesh>
        {FLANGE_BOLT_ANGLES.map((ang, i) => (
          <mesh
            key={i}
            position={[Math.sin(ang) * (GAUGE_RADIUS + 0.085), -0.002, Math.cos(ang) * (GAUGE_RADIUS + 0.085)]}
          >
            <cylinderGeometry args={[0.017, 0.017, 0.028, 6]} />
            <meshPhysicalMaterial {...brushedProps} />
          </mesh>
        ))}
      </group>

      {/* ===================== 3 SLIM VERTICAL BRUSHED-STEEL GUARD RODS ===================== */}
      {GUARD_ROD_ANGLES.map((ang, idx) => {
        const r = GAUGE_RADIUS + 0.085;
        return (
          <mesh
            key={idx}
            position={[Math.sin(ang) * r, 0, Math.cos(ang) * r]}
            castShadow
            raycast={() => null}
          >
            <cylinderGeometry args={[0.016, 0.016, GAUGE_HEIGHT - 0.16, 10]} />
            <meshPhysicalMaterial {...brushedProps} />
          </mesh>
        );
      })}

      {/* ===================== FROSTED GLASS SIGHT-GLASS COLUMN ===================== */}
      <mesh {...interaction}>
        <cylinderGeometry args={[GAUGE_RADIUS + 0.024, GAUGE_RADIUS + 0.024, GAUGE_HEIGHT - 0.24, 32, 1, true]} />
        <meshPhysicalMaterial
          {...frostedGlassProps(tokens, {
            highlighted: isHighlighted,
            accentColor: badgeColor,
            opacity: isDark ? 0.22 : 0.32,
            side: THREE.DoubleSide,
          })}
        />
      </mesh>

      {/* ===================== LIVE WATERMARK FLUID COLUMN & MENISCUS ===================== */}
      <mesh ref={fillMeshRef} position={[0, GAUGE_FILL_BOTTOM + GAUGE_FILL_MAX * 0.25, 0]} raycast={() => null}>
        <cylinderGeometry args={[GAUGE_RADIUS - 0.022, GAUGE_RADIUS - 0.022, GAUGE_FILL_MAX, 28]} />
        <meshPhysicalMaterial
          ref={fillMatRef}
          color={tokens.status.healthy}
          emissive={tokens.status.healthy}
          emissiveIntensity={isDark ? 0.72 : 0.3}
          roughness={0.2}
          metalness={0.14}
          clearcoat={0.5}
          transparent
          opacity={isDark ? 0.88 : 0.92}
        />
      </mesh>

      <mesh ref={capMeshRef} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[GAUGE_RADIUS - 0.02, 0.016, 10, 28]} />
        <meshStandardMaterial
          ref={capMatRef}
          color={tokens.status.healthy}
          emissive={tokens.status.healthy}
          emissiveIntensity={isDark ? 1.6 : 0.7}
          roughness={0.15}
        />
      </mesh>

      {/* ===================== 3 THRESHOLD MARKER RINGS + FRONT POINTER TABS ===================== */}
      {/* 72% Target (Emerald) */}
      <group position={[0, y72, 0]} raycast={() => null}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[GAUGE_RING_RADIUS, 0.012, 10, 36]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, tokens.status.healthy, { active: false })}
          />
        </mesh>
        <mesh position={[0, 0, GAUGE_RING_RADIUS + 0.028]}>
          <boxGeometry args={[0.044, 0.02, 0.056]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, tokens.status.healthy, { active: true })}
          />
        </mesh>
      </group>

      {/* 75% Soft L1 Reclaim (Violet) */}
      <group position={[0, y75, 0]} raycast={() => null}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[GAUGE_RING_RADIUS + 0.008, 0.014, 10, 36]} />
          <meshStandardMaterial
            ref={ring75MatRef}
            {...accentEmissiveProps(tokens, tokens.status.reclaiming, { active: reclaimState !== 'idle' })}
          />
        </mesh>
        <mesh position={[0, 0, GAUGE_RING_RADIUS + 0.035]}>
          <boxGeometry args={[0.048, 0.024, 0.064]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, tokens.status.reclaiming, { active: reclaimState !== 'idle' })}
          />
        </mesh>
      </group>

      {/* 90% Admission 429 Gate (Critical Red) */}
      <group position={[0, y90, 0]} raycast={() => null}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[GAUGE_RING_RADIUS + 0.014, 0.017, 10, 36]} />
          <meshStandardMaterial
            ref={ring90MatRef}
            {...accentEmissiveProps(tokens, tokens.status.critical, { active: isGateState })}
          />
        </mesh>
        <mesh position={[0, 0, GAUGE_RING_RADIUS + 0.04]}>
          <boxGeometry args={[0.054, 0.028, 0.072]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, tokens.status.critical, { active: isGateState })}
          />
        </mesh>
      </group>

      {/* ===================== CRISP LIVE TELEMETRY SPATIAL TAG ===================== */}
      {showL2Labels && showLabels && (
        <SpatialTag
          position={[-0.08, GAUGE_HEIGHT / 2 + 0.24, 0.38]}
          anchorPosition={[0, GAUGE_HEIGHT / 2 - 0.12, 0.24]}
          accentColor={badgeColor}
          highlighted={isHighlighted || reclaimState !== 'idle'}
          entityId="podcgroup-reclaimer"
          zIndex={isHighlighted ? 22 : 14}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${badgeColor}`,
              color: tokens.scene.labelText,
            }}
          >
            <div className="spatial-label-title mono" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: badgeColor,
                  display: 'inline-block',
                  flexShrink: 0,
                }}
              />
              <span style={{ color: badgeColor }}>{Math.round(effectiveWatermarkPct)}%</span>
              <span>{stateTag}</span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              72% Target · 75% Soft · 90% 429
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};
