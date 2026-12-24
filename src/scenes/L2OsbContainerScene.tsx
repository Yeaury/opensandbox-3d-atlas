import React from 'react';
import { Edges, RoundedBox } from '@react-three/drei';
import { DataConduit } from '../primitives/DataConduit';
import { SpatialTag } from '../primitives/SpatialTag';
import { THEME_TOKENS } from '../theme/tokens';
import { anodizedMetalProps } from '../theme/materials';
import { useAppStore } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import { K8sOperatorTower } from '../models/control/K8sOperatorTower';
import {
  DissectedContainerPodShell,
  GroundedSteelGantry,
  K8sSnapshotBay,
  OciRegistrySiloDeck,
  OsbPodExecdUnit,
  PoolWarmBufferRack,
  SidecarEgressUnit,
  TaskExecutorUnit,
} from '../models/osb/OsbContainerModels';

type Vec3 = [number, number, number];

/* ============================================================================
 * Module-level frozen coordinates & orthogonal conduits (ZERO per-render allocs!)
 * Stage floor top surface: y = -1.48
 * Rear gantry platform top surfaces: y = +2.43
 * ========================================================================== */
const POS = {
  floor: [0, -1.6, 0] as Vec3,
  floorSize: [20.4, 0.24, 11.4] as Vec3, // top surface y = -1.48

  // Two grounded rear steel gantry frames (ZERO floating upper modules!)
  leftGantry: [-6.4, 0, -3.6] as Vec3,
  rightGantry: [6.4, 0, -3.6] as Vec3,

  // Elevated modules seated FLUSH on gantry platforms (y_bottom = 2.43)
  operatorTower: [-6.4, 3.08, -3.6] as Vec3,
  operatorTowerSize: [4.1, 1.3, 2.0] as Vec3,
  operatorLabelOffset: [0, 1.15, -0.25] as Vec3,

  registryDeck: [6.4, 3.23, -3.6] as Vec3,
  registryDeckSize: [4.0, 1.6, 2.3] as Vec3,

  // Three main grounded bays seated FLUSH on floor top (y_bottom = -1.48)
  poolRack: [-6.4, 0.22, 0.55] as Vec3,
  poolRackSize: [5.2, 3.4, 5.4] as Vec3,

  containerPod: [0.0, 0.67, 0.35] as Vec3,
  containerPodSize: [5.8, 4.3, 6.2] as Vec3,

  // Bespoke internal Pod chambers (local to containerPod; grounded on Pod PCB floor & stepped terrace)
  execdLocal: [-1.25, -0.52, -0.55] as Vec3,
  execdSize: [2.35, 1.75, 2.35] as Vec3,

  taskExecLocal: [1.25, -0.52, -0.55] as Vec3,
  taskExecSize: [2.35, 1.75, 2.35] as Vec3,

  egressLocal: [0.0, -1.08, 1.72] as Vec3,
  egressSize: [4.75, 1.42, 1.85] as Vec3,

  snapshotBay: [6.4, 0.22, 0.55] as Vec3,
  snapshotBaySize: [5.2, 3.4, 5.4] as Vec3,

  crownBanner: [0, 4.62, -4.6] as Vec3,
};

