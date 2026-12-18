import * as THREE from 'three';
import type { ThemeMode } from '../schema/types';
import { THEME_TOKENS, type ThemeTokens } from './tokens';

export type MetalVariant = 'base' | 'dark' | 'brushed' | 'pcb' | 'gold';

export interface AnodizedMaterialOpts {
  variant?: MetalVariant;
  highlighted?: boolean;
  accentColor?: string;
  dimmed?: boolean;
  xray?: boolean;
  map?: THREE.Texture | null;
  roughnessOffset?: number;
}

export interface FrostedGlassOpts {
  highlighted?: boolean;
  accentColor?: string;
  opacity?: number;
  dimmed?: boolean;
  side?: THREE.Side;
}

export interface AccentEmissiveOpts {
  active?: boolean;
  dimmed?: boolean;
  intensity?: number;
  roughness?: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
}

/**
 * Restrained industrial anodized metal / ceramic preset.
 * Keeps 85%+ of surface area neutral graphite (dark) or matte ceramic aluminum (light),
 * reserving high-saturation color for emblems, LEDs, and active highlights.
 */
export function anodizedMetalProps(tokens: ThemeTokens, opts: AnodizedMaterialOpts = {}) {
  const {
    variant = 'base',
    highlighted = false,
    accentColor,
    dimmed = false,
    xray = false,
    map = null,
    roughnessOffset = 0,
  } = opts;
  const isDark = tokens.mode === 'dark';
  const m = tokens.materials;

  let color = m.anodizedBase;
  let metalness = m.metalness;
  let roughness = m.roughness;

  if (variant === 'dark') {
    color = m.anodizedDark;
    metalness = isDark ? 0.56 : 0.22;
    roughness = isDark ? 0.44 : 0.48;
  } else if (variant === 'brushed') {
    color = m.brushedMetal;
    metalness = isDark ? 0.78 : 0.48;
    roughness = isDark ? 0.24 : 0.3;
  } else if (variant === 'pcb') {
    color = m.pcbSurface;
    metalness = isDark ? 0.32 : 0.12;
    roughness = isDark ? 0.46 : 0.52;
  } else if (variant === 'gold') {
    color = m.goldContact;
    metalness = isDark ? 0.86 : 0.65;
    roughness = 0.24;
  }

  const transparent = dimmed || xray;
  const opacity = dimmed
    ? tokens.scene.ghostOpacity + 0.08
    : xray
      ? isDark
        ? 0.3
        : 0.38
      : 1;

  return {
    color,
    emissive: highlighted && accentColor ? accentColor : '#000000',
    emissiveIntensity: dimmed ? 0 : highlighted ? (isDark ? 0.16 : 0.07) : 0,
    metalness,
    roughness: Math.max(0.08, Math.min(0.95, roughness + roughnessOffset)),
    clearcoat: variant === 'brushed' || variant === 'gold' ? (isDark ? 0.35 : 0.25) : isDark ? 0.18 : 0.12,
    clearcoatRoughness: 0.28,
    transparent,
    opacity,
    depthWrite: !dimmed && !xray,
    ...(map ? { map } : {}),
  };
}

/**
 * Architectural frosted glass enclosure / deck material preset.
 */
export function frostedGlassProps(tokens: ThemeTokens, opts: FrostedGlassOpts = {}) {
  const { highlighted = false, accentColor, opacity, dimmed = false, side = THREE.FrontSide } = opts;
  const isDark = tokens.mode === 'dark';
  const m = tokens.materials;
  const baseOpacity = opacity ?? m.glassOpacity;

  return {
    color: m.glassTint,
    emissive: highlighted && accentColor ? accentColor : '#000000',
    emissiveIntensity: dimmed ? 0 : highlighted ? (isDark ? 0.14 : 0.06) : 0,
    roughness: isDark ? 0.14 : 0.18,
    metalness: isDark ? 0.12 : 0.05,
    clearcoat: isDark ? 0.85 : 0.65,
    clearcoatRoughness: 0.12,
    transparent: true,
    opacity: dimmed ? tokens.scene.ghostOpacity : highlighted ? Math.min(0.6, baseOpacity + 0.08) : baseOpacity,
    depthWrite: false,
    side,
  };
}

/**
 * High-contrast domain accent material for emblems, LEDs, laser curtains, and active ports (<=15% surface area).
 */
