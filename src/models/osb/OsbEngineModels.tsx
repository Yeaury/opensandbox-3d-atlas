import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, useEntityModelState } from '../../primitives/ArchShell';
import { SelectionBeacon } from '../../primitives/SelectionBeacon';
import { SpatialTag } from '../../primitives/SpatialTag';
import { PadlockRelief, ShieldRelief } from '../../primitives/SvgRelief';
import type { EntityCategory } from '../../schema/types';
import type { ThemeTokens } from '../../theme/tokens';
import { THEME_TOKENS } from '../../theme/tokens';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
  getSilkscreenTexture,
} from '../../theme/materials';
import { useAppStore } from '../../store/useAppStore';

type Vec3 = [number, number, number];
export type EgressVerdict = 'allow' | 'deny' | 'vault-inject' | 'none';

const RUNTIME_BLADES: Array<{
  id: string;
  x: number;
  category: EntityCategory;
  kind: 'jupyter' | 'command' | 'bash' | 'pty' | 'bwrap';
}> = [
  { id: 'jupyter', x: -2.06, category: 'control', kind: 'jupyter' },
  { id: 'command', x: -1.03, category: 'dataplane', kind: 'command' },
  { id: 'bash', x: 0.0, category: 'vm', kind: 'bash' },
  { id: 'pty', x: 1.03, category: 'memory', kind: 'pty' },
  { id: 'bwrap', x: 2.06, category: 'security', kind: 'bwrap' },
];

const DROP_MATRIX_CELLS: Array<{ col: number; row: number; baseHeight: number }> = [
  { col: 0, row: 0, baseHeight: 0.24 },
  { col: 1, row: 0, baseHeight: 0.18 },
  { col: 2, row: 0, baseHeight: 0.34 },
  { col: 3, row: 0, baseHeight: 0.22 },
  { col: 4, row: 0, baseHeight: 0.28 },
  { col: 0, row: 1, baseHeight: 0.3 },
  { col: 1, row: 1, baseHeight: 0.16 },
  { col: 2, row: 1, baseHeight: 0.36 },
  { col: 3, row: 1, baseHeight: 0.2 },
  { col: 4, row: 1, baseHeight: 0.26 },
];

const VAULT_BOLT_ANGLES = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);
const WHEEL_SPOKE_ANGLES = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
const FENCE_BAR_XS = [-1.18, -0.78, -0.38, 0.02, 0.42];
const DNS_BAFFLE_BRICKS: Array<{ x: number; y: number; w: number }> = [
  { x: -0.74, y: -0.18, w: 0.56 },
  { x: -0.06, y: -0.18, w: 0.56 },
  { x: 0.62, y: -0.18, w: 0.56 },
  { x: -0.92, y: 0.04, w: 0.34 },
  { x: -0.38, y: 0.04, w: 0.56 },
  { x: 0.3, y: 0.04, w: 0.56 },
  { x: 0.84, y: 0.04, w: 0.28 },
  { x: -0.74, y: 0.26, w: 0.56 },
  { x: -0.06, y: 0.26, w: 0.56 },
  { x: 0.62, y: 0.26, w: 0.56 },
];

/* ============================================================================
 * 1. LEFT TOWER · DECK 04: ExecdApiDeck (`guest-execd`)
 *    Gin :44772 gateway with 3-tier accessTokenMiddleware + runtimeInitGate,
 *    /internal/init CAS RuntimeBinding + /proxy/:port/* router, and
 *    cabundle.Manager (/opt/opensandbox/ca) receiving CA from Right Tower.
 * ========================================================================== */

