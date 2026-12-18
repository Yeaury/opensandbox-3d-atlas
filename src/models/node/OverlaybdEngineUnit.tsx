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

export type OverlaybdEngineUnitProps = BaseModelProps;

interface OverlaybdEngineUnitBodyProps {
  size: [number, number, number];
  dimmed: boolean;
  scenarioActive: boolean;
  state: EntityModelState;
}

const GUIDE_POST_ANGLES = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
const STREAM_PIP_XS = [-0.62, -0.44, 0.44, 0.62];

const OverlaybdEngineUnitBody: React.FC<OverlaybdEngineUnitBodyProps> = ({
  size,
  dimmed,
  scenarioActive,
  state,
}) => {
  const { tokens, cat, isHighlighted, interaction, xrayMode } = state;
  const [w, h, d] = size;

  const waferStackRef = useRef<THREE.Group>(null);
  const heartbeatMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const ventTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'vent-grille'), [tokens.mode]);
  const brushedTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'brushed-metal'), [tokens.mode]);

  const animRef = useRef({ dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' });
  animRef.current = { dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' };

  useFrame(({ clock }, delta) => {
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act, isDark } = animRef.current;
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    if (waferStackRef.current && !dm) {
      const spinSpeed = act ? 1.85 : hi ? 0.9 : 0.25;
      waferStackRef.current.rotation.y += dt * spinSpeed;
    }

    // Authentic double-pulse USER_RECOVERY heartbeat LED cadence
    if (heartbeatMatRef.current) {
      if (dm) {
        heartbeatMatRef.current.emissiveIntensity = 0.05;
      } else {
        const cycle = (t * (act ? 1.6 : 0.95)) % 1;
        const beat1 = Math.exp(-Math.pow((cycle - 0.16) / 0.065, 2));
        const beat2 = Math.exp(-Math.pow((cycle - 0.34) / 0.075, 2)) * 0.8;
        const pulse = Math.max(beat1, beat2);
        const base = isDark ? 0.65 : 0.28;
        const peak = isDark ? (act ? 2.4 : 1.65) : act ? 1.05 : 0.72;
        heartbeatMatRef.current.emissiveIntensity = base + pulse * peak;
      }
    }
  });

  const bodyW = w * 0.92;
  const bodyH = 0.44;
  const bodyD = d * 0.88;
  const bodyY = -h / 2 + 0.14 + bodyH / 2;
  const deckTopY = bodyY + bodyH / 2;

  const cyanAccent = tokens.categories.control.primary;
  const amberAccent = cat.primary;

  const wafers = [
    { y: 0.11, radius: 0.72, rimColor: cyanAccent, variant: 'dark' as const },
    { y: 0.25, radius: 0.64, rimColor: amberAccent, variant: 'base' as const },
    { y: 0.39, radius: 0.56, rimColor: cat.edge, variant: 'brushed' as const },
  ];

  return (
    <group>
      {/* Lower Chamfered Block-Stream Decoding Engine Chassis */}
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
            accentColor: amberAccent,
            dimmed,
            xray: xrayMode,
          })}
        />
        {isHighlighted && !dimmed && <Edges scale={1.006} threshold={20} color={amberAccent} />}
      </RoundedBox>

      {/* Side Ventilated Cooling Louver Plates */}
      {([-1, 1] as const).map((side) => (
        <mesh
          key={side}
          position={[side * (bodyW / 2 + 0.01), bodyY, 0]}
          rotation={[0, side * (Math.PI / 2), 0]}
          raycast={() => null}
        >
          <planeGeometry args={[bodyD - 0.36, bodyH - 0.14]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', map: ventTex, dimmed })} />
        </mesh>
      ))}

      {/* Front Recessed Decoder Fascia + Pulsing USER_RECOVERY Heartbeat LED */}
      <group position={[0, bodyY, bodyD / 2 + 0.015]} raycast={() => null}>
        <RoundedBox args={[bodyW - 0.28, bodyH - 0.14, 0.06]} radius={0.02} smoothness={2}>
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </RoundedBox>

        {/* Central Brushed Bezel Collar & Heartbeat LED Dome */}
        <mesh position={[0, 0, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.135, 0.145, 0.04, 20]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
        <mesh position={[0, 0, 0.06]}>
          <sphereGeometry args={[0.095, 16, 12]} />
          <meshStandardMaterial
            ref={heartbeatMatRef}
            {...accentEmissiveProps(tokens, tokens.status.healthy, { active: true, dimmed })}
          />
        </mesh>

        {/* Flanking 1MiB Block-Stream Micro LEDs */}
        {STREAM_PIP_XS.map((px, i) => (
          <mesh key={i} position={[px, 0, 0.042]}>
            <boxGeometry args={[0.095, 0.06, 0.025]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, i < 2 ? cyanAccent : amberAccent, {
                active: isHighlighted || scenarioActive,
                dimmed,
              })}
            />
          </mesh>
        ))}
      </group>

      {/* Top Coaxial 3-Layer Stacked Wafer Disk Assembly */}
      <group position={[0, deckTopY, 0]}>
        {/* Recessed wafer cradle collar */}
        <mesh position={[0, 0.025, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.82, 0.86, 0.05, 32]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </mesh>

        {/* 3 Slim Brushed Guide Columns at 120 deg */}
        {GUIDE_POST_ANGLES.map((ang, i) => (
          <mesh
            key={i}
            position={[Math.cos(ang) * 0.77, 0.24, Math.sin(ang) * 0.77]}
            raycast={() => null}
          >
            <cylinderGeometry args={[0.032, 0.038, 0.44, 10]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
        ))}

        {/* Rotating 3 Miniature Coaxial Layered Wafer Disks */}
        <group ref={waferStackRef}>
          {/* Central machined spindle shaft */}
          <mesh position={[0, 0.24, 0]} castShadow={!dimmed} {...interaction}>
            <cylinderGeometry args={[0.15, 0.18, 0.46, 18]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>

          {wafers.map((wf, idx) => (
            <group key={idx} position={[0, wf.y, 0]}>
              <mesh castShadow={!dimmed} {...interaction}>
                <cylinderGeometry args={[wf.radius, wf.radius, 0.055, 32]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: wf.variant,
                    map: wf.variant === 'brushed' ? brushedTex : null,
                    highlighted: isHighlighted,
                    accentColor: amberAccent,
                    dimmed,
                  })}
                />
              </mesh>
              {/* Luminous Amber / Cyan Layered Rim Torus */}
              <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                <torusGeometry args={[wf.radius + 0.008, 0.024, 10, 36]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, wf.rimColor, {
                    active: isHighlighted || scenarioActive,
                    dimmed,
                  })}
                />
              </mesh>
            </group>
          ))}

          {/* Top machined spindle cap + indexing pip */}
          <mesh position={[0, 0.47, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.18, 0.16, 0.04, 16]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'base', dimmed })} />
          </mesh>
          <mesh position={[0.38, 0.422, 0]} raycast={() => null}>
            <boxGeometry args={[0.14, 0.02, 0.05]} />
            <meshStandardMaterial {...accentEmissiveProps(tokens, amberAccent, { active: true, dimmed })} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

/**
 * Compact Block-Stream Decoding Engine with 3 Coaxial Layered Wafer Disks & USER_RECOVERY Heartbeat LED.
 */
export const OverlaybdEngineUnit: React.FC<OverlaybdEngineUnitProps> = (props) => {
  return (
    <ArchShell {...props} plinthHeight={0.14} showStatusLed={false}>
      {(state) => (
        <OverlaybdEngineUnitBody
          size={props.size}
          dimmed={Boolean(props.dimmed)}
          scenarioActive={Boolean(props.scenarioActive)}
          state={state}
        />
      )}
    </ArchShell>
  );
};
