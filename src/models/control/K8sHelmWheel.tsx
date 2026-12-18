import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps } from '../../primitives/ArchShell';
import { HelmWheelRelief } from '../../primitives/SvgRelief';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
} from '../../theme/materials';

export type K8sHelmWheelProps = BaseModelProps;

/**
 * 4 perimeter CRD wafer sockets around the octagonal pedestal:
 * Sandbox, SandboxPool, SandboxTemplate, SandboxSnapshot.
 */
const CRD_SOCKETS: Array<{
  key: string;
  x: number;
  z: number;
  rotY: number;
  tint: string;
}> = [
  { key: 'sandbox', x: -1.66, z: 0.88, rotY: 0.42, tint: '#38bdf8' },
  { key: 'sandbox-pool', x: -1.72, z: -0.78, rotY: -0.42, tint: '#22d3ee' },
  { key: 'sandbox-template', x: 1.72, z: -0.78, rotY: 0.42, tint: '#818cf8' },
  { key: 'sandbox-snapshot', x: 1.66, z: 0.88, rotY: -0.42, tint: '#f59e0b' },
];

/**
 * Kubernetes API Server (`k8s-apiserver`, size [4.6, 2.3, 3.4]).
 * Chamfered octagonal anodized pedestal base (plinthHeight=0), 18°-tilted brushed-metal
 * pedestal yoke holding a continuously spinning 7-spoke Helm Wheel, and 4 slotted
 * vertical translucent CRD wafers that shimmer sequentially when active.
 */
