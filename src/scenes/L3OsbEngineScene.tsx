import React from 'react';
import { L3_DECK_Y } from '../schema/spatial';
import { THEME_TOKENS } from '../theme/tokens';
import { anodizedMetalProps } from '../theme/materials';
import { useAppStore } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import { DataConduit } from '../primitives/DataConduit';
import { SpatialTag } from '../primitives/SpatialTag';
import { GlassDeckV2 } from '../models/microvm';
import {
  EgressControlTelemetryDeck,
  EgressDnsFirewallDeck,
  EgressMitmVaultDeck,
  EgressScanForwardDeck,
  ExecdApiDeck,
  ExecdIsolationFloor,
  ExecdMultiRuntimeDeck,
  ExecdVfsWatchDeck,
  IngressGuardBeacon,
  SharedEgressContrastPod,
} from '../models/osb/OsbEngineModels';

type Vec3 = [number, number, number];

/* ============================================================================
 * Twin-Tower L3-OSB Spatial Coordinates & Constant Orthogonal Bus Anchors
 * Left Tower (x = -4.2): execd :44772 4-Chamber Microscope
 * Right Tower (x = +4.2): egress 5-Stage Security Pipeline + FSB Shared Contrast
 * Center Canyon (x in [-1.0, +1.0]): Cross-Tower CA Trust & Outbound Interception Bridges
 * ========================================================================== */
const LEFT_X = -4.2;
const RIGHT_X = 4.2;

const DECK_SIZE: Vec3 = [6.4, 0.14, 5.0];
const DECK1_SIZE: Vec3 = [6.4, 0.18, 5.0];

const POS = {
  // Left Tower (execd) — all lifted >= +0.05 above deck tops (4.27 / 2.07 / -0.23 / -3.01)
  execdApi: [LEFT_X, 4.92, 0.55] as Vec3,
  ingressBeacon: [LEFT_X, 5.04, -1.65] as Vec3,
  execdRuntime: [LEFT_X, 2.68, 0.0] as Vec3,
  execdVfs: [LEFT_X, 0.36, 0.0] as Vec3,
  execdIso: [LEFT_X, -2.36, 0.0] as Vec3,

  // Right Tower (egress)
  egressCtrl: [RIGHT_X, 4.92, 0.0] as Vec3,
  egressMitm: [RIGHT_X, 2.68, 0.0] as Vec3,
  egressScan: [RIGHT_X, 0.36, 0.0] as Vec3,
  egressDns: [RIGHT_X, -2.36, -0.78] as Vec3,
  sharedEgressContrast: [RIGHT_X, -2.6, 1.52] as Vec3,
};

const TOWER_CORNERS: Array<[number, number]> = [
  [-2.95, -2.25],
  [2.95, -2.25],
  [-2.95, 2.25],
  [2.95, 2.25],
];

const CONDUIT = {
  // Left Tower vertical buses
  apiToRtFrom: [LEFT_X - 0.6, 4.35, 0.35] as Vec3,
  apiToRtTo: [LEFT_X - 0.6, 3.22, 0.35] as Vec3,

  rtToVfsFrom: [LEFT_X + 0.5, 2.14, 0.25] as Vec3,
  rtToVfsTo: [LEFT_X + 0.5, 0.89, 0.25] as Vec3,

  // Perimeter left-rear vertical drop: Multi-Runtime -> opensandbox-launcher / Cgroup v2 QoS / eBPF
  rtToIsoFrom: [LEFT_X - 2.35, 2.14, -1.75] as Vec3,
  rtToIsoWaypoints: [
    [LEFT_X - 2.9, 2.14, -1.75] as Vec3,
    [LEFT_X - 2.9, -2.15, -1.75] as Vec3,
  ],
  rtToIsoTo: [LEFT_X - 2.35, -2.15, -1.75] as Vec3,

  vfsToIsoFrom: [LEFT_X - 0.4, -0.17, 0.2] as Vec3,
  vfsToIsoTo: [LEFT_X - 0.4, -1.76, 0.2] as Vec3,

  // Right Tower vertical buses
  // Perimeter right-rear bypass: DNS/nftables -> TLS MITM :18081 (skipping Deck 2 scan box)
  dnsToMitmFrom: [RIGHT_X + 2.35, -2.1, -1.75] as Vec3,
  dnsToMitmWaypoints: [
    [RIGHT_X + 2.9, -2.1, -1.75] as Vec3,
    [RIGHT_X + 2.9, 2.35, -1.75] as Vec3,
  ],
  dnsToMitmTo: [RIGHT_X + 2.35, 2.35, -1.75] as Vec3,

  // DNS/nftables -> Scan Detection (NFLOG 3085)
  dnsToScanFrom: [RIGHT_X - 0.55, -1.77, -0.65] as Vec3,
  dnsToScanTo: [RIGHT_X - 0.55, -0.17, -0.65] as Vec3,

  // Scan/Containment & MITM -> Policy Control & 10-Reason Telemetry (:18080)
  scanToCtrlFrom: [RIGHT_X + 1.45, 0.89, 1.45] as Vec3,
  scanToCtrlWaypoints: [
    [RIGHT_X + 2.85, 0.89, 1.45] as Vec3,
    [RIGHT_X + 2.85, 4.55, 1.45] as Vec3,
  ],
  scanToCtrlTo: [RIGHT_X + 1.85, 4.55, 1.45] as Vec3,

  // Cross-Tower Bridge 1 (High Arch): Right Deck 3 Exported CA -> Left Deck 4 cabundle.Manager
  caBridgeFrom: [RIGHT_X - 2.55, 2.85, 0.35] as Vec3,
  caBridgeWaypoints: [
    [0.95, 3.85, 0.35] as Vec3,
    [-0.95, 4.88, 0.35] as Vec3,
  ],
  caBridgeTo: [LEFT_X + 2.55, 4.88, 0.35] as Vec3,

  // Cross-Tower Bridge 2 (Center Canyon Step-Down): Left Deck 3 Workload Outbound -> Right Deck 1 DNS :15353 / nftables
  outboundFrom: [LEFT_X + 2.55, 2.48, -0.45] as Vec3,
  outboundWaypoints: [
    [-0.55, 2.48, -0.45] as Vec3,
    [-0.55, -1.95, -0.45] as Vec3,
    [0.65, -1.95, -0.45] as Vec3,
  ],
  outboundTo: [RIGHT_X - 2.55, -1.95, -0.45] as Vec3,
};

