import React from 'react';
import { FASTLET_1_LOCAL, L2_FASTLET_LOCAL_BOXES } from '../schema/spatial';
import { useAppStore } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import { GlassChassis } from '../primitives/GlassChassis';
import { DataConduit } from '../primitives/DataConduit';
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

const CONDUIT_PROXY_RACK_FROM: [number, number, number] = [-1.45, -0.85, -1.45];
const CONDUIT_PROXY_RACK_TO: [number, number, number] = [-0.25, -0.45, -1.25];

const CONDUIT_CORE_NET_FROM: [number, number, number] = [-1.45, 0.75, -1.45];
const CONDUIT_CORE_NET_TO: [number, number, number] = [-0.1, -1.45, -1.2];
const CONDUIT_CORE_NET_WP: Array<[number, number, number]> = [
  [-0.85, 0.75, -1.45],
  [-0.85, -1.45, -1.2],
];

/* ============================================================================
 * Main L2 Fastlet Pod Interior Scene
 * Mounted inside L1NodeScene at FASTLET_1_LOCAL ([-2.2, 3.55, -1.4])
 * ========================================================================== */
export const L2FastletScene: React.FC = () => {
  const level = useAppStore((s) => s.level);
  const selectEntity = useAppStore((s) => s.selectEntity);

  const {
    activeEntities,
    activeFlows,
    effectiveWatermarkPct,
    balloonInflateRatio,
    reclaimState,
    statsPollingSec,
    egressVerdict,
  } = useActiveScenarioVisuals();

  const showL2Labels = level === 'L2';
  const conduitDimmed = level === 'L0';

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
        subtitle={
          level === 'L2'
            ? '原子准入 · 外置 3D 水位液柱 · 防火墙与金库门 · FCVM 刀片阵列'
            : '点击顶部 L2 切换内部解剖'
        }
        mode={level === 'L2' ? 'cutaway' : 'solid'}
        showLabel={level === 'L1' || level === 'L2'}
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
          labelVisible={showL2Labels}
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
          labelVisible={showL2Labels}
          scenarioActive={activeEntities.has('podcgroup-reclaimer') || reclaimState !== 'idle'}
          reclaimState={reclaimState}
          effectiveWatermarkPct={effectiveWatermarkPct}
        />

        {/* V-03: Unobstructed External Front-Gallery 3D Sight-Glass Watermark Pressure Column */}
        <ExternalWatermarkGauge
          effectiveWatermarkPct={effectiveWatermarkPct}
          reclaimState={reclaimState}
          statsPollingSec={statsPollingSec}
          showL2Labels={showL2Labels}
        />

        <FastletProxySwitch
          id="fastlet-proxy"
          position={L2_FASTLET_LOCAL_BOXES['fastlet-proxy'].pos}
          size={L2_FASTLET_LOCAL_BOXES['fastlet-proxy'].size}
          category="dataplane"
          title="Fastlet Proxy"
          subtitle="f1. 签名路由入口 · Ed25519"
          badgeText="f1."
          labelOffset={[-0.28, 0.96, -0.68]}
          labelVisible={showL2Labels}
          scenarioActive={activeEntities.has('fastlet-proxy')}
          flowActive={activeFlows.has('ingress-to-fastlet') || activeEntities.has('fastlet-proxy')}
        />

        <FirewallVaultUnit
          id="shared-egress"
          position={L2_FASTLET_LOCAL_BOXES['shared-egress'].pos}
          size={L2_FASTLET_LOCAL_BOXES['shared-egress'].size}
          category="security"
          title="Shared Egress & Vault"
          subtitle="DNS · nftables · Credential Vault"
          badgeText={egressBadge}
          labelVisible={showL2Labels}
          scenarioActive={activeEntities.has('shared-egress') || egressVerdict !== 'none'}
          egressVerdict={egressVerdict}
        />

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
          labelVisible={showL2Labels}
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
          showL2Labels={showL2Labels}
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
          dimmed={conduitDimmed}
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
          dimmed={conduitDimmed}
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
          dimmed={conduitDimmed}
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
          dimmed={conduitDimmed}
        />
      </GlassChassis>
    </group>
  );
};
