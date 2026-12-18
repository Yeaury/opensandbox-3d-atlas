import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps } from '../../primitives/ArchShell';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
  getSilkscreenTexture,
} from '../../theme/materials';

export type SdkConsoleProps = BaseModelProps;

// 5 distinct color-coded SDK language micro-chips housed in the front sloped dock
const LANG_CHIPS: Array<{ id: string; color: string; x: number }> = [
  { id: 'python', color: '#3b82f6', x: -1.48 },
  { id: 'typescript', color: '#06b6d4', x: -0.9 },
  { id: 'go', color: '#14b8a6', x: -0.32 },
  { id: 'kotlin', color: '#a855f7', x: 0.26 },
  { id: 'csharp', color: '#f59e0b', x: 0.84 },
];

/**
 * Developer Multi-Language SDK / CLI / MCP Terminal Console (`sdk-clients`, size [4.6, 1.4, 2.2]).
 * Chamfered desk plinth + 35°-tilted widescreen glass terminal monitor textured with
 * procedural `terminal-code` silkscreen + front sloped dock with 5 language micro-chips
 * (Python, TS, Go, Kotlin, C#) and CLI / MCP status port LEDs.
 */
export const SdkConsole: React.FC<SdkConsoleProps> = (baseProps) => {
  const { size, dimmed = false, scenarioActive = false } = baseProps;
  const [w, h] = size;

  const screenMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const chipMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const cliLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const mcpLedRef = useRef<THREE.MeshStandardMaterial>(null);

  // Flush at local y = -h / 2 (-0.70), top <= +0.70
  const plinthH = 0.24;
  const deckTopY = -h / 2 + plinthH; // -0.46

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // Gentle terminal monitor glow pulse when active
    if (screenMatRef.current) {
      if (dimmed) {
        screenMatRef.current.emissiveIntensity = 0.08;
      } else if (scenarioActive) {
        screenMatRef.current.emissiveIntensity = 0.85 + Math.sin(t * 4.2) * 0.22;
      } else {
        screenMatRef.current.emissiveIntensity = 0.45 + Math.sin(t * 1.6) * 0.06;
      }
    }

    // Subtle sequential activity blink across the 5 SDK language chips
    for (let i = 0; i < LANG_CHIPS.length; i++) {
      const mat = chipMatRefs.current[i];
      if (!mat) continue;
      if (dimmed) {
        mat.emissiveIntensity = 0.05;
      } else if (scenarioActive) {
        const wave = 0.5 + 0.5 * Math.sin(t * 5.6 - i * 0.95);
        mat.emissiveIntensity = 0.85 + wave * 1.15;
      } else {
        mat.emissiveIntensity = 0.65;
      }
    }

    if (cliLedRef.current) {
      cliLedRef.current.emissiveIntensity = dimmed
        ? 0.05
        : scenarioActive
          ? 1.55 + Math.sin(t * 6.5) * 0.45
          : 0.78;
    }
    if (mcpLedRef.current) {
      mcpLedRef.current.emissiveIntensity = dimmed
        ? 0.05
        : scenarioActive
          ? 1.55 + Math.sin(t * 6.5 + 1.8) * 0.45
          : 0.78;
    }
  });

  return (
    <ArchShell {...baseProps} plinthHeight={plinthH} bevelRadius={0.06}>
      {(state) => {
        const { theme, tokens, cat, isHighlighted, interaction } = state;
        const terminalTex = useMemo(() => getSilkscreenTexture(theme, 'terminal-code'), [theme]);

        return (
          <group>
            {/* ===================== REAR MONITOR HINGE RISER ARMS ===================== */}
            {[-1.12, 1.12].map((ax, idx) => (
              <RoundedBox
                key={idx}
                args={[0.26, 0.54, 0.28]}
                radius={0.035}
                smoothness={2}
                position={[ax, deckTopY + 0.24, -0.56]}
                rotation={[-0.22, 0, 0]}
                castShadow={!dimmed}
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                />
              </RoundedBox>
            ))}

            {/* ===================== 35°-TILTED WIDESCREEN TERMINAL MONITOR ===================== */}
            {/* 35° ≈ 0.6109 rad tilted backward so the display faces up toward the L0 camera */}
            <group position={[0, 0.16, -0.34]} rotation={[-0.6109, 0, 0]}>
              {/* Outer chamfered anodized monitor chassis */}
              <RoundedBox
                args={[3.86, 1.06, 0.14]}
                radius={0.045}
                smoothness={3}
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

              {/* Brushed-metal left & right precision bezel end-caps */}
              {[-1.95, 1.95].map((bx, idx) => (
                <mesh key={idx} position={[bx, 0, 0.01]} castShadow={!dimmed}>
                  <boxGeometry args={[0.07, 0.92, 0.15]} />
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                  />
                </mesh>
              ))}

              {/* Recessed inner dark screen surround */}
              <mesh position={[0, 0, 0.068]}>
                <boxGeometry args={[3.62, 0.9, 0.02]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
                />
              </mesh>

              {/* Procedural `terminal-code` CanvasTexture screen plane */}
              <mesh position={[0, 0, 0.082]} {...interaction}>
                <planeGeometry args={[3.48, 0.8]} />
                <meshStandardMaterial
                  ref={screenMatRef}
                  map={terminalTex ?? undefined}
                  emissiveMap={terminalTex ?? undefined}
                  emissive="#ffffff"
                  emissiveIntensity={dimmed ? 0.08 : isHighlighted ? 0.8 : 0.45}
                  roughness={0.22}
                  metalness={0.08}
                  transparent={dimmed}
                  opacity={dimmed ? 0.2 : 1}
                />
              </mesh>

              {/* Subtle protective frosted-glass display overlay */}
              <mesh position={[0, 0, 0.09]} raycast={() => null}>
                <planeGeometry args={[3.54, 0.84]} />
                <meshPhysicalMaterial
                  {...frostedGlassProps(tokens, {
                    highlighted: isHighlighted,
                    accentColor: cat.primary,
                    opacity: 0.1,
                    dimmed,
                  })}
                />
              </mesh>

              {/* Top camera-bar accent LED */}
              {!dimmed && (
                <mesh position={[0, 0.49, 0.075]} raycast={() => null}>
                  <boxGeometry args={[0.36, 0.022, 0.02]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted, dimmed })}
                  />
                </mesh>
              )}
            </group>

            {/* ===================== FRONT SLOPED SDK LANGUAGE CHIP DOCK ===================== */}
            <group position={[0, deckTopY + 0.11, 0.52]} rotation={[0.22, 0, 0]}>
              {/* Chamfered anodized sloped console tray */}
              <RoundedBox
                args={[w - 0.36, 0.16, 0.72]}
                radius={0.04}
                smoothness={2}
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
              </RoundedBox>

              {/* 5 Color-coded Language Micro-Chips (Python, TS, Go, Kotlin, C#) */}
              {LANG_CHIPS.map((chip, idx) => (
                <group key={chip.id} position={[chip.x, 0.085, 0.02]} {...interaction}>
                  {/* Gold contact pin bed */}
                  <mesh position={[0, 0.005, 0]}>
                    <boxGeometry args={[0.42, 0.025, 0.42]} />
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })}
                    />
                  </mesh>
                  {/* Ceramic IC package body */}
                  <mesh position={[0, 0.036, 0]} castShadow={!dimmed}>
                    <boxGeometry args={[0.35, 0.045, 0.35]} />
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
                    />
                  </mesh>
                  {/* Color-coded luminous language die badge */}
                  <mesh position={[0, 0.064, 0]} raycast={() => null}>
                    <boxGeometry args={[0.24, 0.022, 0.24]} />
                    <meshStandardMaterial
                      ref={(el) => {
                        chipMatRefs.current[idx] = el;
                      }}
                      {...accentEmissiveProps(tokens, chip.color, {
                        active: isHighlighted || scenarioActive,
                        dimmed,
                      })}
                    />
                  </mesh>
                </group>
              ))}

              {/* CLI & MCP Dual Status Port Bezels on right end of dock */}
              <group position={[1.62, 0.09, 0.02]}>
                <mesh castShadow={!dimmed}>
                  <boxGeometry args={[0.72, 0.06, 0.44]} />
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                  />
                </mesh>
                {/* CLI Port LED */}
                <mesh position={[-0.16, 0.04, 0]} raycast={() => null}>
                  <boxGeometry args={[0.24, 0.026, 0.24]} />
                  <meshStandardMaterial
                    ref={cliLedRef}
                    {...accentEmissiveProps(tokens, tokens.categories.control.primary, {
                      active: isHighlighted,
                      dimmed,
                    })}
                  />
                </mesh>
                {/* MCP Port LED */}
                <mesh position={[0.16, 0.04, 0]} raycast={() => null}>
                  <boxGeometry args={[0.24, 0.026, 0.24]} />
                  <meshStandardMaterial
                    ref={mcpLedRef}
                    {...accentEmissiveProps(tokens, tokens.status.healthy, {
                      active: isHighlighted,
                      dimmed,
                    })}
                  />
                </mesh>
              </group>
            </group>
          </group>
        );
      }}
    </ArchShell>
  );
};
