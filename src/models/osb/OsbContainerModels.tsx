import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, useEntityModelState } from '../../primitives/ArchShell';
import { SelectionBeacon } from '../../primitives/SelectionBeacon';
import { SpatialTag } from '../../primitives/SpatialTag';
import type { ThemeTokens } from '../../theme/tokens';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
  getSilkscreenTexture,
} from '../../theme/materials';

type Vec3 = [number, number, number];

/* ============================================================================
 * 1. PoolWarmBufferRack — K8s Pool Pre-Warming Buffer & PackedSchedule Allocator
 *    Entity: `osb-k8s-pool` (scope="deck4")
 * ========================================================================== */
export interface PoolWarmBufferRackProps {
  position: Vec3;
  size?: Vec3;
  scenarioActive: boolean;
  allocatingActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const POOL_SLOTS: Array<{ z: number; state: 'ready' | 'allocating' | 'recycling'; tag: string }> = [
  { z: -1.75, state: 'ready', tag: 'WARM #1' },
  { z: -0.58, state: 'ready', tag: 'WARM #2' },
  { z: 0.58, state: 'allocating', tag: 'ALLOC →' },
  { z: 1.75, state: 'recycling', tag: 'RECYCLE' },
];

export const PoolWarmBufferRack: React.FC<PoolWarmBufferRackProps> = ({
  position,
  size = [4.8, 3.6, 5.8],
  scenarioActive,
  allocatingActive,
  tokens,
  showLabels,
}) => {
  const [w, h, d] = size;
  const isDark = tokens.mode === 'dark';

  const slotMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const scannerRef = useRef<THREE.Mesh>(null);
  const stateRef = useRef({ scenarioActive, allocatingActive, isDark });
  stateRef.current = { scenarioActive, allocatingActive, isDark };

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const { scenarioActive: act, allocatingActive: alloc, isDark: dark } = stateRef.current;
    const hot = act || alloc;

    if (scannerRef.current) {
      scannerRef.current.position.z = Math.sin(t * (hot ? 2.4 : 0.9)) * 2.05;
    }

    for (let i = 0; i < POOL_SLOTS.length; i++) {
      const mat = slotMatRefs.current[i];
      if (!mat) continue;
      const wave = 0.5 + 0.5 * Math.sin(t * (hot ? 4.8 : 2.1) - i * 1.1);
      const base = dark ? 0.85 : 0.35;
      mat.emissiveIntensity = base + wave * (hot ? (dark ? 1.15 : 0.45) : dark ? 0.35 : 0.14);
    }
  });

  const ctrlCat = tokens.categories.control;
  const vmCat = tokens.categories.vm;
  const storageCat = tokens.categories.storage;
  const netCat = tokens.categories.network;

  return (
    <ArchShell
      id="osb-k8s-pool"
      position={position}
      size={size}
      category="control"
      title="K8s Pool 预热池"
      subtitle='bufferMin..Max · PackedSchedule · poolRef:"*"'
      badgeText="秒级分配"
      labelVisible={showLabels}
      labelScope="deck4"
      labelOffset={[-0.35, h / 2 + 0.52, 0.35]}
      pinOffset={[0, h / 2 - 0.12, 0]}
      scenarioActive={scenarioActive || allocatingActive}
      disableLift
      plinthHeight={0.22}
    >
      {({ isHighlighted, xrayMode, interaction }) => {
        const yFloor = -h / 2 + 0.22;
        return (
          <group>
            {/* Open anodized 4-pillar industrial buffer rack frame */}
            {[
              [-w / 2 + 0.22, -d / 2 + 0.22],
              [w / 2 - 0.22, -d / 2 + 0.22],
              [-w / 2 + 0.22, d / 2 - 0.22],
              [w / 2 - 0.22, d / 2 - 0.22],
            ].map(([px, pz], idx) => (
              <mesh key={idx} position={[px, 0.08, pz]} castShadow {...interaction}>
                <boxGeometry args={[0.18, h - 0.28, 0.18]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'brushed',
                    highlighted: isHighlighted,
                    accentColor: ctrlCat.primary,
                    xray: xrayMode,
                  })}
                />
              </mesh>
            ))}

            {/* Top PackedSchedule & poolRef:"*" Allocator Manifold Header */}
            <RoundedBox
              args={[w - 0.26, 0.48, d - 0.26]}
              radius={0.05}
              smoothness={2}
              position={[0, h / 2 - 0.28, 0]}
              castShadow
              receiveShadow
              {...interaction}
            >
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'dark',
                  highlighted: isHighlighted,
                  accentColor: ctrlCat.primary,
                  xray: xrayMode,
                })}
              />
              <Edges color={ctrlCat.edge} threshold={18} />
            </RoundedBox>

            {/* Scanning resBalanceScorer indicator rail beneath header */}
            <mesh ref={scannerRef} position={[0, h / 2 - 0.58, 0]} raycast={() => null}>
              <boxGeometry args={[w - 0.72, 0.07, 0.16]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, ctrlCat.primary, { active: isHighlighted || allocatingActive })}
              />
            </mesh>

            {/* 4 Warm Pod Cartridges inside the Pool Buffer */}
            {POOL_SLOTS.map((slot, idx) => {
              const slotColor =
                slot.state === 'ready'
                  ? vmCat.primary
                  : slot.state === 'allocating'
                    ? storageCat.primary
                    : netCat.primary;
              const xSlide = slot.state === 'allocating' && allocatingActive ? 0.36 : 0;
              return (
                <group key={slot.tag} position={[xSlide, yFloor + 1.24, slot.z]}>
                  <RoundedBox
                    args={[w - 0.85, 2.05, 0.94]}
                    radius={0.05}
                    smoothness={2}
                    castShadow
                    receiveShadow
                    {...interaction}
                  >
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, {
                        variant: 'base',
                        highlighted: isHighlighted,
                        accentColor: slotColor,
                        xray: xrayMode,
                      })}
                    />
                    <Edges color={isHighlighted ? slotColor : tokens.materials.chamferEdge} threshold={18} />
                  </RoundedBox>
                  {/* Side & top status LED strips */}
                  <mesh position={[0, 1.04, 0]} raycast={() => null}>
                    <boxGeometry args={[w - 1.25, 0.05, 0.32]} />
                    <meshStandardMaterial
                      ref={(el) => {
                        slotMatRefs.current[idx] = el;
                      }}
                      {...accentEmissiveProps(tokens, slotColor, { active: isHighlighted })}
                    />
                  </mesh>
                  <mesh position={[w / 2 - 0.41, 0, 0]} raycast={() => null}>
                    <boxGeometry args={[0.05, 1.45, 0.24]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(tokens, slotColor, { active: slot.state !== 'ready' || isHighlighted })}
                    />
                  </mesh>
                </group>
              );
            })}

            {/* Bottom Delete / Restart (kill 1) / Noop Recycle Return Rail */}
            <mesh position={[0, yFloor + 0.08, 0]} raycast={() => null}>
              <boxGeometry args={[w - 0.55, 0.08, d - 0.55]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'pcb' })} />
            </mesh>
          </group>
        );
      }}
    </ArchShell>
  );
};

