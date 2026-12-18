import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps } from '../../primitives/ArchShell';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
} from '../../theme/materials';

export interface ArtifactSilosProps extends BaseModelProps {
  uploading?: boolean;
}

interface SiloSpec {
  key: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  fillRatio: number;
  phase: number;
}

// Three staggered cylindrical S3 storage silos occupying the left/rear zone
const SILOS: SiloSpec[] = [
  { key: 'silo-a', x: -1.28, z: -1.52, radius: 0.6, height: 1.88, fillRatio: 0.78, phase: 0.0 },
  { key: 'silo-b', x: 0.16, z: -1.78, radius: 0.54, height: 1.66, fillRatio: 0.62, phase: 0.34 },
  { key: 'silo-c', x: -1.32, z: 0.04, radius: 0.52, height: 1.48, fillRatio: 0.86, phase: 0.68 },
];

const CARTRIDGE_LEVELS = [0.22, 0.58, 0.94, 1.3];

/**
 * S3 / OCI Artifact Registry & Template Builder (`artifact-registry`, size [4.6, 2.2, 5.4]).
 * Left/rear: 3 staggered LatheGeometry S3 storage silos with reinforcing ribs, domed caps,
 * recessed level sight-windows, and rising charging light rings.
 * Right/front: 4-tier OCI image cartridge shelf tower beside a compact Template Builder
 * glass furnace bay with animated build progress bar and top Manifest Commit Lock LED.
 */
