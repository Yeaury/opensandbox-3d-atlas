import React from 'react';
import { Edges, RoundedBox } from '@react-three/drei';
import { L1_NODE_LOCAL_BOXES, NODEAGENT_MEZZ_SCALE } from '../schema/spatial';
import { THEME_TOKENS } from '../theme/tokens';
import { anodizedMetalProps, frostedGlassProps } from '../theme/materials';
import { useAppStore } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import { DataConduit } from '../primitives/DataConduit';
import {
  CpuKvmChip,
  DartAntennaPod,
  JanitorBin,
  OverlaybdEngineUnit,
  RuntimeAgentUnit,
  UblkRingBridge,
  XfsDiskPlatters,
} from '../models/node';
import { NodeAgentPipelineRig } from '../models/osb/OsbPlatformModels';

type Vec3 = [number, number, number];

/* Frozen module-level constants (zero per-render array allocations / GPU leaks) */
const ZERO_POS: Vec3 = [0, 0, 0];
const NODEAGENT_NATIVE_SIZE: Vec3 = [5.2, 1.8, 3.8];
const NODEAGENT_LABEL_OFFSET: Vec3 = [0, 1.75, 0];

/* Exposed front hot-swap inspection sled label/pin offsets aligned to Node A 11.4m depth (z_front = +5.7) */
const KVM_LABEL_OFFSET: Vec3 = [0, 0.34, 9.55];
const KVM_PIN_OFFSET: Vec3 = [0, -0.02, 8.22];
const XFS_LABEL_OFFSET: Vec3 = [0, 0.34, 9.65];
const XFS_PIN_OFFSET: Vec3 = [-0.24, 0.08, 8.28];
const UBLK_LABEL_OFFSET: Vec3 = [2.3, -0.1, 1.4];
const UBLK_PIN_OFFSET: Vec3 = [0.85, 0.04, 1.1];

/* Frosted-Glass DaemonSet Mezzanine Tray (top surface = 1.45, spans x ∈ [-8.2, +8.2], z ∈ [+2.2, +4.9]) */
const MEZZANINE_SIZE: Vec3 = [16.4, 0.14, 2.7];
const MEZZANINE_POS: Vec3 = [0, 1.38, 3.55];
const MEZZANINE_PILLARS: Vec3[] = [
  [-7.8, 0.96, 2.35],
  [7.8, 0.96, 2.35],
  [-7.8, 0.96, 4.75],
  [7.8, 0.96, 4.75],
];

/* Orthogonal intra-node conduit anchors (zero overlaybd <-> dart link!) */
const P_UBLK_BUS: Vec3 = [5.8, 0.92, -0.3];
const P_UBLKD_REAR: Vec3 = [-3.2, 1.85, 2.45];
const P_UBLKD_WAYPOINTS: Vec3[] = [
  [5.8, 0.92, 1.78],
  [-3.2, 0.92, 1.78],
  [-3.2, 1.85, 1.78],
];

const P_UBLKD_TO_XFS_FROM: Vec3 = [-3.2, 1.68, 2.45];
const P_UBLKD_TO_XFS_TO: Vec3 = [-0.5, 0.92, -0.1];
const P_UBLKD_TO_XFS_WP: Vec3[] = [
  [-3.2, 1.68, 1.62],
  [-3.2, 1.12, 1.62],
  [-0.5, 1.12, 1.62],
  [-0.5, 1.12, -0.1],
];

const P_DART_TO_XFS_FROM: Vec3 = [0.0, 1.78, 2.45];
const P_DART_TO_XFS_TO: Vec3 = [0.45, 0.92, -0.1];
const P_DART_TO_XFS_WP: Vec3[] = [
  [0.0, 1.78, 1.92],
  [0.0, 1.15, 1.92],
  [0.45, 1.15, 1.92],
  [0.45, 1.15, -0.1],
];

const P_AGENT_TO_FASTLET_FROM: Vec3 = [-6.4, 2.2, 2.45];
const P_AGENT_TO_FASTLET_TO: Vec3 = [-6.4, 2.35, 1.35];

/* OSEP-0019 NodeAgent dual-bay telemetry collection conduits */
const P_NODEAGENT_TO_POD_FROM: Vec3 = [3.2, 2.42, 2.6];
const P_NODEAGENT_TO_POD_TO: Vec3 = [2.45, 2.45, 1.05];
const P_NODEAGENT_TO_POD_WP: Vec3[] = [
  [3.2, 2.45, 1.88],
  [2.45, 2.45, 1.88],
];

const P_NODEAGENT_TO_FASTLET_FROM: Vec3 = [2.4, 2.42, 2.6];
const P_NODEAGENT_TO_FASTLET_TO: Vec3 = [-0.62, 2.45, 1.35];
const P_NODEAGENT_TO_FASTLET_WP: Vec3[] = [
  [2.4, 2.45, 1.96],
  [-0.62, 2.45, 1.96],
];

interface L1NodeSceneProps {
  children?: React.ReactNode;
}

