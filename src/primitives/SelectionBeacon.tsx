import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useAppStore } from '../store/useAppStore';

export interface SelectionBeaconProps {
  /** Hardware footprint dimensions [w, h, d] */
  size: [number, number, number];
  /** Semantic category accent color */
  color: string;
  /** Whether the entity is currently selected */
  active: boolean;
  /** Optional local offset relative to parent group */
  position?: [number, number, number];
}

/* Module-cached soft radial studio underglow texture (zero per-render allocations) */
let cachedUnderglowTex: THREE.CanvasTexture | null = null;

function getUnderglowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedUnderglowTex) return cachedUnderglowTex;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.78)');
  grad.addColorStop(0.42, 'rgba(255, 255, 255, 0.42)');
  grad.addColorStop(0.72, 'rgba(255, 255, 255, 0.12)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedUnderglowTex = tex;
  return tex;
}

function appendRoundedRectPath(
  path: THREE.Shape | THREE.Path,
  hw: number,
  hd: number,
  r: number,
) {
  const cr = Math.max(0.02, Math.min(r, hw * 0.9, hd * 0.9));
  path.moveTo(-hw + cr, -hd);
  path.lineTo(hw - cr, -hd);
  path.quadraticCurveTo(hw, -hd, hw, -hd + cr);
  path.lineTo(hw, hd - cr);
  path.quadraticCurveTo(hw, hd, hw - cr, hd);
  path.lineTo(-hw + cr, hd);
  path.quadraticCurveTo(-hw, hd, -hw, hd - cr);
  path.lineTo(-hw, -hd + cr);
  path.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);
}

function createRoundedContourGeometry(
  w: number,
  d: number,
  thickness: number,
): THREE.ShapeGeometry {
  const outerHw = w / 2;
  const outerHd = d / 2;
  const radius = Math.min(0.28, Math.min(w, d) * 0.16);

  const outer = new THREE.Shape();
  appendRoundedRectPath(outer, outerHw, outerHd, radius);

  const innerHw = Math.max(0.05, outerHw - thickness);
  const innerHd = Math.max(0.05, outerHd - thickness);
  const inner = new THREE.Path();
  appendRoundedRectPath(inner, innerHw, innerHd, Math.max(0.02, radius - thickness * 0.7));
  outer.holes.push(inner);

  const geo = new THREE.ShapeGeometry(outer, 10);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Refined Non-Obstructive 3D Selection Showcase (Apple / Spline / Architectural Twin style):
 * Zero plastic bounding boxes or vertical cages! Instead uses:
 * 1. Smooth radial studio underglow pad flush on the floor plane underneath the hardware
 * 2. Razor-thin rounded-rectangle floor contour line + gentle outward floor ripple wave
 * 3. Localized low-range PBR point light casting real specular sheen onto the selected hardware
 */
export const SelectionBeacon: React.FC<SelectionBeaconProps> = ({
  size,
  color,
  active,
  position = [0, 0, 0],
}) => {
  const theme = useAppStore((s) => s.theme);
  const isDark = theme === 'dark';

  const rippleRef = useRef<THREE.Mesh>(null);
  const rippleMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const contourMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const underglowMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const [w, h, d] = size;
  const floorY = -h / 2 + 0.014;
  const pad = Math.min(0.22, Math.max(0.1, Math.min(w, d) * 0.06));
  const ringW = w + pad * 2;
  const ringD = d + pad * 2;
  const strokeW = Math.min(0.065, Math.max(0.032, Math.min(ringW, ringD) * 0.022));

  const underglowTex = useMemo(() => (active ? getUnderglowTexture() : null), [active]);

  const contourGeo = useMemo(() => {
    if (!active) return null;
    return createRoundedContourGeometry(ringW, ringD, strokeW);
  }, [active, ringW, ringD, strokeW]);

  useEffect(() => {
    return () => {
      contourGeo?.dispose();
    };
  }, [contourGeo]);

  useFrame(({ clock }) => {
    if (!active) return;
    const t = clock.getElapsedTime();
    const phase = (t * 0.62) % 1;
    const breath = 0.5 + 0.5 * Math.sin(t * 3.4);

    if (rippleRef.current) {
      const s = 1 + phase * 0.16;
      rippleRef.current.scale.set(s, 1, s);
    }
    if (rippleMatRef.current) {
      // Ease-out fade so the floor ripple feels silky and never harsh
      const fade = Math.pow(1 - phase, 1.5);
      rippleMatRef.current.opacity = fade * (isDark ? 0.68 : 0.56);
    }
    if (contourMatRef.current) {
      contourMatRef.current.opacity = (isDark ? 0.78 : 0.72) + breath * 0.18;
    }
    if (underglowMatRef.current) {
      underglowMatRef.current.opacity = (isDark ? 0.48 : 0.34) + breath * 0.1;
    }
  });

  if (!active || !contourGeo) return null;

  const lightRange = Math.max(3.6, Math.max(w, d) * 2.2);

  return (
    <group position={position} raycast={() => null}>
      {/* 1. Soft studio radial underglow pad strictly flush on floor plane */}
      {underglowTex && (
        <mesh position={[0, floorY, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <planeGeometry args={[ringW * 1.42, ringD * 1.42]} />
          <meshBasicMaterial
            ref={underglowMatRef}
            map={underglowTex}
            color={color}
            transparent
            opacity={isDark ? 0.52 : 0.36}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      )}

      {/* 2. Precision hairline rounded-rect base contour hugging the hardware footprint */}
      <mesh geometry={contourGeo} position={[0, floorY + 0.008, 0]} raycast={() => null}>
        <meshBasicMaterial
          ref={contourMatRef}
          color={color}
          transparent
          opacity={0.85}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* 3. Single delicate expanding floor sonar ripple */}
      <mesh
        ref={rippleRef}
        geometry={contourGeo}
        position={[0, floorY + 0.012, 0]}
        raycast={() => null}
      >
        <meshBasicMaterial
          ref={rippleMatRef}
          color={color}
          transparent
          opacity={0.5}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* 4. Localized PBR rim point light casting genuine subtle accent sheen onto the selected hardware */}
      <pointLight
        position={[0, h * 0.55 + 0.5, d * 0.25]}
        color={color}
        intensity={isDark ? 3.2 : 1.7}
        distance={lightRange}
        decay={2}
      />
    </group>
  );
};
