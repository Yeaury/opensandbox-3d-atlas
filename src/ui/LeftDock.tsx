import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FolderTree, Play, Search, Sparkles, X } from 'lucide-react';
import type { ZoomLevel } from '../schema/types';
import { SCENARIOS } from '../data/scenarios';
import { ALL_ENTITIES } from '../data/registry';
import { THEME_TOKENS } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';

const LAYER_ORDER: ZoomLevel[] = ['L0', 'L1-OSB', 'L1', 'L2-OSB', 'L2', 'L3-OSB', 'L3'];
const LAYER_NAMES: Record<ZoomLevel, string> = {
  L0: 'L0 · 大园区总览与控制广场',
  'L1-OSB': 'OSB · 生态入口、租户与状态总线',
  L1: 'L1 · 宿主机内核与 5 DaemonSets',
  'L2-OSB': 'OSB · 纯 K8s 容器舱与 Pool/快照',
  L2: 'FSB · Fastlet Pod 高密度微虚机舱',
  'L3-OSB': 'OSB · execd × egress 双塔显微台',
  L3: 'FSB · MicroVM & OverlayBD 显微台',
};

/**
 * On-demand floating left drawer.
 * Starts CLOSED by default (`leftPanel === 'none'`) so the 3D scene has 98% unobstructed viewport width.
 * Stays open when browsing components so users can click through the atlas alongside the right InspectorDrawer.
 */
