import type { EntityCategory, ThemeMode } from '../schema/types';

export interface ThemeTokens {
  mode: ThemeMode;
  label: string;
  scene: {
    background: string;
    fogColor: string;
    fogNear: number;
    fogFar: number;
    gridCell: string;
    gridSection: string;
    floorPlane: string;
    deckFill: string;
    deckEdge: string;
    chassisFill: string;
    chassisEdge: string;
    chassisOpacity: number;
    ghostOpacity: number;
    ambientIntensity: number;
    keyLightColor: string;
    keyLightIntensity: number;
    fillLightColor: string;
    fillLightIntensity: number;
    rimLightColor: string;
    rimLightIntensity: number;
    hemisphereSky: string;
    hemisphereGround: string;
    hemisphereIntensity: number;
    labelBg: string;
    labelBorder: string;
    labelText: string;
    labelSubtext: string;
    wireBase: string;
  };
  categories: Record<
    EntityCategory,
    {
      name: string;
      primary: string;
      emissive: string;
      surface: string;
      edge: string;
      badgeBg: string;
      badgeText: string;
    }
  >;
  status: {
    healthy: string;
    warning: string;
    critical: string;
    paused: string;
    reclaiming: string;
    dirty: string;
  };
  materials: {
    /** Neutral anodized graphite (Dark) or matte ceramic aluminum (Light) */
    anodizedBase: string;
    /** Recessed dark housing, louver backs, server bays */
    anodizedDark: string;
    /** Satin brushed aluminum collars, gears, helm spokes, rack ears, vault wheel */
    brushedMetal: string;
    /** Warm brass/gold PCB fingers, KVM pins, FICLONE contacts */
    goldContact: string;
    /** Frosted architectural glass tint & opacity */
    glassTint: string;
    glassOpacity: number;
    /** Neutral chamfer rim wire color */
    chamferEdge: string;
    /** Motherboard / DIMM PCB surface & trace ink */
    pcbSurface: string;
    pcbTrace: string;
    /** Default anodized PBR parameters */
    metalness: number;
    roughness: number;
    /** High-contrast ink & subtle ink for procedural CanvasTexture silkscreens */
    inkPrimary: string;
    inkMuted: string;
  };
  hud: {
    bgPanel: string;
    bgElevated: string;
    bgHover: string;
    borderSubtle: string;
    borderStrong: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    accent: string;
    accentSoft: string;
    shadow: string;
  };
}