const CONDUIT = {
  // Left Rear Gantry K8sOperatorTower -> Left Bay PoolWarmBufferRack
  opToPoolFrom: [-6.4, 2.35, -2.5] as Vec3,
  opToPoolWaypoints: [
    [-6.4, 2.02, -2.5] as Vec3,
    [-6.4, 2.02, -1.95] as Vec3,
  ],
  opToPoolTo: [-6.4, 1.82, -1.95] as Vec3,

  // Left Bay PoolWarmBufferRack (Slot 3 slide rails) -> Center DissectedContainerPodShell
  poolToPodFrom: [-3.76, -0.25, 0.97] as Vec3,
  poolToPodWaypoints: [
    [-3.32, -0.25, 0.97] as Vec3,
    [-3.32, -0.25, 0.35] as Vec3,
  ],
  poolToPodTo: [-2.88, -0.25, 0.35] as Vec3,

  // In-Pod: TaskExecutorUnit (:5758) <-> OsbPodExecdUnit (nsenter cross-chamber link)
  taskToExecdFrom: [0.58, 0.36, -0.38] as Vec3,
  taskToExecdTo: [-0.58, 0.36, -0.38] as Vec3,

  // In-Pod: OsbPodExecdUnit (:44772) -> SidecarEgressUnit (shared Pod netns)
  execdToEgressFrom: [-0.57, -0.43, 0.68] as Vec3,
  execdToEgressWaypoints: [[-0.57, -0.68, 1.05] as Vec3],
  execdToEgressTo: [-0.57, -0.68, 1.38] as Vec3,

  // Center Pod -> Right Bay K8sSnapshotBay (containerd.sock / QMP manifold)
  podToSnapFrom: [2.88, -0.98, 0.35] as Vec3,
  podToSnapWaypoints: [
    [3.34, -0.98, 0.35] as Vec3,
    [3.34, -0.98, 0.2] as Vec3,
  ],
  podToSnapTo: [3.82, -0.98, 0.2] as Vec3,

  // Right Bay K8sSnapshotBay (image-committer riser) -> Right Rear Gantry OciRegistrySiloDeck
  snapToRegFrom: [6.4, 1.12, -0.87] as Vec3,
  snapToRegWaypoints: [
    [6.4, 2.04, -0.87] as Vec3,
    [6.4, 2.04, -2.55] as Vec3,
  ],
  snapToRegTo: [6.4, 2.48, -2.55] as Vec3,
};

const BAY_PLATES: Array<{ x: number; w: number; label: string }> = [
  { x: -6.4, w: 5.8, label: 'pool' },
  { x: 0.0, w: 6.2, label: 'pod' },
  { x: 6.4, w: 5.8, label: 'snapshot' },
];

const GANTRY_FOOTPLATES: Array<{ x: number; w: number; d: number; label: string }> = [
  { x: -6.4, w: 4.8, d: 2.5, label: 'left-gantry-pad' },
  { x: 6.4, w: 4.8, d: 2.9, label: 'right-gantry-pad' },
];

/**
 * `L2-OSB` Independent Workbench (v3 Industrial CAD Recast):
 * Pure Kubernetes Container Runtime, Pre-warmed Pool & Node Snapshot Architecture
 * (Zero FastSandbox required; Docker standalone stays strictly in L0).
 * Every upper module is grounded on bolted steel H-column gantries, and every
 * interactive component features a bespoke, unmistakable multi-part silhouette.
 */
