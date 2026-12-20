import React, { useMemo, useRef } from 'react';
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
  frostedGlassProps,
  getSilkscreenTexture,
} from '../../theme/materials';

export interface DimmRamRackProps {
  position: [number, number, number];
  size: [number, number, number];
  balloonInflateRatio: number;
  reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
  effectiveWatermarkPct: number;
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const DIMM_XS = [-1.5, -0.5, 0.5, 1.5];
const BANK_Z = {
  anon: -1.04,
  cold: 0.0,
  balloon: 1.04,
} as const;

/**
 * Deck 04 Right: Authentic 4-Stick Vertical Server DIMM Memory Rack (`podcgroup-reclaimer`).
 * Replaces abstract columns with 4 vertical DDR-style server DIMMs seated in notched
 * motherboard slots with ejector latches, gold contact fingers, and 3 animated illuminated
 * DRAM chip banks per stick (Active Anon / Cold Page Cache / Balloon Reclaimed).
 */
export const DimmRamRack: React.FC<DimmRamRackProps> = ({
  position,
  size,
  balloonInflateRatio,
  reclaimState,
  effectiveWatermarkPct,
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const { cat, isSelected, isHovered, isHighlighted, interaction } = useEntityModelState(
    'podcgroup-reclaimer',
    'memory',
    scenarioActive || reclaimState !== 'idle',
  );
  const isDark = tokens.mode === 'dark';
  const [w, h, d] = size;

  const pcbTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'pcb-traces'), [tokens.mode]);

  // Pre-allocated colors to ensure zero allocations inside useFrame
  const colors = useMemo(
    () => ({
      balloonNormal: new THREE.Color(tokens.categories.memory.primary),
      balloonCritical: new THREE.Color(tokens.status.critical),
    }),
    [tokens],
  );

  // Smooth zero-setState animation refs
  const ratioTargetRef = useRef(balloonInflateRatio);
  ratioTargetRef.current = balloonInflateRatio;
  const reclaimStateRef = useRef(reclaimState);
  reclaimStateRef.current = reclaimState;
  const smoothRatioRef = useRef(balloonInflateRatio);
  const hoveredSelectedRef = useRef(isHovered || isSelected);
  hoveredSelectedRef.current = isHovered || isSelected;
  const posYRef = useRef(position[1]);
  posYRef.current = position[1];

