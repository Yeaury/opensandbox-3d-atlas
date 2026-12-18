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

export type SandboxProxyPrismProps = BaseModelProps;

const GRATING_POSITIONS = [-0.66, -0.44, -0.22, 0, 0.22, 0.44, 0.66];

/**
 * FSB Sandbox Proxy (`fsb-sandbox-proxy`, size [4.6, 1.3, 2.2]).
 * Lightweight stateless optical relay prism: slim chamfered base rails, twin angled
 * frosted-glass relay prism baffles, central brushed-metal dual-route optical splitter
 * spine (CENTRAL_PROXY :8080 vs DIRECT_FASTLET_PROXY), and pulsing optical grating bars.
 */
export const SandboxProxyPrism: React.FC<SandboxProxyPrismProps> = (baseProps) => {
  const { size, dimmed = false, scenarioActive = false } = baseProps;
  const [w, h, d] = size;

  const gratingRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const centralRouteMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const directRouteMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const relayPulseRef = useRef<THREE.Mesh>(null);

  // Custom beveled triangular prism geometry for the twin frosted-glass baffles (disposed on unmount)
  const prismGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.46, 0);
    shape.lineTo(0.46, 0);
    shape.lineTo(0.0, 0.88);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.38,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    geo.translate(0, 0, -0.69);
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      prismGeometry.dispose();
    };
  }, [prismGeometry]);

  // Flush at local y = -h / 2 (-0.65), top <= +0.65
  const baseY = -h / 2;
  const railH = 0.16;
  const railCenterY = baseY + railH / 2; // -0.57
  const deckY = baseY + railH; // -0.49
  const railZ = d / 2 - 0.24; // 0.86

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // Optical grating bars wave pulse across the splitter aperture
    for (let i = 0; i < GRATING_POSITIONS.length; i++) {
      const mat = gratingRefs.current[i];
      if (!mat) continue;
      if (dimmed) {
        mat.emissiveIntensity = 0.05;
        continue;
      }
      const wave = 0.5 + 0.5 * Math.sin(t * (scenarioActive ? 6.4 : 2.2) - i * 0.72);
      mat.emissiveIntensity = (scenarioActive ? 0.8 : 0.35) + wave * (scenarioActive ? 1.3 : 0.45);
    }

    if (centralRouteMatRef.current) {
      centralRouteMatRef.current.emissiveIntensity = dimmed
        ? 0.05
        : scenarioActive
          ? 1.65 + Math.sin(t * 5.0) * 0.4
          : 0.75;
    }

    if (directRouteMatRef.current) {
      directRouteMatRef.current.emissiveIntensity = dimmed
        ? 0.05
        : scenarioActive
          ? 1.5 + Math.sin(t * 5.0 + Math.PI) * 0.4
          : 0.65;
    }

    if (relayPulseRef.current) {
      const sweep = ((t * (scenarioActive ? 1.55 : 0.55)) % 1) * 2 - 1;
      relayPulseRef.current.position.x = sweep * 1.55;
    }
  });

  return (
    <ArchShell {...baseProps} plinthHeight={0} showStatusLed={false}>
      {(state) => {
        const { tokens, cat, isHighlighted, interaction } = state;
        const centralCol = cat.primary;
        const directCol = tokens.categories.network.primary;

        return (
          <group>
            {/* ===================== SLIM CHAMFERED PARALLEL BASE RAILS ===================== */}
            {[-railZ, railZ].map((rz, idx) => (
              <RoundedBox
                key={idx}
                args={[w - 0.12, railH, 0.32]}
                radius={0.04}
                smoothness={2}
                position={[0, railCenterY, rz]}
                castShadow={!dimmed}
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'dark',
                    highlighted: isHighlighted,
                    accentColor: centralCol,
                    dimmed,
                  })}
                />
                {isHighlighted && !dimmed && <Edges scale={1.003} threshold={22} color={centralCol} />}
              </RoundedBox>
            ))}

            {/* Slim anodized end cross-ties bridging the two rails */}
            {[-w / 2 + 0.24, w / 2 - 0.24].map((ex, idx) => (
              <RoundedBox
                key={idx}
                args={[0.28, railH * 0.85, d - 0.24]}
                radius={0.035}
                smoothness={2}
                position={[ex, railCenterY, 0]}
                castShadow={!dimmed}
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'base', dimmed })}
                />
              </RoundedBox>
            ))}

            {/* Front rail status micro-strip */}
            {!dimmed && (
              <mesh position={[0, railCenterY + railH / 2 + 0.01, railZ + 0.06]} raycast={() => null}>
                <boxGeometry args={[w * 0.58, 0.024, 0.05]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, centralCol, { active: isHighlighted, dimmed })}
                />
              </mesh>
            )}

            {/* ===================== TWIN ANGLED FROSTED-GLASS RELAY PRISM BAFFLES ===================== */}
            {[-1.34, 1.34].map((px, idx) => {
              const tiltZ = idx === 0 ? -0.2 : 0.2;
              const col = idx === 0 ? centralCol : directCol;
              return (
                <group key={idx} position={[px, deckY + 0.04, 0]} rotation={[0, 0, tiltZ]}>
                  {/* Brushed-metal prism cradle foot */}
                  <RoundedBox
                    args={[1.02, 0.08, 1.52]}
                    radius={0.025}
                    smoothness={2}
                    position={[0, 0.02, 0]}
                    castShadow={!dimmed}
                    {...interaction}
                  >
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                    />
                  </RoundedBox>

                  {/* Extruded triangular frosted-glass optical prism */}
                  <mesh
                    geometry={prismGeometry}
                    position={[0, 0.05, 0]}
                    castShadow={!dimmed}
                    {...interaction}
                  >
                    <meshPhysicalMaterial
                      {...frostedGlassProps(tokens, {
                        highlighted: isHighlighted,
                        accentColor: col,
                        opacity: 0.4,
                        dimmed,
                      })}
                    />
                    {!dimmed && (
                      <Edges
                        scale={1.004}
                        threshold={18}
                        color={isHighlighted ? col : tokens.materials.chamferEdge}
                      />
                    )}
                  </mesh>

                  {/* Luminous prism apex refraction ridge */}
                  <mesh position={[0, 0.94, 0]} raycast={() => null}>
                    <boxGeometry args={[0.045, 0.045, 1.38]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(tokens, col, { active: isHighlighted, dimmed })}
                    />
                  </mesh>
                </group>
              );
            })}

            {/* ===================== CENTRAL BRUSHED-METAL DUAL-ROUTE SPLITTER SPINE ===================== */}
            <group position={[0, deckY, 0]}>
              {/* Central spine pedestal bridge spanning front-to-back */}
              <RoundedBox
                args={[0.56, 0.46, d - 0.34]}
                radius={0.05}
                smoothness={3}
                position={[0, 0.23, 0]}
                castShadow={!dimmed}
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'brushed',
                    highlighted: isHighlighted,
                    accentColor: centralCol,
                    dimmed,
                  })}
                />
              </RoundedBox>

              {/* Upper fin keel dividing the two proxy modes (:8080 vs Direct Fastlet) */}
              <RoundedBox
                args={[0.16, 0.56, d - 0.52]}
                radius={0.03}
                smoothness={2}
                position={[0, 0.68, 0]}
                castShadow={!dimmed}
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'base', dimmed })}
                />
              </RoundedBox>

              {/* Route A waveguide (CENTRAL_PROXY :8080) on left side of spine */}
              <mesh position={[-0.17, 0.52, 0]} raycast={() => null}>
                <boxGeometry args={[0.075, 0.075, d - 0.42]} />
                <meshStandardMaterial
                  ref={centralRouteMatRef}
                  {...accentEmissiveProps(tokens, centralCol, {
                    active: isHighlighted || scenarioActive,
                    dimmed,
                  })}
                />
              </mesh>

              {/* Route B waveguide (DIRECT_FASTLET_PROXY) on right side of spine */}
              <mesh position={[0.17, 0.52, 0]} raycast={() => null}>
                <boxGeometry args={[0.075, 0.075, d - 0.42]} />
                <meshStandardMaterial
                  ref={directRouteMatRef}
                  {...accentEmissiveProps(tokens, directCol, {
                    active: isHighlighted || scenarioActive,
                    dimmed,
                  })}
                />
              </mesh>

              {/* Horizontal brushed optical aperture rail connecting the twin prism baffles */}
              <mesh position={[0, 0.44, 0]} castShadow={!dimmed}>
                <boxGeometry args={[2.35, 0.055, 0.18]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                />
              </mesh>

              {/* 7 Subtle pulsing optical grating bars arrayed across the splitter aperture */}
              {GRATING_POSITIONS.map((gx, i) => (
                <mesh key={i} position={[gx, 0.44, 0]} raycast={() => null}>
                  <boxGeometry args={[0.032, 0.34, 1.06]} />
                  <meshStandardMaterial
                    ref={(el) => {
                      gratingRefs.current[i] = el;
                    }}
                    {...accentEmissiveProps(tokens, i % 2 === 0 ? centralCol : directCol, {
                      active: isHighlighted,
                      dimmed,
                      transparent: true,
                      opacity: dimmed ? 0.14 : 0.72,
                    })}
                  />
                </mesh>
              ))}

              {/* Sweeping relay photon bead crossing the optical prism corridor */}
              {!dimmed && (
                <mesh ref={relayPulseRef} position={[0, 0.58, 0.62]} raycast={() => null}>
                  <sphereGeometry args={[0.062, 10, 10]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, centralCol, {
                      active: true,
                      intensity: scenarioActive ? 2.2 : 1.05,
                    })}
                  />
                </mesh>
              )}
            </group>
          </group>
        );
      }}
    </ArchShell>
  );
};
