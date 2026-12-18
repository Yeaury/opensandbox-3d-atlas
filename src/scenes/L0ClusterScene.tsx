import React from 'react';
import { Edges } from '@react-three/drei';
import { SpatialTag } from '../primitives/SpatialTag';
import {
  FASTLET_1_WORLD,
  L0_CONTROL_BOXES,
  NODE_A_ORIGIN,
  NODE_B_ORIGIN,
  getWorldEntityAnchor,
} from '../schema/spatial';
import { THEME_TOKENS } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import { ArchBlock } from '../primitives/ArchBlock';
import { GlassChassis } from '../primitives/GlassChassis';
import { DataConduit } from '../primitives/DataConduit';

interface L0ClusterSceneProps {
  children?: React.ReactNode;
}

export const L0ClusterScene: React.FC<L0ClusterSceneProps> = ({ children }) => {
  const level = useAppStore((s) => s.level);
  const theme = useAppStore((s) => s.theme);
  const showLabels = useAppStore((s) => s.showLabels);
  const selectEntity = useAppStore((s) => s.selectEntity);
  const setLevel = useAppStore((s) => s.setLevel);

  const tokens = THEME_TOKENS[theme];
  const { activeEntities, activeFlows } = useActiveScenarioVisuals();

  const controlDimmed = level !== 'L0';
  const nodeBDimmed = level !== 'L0';
  const showL0Labels = level === 'L0';

  return (
    <group>
      {/* ===================== NORTH CONTROL PLANE DECK ===================== */}
      <group>
        {/* Elevated Control Plane Platform */}
        <mesh position={[0, 3.8, -12.5]} receiveShadow>
          <boxGeometry args={[30.4, 0.45, 9.2]} />
          <meshStandardMaterial
            color={tokens.scene.deckFill}
            roughness={0.55}
            metalness={theme === 'dark' ? 0.35 : 0.08}
            transparent={controlDimmed}
            opacity={controlDimmed ? 0.16 : 0.94}
          />
          <Edges color={controlDimmed ? tokens.scene.wireBase : tokens.scene.deckEdge} threshold={15} />
        </mesh>

        {/* Deck title plate */}
        {showLabels && showL0Labels && (
          <SpatialTag position={[0, 4.45, -17.1]} visible={showLabels && showL0Labels} zIndex={9}>
            <div
              className="spatial-label compact"
              style={{
                background: tokens.scene.labelBg,
                border: `1px solid ${tokens.categories.control.primary}`,
                color: tokens.categories.control.primary,
              }}
            >
              <div className="spatial-label-title">CONTROL PLANE · 控制面与制品中心</div>
            </div>
          </SpatialTag>
        )}

        {/* Control plane blocks */}
        <ArchBlock
          id="sdk-clients"
          position={L0_CONTROL_BOXES['sdk-clients'].pos}
          size={L0_CONTROL_BOXES['sdk-clients'].size}
          category="dataplane"
          title="SDKs / CLI / MCP"
          subtitle="Py · TS · Go · Kotlin · C#"
          dimmed={controlDimmed}
          labelVisible={showL0Labels}
          scenarioActive={activeEntities.has('sdk-clients')}
        />

        <ArchBlock
          id="osb-server"
          position={L0_CONTROL_BOXES['osb-server'].pos}
          size={L0_CONTROL_BOXES['osb-server'].size}
          category="control"
          title="OpenSandbox Server"
          subtitle="CompositeSandboxService"
          badgeText="FastAPI"
          dimmed={controlDimmed}
          labelVisible={showL0Labels}
          scenarioActive={activeEntities.has('osb-server')}
        />

        <ArchBlock
          id="osb-ingress"
          position={L0_CONTROL_BOXES['osb-ingress'].pos}
          size={L0_CONTROL_BOXES['osb-ingress'].size}
          category="dataplane"
          title="Ingress Gateway"
          subtitle="Signed f1. / Auto-Renew"
          dimmed={controlDimmed}
          labelVisible={showL0Labels}
          scenarioActive={activeEntities.has('osb-ingress')}
        />

        <ArchBlock
          id="k8s-apiserver"
          position={L0_CONTROL_BOXES['k8s-apiserver'].pos}
          size={L0_CONTROL_BOXES['k8s-apiserver'].size}
          category="control"
          title="Kubernetes API"
          subtitle="sandbox.fast.io/v1alpha2"
          badgeText="CRDs"
          dimmed={controlDimmed}
          labelVisible={showL0Labels}
          scenarioActive={activeEntities.has('k8s-apiserver')}
        />

        <ArchBlock
          id="osb-k8s-operator"
          position={L0_CONTROL_BOXES['osb-k8s-operator'].pos}
          size={L0_CONTROL_BOXES['osb-k8s-operator'].size}
          category="control"
          title="OSB K8s Operator"
          subtitle="BatchSandbox · Pool"
          dimmed={controlDimmed}
          labelVisible={showL0Labels}
          scenarioActive={activeEntities.has('osb-k8s-operator')}
        />

        <ArchBlock
          id="fsb-fastpath"
          position={L0_CONTROL_BOXES['fsb-fastpath'].pos}
          size={L0_CONTROL_BOXES['fsb-fastpath'].size}
          category="control"
          title="FSB FastPath"
          subtitle="Multi-Active gRPC · Top-K"
          badgeText="17 RPCs"
          dimmed={controlDimmed}
          labelVisible={showL0Labels}
          scenarioActive={activeEntities.has('fsb-fastpath')}
        />

        <ArchBlock
          id="fsb-reconcilers"
          position={L0_CONTROL_BOXES['fsb-reconcilers'].pos}
          size={L0_CONTROL_BOXES['fsb-reconcilers'].size}
          category="control"
          title="FSB Reconcilers"
          subtitle="Sandbox · Pool · Template"
          dimmed={controlDimmed}
          labelVisible={showL0Labels}
          scenarioActive={activeEntities.has('fsb-reconcilers')}
        />

        <ArchBlock
          id="artifact-registry"
          position={L0_CONTROL_BOXES['artifact-registry'].pos}
          size={L0_CONTROL_BOXES['artifact-registry'].size}
          category="storage"
          title="S3 / OCI Registry"
          subtitle="Template Builder · Blobs"
          badgeText="OCI"
          dimmed={controlDimmed}
          labelVisible={showL0Labels}
          scenarioActive={activeEntities.has('artifact-registry')}
        />
      </group>

      {/* ===================== NODE A (PRIMARY INTERACTIVE NODE) ===================== */}
      <group position={NODE_A_ORIGIN}>
        <GlassChassis
          id="node-a"
          position={[0, 3.4, 0]}
          size={[13.6, 6.8, 10.6]}
          category="fastlet"
          title="Worker Node A · ecs.ebmg9ae.48xlarge"
          subtitle={level === 'L0' ? '192c / 755GiB · 点顶部 L1 切换宿主机剖面' : 'X-Ray 剖面模式 · KVM / XFS / ublk'}
          mode={level === 'L0' ? 'solid' : 'cutaway'}
          showLabel={level === 'L0' || level === 'L1'}
          onSelect={() => {
            selectEntity('runtime-agent');
          }}
        />
        {/* Node A detailed interior (L1 & L2 scenes mounted here) */}
        {children}
      </group>

      {/* ===================== NODE B (PEER WORKER NODE) ===================== */}
      <group position={NODE_B_ORIGIN}>
        <GlassChassis
          id="node-b"
          position={[0, 3.4, 0]}
          size={[13.6, 6.8, 10.6]}
          category="network"
          title="Worker Node B · 对等裸金属节点"
          subtitle="DART P2P 对等缓存 · 跨节点 Resume / RootfsOnly 异构冷启"
          mode={nodeBDimmed ? 'ghost' : 'solid'}
          showLabel={showL0Labels}
          onSelect={() => selectEntity('dart-p2p')}
        >
          {/* Compact internal silhouette of Node B so it looks like a twin bare-metal host */}
          {!nodeBDimmed && (
            <group position={[0, -3.4, 0]}>
              <mesh position={[0, 0.55, -2.0]}>
                <boxGeometry args={[12.0, 0.75, 4.6]} />
                <meshStandardMaterial
                  color={tokens.categories.storage.surface}
                  transparent
                  opacity={0.75}
                  roughness={0.45}
                />
                <Edges color={tokens.categories.storage.edge} />
              </mesh>
              <mesh position={[-2.1, 1.9, 3.1]}>
                <boxGeometry args={[3.4, 1.0, 2.2]} />
                <meshStandardMaterial
                  color={activeEntities.has('node-b') ? tokens.categories.network.primary : tokens.categories.network.surface}
                  emissive={tokens.categories.network.emissive}
                  emissiveIntensity={activeEntities.has('node-b') ? 0.9 : 0.15}
                  transparent
                  opacity={0.85}
                />
                <Edges color={tokens.categories.network.edge} />
              </mesh>
              <mesh position={[-1.6, 3.5, -1.4]}>
                <boxGeometry args={[7.2, 3.6, 5.2]} />
                <meshPhysicalMaterial
                  color={activeEntities.has('node-b') ? tokens.categories.vm.primary : tokens.categories.fastlet.surface}
                  emissive={tokens.categories.fastlet.emissive}
                  emissiveIntensity={activeEntities.has('node-b') ? 0.5 : 0.08}
                  transparent
                  opacity={0.45}
                  roughness={0.28}
                />
                <Edges color={tokens.categories.fastlet.edge} />
              </mesh>
              <mesh position={[4.2, 2.7, -1.4]}>
                <boxGeometry args={[3.8, 2.5, 4.8]} />
                <meshPhysicalMaterial
                  color={tokens.categories.vm.surface}
                  transparent
                  opacity={0.42}
                  roughness={0.35}
                />
                <Edges color={tokens.categories.vm.edge} />
              </mesh>
            </group>
          )}
        </GlassChassis>
      </group>

      {/* ===================== L0 INTER-COMPONENT CONDUITS ===================== */}
      <DataConduit
        from={getWorldEntityAnchor('sdk-clients')}
        to={getWorldEntityAnchor('osb-server')}
        category="dataplane"
        arcHeight={0.9}
        active={activeFlows.has('sdk-to-osb')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={getWorldEntityAnchor('sdk-clients')}
        to={getWorldEntityAnchor('osb-ingress')}
        category="dataplane"
        arcHeight={0.8}
        active={activeFlows.has('sdk-to-ingress')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={getWorldEntityAnchor('osb-server')}
        to={getWorldEntityAnchor('fsb-fastpath')}
        category="control"
        arcHeight={2.0}
        active={activeFlows.has('osb-to-fastpath')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={getWorldEntityAnchor('fsb-fastpath')}
        to={getWorldEntityAnchor('k8s-apiserver')}
        category="control"
        arcHeight={1.2}
        active={activeFlows.has('fastpath-to-k8s')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={getWorldEntityAnchor('fsb-reconcilers')}
        to={getWorldEntityAnchor('k8s-apiserver')}
        category="control"
        arcHeight={1.1}
        bidirectional
        active={activeFlows.has('reconciler-to-k8s')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={getWorldEntityAnchor('fsb-fastpath')}
        to={[FASTLET_1_WORLD[0], FASTLET_1_WORLD[1] + 2.1, FASTLET_1_WORLD[2]]}
        category="control"
        arcHeight={3.4}
        active={activeFlows.has('fastpath-to-fastlet')}
        dimmed={level === 'L2' ? false : level === 'L1'}
      />
      <DataConduit
        from={getWorldEntityAnchor('osb-ingress')}
        to={[FASTLET_1_WORLD[0] - 2.3, FASTLET_1_WORLD[1] + 1.5, FASTLET_1_WORLD[2] + 1.5]}
        category="dataplane"
        arcHeight={3.0}
        bidirectional
        active={activeFlows.has('ingress-to-fastlet')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={getWorldEntityAnchor('fsb-fastpath')}
        to={getWorldEntityAnchor('node-b-fastlet')}
        category="control"
        arcHeight={3.2}
        active={activeFlows.has('fastpath-to-node-b')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={getWorldEntityAnchor('artifact-registry')}
        to={getWorldEntityAnchor('node-b-dart')}
        category="storage"
        arcHeight={3.2}
        active={activeFlows.has('registry-to-node-b')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={[NODE_A_ORIGIN[0] + 2.1, 2.2, NODE_A_ORIGIN[2] + 3.1]}
        to={getWorldEntityAnchor('artifact-registry')}
        category="storage"
        arcHeight={4.2}
        active={activeFlows.has('node-a-to-registry')}
        dimmed={controlDimmed}
      />
      {/* Inter-node DART P2P 4MiB Chunk Bus */}
      <DataConduit
        from={[NODE_A_ORIGIN[0] + 6.8, 2.05, NODE_A_ORIGIN[2] + 3.1]}
        to={[NODE_B_ORIGIN[0] - 6.8, 2.05, NODE_B_ORIGIN[2] + 3.1]}
        category="network"
        arcHeight={1.2}
        bidirectional
        radius={0.07}
        pulseCount={5}
        active={activeFlows.has('dart-p2p-link')}
        dimmed={level === 'L2'}
      />
    </group>
  );
};
