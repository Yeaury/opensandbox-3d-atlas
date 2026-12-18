import React from 'react';
import { Edges } from '@react-three/drei';
import { SpatialTag } from '../primitives/SpatialTag';
import {
  FASTLET_1_WORLD,
  L0_CONTROL_BOXES,
  L1_NODE_LOCAL_BOXES,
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

/* Module-level constant endpoints (E-01 fix: zero per-render array reallocations / GPU leaks) */
const P_SDK = getWorldEntityAnchor('sdk-clients');
const P_OSB = getWorldEntityAnchor('osb-server');
const P_INGRESS = getWorldEntityAnchor('osb-ingress');
const P_SANDBOX_PROXY = getWorldEntityAnchor('fsb-sandbox-proxy');
const P_K8S = getWorldEntityAnchor('k8s-apiserver');
const P_FASTPATH = getWorldEntityAnchor('fsb-fastpath');
const P_RECONCILERS = getWorldEntityAnchor('fsb-reconcilers');
const P_REGISTRY = getWorldEntityAnchor('artifact-registry');

const P_FASTLET1_TOP: [number, number, number] = [
  FASTLET_1_WORLD[0],
  FASTLET_1_WORLD[1] + 2.1,
  FASTLET_1_WORLD[2],
];
const P_FASTLET1_PROXY: [number, number, number] = [
  FASTLET_1_WORLD[0] - 2.45,
  FASTLET_1_WORLD[1] - 0.5,
  FASTLET_1_WORLD[2] - 1.45,
];
const P_NODE_B_FASTLET = getWorldEntityAnchor('node-b-fastlet');
const P_NODE_B_DART_TOP: [number, number, number] = [
  NODE_B_ORIGIN[0] - 2.1,
  2.45,
  NODE_B_ORIGIN[2] + 3.1,
];

// V-05 fix: anchor DART P2P arc directly onto Node A's real cyan dart-p2p block (x=+0.05), NOT red NodeJanitor!
const P_NODE_A_DART_TOP: [number, number, number] = [
  NODE_A_ORIGIN[0] + L1_NODE_LOCAL_BOXES['dart-p2p'].pos[0],
  L1_NODE_LOCAL_BOXES['dart-p2p'].pos[1] + L1_NODE_LOCAL_BOXES['dart-p2p'].size[1] / 2 + 0.05,
  NODE_A_ORIGIN[2] + L1_NODE_LOCAL_BOXES['dart-p2p'].pos[2],
];
const P_DART_MID_TAG: [number, number, number] = [
  (P_NODE_A_DART_TOP[0] + P_NODE_B_DART_TOP[0]) * 0.5,
  4.35,
  P_NODE_A_DART_TOP[2],
];

interface L0ClusterSceneProps {
  children?: React.ReactNode;
}

export const L0ClusterScene: React.FC<L0ClusterSceneProps> = ({ children }) => {
  const level = useAppStore((s) => s.level);
  const theme = useAppStore((s) => s.theme);
  const showLabels = useAppStore((s) => s.showLabels);
  const selectEntity = useAppStore((s) => s.selectEntity);

  const tokens = THEME_TOKENS[theme];
  const { activeEntities, activeFlows } = useActiveScenarioVisuals();

  const controlDimmed = level !== 'L0';
  const nodeBDimmed = level !== 'L0';
  const showL0Labels = level === 'L0';

  return (
    <group>
      {/* ===================== NORTH CONTROL PLANE DECK ===================== */}
      <group>
        {/* Elevated Control Plane Platform (top surface = 4.025, all 9 blocks seated flush) */}
        <mesh position={[0, 3.8, -12.5]} receiveShadow>
          <boxGeometry args={[30.8, 0.45, 9.4]} />
          <meshStandardMaterial
            color={tokens.scene.deckFill}
            roughness={0.55}
            metalness={theme === 'dark' ? 0.35 : 0.08}
            transparent={controlDimmed}
            opacity={controlDimmed ? 0.16 : 0.94}
          />
          <Edges color={controlDimmed ? tokens.scene.wireBase : tokens.scene.deckEdge} threshold={15} />
        </mesh>

        {/* V-02 fix: Deck title anchored cleanly above rear north edge so it never collides with blocks */}
        {showLabels && showL0Labels && (
          <SpatialTag position={[0, 7.1, -17.3]} visible zIndex={9}>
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

        {/* Control plane blocks — all seated flush on y = 4.025 */}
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
          id="osb-ingress"
          position={L0_CONTROL_BOXES['osb-ingress'].pos}
          size={L0_CONTROL_BOXES['osb-ingress'].size}
          category="dataplane"
          title="Ingress Gateway"
          subtitle="f1. Scope · Wake-on-Access"
          dimmed={controlDimmed}
          labelVisible={showL0Labels}
          scenarioActive={activeEntities.has('osb-ingress')}
        />

        <ArchBlock
          id="fsb-sandbox-proxy"
          position={L0_CONTROL_BOXES['fsb-sandbox-proxy'].pos}
          size={L0_CONTROL_BOXES['fsb-sandbox-proxy'].size}
          category="dataplane"
          title="FSB Sandbox Proxy"
          subtitle="CENTRAL_PROXY :8080"
          badgeText=":8080"
          dimmed={controlDimmed}
          labelVisible={showL0Labels}
          compactLabel
          scenarioActive={activeEntities.has('fsb-sandbox-proxy')}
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
          id="k8s-apiserver"
          position={L0_CONTROL_BOXES['k8s-apiserver'].pos}
          size={L0_CONTROL_BOXES['k8s-apiserver'].size}
          category="control"
          title="Kubernetes API"
          subtitle="4 FSB CRDs · BatchSandbox"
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
          badgeText="OCI/S3"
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
          subtitle={level === 'L0' ? '192c / 755GiB · 顶部 L1 切宿主机剖面' : 'X-Ray 剖面 · KVM / XFS / ublk / NodeAgent'}
          mode={level === 'L0' ? 'solid' : 'cutaway'}
          showLabel={level === 'L0' || level === 'L1'}
          labelOffset={[0, 3.55, -5.0]}
          highlighted={activeEntities.has('node-a')}
          onSelect={() => {
            selectEntity('runtime-agent');
          }}
        />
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
          subtitle="Native S3 DART 对等缓存 · 跨节点 Resume / RootfsOnly 异构冷启"
          mode={nodeBDimmed ? 'ghost' : 'solid'}
          showLabel={showL0Labels}
          labelOffset={[0, 3.55, -5.0]}
          highlighted={activeEntities.has('node-b')}
          onSelect={() => selectEntity('dart-p2p')}
        >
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
              <mesh position={[-2.1, 1.95, 3.1]}>
                <boxGeometry args={[3.0, 1.0, 2.2]} />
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

      {/* ===================== L0 INTER-COMPONENT CONDUITS (constant anchors) ===================== */}
      <DataConduit
        from={P_SDK}
        to={P_OSB}
        category="dataplane"
        arcHeight={0.9}
        active={activeFlows.has('sdk-to-osb')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={P_SDK}
        to={P_INGRESS}
        category="dataplane"
        arcHeight={0.65}
        active={activeFlows.has('sdk-to-ingress')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={P_INGRESS}
        to={P_SANDBOX_PROXY}
        category="dataplane"
        arcHeight={0.55}
        active={activeFlows.has('ingress-to-fastlet')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={P_OSB}
        to={P_FASTPATH}
        category="control"
        arcHeight={2.0}
        active={activeFlows.has('osb-to-fastpath')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={P_FASTPATH}
        to={P_K8S}
        category="control"
        arcHeight={1.2}
        active={activeFlows.has('fastpath-to-k8s')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={P_RECONCILERS}
        to={P_K8S}
        category="control"
        arcHeight={1.1}
        bidirectional
        active={activeFlows.has('reconciler-to-k8s')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={P_FASTPATH}
        to={P_FASTLET1_TOP}
        category="control"
        arcHeight={3.4}
        active={activeFlows.has('fastpath-to-fastlet')}
        dimmed={level === 'L2' ? false : level === 'L1'}
      />
      <DataConduit
        from={P_SANDBOX_PROXY}
        to={P_FASTLET1_PROXY}
        category="dataplane"
        arcHeight={3.0}
        bidirectional
        active={activeFlows.has('ingress-to-fastlet')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={P_FASTPATH}
        to={P_NODE_B_FASTLET}
        category="control"
        arcHeight={3.2}
        active={activeFlows.has('fastpath-to-node-b')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={P_REGISTRY}
        to={P_NODE_B_DART_TOP}
        category="storage"
        arcHeight={3.2}
        active={activeFlows.has('registry-to-node-b')}
        dimmed={controlDimmed}
      />
      <DataConduit
        from={P_NODE_A_DART_TOP}
        to={P_REGISTRY}
        category="storage"
        arcHeight={4.2}
        active={activeFlows.has('node-a-to-registry')}
        dimmed={controlDimmed}
      />
      {/* V-05 fix: Inter-node Native S3 DART P2P Bus anchored from real Node A dart-p2p to Node B dart-p2p */}
      <DataConduit
        from={P_NODE_A_DART_TOP}
        to={P_NODE_B_DART_TOP}
        category="network"
        arcHeight={2.6}
        bidirectional
        radius={0.07}
        pulseCount={5}
        active={activeFlows.has('dart-p2p-link')}
        dimmed={level === 'L2'}
      />
      {showLabels && showL0Labels && (
        <SpatialTag position={P_DART_MID_TAG} visible zIndex={11}>
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${tokens.categories.network.primary}`,
              color: tokens.categories.network.primary,
            }}
          >
            <div className="spatial-label-title">DART P2P · Native S3 4MiB</div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};