/**
 * `L3-OSB` Independent Twin-Tower Microscope:
 * Symmetrically dissects OpenSandbox's two deepest data-plane engines side-by-side:
 * - Left Tower: `execd :44772` (API/cabundle -> Multi-Runtime -> VFS/Watch/Worker -> Init/Launcher/QoS/eBPF)
 * - Right Tower: `egress` (Control/Telemetry -> TLS MITM & SO_PEERCRED Vault -> Sidecar-Only Scan/Forward -> DNS/nftables + FSB Shared Contrast)
 */
export const L3OsbEngineScene: React.FC = () => {
  const theme = useAppStore((s) => s.theme);
  const showLabels = useAppStore((s) => s.showLabels);
  const tokens = THEME_TOKENS[theme];
  const { hasActiveScenario, activeEntities, activeFlows, egressVerdict } = useActiveScenarioVisuals();

  const dimInactive = (flowKey: string) => hasActiveScenario && !activeFlows.has(flowKey);

  const execdActive = activeEntities.has('guest-execd');
  const isoActive = activeEntities.has('osb-execd-isolation');
  const egressActive = activeEntities.has('osb-sidecar-egress');
  const sharedEgressActive = activeEntities.has('shared-egress');
  const caBridgeActive = activeFlows.has('osb-egress-ca-to-execd');

  return (
    <group>
      {/* ===================== TOWER CROWN HEADERS ===================== */}
      {showLabels && (
        <>
          <SpatialTag
            position={[LEFT_X, 6.38, -2.1]}
            accentColor={tokens.categories.vm.primary}
            scope="deck4"
            noLeader
            visible
            zIndex={10}
          >
            <div
              className="spatial-label compact"
              style={{
                background: tokens.scene.labelBg,
                border: `1px solid ${tokens.categories.vm.primary}`,
                color: tokens.categories.vm.primary,
              }}
            >
              <div className="spatial-label-title">LEFT TOWER · execd :44772 沙箱内执行引擎</div>
            </div>
          </SpatialTag>

          <SpatialTag
            position={[RIGHT_X, 6.38, -2.1]}
            accentColor={tokens.categories.security.primary}
            scope="deck4"
            noLeader
            visible
            zIndex={10}
          >
            <div
              className="spatial-label compact"
              style={{
                background: tokens.scene.labelBg,
                border: `1px solid ${tokens.categories.security.primary}`,
                color: tokens.categories.security.primary,
              }}
            >
              <div className="spatial-label-title">RIGHT TOWER · egress 五段纵深安全管线</div>
            </div>
          </SpatialTag>
        </>
      )}

      {/* ===================== VERTICAL GUIDE RAILS FOR BOTH TOWERS ===================== */}
      {[LEFT_X, RIGHT_X].map((tx, tIdx) => (
        <group key={tIdx} position={[tx, 0.55, 0]}>
          {TOWER_CORNERS.map(([cx, cz], cIdx) => (
            <mesh key={cIdx} position={[cx, 0, cz]} raycast={() => null}>
              <cylinderGeometry args={[0.042, 0.042, 7.65, 10]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
            </mesh>
          ))}
        </group>
      ))}

      {/* ===================== LEFT TOWER: 4 GLASS DECKS (wingSide="left") ===================== */}
      <GlassDeckV2
        y={L3_DECK_Y.guestUserspace}
        offsetX={LEFT_X}
        wingSide="left"
        size={DECK_SIZE}
        deckCode="EXEC 04"
        deckTitle="API 网关 · 鉴权 · cabundle"
        deckScope="deck4"
        accentCategory="dataplane"
        tokens={tokens}
        showLabels={showLabels}
      />
      <GlassDeckV2
        y={L3_DECK_Y.guestKernel}
        offsetX={LEFT_X}
        wingSide="left"
        size={DECK_SIZE}
        deckCode="EXEC 03"
        deckTitle="多运行时执行引擎组"
        deckScope="deck3"
        accentCategory="vm"
        tokens={tokens}
        showLabels={showLabels}
      />
      <GlassDeckV2
        y={L3_DECK_Y.vmmJailer}
        offsetX={LEFT_X}
        wingSide="left"
        size={DECK_SIZE}
        deckCode="EXEC 02"
        deckTitle="VFS · Watch · 身份 Worker"
        deckScope="deck2"
        accentCategory="storage"
        tokens={tokens}
        showLabels={showLabels}
      />
      <GlassDeckV2
        y={L3_DECK_Y.storageNetwork}
        offsetX={LEFT_X}
        wingSide="left"
        size={DECK1_SIZE}
        deckCode="EXEC 01"
        deckTitle="Init · Launcher · QoS · eBPF"
        deckScope="deck1"
        accentCategory="security"
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* ===================== RIGHT TOWER: 4 GLASS DECKS (wingSide="right") ===================== */}
      <GlassDeckV2
        y={L3_DECK_Y.guestUserspace}
        offsetX={RIGHT_X}
        wingSide="right"
        size={DECK_SIZE}
        deckCode="EGR 04"
        deckTitle="策略控制面 :18080 & 遥测"
        deckScope="deck4"
        accentCategory="control"
        tokens={tokens}
        showLabels={showLabels}
      />
      <GlassDeckV2
        y={L3_DECK_Y.guestKernel}
        offsetX={RIGHT_X}
        wingSide="right"
        size={DECK_SIZE}
        deckCode="EGR 03"
        deckTitle="TLS MITM :18081 & 凭证金库"
        deckScope="deck3"
        accentCategory="security"
        tokens={tokens}
        showLabels={showLabels}
      />
      <GlassDeckV2
        y={L3_DECK_Y.vmmJailer}
        offsetX={RIGHT_X}
        wingSide="right"
        size={DECK_SIZE}
        deckCode="EGR 02"
        deckTitle="扫描隔离 & Forward (Sidecar独有)"
        deckScope="deck2"
        accentCategory="security"
        tokens={tokens}
        showLabels={showLabels}
      />
      <GlassDeckV2
        y={L3_DECK_Y.storageNetwork}
        offsetX={RIGHT_X}
        wingSide="right"
        size={DECK1_SIZE}
        deckCode="EGR 01"
        deckTitle="DNS :15353 & nftables 防火墙"
        deckScope="deck1"
        accentCategory="network"
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* ===================== LEFT TOWER BESPOKE MODELS ===================== */}
      <ExecdApiDeck
        position={POS.execdApi}
        scenarioActive={execdActive}
        caBridgeActive={caBridgeActive}
        tokens={tokens}
        showLabels={showLabels}
      />
      <IngressGuardBeacon
        position={POS.ingressBeacon}
        scenarioActive={activeEntities.has('osb-ingress')}
        tokens={tokens}
        showLabels={showLabels}
      />
      <ExecdMultiRuntimeDeck
        position={POS.execdRuntime}
        scenarioActive={execdActive}
        tokens={tokens}
        showLabels={showLabels}
      />
      <ExecdVfsWatchDeck
        position={POS.execdVfs}
        scenarioActive={execdActive}
        tokens={tokens}
        showLabels={showLabels}
      />
      <ExecdIsolationFloor
        position={POS.execdIso}
        scenarioActive={isoActive}
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* ===================== RIGHT TOWER BESPOKE MODELS ===================== */}
      <EgressControlTelemetryDeck
        position={POS.egressCtrl}
        egressVerdict={egressVerdict}
        scenarioActive={egressActive}
        tokens={tokens}
        showLabels={showLabels}
      />
      <EgressMitmVaultDeck
        position={POS.egressMitm}
        egressVerdict={egressVerdict}
        scenarioActive={egressActive}
        caBridgeActive={caBridgeActive}
        tokens={tokens}
        showLabels={showLabels}
      />
      <EgressScanForwardDeck
        position={POS.egressScan}
        egressVerdict={egressVerdict}
        scenarioActive={egressActive}
        tokens={tokens}
        showLabels={showLabels}
      />
      <EgressDnsFirewallDeck
        position={POS.egressDns}
        egressVerdict={egressVerdict}
        scenarioActive={egressActive}
        tokens={tokens}
        showLabels={showLabels}
      />
      <SharedEgressContrastPod
        position={POS.sharedEgressContrast}
        scenarioActive={sharedEgressActive}
        tokens={tokens}
        showLabels={showLabels}
      />

      {/* ===================== INTRA-TOWER & CROSS-TOWER DATA CONDUITS ===================== */}
      {/* Left Tower */}
      <DataConduit
        from={CONDUIT.apiToRtFrom}
        to={CONDUIT.apiToRtTo}
        category="dataplane"
        arcHeight={0}
        bidirectional
        radius={0.048}
        active={activeFlows.has('osb-execd-api-to-rt')}
        dimmed={dimInactive('osb-execd-api-to-rt')}
      />
      <DataConduit
        from={CONDUIT.rtToVfsFrom}
        to={CONDUIT.rtToVfsTo}
        category="storage"
        arcHeight={0}
        bidirectional
        radius={0.046}
        active={activeFlows.has('osb-execd-rt-to-vfs')}
        dimmed={dimInactive('osb-execd-rt-to-vfs')}
      />
      <DataConduit
        from={CONDUIT.rtToIsoFrom}
        to={CONDUIT.rtToIsoTo}
        waypoints={CONDUIT.rtToIsoWaypoints}
        category="security"
        radius={0.044}
        active={activeFlows.has('osb-execd-rt-to-iso')}
        dimmed={dimInactive('osb-execd-rt-to-iso')}
      />
      <DataConduit
        from={CONDUIT.vfsToIsoFrom}
        to={CONDUIT.vfsToIsoTo}
        category="security"
        arcHeight={0}
        radius={0.044}
        active={activeFlows.has('osb-execd-vfs-to-iso')}
        dimmed={dimInactive('osb-execd-vfs-to-iso')}
      />

      {/* Right Tower */}
      <DataConduit
        from={CONDUIT.dnsToMitmFrom}
        to={CONDUIT.dnsToMitmTo}
        waypoints={CONDUIT.dnsToMitmWaypoints}
        category="network"
        radius={0.048}
        pulseCount={4}
        active={activeFlows.has('osb-egress-dns-to-mitm')}
        dimmed={dimInactive('osb-egress-dns-to-mitm')}
      />
      <DataConduit
        from={CONDUIT.dnsToScanFrom}
        to={CONDUIT.dnsToScanTo}
        category="security"
        arcHeight={0}
        radius={0.048}
        active={activeFlows.has('osb-egress-dns-to-scan')}
        dimmed={dimInactive('osb-egress-dns-to-scan')}
      />
      <DataConduit
        from={CONDUIT.scanToCtrlFrom}
        to={CONDUIT.scanToCtrlTo}
        waypoints={CONDUIT.scanToCtrlWaypoints}
        category="control"
        radius={0.044}
        active={activeFlows.has('osb-egress-scan-to-ctrl')}
        dimmed={dimInactive('osb-egress-scan-to-ctrl')}
      />

      {/* Cross-Tower Bridge 1: CA Trust Sync (Right Deck 3 -> Left Deck 4 cabundle.Manager) */}
      <DataConduit
        from={CONDUIT.caBridgeFrom}
        to={CONDUIT.caBridgeTo}
        waypoints={CONDUIT.caBridgeWaypoints}
        category="control"
        radius={0.052}
        pulseCount={4}
        active={caBridgeActive}
        dimmed={dimInactive('osb-egress-ca-to-execd')}
      />

      {/* Cross-Tower Bridge 2: Workload Outbound (Left Deck 3 -> Right Deck 1 DNS/nftables) */}
      <DataConduit
        from={CONDUIT.outboundFrom}
        to={CONDUIT.outboundTo}
        waypoints={CONDUIT.outboundWaypoints}
        category="network"
        radius={0.056}
        pulseCount={5}
        active={activeFlows.has('osb-execd-to-egress-dns')}
        dimmed={dimInactive('osb-execd-to-egress-dns')}
      />
    </group>
  );
};
