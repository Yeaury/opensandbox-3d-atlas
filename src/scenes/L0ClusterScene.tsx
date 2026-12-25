import React from 'react';
import { Edges, RoundedBox } from '@react-three/drei';
import { SpatialTag } from '../primitives/SpatialTag';
import {
  FASTLET_1_WORLD,
  L0_CONTROL_BOXES,
  L0_DECK_TOP_Y,
  NODE_A_DART_ANTENNA_WORLD,
  NODE_A_ORIGIN,
  NODE_A_SIZE,
  NODE_B_DART_ANTENNA_WORLD,
  NODE_B_ORIGIN,
  NODE_B_SIZE,
  NORTH_PLAZAS,
  getWorldEntityAnchor,
} from '../schema/spatial';
import type { EntityCategory } from '../schema/types';
import { THEME_TOKENS, type ThemeTokens } from '../theme/tokens';
import { accentEmissiveProps, anodizedMetalProps } from '../theme/materials';
import { useAppStore, type TagScope } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import { DataConduit } from '../primitives/DataConduit';
import { ModelAssetSlot } from '../primitives/ModelAssetSlot';
import {
  ArtifactSilos,
  FastPathLanes,
  K8sHelmWheel,
  K8sOperatorTower,
  ReconcilerGears,
  SandboxProxyPrism,
  SdkConsole,
} from '../models/control';
import {
  ClientPoolConsole,
  EcosystemGatewayHub,
  IngressDissectedBay,
  OsbServerPlatformHub,
  StateBusStorageRig,
  TenantVaultControlUnit,
} from '../models/osb/OsbPlatformModels';
import { BareMetalChassis } from '../models/node';
import { DockerStandaloneBay } from '../models/osb/DockerStandaloneBay';

type Vec3 = [number, number, number];

/* ============================================================================
 * Module-Level Frozen Spatial Constants, Plaza Specs & Conduit Coordinates
 * (Zero per-render array reallocations / GPU buffer churn!)
 * ========================================================================== */

const SCOPE_L0_L1OSB: TagScope[] = ['L0', 'L1-OSB'];
const SCOPE_L0_L1: TagScope[] = ['L0', 'L1'];

const NODE_CHASSIS_POS: Vec3 = [0, 3.4, 0];
const NODE_A_LABEL_OFFSET: Vec3 = [0, 4.18, -5.4];
const NODE_LABEL_OFFSET: Vec3 = [0, 3.55, -5.4];

interface NorthPlazaSpec {
  id: string;
  pos: Vec3;
  size: Vec3;
  accentCategory: EntityCategory;
  bannerPos: Vec3;
  bannerTitle: string;
  columns: Vec3[];
  bolts: Vec3[];
  trimNorthPos: Vec3;
  trimSouthPos: Vec3;
  trimWestPos: Vec3;
  trimEastPos: Vec3;
  trimHorizSize: Vec3;
  trimVertSize: Vec3;
  frontAccentPos: Vec3;
  frontAccentSize: Vec3;
  girderNorthPos: Vec3;
  girderSouthPos: Vec3;
  girderHorizSize: Vec3;
  girderWestPos: Vec3;
  girderEastPos: Vec3;
  girderVertSize: Vec3;
}

function buildNorthPlazaSpec(
  id: string,
  pos: Vec3,
  size: Vec3,
  accentCategory: EntityCategory,
  bannerY: number,
  bannerTitle: string,
): NorthPlazaSpec {
  const [cx, cy, cz] = pos;
  const [w, h, d] = size;
  const hw = w * 0.5;
  const hd = d * 0.5;
  const slabBottomY = cy - h * 0.5; // 3.575
  const colInsetX = 1.15;
  const colInsetZ = 1.15;
  const trimInset = 0.16;
  const trimY = L0_DECK_TOP_Y + 0.012; // 4.037, strictly outside all model footprints
  const girderY = slabBottomY - 0.11; // 3.465, flush against slab underside 3.575
  const boltInset = 0.36;

  return {
    id,
    pos,
    size,
    accentCategory,
    bannerPos: [cx, bannerY, cz - hd - 0.15],
    bannerTitle,
    columns: [
      [cx - hw + colInsetX, 0, cz - hd + colInsetZ],
      [cx + hw - colInsetX, 0, cz - hd + colInsetZ],
      [cx - hw + colInsetX, 0, cz + hd - colInsetZ],
      [cx + hw - colInsetX, 0, cz + hd - colInsetZ],
    ],
    bolts: [
      [cx - hw + boltInset, L0_DECK_TOP_Y + 0.016, cz - hd + boltInset],
      [cx + hw - boltInset, L0_DECK_TOP_Y + 0.016, cz - hd + boltInset],
      [cx - hw + boltInset, L0_DECK_TOP_Y + 0.016, cz + hd - boltInset],
      [cx + hw - boltInset, L0_DECK_TOP_Y + 0.016, cz + hd - boltInset],
    ],
    trimNorthPos: [cx, trimY, cz - hd + trimInset],
    trimSouthPos: [cx, trimY, cz + hd - trimInset],
    trimWestPos: [cx - hw + trimInset, trimY, cz],
    trimEastPos: [cx + hw - trimInset, trimY, cz],
    trimHorizSize: [w - trimInset * 2 + 0.1, 0.024, 0.1],
    trimVertSize: [0.1, 0.024, d - trimInset * 2 - 0.1],
    frontAccentPos: [cx, cy + 0.02, cz + hd + 0.015],
    frontAccentSize: [w * 0.58, 0.09, 0.04],
    girderNorthPos: [cx, girderY, cz - hd + colInsetZ],
    girderSouthPos: [cx, girderY, cz + hd - colInsetZ],
    girderHorizSize: [w - colInsetX * 2, 0.22, 0.22],
    girderWestPos: [cx - hw + colInsetX, girderY, cz],
    girderEastPos: [cx + hw - colInsetX, girderY, cz],
    girderVertSize: [0.22, 0.22, d - colInsetZ * 2],
  };
}

