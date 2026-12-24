import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Check,
  ChevronDown,
  Compass,
  Cpu,
  Crosshair,
  Eye,
  EyeOff,
  FolderTree,
  Globe,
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
import { getEngineeringViewCamera, getEntityFocusCamera, isWorkbenchLevel } from '../schema/spatial';
import {
  getEffectiveL3DeckScopes,
  getEffectiveWorldScopes,
  useAppStore,
  type L3DeckScope,
  type LabelMode,
  type WorldLabelScope,
} from '../store/useAppStore';
import { ALL_ENTITIES } from '../data/registry';
import { SCENARIOS } from '../data/scenarios';

type NavPillarId = 'overview' | 'osb' | 'fsb';

interface SubViewItem {
  id: ZoomLevel;
  keyHint: string;
  label: string;
  tip: string;
}

interface NavPillarConfig {
  id: NavPillarId;
  label: string;
  defaultLevel: ZoomLevel;
  accentLight: string;
  accentDark: string;
  bgLight: string;
  bgDark: string;
  borderLight: string;
  borderDark: string;
  tip: string;
  items: SubViewItem[];
}

const NAV_PILLARS: NavPillarConfig[] = [
  {
    id: 'overview',
    label: '集群全景',
    defaultLevel: 'L0',
    accentLight: '#0284c7',
    accentDark: '#38bdf8',
    bgLight: 'rgba(2, 132, 199, 0.12)',
    bgDark: 'rgba(56, 189, 248, 0.16)',
    borderLight: 'rgba(2, 132, 199, 0.36)',
    borderDark: 'rgba(56, 189, 248, 0.42)',
    tip: '共享大世界：集群三路分发全景与 Worker 宿主机剖面（快捷键 1 / 2）',
    items: [
      {
        id: 'L0',
        keyHint: '1',
        label: '集群与三路分发',
        tip: '共享大世界：控制面与 Docker / 纯 K8s / FSB 三路运行时全景（快捷键 1）',
      },
      {
        id: 'L1',
        keyHint: '2',
        label: '宿主机剖面',
        tip: '共享大世界：Worker Node A 裸金属内核、5 DaemonSets 与容器/Fastlet 分叉点（快捷键 2）',
      },
    ],
  },
  {
    id: 'osb',
    label: 'OpenSandbox',
    defaultLevel: 'L1-OSB',
    accentLight: '#0e7490',
    accentDark: '#22d3ee',
    bgLight: 'rgba(14, 116, 144, 0.12)',
    bgDark: 'rgba(34, 211, 238, 0.16)',
    borderLight: 'rgba(14, 116, 144, 0.36)',
    borderDark: 'rgba(34, 211, 238, 0.42)',
    tip: 'OpenSandbox 平台与引擎三层纵深剖析（快捷键 3 / 4 / 5）',
    items: [
      {
        id: 'L1-OSB',
        keyHint: '3',
        label: '平台与网关',
        tip: 'OSB 纵深 1：生态入口、客户端池、Server 总控、多租户/金库、Redis/PG 总线、Ingress 唤醒与 NodeAgent（快捷键 3）',
      },
      {
        id: 'L2-OSB',
        keyHint: '4',
        label: 'K8s 容器池',
        tip: 'OSB 纵深 2：纯 K8s Pool 预热池、透视 Container Pod、task-executor 与节点快照工具链（快捷键 4）',
      },
      {
        id: 'L3-OSB',
        keyHint: '5',
        label: 'execd × egress 显微',
        tip: 'OSB 纵深 3：execd 四舱室/加固底座 × Per-Pod Egress 五段安全管线双塔显微（快捷键 5）',
      },
    ],
  },
  {
    id: 'fsb',
    label: 'Fast Sandbox',
    defaultLevel: 'L2',
    accentLight: '#4f46e5',
    accentDark: '#818cf8',
    bgLight: 'rgba(79, 70, 229, 0.12)',
    bgDark: 'rgba(129, 140, 248, 0.18)',
    borderLight: 'rgba(79, 70, 229, 0.36)',
    borderDark: 'rgba(129, 140, 248, 0.42)',
    tip: 'Fast Sandbox 高密度微虚机两层纵深剖析（快捷键 6 / 7）',
    items: [
      {
        id: 'L2',
        keyHint: '6',
        label: 'Fastlet 舱室',
        tip: 'FSB 纵深 1：平滑飞入 Node A 内 Fastlet Pod #1 内部舱室与 24/160 FCVM 阵列（快捷键 6）',
      },
      {
        id: 'L3',
        keyHint: '7',
        label: 'FCVM & OverlayBD 显微',
        tip: 'FSB 纵深 2：单台 Firecracker MicroVM & OverlayBD / Native S3 四层爆炸台（快捷键 7）',
      },
    ],
  },
];

