import React from 'react';
import { Edges, RoundedBox } from '@react-three/drei';
import { L1_NODE_LOCAL_BOXES } from '../schema/spatial';
import { THEME_TOKENS } from '../theme/tokens';
import { anodizedMetalProps, frostedGlassProps } from '../theme/materials';
import { useAppStore } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import { DataConduit } from '../primitives/DataConduit';
import {
  ContainerShipBox,
  CpuKvmChip,
  DartAntennaPod,
  JanitorBin,
  NodeAgentProbe,
  OverlaybdEngineUnit,
  RuntimeAgentUnit,
  StandbyFastletPod,
  UblkRingBridge,
  XfsDiskPlatters,
} from '../models/node';

/* Orthogonal intra-node conduit anchors (zero overlaybd <-> dart link!) */
const P_UBLK_BUS: [number, number, number] = [4.6, 0.92, -0.3];
const P_UBLKD_REAR: [number, number, number] = [-2.45, 1.85, 2.02];
const P_UBLKD_WAYPOINTS: Array<[number, number, number]> = [
  [4.6, 0.92, 1.35],
  [-2.45, 0.92, 1.35],
  [-2.45, 1.85, 1.35],
];

const P_UBLKD_TO_XFS_FROM: [number, number, number] = [-2.45, 1.68, 2.02];
const P_UBLKD_TO_XFS_TO: [number, number, number] = [-0.5, 0.92, 0.0];
const P_UBLKD_TO_XFS_WP: Array<[number, number, number]> = [
  [-2.45, 1.12, 1.15],
  [-0.5, 1.12, 1.15],
];

const P_DART_TO_XFS_FROM: [number, number, number] = [0.05, 1.78, 2.02];
const P_DART_TO_XFS_TO: [number, number, number] = [0.45, 0.92, 0.0];
const P_DART_TO_XFS_WP: Array<[number, number, number]> = [
  [0.05, 1.25, 1.15],
  [0.45, 1.25, 1.15],
];

const P_AGENT_TO_FASTLET_FROM: [number, number, number] = [-4.95, 2.2, 2.02];
const P_AGENT_TO_FASTLET_TO: [number, number, number] = [-4.95, 2.4, 1.48];

const P_NODEAGENT_TOP: [number, number, number] = [2.55, 2.55, 2.45];
const P_CONTAINER_SIDE: [number, number, number] = [4.1, 2.45, 1.62];
const P_FASTLET_SIDE: [number, number, number] = [1.58, 2.55, 1.48];

const MEZZANINE_PILLARS: Array<[number, number, number]> = [
  [-6.05, 0.96, 1.9],
  [6.05, 0.96, 1.9],
  [-6.05, 0.96, 4.3],
  [6.05, 0.96, 4.3],
];

interface L1NodeSceneProps {
  children?: React.ReactNode;
}

/**
 * Mounted inside Node A's local coordinate frame (NODE_A_ORIGIN).
 * v2 Bespoke Industrial Hardware Layer:
 * - CPU KVM silicon package, XFS multi-platter disk array, NVMe/io_uring dual-ring bridge
 * - Supported Frosted-Glass DaemonSet Mezzanine Tray (y = 1.45) hosting 5 bespoke node agents
 * - Contrasting Corrugated ISO Shipping Container Pod vs Open Blade-Rack Fastlet Pods
 */
