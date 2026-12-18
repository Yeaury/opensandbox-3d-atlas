import React from 'react';
import {
  Box,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  FolderTree,
  Grid2x2,
  Hand,
  Maximize2,
  Minimize2,
  Moon,
  Orbit,
  RotateCcw,
  Scan,
  Sliders,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { ZoomLevel } from '../schema/types';
import { getEngineeringViewCamera, getEntityFocusCamera } from '../schema/spatial';
import { useAppStore } from '../store/useAppStore';
import { ALL_ENTITIES } from '../data/registry';

const LEVELS: Array<{ id: ZoomLevel; short: string; label: string }> = [
  { id: 'L0', short: 'L0', label: '集群全景' },
  { id: 'L1', short: 'L1', label: '宿主机剖面' },
  { id: 'L2', short: 'L2', label: 'Fastlet 解剖' },
  { id: 'L3', short: 'L3', label: 'MicroVM 显微' },
];

export const TopBar: React.FC = () => {
  const level = useAppStore((s) => s.level);
  const theme = useAppStore((s) => s.theme);
  const zenMode = useAppStore((s) => s.zenMode);
  const leftPanel = useAppStore((s) => s.leftPanel);
  const memoryLabOpen = useAppStore((s) => s.memoryLabOpen);
  const navMode = useAppStore((s) => s.navMode);
  const handToolActive = useAppStore((s) => s.handToolActive);
  const labelMode = useAppStore((s) => s.labelMode);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const highDensityVMs = useAppStore((s) => s.highDensityVMs);
  const activeScenarioId = useAppStore((s) => s.activeScenarioId);

  const setLevel = useAppStore((s) => s.setLevel);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const toggleZenMode = useAppStore((s) => s.toggleZenMode);
  const toggleLeftPanel = useAppStore((s) => s.toggleLeftPanel);
  const setMemoryLabOpen = useAppStore((s) => s.setMemoryLabOpen);
  const toggleNavMode = useAppStore((s) => s.toggleNavMode);
  const setHandToolActive = useAppStore((s) => s.setHandToolActive);
  const cycleLabelMode = useAppStore((s) => s.cycleLabelMode);
  const setXrayMode = useAppStore((s) => s.setXrayMode);
  const setHighDensityVMs = useAppStore((s) => s.setHighDensityVMs);

  // Zen Mode: 100% unobstructed canvas with a single subtle corner restore pill
  if (zenMode) {
    return (
      <button
        type="button"
        className="hud-glass hud-pill"
        onClick={toggleZenMode}
        style={{
          position: 'fixed',
          top: 14,
          right: 14,
          zIndex: 50,
          padding: '6px 11px',
          borderRadius: 10,
        }}
        title="退出纯净观展模式 (H / Esc)"
      >
        <Minimize2 size={13} />
        <span>显示界面 (H)</span>
      </button>
    );
  }

  return (
    <header
      style={{
        position: 'fixed',
        top: 12,
        left: 12,
        right: 12,
        zIndex: 40,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        pointerEvents: 'none',
      }}
    >
      {/* Left: Compact Brand + On-Demand Drawer Triggers (default collapsed -> 98% canvas!) */}
      <div
        className="hud-glass"
        style={{
          pointerEvents: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '4px 6px',
          borderRadius: 12,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '0 8px 0 4px',
            whiteSpace: 'nowrap',
          }}
        >
          <Box size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
          <span style={{ fontSize: 12.5, fontWeight: 700, letterSpacing: '0.01em' }}>
            OSB × FSB
          </span>
          <span
            className="mono"
            style={{
              fontSize: 9.5,
              padding: '1px 5px',
              borderRadius: 5,
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              border: '1px solid var(--border-strong)',
            }}
          >
            3D
          </span>
        </div>

        <div style={{ width: 1, height: 16, background: 'var(--border-subtle)', marginRight: 2 }} />

        <button
          type="button"
          className={`hud-pill ${leftPanel === 'scenarios' || activeScenarioId ? 'active' : ''}`}
          onClick={() => toggleLeftPanel('scenarios')}
          title="展开/收起五大机理推演剧本"
        >
          <Sparkles size={13} />
          <span>剧本</span>
        </button>

        <button
          type="button"
          className={`hud-pill ${leftPanel === 'atlas' ? 'active' : ''}`}
          onClick={() => toggleLeftPanel('atlas')}
          title="展开/收起 25 个全量组件目录"
        >
          <FolderTree size={13} />
          <span>组件 ({ALL_ENTITIES.length})</span>
        </button>

        <button
          type="button"
          className={`hud-pill ${memoryLabOpen ? 'active' : ''}`}
          onClick={() => setMemoryLabOpen(!memoryLabOpen)}
          title="展开/收起底部 L1 软内存回收水位滑块"
        >
          <Sliders size={13} />
          <span>内存实验</span>
        </button>
      </div>

      {/* Center: 4-Level Manual Semantic Zoom Switcher */}
      <nav
        className="hud-glass"
        aria-label="语义缩放层级"
        style={{
          pointerEvents: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: 3,
          padding: 4,
          borderRadius: 12,
          flexShrink: 0,
        }}
      >
        {LEVELS.map((item) => {
          const active = level === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setLevel(item.id)}
              className={`hud-pill ${active ? 'active' : ''}`}
              style={{ padding: '5px 10px' }}
            >
              <span className="mono" style={{ fontWeight: 700, fontSize: 10.5 }}>
                {item.short}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right: Navigation Mode, Hand Tool, Display & Theme Controls */}
      <div
        className="hud-glass"
        style={{
          pointerEvents: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: 3,
          padding: 4,
          borderRadius: 12,
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          className={`hud-pill ${handToolActive ? 'active' : ''}`}
          onClick={() => setHandToolActive(!handToolActive)}
          title="抓手平移工具（也可直接按住鼠标中键滚轮或按住 Space 任意拖动）"
        >
          <Hand size={13} />
          <span>抓手</span>
        </button>

        <button
          type="button"
          className={`hud-pill ${navMode === 'fly' ? 'active' : ''}`}
          onClick={toggleNavMode}
          title={
            navMode === 'orbit'
              ? '当前：轨道模式（左键绕点旋转，中键/右键小手拖，WASD 自由飞）。点击切第一人称漫游'
              : '当前：第一人称漫游（左键原地环顾四周，中键小手拖，WASD+QE 自由飞行）。点击切回轨道'
          }
        >
          {navMode === 'orbit' ? <Orbit size={13} /> : <Compass size={13} />}
          <span>{navMode === 'orbit' ? '轨道' : '漫游'}</span>
        </button>

        <div style={{ width: 1, height: 16, background: 'var(--border-subtle)', margin: '0 1px' }} />

        <button
          type="button"
          className={`hud-pill ${labelMode !== 'off' ? 'active' : ''}`}
          onClick={cycleLabelMode}
          title="循环切换 3D 空间标签模式 (L)：全显引出线 → 仅靶点(悬停展开) → 隐藏"
        >
          {labelMode === 'full' ? (
            <Eye size={13} />
          ) : labelMode === 'pins' ? (
            <Crosshair size={13} />
          ) : (
            <EyeOff size={13} />
          )}
          <span>
            {labelMode === 'full'
              ? '标签 · 全显'
              : labelMode === 'pins'
                ? '标签 · 靶点'
                : '标签 · 隐藏'}
          </span>
        </button>

        <button
          type="button"
          className={`hud-pill ${xrayMode ? 'active' : ''}`}
          onClick={() => setXrayMode(!xrayMode)}
          title="全局 X-Ray 透视模式"
        >
          <Scan size={13} />
        </button>

        {level === 'L2' && (
          <button
            type="button"
            className={`hud-pill ${highDensityVMs ? 'active' : ''}`}
            onClick={() => setHighDensityVMs(!highDensityVMs)}
            title="切换 24 / 160 高密度 FCVM 阵列"
          >
            <Grid2x2 size={13} />
            <span>{highDensityVMs ? '160' : '24'}</span>
          </button>
        )}

        <button
          type="button"
          className="hud-pill"
          onClick={toggleTheme}
          title="切换深色蓝图 / 浅色白模 (T)"
        >
          {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
        </button>

        <button
          type="button"
          className="hud-pill"
          onClick={toggleZenMode}
          title="纯净全屏观展模式：隐藏所有 UI 面板 (H)"
        >
          <Maximize2 size={13} />
        </button>
      </div>
    </header>
  );
};

/**
 * Unobtrusive bottom controls:
 * - Bottom-left: crisp 1-line mouse/keyboard cheat hint (hidden when scenario bar active)
 * - Bottom-right: compact CAD-style view gizmo (Top / Front / Side / Focus F / Reset R)
 */
export const ViewportControls: React.FC = () => {
  const zenMode = useAppStore((s) => s.zenMode);
  const level = useAppStore((s) => s.level);
  const navMode = useAppStore((s) => s.navMode);
  const selectedEntityId = useAppStore((s) => s.selectedEntityId);
  const activeScenarioId = useAppStore((s) => s.activeScenarioId);

  const flyTo = useAppStore((s) => s.flyTo);
  const resetCamera = useAppStore((s) => s.resetCamera);

  if (zenMode) return null;

  const snapView = (view: 'top' | 'front' | 'side') => {
    const cam = getEngineeringViewCamera(view, level);
    flyTo(cam.position, cam.target);
  };

  const focusSelected = () => {
    if (!selectedEntityId) {
      resetCamera();
      return;
    }
    const cam = getEntityFocusCamera(selectedEntityId, level);
    flyTo(cam.position, cam.target);
  };

  return (
    <>
      {/* Bottom-left subtle interaction guide */}
      {!activeScenarioId && (
        <div
          className="hud-glass"
          style={{
            position: 'fixed',
            bottom: 12,
            left: 12,
            zIndex: 30,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '5px 11px',
            borderRadius: 9,
            fontSize: 11,
            color: 'var(--text-secondary)',
          }}
        >
          <span>
            <b style={{ color: 'var(--text-primary)' }}>按住中键滚轮 / 右键 / Space</b> 抓手拖动
          </span>
          <span style={{ opacity: 0.35 }}>·</span>
          <span>
            <b style={{ color: 'var(--text-primary)' }}>左键</b> {navMode === 'orbit' ? '旋转' : '环顾'}
          </span>
          <span style={{ opacity: 0.35 }}>·</span>
          <span>
            <b style={{ color: 'var(--text-primary)' }}>滚轮</b> 指向缩放
          </span>
          <span style={{ opacity: 0.35 }}>·</span>
          <span>
            <b style={{ color: 'var(--text-primary)' }}>WASD/QE</b> 飞行
          </span>
          <span style={{ opacity: 0.35 }}>·</span>
          <span>
            <b style={{ color: 'var(--text-primary)' }}>L</b> 标签模式
          </span>
          <span style={{ opacity: 0.35 }}>·</span>
          <span>
            <b style={{ color: 'var(--text-primary)' }}>H</b> 纯净全屏
          </span>
        </div>
      )}

      {/* Bottom-right compact CAD View Gizmo */}
      <div
        className="hud-glass"
        style={{
          position: 'fixed',
          bottom: 12,
          right: 12,
          zIndex: 34,
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          padding: 3,
          borderRadius: 10,
        }}
      >
        <button
          type="button"
          className="hud-pill"
          style={{ padding: '4px 7px', fontSize: 11 }}
          onClick={() => snapView('top')}
          title="正交俯视图 (Top)"
        >
          顶视
        </button>
        <button
          type="button"
          className="hud-pill"
          style={{ padding: '4px 7px', fontSize: 11 }}
          onClick={() => snapView('front')}
          title="正视图 (Front)"
        >
          正视
        </button>
        <button
          type="button"
          className="hud-pill"
          style={{ padding: '4px 7px', fontSize: 11 }}
          onClick={() => snapView('side')}
          title="侧剖视图 (Side)"
        >
          侧视
        </button>
        <div style={{ width: 1, height: 14, background: 'var(--border-subtle)', margin: '0 2px' }} />
        <button
          type="button"
          className={`hud-pill ${selectedEntityId ? 'active' : ''}`}
          style={{ padding: '4px 7px', fontSize: 11 }}
          onClick={focusSelected}
          title="以当前选中模块为中心定焦环视 (F)"
        >
          <Crosshair size={12} />
          <span>定焦</span>
        </button>
        <button
          type="button"
          className="hud-pill"
          style={{ padding: '4px 7px', fontSize: 11 }}
          onClick={resetCamera}
          title="复位当前层级默认视角 (R)"
        >
          <RotateCcw size={12} />
        </button>
      </div>
    </>
  );
};
