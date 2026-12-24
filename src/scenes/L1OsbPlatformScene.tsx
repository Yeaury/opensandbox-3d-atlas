import React from 'react';
import { Edges, RoundedBox } from '@react-three/drei';
import { DataConduit } from '../primitives/DataConduit';
import { SpatialTag } from '../primitives/SpatialTag';
import { THEME_TOKENS } from '../theme/tokens';
import { accentEmissiveProps, anodizedMetalProps } from '../theme/materials';
import { useAppStore } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import {
  ClientPoolConsole,
  EcosystemGatewayHub,
  IngressDissectedBay,
  NodeAgentPipelineRig,
  OsbServerPlatformHub,
  StateBusStorageRig,
  TenantVaultControlUnit,
} from '../models/osb/OsbPlatformModels';
import type { EntityCategory } from '../schema/types';

type Vec3 = [number, number, number];

/* ============================================================================
 * Module-Level Frozen Spatial Contract & Orthogonal Bus Anchors
 * (ZERO inline array literals passed to <DataConduit /> or R3F geometry!)
 * Stage Floor Plinth top surface = -1.6 + 0.24 / 2 = -1.48.
 * Every hardware rig sits strictly flush on y_bottom = -1.48.
 * ========================================================================== */

const STAGE = {
  floorPos: [0, -1.6, 0] as Vec3,
  floorSize: [22.4, 0.24, 12.8] as Vec3,
  crownBannerPos: [0, 4.15, -6.2] as Vec3,
};

const BAY_PLATES: Array<{
  id: string;
  x: number;
  width: number;
  depth: number;
  accent: EntityCategory;
}> = [
  { id: 'west-ecosystem-pool', x: -7.3, width: 6.0, depth: 10.4, accent: 'dataplane' },
  { id: 'center-control-bus', x: 0.0, width: 7.2, depth: 10.4, accent: 'control' },
  { id: 'east-ingress-obs', x: 7.3, width: 6.0, depth: 10.4, accent: 'fastlet' },
];

const AISLE_TRENCH_XS = [-3.9, 3.95];
const STAGE_CORNER_BOLTS: Array<[number, number]> = [
  [-10.82, -6.02],
  [10.82, -6.02],
  [-10.82, 6.02],
  [10.82, 6.02],
];

const MODELS = {
  ecosystem: {
    pos: [-7.3, -0.48, -2.55] as Vec3,
    size: [5.0, 2.0, 3.8] as Vec3,
    labelOffset: [-0.35, 1.56, -0.35] as Vec3,
    pinOffset: [0, 0.62, 0] as Vec3,
  },
  clientPool: {
    pos: [-7.3, -0.58, 2.45] as Vec3,
    size: [5.0, 1.8, 3.8] as Vec3,
    labelOffset: [-0.45, 1.28, 0.52] as Vec3,
    pinOffset: [0, 0.44, 0] as Vec3,
  },
  osbServer: {
    pos: [0.0, -0.18, -2.65] as Vec3,
    size: [6.4, 2.6, 3.8] as Vec3,
    labelOffset: [0.0, 2.48, -0.35] as Vec3,
    pinOffset: [0, 0.94, -0.25] as Vec3,
  },
  tenantVault: {
    pos: [-1.7, -0.58, 2.35] as Vec3,
    size: [3.0, 1.8, 3.8] as Vec3,
    labelOffset: [-0.88, 1.62, 0.18] as Vec3,
    pinOffset: [0, 0.56, 0.1] as Vec3,
  },
  stateBus: {
    pos: [1.7, -0.58, 2.35] as Vec3,
    size: [3.0, 1.8, 3.8] as Vec3,
    labelOffset: [0.88, 1.06, 0.85] as Vec3,
    pinOffset: [0, 0.5, 0] as Vec3,
  },
  ingress: {
    pos: [7.3, -0.33, -2.55] as Vec3,
    size: [5.2, 2.3, 3.8] as Vec3,
    labelOffset: [0.35, 1.66, -0.35] as Vec3,
    pinOffset: [0, 0.72, 0] as Vec3,
  },
  nodeAgent: {
    pos: [7.3, -0.58, 2.45] as Vec3,
    size: [5.2, 1.8, 3.8] as Vec3,
    labelOffset: [0.45, 1.36, 0.48] as Vec3,
    pinOffset: [0, 0.48, 0] as Vec3,
  },
};

