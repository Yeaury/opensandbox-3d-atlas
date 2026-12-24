import { useMemo } from 'react';
import { getScenarioById } from './scenarios';
import { useAppStore } from '../store/useAppStore';

/**
 * Direct cross-layer conduit topology for interactive click/hover Focus-Context highlighting
 * (strictly verified against OSB/FSB architecture: OCI OverlayBD and Native S3 DART never cross-link;
 * fastlet-proxy handles inbound ingress only and is excluded from outbound shared-egress).
 */
const ENTITY_RELATED_FLOWS: Record<string, string[]> = {
  'sdk-clients': ['sdk-to-osb', 'sdk-to-ingress'],
  'osb-server': [
    'sdk-to-osb',
    'osb-to-fastpath',
    'osb-to-docker',
    'osb-to-k8s',
    'l1osb-pool-to-server',
    'l1osb-tenant-to-server',
    'l1osb-server-to-bus',
    'l1osb-ingress-to-server',
  ],
  'osb-docker-runtime': ['osb-to-docker'],
  'osb-ingress': [
    'sdk-to-ingress',
    'ingress-to-fastlet',
    'ingress-to-container-pod',
    'l1osb-ingress-to-bus',
    'l1osb-ingress-to-server',
  ],
  'osb-ecosystem-gateways': ['l1osb-eco-to-tenant', 'l1osb-nodeagent-to-eco'],
  'osb-client-pool': ['l1osb-pool-to-bus', 'l1osb-pool-to-server'],
  'osb-tenant-vault-cp': ['l1osb-eco-to-tenant', 'l1osb-tenant-to-server'],
  'osb-state-bus': ['l1osb-pool-to-bus', 'l1osb-server-to-bus', 'l1osb-ingress-to-bus'],
  'osb-nodeagent': ['l1osb-nodeagent-to-eco'],
  'fsb-sandbox-proxy': ['ingress-to-fastlet'],
  'k8s-apiserver': ['osb-to-k8s', 'fastpath-to-k8s', 'reconciler-to-k8s'],
  'osb-k8s-operator': ['operator-to-container-pod', 'osb-pool-to-pod'],
  'osb-k8s-pool': ['osb-pool-to-pod'],
  'osb-task-executor': ['osb-task-to-pod'],
  'osb-k8s-snapshot': ['osb-pod-to-snap', 'osb-snap-to-registry'],
  'container-sandbox-pod': [
    'operator-to-container-pod',
    'ingress-to-container-pod',
    'osb-pool-to-pod',
    'osb-task-to-pod',
    'osb-pod-to-egress',
    'osb-pod-to-snap',
  ],
  'osb-sidecar-egress': [
    'osb-pod-to-egress',
    'osb-execd-to-egress-dns',
    'osb-egress-dns-to-mitm',
    'osb-egress-ca-to-execd',
    'osb-egress-dns-to-scan',
    'osb-egress-scan-to-ctrl',
  ],
  'osb-execd-isolation': ['osb-execd-rt-to-iso', 'osb-execd-vfs-to-iso'],
  'fsb-fastpath': ['osb-to-fastpath', 'fastpath-to-k8s', 'fastpath-to-fastlet', 'fastpath-to-node-b'],
  'fsb-reconcilers': ['reconciler-to-k8s'],
  'artifact-registry': ['node-a-to-registry', 'registry-to-node-b', 'osb-snap-to-registry'],
  'runtime-agent': ['fastpath-to-fastlet'],
  'overlaybd-ublkd': ['ublk-to-ublkd', 'ublkd-to-xfs', 'l3-ublk-vmm'],
  'host-ublk-devices': ['ublk-to-ublkd', 'l3-ublk-vmm'],
  'dart-p2p': ['dart-p2p-link', 'node-a-to-registry', 'registry-to-node-b', 'l3-dart-xfs'],
  'host-xfs-reflink': ['ublkd-to-xfs', 'dart-p2p-link', 'l3-xfs-vmm', 'l3-dart-xfs'],
  'fastlet-core': ['fastpath-to-fastlet', 'reclaimer-to-rack'],
  'fastlet-proxy': ['ingress-to-fastlet'],
  'podcgroup-reclaimer': ['reclaimer-to-rack', 'l3-vmm-kernel'],
  'shared-egress': ['rack-to-egress'],
  'prewarmed-net-slots': ['fastpath-to-fastlet', 'rack-to-egress', 'l3-vmm-kernel'],
  'fcvm-rack': ['reclaimer-to-rack', 'rack-to-egress', 'ingress-to-fastlet'],
  'firecracker-vmm': ['l3-vmm-kernel', 'l3-ublk-vmm', 'l3-xfs-vmm'],
  'jailer-cage': ['l3-vmm-kernel'],
  'guest-kernel-virtio': ['l3-vmm-kernel', 'l3-kernel-execd'],
  'guest-execd': [
    'l3-kernel-execd',
    'osb-task-to-pod',
    'osb-pod-to-egress',
    'osb-execd-api-to-rt',
    'osb-execd-rt-to-vfs',
    'osb-execd-rt-to-iso',
    'osb-execd-vfs-to-iso',
    'osb-execd-to-egress-dns',
    'osb-egress-ca-to-execd',
  ],
};

