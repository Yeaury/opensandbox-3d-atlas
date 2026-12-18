import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import { SpatialTag } from '../primitives/SpatialTag';
import { FASTLET_1_LOCAL, L2_FASTLET_LOCAL_BOXES, L2_WATERMARK_GAUGE_LOCAL } from '../schema/spatial';
import { THEME_TOKENS } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import { ArchBlock } from '../primitives/ArchBlock';
import { GlassChassis } from '../primitives/GlassChassis';
import { DataConduit } from '../primitives/DataConduit';

/** Referentially stable intra-Fastlet conduit endpoints matching front-terrace L2 layout */
const CONDUIT_RECLAIMER_FROM: [number, number, number] = [-1.45, 0.92, 1.35];
const CONDUIT_RECLAIMER_TO: [number, number, number] = [-0.25, 0.65, 0.9];

const CONDUIT_RACK_EGRESS_FROM: [number, number, number] = [-0.25, -0.75, 1.35];
const CONDUIT_RACK_EGRESS_TO: [number, number, number] = [-1.45, -0.95, 1.35];

const CONDUIT_PROXY_RACK_FROM: [number, number, number] = [-1.45, -0.85, -1.45];
const CONDUIT_PROXY_RACK_TO: [number, number, number] = [-0.25, -0.45, -1.25];

const CONDUIT_CORE_NET_FROM: [number, number, number] = [-1.45, 0.75, -1.45];
const CONDUIT_CORE_NET_TO: [number, number, number] = [-0.1, -1.45, -1.2];

/** Ledger slot grid offsets on top of fastlet-core ([2.0, 1.45, 2.3]) */
const CORE_LEDGER_SLOTS: Array<{ x: number; z: number; kind: 'alloc' | 'reserve' | 'gate' }> = [
  { x: -0.62, z: -0.58, kind: 'alloc' },
  { x: -0.21, z: -0.58, kind: 'alloc' },
  { x: 0.21, z: -0.58, kind: 'alloc' },
  { x: 0.62, z: -0.58, kind: 'alloc' },
  { x: -0.62, z: 0.04, kind: 'alloc' },
  { x: -0.21, z: 0.04, kind: 'alloc' },
  { x: 0.21, z: 0.04, kind: 'reserve' },
  { x: 0.62, z: 0.04, kind: 'reserve' },
  { x: -0.62, z: 0.66, kind: 'reserve' },
  { x: -0.21, z: 0.66, kind: 'gate' },
  { x: 0.21, z: 0.66, kind: 'gate' },
  { x: 0.62, z: 0.66, kind: 'gate' },
];

/* ============================================================================
 * 1. Fastlet Core Atomic Admission Ledger Indicator Bars
 * ========================================================================== */
interface CoreLedgerBarsProps {
  reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
  scenarioActive: boolean;
}

const CoreLedgerBars: React.FC<CoreLedgerBarsProps> = ({ reclaimState, scenarioActive }) => {
  const theme = useAppStore((s) => s.theme);
  const tokens = THEME_TOKENS[theme];
  const gateMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const stateRef = useRef({ reclaimState, scenarioActive, theme });
  stateRef.current = { reclaimState, scenarioActive, theme };

  const scratch = useMemo(
    () => ({
      target: new THREE.Color(),
    }),
    [],
  );

  useFrame(({ clock }, delta) => {
    const { reclaimState: rs, scenarioActive: active, theme: th } = stateRef.current;
    const tk = THEME_TOKENS[th];
    const t = clock.getElapsedTime();
    const isGate = rs === 'pressure-gate';
    scratch.target.set(isGate ? tk.status.critical : tk.categories.fastlet.primary);

    for (let i = 0; i < gateMatsRef.current.length; i++) {
      const mat = gateMatsRef.current[i];
      if (!mat) continue;
      mat.color.lerp(scratch.target, Math.min(1, delta * 7));
      mat.emissive.lerp(scratch.target, Math.min(1, delta * 7));
      mat.emissiveIntensity = isGate
        ? 1.1 + Math.sin(t * 6.5 + i) * 0.65
        : active
          ? 0.8 + Math.sin(t * 4.0 + i) * 0.35
          : 0.28;
    }
  });

  let gateIdx = 0;

  return (
    <group position={[0, 0.75, 0]}>
      {CORE_LEDGER_SLOTS.map((slot, idx) => {
        const isGate = slot.kind === 'gate';
        const gIdx = isGate ? gateIdx++ : -1;
        const baseColor =
          slot.kind === 'alloc'
            ? tokens.categories.vm.primary
            : slot.kind === 'reserve'
              ? tokens.categories.fastlet.primary
              : tokens.categories.fastlet.edge;

        return (
          <mesh key={idx} position={[slot.x, 0, slot.z]}>
            <boxGeometry args={[0.31, 0.05, 0.48]} />
            <meshStandardMaterial
              ref={
                isGate
                  ? (el) => {
                      gateMatsRef.current[gIdx] = el;
                    }
                  : undefined
              }
              color={baseColor}
              emissive={baseColor}
              emissiveIntensity={slot.kind === 'alloc' ? 0.55 : 0.32}
              roughness={0.28}
              metalness={0.2}
            />
          </mesh>
        );
      })}
    </group>
  );
};

/* ============================================================================
 * 2. PodCgroup 3D Vertical Memory Watermark Cylinder Gauge (72% / 75% / 90%)
 *    Mounted cleanly inside the open central corridor beside podcgroup-reclaimer
 *    at pod-local [-0.93, -0.15, 0.15] (x: [-1.20, -0.66], zero collision!)
 * ========================================================================== */
interface WatermarkGaugeProps {
  effectiveWatermarkPct: number;
  reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
  statsPollingSec: 65535 | 2;
  showL2Labels: boolean;
}

const GAUGE_HEIGHT = 3.1;
const GAUGE_FILL_MAX = 2.82;
const GAUGE_FILL_BOTTOM = -GAUGE_FILL_MAX / 2;
const GAUGE_RADIUS = 0.26;
const GAUGE_RING_RADIUS = 0.31;

