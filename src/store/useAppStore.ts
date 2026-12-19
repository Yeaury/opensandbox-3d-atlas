import { create } from 'zustand';
import type { ScenarioId, ThemeMode, ZoomLevel } from '../schema/types';
import { CAMERA_PRESETS, getEntityFocusCamera, hasAnchorInLevel } from '../schema/spatial';
import { getEntityById } from '../data/registry';
import { getScenarioById } from '../data/scenarios';

export interface SelectEntityOptions {
  /** Automatically fly camera & jump to the entity's corresponding view (default: true) */
  autoFly?: boolean;
  /** When clicking 3D geometry already inside L3, keep focus within L3 instead of jumping back to L1/L2 */
  preferCurrentLevel?: boolean;
}

export interface CameraGoal {
  position: [number, number, number];
  target: [number, number, number];
  nonce: number;
}

export type LeftPanelMode = 'none' | 'scenarios' | 'atlas';
export type NavMode = 'orbit' | 'fly';
export type LabelMode = 'full' | 'pins' | 'off';
export type LabelScopeMode = 'auto' | 'custom' | 'focus';
export type WorldLabelScope = 'L0' | 'L1' | 'L2';
export type L3DeckScope = 'deck4' | 'deck3' | 'deck2' | 'deck1';
export type TagScope = WorldLabelScope | L3DeckScope;

export function getEffectiveWorldScopes(state: {
  labelScopeMode: LabelScopeMode;
  cameraLodZone: WorldLabelScope;
  worldLabelScopes: Record<WorldLabelScope, boolean>;
}): Record<WorldLabelScope, boolean> {
  if (state.labelScopeMode === 'focus') {
    return { L0: false, L1: false, L2: false };
  }
  if (state.labelScopeMode === 'custom') {
    return state.worldLabelScopes;
  }
  return {
    L0: state.cameraLodZone === 'L0',
    L1: state.cameraLodZone === 'L1',
    L2: state.cameraLodZone === 'L2',
  };
}

export function getEffectiveL3DeckScopes(state: {
  labelScopeMode: LabelScopeMode;
  l3DeckScopes: Record<L3DeckScope, boolean>;
}): Record<L3DeckScope, boolean> {
  if (state.labelScopeMode === 'focus') {
    return { deck4: false, deck3: false, deck2: false, deck1: false };
  }
  if (state.labelScopeMode === 'custom') {
    return state.l3DeckScopes;
  }
  return { deck4: true, deck3: true, deck2: true, deck1: true };
}

export interface AppState {
  level: ZoomLevel;
  /** Continuous real-time 3D spatial distance zone inside the unified L0-L2 world */
  cameraLodZone: WorldLabelScope;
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

  // Visual & spatial label scope controls
  labelMode: LabelMode;
  labelScopeMode: LabelScopeMode;
  worldLabelScopes: Record<WorldLabelScope, boolean>;
  l3DeckScopes: Record<L3DeckScope, boolean>;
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
  setCameraLodZone: (zone: WorldLabelScope) => void;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  selectEntity: (id: string | null, options?: SelectEntityOptions) => void;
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
  setLabelScopeMode: (mode: LabelScopeMode) => void;
  setAllLabelScopes: (enabled: boolean) => void;
  toggleWorldLabelScope: (scope: WorldLabelScope) => void;
  toggleL3DeckScope: (deck: L3DeckScope) => void;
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
  cameraLodZone: 'L0',
  theme: 'dark',
  selectedEntityId: null,
  hoveredEntityId: null,

  leftPanel: 'none',
  memoryLabOpen: false,
  zenMode: false,

  navMode: 'orbit',
  handToolActive: false,

  labelMode: 'full',
  labelScopeMode: 'auto',
  worldLabelScopes: { L0: true, L1: false, L2: false },
  l3DeckScopes: { deck4: true, deck3: true, deck2: true, deck1: true },
  showLabels: true,
  xrayMode: false,
  highDensityVMs: false,

  memoryWatermarkPct: 58,
  reclaimerEnabled: true,

  activeScenarioId: null,
  scenarioStepIndex: 0,

  cameraGoal: null,

