import React, { useEffect, useId, useRef, useSyncExternalStore } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { THEME_TOKENS } from '../theme/tokens';
import { isWorkbenchLevel } from '../schema/spatial';
import {
  getEffectiveL3DeckScopes,
  getEffectiveWorldScopes,
  useAppStore,
  type L3DeckScope,
  type TagScope,
  type WorldLabelScope,
} from '../store/useAppStore';

interface RegisteredTag {
  id: string;
  zIndex: number;
  visible: boolean;
  accentColor?: string;
  highlighted: boolean;
  entityId?: string;
  noLeader: boolean;
  scopes: TagScope[] | null;
  content: React.ReactNode;
}

/**
 * High-performance R3F <-> React-DOM screen-space 3D CAD callout bridge:
 * - Single centralized SpatialTagProjector runs ONE useFrame loop per frame for all labels + SVG leader lines
 * - Dual 3D anchors per tag: surface pin (`anchorPosition`) locked to hardware + floating card (`position`)
 * - Crisp CAD chamfered elbow leader lines persist accurately even after 2D anti-overlap decluttering
 * - 3-mode label visibility (`full` = CAD callouts + pins, `pins` = interactive pins with hover/active expansion, `off` = pure silhouette)
 */
const tagMap = new Map<string, RegisteredTag>();
const labelAnchorMap = new Map<string, THREE.Group>();
const pinAnchorMap = new Map<string, THREE.Group>();

const domNodeMap = new Map<string, HTMLDivElement>();
const svgPathMap = new Map<string, SVGPathElement>();
const svgPinDotMap = new Map<string, SVGCircleElement>();
const svgPinHaloMap = new Map<string, SVGCircleElement>();
const svgPinHitMap = new Map<string, SVGCircleElement>();

const listeners = new Set<() => void>();

let snapshotCache: RegisteredTag[] = [];
let emitScheduled = false;

