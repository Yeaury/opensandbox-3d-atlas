import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps, type EntityModelState } from '../../primitives/ArchShell';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  getSilkscreenTexture,
} from '../../theme/materials';

export type RuntimeAgentUnitProps = BaseModelProps;

interface RuntimeAgentUnitBodyProps {
  size: [number, number, number];
  dimmed: boolean;
  scenarioActive: boolean;
  state: EntityModelState;
}

const FIN_XS = [-0.72, -0.43, -0.14, 0.14, 0.43, 0.72];

const RuntimeAgentUnitBody: React.FC<RuntimeAgentUnitBodyProps> = ({
  size,
  dimmed,
  scenarioActive,
  state,
}) => {
  const { tokens, cat, isHighlighted, interaction, xrayMode } = state;
  const [w, h, d] = size;

  const healthyLedMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const socketRingMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const ventTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'vent-grille'), [tokens.mode]);

  const animRef = useRef({ dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' });
  animRef.current = { dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' };

  useFrame(({ clock }) => {
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act, isDark } = animRef.current;
    const t = clock.getElapsedTime();
    const base = isDark ? 1.15 : 0.48;
    if (healthyLedMatRef.current) {
      healthyLedMatRef.current.emissiveIntensity = dm
        ? 0.05
        : act
          ? base * 1.9 + Math.sin(t * 5.2) * 0.55
          : hi
            ? base * 1.5
            : base + Math.sin(t * 2.1) * 0.2;
    }
    if (socketRingMatRef.current) {
      socketRingMatRef.current.emissiveIntensity = dm
        ? 0.05
        : act
          ? base * 1.7 + Math.sin(t * 4.5 + 1.0) * 0.45
          : hi
            ? base * 1.35
            : base * 0.75;
    }
  });

  const bodyW = w * 0.92;
  const bodyH = 0.64;
  const bodyD = d * 0.88;
  const bodyY = -h / 2 + 0.14 + bodyH / 2;

  return (
    <group>
      {/* Main Chamfered Industrial Host Controller Console Chassis */}
      <RoundedBox
        args={[bodyW, bodyH, bodyD]}
        radius={0.07}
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

      {/* Recessed Front Louvered Cooling Bezel Panel (vent-grille) */}
      <RoundedBox
        args={[bodyW - 0.34, bodyH - 0.18, 0.08]}
        radius={0.025}
        smoothness={2}
        position={[0, bodyY - 0.02, bodyD / 2 + 0.015]}
        raycast={() => null}
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'dark',
            map: ventTex,
            dimmed,
          })}
        />
      </RoundedBox>

      {/* Left & Right Brushed Faceplate Rack Handles */}
      {([-1, 1] as const).map((side) => (
        <RoundedBox
          key={side}
          args={[0.1, bodyH - 0.14, 0.14]}
          radius={0.025}
          smoothness={2}
          position={[side * (bodyW / 2 - 0.08), bodyY, bodyD / 2 + 0.06]}
          raycast={() => null}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </RoundedBox>
      ))}

      {/* Top Diagnostic Visor Housing + Tri-Segment hostready LED Bar (Green / Amber / Red) */}
      <group position={[0, bodyY + bodyH / 2 + 0.085, bodyD * 0.18]}>
        <RoundedBox
          args={[bodyW * 0.84, 0.17, 0.56]}
          radius={0.04}
          smoothness={2}
          castShadow={!dimmed}
          {...interaction}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </RoundedBox>
        {/* Brushed top brow trim */}
        <mesh position={[0, 0.09, 0.02]} raycast={() => null}>
          <boxGeometry args={[bodyW * 0.8, 0.025, 0.48]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>

        {/* Segment 1 (Left): Healthy Green hostready active LED */}
        <mesh position={[-0.5, 0.02, 0.285]} raycast={() => null}>
          <boxGeometry args={[0.46, 0.085, 0.04]} />
          <meshStandardMaterial
            ref={healthyLedMatRef}
            {...accentEmissiveProps(tokens, tokens.status.healthy, { active: true, dimmed })}
          />
        </mesh>
        {/* Top-view lightpipe extension for green segment */}
        <mesh position={[-0.5, 0.105, 0.18]} raycast={() => null}>
          <boxGeometry args={[0.46, 0.025, 0.14]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, tokens.status.healthy, { active: true, dimmed })}
          />
        </mesh>

        {/* Segment 2 (Center): Warning Amber standby LED */}
        <mesh position={[0, 0.02, 0.285]} raycast={() => null}>
          <boxGeometry args={[0.42, 0.085, 0.04]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, tokens.status.warning, {
              active: false,
              dimmed,
              intensity: tokens.mode === 'dark' ? 0.32 : 0.14,
            })}
          />
        </mesh>
        <mesh position={[0, 0.105, 0.18]} raycast={() => null}>
          <boxGeometry args={[0.42, 0.025, 0.14]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, tokens.status.warning, {
              active: false,
              dimmed,
              intensity: tokens.mode === 'dark' ? 0.28 : 0.12,
            })}
          />
        </mesh>

        {/* Segment 3 (Right): Critical Red dim standby LED */}
        <mesh position={[0.5, 0.02, 0.285]} raycast={() => null}>
          <boxGeometry args={[0.42, 0.085, 0.04]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, tokens.status.critical, {
              active: false,
              dimmed,
              intensity: tokens.mode === 'dark' ? 0.18 : 0.08,
            })}
          />
        </mesh>
        <mesh position={[0.5, 0.105, 0.18]} raycast={() => null}>
          <boxGeometry args={[0.42, 0.025, 0.14]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, tokens.status.critical, {
              active: false,
              dimmed,
              intensity: tokens.mode === 'dark' ? 0.16 : 0.08,
            })}
          />
        </mesh>
      </group>

      {/* Top-Rear Brushed Heatsink Fin Array */}
      {FIN_XS.map((fx, i) => (
        <mesh key={i} position={[fx, bodyY + bodyH / 2 + 0.065, -bodyD * 0.26]} raycast={() => null}>
          <boxGeometry args={[0.075, 0.13, 0.62]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
      ))}

      {/* Protruding Brushed-Metal Circular Unix Socket Port (Rear -Z bulkhead) */}
      <group position={[0, bodyY, -bodyD / 2 - 0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh castShadow={!dimmed} {...interaction}>
          <cylinderGeometry args={[0.25, 0.28, 0.22, 20]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
        <mesh position={[0, -0.1, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.14, 0.14, 0.05, 16]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </mesh>
        <mesh position={[0, -0.115, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <torusGeometry args={[0.185, 0.025, 10, 24]} />
          <meshStandardMaterial
            ref={socketRingMatRef}
            {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted, dimmed })}
          />
        </mesh>
      </group>

      {/* Secondary Protruding Side Unix Socket Tap (+X face for crisp L1 isometric silhouette) */}
      <group position={[bodyW / 2 + 0.08, bodyY, -0.12]} rotation={[0, 0, -Math.PI / 2]}>
        <mesh castShadow={!dimmed} {...interaction}>
          <cylinderGeometry args={[0.18, 0.21, 0.18, 18]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
        <mesh position={[0, 0.085, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.1, 0.1, 0.04, 14]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </mesh>
        <mesh position={[0, 0.098, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <torusGeometry args={[0.135, 0.02, 8, 20]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted, dimmed })} />
        </mesh>
      </group>
    </group>
  );
};

/**
 * Industrial Host Controller Console Box (firecracker-runtime / Runtime Agent).
 */
export const RuntimeAgentUnit: React.FC<RuntimeAgentUnitProps> = (props) => {
  return (
    <ArchShell {...props} plinthHeight={0.14} showStatusLed={false}>
      {(state) => (
        <RuntimeAgentUnitBody
          size={props.size}
          dimmed={Boolean(props.dimmed)}
          scenarioActive={Boolean(props.scenarioActive)}
          state={state}
        />
      )}
    </ArchShell>
  );
};
