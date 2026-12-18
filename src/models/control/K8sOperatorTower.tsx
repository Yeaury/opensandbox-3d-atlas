import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps } from '../../primitives/ArchShell';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
} from '../../theme/materials';

export type K8sOperatorTowerProps = BaseModelProps;

// Stepped side-mounted scheduling status bar specs (mirrored left: BatchSandbox, right: Pool)
const SIDE_BARS = [
  { dx: 1.24, height: 0.56, depth: 1.38 },
  { dx: 1.5, height: 0.44, depth: 1.22 },
  { dx: 1.76, height: 0.34, depth: 1.04 },
  { dx: 2.0, height: 0.24, depth: 0.86 },
];

/**
 * OSB Kubernetes Operator (`osb-k8s-operator`, size [4.4, 1.3, 2.2]).
 * Compact container orchestration control tower: stepped chamfered anodized console,
 * top twin tilted counter-rotating reconciliation halo rings, and side-mounted stepped
 * BatchSandbox / Pool scheduling status bars.
 */
export const K8sOperatorTower: React.FC<K8sOperatorTowerProps> = (baseProps) => {
  const { size, dimmed = false, scenarioActive = false } = baseProps;
  const [, h] = size;

  const outerHaloRef = useRef<THREE.Group>(null);
  const innerHaloRef = useRef<THREE.Group>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const barLedRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const orbitPhaseRef = useRef(0);

  // Flush at local y = -h / 2 (-0.65), top <= +0.65
  const plinthH = 0.2;
  const deckTopY = -h / 2 + plinthH; // -0.45
  const haloCenterY = 0.34; // outer r=0.60 tilted 0.38 rad -> max y ≈ 0.34 + 0.22 + 0.04 = +0.60 <= +0.65

  useFrame(({ clock }, rawDelta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(rawDelta, 0.05);

    const speed = scenarioActive ? 1.25 : 0.42;
    orbitPhaseRef.current += dt * speed;

    // Slowly counter-tilting & counter-rotating twin reconciliation halo rings
    if (outerHaloRef.current) {
      outerHaloRef.current.rotation.y = orbitPhaseRef.current;
      outerHaloRef.current.rotation.x = 0.34 + Math.sin(t * 0.9) * 0.08;
      outerHaloRef.current.rotation.z = 0.16 * Math.cos(t * 0.7);
    }
    if (innerHaloRef.current) {
      innerHaloRef.current.rotation.y = -orbitPhaseRef.current * 1.35;
      innerHaloRef.current.rotation.x = -0.38 + Math.cos(t * 1.05) * 0.08;
      innerHaloRef.current.rotation.z = -0.18 * Math.sin(t * 0.8);
    }

    if (beaconMatRef.current) {
      beaconMatRef.current.emissiveIntensity = dimmed
        ? 0.06
        : scenarioActive
          ? 1.85 + Math.sin(t * 5.4) * 0.45
          : 0.92;
    }

    // Sequential scheduling wave across BatchSandbox (left) and Pool (right) bars
    for (let i = 0; i < SIDE_BARS.length * 2; i++) {
      const mat = barLedRefs.current[i];
      if (!mat) continue;
      if (dimmed) {
        mat.emissiveIntensity = 0.05;
        continue;
      }
      const stepIdx = i % SIDE_BARS.length;
      const wave = 0.5 + 0.5 * Math.sin(t * (scenarioActive ? 5.6 : 1.9) - stepIdx * 0.8);
      mat.emissiveIntensity = (scenarioActive ? 0.75 : 0.38) + wave * (scenarioActive ? 1.2 : 0.36);
    }
  });

  return (
    <ArchShell {...baseProps} plinthHeight={plinthH} bevelRadius={0.06}>
      {(state) => {
        const { tokens, cat, isHighlighted, interaction } = state;
        const primaryCol = cat.primary;
        const poolCol = tokens.categories.vm.primary;

        return (
          <group>
            {/* ===================== STEPPED CHAMFERED ANODIZED CONTROL CONSOLE ===================== */}
            {/* Mid stepped turret console deck */}
            <RoundedBox
              args={[2.14, 0.24, 1.66]}
              radius={0.05}
              smoothness={3}
              position={[0, deckTopY + 0.12, 0]}
              castShadow={!dimmed}
              receiveShadow
              {...interaction}
            >
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'base',
                  highlighted: isHighlighted,
                  accentColor: primaryCol,
                  dimmed,
                })}
              />
              {isHighlighted && !dimmed && <Edges scale={1.003} threshold={22} color={primaryCol} />}
            </RoundedBox>

            {/* Upper octagonal control tower cupola */}
            <mesh
              position={[0, deckTopY + 0.4, 0]}
              rotation={[0, Math.PI / 8, 0]}
              castShadow={!dimmed}
              receiveShadow
              {...interaction}
            >
              <cylinderGeometry args={[0.64, 0.84, 0.34, 8]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'base',
                  highlighted: isHighlighted,
                  accentColor: primaryCol,
                  dimmed,
                })}
              />
            </mesh>

            {/* Brushed collar ring crowning the tower cupola */}
            <mesh
              position={[0, deckTopY + 0.585, 0]}
              rotation={[0, Math.PI / 8, 0]}
              castShadow={!dimmed}
            >
              <cylinderGeometry args={[0.52, 0.62, 0.05, 8]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
              />
            </mesh>

            {/* Translucent frosted-glass beacon cupola + central luminous core */}
            <mesh position={[0, haloCenterY - 0.04, 0]} {...interaction}>
              <cylinderGeometry args={[0.26, 0.34, 0.28, 8]} />
              <meshPhysicalMaterial
                {...frostedGlassProps(tokens, {
                  highlighted: isHighlighted,
                  accentColor: primaryCol,
                  opacity: 0.42,
                  dimmed,
                })}
              />
            </mesh>
            <mesh position={[0, haloCenterY - 0.02, 0]} raycast={() => null}>
              <cylinderGeometry args={[0.11, 0.13, 0.24, 8]} />
              <meshStandardMaterial
                ref={beaconMatRef}
                {...accentEmissiveProps(tokens, primaryCol, { active: isHighlighted, dimmed })}
              />
            </mesh>

            {/* ===================== TOP TWIN TILTED RECONCILIATION HALO RINGS ===================== */}
            {/* Outer brushed + accent halo ring */}
            <group ref={outerHaloRef} position={[0, haloCenterY, 0]} rotation={[0.34, 0, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow={!dimmed} {...interaction}>
                <torusGeometry args={[0.6, 0.036, 12, 36]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'brushed',
                    highlighted: isHighlighted,
                    accentColor: primaryCol,
                    dimmed,
                  })}
                />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                <torusGeometry args={[0.54, 0.016, 8, 36]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, primaryCol, {
                    active: isHighlighted || scenarioActive,
                    dimmed,
                  })}
                />
              </mesh>
            </group>

            {/* Inner counter-tilted reconciliation halo ring */}
            <group ref={innerHaloRef} position={[0, haloCenterY, 0]} rotation={[-0.38, 0, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow={!dimmed} {...interaction}>
                <torusGeometry args={[0.42, 0.028, 12, 32]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })}
                />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                <torusGeometry args={[0.38, 0.014, 8, 32]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, poolCol, {
                    active: isHighlighted || scenarioActive,
                    dimmed,
                  })}
                />
              </mesh>
            </group>

            {/* ===================== STEPPED BATCHSANDBOX / POOL SCHEDULING BARS ===================== */}
            {SIDE_BARS.map((bar, idx) => (
              <React.Fragment key={idx}>
                {/* Left wing: BatchSandbox stepped scheduling bar */}
                <group position={[-bar.dx, deckTopY + bar.height / 2, 0]}>
                  <RoundedBox
                    args={[0.2, bar.height, bar.depth]}
                    radius={0.03}
                    smoothness={2}
                    castShadow={!dimmed}
                    receiveShadow
                    {...interaction}
                  >
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, {
                        variant: idx % 2 === 0 ? 'base' : 'dark',
                        highlighted: isHighlighted,
                        accentColor: primaryCol,
                        dimmed,
                      })}
                    />
                  </RoundedBox>
                  <mesh position={[0, bar.height / 2 + 0.014, 0]} raycast={() => null}>
                    <boxGeometry args={[0.11, 0.028, bar.depth - 0.14]} />
                    <meshStandardMaterial
                      ref={(el) => {
                        barLedRefs.current[idx] = el;
                      }}
                      {...accentEmissiveProps(tokens, primaryCol, {
                        active: isHighlighted || scenarioActive,
                        dimmed,
                      })}
                    />
                  </mesh>
                </group>

                {/* Right wing: Warm Pool stepped readiness bar */}
                <group position={[bar.dx, deckTopY + bar.height / 2, 0]}>
                  <RoundedBox
                    args={[0.2, bar.height, bar.depth]}
                    radius={0.03}
                    smoothness={2}
                    castShadow={!dimmed}
                    receiveShadow
                    {...interaction}
                  >
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, {
                        variant: idx % 2 === 0 ? 'base' : 'dark',
                        highlighted: isHighlighted,
                        accentColor: poolCol,
                        dimmed,
                      })}
                    />
                  </RoundedBox>
                  <mesh position={[0, bar.height / 2 + 0.014, 0]} raycast={() => null}>
                    <boxGeometry args={[0.11, 0.028, bar.depth - 0.14]} />
                    <meshStandardMaterial
                      ref={(el) => {
                        barLedRefs.current[SIDE_BARS.length + idx] = el;
                      }}
                      {...accentEmissiveProps(tokens, poolCol, {
                        active: isHighlighted || scenarioActive,
                        dimmed,
                      })}
                    />
                  </mesh>
                </group>
              </React.Fragment>
            ))}
          </group>
        );
      }}
    </ArchShell>
  );
};