/* All 8 frozen module-level DataConduit coordinates (zero per-render allocations!) */
const CONDUIT = {
  // 1. l1osb-eco-to-tenant: osb-ecosystem-gateways -> osb-tenant-vault-cp (West-Center aisle outer lane)
  ecoToTenantFrom: [-4.82, -1.14, -1.85] as Vec3,
  ecoToTenantWaypoints: [
    [-4.06, -1.14, -1.85] as Vec3,
    [-4.06, -1.14, 1.85] as Vec3,
  ],
  ecoToTenantTo: [-3.18, -1.14, 1.85] as Vec3,

  // 2. l1osb-pool-to-bus: osb-client-pool <-> osb-state-bus (front perimeter apron bypassing TenantVault)
  poolToBusFrom: [-4.82, -1.2, 3.32] as Vec3,
  poolToBusWaypoints: [
    [-4.16, -1.2, 3.32] as Vec3,
    [-4.16, -1.2, 4.72] as Vec3,
    [1.7, -1.2, 4.72] as Vec3,
  ],
  poolToBusTo: [1.7, -1.2, 4.22] as Vec3,

  // 3. l1osb-pool-to-server: osb-client-pool -> osb-server (West-Center aisle inner lane)
  poolToServerFrom: [-4.82, -1.04, 1.32] as Vec3,
  poolToServerWaypoints: [
    [-3.72, -1.04, 1.32] as Vec3,
    [-3.72, -1.04, -2.55] as Vec3,
  ],
  poolToServerTo: [-3.18, -1.04, -2.55] as Vec3,

  // 4. l1osb-tenant-to-server: osb-tenant-vault-cp <-> osb-server (Center-Left bridge)
  tenantToServerFrom: [-1.65, -1.06, 0.47] as Vec3,
  tenantToServerTo: [-1.65, -1.06, -0.77] as Vec3,

  // 5. l1osb-server-to-bus: osb-server <-> osb-state-bus (Center-Right bridge)
  serverToBusFrom: [1.65, -1.06, -0.77] as Vec3,
  serverToBusTo: [1.65, -1.06, 0.47] as Vec3,

  // 6. l1osb-ingress-to-bus: osb-ingress <-> osb-state-bus (East-Center aisle)
  ingressToBusFrom: [4.72, -1.12, -1.62] as Vec3,
  ingressToBusWaypoints: [
    [3.95, -1.12, -1.62] as Vec3,
    [3.95, -1.12, 2.35] as Vec3,
  ],
  ingressToBusTo: [3.18, -1.12, 2.35] as Vec3,

  // 7. l1osb-ingress-to-server: osb-ingress -> osb-server (East-Center direct high-speed link)
  ingressToServerFrom: [4.72, -0.96, -2.65] as Vec3,
  ingressToServerTo: [3.18, -0.96, -2.65] as Vec3,

  // 8. l1osb-nodeagent-to-eco: high overhead arc from NodeAgent OSS dish to Ecosystem Console BFF
  nodeAgentToEcoFrom: [8.9, 0.45, 2.45] as Vec3,
  nodeAgentToEcoTo: [-8.6, 0.35, -2.55] as Vec3,
};

/**
 * `L1-OSB` Independent Industrial Workbench:
 * OpenSandbox Platform Control Plane, State Bus, Intelligent Gateway & Observability Pipeline.
 * Dissects the 7 core platform hardware assemblies across 3 functional bays seated flush on y = -1.48.
 */
