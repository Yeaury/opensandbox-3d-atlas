import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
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

/**
 * Precision CAD 3D Selection Focus Beacon:
 * Renders zero meshes when inactive; when an entity is selected, surrounds its hardware footprint
 * with crisp glowing 3D corner reticle brackets, a soft translucent selection aura, and a breathing
 * ground radar pulse frame so the selected component pops immediately in both Light & Dark themes.
 */
export const SelectionBeacon: React.FC<SelectionBeaconProps> = ({
  size,
  color,
  active,
  position = [0, 0, 0],
}) => {
  const theme = useAppStore((s) => s.theme);
  const isDark = theme === 'dark';

  const pulseFrameRef = useRef<THREE.Group>(null);
  const pulseMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const auraMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const [w, h, d] = size;
  const pad = 0.14;
  const bw = w + pad * 2;
  const bh = Math.max(0.35, h + pad * 1.4);
  const bd = d + pad * 2;
  const baseY = -h / 2 + 0.03;

  // Build 8 corner L-reticle bar specs (horizontal X, Z & vertical Y arms at all 8 corners)
  const cornerArms = useMemo(() => {
    const lx = Math.min(0.42, bw * 0.22);
    const ly = Math.min(0.38, bh * 0.28);
    const lz = Math.min(0.42, bd * 0.22);
    const t = Math.min(0.055, Math.max(0.032, Math.min(bw, bd) * 0.022));

    const items: Array<{ pos: [number, number, number]; args: [number, number, number] }> = [];
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const cx = sx * (bw / 2);
          const cy = sy * (bh / 2);
          const cz = sz * (bd / 2);
          // X arm
          items.push({
            pos: [cx - sx * (lx / 2), cy, cz],
            args: [lx, t, t],
          });
          // Y arm
          items.push({
            pos: [cx, cy - sy * (ly / 2), cz],
            args: [t, ly, t],
          });
          // Z arm
          items.push({
            pos: [cx, cy, cz - sz * (lz / 2)],
            args: [t, t, lz],
          });
        }
      }
    }
    return items;
  }, [bw, bh, bd]);

  useFrame(({ clock }) => {
    if (!active) return;
    const t = clock.getElapsedTime();
    const phase = (t * 0.85) % 1;
    if (pulseFrameRef.current) {
      const s = 1 + phase * 0.16;
      pulseFrameRef.current.scale.set(s, 1, s);
    }
    if (pulseMatRef.current) {
      pulseMatRef.current.opacity = (1 - phase) * (isDark ? 0.85 : 0.72);
    }
    if (auraMatRef.current) {
      const breath = 0.5 + 0.5 * Math.sin(t * 4.0);
      auraMatRef.current.opacity = (isDark ? 0.09 : 0.085) + breath * 0.055;
    }
  });

  if (!active) return null;

  const barThickness = Math.min(0.07, Math.max(0.04, Math.min(bw, bd) * 0.024));

  return (
    <group position={position} raycast={() => null}>
      {/* Soft tinted translucent selection volume + crisp outer CAD edges */}
      <mesh raycast={() => null}>
        <boxGeometry args={[bw, bh, bd]} />
        <meshBasicMaterial
          ref={auraMatRef}
          color={color}
          transparent
          opacity={isDark ? 0.11 : 0.1}
          depthWrite={false}
        />
        <Edges color={color} threshold={15} />
      </mesh>

      {/* High-contrast 8-corner 3D CAD target reticle brackets */}
      {cornerArms.map((arm, idx) => (
        <mesh key={idx} position={arm.pos} raycast={() => null}>
          <boxGeometry args={arm.args} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
      ))}

      {/* Solid glowing base perimeter frame */}
      <group position={[0, baseY, 0]} raycast={() => null}>
        <mesh position={[0, 0, bd / 2]}>
          <boxGeometry args={[bw + barThickness, 0.035, barThickness]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, -bd / 2]}>
          <boxGeometry args={[bw + barThickness, 0.035, barThickness]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
        <mesh position={[-bw / 2, 0, 0]}>
          <boxGeometry args={[barThickness, 0.035, bd]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
        <mesh position={[bw / 2, 0, 0]}>
          <boxGeometry args={[barThickness, 0.035, bd]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
      </group>

      {/* Animated expanding radar pulse frame on floor plane */}
      <group ref={pulseFrameRef} position={[0, baseY + 0.008, 0]} raycast={() => null}>
        <mesh position={[0, 0, bd / 2]}>
          <boxGeometry args={[bw + barThickness * 1.4, 0.024, barThickness * 0.9]} />
          <meshBasicMaterial ref={pulseMatRef} color={color} transparent opacity={0.65} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, -bd / 2]}>
          <boxGeometry args={[bw + barThickness * 1.4, 0.024, barThickness * 0.9]} />
          <meshBasicMaterial color={color} transparent opacity={0.42} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh position={[-bw / 2, 0, 0]}>
          <boxGeometry args={[barThickness * 0.9, 0.024, bd]} />
          <meshBasicMaterial color={color} transparent opacity={0.42} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh position={[bw / 2, 0, 0]}>
          <boxGeometry args={[barThickness * 0.9, 0.024, bd]} />
          <meshBasicMaterial color={color} transparent opacity={0.42} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
};
