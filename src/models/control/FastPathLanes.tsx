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

export type FastPathLanesProps = BaseModelProps;

const LANE_X = [-1.42, 0, 1.42];
const MATRIX_CELLS: Array<{ row: number; col: number; x: number; y: number }> = [
  { row: 0, col: 0, x: -0.92, y: 0.26 },
  { row: 0, col: 1, x: 0, y: 0.26 },
  { row: 0, col: 2, x: 0.92, y: 0.26 },
  { row: 1, col: 0, x: -0.92, y: 0 },
  { row: 1, col: 1, x: 0, y: 0 },
  { row: 1, col: 2, x: 0.92, y: 0 },
  { row: 2, col: 0, x: -0.92, y: -0.26 },
  { row: 2, col: 1, x: 0, y: -0.26 },
  { row: 2, col: 2, x: 0.92, y: -0.26 },
];

/**
 * FSB FastPath (`fsb-fastpath`, size [5.0, 1.9, 2.8]).
 * Triple parallel high-speed aerodynamic optical splitter ("Multi-Active Fast Lane"):
 * 3 elevated shrouded racing optical channels with fast sweeping photon darts,
 * front parallel intake light grille, and raised rear Top-K Pool Selection 3x3 LED matrix.
 */
export const FastPathLanes: React.FC<FastPathLanesProps> = (baseProps) => {
  const { size, dimmed = false, scenarioActive = false } = baseProps;
  const [w, h, d] = size;

  const dartRefs = useRef<Array<THREE.Mesh | null>>([]);
  const railMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const matrixMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);

  // Flush at local y = -h / 2 (-0.95), top <= +0.95
  const plinthH = 0.26;
  const deckTopY = -h / 2 + plinthH; // -0.69
  const laneLen = 2.02;
  const laneZCenter = 0.22; // spans z ∈ [-0.79, +1.23]
  const laneDeckY = deckTopY + 0.34; // -0.35

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // Fast-sweeping racing light darts along the 3 parallel optical channels (2 per lane)
    const speed = scenarioActive ? 2.45 : 0.88;
    for (let lIdx = 0; lIdx < LANE_X.length; lIdx++) {
      for (let dIdx = 0; dIdx < 2; dIdx++) {
        const mesh = dartRefs.current[lIdx * 2 + dIdx];
        if (!mesh) continue;
        const frac = (t * speed + lIdx * 0.29 + dIdx * 0.5) % 1;
        // Sweep front-to-back along lane
        mesh.position.z = laneZCenter - laneLen * 0.45 + frac * (laneLen * 0.9);
      }

      const railMat = railMatRefs.current[lIdx];
      if (railMat) {
        railMat.emissiveIntensity = dimmed
          ? 0.05
          : scenarioActive
            ? 1.55 + Math.sin(t * 7.5 - lIdx * 1.2) * 0.45
            : 0.72;
      }
    }

    // Dynamic Top-K Pool Selection Matrix (3x3 micro-LED grid, 3 active winners highlighted)
    const activePhase = Math.floor(t * (scenarioActive ? 2.8 : 0.75)) % 3;
    for (let i = 0; i < MATRIX_CELLS.length; i++) {
      const mat = matrixMatRefs.current[i];
      if (!mat) continue;
      if (dimmed) {
        mat.emissiveIntensity = 0.05;
        continue;
      }
      const { row, col } = MATRIX_CELLS[i];
      const isWinner = (row + col) % 3 === activePhase;
      if (isWinner) {
        mat.emissiveIntensity = scenarioActive
          ? 2.1 + Math.sin(t * 8.0) * 0.4
          : 1.25;
      } else {
        mat.emissiveIntensity = scenarioActive ? 0.48 : 0.24;
      }
    }
  });

  return (
    <ArchShell {...baseProps} plinthHeight={plinthH} bevelRadius={0.08}>
      {(state) => {
        const { tokens, cat, isHighlighted, interaction } = state;
        const laneCol = cat.primary;
        const winnerCol = tokens.categories.vm.primary;

        return (
          <group>
            {/* ===================== FRONT PARALLEL INTAKE LIGHT GRILLE ===================== */}
            <group position={[0, deckTopY + 0.16, d / 2 - 0.16]}>
              <RoundedBox
                args={[w - 0.42, 0.3, 0.24]}
                radius={0.04}
                smoothness={2}
                castShadow={!dimmed}
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
                />
              </RoundedBox>
              {/* 3 aligned illuminated intake louver slats matching the 3 fast lanes */}
              {LANE_X.map((lx, idx) => (
                <group key={idx} position={[lx, 0, 0.125]}>
                  {[-0.065, 0, 0.065].map((sy, sIdx) => (
                    <mesh key={sIdx} position={[0, sy, 0]} raycast={() => null}>
                      <boxGeometry args={[0.92, 0.024, 0.022]} />
                      <meshStandardMaterial
                        {...accentEmissiveProps(tokens, laneCol, {
                          active: isHighlighted || scenarioActive,
                          dimmed,
                        })}
                      />
                    </mesh>
                  ))}
                </group>
              ))}
            </group>

            {/* ===================== 3 PARALLEL AERODYNAMIC OPTICAL CHANNELS ===================== */}
            {LANE_X.map((lx, lIdx) => (
              <group key={lIdx} position={[lx, 0, 0]}>
                {/* Twin aerodynamic support piers elevating the channel */}
                {[-0.48, 0.72].map((pz, pIdx) => (
                  <mesh
                    key={pIdx}
                    position={[0, deckTopY + 0.14, pz]}
                    castShadow={!dimmed}
                    {...interaction}
                  >
                    <boxGeometry args={[0.72, 0.28, 0.22]} />
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
                    />
                  </mesh>
                ))}

                {/* Main aerodynamic channel spine */}
                <RoundedBox
                  args={[0.96, 0.18, laneLen]}
                  radius={0.045}
                  smoothness={2}
                  position={[0, laneDeckY, laneZCenter]}
                  castShadow={!dimmed}
                  receiveShadow
                  {...interaction}
                >
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, {
                      variant: 'base',
                      highlighted: isHighlighted,
                      accentColor: laneCol,
                      dimmed,
                    })}
                  />
                  {isHighlighted && !dimmed && <Edges scale={1.003} threshold={22} color={laneCol} />}
                </RoundedBox>

                {/* Twin canted brushed-metal aerodynamic shroud cowlings flanking the channel */}
                {[-0.44, 0.44].map((sx, sIdx) => (
                  <RoundedBox
                    key={sIdx}
                    args={[0.14, 0.3, laneLen - 0.08]}
                    radius={0.03}
                    smoothness={2}
                    position={[sx, laneDeckY + 0.16, laneZCenter]}
                    rotation={[0, 0, sIdx === 0 ? -0.24 : 0.24]}
                    castShadow={!dimmed}
                    {...interaction}
                  >
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                    />
                  </RoundedBox>
                ))}

                {/* Recessed frosted-glass optical canopy over the racing rail */}
                <mesh position={[0, laneDeckY + 0.18, laneZCenter]} raycast={() => null}>
                  <boxGeometry args={[0.62, 0.12, laneLen - 0.12]} />
                  <meshPhysicalMaterial
                    {...frostedGlassProps(tokens, {
                      highlighted: isHighlighted || scenarioActive,
                      accentColor: laneCol,
                      opacity: 0.3,
                      dimmed,
                    })}
                  />
                </mesh>

                {/* Glowing racing optical rail along channel crest */}
                <mesh position={[0, laneDeckY + 0.14, laneZCenter]} raycast={() => null}>
                  <boxGeometry args={[0.14, 0.04, laneLen - 0.16]} />
                  <meshStandardMaterial
                    ref={(el) => {
                      railMatRefs.current[lIdx] = el;
                    }}
                    {...accentEmissiveProps(tokens, laneCol, {
                      active: isHighlighted || scenarioActive,
                      dimmed,
                    })}
                  />
                </mesh>

                {/* 2 Fast-sweeping photon racing darts per channel */}
                {!dimmed &&
                  [0, 1].map((dIdx) => (
                    <mesh
                      key={dIdx}
                      ref={(el) => {
                        dartRefs.current[lIdx * 2 + dIdx] = el;
                      }}
                      position={[0, laneDeckY + 0.22, laneZCenter]}
                      raycast={() => null}
                    >
                      <boxGeometry args={[0.16, 0.055, 0.34]} />
                      <meshStandardMaterial
                        {...accentEmissiveProps(tokens, '#67e8f9', {
                          active: true,
                          intensity: scenarioActive ? 2.45 : 1.15,
                        })}
                      />
                    </mesh>
                  ))}
              </group>
            ))}

            {/* ===================== RAISED REAR TOP-K POOL SELECTION MATRIX ===================== */}
            <group position={[0, 0.24, -1.04]} rotation={[-0.12, 0, 0]}>
              {/* Sculpted anodized backboard bridge spanning all 3 lanes */}
              <RoundedBox
                args={[w - 0.52, 1.18, 0.42]}
                radius={0.06}
                smoothness={3}
                castShadow={!dimmed}
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'base',
                    highlighted: isHighlighted,
                    accentColor: laneCol,
                    dimmed,
                  })}
                />
                {isHighlighted && !dimmed && <Edges scale={1.003} threshold={22} color={laneCol} />}
              </RoundedBox>

              {/* Brushed-metal top spoiler crest */}
              <RoundedBox
                args={[w - 0.92, 0.1, 0.48]}
                radius={0.03}
                smoothness={2}
                position={[0, 0.62, 0.02]}
                castShadow={!dimmed}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                />
              </RoundedBox>

              {/* Recessed dark matrix housing */}
              <mesh position={[0, 0.04, 0.2]}>
                <boxGeometry args={[3.16, 0.9, 0.05]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
                />
              </mesh>

              {/* 3x3 Glowing Top-K Pool Selection Micro-LED Grid */}
              {MATRIX_CELLS.map((cell, idx) => (
                <group key={idx} position={[cell.x, cell.y + 0.04, 0.235]}>
                  <mesh>
                    <boxGeometry args={[0.72, 0.18, 0.028]} />
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                    />
                  </mesh>
                  <mesh position={[0, 0, 0.02]} raycast={() => null}>
                    <boxGeometry args={[0.62, 0.12, 0.02]} />
                    <meshStandardMaterial
                      ref={(el) => {
                        matrixMatRefs.current[idx] = el;
                      }}
                      {...accentEmissiveProps(
                        tokens,
                        (cell.row + cell.col) % 2 === 0 ? laneCol : winnerCol,
                        { active: isHighlighted || scenarioActive, dimmed },
                      )}
                    />
                  </mesh>
                </group>
              ))}
            </group>
          </group>
        );
      }}
    </ArchShell>
  );
};
