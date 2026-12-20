import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SpatialTag } from '../../primitives/SpatialTag';
import { useEntityModelState } from '../../primitives/ArchShell';
import { SelectionBeacon } from '../../primitives/SelectionBeacon';
import { PadlockRelief } from '../../primitives/SvgRelief';
import type { ThemeTokens } from '../../theme/tokens';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
} from '../../theme/materials';

export interface LaserJailerCageProps {
  position: [number, number, number];
  size: [number, number, number];
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

/**
 * Deck 02 Left: Ultra-Fine Laser Jailer Cage (`jailer-cage`).
 * Replaces obstructing thick beams with micro-gauge cylindrical corner posts (r = 0.032),
 * razor-thin translucent crimson laser perimeter wires (r = 0.014), non-blocking faint
 * protective glass envelope, and 4 sculpted 3D <PadlockRelief /> corner locks so the
 * inner Firecracker VMM Flame Core remains 100% unobstructed and clickable.
 */
export const LaserJailerCage: React.FC<LaserJailerCageProps> = ({
  position,
  size,
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const { cat, isSelected, isHighlighted, interaction } = useEntityModelState(
    'jailer-cage',
    'security',
    scenarioActive,
  );
  const isDark = tokens.mode === 'dark';
  const [w, h, d] = size;

  // Seat cage cleanly above Deck 02 top (-0.23) without Z-fighting
  const visualH = Math.max(0.8, h - 0.13);
  const centerYOffset = 0.075;

  const laserMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const activeRef = useRef(scenarioActive);
  activeRef.current = scenarioActive;
  const highlightedRef = useRef(isHighlighted);
  highlightedRef.current = isHighlighted;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const intensity = activeRef.current
      ? 1.55 + Math.sin(t * 4.5) * 0.55
      : highlightedRef.current
        ? 1.25
        : 0.65;
    const finalIntensity = isDark ? intensity : intensity * 0.4;
    for (let i = 0; i < laserMatRefs.current.length; i++) {
      const m = laserMatRefs.current[i];
      if (m) m.emissiveIntensity = finalIntensity;
    }
  });

  const beamColor = isHighlighted ? cat.primary : cat.edge;
  const cornerCoords: Array<[number, number, number]> = [
    [-w / 2 + 0.05, -d / 2 + 0.05, (-3 * Math.PI) / 4],
    [w / 2 - 0.05, -d / 2 + 0.05, (3 * Math.PI) / 4],
    [-w / 2 + 0.05, d / 2 - 0.05, -Math.PI / 4],
    [w / 2 - 0.05, d / 2 - 0.05, Math.PI / 4],
  ];

  // Top, mid, and bottom razor-thin laser perimeter wire heights
  const wireTiers = [-visualH / 2 + 0.05, 0, visualH / 2 - 0.05];
  let matIdx = 0;