const WatermarkGauge: React.FC<WatermarkGaugeProps> = ({
  effectiveWatermarkPct,
  reclaimState,
  statsPollingSec,
  showL2Labels,
}) => {
  const theme = useAppStore((s) => s.theme);
  const showLabels = useAppStore((s) => s.showLabels);
  const selectedId = useAppStore((s) => s.selectedEntityId);
  const hoveredId = useAppStore((s) => s.hoveredEntityId);
  const selectEntity = useAppStore((s) => s.selectEntity);
  const hoverEntity = useAppStore((s) => s.hoverEntity);

  const tokens = THEME_TOKENS[theme];
  const isHighlighted = selectedId === 'podcgroup-reclaimer' || hoveredId === 'podcgroup-reclaimer';

  const fillMeshRef = useRef<THREE.Mesh>(null);
  const fillMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const capMeshRef = useRef<THREE.Mesh>(null);
  const capMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ring75MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ring90MatRef = useRef<THREE.MeshStandardMaterial>(null);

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

    const targetRatio = THREE.MathUtils.clamp(st.effectiveWatermarkPct / 100, 0.05, 1.0);
    st.ratio += (targetRatio - st.ratio) * Math.min(1, dt * 5.5);

    // Smooth emerald -> purple (reclaiming) -> red (pressure gate) color transition
    scratch.cHealthy.set(tk.status.healthy);
    scratch.cReclaim.set(tk.status.reclaiming);
    scratch.cCritical.set(tk.status.critical);

    if (st.reclaimState === 'pressure-gate' || st.ratio >= 0.86) {
      const critT = THREE.MathUtils.clamp((st.ratio - 0.8) / 0.1, 0, 1);
      scratch.cTarget.copy(scratch.cReclaim).lerp(scratch.cCritical, Math.max(0.55, critT));
    } else if (st.reclaimState === 'reclaiming' || st.ratio >= 0.74) {
      const recT = THREE.MathUtils.clamp((st.ratio - 0.7) / 0.08, 0, 1);
      scratch.cTarget.copy(scratch.cHealthy).lerp(scratch.cReclaim, Math.max(0.65, recT));
    } else if (st.ratio >= 0.7) {
      const warnT = THREE.MathUtils.clamp((st.ratio - 0.7) / 0.05, 0, 1);
      scratch.cTarget.copy(scratch.cHealthy).lerp(scratch.cReclaim, warnT * 0.45);
    } else {
      scratch.cTarget.copy(scratch.cHealthy);
    }

    if (!scratch.initialized) {
      scratch.cCurrent.copy(scratch.cTarget);
      scratch.initialized = true;
    } else {
      scratch.cCurrent.lerp(scratch.cTarget, Math.min(1, dt * 6));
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
      const baseEmissive = st.theme === 'dark' ? 0.85 : 0.34;
      const pulse =
        st.reclaimState === 'pressure-gate'
          ? Math.sin(t * 7.5) * 0.48
          : st.reclaimState === 'reclaiming'
            ? Math.sin(t * 4.5) * 0.32
            : Math.sin(t * 2.0) * 0.08;
      fillMatRef.current.emissiveIntensity = Math.max(0.15, baseEmissive + pulse);
    }

    if (capMeshRef.current) {
      capMeshRef.current.position.y = topMeniscusY;
    }
    if (capMatRef.current) {
      capMatRef.current.color.copy(scratch.cCurrent);
      capMatRef.current.emissive.copy(scratch.cCurrent);
      capMatRef.current.emissiveIntensity = st.theme === 'dark' ? 1.8 : 0.75;
    }

    if (ring75MatRef.current) {
      const over75 = st.ratio >= 0.745 || st.reclaimState !== 'idle';
      ring75MatRef.current.emissiveIntensity = over75 ? 1.55 + Math.sin(t * 5.2) * 0.65 : 0.45;
    }

    if (ring90MatRef.current) {
      const gateAlert = st.reclaimState === 'pressure-gate' || st.ratio >= 0.88;
      ring90MatRef.current.emissiveIntensity = gateAlert ? 2.0 + Math.sin(t * 8.0) * 0.85 : 0.4;
    }
  });

  const y72 = GAUGE_FILL_BOTTOM + GAUGE_FILL_MAX * 0.72;
  const y75 = GAUGE_FILL_BOTTOM + GAUGE_FILL_MAX * 0.75;
  const y90 = GAUGE_FILL_BOTTOM + GAUGE_FILL_MAX * 0.9;

  const badgeColor =
    reclaimState === 'pressure-gate'
      ? tokens.status.critical
      : reclaimState === 'reclaiming'
        ? tokens.status.reclaiming
        : tokens.status.healthy;

  const stateTag =
    reclaimState === 'pressure-gate'
      ? '429 GATE'
      : reclaimState === 'reclaiming'
        ? `L1 RECLAIM · ${statsPollingSec}s`
        : `IDLE · ${statsPollingSec}s`;

  return (
    <group position={L2_WATERMARK_GAUGE_LOCAL}>
      {/* Horizontal coupling manifold anchoring prominent front-center gauge to podcgroup-reclaimer */}
      <mesh position={[-0.48, 0.92, -0.32]}>
        <boxGeometry args={[0.52, 0.16, 0.22]} />
        <meshStandardMaterial
          color={tokens.categories.memory.surface}
          emissive={tokens.categories.memory.emissive}
          emissiveIntensity={0.25}
          roughness={0.35}
          metalness={0.3}
        />
        <Edges color={tokens.categories.memory.edge} />
      </mesh>

      {/* Bottom & top precision endcaps */}
      <mesh position={[0, -GAUGE_HEIGHT / 2 + 0.05, 0]}>
        <cylinderGeometry args={[GAUGE_RADIUS + 0.035, GAUGE_RADIUS + 0.045, 0.1, 24]} />
        <meshStandardMaterial
          color={tokens.scene.deckFill}
          roughness={0.4}
          metalness={theme === 'dark' ? 0.5 : 0.18}
        />
        <Edges color={isHighlighted ? tokens.categories.memory.primary : tokens.categories.memory.edge} />
      </mesh>
      <mesh position={[0, GAUGE_HEIGHT / 2 - 0.05, 0]}>
        <cylinderGeometry args={[GAUGE_RADIUS + 0.04, GAUGE_RADIUS + 0.035, 0.1, 24]} />
        <meshStandardMaterial
          color={tokens.scene.deckFill}
          roughness={0.4}
          metalness={theme === 'dark' ? 0.5 : 0.18}
        />
        <Edges color={isHighlighted ? tokens.categories.memory.primary : tokens.categories.memory.edge} />
      </mesh>

      {/* Outer translucent glass measurement column (interactive) */}
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          selectEntity('podcgroup-reclaimer');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          hoverEntity('podcgroup-reclaimer');
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          if (useAppStore.getState().hoveredEntityId === 'podcgroup-reclaimer') {
            hoverEntity(null);
          }
          document.body.style.cursor = 'auto';
        }}
      >
        <cylinderGeometry args={[GAUGE_RADIUS + 0.02, GAUGE_RADIUS + 0.02, GAUGE_HEIGHT - 0.16, 24, 1, true]} />
        <meshPhysicalMaterial
          color={tokens.scene.chassisFill}
          roughness={0.14}
          metalness={0.1}
          transparent
          opacity={theme === 'dark' ? 0.22 : 0.3}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Animated live memory watermark fluid column */}
      <mesh ref={fillMeshRef} position={[0, GAUGE_FILL_BOTTOM + GAUGE_FILL_MAX * 0.25, 0]}>
        <cylinderGeometry args={[GAUGE_RADIUS - 0.025, GAUGE_RADIUS - 0.025, GAUGE_FILL_MAX, 24]} />
        <meshPhysicalMaterial
          ref={fillMatRef}
          color={tokens.status.healthy}
          emissive={tokens.status.healthy}
          emissiveIntensity={0.65}
          roughness={0.22}
          metalness={0.15}
          transparent
          opacity={theme === 'dark' ? 0.88 : 0.92}
        />
      </mesh>

      {/* Luminous meniscus ring riding the live watermark level */}
      <mesh ref={capMeshRef} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[GAUGE_RADIUS - 0.022, 0.016, 10, 28]} />
        <meshStandardMaterial
          ref={capMatRef}
          color={tokens.status.healthy}
          emissive={tokens.status.healthy}
          emissiveIntensity={1.4}
          roughness={0.15}
        />
      </mesh>

      {/* Horizontal Watermark Marker Ring: 72% (LOW) */}
      <group position={[0, y72, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[GAUGE_RING_RADIUS, 0.013, 10, 32]} />
          <meshStandardMaterial
            color={tokens.status.healthy}
            emissive={tokens.status.healthy}
            emissiveIntensity={theme === 'dark' ? 0.85 : 0.45}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[0, 0, GAUGE_RING_RADIUS + 0.026]}>
          <boxGeometry args={[0.04, 0.022, 0.055]} />
          <meshStandardMaterial
            color={tokens.status.healthy}
            emissive={tokens.status.healthy}
            emissiveIntensity={theme === 'dark' ? 1.1 : 0.55}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Horizontal Watermark Marker Ring: 75% (HIGH / L1 Reclaim Trigger) */}
      <group position={[0, y75, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[GAUGE_RING_RADIUS + 0.008, 0.015, 10, 32]} />
          <meshStandardMaterial
            ref={ring75MatRef}
            color={tokens.status.reclaiming}
            emissive={tokens.status.reclaiming}
            emissiveIntensity={0.95}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[0, 0, GAUGE_RING_RADIUS + 0.032]}>
          <boxGeometry args={[0.045, 0.026, 0.06]} />
          <meshStandardMaterial
            color={tokens.status.reclaiming}
            emissive={tokens.status.reclaiming}
            emissiveIntensity={reclaimState !== 'idle' ? 1.7 : 0.65}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Horizontal Watermark Marker Ring: 90% (Admission 429 Gate) */}
      <group position={[0, y90, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[GAUGE_RING_RADIUS + 0.012, 0.017, 10, 32]} />
          <meshStandardMaterial
            ref={ring90MatRef}
            color={tokens.status.critical}
            emissive={tokens.status.critical}
            emissiveIntensity={0.95}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[0, 0, GAUGE_RING_RADIUS + 0.036]}>
          <boxGeometry args={[0.05, 0.03, 0.065]} />
          <meshStandardMaterial
            color={tokens.status.critical}
            emissive={tokens.status.critical}
            emissiveIntensity={reclaimState === 'pressure-gate' ? 2.0 : 0.65}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Crisp live watermark telemetry badge (L2 only) */}
      {showL2Labels && showLabels && (
        <SpatialTag position={[0, GAUGE_HEIGHT / 2 + 0.28, 0]}>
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
                }}
              />
              <span style={{ color: badgeColor }}>{Math.round(effectiveWatermarkPct)}%</span>
              <span>{stateTag}</span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              72% LOW · 75% L1 · 90% 429
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 3. Fastlet Proxy Optical Ingress Transceiver Louvers
 * ========================================================================== */
