import React, { useEffect, useId, useMemo, useRef, useSyncExternalStore } from 'react';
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
 * Pure R3F <-> React-DOM bridge for screen-space 3D labels:
 * - Inside <Canvas>, SpatialTag renders ONLY a pure Three.js <group> (no DOM nodes in R3F)
 * - Outside <Canvas>, SpatialTagLayer renders normal react-dom <div>s via useSyncExternalStore
 * - In useFrame, 3D-to-2D projection updates DOM transform directly via domNodeMap (0 React re-renders/frame)
 * - Zero Drei <Html> removeChild races in React 19, crisp 1:1 native pixel sizing, automatic HUD safe-zone culling
 */
const tagMap = new Map<string, RegisteredTag>();
const domNodeMap = new Map<string, HTMLDivElement>();
const listeners = new Set<() => void>();
let snapshotCache: RegisteredTag[] = [];

function emit() {
  snapshotCache = Array.from(tagMap.values());
  listeners.forEach((fn) => fn());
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
  const { camera, size } = useThree();
  const worldVec = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    if (!visible) {
      if (tagMap.delete(id)) emit();
      return;
    }
    tagMap.set(id, { id, zIndex, visible, content: children });
    emit();
  }, [id, visible, zIndex, children]);

  useEffect(() => {
    return () => {
      if (tagMap.delete(id)) emit();
    };
  }, [id]);

  useFrame(() => {
    const el = domNodeMap.get(id);
    const anchor = anchorRef.current;
    if (!el || !anchor) return;

    if (!visible) {
      el.style.opacity = '0';
      return;
    }

    anchor.getWorldPosition(worldVec);
    worldVec.project(camera);

    if (worldVec.z > 1 || worldVec.z < -1) {
      el.style.opacity = '0';
      return;
    }

    const x = (worldVec.x * 0.5 + 0.5) * size.width;
    const y = (-worldVec.y * 0.5 + 0.5) * size.height;

    const zen = useAppStore.getState().zenMode;
    const topMargin = zen ? 16 : 64;
    const bottomMargin = zen ? 16 : 48;

    if (x < 16 || x > size.width - 16 || y < topMargin || y > size.height - bottomMargin) {
      el.style.opacity = '0';
      return;
    }

    el.style.opacity = '1';
    el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`;
  });

  return <group ref={anchorRef} position={position} />;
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
            if (el) domNodeMap.set(tag.id, el);
            else domNodeMap.delete(tag.id);
          }}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            zIndex: tag.zIndex,
            opacity: 0,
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
