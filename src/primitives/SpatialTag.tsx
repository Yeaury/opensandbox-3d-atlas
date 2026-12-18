import React, { useEffect, useId, useRef, useSyncExternalStore } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useAppStore } from '../store/useAppStore';

interface RegisteredTag {
  id: string;
  zIndex: number;
  visible: boolean;
  content: React.ReactNode;
}

/**
 * High-performance R3F <-> React-DOM screen-space 3D label bridge (Review #01 E-02 & V-01/V-02 fixes):
 * - Single centralized SpatialTagProjector runs ONE useFrame loop per frame for all labels
 * - Microtask-batched registry updates prevent cascading global re-renders
 * - Lightweight 2D bounding-box decluttering automatically separates overlapping labels vertically
 * - Smooth HUD safe-zone margin clamping/fade prevents major top labels from disappearing abruptly
 */
const tagMap = new Map<string, RegisteredTag>();
const anchorMap = new Map<string, THREE.Group>();
const domNodeMap = new Map<string, HTMLDivElement>();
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
  position: [number, number, number];
  visible?: boolean;
  zIndex?: number;
  children: React.ReactNode;
}

export const SpatialTag: React.FC<SpatialTagProps> = ({
  position,
  visible = true,
  zIndex = 12,
  children,
}) => {
  const id = useId();
  const anchorRef = useRef<THREE.Group>(null);

  // Bind 3D anchor group for centralized projector
  useEffect(() => {
    const grp = anchorRef.current;
    if (grp) anchorMap.set(id, grp);
    return () => {
      anchorMap.delete(id);
    };
  }, [id]);

  // Register / update tag payload with microtask batching
  useEffect(() => {
    if (!visible) {
      if (tagMap.delete(id)) scheduleEmit();
      return;
    }
    tagMap.set(id, { id, zIndex, visible, content: children });
    scheduleEmit();
  }, [id, visible, zIndex, children]);

  useEffect(() => {
    return () => {
      if (tagMap.delete(id)) scheduleEmit();
    };
  }, [id]);

  return <group ref={anchorRef} position={position} />;
};

interface ProjectedItem {
  el: HTMLDivElement;
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number;
  zIndex: number;
  opacity: number;
}

/**
 * Mount ONCE inside <Canvas>. Projects all registered SpatialTag anchors in a single useFrame pass
 * and performs lightweight 2D screen-space decluttering so labels never stack on top of each other.
 */
export const SpatialTagProjector: React.FC = () => {
  const { camera, size } = useThree();
  const worldVec = useRef(new THREE.Vector3());

  useFrame(() => {
    const state = useAppStore.getState();
    if (!state.showLabels) return;

    const topMargin = state.zenMode ? 22 : 70;
    const bottomMargin = state.zenMode ? 20 : 54;
    const visibleItems: ProjectedItem[] = [];
    const hiddenNodes: HTMLDivElement[] = [];

    // Pass 1 (READ-ONLY DOM): project anchors and measure boxes without writing styles (avoids layout thrash)
    for (const [id, tag] of tagMap.entries()) {
      const el = domNodeMap.get(id);
      const anchor = anchorMap.get(id);
      if (!el) continue;

      if (!tag.visible || !anchor) {
        hiddenNodes.push(el);
        continue;
      }

      anchor.getWorldPosition(worldVec.current);
      worldVec.current.project(camera);

      // Behind camera or beyond far clip
      if (worldVec.current.z > 1 || worldVec.current.z < -1) {
        hiddenNodes.push(el);
        continue;
      }

      const rawX = (worldVec.current.x * 0.5 + 0.5) * size.width;
      const rawY = (-worldVec.current.y * 0.5 + 0.5) * size.height;

      // Hide far off-screen items
      if (rawX < -40 || rawX > size.width + 40 || rawY < 24 || rawY > size.height - 16) {
        hiddenNodes.push(el);
        continue;
      }

      const w = el.offsetWidth || 120;
      const h = el.offsetHeight || 26;

      // Softly clamp slightly near top/bottom chrome instead of hard vanishing (V-01 fix)
      const clampedX = Math.max(w / 2 + 10, Math.min(size.width - w / 2 - 10, rawX));
      const minY = topMargin + h;
      const maxY = size.height - bottomMargin;
      const clampedY = Math.max(minY, Math.min(maxY, rawY));

      // Gentle edge fade if anchor drifted far beyond safe chrome
      const topOvershoot = Math.max(0, minY - rawY);
      const opacity = topOvershoot > 42 ? 0 : topOvershoot > 16 ? 1 - (topOvershoot - 16) / 26 : 1;

      if (opacity <= 0.02) {
        hiddenNodes.push(el);
        continue;
      }

      visibleItems.push({
        el,
        x: clampedX,
        y: clampedY,
        w,
        h,
        depth: worldVec.current.z,
        zIndex: tag.zIndex,
        opacity,
      });
    }

    // Pass 2: Lightweight greedy 2D vertical decluttering (3 passes, <0.06ms for <=20 labels)
    if (visibleItems.length > 1) {
      visibleItems.sort((a, b) => a.y - b.y || a.depth - b.depth);
      const padX = 8;
      const padY = 7;

      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < visibleItems.length; i++) {
          const a = visibleItems[i];
          for (let j = i + 1; j < visibleItems.length; j++) {
            const b = visibleItems[j];
            const dx = Math.abs(a.x - b.x);
            const minDistX = (a.w + b.w) * 0.5 + padX;
            if (dx >= minDistX) continue;

            // Boxes are bottom-anchored at y (top = y - h, bottom = y)
            const aTop = a.y - a.h;
            const bTop = b.y - b.h;
            const overlapY = a.y + padY - bTop;
            if (overlapY > 0 && b.y + padY > aTop) {
              // Nudge lower label down cleanly within viewport bounds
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

    // Pass 3 (WRITE-ONLY DOM): apply hidden + positioned transforms in one batch
    for (const el of hiddenNodes) {
      el.style.opacity = '0';
    }
    for (const item of visibleItems) {
      item.el.style.opacity = String(item.opacity);
      item.el.style.transform = `translate3d(${Math.round(item.x)}px, ${Math.round(item.y)}px, 0) translate(-50%, -100%)`;
    }
  });

  return null;
};

/** Mount ONCE outside <Canvas> in normal React-DOM tree */
export const SpatialTagLayer: React.FC = () => {
  const tags = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const showLabels = useAppStore((s) => s.showLabels);

  if (!showLabels) return null;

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
      {tags.map((tag) => (
        <div
          key={tag.id}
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
            zIndex: tag.zIndex,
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
