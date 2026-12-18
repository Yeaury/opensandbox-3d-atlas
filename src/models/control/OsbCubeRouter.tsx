import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps } from '../../primitives/ArchShell';
import { OpenSandboxCubeLogo } from '../../primitives/SvgRelief';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
} from '../../theme/materials';

export interface OsbCubeRouterProps extends BaseModelProps {
  activeBranch?: 'k8s' | 'fastpath' | 'both' | 'none';
}

interface ChannelSegment {
  cx: number;
  cz: number;
  len: number;
  rotY: number;
}

function makeSegment(x0: number, z0: number, x1: number, z1: number): ChannelSegment {
  const dx = x1 - x0;
  const dz = z1 - z0;
  return {
    cx: (x0 + x1) * 0.5,
    cz: (z0 + z1) * 0.5,
    len: Math.hypot(dx, dz),
    rotY: Math.atan2(dx, dz),
  };
}

// Y-splitter coordinates on the top deck:
// Trunk enters from front-left, forks cleanly left (K8s/Container) and right (FSB FastPath).
const TRUNK_START: [number, number] = [-0.92, 1.34];
const JUNCTION_PT: [number, number] = [0.0, 0.14];
const LEFT_BRANCH_END: [number, number] = [-1.88, -1.24];
const RIGHT_BRANCH_END: [number, number] = [1.88, -1.24];

const TRUNK_SEG = makeSegment(TRUNK_START[0], TRUNK_START[1], JUNCTION_PT[0], JUNCTION_PT[1]);
const LEFT_SEG = makeSegment(JUNCTION_PT[0], JUNCTION_PT[1], LEFT_BRANCH_END[0], LEFT_BRANCH_END[1]);
const RIGHT_SEG = makeSegment(JUNCTION_PT[0], JUNCTION_PT[1], RIGHT_BRANCH_END[0], RIGHT_BRANCH_END[1]);

const FIN_OFFSETS = [-1.18, -0.7, -0.22, 0.26, 0.74, 1.22];

/**
 * OpenSandbox Server (`osb-server`, size [5.0, 2.0, 3.8]).
 * Sculpted multi-tier anodized router deck with embedded frosted-glass Y-splitter
 * dual-branch optical channels and a gently hovering 3D OpenSandbox hexagonal cube emblem.
 */