export const LeftDock: React.FC = () => {
  const [query, setQuery] = useState('');
  const entityItemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const leftPanel = useAppStore((s) => s.leftPanel);
  const zenMode = useAppStore((s) => s.zenMode);
  const theme = useAppStore((s) => s.theme);
  const activeScenarioId = useAppStore((s) => s.activeScenarioId);
  const selectedEntityId = useAppStore((s) => s.selectedEntityId);

  const setLeftPanel = useAppStore((s) => s.setLeftPanel);
  const startScenario = useAppStore((s) => s.startScenario);
  const stopScenario = useAppStore((s) => s.stopScenario);
  const selectEntity = useAppStore((s) => s.selectEntity);

  const tokens = THEME_TOKENS[theme];

  // Auto-scroll the selected component row into view when clicking in 3D or switching via Inspector links
  useEffect(() => {
    if (leftPanel !== 'atlas' || !selectedEntityId) return;
    const btn = entityItemRefs.current.get(selectedEntityId);
    if (btn) {
      btn.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [leftPanel, selectedEntityId]);

  const filteredEntities = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_ENTITIES;
    return ALL_ENTITIES.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.subtitle.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q) ||
        e.summary.toLowerCase().includes(q),
    );
  }, [query]);

  if (zenMode || leftPanel === 'none') return null;

  return (
    <aside
      className="hud-glass"
      style={{
        position: 'fixed',
        top: 62,
        left: 12,
        maxHeight: activeScenarioId ? 'calc(100vh - 208px)' : 'calc(100vh - 122px)',
        width: 288,
        zIndex: 38,
        borderRadius: 13,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Drawer Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 10px',
          borderBottom: '1px solid var(--border-subtle)',
          gap: 6,
        }}
      >
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className={`hud-pill ${leftPanel === 'scenarios' ? 'active' : ''}`}
            onClick={() => setLeftPanel('scenarios')}
          >
            <Sparkles size={13} />
            <span>推演剧本</span>
          </button>
          <button
            type="button"
            className={`hud-pill ${leftPanel === 'atlas' ? 'active' : ''}`}
            onClick={() => setLeftPanel('atlas')}
          >
            <FolderTree size={13} />
            <span>全量组件 ({ALL_ENTITIES.length})</span>
          </button>
        </div>
        <button
          type="button"
          className="hud-pill"
          style={{ padding: 4 }}
          onClick={() => setLeftPanel('none')}
          title="收起抽屉 (Esc)"
        >
          <X size={14} />
        </button>
      </div>

      {/* Drawer Body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 7 }}>
        {leftPanel === 'scenarios' ? (
          <>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.03em' }}>
              选择后进入底部手动分步推演（自动收起本栏）
            </div>

            {SCENARIOS.map((sc) => {
              const isActive = activeScenarioId === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    if (isActive) {
                      stopScenario();
                    } else {
                      startScenario(sc.id);
                    }
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '9px 10px',
                    borderRadius: 9,
                    background: isActive ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    border: `1px solid ${isActive ? 'var(--border-strong)' : 'var(--border-subtle)'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                    transition: 'all 140ms ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 650, color: 'var(--text-primary)' }}>
                      {sc.title}
                    </span>
                    <span
                      className="mono"
                      style={{
                        fontSize: 9.5,
                        padding: '1.5px 5px',
                        borderRadius: 5,
                        background: isActive ? 'var(--accent)' : 'var(--bg-hover)',
                        color: isActive ? '#060a13' : 'var(--text-secondary)',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                      }}
                    >
                      {isActive ? 'ACTIVE' : sc.badge}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                    {sc.subtitle}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 5,
                      marginTop: 2,
                      fontSize: 10.5,
                      color: 'var(--accent)',
                    }}
                  >
                    <Play size={11} />
                    <span>{isActive ? '点击退出剧本' : `${sc.steps.length} 步手动推演`}</span>
                  </div>
                </button>
              );
            })}
          </>
        ) : (
          <>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 9px',
                borderRadius: 9,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <Search size={13} style={{ color: 'var(--text-muted)' }} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索组件 / 协议 / 内核机制..."
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  fontSize: 12,
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            {LAYER_ORDER.map((layer) => {
              const items = filteredEntities.filter((e) => e.layer === layer);
              if (items.length === 0) return null;
              return (
                <div key={layer} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <div
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      padding: '4px 2px 2px',
                    }}
                  >
                    {LAYER_NAMES[layer]}
                  </div>
                  {items.map((entity) => {
                    const cat = tokens.categories[entity.category];
                    const selected = selectedEntityId === entity.id;
                    return (
                      <button
                        key={entity.id}
                        ref={(el) => {
                          if (el) entityItemRefs.current.set(entity.id, el);
                          else entityItemRefs.current.delete(entity.id);
                        }}
                        type="button"
                        onClick={() => selectEntity(entity.id, { jumpToView: true })}
                        style={{
                          textAlign: 'left',
                          padding: selected ? '7px 9px' : '6px 8px',
                          borderRadius: 9,
                          background: selected ? cat.badgeBg : 'transparent',
                          border: `1.5px solid ${selected ? cat.primary : 'transparent'}`,
                          borderLeft: selected ? `4px solid ${cat.primary}` : '1.5px solid transparent',
                          boxShadow: selected
                            ? `0 4px 14px color-mix(in srgb, ${cat.primary} 22%, transparent)`
                            : 'none',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          transition: 'all 140ms ease',
                        }}
                      >
                        <span
                          style={{
                            width: selected ? 9 : 7,
                            height: selected ? 9 : 7,
                            borderRadius: '50%',
                            background: cat.primary,
                            boxShadow: selected ? `0 0 0 3px color-mix(in srgb, ${cat.primary} 28%, transparent)` : 'none',
                            flexShrink: 0,
                          }}
                        />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 6,
                            }}
                          >
                            <span
                              style={{
                                fontSize: 12,
                                fontWeight: selected ? 750 : 600,
                                color: selected ? cat.badgeText : 'var(--text-primary)',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {entity.title}
                            </span>
                            {selected && (
                              <span
                                className="mono"
                                style={{
                                  fontSize: 9,
                                  fontWeight: 700,
                                  padding: '1px 5px',
                                  borderRadius: 5,
                                  background: cat.primary,
                                  color: '#ffffff',
                                  flexShrink: 0,
                                }}
                              >
                                已选
                              </span>
                            )}
                          </div>
                          <div
                            className="mono"
                            style={{
                              fontSize: 10,
                              color: selected ? 'var(--text-secondary)' : 'var(--text-muted)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {entity.sourceAnchors.length} anchors · {entity.id}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </>
        )}
      </div>
    </aside>
  );
};
