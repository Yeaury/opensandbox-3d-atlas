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
  /** 'arc' = graceful parabolic arc for long spans; 'orthogonal' = rounded 90-deg industrial bus */
  mode?: 'arc' | 'orthogonal';
  category: EntityCategory;
  arcHeight?: number;
  active?: boolean;
  dimmed?: boolean;
  bidirectional?: boolean;
  pulseCount?: number;
  speed?: number;
  radius?: number;
}

/**
 * Builds a crisp industrial rounded-corner polyline curve from ordered 3D vertices
 * so orthogonal buses never droop or cut diagonally through decks/hardware.
 */
function buildOrthogonalRoundedCurve(points: THREE.Vector3[], cornerRadius = 0.22): THREE.Curve<THREE.Vector3> {
  if (points.length <= 2) {
    return new THREE.LineCurve3(points[0], points[points.length - 1]);
  }

  const path = new THREE.CurvePath<THREE.Vector3>();
  let cursor = points[0].clone();

  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];

    const vIn = curr.clone().sub(prev);
    const vOut = next.clone().sub(curr);
    const lenIn = vIn.length();
    const lenOut = vOut.length();
    if (lenIn < 1e-4 || lenOut < 1e-4) continue;

    const r = Math.min(cornerRadius, lenIn * 0.42, lenOut * 0.42);
    const beforeCorner = curr.clone().addScaledVector(vIn.normalize(), -r);
    const afterCorner = curr.clone().addScaledVector(vOut.normalize(), r);

    if (cursor.distanceTo(beforeCorner) > 1e-4) {
      path.add(new THREE.LineCurve3(cursor.clone(), beforeCorner));
    }
    path.add(new THREE.QuadraticBezierCurve3(beforeCorner, curr.clone(), afterCorner));
    cursor = afterCorner;
  }

  const last = points[points.length - 1];
  if (cursor.distanceTo(last) > 1e-4) {
    path.add(new THREE.LineCurve3(cursor.clone(), last.clone()));
  }

  return path;
}

export const DataConduit: React.FC<DataConduitProps> = ({
  from,
  to,
  waypoints,
  mode = 'arc',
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

    if (mode === 'orthogonal') {
      let pts: THREE.Vector3[];
      if (waypoints && waypoints.length > 0) {
        pts = [start, ...waypoints.map((p) => new THREE.Vector3(p[0], p[1], p[2])), end];
      } else {
        // Automatic 3-segment stepped industrial bus (vertical rise/drop -> horizontal -> vertical)
        const midY = arcHeight !== 0 ? Math.max(fy, ty) + Math.abs(arcHeight) * 0.35 : (fy + ty) * 0.5;
        pts = [
          start,
          new THREE.Vector3(fx, midY, fz),
          new THREE.Vector3(tx, midY, tz),
          end,
        ];
      }
      c = buildOrthogonalRoundedCurve(pts, 0.22);
    } else if (waypoints && waypoints.length > 0) {
      const pts = [start, ...waypoints.map((p) => new THREE.Vector3(p[0], p[1], p[2])), end];
      c = buildOrthogonalRoundedCurve(pts, 0.26);
    } else {
      const mid = start.clone().lerp(end, 0.5);
      mid.y += arcHeight;
      c = new THREE.QuadraticBezierCurve3(start, mid, end);
    }

    const segments = mode === 'orthogonal' || (waypoints && waypoints.length > 0) ? 48 : 36;
    const geo = new THREE.TubeGeometry(c, segments, active ? radius * 1.4 : radius, 8, false);
    return { curve: c, tubeGeo: geo };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fx, fy, fz, tx, ty, tz, waypointsKey, arcHeight, active, radius, mode]);

  // E-01: always dispose previous TubeGeometry to prevent GPU memory leaks
  useEffect(() => {
    return () => {
      tubeGeo.dispose();
    };
  }, [tubeGeo]);

  const pulseRefs = useRef<Array<THREE.Mesh | null>>([]);
  const tempPos = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }) => {
    const elapsed = clock.getElapsedTime() * speed * (active ? 1.5 : 0.65);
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
          color={active ? cat.primary : theme === 'light' ? '#52647d' : tokens.scene.wireBase}
          emissive={cat.primary}
          emissiveIntensity={active ? (theme === 'dark' ? 1.3 : 0.55) : theme === 'light' ? 0.14 : 0.06}
          transparent
          opacity={dimmed ? 0.08 : active ? 0.94 : theme === 'dark' ? 0.36 : 0.66}
          roughness={0.28}
        />
      </mesh>

      {Array.from({ length: maxPulses }).map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            pulseRefs.current[idx] = el;
          }}
        >
          <sphereGeometry args={[active ? radius * 3.0 : radius * 2.05, 10, 10]} />
          <meshStandardMaterial
            color={cat.primary}
            emissive={cat.primary}
            emissiveIntensity={active ? (theme === 'dark' ? 2.4 : 0.95) : theme === 'light' ? 0.65 : 0.8}
            roughness={0.15}
          />
        </mesh>
      ))}
    </group>
  );
};
