import React from 'react';
import { Edges, RoundedBox } from '@react-three/drei';
import { SpatialTag } from '../primitives/SpatialTag';
import {
  FASTLET_1_WORLD,
  L0_CONTROL_BOXES,
  L1_NODE_LOCAL_BOXES,
  NODE_A_DART_ANTENNA_WORLD,
  NODE_A_ORIGIN,
  NODE_B_DART_ANTENNA_WORLD,
  NODE_B_ORIGIN,
  getWorldEntityAnchor,
} from '../schema/spatial';
import { THEME_TOKENS } from '../theme/tokens';
import { anodizedMetalProps } from '../theme/materials';
import { useAppStore } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import { DataConduit } from '../primitives/DataConduit';
import { ModelAssetSlot } from '../primitives/ModelAssetSlot';
import {
  ArtifactSilos,
  FastPathLanes,
  IngressGateArch,
  K8sHelmWheel,
  K8sOperatorTower,
  OsbCubeRouter,
  ReconcilerGears,
  SandboxProxyPrism,
  SdkConsole,
} from '../models/control';
import { BareMetalChassis } from '../models/node';
import { DockerStandaloneBay } from '../models/osb/DockerStandaloneBay';

/* Module-level constant endpoints (E-01: zero per-render array reallocations / GPU leaks) */
const P_SDK = getWorldEntityAnchor('sdk-clients');
const P_OSB = getWorldEntityAnchor('osb-server');
const P_INGRESS = getWorldEntityAnchor('osb-ingress');
const P_SANDBOX_PROXY = getWorldEntityAnchor('fsb-sandbox-proxy');
const P_K8S = getWorldEntityAnchor('k8s-apiserver');
const P_OPERATOR = getWorldEntityAnchor('osb-k8s-operator');
const P_FASTPATH = getWorldEntityAnchor('fsb-fastpath');
const P_RECONCILERS = getWorldEntityAnchor('fsb-reconcilers');
const P_REGISTRY = getWorldEntityAnchor('artifact-registry');
const P_DOCKER_BAY: [number, number, number] = [-16.6, 3.15, -1.8];
const P_OSB_TO_DOCKER_WP: Array<[number, number, number]> = [
  [-11.4, 6.1, -8.8],
  [-15.2, 5.2, -4.6],
];
const P_CONTAINER_POD_TOP: [number, number, number] = [
  NODE_A_ORIGIN[0] + L1_NODE_LOCAL_BOXES['container-sandbox-pod'].pos[0],
  L1_NODE_LOCAL_BOXES['container-sandbox-pod'].pos[1] + 1.35,
  NODE_A_ORIGIN[2] + L1_NODE_LOCAL_BOXES['container-sandbox-pod'].pos[2],
];

const P_FASTLET1_TOP: [number, number, number] = [
  FASTLET_1_WORLD[0],
  FASTLET_1_WORLD[1] + 2.1,
  FASTLET_1_WORLD[2],
];
const P_FASTLET1_PROXY: [number, number, number] = [
  FASTLET_1_WORLD[0] - 1.06,
  FASTLET_1_WORLD[1] + 1.24,
  FASTLET_1_WORLD[2] - 1.52,
];
const P_NODE_B_FASTLET = getWorldEntityAnchor('node-b-fastlet');

// V-05: Anchor inter-node DART P2P arc strictly tip-to-tip between Node A & Node B microwave ring antennas
const P_NODE_A_DART_ANTENNA = NODE_A_DART_ANTENNA_WORLD;
const P_NODE_B_DART_ANTENNA = NODE_B_DART_ANTENNA_WORLD;
const P_DART_MID_TAG: [number, number, number] = [
  (P_NODE_A_DART_ANTENNA[0] + P_NODE_B_DART_ANTENNA[0]) * 0.5,
  4.95,
  P_NODE_A_DART_ANTENNA[2],
];

interface L0ClusterSceneProps {
  children?: React.ReactNode;
}

