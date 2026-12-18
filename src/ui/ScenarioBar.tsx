import React from 'react';
import { ChevronLeft, ChevronRight, Compass, Square } from 'lucide-react';
import { getScenarioById } from '../data/scenarios';
import { useAppStore } from '../store/useAppStore';

export const ScenarioBar: React.FC = () => {
  const activeScenarioId = useAppStore((s) => s.activeScenarioId);
  const zenMode = useAppStore((s) => s.zenMode);
  const stepIndex = useAppStore((s) => s.scenarioStepIndex);
  const currentLevel = useAppStore((s) => s.level);

  const setScenarioStep = useAppStore((s) => s.setScenarioStep);
  const stopScenario = useAppStore((s) => s.stopScenario);
  const setLevel = useAppStore((s) => s.setLevel);
  const selectEntity = useAppStore((s) => s.selectEntity);
  const flyTo = useAppStore((s) => s.flyTo);

  const scenario = getScenarioById(activeScenarioId);
  const step = scenario?.steps[stepIndex];

  if (!scenario || !step || zenMode) return null;

  const total = scenario.steps.length;

  const goToStep = (nextIdx: number) => {
    setScenarioStep(nextIdx);
    const nextStep = scenario.steps[nextIdx];
    if (nextStep?.focusEntity) {
      selectEntity(nextStep.focusEntity);
    }
  };

  const handleManualJumpToStepView = () => {
    setLevel(step.layer);
    if (step.focusEntity) {
      selectEntity(step.focusEntity);
    }
    if (step.cameraPreset) {
      const { position, target } = step.cameraPreset;
      window.setTimeout(() => {
        flyTo(position, target);
      }, 30);
    }
  };

  return (
    <section
      className="hud-glass"
      style={{
        position: 'fixed',
        bottom: 14,
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'min(780px, calc(100vw - 32px))',
        zIndex: 42,
        borderRadius: 14,
        padding: '11px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span
            className="mono"
            style={{
              fontSize: 10,
              fontWeight: 700,
              padding: '2px 7px',
              borderRadius: 6,
              background: 'var(--accent)',
              color: '#060a13',
              flexShrink: 0,
            }}
          >
            {scenario.badge} · {stepIndex + 1}/{total}
          </span>
          <span
            style={{
              fontSize: 13.5,
              fontWeight: 700,
              color: 'var(--text-primary)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {step.title}
          </span>
        </div>

        {/* Strictly Manual Step Controls — zero auto-play or auto-level switching */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          <button
            type="button"
            className="hud-pill"
            style={{ padding: '5px 8px', border: '1px solid var(--border-subtle)' }}
            onClick={() => goToStep((stepIndex - 1 + total) % total)}
            title="手动切换到上一步"
          >
            <ChevronLeft size={14} />
            <span>上一步</span>
          </button>
          <button
            type="button"
            className="hud-pill"
            style={{ padding: '5px 8px', border: '1px solid var(--border-subtle)' }}
            onClick={() => goToStep((stepIndex + 1) % total)}
            title="手动切换到下一步"
          >
            <span>下一步</span>
            <ChevronRight size={14} />
          </button>
          <button
            type="button"
            className={`hud-pill ${currentLevel !== step.layer ? 'active' : ''}`}
            style={{ padding: '5px 9px', border: '1px solid var(--border-strong)' }}
            onClick={handleManualJumpToStepView}
            title={`手动切换到本步对应层级 ${step.layer} 与推荐视角`}
          >
            <Compass size={13} />
            <span>切到 {step.layer} 视角</span>
          </button>
          <button
            type="button"
            className="hud-pill"
            style={{ padding: 5 }}
            onClick={stopScenario}
            title="退出剧本模式"
          >
            <Square size={13} />
          </button>
        </div>
      </div>

      <div style={{ fontSize: 12.2, color: 'var(--text-primary)', lineHeight: 1.5 }}>
        {step.description}
      </div>
      <div style={{ fontSize: 11.3, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
        {step.detail}
      </div>

      {/* Manual step selector dots */}
      <div style={{ display: 'flex', gap: 5, marginTop: 2 }}>
        {scenario.steps.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => goToStep(idx)}
            title={`${s.title} (${s.layer})`}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 999,
              background: idx === stepIndex ? 'var(--accent)' : 'var(--border-subtle)',
              transition: 'background 150ms ease',
            }}
          />
        ))}
      </div>
    </section>
  );
};
