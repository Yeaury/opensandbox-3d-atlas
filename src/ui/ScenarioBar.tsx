import React from 'react';
import { ChevronLeft, ChevronRight, Compass, Square } from 'lucide-react';
import { getScenarioById } from '../data/scenarios';
import { useAppStore } from '../store/useAppStore';

export const ScenarioBar: React.FC = () => {
  const activeScenarioId = useAppStore((s) => s.activeScenarioId);
  const zenMode = useAppStore((s) => s.zenMode);
  const stepIndex = useAppStore((s) => s.scenarioStepIndex);
  const currentLevel = useAppStore((s) => s.level);
  const selectedEntityId = useAppStore((s) => s.selectedEntityId);
  const leftPanel = useAppStore((s) => s.leftPanel);

  const setScenarioStep = useAppStore((s) => s.setScenarioStep);
  const stopScenario = useAppStore((s) => s.stopScenario);
  const setLevel = useAppStore((s) => s.setLevel);
  const selectEntity = useAppStore((s) => s.selectEntity);
  const flyTo = useAppStore((s) => s.flyTo);

  const scenario = getScenarioById(activeScenarioId);
  const step = scenario?.steps[stepIndex];

  if (!scenario || !step || zenMode) return null;

  const total = scenario.steps.length;
  const inspectorOpen = Boolean(selectedEntityId);
  const leftOpen = !inspectorOpen && leftPanel !== 'none';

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
        bottom: 12,
        // E-03 fix: stay clear of 356px InspectorDrawer (right) and 288px LeftDock (left) at 1280px+
        left: inspectorOpen ? 14 : leftOpen ? 312 : '50%',
        transform: inspectorOpen || leftOpen ? 'none' : 'translateX(-50%)',
        width: inspectorOpen
          ? 'min(740px, calc(100vw - 392px))'
          : leftOpen
            ? 'min(740px, calc(100vw - 326px))'
            : 'min(780px, calc(100vw - 32px))',
        zIndex: 42,
        borderRadius: 13,
        padding: '10px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: 7,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flexWrap: 'wrap' }}>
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
              fontSize: 13,
              fontWeight: 700,
              color: 'var(--text-primary)',
              lineHeight: 1.35,
            }}
          >
            {step.title}
          </span>
        </div>

        {/* Strictly Manual Step Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          <button
            type="button"
            className="hud-pill"
            style={{ padding: '4px 8px', border: '1px solid var(--border-subtle)' }}
            onClick={() => goToStep((stepIndex - 1 + total) % total)}
            title="手动切换到上一步"
          >
            <ChevronLeft size={14} />
            <span>上一步</span>
          </button>
          <button
            type="button"
            className="hud-pill"
            style={{ padding: '4px 8px', border: '1px solid var(--border-subtle)' }}
            onClick={() => goToStep((stepIndex + 1) % total)}
            title="手动切换到下一步"
          >
            <span>下一步</span>
            <ChevronRight size={14} />
          </button>
          <button
            type="button"
            className={`hud-pill ${currentLevel !== step.layer ? 'active' : ''}`}
            style={{ padding: '4px 9px', border: '1px solid var(--border-strong)' }}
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

      <div style={{ fontSize: 12, color: 'var(--text-primary)', lineHeight: 1.48 }}>
        {step.description}
      </div>
      <div style={{ fontSize: 11.2, color: 'var(--text-secondary)', lineHeight: 1.42 }}>
        {step.detail}
      </div>

      {/* Manual step selector dots */}
      <div style={{ display: 'flex', gap: 5, marginTop: 1 }}>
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