/**
 * Mounted inside Worker Node A's local coordinate frame (`NODE_A_ORIGIN`, `[17.6, 6.8, 11.4]`):
 * - Bottom kernel & storage substrate: CPU KVM chip, XFS multi-platter disk array, ublk io_uring bridge, host net stack
 * - Grounded Frosted-Glass DaemonSet Mezzanine Tray (y = 1.45) hosting 5 node daemons including uniform-scaled NodeAgentPipelineRig
 * - Upper symmetrical dual bays passed via `children`: left `<L2FastletScene />` + right `<L2OsbContainerPodScene />`
 */
export const L1NodeScene: React.FC<L1NodeSceneProps> = ({ children }) => {
  const theme = useAppStore((s) => s.theme);
  const tokens = THEME_TOKENS[theme];
  const { hasActiveScenario, activeEntities, activeFlows } = useActiveScenarioVisuals();

  const dimInactiveConduit = (isActive: boolean) => hasActiveScenario && !isActive;
  const nodeAgentArchiveActive = activeFlows.has('l1osb-nodeagent-to-eco');
  const nodeAgentPodTelemetryActive =
    activeEntities.has('osb-nodeagent') ||
    activeEntities.has('container-sandbox-pod') ||
    nodeAgentArchiveActive;
  const nodeAgentFastletTelemetryActive =
    activeEntities.has('osb-nodeagent') || nodeAgentArchiveActive;

  return (
    <group>
      {/* ===================== HOST KERNEL & STORAGE SUBSTRATE ===================== */}
      <CpuKvmChip
        id="host-kvm"
        position={L1_NODE_LOCAL_BOXES['host-kvm'].pos}
        size={L1_NODE_LOCAL_BOXES['host-kvm'].size}
        category="vm"
        title="/dev/kvm"
        subtitle="KVM · FMS / T2 / T2A"
        exposedSled
        labelScope="L1"
        compactLabel
        labelOffset={KVM_LABEL_OFFSET}
        pinOffset={KVM_PIN_OFFSET}
        scenarioActive={activeEntities.has('host-kvm')}
      />

      <XfsDiskPlatters
        id="host-xfs-reflink"
        position={L1_NODE_LOCAL_BOXES['host-xfs-reflink'].pos}
        size={L1_NODE_LOCAL_BOXES['host-xfs-reflink'].size}
        category="storage"
        title="XFS Reflink Root"
        subtitle="FICLONE COW · Local Cache"
        exposedSled
        labelScope="L1"
        compactLabel
        labelOffset={XFS_LABEL_OFFSET}
        pinOffset={XFS_PIN_OFFSET}
        scenarioActive={activeEntities.has('host-xfs-reflink')}
      />

      <UblkRingBridge
        id="host-ublk-devices"
        position={L1_NODE_LOCAL_BOXES['host-ublk-devices'].pos}
        size={L1_NODE_LOCAL_BOXES['host-ublk-devices'].size}
        category="storage"
        title="/dev/ublkb*"
        subtitle="io_uring Block Devices"
        labelScope="L1"
        compactLabel
        labelOffset={UBLK_LABEL_OFFSET}
        pinOffset={UBLK_PIN_OFFSET}
        scenarioActive={activeEntities.has('host-ublk-devices')}
      />

      {/* Chamfered Host Network Base Plate */}
      <RoundedBox
        args={L1_NODE_LOCAL_BOXES['host-net-stack'].size}
        radius={0.05}
        smoothness={2}
        position={L1_NODE_LOCAL_BOXES['host-net-stack'].pos}
        receiveShadow
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'dark',
          })}
        />
        <Edges color={tokens.categories.network.edge} threshold={20} />
      </RoundedBox>

      {/* Grounded Frosted-Glass DaemonSet Mezzanine Tray (top surface = 1.45, zero floating!) */}
      <group>
        <RoundedBox
          args={MEZZANINE_SIZE}
          radius={0.04}
          smoothness={2}
          position={MEZZANINE_POS}
          receiveShadow
        >
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              opacity: theme === 'dark' ? 0.34 : 0.48,
            })}
          />
          <Edges color={tokens.materials.chamferEdge} threshold={18} />
        </RoundedBox>
        {MEZZANINE_PILLARS.map((p, idx) => (
          <mesh key={idx} position={p} raycast={() => null}>
            <cylinderGeometry args={[0.08, 0.095, 0.72, 12]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'brushed',
              })}
            />
          </mesh>
        ))}
      </group>

      {/* ===================== 5 BESPOKE NODE-LEVEL DAEMONSETS (seated flush at y = 1.45) ===================== */}
      <RuntimeAgentUnit
        id="runtime-agent"
        position={L1_NODE_LOCAL_BOXES['runtime-agent'].pos}
        size={L1_NODE_LOCAL_BOXES['runtime-agent'].size}
        category="fastlet"
        title="Runtime Agent"
        subtitle="Native S3 · hostready"
        labelScope="L1"
        compactLabel
        scenarioActive={activeEntities.has('runtime-agent')}
      />

      <OverlaybdEngineUnit
        id="overlaybd-ublkd"
        position={L1_NODE_LOCAL_BOXES['overlaybd-ublkd'].pos}
        size={L1_NODE_LOCAL_BOXES['overlaybd-ublkd'].size}
        category="storage"
        title="overlaybd-ublkd"
        subtitle="OCI 1MiB · USER_RECOVERY"
        labelScope="L1"
        compactLabel
        scenarioActive={activeEntities.has('overlaybd-ublkd')}
      />

      <DartAntennaPod
        id="dart-p2p"
        position={L1_NODE_LOCAL_BOXES['dart-p2p'].pos}
        size={L1_NODE_LOCAL_BOXES['dart-p2p'].size}
        category="network"
        title="DART P2P"
        subtitle="Native S3 4MiB Swarm"
        labelScope="L1"
        compactLabel
        scenarioActive={activeEntities.has('dart-p2p')}
      />

      {/* OSEP-0019 Authoritative Single-Instance NodeAgent (uniform-scaled 3-intake Pipeline + OSS Archive Dish) */}
      <group position={L1_NODE_LOCAL_BOXES['osb-nodeagent'].pos} scale={NODEAGENT_MEZZ_SCALE}>
        <NodeAgentPipelineRig
          id="osb-nodeagent"
          position={ZERO_POS}
          size={NODEAGENT_NATIVE_SIZE}
          category="fastlet"
          title="OSB NodeAgent"
          subtitle="CRI · eBPF · VM Console → OSS"
          badgeText="OSEP-0019"
          labelScope="L1"
          labelOffset={NODEAGENT_LABEL_OFFSET}
          compactLabel
          scenarioActive={activeEntities.has('osb-nodeagent')}
          archiveActive={nodeAgentArchiveActive}
        />
      </group>

      <JanitorBin
        id="node-janitor"
        position={L1_NODE_LOCAL_BOXES['node-janitor'].pos}
        size={L1_NODE_LOCAL_BOXES['node-janitor'].size}
        category="security"
        title="NodeJanitor"
        subtitle="Orphan Fence GC"
        labelScope="L1"
        compactLabel
        scenarioActive={activeEntities.has('node-janitor')}
      />

      {/* ===================== INTRA-NODE ORTHOGONAL CONDUITS ===================== */}
      <DataConduit
        from={P_UBLK_BUS}
        to={P_UBLKD_REAR}
        waypoints={P_UBLKD_WAYPOINTS}
        mode="orthogonal"
        category="storage"
        bidirectional
        active={activeFlows.has('ublk-to-ublkd')}
        dimmed={dimInactiveConduit(activeFlows.has('ublk-to-ublkd'))}
        radius={0.036}
      />
      <DataConduit
        from={P_UBLKD_TO_XFS_FROM}
        to={P_UBLKD_TO_XFS_TO}
        waypoints={P_UBLKD_TO_XFS_WP}
        mode="orthogonal"
        category="storage"
        bidirectional
        active={activeFlows.has('ublkd-to-xfs')}
        dimmed={dimInactiveConduit(activeFlows.has('ublkd-to-xfs'))}
        radius={0.034}
      />
      <DataConduit
        from={P_DART_TO_XFS_FROM}
        to={P_DART_TO_XFS_TO}
        waypoints={P_DART_TO_XFS_WP}
        mode="orthogonal"
        category="network"
        active={activeFlows.has('dart-p2p-link')}
        dimmed={dimInactiveConduit(activeFlows.has('dart-p2p-link'))}
        radius={0.036}
      />
      <DataConduit
        from={P_AGENT_TO_FASTLET_FROM}
        to={P_AGENT_TO_FASTLET_TO}
        mode="orthogonal"
        category="fastlet"
        arcHeight={0.35}
        bidirectional
        active={activeFlows.has('fastpath-to-fastlet')}
        dimmed={dimInactiveConduit(activeFlows.has('fastpath-to-fastlet'))}
        radius={0.036}
      />
      {/* OSEP-0019: NodeAgent observes both Right-Bay Container CRI & Left-Bay Firecracker vm-console streams */}
      <DataConduit
        from={P_NODEAGENT_TO_POD_FROM}
        to={P_NODEAGENT_TO_POD_TO}
        waypoints={P_NODEAGENT_TO_POD_WP}
        mode="orthogonal"
        category="fastlet"
        active={nodeAgentPodTelemetryActive}
        dimmed={dimInactiveConduit(nodeAgentPodTelemetryActive)}
        pulseCount={2}
        radius={0.024}
      />
      <DataConduit
        from={P_NODEAGENT_TO_FASTLET_FROM}
        to={P_NODEAGENT_TO_FASTLET_TO}
        waypoints={P_NODEAGENT_TO_FASTLET_WP}
        mode="orthogonal"
        category="fastlet"
        active={nodeAgentFastletTelemetryActive}
        dimmed={dimInactiveConduit(nodeAgentFastletTelemetryActive)}
        pulseCount={2}
        radius={0.024}
      />

      {/* Symmetrical Upper Dual Bays (Left: L2FastletScene, Right: L2OsbContainerPodScene) */}
      {children}
    </group>
  );
};
