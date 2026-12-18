import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import { SpatialTag } from '../primitives/SpatialTag';
import type { EntityCategory } from '../schema/types';
import { L3_DECK_Y } from '../schema/spatial';
import { THEME_TOKENS, type ThemeTokens } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import { ArchBlock } from '../primitives/ArchBlock';
import { DataConduit } from '../primitives/DataConduit';

type Vec3 = [number, number, number];

/* ============================================================================
 * Frozen L3 Spatial Coordinates & Conduit Anchors
 * Kept as module constants so DataConduit useMemo never churns TubeGeometry.
 * ========================================================================== */

const DECK_SPECS = {
  deck4: { y: L3_DECK_Y.guestUserspace, size: [9.4, 0.14, 6.2] as Vec3 },
  deck3: { y: L3_DECK_Y.guestKernel, size: [9.4, 0.14, 6.2] as Vec3 },
  deck2: { y: L3_DECK_Y.vmmJailer, size: [10.0, 0.14, 6.6] as Vec3 },
  deck1: { y: L3_DECK_Y.storageNetwork, size: [11.6, 0.18, 7.2] as Vec3 },
};

const POS = {
  guestExecd: [-2.7, 4.95, 0] as Vec3,
  guestExecdSize: [3.4, 1.25, 4.4] as Vec3,
  ramArena: [1.8, 4.95, 0] as Vec3,
  ramArenaSize: [4.8, 1.25, 4.4] as Vec3,

  guestKernel: [0, 2.58, 0] as Vec3,
  guestKernelSize: [8.6, 0.95, 4.8] as Vec3,

  jailerCage: [-1.5, 0.48, 0] as Vec3,
  jailerCageSize: [5.8, 1.65, 5.2] as Vec3,
  firecrackerVmm: [-1.7, 0.42, 0] as Vec3,
  firecrackerVmmSize: [4.6, 1.25, 4.0] as Vec3,
  balloonAnchor: [3.0, 0.55, 0] as Vec3,

  overlaybdStack: [-2.9, -2.24, -0.55] as Vec3,
  ublkBridge: [-2.9, -2.5, 2.3] as Vec3,
  ublkBridgeSize: [2.5, 0.72, 1.45] as Vec3,
  dartCluster: [0.55, -2.5, -1.35] as Vec3,
  xfsReflink: [3.1, -2.5, -1.35] as Vec3,
  privateNetSlot: [2.6, -2.5, 1.85] as Vec3,
};

const CONDUIT_ANCHORS = {
  // Deck 1 Path A (OCI / OverlayBD — independent of DART): /dev/ublkb* <-> OverlayBD
  ublkToObdFrom: [-2.9, -2.14, 1.56] as Vec3,
  ublkToObdTo: [-2.9, -2.06, 1.12] as Vec3,

  // Deck 1 Path B (Native S3 — independent of OverlayBD): DART P2P 4MiB -> XFS Reflink Cache
  dartToXfsFrom: [1.18, -2.42, -1.35] as Vec3,
  dartToXfsTo: [1.85, -2.42, -1.35] as Vec3,

  // Deck 1 -> Deck 2 vertical / perimeter-routed optical buses (V-07 fix: zero diagonal deck piercing)
  obdToVmmFrom: [-2.9, -1.56, -0.45] as Vec3,
  obdToVmmTo: [-2.9, -0.22, -0.45] as Vec3,

  xfsToVmmFrom: [2.75, -1.78, -1.35] as Vec3,
  xfsToVmmWaypoints: [
    [2.75, -0.92, -1.35] as Vec3,
    [-0.55, -0.92, -1.35] as Vec3,
  ],
  xfsToVmmTo: [-0.55, -0.22, -1.1] as Vec3,

  netToJailerFrom: [1.25, -2.35, 1.85] as Vec3,
  netToJailerWaypoints: [
    [0.35, -2.35, 1.85] as Vec3,
    [0.35, -0.92, 1.85] as Vec3,
  ],
  netToJailerTo: [0.35, -0.22, 1.55] as Vec3,

  // Deck 2 horizontal API socket: Firecracker VMM -> VirtIO Balloon
  vmmToBalloonFrom: [0.62, 0.44, 0] as Vec3,
  vmmToBalloonTo: [1.72, 0.44, 0] as Vec3,

  // Deck 2 -> Deck 3 vertical optical buses
  vmmToKernelBlkFrom: [-2.6, 1.06, -0.15] as Vec3,
  vmmToKernelBlkTo: [-2.85, 2.1, -0.15] as Vec3,

  vmmToKernelVsockFrom: [-1.15, 1.06, 0.05] as Vec3,
  vmmToKernelVsockTo: [-1.0, 2.1, 0.05] as Vec3,

  vmmToKernelNetFrom: [0.25, 1.06, 0.55] as Vec3,
  vmmToKernelNetTo: [0.95, 2.1, 0.35] as Vec3,

  balloonToKernelFrom: [3.0, 1.82, 0] as Vec3,
  balloonToKernelTo: [2.95, 2.1, 0] as Vec3,

  // Deck 3 -> Deck 4 vertical optical buses
  kernelToExecdFrom: [-2.7, 3.07, 0] as Vec3,
  kernelToExecdTo: [-2.7, 4.32, 0] as Vec3,

  kernelToRamFrom: [2.35, 3.07, 0] as Vec3,
  kernelToRamTo: [2.35, 4.32, 0] as Vec3,
};

const GUIDE_CORNERS: Array<[number, number]> = [
  [-4.55, -2.95],
  [4.55, -2.95],
  [-4.55, 2.95],
  [4.55, 2.95],
];

/* ============================================================================
 * Helper: Pointer interaction callbacks for custom clickable 3D assemblies
 * ========================================================================== */

function useEntityInteraction(entityId: string) {
  const selectEntity = useAppStore((s) => s.selectEntity);
  const hoverEntity = useAppStore((s) => s.hoverEntity);

  return useMemo(
    () => ({
      onClick: (e: { stopPropagation: () => void; delta?: number }) => {
        e.stopPropagation();
        if (useAppStore.getState().handToolActive || (e.delta !== undefined && e.delta > 5)) return;
        selectEntity(entityId);
      },
      onPointerOver: (e: { stopPropagation: () => void }) => {
        e.stopPropagation();
        hoverEntity(entityId);
        document.body.style.cursor = 'pointer';
      },
      onPointerOut: (e: { stopPropagation: () => void }) => {
        e.stopPropagation();
        if (useAppStore.getState().hoveredEntityId === entityId) {
          hoverEntity(null);
        }
        document.body.style.cursor = 'auto';
      },
    }),
    [entityId, selectEntity, hoverEntity],
  );
}

/* ============================================================================
 * 1. Floating Translucent Architectural Glass Deck
 * ========================================================================== */

