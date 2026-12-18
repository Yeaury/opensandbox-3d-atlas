import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import { ArchShell, type BaseModelProps, type EntityModelState } from '../../primitives/ArchShell';
import { accentEmissiveProps, anodizedMetalProps } from '../../theme/materials';

export type DartAntennaPodProps = BaseModelProps;

interface DartAntennaPodBodyProps {
  dimmed: boolean;
  scenarioActive: boolean;
  state: EntityModelState;
}

/**
 * Exact local tip elevation inside DartAntennaPod:
 * L1_NODE_LOCAL_BOXES['dart-p2p'].pos.y = 1.975; 1.975 + 1.145 = 3.12 === L1_DART_ANTENNA_TIP_LOCAL.y!
 */
const ANTENNA_TIP_LOCAL_Y = 1.145;

const HONEYCOMB_CELLS: Array<[number, number]> = [
  [-0.45, -0.42],
  [0.45, -0.42],
  [-0.45, 0.42],
  [0.45, 0.42],
];

const STRUT_ANGLES = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];

const DartAntennaPodBody: React.FC<DartAntennaPodBodyProps> = ({
  dimmed,
  scenarioActive,
  state,
}) => {
  const { tokens, cat, isHighlighted, interaction, xrayMode } = state;

  const wave1Ref = useRef<THREE.Mesh>(null);
  const wave2Ref = useRef<THREE.Mesh>(null);
  const wave1MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const wave2MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const animRef = useRef({ dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' });
  animRef.current = { dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' };

  useFrame(({ clock }) => {
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act, isDark } = animRef.current;
    const t = clock.getElapsedTime();
    const rate = act ? 1.1 : hi ? 0.72 : 0.36;
    const maxOpacity = dm ? 0 : act ? 0.85 : hi ? 0.58 : 0.25;

    const p1 = (t * rate) % 1;
    const p2 = (t * rate + 0.5) % 1;

    if (wave1Ref.current) {
      const s1 = 0.82 + p1 * 1.05;
      wave1Ref.current.scale.set(s1, s1, 1);
    }
    if (wave1MatRef.current) {
      wave1MatRef.current.opacity = (1 - p1) * maxOpacity;
    }

    if (wave2Ref.current) {
      const s2 = 0.82 + p2 * 1.05;
      wave2Ref.current.scale.set(s2, s2, 1);
    }
    if (wave2MatRef.current) {
      wave2MatRef.current.opacity = (1 - p2) * maxOpacity;
    }

    if (beaconMatRef.current) {
      const base = isDark ? 1.2 : 0.48;
      beaconMatRef.current.emissiveIntensity = dm
        ? 0.05
        : act
          ? base * 2.0 + Math.sin(t * 6.4) * 0.65
          : hi
            ? base * 1.55
            : base + Math.sin(t * 2.6) * 0.2;
    }
  });

  return (
    <group>
      {/* 2x2 Hexagonal Honeycomb 4MiB Chunk Vault seated on plinth */}
      {HONEYCOMB_CELLS.map(([hx, hz], idx) => (
        <group key={idx} position={[hx, -0.075, hz]}>
          {/* Chamfered hexagonal prism cell */}
          <mesh castShadow={!dimmed} receiveShadow {...interaction}>
            <cylinderGeometry args={[0.42, 0.44, 0.62, 6]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'base',
                highlighted: isHighlighted,
                accentColor: cat.primary,
                dimmed,
                xray: xrayMode,
              })}
            />
            {isHighlighted && !dimmed && <Edges scale={1.008} threshold={24} color={cat.primary} />}
          </mesh>
          {/* Brushed top hex collar bezel */}
          <mesh position={[0, 0.325, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.36, 0.39, 0.05, 6]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
          {/* Luminous recessed 4MiB chunk cell indicator core */}
          <mesh position={[0, 0.355, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.21, 0.21, 0.03, 6]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, cat.primary, {
                active: isHighlighted || scenarioActive,
                dimmed,
              })}
            />
          </mesh>
        </group>
      ))}

      {/* Central Machined Antenna Mast Assembly */}
      <group>
        {/* Tapered brushed mast base pedestal */}
        <mesh position={[0, 0.16, 0]} castShadow={!dimmed} {...interaction}>
          <cylinderGeometry args={[0.12, 0.18, 0.4, 16]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
        {/* Vertical machined antenna shaft reaching collar below tip */}
        <mesh position={[0, 0.68, 0]} castShadow={!dimmed} {...interaction}>
          <cylinderGeometry args={[0.052, 0.058, 0.76, 14]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
        {/* Twin RF choke disks along mast */}
        {[0.54, 0.72].map((cy, i) => (
          <mesh key={i} position={[0, cy, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.125, 0.125, 0.04, 18]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
          </mesh>
        ))}

        {/* Circular P2P Microwave Broadcast Ring Antenna */}
        <group position={[0, 0.94, 0]}>
          {/* Outer machined reflector ring */}
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow={!dimmed} {...interaction}>
            <torusGeometry args={[0.45, 0.044, 14, 36]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'brushed',
                highlighted: isHighlighted,
                accentColor: cat.primary,
                dimmed,
              })}
            />
          </mesh>
          {/* 4 Radial mounting struts */}
          {STRUT_ANGLES.map((ang, i) => (
            <mesh
              key={i}
              position={[Math.cos(ang) * 0.22, 0, Math.sin(ang) * 0.22]}
              rotation={[0, -ang, 0]}
              raycast={() => null}
            >
              <boxGeometry args={[0.4, 0.032, 0.036]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
          ))}
          {/* Inner active microwave radiator torus */}
          <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.34, 0.028, 12, 32]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, cat.primary, {
                active: isHighlighted || scenarioActive,
                dimmed,
              })}
            />
          </mesh>
          {/* Dual animated expanding broadcast pulse wave rings */}
          <mesh ref={wave1Ref} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.44, 0.018, 8, 32]} />
            <meshStandardMaterial
              ref={wave1MatRef}
              {...accentEmissiveProps(tokens, cat.edge, {
                active: true,
                dimmed,
                transparent: true,
                opacity: 0.4,
              })}
              depthWrite={false}
            />
          </mesh>
          <mesh ref={wave2Ref} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.44, 0.016, 8, 32]} />
            <meshStandardMaterial
              ref={wave2MatRef}
              {...accentEmissiveProps(tokens, cat.primary, {
                active: true,
                dimmed,
                transparent: true,
                opacity: 0.4,
              })}
              depthWrite={false}
            />
          </mesh>
        </group>

        {/* Radiating Tip Beacon seated EXACTLY at local [0, +1.145, 0] (L1_DART_ANTENNA_TIP_LOCAL) */}
        <mesh position={[0, ANTENNA_TIP_LOCAL_Y - 0.075, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.072, 0.095, 0.06, 14]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
        <mesh position={[0, ANTENNA_TIP_LOCAL_Y, 0]} {...interaction}>
          <sphereGeometry args={[0.09, 18, 18]} />
          <meshStandardMaterial
            ref={beaconMatRef}
            {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted || scenarioActive, dimmed })}
          />
        </mesh>
      </group>
    </group>
  );
};

/**
 * 2x2 Hexagonal Honeycomb 4MiB Chunk Vault + Circular P2P Microwave Broadcast Ring Antenna (DART P2P).
 * Tip beacon aligns strictly to L1_DART_ANTENNA_TIP_LOCAL ([0.05, 3.12, 3.1]).
 */
export const DartAntennaPod: React.FC<DartAntennaPodProps> = (props) => {
  return (
    <ArchShell
      {...props}
      plinthHeight={0.14}
      showStatusLed={false}
      labelOffset={props.labelOffset ?? [0, 1.4, 0]}
    >
      {(state) => (
        <DartAntennaPodBody
          dimmed={Boolean(props.dimmed)}
          scenarioActive={Boolean(props.scenarioActive)}
          state={state}
        />
      )}
    </ArchShell>
  );
};