interface ProxyTransceiverProps {
  active: boolean;
}

const ProxyTransceiver: React.FC<ProxyTransceiverProps> = ({ active }) => {
  const theme = useAppStore((s) => s.theme);
  const tokens = THEME_TOKENS[theme];
  const matRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const activeRef = useRef(active);
  activeRef.current = active;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const isAct = activeRef.current;
    for (let i = 0; i < matRefs.current.length; i++) {
      const m = matRefs.current[i];
      if (!m) continue;
      m.emissiveIntensity = isAct ? 1.5 + Math.sin(t * 6.5 - i * 0.9) * 0.7 : 0.45;
    }
  });

  return (
    <group position={[0, -0.05, 1.02]}>
      {[-0.52, 0, 0.52].map((x, idx) => (
        <mesh key={idx} position={[x, 0, 0]}>
          <boxGeometry args={[0.36, 0.14, 0.04]} />
          <meshStandardMaterial
            ref={(el) => {
              matRefs.current[idx] = el;
            }}
            color={tokens.categories.dataplane.primary}
            emissive={tokens.categories.dataplane.primary}
            emissiveIntensity={0.6}
            roughness={0.2}
          />
        </mesh>
      ))}
    </group>
  );
};

/* ============================================================================
 * 4. Shared Egress Firewall / Credential Vault Status Shield Strip
 *    - 'deny' -> red (critical)
 *    - 'vault-inject' -> amber/violet glowing shield
 *    - 'allow' -> emerald (healthy)
 * ========================================================================== */
interface SharedEgressShieldProps {
  egressVerdict: 'allow' | 'deny' | 'vault-inject' | 'none';
}

