import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { EntityCategory } from '../schema/types';
import { THEME_TOKENS } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';

export interface DataConduitProps {
  from: [number, number, number];
  to: [number, number, number];
  /** Optional intermediate 3D waypoints for clean orthogonal/perimeter routing without piercing decks */
  waypoints?: Array<[number, number, number]>;
  category: EntityCategory;
  arcHeight?: number;
  active?: boolean;
  dimmed?: boolean;
  bidirectional?: boolean;
  pulseCount?: number;
  speed?: number;
  radius?: number;
}

export const DataConduit: React.FC<DataConduitProps> = ({
  from,
  to,
  waypoints,
  category,
  arcHeight = 1.6,
  active = false,
  dimmed = false,
  bidirectional = false,
  pulseCount = 3,
  speed = 0.45,
  radius = 0.045,
}) => {
  const theme = useAppStore((s) => s.theme);
  const tokens = THEME_TOKENS[theme];
  const cat = tokens.categories[category];

  const [fx, fy, fz] = from;
  const [tx, ty, tz] = to;
  const waypointsKey = waypoints ? waypoints.map((p) => `${p[0]},${p[1]},${p[2]}`).join('|') : '';

  const { curve, tubeGeo } = useMemo(() => {
    const start = new THREE.Vector3(fx, fy, fz);
    const end = new THREE.Vector3(tx, ty, tz);
    let c: THREE.Curve<THREE.Vector3>;

    if (waypoints && waypoints.length > 0) {
      const pts = [start, ...waypoints.map((p) => new THREE.Vector3(p[0], p[1], p[2])), end];
      c = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.2);
    } else {
      const mid = start.clone().lerp(end, 0.5);
      mid.y += arcHeight;
      c = new THREE.QuadraticBezierCurve3(start, mid, end);
    }

    const segments = waypoints && waypoints.length > 0 ? 44 : 36;
    const geo = new THREE.TubeGeometry(c, segments, active ? radius * 1.45 : radius, 8, false);
    return { curve: c, tubeGeo: geo };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fx, fy, fz, tx, ty, tz, waypointsKey, arcHeight, active, radius]);

  // E-01 fix: always dispose previous TubeGeometry to prevent GPU memory leaks
  useEffect(() => {
    return () => {
      tubeGeo.dispose();
    };
  }, [tubeGeo]);

  const pulseRefs = useRef<Array<THREE.Mesh | null>>([]);
  const tempPos = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }) => {
    const elapsed = clock.getElapsedTime() * speed * (active ? 1.5 : 0.7);
    const count = active ? Math.max(pulseCount, 4) : Math.min(pulseCount, 2);

    for (let i = 0; i < pulseRefs.current.length; i++) {
      const m = pulseRefs.current[i];
      if (!m) continue;
      if (dimmed || i >= count) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      let t = (elapsed + i / count) % 1;
      if (bidirectional && i % 2 === 1) {
        t = 1 - t;
      }
      curve.getPoint(t, tempPos);
      m.position.copy(tempPos);
    }
  });

  const maxPulses = Math.max(pulseCount, 4);

  return (
    <group>
      <mesh geometry={tubeGeo}>
        <meshStandardMaterial
          color={active ? cat.primary : tokens.scene.wireBase}
          emissive={cat.primary}
          emissiveIntensity={active ? (theme === 'dark' ? 1.2 : 0.45) : 0.08}
          transparent
          opacity={dimmed ? 0.1 : active ? 0.92 : theme === 'dark' ? 0.42 : 0.5}
          roughness={0.3}
        />
      </mesh>

      {Array.from({ length: maxPulses }).map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            pulseRefs.current[idx] = el;
          }}
        >
          <sphereGeometry args={[active ? radius * 3.1 : radius * 2.1, 10, 10]} />
          <meshStandardMaterial
            color={cat.primary}
            emissive={cat.primary}
            emissiveIntensity={active ? (theme === 'dark' ? 2.4 : 0.9) : 0.9}
            roughness={0.15}
          />
        </mesh>
      ))}
    </group>
  );
};