export function accentEmissiveProps(
  tokens: ThemeTokens,
  color: string,
  opts: AccentEmissiveOpts = {},
) {
  const {
    active = false,
    dimmed = false,
    intensity,
    roughness = 0.22,
    metalness = 0.2,
    transparent = false,
    opacity = 1,
  } = opts;
  const isDark = tokens.mode === 'dark';
  const defaultIntensity = active
    ? isDark
      ? 1.55
      : 0.62
    : isDark
      ? 0.72
      : 0.26;

  return {
    color,
    emissive: color,
    emissiveIntensity: dimmed ? 0.05 : (intensity ?? defaultIntensity),
    roughness,
    metalness,
    transparent: dimmed || transparent,
    opacity: dimmed ? 0.18 : opacity,
  };
}

/* ============================================================================
 * Procedural CanvasTexture Silkscreen Factory (Cached per Theme x Pattern)
 * Zero external image fetches, minimal VRAM, dynamic dual-theme re-rendering.
 * ========================================================================== */

export type SilkscreenKind =
  | 'pcb-traces'
  | 'terminal-code'
  | 'vent-grille'
  | 'gauge-scale'
  | 'brushed-metal'
  | 'corrugated-panel';

const textureCache = new Map<string, THREE.CanvasTexture>();

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return [canvas, ctx];
}