export const OsbCubeRouter: React.FC<OsbCubeRouterProps> = ({
  activeBranch,
  ...baseProps
}) => {
  const { size, dimmed = false, scenarioActive = false } = baseProps;
  const [w, h, d] = size;

  const cubeGroupRef = useRef<THREE.Group>(null);
  const haloRingRef = useRef<THREE.MeshStandardMaterial>(null);
  const trunkPulseRef = useRef<THREE.Mesh>(null);
  const leftPulseRef = useRef<THREE.Mesh>(null);
  const rightPulseRef = useRef<THREE.Mesh>(null);
  const leftStripMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rightStripMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const effectiveBranch = activeBranch ?? (scenarioActive ? 'both' : 'none');
  const k8sActive = effectiveBranch === 'k8s' || effectiveBranch === 'both';
  const fastpathActive = effectiveBranch === 'fastpath' || effectiveBranch === 'both';
  const anyBranchActive = k8sActive || fastpathActive;

  // Vertical layout anchored flush at local y = -h / 2 (-1.0)
  const plinthH = 0.34;
  const deckH = 0.21;
  const deckCenterY = -h / 2 + plinthH + deckH / 2; // -0.555
  const deckTopY = -h / 2 + plinthH + deckH; // -0.45 (total base height = 0.55)
  const channelY = deckTopY + 0.012;
  const pedestalH = 0.14;
  const pedestalCenterY = deckTopY + pedestalH / 2; // -0.38
  const cubeBaseY = deckTopY + pedestalH + 0.62; // +0.31 (clean hover inside [-1.0, +1.0])

  const branchColors = useMemo(
    () => ({
      k8s: '#38bdf8',
      fastpath: '#f59e0b',
    }),
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // Gentle floating & breathing hover of the OpenSandbox 3D hexagonal cube
    if (cubeGroupRef.current) {
      const bobAmp = scenarioActive ? 0.045 : 0.028;
      cubeGroupRef.current.position.y = cubeBaseY + Math.sin(t * 2.1) * bobAmp;
      cubeGroupRef.current.rotation.y = 0.25 + Math.sin(t * 0.9) * 0.08;
    }

    if (haloRingRef.current) {
      haloRingRef.current.emissiveIntensity = dimmed
        ? 0.06
        : anyBranchActive
          ? 1.5 + Math.sin(t * 4.5) * 0.45
          : 0.65 + Math.sin(t * 2.0) * 0.15;
    }

    // Traveling optical pulse along trunk -> Y-junction
    if (trunkPulseRef.current) {
      const p = (t * (anyBranchActive ? 1.15 : 0.42)) % 1;
      trunkPulseRef.current.position.x = TRUNK_START[0] + (JUNCTION_PT[0] - TRUNK_START[0]) * p;
      trunkPulseRef.current.position.z = TRUNK_START[1] + (JUNCTION_PT[1] - TRUNK_START[1]) * p;
    }

    // Left branch (K8s/Container path) pulse
    if (leftPulseRef.current) {
      const p = (t * (k8sActive ? 1.35 : 0.42) + 0.5) % 1;
      leftPulseRef.current.position.x = JUNCTION_PT[0] + (LEFT_BRANCH_END[0] - JUNCTION_PT[0]) * p;
      leftPulseRef.current.position.z = JUNCTION_PT[1] + (LEFT_BRANCH_END[1] - JUNCTION_PT[1]) * p;
    }

    // Right branch (FSB FastPath) pulse
    if (rightPulseRef.current) {
      const p = (t * (fastpathActive ? 1.35 : 0.42) + 0.5) % 1;
      rightPulseRef.current.position.x = JUNCTION_PT[0] + (RIGHT_BRANCH_END[0] - JUNCTION_PT[0]) * p;
      rightPulseRef.current.position.z = JUNCTION_PT[1] + (RIGHT_BRANCH_END[1] - JUNCTION_PT[1]) * p;
    }

    if (leftStripMatRef.current) {
      leftStripMatRef.current.emissiveIntensity = dimmed
        ? 0.05
        : k8sActive
          ? 1.55 + Math.sin(t * 6.0) * 0.4
          : 0.45;
    }
    if (rightStripMatRef.current) {
      rightStripMatRef.current.emissiveIntensity = dimmed
        ? 0.05
        : fastpathActive
          ? 1.65 + Math.sin(t * 6.0 + 1.2) * 0.4
          : 0.45;
    }
  });

  return (
    <ArchShell {...baseProps} plinthHeight={plinthH} bevelRadius={0.07}>
      {(state) => {
        const { tokens, cat, isHighlighted, interaction } = state;
        const k8sCol = tokens.mode === 'dark' ? branchColors.k8s : '#0284c7';
        const fpCol = tokens.mode === 'dark' ? branchColors.fastpath : '#d97706';

        return (
          <group>
            {/* Upper chamfered anodized router deck (forms sculpted 0.55-tall base) */}
            <RoundedBox
              args={[w - 0.24, deckH, d - 0.24]}
              radius={0.055}
              smoothness={3}
              position={[0, deckCenterY, 0]}
              castShadow={!dimmed}
              receiveShadow
              {...interaction}
            >
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'base',
                  highlighted: isHighlighted,
                  accentColor: cat.primary,
                  dimmed,
                })}
              />
              {isHighlighted && !dimmed && <Edges scale={1.003} threshold={22} color={cat.primary} />}
            </RoundedBox>

            {/* Machined side heatsink fins along left & right flanks */}
            {FIN_OFFSETS.map((fz, i) => (
              <React.Fragment key={i}>
                <mesh
                  position={[-w / 2 + 0.09, deckCenterY, fz]}
                  castShadow={!dimmed}
                  {...interaction}
                >
                  <boxGeometry args={[0.14, deckH * 0.72, 0.16]} />
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                  />
                </mesh>
                <mesh
                  position={[w / 2 - 0.09, deckCenterY, fz]}
                  castShadow={!dimmed}
                  {...interaction}
                >
                  <boxGeometry args={[0.14, deckH * 0.72, 0.16]} />
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                  />
                </mesh>
              </React.Fragment>
            ))}

            {/* ===================== Y-SHAPED OPTICAL SPLITTER CHANNELS ===================== */}
            {/* Trunk channel (front-left -> center junction) */}
            <group position={[TRUNK_SEG.cx, channelY, TRUNK_SEG.cz]} rotation={[0, TRUNK_SEG.rotY, 0]}>
              <mesh>
                <boxGeometry args={[0.38, 0.04, TRUNK_SEG.len]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
              </mesh>
              <mesh position={[0, 0.022, 0]} raycast={() => null}>
                <boxGeometry args={[0.1, 0.018, TRUNK_SEG.len - 0.06]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, cat.primary, {
                    active: anyBranchActive || isHighlighted,
                    dimmed,
                  })}
                />
              </mesh>
              <mesh position={[0, 0.036, 0]} raycast={() => null}>
                <boxGeometry args={[0.32, 0.022, TRUNK_SEG.len]} />
                <meshPhysicalMaterial
                  {...frostedGlassProps(tokens, {
                    highlighted: anyBranchActive || isHighlighted,
                    accentColor: cat.primary,
                    opacity: 0.34,
                    dimmed,
                  })}
                />
              </mesh>
            </group>

            {/* Left branch channel (Y-junction -> K8s / Container path) */}
            <group position={[LEFT_SEG.cx, channelY, LEFT_SEG.cz]} rotation={[0, LEFT_SEG.rotY, 0]}>
              <mesh>
                <boxGeometry args={[0.34, 0.04, LEFT_SEG.len]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
              </mesh>
              <mesh position={[0, 0.022, 0]} raycast={() => null}>
                <boxGeometry args={[0.09, 0.018, LEFT_SEG.len - 0.06]} />
                <meshStandardMaterial
                  ref={leftStripMatRef}
                  {...accentEmissiveProps(tokens, k8sCol, {
                    active: k8sActive || isHighlighted,
                    dimmed,
                  })}
                />
              </mesh>
              <mesh position={[0, 0.036, 0]} raycast={() => null}>
                <boxGeometry args={[0.28, 0.022, LEFT_SEG.len]} />
                <meshPhysicalMaterial
                  {...frostedGlassProps(tokens, {
                    highlighted: k8sActive,
                    accentColor: k8sCol,
                    opacity: 0.34,
                    dimmed,
                  })}
                />
              </mesh>
            </group>

            {/* Right branch channel (Y-junction -> FSB FastPath) */}
            <group position={[RIGHT_SEG.cx, channelY, RIGHT_SEG.cz]} rotation={[0, RIGHT_SEG.rotY, 0]}>
              <mesh>
                <boxGeometry args={[0.34, 0.04, RIGHT_SEG.len]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
              </mesh>
              <mesh position={[0, 0.022, 0]} raycast={() => null}>
                <boxGeometry args={[0.09, 0.018, RIGHT_SEG.len - 0.06]} />
                <meshStandardMaterial
                  ref={rightStripMatRef}
                  {...accentEmissiveProps(tokens, fpCol, {
                    active: fastpathActive || isHighlighted,
                    dimmed,
                  })}
                />
              </mesh>
              <mesh position={[0, 0.036, 0]} raycast={() => null}>
                <boxGeometry args={[0.28, 0.022, RIGHT_SEG.len]} />
                <meshPhysicalMaterial
                  {...frostedGlassProps(tokens, {
                    highlighted: fastpathActive,
                    accentColor: fpCol,
                    opacity: 0.34,
                    dimmed,
                  })}
                />
              </mesh>
            </group>

            {/* Terminal optical couplers at trunk intake and both branch exits */}
            {[
              { pos: TRUNK_START, col: cat.primary, active: anyBranchActive || isHighlighted },
              { pos: LEFT_BRANCH_END, col: k8sCol, active: k8sActive || isHighlighted },
              { pos: RIGHT_BRANCH_END, col: fpCol, active: fastpathActive || isHighlighted },
            ].map((node, idx) => (
              <group key={idx} position={[node.pos[0], deckTopY + 0.055, node.pos[1]]}>
                <mesh castShadow={!dimmed}>
                  <cylinderGeometry args={[0.17, 0.21, 0.11, 6]} />
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                  />
                </mesh>
                <mesh position={[0, 0.062, 0]} raycast={() => null}>
                  <cylinderGeometry args={[0.085, 0.085, 0.025, 6]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, node.col, { active: node.active, dimmed })}
                  />
                </mesh>
              </group>
            ))}

            {/* Animated optical photon pulses gliding along the Y-channels */}
            {!dimmed && (
              <>
                <mesh
                  ref={trunkPulseRef}
                  position={[TRUNK_START[0], channelY + 0.048, TRUNK_START[1]]}
                  raycast={() => null}
                >
                  <sphereGeometry args={[anyBranchActive ? 0.075 : 0.052, 10, 10]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, cat.primary, { active: true, intensity: 1.9 })}
                  />
                </mesh>
                <mesh
                  ref={leftPulseRef}
                  position={[JUNCTION_PT[0], channelY + 0.048, JUNCTION_PT[1]]}
                  raycast={() => null}
                >
                  <sphereGeometry args={[k8sActive ? 0.075 : 0.046, 10, 10]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, k8sCol, {
                      active: k8sActive,
                      intensity: k8sActive ? 1.95 : 0.7,
                    })}
                  />
                </mesh>
                <mesh
                  ref={rightPulseRef}
                  position={[JUNCTION_PT[0], channelY + 0.048, JUNCTION_PT[1]]}
                  raycast={() => null}
                >
                  <sphereGeometry args={[fastpathActive ? 0.075 : 0.046, 10, 10]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, fpCol, {
                      active: fastpathActive,
                      intensity: fastpathActive ? 2.0 : 0.7,
                    })}
                  />
                </mesh>
              </>
            )}

            {/* ===================== TRANSLUCENT GLASS PEDESTAL AT Y-JUNCTION ===================== */}
            <group position={[JUNCTION_PT[0], pedestalCenterY, JUNCTION_PT[1]]}>
              {/* Machined lower brushed collar */}
              <mesh position={[0, -pedestalH / 2 + 0.022, 0]} castShadow={!dimmed} {...interaction}>
                <cylinderGeometry args={[0.72, 0.78, 0.044, 6]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                />
              </mesh>
              {/* Frosted glass hexagonal plinth */}
              <mesh castShadow={!dimmed} {...interaction}>
                <cylinderGeometry args={[0.62, 0.68, pedestalH, 6]} />
                <meshPhysicalMaterial
                  {...frostedGlassProps(tokens, {
                    highlighted: isHighlighted,
                    accentColor: cat.primary,
                    opacity: 0.36,
                    dimmed,
                  })}
                />
              </mesh>
              {/* Luminous emitter ring under floating cube */}
              <mesh position={[0, pedestalH / 2 + 0.008, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                <torusGeometry args={[0.48, 0.024, 10, 6]} />
                <meshStandardMaterial
                  ref={haloRingRef}
                  {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted, dimmed })}
                />
              </mesh>
            </group>

            {/* ===================== FLOATING OPENSANDBOX 3D HEXAGONAL CUBE ===================== */}
            <group
              ref={cubeGroupRef}
              position={[JUNCTION_PT[0], cubeBaseY, JUNCTION_PT[1]]}
              rotation={[-0.18, 0.25, 0]}
              {...interaction}
            >
              <OpenSandboxCubeLogo
                tokens={tokens}
                scale={0.72}
                active={isHighlighted || anyBranchActive}
                dimmed={dimmed}
              />
            </group>
          </group>
        );
      }}
    </ArchShell>
  );
};
