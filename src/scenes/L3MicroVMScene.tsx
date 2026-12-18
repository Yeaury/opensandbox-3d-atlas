import React, { useEffect } from 'react';
import { L3_DECK_Y } from '../schema/spatial';
import { THEME_TOKENS } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import { DataConduit } from '../primitives/DataConduit';
import { ModelAssetSlot } from '../primitives/ModelAssetSlot';
import {
  DimmRamRack,
  ExecdInitBay,
  FirecrackerFlameCore,
  GlassDeckV2,
  IndustrialBalloon,
  L3DartHexCluster,
  L3PrivateNetSlot,
  L3UblkRingBridge,
  L3XfsPlatterCowDeck,
  LaserJailerCage,
  OverlaybdWaferStack,
  VirtioPcieDeck,
} from '../models/microvm';

type Vec3 = [number, number, number];

/* ============================================================================
 * Frozen L3 Spatial Coordinates & Perimeter-Routed Orthogonal Bus Anchors
 * Module constants prevent DataConduit TubeGeometry churn on React renders.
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
  ramArena: [1.85, 4.95, 0] as Vec3,
  ramArenaSize: [4.8, 1.25, 4.4] as Vec3,

  guestKernel: [0, 2.58, 0] as Vec3,
  guestKernelSize: [8.6, 0.95, 4.8] as Vec3,

  jailerCage: [-1.5, 0.48, 0] as Vec3,
  jailerCageSize: [5.8, 1.65, 5.2] as Vec3,
  firecrackerVmm: [-1.7, 0.42, 0] as Vec3,
  firecrackerVmmSize: [4.6, 1.25, 4.0] as Vec3,
  balloonAnchor: [3.0, 0.55, 0] as Vec3,

  // Deck 1 components strictly lifted >= +0.04 above deck top (-3.01) -> ZERO Z-fighting!
  overlaybdStack: [-3.1, -2.2, -0.6] as Vec3,
  ublkBridge: [-3.1, -2.52, 2.3] as Vec3,
  ublkBridgeSize: [2.5, 0.72, 1.45] as Vec3,
  dartCluster: [0.5, -2.5, -1.4] as Vec3,
  xfsReflink: [3.2, -2.5, -1.4] as Vec3,
  privateNetSlot: [2.65, -2.5, 1.85] as Vec3,
};

const CONDUIT_ANCHORS = {
  // Deck 1 Path A (OCI / OverlayBD ONLY — strictly independent of DART!): /dev/ublkb* <-> OverlayBD
  ublkToObdFrom: [-3.1, -2.18, 1.56] as Vec3,
  ublkToObdTo: [-3.1, -2.02, 1.28] as Vec3,

  // Deck 1 Path B (Native S3 ONLY — strictly independent of OverlayBD!): DART P2P 4MiB -> XFS Reflink
  dartToXfsFrom: [1.28, -2.42, -1.4] as Vec3,
  dartToXfsTo: [1.92, -2.42, -1.4] as Vec3,

  // Deck 1 -> Deck 2 strictly orthogonal perimeter-routed vertical buses (V-07: ZERO diagonal deck piercing!)
  obdToVmmFrom: [-3.1, -1.48, -0.55] as Vec3,
  obdToVmmTo: [-3.1, -0.22, -0.55] as Vec3,

  xfsToVmmFrom: [2.9, -1.85, -2.65] as Vec3,
  xfsToVmmWaypoints: [
    [2.9, -1.02, -2.65] as Vec3,
    [-0.55, -1.02, -2.65] as Vec3,
    [-0.55, -1.02, -1.55] as Vec3,
  ],
  xfsToVmmTo: [-0.55, -0.22, -1.55] as Vec3,

  netToJailerFrom: [1.25, -2.35, 1.85] as Vec3,
  netToJailerWaypoints: [
    [0.35, -2.35, 1.85] as Vec3,
    [0.35, -2.35, 2.55] as Vec3,
    [0.35, -0.95, 2.55] as Vec3,
    [0.35, -0.95, 1.65] as Vec3,
  ],
  netToJailerTo: [0.35, -0.22, 1.65] as Vec3,

  // Deck 2 horizontal Unix API Socket: Firecracker VMM -> Industrial VirtIO Balloon
  vmmToBalloonFrom: [0.68, 0.44, 0] as Vec3,
  vmmToBalloonTo: [1.65, 0.44, 0] as Vec3,

  // Deck 2 -> Deck 3 orthogonal vertical buses aligned cleanly to the 4 VirtIO PCIe slots
  vmmToKernelBlkFrom: [-2.95, 1.06, -0.15] as Vec3,
  vmmToKernelBlkTo: [-2.95, 2.08, -0.15] as Vec3,

  vmmToKernelVsockFrom: [-1.0, 1.06, 0.05] as Vec3,
  vmmToKernelVsockTo: [-1.0, 2.08, 0.05] as Vec3,

  vmmToKernelNetFrom: [0.35, 1.06, 0.55] as Vec3,
  vmmToKernelNetWaypoints: [
    [0.35, 1.56, 0.55] as Vec3,
    [0.95, 1.56, 0.35] as Vec3,
  ],
  vmmToKernelNetTo: [0.95, 2.08, 0.35] as Vec3,

  balloonToKernelFrom: [2.95, 1.84, 0] as Vec3,
  balloonToKernelTo: [2.95, 2.08, 0] as Vec3,

  // Deck 3 -> Deck 4 crisp vertical optical buses
  kernelToExecdFrom: [-2.7, 3.08, 0] as Vec3,
  kernelToExecdTo: [-2.7, 4.32, 0] as Vec3,

  kernelToRamFrom: [2.35, 3.08, 0] as Vec3,
  kernelToRamTo: [2.35, 4.32, 0] as Vec3,
};

const GUIDE_CORNERS: Array<[number, number]> = [
  [-4.55, -2.95],
  [4.55, -2.95],
  [-4.55, 2.95],
  [4.55, 2.95],
];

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

  const ublkFlowActive = activeFlows.has('l3-ublk-vmm');
  const xfsFlowActive = activeFlows.has('l3-xfs-vmm');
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

      {/* ===================== DECK 04: GUEST USERSPACE — sandbox-init / execd & DIMM RAM ===================== */}
      <GlassDeckV2
        y={DECK_SPECS.deck4.y}
        size={DECK_SPECS.deck4.size}
        deckCode="DECK 04"
        deckTitle="Guest Userspace & DIMM RAM"
        deckScope="deck4"
        accentCategory="dataplane"
        tokens={tokens}
        showLabels={showLabels}
      />

      <ExecdInitBay
        position={POS.guestExecd}
        size={POS.guestExecdSize}
        scenarioActive={activeEntities.has('guest-execd')}
        tokens={tokens}
        showLabels={showLabels}
      />

      <DimmRamRack
        position={POS.ramArena}
        size={POS.ramArenaSize}
        balloonInflateRatio={balloonInflateRatio}
        reclaimState={reclaimState}
        effectiveWatermarkPct={effectiveWatermarkPct}
        scenarioActive={activeEntities.has('podcgroup-reclaimer') || activeEntities.has('guest-execd')}
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* ===================== DECK 03: GUEST LINUX KERNEL & 4 VIRTIO PCIe CARDS ===================== */}
      <GlassDeckV2
        y={DECK_SPECS.deck3.y}
        size={DECK_SPECS.deck3.size}
        deckCode="DECK 03"
        deckTitle="Guest Linux Kernel & VirtIO"
        deckScope="deck3"
        accentCategory="vm"
        tokens={tokens}
        showLabels={showLabels}
      />

      <VirtioPcieDeck
        position={POS.guestKernel}
        size={POS.guestKernelSize}
        reclaimState={reclaimState}
        dirtyBlocksMode={dirtyBlocksMode}
        scenarioActive={activeEntities.has('guest-kernel-virtio')}
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* ===================== DECK 02: ULTRA-FINE JAILER, FIRECRACKER FLAME CORE & BALLOON ===================== */}
      <GlassDeckV2
        y={DECK_SPECS.deck2.y}
        size={DECK_SPECS.deck2.size}
        deckCode="DECK 02"
        deckTitle="Firecracker VMM · Jailer · Balloon"
        deckScope="deck2"
        accentCategory="memory"
        tokens={tokens}
        showLabels={showLabels}
      />

      <LaserJailerCage
        position={POS.jailerCage}
        size={POS.jailerCageSize}
        scenarioActive={activeEntities.has('jailer-cage')}
        tokens={tokens}
        showLabels={showLabels}
      />

      <ModelAssetSlot assetKey="hero-firecracker-flame-core">
        <FirecrackerFlameCore
          position={POS.firecrackerVmm}
          size={POS.firecrackerVmmSize}
          scenarioActive={activeEntities.has('firecracker-vmm')}
          memoryFlowActive={memoryFlowActive}
          tokens={tokens}
          showLabels={showLabels}
        />
      </ModelAssetSlot>

      <IndustrialBalloon
        anchor={POS.balloonAnchor}
        balloonInflateRatio={balloonInflateRatio}
        reclaimState={reclaimState}
        statsPollingSec={statsPollingSec}
        scenarioActive={activeEntities.has('podcgroup-reclaimer') || activeEntities.has('firecracker-vmm')}
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* ===================== DECK 01: DUAL-TRACK STORAGE (OCI vs NATIVE S3) & vmtap0 NET ===================== */}
      <GlassDeckV2
        y={DECK_SPECS.deck1.y}
        size={DECK_SPECS.deck1.size}
        deckCode="DECK 01"
        deckTitle="OCI OverlayBD | Native S3 XFS | vmtap0"
        deckScope="deck1"
        accentCategory="storage"
        tokens={tokens}
        showLabels={showLabels}
        showTrackDivider
      />

      {/* Left Track: Path A — OCI / OverlayBD 4-Layer Octagonal Wafer Stack + /dev/ublkb* (NO DART link!) */}
      <OverlaybdWaferStack
        position={POS.overlaybdStack}
        dirtyBlocksMode={dirtyBlocksMode}
        scenarioActive={activeEntities.has('overlaybd-ublkd')}
        tokens={tokens}
        showLabels={showLabels}
      />

      <L3UblkRingBridge
        position={POS.ublkBridge}
        size={POS.ublkBridgeSize}
        scenarioActive={activeEntities.has('host-ublk-devices')}
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* Right-Rear Track: Path B — Native S3 DART Honeycomb -> XFS Reflink Multi-Platter Disks (FICLONE) */}
      <L3DartHexCluster
        position={POS.dartCluster}
        scenarioActive={activeEntities.has('dart-p2p')}
        storageFlowActive={dartXfsFlowActive}
        tokens={tokens}
        showLabels={showLabels}
      />

      <L3XfsPlatterCowDeck
        position={POS.xfsReflink}
        dirtyBlocksMode={dirtyBlocksMode}
        scenarioActive={activeEntities.has('host-xfs-reflink')}
        storageFlowActive={xfsFlowActive}
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* Right-Front Track: Private Network Slot (vmtap0 -> veth -> netns) */}
      <L3PrivateNetSlot
        position={POS.privateNetSlot}
        scenarioActive={activeEntities.has('prewarmed-net-slots')}
        netFlowActive={vmmKernelFlowActive}
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* ===================== INTER-DECK & INTRA-DECK ORTHOGONAL OPTICAL BUSES ===================== */}
      {/* Path A (OCI): /dev/ublkb* <-> OverlayBD -> Vertical Column to Deck 2 Firecracker VMM */}
      <DataConduit
        from={CONDUIT_ANCHORS.ublkToObdFrom}
        to={CONDUIT_ANCHORS.ublkToObdTo}
        mode="orthogonal"
        category="storage"
        arcHeight={0.14}
        bidirectional
        active={ublkFlowActive || activeEntities.has('host-ublk-devices')}
        pulseCount={2}
        radius={0.036}
      />
      <DataConduit
        from={CONDUIT_ANCHORS.obdToVmmFrom}
        to={CONDUIT_ANCHORS.obdToVmmTo}
        mode="orthogonal"
        category="storage"
        arcHeight={0}
        bidirectional
        active={ublkFlowActive}
        pulseCount={3}
        radius={0.044}
      />

      {/* Path B (Native S3): DART P2P 4MiB -> XFS Reflink -> Rear Perimeter Orthogonal Bus to Deck 2 VMM */}
      <DataConduit
        from={CONDUIT_ANCHORS.dartToXfsFrom}
        to={CONDUIT_ANCHORS.dartToXfsTo}
        mode="orthogonal"
        category="network"
        arcHeight={0.1}
        active={dartXfsFlowActive}
        pulseCount={2}
        radius={0.034}
      />
      <DataConduit
        from={CONDUIT_ANCHORS.xfsToVmmFrom}
        to={CONDUIT_ANCHORS.xfsToVmmTo}
        waypoints={CONDUIT_ANCHORS.xfsToVmmWaypoints}
        mode="orthogonal"
        category="storage"
        bidirectional
        active={xfsFlowActive}
        pulseCount={3}
        radius={0.04}
      />

      {/* Private Net Slot (vmtap0) -> Front Perimeter Orthogonal Bus to Deck 2 Jailer / VMM */}
      <DataConduit
        from={CONDUIT_ANCHORS.netToJailerFrom}
        to={CONDUIT_ANCHORS.netToJailerTo}
        waypoints={CONDUIT_ANCHORS.netToJailerWaypoints}
        mode="orthogonal"
        category="network"
        bidirectional
        active={vmmKernelFlowActive}
        pulseCount={3}
        radius={0.04}
      />

      {/* Deck 2 Firecracker API Socket -> VirtIO Balloon */}
      <DataConduit
        from={CONDUIT_ANCHORS.vmmToBalloonFrom}
        to={CONDUIT_ANCHORS.vmmToBalloonTo}
        mode="orthogonal"
        category="memory"
        arcHeight={0}
        bidirectional
        active={vmmKernelFlowActive || memoryFlowActive}
        pulseCount={3}
        radius={0.038}
      />

      {/* Deck 2 Firecracker VMM -> Deck 3 Guest Kernel (virtio-blk, vsock, virtio-net) */}
      <DataConduit
        from={CONDUIT_ANCHORS.vmmToKernelBlkFrom}
        to={CONDUIT_ANCHORS.vmmToKernelBlkTo}
        mode="orthogonal"
        category="vm"
        arcHeight={0}
        bidirectional
        active={vmmKernelFlowActive || ublkFlowActive || xfsFlowActive}
        pulseCount={3}
        radius={0.042}
      />
      <DataConduit
        from={CONDUIT_ANCHORS.vmmToKernelVsockFrom}
        to={CONDUIT_ANCHORS.vmmToKernelVsockTo}
        mode="orthogonal"
        category="vm"
        arcHeight={0}
        bidirectional
        active={vmmKernelFlowActive}
        pulseCount={3}
        radius={0.04}
      />
      <DataConduit
        from={CONDUIT_ANCHORS.vmmToKernelNetFrom}
        to={CONDUIT_ANCHORS.vmmToKernelNetTo}
        waypoints={CONDUIT_ANCHORS.vmmToKernelNetWaypoints}
        mode="orthogonal"
        category="network"
        bidirectional
        active={vmmKernelFlowActive}
        pulseCount={2}
        radius={0.036}
      />

      {/* Deck 2 VirtIO Balloon -> Deck 3 Guest Kernel (virtio-balloon) */}
      <DataConduit
        from={CONDUIT_ANCHORS.balloonToKernelFrom}
        to={CONDUIT_ANCHORS.balloonToKernelTo}
        mode="orthogonal"
        category="memory"
        arcHeight={0}
        bidirectional
        active={vmmKernelFlowActive || memoryFlowActive}
        pulseCount={3}
        radius={0.044}
      />

      {/* Deck 3 Guest Kernel -> Deck 4 Execd & DIMM RAM Arena */}
      <DataConduit
        from={CONDUIT_ANCHORS.kernelToExecdFrom}
        to={CONDUIT_ANCHORS.kernelToExecdTo}
        mode="orthogonal"
        category="dataplane"
        arcHeight={0}
        bidirectional
        active={kernelExecdFlowActive}
        pulseCount={3}
        radius={0.044}
      />
      <DataConduit
        from={CONDUIT_ANCHORS.kernelToRamFrom}
        to={CONDUIT_ANCHORS.kernelToRamTo}
        mode="orthogonal"
        category="memory"
        arcHeight={0}
        bidirectional
        active={kernelExecdFlowActive || memoryFlowActive}
        pulseCount={4}
        radius={0.044}
      />
    </group>
  );
};

export const L3MicroVMScene: React.FC = () => {
  const level = useAppStore((s) => s.level);
  if (level !== 'L3') return null;
  return <L3MicroVMStage />;
};