/* ============================================================================
 * 2. DissectedContainerPodShell — Transparent Cutaway Shell for Pure K8s Pod
 *    Entity: `container-sandbox-pod` (scope="deck3")
 * ========================================================================== */
export interface DissectedContainerPodShellProps {
  position: Vec3;
  size?: Vec3;
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
  children?: React.ReactNode;
}

export const DissectedContainerPodShell: React.FC<DissectedContainerPodShellProps> = ({
  position,
  size = [5.4, 4.4, 6.2],
  scenarioActive,
  tokens,
  showLabels,
  children,
}) => {
  const [w, h, d] = size;
  const state = useEntityModelState('container-sandbox-pod', 'vm', scenarioActive);
  const { cat, isSelected, isHighlighted, xrayMode, interaction } = state;
  const isDark = tokens.mode === 'dark';
  const ctrlCat = tokens.categories.control;
  const secCat = tokens.categories.security;

  return (
    <group position={position}>
      {/* Floor sled of the Pod chassis */}
      <RoundedBox
        args={[w, 0.2, d]}
        radius={0.05}
        smoothness={2}
        position={[0, -h / 2 + 0.1, 0]}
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
        <Edges color={isHighlighted ? cat.primary : cat.edge} threshold={18} />
      </RoundedBox>

      {/* Cutaway frosted glass Pod enclosure (non-raycast interior faces so inner chambers are freely clickable) */}
      <RoundedBox
        args={[w, h - 0.2, d]}
        radius={0.08}
        smoothness={3}
        position={[0, 0.1, 0]}
        raycast={() => null}
      >
        <meshPhysicalMaterial
          {...frostedGlassProps(tokens, {
            highlighted: isHighlighted,
            accentColor: cat.primary,
            opacity: xrayMode ? 0.12 : isDark ? 0.18 : 0.24,
          })}
        />
        <Edges color={isHighlighted ? cat.primary : cat.edge} threshold={15} />
      </RoundedBox>

      {/* Top rear InitContainer rail: execd-installer (emptyDir /opt/opensandbox) + egress-init */}
      <group position={[0, h / 2 - 0.36, -d / 2 + 0.72]}>
        <RoundedBox args={[w - 0.65, 0.42, 0.96]} radius={0.04} smoothness={2} {...interaction}>
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'brushed',
              highlighted: isHighlighted,
              accentColor: ctrlCat.primary,
            })}
          />
          <Edges color={ctrlCat.edge} threshold={18} />
        </RoundedBox>
        <mesh position={[-1.05, 0.23, 0]} raycast={() => null}>
          <boxGeometry args={[1.9, 0.05, 0.45]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted })} />
        </mesh>
        <mesh position={[1.15, 0.23, 0]} raycast={() => null}>
          <boxGeometry args={[1.65, 0.05, 0.45]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, secCat.primary, { active: isHighlighted })} />
        </mesh>
      </group>

      <SelectionBeacon size={[w, h, d]} color={cat.primary} active={isSelected} />

      {showLabels && (
        <SpatialTag
          position={[0, h / 2 + 0.62, -d / 2 + 0.35]}
          anchorPosition={[0, h / 2, -d / 2 + 0.35]}
          accentColor={cat.primary}
          highlighted={isHighlighted}
          entityId="container-sandbox-pod"
          scope="deck3"
          zIndex={14}
        >
          <div
            className="spatial-label"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isHighlighted ? cat.primary : cat.edge}`,
              color: tokens.scene.labelText,
            }}
          >
            <div className="spatial-label-header">
              <span className="spatial-label-dot" style={{ background: cat.primary }} />
              <span className="spatial-label-title">Container Sandbox Pod · 透视剖面</span>
              <span
                className="spatial-label-badge mono"
                style={{ background: cat.badgeBg, color: cat.badgeText, marginLeft: 5 }}
              >
                零 FSB
              </span>
            </div>
            <div className="spatial-label-sub">
              execd-installer + sandbox + task-executor :5758 + Egress Sidecar
            </div>
          </div>
        </SpatialTag>
      )}

      {children}
    </group>
  );
};

/* ============================================================================
 * 3. K8sSnapshotBay — Node-Pinned image-committer + qemu-checkpoint-helper + vmstate-loader
 *    Entity: `osb-k8s-snapshot` (scope="deck2")
 * ========================================================================== */
export interface K8sSnapshotBayProps {
  position: Vec3;
  size?: Vec3;
  scenarioActive: boolean;
  pushingActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

export const K8sSnapshotBay: React.FC<K8sSnapshotBayProps> = ({
  position,
  size = [4.8, 3.5, 5.8],
  scenarioActive,
  pushingActive,
  tokens,
  showLabels,
}) => {
  const [w, h, d] = size;
  const isDark = tokens.mode === 'dark';
  const theme = tokens.mode;
  const corrugatedTex = useMemo(() => getSilkscreenTexture(theme, 'corrugated-panel'), [theme]);

  const rotorRef = useRef<THREE.Mesh>(null);
  const streamMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const stateRef = useRef({ scenarioActive, pushingActive, isDark });
  stateRef.current = { scenarioActive, pushingActive, isDark };

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const { scenarioActive: act, pushingActive: push, isDark: dark } = stateRef.current;
    const hot = act || push;
    if (rotorRef.current) {
      rotorRef.current.rotation.y = t * (hot ? 2.4 : 0.75);
    }
    if (streamMatRef.current) {
      const base = dark ? 0.85 : 0.35;
      streamMatRef.current.emissiveIntensity = base + (hot ? 0.85 + Math.sin(t * 5.0) * 0.35 : 0.15);
    }
  });

  const storageCat = tokens.categories.storage;
  const vmCat = tokens.categories.vm;
  const netCat = tokens.categories.network;

  return (
    <ArchShell
      id="osb-k8s-snapshot"
      position={position}
      size={size}
      category="storage"
      title="K8s 容器快照工具链"
      subtitle="image-committer · qemu-v1 · vmstate-loader"
      badgeText="containerd.sock"
      labelVisible={showLabels}
      labelScope="deck2"
      labelOffset={[0.35, h / 2 + 0.45, 0.35]}
      pinOffset={[0, h / 2 - 0.12, 0]}
      scenarioActive={scenarioActive || pushingActive}
      disableLift
      plinthHeight={0.22}
    >
      {({ isHighlighted, xrayMode, interaction }) => {
        const yFloor = -h / 2 + 0.22;
        return (
          <group>
            {/* Host /var/run/containerd/containerd.sock Unix Socket Base Bus */}
            <RoundedBox
              args={[w - 0.32, 0.36, d - 0.32]}
              radius={0.04}
              smoothness={2}
              position={[0, yFloor + 0.2, 0]}
              receiveShadow
              {...interaction}
            >
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'pcb',
                  highlighted: isHighlighted,
                  accentColor: storageCat.primary,
                })}
              />
              <Edges color={storageCat.edge} threshold={18} />
            </RoundedBox>

            {/* Primary Canister: image-committer Job (rootfs-v1 containerd commit -> OCI push) */}
            <group position={[0, yFloor + 1.48, -1.15]}>
              <RoundedBox
                args={[w - 0.78, 1.95, 2.35]}
                radius={0.06}
                smoothness={2}
                castShadow
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'base',
                    highlighted: isHighlighted,
                    accentColor: storageCat.primary,
                    xray: xrayMode,
                    map: corrugatedTex,
                  })}
                />
                <Edges color={storageCat.edge} threshold={18} />
              </RoundedBox>
              {/* Spinning containerd layer-commit ring */}
              <mesh ref={rotorRef} position={[0, 1.08, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                <torusGeometry args={[0.68, 0.075, 12, 28]} />
                <meshStandardMaterial
                  ref={streamMatRef}
                  {...accentEmissiveProps(tokens, storageCat.primary, { active: isHighlighted || pushingActive })}
                />
              </mesh>
            </group>

            {/* Front twin modules: qemu-checkpoint-helper (left) & vmstate-loader (right) */}
            <group position={[-1.02, yFloor + 1.15, 1.45]}>
              <RoundedBox
                args={[1.85, 1.32, 1.95]}
                radius={0.05}
                smoothness={2}
                castShadow
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'dark',
                    highlighted: isHighlighted,
                    accentColor: vmCat.primary,
                    xray: xrayMode,
                  })}
                />
                <Edges color={vmCat.edge} threshold={18} />
              </RoundedBox>
              <mesh position={[0, 0.69, 0]} raycast={() => null}>
                <boxGeometry args={[1.38, 0.06, 1.42]} />
                <meshStandardMaterial {...accentEmissiveProps(tokens, vmCat.primary, { active: isHighlighted })} />
              </mesh>
            </group>

            <group position={[1.02, yFloor + 1.15, 1.45]}>
              <RoundedBox
                args={[1.85, 1.32, 1.95]}
                radius={0.05}
                smoothness={2}
                castShadow
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'brushed',
                    highlighted: isHighlighted,
                    accentColor: netCat.primary,
                    xray: xrayMode,
                  })}
                />
                <Edges color={netCat.edge} threshold={18} />
              </RoundedBox>
              <mesh position={[0, 0.69, 0]} raycast={() => null}>
                <boxGeometry args={[1.38, 0.06, 1.42]} />
                <meshStandardMaterial {...accentEmissiveProps(tokens, netCat.primary, { active: isHighlighted })} />
              </mesh>
            </group>
          </group>
        );
      }}
    </ArchShell>
  );
};
