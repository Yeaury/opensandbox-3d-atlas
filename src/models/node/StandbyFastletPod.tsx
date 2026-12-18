import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps, type EntityModelState } from '../../primitives/ArchShell';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
} from '../../theme/materials';

export type StandbyFastletPodProps = BaseModelProps;

interface StandbyFastletBodyProps {
  size: [number, number, number];
  dimmed: boolean;
  scenarioActive: boolean;
  state: EntityModelState;
}

const BLADE_COLS = 5;
const BLADE_ROWS = 2;

const StandbyFastletBody: React.FC<StandbyFastletBodyProps> = ({
  size,
  dimmed,
  scenarioActive,
  state,
}) => {
  const [w, h, d] = size;
  const { tokens, cat, isHighlighted, interaction, xrayMode } = state;
  const ledMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const animRef = useRef({ dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' });
  animRef.current = { dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' };

  const blades = useMemo(() => {
    const out: Array<{ x: number; y: number; phase: number; warm: boolean }> = [];
    const spanX = w - 0.86;
    const rowYs = [-0.46, 0.5];
    for (let r = 0; r < BLADE_ROWS; r++) {
      for (let c = 0; c < BLADE_COLS; c++) {
        const x = -spanX / 2 + (c / (BLADE_COLS - 1)) * spanX;
        out.push({
          x,
          y: rowYs[r],
          phase: c * 0.7 + r * 1.4,
          warm: (c + r) % 2 === 0,
        });
      }
    }
    return out;
  }, [w]);

  useFrame(({ clock }) => {
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act, isDark } = animRef.current;
    const t = clock.getElapsedTime();
    for (let i = 0; i < blades.length; i++) {
      const m = ledMatsRef.current[i];
      if (!m) continue;
      if (dm) {
        m.emissiveIntensity = 0.05;
        continue;
      }
      const wave = 0.5 + 0.5 * Math.sin(t * (act ? 4.5 : 1.8) + blades[i].phase);
      const base = isDark ? 0.88 : 0.3;
      m.emissiveIntensity = base + wave * (hi || act ? 1.15 : 0.55);
    }
  });

  const frameProps = anodizedMetalProps(tokens, {
    variant: 'brushed',
    highlighted: isHighlighted,
    accentColor: cat.primary,
    dimmed,
  });

  const bladeProps = {
    ...anodizedMetalProps(tokens, {
      variant: 'base',
      highlighted: isHighlighted,
      accentColor: cat.primary,
      dimmed,
      xray: xrayMode,
    }),
    ...(tokens.mode === 'dark' && !dimmed
      ? {
          color: '#253956',
          emissive: isHighlighted ? cat.primary : '#11223d',
          emissiveIntensity: isHighlighted ? 0.22 : 0.34,
        }
      : {}),
  };

  const bladeW = (w - 1.1) / BLADE_COLS;
  const bladeH = 0.78;
  const bladeD = d - 0.68;

  return (
    <group>
      {/* Top & bottom chamfered open-rack trays */}
      <RoundedBox
        args={[w, 0.14, d]}
        radius={0.04}
        smoothness={2}
        position={[0, -h / 2 + 0.07, 0]}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'dark',
            highlighted: isHighlighted,
            accentColor: cat.primary,
            dimmed,
          })}
        />
      </RoundedBox>
      <RoundedBox
        args={[w, 0.12, d]}
        radius={0.04}
        smoothness={2}
        position={[0, h / 2 - 0.06, 0]}
        {...interaction}
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'dark',
            highlighted: isHighlighted,
            accentColor: cat.primary,
            dimmed,
          })}
        />
      </RoundedBox>

      {/* Subtle standby rack header LED strip for crisp Dark-mode separation (P2-03) */}
      {!dimmed && (
        <mesh position={[0, h / 2 - 0.055, d / 2 + 0.012]} raycast={() => null}>
          <boxGeometry args={[w * 0.72, 0.045, 0.024]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted })} />
        </mesh>
      )}

      {/* Center shelf divider */}
      <mesh position={[0, 0.02, 0]} raycast={() => null}>
        <boxGeometry args={[w - 0.24, 0.04, d - 0.24]} />
        <meshPhysicalMaterial {...frameProps} />
      </mesh>

      {/* 4 Brushed-Aluminum Corner Frame Posts */}
      {[
        [-w / 2 + 0.07, -d / 2 + 0.07],
        [w / 2 - 0.07, -d / 2 + 0.07],
        [-w / 2 + 0.07, d / 2 - 0.07],
        [w / 2 - 0.07, d / 2 - 0.07],
      ].map(([px, pz], idx) => (
        <mesh key={idx} position={[px, 0, pz]} {...interaction}>
          <boxGeometry args={[0.09, h - 0.12, 0.09]} />
          <meshPhysicalMaterial {...frameProps} />
        </mesh>
      ))}

      {/* Translucent Frosted Glass Open-Rack Envelope */}
      <mesh raycast={() => null}>
        <boxGeometry args={[w - 0.04, h - 0.18, d - 0.04]} />
        <meshPhysicalMaterial
          {...frostedGlassProps(tokens, {
            highlighted: isHighlighted,
            accentColor: cat.primary,
            opacity: tokens.mode === 'dark' ? 0.14 : 0.22,
            dimmed,
          })}
        />
        <Edges
          scale={1.001}
          threshold={18}
          color={isHighlighted ? cat.primary : tokens.materials.chamferEdge}
        />
      </mesh>

      {/* Miniature Vertical MicroVM Server Blades (Warm Standby Pool) */}
      {blades.map((b, idx) => {
        const ledColor = b.warm ? tokens.categories.vm.primary : cat.primary;
        return (
          <group key={idx} position={[b.x, b.y, 0]}>
            <RoundedBox
              args={[bladeW, bladeH, bladeD]}
              radius={0.025}
              smoothness={2}
              castShadow={!dimmed}
              {...interaction}
            >
              <meshPhysicalMaterial {...bladeProps} />
            </RoundedBox>
            {/* Front vertical pull bezel */}
            <mesh position={[0, 0, bladeD / 2 + 0.016]} raycast={() => null}>
              <boxGeometry args={[bladeW * 0.2, bladeH * 0.65, 0.022]} />
              <meshPhysicalMaterial {...frameProps} />
            </mesh>
            {/* Crisp standby status LED */}
            <mesh position={[0, bladeH * 0.34, bladeD / 2 + 0.022]} raycast={() => null}>
              <boxGeometry args={[bladeW * 0.72, 0.055, 0.024]} />
              <meshStandardMaterial
                ref={(el) => {
                  ledMatsRef.current[idx] = el;
                }}
                {...accentEmissiveProps(tokens, ledColor, { active: isHighlighted, dimmed })}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/**
 * Open-frame Warm Standby Fastlet Blade Rack (`fastlet-pod-2`), sharing clear visual DNA
 * with primary `Fastlet Pod #1` while contrasting immediately with the steel ISO container next door.
 */
export const StandbyFastletPod: React.FC<StandbyFastletPodProps> = (props) => {
  return (
    <ArchShell
      {...props}
      plinthHeight={0}
      fullBox={false}
      showStatusLed={false}
      labelOffset={props.labelOffset ?? [0, props.size[1] / 2 + 0.32, 0]}
    >
      {(state) => (
        <StandbyFastletBody
          size={props.size}
          dimmed={Boolean(props.dimmed)}
          scenarioActive={Boolean(props.scenarioActive)}
          state={state}
        />
      )}
    </ArchShell>
  );
};