export const THEME_TOKENS: Record<ThemeMode, ThemeTokens> = {
  dark: {
    mode: 'dark',
    label: '深色精密蓝图',
    scene: {
      background: '#060a13',
      fogColor: '#060a13',
      fogNear: 130,
      fogFar: 300,
      gridCell: '#13223a',
      gridSection: '#1f3b64',
      floorPlane: '#080e1a',
      deckFill: '#0c1525',
      deckEdge: '#27446d',
      chassisFill: '#0e192b',
      chassisEdge: '#3b679e',
      chassisOpacity: 0.24,
      ghostOpacity: 0.08,
      ambientIntensity: 0.55,
      keyLightColor: '#dbeafe',
      keyLightIntensity: 1.45,
      fillLightColor: '#38bdf8',
      fillLightIntensity: 0.65,
      rimLightColor: '#818cf8',
      rimLightIntensity: 0.75,
      hemisphereSky: '#7dd3fc',
      hemisphereGround: '#090d16',
      hemisphereIntensity: 0.55,
      labelBg: 'rgba(8, 14, 26, 0.86)',
      labelBorder: 'rgba(56, 189, 248, 0.35)',
      labelText: '#f1f5f9',
      labelSubtext: '#94a3b8',
      wireBase: '#27446d',
    },
    categories: {
      control: {
        name: '控制面',
        primary: '#22d3ee',
        emissive: '#0891b2',
        surface: '#0d2638',
        edge: '#38bdf8',
        badgeBg: 'rgba(34, 211, 238, 0.14)',
        badgeText: '#67e8f9',
      },
      dataplane: {
        name: '数据与接入面',
        primary: '#3b82f6',
        emissive: '#1d4ed8',
        surface: '#0f2142',
        edge: '#60a5fa',
        badgeBg: 'rgba(59, 130, 246, 0.16)',
        badgeText: '#93c5fd',
      },
      fastlet: {
        name: 'Fastlet 与节点代理',
        primary: '#818cf8',
        emissive: '#4f46e5',
        surface: '#191d42',
        edge: '#a5b4fc',
        badgeBg: 'rgba(129, 140, 248, 0.16)',
        badgeText: '#c7d2fe',
      },
      vm: {
        name: 'MicroVM 与虚拟化',
        primary: '#10b981',
        emissive: '#047857',
        surface: '#0a2924',
        edge: '#34d399',
        badgeBg: 'rgba(16, 185, 129, 0.16)',
        badgeText: '#6ee7b7',
      },
      storage: {
        name: 'OverlayBD / XFS 存储',
        primary: '#f59e0b',
        emissive: '#b45309',
        surface: '#2b1e0b',
        edge: '#fbbf24',
        badgeBg: 'rgba(245, 158, 11, 0.16)',
        badgeText: '#fcd34d',
      },
      memory: {
        name: '内存治理 / Balloon',
        primary: '#a855f7',
        emissive: '#7e22ce',
        surface: '#24123a',
        edge: '#c084fc',
        badgeBg: 'rgba(168, 85, 247, 0.18)',
        badgeText: '#d8b4fe',
      },
      network: {
        name: '私有网络 / DART P2P',
        primary: '#14b8a6',
        emissive: '#0f766e',
        surface: '#0a272a',
        edge: '#2dd4bf',
        badgeBg: 'rgba(20, 184, 166, 0.16)',
        badgeText: '#5eead4',
      },
      security: {
        name: 'Egress / Vault / 隔离',
        primary: '#f43f5e',
        emissive: '#be123c',
        surface: '#31101d',
        edge: '#fb7185',
        badgeBg: 'rgba(244, 63, 94, 0.16)',
        badgeText: '#fda4af',
      },
    },
    status: {
      healthy: '#10b981',
      warning: '#f59e0b',
      critical: '#ef4444',
      paused: '#64748b',
      reclaiming: '#a855f7',
      dirty: '#fb923c',
    },
    materials: {
      anodizedBase: '#162134',
      anodizedDark: '#0c1322',
      brushedMetal: '#556987',
      goldContact: '#eab308',
      glassTint: '#0d192c',
      glassOpacity: 0.22,
      chamferEdge: '#36527a',
      pcbSurface: '#10262b',
      pcbTrace: '#1f646b',
      metalness: 0.62,
      roughness: 0.34,
      inkPrimary: '#e2e8f0',
      inkMuted: '#64748b',
    },
    hud: {
      bgPanel: 'rgba(9, 15, 27, 0.86)',
      bgElevated: 'rgba(17, 27, 46, 0.92)',
      bgHover: 'rgba(30, 48, 78, 0.72)',
      borderSubtle: 'rgba(148, 163, 184, 0.16)',
      borderStrong: 'rgba(56, 189, 248, 0.4)',
      textPrimary: '#f1f5f9',
      textSecondary: '#cbd5e1',
      textMuted: '#64748b',
      accent: '#22d3ee',
      accentSoft: 'rgba(34, 211, 238, 0.14)',
      shadow: '0 16px 40px rgba(0, 0, 0, 0.48)',
    },
  },
  light: {
    mode: 'light',
    label: '浅色工业白模',
    scene: {
      background: '#eef2f7',
      fogColor: '#eef2f7',
      fogNear: 140,
      fogFar: 320,
      gridCell: '#d4dde9',
      gridSection: '#aebdce',
      floorPlane: '#e5ebf3',
      deckFill: '#f8fafc',
      deckEdge: '#64748b',
      chassisFill: '#ffffff',
      chassisEdge: '#475569',
      chassisOpacity: 0.34,
      ghostOpacity: 0.12,
      ambientIntensity: 0.85,
      keyLightColor: '#ffffff',
      keyLightIntensity: 1.35,
      fillLightColor: '#bae6fd',
      fillLightIntensity: 0.55,
      rimLightColor: '#c7d2fe',
      rimLightIntensity: 0.45,
      hemisphereSky: '#ffffff',
      hemisphereGround: '#cbd5e1',
      hemisphereIntensity: 0.75,
      labelBg: 'rgba(255, 255, 255, 0.92)',
      labelBorder: 'rgba(51, 65, 85, 0.22)',
      labelText: '#0f172a',
      labelSubtext: '#475569',
      wireBase: '#64748b',
    },
    categories: {
      control: {
        name: '控制面',
        primary: '#0284c7',
        emissive: '#0369a1',
        surface: '#e0f2fe',
        edge: '#0369a1',
        badgeBg: 'rgba(2, 132, 199, 0.12)',
        badgeText: '#0369a1',
      },
      dataplane: {
        name: '数据与接入面',
        primary: '#2563eb',
        emissive: '#1d4ed8',
        surface: '#dbeafe',
        edge: '#1d4ed8',
        badgeBg: 'rgba(37, 99, 235, 0.12)',
        badgeText: '#1d4ed8',
      },
      fastlet: {
        name: 'Fastlet 与节点代理',
        primary: '#4f46e5',
        emissive: '#4338ca',
        surface: '#e0e7ff',
        edge: '#4338ca',
        badgeBg: 'rgba(79, 70, 229, 0.12)',
        badgeText: '#4338ca',
      },
      vm: {
        name: 'MicroVM 与虚拟化',
        primary: '#059669',
        emissive: '#047857',
        surface: '#d1fae5',
        edge: '#047857',
        badgeBg: 'rgba(5, 150, 105, 0.12)',
        badgeText: '#047857',
      },
      storage: {
        name: 'OverlayBD / XFS 存储',
        primary: '#d97706',
        emissive: '#b45309',
        surface: '#fef3c7',
        edge: '#b45309',
        badgeBg: 'rgba(217, 119, 6, 0.13)',
        badgeText: '#b45309',
      },
      memory: {
        name: '内存治理 / Balloon',
        primary: '#7c3aed',
        emissive: '#6d28d9',
        surface: '#ede9fe',
        edge: '#6d28d9',
        badgeBg: 'rgba(124, 58, 237, 0.12)',
        badgeText: '#6d28d9',
      },
      network: {
        name: '私有网络 / DART P2P',
        primary: '#0d9488',
        emissive: '#0f766e',
        surface: '#ccfbf1',
        edge: '#0f766e',
        badgeBg: 'rgba(13, 148, 136, 0.12)',
        badgeText: '#0f766e',
      },
      security: {
        name: 'Egress / Vault / 隔离',
        primary: '#e11d48',
        emissive: '#be123c',
        surface: '#ffe4e6',
        edge: '#be123c',
        badgeBg: 'rgba(225, 29, 72, 0.12)',
        badgeText: '#be123c',
      },
    },
    status: {
      healthy: '#059669',
      warning: '#d97706',
      critical: '#dc2626',
      paused: '#64748b',
      reclaiming: '#7c3aed',
      dirty: '#ea580c',
    },
    materials: {
      anodizedBase: '#e8eef5',
      anodizedDark: '#cbd5e1',
      brushedMetal: '#8b9cb3',
      goldContact: '#ca8a04',
      glassTint: '#f8fafc',
      glassOpacity: 0.36,
      chamferEdge: '#64748b',
      pcbSurface: '#d5e3de',
      pcbTrace: '#0f766e',
      metalness: 0.18,
      roughness: 0.42,
      inkPrimary: '#0f172a',
      inkMuted: '#475569',
    },
    hud: {
      bgPanel: 'rgba(255, 255, 255, 0.88)',
      bgElevated: 'rgba(248, 250, 252, 0.96)',
      bgHover: 'rgba(226, 232, 240, 0.72)',
      borderSubtle: 'rgba(15, 23, 42, 0.12)',
      borderStrong: 'rgba(2, 132, 199, 0.42)',
      textPrimary: '#0f172a',
      textSecondary: '#334155',
      textMuted: '#64748b',
      accent: '#0284c7',
      accentSoft: 'rgba(2, 132, 199, 0.12)',
      shadow: '0 14px 34px rgba(15, 23, 42, 0.12)',
    },
  },
};

export function applyThemeCssVars(mode: ThemeMode): void {
  const t = THEME_TOKENS[mode];
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.style.setProperty('--bg-panel', t.hud.bgPanel);
  root.style.setProperty('--bg-elevated', t.hud.bgElevated);
  root.style.setProperty('--bg-hover', t.hud.bgHover);
  root.style.setProperty('--border-subtle', t.hud.borderSubtle);
  root.style.setProperty('--border-strong', t.hud.borderStrong);
  root.style.setProperty('--text-primary', t.hud.textPrimary);
  root.style.setProperty('--text-secondary', t.hud.textSecondary);
  root.style.setProperty('--text-muted', t.hud.textMuted);
  root.style.setProperty('--accent', t.hud.accent);
  root.style.setProperty('--accent-soft', t.hud.accentSoft);
  root.style.setProperty('--hud-shadow', t.hud.shadow);
  root.style.setProperty('--scene-bg', t.scene.background);
}
