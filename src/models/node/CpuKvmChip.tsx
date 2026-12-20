import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps, type EntityModelState } from '../../primitives/ArchShell';
import { SelectionBeacon } from '../../primitives/SelectionBeacon';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  getSilkscreenTexture,
} from '../../theme/materials';

export interface CpuKvmChipProps extends BaseModelProps {
  /** Slide out a half-exposed front inspection CPU package in L1 X-Ray view (P2-01) */
  exposedSled?: boolean;
}

interface CpuKvmChipBodyProps {
  size: [number, number, number];
  dimmed: boolean;
  scenarioActive: boolean;
  exposedSled: boolean;
  state: EntityModelState;
}

const CpuKvmChipBody: React.FC<CpuKvmChipBodyProps> = ({
  size,
  dimmed,
  scenarioActive,
  exposedSled,
  state,
}) => {
  const { tokens, cat, isHighlighted, interaction, xrayMode } = state;
  const [w, h, d] = size;

  const pinsRef = useRef<THREE.InstancedMesh>(null);
  const outerRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const innerRingMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const pcbTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'pcb-traces'), [tokens.mode]);
  const brushedTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'brushed-metal'), [tokens.mode]);

  const animStateRef = useRef({ dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' });
  animStateRef.current = { dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' };

  // Perimeter golden LGA contact pin array around the PCB edge (52 pins, 1 draw call)
  const pinTransforms = useMemo(() => {
    const items: Array<{ x: number; z: number; sx: number; sz: number }> = [];
    const yEdgeX = w / 2 - 0.14;
    const yEdgeZ = d / 2 - 0.14;
    const countX = 11;
    const countZ = 15;

    for (let i = 0; i < countX; i++) {
      const x = -w * 0.4 + (i / (countX - 1)) * (w * 0.8);
      items.push({ x, z: yEdgeZ, sx: 0.12, sz: 0.2 });
      items.push({ x, z: -yEdgeZ, sx: 0.12, sz: 0.2 });
    }
    for (let i = 0; i < countZ; i++) {
      const z = -d * 0.41 + (i / (countZ - 1)) * (d * 0.82);
      items.push({ x: -yEdgeX, z, sx: 0.2, sz: 0.12 });
      items.push({ x: yEdgeX, z, sx: 0.2, sz: 0.12 });
    }
    return items;
  }, [w, d]);

  useLayoutEffect(() => {
    const mesh = pinsRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const pinY = -h / 2 + 0.22;
    pinTransforms.forEach((p, idx) => {
      dummy.position.set(p.x, pinY, p.z);
      dummy.scale.set(p.sx, 0.036, p.sz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [pinTransforms, h]);

  useFrame(({ clock }) => {
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act, isDark } = animStateRef.current;
    const t = clock.getElapsedTime();
    const base = isDark ? 0.95 : 0.36;
    if (outerRingMatRef.current) {
      outerRingMatRef.current.emissiveIntensity = dm
        ? 0.05
        : act
          ? base * 1.9 + Math.sin(t * 5.2) * 0.55
          : hi
            ? base * 1.45
            : base;
    }
    if (innerRingMatRef.current) {
      innerRingMatRef.current.emissiveIntensity = dm
        ? 0.05
        : act
          ? base * 2.1 + Math.sin(t * 5.2 + 1.2) * 0.65
          : hi
            ? base * 1.65
            : base * 1.15;
    }
  });

  const pcbY = -h / 2 + 0.11;
  const ihsBaseY = -h / 2 + 0.32;
  const ihsCrownY = -h / 2 + 0.48;
  const ringY = -h / 2 + 0.585;

  return (
    <group>
      {/* Chamfered PCB Processor Substrate seated flush at -h/2 */}
      <RoundedBox
        args={[w, 0.22, d]}
        radius={0.045}
        smoothness={3}
        position={[0, pcbY, 0]}
        castShadow={!dimmed}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'pcb',
            map: pcbTex,
            highlighted: isHighlighted,
            accentColor: cat.primary,
            dimmed,
            xray: xrayMode,
          })}
        />
        {isHighlighted && !dimmed && <Edges scale={1.004} threshold={20} color={cat.primary} />}
      </RoundedBox>

      {/* Perimeter Golden Contact Pins / LGA Pads (InstancedMesh) */}
      <instancedMesh
        ref={pinsRef}
        args={[undefined, undefined, pinTransforms.length]}
        frustumCulled={false}
        raycast={() => null}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'gold',
            dimmed,
          })}
        />
      </instancedMesh>

      {/* Corner Pin-1 Alignment Golden Triangle Marker */}
      <mesh
        position={[-w * 0.37, -h / 2 + 0.245, d * 0.39]}
        rotation={[0, Math.PI / 4, 0]}
        raycast={() => null}
      >
        <cylinderGeometry args={[0.17, 0.17, 0.045, 3]} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })} />
      </mesh>

      {/* Brushed Retention Socket Collar + 4 Corner Torx Screws */}
      <RoundedBox
        args={[w * 0.78, 0.1, d * 0.78]}
        radius={0.03}
        smoothness={2}
        position={[0, -h / 2 + 0.24, 0]}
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
      {[
        [-w * 0.34, -d * 0.34],
        [w * 0.34, -d * 0.34],
        [-w * 0.34, d * 0.34],
        [w * 0.34, d * 0.34],
      ].map(([sx, sz], i) => (
        <mesh key={i} position={[sx, -h / 2 + 0.31, sz]} raycast={() => null}>
          <cylinderGeometry args={[0.075, 0.075, 0.05, 6]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
      ))}

      {/* Raised Stepped Brushed-Aluminum Integrated Heat Spreader (IHS) */}
      <RoundedBox
        args={[w * 0.68, 0.18, d * 0.68]}
        radius={0.05}
        smoothness={3}
        position={[0, ihsBaseY, 0]}
        castShadow={!dimmed}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'brushed',
            map: brushedTex,
            highlighted: isHighlighted,
            accentColor: cat.primary,
            dimmed,
          })}
        />
      </RoundedBox>

      <RoundedBox
        args={[w * 0.56, 0.16, d * 0.56]}
        radius={0.055}
        smoothness={3}
        position={[0, ihsCrownY, 0]}
        castShadow={!dimmed}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'brushed',
            map: brushedTex,
            highlighted: isHighlighted,
            accentColor: cat.primary,
            dimmed,
          })}
        />
        {isHighlighted && !dimmed && <Edges scale={1.005} threshold={22} color={cat.primary} />}
      </RoundedBox>

      {/* Recessed dark die well on top of IHS */}
      <mesh position={[0, ringY - 0.015, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.84, 0.86, 0.03, 36]} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
      </mesh>

      {/* Twin Concentric Recessed Glowing Emerald KVM Virtualization Rings (VMX root / non-root) */}
      <mesh position={[0, ringY + 0.008, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[0.72, 0.044, 12, 36]} />
        <meshStandardMaterial
          ref={outerRingMatRef}
          {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted, dimmed })}
        />
      </mesh>
      <mesh position={[0, ringY + 0.012, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[0.42, 0.038, 12, 32]} />
        <meshStandardMaterial
          ref={innerRingMatRef}
          {...accentEmissiveProps(tokens, cat.edge, { active: isHighlighted, dimmed })}
        />
      </mesh>
      {/* Central VMX hypervisor core emblem */}
      <mesh position={[0, ringY + 0.01, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.16, 0.18, 0.04, 6]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted, dimmed })}
        />
      </mesh>

      {/* Exposed Front Diagnostic Trace + Sill Terminal Bar (and L1 half-exposed CPU hot-swap showcase tray, P2-01) */}
      {!dimmed && (
        <group>
          <mesh position={[0, -0.35, 4.75]} raycast={() => null}>
            <boxGeometry args={[0.26, 0.04, 5.1]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
          </mesh>
          <mesh position={[0, -0.325, 4.75]} raycast={() => null}>
            <boxGeometry args={[0.1, 0.035, 5.05]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, cat.primary, {
                active: isHighlighted,
                intensity: isHighlighted ? (tokens.mode === 'dark' ? 1.4 : 0.65) : tokens.mode === 'dark' ? 0.72 : 0.3,
              })}
            />
          </mesh>

          {exposedSled ? (
            /* L1 Front Pull-Out Inspection Tray: reveals gleaming IHS CPU die, gold LGA fingers & twin KVM rings! */
            <group position={[0, -0.22, 8.22]} {...interaction}>
              {/* Chamfered PCB inspection carrier sled */}
              <RoundedBox args={[2.55, 0.16, 1.75]} radius={0.04} smoothness={2} castShadow receiveShadow>
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'pcb',
                    map: pcbTex,
                    highlighted: isHighlighted,
                    accentColor: cat.primary,
                  })}
                />
                {isHighlighted && <Edges scale={1.004} threshold={20} color={cat.primary} />}
              </RoundedBox>
              {/* Front & side gold LGA edge contact arrays */}
              {[-0.95, -0.68, -0.41, -0.14, 0.14, 0.41, 0.68, 0.95].map((gx, i) => (
                <mesh key={i} position={[gx, 0.085, 0.76]} raycast={() => null}>
                  <boxGeometry args={[0.14, 0.032, 0.16]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold' })} />
                </mesh>
              ))}
              {/* Raised brushed-aluminum IHS processor lid */}
              <RoundedBox args={[1.62, 0.16, 1.18]} radius={0.045} smoothness={3} position={[0, 0.14, -0.04]} castShadow>
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'brushed',
                    map: brushedTex,
                    highlighted: isHighlighted,
                    accentColor: cat.primary,
                  })}
                />
              </RoundedBox>
              {/* Twin concentric glowing emerald KVM rings on exposed IHS */}
              <mesh position={[0, 0.23, -0.04]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                <torusGeometry args={[0.42, 0.036, 10, 32]} />
                <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted })} />
              </mesh>
              <mesh position={[0, 0.232, -0.04]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                <torusGeometry args={[0.23, 0.03, 10, 26]} />
                <meshStandardMaterial {...accentEmissiveProps(tokens, cat.edge, { active: isHighlighted })} />
              </mesh>
              <mesh position={[0, 0.23, -0.04]} raycast={() => null}>
                <cylinderGeometry args={[0.095, 0.105, 0.035, 6]} />
                <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: true })} />
              </mesh>
              {/* Brushed front pull handle */}
              <mesh position={[0, -0.02, 0.96]} rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
                <cylinderGeometry args={[0.032, 0.032, 1.05, 10]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
              </mesh>
              <SelectionBeacon size={[2.65, 0.56, 1.85]} color={cat.primary} active={state.isSelected} position={[0, 0.12, 0]} />
            </group>
          ) : (
            <group raycast={() => null}>
              <RoundedBox args={[0.62, 0.14, 0.26]} radius={0.03} smoothness={2} position={[0, -0.27, 7.25]}>
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'base', highlighted: isHighlighted, accentColor: cat.primary })}
                />
              </RoundedBox>
              <mesh position={[0, -0.195, 7.25]}>
                <boxGeometry args={[0.46, 0.035, 0.14]} />
                <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: true })} />
              </mesh>
            </group>
          )}
        </group>
      )}
    </group>
  );
};

/**
 * Hardware Virtualization CPU Processor Package (/dev/kvm).
 */
export const CpuKvmChip: React.FC<CpuKvmChipProps> = ({ exposedSled = false, ...props }) => {
  return (
    <ArchShell {...props} plinthHeight={0} showStatusLed={false}>
      {(state) => (
        <CpuKvmChipBody
          size={props.size}
          dimmed={Boolean(props.dimmed)}
          scenarioActive={Boolean(props.scenarioActive)}
          exposedSled={exposedSled}
          state={state}
        />
      )}
    </ArchShell>
  );
};
