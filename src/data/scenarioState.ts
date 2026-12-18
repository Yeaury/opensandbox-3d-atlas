import { useMemo } from 'react';
import { getScenarioById } from './scenarios';
import { useAppStore } from '../store/useAppStore';

export interface ActiveScenarioVisuals {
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

  return useMemo(() => {
    const scenario = getScenarioById(activeScenarioId);
    const step = scenario?.steps[scenarioStepIndex];

    const activeEntities = new Set<string>(step?.activeEntities ?? []);
    const activeFlows = new Set<string>(step?.activeFlows ?? []);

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
      activeEntities,
      activeFlows,
      effectiveWatermarkPct,
      balloonInflateRatio,
      reclaimState,
      statsPollingSec,
      dirtyBlocksMode: step?.dirtyBlocksMode ?? 'none',
      egressVerdict: step?.egressVerdict ?? 'none',
    };
  }, [activeScenarioId, scenarioStepIndex, memoryWatermarkPct, reclaimerEnabled]);
}