interface GlassDeckProps {
  y: number;
  size: Vec3;
  deckCode: string;
  deckTitle: string;
  accentCategory: EntityCategory;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const GlassDeck: React.FC<GlassDeckProps> = ({
  y,
  size,
  deckCode,
  deckTitle,
  accentCategory,
  tokens,
  showLabels,
}) => {
  const [w, h, d] = size;
  const cat = tokens.categories[accentCategory];
  const isDark = tokens.mode === 'dark';

  return (
    <group position={[0, y, 0]}>
      {/* Main frosted translucent glass slab */}
      <mesh receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshPhysicalMaterial
          color={tokens.scene.deckFill}
          roughness={isDark ? 0.24 : 0.3}
          metalness={isDark ? 0.2 : 0.05}
          transparent
          opacity={isDark ? 0.52 : 0.68}
          depthWrite={false}
        />
        <Edges scale={1.001} threshold={15} color={tokens.scene.deckEdge} />
      </mesh>

      {/* Thin recessed inner accent trim strip on front edge */}
      <mesh position={[0, 0, d / 2 - 0.04]}>
        <boxGeometry args={[w * 0.94, h * 0.42, 0.05]} />
        <meshStandardMaterial
          color={cat.primary}
          emissive={cat.emissive}
          emissiveIntensity={isDark ? 0.95 : 0.35}
          roughness={0.25}
        />
      </mesh>

      {/* Precision corner alignment pads */}
      {[
        [-w / 2 + 0.16, -d / 2 + 0.16],
        [w / 2 - 0.16, -d / 2 + 0.16],
        [-w / 2 + 0.16, d / 2 - 0.16],
        [w / 2 - 0.16, d / 2 - 0.16],
      ].map(([cx, cz], idx) => (
        <mesh key={idx} position={[cx, h / 2 + 0.012, cz]}>
          <boxGeometry args={[0.24, 0.02, 0.24]} />
          <meshStandardMaterial
            color={cat.edge}
            emissive={cat.emissive}
            emissiveIntensity={isDark ? 0.55 : 0.18}
            roughness={0.35}
          />
        </mesh>
      ))}

      {/* V-02 fix: Left outer-wing deck ruler badge (never overlaps center modules) */}
      {showLabels && (
        <SpatialTag position={[-w / 2 - 1.15, h / 2 + 0.08, 0]} zIndex={8}>
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${cat.edge}`,
              color: tokens.scene.labelText,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <span
              className="mono"
              style={{
                fontSize: 9,
                fontWeight: 700,
                padding: '1px 4px',
                borderRadius: 3,
                background: cat.badgeBg,
                color: cat.badgeText,
              }}
            >
              {deckCode}
            </span>
            <span style={{ fontSize: 10, fontWeight: 600 }}>{deckTitle}</span>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 2. Deck 4 Right: Dynamic Guest Memory Arena (3 Animated 3D Memory Bars)
 * ========================================================================== */

interface GuestMemoryArenaProps {
  balloonInflateRatio: number;
  reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
  effectiveWatermarkPct: number;
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const GuestMemoryArena: React.FC<GuestMemoryArenaProps> = ({
  balloonInflateRatio,
  reclaimState,
  effectiveWatermarkPct,
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const selectedId = useAppStore((s) => s.selectedEntityId);
  const hoveredId = useAppStore((s) => s.hoveredEntityId);
  const interaction = useEntityInteraction('podcgroup-reclaimer');

  const isSelected = selectedId === 'podcgroup-reclaimer';
  const isHovered = hoveredId === 'podcgroup-reclaimer';
  const isHighlighted = isSelected || isHovered || scenarioActive || reclaimState !== 'idle';
  const isDark = tokens.mode === 'dark';

  const [w, h, d] = POS.ramArenaSize;
  const maxBarH = 0.96;
  const barFloorY = -h / 2 + 0.1;

  // Refs for zero-setState 60fps bar animation
  const ratioTargetRef = useRef(balloonInflateRatio);
  ratioTargetRef.current = balloonInflateRatio;
  const reclaimStateRef = useRef(reclaimState);
  reclaimStateRef.current = reclaimState;
  const smoothRatioRef = useRef(balloonInflateRatio);

  const groupRef = useRef<THREE.Group>(null);
  const anonBarRef = useRef<THREE.Mesh>(null);
  const coldBarRef = useRef<THREE.Mesh>(null);
  const balloonBarRef = useRef<THREE.Mesh>(null);

  const anonMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const coldMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const balloonMatRef = useRef<THREE.MeshPhysicalMaterial>(null);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const alpha = 1 - Math.exp(-6.5 * Math.min(delta, 0.05));
    smoothRatioRef.current += (ratioTargetRef.current - smoothRatioRef.current) * alpha;
    const r = Math.max(0, Math.min(1, smoothRatioRef.current));
    const state = reclaimStateRef.current;

    // Gentle hover lift
    if (groupRef.current) {
      const targetY = POS.ramArena[1] + (isHovered || isSelected ? 0.07 : 0);
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * 0.16;
    }

    // 1. Active Anon Pages (emerald) — protected & stable (~0.74 fill)
    const anonFill = 0.74 + Math.sin(t * 2.1) * 0.015;
    if (anonBarRef.current) {
      const bh = Math.max(0.08, anonFill * maxBarH);
      anonBarRef.current.scale.y = bh;
      anonBarRef.current.position.y = barFloorY + bh / 2;
    }
    if (anonMatRef.current) {
      anonMatRef.current.emissiveIntensity = isDark ? 0.42 : 0.16;
    }

    // 2. Cold Page Cache (amber/gold) — shrinks visibly as balloonInflateRatio rises!
    const coldFill = Math.max(0.11, 0.88 - r * 0.75);
    if (coldBarRef.current) {
      const bh = Math.max(0.08, coldFill * maxBarH);
      coldBarRef.current.scale.y = bh;
      coldBarRef.current.position.y = barFloorY + bh / 2;
    }
    if (coldMatRef.current) {
      const coldPulse = state !== 'idle' ? 0.55 + Math.sin(t * 5.2) * 0.2 : 0.34;
      coldMatRef.current.emissiveIntensity = isDark ? coldPulse : coldPulse * 0.4;
    }

    // 3. Balloon-Reclaimed / Free Pages (violet) — expands smoothly as Balloon evicts cold cache!
    const balloonFill = Math.min(0.95, 0.12 + r * 0.81);
    if (balloonBarRef.current) {
      const bh = Math.max(0.08, balloonFill * maxBarH);
      balloonBarRef.current.scale.y = bh;
      balloonBarRef.current.position.y = barFloorY + bh / 2;
    }
    if (balloonMatRef.current) {
      const balloonPulse =
        state === 'pressure-gate'
          ? 0.95 + Math.sin(t * 6.5) * 0.35
          : state === 'reclaiming'
            ? 0.72 + Math.sin(t * 4.4) * 0.25
            : 0.26;
      balloonMatRef.current.emissiveIntensity = isDark ? balloonPulse : balloonPulse * 0.42;
    }
  });

  // Live percentage split computed cleanly on state change (never inside useFrame)
  const anonPct = 36;
  const reclaimedPct = Math.round(6 + balloonInflateRatio * 48);
  const coldCachePct = Math.max(8, 100 - anonPct - reclaimedPct);

  const statusHeadline =
    reclaimState === 'pressure-gate'
      ? `高压 429 警戒 (${effectiveWatermarkPct}%)`
      : reclaimState === 'reclaiming'
        ? '冷页被 Balloon 挤出'
        : '冷页缓存平稳 · 匿名页受保护';

  const barCols = [
    {
      key: 'anon',
      x: -1.48,
      label: 'Active Anon',
      color: tokens.categories.vm.primary,
      emissive: tokens.categories.vm.emissive,
      edge: tokens.categories.vm.edge,
      surface: tokens.categories.vm.surface,
      meshRef: anonBarRef,
      matRef: anonMatRef,
    },
    {
      key: 'cold',
      x: 0,
      label: 'Cold Cache',
      color: tokens.categories.storage.primary,
      emissive: tokens.categories.storage.emissive,
      edge: tokens.categories.storage.edge,
      surface: tokens.categories.storage.surface,
      meshRef: coldBarRef,
      matRef: coldMatRef,
    },
    {
      key: 'balloon',
      x: 1.48,
      label: 'Balloon Free',
      color:
        reclaimState === 'pressure-gate'
          ? tokens.status.critical
          : tokens.categories.memory.primary,
      emissive: tokens.categories.memory.emissive,
      edge:
        reclaimState === 'pressure-gate'
          ? tokens.status.critical
          : tokens.categories.memory.edge,
      surface: tokens.categories.memory.surface,
      meshRef: balloonBarRef,
      matRef: balloonMatRef,
    },
  ];

  const arenaBorderColor =
    reclaimState === 'pressure-gate'
      ? tokens.status.critical
      : isHighlighted
        ? tokens.categories.memory.primary
        : tokens.categories.memory.edge;

  return (
    <group ref={groupRef} position={POS.ramArena}>
      {/* Interactive tray base plinth */}
      <mesh position={[0, -h / 2 + 0.05, 0]} receiveShadow {...interaction}>
        <boxGeometry args={[w, 0.1, d]} />
        <meshPhysicalMaterial
          color={tokens.categories.memory.surface}
          roughness={0.38}
          metalness={isDark ? 0.25 : 0.08}
          transparent
          opacity={isDark ? 0.86 : 0.94}
        />
        <Edges color={arenaBorderColor} threshold={15} />
      </mesh>

      {/* Outer translucent protective casing (clickable) */}
      <mesh {...interaction}>
        <boxGeometry args={[w, h, d]} />
        <meshPhysicalMaterial
          color={tokens.scene.chassisFill}
          roughness={0.22}
          metalness={0.08}
          transparent
          opacity={isDark ? 0.14 : 0.22}
          depthWrite={false}
        />
        <Edges scale={1.002} color={arenaBorderColor} threshold={15} />
      </mesh>

      {/* 3 side-by-side animated 3D memory columns */}
      {barCols.map((col) => (
        <group key={col.key} position={[col.x, 0, -0.08]}>
          {/* Translucent 100% capacity sleeve */}
          <mesh position={[0, barFloorY + maxBarH / 2, 0]} raycast={() => null}>
            <boxGeometry args={[1.26, maxBarH + 0.04, 3.45]} />
            <meshPhysicalMaterial
              color={col.surface}
              transparent
              opacity={isDark ? 0.14 : 0.24}
              roughness={0.25}
              depthWrite={false}
            />
            <Edges color={col.edge} threshold={15} />
          </mesh>

          {/* Animated inner 3D memory bar */}
          <mesh ref={col.meshRef} position={[0, barFloorY + 0.3, 0]} castShadow {...interaction}>
            <boxGeometry args={[1.08, 1, 3.16]} />
            <meshPhysicalMaterial
              ref={col.matRef}
              color={col.color}
              emissive={col.emissive}
              emissiveIntensity={0.35}
              roughness={isDark ? 0.28 : 0.36}
              metalness={isDark ? 0.2 : 0.06}
              transparent
              opacity={isDark ? 0.9 : 0.92}
            />
            <Edges scale={1.002} color={col.edge} threshold={15} />
          </mesh>

          {/* Front LED color key strip */}
          <mesh position={[0, -h / 2 + 0.12, d / 2 - 0.18]}>
            <boxGeometry args={[1.08, 0.055, 0.14]} />
            <meshStandardMaterial
              color={col.color}
              emissive={col.color}
              emissiveIntensity={isDark ? 1.2 : 0.45}
              roughness={0.2}
            />
          </mesh>
        </group>
      ))}

      {/* Subtle horizontal page-frame graduation ruler lines across front */}
      {[0.25, 0.55, 0.85].map((frac, idx) => (
        <mesh key={idx} position={[0, barFloorY + frac * maxBarH, d / 2 - 0.02]}>
          <boxGeometry args={[w - 0.28, 0.014, 0.02]} />
          <meshStandardMaterial
            color={tokens.scene.wireBase}
            transparent
            opacity={0.55}
            roughness={0.4}
          />
        </mesh>
      ))}

      {/* Floating Spatial Label with live memory partition telemetry */}
      {showLabels && (
        <SpatialTag position={[0, h / 2 + 0.34, 0]}>
          <div
            className="spatial-label"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${arenaBorderColor}`,
              color: tokens.scene.labelText,
              transform: isHighlighted ? 'scale(1.05)' : 'scale(1)',
            }}
          >
            <div
              className="spatial-label-title"
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: arenaBorderColor,
                  display: 'inline-block',
                }}
              />
              <span>Guest RAM Arena · {statusHeadline}</span>
            </div>
            <div
              className="spatial-label-sub"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginTop: 2,
                color: tokens.scene.labelSubtext,
              }}
            >
              <span style={{ color: tokens.categories.vm.primary }}>Anon {anonPct}%</span>
              <span style={{ color: tokens.categories.storage.primary }}>Cold {coldCachePct}%</span>
              <span style={{ color: tokens.categories.memory.primary }}>
                Balloon {reclaimedPct}%
              </span>
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 3. Deck 3 Top Details: 4 Raised VirtIO Driver Modules + fsb-guest-control
 * ========================================================================== */