export const ArtifactSilos: React.FC<ArtifactSilosProps> = ({
  uploading = false,
  ...baseProps
}) => {
  const { size, dimmed = false, scenarioActive = false } = baseProps;
  const [, h] = size;

  const ringMeshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const progressBarRef = useRef<THREE.Mesh>(null);
  const commitLedMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const cartridgeLedRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);

  const isTransferring = uploading || scenarioActive;

  // Shared normalized LatheGeometry for the 3 cylindrical S3 silos (disposed on unmount)
  const siloGeometry = useMemo(() => {
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.0),
      // Flanged base collar
      new THREE.Vector2(1.1, 0.0),
      new THREE.Vector2(1.1, 0.055),
      new THREE.Vector2(1.06, 0.075),
      new THREE.Vector2(1.0, 0.09),
      // Tank wall up to 1st reinforcing rib
      new THREE.Vector2(1.0, 0.3),
      new THREE.Vector2(1.075, 0.32),
      new THREE.Vector2(1.075, 0.36),
      new THREE.Vector2(1.0, 0.38),
      // Tank wall up to 2nd reinforcing rib
      new THREE.Vector2(1.0, 0.6),
      new THREE.Vector2(1.075, 0.62),
      new THREE.Vector2(1.075, 0.66),
      new THREE.Vector2(1.0, 0.68),
      // Upper wall to dome shoulder
      new THREE.Vector2(1.0, 0.78),
    ];

    // Smooth elliptical domed top cap
    const domeSteps = 8;
    for (let i = 1; i <= domeSteps; i++) {
      const a = (i / domeSteps) * (Math.PI / 2);
      const r = Math.max(0.2, Math.cos(a));
      const y = 0.78 + Math.sin(a) * 0.18;
      pts.push(new THREE.Vector2(r, y));
    }
    // Top pressure vent cap
    pts.push(new THREE.Vector2(0.22, 0.965));
    pts.push(new THREE.Vector2(0.22, 1.0));
    pts.push(new THREE.Vector2(0.005, 1.0));

    const geo = new THREE.LatheGeometry(pts, 28);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      siloGeometry.dispose();
    };
  }, [siloGeometry]);

  // Vertical layout anchored flush at local y = -h / 2 (-1.10)
  const plinthH = 0.22;
  const deckTopY = -h / 2 + plinthH; // -0.88

  // Furnace bay inner progress bar dimensions
  const progressMaxW = 1.98;
  const progressLeftX = -progressMaxW / 2;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // Animate charging light rings upward along all 3 S3 silos when uploading or scenarioActive
    for (let sIdx = 0; sIdx < SILOS.length; sIdx++) {
      const silo = SILOS[sIdx];
      const travelMin = deckTopY + silo.height * 0.12;
      const travelSpan = silo.height * 0.64;

      for (let rIdx = 0; rIdx < 2; rIdx++) {
        const mesh = ringMeshRefs.current[sIdx * 2 + rIdx];
        if (!mesh) continue;
        if (isTransferring) {
          const frac = (t * 0.62 + silo.phase + rIdx * 0.5) % 1;
          mesh.position.y = travelMin + frac * travelSpan;
        } else {
          // Calmly anchored near the 2 reinforcing ribs when idle
          mesh.position.y = deckTopY + silo.height * (rIdx === 0 ? 0.34 : 0.64);
        }
      }
    }

    // Animated horizontal build progress LED bar inside the Template Builder furnace chamber
    if (progressBarRef.current) {
      const frac = isTransferring
        ? 0.12 + ((t * 0.58) % 1) * 0.88
        : 0.62 + Math.sin(t * 1.4) * 0.08;
      progressBarRef.current.scale.x = frac;
      progressBarRef.current.position.x = progressLeftX + (progressMaxW * frac) * 0.5;
    }

    // Top Manifest Commit Lock LED pulse
    if (commitLedMatRef.current) {
      if (dimmed) {
        commitLedMatRef.current.emissiveIntensity = 0.06;
      } else if (isTransferring) {
        const commitPulse = (t * 0.58) % 1 > 0.78 ? 2.4 : 1.05 + Math.sin(t * 6.0) * 0.35;
        commitLedMatRef.current.emissiveIntensity = commitPulse;
      } else {
        commitLedMatRef.current.emissiveIntensity = 0.95 + Math.sin(t * 2.0) * 0.2;
      }
    }

    // Gentle staggered pulse on the 4 stacked OCI image cartridge trays
    for (let i = 0; i < CARTRIDGE_LEVELS.length; i++) {
      const mat = cartridgeLedRefs.current[i];
      if (!mat) continue;
      if (dimmed) {
        mat.emissiveIntensity = 0.05;
      } else {
        const wave = 0.5 + 0.5 * Math.sin(t * (isTransferring ? 5.2 : 1.8) - i * 0.85);
        mat.emissiveIntensity = (isTransferring ? 0.75 : 0.38) + wave * (isTransferring ? 1.1 : 0.32);
      }
    }
  });

  return (
    <ArchShell {...baseProps} plinthHeight={plinthH} bevelRadius={0.07}>
      {(state) => {
        const { tokens, cat, isHighlighted, interaction } = state;
        const amberCol = cat.primary;
        const ociCol = tokens.categories.control.primary;
        const commitCol = tokens.status.healthy;

        return (
          <group>
            {/* ===================== LEFT/REAR: 3 STAGGERED S3 STORAGE SILOS ===================== */}
            {SILOS.map((silo, sIdx) => {
              const sightH = silo.height * 0.52;
              const sightCenterY = deckTopY + silo.height * 0.44;
              return (
                <group key={silo.key}>
                  {/* LatheGeometry cylindrical tank body with base flange, 2 ribs & dome cap */}
                  <mesh
                    geometry={siloGeometry}
                    position={[silo.x, deckTopY, silo.z]}
                    scale={[silo.radius, silo.height, silo.radius]}
                    castShadow={!dimmed}
                    receiveShadow
                    {...interaction}
                  >
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, {
                        variant: sIdx === 0 ? 'base' : 'brushed',
                        highlighted: isHighlighted,
                        accentColor: amberCol,
                        dimmed,
                      })}
                    />
                  </mesh>

                  {/* Vertical recessed level sight-window facing +Z camera */}
                  <group position={[silo.x, sightCenterY, silo.z + silo.radius * 0.96]}>
                    <mesh castShadow={!dimmed}>
                      <boxGeometry args={[0.16, sightH + 0.08, 0.07]} />
                      <meshPhysicalMaterial
                        {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
                      />
                    </mesh>
                    {/* Glowing S3 fill column */}
                    <mesh
                      position={[0, -sightH * (1 - silo.fillRatio) * 0.5, 0.032]}
                      raycast={() => null}
                    >
                      <boxGeometry args={[0.085, sightH * silo.fillRatio, 0.025]} />
                      <meshStandardMaterial
                        {...accentEmissiveProps(tokens, amberCol, {
                          active: isHighlighted || isTransferring,
                          dimmed,
                        })}
                      />
                    </mesh>
                  </group>

                  {/* Twin charging light rings encircling the silo */}
                  {!dimmed &&
                    [0, 1].map((rIdx) => (
                      <mesh
                        key={rIdx}
                        ref={(el) => {
                          ringMeshRefs.current[sIdx * 2 + rIdx] = el;
                        }}
                        position={[
                          silo.x,
                          deckTopY + silo.height * (rIdx === 0 ? 0.34 : 0.64),
                          silo.z,
                        ]}
                        rotation={[Math.PI / 2, 0, 0]}
                        raycast={() => null}
                      >
                        <torusGeometry args={[silo.radius * 1.08, 0.024, 8, 28]} />
                        <meshStandardMaterial
                          {...accentEmissiveProps(tokens, amberCol, {
                            active: isTransferring || isHighlighted,
                            intensity: isTransferring ? 1.8 : 0.62,
                          })}
                        />
                      </mesh>
                    ))}
                </group>
              );
            })}

            {/* Overhead brushed-metal manifold header pipe tying the 3 silos together */}
            <mesh
              position={[-0.56, deckTopY + 1.54, -1.65]}
              rotation={[0, -0.18, Math.PI / 2]}
              castShadow={!dimmed}
            >
              <cylinderGeometry args={[0.048, 0.048, 1.48, 12]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
              />
            </mesh>
            <mesh
              position={[-1.3, deckTopY + 1.38, -0.74]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow={!dimmed}
            >
              <cylinderGeometry args={[0.045, 0.045, 1.56, 12]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
              />
            </mesh>

            {/* ===================== RIGHT ZONE: 4-TIER OCI IMAGE CARTRIDGE SHELF TOWER ===================== */}
            <group position={[1.38, deckTopY, -0.45]}>
              {/* 4 slim anodized corner rack posts */}
              {[
                [-0.64, -0.76],
                [0.64, -0.76],
                [-0.64, 0.76],
                [0.64, 0.76],
              ].map(([px, pz], idx) => (
                <mesh key={idx} position={[px, 0.84, pz]} castShadow={!dimmed} {...interaction}>
                  <boxGeometry args={[0.1, 1.68, 0.1]} />
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
                  />
                </mesh>
              ))}

              {/* Top anodized shelf cap */}
              <RoundedBox
                args={[1.44, 0.1, 1.68]}
                radius={0.03}
                smoothness={2}
                position={[0, 1.66, 0]}
                castShadow={!dimmed}
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'base',
                    highlighted: isHighlighted,
                    accentColor: amberCol,
                    dimmed,
                  })}
                />
              </RoundedBox>

              {/* 4 Stacked chamfered OCI image disc/cartridge trays */}
              {CARTRIDGE_LEVELS.map((cy, idx) => (
                <group key={idx} position={[0, cy, 0]}>
                  {/* Chamfered cartridge tray */}
                  <RoundedBox
                    args={[1.22, 0.16, 1.42]}
                    radius={0.035}
                    smoothness={2}
                    castShadow={!dimmed}
                    receiveShadow
                    {...interaction}
                  >
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, {
                        variant: idx % 2 === 0 ? 'base' : 'brushed',
                        highlighted: isHighlighted,
                        accentColor: amberCol,
                        dimmed,
                      })}
                    />
                  </RoundedBox>
                  {/* Gold edge pull-tab on front face */}
                  <mesh position={[-0.34, 0, 0.73]}>
                    <boxGeometry args={[0.24, 0.055, 0.05]} />
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })}
                    />
                  </mesh>
                  {/* Recessed OCI layer status LED strip */}
                  <mesh position={[0.18, 0, 0.725]} raycast={() => null}>
                    <boxGeometry args={[0.52, 0.04, 0.024]} />
                    <meshStandardMaterial
                      ref={(el) => {
                        cartridgeLedRefs.current[idx] = el;
                      }}
                      {...accentEmissiveProps(tokens, idx < 2 ? amberCol : ociCol, {
                        active: isHighlighted || isTransferring,
                        dimmed,
                      })}
                    />
                  </mesh>
                </group>
              ))}
            </group>

            {/* ===================== FRONT ZONE: TEMPLATE BUILDER FURNACE BAY ===================== */}
            <group position={[0.48, deckTopY, 1.62]}>
              {/* Main anodized furnace lower body */}
              <RoundedBox
                args={[2.86, 0.24, 1.48]}
                radius={0.045}
                smoothness={2}
                position={[0, 0.12, 0]}
                castShadow={!dimmed}
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
                />
              </RoundedBox>

              {/* Left & right furnace structural end-caps + rear heat wall */}
              {[-1.28, 1.28].map((fx, idx) => (
                <RoundedBox
                  key={idx}
                  args={[0.28, 0.78, 1.44]}
                  radius={0.04}
                  smoothness={2}
                  position={[fx, 0.6, 0]}
                  castShadow={!dimmed}
                  {...interaction}
                >
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, {
                      variant: 'base',
                      highlighted: isHighlighted,
                      accentColor: amberCol,
                      dimmed,
                    })}
                  />
                </RoundedBox>
              ))}
              <mesh position={[0, 0.6, -0.58]} castShadow={!dimmed} {...interaction}>
                <boxGeometry args={[2.32, 0.74, 0.22]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
                />
              </mesh>

              {/* Top furnace crown hood */}
              <RoundedBox
                args={[2.84, 0.22, 1.46]}
                radius={0.045}
                smoothness={2}
                position={[0, 1.06, 0]}
                castShadow={!dimmed}
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'base',
                    highlighted: isHighlighted,
                    accentColor: amberCol,
                    dimmed,
                  })}
                />
                {isHighlighted && !dimmed && <Edges scale={1.003} threshold={22} color={amberCol} />}
              </RoundedBox>

              {/* Frosted-glass observation chamber front & top inset */}
              <mesh position={[0, 0.6, 0.14]} {...interaction}>
                <boxGeometry args={[2.24, 0.68, 1.16]} />
                <meshPhysicalMaterial
                  {...frostedGlassProps(tokens, {
                    highlighted: isHighlighted || isTransferring,
                    accentColor: amberCol,
                    opacity: 0.34,
                    dimmed,
                  })}
                />
                {!dimmed && <Edges threshold={20} color={tokens.materials.chamferEdge} />}
              </mesh>

              {/* Heated internal build platen */}
              <mesh position={[0, 0.34, 0.08]}>
                <boxGeometry args={[2.02, 0.07, 0.82]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                />
              </mesh>

              {/* Dark progress track + animated horizontal build progress LED bar */}
              <mesh position={[0, 0.56, 0.56]} raycast={() => null}>
                <boxGeometry args={[progressMaxW + 0.06, 0.13, 0.04]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
                />
              </mesh>
              <mesh
                ref={progressBarRef}
                position={[progressLeftX + progressMaxW * 0.3, 0.56, 0.59]}
                raycast={() => null}
              >
                <boxGeometry args={[progressMaxW, 0.08, 0.032]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, amberCol, {
                    active: true,
                    dimmed,
                    intensity: isTransferring ? 1.9 : 0.95,
                  })}
                />
              </mesh>

              {/* Top Manifest Commit Lock LED bezel & dome */}
              <group position={[0.78, 1.21, 0.12]}>
                <mesh castShadow={!dimmed}>
                  <cylinderGeometry args={[0.24, 0.28, 0.09, 16]} />
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                  />
                </mesh>
                <mesh position={[0, 0.075, 0]} raycast={() => null}>
                  <cylinderGeometry args={[0.15, 0.17, 0.09, 16]} />
                  <meshStandardMaterial
                    ref={commitLedMatRef}
                    {...accentEmissiveProps(tokens, commitCol, {
                      active: true,
                      dimmed,
                    })}
                  />
                </mesh>
              </group>
            </group>

            {/* Front-left compact pipeline valve manifold for visual balance */}
            <group position={[-1.54, deckTopY, 1.68]}>
              <RoundedBox
                args={[0.88, 0.44, 1.18]}
                radius={0.045}
                smoothness={2}
                position={[0, 0.22, 0]}
                castShadow={!dimmed}
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                />
              </RoundedBox>
              <mesh position={[0, 0.48, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.2, 0.035, 8, 20]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })}
                />
              </mesh>
            </group>
          </group>
        );
      }}
    </ArchShell>
  );
};
