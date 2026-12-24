import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { SpatialTag } from '../../primitives/SpatialTag';
import type { EntityCategory } from '../../schema/types';
import { isWorkbenchLevel, NODE_B_DART_ANTENNA_LOCAL } from '../../schema/spatial';
import { THEME_TOKENS, type ThemeTokens } from '../../theme/tokens';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
  getSilkscreenTexture,
} from '../../theme/materials';
import { useAppStore, type TagScope } from '../../store/useAppStore';

export interface BareMetalChassisProps {
  id: string;
  position: [number, number, number];
  size: [number, number, number]; // e.g. Node A [17.6, 6.8, 11.4], Node B [14.8, 6.8, 11.4]
  category?: EntityCategory;
  title: string;
  subtitle?: string;
  mode: 'solid' | 'cutaway' | 'ghost';
  showLabel?: boolean;
  labelScope?: TagScope | TagScope[];
  labelOffset?: [number, number, number];
  highlighted?: boolean;
  isPeerNode?: boolean; // true for Worker Node B -> renders unified detailed twin interior!
  onSelect?: () => void;
  children?: React.ReactNode;
}

const MEZZANINE_PILLARS: Array<[number, number, number]> = [
  [-6.55, 0.96, 2.35],
  [6.55, 0.96, 2.35],
  [-6.55, 0.96, 4.75],
  [6.55, 0.96, 4.75],
];

const HEX_CELL_OFFSETS: Array<[number, number]> = [
  [-0.44, -0.4],
  [0.44, -0.4],
  [-0.44, 0.4],
  [0.44, 0.4],
];

const TWIN_DAEMON_XS = [-5.4, -2.7, 2.7, 5.4];

/* Grounded stanchions under Node B upper twin pods (placed strictly in open floor channels clear of CPU/XFS/ublk/net slabs) */
const TWIN_LEFT_POD_STANCHIONS: Array<[number, number, number]> = [
  [-5.5, 0.87, 0.95],
  [1.3, 0.87, 0.95],
  [-2.6, 0.87, -4.05],
];
const TWIN_RIGHT_POD_STANCHIONS: Array<[number, number, number]> = [
  [2.6, 0.795, 1.35],
  [6.2, 0.795, 1.35],
  [2.6, 0.795, -4.1],
  [6.8, 0.795, -4.1],
];

const DART_BASE_Y = 1.975;
const TWIN_DART_TIP_OFFSET_Y = NODE_B_DART_ANTENNA_LOCAL[1] - DART_BASE_Y; // 3.12 - 1.975 = 1.145

interface PeerNodeTwinInteriorProps {
  tokens: ThemeTokens;
  highlighted: boolean;
}

/**
 * High-craft twin interior for Worker Node B (shifted into Node B floor frame y = 0).
 * Mirrors Node A's bottom substrate sled, glass mezzanine, exact-anchored DART P2P antenna,
 * Fastlet blade racks, and corrugated ISO shipping container Pod with zero boxy placeholders.
 */