export const L1NodeScene: React.FC<L1NodeSceneProps> = ({ children }) => {
  const level = useAppStore((s) => s.level);
  const theme = useAppStore((s) => s.theme);
  const tokens = THEME_TOKENS[theme];
  const { activeEntities, activeFlows } = useActiveScenarioVisuals();

  const showL1Labels = level === 'L1';
  const dimHostDetails = level === 'L2';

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
        dimmed={dimHostDetails}
        exposedSled={showL1Labels}
        labelVisible={showL1Labels}
        compactLabel
        labelOffset={[0, 0.36, 9.35]}
        pinOffset={[0, -0.02, 8.22]}
        scenarioActive={activeEntities.has('host-kvm')}
      />

      <XfsDiskPlatters
        id="host-xfs-reflink"
        position={L1_NODE_LOCAL_BOXES['host-xfs-reflink'].pos}
        size={L1_NODE_LOCAL_BOXES['host-xfs-reflink'].size}
        category="storage"
        title="XFS Reflink Root"
        subtitle="FICLONE COW · Local Cache"
        dimmed={dimHostDetails}
        exposedSled={showL1Labels}
        labelVisible={showL1Labels}
        compactLabel
        labelOffset={[0, 0.36, 9.45]}
        pinOffset={[-0.24, 0.08, 8.28]}
        scenarioActive={activeEntities.has('host-xfs-reflink')}
      />

      <UblkRingBridge
        id="host-ublk-devices"
        position={L1_NODE_LOCAL_BOXES['host-ublk-devices'].pos}
        size={L1_NODE_LOCAL_BOXES['host-ublk-devices'].size}
        category="storage"
        title="/dev/ublkb*"
        subtitle="io_uring Block Devices"
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
        compactLabel
        labelOffset={[2.1, -0.12, 1.4]}
        pinOffset={[0.85, 0.04, 1.1]}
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
            dimmed: dimHostDetails,
          })}
        />
        <Edges
          color={dimHostDetails ? tokens.scene.wireBase : tokens.categories.network.edge}
          threshold={20}
        />
      </RoundedBox>

      {/* V-06: Supported Frosted-Glass DaemonSet Mezzanine Tray (top surface = 1.45, zero floating!) */}
      <group>
        <RoundedBox
          args={[12.6, 0.14, 2.7]}
          radius={0.04}
          smoothness={2}
          position={[0, 1.38, 3.1]}
          receiveShadow
        >
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              opacity: theme === 'dark' ? 0.34 : 0.48,
              dimmed: dimHostDetails,
            })}
          />
          <Edges
            color={dimHostDetails ? tokens.scene.wireBase : tokens.materials.chamferEdge}
            threshold={18}
          />
        </RoundedBox>
        {MEZZANINE_PILLARS.map((p, idx) => (
          <mesh key={idx} position={p} raycast={() => null}>
            <cylinderGeometry args={[0.08, 0.095, 0.72, 12]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'brushed',
                dimmed: dimHostDetails,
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
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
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
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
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
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
        compactLabel
        scenarioActive={activeEntities.has('dart-p2p')}
      />

      <NodeAgentProbe
        id="osb-nodeagent"
        position={L1_NODE_LOCAL_BOXES['osb-nodeagent'].pos}
        size={L1_NODE_LOCAL_BOXES['osb-nodeagent'].size}
        category="fastlet"
        title="OSB NodeAgent"
        subtitle="CRI · eBPF · vm-console"
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
        compactLabel
        scenarioActive={activeEntities.has('osb-nodeagent')}
      />

      <JanitorBin
        id="node-janitor"
        position={L1_NODE_LOCAL_BOXES['node-janitor'].pos}
        size={L1_NODE_LOCAL_BOXES['node-janitor'].size}
        category="security"
        title="NodeJanitor"
        subtitle="Orphan Fence GC"
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
        compactLabel
        scenarioActive={activeEntities.has('node-janitor')}
      />

      {/* ===================== SECONDARY WORKLOAD PODS (Blade Rack vs Corrugated ISO Container) ===================== */}
      <StandbyFastletPod
        id="fastlet-pod-2"
        position={L1_NODE_LOCAL_BOXES['fastlet-pod-2'].pos}
        size={L1_NODE_LOCAL_BOXES['fastlet-pod-2'].size}
        category="fastlet"
        title="Fastlet Pod #2"
        subtitle="Warm Standby Pool"
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
        compactLabel
      />

      <ContainerShipBox
        id="container-sandbox-pod"
        position={L1_NODE_LOCAL_BOXES['container-sandbox-pod'].pos}
        size={L1_NODE_LOCAL_BOXES['container-sandbox-pod'].size}
        category="vm"
        title="Container Sandbox Pod"
        subtitle="BatchSandbox / Kata / Execd-Init"
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
        compactLabel
        scenarioActive={activeEntities.has('container-sandbox-pod')}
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
        dimmed={dimHostDetails}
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
        dimmed={dimHostDetails}
        radius={0.034}
      />
      <DataConduit
        from={P_DART_TO_XFS_FROM}
        to={P_DART_TO_XFS_TO}
        waypoints={P_DART_TO_XFS_WP}
        mode="orthogonal"
        category="network"
        active={activeFlows.has('dart-p2p-link')}
        dimmed={dimHostDetails}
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
        dimmed={dimHostDetails}
        radius={0.036}
      />
      {/* OSEP-0019: NodeAgent observes both Container CRI & Firecracker vm-console streams */}
      <DataConduit
        from={P_NODEAGENT_TOP}
        to={P_CONTAINER_SIDE}
        mode="orthogonal"
        category="fastlet"
        arcHeight={0.25}
        active={activeEntities.has('osb-nodeagent') || activeEntities.has('container-sandbox-pod')}
        dimmed={dimHostDetails || level === 'L0'}
        pulseCount={2}
        radius={0.024}
      />
      <DataConduit
        from={P_NODEAGENT_TOP}
        to={P_FASTLET_SIDE}
        mode="orthogonal"
        category="fastlet"
        arcHeight={0.25}
        active={activeEntities.has('osb-nodeagent')}
        dimmed={dimHostDetails || level === 'L0'}
        pulseCount={2}
        radius={0.024}
      />

      {/* Primary Fastlet Pod #1 (L2 detailed scene mounted inside) */}
      {children}
    </group>
  );
};
