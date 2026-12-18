import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps, type EntityModelState } from '../../primitives/ArchShell';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  getSilkscreenTexture,
} from '../../theme/materials';

export type UblkRingBridgeProps = BaseModelProps;

interface UblkRingBridgeBodyProps {
  size: [number, number, number];
  dimmed: boolean;
  scenarioActive: boolean;
  state: EntityModelState;
}

const BEAD_ANGLES = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
const RING_RADIUS = 0.64;

const UblkRingBridgeBody: React.FC<UblkRingBridgeBodyProps> = ({
  size,
  dimmed,
  scenarioActive,
  state,
}) => {
  const { tokens, cat, isHighlighted, interaction, xrayMode } = state;
  const [w, h, d] = size;

  const goldFingersRef = useRef<THREE.InstancedMesh>(null);
  const sqOrbitRef = useRef<THREE.Group>(null);
  const cqOrbitRef = useRef<THREE.Group>(null);
  const sqRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const cqRingMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const pcbTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'pcb-traces'), [tokens.mode]);

  const animRef = useRef({ dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' });
  animRef.current = { dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' };

  // Front PCIe / NVMe golden edge connector fingers (with M-key gap)
  const fingerPositions = useMemo(() => {
    const xs: number[] = [];
    const totalSlots = 24;
    const span = w * 0.84;
    for (let i = 0; i < totalSlots; i++) {
      // Leave authentic NVMe M-key keying notch at slot 18..19
      if (i === 18 || i === 19) continue;
      xs.push(-span / 2 + (i / (totalSlots - 1)) * span);
    }
    return xs;
  }, [w]);

  useLayoutEffect(() => {
    const mesh = goldFingersRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const fy = -h / 2 + 0.11;
    const fz = d / 2 + 0.05;
    fingerPositions.forEach((fx, idx) => {
      dummy.position.set(fx, fy, fz);
      dummy.scale.set(0.075, 0.09, 0.18);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [fingerPositions, h, d]);

  useFrame(({ clock }, delta) => {
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act, isDark } = animRef.current;
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const orbitSpeed = act ? 3.2 : hi ? 1.8 : 0.75;

    if (sqOrbitRef.current && !dm) {
      sqOrbitRef.current.rotation.y -= dt * orbitSpeed;
    }
    if (cqOrbitRef.current && !dm) {
      cqOrbitRef.current.rotation.y += dt * orbitSpeed * 1.15;
    }

    const base = isDark ? 0.95 : 0.38;
    if (sqRingMatRef.current) {
      sqRingMatRef.current.emissiveIntensity = dm
        ? 0.05
        : act
          ? base * 1.85 + Math.sin(t * 5.0) * 0.5
          : hi
            ? base * 1.45
            : base;
    }
    if (cqRingMatRef.current) {
      cqRingMatRef.current.emissiveIntensity = dm
        ? 0.05
        : act
          ? base * 1.85 + Math.sin(t * 5.0 + 1.5) * 0.5
          : hi
            ? base * 1.45
            : base;
    }
  });

  const pcbY = -h / 2 + 0.1;
  const ringDeckY = 0.06;
  const ringZ = 0.32;

  return (
    <group>
      {/* Slim Chamfered NVMe PCB Carrier Board */}
      <RoundedBox
        args={[w, 0.2, d]}
        radius={0.04}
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

      {/* Side anodized card retention rails */}
      {[-w / 2 + 0.08, w / 2 - 0.08].map((rx, i) => (
        <mesh key={i} position={[rx, pcbY + 0.11, -0.15]} raycast={() => null}>
          <boxGeometry args={[0.1, 0.05, d - 0.5]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
      ))}

      {/* Front Golden PCIe / NVMe Edge Connector Fingers */}
      <instancedMesh
        ref={goldFingersRef}
        args={[undefined, undefined, fingerPositions.length]}
        frustumCulled={false}
        raycast={() => null}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })} />
      </instancedMesh>

      {/* Rear Finned Bridge Controller ASIC Heatsink */}
      <group position={[0, -0.08, -1.48]}>
        <RoundedBox args={[2.45, 0.18, 0.96]} radius={0.03} smoothness={2} {...interaction}>
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </RoundedBox>
        {[-0.96, -0.64, -0.32, 0, 0.32, 0.64, 0.96].map((fx, i) => (
          <mesh key={i} position={[fx, 0.14, 0]} raycast={() => null}>
            <boxGeometry args={[0.1, 0.14, 0.86]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
        ))}
      </group>

      {/* Shared Zero-Copy Ring Bridge Yoke connecting SQ Ring <-> CQ Ring */}
      <RoundedBox
        args={[1.65, 0.12, 0.42]}
        radius={0.03}
        smoothness={2}
        position={[0, ringDeckY - 0.1, ringZ]}
        {...interaction}
      >
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
      </RoundedBox>

      {/* Twin Luminous Circular io_uring Queue Rings (SQ Ring Left & CQ Ring Right) */}
      {([-0.82, 0.82] as const).map((rx, idx) => {
        const isSQ = idx === 0;
        const ringColor = isSQ ? cat.primary : cat.edge;
        return (
          <group key={rx} position={[rx, ringDeckY, ringZ]}>
            {/* Machined circular ring stator base */}
            <mesh position={[0, -0.15, 0]} castShadow={!dimmed} {...interaction}>
              <cylinderGeometry args={[RING_RADIUS + 0.1, RING_RADIUS + 0.14, 0.14, 32]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'base',
                  highlighted: isHighlighted,
                  accentColor: cat.primary,
                  dimmed,
                })}
              />
            </mesh>
            {/* Inner recessed hollow well */}
            <mesh position={[0, -0.075, 0]} raycast={() => null}>
              <cylinderGeometry args={[RING_RADIUS - 0.14, RING_RADIUS - 0.14, 0.04, 24]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
            </mesh>
            {/* Central hub post */}
            <mesh position={[0, -0.01, 0]} raycast={() => null}>
              <cylinderGeometry args={[0.14, 0.16, 0.18, 16]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>

            {/* Elevated Luminous io_uring Torus */}
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow={!dimmed} {...interaction}>
              <torusGeometry args={[RING_RADIUS, 0.068, 14, 36]} />
              <meshStandardMaterial
                ref={isSQ ? sqRingMatRef : cqRingMatRef}
                {...accentEmissiveProps(tokens, ringColor, { active: isHighlighted, dimmed })}
              />
            </mesh>

            {/* Orbiting Amber Data Beads */}
            <group ref={isSQ ? sqOrbitRef : cqOrbitRef} raycast={() => null}>
              {BEAD_ANGLES.map((ang, bi) => (
                <mesh
                  key={bi}
                  position={[Math.cos(ang) * RING_RADIUS, 0.105, Math.sin(ang) * RING_RADIUS]}
                >
                  <sphereGeometry args={[0.072, 12, 12]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, tokens.materials.goldContact, {
                      active: true,
                      dimmed,
                    })}
                  />
                </mesh>
              ))}
            </group>
          </group>
        );
      })}

      {/* Exposed East Diagnostic Trace + Sill Terminal extending to local [2.1, -0.26, 1.4] */}
      {!dimmed && (
        <group raycast={() => null}>
          <mesh position={[1.95, -0.35, 1.4]}>
            <boxGeometry args={[0.56, 0.04, 0.24]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
          </mesh>
          <mesh position={[1.95, -0.325, 1.4]}>
            <boxGeometry args={[0.54, 0.035, 0.1]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, cat.primary, {
                active: isHighlighted,
                intensity: isHighlighted ? (tokens.mode === 'dark' ? 1.4 : 0.65) : tokens.mode === 'dark' ? 0.72 : 0.3,
              })}
            />
          </mesh>
          <RoundedBox args={[0.26, 0.14, 0.6]} radius={0.03} smoothness={2} position={[2.1, -0.27, 1.4]}>
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, { variant: 'base', highlighted: isHighlighted, accentColor: cat.primary })}
            />
          </RoundedBox>
          <mesh position={[2.1, -0.195, 1.4]}>
            <boxGeometry args={[0.14, 0.035, 0.44]} />
            <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: true })} />
          </mesh>
        </group>
      )}
    </group>
  );
};

/**
 * NVMe / io_uring Block Device Ring Bridge (/dev/ublkb*).
 */
export const UblkRingBridge: React.FC<UblkRingBridgeProps> = (props) => {
  return (
    <ArchShell {...props} plinthHeight={0} showStatusLed={false}>
      {(state) => (
        <UblkRingBridgeBody
          size={props.size}
          dimmed={Boolean(props.dimmed)}
          scenarioActive={Boolean(props.scenarioActive)}
          state={state}
        />
      )}
    </ArchShell>
  );
};