const PeerNodeTwinInterior: React.FC<PeerNodeTwinInteriorProps> = ({ tokens, highlighted }) => {
  const bladeMeshRef = useRef<THREE.InstancedMesh>(null);
  const bladeLedIndigoRef = useRef<THREE.InstancedMesh>(null);
  const bladeLedEmeraldRef = useRef<THREE.InstancedMesh>(null);
  const containerRibsRef = useRef<THREE.InstancedMesh>(null);
  const antennaWaveRef = useRef<THREE.Mesh>(null);
  const antennaWaveMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const antennaBeaconMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const pcbTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'pcb-traces'), [tokens.mode]);
  const corrugatedTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'corrugated-panel'), [tokens.mode]);

  const highlightedRef = useRef(highlighted);
  highlightedRef.current = highlighted;
  const isDarkRef = useRef(tokens.mode === 'dark');
  isDarkRef.current = tokens.mode === 'dark';

  // Precompute twin Fastlet blade transforms (primary rack at [-2.1, 3.5, -1.55] + standby rack at [4.4, 2.75, -2.85])
  const bladeLayout = useMemo(() => {
    const bodies: Array<{ pos: [number, number, number]; scale: [number, number, number] }> = [];
    const indigoLeds: Array<{ pos: [number, number, number]; scale: [number, number, number] }> = [];
    const emeraldLeds: Array<{ pos: [number, number, number]; scale: [number, number, number] }> = [];

    // Primary twin Fastlet Pod blade bay (right half of [-2.1, 3.5, -1.55], 2 tiers x 4 cols x 2 rows = 16 blades)
    const rackCx = -0.65;
    const rackCy = 3.55;
    const rackCz = -1.55;
    for (let tier = 0; tier < 2; tier++) {
      for (let col = 0; col < 4; col++) {
        for (let row = 0; row < 2; row++) {
          const bx = rackCx - 1.15 + col * 0.76;
          const by = rackCy - 0.72 + tier * 1.42;
          const bz = rackCz - 0.95 + row * 1.9;
          bodies.push({ pos: [bx, by, bz], scale: [0.46, 1.05, 1.35] });
          const ledPos: [number, number, number] = [bx, by, bz + 0.69];
          if ((tier + col + row) % 2 === 0) {
            emeraldLeds.push({ pos: ledPos, scale: [0.07, 0.72, 0.04] });
          } else {
            indigoLeds.push({ pos: ledPos, scale: [0.07, 0.72, 0.04] });
          }
        }
      }
    }

    // Standby twin Fastlet Pod #2 at [4.4, 2.75, -2.85] (2 tiers x 5 blades)
    const sCx = 4.4;
    const sCy = 2.75;
    const sCz = -2.85;
    for (let tier = 0; tier < 2; tier++) {
      for (let col = 0; col < 5; col++) {
        const bx = sCx - 1.36 + col * 0.68;
        const by = sCy - 0.48 + tier * 1.02;
        bodies.push({ pos: [bx, by, sCz], scale: [0.36, 0.78, 1.78] });
        const ledPos: [number, number, number] = [bx, by, sCz + 0.91];
        if ((tier + col) % 3 === 0) {
          emeraldLeds.push({ pos: ledPos, scale: [0.055, 0.52, 0.035] });
        } else {
          indigoLeds.push({ pos: ledPos, scale: [0.055, 0.52, 0.035] });
        }
      }
    }

    return { bodies, indigoLeds, emeraldLeds };
  }, []);

  // Precompute twin ISO shipping container 3D corrugation ribs (around [4.4, 2.75, 0.25], size [4.0, 2.6, 2.5])
  const ribTransforms = useMemo(() => {
    const ribs: Array<{ pos: [number, number, number]; scale: [number, number, number] }> = [];
    const cw = 4.0;
    const ch = 2.6;
    const cd = 2.5;
    const sideCount = 8;
    for (let i = 0; i < sideCount; i++) {
      const z = -cd / 2 + 0.28 + (i / (sideCount - 1)) * (cd - 0.56);
      ribs.push({ pos: [-cw / 2 + 0.03, 0, z], scale: [0.075, ch - 0.34, 0.09] });
      ribs.push({ pos: [cw / 2 - 0.03, 0, z], scale: [0.075, ch - 0.34, 0.09] });
    }
    const backCount = 11;
    for (let i = 0; i < backCount; i++) {
      const x = -cw / 2 + 0.3 + (i / (backCount - 1)) * (cw - 0.6);
      ribs.push({ pos: [x, 0, -cd / 2 + 0.03], scale: [0.09, ch - 0.34, 0.075] });
      ribs.push({ pos: [x, ch / 2 - 0.03, 0], scale: [0.09, 0.065, cd - 0.34] });
    }
    return ribs;
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    if (bladeMeshRef.current) {
      bladeLayout.bodies.forEach((b, i) => {
        dummy.position.set(b.pos[0], b.pos[1], b.pos[2]);
        dummy.scale.set(b.scale[0], b.scale[1], b.scale[2]);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        bladeMeshRef.current!.setMatrixAt(i, dummy.matrix);
      });
      bladeMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    if (bladeLedIndigoRef.current) {
      bladeLayout.indigoLeds.forEach((l, i) => {
        dummy.position.set(l.pos[0], l.pos[1], l.pos[2]);
        dummy.scale.set(l.scale[0], l.scale[1], l.scale[2]);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        bladeLedIndigoRef.current!.setMatrixAt(i, dummy.matrix);
      });
      bladeLedIndigoRef.current.instanceMatrix.needsUpdate = true;
    }
    if (bladeLedEmeraldRef.current) {
      bladeLayout.emeraldLeds.forEach((l, i) => {
        dummy.position.set(l.pos[0], l.pos[1], l.pos[2]);
        dummy.scale.set(l.scale[0], l.scale[1], l.scale[2]);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        bladeLedEmeraldRef.current!.setMatrixAt(i, dummy.matrix);
      });
      bladeLedEmeraldRef.current.instanceMatrix.needsUpdate = true;
    }
    if (containerRibsRef.current) {
      ribTransforms.forEach((r, i) => {
        dummy.position.set(r.pos[0], r.pos[1], r.pos[2]);
        dummy.scale.set(r.scale[0], r.scale[1], r.scale[2]);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        containerRibsRef.current!.setMatrixAt(i, dummy.matrix);
      });
      containerRibsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [bladeLayout, ribTransforms]);

  useFrame(({ clock }) => {
    if (isWorkbenchLevel(useAppStore.getState().level)) return;
    const t = clock.getElapsedTime();
    const isAct = highlightedRef.current;
    const isDark = isDarkRef.current;
    const phase = (t * (isAct ? 0.9 : 0.45)) % 1;
    if (antennaWaveRef.current) {
      const s = 0.85 + phase * 0.95;
      antennaWaveRef.current.scale.set(s, s, 1);
    }
    if (antennaWaveMatRef.current) {
      antennaWaveMatRef.current.opacity = (1 - phase) * (isAct ? 0.8 : 0.35);
    }
    if (antennaBeaconMatRef.current) {
      const base = isDark ? 1.15 : 0.45;
      antennaBeaconMatRef.current.emissiveIntensity = isAct
        ? base * 1.9 + Math.sin(t * 6.0) * 0.55
        : base + Math.sin(t * 2.4) * 0.2;
    }
  });

  const netAccent = tokens.categories.network.primary;
  const vmAccent = tokens.categories.vm.primary;
  const storageAccent = tokens.categories.storage.primary;
  const fastletAccent = tokens.categories.fastlet.primary;

  return (
    <group raycast={() => null}>
      {/* ===================== 1. BOTTOM SUBSTRATE SLED (CPU / XFS / ublk / Net) ===================== */}
      {/* Twin CPU /dev/kvm processor silhouette at [-4.8, 0.5, -2.4] */}
      <group position={[-4.8, 0.5, -2.4]}>
        <RoundedBox args={[3.5, 0.2, 4.4]} radius={0.04} smoothness={2} position={[0, -0.28, 0]}>
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'pcb', map: pcbTex })} />
        </RoundedBox>
        <RoundedBox args={[2.3, 0.22, 2.9]} radius={0.05} smoothness={2} position={[0, -0.05, 0]}>
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </RoundedBox>
        <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.64, 0.04, 10, 28]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, vmAccent, { active: highlighted })} />
        </mesh>
      </group>

      {/* Twin XFS multi-platter disk array silhouette at [0.0, 0.5, -2.4] */}
      <group position={[0.0, 0.5, -2.4]}>
        <RoundedBox args={[4.3, 0.22, 4.4]} radius={0.04} smoothness={2} position={[0, -0.27, 0]}>
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
        </RoundedBox>
        {[-0.08, 0.06, 0.2].map((py, i) => (
          <mesh key={i} position={[-0.2, py, -0.1]}>
            <cylinderGeometry args={[1.3, 1.3, 0.06, 32]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', roughnessOffset: -0.1 })} />
          </mesh>
        ))}
        <mesh position={[-0.2, 0.08, -0.1]}>
          <cylinderGeometry args={[0.32, 0.34, 0.44, 20]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'base' })} />
        </mesh>
        <mesh position={[1.15, 0.26, 0.95]} rotation={[0, -0.78, 0]}>
          <boxGeometry args={[0.16, 0.06, 1.45]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        <mesh position={[0.65, 0.27, 0.45]}>
          <boxGeometry args={[0.18, 0.08, 0.18]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, storageAccent, { active: highlighted })} />
        </mesh>
      </group>

      {/* Twin ublk NVMe io_uring bridge silhouette at [4.8, 0.5, -2.4] */}
      <group position={[4.8, 0.5, -2.4]}>
        <RoundedBox args={[3.5, 0.18, 4.4]} radius={0.04} smoothness={2} position={[0, -0.29, 0]}>
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'pcb', map: pcbTex })} />
        </RoundedBox>
        {[-0.8, 0.8].map((rx, i) => (
          <mesh key={i} position={[rx, -0.02, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.6, 0.06, 10, 28]} />
            <meshStandardMaterial {...accentEmissiveProps(tokens, storageAccent, { active: highlighted })} />
          </mesh>
        ))}
      </group>

      {/* Host network base slab at [0, 0.35, 3.55] */}
      <RoundedBox args={[13.8, 0.46, 3.3]} radius={0.04} smoothness={2} position={[0, 0.35, 3.55]}>
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
      </RoundedBox>

      {/* ===================== 2. SUPPORTED GLASS MEZZANINE TRAY (y = 1.38, z = 3.55) ===================== */}
      <group>
        <RoundedBox args={[13.8, 0.14, 2.7]} radius={0.03} smoothness={2} position={[0, 1.38, 3.55]}>
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              opacity: tokens.mode === 'dark' ? 0.34 : 0.48,
              highlighted,
              accentColor: netAccent,
            })}
          />
          <Edges color={tokens.materials.chamferEdge} threshold={20} />
        </RoundedBox>
        {MEZZANINE_PILLARS.map((p, idx) => (
          <mesh key={idx} position={p}>
            <cylinderGeometry args={[0.085, 0.1, 0.74, 12]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
        ))}

        {/* Flanking peer DaemonSet hardware silhouettes seated flush on mezzanine (y = 1.45) */}
        {TWIN_DAEMON_XS.map((dx, i) => (
          <group key={i} position={[dx, 1.83, 3.55]}>
            <RoundedBox args={[2.0, 0.76, 1.95]} radius={0.06} smoothness={2}>
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'base' })} />
            </RoundedBox>
            <mesh position={[0, 0.4, 0.68]}>
              <boxGeometry args={[1.35, 0.05, 0.1]} />
              <meshStandardMaterial
                {...accentEmissiveProps(
                  tokens,
                  i === 0 ? fastletAccent : i === 1 ? storageAccent : i === 2 ? fastletAccent : tokens.categories.security.primary,
                  { active: false },
                )}
              />
            </mesh>
          </group>
        ))}

        {/* TWIN DART P2P HONEYCOMB + MICROWAVE ANTENNA — tip reaches EXACT NODE_B_DART_ANTENNA_LOCAL = [0.0, 3.12, 3.55] */}
        <group position={[NODE_B_DART_ANTENNA_LOCAL[0], DART_BASE_Y, NODE_B_DART_ANTENNA_LOCAL[2]]}>
          {/* Base tray seated flush at y = 1.45 (-0.525 local) */}
          <RoundedBox args={[2.28, 0.14, 2.18]} radius={0.04} smoothness={2} position={[0, -0.455, 0]}>
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'dark',
                highlighted,
                accentColor: netAccent,
              })}
            />
          </RoundedBox>

          {/* 2x2 Hexagonal 4MiB Chunk Vault */}
          {HEX_CELL_OFFSETS.map(([hx, hz], idx) => (
            <group key={idx} position={[hx, -0.09, hz]}>
              <mesh>
                <cylinderGeometry args={[0.41, 0.43, 0.6, 6]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'base',
                    highlighted,
                    accentColor: netAccent,
                  })}
                />
              </mesh>
              <mesh position={[0, 0.315, 0]}>
                <cylinderGeometry args={[0.24, 0.24, 0.03, 6]} />
                <meshStandardMaterial {...accentEmissiveProps(tokens, netAccent, { active: highlighted })} />
              </mesh>
            </group>
          ))}

          {/* Central machined antenna mast */}
          <mesh position={[0, 0.18, 0]}>
            <cylinderGeometry args={[0.11, 0.16, 0.36, 16]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          <mesh position={[0, 0.68, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.78, 14]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>

          {/* Circular P2P Microwave Broadcast Ring */}
          <group position={[0, 0.96, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.44, 0.042, 12, 32]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, { variant: 'brushed', highlighted, accentColor: netAccent })}
              />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.34, 0.028, 10, 28]} />
              <meshStandardMaterial {...accentEmissiveProps(tokens, netAccent, { active: highlighted })} />
            </mesh>
            {/* Expanding pulse wave ring */}
            <mesh ref={antennaWaveRef} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.45, 0.018, 8, 32]} />
              <meshStandardMaterial
                ref={antennaWaveMatRef}
                {...accentEmissiveProps(tokens, netAccent, { active: true, transparent: true, opacity: 0.5 })}
                depthWrite={false}
              />
            </mesh>
          </group>

          {/* Radiating Tip Beacon at EXACT NODE_B_DART_ANTENNA_LOCAL = [0.0, 3.12, 3.55] */}
          <mesh position={[0, TWIN_DART_TIP_OFFSET_Y - 0.075, 0]}>
            <cylinderGeometry args={[0.07, 0.09, 0.06, 12]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          <mesh position={[0, TWIN_DART_TIP_OFFSET_Y, 0]}>
            <sphereGeometry args={[0.09, 16, 16]} />
            <meshStandardMaterial
              ref={antennaBeaconMatRef}
              {...accentEmissiveProps(tokens, netAccent, { active: highlighted })}
            />
          </mesh>
        </group>
      </group>

      {/* Grounded structural stanchions & underside tie rails supporting Node B upper twin bays (zero floating!) */}
      <group>
        {TWIN_LEFT_POD_STANCHIONS.map((p, idx) => (
          <mesh key={`l-${idx}`} position={p}>
            <cylinderGeometry args={[0.075, 0.088, 1.46, 10]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
        ))}
        <mesh position={[-2.1, 1.54, -4.05]}>
          <boxGeometry args={[7.0, 0.1, 0.1]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        <mesh position={[-5.5, 1.54, -1.55]}>
          <boxGeometry args={[0.1, 0.1, 5.0]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        <mesh position={[1.3, 1.54, -1.55]}>
          <boxGeometry args={[0.1, 0.1, 5.0]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>

        {TWIN_RIGHT_POD_STANCHIONS.map((p, idx) => (
          <mesh key={`r-${idx}`} position={p}>
            <cylinderGeometry args={[0.072, 0.085, 1.31, 10]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
        ))}
        <mesh position={[4.6, 1.39, -4.1]}>
          <boxGeometry args={[4.4, 0.1, 0.1]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        <mesh position={[4.4, 1.39, 1.35]}>
          <boxGeometry args={[3.8, 0.1, 0.1]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        <mesh position={[2.6, 1.39, -1.38]}>
          <boxGeometry args={[0.1, 0.1, 5.5]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        <mesh position={[6.2, 1.39, -1.38]}>
          <boxGeometry args={[0.1, 0.1, 5.5]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
      </group>

      {/* ===================== 3. TWIN FASTLET BLADE RACK ENCLOSURE ([-2.1, 3.5, -1.55]) ===================== */}
      <group position={[-2.1, 3.5, -1.55]}>
        {/* Anodized floor tray */}
        <RoundedBox args={[7.2, 0.14, 5.2]} radius={0.04} smoothness={2} position={[0, -1.83, 0]}>
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
        </RoundedBox>
        {/* 4 Brushed corner rack pillars */}
        {[
          [-3.53, -2.53],
          [3.53, -2.53],
          [-3.53, 2.53],
          [3.53, 2.53],
        ].map(([px, pz], i) => (
          <mesh key={i} position={[px, 0, pz]}>
            <boxGeometry args={[0.09, 3.8, 0.09]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
        ))}
        {/* Frosted glass enclosure shell */}
        <mesh>
          <boxGeometry args={[7.16, 3.76, 5.16]} />
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              highlighted,
              accentColor: fastletAccent,
              opacity: tokens.mode === 'dark' ? 0.15 : 0.24,
            })}
          />
          <Edges color={highlighted ? fastletAccent : tokens.materials.chamferEdge} threshold={20} />
        </mesh>
        {/* Left control bay twin sub-modules (brightened satin contrast + front telemetry strips in Dark mode, P2-03) */}
        {[
          { pos: [-2.25, 0.8, -1.25] as [number, number, number], col: fastletAccent },
          { pos: [-2.25, -0.8, -1.25] as [number, number, number], col: tokens.categories.dataplane.primary },
          { pos: [-2.25, 0.78, 1.25] as [number, number, number], col: tokens.categories.memory.primary },
          { pos: [-2.25, -0.8, 1.25] as [number, number, number], col: tokens.categories.security.primary },
        ].map((bay, bIdx) => (
          <group key={bIdx} position={bay.pos}>
            <RoundedBox args={[1.9, 1.32, 2.05]} radius={0.06} smoothness={2}>
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, { variant: 'base' })}
                color={tokens.mode === 'dark' ? '#243550' : tokens.materials.anodizedBase}
                emissive={tokens.mode === 'dark' ? '#0f1e36' : '#000000'}
                emissiveIntensity={tokens.mode === 'dark' ? 0.35 : 0}
              />
              <Edges color={tokens.materials.chamferEdge} threshold={24} />
            </RoundedBox>
            <mesh position={[0, 0.44, 1.04]}>
              <boxGeometry args={[1.38, 0.06, 0.03]} />
              <meshStandardMaterial {...accentEmissiveProps(tokens, bay.col, { active: highlighted })} />
            </mesh>
          </group>
        ))}
        {/* Horizontal mid-rack divider shelf */}
        <mesh position={[1.45, 0.02, 0]}>
          <boxGeometry args={[3.5, 0.05, 4.5]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
      </group>

      {/* Twin Standby Fastlet Pod #2 open glass frame at [4.4, 2.75, -2.85] */}
      <group position={[4.4, 2.75, -2.85]}>
        <RoundedBox args={[4.0, 0.12, 2.8]} radius={0.03} smoothness={2} position={[0, -1.24, 0]}>
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
        </RoundedBox>
        <mesh>
          <boxGeometry args={[3.96, 2.56, 2.76]} />
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, { opacity: tokens.mode === 'dark' ? 0.14 : 0.22 })}
          />
          <Edges color={tokens.materials.chamferEdge} threshold={20} />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <boxGeometry args={[3.72, 0.045, 2.4]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
      </group>

      {/* Instanced mini vertical server blades & front status LEDs across both Fastlet racks */}
      <instancedMesh
        ref={bladeMeshRef}
        args={[undefined, undefined, bladeLayout.bodies.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, { variant: 'base' })}
          color={tokens.mode === 'dark' ? '#253956' : tokens.materials.anodizedBase}
          emissive={tokens.mode === 'dark' ? '#10213b' : '#000000'}
          emissiveIntensity={tokens.mode === 'dark' ? 0.34 : 0}
        />
      </instancedMesh>
      <instancedMesh
        ref={bladeLedIndigoRef}
        args={[undefined, undefined, bladeLayout.indigoLeds.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial {...accentEmissiveProps(tokens, fastletAccent, { active: highlighted })} />
      </instancedMesh>
      <instancedMesh
        ref={bladeLedEmeraldRef}
        args={[undefined, undefined, bladeLayout.emeraldLeds.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial {...accentEmissiveProps(tokens, vmAccent, { active: highlighted })} />
      </instancedMesh>

      {/* ===================== 4. TWIN CORRUGATED ISO SHIPPING CONTAINER POD ([4.4, 2.75, 0.25]) ===================== */}
      <group position={[4.4, 2.75, 0.25]}>
        {/* Inner corrugated steel body */}
        <mesh>
          <boxGeometry args={[3.86, 2.46, 2.36]} />
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, { variant: 'base', map: corrugatedTex })}
            color={tokens.mode === 'dark' ? '#20314a' : tokens.materials.anodizedBase}
          />
        </mesh>
        {/* Real 3D steel corrugation ribs */}
        <instancedMesh
          ref={containerRibsRef}
          args={[undefined, undefined, ribTransforms.length]}
          frustumCulled={false}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, { variant: 'brushed' })}
            color={tokens.mode === 'dark' ? '#3a5070' : tokens.materials.brushedMetal}
          />
        </instancedMesh>
        {/* 8 ISO corner twist-lock castings */}
        {[-1.94, 1.94].map((cx) =>
          [-1.24, 1.24].map((cy) =>
            [-1.19, 1.19].map((cz) => (
              <mesh key={`${cx}-${cy}-${cz}`} position={[cx, cy, cz]}>
                <boxGeometry args={[0.2, 0.2, 0.2]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
              </mesh>
            )),
          ),
        )}
        {/* Front double cargo doors + vertical cam locking rods */}
        <mesh position={[0, 0, 1.19]}>
          <boxGeometry args={[0.05, 2.26, 0.04]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
        </mesh>
        {[-1.3, -0.45, 0.45, 1.3].map((rx, i) => (
          <mesh key={i} position={[rx, 0, 1.23]}>
            <cylinderGeometry args={[0.026, 0.026, 2.24, 8]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
        ))}
        {/* Subtle emerald container identification stripe along top rail */}
        <mesh position={[0, 1.12, 1.22]}>
          <boxGeometry args={[3.5, 0.06, 0.03]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, vmAccent, { active: highlighted })} />
        </mesh>
      </group>
    </group>
  );
};

/**
 * Industrial 4U Bare-Metal Server Chassis replacing generic GlassChassis for Worker Node A & B.
 * Features heavy chamfered cooling plinth, front ventilated louvers, protruding 4U brushed rack-mount ears
 * with mounting bolts & pull handles, brushed corner rails, frosted glass/cutaway shell, and optional
 * unified twin interior for peer Worker Node B.
 */
export const BareMetalChassis: React.FC<BareMetalChassisProps> = ({
  id,
  position,
  size,
  category = 'fastlet',
  title,
  subtitle,
  mode,
  showLabel = true,
  labelScope,
  labelOffset,
  highlighted = false,
  isPeerNode = false,
  onSelect,
  children,
}) => {
  const theme = useAppStore((s) => s.theme);
  const showLabels = useAppStore((s) => s.showLabels);
  const selectedId = useAppStore((s) => s.selectedEntityId);
  const tokens = THEME_TOKENS[theme];
  const cat = tokens.categories[category];
  const isSelected = selectedId === id || highlighted;
  const isGhost = mode === 'ghost';
  const isCutaway = mode === 'cutaway';

  const ventTex = useMemo(() => getSilkscreenTexture(theme, 'vent-grille'), [theme]);

  const [w, h, d] = size;

  // Crystal-clear glass on Node A even in solid showcase mode so internal L1/L2 hardware shines cleanly from L0
  const shellOpacity = isGhost
    ? tokens.scene.ghostOpacity
    : isCutaway
      ? theme === 'dark'
        ? highlighted
          ? 0.075
          : 0.042
        : highlighted
          ? 0.095
          : 0.055
      : !isPeerNode
        ? theme === 'dark'
          ? highlighted
            ? 0.12
            : 0.075
          : highlighted
            ? 0.14
            : 0.1
        : highlighted
          ? tokens.materials.glassOpacity + 0.05
          : tokens.materials.glassOpacity * 0.85;

  const edgeColor = isGhost
    ? tokens.scene.wireBase
    : isSelected
      ? cat.primary
      : isCutaway
        ? tokens.materials.chamferEdge
        : tokens.scene.chassisEdge;

  const tagPos: [number, number, number] = labelOffset ?? [0, h / 2 + 0.3, -d / 2 + 0.35];

  return (
    <group position={position}>
      {/* Heavy chamfered anodized bottom cooling chassis plinth (height = 0.14; clickable chassis anchor) */}
      <RoundedBox
        args={[w, 0.14, d]}
        radius={0.045}
        smoothness={3}
        position={[0, -h / 2 + 0.07, 0]}
        receiveShadow
        castShadow={!isGhost}
        onClick={
          onSelect && !isGhost
            ? (e: { stopPropagation: () => void; delta?: number }) => {
                e.stopPropagation();
                if (useAppStore.getState().handToolActive || (e.delta !== undefined && e.delta > 5)) return;
                onSelect();
              }
            : undefined
        }
        onPointerOver={
          onSelect && !isGhost
            ? (e: { stopPropagation: () => void }) => {
                e.stopPropagation();
                document.body.style.cursor = 'pointer';
              }
            : undefined
        }
        onPointerOut={
          onSelect && !isGhost
            ? (e: { stopPropagation: () => void }) => {
                e.stopPropagation();
                document.body.style.cursor = 'auto';
              }
            : undefined
        }
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'dark',
            highlighted: isSelected,
            accentColor: cat.primary,
            dimmed: isGhost,
          })}
        />
        <Edges color={edgeColor} threshold={20} />
      </RoundedBox>

      {/* Lower front ventilated cooling intake bezel apron (sits cleanly at plinth level, zero sill obstruction) */}
      {!isGhost && (
        <group raycast={() => null}>
          <RoundedBox
            args={[w - 0.32, 0.15, 0.1]}
            radius={0.025}
            smoothness={2}
            position={[0, -h / 2 + 0.075, d / 2 + 0.04]}
          >
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'base',
                map: ventTex,
                highlighted: isSelected,
                accentColor: cat.primary,
              })}
            />
          </RoundedBox>

          {/* Upper front 4U server header bezel with ventilated louvers & system health LEDs (kept mounted via visible to avoid mid-flight mount hitch!) */}
          <group visible={!isCutaway}>
            <RoundedBox
              args={[w - 0.16, 0.22, 0.14]}
              radius={0.03}
              smoothness={2}
              position={[0, h / 2 - 0.11, d / 2 - 0.06]}
            >
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'dark',
                  map: ventTex,
                  highlighted: isSelected,
                  accentColor: cat.primary,
                })}
              />
            </RoundedBox>
            {/* Front-left server status LED triad (Power emerald, Link cyan, ID accent) */}
            <mesh position={[-w / 2 + 0.55, h / 2 - 0.11, d / 2 + 0.02]}>
              <boxGeometry args={[0.16, 0.06, 0.025]} />
              <meshStandardMaterial {...accentEmissiveProps(tokens, tokens.status.healthy, { active: true })} />
            </mesh>
            <mesh position={[-w / 2 + 0.82, h / 2 - 0.11, d / 2 + 0.02]}>
              <boxGeometry args={[0.16, 0.06, 0.025]} />
              <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: isSelected })} />
            </mesh>
            <mesh position={[-w / 2 + 1.09, h / 2 - 0.11, d / 2 + 0.02]}>
              <boxGeometry args={[0.16, 0.06, 0.025]} />
              <meshStandardMaterial {...accentEmissiveProps(tokens, tokens.categories.network.primary, { active: isPeerNode && isSelected })} />
            </mesh>
          </group>

          {/* Rear upper structural tie-bar & left/right upper side rails */}
          <mesh position={[0, h / 2 - 0.06, -d / 2 + 0.06]}>
            <boxGeometry args={[w - 0.14, 0.12, 0.12]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          <mesh position={[-w / 2 + 0.06, h / 2 - 0.05, 0]}>
            <boxGeometry args={[0.1, 0.1, d - 0.16]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          <mesh position={[w / 2 - 0.06, h / 2 - 0.05, 0]}>
            <boxGeometry args={[0.1, 0.1, d - 0.16]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>

          {/* Left & Right 4U Brushed-Metal Rack-Mount Ears (with mounting bolts + forward pull handles) */}
          {([-1, 1] as const).map((side) => {
            const earX = side * (w / 2 + 0.24);
            const handleX = side * (w / 2 + 0.26);
            return (
              <group key={side}>
                {/* Vertical flanged 4U rack ear plate */}
                <RoundedBox
                  args={[0.48, h - 0.24, 0.14]}
                  radius={0.03}
                  smoothness={2}
                  position={[earX, 0, d / 2 - 0.08]}
                >
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, {
                      variant: 'brushed',
                      highlighted: isSelected,
                      accentColor: cat.primary,
                    })}
                  />
                </RoundedBox>
                {/* 4 Machined hex rack-mount bolts per ear */}
                {[-h * 0.38, -h * 0.14, h * 0.14, h * 0.38].map((by, bi) => (
                  <mesh key={bi} position={[earX + side * 0.06, by, d / 2 + 0.015]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.085, 0.085, 0.07, 6]} />
                    <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
                  </mesh>
                ))}
                {/* Forward ergonomic U-shaped server pull handle */}
                <mesh position={[handleX, 0, d / 2 + 0.32]}>
                  <cylinderGeometry args={[0.055, 0.055, h * 0.44, 12]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
                </mesh>
                {[-h * 0.22, h * 0.22].map((hy, hi) => (
                  <mesh key={hi} position={[handleX, hy, d / 2 + 0.16]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.05, 0.05, 0.34, 12]} />
                    <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
                  </mesh>
                ))}
              </group>
            );
          })}

          {/* Four brushed-aluminum structural corner rails */}
          {[
            [-w / 2 + 0.06, -d / 2 + 0.06],
            [w / 2 - 0.06, -d / 2 + 0.06],
            [-w / 2 + 0.06, d / 2 - 0.06],
            [w / 2 - 0.06, d / 2 - 0.06],
          ].map(([px, pz], i) => (
            <mesh key={i} position={[px, 0, pz]}>
              <boxGeometry args={[0.11, h, 0.11]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'brushed',
                  highlighted: isSelected,
                  accentColor: cat.primary,
                })}
                transparent
                opacity={isCutaway ? 0.6 : 0.96}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* Outer crystal-clear glass enclosure:
          - Node A (!isPeerNode) NEVER intercepts pointer raycasts so users can click internal L1/L2 modules from ANY distance!
          - Node B (isPeerNode display twin) remains clickable in solid mode to inspect cross-node DART P2P. */}
      <mesh
        raycast={isPeerNode && mode === 'solid' ? undefined : () => null}
        onClick={
          isPeerNode && mode === 'solid' && onSelect
            ? (e: { stopPropagation: () => void; delta?: number }) => {
                e.stopPropagation();
                if (useAppStore.getState().handToolActive || (e.delta !== undefined && e.delta > 5)) return;
                onSelect();
              }
            : undefined
        }
        onPointerOver={
          isPeerNode && mode === 'solid' && onSelect
            ? (e: { stopPropagation: () => void }) => {
                e.stopPropagation();
                document.body.style.cursor = 'pointer';
              }
            : undefined
        }
        onPointerOut={
          isPeerNode && mode === 'solid' && onSelect
            ? (e: { stopPropagation: () => void }) => {
                e.stopPropagation();
                document.body.style.cursor = 'auto';
              }
            : undefined
        }
      >
        <boxGeometry args={[w, h, d]} />
        <meshPhysicalMaterial
          {...frostedGlassProps(tokens, {
            highlighted: isSelected,
            accentColor: cat.primary,
            opacity: shellOpacity,
            dimmed: isGhost,
          })}
        />
        <Edges scale={1.001} threshold={15} color={edgeColor} />
      </mesh>

      {/* Unified detailed twin interior when rendering Worker Node B */}
      {isPeerNode && !isGhost && (
        <group position={[0, -h / 2, 0]}>
          <PeerNodeTwinInterior tokens={tokens} highlighted={isSelected} />
        </group>
      )}

      {/* Floating header SpatialTag */}
      {showLabels && showLabel && title && (
        <SpatialTag
          position={tagPos}
          anchorPosition={[0, h / 2, -d / 2 + 0.25]}
          accentColor={cat.primary}
          highlighted={isSelected}
          entityId={id}
          scope={labelScope}
          visible
          zIndex={10}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isSelected ? cat.primary : tokens.scene.labelBorder}`,
              color: tokens.scene.labelText,
            }}
          >
            <div className="spatial-label-title" style={{ color: cat.primary }}>
              {title}
            </div>
            {subtitle && (
              <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
                {subtitle}
              </div>
            )}
          </div>
        </SpatialTag>
      )}

      {children}
    </group>
  );
};
