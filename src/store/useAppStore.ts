import { create } from 'zustand';
import type { ScenarioId, ThemeMode, ZoomLevel } from '../schema/types';

export interface CameraGoal {
  position: [number, number, number];
  target: [number, number, number];
  nonce: number;
}

export type LeftPanelMode = 'none' | 'scenarios' | 'atlas';
export type NavMode = 'orbit' | 'fly';
export type LabelMode = 'full' | 'pins' | 'off';

export interface AppState {
  level: ZoomLevel;
  theme: ThemeMode;
  selectedEntityId: string | null;
  hoveredEntityId: string | null;

  // Full-bleed HUD controls (default: both sidebars closed for 98% canvas visibility)
  leftPanel: LeftPanelMode;
  memoryLabOpen: boolean;
  zenMode: boolean;

  // Navigation controls
  navMode: NavMode;
  handToolActive: boolean;

  // Visual toggles
  labelMode: LabelMode;
  showLabels: boolean;
  xrayMode: boolean;
  highDensityVMs: boolean;

  // Interactive L1 Soft Memory Reclaim Lab
  memoryWatermarkPct: number; // 45..94
  reclaimerEnabled: boolean;

  // Manual Scenario stepping (strictly manual, zero auto-play)
  activeScenarioId: ScenarioId | null;
  scenarioStepIndex: number;

  // Camera transition trigger
  cameraGoal: CameraGoal | null;

  // Actions
  setLevel: (level: ZoomLevel) => void;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  selectEntity: (id: string | null) => void;
  hoverEntity: (id: string | null) => void;
  setLeftPanel: (panel: LeftPanelMode) => void;
  toggleLeftPanel: (panel: 'scenarios' | 'atlas') => void;
  setMemoryLabOpen: (v: boolean) => void;
  toggleZenMode: () => void;
  setNavMode: (mode: NavMode) => void;
  toggleNavMode: () => void;
  setHandToolActive: (v: boolean) => void;
  setLabelMode: (mode: LabelMode) => void;
  cycleLabelMode: () => void;
  setShowLabels: (v: boolean) => void;
  setXrayMode: (v: boolean) => void;
  setHighDensityVMs: (v: boolean) => void;
  setMemoryWatermarkPct: (pct: number) => void;
  setReclaimerEnabled: (v: boolean) => void;
  startScenario: (id: ScenarioId) => void;
  stopScenario: () => void;
  setScenarioStep: (idx: number) => void;
  flyTo: (position: [number, number, number], target: [number, number, number]) => void;
  resetCamera: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  level: 'L0',
  theme: 'dark',
  selectedEntityId: null,
  hoveredEntityId: null,

  leftPanel: 'none',
  memoryLabOpen: false,
  zenMode: false,

  navMode: 'orbit',
  handToolActive: false,

  labelMode: 'full',
  showLabels: true,
  xrayMode: false,
  highDensityVMs: false,

  memoryWatermarkPct: 58,
  reclaimerEnabled: true,

  activeScenarioId: null,
  scenarioStepIndex: 0,

  cameraGoal: null,

  setLevel: (level) =>
    set({
      level,
      cameraGoal: null,
    }),
  toggleTheme: () =>
    set((s) => ({
      theme: s.theme === 'dark' ? 'light' : 'dark',
    })),
  setTheme: (theme) => set({ theme }),
  selectEntity: (id) =>
    set((s) => ({
      selectedEntityId: id,
      leftPanel: id ? 'none' : s.leftPanel,
    })),
  hoverEntity: (id) => set({ hoveredEntityId: id }),
  setLeftPanel: (leftPanel) =>
    set((s) => ({
      leftPanel,
      selectedEntityId: leftPanel !== 'none' ? null : s.selectedEntityId,
    })),
  toggleLeftPanel: (panel) =>
    set((s) => {
      const next: LeftPanelMode = s.leftPanel === panel ? 'none' : panel;
      return {
        leftPanel: next,
        selectedEntityId: next !== 'none' ? null : s.selectedEntityId,
      };
    }),
  setMemoryLabOpen: (memoryLabOpen) => set({ memoryLabOpen }),
  toggleZenMode: () =>
    set((s) => ({
      zenMode: !s.zenMode,
      leftPanel: !s.zenMode ? 'none' : s.leftPanel,
      selectedEntityId: !s.zenMode ? null : s.selectedEntityId,
    })),
  setNavMode: (navMode) => set({ navMode }),
  toggleNavMode: () =>
    set((s) => ({
      navMode: s.navMode === 'orbit' ? 'fly' : 'orbit',
    })),
  setHandToolActive: (handToolActive) => set({ handToolActive }),
  setLabelMode: (labelMode) => set({ labelMode, showLabels: labelMode !== 'off' }),
  cycleLabelMode: () =>
    set((s) => {
      const next: LabelMode =
        s.labelMode === 'full' ? 'pins' : s.labelMode === 'pins' ? 'off' : 'full';
      return { labelMode: next, showLabels: next !== 'off' };
    }),
  setShowLabels: (showLabels) =>
    set({ showLabels, labelMode: showLabels ? 'full' : 'off' }),
  setXrayMode: (xrayMode) => set({ xrayMode }),
  setHighDensityVMs: (highDensityVMs) => set({ highDensityVMs }),
  setMemoryWatermarkPct: (memoryWatermarkPct) =>
    set({ memoryWatermarkPct: Math.max(40, Math.min(95, memoryWatermarkPct)) }),
  setReclaimerEnabled: (reclaimerEnabled) => set({ reclaimerEnabled }),
  startScenario: (id) =>
    set({
      activeScenarioId: id,
      scenarioStepIndex: 0,
      leftPanel: 'none',
    }),
  stopScenario: () =>
    set({
      activeScenarioId: null,
      scenarioStepIndex: 0,
    }),
  setScenarioStep: (scenarioStepIndex) => set({ scenarioStepIndex }),
  flyTo: (position, target) =>
    set((s) => ({
      cameraGoal: {
        position,
        target,
        nonce: (s.cameraGoal?.nonce ?? 0) + 1,
      },
    })),
  resetCamera: () =>
    set((s) => ({
      cameraGoal: {
        position: [0, 0, 0],
        target: [0, 0, 0],
        nonce: -((Math.abs(s.cameraGoal?.nonce ?? 0) || 0) + 1),
      },
    })),
}));
