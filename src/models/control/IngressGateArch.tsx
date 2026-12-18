import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps } from '../../primitives/ArchShell';
import {
  accentEmissiveProps,
  anodizedMetalProps,
} from '../../theme/materials';

export type IngressGateArchProps = BaseModelProps;

const CHEVRON_X = [-1.34, -0.96, -0.58, 0.58, 0.96, 1.34];

/**
 * OSB Ingress Gateway (`osb-ingress`, size [4.6, 1.4, 2.2]).
 * Security / traffic gateway arch with twin chamfered anodized side pillars flanking
 * a hollow central archway portal, sculpted overhead gantry lintel, translucent cyan-blue
 * `f1.` laser scan curtain with sweeping laser line, and bidirectional chevron LEDs.
 */
export const IngressGateArch: React.FC<IngressGateArchProps> = (baseProps) => {
  const { size, dimmed = false, scenarioActive = false } = baseProps;
  const [w, h, d] = size;

  const laserBarRef = useRef<THREE.Mesh>(null);
  const curtainMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const chevronMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);

  // Flush at local y = -h / 2 (-0.70), top at +h / 2 (+0.70)
  const baseY = -h / 2;
  const footH = 0.12;
  const lintelH = 0.34;
  const lintelCenterY = h / 2 - lintelH / 2 - 0.02; // +0.51 (top at +0.68)
  const lintelBottomY = lintelCenterY - lintelH / 2; // +0.34
  const pillarH = lintelBottomY - (baseY + footH); // 0.92
  const pillarCenterY = baseY + footH + pillarH / 2; // -0.12
  const pillarW = 0.86;
  const pillarX = w / 2 - pillarW / 2 - 0.14; // 1.73 -> inner portal width = 2.60!
  const portalW = (pillarX - pillarW / 2) * 2; // 2.60
  const portalH = lintelBottomY - (baseY + 0.06); // 0.98
  const portalCenterY = baseY + 0.06 + portalH / 2; // -0.15

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // Sweeping horizontal laser scan line inside the hollow archway portal
    if (laserBarRef.current) {
      const scanSpan = portalH * 0.42;
      const freq = scenarioActive ? 3.4 : 1.1;
      laserBarRef.current.position.y = portalCenterY + Math.sin(t * freq) * scanSpan;
    }

    if (curtainMatRef.current) {
      curtainMatRef.current.opacity = dimmed
        ? 0.04
        : scenarioActive
          ? 0.24 + Math.sin(t * 6.5) * 0.08
          : 0.13;
    }

    // Bidirectional chevron arrow LED chase on overhead lintel
    for (let i = 0; i < CHEVRON_X.length; i++) {
      const mat = chevronMatsRef.current[i];
      if (!mat) continue;
      if (dimmed) {
        mat.emissiveIntensity = 0.05;
        continue;
      }
      // Left 3 indices (0,1,2) point left; right 3 indices (3,4,5) point right -> pulse outward from center
      const distFromCenter = i < 3 ? 2 - i : i - 3;
      const wave = 0.5 + 0.5 * Math.sin(t * (scenarioActive ? 7.0 : 2.6) - distFromCenter * 1.15);
      mat.emissiveIntensity = (scenarioActive ? 0.9 : 0.45) + wave * (scenarioActive ? 1.35 : 0.45);
    }

    if (beaconMatRef.current) {
      beaconMatRef.current.emissiveIntensity = dimmed
        ? 0.06
        : scenarioActive
          ? 1.75 + Math.sin(t * 5.2) * 0.45
          : 0.85;
    }
  });

  return (
    <ArchShell {...baseProps} plinthHeight={0} showStatusLed={false}>
      {(state) => {
        const { tokens, cat, isHighlighted, interaction } = state;
        const laserCol = tokens.mode === 'dark' ? '#22d3ee' : '#0284c7';

        return (
          <group>
            {/* Thin flush threshold strip connecting the two pillar bases (keeps portal hollow) */}
            <mesh position={[0, baseY + 0.03, 0]} receiveShadow {...interaction}>
              <boxGeometry args={[portalW + 0.2, 0.06, d * 0.44]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
              />
            </mesh>
            {/* Subtle luminous threshold guide line */}
            {!dimmed && (
              <mesh position={[0, baseY + 0.063, 0]} raycast={() => null}>
                <boxGeometry args={[portalW - 0.08, 0.014, 0.08]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, laserCol, { active: isHighlighted, dimmed })}
                />
              </mesh>
            )}

            {/* ===================== TWIN CHAMFERED VERTICAL SIDE PILLARS ===================== */}
            {[-pillarX, pillarX].map((px, sideIdx) => {
              const innerSign = sideIdx === 0 ? 1 : -1;
              return (
                <group key={sideIdx} position={[px, 0, 0]}>
                  {/* Flared chamfered base footpad flush at y = -h/2 */}
                  <RoundedBox
                    args={[pillarW + 0.2, footH, d - 0.14]}
                    radius={0.04}
                    smoothness={2}
                    position={[0, baseY + footH / 2, 0]}
                    castShadow={!dimmed}
                    receiveShadow
                    {...interaction}
                  >
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
                    />
                  </RoundedBox>

                  {/* Main chamfered anodized pillar shaft */}
                  <RoundedBox
                    args={[pillarW, pillarH, d - 0.36]}
                    radius={0.065}
                    smoothness={3}
                    position={[0, pillarCenterY, 0]}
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
                    {isHighlighted && !dimmed && (
                      <Edges scale={1.003} threshold={22} color={cat.primary} />
                    )}
                  </RoundedBox>

                  {/* Inner brushed-metal laser emitter rail facing into hollow portal */}
                  <mesh
                    position={[innerSign * (pillarW / 2 + 0.015), pillarCenterY, 0]}
                    castShadow={!dimmed}
                  >
                    <boxGeometry args={[0.06, pillarH - 0.08, 0.28]} />
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                    />
                  </mesh>

                  {/* Vertical optical slit LED on inner pillar wall */}
                  <mesh
                    position={[innerSign * (pillarW / 2 + 0.048), pillarCenterY, 0]}
                    raycast={() => null}
                  >
                    <boxGeometry args={[0.018, pillarH - 0.16, 0.065]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(tokens, laserCol, {
                        active: isHighlighted || scenarioActive,
                        dimmed,
                      })}
                    />
                  </mesh>

                  {/* Front recessed pillar status stripe */}
                  <mesh
                    position={[0, pillarCenterY, (d - 0.36) / 2 + 0.01]}
                    raycast={() => null}
                  >
                    <boxGeometry args={[0.14, pillarH * 0.56, 0.024]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted, dimmed })}
                    />
                  </mesh>
                </group>
              );
            })}

            {/* ===================== SCULPTED OVERHEAD GANTRY LINTEL ===================== */}
            <RoundedBox
              args={[w - 0.08, lintelH, d - 0.2]}
              radius={0.07}
              smoothness={3}
              position={[0, lintelCenterY, 0]}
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

            {/* Crown brushed-metal roof rail on lintel */}
            <RoundedBox
              args={[w - 0.52, 0.07, d * 0.48]}
              radius={0.025}
              smoothness={2}
              position={[0, lintelCenterY + lintelH / 2 + 0.015, 0]}
              castShadow={!dimmed}
              {...interaction}
            >
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
              />
            </RoundedBox>

            {/* Dark recessed front fascia visor on lintel */}
            <mesh position={[0, lintelCenterY, (d - 0.2) / 2 - 0.01]} {...interaction}>
              <boxGeometry args={[w - 0.62, lintelH * 0.62, 0.04]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
              />
            </mesh>

            {/* Center scope (`f1.`) beacon diamond on lintel */}
            <mesh
              position={[0, lintelCenterY, (d - 0.2) / 2 + 0.022]}
              rotation={[0, 0, Math.PI / 4]}
              raycast={() => null}
            >
              <boxGeometry args={[0.13, 0.13, 0.028]} />
              <meshStandardMaterial
                ref={beaconMatRef}
                {...accentEmissiveProps(tokens, laserCol, { active: isHighlighted, dimmed })}
              />
            </mesh>

            {/* Bidirectional chevron arrow LED strips (<<< left & right >>>) on front lintel */}
            {CHEVRON_X.map((cx, idx) => {
              const dir = idx < 3 ? -1 : 1; // left side points left (<), right side points right (>)
              const zPos = (d - 0.2) / 2 + 0.022;
              return (
                <group key={idx} position={[cx, lintelCenterY, zPos]}>
                  {/* Upper angled wing of chevron */}
                  <mesh position={[0, 0.036, 0]} rotation={[0, 0, dir * -0.58]} raycast={() => null}>
                    <boxGeometry args={[0.13, 0.028, 0.022]} />
                    <meshStandardMaterial
                      ref={(el) => {
                        chevronMatsRef.current[idx] = el;
                      }}
                      {...accentEmissiveProps(tokens, laserCol, { active: isHighlighted, dimmed })}
                    />
                  </mesh>
                  {/* Lower angled wing of chevron */}
                  <mesh position={[0, -0.036, 0]} rotation={[0, 0, dir * 0.58]} raycast={() => null}>
                    <boxGeometry args={[0.13, 0.028, 0.022]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(tokens, laserCol, {
                        active: isHighlighted || scenarioActive,
                        dimmed,
                        intensity: scenarioActive ? 1.45 : 0.72,
                      })}
                    />
                  </mesh>
                </group>
              );
            })}

            {/* ===================== TRANSLUCENT `f1.` LASER SCAN CURTAIN ===================== */}
            <mesh position={[0, portalCenterY, 0]} raycast={() => null}>
              <planeGeometry args={[portalW - 0.04, portalH - 0.04]} />
              <meshStandardMaterial
                ref={curtainMatRef}
                color={laserCol}
                emissive={laserCol}
                emissiveIntensity={dimmed ? 0.04 : scenarioActive ? 1.2 : 0.65}
                transparent
                opacity={dimmed ? 0.04 : 0.14}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>

            {/* Horizontal sweeping laser scan beam */}
            {!dimmed && (
              <mesh
                ref={laserBarRef}
                position={[0, portalCenterY, 0]}
                rotation={[0, 0, Math.PI / 2]}
                raycast={() => null}
              >
                <cylinderGeometry args={[0.022, 0.022, portalW - 0.06, 10]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, '#67e8f9', {
                    active: true,
                    intensity: scenarioActive ? 2.4 : 1.25,
                  })}
                />
              </mesh>
            )}
          </group>
        );
      }}
    </ArchShell>
  );
};