export const L1OsbPlatformScene: React.FC = () => {
  const theme = useAppStore((s) => s.theme);
  const showLabels = useAppStore((s) => s.showLabels);
  const tokens = THEME_TOKENS[theme];
  const { hasActiveScenario, activeEntities, activeFlows } = useActiveScenarioVisuals();

  const dimInactive = (flowKey: string) => hasActiveScenario && !activeFlows.has(flowKey);

  return (
    <group>
      {/* ===================== MAIN CHAMFERED ARCHITECTURAL STAGE PLINTH ===================== */}
      <RoundedBox
        args={STAGE.floorSize}
        radius={0.075}
        smoothness={3}
        position={STAGE.floorPos}
        receiveShadow
        raycast={() => null}
      >
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
        <Edges color={tokens.materials.chamferEdge} threshold={20} />
      </RoundedBox>

      {/* Machined corner anchor bolts on stage perimeter */}
      {STAGE_CORNER_BOLTS.map(([bx, bz], idx) => (
        <mesh key={idx} position={[bx, -1.465, bz]} raycast={() => null}>
          <cylinderGeometry args={[0.14, 0.16, 0.03, 6]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
      ))}

      {/* Subtle recessed inter-bay conduit trench rails along West-Center & East-Center aisles */}
      {AISLE_TRENCH_XS.map((ax, idx) => (
        <mesh key={idx} position={[ax, -1.472, 0.0]} receiveShadow raycast={() => null}>
          <boxGeometry args={[0.68, 0.016, 10.2]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'pcb' })} />
        </mesh>
      ))}

      {/* ===================== 3 RECESSED BRUSHED FUNCTIONAL BAY PLATES ===================== */}
      {BAY_PLATES.map((bay) => {
        const accentCol = tokens.categories[bay.accent].primary;
        const halfW = bay.width * 0.5;
        const halfD = bay.depth * 0.5;
        return (
          <group key={bay.id} position={[bay.x, 0, 0]}>
            {/* Recessed brushed functional bay floor plate (top y = -1.474 -> clean below SelectionBeacon at -1.466!) */}
            <mesh position={[0, -1.486, 0]} receiveShadow raycast={() => null}>
              <boxGeometry args={[bay.width - 0.16, 0.024, bay.depth - 0.16]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
            </mesh>

            {/* Machined raised perimeter bezel frame (y = -1.46, height = 0.03) outlining the recessed bay */}
            <mesh position={[0, -1.46, -halfD + 0.05]} receiveShadow raycast={() => null}>
              <boxGeometry args={[bay.width, 0.03, 0.1]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
            </mesh>
            <mesh position={[0, -1.46, halfD - 0.05]} receiveShadow raycast={() => null}>
              <boxGeometry args={[bay.width, 0.03, 0.1]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
            </mesh>
            <mesh position={[-halfW + 0.05, -1.46, 0]} receiveShadow raycast={() => null}>
              <boxGeometry args={[0.1, 0.03, bay.depth - 0.2]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
            </mesh>
            <mesh position={[halfW - 0.05, -1.46, 0]} receiveShadow raycast={() => null}>
              <boxGeometry args={[0.1, 0.03, bay.depth - 0.2]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
            </mesh>

            {/* Subtle front-apron functional bay accent line */}
            <mesh position={[0, -1.468, halfD + 0.36]} raycast={() => null}>
              <boxGeometry args={[bay.width * 0.44, 0.022, 0.075]} />
              <meshStandardMaterial {...accentEmissiveProps(tokens, accentCol, { active: false })} />
            </mesh>
          </group>
        );
      })}

      {/* ===================== TOP REAR STAGE CROWN BANNER ===================== */}
      {showLabels && (
        <SpatialTag
          position={STAGE.crownBannerPos}
          accentColor={tokens.categories.control.primary}
          scope="deck3"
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
              OSB 平台总控、状态总线与智能网关 · Control Plane × Bus × Gateway × NodeAgent
            </div>
          </div>
        </SpatialTag>
      )}

      {/* ===================== WEST BAY (deck4): ECOSYSTEM GATEWAYS & CLIENT POOL ===================== */}
      <EcosystemGatewayHub
        id="osb-ecosystem-gateways"
        position={MODELS.ecosystem.pos}
        size={MODELS.ecosystem.size}
        category="dataplane"
        title="生态入口与兼容网关"
        subtitle="Console (代码保留) · E2B Shim (draft) · MCP/CLI"
        badgeText="生态接入"
        labelVisible={showLabels}
        labelScope="deck4"
        labelOffset={MODELS.ecosystem.labelOffset}
        pinOffset={MODELS.ecosystem.pinOffset}
        scenarioActive={activeEntities.has('osb-ecosystem-gateways')}
        archiveReceiving={activeFlows.has('l1osb-nodeagent-to-eco')}
      />

      <ClientPoolConsole
        id="osb-client-pool"
        position={MODELS.clientPool.pos}
        size={MODELS.clientPool.size}
        category="control"
        title="客户端侧异步预热池"
        subtitle="5 SDKs · Redis TryTakeIdle 分布式池"
        badgeText="Client Pool"
        labelVisible={showLabels}
        labelScope="deck4"
        labelOffset={MODELS.clientPool.labelOffset}
        pinOffset={MODELS.clientPool.pinOffset}
        scenarioActive={activeEntities.has('osb-client-pool')}
        syncActive={activeFlows.has('l1osb-pool-to-bus')}
      />

      {/* ===================== CENTER BAY (deck3): SERVER HUB, TENANT/VAULT & STATE BUS ===================== */}
      <OsbServerPlatformHub
        id="osb-server"
        position={MODELS.osbServer.pos}
        size={MODELS.osbServer.size}
        category="control"
        title="OpenSandbox Server 总控核心"
        subtitle="FastAPI 限流 · Docker / K8s / FSB 三路分流"
        badgeText="Control Core"
        labelVisible={showLabels}
        labelScope="deck3"
        labelOffset={MODELS.osbServer.labelOffset}
        pinOffset={MODELS.osbServer.pinOffset}
        scenarioActive={activeEntities.has('osb-server')}
        dispatchActive={
          activeFlows.has('l1osb-tenant-to-server') ||
          activeFlows.has('l1osb-server-to-bus') ||
          activeFlows.has('l1osb-ingress-to-server')
        }
      />

      <TenantVaultControlUnit
        id="osb-tenant-vault-cp"
        position={MODELS.tenantVault.pos}
        size={MODELS.tenantVault.size}
        category="security"
        title="多租户隔离与金库控制面"
        subtitle="TenantProvider · Vault SPI · AgentSandbox/gVisor"
        badgeText="Tenant · Vault"
        labelVisible={showLabels}
        labelScope="deck3"
        labelOffset={MODELS.tenantVault.labelOffset}
        pinOffset={MODELS.tenantVault.pinOffset}
        scenarioActive={activeEntities.has('osb-tenant-vault-cp')}
      />

      <StateBusStorageRig
        id="osb-state-bus"
        position={MODELS.stateBus.pos}
        size={MODELS.stateBus.size}
        category="storage"
        title="OSB 状态总线与持久化层"
        subtitle="Redis (Activity/Renew/IdlePause) · PostgreSQL"
        badgeText="Redis · PG"
        labelVisible={showLabels}
        labelScope="deck3"
        labelOffset={MODELS.stateBus.labelOffset}
        pinOffset={MODELS.stateBus.pinOffset}
        scenarioActive={activeEntities.has('osb-state-bus')}
        sweeperActive={
          activeFlows.has('l1osb-ingress-to-bus') || activeFlows.has('l1osb-server-to-bus')
        }
      />

      {/* ===================== EAST BAY (deck2 & deck1): INGRESS DISSECTED BAY & NODEAGENT PIPELINE ===================== */}
      <IngressDissectedBay
        id="osb-ingress"
        position={MODELS.ingress.pos}
        size={MODELS.ingress.size}
        category="dataplane"
        title="Ingress 智能唤醒网关剖面"
        subtitle="f1. 验签 · /internal/init 403 · Wake Flight"
        badgeText="Wake · 403"
        labelVisible={showLabels}
        labelScope="deck2"
        labelOffset={MODELS.ingress.labelOffset}
        pinOffset={MODELS.ingress.pinOffset}
        scenarioActive={activeEntities.has('osb-ingress')}
        wakeActive={
          activeFlows.has('l1osb-ingress-to-server') || activeFlows.has('l1osb-ingress-to-bus')
        }
      />

      <NodeAgentPipelineRig
        id="osb-nodeagent"
        position={MODELS.nodeAgent.pos}
        size={MODELS.nodeAgent.size}
        category="fastlet"
        title="NodeAgent 三源采集流水线"
        subtitle="CRI / eBPF / VM Console → 256MiB Pipeline → OSS"
        badgeText="OSEP-0019"
        labelVisible={showLabels}
        labelScope="deck1"
        labelOffset={MODELS.nodeAgent.labelOffset}
        pinOffset={MODELS.nodeAgent.pinOffset}
        scenarioActive={activeEntities.has('osb-nodeagent')}
        archiveActive={activeFlows.has('l1osb-nodeagent-to-eco')}
      />

      {/* ===================== 8 FROZEN MODULE-LEVEL DATA CONDUITS ===================== */}
      {/* 1. l1osb-eco-to-tenant */}
      <DataConduit
        from={CONDUIT.ecoToTenantFrom}
        to={CONDUIT.ecoToTenantTo}
        waypoints={CONDUIT.ecoToTenantWaypoints}
        mode="orthogonal"
        category="security"
        radius={0.048}
        pulseCount={4}
        active={activeFlows.has('l1osb-eco-to-tenant')}
        dimmed={dimInactive('l1osb-eco-to-tenant')}
      />

      {/* 2. l1osb-pool-to-bus */}
      <DataConduit
        from={CONDUIT.poolToBusFrom}
        to={CONDUIT.poolToBusTo}
        waypoints={CONDUIT.poolToBusWaypoints}
        mode="orthogonal"
        category="storage"
        bidirectional
        radius={0.048}
        pulseCount={4}
        active={activeFlows.has('l1osb-pool-to-bus')}
        dimmed={dimInactive('l1osb-pool-to-bus')}
      />

      {/* 3. l1osb-pool-to-server */}
      <DataConduit
        from={CONDUIT.poolToServerFrom}
        to={CONDUIT.poolToServerTo}
        waypoints={CONDUIT.poolToServerWaypoints}
        mode="orthogonal"
        category="control"
        radius={0.048}
        pulseCount={4}
        active={activeFlows.has('l1osb-pool-to-server')}
        dimmed={dimInactive('l1osb-pool-to-server')}
      />

      {/* 4. l1osb-tenant-to-server */}
      <DataConduit
        from={CONDUIT.tenantToServerFrom}
        to={CONDUIT.tenantToServerTo}
        mode="orthogonal"
        arcHeight={0}
        category="security"
        bidirectional
        radius={0.05}
        pulseCount={3}
        active={activeFlows.has('l1osb-tenant-to-server')}
        dimmed={dimInactive('l1osb-tenant-to-server')}
      />

      {/* 5. l1osb-server-to-bus */}
      <DataConduit
        from={CONDUIT.serverToBusFrom}
        to={CONDUIT.serverToBusTo}
        mode="orthogonal"
        arcHeight={0}
        category="storage"
        bidirectional
        radius={0.05}
        pulseCount={3}
        active={activeFlows.has('l1osb-server-to-bus')}
        dimmed={dimInactive('l1osb-server-to-bus')}
      />

      {/* 6. l1osb-ingress-to-bus */}
      <DataConduit
        from={CONDUIT.ingressToBusFrom}
        to={CONDUIT.ingressToBusTo}
        waypoints={CONDUIT.ingressToBusWaypoints}
        mode="orthogonal"
        category="storage"
        bidirectional
        radius={0.048}
        pulseCount={4}
        active={activeFlows.has('l1osb-ingress-to-bus')}
        dimmed={dimInactive('l1osb-ingress-to-bus')}
      />

      {/* 7. l1osb-ingress-to-server */}
      <DataConduit
        from={CONDUIT.ingressToServerFrom}
        to={CONDUIT.ingressToServerTo}
        mode="orthogonal"
        arcHeight={0}
        category="dataplane"
        radius={0.052}
        pulseCount={4}
        active={activeFlows.has('l1osb-ingress-to-server')}
        dimmed={dimInactive('l1osb-ingress-to-server')}
      />

      {/* 8. l1osb-nodeagent-to-eco: High graceful overhead arc from NodeAgent OSS dish to Ecosystem Console BFF */}
      <DataConduit
        from={CONDUIT.nodeAgentToEcoFrom}
        to={CONDUIT.nodeAgentToEcoTo}
        mode="arc"
        arcHeight={4.6}
        category="fastlet"
        radius={0.052}
        pulseCount={5}
        active={activeFlows.has('l1osb-nodeagent-to-eco')}
        dimmed={dimInactive('l1osb-nodeagent-to-eco')}
      />
    </group>
  );
};
