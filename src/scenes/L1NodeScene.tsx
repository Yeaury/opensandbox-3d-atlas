import React from 'react';
import { Edges } from '@react-three/drei';
import { L1_NODE_LOCAL_BOXES } from '../schema/spatial';
import { THEME_TOKENS } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import { ArchBlock } from '../primitives/ArchBlock';
import { DataConduit } from '../primitives/DataConduit';

interface L1NodeSceneProps {
  children?: React.ReactNode;
}

/**
 * Mounted inside Node A's local coordinate frame (NODE_A_ORIGIN).
 * Renders:
 *  - Bottom host kernel & storage substrate (/dev/kvm, XFS Reflink, /dev/ublkb*, Host Net)
 *  - Front strip: firecracker-runtime DaemonSet (runtime-agent, overlaybd-ublkd, dart-p2p, node-janitor)
 *  - Upper workload deck: Fastlet Pod #2, Container Sandbox Pod, and children (Fastlet Pod #1 L2)
 */
export const L1NodeScene: React.FC<L1NodeSceneProps> = ({ children }) => {
  const level = useAppStore((s) => s.level);
  const theme = useAppStore((s) => s.theme);
  const tokens = THEME_TOKENS[theme];
  const { activeEntities, activeFlows } = useActiveScenarioVisuals();

  const showL1Labels = level === 'L1';
  const dimHostDetails = level === 'L2';
  const compactInL0 = true;

  return (
    <group>
      {/* ===================== HOST KERNEL & STORAGE SUBSTRATE ===================== */}
      <ArchBlock
        id="host-kvm"
        position={L1_NODE_LOCAL_BOXES['host-kvm'].pos}
        size={L1_NODE_LOCAL_BOXES['host-kvm'].size}
        category="vm"
        title="/dev/kvm"
        subtitle="Firecracker v1.16/v1.17"
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
        compactLabel={compactInL0}
        scenarioActive={activeEntities.has('host-kvm')}
        drillDownLevel="L3"
      />

      <ArchBlock
        id="host-xfs-reflink"
        position={L1_NODE_LOCAL_BOXES['host-xfs-reflink'].pos}
        size={L1_NODE_LOCAL_BOXES['host-xfs-reflink'].size}
        category="storage"
        title="XFS Reflink Root"
        subtitle="FICLONE COW · Local Cache"
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
        compactLabel={compactInL0}
        scenarioActive={activeEntities.has('host-xfs-reflink')}
        drillDownLevel="L3"
      >
        {/* Subtle striped disk extent bars on top of XFS slab */}
        {!dimHostDetails &&
          [-1.5, -0.75, 0, 0.75, 1.5].map((x, idx) => (
            <mesh key={idx} position={[x, 0.48, 0]}>
              <boxGeometry args={[0.45, 0.06, 3.6]} />
              <meshStandardMaterial
                color={tokens.categories.storage.primary}
                emissive={tokens.categories.storage.emissive}
                emissiveIntensity={0.35}
                roughness={0.3}
              />
            </mesh>
          ))}
      </ArchBlock>

      <ArchBlock
        id="host-ublk-devices"
        position={L1_NODE_LOCAL_BOXES['host-ublk-devices'].pos}
        size={L1_NODE_LOCAL_BOXES['host-ublk-devices'].size}
        category="storage"
        title="/dev/ublkb*"
        subtitle="io_uring Block Devices"
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
        compactLabel={compactInL0}
        scenarioActive={activeEntities.has('host-ublk-devices')}
        drillDownLevel="L3"
      />

      {/* Host Network Base Plate */}
      <mesh position={L1_NODE_LOCAL_BOXES['host-net-stack'].pos} receiveShadow>
        <boxGeometry args={L1_NODE_LOCAL_BOXES['host-net-stack'].size} />
        <meshStandardMaterial
          color={tokens.categories.network.surface}
          transparent
          opacity={dimHostDetails ? 0.14 : 0.55}
          roughness={0.5}
        />
        <Edges color={dimHostDetails ? tokens.scene.wireBase : tokens.categories.network.edge} />
      </mesh>

      {/* ===================== firecracker-runtime DaemonSet STRIP ===================== */}
      <ArchBlock
        id="runtime-agent"
        position={L1_NODE_LOCAL_BOXES['runtime-agent'].pos}
        size={L1_NODE_LOCAL_BOXES['runtime-agent'].size}
        category="fastlet"
        title="Runtime Agent"
        subtitle="Unix Socket · hostready"
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
        compactLabel
        scenarioActive={activeEntities.has('runtime-agent')}
      />

      <ArchBlock
        id="overlaybd-ublkd"
        position={L1_NODE_LOCAL_BOXES['overlaybd-ublkd'].pos}
        size={L1_NODE_LOCAL_BOXES['overlaybd-ublkd'].size}
        category="storage"
        title="overlaybd-ublkd"
        subtitle="Lazy Block · USER_RECOVERY"
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
        compactLabel
        scenarioActive={activeEntities.has('overlaybd-ublkd')}
        drillDownLevel="L3"
      />

      <ArchBlock
        id="dart-p2p"
        position={L1_NODE_LOCAL_BOXES['dart-p2p'].pos}
        size={L1_NODE_LOCAL_BOXES['dart-p2p'].size}
        category="network"
        title="DART P2P"
        subtitle="4MiB Chunk Swarm"
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
        compactLabel
        scenarioActive={activeEntities.has('dart-p2p')}
      />

      <ArchBlock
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

      {/* ===================== SECONDARY WORKLOAD PODS ===================== */}
      <ArchBlock
        id="fastlet-pod-2"
        position={L1_NODE_LOCAL_BOXES['fastlet-pod-2'].pos}
        size={L1_NODE_LOCAL_BOXES['fastlet-pod-2'].size}
        category="fastlet"
        title="Fastlet Pod #2"
        subtitle="Warm Standby Pool"
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
        compactLabel
        drillDownLevel="L2"
      />

      <ArchBlock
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

      {/* ===================== INTRA-NODE CONDUITS ===================== */}
      <DataConduit
        from={L1_NODE_LOCAL_BOXES['host-ublk-devices'].pos}
        to={L1_NODE_LOCAL_BOXES['overlaybd-ublkd'].pos}
        category="storage"
        arcHeight={0.65}
        bidirectional
        active={activeFlows.has('ublk-to-ublkd')}
        dimmed={dimHostDetails}
        radius={0.04}
      />
      <DataConduit
        from={L1_NODE_LOCAL_BOXES['overlaybd-ublkd'].pos}
        to={L1_NODE_LOCAL_BOXES['host-xfs-reflink'].pos}
        category="storage"
        arcHeight={0.65}
        bidirectional
        active={activeFlows.has('ublkd-to-xfs')}
        dimmed={dimHostDetails}
        radius={0.04}
      />
      <DataConduit
        from={L1_NODE_LOCAL_BOXES['dart-p2p'].pos}
        to={L1_NODE_LOCAL_BOXES['host-xfs-reflink'].pos}
        category="network"
        arcHeight={0.75}
        active={activeFlows.has('dart-p2p-link') || activeFlows.has('ublkd-to-xfs')}
        dimmed={dimHostDetails}
        radius={0.04}
      />
      <DataConduit
        from={L1_NODE_LOCAL_BOXES['runtime-agent'].pos}
        to={L1_NODE_LOCAL_BOXES['fastlet-pod-1'].pos}
        category="fastlet"
        arcHeight={0.85}
        bidirectional
        active={activeFlows.has('fastpath-to-fastlet')}
        dimmed={dimHostDetails}
        radius={0.04}
      />

      {/* Primary Fastlet Pod #1 (L2 detailed scene mounted inside) */}
      {children}
    </group>
  );
};
