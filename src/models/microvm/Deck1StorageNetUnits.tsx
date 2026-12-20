import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { SpatialTag } from '../../primitives/SpatialTag';
import { useEntityModelState } from '../../primitives/ArchShell';
import { SelectionBeacon } from '../../primitives/SelectionBeacon';
import type { ThemeTokens } from '../../theme/tokens';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  getSilkscreenTexture,
} from '../../theme/materials';

type Vec3 = [number, number, number];

/* ============================================================================
 * 1. Deck 01 Left-Front: /dev/ublkb* NVMe / io_uring SQ/CQ Dual-Ring Bridge
 *    Seated cleanly at y_bottom >= -2.96 (zero Z-fighting with Deck 1 at -3.01)
 * ========================================================================== */

export interface L3UblkRingBridgeProps {
  position: Vec3;
  size: Vec3;
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

export const L3UblkRingBridge: React.FC<L3UblkRingBridgeProps> = ({
  position,
  size,
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const { theme, isDark, isSelected, isHighlighted, interaction } = useEntityModelState(
    'host-ublk-devices',
    'storage',
    scenarioActive,
  );
  const cat = tokens.categories.storage;
  const [w, h, d] = size;
  const pcbTex = useMemo(() => getSilkscreenTexture(theme, 'pcb-traces'), [theme]);

  const sqBeadRef = useRef<THREE.Mesh>(null);
  const cqBeadRef = useRef<THREE.Mesh>(null);
  const hotRef = useRef(isHighlighted);
  hotRef.current = isHighlighted;

  const ringRadius = 0.34;
  const ringY = -h / 2 + 0.32;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() * (hotRef.current ? 3.2 : 1.25);
    if (sqBeadRef.current) {
      sqBeadRef.current.position.set(
        -0.52 + Math.cos(t) * ringRadius,
        ringY,
        Math.sin(t) * ringRadius,
      );
    }
    if (cqBeadRef.current) {
      cqBeadRef.current.position.set(
        0.52 + Math.cos(-t + 1.1) * ringRadius,
        ringY,
        Math.sin(-t + 1.1) * ringRadius,
      );
    }
  });

  const fingerXs = useMemo(() => Array.from({ length: 8 }, (_, i) => -0.78 + i * 0.22), []);