  const groupRef = useRef<THREE.Group>(null);
  const anonBankRefs = useRef<Array<THREE.Mesh | null>>([]);
  const coldBankRefs = useRef<Array<THREE.Mesh | null>>([]);
  const balloonBankRefs = useRef<Array<THREE.Mesh | null>>([]);
  const anonMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const coldMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const balloonMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);

  // Vertical layout inside size[1] = 1.25 (local y in [-0.625, +0.625])
  const trayH = 0.14;
  const trayTopY = -h / 2 + trayH;
  const slotH = 0.11;
  const stickH = 0.94;
  const stickBaseY = trayTopY + slotH * 0.6;
  const bankMaxH = 0.68;
  const bankFloorLocalY = -stickH / 2 + 0.13;

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const alpha = 1 - Math.exp(-6.5 * Math.min(delta, 0.05));
    smoothRatioRef.current += (ratioTargetRef.current - smoothRatioRef.current) * alpha;
    const r = Math.max(0, Math.min(1, smoothRatioRef.current));
    const state = reclaimStateRef.current;

    // Gentle hover lift
    if (groupRef.current) {
      const targetY = posYRef.current + (hoveredSelectedRef.current ? 0.07 : 0);
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * 0.16;
    }

    const anonBaseGlow = isDark ? 0.82 : 0.34;
    const coldGlow =
      state !== 'idle'
        ? (isDark ? 1.05 : 0.45) + Math.sin(t * 5.2) * (isDark ? 0.35 : 0.15)
        : isDark
          ? 0.68
          : 0.28;
    const balloonGlow =
      state === 'pressure-gate'
        ? (isDark ? 1.65 : 0.68) + Math.sin(t * 6.4) * (isDark ? 0.55 : 0.22)
        : state === 'reclaiming'
          ? (isDark ? 1.25 : 0.52) + Math.sin(t * 4.4) * (isDark ? 0.38 : 0.16)
          : isDark
            ? 0.55
            : 0.24;

    const targetBalloonColor =
      state === 'pressure-gate' ? colors.balloonCritical : colors.balloonNormal;

    for (let i = 0; i < DIMM_XS.length; i++) {
      // 1. Active Anon bank (emerald) — protected steady ~74% fill
      const anonFill = 0.74 + Math.sin(t * 2.0 + i * 0.45) * 0.018;
      const anonBar = anonBankRefs.current[i];
      if (anonBar) {
        const bh = Math.max(0.08, anonFill * bankMaxH);
        anonBar.scale.y = bh;
        anonBar.position.y = bankFloorLocalY + bh / 2;
      }
      const anonMat = anonMatRefs.current[i];
      if (anonMat) anonMat.emissiveIntensity = anonBaseGlow;

      // 2. Cold Page Cache bank (amber) — shrinks dramatically as balloonInflateRatio rises
      const coldFill = Math.max(0.11, 0.88 - r * 0.75 + Math.sin(t * 2.6 + i * 0.7) * 0.012);
      const coldBar = coldBankRefs.current[i];
      if (coldBar) {
        const bh = Math.max(0.08, coldFill * bankMaxH);
        coldBar.scale.y = bh;
        coldBar.position.y = bankFloorLocalY + bh / 2;
      }
      const coldMat = coldMatRefs.current[i];
      if (coldMat) coldMat.emissiveIntensity = coldGlow;

      // 3. Balloon Reclaimed bank (violet / crimson on pressure-gate) — grows dramatically on reclaim
      const balloonFill = Math.min(0.95, 0.12 + r * 0.81 + Math.sin(t * 3.1 + i * 0.5) * 0.012);
      const balloonBar = balloonBankRefs.current[i];
      if (balloonBar) {
        const bh = Math.max(0.08, balloonFill * bankMaxH);
        balloonBar.scale.y = bh;
        balloonBar.position.y = bankFloorLocalY + bh / 2;
      }
      const balloonMat = balloonMatRefs.current[i];
      if (balloonMat) {
        balloonMat.color.copy(targetBalloonColor);
        balloonMat.emissive.copy(targetBalloonColor);
        balloonMat.emissiveIntensity = balloonGlow;
      }
    }
  });

  // Live percentage split computed cleanly on state change (never in useFrame)
  const anonPct = 36;
  const reclaimedPct = Math.round(6 + balloonInflateRatio * 48);
  const coldCachePct = Math.max(8, 100 - anonPct - reclaimedPct);

  const statusHeadline =
    reclaimState === 'pressure-gate'
      ? `高压 429 警戒 (${effectiveWatermarkPct}%)`
      : reclaimState === 'reclaiming'
        ? '冷页被 Balloon 挤出'
        : '冷页缓存平稳 · 匿名页受保护';

  const arenaBorderColor =
    reclaimState === 'pressure-gate'
      ? tokens.status.critical
      : isHighlighted
        ? cat.primary
        : cat.edge;

  const anonColor = tokens.categories.vm.primary;
  const coldColor = tokens.categories.storage.primary;
  const balloonColor =
    reclaimState === 'pressure-gate' ? tokens.status.critical : cat.primary;

  return (
    <group ref={groupRef} position={position}>
      {/* Chamfered dark anodized motherboard carrier base */}
      <RoundedBox
        args={[w, trayH, d]}
        radius={0.045}
        smoothness={3}
        position={[0, -h / 2 + trayH / 2, 0]}
        castShadow
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'dark',
            highlighted: isHighlighted,
            accentColor: arenaBorderColor,
          })}
        />
        <Edges scale={1.002} threshold={18} color={arenaBorderColor} />
      </RoundedBox>

      {/* Motherboard PCB trace inlay plate */}
      <mesh position={[0, trayTopY + 0.01, 0]} receiveShadow {...interaction}>
        <boxGeometry args={[w - 0.18, 0.022, d - 0.18]} />
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'pcb',
            map: pcbTex,
            highlighted: isHighlighted,
            accentColor: arenaBorderColor,
          })}
        />
      </mesh>

      {/* Subtle frosted acrylic side guard rails (open top/front for 100% visibility of DIMMs) */}
      {[-w / 2 + 0.06, w / 2 - 0.06].map((gx, idx) => (
        <mesh key={idx} position={[gx, trayTopY + 0.24, 0]} raycast={() => null}>
          <boxGeometry args={[0.04, 0.44, d - 0.36]} />
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              opacity: isDark ? 0.24 : 0.34,
              highlighted: isHighlighted,
              accentColor: arenaBorderColor,
            })}
          />
        </mesh>
      ))}

      {/* 4 Parallel Notched Motherboard DIMM Slots + Vertical Server DIMM Modules */}
      {DIMM_XS.map((dx, idx) => (
        <group key={dx} position={[dx, 0, -0.04]}>
          {/* Notched motherboard DIMM socket housing */}
          <mesh position={[0, trayTopY + slotH / 2 + 0.015, 0]} castShadow {...interaction}>
            <boxGeometry args={[0.24, slotH, 3.56]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
          </mesh>

          {/* Center alignment key ridge inside socket */}
          <mesh position={[0, trayTopY + slotH + 0.02, 0.14]} raycast={() => null}>
            <boxGeometry args={[0.25, 0.026, 0.09]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>

          {/* Brushed / ceramic white end ejector latches at front & rear of slot */}
          {[-1.85, 1.85].map((lz, lIdx) => (
            <mesh
              key={lIdx}
              position={[0, trayTopY + slotH + 0.06, lz]}
              rotation={[lIdx === 0 ? -0.22 : 0.22, 0, 0]}
              castShadow
              {...interaction}
            >
              <boxGeometry args={[0.16, 0.19, 0.12]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
            </mesh>
          ))}

          {/* Authentic Vertical Server DIMM Stick seated into socket */}
          <group position={[0, stickBaseY + stickH / 2, 0]}>
            {/* Bottom gold-contact edge fingers (split around alignment key notch) */}
            <mesh position={[0, -stickH / 2 + 0.035, -0.82]} raycast={() => null}>
              <boxGeometry args={[0.148, 0.075, 1.66]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold' })} />
            </mesh>
            <mesh position={[0, -stickH / 2 + 0.035, 0.96]} raycast={() => null}>
              <boxGeometry args={[0.148, 0.075, 1.4]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold' })} />
            </mesh>

            {/* Slim vertical dark anodized / PCB DIMM body */}
            <RoundedBox
              args={[0.14, stickH, 3.4]}
              radius={0.018}
              smoothness={2}
              castShadow
              receiveShadow
              {...interaction}
            >
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'base',
                  highlighted: isHighlighted,
                  accentColor: arenaBorderColor,
                })}
              />
              {isHighlighted && <Edges scale={1.003} threshold={22} color={arenaBorderColor} />}
            </RoundedBox>

            {/* Machined brushed-aluminum top heatspreader trim rail */}
            <RoundedBox
              args={[0.175, 0.085, 3.44]}
              radius={0.018}
              smoothness={2}
              position={[0, stickH / 2 + 0.03, 0]}
              castShadow
              {...interaction}
            >
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'brushed',
                  highlighted: isHighlighted,
                  accentColor: arenaBorderColor,
                })}
              />
            </RoundedBox>

            {/* Bank 1 (Rear): Active Anon DRAM IC Bank (Emerald) */}
            <group position={[0, 0, BANK_Z.anon]}>
              <mesh position={[0, bankFloorLocalY + bankMaxH / 2, 0]} raycast={() => null}>
                <boxGeometry args={[0.154, bankMaxH + 0.04, 0.88]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
              </mesh>
              <mesh
                ref={(el) => {
                  anonBankRefs.current[idx] = el;
                }}
                position={[0, bankFloorLocalY + 0.25, 0]}
                {...interaction}
              >
                <boxGeometry args={[0.174, 1, 0.78]} />
                <meshStandardMaterial
                  ref={(el) => {
                    anonMatRefs.current[idx] = el;
                  }}
                  {...accentEmissiveProps(tokens, anonColor, { active: isHighlighted })}
                />
              </mesh>
            </group>

            {/* Bank 2 (Middle): Cold Page Cache DRAM IC Bank (Amber — shrinks on reclaim) */}
            <group position={[0, 0, BANK_Z.cold]}>
              <mesh position={[0, bankFloorLocalY + bankMaxH / 2, 0]} raycast={() => null}>
                <boxGeometry args={[0.154, bankMaxH + 0.04, 0.88]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
              </mesh>
              <mesh
                ref={(el) => {
                  coldBankRefs.current[idx] = el;
                }}
                position={[0, bankFloorLocalY + 0.25, 0]}
                {...interaction}
              >
                <boxGeometry args={[0.174, 1, 0.78]} />
                <meshStandardMaterial
                  ref={(el) => {
                    coldMatRefs.current[idx] = el;
                  }}
                  {...accentEmissiveProps(tokens, coldColor, { active: reclaimState !== 'idle' })}
                />
              </mesh>
            </group>

            {/* Bank 3 (Front): Balloon Reclaimed DRAM IC Bank (Violet / Red at >=90%) */}
            <group position={[0, 0, BANK_Z.balloon]}>
              <mesh position={[0, bankFloorLocalY + bankMaxH / 2, 0]} raycast={() => null}>
                <boxGeometry args={[0.154, bankMaxH + 0.04, 0.88]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
              </mesh>
              <mesh
                ref={(el) => {
                  balloonBankRefs.current[idx] = el;
                }}
                position={[0, bankFloorLocalY + 0.25, 0]}
                {...interaction}
              >
                <boxGeometry args={[0.174, 1, 0.78]} />
                <meshStandardMaterial
                  ref={(el) => {
                    balloonMatRefs.current[idx] = el;
                  }}
                  {...accentEmissiveProps(tokens, balloonColor, {
                    active: reclaimState !== 'idle',
                  })}
                />
              </mesh>
            </group>
          </group>
        </group>
      ))}

      {/* Front LED partition legend key bar (Anon / Cold / Balloon) */}
      {[
        { x: -1.35, color: anonColor },
        { x: 0, color: coldColor },
        { x: 1.35, color: balloonColor },
      ].map((seg, idx) => (
        <mesh key={idx} position={[seg.x, trayTopY + 0.032, d / 2 - 0.12]} raycast={() => null}>
          <boxGeometry args={[1.08, 0.034, 0.08]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, seg.color, { active: isHighlighted })}
          />
        </mesh>
      ))}

      <SelectionBeacon size={size} color={arenaBorderColor} active={isSelected} />

      {/* Floating SpatialTag with live DIMM memory partition telemetry */}
      {showLabels && (
        <SpatialTag
          position={[0.35, h / 2 + 0.56, 0]}
          anchorPosition={[0, 0.42, 0]}
          accentColor={arenaBorderColor}
          highlighted={isHighlighted}
          entityId="podcgroup-reclaimer"
          scope="deck4"
          zIndex={isHighlighted ? 20 : 12}
        >
          <div
            className="spatial-label"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${arenaBorderColor}`,
              color: tokens.scene.labelText,
              transform: isHighlighted ? 'scale(1.05)' : 'scale(1)',
            }}
          >
            <div
              className="spatial-label-title"
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: arenaBorderColor,
                  display: 'inline-block',
                }}
              />
              <span>DIMM RAM Arena · {statusHeadline}</span>
            </div>
            <div
              className="spatial-label-sub"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginTop: 2,
                color: tokens.scene.labelSubtext,
              }}
            >
              <span style={{ color: anonColor }}>Anon {anonPct}%</span>
              <span style={{ color: coldColor }}>Cold {coldCachePct}%</span>
              <span style={{ color: balloonColor }}>Balloon {reclaimedPct}%</span>
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};
