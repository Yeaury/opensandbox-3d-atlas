import React from 'react';
import { Activity, Sliders, X } from 'lucide-react';
import { THEME_TOKENS } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';

/**
 * Compact floating bottom strip for L1 Soft Memory Reclaimer Lab (#341).
 * Lets the user drag podcgroup watermark 45%..94% while viewing the full-width 3D scene unobstructed.
 */
export const MemoryLabBar: React.FC = () => {
  const open = useAppStore((s) => s.memoryLabOpen);
  const zenMode = useAppStore((s) => s.zenMode);
  const theme = useAppStore((s) => s.theme);
  const memoryWatermarkPct = useAppStore((s) => s.memoryWatermarkPct);
  const reclaimerEnabled = useAppStore((s) => s.reclaimerEnabled);
  const activeScenarioId = useAppStore((s) => s.activeScenarioId);
  const selectedEntityId = useAppStore((s) => s.selectedEntityId);
  const leftPanel = useAppStore((s) => s.leftPanel);

  const setMemoryLabOpen = useAppStore((s) => s.setMemoryLabOpen);
  const setMemoryWatermarkPct = useAppStore((s) => s.setMemoryWatermarkPct);
  const setReclaimerEnabled = useAppStore((s) => s.setReclaimerEnabled);
  const stopScenario = useAppStore((s) => s.stopScenario);
  const setLevel = useAppStore((s) => s.setLevel);

  const visuals = useActiveScenarioVisuals();
  const tokens = THEME_TOKENS[theme];

  if (!open || zenMode) return null;

  const watermarkColor =
    visuals.reclaimState === 'pressure-gate'
      ? tokens.status.critical
      : visuals.reclaimState === 'reclaiming'
        ? tokens.status.reclaiming
        : tokens.status.healthy;

  const inspectorOpen = Boolean(selectedEntityId);
  const leftOpen = leftPanel !== 'none';

  return (
    <div
      className="hud-glass"
      style={{
        position: 'fixed',
        bottom: activeScenarioId ? 156 : 56,
        left: leftOpen ? 312 : inspectorOpen ? 14 : '50%',
        transform: inspectorOpen || leftOpen ? 'none' : 'translateX(-50%)',
        zIndex: 41,
        borderRadius: 12,
        padding: '8px 14px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        maxWidth:
          leftOpen && inspectorOpen
            ? 'calc(100vw - 690px)'
            : inspectorOpen
              ? 'calc(100vw - 392px)'
              : leftOpen
                ? 'calc(100vw - 326px)'
                : 'calc(100vw - 28px)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
        <Sliders size={13} style={{ color: tokens.categories.memory.primary }} />
        <span style={{ fontSize: 12, fontWeight: 650 }}>L1 软回收 (#341)</span>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, cursor: 'pointer', color: 'var(--text-secondary)' }}>
          <input
            type="checkbox"
            checked={reclaimerEnabled}
            onChange={(e) => setReclaimerEnabled(e.target.checked)}
          />
          <span>开启</span>
        </label>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: 210 }}>
        <input
          type="range"
          min={45}
          max={94}
          value={memoryWatermarkPct}
          onChange={(e) => {
            if (activeScenarioId) stopScenario();
            setMemoryWatermarkPct(Number(e.target.value));
          }}
          style={{ flex: 1, accentColor: watermarkColor }}
        />
        <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: watermarkColor, minWidth: 34 }}>
          {visuals.effectiveWatermarkPct}%
        </span>
      </div>

      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '4px 8px',
          borderRadius: 7,
          background: 'var(--bg-elevated)',
          fontSize: 11,
          whiteSpace: 'nowrap',
        }}
      >
        <Activity size={12} style={{ color: watermarkColor }} />
        <span>
          {visuals.reclaimState === 'pressure-gate'
            ? '429 准入门控'
            : visuals.reclaimState === 'reclaiming'
              ? 'Balloon 回收中'
              : '平稳停泊'}
        </span>
        <span className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
          stats:{visuals.statsPollingSec}s
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <button
          type="button"
          className="hud-pill"
          style={{ border: '1px solid var(--border-subtle)', padding: '4px 8px', fontSize: 11 }}
          onClick={() => setLevel('L2')}
        >
          L2 水位柱
        </button>
        <button
          type="button"
          className="hud-pill"
          style={{ border: '1px solid var(--border-subtle)', padding: '4px 8px', fontSize: 11 }}
          onClick={() => setLevel('L3')}
        >
          L3 气球
        </button>
        <button
          type="button"
          className="hud-pill"
          style={{ padding: 4 }}
          onClick={() => setMemoryLabOpen(false)}
          title="关闭内存实验条"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
};