function drawSilkscreen(ctx: CanvasRenderingContext2D, w: number, h: number, theme: ThemeMode, kind: SilkscreenKind) {
  const t = THEME_TOKENS[theme];
  const isDark = theme === 'dark';
  const m = t.materials;

  if (kind === 'pcb-traces') {
    ctx.fillStyle = m.pcbSurface;
    ctx.fillRect(0, 0, w, h);

    // Subtle orthogonal micro-grid
    ctx.strokeStyle = isDark ? 'rgba(45, 212, 191, 0.08)' : 'rgba(15, 118, 110, 0.09)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Crisp PCB bus traces with 45-degree bends & via pads
    ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.34)' : 'rgba(15, 118, 110, 0.32)';
    ctx.lineWidth = 3;
    const routes = [
      [
        [36, 48],
        [150, 48],
        [196, 94],
        [440, 94],
      ],
      [
        [36, 72],
        [136, 72],
        [182, 118],
        [440, 118],
      ],
      [
        [64, 440],
        [180, 440],
        [240, 380],
        [468, 380],
      ],
      [
        [64, 412],
        [168, 412],
        [228, 352],
        [468, 352],
      ],
      [
        [256, 36],
        [256, 210],
        [304, 258],
        [472, 258],
      ],
      [
        [96, 176],
        [96, 320],
        [144, 368],
      ],
    ];
    for (const pts of routes) {
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
      // Gold via rings at endpoints
      for (const [px, py] of [pts[0], pts[pts.length - 1]]) {
        ctx.fillStyle = m.goldContact;
        ctx.beginPath();
        ctx.arc(px, py, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = m.pcbSurface;
        ctx.beginPath();
        ctx.arc(px, py, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Silkscreen corner brackets & bus label
    ctx.strokeStyle = isDark ? 'rgba(226, 232, 240, 0.25)' : 'rgba(15, 23, 42, 0.24)';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = isDark ? 'rgba(226, 232, 240, 0.36)' : 'rgba(15, 23, 42, 0.42)';
    ctx.font = '600 16px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('VIRTIO-PCIe · BUS REV 2.0', 28, h - 26);
    return;
  }

  if (kind === 'terminal-code') {
    ctx.fillStyle = isDark ? '#070e1b' : '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // Top window chrome bar
    ctx.fillStyle = '#162238';
    ctx.fillRect(0, 0, w, 46);
    const dots = ['#ef4444', '#f59e0b', '#10b981'];
    dots.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(28 + i * 24, 23, 6.5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('opensandbox · sdk / execd', 112, 29);

    // Crisp abstract syntax-highlighted terminal lines
    const lines: Array<{ y: number; segs: Array<[number, number, string]> }> = [
      { y: 84, segs: [[28, 70, '#22d3ee'], [110, 140, '#e2e8f0'], [264, 96, '#f59e0b']] },
      { y: 122, segs: [[54, 110, '#a855f7'], [178, 165, '#34d399']] },
      { y: 160, segs: [[54, 86, '#38bdf8'], [152, 198, '#cbd5e1'], [362, 74, '#f59e0b']] },
      { y: 198, segs: [[54, 132, '#10b981'], [198, 120, '#94a3b8']] },
      { y: 248, segs: [[28, 52, '#f59e0b'], [92, 230, '#22d3ee']] },
      { y: 286, segs: [[54, 160, '#cbd5e1'], [226, 110, '#34d399'], [348, 88, '#818cf8']] },
      { y: 324, segs: [[54, 100, '#38bdf8'], [166, 224, '#e2e8f0']] },
      { y: 374, segs: [[28, 80, '#10b981'], [120, 175, '#6ee7b7']] },
      { y: 412, segs: [[28, 140, '#64748b'], [182, 128, '#22d3ee']] },
    ];
    for (const ln of lines) {
      for (const [x, len, col] of ln.segs) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(x, ln.y, len, 13, 4);
        ctx.fill();
      }
    }
    // Glowing prompt cursor
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(326, 408, 14, 21);
    return;
  }

  if (kind === 'vent-grille') {
    ctx.fillStyle = m.anodizedBase;
    ctx.fillRect(0, 0, w, h);

    // Machined CNC louver slots
    ctx.fillStyle = m.anodizedDark;
    const cols = 6;
    const rows = 14;
    const padX = 28;
    const padY = 24;
    const cellW = (w - padX * 2) / cols;
    const cellH = (h - padY * 2) / rows;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        ctx.beginPath();
        ctx.roundRect(padX + c * cellW + 6, padY + r * cellH + 5, cellW - 12, cellH - 12, 4);
        ctx.fill();
      }
    }
    // Fine anodized bevel border
    ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.2)' : 'rgba(71, 85, 105, 0.25)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    return;
  }

  if (kind === 'gauge-scale') {
    ctx.fillStyle = isDark ? '#0b1424' : '#f1f5f9';
    ctx.fillRect(0, 0, w, h);

    // Circular dial ticks for pressure gauge face
    const cx = w / 2;
    const cy = h / 2;
    const rOuter = w * 0.43;
    ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.3)' : 'rgba(51, 65, 85, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i <= 20; i++) {
      const frac = i / 20;
      const ang = Math.PI * 0.75 + frac * Math.PI * 1.5;
      const isMajor = i % 5 === 0;
      const rIn = rOuter - (isMajor ? 28 : 16);
      ctx.strokeStyle =
        frac >= 0.88
          ? t.status.critical
          : frac >= 0.72
            ? t.status.reclaiming
            : t.status.healthy;
      ctx.lineWidth = isMajor ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
      ctx.lineTo(cx + Math.cos(ang) * (rOuter - 4), cy + Math.sin(ang) * (rOuter - 4));
      ctx.stroke();
    }

    ctx.fillStyle = m.inkPrimary;
    ctx.font = '700 28px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('72 · 75 · 90%', cx, cy + 72);
    return;
  }

  if (kind === 'corrugated-panel') {
    ctx.fillStyle = m.anodizedBase;
    ctx.fillRect(0, 0, w, h);
    const stripes = 16;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      const grad = ctx.createLinearGradient(i * sw, 0, (i + 1) * sw, 0);
      if (isDark) {
        grad.addColorStop(0, '#0e1726');
        grad.addColorStop(0.35, '#22324c');
        grad.addColorStop(0.65, '#19263c');
        grad.addColorStop(1, '#0c1320');
      } else {
        grad.addColorStop(0, '#cbd5e1');
        grad.addColorStop(0.35, '#f8fafc');
        grad.addColorStop(0.65, '#e2e8f0');
        grad.addColorStop(1, '#bac6d6');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(i * sw, 0, sw, h);
    }
    return;
  }

  // 'brushed-metal'
  ctx.fillStyle = m.brushedMetal;
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) {
    const alpha = ((y * 37) % 13) / 160;
    ctx.fillStyle = isDark ? `rgba(255,255,255,${alpha})` : `rgba(15,23,42,${alpha * 0.7})`;
    ctx.fillRect(0, y, w, 1);
  }
}

export function getSilkscreenTexture(theme: ThemeMode, kind: SilkscreenKind): THREE.CanvasTexture | null {
  const key = `${theme}:${kind}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const created = createCanvas(512, 512);
  if (!created) return null;
  const [canvas, ctx] = created;
  drawSilkscreen(ctx, 512, 512, theme, kind);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;

  textureCache.set(key, tex);
  return tex;
}