function scheduleEmit() {
  if (emitScheduled) return;
  emitScheduled = true;
  queueMicrotask(() => {
    emitScheduled = false;
    snapshotCache = Array.from(tagMap.values());
    listeners.forEach((fn) => fn());
  });
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function getSnapshot(): RegisteredTag[] {
  return snapshotCache;
}

export interface SpatialTagProps {
  /** Preferred 3D position where the label card floats */
  position: [number, number, number];
  /** Exact 3D surface pin point on the hardware body (defaults to `position` if omitted) */
  anchorPosition?: [number, number, number];
  /** Semantic color for the surface pin dot & CAD leader line */
  accentColor?: string;
  /** Whether this tag is currently hovered, selected, or active in a scenario */
  highlighted?: boolean;
  /** Optional entity ID enabling interactive hover/click directly on the surface pin dot */
  entityId?: string;
  /** Optional scope(s) for granular range filtering (L0/L1/L2 in unified world, deck1..deck4 in L3) */
  scope?: TagScope | TagScope[];
  /** Omit leader line & pin dot (for section header banners) */
  noLeader?: boolean;
  visible?: boolean;
  zIndex?: number;
  children: React.ReactNode;
}

export const SpatialTag: React.FC<SpatialTagProps> = ({
  position,
  anchorPosition,
  accentColor,
  highlighted = false,
  entityId,
  scope,
  noLeader = false,
  visible = true,
  zIndex = 12,
  children,
}) => {
  const id = useId();
  const labelAnchorRef = useRef<THREE.Group>(null);
  const pinAnchorRef = useRef<THREE.Group>(null);
  const scopeKey = Array.isArray(scope) ? scope.join(',') : (scope ?? '');

  useEffect(() => {
    const lGrp = labelAnchorRef.current;
    const pGrp = pinAnchorRef.current;
    if (lGrp) labelAnchorMap.set(id, lGrp);
    if (pGrp) pinAnchorMap.set(id, pGrp);
    return () => {
      labelAnchorMap.delete(id);
      pinAnchorMap.delete(id);
    };
  }, [id]);

  useEffect(() => {
    if (!visible) {
      if (tagMap.delete(id)) scheduleEmit();
      return;
    }
    const scopes = scopeKey ? (scopeKey.split(',') as TagScope[]) : null;
    tagMap.set(id, {
      id,
      zIndex,
      visible,
      accentColor,
      highlighted,
      entityId,
      noLeader,
      scopes,
      content: children,
    });
    scheduleEmit();
  }, [id, visible, zIndex, accentColor, highlighted, entityId, noLeader, scopeKey, children]);

  useEffect(() => {
    return () => {
      if (tagMap.delete(id)) scheduleEmit();
    };
  }, [id]);

  const pinPos = anchorPosition ?? position;

  return (
    <>
      <group ref={labelAnchorRef} position={position} />
      <group ref={pinAnchorRef} position={pinPos} />
    </>
  );
};

interface ProjectedItem {
  id: string;
  tag: RegisteredTag;
  el: HTMLDivElement;
  x: number;
  y: number;
  w: number;
  h: number;
  pinX: number;
  pinY: number;
  pinValid: boolean;
  depth: number;
  zIndex: number;
  opacity: number;
  isSelected: boolean;
  isActive: boolean;
  showCard: boolean;
  showPin: boolean;
  interactivePin: boolean;
}

/**
 * Computes a clean CAD chamfered elbow leader path connecting the hardware surface pin (px, py)
 * to the nearest uncluttered perimeter edge of its label card box.
 */
function buildCadLeaderPath(
  px: number,
  py: number,
  cardX: number,
  cardBottomY: number,
  w: number,
  h: number,
): { d: string; show: boolean } {
  const left = cardX - w * 0.5;
  const right = cardX + w * 0.5;
  const top = cardBottomY - h;
  const bottom = cardBottomY;
  const midY = top + h * 0.5;

  // Hide stub line if pin sits inside the card bounds
  const pad = 4;
  if (px >= left - pad && px <= right + pad && py >= top - pad && py <= bottom + pad) {
    return { d: '', show: false };
  }

  // Pin to the LEFT of the card -> attach at card left-center with 45-deg CAD chamfer elbow
  if (px < left - 10 && py >= top - 34 && py <= bottom + 34) {
    const ax = left;
    const ay = midY;
    const dy = ay - py;
    const dx = ax - px;
    if (Math.abs(dy) <= 4) {
      return { d: `M ${px.toFixed(1)} ${py.toFixed(1)} L ${ax.toFixed(1)} ${ay.toFixed(1)}`, show: true };
    }
    const diag = Math.min(Math.abs(dy), Math.max(8, dx * 0.45));
    const ex = px + diag;
    return {
      d: `M ${px.toFixed(1)} ${py.toFixed(1)} L ${ex.toFixed(1)} ${ay.toFixed(1)} L ${ax.toFixed(1)} ${ay.toFixed(1)}`,
      show: true,
    };
  }

  // Pin to the RIGHT of the card -> attach at card right-center with 45-deg CAD chamfer elbow
  if (px > right + 10 && py >= top - 34 && py <= bottom + 34) {
    const ax = right;
    const ay = midY;
    const dy = ay - py;
    const dx = px - ax;
    if (Math.abs(dy) <= 4) {
      return { d: `M ${px.toFixed(1)} ${py.toFixed(1)} L ${ax.toFixed(1)} ${ay.toFixed(1)}`, show: true };
    }
    const diag = Math.min(Math.abs(dy), Math.max(8, dx * 0.45));
    const ex = px - diag;
    return {
      d: `M ${px.toFixed(1)} ${py.toFixed(1)} L ${ex.toFixed(1)} ${ay.toFixed(1)} L ${ax.toFixed(1)} ${ay.toFixed(1)}`,
      show: true,
    };
  }

  // Pin BELOW the card -> attach cleanly at bottom edge
  if (py >= bottom) {
    const ax = Math.max(left + 12, Math.min(right - 12, px));
    const ay = bottom;
    const dx = ax - px;
    const dy = py - ay;
    if (Math.abs(dx) <= 6) {
      return { d: `M ${px.toFixed(1)} ${py.toFixed(1)} L ${ax.toFixed(1)} ${ay.toFixed(1)}`, show: true };
    }
    const elbowY = ay + Math.min(dy * 0.55, Math.max(10, Math.abs(dx)));
    return {
      d: `M ${px.toFixed(1)} ${py.toFixed(1)} L ${px.toFixed(1)} ${elbowY.toFixed(1)} L ${ax.toFixed(1)} ${ay.toFixed(1)}`,
      show: true,
    };
  }

  // Pin ABOVE the card -> attach cleanly at top edge
  const ax = Math.max(left + 12, Math.min(right - 12, px));
  const ay = top;
  const dx = ax - px;
  const dy = ay - py;
  if (Math.abs(dx) <= 6) {
    return { d: `M ${px.toFixed(1)} ${py.toFixed(1)} L ${ax.toFixed(1)} ${ay.toFixed(1)}`, show: true };
  }
  const elbowY = ay - Math.min(dy * 0.55, Math.max(10, Math.abs(dx)));
  return {
    d: `M ${px.toFixed(1)} ${py.toFixed(1)} L ${px.toFixed(1)} ${elbowY.toFixed(1)} L ${ax.toFixed(1)} ${ay.toFixed(1)}`,
    show: true,
  };
}

function isObjectVisibleInHierarchy(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

/**
 * Mount ONCE inside <Canvas>. Projects all registered SpatialTag card & surface-pin anchors in one
 * useFrame pass, runs 2D decluttering, and writes synchronized DOM transforms + SVG CAD leader lines.
 */
export const SpatialTagProjector: React.FC = () => {
  const { camera, size } = useThree();
  const labelVec = useRef(new THREE.Vector3());
  const pinVec = useRef(new THREE.Vector3());

  useFrame(({ clock }) => {
    const state = useAppStore.getState();
    const {
      level,
      labelMode,
      labelScopeMode,
      cameraLodZone,
      theme,
      hoveredEntityId,
      selectedEntityId,
      leftPanel,
      zenMode,
    } = state;
    if (labelMode === 'off') return;

    const elapsed = clock.getElapsedTime();
    const effectiveWorld = getEffectiveWorldScopes(state);
    const effectiveL3 = getEffectiveL3DeckScopes(state);

    const isDark = theme === 'dark';
    const tokens = THEME_TOKENS[theme];
    const defaultAccent = tokens.categories.control.primary;
    const pinStrokeBg = isDark ? '#060a13' : '#f8fafc';

    const topMargin = zenMode ? 22 : 70;
    const bottomMargin = zenMode ? 20 : 54;
    const leftSafeEdge = !zenMode && leftPanel !== 'none' ? 310 : 12;
    const rightSafeEdge = !zenMode && selectedEntityId ? size.width - 380 : size.width - 12;
    const projectedItems: ProjectedItem[] = [];
    const hiddenIds: string[] = [];
    let anyCardHighlighted = false;
    let hasSelectedCard = false;

    // Pass 1 (READ-ONLY DOM): filter by scope, project label + surface pin anchors, and measure boxes
    for (const [id, tag] of tagMap.entries()) {
      const el = domNodeMap.get(id);
      const labelAnchor = labelAnchorMap.get(id);
      const pinAnchor = pinAnchorMap.get(id) ?? labelAnchor;
      if (!el) continue;

      if (!tag.visible || !labelAnchor || !pinAnchor || !isObjectVisibleInHierarchy(labelAnchor)) {
        hiddenIds.push(id);
        continue;
      }

      const isSelectedEntity = Boolean(tag.entityId && tag.entityId === selectedEntityId);
      const isHoveredEntity = Boolean(tag.entityId && tag.entityId === hoveredEntityId);
      const isEntityFocused = isSelectedEntity || isHoveredEntity;
      const isActive = tag.highlighted || isEntityFocused;

      let inScope = false;
      if (!tag.scopes) {
        inScope = labelScopeMode !== 'focus';
      } else if (isWorkbenchLevel(level)) {
        inScope = tag.scopes.some(
          (sc) => (sc === 'deck1' || sc === 'deck2' || sc === 'deck3' || sc === 'deck4') && effectiveL3[sc as L3DeckScope],
        );
      } else {
        inScope = tag.scopes.some(
          (sc) =>
            (sc === 'L0' || sc === 'L1-OSB' || sc === 'L1' || sc === 'L2-OSB' || sc === 'L2') &&
            effectiveWorld[sc as WorldLabelScope],
        );
      }

      // Subtle interactive CAD preview pins for deeper details visible inside the continuous campus world:
      // - In L0 ('auto'): show lightweight pins on L1-OSB-only detail hardware (4 OSB platform modules)
      // - In L1 ('auto'): show lightweight pins on L2 (Fastlet interior) & L2-OSB (Container Pod interior + Pool + Snapshot)
      const isPreviewPin =
        !inScope &&
        !isWorkbenchLevel(level) &&
        labelScopeMode === 'auto' &&
        Boolean(tag.entityId) &&
        !tag.noLeader &&
        ((cameraLodZone === 'L0' &&
          Boolean(tag.scopes?.includes('L1-OSB') && !tag.scopes.includes('L0'))) ||
          (cameraLodZone === 'L1' &&
            Boolean(
              (tag.scopes?.includes('L2') || tag.scopes?.includes('L2-OSB')) &&
                !tag.scopes.includes('L1'),
            )));

      if (!inScope && !isPreviewPin && !isActive) {
        hiddenIds.push(id);
        continue;
      }

      labelAnchor.getWorldPosition(labelVec.current);
      labelVec.current.project(camera);

      if (labelVec.current.z > 1 || labelVec.current.z < -1) {
        hiddenIds.push(id);
        continue;
      }

      const rawX = (labelVec.current.x * 0.5 + 0.5) * size.width;
      const rawY = (-labelVec.current.y * 0.5 + 0.5) * size.height;

      if (rawX < -48 || rawX > size.width + 48 || rawY < 20 || rawY > size.height - 12) {
        hiddenIds.push(id);
        continue;
      }

      // Project hardware surface pin
      pinAnchor.getWorldPosition(pinVec.current);
      pinVec.current.project(camera);
      const pinInFrustum = pinVec.current.z >= -1 && pinVec.current.z <= 1;
      const pinX = (pinVec.current.x * 0.5 + 0.5) * size.width;
      const pinY = (-pinVec.current.y * 0.5 + 0.5) * size.height;
      const pinValid =
        !tag.noLeader &&
        pinInFrustum &&
        pinX >= 6 &&
        pinX <= size.width - 6 &&
        pinY >= 40 &&
        pinY <= size.height - 14;

      const showCard = (labelMode === 'full' && inScope) || isActive;
      const showPin = pinValid && (inScope || isPreviewPin || isActive);
      const interactivePin = Boolean(tag.entityId && (labelMode === 'pins' || isPreviewPin));

      if (showCard && isActive) {
        anyCardHighlighted = true;
      }
      if (showCard && isSelectedEntity) {
        hasSelectedCard = true;
      }

      const w = el.offsetWidth || 120;
      const h = el.offsetHeight || 26;

      // Clamp selected / hovered card inside the unobstructed central corridor between LeftDock & InspectorDrawer
      let minX = w / 2 + 10;
      let maxX = size.width - w / 2 - 10;
      if (isEntityFocused) {
        const safeMin = leftSafeEdge + w / 2;
        const safeMax = rightSafeEdge - w / 2;
        if (safeMin <= safeMax) {
          minX = safeMin;
          maxX = safeMax;
        }
      }
      const clampedX = Math.max(minX, Math.min(maxX, rawX));
      const minY = topMargin + h;
      const maxY = size.height - bottomMargin;
      const clampedY = Math.max(minY, Math.min(maxY, rawY));

      const topOvershoot = Math.max(0, minY - rawY);
      const opacity = isSelectedEntity
        ? 1
        : topOvershoot > 44
          ? 0
          : topOvershoot > 18
            ? 1 - (topOvershoot - 18) / 26
            : 1;

      if (opacity <= 0.02 && !showPin) {
        hiddenIds.push(id);
        continue;
      }

      projectedItems.push({
        id,
        tag,
        el,
        x: clampedX,
        y: clampedY,
        w,
        h,
        pinX,
        pinY,
        pinValid,
        depth: labelVec.current.z,
        zIndex: isSelectedEntity ? 32 : isActive ? Math.max(tag.zIndex, 24) : tag.zIndex,
        opacity,
        isSelected: isSelectedEntity,
        isActive,
        showCard: showCard && opacity > 0.02,
        showPin,
        interactivePin,
      });
    }

    // Pass 2: 2D vertical decluttering ONLY among currently visible cards (pins stay locked on 3D hardware!)
    const visibleCards = projectedItems.filter((item) => item.showCard);
    if (visibleCards.length > 1) {
      visibleCards.sort((a, b) => a.y - b.y || a.depth - b.depth);
      const padX = 8;
      const padY = 6;

      for (let pass = 0; pass < 5; pass++) {
        for (let i = 0; i < visibleCards.length; i++) {
          const a = visibleCards[i];
          for (let j = i + 1; j < visibleCards.length; j++) {
            const b = visibleCards[j];
            const dx = Math.abs(a.x - b.x);
            const minDistX = (a.w + b.w) * 0.5 + padX;
            if (dx >= minDistX) continue;

            const aTop = a.y - a.h;
            const bTop = b.y - b.h;
            const overlapY = a.y + padY - bTop;
            if (overlapY > 0 && b.y + padY > aTop) {
              const maxY = size.height - bottomMargin;
              const pushedB = b.y + overlapY;
              if (pushedB <= maxY) {
                b.y = pushedB;
              } else {
                const minY = topMargin + a.h;
                a.y = Math.max(minY, a.y - overlapY * 0.7);
              }
            }
          }
        }
      }
    }

    // Pass 3 (WRITE-ONLY DOM & SVG): hide offscreen / out-of-scope items & apply synced transforms + CAD leader lines
    for (const id of hiddenIds) {
      const el = domNodeMap.get(id);
      if (el) {
        el.style.opacity = '0';
        el.dataset.selected = 'false';
      }
      const path = svgPathMap.get(id);
      if (path) path.style.opacity = '0';
      const dot = svgPinDotMap.get(id);
      if (dot) dot.style.opacity = '0';
      const halo = svgPinHaloMap.get(id);
      if (halo) halo.style.opacity = '0';
      const hit = svgPinHitMap.get(id);
      if (hit) hit.style.display = 'none';
    }

    const pulseWave = 0.5 + 0.5 * Math.sin(elapsed * 5.2);

    for (const item of projectedItems) {
      const { id, tag, el, x, y, w, h, pinX, pinY, showPin, interactivePin, opacity, isSelected, isActive, showCard } = item;
      const accent = tag.accentColor ?? defaultAccent;

      // Update floating label card with spotlight contrast when an entity is selected
      if (showCard) {
        const cardDimFactor = hasSelectedCard && !isActive ? (isDark ? 0.42 : 0.48) : 1;
        el.dataset.selected = isSelected ? 'true' : 'false';
        el.style.setProperty('--tag-accent', accent);
        el.style.opacity = String(opacity * cardDimFactor);
        el.style.zIndex = String(item.zIndex);
        el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`;
      } else {
        el.dataset.selected = 'false';
        el.style.opacity = '0';
      }

      const pathEl = svgPathMap.get(id);
      const dotEl = svgPinDotMap.get(id);
      const haloEl = svgPinHaloMap.get(id);
      const hitEl = svgPinHitMap.get(id);

      if (!showPin) {
        if (pathEl) pathEl.style.opacity = '0';
        if (dotEl) dotEl.style.opacity = '0';
        if (haloEl) haloEl.style.opacity = '0';
        if (hitEl) hitEl.style.display = 'none';
        continue;
      }

      // Position surface pin dot (locked to exact 3D hardware surface!)
      const rx = pinX.toFixed(1);
      const ry = pinY.toFixed(1);

      if (dotEl) {
        dotEl.setAttribute('cx', rx);
        dotEl.setAttribute('cy', ry);
        dotEl.setAttribute('r', isSelected ? '5.2' : isActive ? '4.2' : interactivePin ? '3.9' : '3.1');
        dotEl.setAttribute('fill', accent);
        dotEl.setAttribute('stroke', pinStrokeBg);
        dotEl.setAttribute('stroke-width', isSelected ? '2.2' : isActive ? '1.8' : '1.4');
        dotEl.style.opacity = isActive
          ? '1'
          : hasSelectedCard
            ? '0.32'
            : interactivePin
              ? '0.92'
              : anyCardHighlighted
                ? '0.45'
                : isDark
                  ? '0.88'
                  : '0.92';
      }

      // Pulsing CAD ring halo around pin when selected, highlighted, or interactive pin
      if (haloEl) {
        haloEl.setAttribute('cx', rx);
        haloEl.setAttribute('cy', ry);
        haloEl.setAttribute('r', isSelected ? (9.0 + pulseWave * 4.5).toFixed(1) : isActive ? '7.8' : '6.6');
        haloEl.setAttribute('stroke', accent);
        haloEl.setAttribute('stroke-width', isSelected ? '2.0' : '1.25');
        haloEl.style.opacity = isSelected
          ? String(0.92 - pulseWave * 0.35)
          : isActive
            ? isDark
              ? '0.72'
              : '0.58'
            : interactivePin
              ? isDark
                ? '0.38'
                : '0.32'
              : '0';
      }

      // Interactive invisible hit target over surface pin (active in 'pins' mode or L1->L2 preview pins)
      if (hitEl) {
        if (interactivePin) {
          hitEl.style.display = 'inline';
          hitEl.setAttribute('cx', rx);
          hitEl.setAttribute('cy', ry);
        } else {
          hitEl.style.display = 'none';
        }
      }

      // Draw CAD chamfered elbow leader line when card is visible
      if (pathEl) {
        if (showCard) {
          const { d, show } = buildCadLeaderPath(pinX, pinY, x, y, w, h);
          if (show) {
            pathEl.setAttribute('d', d);
            pathEl.setAttribute('stroke', accent);
            pathEl.setAttribute('stroke-width', isSelected ? '2.5' : isActive ? '1.85' : '1.15');
            const lineOpacity = isSelected
              ? 0.98
              : isActive
                ? 0.92
                : hasSelectedCard
                  ? 0.18
                  : anyCardHighlighted
                    ? 0.24
                    : isDark
                      ? 0.56
                      : 0.64;
            pathEl.style.opacity = String(lineOpacity * opacity);
          } else {
            pathEl.style.opacity = '0';
          }
        } else {
          pathEl.style.opacity = '0';
        }
      }
    }
  });

  return null;
};

/** Mount ONCE outside <Canvas> in normal React-DOM tree */
export const SpatialTagLayer: React.FC = () => {
  const tags = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const labelMode = useAppStore((s) => s.labelMode);
  const hoverEntity = useAppStore((s) => s.hoverEntity);
  const selectEntity = useAppStore((s) => s.selectEntity);

  if (labelMode === 'off') return null;

  return (
    <div
      id="spatial-label-layer"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        zIndex: 15,
      }}
    >
      {/* Crisp Vector SVG CAD Leader-Line & Surface Pin Layer (sits right beneath cards) */}
      <svg
        id="spatial-leader-svg"
        width="100%"
        height="100%"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          overflow: 'visible',
          zIndex: 1,
        }}
      >
        {tags.map((tag) => {
          if (tag.noLeader) return null;
          return (
            <g key={tag.id}>
              <path
                ref={(el) => {
                  if (el) {
                    if (!el.dataset.mounted) {
                      el.style.opacity = '0';
                      el.dataset.mounted = '1';
                    }
                    svgPathMap.set(tag.id, el);
                  } else {
                    svgPathMap.delete(tag.id);
                  }
                }}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              <circle
                ref={(el) => {
                  if (el) {
                    if (!el.dataset.mounted) {
                      el.style.opacity = '0';
                      el.dataset.mounted = '1';
                    }
                    svgPinHaloMap.set(tag.id, el);
                  } else {
                    svgPinHaloMap.delete(tag.id);
                  }
                }}
                r={7}
                fill="none"
                strokeWidth={1.25}
              />
              <circle
                ref={(el) => {
                  if (el) {
                    if (!el.dataset.mounted) {
                      el.style.opacity = '0';
                      el.dataset.mounted = '1';
                    }
                    svgPinDotMap.set(tag.id, el);
                  } else {
                    svgPinDotMap.delete(tag.id);
                  }
                }}
                r={3.2}
              />
              {tag.entityId && (
                <circle
                  ref={(el) => {
                    if (el) {
                      el.style.display = 'none';
                      svgPinHitMap.set(tag.id, el);
                    } else {
                      svgPinHitMap.delete(tag.id);
                    }
                  }}
                  r={11}
                  fill="transparent"
                  style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                  onMouseEnter={() => hoverEntity(tag.entityId!)}
                  onMouseLeave={() => {
                    if (useAppStore.getState().hoveredEntityId === tag.entityId) {
                      hoverEntity(null);
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    selectEntity(tag.entityId!);
                  }}
                />
              )}
            </g>
          );
        })}
      </svg>

      {/* Crisp Native-Pixel Floating Spatial Label Cards */}
      {tags.map((tag) => (
        <div
          key={tag.id}
          className="spatial-tag-wrap"
          data-selected="false"
          ref={(el) => {
            if (el) {
              if (!el.dataset.tagMounted) {
                el.style.opacity = '0';
                el.dataset.tagMounted = '1';
              }
              domNodeMap.set(tag.id, el);
            } else {
              domNodeMap.delete(tag.id);
            }
          }}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            zIndex: tag.zIndex + 2,
            pointerEvents: 'none',
            willChange: 'transform',
          }}
        >
          {tag.content}
        </div>
      ))}
    </div>
  );
};