export interface ActiveScenarioVisuals {
  hasActiveScenario: boolean;
  activeEntities: Set<string>;
  activeFlows: Set<string>;
  effectiveWatermarkPct: number;
  balloonInflateRatio: number;
  reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
  statsPollingSec: 65535 | 2;
  dirtyBlocksMode: 'full' | 'rootfs-only' | 'none';
  egressVerdict: 'allow' | 'deny' | 'vault-inject' | 'none';
}

export function useActiveScenarioVisuals(): ActiveScenarioVisuals {
  const activeScenarioId = useAppStore((s) => s.activeScenarioId);
  const scenarioStepIndex = useAppStore((s) => s.scenarioStepIndex);
  const memoryWatermarkPct = useAppStore((s) => s.memoryWatermarkPct);
  const reclaimerEnabled = useAppStore((s) => s.reclaimerEnabled);
  const selectedEntityId = useAppStore((s) => s.selectedEntityId);
  const hoveredEntityId = useAppStore((s) => s.hoveredEntityId);

  return useMemo(() => {
    const scenario = getScenarioById(activeScenarioId);
    const step = scenario?.steps[scenarioStepIndex];
    const hasActiveScenario = Boolean(scenario && step);

    const activeEntities = new Set<string>(step?.activeEntities ?? []);
    const activeFlows = new Set<string>(step?.activeFlows ?? []);

    // In free exploration (no running scenario), hovering or selecting any component lights up its real cross-layer conduits
    if (!hasActiveScenario) {
      const focusId = hoveredEntityId ?? selectedEntityId;
      if (focusId) {
        const flows = ENTITY_RELATED_FLOWS[focusId];
        if (flows) {
          for (const f of flows) activeFlows.add(f);
        }
      }
    }

    const effectiveWatermarkPct = step?.memoryWatermarkPct ?? memoryWatermarkPct;

    let balloonInflateRatio = 0.08;
    if (step?.balloonInflateRatio !== undefined) {
      balloonInflateRatio = step.balloonInflateRatio;
    } else if (reclaimerEnabled && effectiveWatermarkPct >= 75) {
      // SoftWatermark = 75% (Low=80% - 5%), TargetWatermark = 72% (Soft - 3%), Admission High = 90%
      balloonInflateRatio = Math.min(0.95, 0.35 + ((effectiveWatermarkPct - 75) / 15) * 0.6);
    } else if (reclaimerEnabled && effectiveWatermarkPct >= 72) {
      balloonInflateRatio = 0.24;
    }

    // Matches FSB resourceadmission/observer.go HighWatermark=0.90 (90%) strictly
    const reclaimState: 'idle' | 'reclaiming' | 'pressure-gate' =
      effectiveWatermarkPct >= 90
        ? 'pressure-gate'
        : reclaimerEnabled && (effectiveWatermarkPct >= 75 || balloonInflateRatio >= 0.35)
          ? 'reclaiming'
          : 'idle';

    const statsPollingSec: 65535 | 2 = reclaimState !== 'idle' ? 2 : 65535;

    return {
      hasActiveScenario,
      activeEntities,
      activeFlows,
      effectiveWatermarkPct,
      balloonInflateRatio,
      reclaimState,
      statsPollingSec,
      dirtyBlocksMode: step?.dirtyBlocksMode ?? 'none',
      egressVerdict: step?.egressVerdict ?? 'none',
    };
  }, [activeScenarioId, scenarioStepIndex, memoryWatermarkPct, reclaimerEnabled, selectedEntityId, hoveredEntityId]);
}