const SharedEgressShield: React.FC<SharedEgressShieldProps> = ({ egressVerdict }) => {
  const theme = useAppStore((s) => s.theme);
  const tokens = THEME_TOKENS[theme];
  const stripMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const plateMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const plateMeshRef = useRef<THREE.Mesh>(null);

  const stateRef = useRef({ egressVerdict, theme });
  stateRef.current = { egressVerdict, theme };

  const scratch = useMemo(
    () => ({
      cTarget: new THREE.Color(),
      cAux: new THREE.Color(),
      cCurrent: new THREE.Color(),
      initialized: false,
    }),
    [],
  );

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const t = clock.getElapsedTime();
    const { egressVerdict: verdict, theme: th } = stateRef.current;
    const tk = THEME_TOKENS[th];

    let emissiveTarget = th === 'dark' ? 0.45 : 0.22;

    if (verdict === 'deny') {
      scratch.cTarget.set(tk.status.critical);
      emissiveTarget = (th === 'dark' ? 1.85 : 0.95) + Math.sin(t * 9.0) * 0.6;
    } else if (verdict === 'vault-inject') {
      // Smoothly shimmer between amber (storage.primary) and violet (memory.primary)
      const shimmer = 0.5 + 0.5 * Math.sin(t * 3.8);
      scratch.cTarget.set(tk.categories.storage.primary);
      scratch.cAux.set(tk.categories.memory.primary);
      scratch.cTarget.lerp(scratch.cAux, shimmer);
      emissiveTarget = (th === 'dark' ? 1.65 : 0.82) + Math.sin(t * 5.0) * 0.4;
    } else if (verdict === 'allow') {
      scratch.cTarget.set(tk.status.healthy);
      emissiveTarget = (th === 'dark' ? 1.35 : 0.65) + Math.sin(t * 3.2) * 0.25;
    } else {
      scratch.cTarget.set(tk.categories.security.primary);
    }

    if (!scratch.initialized) {
      scratch.cCurrent.copy(scratch.cTarget);
      scratch.initialized = true;
    } else {
      scratch.cCurrent.lerp(scratch.cTarget, Math.min(1, dt * 8));
    }

    for (let i = 0; i < stripMatsRef.current.length; i++) {
      const m = stripMatsRef.current[i];
      if (!m) continue;
      m.color.copy(scratch.cCurrent);
      m.emissive.copy(scratch.cCurrent);
      m.emissiveIntensity = i === 0 ? emissiveTarget : emissiveTarget * 0.85;
    }

    if (plateMatRef.current) {
      plateMatRef.current.color.copy(scratch.cCurrent);
      plateMatRef.current.emissive.copy(scratch.cCurrent);
      plateMatRef.current.emissiveIntensity = emissiveTarget * 0.72;
    }

    if (plateMeshRef.current) {
      const s = verdict !== 'none' ? 1 + Math.sin(t * 4.2) * 0.05 : 1;
      plateMeshRef.current.scale.set(s, 1, s);
    }
  });

  const edgeTint =
    egressVerdict === 'deny'
      ? tokens.status.critical
      : egressVerdict === 'vault-inject'
        ? tokens.categories.memory.primary
        : egressVerdict === 'allow'
          ? tokens.status.healthy
          : tokens.categories.security.edge;

  return (
    <group>
      {/* Wraparound Firewall/Vault Status Shield Collar (+Z front, +X corridor, -X outer) */}
      <mesh position={[0, 0.34, 1.025]}>
        <boxGeometry args={[2.02, 0.14, 0.05]} />
        <meshStandardMaterial
          ref={(el) => {
            stripMatsRef.current[0] = el;
          }}
          color={edgeTint}
          emissive={edgeTint}
          emissiveIntensity={0.65}
          roughness={0.18}
        />
      </mesh>
      <mesh position={[1.075, 0.34, 0]}>
        <boxGeometry args={[0.05, 0.14, 1.94]} />
        <meshStandardMaterial
          ref={(el) => {
            stripMatsRef.current[1] = el;
          }}
          color={edgeTint}
          emissive={edgeTint}
          emissiveIntensity={0.55}
          roughness={0.2}
        />
      </mesh>
      <mesh position={[-1.075, 0.34, 0]}>
        <boxGeometry args={[0.05, 0.14, 1.94]} />
        <meshStandardMaterial
          ref={(el) => {
            stripMatsRef.current[2] = el;
          }}
          color={edgeTint}
          emissive={edgeTint}
          emissiveIntensity={0.55}
          roughness={0.2}
        />
      </mesh>

      {/* Front Hexagonal Firewall / Vault Shield Emblem */}
      <mesh ref={plateMeshRef} position={[0, -0.1, 1.045]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.34, 0.28, 0.04, 6]} />
        <meshPhysicalMaterial
          ref={plateMatRef}
          color={edgeTint}
          emissive={edgeTint}
          emissiveIntensity={0.55}
          roughness={0.18}
          metalness={0.25}
          transparent
          opacity={egressVerdict !== 'none' ? 0.9 : 0.55}
        />
        <Edges color={edgeTint} />
      </mesh>
    </group>
  );
};

/* ============================================================================
 * 5. Pre-warmed netns / veth / vmtap0 Bus Bar Glowing Port Pins (InstancedMesh)
 * ========================================================================== */
interface PrewarmedNetPinsProps {
  active: boolean;
}

const PrewarmedNetPins: React.FC<PrewarmedNetPinsProps> = ({ active }) => {
  const theme = useAppStore((s) => s.theme);
  const tokens = THEME_TOKENS[theme];
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const stateRef = useRef({ active, theme });
  stateRef.current = { active, theme };

  const pins = useMemo(() => {
    const list: Array<{ pos: [number, number, number]; scale: [number, number, number]; phase: number }> = [];
    // 8 glowing front edge transceiver pins flush with +Z face (size.z = 4.8 -> +2.4)
    for (let i = 0; i < 8; i++) {
      const x = -1.47 + i * 0.42;
      list.push({ pos: [x, 0.0, 2.42], scale: [0.14, 0.14, 0.06], phase: i * 0.55 });
    }
    // 4 x 5 = 20 top socket pins feeding pre-warmed vmtap0 links upward to FCVMs
    for (let ix = 0; ix < 4; ix++) {
      for (let iz = 0; iz < 5; iz++) {
        const x = -1.3 + ix * 0.86;
        const z = -1.72 + iz * 0.86;
        list.push({ pos: [x, 0.245, z], scale: [0.12, 0.05, 0.12], phase: ix * 0.7 + iz * 0.45 });
      }
    }
    return list;
  }, []);

  const scratch = useMemo(
    () => ({
      dummy: new THREE.Object3D(),
      cBase: new THREE.Color(),
      cBright: new THREE.Color(),
      cOut: new THREE.Color(),
    }),
    [],
  );

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    scratch.cBase.set(tokens.categories.network.primary);
    for (let i = 0; i < pins.length; i++) {
      const p = pins[i];
      scratch.dummy.position.set(p.pos[0], p.pos[1], p.pos[2]);
      scratch.dummy.scale.set(p.scale[0], p.scale[1], p.scale[2]);
      scratch.dummy.updateMatrix();
      mesh.setMatrixAt(i, scratch.dummy.matrix);
      mesh.setColorAt(i, scratch.cBase);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [pins, scratch, tokens.categories.network.primary]);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const { active: isAct, theme: th } = stateRef.current;
    const tk = THEME_TOKENS[th];
    const t = clock.getElapsedTime();

    scratch.cBase.set(tk.categories.network.emissive);
    scratch.cBright.set(isAct ? tk.categories.vm.primary : tk.categories.network.edge);

    for (let i = 0; i < pins.length; i++) {
      const wave = 0.5 + 0.5 * Math.sin(t * (isAct ? 5.5 : 2.2) - pins[i].phase);
      scratch.cOut.copy(scratch.cBase).lerp(scratch.cBright, isAct ? 0.35 + wave * 0.65 : 0.25 + wave * 0.4);
      mesh.setColorAt(i, scratch.cOut);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      {/* Twin longitudinal copper/optical bus rails on top of the net-slots plate */}
      <mesh position={[-0.9, 0.235, 0]}>
        <boxGeometry args={[0.07, 0.025, 4.4]} />
        <meshStandardMaterial
          color={tokens.categories.network.primary}
          emissive={tokens.categories.network.emissive}
          emissiveIntensity={0.45}
          roughness={0.3}
        />
      </mesh>
      <mesh position={[0.9, 0.235, 0]}>
        <boxGeometry args={[0.07, 0.025, 4.4]} />
        <meshStandardMaterial
          color={tokens.categories.network.primary}
          emissive={tokens.categories.network.emissive}
          emissiveIntensity={0.45}
          roughness={0.3}
        />
      </mesh>

      {/* Instanced glowing port pins */}
      <instancedMesh ref={meshRef} args={[undefined, undefined, pins.length]} raycast={() => null}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial />
      </instancedMesh>
    </group>
  );
};

