import React from 'react';
import { FASTLET_1_LOCAL, L2_FASTLET_LOCAL_BOXES } from '../schema/spatial';
import { THEME_TOKENS } from '../theme/tokens';
import { anodizedMetalProps } from '../theme/materials';
import { useAppStore } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import { GlassChassis } from '../primitives/GlassChassis';
import { DataConduit } from '../primitives/DataConduit';
import { ModelAssetSlot } from '../primitives/ModelAssetSlot';
import {
  BladeRackV2,
  ExternalWatermarkGauge,
  FastletCoreUnit,
  FastletProxySwitch,
  FirewallVaultUnit,
  NetSlotBackplane,
  PodCgroupReclaimerUnit,
} from '../models/fastlet';

/** Referentially stable orthogonal intra-Fastlet conduit endpoints matching front-terrace L2 layout */
const CONDUIT_RECLAIMER_FROM: [number, number, number] = [-1.45, 0.92, 1.35];
const CONDUIT_RECLAIMER_TO: [number, number, number] = [-0.25, 0.65, 0.9];

const CONDUIT_RACK_EGRESS_FROM: [number, number, number] = [-0.25, -0.75, 1.35];
const CONDUIT_RACK_EGRESS_TO: [number, number, number] = [-1.45, -0.95, 1.35];

const CONDUIT_PROXY_RACK_FROM: [number, number, number] = [-0.29, 1.15, -1.52];
const CONDUIT_PROXY_RACK_TO: [number, number, number] = [-0.22, 0.72, -1.25];

const CONDUIT_CORE_NET_FROM: [number, number, number] = [-1.9, 0.72, -1.52];
const CONDUIT_CORE_NET_TO: [number, number, number] = [-0.1, -1.45, -1.2];
const CONDUIT_CORE_NET_WP: Array<[number, number, number]> = [
  [-1.12, 0.25, -1.52],
  [-1.12, -1.45, -1.2],
];

const PROXY_STANCHION_OFFSETS: Array<[number, number]> = [
  [-1.62, -2.32],
  [-0.5, -2.32],
  [-1.62, -0.72],
  [-0.5, -0.72],
];

/* ============================================================================
 * Main L2 Fastlet Pod Interior Scene
 * Mounted inside L1NodeScene at FASTLET_1_LOCAL ([-2.2, 3.55, -1.4])
 * ========================================================================== */