export const L2OsbContainerScene: React.FC = () => {
  const theme = useAppStore((s) => s.theme);
  const showLabels = useAppStore((s) => s.showLabels);
  const tokens = THEME_TOKENS[theme];
  const { hasActiveScenario, activeEntities, activeFlows, egressVerdict } = useActiveScenarioVisuals();

  const dimInactive = (flowKey: string) => hasActiveScenario && !activeFlows.has(flowKey);

  return (
    <group>
      {/* ===================== STAGE FLOOR PLINTH & 3 BAY ALIGNMENT PLATES ===================== */}
      <RoundedBox
        args={POS.floorSize}
        radius={0.07}
        smoothness={3}
        position={POS.floor}
        receiveShadow
        raycast={() => null}
      >
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
        <Edges color={tokens.materials.chamferEdge} threshold={20} />
      </RoundedBox>

      {/* 3 Embedded Brushed Bay Steel Plates (y = -1.46, depth = 7.6) */}
      {BAY_PLATES.map((bay) => (
        <mesh key={bay.label} position={[bay.x, -1.46, 0.55]} receiveShadow raycast={() => null}>
          <boxGeometry args={[bay.w, 0.03, 7.6]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
      ))}

      {/* 2 Rear Gantry Structural Foundation Pads flush at y = -1.46 */}
      {GANTRY_FOOTPLATES.map((pad) => (
        <mesh key={pad.label} position={[pad.x, -1.46, -3.6]} receiveShadow raycast={() => null}>
          <boxGeometry args={[pad.w, 0.03, pad.d]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
      ))}

      {/* Front & Rear Slim Architectural Floor Trim Strips */}
      {[-5.35, 5.28].map((fz, idx) => (
        <mesh key={idx} position={[0, -1.465, fz]} receiveShadow raycast={() => null}>
          <boxGeometry args={[19.2, 0.02, 0.14]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
      ))}

      {/* Stage Crown Banner */}
      {showLabels && (
        <SpatialTag
          position={POS.crownBanner}
          accentColor={tokens.categories.control.primary}
          scope="deck4"
          noLeader
          visible
          zIndex={10}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${tokens.categories.control.primary}`,
              color: tokens.categories.control.primary,
            }}
          >
            <div className="spatial-label-title">
              OSB 纯 K8s 容器与 Pool 预热池全景 · 零 FastSandbox 独立运行路线
            </div>
          </div>
        </SpatialTag>
      )}

      {/* ===================== TWO GROUNDED REAR STEEL GANTRY FRAMES (ZERO FLOATING!) ===================== */}
      <GroundedSteelGantry
        position={POS.leftGantry}
        deckWidth={4.4}
        deckDepth={2.2}
        floorY={-1.48}
        deckTopY={2.43}
        accentColor={tokens.categories.control.primary}
        tokens={tokens}
        riserActive={activeEntities.has('osb-k8s-operator') || activeFlows.has('osb-pool-to-pod')}
      />

      <GroundedSteelGantry
        position={POS.rightGantry}
        deckWidth={4.4}
        deckDepth={2.6}
        floorY={-1.48}
        deckTopY={2.43}
        accentColor={tokens.categories.storage.primary}
        tokens={tokens}
        riserPort
        riserActive={activeEntities.has('artifact-registry') || activeFlows.has('osb-snap-to-registry')}
      />

      {/* ===================== LEFT BAY (deck4): K8s Operator Tower + Open-Skylight Pool Warm Buffer ===================== */}
      <K8sOperatorTower
        id="osb-k8s-operator"
        position={POS.operatorTower}
        size={POS.operatorTowerSize}
        category="control"
        title="OSB K8s Operator"
        subtitle="BatchSandbox · Pool · AgentSandbox · gVisor/Kata"
        badgeText="3 Reconcilers"
        labelScope="deck4"
        labelVisible={showLabels}
        labelOffset={POS.operatorLabelOffset}
        scenarioActive={activeEntities.has('osb-k8s-operator')}
      />

      <PoolWarmBufferRack
        position={POS.poolRack}
        size={POS.poolRackSize}
        scenarioActive={activeEntities.has('osb-k8s-pool')}
        allocatingActive={activeFlows.has('osb-pool-to-pod')}
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* ===================== CENTER BAY (deck3): Dissected Container Sandbox Pod + 4 Bespoke Chambers ===================== */}
      <DissectedContainerPodShell
        position={POS.containerPod}
        size={POS.containerPodSize}
        scenarioActive={activeEntities.has('container-sandbox-pod')}
        tokens={tokens}
        showLabels={showLabels}
      >
        {/* Unit 2 (Rear-Left): Main Container `sandbox + execd` */}
        <OsbPodExecdUnit
          position={POS.execdLocal}
          size={POS.execdSize}
          scenarioActive={activeEntities.has('guest-execd')}
          tokens={tokens}
          showLabels={showLabels}
        />

        {/* Unit 3 (Rear-Right): Pooled `task-executor` (:5758 + nsenter probe arm) */}
        <TaskExecutorUnit
          position={POS.taskExecLocal}
          size={POS.taskExecSize}
          scenarioActive={activeEntities.has('osb-task-executor')}
          nsenterActive={activeFlows.has('osb-task-to-pod')}
          tokens={tokens}
          showLabels={showLabels}
        />

        {/* Unit 4 (Front): Full-Feature Per-Pod Egress Sidecar (Firewall + Bank Vault + ScanFence Radar) */}
        <SidecarEgressUnit
          position={POS.egressLocal}
          size={POS.egressSize}
          scenarioActive={activeEntities.has('osb-sidecar-egress')}
          egressVerdict={egressVerdict}
          tokens={tokens}
          showLabels={showLabels}
        />
      </DissectedContainerPodShell>

      {/* ===================== RIGHT BAY (deck2): Node Snapshot Toolchain + Elevated OCI Registry Silos ===================== */}
      <K8sSnapshotBay
        position={POS.snapshotBay}
        size={POS.snapshotBaySize}
        scenarioActive={activeEntities.has('osb-k8s-snapshot')}
        pushingActive={activeFlows.has('osb-snap-to-registry')}
        tokens={tokens}
        showLabels={showLabels}
      />

      <OciRegistrySiloDeck
        position={POS.registryDeck}
        size={POS.registryDeckSize}
        scenarioActive={activeEntities.has('artifact-registry')}
        uploadingActive={activeFlows.has('osb-snap-to-registry')}
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* ===================== FROZEN ORTHOGONAL DATA CONDUITS ===================== */}
      {/* 1. Operator -> Pool */}
      <DataConduit
        from={CONDUIT.opToPoolFrom}
        to={CONDUIT.opToPoolTo}
        waypoints={CONDUIT.opToPoolWaypoints}
        mode="orthogonal"
        category="control"
        radius={0.048}
        pulseCount={3}
        active={activeFlows.has('osb-pool-to-pod')}
        dimmed={dimInactive('osb-pool-to-pod')}
      />

      {/* 2. Pool -> Container Pod */}
      <DataConduit
        from={CONDUIT.poolToPodFrom}
        to={CONDUIT.poolToPodTo}
        waypoints={CONDUIT.poolToPodWaypoints}
        mode="orthogonal"
        category="control"
        radius={0.056}
        pulseCount={4}
        active={activeFlows.has('osb-pool-to-pod')}
        dimmed={dimInactive('osb-pool-to-pod')}
      />

      {/* 3. TaskExecutor <-> Execd (nsenter cross-chamber link) */}
      <DataConduit
        from={CONDUIT.taskToExecdFrom}
        to={CONDUIT.taskToExecdTo}
        category="dataplane"
        arcHeight={0.2}
        bidirectional
        radius={0.044}
        pulseCount={3}
        active={activeFlows.has('osb-task-to-pod')}
        dimmed={dimInactive('osb-task-to-pod')}
      />

      {/* 4. Execd -> Sidecar Egress */}
      <DataConduit
        from={CONDUIT.execdToEgressFrom}
        to={CONDUIT.execdToEgressTo}
        waypoints={CONDUIT.execdToEgressWaypoints}
        mode="orthogonal"
        category="security"
        bidirectional
        radius={0.046}
        pulseCount={3}
        active={activeFlows.has('osb-pod-to-egress')}
        dimmed={dimInactive('osb-pod-to-egress')}
      />

      {/* 5. Container Pod -> Snapshot Bay */}
      <DataConduit
        from={CONDUIT.podToSnapFrom}
        to={CONDUIT.podToSnapTo}
        waypoints={CONDUIT.podToSnapWaypoints}
        mode="orthogonal"
        category="storage"
        radius={0.054}
        pulseCount={4}
        active={activeFlows.has('osb-pod-to-snap')}
        dimmed={dimInactive('osb-pod-to-snap')}
      />

      {/* 6. Snapshot Bay -> OCI Registry Silos */}
      <DataConduit
        from={CONDUIT.snapToRegFrom}
        to={CONDUIT.snapToRegTo}
        waypoints={CONDUIT.snapToRegWaypoints}
        mode="orthogonal"
        category="storage"
        radius={0.052}
        pulseCount={4}
        active={activeFlows.has('osb-snap-to-registry')}
        dimmed={dimInactive('osb-snap-to-registry')}
      />
    </group>
  );
};
