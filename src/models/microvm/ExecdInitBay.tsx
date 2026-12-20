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

export interface ExecdInitBayProps {
  position: [number, number, number];
  size: [number, number, number];
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const SUBSYSTEM_STRIP_XS = [-0.88, -0.3, 0.28, 0.86];

/**
 * Deck 04 Left: Guest Userspace Process Bay (`guest-execd`).
 * Strictly separates front-left compact `/usr/local/sbin/sandbox-init` (Shell PID 1 + heartbeat LED + fork link)
 * from the rear/right `execd` (:44772) console with a 28° angled terminal screen and 4 subsystem bay strips.
 */
export const ExecdInitBay: React.FC<ExecdInitBayProps> = ({
  position,
  size,
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const { cat, isSelected, isHovered, isHighlighted, interaction } = useEntityModelState(
    'guest-execd',
    'dataplane',
    scenarioActive,
  );
  const isDark = tokens.mode === 'dark';
  const [w, h, d] = size;

  const terminalTex = useMemo(
    () => getSilkscreenTexture(tokens.mode, 'terminal-code'),
    [tokens.mode],
  );

  const groupRef = useRef<THREE.Group>(null);
  const heartbeatMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const forkPulseRef = useRef<THREE.Mesh>(null);
  const stripMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);

  const highlightedRef = useRef(isHighlighted);
  highlightedRef.current = isHighlighted;
  const activeRef = useRef(scenarioActive);
  activeRef.current = scenarioActive;
  const hoveredSelectedRef = useRef(isHovered || isSelected);
  hoveredSelectedRef.current = isHovered || isSelected;
  const posYRef = useRef(position[1]);
  posYRef.current = position[1];

  const plinthH = 0.16;
  const deckTopY = -h / 2 + plinthH;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // Gentle hover / selection lift
    if (groupRef.current) {
      const targetY = posYRef.current + (hoveredSelectedRef.current ? 0.07 : 0);
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * 0.16;
    }

    // Pulsing emerald SANDBOX_HEARTBEAT LED dome on /usr/local/sbin/sandbox-init (PID 1)
    if (heartbeatMatRef.current) {
      const beat = Math.pow(0.5 + 0.5 * Math.sin(t * 3.8), 2);
      const base = isDark ? 0.85 : 0.35;
      const amp = activeRef.current ? (isDark ? 1.75 : 0.65) : isDark ? 1.05 : 0.38;
      heartbeatMatRef.current.emissiveIntensity = base + beat * amp;
    }

    // Fork-supervision pulse bead traveling from sandbox-init (front-left) -> execd (rear/right)
    if (forkPulseRef.current) {
      const speed = activeRef.current ? 0.85 : 0.4;
      const phase = (t * speed) % 1;
      if (phase < 0.5) {
        // Segment 1: X from -0.26 -> +0.26 along z = +1.08
        const s = phase * 2;
        forkPulseRef.current.position.set(-0.26 + s * 0.52, deckTopY + 0.18, 1.08);
      } else {
        // Segment 2: Z from +1.08 -> +0.52 along x = +0.26
        const s = (phase - 0.5) * 2;
        forkPulseRef.current.position.set(0.26, deckTopY + 0.18, 1.08 - s * 0.56);
      }
    }

    // 4 subsystem bay strips subtle operational shimmer
    for (let i = 0; i < SUBSYSTEM_STRIP_XS.length; i++) {
      const mat = stripMatRefs.current[i];
      if (!mat) continue;
      const base = highlightedRef.current ? (isDark ? 1.15 : 0.45) : isDark ? 0.45 : 0.18;
      const wave = activeRef.current ? Math.sin(t * 4.2 + i * 0.8) * (isDark ? 0.45 : 0.18) : 0;
      mat.emissiveIntensity = base + wave;
    }
  });

  const healthyCol = tokens.status.healthy;
  const vmCol = tokens.categories.vm.primary;
  const terminalTilt = (-28 * Math.PI) / 180;

  return (
    <group ref={groupRef} position={position}>
      {/* Shared chamfered anodized tray plinth */}
      <RoundedBox
        args={[w, plinthH, d]}
        radius={0.045}
        smoothness={3}
        position={[0, -h / 2 + plinthH / 2, 0]}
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

      {/* Subtle front status trim strip on tray plinth */}
      <mesh position={[0, -h / 2 + plinthH + 0.01, d / 2 - 0.08]} raycast={() => null}>
        <boxGeometry args={[w - 0.34, 0.022, 0.05]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted })}
        />
      </mesh>

      {/* ====================================================================
       * MODULE A (Front-Left): Compact `/usr/local/sbin/sandbox-init` (Shell PID 1)
       * Physically separated from rear/right execd console
       * ==================================================================== */}
      <group position={[-0.92, deckTopY + 0.27, 1.18]}>
        {/* Compact anodized PID 1 initiator housing */}
        <RoundedBox
          args={[1.26, 0.54, 1.56]}
          radius={0.045}
          smoothness={3}
          castShadow
          receiveShadow
          {...interaction}
        >
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: healthyCol,
            })}
          />
          {isHighlighted && <Edges scale={1.003} threshold={20} color={healthyCol} />}
        </RoundedBox>

        {/* Brushed aluminum top crown bezel */}
        <RoundedBox
          args={[1.14, 0.06, 1.44]}
          radius={0.02}
          smoothness={2}
          position={[0, 0.29, 0]}
          raycast={() => null}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </RoundedBox>

        {/* SANDBOX_HEARTBEAT brushed retention collar */}
        <mesh position={[0, 0.335, -0.14]} raycast={() => null}>
          <cylinderGeometry args={[0.24, 0.27, 0.05, 20]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>

        {/* Pulsing emerald SANDBOX_HEARTBEAT LED dome */}
        <mesh position={[0, 0.365, -0.14]} {...interaction}>
          <sphereGeometry args={[0.17, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial
            ref={heartbeatMatRef}
            {...accentEmissiveProps(tokens, healthyCol, {
              active: true,
              intensity: isDark ? 1.4 : 0.55,
            })}
          />
        </mesh>

        {/* Three subtle PID 1 shell micro-indicator pips on front apron */}
        {[-0.28, 0, 0.28].map((px, idx) => (
          <mesh key={idx} position={[px, 0.33, 0.44]} raycast={() => null}>
            <boxGeometry args={[0.16, 0.024, 0.14]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, idx === 0 ? healthyCol : cat.primary, {
                active: isHighlighted,
                intensity: idx === 0 ? (isDark ? 1.2 : 0.45) : isDark ? 0.55 : 0.2,
              })}
            />
          </mesh>
        ))}

        {/* Front emerald vertical heartbeat indicator bar */}
        <mesh position={[0, -0.02, 0.79]} raycast={() => null}>
          <boxGeometry args={[0.72, 0.05, 0.025]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, healthyCol, { active: isHighlighted })}
          />
        </mesh>
      </group>

      {/* ====================================================================
       * Brushed Fork Supervision Bridge (sandbox-init -> fork -> execd)
       * ==================================================================== */}
      <group raycast={() => null}>
        {/* Horizontal brushed bridge segment */}
        <mesh position={[0.0, deckTopY + 0.14, 1.08]} raycast={() => null}>
          <boxGeometry args={[0.62, 0.075, 0.14]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        {/* Rearward leg turning into execd rear chassis */}
        <mesh position={[0.26, deckTopY + 0.14, 0.8]} raycast={() => null}>
          <boxGeometry args={[0.14, 0.075, 0.64]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        {/* Luminous fork-link signal trace along bridge top */}
        <mesh position={[0.0, deckTopY + 0.182, 1.08]} raycast={() => null}>
          <boxGeometry args={[0.56, 0.016, 0.04]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, healthyCol, { active: isHighlighted })}
          />
        </mesh>
        <mesh position={[0.26, deckTopY + 0.182, 0.8]} raycast={() => null}>
          <boxGeometry args={[0.04, 0.016, 0.58]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, healthyCol, { active: isHighlighted })}
          />
        </mesh>
        {/* Animated fork supervision pulse bead */}
        <mesh ref={forkPulseRef} position={[-0.26, deckTopY + 0.18, 1.08]} raycast={() => null}>
          <sphereGeometry args={[0.052, 10, 10]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, healthyCol, {
              active: true,
              intensity: isDark ? 2.1 : 0.8,
            })}
          />
        </mesh>
      </group>

      {/* ====================================================================
       * MODULE B (Rear / Right): `execd` (:44772) Console + 28° Terminal + 4 Subsystems
       * ==================================================================== */}
      {/* Rear main execd core enclosure */}
      <group position={[0.06, deckTopY + 0.38, -0.82]}>
        <RoundedBox
          args={[3.04, 0.76, 2.32]}
          radius={0.05}
          smoothness={3}
          castShadow
          receiveShadow
          {...interaction}
        >
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: cat.primary,
            })}
          />
          {isHighlighted && <Edges scale={1.002} threshold={20} color={cat.primary} />}
        </RoundedBox>

        {/* Brushed aluminum rear exhaust trim */}
        <mesh position={[0, 0.04, -1.165]} raycast={() => null}>
          <boxGeometry args={[2.68, 0.42, 0.03]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>

        {/* 4 Raised Subsystem Bay Strips (SSE / PTY / FS Watch / Code Interpreter) */}
        {SUBSYSTEM_STRIP_XS.map((sx, idx) => {
          const isCodeInterp = idx === 3;
          const stripCol = isCodeInterp ? vmCol : cat.primary;
          return (
            <group key={idx} position={[sx, 0.425, 0.06]}>
              {/* Neutral brushed carrier rail */}
              <RoundedBox
                args={[0.48, 0.09, 1.88]}
                radius={0.02}
                smoothness={2}
                castShadow
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'dark',
                    highlighted: isHighlighted,
                    accentColor: stripCol,
                  })}
                />
              </RoundedBox>
              {/* Luminous domain indicator strip along top */}
              <mesh position={[0, 0.052, 0]} raycast={() => null}>
                <boxGeometry args={[0.3, 0.024, 1.66]} />
                <meshStandardMaterial
                  ref={(el) => {
                    stripMatRefs.current[idx] = el;
                  }}
                  {...accentEmissiveProps(tokens, stripCol, { active: isHighlighted })}
                />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Front-right angled terminal console pod for execd :44772 */}
      <group position={[0.84, deckTopY + 0.28, 1.12]}>
        {/* Console wedge pedestal */}
        <RoundedBox
          args={[1.46, 0.52, 1.48]}
          radius={0.045}
          smoothness={3}
          castShadow
          receiveShadow
          {...interaction}
        >
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: cat.primary,
            })}
          />
        </RoundedBox>

        {/* 28° Angled Glass Terminal Display Assembly */}
        <group position={[0, 0.29, 0.06]} rotation={[terminalTilt, 0, 0]}>
          {/* Machined dark bezel frame */}
          <RoundedBox
            args={[1.34, 0.86, 0.08]}
            radius={0.03}
            smoothness={2}
            castShadow
            {...interaction}
          >
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
          </RoundedBox>

          {/* Backlit terminal silkscreen display */}
          <mesh position={[0, 0, 0.043]} {...interaction}>
            <planeGeometry args={[1.2, 0.72]} />
            <meshStandardMaterial
              map={terminalTex ?? undefined}
              emissive="#1e3a5f"
              emissiveMap={terminalTex ?? undefined}
              emissiveIntensity={isHighlighted ? (isDark ? 1.15 : 0.52) : isDark ? 0.72 : 0.34}
              roughness={0.22}
              metalness={0.08}
            />
          </mesh>

          {/* Frosted glass protective display cover */}
          <mesh position={[0, 0, 0.049]} raycast={() => null}>
            <planeGeometry args={[1.22, 0.74]} />
            <meshPhysicalMaterial
              {...frostedGlassProps(tokens, {
                opacity: isDark ? 0.14 : 0.18,
                highlighted: isHighlighted,
                accentColor: cat.primary,
              })}
            />
          </mesh>

          {/* Thin top brushed bezel lip */}
          <mesh position={[0, 0.425, 0.01]} raycast={() => null}>
            <boxGeometry args={[1.28, 0.025, 0.095]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
        </group>
      </group>

      <SelectionBeacon size={size} color={cat.primary} active={isSelected} />

      {/* Main floating SpatialTag (never assigns PID 1 badge to execd) */}
      {showLabels && (
        <SpatialTag
          position={[-0.25, h / 2 + 0.56, 0]}
          anchorPosition={[0.1, 0.25, 0.2]}
          accentColor={cat.primary}
          highlighted={isHighlighted}
          entityId="guest-execd"
          scope="deck4"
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
              <span>execd &amp; sandbox-init (sh)</span>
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
                :44772
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              PID 1: /usr/local/sbin/sandbox-init → execd :44772
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};
