import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps, type EntityModelState } from '../../primitives/ArchShell';
import { RecycleTriadRelief } from '../../primitives/SvgRelief';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
} from '../../theme/materials';

export type JanitorBinProps = BaseModelProps;

interface JanitorBinBodyProps {
  size: [number, number, number];
  dimmed: boolean;
  scenarioActive: boolean;
  state: EntityModelState;
}

const JanitorBinBody: React.FC<JanitorBinBodyProps> = ({
  size,
  dimmed,
  scenarioActive,
  state,
}) => {
  const { tokens, cat, isHighlighted, interaction, xrayMode } = state;
  const [w, h, d] = size;

  const beaconSpinRef = useRef<THREE.Group>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const animRef = useRef({ dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' });
  animRef.current = { dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' };

  useFrame(({ clock }, delta) => {
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act, isDark } = animRef.current;
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    if (beaconSpinRef.current && !dm) {
      const spinSpeed = act ? 6.2 : hi ? 3.0 : 0.9;
      beaconSpinRef.current.rotation.y += dt * spinSpeed;
    }

    if (beaconMatRef.current) {
      const base = isDark ? 1.0 : 0.42;
      beaconMatRef.current.emissiveIntensity = dm
        ? 0.05
        : act
          ? base * 2.2 + Math.sin(t * 9.0) * 0.75
          : hi
            ? base * 1.55 + Math.sin(t * 4.5) * 0.35
            : base * 0.75;
    }
  });

  const bodyW = w * 0.88;
  const bodyH = 0.5;
  const bodyD = d * 0.84;
  const bodyY = -h / 2 + 0.14 + bodyH / 2;

  return (
    <group>
      {/* Main Chamfered Industrial Recycling Bin Body */}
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

      {/* Side Structural Reinforcement Ribs */}
      {([-1, 1] as const).map((side) =>
        [-0.45, 0, 0.45].map((rz, ri) => (
          <mesh
            key={`${side}-${ri}`}
            position={[side * (bodyW / 2 + 0.025), bodyY, rz]}
            raycast={() => null}
          >
            <boxGeometry args={[0.05, bodyH - 0.12, 0.11]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
          </mesh>
        )),
      )}

      {/* Front Recessed Orphan-Disposal Chute Slot + Hazard Trim */}
      <group position={[0, bodyY + 0.04, bodyD / 2 + 0.012]} raycast={() => null}>
        <RoundedBox args={[bodyW * 0.66, 0.16, 0.06]} radius={0.02} smoothness={2}>
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </RoundedBox>
        <mesh position={[0, -0.105, 0.015]}>
          <boxGeometry args={[bodyW * 0.72, 0.04, 0.04]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
        <mesh position={[0, 0.115, 0.015]}>
          <boxGeometry args={[bodyW * 0.62, 0.032, 0.025]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, tokens.status.warning, {
              active: isHighlighted || scenarioActive,
              dimmed,
            })}
          />
        </mesh>
      </group>

      {/* Rear Raised Hinge Collar supporting the Sloped Hopper Lid */}
      <RoundedBox
        args={[bodyW * 0.94, 0.28, 0.54]}
        radius={0.045}
        smoothness={2}
        position={[0, bodyY + bodyH / 2 + 0.11, -bodyD / 2 + 0.3]}
        castShadow={!dimmed}
        {...interaction}
      >
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
      </RoundedBox>

      {/* Angled Sloped-Top Hopper Lid + Flush-Mounted Sculpted RecycleTriadRelief */}
      <group position={[0, bodyY + bodyH / 2 + 0.14, 0.04]} rotation={[0.28, 0, 0]}>
        <RoundedBox
          args={[bodyW * 0.98, 0.13, bodyD * 0.94]}
          radius={0.04}
          smoothness={3}
          castShadow={!dimmed}
          receiveShadow
          {...interaction}
        >
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'brushed',
              highlighted: isHighlighted,
              accentColor: cat.primary,
              dimmed,
            })}
          />
        </RoundedBox>
        {/* Front hopper pull handle bar */}
        <mesh position={[0, 0.02, bodyD * 0.49]} rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
          <cylinderGeometry args={[0.028, 0.028, 0.58, 10]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </mesh>

        {/* Sculpted RecycleTriadRelief flat-mounted cleanly onto sloped top lid */}
        <RecycleTriadRelief
          tokens={tokens}
          color={cat.primary}
          scale={1.08}
          active={isHighlighted || scenarioActive}
          dimmed={dimmed}
          position={[0, 0.09, 0.04]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </group>

      {/* Compact Top-Rear Rotating GC Warning Beacon Dome */}
      <group position={[bodyW * 0.3, bodyY + bodyH / 2 + 0.26, -bodyD / 2 + 0.28]}>
        {/* Machined beacon pedestal collar */}
        <mesh position={[0, 0.03, 0]} castShadow={!dimmed} {...interaction}>
          <cylinderGeometry args={[0.17, 0.2, 0.08, 18]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>

        {/* Rotating amber/crimson dual-mirror warning emitter inside dome */}
        <group ref={beaconSpinRef} position={[0, 0.15, 0]} raycast={() => null}>
          <mesh>
            <boxGeometry args={[0.075, 0.14, 0.15]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
          <mesh position={[0, 0, 0.085]}>
            <sphereGeometry args={[0.062, 12, 12]} />
            <meshStandardMaterial
              ref={beaconMatRef}
              {...accentEmissiveProps(tokens, scenarioActive ? tokens.status.critical : tokens.status.warning, {
                active: true,
                dimmed,
              })}
            />
          </mesh>
          <mesh position={[0, 0, -0.085]}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted || scenarioActive, dimmed })}
            />
          </mesh>
        </group>

        {/* Translucent protective glass beacon dome */}
        <mesh position={[0, 0.14, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.14, 0.15, 0.16, 18]} />
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              highlighted: true,
              accentColor: tokens.status.warning,
              opacity: dimmed ? 0.08 : 0.32,
              dimmed,
            })}
          />
        </mesh>
        <mesh position={[0, 0.22, 0]} raycast={() => null}>
          <sphereGeometry args={[0.14, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              highlighted: true,
              accentColor: tokens.status.warning,
              opacity: dimmed ? 0.08 : 0.32,
              dimmed,
            })}
          />
        </mesh>
      </group>
    </group>
  );
};

/**
 * Industrial Sloped-Top Orphan GC Recycling Pod (NodeJanitor).
 */
export const JanitorBin: React.FC<JanitorBinProps> = (props) => {
  return (
    <ArchShell
      {...props}
      plinthHeight={0.14}
      showStatusLed={false}
      labelOffset={props.labelOffset ?? [0, 0.96, 0]}
    >
      {(state) => (
        <JanitorBinBody
          size={props.size}
          dimmed={Boolean(props.dimmed)}
          scenarioActive={Boolean(props.scenarioActive)}
          state={state}
        />
      )}
    </ArchShell>
  );
};
