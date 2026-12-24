import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Code2,
  Copy,
  Crosshair,
  GitBranch,
  Layers,
  X,
} from 'lucide-react';
import { getConnectionsForEntity, getEntityById } from '../data/registry';
import { getEntityFocusCamera, hasAnchorInLevel, isWorkbenchLevel } from '../schema/spatial';
import { THEME_TOKENS } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';

export const InspectorDrawer: React.FC = () => {
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const selectedId = useAppStore((s) => s.selectedEntityId);
  const zenMode = useAppStore((s) => s.zenMode);
  const level = useAppStore((s) => s.level);
  const cameraLodZone = useAppStore((s) => s.cameraLodZone);
  const theme = useAppStore((s) => s.theme);
  const activeScenarioId = useAppStore((s) => s.activeScenarioId);
  const selectEntity = useAppStore((s) => s.selectEntity);
  const setLevel = useAppStore((s) => s.setLevel);
  const flyTo = useAppStore((s) => s.flyTo);

  const entity = getEntityById(selectedId);
  if (!entity || zenMode) return null;

  const activeZone = isWorkbenchLevel(level) ? level : cameraLodZone;

  const tokens = THEME_TOKENS[theme];
  const cat = tokens.categories[entity.category];
  const connections = getConnectionsForEntity(entity.id);

  const copyText = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedPath(text);
    window.setTimeout(() => setCopiedPath(null), 1500);
  };

  return (
    <aside
      className="hud-glass hud-selectable"
      style={{
        position: 'fixed',
        top: 62,
        right: 12,
        bottom: activeScenarioId ? 132 : 52,
        width: 356,
        zIndex: 38,
        borderRadius: 13,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '13px 14px 11px',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span
              className="mono"
              style={{
                fontSize: 10,
                fontWeight: 700,
                padding: '2px 7px',
                borderRadius: 6,
                background: cat.badgeBg,
                color: cat.badgeText,
                border: `1px solid ${cat.primary}`,
              }}
            >
              {entity.layer} · {cat.name}
            </span>
            <span className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
              {entity.id}
            </span>
          </div>
          <button
            type="button"
            className="hud-pill"
            style={{ padding: 4 }}
            onClick={() => selectEntity(null)}
            title="关闭检查器"
          >
            <X size={15} />
          </button>
        </div>

        <div style={{ fontSize: 16, fontWeight: 750, color: 'var(--text-primary)' }}>{entity.title}</div>
        <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
          {entity.subtitle}
        </div>
      </div>

      {/* Scrollable Body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Summary */}
        <p style={{ fontSize: 12.5, lineHeight: 1.6, color: 'var(--text-secondary)' }}>{entity.summary}</p>

        {/* E-04 fix: Focus (F) stays on current level when entity exists here, matching keyboard F */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="hud-pill active"
            style={{ fontSize: 11.5 }}
            onClick={() => {
              const targetLevel = hasAnchorInLevel(entity.id, level) ? level : entity.layer;
              if (level !== targetLevel) {
                setLevel(targetLevel);
              }
              const cam = getEntityFocusCamera(entity.id, targetLevel);
              window.setTimeout(() => flyTo(cam.position, cam.target), level !== targetLevel ? 35 : 0);
            }}
            title="以该模块为中心定焦环视 (F)，若当前层已包含该模块则保持当前层级"
          >
            <Crosshair size={13} />
            <span>定焦环视 (F)</span>
          </button>
          <button
            type="button"
            className="hud-pill"
            style={{ fontSize: 11.5, border: '1px solid var(--border-subtle)' }}
            onClick={() => setLevel(entity.layer)}
          >
            <Layers size={13} />
            <span>切到 {entity.layer} 视图</span>
          </button>
          {activeZone !== 'L1-OSB' &&
            (entity.id === 'osb-server' ||
              entity.id === 'sdk-clients' ||
              entity.id === 'osb-ingress' ||
              entity.id === 'osb-state-bus' ||
              entity.id === 'osb-client-pool' ||
              entity.id === 'osb-tenant-vault-cp' ||
              entity.id === 'osb-ecosystem-gateways') && (
              <button
                type="button"
                className="hud-pill"
                style={{ fontSize: 11.5, border: '1px solid var(--border-subtle)' }}
                onClick={() => setLevel('L1-OSB')}
              >
                <span>飞向 OSB 平台广场</span>
                <ArrowRight size={12} />
              </button>
            )}
          {activeZone !== 'L2-OSB' &&
            (entity.id === 'osb-k8s-operator' ||
              entity.id === 'container-sandbox-pod' ||
              entity.id === 'osb-k8s-pool' ||
              entity.id === 'osb-task-executor' ||
              entity.id === 'osb-k8s-snapshot') && (
              <button
                type="button"
                className="hud-pill"
                style={{ fontSize: 11.5, border: '1px solid var(--border-subtle)' }}
                onClick={() => setLevel('L2-OSB')}
              >
                <span>飞入 OSB 容器舱</span>
                <ArrowRight size={12} />
              </button>
            )}
          {level !== 'L3-OSB' &&
            (entity.id === 'guest-execd' ||
              entity.id === 'shared-egress' ||
              entity.id === 'osb-sidecar-egress' ||
              entity.id === 'osb-execd-isolation' ||
              entity.id === 'osb-ingress') && (
              <button
                type="button"
                className="hud-pill"
                style={{ fontSize: 11.5, border: '1px solid var(--border-subtle)' }}
                onClick={() => setLevel('L3-OSB')}
              >
                <span>进入 OSB 引擎显微台</span>
                <ArrowRight size={12} />
              </button>
            )}
          {entity.layer === 'L1' && entity.id !== 'container-sandbox-pod' && activeZone !== 'L2' && (
            <button
              type="button"
              className="hud-pill"
              style={{ fontSize: 11.5, border: '1px solid var(--border-subtle)' }}
              onClick={() => setLevel('L2')}
            >
              <span>飞入 Fastlet 舱</span>
              <ArrowRight size={12} />
            </button>
          )}
          {entity.layer === 'L2' && level !== 'L3' && (
            <button
              type="button"
              className="hud-pill"
              style={{ fontSize: 11.5, border: '1px solid var(--border-subtle)' }}
              onClick={() => setLevel('L3')}
            >
              <span>进入 FCVM 显微台</span>
              <ArrowRight size={12} />
            </button>
          )}
        </div>

        {/* Verified Metrics / Contract Constants */}
        {entity.metrics.length > 0 && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
              关键实证参数与契约
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 6 }}>
              {entity.metrics.map((m, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '7px 10px',
                    borderRadius: 8,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                  }}
                >
                  <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{m.label}</span>
                  <span className="mono" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                    {m.value}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Core Engineering Mechanisms */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
            核心内核与架构机理（{entity.mechanisms.length}）
          </div>
          <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 7 }}>
            {entity.mechanisms.map((mech, idx) => (
              <li
                key={idx}
                style={{
                  fontSize: 12,
                  lineHeight: 1.55,
                  color: 'var(--text-secondary)',
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'var(--bg-elevated)',
                  borderLeft: `2.5px solid ${cat.primary}`,
                }}
              >
                {mech}
              </li>
            ))}
          </ul>
        </section>

        {/* Protocol Connections */}
        {connections.length > 0 && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
              <GitBranch size={12} />
              <span>关联协议链路（{connections.length}）</span>
            </div>
            {connections.map((c) => {
              const peerId = c.from === entity.id ? c.to : c.from;
              const peer = getEntityById(peerId);
              const direction = c.from === entity.id ? '→' : '←';
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    if (peer) {
                      selectEntity(peer.id, { jumpToView: true });
                    }
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <span style={{ fontSize: 11.8, fontWeight: 650, color: 'var(--text-primary)' }}>
                      {direction} {peer?.title ?? peerId}
                    </span>
                    <span className="mono" style={{ fontSize: 9.5, color: 'var(--accent)' }}>
                      {c.protocol}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.45 }}>{c.detail}</div>
                </button>
              );
            })}
          </section>
        )}

        {/* OSEP / FSEP Proposals */}
        {entity.proposals.length > 0 && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
              <BookOpen size={12} />
              <span>关联 OSEP / FSEP 提案</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {entity.proposals.map((p, idx) => (
                <div
                  key={idx}
                  className="mono"
                  style={{
                    fontSize: 10.8,
                    padding: '5px 8px',
                    borderRadius: 7,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {p}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Verified Source Code Anchors */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
            <Code2 size={12} />
            <span>实证源码锚点（{entity.sourceAnchors.length}，已 100% 校验存在）</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {entity.sourceAnchors.map((a, idx) => {
              const fullSpec = `${a.repo}/${a.path}`;
              const copied = copiedPath === fullSpec;
              return (
                <div
                  key={idx}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <span
                      className="mono"
                      style={{
                        fontSize: 9.5,
                        fontWeight: 700,
                        padding: '1px 6px',
                        borderRadius: 5,
                        background: a.repo === 'OpenSandbox' ? 'rgba(34,211,238,0.16)' : 'rgba(129,140,248,0.18)',
                        color: a.repo === 'OpenSandbox' ? tokens.categories.control.primary : tokens.categories.fastlet.primary,
                      }}
                    >
                      {a.repo === 'OpenSandbox' ? 'OSB' : 'FSB'}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(fullSpec)}
                      className="hud-pill"
                      style={{ padding: '2px 6px', fontSize: 10 }}
                      title="复制仓库相对路径"
                    >
                      {copied ? <Check size={11} /> : <Copy size={11} />}
                      <span>{copied ? '已复制' : '路径'}</span>
                    </button>
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: 11,
                      color: 'var(--text-primary)',
                      wordBreak: 'break-all',
                    }}
                  >
                    {a.path}
                    {a.symbol ? <span style={{ color: 'var(--accent)' }}> :: {a.symbol}</span> : null}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.4 }}>{a.note}</div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </aside>
  );
};
