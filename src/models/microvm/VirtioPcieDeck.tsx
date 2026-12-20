import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { SpatialTag } from '../../primitives/SpatialTag';
import { useEntityModelState } from '../../primitives/ArchShell';
import { SelectionBeacon } from '../../primitives/SelectionBeacon';
import type { EntityCategory } from '../../schema/types';
import type { ThemeTokens } from '../../theme/tokens';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  getSilkscreenTexture,
} from '../../theme/materials';

export interface VirtioPcieDeckProps {
  position: [number, number, number];
  size: [number, number, number];
  reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
  dirtyBlocksMode: 'full' | 'rootfs-only' | 'none';
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

interface DriverCardSpec {
  id: 'virtio-blk' | 'vsock' | 'virtio-net' | 'virtio-balloon';
  x: number;
  category: EntityCategory;
}

const DRIVER_CARDS: DriverCardSpec[] = [
  { id: 'virtio-blk', x: -2.95, category: 'storage' },
  { id: 'vsock', x: -1.0, category: 'control' },
  { id: 'virtio-net', x: 0.95, category: 'network' },
  { id: 'virtio-balloon', x: 2.95, category: 'memory' },
];

/**
 * Deck 03: Guest Linux Kernel Motherboard & 4 Upright VirtIO PCIe Expansion Cards.
 * Includes dedicated rear chamfered `fsb-guest-control :1234` freeze box wired via
 * glowing cyan AF_VSOCK trace directly to the `vsock` expansion card.
 * Enforces zero label pileup: main kernel tag at rear center [0, 0.92, -2.05] and
 * 4 compact driver chips cleanly spaced along front edge z = +2.25.
 */
export const VirtioPcieDeck: React.FC<VirtioPcieDeckProps> = ({
  position,
  size,
  reclaimState,
  dirtyBlocksMode,
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const { cat, isSelected, isHovered, isHighlighted, interaction } = useEntityModelState(
    'guest-kernel-virtio',
    'vm',
    scenarioActive,
  );
  const isDark = tokens.mode === 'dark';
  const [w, h, d] = size;

  const pcbTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'pcb-traces'), [tokens.mode]);

  const groupRef = useRef<THREE.Group>(null);
  const freezeLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const vsockPulseRef = useRef<THREE.Mesh>(null);
  const blkLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const balloonLedRef = useRef<THREE.MeshStandardMaterial>(null);

  const dirtyActive = dirtyBlocksMode !== 'none';
  const freezeHotRef = useRef(dirtyActive || scenarioActive);
  freezeHotRef.current = dirtyActive || scenarioActive;
  const reclaimHotRef = useRef(reclaimState !== 'idle' || scenarioActive);
  reclaimHotRef.current = reclaimState !== 'idle' || scenarioActive;
  const hoveredSelectedRef = useRef(isHovered || isSelected);
  hoveredSelectedRef.current = isHovered || isSelected;
  const posYRef = useRef(position[1]);
  posYRef.current = position[1];

  // Vertical layout inside size[1] = 0.95 (local y in [-0.475, +0.475])
  const frameH = 0.1;
  const pcbH = 0.09;
  const pcbTopY = -h / 2 + frameH + pcbH;
  const slotH = 0.085;
  const cardH = 0.62;
  const cardCenterY = pcbTopY + slotH * 0.65 + cardH / 2;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (groupRef.current) {
      const targetY = posYRef.current + (hoveredSelectedRef.current ? 0.06 : 0);
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * 0.16;
    }

    // Pulse fsb-guest-control :1234 freeze box & vsock trace bead
    const freezeHot = freezeHotRef.current;
    if (freezeLedRef.current) {
      const glow = freezeHot
        ? (isDark ? 1.45 : 0.6) + Math.sin(t * 5.2) * (isDark ? 0.55 : 0.22)
        : isDark
          ? 0.45
          : 0.18;
      freezeLedRef.current.emissiveIntensity = glow;
    }

    if (vsockPulseRef.current) {
      const phase = (t * (freezeHot ? 1.15 : 0.35)) % 1;
      // Travels from vsock card rear (z = -0.78) to fsb-guest-control freeze box (z = -1.52)
      vsockPulseRef.current.position.set(-1.0, pcbTopY + 0.032, -0.78 - phase * 0.74);
    }

    if (blkLedRef.current) {
      const glow = freezeHot
        ? (isDark ? 1.5 : 0.62) + Math.sin(t * 6.0) * (isDark ? 0.5 : 0.2)
        : isDark
          ? 0.55
          : 0.22;
      blkLedRef.current.emissiveIntensity = glow;
    }

