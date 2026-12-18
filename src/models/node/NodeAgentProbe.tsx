import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps, type EntityModelState } from '../../primitives/ArchShell';
import { accentEmissiveProps, anodizedMetalProps } from '../../theme/materials';

export type NodeAgentProbeProps = BaseModelProps;

interface NodeAgentProbeBodyProps {
  size: [number, number, number];
  dimmed: boolean;
  scenarioActive: boolean;
  state: EntityModelState;
}

const TRIPOD_ANGLES = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];

const NodeAgentProbeBody: React.FC<NodeAgentProbeBodyProps> = ({
  size,
  dimmed,
  scenarioActive,
  state,
}) => {
  const { tokens, cat, isHighlighted, interaction, xrayMode } = state;
  const [w, h, d] = size;

  const turretRef = useRef<THREE.Group>(null);
  const eqBarRefs = useRef<Array<THREE.Mesh | null>>([]);

  const animRef = useRef({ dimmed, isHighlighted, scenarioActive });
  animRef.current = { dimmed, isHighlighted, scenarioActive };

  // Solid revolved parabolic telemetry collector dish via LatheGeometry (disposed cleanly on unmount)
  const dishGeometry = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    const steps = 10;
    const maxR = 0.5;
    const depth = 0.2;
    // Outer convex back curve (from center bottom to rim)
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const r = u * maxR;
      const y = depth * u * u;
      pts.push(new THREE.Vector2(r, y));
    }
    // Rim thickness lip
    pts.push(new THREE.Vector2(maxR - 0.025, depth + 0.025));
    // Inner concave parabolic collector surface back to center
    for (let i = steps; i >= 0; i--) {
      const u = i / steps;
      const r = u * (maxR - 0.03);
      const y = depth * u * u + 0.036;
      pts.push(new THREE.Vector2(r, y));
    }
    return new THREE.LatheGeometry(pts, 28);
  }, []);

  useEffect(() => {
    return () => {
      dishGeometry.dispose();
    };
  }, [dishGeometry]);

  useFrame(({ clock }) => {
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act } = animRef.current;
    const t = clock.getElapsedTime();
    if (turretRef.current && !dm) {
      const sweepFreq = act ? 1.5 : hi ? 0.95 : 0.45;
      turretRef.current.rotation.y = Math.sin(t * sweepFreq) * 0.72 + 0.35;
    }

    // Animate 3-bar log ingestion equalizer (CRI / eBPF / vm-console)
    const freqs = [3.6, 5.1, 4.2];
    const phases = [0, 1.9, 3.7];
    for (let i = 0; i < 3; i++) {
      const bar = eqBarRefs.current[i];
      if (!bar) continue;
      if (dm) {
        bar.scale.y = 0.25;
      } else {
        const speed = act ? 1.7 : hi ? 1.2 : 0.75;
        const level = 0.32 + 0.68 * (0.5 + 0.5 * Math.sin(t * freqs[i] * speed + phases[i]));
        bar.scale.y = level;
      }
    }
  });

  const bodyW = w * 0.88;
  const bodyH = 0.44;
  const bodyD = d * 0.86;
  const bodyY = -h / 2 + 0.14 + bodyH / 2;
  const deckTopY = bodyY + bodyH / 2;

  // 3 log ingestion channels: CRI (cyan), eBPF (indigo), vm-console (emerald)
  const eqColors = [
    tokens.categories.control.primary,
    cat.primary,
    tokens.categories.vm.primary,
  ];
  const eqZs = [-0.26, 0, 0.26];

  return (
    <group>
      {/* Compact Chamfered Observability Probe Body */}
      <RoundedBox
        args={[bodyW, bodyH, bodyD]}
        radius={0.065}
        smoothness={3}
        position={[0, bodyY, 0]}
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
            xray: xrayMode,
          })}
        />
        {isHighlighted && !dimmed && <Edges scale={1.006} threshold={20} color={cat.primary} />}
      </RoundedBox>

      {/* Recessed Front Serial Console Telemetry Strip */}
      <group position={[0, bodyY, bodyD / 2 + 0.015]} raycast={() => null}>
        <RoundedBox args={[bodyW - 0.36, 0.16, 0.05]} radius={0.02} smoothness={2}>
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </RoundedBox>
        {[-0.45, 0, 0.45].map((px, i) => (
          <mesh key={i} position={[px, 0, 0.032]}>
            <boxGeometry args={[0.28, 0.055, 0.02]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, eqColors[i], {
                active: isHighlighted || scenarioActive,
                dimmed,
              })}
            />
          </mesh>
        ))}
      </group>

      {/* Side (+X) 3-Bar Log Ingestion LED Equalizer (CRI / eBPF / vm-console) */}
      <group position={[bodyW / 2 + 0.022, bodyY, 0]} raycast={() => null}>
        {/* Dark anodized equalizer frame */}
        <RoundedBox args={[0.055, 0.34, 0.88]} radius={0.016} smoothness={2}>
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </RoundedBox>
        {/* 3 Animated vertical equalizer bars anchored at bottom of channel */}
        {eqZs.map((ez, i) => (
          <group key={i} position={[0.034, -0.125, ez]}>
            <mesh
              ref={(el) => {
                eqBarRefs.current[i] = el;
              }}
              position={[0, 0.125, 0]}
            >
              <boxGeometry args={[0.032, 0.25, 0.14]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, eqColors[i], {
                  active: isHighlighted || scenarioActive,
                  dimmed,
                })}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Top Tilted Miniature Telemetry Radar Dish / Collector Parabola */}
      <group position={[-0.08, deckTopY, -0.04]}>
        {/* Azimuth base turret ring */}
        <mesh position={[0, 0.055, 0]} castShadow={!dimmed} {...interaction}>
          <cylinderGeometry args={[0.34, 0.4, 0.11, 20]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </mesh>

        {/* Gently sweeping azimuth turret & parabolic dish */}
        <group ref={turretRef} position={[0, 0.11, 0]}>
          {/* Turret neck & twin elevation yoke arms */}
          <mesh position={[0, 0.1, 0]} castShadow={!dimmed} {...interaction}>
            <cylinderGeometry args={[0.14, 0.18, 0.2, 16]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
          {[-0.14, 0.14].map((yx, i) => (
            <mesh key={i} position={[yx, 0.24, 0]} raycast={() => null}>
              <boxGeometry args={[0.055, 0.18, 0.1]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
          ))}

          {/* Tilted Parabolic Collector Dish (facing forward-upward) */}
          <group position={[0, 0.32, 0.04]} rotation={[0.92, 0, 0]}>
            <mesh geometry={dishGeometry} castShadow={!dimmed} {...interaction}>
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'brushed',
                  highlighted: isHighlighted,
                  accentColor: cat.primary,
                  dimmed,
                })}
              />
            </mesh>
            {/* Glowing rim ring around parabola opening */}
            <mesh position={[0, 0.21, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
              <torusGeometry args={[0.485, 0.022, 10, 32]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, cat.primary, {
                  active: isHighlighted || scenarioActive,
                  dimmed,
                })}
              />
            </mesh>
            {/* 3 Slender feed-horn tripod struts */}
            {TRIPOD_ANGLES.map((ang, i) => (
              <mesh
                key={i}
                position={[Math.cos(ang) * 0.2, 0.24, Math.sin(ang) * 0.2]}
                rotation={[Math.sin(ang) * 0.56, 0, -Math.cos(ang) * 0.56]}
                raycast={() => null}
              >
                <cylinderGeometry args={[0.014, 0.014, 0.42, 6]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
              </mesh>
            ))}
            {/* Luminous focal feed horn receiver capsule */}
            <mesh position={[0, 0.38, 0]} raycast={() => null}>
              <cylinderGeometry args={[0.055, 0.08, 0.1, 14]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, tokens.categories.control.primary, {
                  active: true,
                  dimmed,
                })}
              />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
};

/**
 * Lightweight Node Observability & Serial Log Collector (OSB NodeAgent / OSEP-0019).
 */
export const NodeAgentProbe: React.FC<NodeAgentProbeProps> = (props) => {
  return (
    <ArchShell
      {...props}
      plinthHeight={0.14}
      showStatusLed={false}
      labelOffset={props.labelOffset ?? [0, 1.0, 0]}
    >
      {(state) => (
        <NodeAgentProbeBody
          size={props.size}
          dimmed={Boolean(props.dimmed)}
          scenarioActive={Boolean(props.scenarioActive)}
          state={state}
        />
      )}
    </ArchShell>
  );
};