  return (
    <group position={position}>
      {/* Slim chamfered NVMe/ublk PCB carrier card */}
      <RoundedBox
        args={[w, 0.22, d]}
        radius={0.04}
        smoothness={2}
        position={[0, -h / 2 + 0.14, 0]}
        castShadow
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'pcb',
            highlighted: isHighlighted,
            accentColor: cat.primary,
            map: pcbTex,
          })}
        />
        <Edges
          scale={1.002}
          color={isHighlighted ? cat.primary : tokens.materials.chamferEdge}
          threshold={18}
        />
      </RoundedBox>

      {/* Gold PCIe/NVMe front edge contact fingers */}
      {fingerXs.map((fx, idx) => (
        <mesh key={idx} position={[fx, -h / 2 + 0.15, d / 2 + 0.025]} raycast={() => null}>
          <boxGeometry args={[0.11, 0.08, 0.07]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold' })} />
        </mesh>
      ))}

      {/* Twin Glowing io_uring Queue Rings (SQ left, CQ right) */}
      {[-0.52, 0.52].map((rx, idx) => (
        <group key={idx} position={[rx, ringY, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} {...interaction}>
            <torusGeometry args={[ringRadius, 0.055, 12, 28]} />
            <meshStandardMaterial
              {...accentEmissiveProps(
                tokens,
                idx === 0 ? cat.primary : tokens.categories.control.primary,
                { active: isHighlighted },
              )}
            />
          </mesh>
          <mesh position={[0, -0.04, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.12, 0.14, 0.1, 12]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
        </group>
      ))}

      {/* Orbiting SQ & CQ io_uring beads */}
      <mesh ref={sqBeadRef} position={[-0.52 + ringRadius, ringY, 0]} raycast={() => null}>
        <sphereGeometry args={[0.072, 10, 10]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, cat.primary, { active: true, intensity: isDark ? 2.1 : 0.85 })}
        />
      </mesh>
      <mesh ref={cqBeadRef} position={[0.52 + ringRadius, ringY, 0]} raycast={() => null}>
        <sphereGeometry args={[0.072, 10, 10]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, tokens.categories.control.primary, {
            active: true,
            intensity: isDark ? 2.1 : 0.85,
          })}
        />
      </mesh>

      <SelectionBeacon size={size} color={cat.primary} active={isSelected} />

      {showLabels && (
        <SpatialTag
          position={[-0.35, 0.24, d / 2 + 0.58]}
          anchorPosition={[0, -0.02, 0.28]}
          accentColor={cat.primary}
          highlighted={isHighlighted}
          entityId="host-ublk-devices"
          scope="deck1"
          zIndex={12}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isHighlighted ? cat.primary : cat.edge}`,
              color: tokens.scene.labelText,
            }}
          >
            <div className="spatial-label-title" style={{ color: cat.primary }}>
              /dev/ublkb* · io_uring
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              SQ/CQ Rings · OCI 1MiB · USER_RECOVERY
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 2. Deck 01 Right-Rear (Left): Native S3 DART 2x2 Honeycomb + Ring Antenna
 * ========================================================================== */

export interface L3DartHexClusterProps {
  position: Vec3;
  scenarioActive: boolean;
  storageFlowActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const HEX_CELL_POSITIONS: Array<[number, number]> = [
  [-0.36, -0.32],
  [0.36, -0.32],
  [-0.36, 0.32],
  [0.36, 0.32],
];

export const L3DartHexCluster: React.FC<L3DartHexClusterProps> = ({
  position,
  scenarioActive,
  storageFlowActive,
  tokens,
  showLabels,
}) => {
  const { isDark, isSelected, isHighlighted, interaction } = useEntityModelState(
    'dart-p2p',
    'network',
    scenarioActive || storageFlowActive,
  );
  const cat = tokens.categories.network;

  const cellRefs = useRef<Array<THREE.Mesh | null>>([]);
  const waveRingRef = useRef<THREE.Mesh>(null);
  const hotRef = useRef(isHighlighted);
  hotRef.current = isHighlighted;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const active = hotRef.current;
    for (let i = 0; i < HEX_CELL_POSITIONS.length; i++) {
      const m = cellRefs.current[i];
      if (!m) continue;
      m.position.y = -0.06 + Math.sin(t * (active ? 3.8 : 1.4) + i * 0.9) * (active ? 0.04 : 0.012);
    }
    if (waveRingRef.current) {
      const pulse = (t * (active ? 1.5 : 0.6)) % 1;
      const sc = 0.85 + pulse * 0.65;
      waveRingRef.current.scale.set(sc, sc, 1);
    }
  });

  return (
    <group position={position}>
      {/* Grounded chamfered dark tray (y_bottom = position[1] - 0.42 = -2.92, safely above Deck 1 -3.01) */}
      <RoundedBox
        args={[1.55, 0.1, 1.5]}
        radius={0.03}
        smoothness={2}
        position={[0, -0.37, 0]}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'dark',
            highlighted: isHighlighted,
            accentColor: cat.primary,
          })}
        />
        <Edges color={isHighlighted ? cat.primary : tokens.materials.chamferEdge} />
      </RoundedBox>

      {/* 2x2 Hexagonal Honeycomb 4MiB Chunk Cells */}
      {HEX_CELL_POSITIONS.map(([cx, cz], idx) => (
        <group key={idx}>
          <mesh
            ref={(el) => {
              cellRefs.current[idx] = el;
            }}
            position={[cx, -0.06, cz]}
            castShadow
            {...interaction}
          >
            <cylinderGeometry args={[0.29, 0.31, 0.48, 6]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: idx % 2 === 0 ? 'base' : 'brushed',
                highlighted: isHighlighted,
                accentColor: cat.primary,
              })}
            />
            <Edges color={isHighlighted ? cat.primary : cat.edge} threshold={18} />
          </mesh>
          {/* Top hex LED cap */}
          <mesh position={[cx, 0.2, cz]} raycast={() => null}>
            <cylinderGeometry args={[0.14, 0.14, 0.04, 6]} />
            <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted })} />
          </mesh>
        </group>
      ))}

      {/* Miniature Central P2P Broadcast Ring Antenna */}
      <mesh position={[0, 0.24, 0]} {...interaction}>
        <cylinderGeometry args={[0.045, 0.065, 0.62, 10]} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
      </mesh>
      <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]} {...interaction}>
        <torusGeometry args={[0.3, 0.038, 10, 24]} />
        <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted })} />
      </mesh>
      <mesh ref={waveRingRef} position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[0.32, 0.014, 8, 24]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, cat.primary, {
            active: isHighlighted,
            transparent: true,
            opacity: isDark ? 0.55 : 0.35,
          })}
        />
      </mesh>

      <SelectionBeacon size={[1.7, 1.05, 1.65]} color={cat.primary} active={isSelected} position={[0, 0.12, 0]} />

      {showLabels && (
        <SpatialTag
          position={[-0.25, 0.78, 0.25]}
          anchorPosition={[0, 0.42, 0]}
          accentColor={cat.primary}
          highlighted={isHighlighted}
          entityId="dart-p2p"
          scope="deck1"
          zIndex={12}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isHighlighted ? cat.primary : cat.edge}`,
              color: tokens.scene.labelText,
            }}
          >
            <div className="spatial-label-title" style={{ color: cat.primary }}>
              DART P2P (Native S3)
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              4MiB Honeycomb → XFS Cache
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 3. Deck 01 Right-Rear (Right): XFS Reflink Multi-Platter Chrome Disks +
 *    Golden FICLONE COW Pointer Arcs Forking to Thin Per-VM Extents
 * ========================================================================== */