const NORTH_PLAZA_SPECS: NorthPlazaSpec[] = [
  buildNorthPlazaSpec(
    'plaza-a',
    NORTH_PLAZAS.plazaA.pos,
    NORTH_PLAZAS.plazaA.size,
    'dataplane',
    7.25,
    'ECOSYSTEM & CLIENT POOL · 生态接入与客户端池',
  ),
  buildNorthPlazaSpec(
    'plaza-b',
    NORTH_PLAZAS.plazaB.pos,
    NORTH_PLAZAS.plazaB.size,
    'control',
    7.35,
    'OPENSANDBOX PLATFORM & K8S · 平台控制面与编排',
  ),
  buildNorthPlazaSpec(
    'plaza-c',
    NORTH_PLAZAS.plazaC.pos,
    NORTH_PLAZAS.plazaC.size,
    'fastlet',
    7.25,
    'FAST SANDBOX CONTROL & ARTIFACTS · 微虚机控制面与制品',
  ),
];

const COL_SHAFT_POS: Vec3 = [0, 1.7875, 0];
const COL_CAPITAL_POS: Vec3 = [0, 3.495, 0];
const COL_ANKLE_POS: Vec3 = [0, 0.18, 0];
const COL_FOOTPLATE_POS: Vec3 = [0, 0.05, 0];
const BOLT_GEO_ARGS: [number, number, number, number] = [0.12, 0.14, 0.032, 6];
const COL_CAPITAL_GEO_ARGS: [number, number, number, number] = [0.44, 0.34, 0.16, 16];
const COL_SHAFT_GEO_ARGS: [number, number, number, number] = [0.24, 0.28, 3.575, 16];
const COL_ANKLE_GEO_ARGS: [number, number, number, number] = [0.34, 0.42, 0.16, 16];
const COL_FOOTPLATE_GEO_ARGS: [number, number, number, number] = [0.5, 0.56, 0.1, 8];

/* Staggered label & surface-pin offsets for crisp 0-overlap L0 & L1-OSB readability */
const LABEL_LAYOUT: Record<string, { labelOffset: Vec3; pinOffset: Vec3 }> = {
  // Plaza A
  'sdk-clients': { labelOffset: [-0.65, 1.35, -0.35], pinOffset: [0, 0.36, 0] },
  'osb-ecosystem-gateways': { labelOffset: [0.45, 2.28, -0.45], pinOffset: [0, 0.62, 0] },
  'osb-client-pool': { labelOffset: [-0.25, 1.38, 0.65], pinOffset: [0, 0.44, 0] },
  // Plaza B
  'osb-server': { labelOffset: [-0.35, 2.42, -0.35], pinOffset: [0, 0.94, -0.25] },
  'osb-ingress': { labelOffset: [-0.45, 1.58, 0.68], pinOffset: [0, 0.72, 0] },
  'osb-tenant-vault-cp': { labelOffset: [0.22, 1.56, -0.22], pinOffset: [0, 0.56, 0.1] },
  'osb-state-bus': { labelOffset: [0.18, 0.96, 0.96], pinOffset: [0, 0.5, 0] },
  'k8s-apiserver': { labelOffset: [0.48, 2.22, -0.35], pinOffset: [0, 0.58, 0] },
  'osb-k8s-operator': { labelOffset: [0.58, 1.28, 0.75], pinOffset: [0, 0.28, 0.18] },
  // Plaza C
  'fsb-fastpath': { labelOffset: [-0.3, 1.48, -0.32], pinOffset: [0, 0.48, 0] },
  'fsb-reconcilers': { labelOffset: [-0.35, 1.06, 0.12], pinOffset: [0, 0.38, 0] },
  'fsb-sandbox-proxy': { labelOffset: [-0.25, 0.96, 0.68], pinOffset: [0, 0.34, 0] },
  'artifact-registry': { labelOffset: [0.35, 1.66, 0.0], pinOffset: [0, 0.58, 0] },
};

/* World anchors for South Row & Node A / B modules */
const P_POOL_RAW = getWorldEntityAnchor('osb-k8s-pool');
const P_OSB_POOL_TOP: Vec3 = [P_POOL_RAW[0], P_POOL_RAW[1] + 0.95, P_POOL_RAW[2]];

const P_CONTAINER_POD_RAW = getWorldEntityAnchor('container-sandbox-pod');
const P_CONTAINER_POD_TOP: Vec3 = [
  P_CONTAINER_POD_RAW[0],
  P_CONTAINER_POD_RAW[1] + 1.85,
  P_CONTAINER_POD_RAW[2],
];