interface VirtioDriverModulesProps {
  reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
  dirtyBlocksMode: 'full' | 'rootfs-only' | 'none';
  kernelActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const VirtioDriverModules: React.FC<VirtioDriverModulesProps> = ({
  reclaimState,
  dirtyBlocksMode,
  kernelActive,
  tokens,
  showLabels,
}) => {
  const interaction = useEntityInteraction('guest-kernel-virtio');
  const isDark = tokens.mode === 'dark';
  const topY = POS.guestKernelSize[1] / 2;

  const drivers: Array<{
    name: string;
    sub: string;
    x: number;
    category: EntityCategory;
    hot: boolean;
  }> = [
    {
      name: 'virtio-blk',
      sub: 'ext4 / ublk I/O',
      x: -2.95,
      category: 'storage',
      hot: dirtyBlocksMode !== 'none' || kernelActive,
    },
    {
      name: 'vsock',
      sub: 'fsb-guest-control',
      x: -1.0,
      category: 'control',
      hot: dirtyBlocksMode !== 'none' || kernelActive,
    },
    {
      name: 'virtio-net',
      sub: 'vmtap0 L2/L3',
      x: 0.95,
      category: 'network',
      hot: kernelActive,
    },
    {
      name: 'virtio-balloon',
      sub: 'Free/Reclaim',
      x: 2.95,
      category: 'memory',
      hot: reclaimState !== 'idle' || kernelActive,
    },
  ];

  return (
    <group>
      {drivers.map((drv) => {
        const cat = tokens.categories[drv.category];
        return (
          <group key={drv.name} position={[drv.x, topY + 0.16, 0.1]}>
            <mesh castShadow {...interaction}>
              <boxGeometry args={[1.64, 0.26, 3.1]} />
              <meshPhysicalMaterial
                color={drv.hot ? cat.primary : cat.surface}
                emissive={cat.emissive}
                emissiveIntensity={drv.hot ? (isDark ? 0.55 : 0.2) : isDark ? 0.14 : 0.04}
                roughness={0.34}
                metalness={isDark ? 0.24 : 0.08}
                transparent
                opacity={isDark ? 0.92 : 0.96}
              />
              <Edges scale={1.003} color={drv.hot ? cat.primary : cat.edge} threshold={15} />
            </mesh>

            {/* Glowing micro pin bar on front of each VirtIO driver module */}
            <mesh position={[0, 0.14, 1.32]}>
              <boxGeometry args={[1.32, 0.035, 0.12]} />
              <meshStandardMaterial
                color={cat.primary}
                emissive={cat.primary}
                emissiveIntensity={drv.hot ? (isDark ? 1.8 : 0.65) : isDark ? 0.75 : 0.25}
                roughness={0.2}
              />
            </mesh>

            {/* Compact front-apron driver chip badge */}
            {showLabels && (
              <SpatialTag position={[0, 0.22, 1.88]}>
                <div
                  className="spatial-label compact mono"
                  style={{
                    background: tokens.scene.labelBg,
                    border: `1px solid ${drv.hot ? cat.primary : cat.edge}`,
                    color: drv.hot ? cat.primary : tokens.scene.labelText,
                    fontSize: 9.5,
                    padding: '1px 5px',
                  }}
                >
                  {drv.name}
                </div>
              </SpatialTag>
            )}
          </group>
        );
      })}

      {/* fsb-guest-control rear telemetry strip */}
      <mesh position={[-1.0, topY + 0.09, -1.96]} {...interaction}>
        <boxGeometry args={[3.4, 0.12, 0.44]} />
        <meshStandardMaterial
          color={tokens.categories.fastlet.primary}
          emissive={tokens.categories.fastlet.emissive}
          emissiveIntensity={kernelActive || dirtyBlocksMode !== 'none' ? (isDark ? 1.1 : 0.35) : 0.25}
          roughness={0.3}
        />
        <Edges color={tokens.categories.fastlet.edge} />
      </mesh>
    </group>
  );
};

/* ============================================================================
 * 4. Deck 2 Left: Jailer Protective Wireframe Cage (Non-Blocking Interior)
 * ========================================================================== */

interface JailerCageProps {
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const JailerCage: React.FC<JailerCageProps> = ({ scenarioActive, tokens, showLabels }) => {
  const selectedId = useAppStore((s) => s.selectedEntityId);
  const hoveredId = useAppStore((s) => s.hoveredEntityId);
  const interaction = useEntityInteraction('jailer-cage');

  const isSelected = selectedId === 'jailer-cage';
  const isHovered = hoveredId === 'jailer-cage';
  const isHighlighted = isSelected || isHovered || scenarioActive;
  const isDark = tokens.mode === 'dark';

  const cat = tokens.categories.security;
  const [w, h, d] = POS.jailerCageSize;
  // Visually seat cage frame from Deck 2 top (-0.22) up to +1.305 to avoid z-fighting with deck slab
  const visualH = 1.52;
  const centerYOffset = 0.065; // world center = 0.48 + 0.065 = 0.545 -> bottom -0.215, top 1.305

  const beamMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const intensity = scenarioActive
      ? 1.15 + Math.sin(t * 4.2) * 0.45
      : isHighlighted
        ? 0.95
        : 0.32;
    const finalIntensity = isDark ? intensity : intensity * 0.35;
    for (let i = 0; i < beamMatRefs.current.length; i++) {
      const m = beamMatRefs.current[i];
      if (m) m.emissiveIntensity = finalIntensity;
    }
  });

  const beamColor = isHighlighted ? cat.primary : cat.edge;
  const postThickness = 0.1;

  const cornerPosts: Array<[number, number]> = [
    [-w / 2 + 0.05, -d / 2 + 0.05],
    [w / 2 - 0.05, -d / 2 + 0.05],
    [-w / 2 + 0.05, d / 2 - 0.05],
    [w / 2 - 0.05, d / 2 - 0.05],
  ];

