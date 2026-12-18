import React from 'react';
import { Edges } from '@react-three/drei';
import { L1_NODE_LOCAL_BOXES } from '../schema/spatial';
import { THEME_TOKENS } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import { ArchBlock } from '../primitives/ArchBlock';
import { DataConduit } from '../primitives/DataConduit';

const L1_CONDUIT_UBLK_TO_UBLKD_FROM = L1_NODE_LOCAL_BOXES['host-ublk-devices'].pos;
const L1_CONDUIT_UBLK_TO_UBLKD_TO = L1_NODE_LOCAL_BOXES['overlaybd-ublkd'].pos;
const L1_CONDUIT_UBLKD_TO_XFS_FROM = L1_NODE_LOCAL_BOXES['overlaybd-ublkd'].pos;
const L1_CONDUIT_UBLKD_TO_XFS_TO = L1_NODE_LOCAL_BOXES['host-xfs-reflink'].pos;
const L1_CONDUIT_DART_TO_XFS_FROM = L1_NODE_LOCAL_BOXES['dart-p2p'].pos;
const L1_CONDUIT_DART_TO_XFS_TO = L1_NODE_LOCAL_BOXES['host-xfs-reflink'].pos;
const L1_CONDUIT_AGENT_TO_FASTLET_FROM = L1_NODE_LOCAL_BOXES['runtime-agent'].pos;
const L1_CONDUIT_AGENT_TO_FASTLET_TO = L1_NODE_LOCAL_BOXES['fastlet-pod-1'].pos;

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
 * Review #01 fixes applied:
 * - V-04: Bottom hardware slab labels anchored to exposed outer/rear edges (never floating on upper Pods).
 * - V-06: Front 5 DaemonSet blocks seated flush on a Glass Mezzanine tray supported by 4 structural columns.
 * - O-01: Promoted osb-nodeagent (OSEP-0019) to a first-class L1 host DaemonSet block.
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
      {/* ===================== HOST KERNEL & STORAGE SUBSTRATE (exposed sill terminals, V-04 fix) ===================== */}
      <ArchBlock
        id="host-kvm"
        position={L1_NODE_LOCAL_BOXES['host-kvm'].pos}
        size={L1_NODE_LOCAL_BOXES['host-kvm'].size}
        category="vm"
        title="/dev/kvm"
        subtitle="KVM · FMS / T2 / T2A"
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
        compactLabel
        labelOffset={[0, -0.12, 7.3]}
        scenarioActive={activeEntities.has('host-kvm')}
      >
        {!dimHostDetails && (
          <group raycast={() => null}>
            {/* Physical bus trace extending to exposed front chassis sill (z=+5.1 local to node) */}
            <mesh position={[0, -0.34, 4.75]}>
              <boxGeometry args={[0.16, 0.06, 5.1]} />
              <meshStandardMaterial
                color={tokens.categories.vm.primary}
                emissive={tokens.categories.vm.emissive}
                emissiveIntensity={0.65}
              />
            </mesh>
            <mesh position={[0, -0.26, 7.25]}>
              <boxGeometry args={[0.55, 0.14, 0.22]} />
              <meshStandardMaterial
                color={tokens.categories.vm.primary}
                emissive={tokens.categories.vm.emissive}
                emissiveIntensity={1.1}
              />
            </mesh>
          </group>
        )}
      </ArchBlock>

      <ArchBlock
        id="host-xfs-reflink"
        position={L1_NODE_LOCAL_BOXES['host-xfs-reflink'].pos}
        size={L1_NODE_LOCAL_BOXES['host-xfs-reflink'].size}
        category="storage"
        title="XFS Reflink Root"
        subtitle="FICLONE COW · Local Cache"
        dimmed={dimHostDetails}
        labelVisible={showL1Labels}
        compactLabel
        labelOffset={[0, -0.12, 7.3]}
        scenarioActive={activeEntities.has('host-xfs-reflink')}
      >
        {!dimHostDetails && (
          <group raycast={() => null}>
            {[-1.5, -0.75, 0, 0.75, 1.5].map((x, idx) => (
              <mesh key={idx} position={[x, 0.43, 0]}>
                <boxGeometry args={[0.45, 0.06, 3.6]} />
                <meshStandardMaterial
                  color={tokens.categories.storage.primary}
                  emissive={tokens.categories.storage.emissive}
                  emissiveIntensity={0.35}
                  roughness={0.3}
                />
              </mesh>
            ))}
            {/* Physical bus trace extending to exposed front chassis sill (z=+5.1 local to node) */}
            <mesh position={[0, -0.34, 4.75]}>
              <boxGeometry args={[0.16, 0.06, 5.1]} />
              <meshStandardMaterial
                color={tokens.categories.storage.primary}
                emissive={tokens.categories.storage.emissive}
                emissiveIntensity={0.65}
              />
            </mesh>
            <mesh position={[0, -0.26, 7.25]}>
              <boxGeometry args={[0.55, 0.14, 0.22]} />
              <meshStandardMaterial
                color={tokens.categories.storage.primary}
                emissive={tokens.categories.storage.emissive}
                emissiveIntensity={1.1}
              />
            </mesh>
          </group>
        )}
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
        compactLabel
        labelOffset={[2.1, -0.12, 1.4]}
        scenarioActive={activeEntities.has('host-ublk-devices')}
      >
        {!dimHostDetails && (
          <group raycast={() => null}>
            {/* Physical bus trace extending to exposed east chassis sill (x=+6.7, z=-0.8 local to node) */}
            <mesh position={[1.95, -0.34, 1.4]}>
              <boxGeometry args={[0.55, 0.06, 0.16]} />
              <meshStandardMaterial
                color={tokens.categories.storage.primary}
                emissive={tokens.categories.storage.emissive}
                emissiveIntensity={0.65}
              />
            </mesh>
            <mesh position={[2.1, -0.26, 1.4]}>
              <boxGeometry args={[0.22, 0.14, 0.55]} />
              <meshStandardMaterial
                color={tokens.categories.storage.primary}
                emissive={tokens.categories.storage.emissive}
                emissiveIntensity={1.1}
              />
            </mesh>
          </group>
        )}
      </ArchBlock>

      {/* Host Network Base Plate */}
      <mesh position={L1_NODE_LOCAL_BOXES['host-net-stack'].pos} receiveShadow>
        <boxGeometry args={L1_NODE_LOCAL_BOXES['host-net-stack'].size} />
        <meshStandardMaterial
          color={tokens.categories.network.surface}
          transparent
          opacity={dimHostDetails ? 0.14 : 0.62}
          roughness={0.5}
        />
        <Edges color={dimHostDetails ? tokens.scene.wireBase : tokens.categories.network.edge} />
      </mesh>

      {/* V-06 fix: Supported Glass Mezzanine Tray for the 5 Node DaemonSets (zero floating!) */}
      <group>
        <mesh position={[0, 1.38, 3.1]} receiveShadow>
          <boxGeometry args={[12.6, 0.14, 2.7]} />
          <meshStandardMaterial
            color={tokens.scene.deckFill}
            roughness={0.5}
            metalness={theme === 'dark' ? 0.3 : 0.08}
            transparent
            opacity={dimHostDetails ? 0.12 : 0.85}
          />
          <Edges color={dimHostDetails ? tokens.scene.wireBase : tokens.scene.deckEdge} />
        </mesh>
        {MEZZANINE_PILLARS.map((p, idx) => (
          <mesh key={idx} position={p}>
            <boxGeometry args={[0.16, 0.72, 0.16]} />
            <meshStandardMaterial
              color={tokens.scene.deckEdge}
              roughness={0.4}
              metalness={0.4}
              transparent
              opacity={dimHostDetails ? 0.12 : 0.85}
            />
          </mesh>
        ))}
      </group>

      {/* ===================== 5 NODE-LEVEL DAEMONSETS (seated flush at y = 1.45) ===================== */}
      <ArchBlock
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

      <ArchBlock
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

      <ArchBlock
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

      <ArchBlock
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
        from={L1_CONDUIT_UBLK_TO_UBLKD_FROM}
        to={L1_CONDUIT_UBLK_TO_UBLKD_TO}
        category="storage"
        arcHeight={0.65}
        bidirectional
        active={activeFlows.has('ublk-to-ublkd')}
        dimmed={dimHostDetails}
        radius={0.04}
      />
      <DataConduit
        from={L1_CONDUIT_UBLKD_TO_XFS_FROM}
        to={L1_CONDUIT_UBLKD_TO_XFS_TO}
        category="storage"
        arcHeight={0.65}
        bidirectional
        active={activeFlows.has('ublkd-to-xfs')}
        dimmed={dimHostDetails}
        radius={0.04}
      />
      <DataConduit
        from={L1_CONDUIT_DART_TO_XFS_FROM}
        to={L1_CONDUIT_DART_TO_XFS_TO}
        category="network"
        arcHeight={0.75}
        active={activeFlows.has('dart-p2p-link')}
        dimmed={dimHostDetails}
        radius={0.04}
      />
      <DataConduit
        from={L1_CONDUIT_AGENT_TO_FASTLET_FROM}
        to={L1_CONDUIT_AGENT_TO_FASTLET_TO}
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
