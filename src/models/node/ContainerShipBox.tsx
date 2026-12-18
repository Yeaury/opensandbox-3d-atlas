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

export type ContainerShipBoxProps = BaseModelProps;

const SIDE_RIB_COUNT = 8;
const REAR_RIB_COUNT = 10;
const ROOF_RIB_COUNT = 9;

interface ContainerShipBodyProps {
  size: [number, number, number];
  dimmed: boolean;
  scenarioActive: boolean;
  state: EntityModelState;
}

const ContainerShipBody: React.FC<ContainerShipBodyProps> = ({
  size,
  dimmed,
  scenarioActive,
  state,
}) => {
  const [w, h, d] = size;
  const { theme, tokens, cat, isHighlighted, interaction, xrayMode } = state;
  const stripeMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const corrugatedTex = useMemo(() => getSilkscreenTexture(theme, 'corrugated-panel'), [theme]);

  const cornerCastings = useMemo<Array<[number, number, number]>>(
    () => [
      [-w / 2 + 0.12, -h / 2 + 0.12, -d / 2 + 0.12],
      [w / 2 - 0.12, -h / 2 + 0.12, -d / 2 + 0.12],
      [-w / 2 + 0.12, -h / 2 + 0.12, d / 2 - 0.12],
      [w / 2 - 0.12, -h / 2 + 0.12, d / 2 - 0.12],
      [-w / 2 + 0.12, h / 2 - 0.12, -d / 2 + 0.12],
      [w / 2 - 0.12, h / 2 - 0.12, -d / 2 + 0.12],
      [-w / 2 + 0.12, h / 2 - 0.12, d / 2 - 0.12],
      [w / 2 - 0.12, h / 2 - 0.12, d / 2 - 0.12],
    ],
    [w, h, d],
  );

  const sideRibZs = useMemo(
    () =>
      Array.from({ length: SIDE_RIB_COUNT }, (_, i) => {
        const span = d - 0.56;
        return -span / 2 + (i / (SIDE_RIB_COUNT - 1)) * span;
      }),
    [d],
  );

  const rearRibXs = useMemo(
    () =>
      Array.from({ length: REAR_RIB_COUNT }, (_, i) => {
        const span = w - 0.56;
        return -span / 2 + (i / (REAR_RIB_COUNT - 1)) * span;
      }),
    [w],
  );

  const roofRibXs = useMemo(
    () =>
      Array.from({ length: ROOF_RIB_COUNT }, (_, i) => {
        const span = w - 0.62;
        return -span / 2 + (i / (ROOF_RIB_COUNT - 1)) * span;
      }),
    [w],
  );

  const animRef = useRef({ dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' });
  animRef.current = { dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' };

  useFrame(({ clock }) => {
    const mat = stripeMatRef.current;
    if (!mat) return;
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act, isDark } = animRef.current;
    if (dm) {
      mat.emissiveIntensity = 0.06;
      return;
    }
    const t = clock.getElapsedTime();
    const base = isDark ? 0.85 : 0.35;
    mat.emissiveIntensity = act
      ? base * 1.85 + Math.sin(t * 4.5) * 0.5
      : hi
        ? base * 1.4
        : base;
  });

  const frameProps = anodizedMetalProps(tokens, {
    variant: 'brushed',
    highlighted: isHighlighted,
    accentColor: cat.primary,
    dimmed,
    xray: xrayMode,
  });

  const wallProps = anodizedMetalProps(tokens, {
    variant: 'base',
    highlighted: isHighlighted,
    accentColor: cat.primary,
    dimmed,
    xray: xrayMode,
    map: corrugatedTex,
  });

  const ribProps = anodizedMetalProps(tokens, {
    variant: 'dark',
    highlighted: isHighlighted,
    accentColor: cat.primary,
    dimmed,
    xray: xrayMode,
  });

  const doorProps = anodizedMetalProps(tokens, {
    variant: 'base',
    highlighted: isHighlighted,
    accentColor: cat.primary,
    dimmed,
    xray: xrayMode,
  });

  return (
    <group>
      {/* Core ISO Shipping Container Box */}
      <RoundedBox
        args={[w - 0.14, h - 0.16, d - 0.14]}
        radius={0.04}
        smoothness={2}
        castShadow={!dimmed}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial {...wallProps} />
        {isHighlighted && !dimmed && <Edges scale={1.003} threshold={20} color={cat.primary} />}
      </RoundedBox>

      {/* 8 Iconic ISO Corner Twist-Lock Castings */}
      {cornerCastings.map((pos, idx) => (
        <mesh key={idx} position={pos} castShadow={!dimmed} {...interaction}>
          <boxGeometry args={[0.26, 0.26, 0.26]} />
          <meshPhysicalMaterial {...frameProps} />
        </mesh>
      ))}

      {/* Heavy Top & Bottom Longitudinal & Transverse Structural Rails */}
      {[-h / 2 + 0.09, h / 2 - 0.09].map((ry, rIdx) => (
        <group key={rIdx}>
          {[-d / 2 + 0.09, d / 2 - 0.09].map((rz, zIdx) => (
            <mesh key={`x-${zIdx}`} position={[0, ry, rz]} {...interaction}>
              <boxGeometry args={[w - 0.2, 0.14, 0.14]} />
              <meshPhysicalMaterial {...frameProps} />
            </mesh>
          ))}
          {[-w / 2 + 0.09, w / 2 - 0.09].map((rx, xIdx) => (
            <mesh key={`z-${xIdx}`} position={[rx, ry, 0]} {...interaction}>
              <boxGeometry args={[0.14, 0.14, d - 0.2]} />
              <meshPhysicalMaterial {...frameProps} />
            </mesh>
          ))}
        </group>
      ))}

      {/* 4 Vertical Corner Structural Posts */}
      {[
        [-w / 2 + 0.09, -d / 2 + 0.09],
        [w / 2 - 0.09, -d / 2 + 0.09],
        [-w / 2 + 0.09, d / 2 - 0.09],
        [w / 2 - 0.09, d / 2 - 0.09],
      ].map(([px, pz], idx) => (
        <mesh key={idx} position={[px, 0, pz]} {...interaction}>
          <boxGeometry args={[0.14, h - 0.22, 0.14]} />
          <meshPhysicalMaterial {...frameProps} />
        </mesh>
      ))}

      {/* 3D Physical Steel Corrugation Ribs: Left (-X) & Right (+X) Side Walls */}
      {[-1, 1].map((side) =>
        sideRibZs.map((rz, idx) => (
          <mesh
            key={`side-${side}-${idx}`}
            position={[side * (w / 2 - 0.055), 0, rz]}
            castShadow={!dimmed}
            {...interaction}
          >
            <boxGeometry args={[0.075, h - 0.36, 0.11]} />
            <meshPhysicalMaterial {...ribProps} />
          </mesh>
        )),
      )}

      {/* 3D Physical Steel Corrugation Ribs: Rear Wall (-Z) */}
      {rearRibXs.map((rx, idx) => (
        <mesh
          key={`rear-${idx}`}
          position={[rx, 0, -d / 2 + 0.055]}
          castShadow={!dimmed}
          {...interaction}
        >
          <boxGeometry args={[0.11, h - 0.36, 0.075]} />
          <meshPhysicalMaterial {...ribProps} />
        </mesh>
      ))}

      {/* 3D Physical Roof Corrugation Ribs (+Y) */}
      {roofRibXs.map((rx, idx) => (
        <mesh
          key={`roof-${idx}`}
          position={[rx, h / 2 - 0.045, 0]}
          castShadow={!dimmed}
          {...interaction}
        >
          <boxGeometry args={[0.14, 0.065, d - 0.34]} />
          <meshPhysicalMaterial {...ribProps} />
        </mesh>
      ))}

      {/* Front (+Z) Double Cargo Doors with Recessed Center Seam & 4 Vertical Locking Cam Rods */}
      <group position={[0, 0, d / 2 - 0.04]}>
        {/* Left & right door leaves */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * (w * 0.22), 0, 0]}>
            <RoundedBox
              args={[w * 0.42, h - 0.34, 0.08]}
              radius={0.02}
              smoothness={2}
              {...interaction}
            >
              <meshPhysicalMaterial {...doorProps} />
            </RoundedBox>
            {/* 2 vertical steel locking cam rods per door */}
            {[-0.28, 0.28].map((rx, rIdx) => (
              <group key={rIdx} position={[rx, 0, 0.065]}>
                <mesh raycast={() => null}>
                  <cylinderGeometry args={[0.024, 0.024, h - 0.48, 8]} />
                  <meshPhysicalMaterial {...frameProps} />
                </mesh>
                {/* Handle latch lever */}
                <mesh position={[0, -0.32, 0.028]} raycast={() => null}>
                  <boxGeometry args={[0.12, 0.06, 0.04]} />
                  <meshPhysicalMaterial {...frameProps} />
                </mesh>
              </group>
            ))}
          </group>
        ))}

        {/* Dark vertical center door seam */}
        <mesh position={[0, 0, 0.035]} raycast={() => null}>
          <boxGeometry args={[0.04, h - 0.34, 0.03]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </mesh>
      </group>

      {/* Crisp Upper Emerald Shipping-Line Accent Stripe (<= 10% surface area) */}
      {!dimmed && (
        <>
          <mesh position={[0, h / 2 - 0.24, d / 2 + 0.025]} raycast={() => null}>
            <boxGeometry args={[w - 0.48, 0.07, 0.03]} />
            <meshStandardMaterial
              ref={stripeMatRef}
              {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted, dimmed })}
            />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh
              key={`stripe-${side}`}
              position={[side * (w / 2 - 0.01), h / 2 - 0.24, 0]}
              raycast={() => null}
            >
              <boxGeometry args={[0.03, 0.07, d - 0.48]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted, dimmed })}
              />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
};

/**
 * Unmistakable ISO Corrugated Steel Shipping Container for `container-sandbox-pod`
 * (`BatchSandbox` / `Kata` / `execd --init-mode`), creating instant silhouette contrast
 * against the open vertical blade-rack Fastlet Pods right beside it.
 */
export const ContainerShipBox: React.FC<ContainerShipBoxProps> = (props) => {
  return (
    <ArchShell
      {...props}
      plinthHeight={0}
      fullBox={false}
      showStatusLed={false}
      labelOffset={props.labelOffset ?? [0, props.size[1] / 2 + 0.34, 0]}
    >
      {(state) => (
        <ContainerShipBody
          size={props.size}
          dimmed={Boolean(props.dimmed)}
          scenarioActive={Boolean(props.scenarioActive)}
          state={state}
        />
      )}
    </ArchShell>
  );
};
