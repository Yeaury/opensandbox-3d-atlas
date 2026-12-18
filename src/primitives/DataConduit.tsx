import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { EntityCategory } from '../schema/types';
import { THEME_TOKENS } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';

export interface DataConduitProps {
  from: [number, number, number];
  to: [number, number, number];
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

  const { curve, tubeGeo } = useMemo(() => {
    const start = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const mid = start.clone().lerp(end, 0.5);
    mid.y += arcHeight;
    const c = new THREE.QuadraticBezierCurve3(start, mid, end);
    const geo = new THREE.TubeGeometry(c, 36, active ? radius * 1.45 : radius, 8, false);
    return { curve: c, tubeGeo: geo };
  }, [from, to, arcHeight, active, radius]);

  const pulseRefs = useRef<Array<THREE.Mesh | null>>([]);
  const tempPos = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }) => {
    const scenarioSpeed = useAppStore.getState().scenarioSpeed;
    const elapsed = clock.getElapsedTime() * speed * (active ? 1.5 * scenarioSpeed : 0.7);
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