export const L2FastletScene: React.FC = () => {
  const cameraLodZone = useAppStore((s) => s.cameraLodZone);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const theme = useAppStore((s) => s.theme);
  const selectEntity = useAppStore((s) => s.selectEntity);
  const tokens = THEME_TOKENS[theme];

  const {
    hasActiveScenario,
    activeEntities,
    activeFlows,
    effectiveWatermarkPct,
    balloonInflateRatio,
    reclaimState,
    statsPollingSec,
    egressVerdict,
  } = useActiveScenarioVisuals();

  const dimInactiveConduit = (isActive: boolean) => hasActiveScenario && !isActive;
  const podShellMode: 'solid' | 'cutaway' = cameraLodZone === 'L2' || xrayMode ? 'cutaway' : 'solid';

  const egressBadge =
    egressVerdict === 'deny'
      ? 'DENY'
      : egressVerdict === 'vault-inject'
        ? 'VAULT TLS'
        : egressVerdict === 'allow'
          ? 'ALLOW'
          : 'Multi-Tenant';

  return (
    <group position={FASTLET_1_LOCAL}>
      <GlassChassis
        id="fastlet-pod-1"
        position={[0, 0, 0]}
        size={[7.6, 4.2, 5.8]}
        category="fastlet"
        title="Fastlet Pod #1 · 高密度 MicroVM 宿主舱"
        subtitle="原子准入 · 外置 3D 水位液柱 · 防火墙与金库门 · FCVM 刀片阵列"
        mode={podShellMode}
        showLabel
        labelScope={['L1', 'L2']}
        onSelect={() => selectEntity('fastlet-core')}
      >
        {/* ===================== LEFT GOVERNANCE, FIREWALL/VAULT & PROXY BAYS ===================== */}
        <FastletCoreUnit
          id="fastlet-core"
          position={L2_FASTLET_LOCAL_BOXES['fastlet-core'].pos}
          size={L2_FASTLET_LOCAL_BOXES['fastlet-core'].size}
          category="fastlet"
          title="Fastlet Core"
          subtitle="原子准入账本 · Pod UID · Actions"
          badgeText={reclaimState === 'pressure-gate' ? '429 Gate' : 'Ledger'}
          labelScope="L2"
          scenarioActive={activeEntities.has('fastlet-core')}
          reclaimState={reclaimState}
          flowActive={activeEntities.has('fastlet-core') || activeFlows.has('fastpath-to-fastlet')}
        />

        <PodCgroupReclaimerUnit
          id="podcgroup-reclaimer"
          position={L2_FASTLET_LOCAL_BOXES['podcgroup-reclaimer'].pos}
          size={L2_FASTLET_LOCAL_BOXES['podcgroup-reclaimer'].size}
          category="memory"
          title="PodCgroup Reclaimer"
          subtitle="L1 软内存回收 · Balloon + memory.reclaim"
          badgeText={`${Math.round(effectiveWatermarkPct)}%`}
          labelScope="L2"
          scenarioActive={activeEntities.has('podcgroup-reclaimer') || reclaimState !== 'idle'}
          reclaimState={reclaimState}
          effectiveWatermarkPct={effectiveWatermarkPct}
        />

        {/* V-03: Unobstructed External Front-Gallery 3D Sight-Glass Watermark Pressure Column */}
        <ExternalWatermarkGauge
          effectiveWatermarkPct={effectiveWatermarkPct}
          reclaimState={reclaimState}
          statsPollingSec={statsPollingSec}
        />

        {/* Grounded brushed rack stanchions supporting elevated upper-gallery Fastlet Proxy (P2-02) */}
        {PROXY_STANCHION_OFFSETS.map(([sx, sz], idx) => (
          <mesh key={idx} position={[sx, -0.68, sz]} raycast={() => null}>
            <cylinderGeometry args={[0.036, 0.042, 2.7, 10]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
        ))}

        <FastletProxySwitch
          id="fastlet-proxy"
          position={L2_FASTLET_LOCAL_BOXES['fastlet-proxy'].pos}
          size={L2_FASTLET_LOCAL_BOXES['fastlet-proxy'].size}
          category="dataplane"
          title="Fastlet Proxy"
          subtitle="f1. 签名路由入口 · Ed25519"
          badgeText="f1."
          labelOffset={[0.05, 0.96, 0.15]}
          pinOffset={[0.04, 0.42, 0.35]}
          labelScope="L2"
          scenarioActive={activeEntities.has('fastlet-proxy')}
          flowActive={activeFlows.has('ingress-to-fastlet') || activeEntities.has('fastlet-proxy')}
        />

        <ModelAssetSlot assetKey="hero-firewall-vault-unit">
          <FirewallVaultUnit
            id="shared-egress"
            position={L2_FASTLET_LOCAL_BOXES['shared-egress'].pos}
            size={L2_FASTLET_LOCAL_BOXES['shared-egress'].size}
            category="security"
            title="Shared Egress & Vault"
            subtitle="DNS · nftables · Credential Vault"
            badgeText={egressBadge}
            labelOffset={[-0.95, -0.18, 1.45]}
            pinOffset={[-0.1, -0.05, 1.05]}
            labelScope="L2"
            scenarioActive={activeEntities.has('shared-egress') || egressVerdict !== 'none'}
            egressVerdict={egressVerdict}
          />
        </ModelAssetSlot>

        {/* ===================== RIGHT NET BACKPLANE & FCVM BLADE ARRAY ===================== */}
        <NetSlotBackplane
          id="prewarmed-net-slots"
          position={L2_FASTLET_LOCAL_BOXES['prewarmed-net-slots'].pos}
          size={L2_FASTLET_LOCAL_BOXES['prewarmed-net-slots'].size}
          category="network"
          title="Pre-warmed Net Slots"
          subtitle="netns / veth / vmtap0 预热母排"
          compactLabel
          labelOffset={[1.25, -0.06, 2.55]}
          pinOffset={[0.75, 0.18, 2.25]}
          labelScope="L2"
          scenarioActive={activeEntities.has('prewarmed-net-slots')}
          flowActive={
            activeFlows.has('fastpath-to-fastlet') ||
            activeFlows.has('rack-to-egress') ||
            activeEntities.has('prewarmed-net-slots')
          }
        />

        <BladeRackV2
          reclaimState={reclaimState}
          balloonInflateRatio={balloonInflateRatio}
          scenarioActive={activeEntities.has('fcvm-rack')}
          egressActive={activeFlows.has('rack-to-egress')}
        />

        {/* ===================== INTRA-FASTLET ORTHOGONAL DATA CONDUITS ===================== */}
        <DataConduit
          from={CONDUIT_RECLAIMER_FROM}
          to={CONDUIT_RECLAIMER_TO}
          mode="orthogonal"
          category="memory"
          arcHeight={0.35}
          bidirectional
          radius={0.028}
          pulseCount={3}
          active={activeFlows.has('reclaimer-to-rack') || reclaimState !== 'idle'}
          dimmed={dimInactiveConduit(activeFlows.has('reclaimer-to-rack') || reclaimState !== 'idle')}
        />

        <DataConduit
          from={CONDUIT_RACK_EGRESS_FROM}
          to={CONDUIT_RACK_EGRESS_TO}
          mode="orthogonal"
          category="security"
          arcHeight={0.22}
          radius={0.028}
          pulseCount={3}
          active={activeFlows.has('rack-to-egress')}
          dimmed={dimInactiveConduit(activeFlows.has('rack-to-egress'))}
        />

        <DataConduit
          from={CONDUIT_PROXY_RACK_FROM}
          to={CONDUIT_PROXY_RACK_TO}
          mode="orthogonal"
          category="dataplane"
          arcHeight={0.25}
          bidirectional
          radius={0.028}
          pulseCount={3}
          active={activeFlows.has('ingress-to-fastlet')}
          dimmed={dimInactiveConduit(activeFlows.has('ingress-to-fastlet'))}
        />

        <DataConduit
          from={CONDUIT_CORE_NET_FROM}
          to={CONDUIT_CORE_NET_TO}
          waypoints={CONDUIT_CORE_NET_WP}
          mode="orthogonal"
          category="fastlet"
          radius={0.028}
          pulseCount={3}
          active={activeFlows.has('fastpath-to-fastlet')}
          dimmed={dimInactiveConduit(activeFlows.has('fastpath-to-fastlet'))}
        />
      </GlassChassis>
    </group>
  );
};