/* ============================================================================
 * 6. High-Craft InstancedMesh Firecracker MicroVM Blade Array + Hero FCVM
 *    Bounding box: center [1.4, 0.25, 0.0], size [4.0, 3.1, 4.8]
 *    - highDensityVMs=false -> 24 blades (4 x 2 x 3)
 *    - highDensityVMs=true  -> 160 blades (8 x 4 x 5)
 *    - Hero Sample FCVM at front-top-left corner (ix=0, iy=ny-1, iz=nz-1)
 * ========================================================================== */
type BladeRole = 'active' | 'idle-reclaim' | 'paused';

interface BladeSlot {
  x: number;
  y: number;
  z: number;
  role: BladeRole;
  phase: number;
}

interface FcvmBladeRackProps {
  reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
  balloonInflateRatio: number;
  scenarioActive: boolean;
  egressActive: boolean;
  showL2Labels: boolean;
}

const FcvmBladeRack: React.FC<FcvmBladeRackProps> = ({
  reclaimState,
  balloonInflateRatio,
  scenarioActive,
  egressActive,
  showL2Labels,
}) => {
  const theme = useAppStore((s) => s.theme);
  const showLabels = useAppStore((s) => s.showLabels);
  const highDensityVMs = useAppStore((s) => s.highDensityVMs);
  const selectedId = useAppStore((s) => s.selectedEntityId);
  const hoveredId = useAppStore((s) => s.hoveredEntityId);
  const selectEntity = useAppStore((s) => s.selectEntity);
  const hoverEntity = useAppStore((s) => s.hoverEntity);

  const tokens = THEME_TOKENS[theme];
  const rackBox = L2_FASTLET_LOCAL_BOXES['fcvm-rack'];
  const [rw, rh, rd] = rackBox.size; // [4.0, 3.1, 4.8]

  const isRackHighlighted = selectedId === 'fcvm-rack' || hoveredId === 'fcvm-rack' || scenarioActive;
  const isHeroHighlighted = selectedId === 'firecracker-vmm' || hoveredId === 'firecracker-vmm';

  // Build deterministic 3D blade grid (excluding the 1 Hero Sample FCVM slot)
  const layout = useMemo(() => {
    const nx = highDensityVMs ? 8 : 4;
    const ny = highDensityVMs ? 4 : 2;
    const nz = highDensityVMs ? 5 : 3;

    const spanX = highDensityVMs ? 3.55 : 3.4;
    const spanY = highDensityVMs ? 2.62 : 2.38;
    const spanZ = highDensityVMs ? 4.25 : 4.0;

    const pitchX = spanX / nx;
    const pitchY = spanY / ny;
    const pitchZ = spanZ / nz;

    const bladeSize: [number, number, number] = highDensityVMs ? [0.31, 0.47, 0.65] : [0.64, 0.92, 1.04];
    const heroSize: [number, number, number] = highDensityVMs ? [0.39, 0.56, 0.75] : [0.71, 1.02, 1.12];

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

    // Horizontal rack shelf divider heights
    const shelfYs: number[] = [];
    for (let iy = 1; iy < ny; iy++) {
      shelfYs.push(-spanY / 2 + iy * pitchY);
    }

    return { nx, ny, nz, bladeSize, heroSize, heroPos, slots, shelfYs };
  }, [highDensityVMs]);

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
      cActive: new THREE.Color(),
      cNetwork: new THREE.Color(),
      cIdleCalm: new THREE.Color(),
      cReclaim: new THREE.Color(),
      cCritical: new THREE.Color(),
      cPaused: new THREE.Color(),
      cSurface: new THREE.Color(),
      cBody: new THREE.Color(),
      cLed: new THREE.Color(),
    }),
    [],
  );

  // Initialize instance transforms & colors immediately on mount or density/theme switch
  useLayoutEffect(() => {
    const bodyMesh = bodyMeshRef.current;
    const ledMesh = ledMeshRef.current;
    if (!bodyMesh || !ledMesh) return;

    const tk = THEME_TOKENS[theme];
    const [, bh, bd] = layout.bladeSize;
    const ledZOffset = bd / 2 + 0.015;
    const ledYOffset = bh * 0.28;

    scratch.cActive.set(tk.status.healthy);
    scratch.cNetwork.set(tk.categories.network.primary);
    scratch.cIdleCalm.copy(scratch.cActive).lerp(scratch.cNetwork, 0.35);
    scratch.cPaused.set(tk.status.paused);
    scratch.cSurface.set(tk.categories.vm.surface);

    for (let i = 0; i < layout.slots.length; i++) {
      const s = layout.slots[i];
      const zShift = s.role === 'paused' ? -0.03 : 0;

      scratch.dummy.position.set(s.x, s.y, s.z + zShift);
      scratch.dummy.scale.set(1, 1, 1);
      scratch.dummy.updateMatrix();
      bodyMesh.setMatrixAt(i, scratch.dummy.matrix);

      scratch.ledDummy.position.set(s.x, s.y + ledYOffset, s.z + zShift + ledZOffset);
      scratch.ledDummy.scale.set(1, 1, 1);
      scratch.ledDummy.updateMatrix();
      ledMesh.setMatrixAt(i, scratch.ledDummy.matrix);

      const baseLed = s.role === 'active' ? scratch.cActive : s.role === 'paused' ? scratch.cPaused : scratch.cIdleCalm;
      scratch.cBody.copy(scratch.cSurface).lerp(baseLed, theme === 'dark' ? 0.52 : 0.45);
      bodyMesh.setColorAt(i, scratch.cBody);
      ledMesh.setColorAt(i, baseLed);
    }

    bodyMesh.instanceMatrix.needsUpdate = true;
    ledMesh.instanceMatrix.needsUpdate = true;
    if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
    if (ledMesh.instanceColor) ledMesh.instanceColor.needsUpdate = true;
  }, [layout, scratch, theme]);

  // 60fps per-instance live color & Balloon reclaim pulse animation (zero React setState!)
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const t = clock.getElapsedTime();
    const st = animRef.current;
    const tk = THEME_TOKENS[st.theme];

    const bodyMesh = bodyMeshRef.current;
    const ledMesh = ledMeshRef.current;

    const targetReclaim = st.reclaimState === 'reclaiming' || st.reclaimState === 'pressure-gate' ? 1 : 0;
    const targetPressure = st.reclaimState === 'pressure-gate' ? 1 : 0;
    st.reclaimBlend += (targetReclaim - st.reclaimBlend) * Math.min(1, dt * 5.5);
    st.pressureBlend += (targetPressure - st.pressureBlend) * Math.min(1, dt * 5.5);

    if (bodyMesh && ledMesh) {
      const [, bh, bd] = layout.bladeSize;
      const ledZOffset = bd / 2 + 0.015;
      const ledYOffset = bh * 0.28;

      scratch.cActive.set(tk.status.healthy);
      scratch.cNetwork.set(tk.categories.network.primary);
      scratch.cIdleCalm.copy(scratch.cActive).lerp(scratch.cNetwork, 0.35);
      scratch.cReclaim.set(tk.status.reclaiming);
      scratch.cCritical.set(tk.status.critical);
      scratch.cPaused.set(tk.status.paused);
      scratch.cSurface.set(tk.categories.vm.surface);

      const isReclaimAnim = st.reclaimBlend > 0.005;
      const needsResetMatrix = !isReclaimAnim && st.wasReclaimAnimating;
      const bodyTintWeight = st.theme === 'dark' ? 0.56 : 0.46;

      for (let i = 0; i < layout.slots.length; i++) {
        const s = layout.slots[i];

        if (s.role === 'active') {
          const pulse = 0.5 + 0.5 * Math.sin(t * (st.scenarioActive || st.egressActive ? 4.8 : 2.1) + s.phase);
          scratch.cLed.copy(scratch.cActive);
          scratch.cBody.copy(scratch.cSurface).lerp(scratch.cActive, bodyTintWeight + pulse * 0.18);
        } else if (s.role === 'idle-reclaim') {
          const pulse = 0.5 + 0.5 * Math.sin(t * 5.2 + s.phase);
          scratch.cLed.copy(scratch.cIdleCalm).lerp(scratch.cReclaim, st.reclaimBlend);
          if (st.pressureBlend > 0.01) {
            scratch.cLed.lerp(scratch.cCritical, st.pressureBlend * (0.35 + pulse * 0.55));
          }
          const reclaimBoost = st.reclaimBlend * (0.18 + pulse * 0.34);
          scratch.cBody.copy(scratch.cSurface).lerp(scratch.cLed, Math.min(0.95, bodyTintWeight + reclaimBoost));

          if (isReclaimAnim) {
            // Subtle VirtIO Balloon compression breathe on idle blades being reclaimed
            const squeeze = 1 - st.reclaimBlend * st.balloonInflateRatio * (0.07 + pulse * 0.08);
            scratch.dummy.position.set(s.x, s.y, s.z);
            scratch.dummy.scale.set(squeeze, 0.94 + squeeze * 0.06, squeeze);
            scratch.dummy.updateMatrix();
            bodyMesh.setMatrixAt(i, scratch.dummy.matrix);

            scratch.ledDummy.position.set(s.x, s.y + ledYOffset * (0.94 + squeeze * 0.06), s.z + ledZOffset * squeeze);
            scratch.ledDummy.scale.set(squeeze, 1, 1);
            scratch.ledDummy.updateMatrix();
            ledMesh.setMatrixAt(i, scratch.ledDummy.matrix);
          } else if (needsResetMatrix) {
            scratch.dummy.position.set(s.x, s.y, s.z);
            scratch.dummy.scale.set(1, 1, 1);
            scratch.dummy.updateMatrix();
            bodyMesh.setMatrixAt(i, scratch.dummy.matrix);

            scratch.ledDummy.position.set(s.x, s.y + ledYOffset, s.z + ledZOffset);
            scratch.ledDummy.scale.set(1, 1, 1);
            scratch.ledDummy.updateMatrix();
            ledMesh.setMatrixAt(i, scratch.ledDummy.matrix);
          }
        } else {
          // Paused VM: cool slate
          scratch.cLed.copy(scratch.cPaused);
          scratch.cBody.copy(scratch.cSurface).lerp(scratch.cPaused, st.theme === 'dark' ? 0.65 : 0.55);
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

    // Animate Hero Sample FCVM micro-hover & luminous beacon
    if (heroGroupRef.current) {
      const lift = (st.isHeroHighlighted ? 0.07 : 0) + Math.sin(t * 2.8) * 0.022;
      heroGroupRef.current.position.y = layout.heroPos[1] + lift;
    }
    if (heroMatRef.current) {
      const base = st.isHeroHighlighted ? 0.45 : 0.24;
      const pulse = Math.sin(t * 3.8) * 0.12;
      heroMatRef.current.emissiveIntensity = st.theme === 'dark' ? (base + pulse) * 1.45 : (base + pulse) * 0.58;
    }
    if (heroLedMatRef.current) {
      heroLedMatRef.current.emissiveIntensity = (st.theme === 'dark' ? 2.1 : 1.0) + Math.sin(t * 4.8) * 0.55;
    }
  });

  const [hw, hh, hd] = layout.heroSize;

  return (
    <group position={rackBox.pos}>
      {/* Open Blade Rack Structural Frame (top/bottom trays + 4 corner rails + shelf dividers) */}
      <mesh
        position={[0, -rh / 2 + 0.03, 0]}
        onClick={(e) => {
          e.stopPropagation();
          selectEntity('fcvm-rack');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          hoverEntity('fcvm-rack');
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          if (useAppStore.getState().hoveredEntityId === 'fcvm-rack') hoverEntity(null);
          document.body.style.cursor = 'auto';
        }}
      >
        <boxGeometry args={[rw - 0.04, 0.06, rd - 0.04]} />
        <meshStandardMaterial
          color={tokens.scene.deckFill}
          roughness={0.5}
          metalness={theme === 'dark' ? 0.4 : 0.12}
        />
        <Edges color={isRackHighlighted ? tokens.categories.vm.primary : tokens.categories.vm.edge} />
      </mesh>

      <mesh position={[0, rh / 2 - 0.03, 0]} raycast={() => null}>
        <boxGeometry args={[rw - 0.04, 0.06, rd - 0.04]} />
        <meshStandardMaterial
          color={tokens.scene.deckFill}
          transparent
          opacity={theme === 'dark' ? 0.55 : 0.65}
          roughness={0.45}
        />
        <Edges color={isRackHighlighted ? tokens.categories.vm.primary : tokens.categories.vm.edge} />
      </mesh>

      {/* Outer wire bounding frame (non-raycastable) */}
      <mesh raycast={() => null}>
        <boxGeometry args={[rw, rh, rd]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        <Edges
          scale={1.001}
          threshold={15}
          color={isRackHighlighted ? tokens.categories.vm.primary : tokens.categories.vm.edge}
        />
      </mesh>

      {/* Subtle horizontal rack shelf rails */}
      {layout.shelfYs.map((sy, idx) => (
        <mesh key={idx} position={[0, sy, 0]} raycast={() => null}>
          <boxGeometry args={[rw - 0.18, 0.02, rd - 0.18]} />
          <meshStandardMaterial
            color={tokens.scene.wireBase}
            transparent
            opacity={theme === 'dark' ? 0.22 : 0.28}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* InstancedMesh #1: Firecracker MicroVM Blade Bodies (23 or 159 instances) */}
      <instancedMesh
        key={highDensityVMs ? 'fcvm-body-dense' : 'fcvm-body-std'}
        ref={bodyMeshRef}
        args={[undefined, undefined, layout.slots.length]}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          selectEntity('fcvm-rack');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          hoverEntity('fcvm-rack');
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          if (useAppStore.getState().hoveredEntityId === 'fcvm-rack') hoverEntity(null);
          document.body.style.cursor = 'auto';
        }}
      >
        <boxGeometry args={layout.bladeSize} />
        <meshStandardMaterial
          emissive={reclaimState !== 'idle' ? tokens.status.reclaiming : tokens.categories.vm.emissive}
          emissiveIntensity={theme === 'dark' ? 0.2 : 0.06}
          roughness={theme === 'dark' ? 0.34 : 0.42}
          metalness={theme === 'dark' ? 0.26 : 0.1}
        />
      </instancedMesh>

      {/* InstancedMesh #2: Per-blade luminous front status LED strips */}
      <instancedMesh
        key={highDensityVMs ? 'fcvm-led-dense' : 'fcvm-led-std'}
        ref={ledMeshRef}
        args={[undefined, undefined, layout.slots.length]}
        raycast={() => null}
      >
        <boxGeometry
          args={[
            layout.bladeSize[0] * 0.68,
            Math.max(0.038, layout.bladeSize[1] * 0.1),
            0.026,
          ]}
        />
        <meshBasicMaterial />
      </instancedMesh>

      {/* ==================== HERO SAMPLE FCVM (Front-Top-Left) ==================== */}
      <group ref={heroGroupRef} position={layout.heroPos}>
        <mesh
          castShadow
          onClick={(e) => {
            e.stopPropagation();
            selectEntity('firecracker-vmm');
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            hoverEntity('firecracker-vmm');
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            if (useAppStore.getState().hoveredEntityId === 'firecracker-vmm') hoverEntity(null);
            document.body.style.cursor = 'auto';
          }}
        >
          <boxGeometry args={[hw, hh, hd]} />
          <meshPhysicalMaterial
            ref={heroMatRef}
            color={tokens.categories.vm.primary}
            emissive={tokens.categories.vm.emissive}
            emissiveIntensity={0.35}
            roughness={0.22}
            metalness={theme === 'dark' ? 0.35 : 0.14}
            transparent
            opacity={0.96}
          />
          <Edges scale={1.015} threshold={15} color={tokens.categories.control.primary} />
        </mesh>

        {/* Hero front glowing beacon bar */}
        <mesh position={[0, hh * 0.28, hd / 2 + 0.022]} raycast={() => null}>
          <boxGeometry args={[hw * 0.78, Math.max(0.06, hh * 0.14), 0.03]} />
          <meshStandardMaterial
            ref={heroLedMatRef}
            color={tokens.categories.control.primary}
            emissive={tokens.categories.control.primary}
            emissiveIntensity={1.6}
            roughness={0.12}
          />
        </mesh>

        {/* Hero outer selection halo ring */}
        <mesh raycast={() => null}>
          <boxGeometry args={[hw + 0.08, hh + 0.08, hd + 0.08]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          <Edges color={isHeroHighlighted ? tokens.categories.control.primary : tokens.categories.vm.edge} />
        </mesh>

        {/* Crisp Hero Sample FCVM floating badge (L2 only) */}
        {showL2Labels && showLabels && (
          <SpatialTag position={[0, hh / 2 + 0.36, 0.1]}>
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

      {/* Rack Header Floating Label (L2 only, offset toward back-right to avoid Hero badge) */}
      {showL2Labels && showLabels && (
        <SpatialTag position={[1.05, rh / 2 + 0.34, -1.55]}>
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

/* ============================================================================
 * Main L2 Fastlet Pod Interior Scene
 * Mounted inside L1NodeScene at FASTLET_1_LOCAL ([-2.2, 3.6, -1.4])
 * ========================================================================== */
export const L2FastletScene: React.FC = () => {
  const level = useAppStore((s) => s.level);
  const selectEntity = useAppStore((s) => s.selectEntity);

  const {
    activeEntities,
    activeFlows,
    effectiveWatermarkPct,
    balloonInflateRatio,
    reclaimState,
    statsPollingSec,
    egressVerdict,
  } = useActiveScenarioVisuals();

  const showL2Labels = level === 'L2';
  const conduitDimmed = level === 'L0';

  const egressBadge =
    egressVerdict === 'deny'
      ? 'DENY'
      : egressVerdict === 'vault-inject'
        ? 'VAULT TLS'
        : egressVerdict === 'allow'
          ? 'ALLOW'
          : 'Multi-Tenant';

  return (
    <group position={FASTLET_1_LOCAL}>
      <GlassChassis
        id="fastlet-pod-1"
        position={[0, 0, 0]}
        size={[7.6, 4.2, 5.8]}
        category="fastlet"
        title="Fastlet Pod #1 · 高密度 MicroVM 宿主舱"
        subtitle={
          level === 'L2'
            ? '原子准入 · podcgroup 3D 水位柱 · Shared Egress · FCVM 阵列'
            : '点击顶部 L2 切换内部解剖'
        }
        mode={level === 'L2' ? 'cutaway' : 'solid'}
        showLabel={level === 'L1' || level === 'L2'}
        onSelect={() => selectEntity('fastlet-core')}
      >
        {/* ===================== LEFT GOVERNANCE & PROXY BAYS ===================== */}
        <ArchBlock
          id="fastlet-core"
          position={L2_FASTLET_LOCAL_BOXES['fastlet-core'].pos}
          size={L2_FASTLET_LOCAL_BOXES['fastlet-core'].size}
          category="fastlet"
          title="Fastlet Core"
          subtitle="原子准入账本 · Pod UID 栅栏"
          badgeText={reclaimState === 'pressure-gate' ? '429 Gate' : 'Ledger'}
          labelVisible={showL2Labels}
          scenarioActive={activeEntities.has('fastlet-core')}
        >
          <CoreLedgerBars
            reclaimState={reclaimState}
            scenarioActive={activeEntities.has('fastlet-core') || activeFlows.has('fastpath-to-fastlet')}
          />
        </ArchBlock>

        <ArchBlock
          id="podcgroup-reclaimer"
          position={L2_FASTLET_LOCAL_BOXES['podcgroup-reclaimer'].pos}
          size={L2_FASTLET_LOCAL_BOXES['podcgroup-reclaimer'].size}
          category="memory"
          title="PodCgroup Reclaimer"
          subtitle="L1 软内存回收 · Balloon 调控"
          badgeText={`${Math.round(effectiveWatermarkPct)}%`}
          labelVisible={showL2Labels}
          scenarioActive={activeEntities.has('podcgroup-reclaimer') || reclaimState !== 'idle'}
        />

        {/* Animated 3D Vertical Memory Watermark Cylinder Gauge (72% / 75% / 90%) */}
        <WatermarkGauge
          effectiveWatermarkPct={effectiveWatermarkPct}
          reclaimState={reclaimState}
          statsPollingSec={statsPollingSec}
          showL2Labels={showL2Labels}
        />

        <ArchBlock
          id="fastlet-proxy"
          position={L2_FASTLET_LOCAL_BOXES['fastlet-proxy'].pos}
          size={L2_FASTLET_LOCAL_BOXES['fastlet-proxy'].size}
          category="dataplane"
          title="Fastlet Proxy"
          subtitle="f1. 签名路由入口 · 私有转发"
          badgeText="f1."
          labelVisible={showL2Labels}
          scenarioActive={activeEntities.has('fastlet-proxy')}
        >
          <ProxyTransceiver active={activeFlows.has('ingress-to-fastlet') || activeEntities.has('fastlet-proxy')} />
        </ArchBlock>

        <ArchBlock
          id="shared-egress"
          position={L2_FASTLET_LOCAL_BOXES['shared-egress'].pos}
          size={L2_FASTLET_LOCAL_BOXES['shared-egress'].size}
          category="security"
          title="Shared Egress"
          subtitle="DNS · nftables · Credential Vault"
          badgeText={egressBadge}
          labelVisible={showL2Labels}
          scenarioActive={activeEntities.has('shared-egress') || egressVerdict !== 'none'}
        >
          <SharedEgressShield egressVerdict={egressVerdict} />
        </ArchBlock>

        {/* ===================== RIGHT NET SLOTS & FCVM BLADE ARRAY ===================== */}
        <ArchBlock
          id="prewarmed-net-slots"
          position={L2_FASTLET_LOCAL_BOXES['prewarmed-net-slots'].pos}
          size={L2_FASTLET_LOCAL_BOXES['prewarmed-net-slots'].size}
          category="network"
          title="Pre-warmed Net Slots"
          subtitle="netns / veth / vmtap0 预热母排"
          compactLabel
          labelVisible={showL2Labels}
          scenarioActive={activeEntities.has('prewarmed-net-slots')}
        >
          <PrewarmedNetPins
            active={
              activeFlows.has('fastpath-to-fastlet') ||
              activeFlows.has('rack-to-egress') ||
              activeEntities.has('prewarmed-net-slots')
            }
          />
        </ArchBlock>

        <FcvmBladeRack
          reclaimState={reclaimState}
          balloonInflateRatio={balloonInflateRatio}
          scenarioActive={activeEntities.has('fcvm-rack')}
          egressActive={activeFlows.has('rack-to-egress')}
          showL2Labels={showL2Labels}
        />

        {/* ===================== INTRA-FASTLET DATA CONDUITS ===================== */}
        <DataConduit
          from={CONDUIT_RECLAIMER_FROM}
          to={CONDUIT_RECLAIMER_TO}
          category="memory"
          arcHeight={0.48}
          bidirectional
          radius={0.03}
          pulseCount={3}
          active={activeFlows.has('reclaimer-to-rack') || reclaimState !== 'idle'}
          dimmed={conduitDimmed}
        />

        <DataConduit
          from={CONDUIT_RACK_EGRESS_FROM}
          to={CONDUIT_RACK_EGRESS_TO}
          category="security"
          arcHeight={0.32}
          radius={0.03}
          pulseCount={3}
          active={activeFlows.has('rack-to-egress')}
          dimmed={conduitDimmed}
        />

        <DataConduit
          from={CONDUIT_PROXY_RACK_FROM}
          to={CONDUIT_PROXY_RACK_TO}
          category="dataplane"
          arcHeight={0.35}
          bidirectional
          radius={0.03}
          pulseCount={3}
          active={activeFlows.has('ingress-to-fastlet')}
          dimmed={conduitDimmed}
        />

        <DataConduit
          from={CONDUIT_CORE_NET_FROM}
          to={CONDUIT_CORE_NET_TO}
          category="fastlet"
          arcHeight={0.35}
          radius={0.03}
          pulseCount={3}
          active={activeFlows.has('fastpath-to-fastlet')}
          dimmed={conduitDimmed}
        />
      </GlassChassis>
    </group>
  );
};