const P_SNAP_RAW = getWorldEntityAnchor('osb-k8s-snapshot');
const P_OSB_SNAP_TOP: Vec3 = [P_SNAP_RAW[0], P_SNAP_RAW[1] + 0.95, P_SNAP_RAW[2]];

const P_NODEAGENT_RAW = getWorldEntityAnchor('osb-nodeagent');
const P_NODEAGENT_OSS_DISH: Vec3 = [
  P_NODEAGENT_RAW[0] + 0.8,
  P_NODEAGENT_RAW[1] + 0.6,
  P_NODEAGENT_RAW[2],
];

const P_FASTLET1_TOP: Vec3 = [
  FASTLET_1_WORLD[0],
  FASTLET_1_WORLD[1] + 2.1,
  FASTLET_1_WORLD[2],
];
const P_FASTLET1_PROXY: Vec3 = [
  FASTLET_1_WORLD[0] - 1.06,
  FASTLET_1_WORLD[1] + 1.24,
  FASTLET_1_WORLD[2] - 1.52,
];
const P_NODE_B_FASTLET = getWorldEntityAnchor('node-b-fastlet');

const P_NODE_A_DART_ANTENNA = NODE_A_DART_ANTENNA_WORLD;
const P_NODE_B_DART_ANTENNA = NODE_B_DART_ANTENNA_WORLD;
const P_DART_MID_TAG: Vec3 = [
  (P_NODE_A_DART_ANTENNA[0] + P_NODE_B_DART_ANTENNA[0]) * 0.5,
  4.95,
  P_NODE_A_DART_ANTENNA[2],
];
const P_DART_MID_ANCHOR: Vec3 = [P_DART_MID_TAG[0], 4.37, P_DART_MID_TAG[2]];

/* Frozen module-level DataConduit coordinates across all 6 campus zones */
const CONDUITS = {
  // 1. Plaza A <-> Plaza B (cleanly bridging the 3.2m avenue x in [-15.6, -12.4])
  sdkToOsbFrom: [-24.8, 5.2, -17.3] as Vec3,
  sdkToOsbTo: [-11.5, 5.3, -17.2] as Vec3,

  sdkToIngressFrom: [-24.8, 5.05, -16.0] as Vec3,
  sdkToIngressTo: [-11.0, 5.05, -11.9] as Vec3,

  ecoToTenantFrom: [-16.4, 4.42, -18.5] as Vec3,
  ecoToTenantWaypoints: [
    [-15.1, 4.42, -18.5] as Vec3,
    [-15.1, 4.42, -19.55] as Vec3,
    [-2.6, 4.42, -19.55] as Vec3,
  ],
  ecoToTenantTo: [-2.6, 4.42, -19.1] as Vec3,

  poolToBusFrom: [-19.3, 4.38, -11.4] as Vec3,
  poolToBusWaypoints: [
    [-14.6, 4.38, -11.4] as Vec3,
    [-14.6, 4.38, -9.55] as Vec3,
    [-2.6, 4.38, -9.55] as Vec3,
  ],
  poolToBusTo: [-2.6, 4.38, -10.0] as Vec3,

  poolToServerFrom: [-19.3, 4.48, -12.6] as Vec3,
  poolToServerWaypoints: [
    [-14.0, 4.48, -12.6] as Vec3,
    [-14.0, 4.48, -17.0] as Vec3,
  ],
  poolToServerTo: [-11.6, 4.48, -17.0] as Vec3,

  // 2. Plaza B internal orthogonal & control links
  tenantToServerFrom: [-4.1, 4.48, -17.2] as Vec3,
  tenantToServerTo: [-5.2, 4.48, -17.2] as Vec3,

  serverToBusFrom: [-5.6, 4.46, -15.3] as Vec3,
  serverToBusWaypoints: [
    [-5.6, 4.46, -14.55] as Vec3,
    [-3.4, 4.46, -14.55] as Vec3,
  ],
  serverToBusTo: [-3.4, 4.46, -13.8] as Vec3,

  ingressToBusFrom: [-5.8, 4.44, -11.9] as Vec3,
  ingressToBusTo: [-4.1, 4.44, -11.9] as Vec3,

  ingressToServerFrom: [-8.4, 4.46, -13.8] as Vec3,
  ingressToServerTo: [-8.4, 4.46, -15.3] as Vec3,

  osbToK8sFrom: [-5.2, 5.1, -16.6] as Vec3,
  osbToK8sTo: [0.7, 5.1, -16.6] as Vec3,

  // 3. Plaza B -> Zone D (Docker Standalone Bay)
  osbToDockerFrom: [-10.05, 4.55, -15.3] as Vec3,
  osbToDockerWaypoints: [
    [-13.2, 4.55, -14.6] as Vec3,
    [-15.2, 4.55, -8.5] as Vec3,
    [-21.8, 3.85, -3.5] as Vec3,
  ],
  osbToDockerTo: [-23.2, 3.15, 1.5] as Vec3,

  // 4. Plaza B -> Zone E Right Bay (OSB Container Bay)
  operatorSouth: [3.0, 4.7, -10.8] as Vec3,
  ingressSouth: [-8.4, 5.0, -10.0] as Vec3,

  // 5. Zone E Right Bay -> Plaza C (Snapshot push to OCI Registry)
  registryCenter: [20.9, 5.125, -14.6] as Vec3,

  // 6. Zone E Mezzanine -> Plaza A (NodeAgent OSS archive overhead arc)
  ecoArchiveRx: [-18.9, 5.5, -17.2] as Vec3,

  // 7. Plaza B -> Plaza C -> Zone E Left Bay & Zone F (FSB MicroVM route)
  osbToFastpathFrom: [-5.2, 5.4, -17.4] as Vec3,
  osbToFastpathTo: [11.1, 5.4, -17.4] as Vec3,

  fastpathWest: [11.1, 4.95, -17.4] as Vec3,
  k8sEast: [5.3, 4.95, -17.2] as Vec3,

  reconcilersWest: [11.1, 4.725, -13.9] as Vec3,
  k8sSouthEast: [5.3, 4.95, -16.4] as Vec3,

  fastpathSouthWest: [12.2, 5.0, -16.0] as Vec3,
  fastpathSouthEast: [13.6, 5.0, -16.0] as Vec3,

  ingressEast: [-5.8, 5.0, -10.9] as Vec3,
  sandboxProxyWest: [11.3, 4.8, -10.9] as Vec3,
  sandboxProxySouth: [13.6, 4.675, -10.0] as Vec3,
};