export interface L3XfsPlatterCowDeckProps {
  position: Vec3;
  dirtyBlocksMode: 'full' | 'rootfs-only' | 'none';
  scenarioActive: boolean;
  storageFlowActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const XFS_COW_FORKS: Array<{
  startAngle: number;
  targetX: number;
  isCowDirty: boolean;
}> = [
  { startAngle: -0.65, targetX: -0.88, isCowDirty: false },
  { startAngle: -0.22, targetX: -0.32, isCowDirty: true },
  { startAngle: 0.22, targetX: 0.26, isCowDirty: true },
  { startAngle: 0.68, targetX: 0.84, isCowDirty: true },
];

export const L3XfsPlatterCowDeck: React.FC<L3XfsPlatterCowDeckProps> = ({
  position,
  dirtyBlocksMode,
  scenarioActive,
  storageFlowActive,
  tokens,
  showLabels,
}) => {
  const { isDark, isSelected, isHighlighted, interaction } = useEntityModelState(
    'host-xfs-reflink',
    'storage',
    scenarioActive || storageFlowActive,
  );
  const cat = tokens.categories.storage;
  const hasDirty = dirtyBlocksMode !== 'none';

  const platterGroupRef = useRef<THREE.Group>(null);
  const actuatorArmRef = useRef<THREE.Group>(null);
  const beadRefs = useRef<Array<THREE.Mesh | null>>([]);
  const tempPos = useMemo(() => new THREE.Vector3(), []);
  const activeRef = useRef(isHighlighted || hasDirty);
  activeRef.current = isHighlighted || hasDirty;

  // Build golden FICLONE COW pointer arc curves from the disk platter stack -> thin per-VM writable extents
  const arcData = useMemo(() => {
    return XFS_COW_FORKS.map((fork) => {
      const start = new THREE.Vector3(
        -0.55 + Math.sin(fork.startAngle) * 0.72,
        0.18,
        -0.42 + Math.cos(fork.startAngle) * 0.48,
      );
      const end = new THREE.Vector3(fork.targetX + 0.45, 0.56, 0.72);
      const mid = start.clone().lerp(end, 0.5);
      mid.y += 0.36;
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const geometry = new THREE.TubeGeometry(curve, 22, 0.022, 8, false);
      return { curve, geometry, fork };
    });
  }, []);

  useEffect(() => {
    return () => {
      arcData.forEach((a) => a.geometry.dispose());
    };
  }, [arcData]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const act = activeRef.current;

    if (platterGroupRef.current) {
      platterGroupRef.current.rotation.y += Math.min(delta, 0.05) * (act ? 1.8 : 0.45);
    }
    if (actuatorArmRef.current) {
      actuatorArmRef.current.rotation.y = -0.35 + Math.sin(t * (act ? 3.4 : 1.1)) * (act ? 0.2 : 0.06);
    }
    const flowT = t * (act ? 0.65 : 0.24);
    for (let i = 0; i < arcData.length; i++) {
      const bead = beadRefs.current[i];
      if (!bead) continue;
      arcData[i].curve.getPoint((flowT + i * 0.24) % 1, tempPos);
      bead.position.copy(tempPos);
    }
  });