  return (
    <group position={[position[0], position[1] + centerYOffset, position[2]]}>
      {/* Faint non-blocking protective glass envelope (clicks pass straight through to Firecracker VMM) */}
      <mesh raycast={() => null}>
        <boxGeometry args={[w, visualH, d]} />
        <meshPhysicalMaterial
          {...frostedGlassProps(tokens, {
            highlighted: isHighlighted,
            accentColor: cat.primary,
            opacity: isHighlighted ? (isDark ? 0.08 : 0.11) : isDark ? 0.035 : 0.055,
          })}
        />
      </mesh>

      {/* 4 ultra-fine machined cylindrical corner posts (r = 0.032) + mounting collets */}
      {cornerCoords.map(([px, pz], idx) => (
        <group key={`post-${idx}`} position={[px, 0, pz]} {...interaction}>
          <mesh>
            <cylinderGeometry args={[0.032, 0.032, visualH, 12]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'brushed',
                highlighted: isHighlighted,
                accentColor: cat.primary,
              })}
            />
          </mesh>
          {/* Precision base & top titanium collets */}
          {[-visualH / 2 + 0.03, visualH / 2 - 0.03].map((cy, cIdx) => (
            <mesh key={cIdx} position={[0, cy, 0]}>
              <cylinderGeometry args={[0.058, 0.058, 0.055, 12]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Razor-thin translucent crimson laser perimeter wires (bottom / mid / top) */}
      {wireTiers.map((wy, tIdx) => {
        const isMid = tIdx === 1;
        const wireRadius = isMid ? 0.011 : 0.014;
        const wireOpacity = isMid
          ? isHighlighted
            ? 0.72
            : 0.42
          : isHighlighted
            ? 0.94
            : 0.72;

        return (
          <group key={`tier-${tIdx}`} position={[0, wy, 0]}>
            {/* Front & back X-laser wires */}
            {[-d / 2 + 0.05, d / 2 - 0.05].map((rz, zIdx) => {
              const refIndex = matIdx++;
              return (
                <mesh
                  key={`x-${zIdx}`}
                  position={[0, 0, rz]}
                  rotation={[0, 0, Math.PI / 2]}
                  {...interaction}
                >
                  <cylinderGeometry args={[wireRadius, wireRadius, w - 0.1, 8]} />
                  <meshStandardMaterial
                    ref={(el) => {
                      laserMatRefs.current[refIndex] = el;
                    }}
                    {...accentEmissiveProps(tokens, beamColor, {
                      active: isHighlighted,
                      transparent: true,
                      opacity: wireOpacity,
                    })}
                  />
                </mesh>
              );
            })}

            {/* Left & right Z-laser wires */}
            {[-w / 2 + 0.05, w / 2 - 0.05].map((rx, xIdx) => {
              const refIndex = matIdx++;
              return (
                <mesh
                  key={`z-${xIdx}`}
                  position={[rx, 0, 0]}
                  rotation={[Math.PI / 2, 0, 0]}
                  {...interaction}
                >
                  <cylinderGeometry args={[wireRadius, wireRadius, d - 0.1, 8]} />
                  <meshStandardMaterial
                    ref={(el) => {
                      laserMatRefs.current[refIndex] = el;
                    }}
                    {...accentEmissiveProps(tokens, beamColor, {
                      active: isHighlighted,
                      transparent: true,
                      opacity: wireOpacity,
                    })}
                  />
                </mesh>
              );
            })}
          </group>
        );
      })}

      {/* 4 Sculpted 3D <PadlockRelief /> Security Locks mounted at the 4 upper corners */}
      {cornerCoords.map(([px, pz, rotY], idx) => (
        <group
          key={`padlock-${idx}`}
          position={[px, visualH / 2 + 0.08, pz]}
          rotation={[0, rotY, 0]}
          {...interaction}
        >
          <PadlockRelief
            tokens={tokens}
            color={cat.primary}
            scale={0.62}
            active={isHighlighted}
          />
        </group>
      ))}

      <SelectionBeacon size={[w, visualH, d]} color={beamColor} active={isSelected} />

      {/* Floating SpatialTag pinned to front-left corner padlock with CAD leader */}
      {showLabels && (
        <SpatialTag
          position={[-w / 2 - 0.85, visualH / 2 + 0.08, d / 2 + 0.15]}
          anchorPosition={[-w / 2 + 0.04, visualH / 2 - 0.02, d / 2 - 0.04]}
          accentColor={beamColor}
          highlighted={isHighlighted}
          entityId="jailer-cage"
          scope="deck2"
          zIndex={isHighlighted ? 20 : 12}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${beamColor}`,
              color: tokens.scene.labelText,
              transform: isHighlighted ? 'scale(1.06)' : 'scale(1)',
            }}
          >
            <div className="spatial-label-title" style={{ color: cat.primary }}>
              Jailer Cage
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              chroot · seccomp · netns · cgroup
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};