export interface ExecdApiDeckProps {
  position: Vec3;
  size?: Vec3;
  scenarioActive: boolean;
  caBridgeActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

export const ExecdApiDeck: React.FC<ExecdApiDeckProps> = ({
  position,
  size = [5.4, 1.14, 2.3],
  scenarioActive,
  caBridgeActive,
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
  const tierMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const casPillMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const caCoreRef = useRef<THREE.Mesh>(null);
  const caCoreMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const posYRef = useRef(position[1]);
  posYRef.current = position[1];
  const hoverSelRef = useRef(isHovered || isSelected);
  hoverSelRef.current = isHovered || isSelected;
  const activeRef = useRef(scenarioActive);
  activeRef.current = scenarioActive;
  const caHotRef = useRef(caBridgeActive || scenarioActive);
  caHotRef.current = caBridgeActive || scenarioActive;
  const darkRef = useRef(isDark);
  darkRef.current = isDark;

  const plinthH = 0.14;
  const trayTopY = -h / 2 + plinthH;
  const controlCol = tokens.categories.control.primary;
  const healthyCol = tokens.status.healthy;
  const goldCol = tokens.materials.goldContact;

  useFrame(({ clock }) => {
    if (useAppStore.getState().level !== 'L3-OSB') return;
    const t = clock.getElapsedTime();
    const dark = darkRef.current;

    if (groupRef.current) {
      const targetY = posYRef.current + (hoverSelRef.current ? 0.06 : 0);
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * 0.16;
    }

    for (let i = 0; i < 3; i++) {
      const mat = tierMatRefs.current[i];
      if (!mat) continue;
      const sweep = 0.5 + 0.5 * Math.sin(t * (activeRef.current ? 5.2 : 2.2) - i * 0.9);
      const base = activeRef.current ? (dark ? 1.15 : 0.45) : dark ? 0.55 : 0.22;
      mat.emissiveIntensity = base + sweep * (dark ? 0.85 : 0.3);
    }

    if (casPillMatRef.current) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 4.0);
      casPillMatRef.current.emissiveIntensity =
        (activeRef.current ? (dark ? 1.45 : 0.6) : dark ? 0.72 : 0.28) + pulse * (dark ? 0.45 : 0.18);
    }

    if (caCoreRef.current) {
      caCoreRef.current.rotation.y = t * (caHotRef.current ? 1.6 : 0.55);
    }
    if (caCoreMatRef.current) {
      const hot = caHotRef.current;
      caCoreMatRef.current.emissiveIntensity = hot
        ? (dark ? 1.65 : 0.68) + Math.sin(t * 5.0) * (dark ? 0.55 : 0.22)
        : dark
          ? 0.72
          : 0.28;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Shared chamfered anodized gateway tray plinth */}
      <RoundedBox
        args={[w, plinthH, d]}
        radius={0.04}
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

      {/* Front LED dataplane accent strip */}
      <mesh position={[0, trayTopY + 0.012, d / 2 - 0.08]} raycast={() => null}>
        <boxGeometry args={[w - 0.36, 0.022, 0.05]} />
        <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted })} />
      </mesh>

      {/* ---- Sub-chamber A (Left): 3-tier accessTokenMiddleware + runtimeInitGate shield bar ---- */}
      <group position={[-1.72, trayTopY + 0.42, 0.02]}>
        <RoundedBox
          args={[1.56, 0.78, 1.72]}
          radius={0.04}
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
          {isHighlighted && <Edges scale={1.003} threshold={20} color={cat.primary} />}
        </RoundedBox>

        {/* 3 stepped optical gate tiers */}
        {[-0.22, 0.0, 0.22].map((ty, idx) => (
          <group key={idx} position={[0, ty, 0.875]}>
            <mesh raycast={() => null}>
              <boxGeometry args={[1.28, 0.11, 0.04]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
            </mesh>
            <mesh position={[0, 0, 0.024]} raycast={() => null}>
              <boxGeometry args={[1.14, 0.045, 0.02]} />
              <meshStandardMaterial
                ref={(el) => {
                  tierMatRefs.current[idx] = el;
                }}
                {...accentEmissiveProps(tokens, idx === 0 ? healthyCol : cat.primary, {
                  active: isHighlighted,
                })}
              />
            </mesh>
          </group>
        ))}

        {/* Top runtimeInitGate translucent laser barrier & shield relief */}
        <mesh position={[0, 0.44, -0.1]} raycast={() => null}>
          <boxGeometry args={[1.38, 0.08, 1.44]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        <ShieldRelief
          tokens={tokens}
          color={cat.primary}
          scale={0.44}
          active={isHighlighted}
          position={[0, 0.56, 0.58]}
        />
      </group>

      {/* ---- Sub-chamber B (Center): /internal/init CAS RuntimeBinding + /proxy/:port/* router ---- */}
      <group position={[0.02, trayTopY + 0.44, 0.02]}>
        <RoundedBox
          args={[1.64, 0.82, 1.76]}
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
          {isHighlighted && <Edges scale={1.003} threshold={20} color={cat.primary} />}
        </RoundedBox>

        {/* Angled Gin :44772 terminal screen */}
        <group position={[0, 0.48, 0.18]} rotation={[-0.44, 0, 0]}>
          <RoundedBox args={[1.38, 0.52, 0.08]} radius={0.02} smoothness={2} raycast={() => null}>
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
          </RoundedBox>
          <mesh position={[0, 0, 0.046]} raycast={() => null}>
            <planeGeometry args={[1.26, 0.42]} />
            <meshStandardMaterial
              map={terminalTex ?? undefined}
              emissiveMap={terminalTex ?? undefined}
              emissive={cat.edge}
              emissiveIntensity={isDark ? 0.52 : 0.14}
              roughness={0.28}
            />
          </mesh>
        </group>

        {/* /internal/init CAS RuntimeBinding luminous lock pill */}
        <mesh position={[0, 0.44, -0.58]} raycast={() => null}>
          <boxGeometry args={[1.24, 0.11, 0.24]} />
          <meshStandardMaterial
            ref={casPillMatRef}
            {...accentEmissiveProps(tokens, goldCol, { active: isHighlighted })}
          />
        </mesh>

        {/* 4 gold-contact /proxy/:port/* loopback router ports on front apron */}
        {[-0.48, -0.16, 0.16, 0.48].map((px, idx) => (
          <group key={idx} position={[px, -0.08, 0.89]}>
            <mesh raycast={() => null}>
              <boxGeometry args={[0.2, 0.2, 0.04]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
            </mesh>
            <mesh position={[0, 0, 0.025]} raycast={() => null}>
              <boxGeometry args={[0.12, 0.09, 0.02]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold' })} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ---- Sub-chamber C (Right, canyon-facing): cabundle.Manager (/opt/opensandbox/ca) ---- */}
      <group position={[1.76, trayTopY + 0.44, -0.12]}>
        {/* Pedestal collar */}
        <mesh position={[0, -0.34, 0]} castShadow receiveShadow {...interaction}>
          <cylinderGeometry args={[0.66, 0.72, 0.16, 20]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>

        {/* Frosted glass cylindrical CA trust vault */}
        <mesh position={[0, 0.06, 0]} {...interaction}>
          <cylinderGeometry args={[0.56, 0.56, 0.66, 20]} />
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              highlighted: isHighlighted || caBridgeActive,
              accentColor: controlCol,
              opacity: isDark ? 0.34 : 0.48,
            })}
          />
        </mesh>

        {/* Top machined cap ring */}
        <mesh position={[0, 0.41, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.6, 0.6, 0.07, 20]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>

        {/* Inner rotating CA certificate crystal core */}
        <mesh ref={caCoreRef} position={[0, 0.06, 0]} raycast={() => null}>
          <octahedronGeometry args={[0.26, 0]} />
          <meshStandardMaterial
            ref={caCoreMatRef}
            {...accentEmissiveProps(tokens, controlCol, {
              active: isHighlighted || caBridgeActive,
            })}
          />
        </mesh>

        {/* Canyon-facing CA bridge receiver collar */}
        <mesh position={[0.58, 0.16, -0.13]} rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
          <cylinderGeometry args={[0.12, 0.15, 0.16, 12]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, controlCol, { active: caBridgeActive || isHighlighted })}
          />
        </mesh>
      </group>

      {/* Internal bus bars linking sub-chambers */}
      {[-0.86, 0.92].map((bx, idx) => (
        <mesh key={idx} position={[bx, trayTopY + 0.12, 0.02]} raycast={() => null}>
          <boxGeometry args={[0.24, 0.06, 0.46]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
      ))}

      <SelectionBeacon size={size} color={cat.primary} active={isSelected} />

      {showLabels && (
        <SpatialTag
          position={[1.05, h / 2 + 0.12, 1.05]}
          anchorPosition={[0.02, h / 2 - 0.1, 0.18]}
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
            <div className="spatial-label-title" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: cat.primary,
                  display: 'inline-block',
                }}
              />
              <span>Gin :44772 · 鉴权 &amp; cabundle</span>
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
                API
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              3-tier Token · /internal/init CAS · /proxy/:port · CA 同步
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 1B. LEFT TOWER · DECK 04 REAR: IngressGuardBeacon (`osb-ingress`)
 *     Compact floating Ingress :28888 entry guard blocking /internal/init (403)
 * ========================================================================== */

export interface IngressGuardBeaconProps {
  position: Vec3;
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

export const IngressGuardBeacon: React.FC<IngressGuardBeaconProps> = ({
  position,
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const { cat, isSelected, isHighlighted, interaction } = useEntityModelState(
    'osb-ingress',
    'dataplane',
    scenarioActive,
  );
  const isDark = tokens.mode === 'dark';
  const criticalCol = tokens.status.critical;
  const guardBarRef = useRef<THREE.MeshStandardMaterial>(null);
  const activeRef = useRef(scenarioActive || isHighlighted);
  activeRef.current = scenarioActive || isHighlighted;
  const darkRef = useRef(isDark);
  darkRef.current = isDark;

  useFrame(({ clock }) => {
    if (useAppStore.getState().level !== 'L3-OSB') return;
    if (!guardBarRef.current) return;
    const t = clock.getElapsedTime();
    const dark = darkRef.current;
    const base = activeRef.current ? (dark ? 1.55 : 0.66) : dark ? 0.85 : 0.34;
    guardBarRef.current.emissiveIntensity = base + Math.sin(t * 5.2) * (dark ? 0.45 : 0.16);
  });

  const size: Vec3 = [2.65, 0.56, 0.58];

  return (
    <group position={position}>
      {/* Support pylon seated cleanly above Deck 04 top (y = 4.27 -> local -0.77) */}
      {[-0.86, 0.86].map((px, idx) => (
        <mesh key={idx} position={[px, -0.51, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.04, 0.055, 0.52, 8]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
      ))}

      {/* Main sentinel chassis */}
      <RoundedBox
        args={size}
        radius={0.04}
        smoothness={3}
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
          scale={1.003}
          threshold={18}
          color={isHighlighted ? cat.primary : tokens.materials.chamferEdge}
        />
      </RoundedBox>

      {/* Brushed end-caps */}
      {[-1.24, 1.24].map((ex, idx) => (
        <mesh key={idx} position={[ex, 0, 0]} raycast={() => null}>
          <boxGeometry args={[0.14, 0.46, 0.62]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
      ))}

      {/* Crimson 403 /internal/init guard beam strip */}
      <mesh position={[0, 0.08, 0.305]} raycast={() => null}>
        <boxGeometry args={[2.15, 0.09, 0.026]} />
        <meshStandardMaterial
          ref={guardBarRef}
          {...accentEmissiveProps(tokens, criticalCol, { active: true })}
        />
      </mesh>
      {/* Dataplane pass-through port strip */}
      <mesh position={[0, -0.1, 0.305]} raycast={() => null}>
        <boxGeometry args={[1.65, 0.05, 0.024]} />
        <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted })} />
      </mesh>

      <SelectionBeacon size={size} color={cat.primary} active={isSelected} />

      {showLabels && (
        <SpatialTag
          position={[-1.35, 1.02, 0]}
          anchorPosition={[-0.25, 0.28, 0]}
          accentColor={criticalCol}
          highlighted={isHighlighted}
          entityId="osb-ingress"
          scope="deck4"
          zIndex={isHighlighted ? 21 : 13}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isHighlighted ? criticalCol : tokens.scene.labelBorder}`,
              color: tokens.scene.labelText,
              transform: isHighlighted ? 'scale(1.05)' : 'scale(1)',
            }}
          >
            <div className="spatial-label-title" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: criticalCol,
                  display: 'inline-block',
                }}
              />
              <span>Ingress :28888 → 拦截 /internal/init (403)</span>
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 2. LEFT TOWER · DECK 03: ExecdMultiRuntimeDeck (`guest-execd`)
 *    5 crisp metallic execution blade cartridges on a runtime.Controller backplane:
 *    Jupyter / Command / Bash Session / PTY-Pipe / bwrap Isolated
 * ========================================================================== */

export interface ExecdMultiRuntimeDeckProps {
  position: Vec3;
  size?: Vec3;
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

export const ExecdMultiRuntimeDeck: React.FC<ExecdMultiRuntimeDeckProps> = ({
  position,
  size = [5.5, 1.08, 3.7],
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
  const pcbTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'pcb-traces'), [tokens.mode]);

  const groupRef = useRef<THREE.Group>(null);
  const bladeLedRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const ptyRingRef = useRef<THREE.Mesh>(null);
  const dispatchPulseRef = useRef<THREE.Mesh>(null);

  const posYRef = useRef(position[1]);
  posYRef.current = position[1];
  const hoverSelRef = useRef(isHovered || isSelected);
  hoverSelRef.current = isHovered || isSelected;
  const activeRef = useRef(scenarioActive);
  activeRef.current = scenarioActive;
  const darkRef = useRef(isDark);
  darkRef.current = isDark;

  const frameH = 0.12;
  const pcbH = 0.08;
  const pcbTopY = -h / 2 + frameH + pcbH;
  const bladeH = 0.72;
  const bladeCenterY = pcbTopY + 0.06 + bladeH / 2;

  useFrame(({ clock }) => {
    if (useAppStore.getState().level !== 'L3-OSB') return;
    const t = clock.getElapsedTime();
    const dark = darkRef.current;
    const hot = activeRef.current;

    if (groupRef.current) {
      const targetY = posYRef.current + (hoverSelRef.current ? 0.06 : 0);
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * 0.16;
    }

    for (let i = 0; i < RUNTIME_BLADES.length; i++) {
      const mat = bladeLedRefs.current[i];
      if (!mat) continue;
      const wave = 0.5 + 0.5 * Math.sin(t * (hot ? 5.2 : 2.1) - i * 0.75);
      const base = hot ? (dark ? 1.1 : 0.42) : dark ? 0.5 : 0.2;
      mat.emissiveIntensity = base + wave * (dark ? 0.9 : 0.34);
    }

    if (ptyRingRef.current) {
      ptyRingRef.current.rotation.z = -t * (hot ? 2.4 : 0.8);
    }

    if (dispatchPulseRef.current) {
      const phase = (t * (hot ? 0.85 : 0.32)) % 1;
      dispatchPulseRef.current.position.x = -2.06 + phase * 4.12;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Dark anodized backplane frame */}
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

      {/* PCB silkscreen runtime.Controller motherboard */}
      <mesh position={[0, -h / 2 + frameH + pcbH / 2, 0]} receiveShadow {...interaction}>
        <boxGeometry args={[w - 0.24, pcbH, d - 0.24]} />
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'pcb',
            map: pcbTex,
            highlighted: isHighlighted,
            accentColor: cat.primary,
          })}
        />
      </mesh>

      {/* Rear brushed controller backplane header */}
      <RoundedBox
        args={[w - 0.52, 0.34, 0.36]}
        radius={0.03}
        smoothness={2}
        position={[0, pcbTopY + 0.18, -1.48]}
        raycast={() => null}
      >
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
      </RoundedBox>

      {/* Front horizontal dispatch rail + animated dispatch bead */}
      <mesh position={[0, pcbTopY + 0.035, 1.48]} raycast={() => null}>
        <boxGeometry args={[4.42, 0.045, 0.14]} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
      </mesh>
      <mesh ref={dispatchPulseRef} position={[-2.06, pcbTopY + 0.078, 1.48]} raycast={() => null}>
        <sphereGeometry args={[0.062, 10, 10]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, cat.primary, { active: true, intensity: isDark ? 2.1 : 0.85 })}
        />
      </mesh>

      {/* 5 Crisp Metallic Execution Blade Cartridges */}
      {RUNTIME_BLADES.map((blade, idx) => {
        const bCat = tokens.categories[blade.category];
        return (
          <group key={blade.id} position={[blade.x, bladeCenterY, 0.06]}>
            {/* Gold-contact PCIe slot socket */}
            <mesh position={[0, -bladeH / 2 - 0.025, 0]} raycast={() => null}>
              <boxGeometry args={[0.78, 0.06, 2.32]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold' })} />
            </mesh>

            {/* Machined blade housing */}
            <RoundedBox
              args={[0.72, bladeH, 2.16]}
              radius={0.035}
              smoothness={3}
              castShadow
              receiveShadow
              {...interaction}
            >
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: blade.kind === 'bwrap' ? 'dark' : 'base',
                  highlighted: isHighlighted,
                  accentColor: bCat.primary,
                })}
              />
              {isHighlighted && <Edges scale={1.004} threshold={20} color={bCat.primary} />}
            </RoundedBox>

            {/* Top brushed extractor spine */}
            <mesh position={[0, bladeH / 2 + 0.028, 0]} raycast={() => null}>
              <boxGeometry args={[0.64, 0.045, 2.02]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
            </mesh>

            {/* Front luminous domain blade indicator strip */}
            <mesh position={[0, 0.02, 1.095]} raycast={() => null}>
              <boxGeometry args={[0.52, 0.44, 0.026]} />
              <meshStandardMaterial
                ref={(el) => {
                  bladeLedRefs.current[idx] = el;
                }}
                {...accentEmissiveProps(tokens, bCat.primary, { active: isHighlighted })}
              />
            </mesh>

            {/* Blade-specific iconic top micro-hardware */}
            {blade.kind === 'jupyter' && (
              /* 6 language kernel LED pips */
              <group position={[0, bladeH / 2 + 0.065, 0]}>
                {[-0.65, -0.39, -0.13, 0.13, 0.39, 0.65].map((pz, pIdx) => (
                  <mesh key={pIdx} position={[0, 0, pz]} raycast={() => null}>
                    <boxGeometry args={[0.32, 0.035, 0.14]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(tokens, bCat.primary, {
                        active: isHighlighted || pIdx % 2 === 0,
                      })}
                    />
                  </mesh>
                ))}
              </group>
            )}

            {blade.kind === 'command' && (
              /* 16 MiB log cursor bar */
              <mesh position={[0, bladeH / 2 + 0.075, 0.1]} raycast={() => null}>
                <boxGeometry args={[0.24, 0.05, 1.56]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, bCat.primary, { active: isHighlighted })}
                />
              </mesh>
            )}

            {blade.kind === 'bash' && (
              /* Stateful export -p retention badge block */
              <mesh position={[0, bladeH / 2 + 0.085, 0]} raycast={() => null}>
                <boxGeometry args={[0.42, 0.08, 1.08]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, bCat.primary, { active: isHighlighted })}
                />
              </mesh>
            )}

            {blade.kind === 'pty' && (
              /* 1 MiB circular replay ring torus */
              <mesh
                ref={ptyRingRef}
                position={[0, bladeH / 2 + 0.16, 0.18]}
                rotation={[Math.PI / 2, 0, 0]}
                raycast={() => null}
              >
                <torusGeometry args={[0.24, 0.048, 10, 24]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, bCat.primary, { active: true })}
                />
              </mesh>
            )}

            {blade.kind === 'bwrap' && (
              /* Bubblewrap frosted isolation sleeve + session-gate padlock */
              <group>
                <mesh position={[0, 0.04, 0]} raycast={() => null}>
                  <boxGeometry args={[0.84, bladeH + 0.12, 2.26]} />
                  <meshPhysicalMaterial
                    {...frostedGlassProps(tokens, {
                      highlighted: isHighlighted,
                      accentColor: bCat.primary,
                      opacity: isDark ? 0.18 : 0.28,
                    })}
                  />
                </mesh>
                <PadlockRelief
                  tokens={tokens}
                  color={bCat.primary}
                  scale={0.56}
                  active={isHighlighted}
                  position={[0, bladeH / 2 + 0.18, 0.42]}
                />
              </group>
            )}
          </group>
        );
      })}

      {/* Right canyon-facing outbound manifold port (aligns with osb-execd-to-egress-dns) */}
      <mesh position={[w / 2 - 0.04, 0.0, 0.15]} rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
        <cylinderGeometry args={[0.12, 0.14, 0.14, 12]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, tokens.categories.network.primary, { active: isHighlighted })}
        />
      </mesh>

      <SelectionBeacon size={size} color={cat.primary} active={isSelected} />

      {showLabels && (
        <SpatialTag
          position={[0.0, h / 2 + 0.16, 1.55]}
          anchorPosition={[0.0, h / 2 - 0.08, 0.35]}
          accentColor={cat.primary}
          highlighted={isHighlighted}
          entityId="guest-execd"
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
            <div className="spatial-label-title" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: cat.primary,
                  display: 'inline-block',
                }}
              />
              <span>多运行时执行引擎组</span>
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
                5 BLADES
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              Jupyter WS v5.3 · Command · Bash · PTY 1MiB · bwrap
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 3. LEFT TOWER · DECK 02: ExecdVfsWatchDeck (`guest-execd`)
 *    vfs.FS + MergedView overlay deck, --filesystem-worker :uid/:gid
 *    drop-privilege pod, and inotify_init1 WatchFiles (16 streams / 16384 dirs)
 * ========================================================================== */

export interface ExecdVfsWatchDeckProps {
  position: Vec3;
  size?: Vec3;
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

export const ExecdVfsWatchDeck: React.FC<ExecdVfsWatchDeckProps> = ({
  position,
  size = [5.5, 1.06, 3.7],
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const { cat, isSelected, isHovered, isHighlighted, interaction } = useEntityModelState(
    'guest-execd',
    'storage',
    scenarioActive,
  );
  const isDark = tokens.mode === 'dark';
  const [w, h, d] = size;
  const pcbTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'pcb-traces'), [tokens.mode]);

  const groupRef = useRef<THREE.Group>(null);
  const workerCollarRef = useRef<THREE.Mesh>(null);
  const watchWave1Ref = useRef<THREE.Mesh>(null);
  const watchWave2Ref = useRef<THREE.Mesh>(null);
  const forkBeadRef = useRef<THREE.Mesh>(null);

  const posYRef = useRef(position[1]);
  posYRef.current = position[1];
  const hoverSelRef = useRef(isHovered || isSelected);
  hoverSelRef.current = isHovered || isSelected;
  const activeRef = useRef(scenarioActive);
  activeRef.current = scenarioActive;

  const plinthH = 0.14;
  const topY = -h / 2 + plinthH;
  const networkCol = tokens.categories.network.primary;
  const securityCol = tokens.categories.security.primary;

  useFrame(({ clock }) => {
    if (useAppStore.getState().level !== 'L3-OSB') return;
    const t = clock.getElapsedTime();
    const hot = activeRef.current;

    if (groupRef.current) {
      const targetY = posYRef.current + (hoverSelRef.current ? 0.06 : 0);
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * 0.16;
    }

    if (workerCollarRef.current) {
      workerCollarRef.current.rotation.y = t * (hot ? 1.9 : 0.65);
    }

    const animateWave = (mesh: THREE.Mesh | null, offset: number) => {
      if (!mesh) return;
      const phase = (t * (hot ? 0.95 : 0.42) + offset) % 1;
      const sc = 0.45 + phase * 1.15;
      mesh.scale.set(sc, sc, 1);
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat) mat.opacity = (1 - phase) * (hot ? 0.9 : 0.55);
    };
    animateWave(watchWave1Ref.current, 0);
    animateWave(watchWave2Ref.current, 0.5);

    if (forkBeadRef.current) {
      const p = (t * (hot ? 1.1 : 0.4)) % 1;
      forkBeadRef.current.position.x = -0.92 + p * 0.88;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Shared PCB motherboard plinth */}
      <RoundedBox
        args={[w, plinthH, d]}
        radius={0.04}
        smoothness={3}
        position={[0, -h / 2 + plinthH / 2, 0]}
        castShadow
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
        <Edges
          scale={1.002}
          threshold={18}
          color={isHighlighted ? cat.primary : tokens.materials.chamferEdge}
        />
      </RoundedBox>

      {/* ---- Module 1 (Left): vfs.FS + MergedView 3-tier overlay deck ---- */}
      <group position={[-1.72, topY + 0.06, 0]}>
        {/* Layer 1: RO Base */}
        <RoundedBox
          args={[1.56, 0.14, 2.38]}
          radius={0.03}
          smoothness={2}
          position={[0, 0.08, 0]}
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
        </RoundedBox>

        {/* Layer 2: MergedView translucent glass synthesis sheet */}
        <RoundedBox
          args={[1.48, 0.12, 2.26]}
          radius={0.025}
          smoothness={2}
          position={[0, 0.34, 0]}
          {...interaction}
        >
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              highlighted: isHighlighted,
              accentColor: cat.primary,
              opacity: isDark ? 0.38 : 0.54,
            })}
          />
          <Edges scale={1.002} threshold={18} color={cat.primary} />
        </RoundedBox>

        {/* Layer 3: RW Upper vfs.FS deck */}
        <RoundedBox
          args={[1.56, 0.14, 2.38]}
          radius={0.03}
          smoothness={2}
          position={[0, 0.62, 0]}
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
          {isHighlighted && <Edges scale={1.003} threshold={20} color={cat.primary} />}
        </RoundedBox>

        {/* 4 gold vertical CoW alignment vias */}
        {[
          [-0.64, -1.04],
          [0.64, -1.04],
          [-0.64, 1.04],
          [0.64, 1.04],
        ].map(([vx, vz], idx) => (
          <mesh key={idx} position={[vx, 0.36, vz]} raycast={() => null}>
            <cylinderGeometry args={[0.038, 0.038, 0.68, 10]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold' })} />
          </mesh>
        ))}
      </group>

      {/* Fork bus bridge from vfs.FS -> --filesystem-worker */}
      <mesh position={[-0.48, topY + 0.14, 0]} raycast={() => null}>
        <boxGeometry args={[0.92, 0.06, 0.24]} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
      </mesh>
      <mesh ref={forkBeadRef} position={[-0.92, topY + 0.19, 0]} raycast={() => null}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: true })} />
      </mesh>

      {/* ---- Module 2 (Center): Forked --filesystem-worker :uid/:gid drop-privilege pod ---- */}
      <group position={[0.05, topY + 0.42, 0]}>
        <RoundedBox
          args={[1.38, 0.72, 2.24]}
          radius={0.045}
          smoothness={3}
          castShadow
          receiveShadow
          {...interaction}
        >
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              highlighted: isHighlighted,
              accentColor: securityCol,
              opacity: isDark ? 0.26 : 0.4,
            })}
          />
          <Edges scale={1.002} threshold={18} color={isHighlighted ? securityCol : tokens.materials.chamferEdge} />
        </RoundedBox>

        {/* Inner drop-privilege core */}
        <mesh position={[0, -0.02, 0]} castShadow {...interaction}>
          <cylinderGeometry args={[0.42, 0.48, 0.56, 16]} />
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: securityCol,
            })}
          />
        </mesh>

        {/* Rotating :uid/:gid privilege-drop ring */}
        <mesh ref={workerCollarRef} position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <torusGeometry args={[0.52, 0.042, 10, 24]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, securityCol, { active: isHighlighted })} />
        </mesh>

        {/* Front identity badge bar */}
        <mesh position={[0, -0.24, 1.135]} raycast={() => null}>
          <boxGeometry args={[0.96, 0.08, 0.026]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, securityCol, { active: isHighlighted })} />
        </mesh>
      </group>

      {/* ---- Module 3 (Right): inotify_init1 WatchFiles (16 streams / 16384 dirs) pulse sensor ---- */}
      <group position={[1.76, topY + 0.32, 0]}>
        <mesh position={[0, -0.2, 0]} castShadow receiveShadow {...interaction}>
          <cylinderGeometry args={[0.74, 0.82, 0.22, 20]} />
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: networkCol,
            })}
          />
        </mesh>
        {/* Optical sensor dome */}
        <mesh position={[0, 0.02, 0]} {...interaction}>
          <sphereGeometry args={[0.38, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, networkCol, { active: true })}
          />
        </mesh>
        {/* Expanding inotify_init1 pulse rings */}
        <mesh ref={watchWave1Ref} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <ringGeometry args={[0.52, 0.59, 28]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, networkCol, {
              active: true,
              transparent: true,
              opacity: 0.7,
            })}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh ref={watchWave2Ref} position={[0, 0.055, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <ringGeometry args={[0.52, 0.59, 28]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, networkCol, {
              active: true,
              transparent: true,
              opacity: 0.7,
            })}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      <SelectionBeacon size={size} color={cat.primary} active={isSelected} />

      {showLabels && (
        <SpatialTag
          position={[0.0, h / 2 + 0.16, 1.55]}
          anchorPosition={[0.0, h / 2 - 0.1, 0.2]}
          accentColor={cat.primary}
          highlighted={isHighlighted}
          entityId="guest-execd"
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
            <div className="spatial-label-title" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: cat.primary,
                  display: 'inline-block',
                }}
              />
              <span>VFS · MergedView · Watch 引擎</span>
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
                FS
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              vfs.FS · --filesystem-worker :uid/:gid · inotify (16流/16384目录)
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 4. LEFT TOWER · DECK 01: ExecdIsolationFloor (`osb-execd-isolation`)
 *    4 industrial modules + always-on 1s Sampler & 5s OOM Watch strip:
 *    1. execd --init (waitid WNOWAIT PID 1 / subreaper)
 *    2. opensandbox-launcher (Opt-in · OSBX v2 memfd 10-step Landlock + 29-syscall Seccomp)
 *    3. Cgroup v2 QoS (Opt-in · system 1000 / workload 100 + CLONE_INTO_CGROUP)
 *    4. execd-ebpf (Opt-in · CO-RE 1 MiB ringbuf)
 * ========================================================================== */

export interface ExecdIsolationFloorProps {
  position: Vec3;
  size?: Vec3;
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

export const ExecdIsolationFloor: React.FC<ExecdIsolationFloorProps> = ({
  position,
  size = [5.5, 1.2, 3.9],
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const { cat, isSelected, isHovered, isHighlighted, interaction } = useEntityModelState(
    'osb-execd-isolation',
    'security',
    scenarioActive,
  );
  const isDark = tokens.mode === 'dark';
  const [w, h, d] = size;

  const groupRef = useRef<THREE.Group>(null);
  const initDomeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ebpfRingRef = useRef<THREE.Group>(null);
  const samplerBlipRef = useRef<THREE.Mesh>(null);

  const posYRef = useRef(position[1]);
  posYRef.current = position[1];
  const hoverSelRef = useRef(isHovered || isSelected);
  hoverSelRef.current = isHovered || isSelected;
  const activeRef = useRef(scenarioActive);
  activeRef.current = scenarioActive;
  const darkRef = useRef(isDark);
  darkRef.current = isDark;

  const plinthH = 0.16;
  const floorTopY = -h / 2 + plinthH;
  const healthyCol = tokens.status.healthy;
  const controlCol = tokens.categories.control.primary;
  const memoryCol = tokens.categories.memory.primary;
  const storageCol = tokens.categories.storage.primary;
  const goldCol = tokens.materials.goldContact;

  useFrame(({ clock }) => {
    if (useAppStore.getState().level !== 'L3-OSB') return;
    const t = clock.getElapsedTime();
    const dark = darkRef.current;
    const hot = activeRef.current;

    if (groupRef.current) {
      const targetY = posYRef.current + (hoverSelRef.current ? 0.06 : 0);
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * 0.16;
    }

    if (initDomeMatRef.current) {
      const beat = Math.pow(0.5 + 0.5 * Math.sin(t * 3.8), 2);
      initDomeMatRef.current.emissiveIntensity =
        (dark ? 0.85 : 0.34) + beat * (hot ? (dark ? 1.65 : 0.65) : dark ? 0.9 : 0.35);
    }

    if (ebpfRingRef.current) {
      ebpfRingRef.current.rotation.y = t * (hot ? 2.1 : 0.72);
    }

    if (samplerBlipRef.current) {
      const p = (t * 0.55) % 1;
      samplerBlipRef.current.position.x = -2.25 + p * 4.5;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Armored security bedrock plinth */}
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

      {/* ---- Bay 1 (Far Left): execd --init (waitid WNOWAIT PID 1 / subreaper) ---- */}
      <group position={[-1.92, floorTopY + 0.42, -0.22]}>
        <RoundedBox args={[1.12, 0.76, 2.36]} radius={0.04} smoothness={3} castShadow receiveShadow {...interaction}>
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: healthyCol,
            })}
          />
          {isHighlighted && <Edges scale={1.003} threshold={20} color={healthyCol} />}
        </RoundedBox>
        <mesh position={[0, 0.42, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.3, 0.34, 0.08, 18]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        <mesh position={[0, 0.46, 0]} {...interaction}>
          <sphereGeometry args={[0.22, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial
            ref={initDomeMatRef}
            {...accentEmissiveProps(tokens, healthyCol, { active: true })}
          />
        </mesh>
        <mesh position={[0, 0.0, 1.195]} raycast={() => null}>
          <boxGeometry args={[0.78, 0.08, 0.025]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, healthyCol, { active: isHighlighted })} />
        </mesh>
      </group>

      {/* ---- Bay 2 (Mid Left): opensandbox-launcher (Opt-in · OSBX v2 memfd 10-step) ---- */}
      <group position={[-0.64, floorTopY + 0.45, -0.22]}>
        <RoundedBox args={[1.14, 0.82, 2.36]} radius={0.04} smoothness={3} castShadow receiveShadow {...interaction}>
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: cat.primary,
            })}
          />
          {isHighlighted && <Edges scale={1.003} threshold={20} color={cat.primary} />}
        </RoundedBox>
        {/* 10-step pre-exec Landlock + 29-syscall Seccomp BPF fin array */}
        {Array.from({ length: 10 }).map((_, idx) => (
          <mesh key={idx} position={[0, 0.45, -0.9 + idx * 0.2]} raycast={() => null}>
            <boxGeometry args={[0.88, 0.08, 0.09]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, idx >= 8 ? cat.primary : goldCol, {
                active: isHighlighted || idx >= 8,
              })}
            />
          </mesh>
        ))}
        <PadlockRelief
          tokens={tokens}
          color={cat.primary}
          scale={0.55}
          active={isHighlighted}
          position={[0, 0.08, 1.24]}
        />
      </group>

      {/* ---- Bay 3 (Mid Right): Cgroup v2 QoS (Opt-in · system 1000 / workload 100) ---- */}
      <group position={[0.64, floorTopY + 0.42, -0.22]}>
        <RoundedBox args={[1.14, 0.24, 2.36]} radius={0.035} smoothness={2} position={[0, -0.26, 0]} castShadow receiveShadow {...interaction}>
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: memoryCol,
            })}
          />
        </RoundedBox>
        {/* Tall opensandbox-system (weight 1000) glass gauge column */}
        <group position={[-0.26, 0.24, 0]}>
          <mesh {...interaction}>
            <boxGeometry args={[0.38, 0.78, 1.65]} />
            <meshPhysicalMaterial
              {...frostedGlassProps(tokens, {
                highlighted: isHighlighted,
                accentColor: controlCol,
                opacity: isDark ? 0.32 : 0.46,
              })}
            />
          </mesh>
          <mesh position={[0, -0.02, 0]} raycast={() => null}>
            <boxGeometry args={[0.26, 0.68, 1.48]} />
            <meshStandardMaterial {...accentEmissiveProps(tokens, controlCol, { active: isHighlighted })} />
          </mesh>
        </group>
        {/* Compact opensandbox-workload (weight 100) gauge column */}
        <group position={[0.26, 0.02, 0]}>
          <mesh {...interaction}>
            <boxGeometry args={[0.38, 0.34, 1.65]} />
            <meshPhysicalMaterial
              {...frostedGlassProps(tokens, {
                highlighted: isHighlighted,
                accentColor: memoryCol,
                opacity: isDark ? 0.32 : 0.46,
              })}
            />
          </mesh>
          <mesh position={[0, -0.04, 0]} raycast={() => null}>
            <boxGeometry args={[0.26, 0.22, 1.48]} />
            <meshStandardMaterial {...accentEmissiveProps(tokens, memoryCol, { active: isHighlighted })} />
          </mesh>
        </group>
      </group>

      {/* ---- Bay 4 (Far Right): execd-ebpf (Opt-in · CO-RE 1 MiB ringbuf) ---- */}
      <group position={[1.92, floorTopY + 0.42, -0.22]}>
        <RoundedBox args={[1.14, 0.3, 2.36]} radius={0.035} smoothness={2} position={[0, -0.23, 0]} castShadow receiveShadow {...interaction}>
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: storageCol,
            })}
          />
          {isHighlighted && <Edges scale={1.003} threshold={20} color={storageCol} />}
        </RoundedBox>
        {/* Rotating CO-RE 1 MiB ringbuf torus + 3 kernel probe pins (on_exec / on_connect / on_commit_creds) */}
        <group ref={ebpfRingRef} position={[0, 0.22, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} {...interaction}>
            <torusGeometry args={[0.38, 0.075, 12, 28]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, storageCol, { active: isHighlighted || scenarioActive })}
            />
          </mesh>
          {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, idx) => (
            <mesh
              key={idx}
              position={[Math.cos(ang) * 0.38, 0.14, Math.sin(ang) * 0.38]}
              raycast={() => null}
            >
              <cylinderGeometry args={[0.045, 0.045, 0.22, 8]} />
              <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: true })} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Always-on Front Telemetry Rail: 1s Sampler & 5s OOM Watch */}
      <group position={[0, floorTopY + 0.14, 1.48]}>
        <RoundedBox args={[4.86, 0.22, 0.44]} radius={0.03} smoothness={2} {...interaction}>
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </RoundedBox>
        <mesh position={[0, 0.02, 0.23]} raycast={() => null}>
          <boxGeometry args={[4.52, 0.045, 0.02]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, healthyCol, { active: true })} />
        </mesh>
        <mesh ref={samplerBlipRef} position={[-2.25, 0.135, 0]} raycast={() => null}>
          <sphereGeometry args={[0.06, 10, 10]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, healthyCol, { active: true, intensity: isDark ? 2.1 : 0.85 })}
          />
        </mesh>
      </group>

      <SelectionBeacon size={size} color={cat.primary} active={isSelected} />

      {showLabels && (
        <SpatialTag
          position={[0.0, h / 2 + 0.22, 1.65]}
          anchorPosition={[0.0, h / 2 - 0.18, 0.2]}
          accentColor={cat.primary}
          highlighted={isHighlighted}
          entityId="osb-execd-isolation"
          scope="deck1"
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
            <div className="spatial-label-title" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: cat.primary,
                  display: 'inline-block',
                }}
              />
              <span>Init · Launcher · QoS · eBPF</span>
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
                Opt-in 默认关闭
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              --init PID1 · OSBX memfd/Landlock/Seccomp · 1000:100 · CO-RE + 1s/5s
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 5. RIGHT TOWER · DECK 04: EgressControlTelemetryDeck (`osb-sidecar-egress`)
 *    :18080 API + 2PC Revision Coordinator (Prepare->Commit/Abort, 409) +
 *    10-reason nft drop counter matrix (15s poll) + NFLOG 3085 + Webhook/OTel
 * ========================================================================== */

export interface EgressControlTelemetryDeckProps {
  position: Vec3;
  size?: Vec3;
  egressVerdict: EgressVerdict;
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

export const EgressControlTelemetryDeck: React.FC<EgressControlTelemetryDeckProps> = ({
  position,
  size = [5.4, 1.14, 3.6],
  egressVerdict,
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const { cat, isSelected, isHovered, isHighlighted, interaction } = useEntityModelState(
    'osb-sidecar-egress',
    'control',
    scenarioActive,
  );
  const isDark = tokens.mode === 'dark';
  const [w, h, d] = size;

  const groupRef = useRef<THREE.Group>(null);
  const dropBarRefs = useRef<Array<THREE.Mesh | null>>([]);
  const revRingRef = useRef<THREE.Mesh>(null);
  const otelBeaconMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const posYRef = useRef(position[1]);
  posYRef.current = position[1];
  const hoverSelRef = useRef(isHovered || isSelected);
  hoverSelRef.current = isHovered || isSelected;
  const verdictRef = useRef(egressVerdict);
  verdictRef.current = egressVerdict;
  const activeRef = useRef(scenarioActive);
  activeRef.current = scenarioActive;
  const darkRef = useRef(isDark);
  darkRef.current = isDark;

  const plinthH = 0.14;
  const topY = -h / 2 + plinthH;
  const secCol = tokens.categories.security.primary;
  const critCol = tokens.status.critical;
  const goldCol = tokens.materials.goldContact;
  const dropColor = egressVerdict === 'deny' ? critCol : secCol;

  useFrame(({ clock }) => {
    if (useAppStore.getState().level !== 'L3-OSB') return;
    const t = clock.getElapsedTime();
    const dark = darkRef.current;
    const isDeny = verdictRef.current === 'deny';

    if (groupRef.current) {
      const targetY = posYRef.current + (hoverSelRef.current ? 0.06 : 0);
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * 0.16;
    }

    if (revRingRef.current) {
      revRingRef.current.rotation.z = t * (activeRef.current ? 1.5 : 0.45);
    }

    for (let i = 0; i < DROP_MATRIX_CELLS.length; i++) {
      const bar = dropBarRefs.current[i];
      if (!bar) continue;
      const spec = DROP_MATRIX_CELLS[i];
      const wave = 0.5 + 0.5 * Math.sin(t * (isDeny ? 6.4 : 2.1) + i * 0.85);
      const scaleY = isDeny ? 1.15 + wave * 0.85 : 0.72 + wave * 0.42;
      bar.scale.y = scaleY;
      bar.position.y = (spec.baseHeight * scaleY) / 2;
    }

    if (otelBeaconMatRef.current) {
      const pulse = 0.5 + 0.5 * Math.sin(t * (isDeny ? 7.0 : 3.2));
      otelBeaconMatRef.current.emissiveIntensity =
        (isDeny || activeRef.current ? (dark ? 1.45 : 0.62) : dark ? 0.68 : 0.26) +
        pulse * (dark ? 0.6 : 0.22);
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Shared control tray plinth */}
      <RoundedBox
        args={[w, plinthH, d]}
        radius={0.04}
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

      {/* ---- Module A (Left): :18080 Policy API + 2PC Revision Coordinator ---- */}
      <group position={[-1.62, topY + 0.44, 0]}>
        <RoundedBox args={[1.66, 0.82, 2.52]} radius={0.04} smoothness={3} castShadow receiveShadow {...interaction}>
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: cat.primary,
            })}
          />
          {isHighlighted && <Edges scale={1.003} threshold={20} color={cat.primary} />}
        </RoundedBox>
        {/* Twin Prepare / Commit-Abort commutator bars */}
        {[-0.36, 0.36].map((cx, idx) => (
          <mesh key={idx} position={[cx, 0.46, -0.3]} raycast={() => null}>
            <boxGeometry args={[0.52, 0.1, 1.56]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, idx === 0 ? cat.primary : tokens.status.healthy, {
                active: isHighlighted,
              })}
            />
          </mesh>
        ))}
        {/* Optimistic lock 409 rotating ring on front bezel */}
        <mesh ref={revRingRef} position={[0, 0.04, 1.28]} raycast={() => null}>
          <torusGeometry args={[0.24, 0.045, 10, 20]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, goldCol, { active: isHighlighted })} />
        </mesh>
      </group>

      {/* ---- Module B (Center): 10-Reason nft Drop Counter Matrix (15s poll) ---- */}
      <group position={[0.22, topY + 0.24, 0]}>
        <RoundedBox args={[1.64, 0.42, 2.52]} radius={0.035} smoothness={2} castShadow receiveShadow {...interaction}>
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'dark',
              highlighted: isHighlighted,
              accentColor: dropColor,
            })}
          />
        </RoundedBox>
        {/* 2x5 raised animated counter bars */}
        <group position={[0, 0.22, 0]}>
          {DROP_MATRIX_CELLS.map((cell, idx) => (
            <mesh
              key={idx}
              ref={(el) => {
                dropBarRefs.current[idx] = el;
              }}
              position={[-0.56 + cell.col * 0.28, cell.baseHeight / 2, cell.row === 0 ? -0.45 : 0.45]}
              raycast={() => null}
            >
              <boxGeometry args={[0.16, cell.baseHeight, 0.48]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, dropColor, {
                  active: isHighlighted || egressVerdict === 'deny',
                })}
              />
            </mesh>
          ))}
        </group>
      </group>

      {/* ---- Module C (Right): NFLOG 3085 + Webhook (SO_MARK 0x20) / OTel Meter ---- */}
      <group position={[1.88, topY + 0.44, 0]}>
        <RoundedBox args={[1.22, 0.8, 2.52]} radius={0.04} smoothness={3} castShadow receiveShadow {...interaction}>
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: cat.primary,
            })}
          />
        </RoundedBox>
        {/* Transceiver telemetry mast */}
        <mesh position={[0, 0.56, -0.25]} raycast={() => null}>
          <cylinderGeometry args={[0.06, 0.1, 0.36, 12]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        <mesh position={[0, 0.74, -0.25]} raycast={() => null}>
          <torusGeometry args={[0.24, 0.045, 10, 20]} />
          <meshStandardMaterial
            ref={otelBeaconMatRef}
            {...accentEmissiveProps(tokens, egressVerdict === 'deny' ? critCol : cat.primary, {
              active: true,
            })}
          />
        </mesh>
        {/* Front-right NFLOG 3085 ingress port (aligns with osb-egress-scan-to-ctrl) */}
        <mesh position={[0.07, -0.02, 1.3]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.12, 0.14, 0.12, 12]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted })} />
        </mesh>
      </group>

      <SelectionBeacon size={size} color={cat.primary} active={isSelected} />

      {showLabels && (
        <SpatialTag
          position={[0.0, h / 2 + 0.16, 1.35]}
          anchorPosition={[0.0, h / 2 - 0.1, 0.25]}
          accentColor={egressVerdict === 'deny' ? critCol : cat.primary}
          highlighted={isHighlighted}
          entityId="osb-sidecar-egress"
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
            <div className="spatial-label-title" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: egressVerdict === 'deny' ? critCol : cat.primary,
                  display: 'inline-block',
                }}
              />
              <span>策略控制面 :18080 &amp; 丢包遥测</span>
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
                2PC · 409
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              Prepare→Commit · 10类 nft 丢包(15s) · NFLOG 3085 · Webhook/OTel
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 6. RIGHT TOWER · DECK 03: EgressMitmVaultDeck (`osb-sidecar-egress`)
 *    Unprivileged mitmdump :18081 optical prism (selective SNI vs opaque passthrough)
 *    + armored Credential Vault safe door + private SO_PEERCRED active.sock +
 *    response header redactor + Exported CA beacon (-> Left Tower cabundle)
 * ========================================================================== */

export interface EgressMitmVaultDeckProps {
  position: Vec3;
  size?: Vec3;
  egressVerdict: EgressVerdict;
  scenarioActive: boolean;
  caBridgeActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

export const EgressMitmVaultDeck: React.FC<EgressMitmVaultDeckProps> = ({
  position,
  size = [5.5, 1.08, 3.7],
  egressVerdict,
  scenarioActive,
  caBridgeActive,
  tokens,
  showLabels,
}) => {
  const { cat, isSelected, isHovered, isHighlighted, interaction } = useEntityModelState(
    'osb-sidecar-egress',
    'security',
    scenarioActive,
  );
  const isDark = tokens.mode === 'dark';
  const [w, h, d] = size;

  const groupRef = useRef<THREE.Group>(null);
  const vaultWheelRef = useRef<THREE.Group>(null);
  const vaultSealMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const prismCoreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const sockBeadRef = useRef<THREE.Mesh>(null);
  const caEmitterRef = useRef<THREE.Mesh>(null);

  const posYRef = useRef(position[1]);
  posYRef.current = position[1];
  const hoverSelRef = useRef(isHovered || isSelected);
  hoverSelRef.current = isHovered || isSelected;
  const animStateRef = useRef({
    verdict: egressVerdict,
    wheelSpeed: 0,
    caHot: caBridgeActive || scenarioActive,
  });
  animStateRef.current.verdict = egressVerdict;
  animStateRef.current.caHot = caBridgeActive || scenarioActive;
  const darkRef = useRef(isDark);
  darkRef.current = isDark;

  const scratch = useMemo(
    () => ({
      targetCol: new THREE.Color(),
      auxCol: new THREE.Color(),
      currCol: new THREE.Color(),
      init: false,
    }),
    [],
  );

  const plinthH = 0.14;
  const topY = -h / 2 + plinthH;
  const controlCol = tokens.categories.control.primary;
  const networkCol = tokens.categories.network.primary;
  const healthyCol = tokens.status.healthy;
  const goldCol = tokens.materials.goldContact;
  const isVaultInject = egressVerdict === 'vault-inject';
  const activeAccent = isVaultInject ? goldCol : cat.primary;

  useFrame(({ clock }, delta) => {
    if (useAppStore.getState().level !== 'L3-OSB') return;
    const dt = Math.min(delta, 0.1);
    const t = clock.getElapsedTime();
    const dark = darkRef.current;
    const tk = THEME_TOKENS[dark ? 'dark' : 'light'];
    const st = animStateRef.current;
    const injecting = st.verdict === 'vault-inject';

    if (groupRef.current) {
      const targetY = posYRef.current + (hoverSelRef.current ? 0.06 : 0);
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * 0.16;
    }

    // Smooth gold/emerald shimmer when vault-inject is active
    if (injecting) {
      const shimmer = 0.5 + 0.5 * Math.sin(t * 5.2);
      scratch.targetCol.set(tk.materials.goldContact);
      scratch.auxCol.set(tk.status.healthy);
      scratch.targetCol.lerp(scratch.auxCol, shimmer * 0.65);
    } else {
      scratch.targetCol.set(tk.materials.goldContact);
    }
    if (!scratch.init) {
      scratch.currCol.copy(scratch.targetCol);
      scratch.init = true;
    } else {
      scratch.currCol.lerp(scratch.targetCol, Math.min(1, dt * 8));
    }

    if (vaultSealMatRef.current) {
      vaultSealMatRef.current.color.copy(scratch.currCol);
      vaultSealMatRef.current.emissive.copy(scratch.currCol);
      vaultSealMatRef.current.emissiveIntensity = injecting
        ? (dark ? 2.1 : 0.92) + Math.sin(t * 6.0) * (dark ? 0.55 : 0.22)
        : dark
          ? 0.68
          : 0.26;
    }
    if (prismCoreMatRef.current) {
      prismCoreMatRef.current.color.copy(scratch.currCol);
      prismCoreMatRef.current.emissive.copy(scratch.currCol);
      prismCoreMatRef.current.emissiveIntensity = injecting
        ? (dark ? 1.95 : 0.85) + Math.sin(t * 5.2) * (dark ? 0.45 : 0.2)
        : dark
          ? 0.72
          : 0.28;
    }

    // Spin vault combination wheel smoothly during vault-inject
    const targetSpeed = injecting ? 2.9 : 0.22;
    st.wheelSpeed += (targetSpeed - st.wheelSpeed) * Math.min(1, dt * 4.5);
    if (vaultWheelRef.current) {
      vaultWheelRef.current.rotation.z -= dt * st.wheelSpeed;
    }

    // Private SO_PEERCRED Unix socket (active.sock) pulse traveling Vault -> MITM prism
    if (sockBeadRef.current) {
      const phase = (t * (injecting ? 1.55 : 0.48)) % 1;
      sockBeadRef.current.position.x = 0.88 - phase * 0.96;
    }

    if (caEmitterRef.current) {
      caEmitterRef.current.rotation.y = -t * (st.caHot ? 1.8 : 0.6);
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Shared dark anodized base plinth */}
      <RoundedBox
        args={[w, plinthH, d]}
        radius={0.04}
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
            accentColor: activeAccent,
          })}
        />
        <Edges
          scale={1.002}
          threshold={18}
          color={isHighlighted ? activeAccent : tokens.materials.chamferEdge}
        />
      </RoundedBox>

      {/* ---- Left Canyon Edge: Exported Root CA Beacon (SyncRootCAContext -> Left Tower cabundle) ---- */}
      <group position={[-2.18, topY + 0.4, -0.25]}>
        <mesh position={[0, -0.28, 0]} castShadow {...interaction}>
          <cylinderGeometry args={[0.42, 0.5, 0.2, 16]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        <mesh ref={caEmitterRef} position={[0, 0.14, 0]} {...interaction}>
          <octahedronGeometry args={[0.28, 0]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, controlCol, {
              active: caBridgeActive || isVaultInject || isHighlighted,
            })}
          />
        </mesh>
        <mesh position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <torusGeometry args={[0.42, 0.032, 10, 24]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, controlCol, { active: caBridgeActive || isHighlighted })}
          />
        </mesh>
      </group>

      {/* ---- Center-Left: Unprivileged mitmdump :18081 Optical Prism ---- */}
      <group position={[-0.64, topY + 0.42, 0.05]}>
        {/* CNC prism plinth */}
        <mesh position={[0, -0.32, 0]} castShadow receiveShadow {...interaction}>
          <cylinderGeometry args={[0.78, 0.86, 0.16, 6]} />
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: activeAccent,
            })}
          />
        </mesh>
        {/* Faceted hexagonal frosted glass optical splitter prism */}
        <mesh position={[0, 0.08, 0]} {...interaction}>
          <cylinderGeometry args={[0.62, 0.72, 0.64, 6]} />
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              highlighted: isHighlighted || isVaultInject,
              accentColor: activeAccent,
              opacity: isDark ? 0.36 : 0.5,
            })}
          />
          <Edges scale={1.003} threshold={18} color={activeAccent} />
        </mesh>
        {/* Inner glowing selective-SNI optical core */}
        <mesh position={[0, 0.08, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.24, 0.24, 0.52, 6]} />
          <meshStandardMaterial
            ref={prismCoreMatRef}
            {...accentEmissiveProps(tokens, goldCol, { active: isVaultInject || isHighlighted })}
          />
        </mesh>
        {/* Opaque passthrough bypass rail along rear */}
        <mesh position={[0, -0.1, -1.16]} raycast={() => null}>
          <boxGeometry args={[1.65, 0.08, 0.14]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, networkCol, { active: true })} />
        </mesh>
      </group>

      {/* ---- Private SO_PEERCRED Unix Socket Pipe (active.sock — zero secret exposure!) ---- */}
      <group position={[0.4, topY + 0.36, 0.12]} raycast={() => null}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.095, 0.095, 1.06, 12]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        <mesh position={[0, 0.12, 0]}>
          <boxGeometry args={[0.92, 0.025, 0.04]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, isVaultInject ? healthyCol : goldCol, { active: true })}
          />
        </mesh>
      </group>
      <mesh ref={sockBeadRef} position={[0.88, topY + 0.5, 0.12]} raycast={() => null}>
        <sphereGeometry args={[0.075, 12, 12]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, isVaultInject ? healthyCol : goldCol, {
            active: true,
            intensity: isDark ? 2.4 : 0.95,
          })}
        />
      </mesh>

      {/* ---- Center-Right: Armored Credential Vault Safe Door + Response Redactor ---- */}
      <group position={[1.62, topY + 0.44, 0.05]}>
        <RoundedBox args={[1.62, 0.84, 2.38]} radius={0.05} smoothness={3} castShadow receiveShadow {...interaction}>
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted || isVaultInject,
              accentColor: activeAccent,
            })}
          />
          {(isHighlighted || isVaultInject) && (
            <Edges scale={1.003} threshold={20} color={activeAccent} />
          )}
        </RoundedBox>

        {/* Armored circular vault door mounted on front +Z face */}
        <group position={[0, 0.02, 1.2]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} {...interaction}>
            <cylinderGeometry args={[0.38, 0.4, 0.08, 24]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          {/* Luminous vault seal ring */}
          <mesh position={[0, 0, 0.048]} raycast={() => null}>
            <torusGeometry args={[0.33, 0.032, 10, 28]} />
            <meshStandardMaterial
              ref={vaultSealMatRef}
              {...accentEmissiveProps(tokens, goldCol, { active: isVaultInject || isHighlighted })}
            />
          </mesh>
          {/* 8 perimeter bolts */}
          {VAULT_BOLT_ANGLES.map((ang, idx) => (
            <mesh
              key={idx}
              position={[Math.cos(ang) * 0.36, Math.sin(ang) * 0.36, 0.045]}
              rotation={[Math.PI / 2, 0, 0]}
              raycast={() => null}
            >
              <cylinderGeometry args={[0.022, 0.022, 0.04, 8]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold' })} />
            </mesh>
          ))}
          {/* Spinning 3-spoke mechanical combination wheel */}
          <group ref={vaultWheelRef} position={[0, 0, 0.08]}>
            <mesh raycast={() => null}>
              <torusGeometry args={[0.2, 0.028, 10, 24]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
            </mesh>
            {WHEEL_SPOKE_ANGLES.map((ang, idx) => (
              <mesh key={idx} rotation={[0, 0, ang]} raycast={() => null}>
                <boxGeometry args={[0.38, 0.034, 0.03]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
              </mesh>
            ))}
            <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
              <cylinderGeometry args={[0.065, 0.065, 0.05, 12]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, isVaultInject ? healthyCol : goldCol, {
                  active: true,
                })}
              />
            </mesh>
          </group>
        </group>

        {/* Top response-header redactor louver fins */}
        {[-0.55, -0.25, 0.05, 0.35, 0.65].map((rz, idx) => (
          <mesh key={idx} position={[0, 0.44, rz]} raycast={() => null}>
            <boxGeometry args={[1.22, 0.045, 0.14]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
        ))}
      </group>

      <SelectionBeacon size={size} color={activeAccent} active={isSelected} />

      {showLabels && (
        <SpatialTag
          position={[0.15, h / 2 + 0.16, 1.55]}
          anchorPosition={[0.2, h / 2 - 0.08, 0.3]}
          accentColor={activeAccent}
          highlighted={isHighlighted || isVaultInject}
          entityId="osb-sidecar-egress"
          scope="deck3"
          zIndex={isHighlighted || isVaultInject ? 21 : 12}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isHighlighted || isVaultInject ? activeAccent : tokens.scene.labelBorder}`,
              color: tokens.scene.labelText,
              transform: isHighlighted || isVaultInject ? 'scale(1.05)' : 'scale(1)',
            }}
          >
            <div className="spatial-label-title" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: activeAccent,
                  display: 'inline-block',
                }}
              />
              <span>TLS MITM :18081 &amp; 凭证金库</span>
              <span
                className="mono"
                style={{
                  fontSize: 9,
                  padding: '0.5px 4px',
                  borderRadius: 4,
                  background: isVaultInject ? tokens.categories.storage.badgeBg : cat.badgeBg,
                  color: isVaultInject ? tokens.categories.storage.badgeText : cat.badgeText,
                }}
              >
                {isVaultInject ? 'VAULT INJECT' : 'SO_PEERCRED'}
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              SNI 选择性解密 · active.sock 零泄露注入 · 响应脱敏 · CA 导出
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 7. RIGHT TOWER · DECK 02: EgressScanForwardDeck (`osb-sidecar-egress`)
 *    Twin Sidecar-only security defense modules:
 *    1. scandetection 10s 4-trigger ring -> containment.Fence (prio -150) + quarantine.Fence (-450)
 *    2. OSEP-0030 forward (:18082, SO_MARK 0x4, CONNECT + identity headers)
 *    Explicit SpatialTag badge: 仅容器 Sidecar 支持 · FSB 启动拒绝
 * ========================================================================== */

export interface EgressScanForwardDeckProps {
  position: Vec3;
  size?: Vec3;
  egressVerdict: EgressVerdict;
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

export const EgressScanForwardDeck: React.FC<EgressScanForwardDeckProps> = ({
  position,
  size = [5.5, 1.06, 3.7],
  egressVerdict,
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const { cat, isSelected, isHovered, isHighlighted, interaction } = useEntityModelState(
    'osb-sidecar-egress',
    'security',
    scenarioActive,
  );
  const isDark = tokens.mode === 'dark';
  const [w, h, d] = size;

  const groupRef = useRef<THREE.Group>(null);
  const triggerRingRef = useRef<THREE.Group>(null);
  const fenceBarMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const alertCurtainRef = useRef<THREE.Mesh>(null);
  const forwardPulseRef = useRef<THREE.Mesh>(null);

  const posYRef = useRef(position[1]);
  posYRef.current = position[1];
  const hoverSelRef = useRef(isHovered || isSelected);
  hoverSelRef.current = isHovered || isSelected;
  const verdictRef = useRef(egressVerdict);
  verdictRef.current = egressVerdict;
  const activeRef = useRef(scenarioActive);
  activeRef.current = scenarioActive;
  const darkRef = useRef(isDark);
  darkRef.current = isDark;

  const plinthH = 0.14;
  const topY = -h / 2 + plinthH;
  const critCol = tokens.status.critical;
  const controlCol = tokens.categories.control.primary;
  const isDeny = egressVerdict === 'deny';
  const fenceColor = isDeny ? critCol : cat.primary;

  useFrame(({ clock }, delta) => {
    if (useAppStore.getState().level !== 'L3-OSB') return;
    const dt = Math.min(delta, 0.1);
    const t = clock.getElapsedTime();
    const dark = darkRef.current;
    const deny = verdictRef.current === 'deny';

    if (groupRef.current) {
      const targetY = posYRef.current + (hoverSelRef.current ? 0.06 : 0);
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * 0.16;
    }

    if (triggerRingRef.current) {
      triggerRingRef.current.rotation.y += dt * (deny ? 3.2 : activeRef.current ? 1.4 : 0.55);
    }

    for (let i = 0; i < FENCE_BAR_XS.length; i++) {
      const mat = fenceBarMatRefs.current[i];
      if (!mat) continue;
      if (deny) {
        mat.emissiveIntensity =
          (dark ? 2.45 : 1.08) + Math.sin(t * 10.5 + i * 0.7) * (dark ? 0.85 : 0.34);
      } else {
        mat.emissiveIntensity = activeRef.current ? (dark ? 1.05 : 0.44) : dark ? 0.52 : 0.2;
      }
    }

    if (alertCurtainRef.current) {
      const targetScaleY = deny ? 1.0 : 0.14;
      alertCurtainRef.current.scale.y +=
        (targetScaleY - alertCurtainRef.current.scale.y) * Math.min(1, dt * 7);
      const mat = alertCurtainRef.current.material as THREE.MeshStandardMaterial;
      if (mat) {
        mat.opacity = deny ? (dark ? 0.34 : 0.28) + Math.sin(t * 8.0) * 0.08 : 0.06;
      }
    }

    if (forwardPulseRef.current) {
      const p = (t * (activeRef.current ? 1.15 : 0.42)) % 1;
      forwardPulseRef.current.position.z = 0.88 - p * 1.76;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Shared security plinth */}
      <RoundedBox
        args={[w, plinthH, d]}
        radius={0.04}
        smoothness={3}
        position={[0, -h / 2 + plinthH / 2, 0]}
        castShadow
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'dark',
            highlighted: isHighlighted || isDeny,
            accentColor: fenceColor,
          })}
        />
        <Edges
          scale={1.002}
          threshold={18}
          color={isHighlighted || isDeny ? fenceColor : tokens.materials.chamferEdge}
        />
      </RoundedBox>

      {/* ---- Module 1 (Left-Center): scandetection 10s 4-trigger ring + containment/quarantine Fence ---- */}
      <group position={[-0.96, topY + 0.38, -0.05]}>
        {/* Dark anodized detection base */}
        <RoundedBox
          args={[2.94, 0.24, 2.52]}
          radius={0.035}
          smoothness={2}
          position={[0, -0.24, 0]}
          castShadow
          receiveShadow
          {...interaction}
        >
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted || isDeny,
              accentColor: fenceColor,
            })}
          />
        </RoundedBox>

        {/* 10s 4-trigger ring (canary_cidr / canary_port / port_fanout / ip_fanout) */}
        <group ref={triggerRingRef} position={[-0.36, 0.08, -0.22]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} {...interaction}>
            <torusGeometry args={[0.72, 0.065, 12, 32]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((ang, idx) => (
            <mesh
              key={idx}
              position={[Math.cos(ang) * 0.72, 0.06, Math.sin(ang) * 0.72]}
              raycast={() => null}
            >
              <boxGeometry args={[0.2, 0.14, 0.2]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, fenceColor, { active: isDeny || isHighlighted })}
              />
            </mesh>
          ))}
        </group>

        {/* containment.Fence (prio -150) front glowing shield bars */}
        <group position={[0.38, 0.14, 0.92]}>
          {FENCE_BAR_XS.map((fx, idx) => (
            <mesh key={idx} position={[fx, 0, 0]} {...interaction}>
              <cylinderGeometry args={[0.045, 0.045, 0.64, 10]} />
              <meshStandardMaterial
                ref={(el) => {
                  fenceBarMatRefs.current[idx] = el;
                }}
                {...accentEmissiveProps(tokens, fenceColor, { active: isDeny || isHighlighted })}
              />
            </mesh>
          ))}
          {/* Translucent red containment alert curtain that rises sharply on deny */}
          <mesh ref={alertCurtainRef} position={[-0.38, 0, 0]} raycast={() => null}>
            <boxGeometry args={[1.76, 0.58, 0.025]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, critCol, {
                active: true,
                transparent: true,
                opacity: 0.2,
              })}
            />
          </mesh>
        </group>

        {/* quarantine.Fence (prio -450) rear lock crest */}
        <ShieldRelief
          tokens={tokens}
          color={fenceColor}
          scale={0.56}
          active={isDeny || isHighlighted}
          position={[0.88, 0.24, -0.58]}
        />
      </group>

      {/* ---- Module 2 (Right): OSEP-0030 forward (:18082, SO_MARK 0x4, CONNECT + identity headers) ---- */}
      <group position={[1.66, topY + 0.4, -0.05]}>
        <RoundedBox args={[1.56, 0.74, 2.52]} radius={0.04} smoothness={3} castShadow receiveShadow {...interaction}>
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: controlCol,
            })}
          />
          {isHighlighted && <Edges scale={1.003} threshold={20} color={controlCol} />}
        </RoundedBox>
        {/* Directional HTTP CONNECT brushed tunnel shroud */}
        <mesh position={[0, 0.42, 0]} raycast={() => null}>
          <boxGeometry args={[0.88, 0.12, 2.12]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        {/* SO_MARK 0x4 luminous guide rails */}
        {[-0.32, 0.32].map((gx, idx) => (
          <mesh key={idx} position={[gx, 0.495, 0]} raycast={() => null}>
            <boxGeometry args={[0.08, 0.025, 1.94]} />
            <meshStandardMaterial {...accentEmissiveProps(tokens, controlCol, { active: isHighlighted })} />
          </mesh>
        ))}
        {/* Forward CONNECT packet pulse */}
        <mesh ref={forwardPulseRef} position={[0, 0.52, 0.88]} raycast={() => null}>
          <sphereGeometry args={[0.07, 10, 10]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, controlCol, { active: true })} />
        </mesh>
      </group>

      <SelectionBeacon size={size} color={fenceColor} active={isSelected} />

      {showLabels && (
        <SpatialTag
          position={[0.0, h / 2 + 0.16, 1.55]}
          anchorPosition={[0.0, h / 2 - 0.1, 0.35]}
          accentColor={fenceColor}
          highlighted={isHighlighted || isDeny}
          entityId="osb-sidecar-egress"
          scope="deck2"
          zIndex={isHighlighted || isDeny ? 21 : 12}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isHighlighted || isDeny ? fenceColor : tokens.scene.labelBorder}`,
              color: tokens.scene.labelText,
              transform: isHighlighted || isDeny ? 'scale(1.05)' : 'scale(1)',
            }}
          >
            <div className="spatial-label-title" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: fenceColor,
                  display: 'inline-block',
                }}
              />
              <span>扫描隔离 &amp; Forward :18082</span>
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
                仅容器 Sidecar 支持 · FSB 启动拒绝
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              scandetection 10s 4重触发 → Fence(-150/-450) · OSEP-0030 CONNECT (0x4)
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 8. RIGHT TOWER · DECK 01 REAR: EgressDnsFirewallDeck (`osb-sidecar-egress`)
 *    Stage 1 DNS Proxy :15353 (fail-closed NXDOMAIN/SERVFAIL, SO_MARK 0x1,
 *    ClampTTL 60..360s) + Stage 2 L3/L4 inet opensandbox output hook +
 *    dynamic IP sets + OUTPUT 80,443 -> :18081 DNAT
 * ========================================================================== */

export interface EgressDnsFirewallDeckProps {
  position: Vec3;
  size?: Vec3;
  egressVerdict: EgressVerdict;
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

export const EgressDnsFirewallDeck: React.FC<EgressDnsFirewallDeckProps> = ({
  position,
  size = [5.5, 1.18, 2.55],
  egressVerdict,
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const { cat, isSelected, isHovered, isHighlighted, interaction } = useEntityModelState(
    'osb-sidecar-egress',
    'security',
    scenarioActive,
  );
  const isDark = tokens.mode === 'dark';
  const [w, h, d] = size;

  const groupRef = useRef<THREE.Group>(null);
  const dnsGlowMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const fwGlowMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const posYRef = useRef(position[1]);
  posYRef.current = position[1];
  const hoverSelRef = useRef(isHovered || isSelected);
  hoverSelRef.current = isHovered || isSelected;
  const verdictRef = useRef(egressVerdict);
  verdictRef.current = egressVerdict;
  const activeRef = useRef(scenarioActive);
  activeRef.current = scenarioActive;
  const darkRef = useRef(isDark);
  darkRef.current = isDark;

  const plinthH = 0.14;
  const topY = -h / 2 + plinthH;
  const networkCol = tokens.categories.network.primary;
  const critCol = tokens.status.critical;
  const healthyCol = tokens.status.healthy;
  const fwCol =
    egressVerdict === 'deny'
      ? critCol
      : egressVerdict === 'vault-inject' || egressVerdict === 'allow'
        ? healthyCol
        : cat.primary;

  useFrame(({ clock }) => {
    if (useAppStore.getState().level !== 'L3-OSB') return;
    const t = clock.getElapsedTime();
    const dark = darkRef.current;
    const v = verdictRef.current;

    if (groupRef.current) {
      const targetY = posYRef.current + (hoverSelRef.current ? 0.06 : 0);
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * 0.16;
    }

    if (dnsGlowMatRef.current) {
      const hot = activeRef.current || v !== 'none';
      dnsGlowMatRef.current.emissiveIntensity = hot
        ? (dark ? 1.55 : 0.65) + Math.sin(t * 4.8) * (dark ? 0.45 : 0.18)
        : dark
          ? 0.68
          : 0.28;
    }

    if (fwGlowMatRef.current) {
      const pulse = Math.sin(t * (v === 'deny' ? 8.8 : 3.4));
      fwGlowMatRef.current.emissiveIntensity =
        v === 'deny'
          ? (dark ? 2.0 : 0.9) + pulse * (dark ? 0.6 : 0.25)
          : activeRef.current || v !== 'none'
            ? (dark ? 1.35 : 0.58) + pulse * (dark ? 0.35 : 0.14)
            : dark
              ? 0.58
              : 0.24;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Base plinth */}
      <RoundedBox
        args={[w, plinthH, d]}
        radius={0.04}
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
            accentColor: fwCol,
          })}
        />
        <Edges
          scale={1.002}
          threshold={18}
          color={isHighlighted ? fwCol : tokens.materials.chamferEdge}
        />
      </RoundedBox>

      {/* ---- Stage 1 (Left): DNS Proxy :15353 (fail-closed, SO_MARK 0x1, ClampTTL 60..360s) ---- */}
      <group position={[-1.44, topY + 0.46, 0]}>
        <RoundedBox args={[2.16, 0.86, 1.98]} radius={0.04} smoothness={3} castShadow receiveShadow {...interaction}>
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: networkCol,
            })}
          />
          {isHighlighted && <Edges scale={1.003} threshold={20} color={networkCol} />}
        </RoundedBox>

        {/* Left canyon-facing ingress collar (receives osb-execd-to-egress-dns) */}
        <mesh position={[-1.12, -0.1, 0]} rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
          <cylinderGeometry args={[0.14, 0.16, 0.16, 12]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, networkCol, { active: true })} />
        </mesh>

        {/* Fail-closed NXDOMAIN / SERVFAIL guard gate + SO_MARK 0x1 resolver core */}
        <mesh position={[-0.42, 0.49, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.32, 0.36, 0.14, 16]} />
          <meshStandardMaterial
            ref={dnsGlowMatRef}
            {...accentEmissiveProps(tokens, networkCol, { active: isHighlighted })}
          />
        </mesh>

        {/* ClampTTL 60..360s graduated tick bar */}
        {[-0.25, 0.05, 0.35, 0.65].map((tx, idx) => (
          <mesh key={idx} position={[tx + 0.18, 0.48, 0]} raycast={() => null}>
            <boxGeometry args={[0.16, 0.12 + idx * 0.05, 1.15]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
        ))}

        {/* Front DNS status slit */}
        <mesh position={[0, 0.0, 1.005]} raycast={() => null}>
          <boxGeometry args={[1.64, 0.08, 0.025]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, networkCol, { active: isHighlighted })} />
        </mesh>
      </group>

      {/* ---- Stage 2 (Right): inet opensandbox nftables output hook + dyn_allow_v4/v6 + DNAT ---- */}
      <group position={[1.18, topY + 0.46, 0]}>
        <RoundedBox args={[2.56, 0.86, 1.98]} radius={0.04} smoothness={3} castShadow receiveShadow {...interaction}>
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: fwCol,
            })}
          />
          {isHighlighted && <Edges scale={1.003} threshold={20} color={fwCol} />}
        </RoundedBox>

        {/* Glowing firewall mortar plane behind staggered baffle bricks */}
        <mesh position={[0, 0.04, 0.99]} raycast={() => null}>
          <planeGeometry args={[2.22, 0.68]} />
          <meshStandardMaterial
            ref={fwGlowMatRef}
            {...accentEmissiveProps(tokens, fwCol, { active: isHighlighted || egressVerdict !== 'none' })}
          />
        </mesh>

        {/* Staggered beveled firewall baffle bricks on front face */}
        {DNS_BAFFLE_BRICKS.map((b, idx) => (
          <RoundedBox
            key={idx}
            args={[b.w, 0.16, 0.06]}
            radius={0.015}
            smoothness={2}
            position={[b.x, b.y, 1.02]}
            raycast={() => null}
          >
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
          </RoundedBox>
        ))}

        {/* Top dyn_allow_v4/v6 dynamic IP set cells + rear-right 80,443 -> :18081 DNAT manifold */}
        {[-0.78, -0.26, 0.26, 0.78].map((dx, idx) => (
          <mesh key={idx} position={[dx, 0.47, 0.18]} raycast={() => null}>
            <boxGeometry args={[0.38, 0.09, 0.88]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, idx === 3 ? networkCol : fwCol, {
                active: isHighlighted || idx === 3,
              })}
            />
          </mesh>
        ))}
        {/* Rear-right DNAT port (aligns with osb-egress-dns-to-mitm) */}
        <mesh position={[0.0, 0.16, -1.04]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.13, 0.15, 0.14, 12]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, networkCol, { active: true })} />
        </mesh>
      </group>

      <SelectionBeacon size={size} color={fwCol} active={isSelected} />

      {showLabels && (
        <SpatialTag
          position={[0.65, h / 2 + 0.02, -0.2]}
          anchorPosition={[0.15, h / 2 - 0.12, -0.15]}
          accentColor={fwCol}
          highlighted={isHighlighted}
          entityId="osb-sidecar-egress"
          scope="deck1"
          zIndex={isHighlighted ? 20 : 12}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isHighlighted ? fwCol : tokens.scene.labelBorder}`,
              color: tokens.scene.labelText,
              transform: isHighlighted ? 'scale(1.05)' : 'scale(1)',
            }}
          >
            <div className="spatial-label-title" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: fwCol,
                  display: 'inline-block',
                }}
              />
              <span>DNS :15353 &amp; nftables 防火墙</span>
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
                Stage 1-2
              </span>
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              Fail-Closed · SO_MARK 0x1 · ClampTTL · inet opensandbox DNAT
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};

