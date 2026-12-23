import React from 'react';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell } from '../primitives/ArchShell';
import { DataConduit } from '../primitives/DataConduit';
import { SpatialTag } from '../primitives/SpatialTag';
import { THEME_TOKENS } from '../theme/tokens';
import { anodizedMetalProps } from '../theme/materials';
import { useAppStore } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import {
  DissectedContainerPodShell,
  K8sSnapshotBay,
  PoolWarmBufferRack,
} from '../models/osb/OsbContainerModels';

type Vec3 = [number, number, number];

/* ============================================================================
 * Module-level frozen coordinates & orthogonal conduits (ZERO per-render allocs!)
 * ========================================================================== */
const POS = {
  floor: [0, -1.6, 0] as Vec3,
  floorSize: [19.4, 0.24, 11.4] as Vec3, // top surface y = -1.48

  poolRack: [-5.9, 0.42, -0.35] as Vec3, // size [4.8, 3.6, 5.8] -> y_bottom = -1.38 (+0.10 clearance)
  operatorCrown: [-5.9, 2.95, -2.55] as Vec3,
  operatorCrownSize: [3.4, 0.92, 1.45] as Vec3,

  containerPod: [0.0, 0.82, -0.25] as Vec3, // size [5.4, 4.4, 6.2] -> y_bottom = -1.38 (+0.10 clearance)
  // Internal Pod chambers (local to containerPod)
  execdChamberLocal: [-1.1, 0.18, -0.55] as Vec3,
  execdChamberSize: [2.05, 1.65, 2.25] as Vec3,
  taskExecChamberLocal: [1.1, 0.18, -0.55] as Vec3,
  taskExecChamberSize: [2.05, 1.65, 2.25] as Vec3,
  egressSidecarLocal: [0.0, -0.95, 1.65] as Vec3,
  egressSidecarSize: [4.25, 1.32, 1.82] as Vec3,

  snapshotBay: [6.1, 0.37, -0.35] as Vec3, // size [4.8, 3.5, 5.8] -> y_bottom = -1.38 (+0.10 clearance)
  registryVault: [6.1, 3.05, -2.35] as Vec3,
  registryVaultSize: [3.35, 1.15, 1.65] as Vec3,

  dockerContrast: [-5.9, -0.82, 3.75] as Vec3, // size [4.8, 1.15, 1.75] -> y_bottom = -1.395 (+0.085 clearance)
  dockerContrastSize: [4.8, 1.15, 1.75] as Vec3,
};

const CONDUIT = {
  // Pool Reconciler crown -> Pool Warm Rack
  opToPoolFrom: [-5.9, 2.48, -2.55] as Vec3,
  opToPoolTo: [-5.9, 2.22, -2.55] as Vec3,

  // Pool Warm Rack -> Dissected Container Pod (alloc-status binding)
  poolToPodFrom: [-3.48, 0.55, -0.35] as Vec3,
  poolToPodTo: [-2.72, 0.55, -0.35] as Vec3,

  // In-Pod: task-executor (:5758) <-> sandbox + execd (nsenter)
  taskToExecdFrom: [0.1, 1.0, -0.8] as Vec3,
  taskToExecdTo: [-0.1, 1.0, -0.8] as Vec3,

  // In-Pod: sandbox + execd -> Per-Pod Egress Sidecar (shared Pod netns)
  execdToEgressFrom: [-1.1, 0.18, 0.35] as Vec3,
  execdToEgressWaypoints: [[-1.1, -0.13, 0.82] as Vec3],
  execdToEgressTo: [-0.75, -0.13, 1.1] as Vec3,

  // Container Pod -> Node-Pinned Snapshot Bay (containerd.sock / QMP)
  podToSnapFrom: [2.72, -0.32, -0.35] as Vec3,
  podToSnapTo: [3.68, -0.32, -0.35] as Vec3,

  // Snapshot Bay -> OCI Artifact Registry (@sha256 immutable push)
  snapToRegFrom: [6.1, 2.15, -2.25] as Vec3,
  snapToRegTo: [6.1, 2.48, -2.25] as Vec3,
};