interface ArchitecturalPlazaProps {
  spec: NorthPlazaSpec;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const ArchitecturalPlaza: React.FC<ArchitecturalPlazaProps> = ({ spec, tokens, showLabels }) => {
  const accentColor = tokens.categories[spec.accentCategory].primary;

  return (
    <group>
      {/* Main chamfered elevated plaza slab (top = 4.025, bottom = 3.575) */}
      <RoundedBox
        args={spec.size}
        radius={0.08}
        smoothness={3}
        position={spec.pos}
        receiveShadow
        raycast={() => null}
      >
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
        <Edges color={tokens.materials.chamferEdge} threshold={20} />
      </RoundedBox>

      {/* Recessed brushed perimeter trim bezel on plaza top edge */}
      <mesh position={spec.trimNorthPos} receiveShadow raycast={() => null}>
        <boxGeometry args={spec.trimHorizSize} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
      </mesh>
      <mesh position={spec.trimSouthPos} receiveShadow raycast={() => null}>
        <boxGeometry args={spec.trimHorizSize} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
      </mesh>
      <mesh position={spec.trimWestPos} receiveShadow raycast={() => null}>
        <boxGeometry args={spec.trimVertSize} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
      </mesh>
      <mesh position={spec.trimEastPos} receiveShadow raycast={() => null}>
        <boxGeometry args={spec.trimVertSize} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
      </mesh>

      {/* 4 corner machined anchor bolts on top trim */}
      {spec.bolts.map((boltPos, idx) => (
        <mesh key={idx} position={boltPos} raycast={() => null}>
          <cylinderGeometry args={BOLT_GEO_ARGS} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
      ))}

      {/* Semantic district accent strip embedded along front south edge */}
      <mesh position={spec.frontAccentPos} raycast={() => null}>
        <boxGeometry args={spec.frontAccentSize} />
        <meshStandardMaterial {...accentEmissiveProps(tokens, accentColor, { active: false })} />
      </mesh>

      {/* Under-slab structural steel tie-girders linking the 4 grounded columns */}
      <mesh position={spec.girderNorthPos} raycast={() => null}>
        <boxGeometry args={spec.girderHorizSize} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
      </mesh>
      <mesh position={spec.girderSouthPos} raycast={() => null}>
        <boxGeometry args={spec.girderHorizSize} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
      </mesh>
      <mesh position={spec.girderWestPos} raycast={() => null}>
        <boxGeometry args={spec.girderVertSize} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
      </mesh>
      <mesh position={spec.girderEastPos} raycast={() => null}>
        <boxGeometry args={spec.girderVertSize} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
      </mesh>

      {/* 4 grounded structural metal support columns + floor footplates reaching y = 0 */}
      {spec.columns.map((colPos, idx) => (
        <group key={idx} position={colPos} raycast={() => null}>
          {/* Top capital flange meeting slab underside flush at y = 3.575 */}
          <mesh position={COL_CAPITAL_POS}>
            <cylinderGeometry args={COL_CAPITAL_GEO_ARGS} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
          </mesh>
          {/* Main brushed structural column from y = 0 to y = 3.575 */}
          <mesh position={COL_SHAFT_POS} castShadow>
            <cylinderGeometry args={COL_SHAFT_GEO_ARGS} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          {/* Lower brushed ankle collar */}
          <mesh position={COL_ANKLE_POS}>
            <cylinderGeometry args={COL_ANKLE_GEO_ARGS} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          {/* Heavy octagonal floor footplate seated strictly flush on y = 0 */}
          <mesh position={COL_FOOTPLATE_POS} receiveShadow>
            <cylinderGeometry args={COL_FOOTPLATE_GEO_ARGS} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
          </mesh>
        </group>
      ))}

      {/* Non-leader zone crown banner anchored cleanly above rear north edge */}
      {showLabels && (
        <SpatialTag
          position={spec.bannerPos}
          accentColor={accentColor}
          scope="L0"
          noLeader
          visible
          zIndex={9}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${accentColor}`,
              color: accentColor,
            }}
          >
            <div className="spatial-label-title">{spec.bannerTitle}</div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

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

  // Only softly de-emphasize non-active conduits while a scripted scenario is actively playing.
  const dimInactiveConduit = (flowKey: string) => hasActiveScenario && !activeFlows.has(flowKey);

  // Continuous camera-distance shell transparency across L0 / L1-OSB / L1 / L2 / L2-OSB
  const nodeAMode: 'solid' | 'cutaway' | 'ghost' =
    cameraLodZone === 'L2' || cameraLodZone === 'L2-OSB'
      ? 'ghost'
      : cameraLodZone === 'L1' || xrayMode
        ? 'cutaway'
        : 'solid';

  const osbDispatchActive =
    activeFlows.has('l1osb-tenant-to-server') ||
    activeFlows.has('l1osb-server-to-bus') ||
    activeFlows.has('l1osb-ingress-to-server') ||
    activeFlows.has('osb-to-fastpath') ||
    activeFlows.has('osb-to-k8s') ||
    activeFlows.has('osb-to-docker');

  const ingressWakeActive =
    activeFlows.has('l1osb-ingress-to-server') ||
    activeFlows.has('l1osb-ingress-to-bus') ||
    activeFlows.has('ingress-to-fastlet') ||
    activeFlows.has('ingress-to-container-pod');

  const stateBusSweeperActive =
    activeFlows.has('l1osb-ingress-to-bus') || activeFlows.has('l1osb-server-to-bus');

  const registryUploading =
    activeFlows.has('node-a-to-registry') || activeFlows.has('osb-snap-to-registry');

  return (
    <group>
      {/* ===================== NORTH ROW: 3 PHYSICALLY SEPARATED GROUNDED PLAZAS (3.2m AVENUES) ===================== */}
      {NORTH_PLAZA_SPECS.map((spec) => (
        <ArchitecturalPlaza key={spec.id} spec={spec} tokens={tokens} showLabels={showLabels} />
      ))}

      {/* ===================== PLAZA A (NW): ECOSYSTEM GATEWAYS & CLIENT ASYNC POOL ===================== */}
      <SdkConsole
        id="sdk-clients"
        position={L0_CONTROL_BOXES['sdk-clients'].pos}
        size={L0_CONTROL_BOXES['sdk-clients'].size}
        category="dataplane"
        title="SDKs / CLI / MCP"
        subtitle="Py · TS · Go · Kotlin · C#"
        labelScope={SCOPE_L0_L1OSB}
        compactLabel
        labelOffset={LABEL_LAYOUT['sdk-clients'].labelOffset}
        pinOffset={LABEL_LAYOUT['sdk-clients'].pinOffset}
        scenarioActive={activeEntities.has('sdk-clients')}
      />

      <EcosystemGatewayHub
        id="osb-ecosystem-gateways"
        position={L0_CONTROL_BOXES['osb-ecosystem-gateways'].pos}
        size={L0_CONTROL_BOXES['osb-ecosystem-gateways'].size}
        category="dataplane"
        title="生态入口与兼容网关"
        subtitle="Console · E2B Shim · MCP/CLI"
        badgeText="生态接入"
        labelScope="L1-OSB"
        labelOffset={LABEL_LAYOUT['osb-ecosystem-gateways'].labelOffset}
        pinOffset={LABEL_LAYOUT['osb-ecosystem-gateways'].pinOffset}
        scenarioActive={activeEntities.has('osb-ecosystem-gateways')}
        archiveReceiving={activeFlows.has('l1osb-nodeagent-to-eco')}
      />

      <ClientPoolConsole
        id="osb-client-pool"
        position={L0_CONTROL_BOXES['osb-client-pool'].pos}
        size={L0_CONTROL_BOXES['osb-client-pool'].size}
        category="control"
        title="客户端侧异步预热池"
        subtitle="5 SDKs · Redis TryTakeIdle"
        badgeText="Client Pool"
        labelScope="L1-OSB"
        labelOffset={LABEL_LAYOUT['osb-client-pool'].labelOffset}
        pinOffset={LABEL_LAYOUT['osb-client-pool'].pinOffset}
        scenarioActive={activeEntities.has('osb-client-pool')}
        syncActive={activeFlows.has('l1osb-pool-to-bus')}
      />

      {/* ===================== PLAZA B (NC): OPENSANDBOX PLATFORM CONTROL PLANE & SHARED K8S ===================== */}
      <ModelAssetSlot assetKey="hero-osb-cube-router">
        <OsbServerPlatformHub
          id="osb-server"
          position={L0_CONTROL_BOXES['osb-server'].pos}
          size={L0_CONTROL_BOXES['osb-server'].size}
          category="control"
          title="OpenSandbox Server"
          subtitle="FastAPI · Docker / 纯 K8s / FSB 三路分流"
          badgeText="Control Core"
          labelScope={SCOPE_L0_L1OSB}
          labelOffset={LABEL_LAYOUT['osb-server'].labelOffset}
          pinOffset={LABEL_LAYOUT['osb-server'].pinOffset}
          scenarioActive={activeEntities.has('osb-server')}
          dispatchActive={osbDispatchActive}
        />
      </ModelAssetSlot>

      <IngressDissectedBay
        id="osb-ingress"
        position={L0_CONTROL_BOXES['osb-ingress'].pos}
        size={L0_CONTROL_BOXES['osb-ingress'].size}
        category="dataplane"
        title="Ingress 智能唤醒网关"
        subtitle="f1. 验签 · /internal/init 403 · Wake Flight"
        badgeText="Wake · 403"
        labelScope={SCOPE_L0_L1OSB}
        labelOffset={LABEL_LAYOUT['osb-ingress'].labelOffset}
        pinOffset={LABEL_LAYOUT['osb-ingress'].pinOffset}
        scenarioActive={activeEntities.has('osb-ingress')}
        wakeActive={ingressWakeActive}
      />

      <TenantVaultControlUnit
        id="osb-tenant-vault-cp"
        position={L0_CONTROL_BOXES['osb-tenant-vault-cp'].pos}
        size={L0_CONTROL_BOXES['osb-tenant-vault-cp'].size}
        category="security"
        title="多租户与金库控制面"
        subtitle="TenantProvider · Vault SPI · gVisor/Kata"
        badgeText="Tenant · Vault"
        labelScope="L1-OSB"
        labelOffset={LABEL_LAYOUT['osb-tenant-vault-cp'].labelOffset}
        pinOffset={LABEL_LAYOUT['osb-tenant-vault-cp'].pinOffset}
        scenarioActive={activeEntities.has('osb-tenant-vault-cp')}
      />

      <StateBusStorageRig
        id="osb-state-bus"
        position={L0_CONTROL_BOXES['osb-state-bus'].pos}
        size={L0_CONTROL_BOXES['osb-state-bus'].size}
        category="storage"
        title="OSB 状态总线与持久层"
        subtitle="Redis (Activity/Renew/Idle) · PostgreSQL"
        badgeText="Redis · PG"
        labelScope="L1-OSB"
        labelOffset={LABEL_LAYOUT['osb-state-bus'].labelOffset}
        pinOffset={LABEL_LAYOUT['osb-state-bus'].pinOffset}
        scenarioActive={activeEntities.has('osb-state-bus')}
        sweeperActive={stateBusSweeperActive}
      />

      <ModelAssetSlot assetKey="hero-k8s-helm-wheel">
        <K8sHelmWheel
          id="k8s-apiserver"
          position={L0_CONTROL_BOXES['k8s-apiserver'].pos}
          size={L0_CONTROL_BOXES['k8s-apiserver'].size}
          category="control"
          title="Kubernetes API"
          subtitle="4 FSB CRDs · BatchSandbox"
          badgeText="CRDs"
          labelScope={SCOPE_L0_L1OSB}
          labelOffset={LABEL_LAYOUT['k8s-apiserver'].labelOffset}
          pinOffset={LABEL_LAYOUT['k8s-apiserver'].pinOffset}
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
        labelScope={SCOPE_L0_L1OSB}
        labelOffset={LABEL_LAYOUT['osb-k8s-operator'].labelOffset}
        pinOffset={LABEL_LAYOUT['osb-k8s-operator'].pinOffset}
        scenarioActive={activeEntities.has('osb-k8s-operator')}
      />

      {/* ===================== PLAZA C (NE): FAST SANDBOX CONTROL PLANE & ARTIFACT REGISTRY ===================== */}
      <FastPathLanes
        id="fsb-fastpath"
        position={L0_CONTROL_BOXES['fsb-fastpath'].pos}
        size={L0_CONTROL_BOXES['fsb-fastpath'].size}
        category="control"
        title="FSB FastPath"
        subtitle="Multi-Active gRPC · Top-K"
        badgeText="17 RPCs"
        labelScope="L0"
        labelOffset={LABEL_LAYOUT['fsb-fastpath'].labelOffset}
        pinOffset={LABEL_LAYOUT['fsb-fastpath'].pinOffset}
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
        labelOffset={LABEL_LAYOUT['fsb-reconcilers'].labelOffset}
        pinOffset={LABEL_LAYOUT['fsb-reconcilers'].pinOffset}
        scenarioActive={activeEntities.has('fsb-reconcilers')}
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
        labelOffset={LABEL_LAYOUT['fsb-sandbox-proxy'].labelOffset}
        pinOffset={LABEL_LAYOUT['fsb-sandbox-proxy'].pinOffset}
        scenarioActive={activeEntities.has('fsb-sandbox-proxy')}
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
        labelOffset={LABEL_LAYOUT['artifact-registry'].labelOffset}
        pinOffset={LABEL_LAYOUT['artifact-registry'].pinOffset}
        scenarioActive={activeEntities.has('artifact-registry')}
        uploading={registryUploading}
      />

      {/* ===================== ZONE D (SW): DOCKER STANDALONE BAY (ZERO K8S / ZERO FSB) ===================== */}
      <DockerStandaloneBay scenarioActive={activeEntities.has('osb-docker-runtime')} />

      {/* ===================== ZONE E (SC): WORKER NODE A (DUAL-BAY BARE-METAL CHASSIS) ===================== */}
      <group position={NODE_A_ORIGIN}>
        <BareMetalChassis
          id="node-a"
          position={NODE_CHASSIS_POS}
          size={NODE_A_SIZE}
          category="fastlet"
          title="Worker Node A · ecs.ebmg9ae.48xlarge"
          subtitle="192c / 755GiB · 左舱 Fastlet #1 · 右舱 OSB 容器/Pool/快照 · 5 DaemonSets"
          mode={nodeAMode}
          showLabel
          labelScope={SCOPE_L0_L1}
          labelOffset={NODE_A_LABEL_OFFSET}
          highlighted={activeEntities.has('node-a')}
          onSelect={() => {
            selectEntity('runtime-agent');
          }}
        />
        {children}
      </group>

      {/* ===================== ZONE F (SE): WORKER NODE B (PEER BARE-METAL NODE) ===================== */}
      <group position={NODE_B_ORIGIN}>
        <BareMetalChassis
          id="node-b"
          position={NODE_CHASSIS_POS}
          size={NODE_B_SIZE}
          category="network"
          title="Worker Node B · 对等裸金属节点"
          subtitle="Native S3 DART 对等缓存 · 跨节点 Resume / RootfsOnly 异构冷启"
          mode="solid"
          showLabel
          labelScope="L0"
          labelOffset={NODE_LABEL_OFFSET}
          highlighted={activeEntities.has('node-b')}
          isPeerNode
          onSelect={() => selectEntity('dart-p2p')}
        />
      </group>

      {/* ===================== 1. PLAZA A <-> PLAZA B CROSS-AVENUE CONDUITS ===================== */}
      <DataConduit
        from={CONDUITS.sdkToOsbFrom}
        to={CONDUITS.sdkToOsbTo}
        category="dataplane"
        arcHeight={3.4}
        active={activeFlows.has('sdk-to-osb')}
        dimmed={dimInactiveConduit('sdk-to-osb')}
      />
      <DataConduit
        from={CONDUITS.sdkToIngressFrom}
        to={CONDUITS.sdkToIngressTo}
        category="dataplane"
        arcHeight={2.4}
        active={activeFlows.has('sdk-to-ingress')}
        dimmed={dimInactiveConduit('sdk-to-ingress')}
      />
      <DataConduit
        from={CONDUITS.ecoToTenantFrom}
        to={CONDUITS.ecoToTenantTo}
        waypoints={CONDUITS.ecoToTenantWaypoints}
        mode="orthogonal"
        category="security"
        radius={0.048}
        pulseCount={4}
        active={activeFlows.has('l1osb-eco-to-tenant')}
        dimmed={dimInactiveConduit('l1osb-eco-to-tenant')}
      />
      <DataConduit
        from={CONDUITS.poolToBusFrom}
        to={CONDUITS.poolToBusTo}
        waypoints={CONDUITS.poolToBusWaypoints}
        mode="orthogonal"
        category="storage"
        bidirectional
        radius={0.048}
        pulseCount={4}
        active={activeFlows.has('l1osb-pool-to-bus')}
        dimmed={dimInactiveConduit('l1osb-pool-to-bus')}
      />
      <DataConduit
        from={CONDUITS.poolToServerFrom}
        to={CONDUITS.poolToServerTo}
        waypoints={CONDUITS.poolToServerWaypoints}
        mode="orthogonal"
        category="control"
        radius={0.048}
        pulseCount={4}
        active={activeFlows.has('l1osb-pool-to-server')}
        dimmed={dimInactiveConduit('l1osb-pool-to-server')}
      />

      {/* ===================== 2. PLAZA B INTERNAL CONTROL & STATE BUS CONDUITS ===================== */}
      <DataConduit
        from={CONDUITS.tenantToServerFrom}
        to={CONDUITS.tenantToServerTo}
        mode="orthogonal"
        arcHeight={0}
        category="security"
        bidirectional
        radius={0.05}
        pulseCount={3}
        active={activeFlows.has('l1osb-tenant-to-server')}
        dimmed={dimInactiveConduit('l1osb-tenant-to-server')}
      />
      <DataConduit
        from={CONDUITS.serverToBusFrom}
        to={CONDUITS.serverToBusTo}
        waypoints={CONDUITS.serverToBusWaypoints}
        mode="orthogonal"
        category="storage"
        bidirectional
        radius={0.048}
        pulseCount={3}
        active={activeFlows.has('l1osb-server-to-bus')}
        dimmed={dimInactiveConduit('l1osb-server-to-bus')}
      />
      <DataConduit
        from={CONDUITS.ingressToBusFrom}
        to={CONDUITS.ingressToBusTo}
        mode="orthogonal"
        arcHeight={0}
        category="storage"
        bidirectional
        radius={0.048}
        pulseCount={3}
        active={activeFlows.has('l1osb-ingress-to-bus')}
        dimmed={dimInactiveConduit('l1osb-ingress-to-bus')}
      />
      <DataConduit
        from={CONDUITS.ingressToServerFrom}
        to={CONDUITS.ingressToServerTo}
        mode="orthogonal"
        arcHeight={0}
        category="dataplane"
        radius={0.05}
        pulseCount={3}
        active={activeFlows.has('l1osb-ingress-to-server')}
        dimmed={dimInactiveConduit('l1osb-ingress-to-server')}
      />
      <DataConduit
        from={CONDUITS.osbToK8sFrom}
        to={CONDUITS.osbToK8sTo}
        category="control"
        arcHeight={2.6}
        active={activeFlows.has('osb-to-k8s')}
        dimmed={dimInactiveConduit('osb-to-k8s')}
      />

      {/* ===================== 3. PLAZA B -> ZONE D (DOCKER STANDALONE ROUTE) ===================== */}
      <DataConduit
        from={CONDUITS.osbToDockerFrom}
        to={CONDUITS.osbToDockerTo}
        waypoints={CONDUITS.osbToDockerWaypoints}
        category="fastlet"
        radius={0.052}
        pulseCount={4}
        active={activeFlows.has('osb-to-docker')}
        dimmed={dimInactiveConduit('osb-to-docker')}
      />

      {/* ===================== 4. PLAZA B -> ZONE E RIGHT BAY (OSB CONTAINER BAY) ===================== */}
      <DataConduit
        from={CONDUITS.operatorSouth}
        to={P_OSB_POOL_TOP}
        category="vm"
        arcHeight={2.6}
        active={activeFlows.has('osb-pool-to-pod')}
        dimmed={dimInactiveConduit('osb-pool-to-pod')}
      />
      <DataConduit
        from={CONDUITS.operatorSouth}
        to={P_CONTAINER_POD_TOP}
        category="vm"
        arcHeight={3.2}
        active={activeFlows.has('operator-to-container-pod')}
        dimmed={dimInactiveConduit('operator-to-container-pod')}
      />
      <DataConduit
        from={CONDUITS.ingressSouth}
        to={P_CONTAINER_POD_TOP}
        category="dataplane"
        arcHeight={3.4}
        bidirectional
        active={activeFlows.has('ingress-to-container-pod')}
        dimmed={dimInactiveConduit('ingress-to-container-pod')}
      />

      {/* ===================== 5. ZONE E RIGHT BAY -> PLAZA C (SNAPSHOT PUSH TO REGISTRY) ===================== */}
      <DataConduit
        from={P_OSB_SNAP_TOP}
        to={CONDUITS.registryCenter}
        category="storage"
        arcHeight={4.6}
        active={activeFlows.has('osb-snap-to-registry')}
        dimmed={dimInactiveConduit('osb-snap-to-registry')}
      />

      {/* ===================== 6. ZONE E MEZZANINE -> PLAZA A (NODEAGENT OSS ARCHIVE ARC) ===================== */}
      <DataConduit
        from={P_NODEAGENT_OSS_DISH}
        to={CONDUITS.ecoArchiveRx}
        mode="arc"
        arcHeight={10.8}
        category="fastlet"
        radius={0.052}
        pulseCount={5}
        active={activeFlows.has('l1osb-nodeagent-to-eco')}
        dimmed={dimInactiveConduit('l1osb-nodeagent-to-eco')}
      />

      {/* ===================== 7. PLAZA B -> PLAZA C -> ZONE E LEFT BAY & ZONE F (FSB ROUTE) ===================== */}
      <DataConduit
        from={CONDUITS.osbToFastpathFrom}
        to={CONDUITS.osbToFastpathTo}
        category="control"
        arcHeight={4.6}
        active={activeFlows.has('osb-to-fastpath')}
        dimmed={dimInactiveConduit('osb-to-fastpath')}
      />
      <DataConduit
        from={CONDUITS.fastpathWest}
        to={CONDUITS.k8sEast}
        category="control"
        arcHeight={1.25}
        active={activeFlows.has('fastpath-to-k8s')}
        dimmed={dimInactiveConduit('fastpath-to-k8s')}
      />
      <DataConduit
        from={CONDUITS.reconcilersWest}
        to={CONDUITS.k8sSouthEast}
        category="control"
        arcHeight={1.45}
        bidirectional
        active={activeFlows.has('reconciler-to-k8s')}
        dimmed={dimInactiveConduit('reconciler-to-k8s')}
      />
      <DataConduit
        from={CONDUITS.fastpathSouthWest}
        to={P_FASTLET1_TOP}
        category="control"
        arcHeight={4.2}
        active={activeFlows.has('fastpath-to-fastlet')}
        dimmed={dimInactiveConduit('fastpath-to-fastlet')}
      />
      <DataConduit
        from={CONDUITS.ingressEast}
        to={CONDUITS.sandboxProxyWest}
        category="dataplane"
        arcHeight={2.6}
        active={activeFlows.has('ingress-to-fastlet')}
        dimmed={dimInactiveConduit('ingress-to-fastlet')}
      />
      <DataConduit
        from={CONDUITS.sandboxProxySouth}
        to={P_FASTLET1_PROXY}
        category="dataplane"
        arcHeight={3.6}
        bidirectional
        active={activeFlows.has('ingress-to-fastlet')}
        dimmed={dimInactiveConduit('ingress-to-fastlet')}
      />
      <DataConduit
        from={CONDUITS.fastpathSouthEast}
        to={P_NODE_B_FASTLET}
        category="control"
        arcHeight={3.4}
        active={activeFlows.has('fastpath-to-node-b')}
        dimmed={dimInactiveConduit('fastpath-to-node-b')}
      />
      <DataConduit
        from={CONDUITS.registryCenter}
        to={P_NODE_B_DART_ANTENNA}
        category="storage"
        arcHeight={4.0}
        active={activeFlows.has('registry-to-node-b')}
        dimmed={dimInactiveConduit('registry-to-node-b')}
      />
      <DataConduit
        from={P_NODE_A_DART_ANTENNA}
        to={CONDUITS.registryCenter}
        category="storage"
        arcHeight={5.2}
        active={activeFlows.has('node-a-to-registry')}
        dimmed={dimInactiveConduit('node-a-to-registry')}
      />

      {/* Inter-node Native S3 DART P2P Arc anchored strictly antenna-tip to antenna-tip */}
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
          anchorPosition={P_DART_MID_ANCHOR}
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