  return (
    <group position={[POS.jailerCage[0], POS.jailerCage[1] + centerYOffset, POS.jailerCage[2]]}>
      {/* Non-raycastable translucent security glass envelope so inner firecracker-vmm clicks pass through */}
      <mesh raycast={() => null}>
        <boxGeometry args={[w, visualH, d]} />
        <meshPhysicalMaterial
          color={cat.surface}
          roughness={0.22}
          metalness={0.08}
          transparent
          opacity={isHighlighted ? (isDark ? 0.14 : 0.18) : isDark ? 0.07 : 0.1}
          depthWrite={false}
        />
        <Edges scale={1.002} color={beamColor} threshold={15} />
      </mesh>

      {/* Clickable 4 vertical corner security posts */}
      {cornerPosts.map(([px, pz], idx) => (
        <mesh key={idx} position={[px, 0, pz]} {...interaction}>
          <boxGeometry args={[postThickness, visualH, postThickness]} />
          <meshStandardMaterial
            ref={(el) => {
              beamMatRefs.current[idx] = el;
            }}
            color={beamColor}
            emissive={cat.emissive}
            emissiveIntensity={isDark ? 0.55 : 0.2}
            roughness={0.32}
            metalness={0.35}
          />
        </mesh>
      ))}

      {/* Clickable top & bottom perimeter security rails */}
      {[visualH / 2 - 0.04, -visualH / 2 + 0.04].map((ry, rIdx) => (
        <group key={rIdx} position={[0, ry, 0]}>
          {/* Front & back X-rails */}
          {[-d / 2 + 0.05, d / 2 - 0.05].map((rz, zIdx) => (
            <mesh key={`x-${zIdx}`} position={[0, 0, rz]} {...interaction}>
              <boxGeometry args={[w, 0.08, 0.08]} />
              <meshStandardMaterial
                color={beamColor}
                emissive={cat.emissive}
                emissiveIntensity={isHighlighted ? (isDark ? 0.85 : 0.3) : isDark ? 0.35 : 0.14}
                roughness={0.3}
              />
            </mesh>
          ))}
          {/* Left & right Z-rails */}
          {[-w / 2 + 0.05, w / 2 - 0.05].map((rx, xIdx) => (
            <mesh key={`z-${xIdx}`} position={[rx, 0, 0]} {...interaction}>
              <boxGeometry args={[0.08, 0.08, d]} />
              <meshStandardMaterial
                color={beamColor}
                emissive={cat.emissive}
                emissiveIntensity={isHighlighted ? (isDark ? 0.85 : 0.3) : isDark ? 0.35 : 0.14}
                roughness={0.3}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* Clickable front-left security lock badge bar */}
      <mesh position={[-w / 2 + 0.95, visualH / 2 + 0.03, d / 2 - 0.06]} {...interaction}>
        <boxGeometry args={[1.65, 0.11, 0.16]} />
        <meshStandardMaterial
          color={cat.primary}
          emissive={cat.primary}
          emissiveIntensity={isHighlighted ? (isDark ? 1.4 : 0.5) : isDark ? 0.65 : 0.25}
          roughness={0.25}
        />
      </mesh>

      {/* Jailer Cage floating tag pinned neatly at front-left top corner */}
      {showLabels && (
        <SpatialTag position={[-w / 2 + 0.45, visualH / 2 + 0.28, d / 2 - 0.1]}>
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${beamColor}`,
              color: tokens.scene.labelText,
              transform: isHighlighted ? 'scale(1.06)' : 'scale(1)',
            }}
          >
            <div className="spatial-label-title" style={{ color: cat.primary }}>
              Jailer Cage
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              chroot · seccomp · netns · cgroup
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 5. Deck 2 Right: Gleaming Glass Chamber + Animated 3D VirtIO Balloon Bladder
 * ========================================================================== */

interface VirtioBalloonChamberProps {
  balloonInflateRatio: number;
  reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
  statsPollingSec: 65535 | 2;
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const VirtioBalloonChamber: React.FC<VirtioBalloonChamberProps> = ({
  balloonInflateRatio,
  reclaimState,
  statsPollingSec,
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const selectedId = useAppStore((s) => s.selectedEntityId);
  const hoveredId = useAppStore((s) => s.hoveredEntityId);
  const interaction = useEntityInteraction('podcgroup-reclaimer');

  const isSelected = selectedId === 'podcgroup-reclaimer';
  const isHovered = hoveredId === 'podcgroup-reclaimer';
  const isHighlighted = isSelected || isHovered || scenarioActive || reclaimState !== 'idle';
  const isDark = tokens.mode === 'dark';

  const cat = tokens.categories.memory;

  // Pre-allocated THREE.Color instances to avoid per-frame allocations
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

  const ratioTargetRef = useRef(balloonInflateRatio);
  ratioTargetRef.current = balloonInflateRatio;
  const reclaimStateRef = useRef(reclaimState);
  reclaimStateRef.current = reclaimState;
  const smoothRadiusRef = useRef(0.38 + balloonInflateRatio * (1.05 - 0.38));

  const balloonGroupRef = useRef<THREE.Group>(null);
  const innerMeshRef = useRef<THREE.Mesh>(null);
  const innerMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const outerCageRef = useRef<THREE.Mesh>(null);
  const outerCageMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const eqRingRef = useRef<THREE.Mesh>(null);
  const eqRingMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const speed = 1;
    const alpha = 1 - Math.exp(-5.8 * Math.min(delta, 0.05));
    const state = reclaimStateRef.current;

    const targetRadius = 0.38 + Math.max(0, Math.min(1, ratioTargetRef.current)) * (1.05 - 0.38);
    smoothRadiusRef.current += (targetRadius - smoothRadiusRef.current) * alpha;
    const baseR = smoothRadiusRef.current;

    // Subtle breathing pulse when reclaiming or pressure-gate
    const breath = state !== 'idle' ? Math.sin(t * 4.4 * speed) * 0.032 : Math.sin(t * 1.4) * 0.008;
    const outerR = Math.min(1.05, Math.max(0.36, baseR + breath));
    const innerR = outerR * 0.92;

    // Lift sphere center gently as it expands from 0.38 -> 1.05 so it clears Deck 2 (-0.23) & Deck 3 (1.93)
    const expandProgress = Math.max(0, Math.min(1, (baseR - 0.38) / (1.05 - 0.38)));
    const centerY = POS.balloonAnchor[1] + expandProgress * 0.31;

    if (balloonGroupRef.current) {
      balloonGroupRef.current.position.y = centerY;
    }

    if (innerMeshRef.current) {
      innerMeshRef.current.scale.setScalar(innerR);
      innerMeshRef.current.rotation.y += delta * (state !== 'idle' ? 0.35 : 0.12);
    }

    if (outerCageRef.current) {
      outerCageRef.current.scale.setScalar(outerR);
      outerCageRef.current.rotation.y -= delta * (state !== 'idle' ? 0.55 : 0.18);
      outerCageRef.current.rotation.x = Math.sin(t * 0.9) * 0.14;
    }

    // Color shift: violet base -> violet/amber pulse when reclaiming -> coral warning when pressure-gate
    const blendFactor =
      state === 'pressure-gate'
        ? 0.45 + Math.sin(t * 5.6) * 0.25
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
      blendFactor * 0.75,
    );

    if (innerMatRef.current) {
      innerMatRef.current.color.copy(colors.working);
      innerMatRef.current.emissive.copy(colors.workingEmissive);
      const pulseGlow =
        state === 'pressure-gate'
          ? 1.15 + Math.sin(t * 6.0) * 0.35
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
      // Fast 2s polling telemetry blink vs calm 65535s standby
      const blink =
        state !== 'idle' ? 1.1 + Math.pow(0.5 + 0.5 * Math.sin(t * 6.2), 2) * 1.1 : 0.35;
      eqRingMatRef.current.color.copy(colors.working);
      eqRingMatRef.current.emissive.copy(colors.working);
      eqRingMatRef.current.emissiveIntensity = isDark ? blink : blink * 0.4;
    }
  });

  const chamberW = 2.85;
  const chamberH = 2.06;
  const chamberD = 3.6;
  const chamberCenterY = 0.82; // spans [-0.21, +1.85], right between Deck 2 (-0.23) & Deck 3 (1.93)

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

  return (
    <group>
      {/* Gleaming cylindrical/box glass pressure chamber */}
      <group position={[POS.balloonAnchor[0], chamberCenterY, POS.balloonAnchor[2]]}>
        {/* Chamber translucent walls (non-blocking so balloon clicks feel crisp) */}
        <mesh raycast={() => null}>
          <boxGeometry args={[chamberW, chamberH, chamberD]} />
          <meshPhysicalMaterial
            color={tokens.scene.chassisFill}
            roughness={0.16}
            metalness={0.1}
            transparent
            opacity={isDark ? 0.11 : 0.18}
            depthWrite={false}
          />
          <Edges scale={1.001} color={chamberEdgeColor} threshold={15} />
        </mesh>

        {/* Bottom hollow circular pressure pedestal ring */}
        <mesh position={[0, -chamberH / 2 + 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} {...interaction}>
          <torusGeometry args={[1.12, 0.055, 12, 36]} />
          <meshStandardMaterial
            color={cat.surface}
            emissive={cat.emissive}
            emissiveIntensity={isDark ? 0.45 : 0.16}
            roughness={0.32}
            metalness={0.35}
          />
        </mesh>

        {/* Top hollow circular pressure manifold collar */}
        <mesh position={[0, chamberH / 2 - 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} {...interaction}>
          <torusGeometry args={[0.84, 0.048, 12, 32]} />
          <meshStandardMaterial
            color={cat.surface}
            emissive={cat.emissive}
            emissiveIntensity={reclaimState !== 'idle' ? (isDark ? 0.95 : 0.35) : 0.25}
            roughness={0.3}
            metalness={0.4}
          />
        </mesh>

        {/* 4 sleek vertical pressure frame ribs */}
        {[
          [-chamberW / 2 + 0.05, -chamberD / 2 + 0.05],
          [chamberW / 2 - 0.05, -chamberD / 2 + 0.05],
          [-chamberW / 2 + 0.05, chamberD / 2 - 0.05],
          [chamberW / 2 - 0.05, chamberD / 2 - 0.05],
        ].map(([rx, rz], idx) => (
          <mesh key={idx} position={[rx, 0, rz]} {...interaction}>
            <boxGeometry args={[0.06, chamberH, 0.06]} />
            <meshStandardMaterial
              color={chamberEdgeColor}
              roughness={0.35}
              metalness={0.35}
              transparent
              opacity={0.72}
            />
          </mesh>
        ))}
      </group>

      {/* Animated 3D VirtIO Balloon Bladder + Outer Geodesic Wireframe Cage */}
      <group
        ref={balloonGroupRef}
        position={[POS.balloonAnchor[0], POS.balloonAnchor[1], POS.balloonAnchor[2]]}
      >
        {/* High-craft faceted/smooth icosahedron bladder */}
        <mesh ref={innerMeshRef} castShadow {...interaction}>
          <icosahedronGeometry args={[1, 2]} />
          <meshPhysicalMaterial
            ref={innerMatRef}
            color={cat.primary}
            emissive={cat.emissive}
            emissiveIntensity={0.45}
            roughness={0.22}
            metalness={isDark ? 0.22 : 0.08}
            clearcoat={0.65}
            clearcoatRoughness={0.2}
            transparent
            opacity={isDark ? 0.88 : 0.9}
          />
        </mesh>

        {/* Outer geodesic wireframe containment mesh */}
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

        {/* Equatorial stats_polling telemetry pulse ring */}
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

      {/* Spatial label with live stats_polling interval */}
      {showLabels && (
        <SpatialTag position={[POS.balloonAnchor[0] + 0.15, 1.94, 0.95]}>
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

/* ============================================================================
 * 6. Deck 1 Left: 4-Layer OverlayBD Stack + SEEK_DATA Sparse Dirty Block Cubes
 * ========================================================================== */

interface OverlayBDStackProps {
  dirtyBlocksMode: 'full' | 'rootfs-only' | 'none';
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

// Sparse block map (6 cols x 4 rows): 'sparse' = SEEK_DATA non-zero dirty block, 'extra' = full mode dirty
const DIRTY_GRID_SPECS: Array<{
  col: number;
  row: number;
  kind: 'sparse' | 'extra' | 'clean';
}> = (() => {
  const sparseSet = new Set(['0-1', '1-0', '1-2', '2-1', '3-0', '3-3', '4-2', '5-1', '5-3']);
  const extraSet = new Set(['0-0', '0-3', '2-0', '2-2', '2-3', '4-0', '4-1', '4-3', '1-3']);
  const out: Array<{ col: number; row: number; kind: 'sparse' | 'extra' | 'clean' }> = [];
  for (let c = 0; c < 6; c++) {
    for (let r = 0; r < 4; r++) {
      const k = `${c}-${r}`;
      const kind = sparseSet.has(k) ? 'sparse' : extraSet.has(k) ? 'extra' : 'clean';
      out.push({ col: c, row: r, kind });
    }
  }
  return out;
})();

const OverlayBDStack: React.FC<OverlayBDStackProps> = ({
  dirtyBlocksMode,
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const selectedId = useAppStore((s) => s.selectedEntityId);
  const hoveredId = useAppStore((s) => s.hoveredEntityId);
  const interaction = useEntityInteraction('overlaybd-ublkd');

  const isSelected = selectedId === 'overlaybd-ublkd';
  const isHovered = hoveredId === 'overlaybd-ublkd';
  const isHighlighted = isSelected || isHovered || scenarioActive;
  const isDark = tokens.mode === 'dark';

  const slabW = 4.6;
  const slabH = 0.24;
  const slabD = 3.55;

  // 4 stacked thin horizontal slabs separated by glowing gaps (world Y: -2.84, -2.48, -2.12, -1.76)
  const layers: Array<{
    name: string;
    y: number;
    category: EntityCategory;
    isWritable?: boolean;
  }> = [
    { name: 'Base OS RO Layer', y: -2.84, category: 'control' },
    { name: 'Runtime RO Layer', y: -2.48, category: 'fastlet' },
    { name: 'Execd Layer', y: -2.12, category: 'dataplane' },
    { name: 'Writable Upper Layer', y: -1.76, category: 'storage', isWritable: true },
  ];

  const dirtyModeRef = useRef(dirtyBlocksMode);
  dirtyModeRef.current = dirtyBlocksMode;
  const dirtyMeshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const dirtyMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const mode = dirtyModeRef.current;

    for (let i = 0; i < DIRTY_GRID_SPECS.length; i++) {
      const spec = DIRTY_GRID_SPECS[i];
      const mesh = dirtyMeshRefs.current[i];
      const mat = dirtyMatRefs.current[i];
      if (!mesh || !mat) continue;

      const isHot =
        (mode === 'rootfs-only' && spec.kind === 'sparse') ||
        (mode === 'full' && (spec.kind === 'sparse' || spec.kind === 'extra'));
      const isCube = spec.kind === 'sparse' || (mode === 'full' && spec.kind === 'extra');
      const hCube = isCube ? 0.18 : 0.06;

      const baseY = -1.76 + slabH / 2 + hCube / 2;
      const lift = isHot ? 0.045 + Math.sin(t * 4.5 + i * 0.55) * 0.025 : 0;
      mesh.position.y = baseY + lift;

      const glow = isHot
        ? (isDark ? 1.55 : 0.65) + Math.sin(t * 4.8 + i * 0.6) * (isDark ? 0.55 : 0.22)
        : spec.kind === 'sparse'
          ? isDark
            ? 0.28
            : 0.08
          : 0.04;
      mat.emissiveIntensity = glow;
    }
  });

  const storageCat = tokens.categories.storage;
  const hasDirtyHighlight = dirtyBlocksMode === 'rootfs-only' || dirtyBlocksMode === 'full';

  return (
    <group position={[POS.overlaybdStack[0], 0, POS.overlaybdStack[2]]}>
      {layers.map((layer, idx) => {
        const cat = tokens.categories[layer.category];
        const edgeColor =
          layer.isWritable && hasDirtyHighlight
            ? tokens.status.dirty
            : isHighlighted
              ? cat.primary
              : cat.edge;

        return (
          <group key={layer.name}>
            {/* Horizontal OverlayBD layer slab */}
            <mesh position={[0, layer.y, 0]} castShadow receiveShadow {...interaction}>
              <boxGeometry args={[slabW, slabH, slabD]} />
              <meshPhysicalMaterial
                color={isHighlighted && layer.isWritable ? cat.primary : cat.surface}
                emissive={cat.emissive}
                emissiveIntensity={
                  isHighlighted ? (isDark ? 0.32 : 0.1) : isDark ? 0.12 : 0.03
                }
                roughness={isDark ? 0.32 : 0.42}
                metalness={isDark ? 0.25 : 0.08}
                transparent
                opacity={isDark ? 0.9 : 0.95}
              />
              <Edges scale={1.002} color={edgeColor} threshold={15} />
            </mesh>

            {/* Glowing optical seam plane floating cleanly in the gap above layers 0..2 */}
            {idx < layers.length - 1 && (
              <mesh position={[0, layer.y + 0.18, 0]} raycast={() => null}>
                <boxGeometry args={[slabW - 0.28, 0.022, slabD - 0.28]} />
                <meshStandardMaterial
                  color={cat.primary}
                  emissive={cat.primary}
                  emissiveIntensity={isHighlighted ? (isDark ? 1.25 : 0.4) : isDark ? 0.55 : 0.18}
                  transparent
                  opacity={isDark ? 0.55 : 0.38}
                />
              </mesh>
            )}

            {/* Front side-step micro index LED for each of the 4 layers */}
            <mesh position={[-slabW / 2 + 0.14, layer.y, slabD / 2 + 0.02]} raycast={() => null}>
              <boxGeometry args={[0.18, 0.1, 0.04]} />
              <meshStandardMaterial
                color={cat.primary}
                emissive={cat.primary}
                emissiveIntensity={isDark ? 1.15 : 0.4}
              />
            </mesh>
          </group>
        );
      })}

      {/* Raised SEEK_DATA Sparse Dirty Block Cubes studded on top of Writable Upper Layer */}
      {DIRTY_GRID_SPECS.map((spec, idx) => {
        const x = -1.85 + spec.col * 0.74;
        const z = -1.18 + spec.row * 0.78;
        const isHot =
          (dirtyBlocksMode === 'rootfs-only' && spec.kind === 'sparse') ||
          (dirtyBlocksMode === 'full' && (spec.kind === 'sparse' || spec.kind === 'extra'));
        const isCube = spec.kind === 'sparse' || (dirtyBlocksMode === 'full' && spec.kind === 'extra');
        const hCube = isCube ? 0.18 : 0.06;

        return (
          <mesh
            key={`${spec.col}-${spec.row}`}
            ref={(el) => {
              dirtyMeshRefs.current[idx] = el;
            }}
            position={[x, -1.76 + slabH / 2 + hCube / 2, z]}
            castShadow={isCube}
            {...interaction}
          >
            <boxGeometry args={[0.42, hCube, 0.42]} />
            <meshStandardMaterial
              ref={(el) => {
                dirtyMatRefs.current[idx] = el;
              }}
              color={
                isHot
                  ? tokens.status.dirty
                  : spec.kind === 'sparse'
                    ? storageCat.primary
                    : storageCat.surface
              }
              emissive={isHot ? tokens.status.dirty : storageCat.emissive}
              emissiveIntensity={isHot ? (isDark ? 1.5 : 0.65) : 0.12}
              roughness={0.28}
              metalness={isDark ? 0.2 : 0.06}
            />
            {isCube && (
              <Edges
                color={isHot ? tokens.status.dirty : storageCat.edge}
                threshold={15}
              />
            )}
          </mesh>
        );
      })}

      {/* V-02 fix: Anchor OverlayBD label on front-left outer edge so it never drifts into Deck 2 Jailer */}
      {showLabels && (
        <SpatialTag position={[-0.75, -1.62, 1.42]}>
          <div
            className="spatial-label"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${hasDirtyHighlight ? tokens.status.dirty : isHighlighted ? storageCat.primary : storageCat.edge}`,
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
                  background: hasDirtyHighlight ? tokens.status.dirty : storageCat.primary,
                  display: 'inline-block',
                }}
              />
              <span>OverlayBD 4-Layer (OCI)</span>
              {hasDirtyHighlight && (
                <span
                  className="mono"
                  style={{
                    fontSize: 9,
                    padding: '1px 4px',
                    borderRadius: 4,
                    background: storageCat.badgeBg,
                    color: tokens.status.dirty,
                  }}
                >
                  {dirtyBlocksMode === 'rootfs-only' ? 'overlaybd-commit' : 'FULL / DIFF'}
                </span>
              )}
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              1MiB Range (p2p=false) · LSMT Hybrid Upper
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 7. Deck 1 Front-Left: DART 4MiB P2P Chunk Cubes beside /dev/ublkb*
 * ========================================================================== */

interface DartChunkClusterProps {
  scenarioActive: boolean;
  storageFlowActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const DART_OFFSETS: Vec3[] = [
  [-0.3, -0.17, -0.3],
  [0.3, -0.17, -0.3],
  [-0.3, -0.17, 0.3],
  [0.3, -0.17, 0.3],
  [-0.3, 0.24, -0.3],
  [0.3, 0.24, -0.3],
  [-0.3, 0.24, 0.3],
  [0.3, 0.24, 0.3],
];

const DartChunkCluster: React.FC<DartChunkClusterProps> = ({
  scenarioActive,
  storageFlowActive,
  tokens,
  showLabels,
}) => {
  const selectedId = useAppStore((s) => s.selectedEntityId);
  const hoveredId = useAppStore((s) => s.hoveredEntityId);
  const interaction = useEntityInteraction('dart-p2p');

  const isSelected = selectedId === 'dart-p2p';
  const isHovered = hoveredId === 'dart-p2p';
  const isHighlighted = isSelected || isHovered || scenarioActive || storageFlowActive;
  const isDark = tokens.mode === 'dark';

  const cat = tokens.categories.network;
  const cubeRefs = useRef<Array<THREE.Mesh | null>>([]);
  const hotRef = useRef(isHighlighted);
  hotRef.current = isHighlighted;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const active = hotRef.current;
    for (let i = 0; i < DART_OFFSETS.length; i++) {
      const m = cubeRefs.current[i];
      if (!m) continue;
      const base = DART_OFFSETS[i];
      const wave = active ? Math.sin(t * 4.0 + i * 0.75) * 0.045 : Math.sin(t * 1.4 + i) * 0.01;
      m.position.y = base[1] + wave;
    }
  });

  return (
    <group position={POS.dartCluster}>
      {/* Sleek pedestal pad */}
      <mesh position={[0, -0.4, 0]} receiveShadow {...interaction}>
        <boxGeometry args={[1.42, 0.08, 1.38]} />
        <meshStandardMaterial
          color={cat.surface}
          roughness={0.45}
          metalness={isDark ? 0.25 : 0.08}
        />
        <Edges color={isHighlighted ? cat.primary : cat.edge} />
      </mesh>

      {/* 2x2x2 cluster of 4MiB content-addressed Chunk cubes */}
      {DART_OFFSETS.map((off, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            cubeRefs.current[idx] = el;
          }}
          position={off}
          castShadow
          {...interaction}
        >
          <boxGeometry args={[0.38, 0.32, 0.38]} />
          <meshPhysicalMaterial
            color={idx % 2 === 0 || isHighlighted ? cat.primary : cat.surface}
            emissive={cat.emissive}
            emissiveIntensity={isHighlighted ? (isDark ? 0.75 : 0.28) : isDark ? 0.22 : 0.06}
            roughness={0.28}
            metalness={isDark ? 0.22 : 0.08}
            transparent
            opacity={0.92}
          />
          <Edges color={cat.edge} />
        </mesh>
      ))}

      {showLabels && (
        <SpatialTag position={[0, 0.7, 0]}>
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isHighlighted ? cat.primary : cat.edge}`,
              color: tokens.scene.labelText,
            }}
          >
            <div className="spatial-label-title" style={{ color: cat.primary }}>
              DART P2P (Native S3)
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              4MiB Swarm → XFS Cache
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 8. Deck 1 Right-Rear: XFS Reflink COW Extent Block Map + Golden Pointer Arcs
 * ========================================================================== */

interface XfsReflinkCowMapProps {
  dirtyBlocksMode: 'full' | 'rootfs-only' | 'none';
  scenarioActive: boolean;
  storageFlowActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const XFS_EXTENT_XS = [-1.52, -0.76, 0, 0.76, 1.52];
// Which base extents fork a per-VM writable COW copy
const XFS_COW_FORKS: Array<{ baseIdx: number; targetX: number; isCowDirty: boolean }> = [
  { baseIdx: 0, targetX: -1.42, isCowDirty: false },
  { baseIdx: 1, targetX: -0.68, isCowDirty: true },
  { baseIdx: 2, targetX: 0.04, isCowDirty: true },
  { baseIdx: 3, targetX: 0.82, isCowDirty: false },
  { baseIdx: 4, targetX: 1.52, isCowDirty: true },
];

const XfsReflinkCowMap: React.FC<XfsReflinkCowMapProps> = ({
  dirtyBlocksMode,
  scenarioActive,
  storageFlowActive,
  tokens,
  showLabels,
}) => {
  const selectedId = useAppStore((s) => s.selectedEntityId);
  const hoveredId = useAppStore((s) => s.hoveredEntityId);
  const interaction = useEntityInteraction('host-xfs-reflink');

  const isSelected = selectedId === 'host-xfs-reflink';
  const isHovered = hoveredId === 'host-xfs-reflink';
  const isHighlighted = isSelected || isHovered || scenarioActive || storageFlowActive;
  const isDark = tokens.mode === 'dark';

  const cat = tokens.categories.storage;
  const hasDirty = dirtyBlocksMode !== 'none';

  // Build golden COW pointer arc curves & TubeGeometries cleanly once
  const arcData = useMemo(() => {
    return XFS_COW_FORKS.map((fork) => {
      const start = new THREE.Vector3(XFS_EXTENT_XS[fork.baseIdx], -0.02, -0.45);
      const end = new THREE.Vector3(fork.targetX, 0.56, 0.45);
      const mid = start.clone().lerp(end, 0.5);
      mid.y += 0.34;
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const geometry = new THREE.TubeGeometry(curve, 22, 0.024, 7, false);
      return { curve, geometry, fork };
    });
  }, []);

  useEffect(() => {
    return () => {
      arcData.forEach((a) => a.geometry.dispose());
    };
  }, [arcData]);

  const beadRefs = useRef<Array<THREE.Mesh | null>>([]);
  const tempPos = useMemo(() => new THREE.Vector3(), []);
  const activeRef = useRef(isHighlighted || hasDirty);
  activeRef.current = isHighlighted || hasDirty;

  useFrame(({ clock }) => {
    const speed = 1;
    const t = clock.getElapsedTime() * (activeRef.current ? 0.65 * speed : 0.25);

    for (let i = 0; i < arcData.length; i++) {
      const bead = beadRefs.current[i];
      if (!bead) continue;
      const phase = (t + i * 0.21) % 1;
      arcData[i].curve.getPoint(phase, tempPos);
      bead.position.copy(tempPos);
    }
  });

  return (
    <group position={POS.xfsReflink}>
      {/* Base plate */}
      <mesh position={[0, -0.4, 0]} receiveShadow {...interaction}>
        <boxGeometry args={[4.3, 0.1, 2.95]} />
        <meshStandardMaterial
          color={cat.surface}
          roughness={0.45}
          metalness={isDark ? 0.26 : 0.08}
          transparent
          opacity={0.9}
        />
        <Edges color={isHighlighted ? cat.primary : cat.edge} />
      </mesh>

      {/* Bottom Row: Shared Read-Only Base Extent Blocks */}
      {XFS_EXTENT_XS.map((bx, idx) => (
        <mesh key={`base-${idx}`} position={[bx, -0.18, -0.58]} castShadow {...interaction}>
          <boxGeometry args={[0.56, 0.32, 1.05]} />
          <meshPhysicalMaterial
            color={tokens.scene.deckFill}
            emissive={cat.emissive}
            emissiveIntensity={isDark ? 0.18 : 0.05}
            roughness={0.38}
            metalness={isDark ? 0.28 : 0.08}
          />
          <Edges color={cat.edge} />
        </mesh>
      ))}

      {/* Golden COW Pointer Arcs forking up from Base Extents to Per-VM Writable Extents */}
      {arcData.map((a, idx) => {
        const isForkHot = a.fork.isCowDirty && (hasDirty || isHighlighted);
        return (
          <group key={`arc-${idx}`}>
            <mesh geometry={a.geometry} raycast={() => null}>
              <meshStandardMaterial
                color={isForkHot ? tokens.status.dirty : cat.primary}
                emissive={isForkHot ? tokens.status.dirty : cat.primary}
                emissiveIntensity={isForkHot ? (isDark ? 1.5 : 0.55) : isDark ? 0.75 : 0.25}
                roughness={0.22}
                transparent
                opacity={isForkHot ? 0.95 : 0.68}
              />
            </mesh>
            <mesh
              ref={(el) => {
                beadRefs.current[idx] = el;
              }}
              raycast={() => null}
            >
              <sphereGeometry args={[isForkHot ? 0.068 : 0.048, 10, 10]} />
              <meshStandardMaterial
                color={isForkHot ? tokens.status.dirty : cat.primary}
                emissive={isForkHot ? tokens.status.dirty : cat.primary}
                emissiveIntensity={isDark ? 2.1 : 0.8}
              />
            </mesh>
          </group>
        );
      })}

      {/* Upper Row: Thin Per-VM Writable COW Extents */}
      {XFS_COW_FORKS.map((fork, idx) => {
        const cowGlow = fork.isCowDirty && (hasDirty || isHighlighted);
        return (
          <mesh
            key={`cow-${idx}`}
            position={[fork.targetX, 0.62, 0.5]}
            castShadow
            {...interaction}
          >
            <boxGeometry args={[0.52, fork.isCowDirty ? 0.14 : 0.08, 0.84]} />
            <meshPhysicalMaterial
              color={
                cowGlow
                  ? tokens.status.dirty
                  : fork.isCowDirty
                    ? cat.primary
                    : cat.surface
              }
              emissive={cowGlow ? tokens.status.dirty : cat.emissive}
              emissiveIntensity={cowGlow ? (isDark ? 1.15 : 0.45) : isDark ? 0.24 : 0.06}
              roughness={0.28}
              transparent
              opacity={fork.isCowDirty ? 0.95 : 0.62}
            />
            <Edges color={cowGlow ? tokens.status.dirty : cat.edge} />
          </mesh>
        );
      })}

      {showLabels && (
        <SpatialTag position={[0, 1.24, -0.05]}>
          <div
            className="spatial-label"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isHighlighted ? cat.primary : cat.edge}`,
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
                  background: cat.primary,
                  display: 'inline-block',
                }}
              />
              <span>XFS Reflink COW</span>
              <span
                className="mono"
                style={{
                  fontSize: 9,
                  padding: '1px 4px',
                  borderRadius: 4,
                  background: cat.badgeBg,
                  color: cat.badgeText,
                }}
              >
                FICLONE
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              Shared Base Extents ↗ Thin Per-VM COW
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 9. Deck 1 Right-Front: Private Network Slot (vmtap0 -> veth -> netns)
 * ========================================================================== */

interface PrivateNetSlotProps {
  scenarioActive: boolean;
  netFlowActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const PrivateNetSlot: React.FC<PrivateNetSlotProps> = ({
  scenarioActive,
  netFlowActive,
  tokens,
  showLabels,
}) => {
  const selectedId = useAppStore((s) => s.selectedEntityId);
  const hoveredId = useAppStore((s) => s.hoveredEntityId);
  const interaction = useEntityInteraction('prewarmed-net-slots');

  const isSelected = selectedId === 'prewarmed-net-slots';
  const isHovered = hoveredId === 'prewarmed-net-slots';
  const isHighlighted = isSelected || isHovered || scenarioActive || netFlowActive;
  const isDark = tokens.mode === 'dark';

  const cat = tokens.categories.network;
  const secCat = tokens.categories.security;

  const packetRefs = useRef<Array<THREE.Mesh | null>>([]);
  const activeRef = useRef(isHighlighted);
  activeRef.current = isHighlighted;

  useFrame(({ clock }) => {
    const speed = 1;
    const t = clock.getElapsedTime() * (activeRef.current ? 1.15 * speed : 0.48);
    // Travel smoothly along X from vmtap0 (-1.35) -> veth (0) -> netns (+1.35) -> outbound (+2.25)
    for (let i = 0; i < 3; i++) {
      const m = packetRefs.current[i];
      if (!m) continue;
      const frac = (t + i / 3) % 1;
      m.position.x = -1.35 + frac * 3.6;
    }
  });

  const nodes = [
    { label: 'vmtap0', x: -1.35, color: cat.primary },
    { label: 'veth', x: 0, color: cat.primary },
    { label: 'netns', x: 1.35, color: tokens.categories.dataplane.primary },
  ];

  return (
    <group position={POS.privateNetSlot}>
      {/* Network sled base */}
      <mesh position={[0, -0.34, 0]} receiveShadow {...interaction}>
        <boxGeometry args={[4.15, 0.22, 1.78]} />
        <meshPhysicalMaterial
          color={cat.surface}
          roughness={0.38}
          metalness={isDark ? 0.25 : 0.08}
          transparent
          opacity={isDark ? 0.88 : 0.94}
        />
        <Edges color={isHighlighted ? cat.primary : cat.edge} />
      </mesh>

      {/* vmtap0 -> veth -> netns optical bridge nodes */}
      {nodes.map((node) => (
        <group key={node.label} position={[node.x, -0.04, 0]}>
          <mesh castShadow {...interaction}>
            <boxGeometry args={[0.82, 0.36, 1.05]} />
            <meshPhysicalMaterial
              color={isHighlighted ? node.color : cat.surface}
              emissive={cat.emissive}
              emissiveIntensity={isHighlighted ? (isDark ? 0.55 : 0.2) : isDark ? 0.16 : 0.04}
              roughness={0.3}
              metalness={isDark ? 0.25 : 0.08}
            />
            <Edges color={cat.edge} />
          </mesh>
          <mesh position={[0, 0.2, 0]} raycast={() => null}>
            <boxGeometry args={[0.64, 0.04, 0.14]} />
            <meshStandardMaterial
              color={node.color}
              emissive={node.color}
              emissiveIntensity={isDark ? 1.4 : 0.5}
            />
          </mesh>
        </group>
      ))}

      {/* Horizontal optical fiber rail connecting vmtap0 -> veth -> netns -> Egress exit */}
      <mesh position={[0.45, -0.02, 0]} rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
        <cylinderGeometry args={[0.042, 0.042, 3.7, 10]} />
        <meshStandardMaterial
          color={cat.primary}
          emissive={cat.primary}
          emissiveIntensity={isHighlighted ? (isDark ? 1.3 : 0.5) : isDark ? 0.55 : 0.2}
          transparent
          opacity={0.85}
        />
      </mesh>

      {/* Outbound beacon cone pointing toward Shared Egress & Fastlet Proxy */}
      <mesh position={[2.32, -0.02, 0]} rotation={[0, 0, -Math.PI / 2]} {...interaction}>
        <coneGeometry args={[0.16, 0.34, 12]} />
        <meshStandardMaterial
          color={secCat.primary}
          emissive={secCat.primary}
          emissiveIntensity={isHighlighted ? (isDark ? 1.5 : 0.55) : isDark ? 0.65 : 0.22}
        />
      </mesh>

      {/* Animated fiber packets */}
      {[0, 1, 2].map((idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            packetRefs.current[idx] = el;
          }}
          position={[-1.35, -0.02, 0]}
          raycast={() => null}
        >
          <sphereGeometry args={[0.095, 10, 10]} />
          <meshStandardMaterial
            color={cat.primary}
            emissive={cat.primary}
            emissiveIntensity={isDark ? 2.2 : 0.85}
          />
        </mesh>
      ))}

      {showLabels && (
        <SpatialTag position={[0.1, 0.68, 0.22]}>
          <div
            className="spatial-label"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isHighlighted ? cat.primary : cat.edge}`,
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
                  background: cat.primary,
                  display: 'inline-block',
                }}
              />
              <span>Private Net Slot</span>
              <span
                className="mono"
                style={{
                  fontSize: 9,
                  padding: '1px 4px',
                  borderRadius: 4,
                  background: secCat.badgeBg,
                  color: secCat.badgeText,
                }}
              >
                → Egress/Proxy
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              vmtap0 → veth → netns · MAC 02:00:00:00:00:02
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 10. Inner Stage (Mounted only when level === 'L3' so useFrame sleeps in L0-L2)
 * ========================================================================== */

const L3MicroVMStage: React.FC = () => {
  const theme = useAppStore((s) => s.theme);
  const showLabels = useAppStore((s) => s.showLabels);
  const tokens = THEME_TOKENS[theme];
  const isDark = theme === 'dark';

  const {
    activeEntities,
    activeFlows,
    effectiveWatermarkPct,
    balloonInflateRatio,
    reclaimState,
    statsPollingSec,
    dirtyBlocksMode,
  } = useActiveScenarioVisuals();

  // Reset cursor on unmount in case user leaves L3 while hovering a mesh
  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, []);

  const ublkFlowActive = activeFlows.has('l3-ublk-vmm') || activeFlows.has('l3-storage-vmm');
  const xfsFlowActive = activeFlows.has('l3-xfs-vmm') || activeFlows.has('l3-storage-vmm');
  const dartXfsFlowActive = activeFlows.has('l3-dart-xfs') || activeEntities.has('dart-p2p');
  const vmmKernelFlowActive = activeFlows.has('l3-vmm-kernel');
  const kernelExecdFlowActive = activeFlows.has('l3-kernel-execd');
  const memoryFlowActive = reclaimState !== 'idle';

  const guideHeight = DECK_SPECS.deck4.y - DECK_SPECS.deck1.y;
  const guideCenterY = (DECK_SPECS.deck4.y + DECK_SPECS.deck1.y) / 2;

  return (
    <group>
      {/* ===================== VERTICAL ALIGNMENT GUIDE RAILS ===================== */}
      {GUIDE_CORNERS.map(([gx, gz], idx) => (
        <mesh key={idx} position={[gx, guideCenterY, gz]} raycast={() => null}>
          <cylinderGeometry args={[0.018, 0.018, guideHeight, 6]} />
          <meshStandardMaterial
            color={tokens.scene.wireBase}
            transparent
            opacity={isDark ? 0.34 : 0.42}
            roughness={0.5}
          />
        </mesh>
      ))}

      {/* ===================== DECK 4: GUEST USERSPACE & EXECD (y = 4.2) ===================== */}
      <GlassDeck
        y={DECK_SPECS.deck4.y}
        size={DECK_SPECS.deck4.size}
        deckCode="DECK 04"
        deckTitle="Guest Userspace & Execd"
        accentCategory="dataplane"
        tokens={tokens}
        showLabels={showLabels}
      />

      <ArchBlock
        id="guest-execd"
        position={POS.guestExecd}
        size={POS.guestExecdSize}
        category="dataplane"
        title="execd & sandbox-init (sh)"
        subtitle="PID 1: /usr/local/sbin/sandbox-init → execd :44772"
        badgeText=":44772"
        scenarioActive={activeEntities.has('guest-execd')}
      >
        {/* Subtle internal workload sub-service strips (SSE / PTY / FS Watch / Agent) */}
        {[-1.1, -0.36, 0.38, 1.1].map((sx, idx) => (
          <mesh key={idx} position={[sx, POS.guestExecdSize[1] / 2 + 0.045, 0.32]} raycast={() => null}>
            <boxGeometry args={[0.56, 0.08, 2.7]} />
            <meshStandardMaterial
              color={
                idx === 3
                  ? tokens.categories.vm.primary
                  : tokens.categories.dataplane.primary
              }
              emissive={
                idx === 3
                  ? tokens.categories.vm.emissive
                  : tokens.categories.dataplane.emissive
              }
              emissiveIntensity={
                activeEntities.has('guest-execd') ? (isDark ? 0.95 : 0.35) : isDark ? 0.3 : 0.1
              }
              roughness={0.28}
            />
          </mesh>
        ))}
      </ArchBlock>

      <GuestMemoryArena
        balloonInflateRatio={balloonInflateRatio}
        reclaimState={reclaimState}
        effectiveWatermarkPct={effectiveWatermarkPct}
        scenarioActive={activeEntities.has('podcgroup-reclaimer') || activeEntities.has('guest-execd')}
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* ===================== DECK 3: GUEST LINUX KERNEL & VIRTIO (y = 2.0) ===================== */}
      <GlassDeck
        y={DECK_SPECS.deck3.y}
        size={DECK_SPECS.deck3.size}
        deckCode="DECK 03"
        deckTitle="Guest Linux Kernel & VirtIO"
        accentCategory="vm"
        tokens={tokens}
        showLabels={showLabels}
      />

      <ArchBlock
        id="guest-kernel-virtio"
        position={POS.guestKernel}
        size={POS.guestKernelSize}
        category="vm"
        title="Guest Linux Kernel"
        subtitle="ext4 · Page Cache · VirtIO Bus"
        badgeText="fsb-guest-control"
        labelOffset={[0, 0.72, -1.8]}
        scenarioActive={activeEntities.has('guest-kernel-virtio')}
      >
        <VirtioDriverModules
          reclaimState={reclaimState}
          dirtyBlocksMode={dirtyBlocksMode}
          kernelActive={activeEntities.has('guest-kernel-virtio')}
          tokens={tokens}
          showLabels={showLabels}
        />
      </ArchBlock>

      {/* ===================== DECK 2: FIRECRACKER VMM, JAILER & BALLOON (y = -0.3) ===================== */}
      <GlassDeck
        y={DECK_SPECS.deck2.y}
        size={DECK_SPECS.deck2.size}
        deckCode="DECK 02"
        deckTitle="Firecracker VMM · Jailer · Balloon"
        accentCategory="memory"
        tokens={tokens}
        showLabels={showLabels}
      />

      <JailerCage
        scenarioActive={activeEntities.has('jailer-cage')}
        tokens={tokens}
        showLabels={showLabels}
      />

      <ArchBlock
        id="firecracker-vmm"
        position={POS.firecrackerVmm}
        size={POS.firecrackerVmmSize}
        category="vm"
        title="Firecracker VMM"
        subtitle="v1.16/v1.17 · /dev/kvm · API Socket"
        badgeText="KVM"
        scenarioActive={activeEntities.has('firecracker-vmm')}
      >
        {/* Twin KVM vCPU execution cores + Unix API Socket port */}
        {[-1.15, 0.35].map((vx, idx) => (
          <mesh key={idx} position={[vx, POS.firecrackerVmmSize[1] / 2 + 0.05, -0.35]} raycast={() => null}>
            <boxGeometry args={[1.15, 0.1, 1.55]} />
            <meshStandardMaterial
              color={tokens.categories.vm.primary}
              emissive={tokens.categories.vm.emissive}
              emissiveIntensity={
                activeEntities.has('firecracker-vmm') ? (isDark ? 1.1 : 0.35) : isDark ? 0.32 : 0.1
              }
              roughness={0.28}
            />
            <Edges color={tokens.categories.vm.edge} />
          </mesh>
        ))}

        {/* API Unix Socket connector port facing the VirtIO Balloon chamber */}
        <mesh position={[POS.firecrackerVmmSize[0] / 2 + 0.08, 0.02, 0]} rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
          <cylinderGeometry args={[0.16, 0.16, 0.18, 16]} />
          <meshStandardMaterial
            color={tokens.categories.memory.primary}
            emissive={tokens.categories.memory.emissive}
            emissiveIntensity={memoryFlowActive ? (isDark ? 1.4 : 0.5) : isDark ? 0.45 : 0.15}
            roughness={0.25}
          />
        </mesh>
      </ArchBlock>

      <VirtioBalloonChamber
        balloonInflateRatio={balloonInflateRatio}
        reclaimState={reclaimState}
        statsPollingSec={statsPollingSec}
        scenarioActive={activeEntities.has('podcgroup-reclaimer') || activeEntities.has('firecracker-vmm')}
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* ===================== DECK 1: OVERLAYBD, XFS REFLINK & PRIVATE NET (y = -3.1) ===================== */}
      <GlassDeck
        y={DECK_SPECS.deck1.y}
        size={DECK_SPECS.deck1.size}
        deckCode="DECK 01"
        deckTitle="OCI OverlayBD | Native S3 XFS | vmtap0"
        accentCategory="storage"
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* Left Zone: Path A — OCI / OverlayBD 4-layer stack + /dev/ublkb* (independent of DART) */}
      <OverlayBDStack
        dirtyBlocksMode={dirtyBlocksMode}
        scenarioActive={activeEntities.has('overlaybd-ublkd')}
        tokens={tokens}
        showLabels={showLabels}
      />

      <ArchBlock
        id="host-ublk-devices"
        position={POS.ublkBridge}
        size={POS.ublkBridgeSize}
        category="storage"
        title="/dev/ublkb*"
        subtitle="io_uring · OCI 1MiB · USER_RECOVERY"
        compactLabel
        scenarioActive={activeEntities.has('host-ublk-devices')}
      />

      {/* Right-Rear Zone: Path B — Native S3 DART P2P 4MiB -> XFS Reflink COW (FICLONE) */}
      <DartChunkCluster
        scenarioActive={activeEntities.has('dart-p2p')}
        storageFlowActive={dartXfsFlowActive}
        tokens={tokens}
        showLabels={showLabels}
      />

      <XfsReflinkCowMap
        dirtyBlocksMode={dirtyBlocksMode}
        scenarioActive={activeEntities.has('host-xfs-reflink')}
        storageFlowActive={xfsFlowActive}
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* Right-Front Zone: Private Network Slot (vmtap0 -> veth -> netns) */}
      <PrivateNetSlot
        scenarioActive={activeEntities.has('prewarmed-net-slots')}
        netFlowActive={vmmKernelFlowActive}
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* ===================== INTER-DECK & INTRA-DECK OPTICAL CONDUITS ===================== */}
      {/* Path A (OCI): /dev/ublkb* <-> OverlayBD -> Deck 2 Firecracker VMM */}
      <DataConduit
        from={CONDUIT_ANCHORS.ublkToObdFrom}
        to={CONDUIT_ANCHORS.ublkToObdTo}
        category="storage"
        arcHeight={0.22}
        bidirectional
        active={ublkFlowActive || activeEntities.has('host-ublk-devices')}
        pulseCount={2}
        radius={0.038}
      />
      <DataConduit
        from={CONDUIT_ANCHORS.obdToVmmFrom}
        to={CONDUIT_ANCHORS.obdToVmmTo}
        category="storage"
        arcHeight={0}
        bidirectional
        active={ublkFlowActive}
        pulseCount={3}
        radius={0.048}
      />

      {/* Path B (Native S3): DART P2P 4MiB -> XFS Reflink -> Perimeter-Routed to Deck 2 VMM (V-07) */}
      <DataConduit
        from={CONDUIT_ANCHORS.dartToXfsFrom}
        to={CONDUIT_ANCHORS.dartToXfsTo}
        category="network"
        arcHeight={0.18}
        active={dartXfsFlowActive}
        pulseCount={2}
        radius={0.036}
      />
      <DataConduit
        from={CONDUIT_ANCHORS.xfsToVmmFrom}
        to={CONDUIT_ANCHORS.xfsToVmmTo}
        waypoints={CONDUIT_ANCHORS.xfsToVmmWaypoints}
        category="storage"
        bidirectional
        active={xfsFlowActive}
        pulseCount={3}
        radius={0.044}
      />

      {/* Private Net Slot (vmtap0) -> Perimeter-Routed to Deck 2 Jailer / VMM (V-07) */}
      <DataConduit
        from={CONDUIT_ANCHORS.netToJailerFrom}
        to={CONDUIT_ANCHORS.netToJailerTo}
        waypoints={CONDUIT_ANCHORS.netToJailerWaypoints}
        category="network"
        bidirectional
        active={vmmKernelFlowActive}
        pulseCount={3}
        radius={0.044}
      />

      {/* Deck 2 Firecracker API Socket -> VirtIO Balloon */}
      <DataConduit
        from={CONDUIT_ANCHORS.vmmToBalloonFrom}
        to={CONDUIT_ANCHORS.vmmToBalloonTo}
        category="memory"
        arcHeight={0.16}
        bidirectional
        active={vmmKernelFlowActive || memoryFlowActive}
        pulseCount={3}
        radius={0.04}
      />

      {/* Deck 2 Firecracker VMM -> Deck 3 Guest Kernel (virtio-blk, vsock, virtio-net) */}
      <DataConduit
        from={CONDUIT_ANCHORS.vmmToKernelBlkFrom}
        to={CONDUIT_ANCHORS.vmmToKernelBlkTo}
        category="vm"
        arcHeight={0}
        bidirectional
        active={vmmKernelFlowActive || ublkFlowActive || xfsFlowActive}
        pulseCount={3}
        radius={0.045}
      />
      <DataConduit
        from={CONDUIT_ANCHORS.vmmToKernelVsockFrom}
        to={CONDUIT_ANCHORS.vmmToKernelVsockTo}
        category="vm"
        arcHeight={0}
        bidirectional
        active={vmmKernelFlowActive}
        pulseCount={3}
        radius={0.044}
      />
      <DataConduit
        from={CONDUIT_ANCHORS.vmmToKernelNetFrom}
        to={CONDUIT_ANCHORS.vmmToKernelNetTo}
        category="network"
        arcHeight={0.1}
        bidirectional
        active={vmmKernelFlowActive}
        pulseCount={2}
        radius={0.038}
      />

      {/* Deck 2 VirtIO Balloon -> Deck 3 Guest Kernel (virtio-balloon) */}
      <DataConduit
        from={CONDUIT_ANCHORS.balloonToKernelFrom}
        to={CONDUIT_ANCHORS.balloonToKernelTo}
        category="memory"
        arcHeight={0}
        bidirectional
        active={vmmKernelFlowActive || memoryFlowActive}
        pulseCount={3}
        radius={0.048}
      />

      {/* Deck 3 Guest Kernel -> Deck 4 Execd & Guest RAM Arena */}
      <DataConduit
        from={CONDUIT_ANCHORS.kernelToExecdFrom}
        to={CONDUIT_ANCHORS.kernelToExecdTo}
        category="dataplane"
        arcHeight={0}
        bidirectional
        active={kernelExecdFlowActive}
        pulseCount={3}
        radius={0.048}
      />
      <DataConduit
        from={CONDUIT_ANCHORS.kernelToRamFrom}
        to={CONDUIT_ANCHORS.kernelToRamTo}
        category="memory"
        arcHeight={0}
        bidirectional
        active={kernelExecdFlowActive || memoryFlowActive}
        pulseCount={4}
        radius={0.048}
      />
    </group>
  );
};

export const L3MicroVMScene: React.FC = () => {
  const level = useAppStore((s) => s.level);
  if (level !== 'L3') return null;
  return <L3MicroVMStage />;
};