    if (balloonLedRef.current) {
      const hot = reclaimHotRef.current;
      const glow = hot
        ? (isDark ? 1.55 : 0.64) + Math.sin(t * 5.5) * (isDark ? 0.5 : 0.2)
        : isDark
          ? 0.5
          : 0.2;
      balloonLedRef.current.emissiveIntensity = glow;
    }
  });

  const controlCol = tokens.categories.control.primary;
  const fastletCol = tokens.categories.fastlet.primary;
  const storageCol = tokens.categories.storage.primary;
  const networkCol = tokens.categories.network.primary;
  const balloonCol =
    reclaimState === 'pressure-gate'
      ? tokens.status.critical
      : tokens.categories.memory.primary;

  return (
    <group ref={groupRef} position={position}>
      {/* Chamfered dark anodized motherboard sub-frame */}
      <RoundedBox
        args={[w, frameH, d]}
        radius={0.04}
        smoothness={3}
        position={[0, -h / 2 + frameH / 2, 0]}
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

      {/* Green/Slate Linux Kernel PCB Motherboard Deck (pcb-traces texture) */}
      <RoundedBox
        args={[w - 0.14, pcbH, d - 0.14]}
        radius={0.025}
        smoothness={2}
        position={[0, -h / 2 + frameH + pcbH / 2, 0]}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'pcb',
            map: pcbTex,
            highlighted: isHighlighted,
            accentColor: cat.primary,
          })}
        />
      </RoundedBox>

      {/* Corner brushed standoff bolts */}
      {[
        [-w / 2 + 0.28, -d / 2 + 0.28],
        [w / 2 - 0.28, -d / 2 + 0.28],
        [-w / 2 + 0.28, d / 2 - 0.28],
        [w / 2 - 0.28, d / 2 - 0.28],
      ].map(([sx, sz], idx) => (
        <mesh key={idx} position={[sx, pcbTopY + 0.025, sz]} raycast={() => null}>
          <cylinderGeometry args={[0.07, 0.07, 0.05, 8]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
      ))}

      {/* ====================================================================
       * Rear Chamfered `fsb-guest-control :1234` Freeze Box (Linked to vsock)
       * ==================================================================== */}
      <group position={[-1.0, pcbTopY + 0.19, -1.86]}>
        <RoundedBox
          args={[2.75, 0.36, 0.76]}
          radius={0.04}
          smoothness={3}
          castShadow
          receiveShadow
          {...interaction}
        >
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: dirtyActive || isHighlighted,
              accentColor: controlCol,
            })}
          />
          {(dirtyActive || isHighlighted) && (
            <Edges scale={1.003} threshold={20} color={controlCol} />
          )}
        </RoundedBox>

        {/* Brushed heatsink ribs across top of freeze box */}
        {[-0.95, -0.48, 0, 0.48, 0.95].map((rx, idx) => (
          <mesh key={idx} position={[rx, 0.195, 0]} raycast={() => null}>
            <boxGeometry args={[0.24, 0.035, 0.56]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
        ))}

        {/* Front pulsing fsb-guest-control :1234 status bar */}
        <mesh position={[0, 0.02, 0.39]} raycast={() => null}>
          <boxGeometry args={[2.2, 0.065, 0.025]} />
          <meshStandardMaterial
            ref={freezeLedRef}
            {...accentEmissiveProps(tokens, dirtyActive ? controlCol : fastletCol, {
              active: dirtyActive || isHighlighted,
            })}
          />
        </mesh>
      </group>

      {/* Glowing cyan AF_VSOCK motherboard trace linking vsock card -> fsb-guest-control */}
      <mesh position={[-1.0, pcbTopY + 0.012, -1.16]} raycast={() => null}>
        <boxGeometry args={[0.1, 0.018, 0.86]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, controlCol, { active: dirtyActive || isHighlighted })}
        />
      </mesh>
      <mesh ref={vsockPulseRef} position={[-1.0, pcbTopY + 0.032, -1.0]} raycast={() => null}>
        <sphereGeometry args={[0.052, 10, 10]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, controlCol, {
            active: true,
            intensity: isDark ? 2.1 : 0.8,
          })}
        />
      </mesh>

      {/* ====================================================================
       * 4 Distinct Upright VirtIO PCIe Expansion Cards
       * ==================================================================== */}
      {DRIVER_CARDS.map((drv) => {
        const drvCat = tokens.categories[drv.category];
        const isHot =
          (drv.id === 'virtio-blk' && (dirtyActive || scenarioActive)) ||
          (drv.id === 'vsock' && (dirtyActive || scenarioActive)) ||
          (drv.id === 'virtio-net' && scenarioActive) ||
          (drv.id === 'virtio-balloon' && (reclaimState !== 'idle' || scenarioActive));

        const cardAccent = drv.id === 'virtio-balloon' ? balloonCol : drvCat.primary;

        return (
          <group key={drv.id} position={[drv.x, 0, 0.42]}>
            {/* Brushed PCIe x8 expansion slot socket */}
            <mesh position={[0, pcbTopY + slotH / 2, 0]} castShadow {...interaction}>
              <boxGeometry args={[0.3, slotH, 2.86]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
            </mesh>
            {/* Dark recessed slot channel */}
            <mesh position={[0, pcbTopY + slotH + 0.005, 0]} raycast={() => null}>
              <boxGeometry args={[0.16, 0.018, 2.74]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
            </mesh>

            {/* Upright VirtIO PCIe Card Assembly */}
            <group position={[0, cardCenterY, 0]}>
              {/* Bottom gold PCIe edge finger strip */}
              <mesh position={[0, -cardH / 2 + 0.032, 0]} raycast={() => null}>
                <boxGeometry args={[0.145, 0.068, 2.52]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold' })} />
              </mesh>

              {/* Main upright dark anodized PCIe card body */}
              <RoundedBox
                args={[0.16, cardH, 2.78]}
                radius={0.022}
                smoothness={2}
                castShadow
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'base',
                    highlighted: isHot || isHighlighted,
                    accentColor: cardAccent,
                  })}
                />
                {(isHot || isHighlighted) && (
                  <Edges scale={1.004} threshold={20} color={cardAccent} />
                )}
              </RoundedBox>

              {/* Front PCIe brushed stainless I/O faceplate bracket */}
              <mesh position={[0, -0.02, 1.41]} castShadow {...interaction}>
                <boxGeometry args={[0.32, cardH + 0.06, 0.045]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
              </mesh>

              {/* Top thin domain light-pipe spine */}
              <mesh position={[0, cardH / 2 + 0.016, -0.04]} raycast={() => null}>
                <boxGeometry args={[0.09, 0.028, 2.48]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, cardAccent, { active: isHot || isHighlighted })}
                />
              </mesh>

              {/* Card-specific mechanical hardware features */}
              {drv.id === 'virtio-blk' && (
                <group>
                  {/* Dual mini NVMe/SAS storage port cages on side flanks */}
                  {[-0.65, 0.35].map((pz, pIdx) => (
                    <group key={pIdx} position={[0, 0.02, pz]}>
                      <mesh castShadow {...interaction}>
                        <boxGeometry args={[0.34, 0.24, 0.56]} />
                        <meshPhysicalMaterial
                          {...anodizedMetalProps(tokens, { variant: 'dark' })}
                        />
                      </mesh>
                      <mesh position={[0, 0, 0]} raycast={() => null}>
                        <boxGeometry args={[0.36, 0.05, 0.44]} />
                        <meshPhysicalMaterial
                          {...anodizedMetalProps(tokens, { variant: 'brushed' })}
                        />
                      </mesh>
                    </group>
                  ))}
                  {/* Front amber storage I/O activity LED */}
                  <mesh position={[0, 0.14, 1.445]} raycast={() => null}>
                    <boxGeometry args={[0.14, 0.07, 0.035]} />
                    <meshStandardMaterial
                      ref={blkLedRef}
                      {...accentEmissiveProps(tokens, storageCol, { active: isHot })}
                    />
                  </mesh>
                </group>
              )}

              {drv.id === 'vsock' && (
                <group>
                  {/* AF_VSOCK silicon bridge package & brushed heatsink */}
                  <mesh position={[0, 0.04, -0.32]} castShadow {...interaction}>
                    <boxGeometry args={[0.32, 0.32, 0.92]} />
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, { variant: 'brushed' })}
                    />
                  </mesh>
                  {/* Rear glowing cyan link coupler facing fsb-guest-control */}
                  <mesh position={[0, -0.1, -1.42]} raycast={() => null}>
                    <boxGeometry args={[0.18, 0.16, 0.12]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(tokens, controlCol, { active: isHot })}
                    />
                  </mesh>
                  {/* Front cyan link indicator */}
                  <mesh position={[0, 0.14, 1.445]} raycast={() => null}>
                    <boxGeometry args={[0.14, 0.07, 0.035]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(tokens, controlCol, { active: isHot })}
                    />
                  </mesh>
                </group>
              )}

              {drv.id === 'virtio-net' && (
                <group>
                  {/* Silver RJ45/SFP vmtap0 metal front port cage */}
                  <mesh position={[0, -0.04, 1.54]} castShadow {...interaction}>
                    <boxGeometry args={[0.36, 0.32, 0.24]} />
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, { variant: 'brushed' })}
                    />
                  </mesh>
                  {/* Dark recessed RJ45/SFP optical opening */}
                  <mesh position={[0, -0.04, 1.665]} raycast={() => null}>
                    <boxGeometry args={[0.24, 0.2, 0.02]} />
                    <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
                  </mesh>
                  {/* Twin teal TX/RX link LEDs on front cage */}
                  {[-0.09, 0.09].map((lx, lIdx) => (
                    <mesh key={lIdx} position={[lx, 0.16, 1.56]} raycast={() => null}>
                      <boxGeometry args={[0.065, 0.055, 0.06]} />
                      <meshStandardMaterial
                        {...accentEmissiveProps(tokens, networkCol, { active: isHot || isHighlighted })}
                      />
                    </mesh>
                  ))}
                </group>
              )}

              {drv.id === 'virtio-balloon' && (
                <group>
                  {/* Violet pneumatic/memory pressure manifold block */}
                  <mesh position={[0, 0.02, 0.06]} castShadow {...interaction}>
                    <boxGeometry args={[0.38, 0.34, 1.04]} />
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, {
                        variant: 'dark',
                        highlighted: isHot,
                        accentColor: balloonCol,
                      })}
                    />
                  </mesh>
                  {/* Machined cylindrical pressure transducer boss */}
                  <mesh position={[0, 0.02, 0.06]} rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
                    <cylinderGeometry args={[0.13, 0.13, 0.44, 16]} />
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, { variant: 'brushed' })}
                    />
                  </mesh>
                  {/* Front telemetry LED */}
                  <mesh position={[0, 0.14, 1.445]} raycast={() => null}>
                    <boxGeometry args={[0.14, 0.07, 0.035]} />
                    <meshStandardMaterial
                      ref={balloonLedRef}
                      {...accentEmissiveProps(tokens, balloonCol, { active: isHot })}
                    />
                  </mesh>
                </group>
              )}
            </group>
          </group>
        );
      })}

      <SelectionBeacon size={size} color={cat.primary} active={isSelected} />

      {/* Main Guest Linux Kernel label anchored on Deck 03's open right outer apron with CAD leader line to motherboard */}
      {showLabels && (
        <SpatialTag
          position={[4.85, 0.36, -1.15]}
          anchorPosition={[2.65, 0.08, -1.35]}
          accentColor={cat.primary}
          highlighted={isHighlighted}
          entityId="guest-kernel-virtio"
          scope="deck3"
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
              <span>Guest Linux Kernel</span>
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
                fsb-guest-control
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              ext4 · Page Cache · VirtIO PCIe Bus
            </div>
          </div>
        </SpatialTag>
      )}

      {/* 4 compact VirtIO driver chips cleanly spaced along front edge z = +2.25 (zero overlap) */}
      {showLabels &&
        DRIVER_CARDS.map((drv) => {
          const drvCat = tokens.categories[drv.category];
          const isHot =
            (drv.id === 'virtio-blk' && (dirtyActive || scenarioActive)) ||
            (drv.id === 'vsock' && (dirtyActive || scenarioActive)) ||
            (drv.id === 'virtio-net' && scenarioActive) ||
            (drv.id === 'virtio-balloon' && (reclaimState !== 'idle' || scenarioActive));
          const chipColor = drv.id === 'virtio-balloon' ? balloonCol : drvCat.primary;

          return (
            <SpatialTag
              key={`tag-${drv.id}`}
              position={[drv.x, 0.54, 2.38]}
              anchorPosition={[drv.x, 0.2, 1.38]}
              accentColor={chipColor}
              highlighted={isHot || isHighlighted}
              entityId="guest-kernel-virtio"
              scope="deck3"
              zIndex={11}
            >
              <div
                className="spatial-label compact mono"
                style={{
                  background: tokens.scene.labelBg,
                  border: `1px solid ${isHot ? chipColor : drvCat.edge}`,
                  color: isHot ? chipColor : tokens.scene.labelText,
                  fontSize: 9.5,
                  padding: '1px 5px',
                }}
              >
                {drv.id}
              </div>
            </SpatialTag>
          );
        })}
    </group>
  );
};