const BAY_FRAMES: Array<{ x: number; w: number; label: string }> = [
  { x: -5.9, w: 5.4, label: 'pool' },
  { x: 0.0, w: 5.9, label: 'pod' },
  { x: 6.1, w: 5.4, label: 'snapshot' },
];

/**
 * `L2-OSB` Independent Workbench:
 * Pure Kubernetes Container & Pre-warmed Pool Architecture (Zero FastSandbox required!).
 * Showcases PoolReconciler + PackedSchedule, dissected Container Sandbox Pod
 * (execd-installer / sandbox+execd / task-executor / Per-Pod Egress Sidecar),
 * node-pinned image-committer / qemu-checkpoint-helper / vmstate-loader snapshot pipeline,
 * and a front-left Docker Standalone contrast sill.
 */
export const L2OsbContainerScene: React.FC = () => {
  const theme = useAppStore((s) => s.theme);
  const showLabels = useAppStore((s) => s.showLabels);
  const tokens = THEME_TOKENS[theme];
  const { hasActiveScenario, activeEntities, activeFlows } = useActiveScenarioVisuals();

  const dimInactive = (flowKey: string) => hasActiveScenario && !activeFlows.has(flowKey);

  return (
    <group>
      {/* Architectural Chamfered Stage Floor Plinth */}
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

      {/* 3 recessed bay alignment plates on stage floor */}
      {BAY_FRAMES.map((bay) => (
        <mesh key={bay.label} position={[bay.x, -1.46, -0.3]} receiveShadow raycast={() => null}>
          <boxGeometry args={[bay.w, 0.03, 6.7]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
      ))}

      {/* Stage Crown Banner */}
      {showLabels && (
        <SpatialTag
          position={[0, 4.95, -4.6]}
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

      {/* ===================== ZONE 1 (LEFT, deck4): K8s Pool Pre-Warming & Operator ===================== */}
      <PoolWarmBufferRack
        position={POS.poolRack}
        scenarioActive={activeEntities.has('osb-k8s-pool')}
        allocatingActive={activeFlows.has('osb-pool-to-pod')}
        tokens={tokens}
        showLabels={showLabels}
      />

      <ArchShell
        id="osb-k8s-operator"
        position={POS.operatorCrown}
        size={POS.operatorCrownSize}
        category="control"
        title="OSB K8s Operator"
        subtitle="Pool · BatchSandbox · Snapshot"
        badgeText="3 Reconcilers"
        labelVisible={showLabels}
        labelScope="deck4"
        compactLabel
        labelOffset={[-0.25, 0.85, -0.35]}
        scenarioActive={activeEntities.has('osb-k8s-operator')}
        fullBox
      />

      {/* ===================== ZONE 2 (CENTER, deck3): Dissected Container Sandbox Pod ===================== */}
      <DissectedContainerPodShell
        position={POS.containerPod}
        scenarioActive={activeEntities.has('container-sandbox-pod')}
        tokens={tokens}
        showLabels={showLabels}
      >
        {/* Left Chamber: Main Container sandbox + execd */}
        <ArchShell
          id="guest-execd"
          position={POS.execdChamberLocal}
          size={POS.execdChamberSize}
          category="vm"
          title="sandbox + execd"
          subtitle="execd --init · :44772 · Jupyter/PTY"
          badgeText="主容器"
          labelVisible={showLabels}
          labelScope="deck3"
          compactLabel
          labelOffset={[-0.55, 1.32, -0.3]}
          scenarioActive={activeEntities.has('guest-execd')}
          fullBox
        />

        {/* Right Chamber: In-Pod task-executor (:5758 + nsenter) */}
        <ArchShell
          id="osb-task-executor"
          position={POS.taskExecChamberLocal}
          size={POS.taskExecChamberSize}
          category="dataplane"
          title="task-executor"
          subtitle=":5758 HTTP · nsenter · Hooks"
          badgeText="池化执行"
          labelVisible={showLabels}
          labelScope="deck3"
          compactLabel
          labelOffset={[0.6, 1.32, -0.3]}
          scenarioActive={activeEntities.has('osb-task-executor')}
          fullBox
        />

        {/* Front Chamber: Per-Pod Egress Sidecar (Full-feature security gateway) */}
        <ArchShell
          id="osb-sidecar-egress"
          position={POS.egressSidecarLocal}
          size={POS.egressSidecarSize}
          category="security"
          title="Per-Pod Egress Sidecar"
          subtitle="DNS :15353 · MITM :18081 · Forward/Scan"
          badgeText="全特性"
          labelVisible={showLabels}
          labelScope="deck3"
          compactLabel
          labelOffset={[0, 0.95, 1.25]}
          scenarioActive={activeEntities.has('osb-sidecar-egress')}
          fullBox
        />
      </DissectedContainerPodShell>

      {/* ===================== ZONE 3 (RIGHT, deck2): Node Snapshot Toolchain & OCI Registry ===================== */}
      <K8sSnapshotBay
        position={POS.snapshotBay}
        scenarioActive={activeEntities.has('osb-k8s-snapshot')}
        pushingActive={activeFlows.has('osb-snap-to-registry')}
        tokens={tokens}
        showLabels={showLabels}
      />

      <ArchShell
        id="artifact-registry"
        position={POS.registryVault}
        size={POS.registryVaultSize}
        category="storage"
        title="OCI Registry"
        subtitle="rootfs-v1 / qemu-v1 · @sha256"
        badgeText="镜像归档"
        labelVisible={showLabels}
        labelScope="deck2"
        compactLabel
        labelOffset={[0.25, 0.95, -0.3]}
        scenarioActive={activeEntities.has('artifact-registry')}
        fullBox
      />

      {/* ===================== ZONE 4 (FRONT-LEFT, deck1): Docker Standalone Contrast Sill ===================== */}
      <ArchShell
        id="osb-docker-runtime"
        position={POS.dockerContrast}
        size={POS.dockerContrastSize}
        category="fastlet"
        title="Docker 单机替代路线"
        subtitle="零 K8s / 零 Pool · put_archive · docker commit"
        badgeText="对比"
        labelVisible={showLabels}
        labelScope="deck1"
        compactLabel
        labelOffset={[0, 0.9, 0.55]}
        scenarioActive={activeEntities.has('osb-docker-runtime')}
        fullBox
      />

      {/* ===================== CONSTANT ORTHOGONAL DATA CONDUITS ===================== */}
      <DataConduit
        from={CONDUIT.opToPoolFrom}
        to={CONDUIT.opToPoolTo}
        category="control"
        arcHeight={0}
        active={activeFlows.has('osb-pool-to-pod')}
        dimmed={dimInactive('osb-pool-to-pod')}
      />
      <DataConduit
        from={CONDUIT.poolToPodFrom}
        to={CONDUIT.poolToPodTo}
        category="control"
        arcHeight={0.35}
        radius={0.056}
        pulseCount={4}
        active={activeFlows.has('osb-pool-to-pod')}
        dimmed={dimInactive('osb-pool-to-pod')}
      />
      <DataConduit
        from={CONDUIT.taskToExecdFrom}
        to={CONDUIT.taskToExecdTo}
        category="dataplane"
        arcHeight={0.22}
        bidirectional
        radius={0.048}
        active={activeFlows.has('osb-task-to-pod')}
        dimmed={dimInactive('osb-task-to-pod')}
      />
      <DataConduit
        from={CONDUIT.execdToEgressFrom}
        to={CONDUIT.execdToEgressTo}
        waypoints={CONDUIT.execdToEgressWaypoints}
        category="security"
        bidirectional
        radius={0.048}
        active={activeFlows.has('osb-pod-to-egress')}
        dimmed={dimInactive('osb-pod-to-egress')}
      />
      <DataConduit
        from={CONDUIT.podToSnapFrom}
        to={CONDUIT.podToSnapTo}
        category="storage"
        arcHeight={0.25}
        radius={0.056}
        pulseCount={4}
        active={activeFlows.has('osb-pod-to-snap')}
        dimmed={dimInactive('osb-pod-to-snap')}
      />
      <DataConduit
        from={CONDUIT.snapToRegFrom}
        to={CONDUIT.snapToRegTo}
        category="storage"
        arcHeight={0}
        radius={0.055}
        pulseCount={4}
        active={activeFlows.has('osb-snap-to-registry')}
        dimmed={dimInactive('osb-snap-to-registry')}
      />
    </group>
  );
};