export const K8sHelmWheel: React.FC<K8sHelmWheelProps> = (baseProps) => {
  const { size, dimmed = false, scenarioActive = false } = baseProps;
  const [, h] = size;

  const wheelSpinRef = useRef<THREE.Group>(null);
  const statusArcRef = useRef<THREE.MeshStandardMaterial>(null);
  const waferEdgeRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const spinAngleRef = useRef(0);

  // Pedestal rests flush at local y = -h / 2 (-1.15)
  const baseY = -h / 2;
  const skirtH = 0.08;
  const bodyH = 0.28;
  const deckTopY = baseY + skirtH + bodyH; // -0.79
  const wheelAxleY = 0.22; // wheel radius*1.37*cos(0.32) ≈ 0.88 -> spans [-0.66, +1.10] inside [-1.15, +1.15]

  useFrame(({ clock }, rawDelta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(rawDelta, 0.05);

    // Smooth continuous slow spin of the 7-spoke helm wheel
    if (wheelSpinRef.current) {
      const speed = scenarioActive ? 0.92 : 0.34;
      spinAngleRef.current -= dt * speed;
      wheelSpinRef.current.rotation.z = spinAngleRef.current;
    }

    // Sequential shimmer wave across the 4 perimeter CRD wafers
    for (let i = 0; i < CRD_SOCKETS.length; i++) {
      const mat = waferEdgeRefs.current[i];
      if (!mat) continue;
      if (dimmed) {
        mat.emissiveIntensity = 0.05;
      } else if (scenarioActive) {
        const wave = 0.5 + 0.5 * Math.sin(t * 4.4 - i * 1.25);
        mat.emissiveIntensity = 0.75 + wave * 1.35;
      } else {
        const gentle = 0.5 + 0.5 * Math.sin(t * 1.8 - i * 0.9);
        mat.emissiveIntensity = 0.45 + gentle * 0.4;
      }
    }

    if (statusArcRef.current) {
      statusArcRef.current.emissiveIntensity = dimmed
        ? 0.06
        : scenarioActive
          ? 1.55 + Math.sin(t * 5.0) * 0.45
          : 0.82;
    }
  });

  return (
    <ArchShell {...baseProps} plinthHeight={0} showStatusLed={false}>
      {(state) => {
        const { tokens, cat, isHighlighted, interaction } = state;

        return (
          <group>
            {/* ===================== CHAMFERED OCTAGONAL PEDESTAL BASE ===================== */}
            {/* Lower dark chamfer skirt flush at y = -h / 2 */}
            <mesh
              position={[0, baseY + skirtH / 2, 0]}
              rotation={[0, Math.PI / 8, 0]}
              castShadow={!dimmed}
              receiveShadow
              {...interaction}
            >
              <cylinderGeometry args={[1.66, 1.58, skirtH, 8]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'dark',
                  highlighted: isHighlighted,
                  accentColor: cat.primary,
                  dimmed,
                })}
              />
            </mesh>

            {/* Main octagonal anodized body */}
            <mesh
              position={[0, baseY + skirtH + bodyH / 2, 0]}
              rotation={[0, Math.PI / 8, 0]}
              castShadow={!dimmed}
              receiveShadow
              {...interaction}
            >
              <cylinderGeometry args={[1.52, 1.66, bodyH, 8]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'base',
                  highlighted: isHighlighted,
                  accentColor: cat.primary,
                  dimmed,
                })}
              />
              {isHighlighted && !dimmed && <Edges scale={1.003} threshold={20} color={cat.primary} />}
            </mesh>

            {/* Top brushed-metal octagonal trim ring */}
            <mesh
              position={[0, deckTopY + 0.025, 0]}
              rotation={[0, Math.PI / 8, 0]}
              castShadow={!dimmed}
              receiveShadow
              {...interaction}
            >
              <cylinderGeometry args={[1.26, 1.38, 0.05, 8]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
              />
            </mesh>

            {/* Front octagonal status LED bar */}
            {!dimmed && (
              <mesh position={[0, deckTopY - 0.05, 1.46]} raycast={() => null}>
                <boxGeometry args={[1.02, 0.04, 0.06]} />
                <meshStandardMaterial
                  ref={statusArcRef}
                  {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted, dimmed })}
                />
              </mesh>
            )}

            {/* ===================== 18°-TILTED BRUSHED YOKE & SPINNING HELM WHEEL ===================== */}
            {/* Rear stanchion plinth under the yoke */}
            <RoundedBox
              args={[0.92, 0.24, 0.72]}
              radius={0.04}
              smoothness={2}
              position={[0, deckTopY + 0.14, -0.22]}
              castShadow={!dimmed}
              {...interaction}
            >
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
              />
            </RoundedBox>

            {/* Tilted yoke assembly (rotation=[-0.32, 0, 0] ≈ 18.3° facing L0 camera) */}
            <group position={[0, wheelAxleY, -0.06]} rotation={[-0.32, 0, 0]}>
              {/* Twin brushed-metal vertical yoke fork arms reaching down to stanchion */}
              {[-0.3, 0.3].map((ax, idx) => (
                <mesh
                  key={idx}
                  position={[ax, -0.42, -0.22]}
                  rotation={[0.06, 0, idx === 0 ? -0.1 : 0.1]}
                  castShadow={!dimmed}
                  {...interaction}
                >
                  <boxGeometry args={[0.13, 0.88, 0.18]} />
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, {
                      variant: 'brushed',
                      highlighted: isHighlighted,
                      accentColor: cat.primary,
                      dimmed,
                    })}
                  />
                </mesh>
              ))}

              {/* Machined axle bearing housing behind the wheel */}
              <mesh
                position={[0, 0, -0.18]}
                rotation={[Math.PI / 2, 0, 0]}
                castShadow={!dimmed}
                {...interaction}
              >
                <cylinderGeometry args={[0.25, 0.28, 0.34, 8]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                />
              </mesh>

              {/* Subtle frosted telemetry disc backdrop inside the rim */}
              <mesh position={[0, 0, -0.04]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                <cylinderGeometry args={[0.56, 0.56, 0.02, 24]} />
                <meshPhysicalMaterial
                  {...frostedGlassProps(tokens, {
                    highlighted: isHighlighted,
                    accentColor: cat.primary,
                    opacity: 0.2,
                    dimmed,
                  })}
                />
              </mesh>

              {/* Continuously spinning 3D 7-Spoke Helm Wheel */}
              <group ref={wheelSpinRef} position={[0, 0, 0.05]} {...interaction}>
                <HelmWheelRelief
                  tokens={tokens}
                  radius={0.68}
                  accentColor={cat.primary}
                  active={isHighlighted}
                  dimmed={dimmed}
                />
              </group>
            </group>

            {/* ===================== 4 PERIMETER VERTICAL CRD WAFERS ===================== */}
            {CRD_SOCKETS.map((sock, idx) => (
              <group
                key={sock.key}
                position={[sock.x, baseY, sock.z]}
                rotation={[0, sock.rotY, 0]}
                {...interaction}
              >
                {/* Slotted dark anodized base dock sitting flush at y = -h/2 */}
                <RoundedBox
                  args={[0.56, 0.24, 0.42]}
                  radius={0.035}
                  smoothness={2}
                  position={[0, 0.12, 0]}
                  castShadow={!dimmed}
                  receiveShadow
                >
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
                  />
                </RoundedBox>

                {/* Gold edge-connector pins at wafer base */}
                <mesh position={[0, 0.255, 0]}>
                  <boxGeometry args={[0.38, 0.045, 0.12]} />
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })}
                  />
                </mesh>

                {/* Vertical translucent glowing CRD wafer card */}
                <mesh position={[0, 0.66, 0]} castShadow={!dimmed}>
                  <boxGeometry args={[0.42, 0.78, 0.065]} />
                  <meshPhysicalMaterial
                    {...frostedGlassProps(tokens, {
                      highlighted: isHighlighted,
                      accentColor: sock.tint,
                      opacity: 0.42,
                      dimmed,
                    })}
                  />
                  {!dimmed && <Edges threshold={20} color={sock.tint} />}
                </mesh>

                {/* Illuminated CRD header & micro-trace bar */}
                <mesh position={[0, 0.99, 0]} raycast={() => null}>
                  <boxGeometry args={[0.38, 0.06, 0.078]} />
                  <meshStandardMaterial
                    ref={(el) => {
                      waferEdgeRefs.current[idx] = el;
                    }}
                    {...accentEmissiveProps(tokens, sock.tint, {
                      active: isHighlighted,
                      dimmed,
                    })}
                  />
                </mesh>

                {/* Two recessed horizontal circuit bars on wafer face */}
                {[0.72, 0.52].map((wy, bIdx) => (
                  <mesh key={bIdx} position={[0, wy, 0.038]} raycast={() => null}>
                    <boxGeometry args={[0.26, 0.032, 0.012]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(tokens, sock.tint, {
                        active: isHighlighted,
                        dimmed,
                        intensity: isHighlighted ? 1.15 : 0.55,
                      })}
                    />
                  </mesh>
                ))}
              </group>
            ))}
          </group>
        );
      }}
    </ArchShell>
  );
};
