import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { SpatialTag } from '../../primitives/SpatialTag';
import { useEntityModelState } from '../../primitives/ArchShell';
import { SelectionBeacon } from '../../primitives/SelectionBeacon';
import { FlamePrismRelief } from '../../primitives/SvgRelief';
import type { ThemeTokens } from '../../theme/tokens';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
} from '../../theme/materials';

export interface FirecrackerFlameCoreProps {
  position: [number, number, number];
  size: [number, number, number];
  scenarioActive: boolean;
  memoryFlowActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const VCPU_XS = [-1.42, 1.42];

/**
 * Deck 02 Center-Left: Firecracker VMM Flame Core (`firecracker-vmm`).
 * Chamfered dark anodized chassis + twin brushed-aluminum KVM vCPU silicon packages
 * with emerald circuit accents + central raised translucent pedestal holding a breathing
 * 3D sculpted <FlamePrismRelief /> + machined brushed-metal Unix API Socket facing the Balloon.
 */
export const FirecrackerFlameCore: React.FC<FirecrackerFlameCoreProps> = ({
  position,
  size,
  scenarioActive,
  memoryFlowActive,
  tokens,
  showLabels,
}) => {
  const { cat, isSelected, isHovered, isHighlighted, interaction } = useEntityModelState(
    'firecracker-vmm',
    'vm',
    scenarioActive,
  );
  const isDark = tokens.mode === 'dark';
  const [w, h, d] = size;

  const groupRef = useRef<THREE.Group>(null);
  const flameGroupRef = useRef<THREE.Group>(null);
  const vcpuLedRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const socketRingMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const hoveredSelectedRef = useRef(isHovered || isSelected);
  hoveredSelectedRef.current = isHovered || isSelected;
  const activeRef = useRef(scenarioActive);
  activeRef.current = scenarioActive;
  const highlightedRef = useRef(isHighlighted);
  highlightedRef.current = isHighlighted;
  const memFlowRef = useRef(memoryFlowActive);
  memFlowRef.current = memoryFlowActive;
  const posYRef = useRef(position[1]);
  posYRef.current = position[1];

  // Chassis rests cleanly from -h/2 (-0.625) to -0.105 (height 0.52), leaving headroom for Flame Core inside Jailer
  const chassisH = 0.52;
  const chassisCenterY = -h / 2 + chassisH / 2;
  const chassisTopY = -h / 2 + chassisH;
  const flameBaseY = chassisTopY + 0.44;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (groupRef.current) {
      const targetY = posYRef.current + (hoveredSelectedRef.current ? 0.05 : 0);
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * 0.16;
    }

    // Gently breathing 3D FlamePrismRelief
    if (flameGroupRef.current) {
      const freq = activeRef.current ? 3.8 : 2.1;
      const amp = activeRef.current ? 0.032 : 0.018;
      flameGroupRef.current.position.y = flameBaseY + Math.sin(t * freq) * amp;
      const pulseScale = 1 + Math.sin(t * freq * 1.15) * (activeRef.current ? 0.055 : 0.025);
      flameGroupRef.current.scale.set(pulseScale, pulseScale, 1);
      flameGroupRef.current.rotation.y = Math.sin(t * 0.85) * 0.14;
    }

    // Twin KVM vCPU emerald silicon trace glow
    for (let i = 0; i < VCPU_XS.length; i++) {
      const mat = vcpuLedRefs.current[i];
      if (!mat) continue;
      const base = highlightedRef.current ? (isDark ? 1.25 : 0.48) : isDark ? 0.55 : 0.22;
      const pulse = activeRef.current ? Math.sin(t * 4.6 + i * Math.PI) * (isDark ? 0.45 : 0.18) : 0;
      mat.emissiveIntensity = base + pulse;
    }

    // Unix API Socket coupling ring glow toward Balloon
    if (socketRingMatRef.current) {
      const hot = memFlowRef.current || highlightedRef.current;
      const glow = memFlowRef.current
        ? (isDark ? 1.65 : 0.68) + Math.sin(t * 5.6) * (isDark ? 0.48 : 0.2)
        : hot
          ? isDark
            ? 1.05
            : 0.42
          : isDark
            ? 0.45
            : 0.18;
      socketRingMatRef.current.emissiveIntensity = glow;
    }
  });

  const memCol = tokens.categories.memory.primary;

  return (
    <group ref={groupRef} position={position}>
      {/* Main chamfered dark anodized Firecracker VMM chassis */}
      <RoundedBox
        args={[w, chassisH, d]}
        radius={0.06}
        smoothness={3}
        position={[0, chassisCenterY, 0]}
        castShadow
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
        <Edges
          scale={1.002}
          threshold={18}
          color={isHighlighted ? cat.primary : tokens.materials.chamferEdge}
        />
      </RoundedBox>

      {/* Recessed top brushed deck inlay plate */}
      <RoundedBox
        args={[w - 0.24, 0.04, d - 0.24]}
        radius={0.015}
        smoothness={2}
        position={[0, chassisTopY + 0.015, 0]}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'base' })} />
      </RoundedBox>

      {/* Front subtle emerald VMM status accent bar */}
      <mesh position={[0, chassisCenterY + 0.04, d / 2 + 0.01]} raycast={() => null}>
        <boxGeometry args={[w * 0.56, 0.045, 0.025]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted })}
        />
      </mesh>

      {/* Twin Brushed-Aluminum KVM vCPU Silicon Packages (left & right of central flame core) */}
      {VCPU_XS.map((vx, idx) => (
        <group key={idx} position={[vx, chassisTopY + 0.04, -0.25]}>
          {/* Dark BGA silicon interposer substrate */}
          <mesh position={[0, 0.03, 0]} castShadow {...interaction}>
            <boxGeometry args={[1.18, 0.06, 1.66]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'pcb' })} />
          </mesh>
          {/* Machined brushed-aluminum IHS heatspreader cap */}
          <RoundedBox
            args={[1.02, 0.11, 1.48]}
            radius={0.02}
            smoothness={2}
            position={[0, 0.11, 0]}
            castShadow
            {...interaction}
          >
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'brushed',
                highlighted: isHighlighted,
                accentColor: cat.primary,
              })}
            />
          </RoundedBox>
          {/* Subtle emerald KVM execution circuit accent bar on top of IHS */}
          <mesh position={[0, 0.172, 0]} raycast={() => null}>
            <boxGeometry args={[0.72, 0.018, 1.12]} />
            <meshStandardMaterial
              ref={(el) => {
                vcpuLedRefs.current[idx] = el;
              }}
              {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted })}
            />
          </mesh>
          {/* Corner micro gold contact pads */}
          {[
            [-0.48, -0.7],
            [0.48, -0.7],
            [-0.48, 0.7],
            [0.48, 0.7],
          ].map(([gx, gz], gIdx) => (
            <mesh key={gIdx} position={[gx, 0.068, gz]} raycast={() => null}>
              <boxGeometry args={[0.1, 0.015, 0.1]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold' })} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Central Raised Translucent Core Pedestal + 3D Sculpted <FlamePrismRelief /> */}
      <group position={[0, 0, 0.08]}>
        {/* Machined octagonal brushed base collar */}
        <mesh position={[0, chassisTopY + 0.06, 0]} rotation={[0, Math.PI / 8, 0]} castShadow {...interaction}>
          <cylinderGeometry args={[0.66, 0.72, 0.09, 8]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>

        {/* Raised frosted glass core pedestal */}
        <mesh position={[0, chassisTopY + 0.17, 0]} rotation={[0, Math.PI / 8, 0]} {...interaction}>
          <cylinderGeometry args={[0.56, 0.62, 0.14, 8]} />
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              highlighted: isHighlighted,
              accentColor: '#f97316',
              opacity: isDark ? 0.34 : 0.44,
            })}
          />
        </mesh>

        {/* Warm recessed hearth emitter ring under the Flame Prism */}
        <mesh position={[0, chassisTopY + 0.245, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <torusGeometry args={[0.38, 0.025, 10, 28]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, '#f97316', { active: true })}
          />
        </mesh>

        {/* Gently breathing 3D sculpted Firecracker Flame Prism */}
        <group ref={flameGroupRef} position={[0, flameBaseY, 0]} {...interaction}>
          <FlamePrismRelief tokens={tokens} scale={0.56} active={isHighlighted} />
        </group>
      </group>

      {/* Machined Brushed-Metal Unix API Socket Port protruding from +X toward VirtIO Balloon */}
      <group position={[w / 2, 0.02, 0]}>
        {/* Mounting flange plate on +X side wall */}
        <mesh position={[0.02, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow {...interaction}>
          <cylinderGeometry args={[0.26, 0.28, 0.06, 18]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        {/* Machined bayonet coupling barrel */}
        <mesh position={[0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow {...interaction}>
          <cylinderGeometry args={[0.16, 0.18, 0.18, 18]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        {/* Glowing violet/memory Unix socket telemetry collar ring */}
        <mesh position={[0.21, 0, 0]} rotation={[0, Math.PI / 2, 0]} raycast={() => null}>
          <torusGeometry args={[0.145, 0.028, 10, 24]} />
          <meshStandardMaterial
            ref={socketRingMatRef}
            {...accentEmissiveProps(tokens, memCol, { active: memoryFlowActive || isHighlighted })}
          />
        </mesh>
      </group>

      <SelectionBeacon size={size} color={cat.primary} active={isSelected} />

      {/* Floating SpatialTag anchored inside Deck 02 band with CAD leader straight to VMM Flame Core */}
      {showLabels && (
        <SpatialTag
          position={[-0.4, h / 2 + 0.06, 2.18]}
          anchorPosition={[0, 0.22, 0.45]}
          accentColor={cat.primary}
          highlighted={isHighlighted}
          entityId="firecracker-vmm"
          scope="deck2"
          zIndex={isHighlighted ? 20 : 12}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isHighlighted ? cat.primary : tokens.scene.labelBorder}`,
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
                  flexShrink: 0,
                }}
              />
              <span>Firecracker VMM</span>
              <span
                className="mono"
                style={{
                  fontSize: 9,
                  padding: '0.5px 4px',
                  borderRadius: 4,
                  background: cat.badgeBg,
                  color: cat.badgeText,
                }}
              >
                KVM
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              v1.16/v1.17 · /dev/kvm · API Socket
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};