/* ============================================================================
 * 9. RIGHT TOWER · DECK 01 FRONT: SharedEgressContrastPod (`shared-egress`)
 *    Compact multi-tenant contrast anchor right beside Per-Pod Sidecar on Deck 01
 * ========================================================================== */

export interface SharedEgressContrastPodProps {
  position: Vec3;
  size?: Vec3;
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

export const SharedEgressContrastPod: React.FC<SharedEgressContrastPodProps> = ({
  position,
  size = [4.8, 0.72, 1.15],
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const [w, h, d] = size;
  const goldCol = tokens.materials.goldContact;
  const secCol = tokens.categories.security.primary;
  const fastletCol = tokens.categories.fastlet.primary;

  return (
    <ArchShell
      id="shared-egress"
      position={position}
      size={size}
      category="security"
      title="FSB Shared Egress 对比"
      subtitle="3-Hook mark 0x2 · nftnetlink 64KiB · 拒绝 Forward/Scan"
      badgeText="多租户对照"
      labelVisible={showLabels}
      labelScope="deck1"
      labelOffset={[-0.35, h / 2 + 0.14, 0.5]}
      pinOffset={[0, h / 2 - 0.08, 0.18]}
      scenarioActive={scenarioActive}
      plinthHeight={0.14}
      tagAccentColor={fastletCol}
    >
      {({ isHighlighted, interaction }) => (
        <group>
          {/* 4 brushed standoff feet descending cleanly to Deck 01 top (y = -2.97, clearance 0.06) */}
          {[
            [-w / 2 + 0.35, -d / 2 + 0.2],
            [w / 2 - 0.35, -d / 2 + 0.2],
            [-w / 2 + 0.35, d / 2 - 0.2],
            [w / 2 - 0.35, d / 2 - 0.2],
          ].map(([fx, fz], idx) => (
            <mesh key={idx} position={[fx, -h / 2 - 0.095, fz]} raycast={() => null}>
              <boxGeometry args={[0.24, 0.19, 0.2]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
            </mesh>
          ))}

          {/* Main slim multi-tenant chassis */}
          <RoundedBox
            args={[w - 0.16, h - 0.16, d - 0.12]}
            radius={0.035}
            smoothness={3}
            position={[0, 0.06, 0]}
            castShadow
            receiveShadow
            {...interaction}
          >
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'base',
                highlighted: isHighlighted,
                accentColor: fastletCol,
              })}
            />
            {isHighlighted && <Edges scale={1.003} threshold={20} color={fastletCol} />}
          </RoundedBox>

          {/* 3-Hook (prerouting/forward/postrouting) mark 0x2 plates */}
          {[-1.55, -0.78, -0.02].map((hx, idx) => (
            <mesh key={idx} position={[hx, h / 2 + 0.015, 0]} raycast={() => null}>
              <boxGeometry args={[0.58, 0.07, 0.68]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, fastletCol, { active: isHighlighted || idx === 1 })}
              />
            </mesh>
          ))}

          {/* nftnetlink 64KiB micro-batch gold connector block */}
          <mesh position={[0.92, h / 2 + 0.02, 0]} raycast={() => null}>
            <boxGeometry args={[0.88, 0.08, 0.68]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold' })} />
          </mesh>

          {/* Forward/Scan rejected crimson lockout bar on right end */}
          <mesh position={[1.88, h / 2 + 0.02, 0]} raycast={() => null}>
            <boxGeometry args={[0.56, 0.075, 0.68]} />
            <meshStandardMaterial {...accentEmissiveProps(tokens, secCol, { active: true })} />
          </mesh>
          <mesh position={[1.88, 0.06, d / 2 - 0.04]} raycast={() => null}>
            <boxGeometry args={[0.42, 0.14, 0.025]} />
            <meshStandardMaterial {...accentEmissiveProps(tokens, goldCol, { active: isHighlighted })} />
          </mesh>
        </group>
      )}
    </ArchShell>
  );
};