  return (
    <group position={position}>
      {/* Grounded chamfered drive bay plinth (y_bottom = -2.92) */}
      <RoundedBox
        args={[3.65, 0.1, 2.75]}
        radius={0.035}
        smoothness={2}
        position={[0, -0.37, 0]}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'dark',
            highlighted: isHighlighted,
            accentColor: cat.primary,
          })}
        />
        <Edges color={isHighlighted ? cat.primary : tokens.materials.chamferEdge} />
      </RoundedBox>

      {/* 3 Coaxial Gleaming Brushed-Chrome XFS Disk Platters (left-rear of bay) */}
      <group position={[-0.55, -0.05, -0.38]}>
        <group ref={platterGroupRef}>
          {[-0.18, 0.02, 0.22].map((py, idx) => (
            <group key={idx} position={[0, py, 0]}>
              <mesh castShadow receiveShadow {...interaction}>
                <cylinderGeometry args={[0.88, 0.88, 0.055, 32]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'brushed',
                    highlighted: isHighlighted,
                    accentColor: cat.primary,
                  })}
                />
              </mesh>
              {/* Crisp subtle concentric track accent ring */}
              <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                <torusGeometry args={[0.64, 0.012, 8, 28]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted })}
                />
              </mesh>
            </group>
          ))}
        </group>

        {/* Central spindle clamp */}
        <mesh position={[0, 0.04, 0]} {...interaction}>
          <cylinderGeometry args={[0.22, 0.24, 0.56, 16]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
        </mesh>
        <mesh position={[0, 0.33, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.11, 0.11, 0.04, 14]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted })} />
        </mesh>
      </group>

      {/* Pivoting Disk Read/Write Actuator Arm */}
      <group ref={actuatorArmRef} position={[0.78, 0.16, -0.82]}>
        <mesh {...interaction}>
          <cylinderGeometry args={[0.14, 0.16, 0.58, 14]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        <mesh position={[-0.56, 0.06, 0.24]} rotation={[0, -0.4, 0]} {...interaction}>
          <boxGeometry args={[1.15, 0.05, 0.11]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        <mesh position={[-1.08, 0.06, 0.45]} raycast={() => null}>
          <boxGeometry args={[0.14, 0.07, 0.14]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: true })} />
        </mesh>
      </group>

      {/* Golden FICLONE COW Pointer Arcs Forking Up to Per-VM Writable Extents */}
      {arcData.map((a, idx) => {
        const isForkHot = a.fork.isCowDirty && (hasDirty || isHighlighted);
        const col = isForkHot ? tokens.status.dirty : tokens.materials.goldContact;
        return (
          <group key={idx}>
            <mesh geometry={a.geometry} raycast={() => null}>
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, col, {
                  active: isForkHot,
                  transparent: true,
                  opacity: isForkHot ? 0.96 : 0.72,
                })}
              />
            </mesh>
            <mesh
              ref={(el) => {
                beadRefs.current[idx] = el;
              }}
              raycast={() => null}
            >
              <sphereGeometry args={[isForkHot ? 0.064 : 0.046, 10, 10]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, col, { active: true, intensity: isDark ? 2.1 : 0.85 })}
              />
            </mesh>
          </group>
        );
      })}

      {/* Thin Per-VM Writable COW Extent Tabs */}
      {XFS_COW_FORKS.map((fork, idx) => {
        const cowGlow = fork.isCowDirty && (hasDirty || isHighlighted);
        return (
          <RoundedBox
            key={idx}
            args={[0.46, fork.isCowDirty ? 0.13 : 0.08, 0.68]}
            radius={0.02}
            smoothness={2}
            position={[fork.targetX + 0.45, 0.62, 0.72]}
            castShadow
            {...interaction}
          >
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: fork.isCowDirty ? 'base' : 'dark',
                highlighted: cowGlow,
                accentColor: cowGlow ? tokens.status.dirty : cat.primary,
              })}
            />
            <Edges color={cowGlow ? tokens.status.dirty : cat.edge} />
          </RoundedBox>
        );
      })}

      <SelectionBeacon size={[3.75, 1.05, 2.85]} color={cat.primary} active={isSelected} position={[0, 0.14, 0]} />

      {showLabels && (
        <SpatialTag
          position={[2.75, 0.34, -0.1]}
          anchorPosition={[0.45, 0.25, -0.15]}
          accentColor={hasDirty ? tokens.status.dirty : cat.primary}
          highlighted={isHighlighted || hasDirty}
          entityId="host-xfs-reflink"
          scope="deck1"
          zIndex={12}
        >
          <div
            className="spatial-label"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isHighlighted ? cat.primary : cat.edge}`,
              color: tokens.scene.labelText,
              transform: isHighlighted ? 'scale(1.05)' : 'scale(1)',
            }}
          >
            <div
              className="spatial-label-title"
              style={{ display: 'flex', alignItems: 'center', gap: 5 }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: cat.primary,
                  display: 'inline-block',
                }}
              />
              <span>XFS Reflink Disks</span>
              <span
                className="mono"
                style={{
                  fontSize: 9,
                  padding: '1px 4px',
                  borderRadius: 4,
                  background: cat.badgeBg,
                  color: cat.badgeText,
                }}
              >
                FICLONE
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              Multi-Platter Base ↗ Per-VM COW Extents
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 4. Deck 01 Right-Front: Private Network Slot (vmtap0 -> veth -> netns)
 * ========================================================================== */

export interface L3PrivateNetSlotProps {
  position: Vec3;
  scenarioActive: boolean;
  netFlowActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

export const L3PrivateNetSlot: React.FC<L3PrivateNetSlotProps> = ({
  position,
  scenarioActive,
  netFlowActive,
  tokens,
  showLabels,
}) => {
  const { isDark, isSelected, isHighlighted, interaction } = useEntityModelState(
    'prewarmed-net-slots',
    'network',
    scenarioActive || netFlowActive,
  );
  const cat = tokens.categories.network;
  const secCat = tokens.categories.security;

  const packetRefs = useRef<Array<THREE.Mesh | null>>([]);
  const activeRef = useRef(isHighlighted);
  activeRef.current = isHighlighted;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() * (activeRef.current ? 1.15 : 0.48);
    for (let i = 0; i < 3; i++) {
      const m = packetRefs.current[i];
      if (!m) continue;
      const frac = (t + i / 3) % 1;
      m.position.x = -1.35 + frac * 3.55;
    }
  });

  const nodes = [
    { label: 'vmtap0', x: -1.35, color: cat.primary },
    { label: 'veth', x: 0, color: cat.primary },
    { label: 'netns', x: 1.35, color: tokens.categories.dataplane.primary },
  ];

  return (
    <group position={position}>
      {/* Grounded chamfered fiber bridge sled (y_bottom = position[1] - 0.42 = -2.92) */}
      <RoundedBox
        args={[4.15, 0.2, 1.72]}
        radius={0.04}
        smoothness={2}
        position={[0, -0.32, 0]}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'dark',
            highlighted: isHighlighted,
            accentColor: cat.primary,
          })}
        />
        <Edges color={isHighlighted ? cat.primary : tokens.materials.chamferEdge} />
      </RoundedBox>

      {/* vmtap0 -> veth -> netns machined optical transceiver cages */}
      {nodes.map((node) => (
        <group key={node.label} position={[node.x, -0.02, 0]}>
          <RoundedBox args={[0.84, 0.36, 1.02]} radius={0.04} smoothness={2} castShadow {...interaction}>
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'base',
                highlighted: isHighlighted,
                accentColor: node.color,
              })}
            />
            <Edges color={isHighlighted ? node.color : tokens.materials.chamferEdge} />
          </RoundedBox>
          {/* Brushed front fiber port collar */}
          <mesh position={[0, -0.02, 0.52]} raycast={() => null}>
            <boxGeometry args={[0.52, 0.2, 0.05]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          {/* Top link LED */}
          <mesh position={[0, 0.2, 0]} raycast={() => null}>
            <boxGeometry args={[0.58, 0.036, 0.11]} />
            <meshStandardMaterial {...accentEmissiveProps(tokens, node.color, { active: isHighlighted })} />
          </mesh>
        </group>
      ))}

      {/* Horizontal optical fiber rail */}
      <mesh position={[0.45, -0.01, 0]} rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
        <cylinderGeometry args={[0.04, 0.04, 3.65, 10]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted, transparent: true, opacity: 0.85 })}
        />
      </mesh>

      {/* Outbound directional beacon toward Shared Egress / Fastlet Proxy */}
      <mesh position={[2.28, -0.01, 0]} rotation={[0, 0, -Math.PI / 2]} {...interaction}>
        <coneGeometry args={[0.15, 0.32, 12]} />
        <meshStandardMaterial {...accentEmissiveProps(tokens, secCat.primary, { active: isHighlighted })} />
      </mesh>

      {/* Animated fiber packets */}
      {[0, 1, 2].map((idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            packetRefs.current[idx] = el;
          }}
          position={[-1.35, -0.01, 0]}
          raycast={() => null}
        >
          <sphereGeometry args={[0.088, 10, 10]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, cat.primary, { active: true, intensity: isDark ? 2.2 : 0.85 })}
          />
        </mesh>
      ))}

      <SelectionBeacon size={[4.25, 0.85, 1.85]} color={cat.primary} active={isSelected} position={[0, 0.02, 0]} />

      {showLabels && (
        <SpatialTag
          position={[1.15, 0.56, 1.15]}
          anchorPosition={[0.1, 0.14, 0]}
          accentColor={cat.primary}
          highlighted={isHighlighted}
          entityId="prewarmed-net-slots"
          scope="deck1"
          zIndex={12}
        >
          <div
            className="spatial-label"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isHighlighted ? cat.primary : cat.edge}`,
              color: tokens.scene.labelText,
              transform: isHighlighted ? 'scale(1.05)' : 'scale(1)',
            }}
          >
            <div
              className="spatial-label-title"
              style={{ display: 'flex', alignItems: 'center', gap: 5 }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: cat.primary,
                  display: 'inline-block',
                }}
              />
              <span>Private Net Slot</span>
              <span
                className="mono"
                style={{
                  fontSize: 9,
                  padding: '1px 4px',
                  borderRadius: 4,
                  background: secCat.badgeBg,
                  color: secCat.badgeText,
                }}
              >
                → Egress/Proxy
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              vmtap0 → veth → netns · MAC 02:00:00:00:00:02
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};