  setLevel: (level) =>
    set((s) => ({
      level,
      // When entering L0/L1/L2 from L3 workbench, seed LOD zone to target bookmark immediately;
      // inside unified L0-L2 world, CameraRig smoothly transitions cameraLodZone by real distance.
      cameraLodZone:
        s.level === 'L3' && level !== 'L3' ? level : s.cameraLodZone,
      cameraGoal:
        s.level === level
          ? {
              position: [0, 0, 0],
              target: [0, 0, 0],
              nonce: -((Math.abs(s.cameraGoal?.nonce ?? 0) || 0) + 1),
            }
          : null,
    })),
  setCameraLodZone: (cameraLodZone) =>
    set((s) => (s.cameraLodZone === cameraLodZone ? s : { cameraLodZone })),
  toggleTheme: () =>
    set((s) => ({
      theme: s.theme === 'dark' ? 'light' : 'dark',
    })),
  setTheme: (theme) => set({ theme }),
  selectEntity: (id, options) =>
    set((s) => {
      if (!id) {
        return { selectedEntityId: null };
      }

      const autoFly = options?.autoFly ?? true;
      if (!autoFly) {
        return {
          selectedEntityId: id,
          leftPanel: 'none',
        };
      }

      const entity = getEntityById(id);
      let targetLevel: ZoomLevel = s.level;

      if (id === 'fcvm-rack') {
        targetLevel = 'L2';
      } else if (options?.preferCurrentLevel && s.level === 'L3' && hasAnchorInLevel(id, 'L3')) {
        targetLevel = 'L3';
      } else if (entity) {
        targetLevel = entity.layer;
      }

      const cam = getEntityFocusCamera(id, targetLevel);
      const nextNonce = Math.abs(s.cameraGoal?.nonce ?? 0) + 1;

      return {
        selectedEntityId: id,
        leftPanel: 'none',
        level: targetLevel,
        cameraLodZone:
          s.level === 'L3' && targetLevel !== 'L3' ? targetLevel : s.cameraLodZone,
        cameraGoal: {
          position: cam.position,
          target: cam.target,
          nonce: nextNonce,
        },
      };
    }),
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
  setLabelScopeMode: (labelScopeMode) =>
    set((s) => ({
      labelScopeMode,
      labelMode: s.labelMode === 'off' ? 'full' : s.labelMode,
      showLabels: true,
    })),
  setAllLabelScopes: (enabled) =>
    set((s) => {
      if (s.level === 'L3') {
        return {
          labelScopeMode: 'custom',
          l3DeckScopes: { deck4: enabled, deck3: enabled, deck2: enabled, deck1: enabled },
          labelMode: enabled && s.labelMode === 'off' ? 'full' : s.labelMode,
          showLabels: enabled ? true : s.showLabels,
        };
      }
      return {
        labelScopeMode: 'custom',
        worldLabelScopes: { L0: enabled, L1: enabled, L2: enabled },
        labelMode: enabled && s.labelMode === 'off' ? 'full' : s.labelMode,
        showLabels: enabled ? true : s.showLabels,
      };
    }),
  toggleWorldLabelScope: (scope) =>
    set((s) => {
      const base = s.labelScopeMode === 'custom' ? { ...s.worldLabelScopes } : { ...getEffectiveWorldScopes(s) };
      base[scope] = !base[scope];
      return {
        labelScopeMode: 'custom',
        worldLabelScopes: base,
        labelMode: base[scope] && s.labelMode === 'off' ? 'full' : s.labelMode,
        showLabels: base[scope] ? true : s.showLabels,
      };
    }),
  toggleL3DeckScope: (deck) =>
    set((s) => {
      const base = s.labelScopeMode === 'custom' ? { ...s.l3DeckScopes } : { ...getEffectiveL3DeckScopes(s) };
      base[deck] = !base[deck];
      return {
        labelScopeMode: 'custom',
        l3DeckScopes: base,
        labelMode: base[deck] && s.labelMode === 'off' ? 'full' : s.labelMode,
        showLabels: base[deck] ? true : s.showLabels,
      };
    }),
  setShowLabels: (showLabels) =>
    set({ showLabels, labelMode: showLabels ? 'full' : 'off' }),
  setXrayMode: (xrayMode) => set({ xrayMode }),
  setHighDensityVMs: (highDensityVMs) => set({ highDensityVMs }),
  setMemoryWatermarkPct: (memoryWatermarkPct) =>
    set({ memoryWatermarkPct: Math.max(40, Math.min(95, memoryWatermarkPct)) }),
  setReclaimerEnabled: (reclaimerEnabled) => set({ reclaimerEnabled }),
  startScenario: (id) =>
    set((s) => {
      const scenario = getScenarioById(id);
      const step = scenario?.steps[0];
      if (!step) {
        return {
          activeScenarioId: id,
          scenarioStepIndex: 0,
          leftPanel: 'none',
        };
      }
      const targetLevel = step.layer;
      const cam = step.cameraPreset ?? CAMERA_PRESETS[targetLevel];
      const nextNonce = Math.abs(s.cameraGoal?.nonce ?? 0) + 1;
      return {
        activeScenarioId: id,
        scenarioStepIndex: 0,
        leftPanel: 'none',
        level: targetLevel,
        cameraLodZone:
          s.level === 'L3' && targetLevel !== 'L3' ? targetLevel : s.cameraLodZone,
        selectedEntityId: step.focusEntity ?? null,
        cameraGoal: {
          position: cam.position,
          target: cam.target,
          nonce: nextNonce,
        },
      };
    }),
  stopScenario: () =>
    set({
      activeScenarioId: null,
      scenarioStepIndex: 0,
    }),
  setScenarioStep: (scenarioStepIndex) =>
    set((s) => {
      const scenario = getScenarioById(s.activeScenarioId);
      const step = scenario?.steps[scenarioStepIndex];
      if (!step) {
        return { scenarioStepIndex };
      }
      const targetLevel = step.layer;
      const cam = step.cameraPreset ?? CAMERA_PRESETS[targetLevel];
      const nextNonce = Math.abs(s.cameraGoal?.nonce ?? 0) + 1;
      return {
        scenarioStepIndex,
        level: targetLevel,
        cameraLodZone:
          s.level === 'L3' && targetLevel !== 'L3' ? targetLevel : s.cameraLodZone,
        selectedEntityId: step.focusEntity ?? s.selectedEntityId,
        cameraGoal: {
          position: cam.position,
          target: cam.target,
          nonce: nextNonce,
        },
      };
    }),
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