function getActivePillar(level: ZoomLevel, cameraLodZone: WorldLabelScope): NavPillarId {
  if (level === 'L1-OSB' || level === 'L2-OSB' || level === 'L3-OSB') return 'osb';
  if (level === 'L3') return 'fsb';
  if (cameraLodZone === 'L2') return 'fsb';
  return 'overview';
}

const WORLD_SCOPE_ITEMS: Array<{ id: WorldLabelScope; title: string; sub: string; color: string }> = [
  { id: 'L0', title: 'L0 控制面与三路后端', sub: 'OSB · Docker 单机 · K8s · FastPath · S3', color: '#38bdf8' },
  { id: 'L1', title: 'L1 宿主机与守护进程', sub: 'KVM · XFS · ublk · 5 DaemonSets · 容器 Pod', color: '#818cf8' },
  { id: 'L2', title: 'L2 Fastlet 内部', sub: 'Core · 水位液柱 · 防火墙金库 · 刀片阵列', color: '#34d399' },
];

const L3_DECK_ITEMS: Array<{ id: L3DeckScope; title: string; sub: string; color: string }> = [
  { id: 'deck4', title: 'Deck 04 · 用户态与内存', sub: 'sandbox-init · execd · DIMM RAM', color: '#38bdf8' },
  { id: 'deck3', title: 'Deck 03 · 内核与 VirtIO', sub: 'Guest Kernel · 4 VirtIO PCIe 卡', color: '#34d399' },
  { id: 'deck2', title: 'Deck 02 · VMM 与安全笼', sub: 'Firecracker · Jailer · VirtIO Balloon', color: '#c084fc' },
  { id: 'deck1', title: 'Deck 01 · 存储与网络底座', sub: 'OverlayBD · DART · XFS · vmtap0', color: '#f59e0b' },
];

const L1_OSB_DECK_ITEMS: Array<{ id: L3DeckScope; title: string; sub: string; color: string }> = [
  { id: 'deck4', title: '西区 · 生态入口与客户端池', sub: 'Console / E2B / MCP · Redis Client Pool', color: '#38bdf8' },
  { id: 'deck3', title: '中区 · 平台总控、租户与总线', sub: 'OSB Server · Tenant/Vault · Redis & PG', color: '#34d399' },
  { id: 'deck2', title: '东后 · Ingress 唤醒网关', sub: 'f1. 验签 · /internal/init 403 · Wake Flight', color: '#818cf8' },
  { id: 'deck1', title: '东前 · NodeAgent 采集线', sub: 'CRI / eBPF / vmconsole · Pipeline · OSS', color: '#f59e0b' },
];

const L2_OSB_DECK_ITEMS: Array<{ id: L3DeckScope; title: string; sub: string; color: string }> = [
  { id: 'deck4', title: '左区 · Pool 预热池与 Operator', sub: 'K8sOperatorTower · PackedSchedule · poolRef:"*"', color: '#38bdf8' },
  { id: 'deck3', title: '中区 · Container Pod 剖面', sub: 'execd-installer · execd · task-executor · Sidecar', color: '#34d399' },
  { id: 'deck2', title: '右区 · 节点快照与 OCI 仓库', sub: 'image-committer · qemu-v1 · vmstate-loader · Silos', color: '#f59e0b' },
  { id: 'deck1', title: '舞台底座与龙门支架', sub: '纯 K8s 容器单一尺度工作台', color: '#818cf8' },
];