export const L0ClusterScene: React.FC<L0ClusterSceneProps> = ({ children }) => {
  const cameraLodZone = useAppStore((s) => s.cameraLodZone);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const theme = useAppStore((s) => s.theme);
  const showLabels = useAppStore((s) => s.showLabels);
  const selectEntity = useAppStore((s) => s.selectEntity);

  const tokens = THEME_TOKENS[theme];
  const { hasActiveScenario, activeEntities, activeFlows } = useActiveScenarioVisuals();

  // Unified L0-L2 world: NEVER force-dim Control Plane or Node B based on camera bookmark!
  // Only softly de-emphasize non-active conduits while a scripted scenario is actively playing.
  const dimInactiveConduit = (flowKey: string) => hasActiveScenario && !activeFlows.has(flowKey);

  // Continuous camera-distance shell transparency (no hard tie to TopBar level buttons!)
  const nodeAMode: 'solid' | 'cutaway' | 'ghost' =
    cameraLodZone === 'L2'
      ? 'ghost'
      : cameraLodZone === 'L1' || xrayMode
        ? 'cutaway'
        : 'solid';

  const k8sOrDockerActive =
    activeEntities.has('osb-k8s-operator') ||
    activeEntities.has('osb-docker-runtime') ||
    activeFlows.has('osb-to-k8s') ||
    activeFlows.has('osb-to-docker');
  const osbActiveBranch: 'k8s' | 'fastpath' | 'both' | 'none' =
    activeFlows.has('osb-to-fastpath') && k8sOrDockerActive
      ? 'both'
      : activeFlows.has('osb-to-fastpath')
        ? 'fastpath'
        : k8sOrDockerActive
          ? 'k8s'
          : 'none';

  return (
    <group>
      {/* ===================== NORTH CONTROL PLANE DECK ===================== */}
      <group>
        {/* Chamfered Elevated Control Plane Platform (top surface = 4.025, all 9 models seated flush) */}
        <RoundedBox
          args={[30.8, 0.45, 9.4]}
          radius={0.08}
          smoothness={3}
          position={[0, 3.8, -12.5]}
          receiveShadow
        >
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'dark',
            })}
          />
          <Edges
            color={tokens.materials.chamferEdge}
            threshold={20}
          />
        </RoundedBox>

        {/* V-02: Deck title anchored cleanly above rear north edge so it never collides with models */}
        {showLabels && (
          <SpatialTag
            position={[0, 7.25, -17.35]}
            accentColor={tokens.categories.control.primary}
            scope="L0"
            noLeader
            visible
            zIndex={9}
          >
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

        {/* 9 Bespoke L0 Control & Artifact Industrial Models — all seated flush on y = 4.025 */}
        <SdkConsole
          id="sdk-clients"
          position={L0_CONTROL_BOXES['sdk-clients'].pos}
          size={L0_CONTROL_BOXES['sdk-clients'].size}
          category="dataplane"
          title="SDKs / CLI / MCP"
          subtitle="Py · TS · Go · Kotlin · C#"
          labelScope="L0"
          scenarioActive={activeEntities.has('sdk-clients')}
        />

        <IngressGateArch
          id="osb-ingress"
          position={L0_CONTROL_BOXES['osb-ingress'].pos}
          size={L0_CONTROL_BOXES['osb-ingress'].size}
          category="dataplane"
          title="Ingress Gateway"
          subtitle="f1. Scope · Wake-on-Access"
          labelScope="L0"
          scenarioActive={activeEntities.has('osb-ingress')}
        />

        <SandboxProxyPrism
          id="fsb-sandbox-proxy"
          position={L0_CONTROL_BOXES['fsb-sandbox-proxy'].pos}
          size={L0_CONTROL_BOXES['fsb-sandbox-proxy'].size}
          category="dataplane"
          title="FSB Sandbox Proxy"
          subtitle="CENTRAL_PROXY :8080"
          badgeText=":8080"
          labelScope="L0"
          compactLabel
          scenarioActive={activeEntities.has('fsb-sandbox-proxy')}
        />

        <ModelAssetSlot assetKey="hero-osb-cube-router">
          <OsbCubeRouter
            id="osb-server"
            position={L0_CONTROL_BOXES['osb-server'].pos}
            size={L0_CONTROL_BOXES['osb-server'].size}
            category="control"
            title="OpenSandbox Server"
            subtitle="Docker / 纯 K8s 容器 / FSB 三路分发"
            badgeText="FastAPI"
            labelScope="L0"
            scenarioActive={activeEntities.has('osb-server')}
            activeBranch={osbActiveBranch}
          />
        </ModelAssetSlot>

        <ModelAssetSlot assetKey="hero-k8s-helm-wheel">
          <K8sHelmWheel
            id="k8s-apiserver"
            position={L0_CONTROL_BOXES['k8s-apiserver'].pos}
            size={L0_CONTROL_BOXES['k8s-apiserver'].size}
            category="control"
            title="Kubernetes API"
            subtitle="4 FSB CRDs · BatchSandbox"
            badgeText="CRDs"
            labelScope="L0"
            scenarioActive={activeEntities.has('k8s-apiserver')}
          />
        </ModelAssetSlot>

        <K8sOperatorTower
          id="osb-k8s-operator"
          position={L0_CONTROL_BOXES['osb-k8s-operator'].pos}
          size={L0_CONTROL_BOXES['osb-k8s-operator'].size}
          category="control"
          title="OSB K8s Operator"
          subtitle="BatchSandbox · Pool · AgentSandbox"
          labelOffset={[0, 0.78, 1.32]}
          pinOffset={[0, 0.28, 0.25]}
          labelScope="L0"
          scenarioActive={activeEntities.has('osb-k8s-operator')}
        />

        <FastPathLanes
          id="fsb-fastpath"
          position={L0_CONTROL_BOXES['fsb-fastpath'].pos}
          size={L0_CONTROL_BOXES['fsb-fastpath'].size}
          category="control"
          title="FSB FastPath"
          subtitle="Multi-Active gRPC · Top-K"
          badgeText="17 RPCs"
          labelScope="L0"
          scenarioActive={activeEntities.has('fsb-fastpath')}
        />

        <ReconcilerGears
          id="fsb-reconcilers"
          position={L0_CONTROL_BOXES['fsb-reconcilers'].pos}
          size={L0_CONTROL_BOXES['fsb-reconcilers'].size}
          category="control"
          title="FSB Reconcilers"
          subtitle="Sandbox · Pool · Template"
          labelScope="L0"
          scenarioActive={activeEntities.has('fsb-reconcilers')}
        />

        <ArtifactSilos
          id="artifact-registry"
          position={L0_CONTROL_BOXES['artifact-registry'].pos}
          size={L0_CONTROL_BOXES['artifact-registry'].size}
          category="storage"
          title="S3 / OCI Registry"
          subtitle="Template Builder · Blobs"
          badgeText="OCI/S3"
          labelScope="L0"
          scenarioActive={activeEntities.has('artifact-registry')}
          uploading={activeFlows.has('node-a-to-registry')}
        />
      </group>

      {/* ===================== WEST STANDALONE BAY (OPTIONAL DOCKER MODE: ZERO K8S / ZERO FSB) ===================== */}
      <DockerStandaloneBay scenarioActive={activeEntities.has('osb-docker-runtime')} />

      {/* ===================== NODE A (PRIMARY INTERACTIVE 4U BARE-METAL CHASSIS) ===================== */}
      <group position={NODE_A_ORIGIN}>
        <BareMetalChassis
          id="node-a"
          position={[0, 3.4, 0]}
          size={[13.6, 6.8, 10.6]}
          category="fastlet"
          title="Worker Node A · ecs.ebmg9ae.48xlarge"
          subtitle="192c / 755GiB · KVM / XFS / ublk / Fastlet & Container Pods"
          mode={nodeAMode}
          showLabel
          labelScope={['L0', 'L1']}
          labelOffset={[0, 3.55, -5.0]}
          highlighted={activeEntities.has('node-a')}
          onSelect={() => {
            selectEntity('runtime-agent');
          }}
        />
        {children}
      </group>

      {/* ===================== NODE B (UNIFIED TWIN 4U BARE-METAL PEER NODE) ===================== */}
      <group position={NODE_B_ORIGIN}>
        <BareMetalChassis
          id="node-b"
          position={[0, 3.4, 0]}
          size={[13.6, 6.8, 10.6]}
          category="network"
          title="Worker Node B · 对等裸金属节点"
          subtitle="Native S3 DART 对等缓存 · 跨节点 Resume / RootfsOnly 异构冷启"
          mode="solid"
          showLabel
          labelScope="L0"
          labelOffset={[0, 3.55, -5.0]}
          highlighted={activeEntities.has('node-b')}
          isPeerNode
          onSelect={() => selectEntity('dart-p2p')}
        />
      </group>

      {/* ===================== L0 INTER-COMPONENT CONDUITS (always visible across L0-L2 unified world) ===================== */}
      <DataConduit
        from={P_SDK}
        to={P_OSB}
        category="dataplane"
        arcHeight={0.95}
        active={activeFlows.has('sdk-to-osb')}
        dimmed={dimInactiveConduit('sdk-to-osb')}
      />
      <DataConduit
        from={P_SDK}
        to={P_INGRESS}
        category="dataplane"
        arcHeight={0.65}
        active={activeFlows.has('sdk-to-ingress')}
        dimmed={dimInactiveConduit('sdk-to-ingress')}
      />
      <DataConduit
        from={P_INGRESS}
        to={P_SANDBOX_PROXY}
        category="dataplane"
        arcHeight={0.55}
        active={activeFlows.has('ingress-to-fastlet')}
        dimmed={dimInactiveConduit('ingress-to-fastlet')}
      />
      {/* Track 1 (West): OpenSandbox Server -> Docker Standalone Host (Zero K8s / Zero FSB) */}
      <DataConduit
        from={P_OSB}
        to={P_DOCKER_BAY}
        waypoints={P_OSB_TO_DOCKER_WP}
        category="fastlet"
        radius={0.052}
        pulseCount={4}
        active={activeFlows.has('osb-to-docker')}
        dimmed={dimInactiveConduit('osb-to-docker')}
      />
      {/* Track 2 (Center): Pure Kubernetes Container Route (OSB Server -> K8s API -> Operator -> Container Pod) */}
      <DataConduit
        from={P_OSB}
        to={P_K8S}
        category="control"
        arcHeight={1.15}
        active={activeFlows.has('osb-to-k8s')}
        dimmed={dimInactiveConduit('osb-to-k8s')}
      />
      <DataConduit
        from={P_OPERATOR}
        to={P_CONTAINER_POD_TOP}
        category="vm"
        arcHeight={3.2}
        active={activeFlows.has('operator-to-container-pod')}
        dimmed={dimInactiveConduit('operator-to-container-pod')}
      />
      <DataConduit
        from={P_INGRESS}
        to={P_CONTAINER_POD_TOP}
        category="dataplane"
        arcHeight={3.8}
        bidirectional
        active={activeFlows.has('ingress-to-container-pod')}
        dimmed={dimInactiveConduit('ingress-to-container-pod')}
      />
      {/* Track 3 (East): High-Density FSB FastPath MicroVM Route */}
      <DataConduit
        from={P_OSB}
        to={P_FASTPATH}
        category="control"
        arcHeight={2.1}
        active={activeFlows.has('osb-to-fastpath')}
        dimmed={dimInactiveConduit('osb-to-fastpath')}
      />
      <DataConduit
        from={P_FASTPATH}
        to={P_K8S}
        category="control"
        arcHeight={1.25}
        active={activeFlows.has('fastpath-to-k8s')}
        dimmed={dimInactiveConduit('fastpath-to-k8s')}
      />
      <DataConduit
        from={P_RECONCILERS}
        to={P_K8S}
        category="control"
        arcHeight={1.15}
        bidirectional
        active={activeFlows.has('reconciler-to-k8s')}
        dimmed={dimInactiveConduit('reconciler-to-k8s')}
      />
      <DataConduit
        from={P_FASTPATH}
        to={P_FASTLET1_TOP}
        category="control"
        arcHeight={3.4}
        active={activeFlows.has('fastpath-to-fastlet')}
        dimmed={dimInactiveConduit('fastpath-to-fastlet')}
      />
      <DataConduit
        from={P_SANDBOX_PROXY}
        to={P_FASTLET1_PROXY}
        category="dataplane"
        arcHeight={3.0}
        bidirectional
        active={activeFlows.has('ingress-to-fastlet')}
        dimmed={dimInactiveConduit('ingress-to-fastlet')}
      />
      <DataConduit
        from={P_FASTPATH}
        to={P_NODE_B_FASTLET}
        category="control"
        arcHeight={3.2}
        active={activeFlows.has('fastpath-to-node-b')}
        dimmed={dimInactiveConduit('fastpath-to-node-b')}
      />
      <DataConduit
        from={P_REGISTRY}
        to={P_NODE_B_DART_ANTENNA}
        category="storage"
        arcHeight={3.2}
        active={activeFlows.has('registry-to-node-b')}
        dimmed={dimInactiveConduit('registry-to-node-b')}
      />
      <DataConduit
        from={P_NODE_A_DART_ANTENNA}
        to={P_REGISTRY}
        category="storage"
        arcHeight={4.2}
        active={activeFlows.has('node-a-to-registry')}
        dimmed={dimInactiveConduit('node-a-to-registry')}
      />
      {/* V-05: Inter-node Native S3 DART P2P Arc anchored strictly antenna-tip to antenna-tip */}
      <DataConduit
        from={P_NODE_A_DART_ANTENNA}
        to={P_NODE_B_DART_ANTENNA}
        category="network"
        arcHeight={2.5}
        bidirectional
        radius={0.068}
        pulseCount={5}
        active={activeFlows.has('dart-p2p-link')}
        dimmed={dimInactiveConduit('dart-p2p-link')}
      />
      {showLabels && (
        <SpatialTag
          position={P_DART_MID_TAG}
          anchorPosition={[P_DART_MID_TAG[0], 4.37, P_DART_MID_TAG[2]]}
          accentColor={tokens.categories.network.primary}
          highlighted={activeFlows.has('dart-p2p-link') || activeEntities.has('dart-p2p')}
          entityId="dart-p2p"
          scope="L0"
          visible
          zIndex={11}
        >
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