const L3_OSB_DECK_ITEMS: Array<{ id: L3DeckScope; title: string; sub: string; color: string }> = [
  { id: 'deck4', title: 'Deck 04 · API 与策略控制面', sub: 'execd :44772 / cabundle · egress :18080 / 丢包遥测', color: '#38bdf8' },
  { id: 'deck3', title: 'Deck 03 · 执行引擎与金库', sub: 'Jupyter/PTY/bwrap · MITM :18081 / SO_PEERCRED Vault', color: '#34d399' },
  { id: 'deck2', title: 'Deck 02 · VFS 与 Sidecar 防线', sub: 'MergedView/inotify · 扫描检测隔离 & Forward :18082', color: '#f43f5e' },
  { id: 'deck1', title: 'Deck 01 · 加固底座与防火墙', sub: 'Launcher/Cgroup QoS/eBPF · DNS :15353 & nftables', color: '#f59e0b' },
];

export const TopBar: React.FC = () => {
  const [labelMenuOpen, setLabelMenuOpen] = useState(false);
  const labelMenuRef = useRef<HTMLDivElement>(null);
  const lastSubLevelRef = useRef<Record<NavPillarId, ZoomLevel>>({
    overview: 'L0',
    osb: 'L1-OSB',
    fsb: 'L2',
  });

  const level = useAppStore((s) => s.level);
  const cameraLodZone = useAppStore((s) => s.cameraLodZone);
  const theme = useAppStore((s) => s.theme);
  const zenMode = useAppStore((s) => s.zenMode);
  const leftPanel = useAppStore((s) => s.leftPanel);
  const memoryLabOpen = useAppStore((s) => s.memoryLabOpen);
  const navMode = useAppStore((s) => s.navMode);
  const handToolActive = useAppStore((s) => s.handToolActive);
  const labelMode = useAppStore((s) => s.labelMode);
  const labelScopeMode = useAppStore((s) => s.labelScopeMode);
  const worldLabelScopes = useAppStore((s) => s.worldLabelScopes);
  const l3DeckScopes = useAppStore((s) => s.l3DeckScopes);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const highDensityVMs = useAppStore((s) => s.highDensityVMs);
  const activeScenarioId = useAppStore((s) => s.activeScenarioId);

  const setLevel = useAppStore((s) => s.setLevel);
  const resetCamera = useAppStore((s) => s.resetCamera);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const toggleZenMode = useAppStore((s) => s.toggleZenMode);
  const toggleLeftPanel = useAppStore((s) => s.toggleLeftPanel);
  const setMemoryLabOpen = useAppStore((s) => s.setMemoryLabOpen);
  const toggleNavMode = useAppStore((s) => s.toggleNavMode);
  const setHandToolActive = useAppStore((s) => s.setHandToolActive);
  const setLabelMode = useAppStore((s) => s.setLabelMode);
  const setLabelScopeMode = useAppStore((s) => s.setLabelScopeMode);
  const setAllLabelScopes = useAppStore((s) => s.setAllLabelScopes);
  const toggleWorldLabelScope = useAppStore((s) => s.toggleWorldLabelScope);
  const toggleL3DeckScope = useAppStore((s) => s.toggleL3DeckScope);
  const setXrayMode = useAppStore((s) => s.setXrayMode);
  const setHighDensityVMs = useAppStore((s) => s.setHighDensityVMs);

  // Close label scope popover on outside click or Escape
  useEffect(() => {
    if (!labelMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (labelMenuRef.current && !labelMenuRef.current.contains(e.target as Node)) {
        setLabelMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLabelMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [labelMenuOpen]);

  const effectiveWorld = getEffectiveWorldScopes({ labelScopeMode, cameraLodZone, worldLabelScopes });
  const effectiveL3 = getEffectiveL3DeckScopes({ labelScopeMode, l3DeckScopes });

  const inWorkbench = isWorkbenchLevel(level);
  const activePillarId = getActivePillar(level, cameraLodZone);
  const activeSubLevel: ZoomLevel = inWorkbench ? level : cameraLodZone;
  const activePillar = NAV_PILLARS.find((p) => p.id === activePillarId) ?? NAV_PILLARS[0];
  lastSubLevelRef.current[activePillarId] = activeSubLevel;

  const isDark = theme === 'dark';
  const activePillarAccent = isDark ? activePillar.accentDark : activePillar.accentLight;
  const activePillarBg = isDark ? activePillar.bgDark : activePillar.bgLight;
  const activePillarBorder = isDark ? activePillar.borderDark : activePillar.borderLight;

  const workbenchDeckItems =
    level === 'L1-OSB'
      ? L1_OSB_DECK_ITEMS
      : level === 'L2-OSB'
        ? L2_OSB_DECK_ITEMS
        : level === 'L3-OSB'
          ? L3_OSB_DECK_ITEMS
          : L3_DECK_ITEMS;

  const allWorldEnabled = effectiveWorld.L0 && effectiveWorld.L1 && effectiveWorld.L2;
  const allL3Enabled = effectiveL3.deck4 && effectiveL3.deck3 && effectiveL3.deck2 && effectiveL3.deck1;
  const isAllPresetActive =
    labelScopeMode === 'custom' && (inWorkbench ? allL3Enabled : allWorldEnabled);

  const labelButtonSummary = (() => {
    if (labelMode === 'off') return '隐藏';
    if (labelMode === 'pins') return '靶点';
    if (labelScopeMode === 'focus') return '仅焦点';
    if (labelScopeMode === 'auto') {
      return inWorkbench ? '全区' : `自动(${cameraLodZone})`;
    }
    if (inWorkbench) {
      const count = (['deck4', 'deck3', 'deck2', 'deck1'] as L3DeckScope[]).filter((d) => effectiveL3[d]).length;
      if (count === 4) return '全区';
      if (count === 0) return '仅焦点';
      return `${count}/4层`;
    }
    const activeScopes = (['L0', 'L1', 'L2'] as WorldLabelScope[]).filter((sc) => effectiveWorld[sc]);
    if (activeScopes.length === 3) return '全范围';
    if (activeScopes.length === 0) return '仅焦点';
    return activeScopes.join('+');
  })();

  const handleBookmarkClick = (target: ZoomLevel) => {
    if (activeSubLevel === target && level === target) {
      resetCamera();
    } else {
      setLevel(target);
    }
  };

  const handlePillarClick = (pillar: NavPillarConfig) => {
    if (pillar.id === activePillarId) {
      resetCamera();
    } else {
      const target = lastSubLevelRef.current[pillar.id] ?? pillar.defaultLevel;
      setLevel(target);
    }
  };

  const renderPillarIcon = (id: NavPillarId) => {
    if (id === 'overview') return <Globe size={13} />;
    if (id === 'osb') return <Box size={13} />;
    return <Cpu size={13} />;
  };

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
    <>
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
            gap: 3,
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
              padding: '0 6px 0 4px',
              whiteSpace: 'nowrap',
            }}
          >
            <img
              src="./favicon.svg?v=2"
              alt="3D Architecture Atlas"
              width={18}
              height={18}
              style={{ display: 'block', flexShrink: 0, borderRadius: 4 }}
            />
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
            style={{ padding: '5px 8px', whiteSpace: 'nowrap' }}
            onClick={() => toggleLeftPanel('scenarios')}
            title={`展开/收起 ${SCENARIOS.length} 大机理推演剧本`}
          >
            <Sparkles size={13} />
            <span>剧本</span>
          </button>

          <button
            type="button"
            className={`hud-pill ${leftPanel === 'atlas' ? 'active' : ''}`}
            style={{ padding: '5px 8px', whiteSpace: 'nowrap' }}
            onClick={() => toggleLeftPanel('atlas')}
            title="展开/收起全量组件目录"
          >
            <FolderTree size={13} />
            <span>组件 ({ALL_ENTITIES.length})</span>
          </button>

          <button
            type="button"
            className={`hud-pill ${memoryLabOpen ? 'active' : ''}`}
            style={{ padding: '5px 8px', whiteSpace: 'nowrap' }}
            onClick={() => setMemoryLabOpen(!memoryLabOpen)}
            title="展开/收起底部 L1 软内存回收水位滑块"
          >
            <Sliders size={13} />
            <span>水位</span>
          </button>
        </div>

        {/* Center: Clean 3-Pillar Primary Switcher [ 集群全景 | OpenSandbox | Fast Sandbox ] */}
        <nav
          className="hud-glass"
          aria-label="主视角分类导航"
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
          {NAV_PILLARS.map((pillar) => {
            const active = pillar.id === activePillarId;
            const accent = isDark ? pillar.accentDark : pillar.accentLight;
            const bg = isDark ? pillar.bgDark : pillar.bgLight;
            const border = isDark ? pillar.borderDark : pillar.borderLight;
            return (
              <button
                key={pillar.id}
                type="button"
                onClick={() => handlePillarClick(pillar)}
                className="hud-pill"
                style={{
                  padding: '5px 11px',
                  fontSize: 12,
                  fontWeight: active ? 700 : 550,
                  whiteSpace: 'nowrap',
                  background: active ? bg : 'transparent',
                  borderColor: active ? border : 'transparent',
                  color: active ? accent : 'var(--text-secondary)',
                }}
                title={pillar.tip}
              >
                {renderPillarIcon(pillar.id)}
                <span>{pillar.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Navigation Mode, Hand Tool, Granular Label Scope Control & Theme Controls */}
        <div
          className="hud-glass"
          style={{
            pointerEvents: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 3,
            padding: '4px 6px',
            borderRadius: 12,
            flexShrink: 0,
            position: 'relative',
          }}
        >
        <button
          type="button"
          className={`hud-pill ${handToolActive ? 'active' : ''}`}
          style={{ padding: '4px 6px', whiteSpace: 'nowrap' }}
          onClick={() => setHandToolActive(!handToolActive)}
          title="抓手平移工具（也可直接按住鼠标中键滚轮或按住 Space 任意拖动）"
        >
          <Hand size={13} />
          <span>抓手</span>
        </button>

        <button
          type="button"
          className={`hud-pill ${navMode === 'fly' ? 'active' : ''}`}
          style={{ padding: '4px 6px', whiteSpace: 'nowrap' }}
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

        <div style={{ width: 1, height: 15, background: 'var(--border-subtle)', margin: '0 1px' }} />

        {/* Granular Label Mode & Scope Popover Trigger */}
        <div ref={labelMenuRef} style={{ position: 'relative' }}>
          <button
            type="button"
            className={`hud-pill ${labelMode !== 'off' || labelMenuOpen ? 'active' : ''}`}
            style={{ padding: '4px 6px', whiteSpace: 'nowrap' }}
            onClick={() => setLabelMenuOpen((open) => !open)}
            aria-expanded={labelMenuOpen}
            title={`3D 空间标签控制（当前：${labelButtonSummary}，快捷键 L 快速循环全显/靶点/隐藏）`}
          >
            {labelMode === 'full' ? (
              <Eye size={13} />
            ) : labelMode === 'pins' ? (
              <Crosshair size={13} />
            ) : (
              <EyeOff size={13} />
            )}
            <span>{labelButtonSummary}</span>
            <ChevronDown
              size={12}
              style={{
                opacity: 0.72,
                transform: labelMenuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 140ms ease',
              }}
            />
          </button>

          {labelMenuOpen && (
            <div
              className="hud-glass"
              role="dialog"
              aria-label="标签显示与范围控制"
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                right: 0,
                width: 268,
                padding: 11,
                borderRadius: 12,
                zIndex: 60,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              {/* 1. Display Mode */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 10.5,
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                  }}
                >
                  <span>显示形态</span>
                  <span className="mono" style={{ fontSize: 9.5 }}>
                    快捷键 L
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                  {(
                    [
                      { id: 'full', label: '引出线' },
                      { id: 'pins', label: '仅靶点' },
                      { id: 'off', label: '隐藏' },
                    ] as Array<{ id: LabelMode; label: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`hud-pill ${labelMode === m.id ? 'active' : ''}`}
                      onClick={() => setLabelMode(m.id)}
                      style={{
                        justifyContent: 'center',
                        padding: '5px 6px',
                        fontSize: 11,
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Scope Presets */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)' }}>
                  作用范围预设
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                  <button
                    type="button"
                    className={`hud-pill ${labelScopeMode === 'auto' ? 'active' : ''}`}
                    onClick={() => setLabelScopeMode('auto')}
                    style={{
                      justifyContent: 'center',
                      padding: '5px 6px',
                      fontSize: 11,
                      border: '1px solid var(--border-subtle)',
                    }}
                    title={
                      inWorkbench
                        ? '默认显示当前显微台全部 4 个分区/甲板标签'
                        : '根据镜头在 3D 世界中的实时空间距离自动切换 L0 / L1 / L2 标签范围'
                    }
                  >
                    {inWorkbench ? '全区显示' : '随镜头自动'}
                  </button>
                  <button
                    type="button"
                    className={`hud-pill ${isAllPresetActive ? 'active' : ''}`}
                    onClick={() => setAllLabelScopes(true)}
                    style={{
                      justifyContent: 'center',
                      padding: '5px 6px',
                      fontSize: 11,
                      border: '1px solid var(--border-subtle)',
                    }}
                    title="同时展开全部范围的空间标签"
                  >
                    全部展开
                  </button>
                  <button
                    type="button"
                    className={`hud-pill ${labelScopeMode === 'focus' ? 'active' : ''}`}
                    onClick={() => setLabelScopeMode('focus')}
                    style={{
                      justifyContent: 'center',
                      padding: '5px 6px',
                      fontSize: 11,
                      border: '1px solid var(--border-subtle)',
                    }}
                    title="仅显示悬停、选中或剧本高亮的组件标签"
                  >
                    仅焦点
                  </button>
                </div>
              </div>

              {/* 3. Granular Scope Multi-Select Toggles */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)' }}>
                  {inWorkbench ? '按工作台分区/甲板自由开关' : '按架构层级自由开关'}
                </div>

                {inWorkbench
                  ? workbenchDeckItems.map((item) => {
                      const checked = effectiveL3[item.id];
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleL3DeckScope(item.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '6px 8px',
                            borderRadius: 8,
                            textAlign: 'left',
                            background: checked ? 'var(--bg-elevated)' : 'transparent',
                            border: `1px solid ${checked ? 'var(--border-strong)' : 'var(--border-subtle)'}`,
                          }}
                        >
                          <span
                            style={{
                              width: 15,
                              height: 15,
                              borderRadius: 4,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                              background: checked ? item.color : 'transparent',
                              border: `1.5px solid ${checked ? item.color : 'var(--text-muted)'}`,
                              color: '#060a13',
                            }}
                          >
                            {checked && <Check size={10.5} strokeWidth={3} />}
                          </span>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: 11.5, fontWeight: 650, color: 'var(--text-primary)' }}>
                              {item.title}
                            </div>
                            <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{item.sub}</div>
                          </div>
                        </button>
                      );
                    })
                  : WORLD_SCOPE_ITEMS.map((item) => {
                      const checked = effectiveWorld[item.id];
                      const isLiveZone = labelScopeMode === 'auto' && cameraLodZone === item.id;
                      const isPreviewZone =
                        labelScopeMode === 'auto' && cameraLodZone === 'L1' && item.id === 'L2';
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleWorldLabelScope(item.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '6px 8px',
                            borderRadius: 8,
                            textAlign: 'left',
                            background: checked ? 'var(--bg-elevated)' : 'transparent',
                            border: `1px solid ${checked ? 'var(--border-strong)' : 'var(--border-subtle)'}`,
                          }}
                        >
                          <span
                            style={{
                              width: 15,
                              height: 15,
                              borderRadius: 4,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                              background: checked ? item.color : 'transparent',
                              border: `1.5px solid ${checked ? item.color : 'var(--text-muted)'}`,
                              color: '#060a13',
                            }}
                          >
                            {checked && <Check size={10.5} strokeWidth={3} />}
                          </span>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 4,
                              }}
                            >
                              <span style={{ fontSize: 11.5, fontWeight: 650, color: 'var(--text-primary)' }}>
                                {item.title}
                              </span>
                              {isLiveZone && (
                                <span
                                  className="mono"
                                  style={{
                                    fontSize: 9,
                                    padding: '1px 5px',
                                    borderRadius: 4,
                                    background: 'var(--accent-soft)',
                                    color: 'var(--accent)',
                                  }}
                                >
                                  当前镜头
                                </span>
                              )}
                              {isPreviewZone && (
                                <span
                                  className="mono"
                                  style={{
                                    fontSize: 9,
                                    padding: '1px 5px',
                                    borderRadius: 4,
                                    background: 'var(--bg-hover)',
                                    color: 'var(--text-secondary)',
                                  }}
                                >
                                  舱内靶点
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{item.sub}</div>
                          </div>
                        </button>
                      );
                    })}
              </div>

              <div
                style={{
                  fontSize: 10,
                  lineHeight: 1.45,
                  color: 'var(--text-muted)',
                  borderTop: '1px solid var(--border-subtle)',
                  paddingTop: 7,
                }}
              >
                悬停、选中或剧本高亮的组件始终保底显示标签与引出线；切换机位不会重置自定义勾选。
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          className={`hud-pill ${xrayMode ? 'active' : ''}`}
          style={{ padding: '4px 6px' }}
          onClick={() => setXrayMode(!xrayMode)}
          title="全局 X-Ray 透视模式"
        >
          <Scan size={13} />
        </button>

        {!inWorkbench && (cameraLodZone === 'L1' || cameraLodZone === 'L2' || level === 'L2') && (
          <button
            type="button"
            className={`hud-pill ${highDensityVMs ? 'active' : ''}`}
            style={{ padding: '4px 6px', whiteSpace: 'nowrap' }}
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
          style={{ padding: '4px 6px' }}
          onClick={toggleTheme}
          title="切换深色蓝图 / 浅色白模 (T)"
        >
          {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
        </button>

        <button
          type="button"
          className="hud-pill"
          style={{ padding: '4px 6px' }}
          onClick={toggleZenMode}
          title="纯净全屏观展模式：隐藏所有 UI 面板 (H)"
        >
          <Maximize2 size={13} />
        </button>
      </div>
    </header>

      {/* Contextual Floating Sub-Bar directly below Primary Nav (compact 27px capsule) */}
      <div
        style={{
          position: 'fixed',
          top: 56,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 39,
          pointerEvents: 'none',
        }}
      >
        <nav
          className="hud-glass"
          aria-label={`${activePillar.label} 子视角切换`}
          style={{
            pointerEvents: 'auto',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 2,
            padding: '2.5px 4px',
            borderRadius: 999,
            borderColor: activePillarBorder,
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: activePillarAccent,
              marginLeft: 6,
              marginRight: 4,
              flexShrink: 0,
              boxShadow: `0 0 8px ${activePillarAccent}`,
            }}
            aria-hidden="true"
          />
          {activePillar.items.map((item) => {
            const active = activeSubLevel === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleBookmarkClick(item.id)}
                className="hud-pill"
                style={{
                  padding: '3px 9px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: active ? 680 : 500,
                  gap: 5,
                  background: active ? activePillarBg : 'transparent',
                  borderColor: active ? activePillarBorder : 'transparent',
                  color: active ? activePillarAccent : 'var(--text-secondary)',
                }}
                title={item.tip}
              >
                <span
                  className="mono"
                  style={{
                    fontSize: 9.5,
                    fontWeight: 700,
                    opacity: active ? 0.95 : 0.55,
                  }}
                >
                  {item.keyHint}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </>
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
  const cameraLodZone = useAppStore((s) => s.cameraLodZone);
  const navMode = useAppStore((s) => s.navMode);
  const selectedEntityId = useAppStore((s) => s.selectedEntityId);
  const activeScenarioId = useAppStore((s) => s.activeScenarioId);

  const flyTo = useAppStore((s) => s.flyTo);
  const resetCamera = useAppStore((s) => s.resetCamera);

  if (zenMode) return null;

  const activeZone: ZoomLevel = isWorkbenchLevel(level) ? level : cameraLodZone;

  const snapView = (view: 'top' | 'front' | 'side') => {
    const cam = getEngineeringViewCamera(view, activeZone);
    flyTo(cam.position, cam.target);
  };

  const focusSelected = () => {
    if (!selectedEntityId) {
      resetCamera();
      return;
    }
    const cam = getEntityFocusCamera(selectedEntityId, activeZone);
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
