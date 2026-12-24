import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import {
  ArchShell,
  type BaseModelProps,
  type EntityModelState,
} from '../../primitives/ArchShell';
import {
  OpenSandboxCubeLogo,
  PadlockRelief,
  ShieldRelief,
} from '../../primitives/SvgRelief';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
  getSilkscreenTexture,
} from '../../theme/materials';
import { useAppStore } from '../../store/useAppStore';
import { isWorkbenchLevel } from '../../schema/spatial';

/* ============================================================================
 * Shared Module-Level Constants (Zero Per-Frame Allocations)
 * ========================================================================== */

const SDK_BLADES: Array<{ id: string; z: number; color: string; height: number }> = [
  { id: 'python', z: -1.04, color: '#3b82f6', height: 0.96 },
  { id: 'typescript', z: -0.52, color: '#06b6d4', height: 1.02 },
  { id: 'go', z: 0.0, color: '#14b8a6', height: 1.08 },
  { id: 'kotlin', z: 0.52, color: '#a855f7', height: 1.02 },
  { id: 'csharp', z: 1.04, color: '#f59e0b', height: 0.96 },
];

const CAROUSEL_ANGLES = Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2);
const DISH_STRUT_ANGLES = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
const TRIPOD_ANGLES = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
const PG_ROD_ANGLES = [Math.PI / 6, (Math.PI * 5) / 6, (Math.PI * 3) / 2];
const JWKS_NODE_ANGLES = Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2);
const RATE_BAR_INDICES = Array.from({ length: 10 }, (_, i) => i);
const CLI_CARTRIDGE_OFFSETS = [-0.34, 0.0, 0.34];
const TENANT_BLADES: Array<{ id: string; x: number; accent: 'control' | 'storage' | 'security' }> = [
  { id: 'configmap', x: -0.76, accent: 'control' },
  { id: 'file', x: 0.0, accent: 'storage' },
  { id: 'http', x: 0.76, accent: 'security' },
];
const ROCKER_SWITCHES: Array<{ id: string; x: number; tilt: number; ledKind: 'healthy' | 'warning' }> = [
  { id: 'agent-sandbox', x: -0.9, tilt: 0.24, ledKind: 'healthy' },
  { id: 'gvisor', x: -0.3, tilt: -0.22, ledKind: 'warning' },
  { id: 'kata', x: 0.3, tilt: 0.24, ledKind: 'healthy' },
  { id: 'pvc-ossfs', x: 0.9, tilt: 0.22, ledKind: 'warning' },
];
const PARKING_MATRIX_CELLS: Array<{ x: number; z: number; phase: number }> = [
  // Left 2x3 wing
  { x: -1.72, z: -0.58, phase: 0.0 },
  { x: -1.12, z: -0.58, phase: 0.45 },
  { x: -1.72, z: -0.04, phase: 0.9 },
  { x: -1.12, z: -0.04, phase: 1.35 },
  { x: -1.72, z: 0.5, phase: 1.8 },
  { x: -1.12, z: 0.5, phase: 2.25 },
  // Right 2x3 wing
  { x: 1.12, z: -0.58, phase: 0.45 },
  { x: 1.72, z: -0.58, phase: 0.0 },
  { x: 1.12, z: -0.04, phase: 1.35 },
  { x: 1.72, z: -0.04, phase: 0.9 },
  { x: 1.12, z: 0.5, phase: 2.25 },
  { x: 1.72, z: 0.5, phase: 1.8 },
];
const REDIS_RIB_YS = [-0.46, -0.22, 0.02, 0.26];
const PG_TIER_YS = [-0.36, 0.06, 0.48];
const EBPF_COIL_YS = [-0.42, -0.28, -0.14, 0.0];
const DRUM_BAFFLE_ANGLES = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
const BARRIER_STRIPES = [-0.62, -0.34, -0.06, 0.22, 0.5];
const SERVER_FIN_ZS = [-1.25, -0.78, -0.31, 0.16, 0.63];

/* ============================================================================
 * 1. EcosystemGatewayHub (`osb-ecosystem-gateways`)
 *    Tri-station architectural rig:
 *    - Left: Developer Console dual-monitor workstation (terminal-code silkscreen)
 *    - Center: E2B Shim frosted-glass dual-protocol prism bridge + bi-dir pulses
 *    - Right: MCP / CLI Plugins OAuth PadlockRelief ring + 3 vertical cartridges
 * ========================================================================== */

export interface EcosystemGatewayHubProps extends BaseModelProps {
  archiveReceiving?: boolean;
}

interface EcosystemGatewayBodyProps {
  size: [number, number, number];
  dimmed: boolean;
  scenarioActive: boolean;
  archiveReceiving: boolean;
  state: EntityModelState;
}

const EcosystemGatewayBody: React.FC<EcosystemGatewayBodyProps> = ({
  size,
  dimmed,
  scenarioActive,
  archiveReceiving,
  state,
}) => {
  const { theme, tokens, cat, isHighlighted, interaction, xrayMode } = state;
  const [w, h, d] = size;
  const deckTopY = -h / 2 + 0.2; // -0.80

  const terminalTex = useMemo(() => getSilkscreenTexture(theme, 'terminal-code'), [theme]);

  const fwdPulseRef = useRef<THREE.Mesh>(null);
  const revPulseRef = useRef<THREE.Mesh>(null);
  const padlockGroupRef = useRef<THREE.Group>(null);
  const cartLedRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const screenMatLRef = useRef<THREE.MeshStandardMaterial>(null);
  const screenMatRRef = useRef<THREE.MeshStandardMaterial>(null);
  const bffReceiverMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const animRef = useRef({ dimmed, isHighlighted, scenarioActive, archiveReceiving, isDark: tokens.mode === 'dark' });
  animRef.current = { dimmed, isHighlighted, scenarioActive, archiveReceiving, isDark: tokens.mode === 'dark' };

  useFrame(({ clock }) => {
    if (isWorkbenchLevel(useAppStore.getState().level)) return;
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act, archiveReceiving: rx, isDark } = animRef.current;
    const t = clock.getElapsedTime();

    // Bi-directional E2B Shim protocol conversion pulse beads inside prism bridge
    const bridgeSpeed = act ? 1.05 : hi ? 0.65 : 0.36;
    if (fwdPulseRef.current) {
      const p = (t * bridgeSpeed) % 1;
      fwdPulseRef.current.position.x = -0.44 + p * 0.88;
      fwdPulseRef.current.visible = !dm;
    }
    if (revPulseRef.current) {
      const p = (t * bridgeSpeed + 0.5) % 1;
      revPulseRef.current.position.x = 0.44 - p * 0.88;
      revPulseRef.current.visible = !dm;
    }

    // Gentle hover breathing of OAuth 2.1 Padlock inside machined gimbal ring
    if (padlockGroupRef.current && !dm) {
      padlockGroupRef.current.position.y = 0.14 + Math.sin(t * 2.2) * 0.025;
      padlockGroupRef.current.rotation.y = Math.sin(t * 0.9) * 0.18;
    }

    // Sequential status pulse on the 3 CLI plugin cartridges
    for (let i = 0; i < 3; i++) {
      const mat = cartLedRefs.current[i];
      if (!mat) continue;
      if (dm) {
        mat.emissiveIntensity = 0.05;
      } else {
        const wave = 0.5 + 0.5 * Math.sin(t * (act ? 5.8 : 2.4) - i * 1.35);
        mat.emissiveIntensity = (isDark ? 0.65 : 0.28) + wave * (act ? 1.15 : 0.45);
      }
    }

    // Dual console workstation monitor luminance
    const screenGlow = dm ? 0.08 : act || rx ? 0.86 + Math.sin(t * 3.8) * 0.16 : 0.48 + Math.sin(t * 1.4) * 0.05;
    if (screenMatLRef.current) screenMatLRef.current.emissiveIntensity = screenGlow;
    if (screenMatRRef.current) screenMatRRef.current.emissiveIntensity = screenGlow;

    if (bffReceiverMatRef.current) {
      bffReceiverMatRef.current.emissiveIntensity = dm
        ? 0.05
        : rx || act
          ? 1.9 + Math.sin(t * 6.0) * 0.55
          : 0.65;
    }
  });

  const cyanCol = tokens.categories.control.primary;
  const amberCol = tokens.categories.storage.primary;
  const emeraldCol = tokens.categories.vm.primary;
  const violetCol = tokens.categories.fastlet.primary;
  const cartCols = [emeraldCol, cyanCol, violetCol];

  return (
    <group>
      {/* Rear machined spine cable rail bridging all 3 stations */}
      <RoundedBox
        args={[w - 0.56, 0.16, 0.28]}
        radius={0.035}
        smoothness={2}
        position={[0, deckTopY + 0.08, -d / 2 + 0.34]}
        castShadow={!dimmed}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
      </RoundedBox>

      {/* ===================== STATION 1 (LEFT): DEVELOPER CONSOLE WORKSTATION ===================== */}
      <group position={[-1.56, 0, 0.06]}>
        {/* Sculpted workstation riser base flush on deckTopY */}
        <RoundedBox
          args={[1.48, 0.22, 2.74]}
          radius={0.045}
          smoothness={2}
          position={[0, deckTopY + 0.11, 0]}
          castShadow={!dimmed}
          receiveShadow
          {...interaction}
        >
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: cat.primary,
              dimmed,
              xray: xrayMode,
            })}
          />
          {isHighlighted && !dimmed && <Edges scale={1.004} threshold={22} color={cat.primary} />}
        </RoundedBox>

        {/* BFF Archive Log Receiver Fin on rear-left crown (anchors OSS overhead arc at world [-8.6, 0.35, -2.55]) */}
        <group position={[0.26, 0, -0.06]}>
          {/* Sturdy rear mast seated flush on workstation riser */}
          <mesh position={[0, deckTopY + 0.78, -0.78]} castShadow={!dimmed} {...interaction}>
            <cylinderGeometry args={[0.072, 0.1, 1.18, 12]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
          {/* Cantilevered forward receiver boom reaching exact arc anchor local [-1.30, +0.83, 0.0] */}
          <mesh position={[0, deckTopY + 1.48, -0.4]} rotation={[Math.PI / 2 - 0.18, 0, 0]} castShadow={!dimmed}>
            <cylinderGeometry args={[0.042, 0.052, 0.82, 10]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
          <mesh position={[0, 0.83, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.16, 0.026, 10, 24]} />
            <meshStandardMaterial
              ref={bffReceiverMatRef}
              {...accentEmissiveProps(tokens, violetCol, { active: archiveReceiving || isHighlighted, dimmed })}
            />
          </mesh>
          <mesh position={[0, 0.83, 0]} raycast={() => null}>
            <sphereGeometry args={[0.07, 12, 12]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, cyanCol, { active: archiveReceiving || isHighlighted, dimmed })}
            />
          </mesh>
        </group>

        {/* Articulated dual-monitor central stanchion & crossbar */}
        <mesh position={[0, deckTopY + 0.56, -0.58]} castShadow={!dimmed} {...interaction}>
          <cylinderGeometry args={[0.09, 0.12, 0.74, 14]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
        <RoundedBox
          args={[1.18, 0.08, 0.1]}
          radius={0.025}
          smoothness={2}
          position={[0, deckTopY + 0.88, -0.54]}
          castShadow={!dimmed}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </RoundedBox>

        {/* Twin Angled Dual-Monitor Workstation Screens (Shallow ergonomic V) */}
        {[
          { x: -0.37, rotY: 0.24, ref: screenMatLRef },
          { x: 0.37, rotY: -0.24, ref: screenMatRRef },
        ].map((mon, idx) => (
          <group key={idx} position={[mon.x, deckTopY + 0.94, -0.34]} rotation={[-0.26, mon.rotY, 0]}>
            <RoundedBox
              args={[0.72, 0.58, 0.075]}
              radius={0.026}
              smoothness={2}
              castShadow={!dimmed}
              {...interaction}
            >
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'base',
                  highlighted: isHighlighted,
                  accentColor: cat.primary,
                  dimmed,
                })}
              />
            </RoundedBox>
            <mesh position={[0, 0, 0.036]}>
              <boxGeometry args={[0.64, 0.48, 0.015]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
            </mesh>
            <mesh position={[0, 0, 0.046]} {...interaction}>
              <planeGeometry args={[0.6, 0.44]} />
              <meshStandardMaterial
                ref={mon.ref}
                map={terminalTex ?? undefined}
                emissiveMap={terminalTex ?? undefined}
                emissive="#ffffff"
                emissiveIntensity={dimmed ? 0.08 : 0.48}
                roughness={0.22}
                metalness={0.08}
                transparent={dimmed}
                opacity={dimmed ? 0.2 : 1}
              />
            </mesh>
            <mesh position={[0, 0, 0.052]} raycast={() => null}>
              <planeGeometry args={[0.62, 0.46]} />
              <meshPhysicalMaterial
                {...frostedGlassProps(tokens, { highlighted: isHighlighted, accentColor: cat.primary, opacity: 0.12, dimmed })}
              />
            </mesh>
            {!dimmed && (
              <mesh position={[0, 0.265, 0.042]} raycast={() => null}>
                <boxGeometry args={[0.24, 0.018, 0.016]} />
                <meshStandardMaterial {...accentEmissiveProps(tokens, cyanCol, { active: isHighlighted, dimmed })} />
              </mesh>
            )}
          </group>
        ))}

        {/* Front Sloped Mini Keyboard Console Deck */}
        <group position={[0, deckTopY + 0.27, 0.66]} rotation={[0.18, 0, 0]}>
          <RoundedBox
            args={[1.28, 0.1, 0.92]}
            radius={0.025}
            smoothness={2}
            castShadow={!dimmed}
            receiveShadow
            {...interaction}
          >
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
          </RoundedBox>
          {[-0.24, -0.08, 0.08].map((kz, rowIdx) => (
            <mesh key={rowIdx} position={[0, 0.06, kz]} raycast={() => null}>
              <boxGeometry args={[1.06, 0.032, 0.095]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
          ))}
          <mesh position={[0, 0.058, 0.31]} raycast={() => null}>
            <boxGeometry args={[0.42, 0.018, 0.18]} />
            <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted, dimmed })} />
          </mesh>
        </group>
      </group>

      {/* ===================== STATION 2 (CENTER): E2B SHIM PROTOCOL PRISM BRIDGE ===================== */}
      <group position={[0.02, 0, 0.08]}>
        {/* Lower bridge foundation rail flush on deckTopY */}
        <RoundedBox
          args={[1.44, 0.16, 1.88]}
          radius={0.04}
          smoothness={2}
          position={[0, deckTopY + 0.08, 0]}
          castShadow={!dimmed}
          receiveShadow
          {...interaction}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </RoundedBox>

        {/* Twin Left & Right Anodized Flange Coupler Pedestals */}
        {[-0.56, 0.56].map((fx, idx) => (
          <group key={idx} position={[fx, 0, 0]}>
            {/* Solid vertical pedestal seated on foundation */}
            <RoundedBox
              args={[0.28, 0.92, 0.88]}
              radius={0.04}
              smoothness={2}
              position={[0, deckTopY + 0.56, 0]}
              castShadow={!dimmed}
              {...interaction}
            >
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'base',
                  highlighted: isHighlighted,
                  accentColor: idx === 0 ? cyanCol : amberCol,
                  dimmed,
                })}
              />
            </RoundedBox>
            {/* Hexagonal machined flange collar facing inward */}
            <mesh
              position={[idx === 0 ? 0.16 : -0.16, deckTopY + 0.72, 0]}
              rotation={[0, 0, Math.PI / 2]}
              castShadow={!dimmed}
              {...interaction}
            >
              <cylinderGeometry args={[0.32, 0.35, 0.14, 6]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
            {/* Gold contact ring on coupler face */}
            <mesh
              position={[idx === 0 ? 0.23 : -0.23, deckTopY + 0.72, 0]}
              rotation={[0, Math.PI / 2, 0]}
              raycast={() => null}
            >
              <torusGeometry args={[0.25, 0.025, 10, 6]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })} />
            </mesh>
            {/* Coupler crown LED indicator */}
            <mesh position={[0, deckTopY + 1.04, 0]} raycast={() => null}>
              <boxGeometry args={[0.16, 0.04, 0.42]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, idx === 0 ? cyanCol : amberCol, {
                  active: isHighlighted || scenarioActive,
                  dimmed,
                })}
              />
            </mesh>
          </group>
        ))}

        {/* Translucent Frosted-Glass Hexagonal Prism Bridge spanning between couplers */}
        <mesh
          position={[0, deckTopY + 0.72, 0]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow={!dimmed}
          {...interaction}
        >
          <cylinderGeometry args={[0.29, 0.29, 0.94, 6]} />
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              highlighted: isHighlighted || scenarioActive,
              accentColor: amberCol,
              opacity: 0.42,
              dimmed,
            })}
          />
          {isHighlighted && !dimmed && <Edges scale={1.01} threshold={18} color={amberCol} />}
        </mesh>

        {/* Internal Triangular Protocol-Translation Optical Core Prism */}
        <mesh position={[0, deckTopY + 0.72, 0]} rotation={[0.35, 0, Math.PI / 2]} raycast={() => null}>
          <cylinderGeometry args={[0.12, 0.12, 0.88, 3]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, amberCol, {
              active: isHighlighted || scenarioActive,
              dimmed,
              transparent: true,
              opacity: 0.55,
            })}
          />
        </mesh>

        {/* Top Machined Bridge Calibration Saddle + Draft Beacon */}
        <RoundedBox
          args={[0.36, 0.14, 0.52]}
          radius={0.03}
          smoothness={2}
          position={[0, deckTopY + 1.04, 0]}
          castShadow={!dimmed}
          {...interaction}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </RoundedBox>
        <mesh position={[0, deckTopY + 1.16, 0]} rotation={[0, Math.PI / 4, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.09, 0.11, 0.1, 4]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, amberCol, { active: isHighlighted || scenarioActive, dimmed })}
          />
        </mesh>

        {/* Bi-Directional Animated Protocol Conversion Pulse Beads */}
        <mesh ref={fwdPulseRef} position={[0, deckTopY + 0.78, 0.08]} raycast={() => null}>
          <sphereGeometry args={[0.068, 12, 12]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, cyanCol, { active: true, intensity: 2.1 })} />
        </mesh>
        <mesh ref={revPulseRef} position={[0, deckTopY + 0.66, -0.08]} raycast={() => null}>
          <sphereGeometry args={[0.068, 12, 12]} />
          <meshStandardMaterial {...accentEmissiveProps(tokens, amberCol, { active: true, intensity: 2.1 })} />
        </mesh>
      </group>

      {/* ===================== STATION 3 (RIGHT): MCP OAUTH PADLOCK RING + 3 CLI CARTRIDGES ===================== */}
      <group position={[1.56, 0, 0.06]}>
        {/* Rear OAuth 2.1 Gimbal Arch Pedestal (seated flush on deckTopY) */}
        <group position={[0, 0, -0.58]}>
          <RoundedBox
            args={[1.28, 0.2, 0.92]}
            radius={0.04}
            smoothness={2}
            position={[0, deckTopY + 0.1, 0]}
            castShadow={!dimmed}
            receiveShadow
            {...interaction}
          >
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'base', dimmed })} />
          </RoundedBox>

          {/* Twin Vertical Brushed Stanchions supporting Machined Gimbal Ring */}
          {[-0.48, 0.48].map((sx, idx) => (
            <mesh key={idx} position={[sx, deckTopY + 0.56, 0]} castShadow={!dimmed} {...interaction}>
              <cylinderGeometry args={[0.055, 0.07, 0.76, 12]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
          ))}

          {/* Upright Machined Security Gimbal Ring framing PadlockRelief */}
          <mesh position={[0, deckTopY + 0.94, 0]} castShadow={!dimmed} {...interaction}>
            <torusGeometry args={[0.48, 0.055, 14, 36]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'brushed',
                highlighted: isHighlighted,
                accentColor: cat.primary,
                dimmed,
              })}
            />
          </mesh>
          <mesh position={[0, deckTopY + 0.94, 0]} raycast={() => null}>
            <torusGeometry args={[0.41, 0.018, 10, 32]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted || scenarioActive, dimmed })}
            />
          </mesh>

          {/* Horizontal gimbal mounting pins securing padlock inside machined ring */}
          {[-0.32, 0.32].map((px, pIdx) => (
            <mesh key={pIdx} position={[px, deckTopY + 0.94, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.022, 0.022, 0.24, 8]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
          ))}

          {/* Upright PadlockRelief (OAuth 2.1 Draft) held cleanly inside Gimbal Ring */}
          <group ref={padlockGroupRef} position={[0, deckTopY + 0.94, 0]} {...interaction}>
            <PadlockRelief
              tokens={tokens}
              color={cat.primary}
              scale={1.38}
              active={isHighlighted || scenarioActive}
              dimmed={dimmed}
            />
          </group>
        </group>

        {/* Front Slotted CLI Plugin Cartridge Dock (3 vertical cartridges) */}
        <group position={[0, 0, 0.68]}>
          <RoundedBox
            args={[1.38, 0.24, 1.06]}
            radius={0.04}
            smoothness={2}
            position={[0, deckTopY + 0.12, 0]}
            castShadow={!dimmed}
            receiveShadow
            {...interaction}
          >
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
          </RoundedBox>

          {CLI_CARTRIDGE_OFFSETS.map((cx, idx) => (
            <group key={idx} position={[cx, deckTopY + 0.56, 0]} {...interaction}>
              {/* Gold PCB edge contact base */}
              <mesh position={[0, -0.32, 0]}>
                <boxGeometry args={[0.16, 0.08, 0.68]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })} />
              </mesh>
              {/* Main anodized vertical CLI cartridge blade */}
              <RoundedBox args={[0.2, 0.64, 0.78]} radius={0.03} smoothness={2} castShadow={!dimmed}>
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'base',
                    highlighted: isHighlighted,
                    accentColor: cartCols[idx],
                    dimmed,
                  })}
                />
              </RoundedBox>
              {/* Brushed front latch handle */}
              <mesh position={[0, 0.04, 0.41]} castShadow={!dimmed}>
                <boxGeometry args={[0.11, 0.28, 0.05]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
              </mesh>
              {/* Glowing status crown tip */}
              <mesh position={[0, 0.34, 0]} raycast={() => null}>
                <boxGeometry args={[0.13, 0.048, 0.62]} />
                <meshStandardMaterial
                  ref={(el) => {
                    cartLedRefs.current[idx] = el;
                  }}
                  {...accentEmissiveProps(tokens, cartCols[idx], {
                    active: isHighlighted || scenarioActive,
                    dimmed,
                  })}
                />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
};

export const EcosystemGatewayHub: React.FC<EcosystemGatewayHubProps> = ({
  archiveReceiving = false,
  ...baseProps
}) => (
  <ArchShell {...baseProps} plinthHeight={0.2} disableLift bevelRadius={0.065}>
    {(state) => (
      <EcosystemGatewayBody
        size={baseProps.size}
        dimmed={Boolean(baseProps.dimmed)}
        scenarioActive={Boolean(baseProps.scenarioActive)}
        archiveReceiving={archiveReceiving}
        state={state}
      />
    )}
  </ArchShell>
);

/* ============================================================================
 * 2. ClientPoolConsole (`osb-client-pool`)
 *    - Left: 5 upright angled SDK language blades (Py / TS / Go / Kt / C#)
 *    - Center: Horizontally rotating circular warm-pool carousel turntable (6 canisters)
 *    - Right: Eastward-aimed miniature microwave ring sync dish pointing to Redis
 * ========================================================================== */

export interface ClientPoolConsoleProps extends BaseModelProps {
  syncActive?: boolean;
}

interface ClientPoolBodyProps {
  size: [number, number, number];
  dimmed: boolean;
  scenarioActive: boolean;
  syncActive: boolean;
  state: EntityModelState;
}

const ClientPoolBody: React.FC<ClientPoolBodyProps> = ({
  size,
  dimmed,
  scenarioActive,
  syncActive,
  state,
}) => {
  const { tokens, cat, isHighlighted, interaction, xrayMode } = state;
  const [, h] = size;
  const deckTopY = -h / 2 + 0.2; // -0.70

  const carouselRef = useRef<THREE.Group>(null);
  const wave1Ref = useRef<THREE.Mesh>(null);
  const wave2Ref = useRef<THREE.Mesh>(null);
  const wave1MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const wave2MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const bladeLedRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const scannerMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const animRef = useRef({ dimmed, isHighlighted, scenarioActive, syncActive, isDark: tokens.mode === 'dark' });
  animRef.current = { dimmed, isHighlighted, scenarioActive, syncActive, isDark: tokens.mode === 'dark' };

  useFrame(({ clock }, delta) => {
    if (isWorkbenchLevel(useAppStore.getState().level)) return;
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act, syncActive: syn, isDark } = animRef.current;
    const t = clock.getElapsedTime();

    // Pure horizontal Y-axis rotation of the circular warm-pool carousel turntable
    if (carouselRef.current && !dm) {
      const spinSpeed = act || syn ? 0.95 : hi ? 0.55 : 0.32;
      carouselRef.current.rotation.y += Math.min(delta, 0.05) * spinSpeed;
    }

    // Sequential activity heartbeat along 5 SDK language blade crowns
    for (let i = 0; i < SDK_BLADES.length; i++) {
      const mat = bladeLedRefs.current[i];
      if (!mat) continue;
      if (dm) {
        mat.emissiveIntensity = 0.05;
      } else {
        const wave = 0.5 + 0.5 * Math.sin(t * (act ? 5.6 : 2.3) - i * 0.95);
        mat.emissiveIntensity = (isDark ? 0.6 : 0.28) + wave * (act ? 1.25 : 0.45);
      }
    }

    // Eastward-aimed microwave sync ring pulses traveling along +X toward StateBusStorageRig
    const pulseRate = act || syn ? 1.2 : hi ? 0.75 : 0.4;
    const maxOp = dm ? 0 : act || syn ? 0.82 : hi ? 0.52 : 0.24;
    const p1 = (t * pulseRate) % 1;
    const p2 = (t * pulseRate + 0.5) % 1;
    if (wave1Ref.current) {
      wave1Ref.current.position.x = 0.08 + p1 * 0.42;
      const s = 0.72 + p1 * 0.65;
      wave1Ref.current.scale.set(s, s, 1);
    }
    if (wave1MatRef.current) wave1MatRef.current.opacity = (1 - p1) * maxOp;

    if (wave2Ref.current) {
      wave2Ref.current.position.x = 0.08 + p2 * 0.42;
      const s = 0.72 + p2 * 0.65;
      wave2Ref.current.scale.set(s, s, 1);
    }
    if (wave2MatRef.current) wave2MatRef.current.opacity = (1 - p2) * maxOp;

    if (scannerMatRef.current) {
      scannerMatRef.current.emissiveIntensity = dm
        ? 0.05
        : act
          ? 1.7 + Math.sin(t * 7.2) * 0.5
          : 0.75;
    }
  });

  const emeraldCol = tokens.status.healthy;
  const amberCol = tokens.categories.storage.primary;

  return (
    <group>
      {/* ===================== LEFT: 5 UPRIGHT ANGLED SDK LANGUAGE BLADES ===================== */}
      <group position={[-1.66, 0, 0]}>
        {/* Backplane rail tray flush on deckTopY */}
        <RoundedBox
          args={[1.18, 0.16, 2.86]}
          radius={0.035}
          smoothness={2}
          position={[0, deckTopY + 0.08, 0]}
          castShadow={!dimmed}
          receiveShadow
          {...interaction}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </RoundedBox>

        {/* Gold PCB bus contact rail running beneath all 5 SDK blades */}
        <mesh position={[0, deckTopY + 0.175, 0]}>
          <boxGeometry args={[0.24, 0.035, 2.58]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })} />
        </mesh>

        {SDK_BLADES.map((blade, idx) => (
          <group
            key={blade.id}
            position={[0, deckTopY + 0.18 + blade.height / 2, blade.z]}
            rotation={[0, 0, -0.14]}
            {...interaction}
          >
            <RoundedBox
              args={[0.88, blade.height, 0.3]}
              radius={0.03}
              smoothness={2}
              castShadow={!dimmed}
              receiveShadow
            >
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'base',
                  highlighted: isHighlighted,
                  accentColor: blade.color,
                  dimmed,
                  xray: xrayMode,
                })}
              />
            </RoundedBox>
            {/* Side brushed stiffener flange */}
            <mesh position={[0.45, 0, 0]}>
              <boxGeometry args={[0.04, blade.height * 0.76, 0.16]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
            {/* Color-coded crown LED strip */}
            <mesh position={[0, blade.height / 2 + 0.024, 0]} raycast={() => null}>
              <boxGeometry args={[0.74, 0.042, 0.18]} />
              <meshStandardMaterial
                ref={(el) => {
                  bladeLedRefs.current[idx] = el;
                }}
                {...accentEmissiveProps(tokens, blade.color, {
                  active: isHighlighted || scenarioActive,
                  dimmed,
                })}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* ===================== CENTER: HORIZONTALLY ROTATING WARM-POOL CAROUSEL ===================== */}
      <group position={[0.14, 0, 0]}>
        {/* Stationary octagonal turntable well seated flush on deckTopY */}
        <mesh position={[0, deckTopY + 0.1, 0]} castShadow={!dimmed} receiveShadow {...interaction}>
          <cylinderGeometry args={[1.18, 1.24, 0.2, 8]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </mesh>
        {/* Outer brushed raceway bezel ring */}
        <mesh position={[0, deckTopY + 0.21, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <torusGeometry args={[1.08, 0.042, 12, 40]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
        {/* Glowing pool index ring */}
        <mesh position={[0, deckTopY + 0.22, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <torusGeometry args={[0.98, 0.018, 10, 40]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted || scenarioActive, dimmed })}
          />
        </mesh>

        {/* Rotating Turntable Carousel Assembly (Pure horizontal Y-axis rotation!) */}
        <group ref={carouselRef} position={[0, deckTopY + 0.22, 0]}>
          {/* Machined rotor disk */}
          <mesh position={[0, 0.045, 0]} castShadow={!dimmed} receiveShadow {...interaction}>
            <cylinderGeometry args={[0.96, 0.96, 0.09, 28]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'base',
                highlighted: isHighlighted,
                accentColor: cat.primary,
                dimmed,
              })}
            />
          </mesh>
          {/* Central drive spindle hub */}
          <mesh position={[0, 0.24, 0]} castShadow={!dimmed} {...interaction}>
            <cylinderGeometry args={[0.2, 0.26, 0.36, 12]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
          <mesh position={[0, 0.44, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.12, 0.12, 0.04, 12]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted || scenarioActive, dimmed })}
            />
          </mesh>

          {/* 6 Mini Cylindrical Warm-Sandbox Canisters with Emerald Ready Rings */}
          {CAROUSEL_ANGLES.map((ang, idx) => {
            const cx = Math.cos(ang) * 0.68;
            const cz = Math.sin(ang) * 0.68;
            return (
              <group key={idx} position={[cx, 0.09, cz]} {...interaction}>
                {/* Brushed canister socket collar */}
                <mesh position={[0, 0.04, 0]}>
                  <cylinderGeometry args={[0.2, 0.22, 0.08, 16]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
                </mesh>
                {/* Warm sandbox barrel */}
                <mesh position={[0, 0.34, 0]} castShadow={!dimmed}>
                  <cylinderGeometry args={[0.175, 0.175, 0.54, 16]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'base', dimmed })} />
                </mesh>
                {/* Frosted sight-glass window sleeve */}
                <mesh position={[0, 0.36, 0]} raycast={() => null}>
                  <cylinderGeometry args={[0.184, 0.184, 0.24, 16]} />
                  <meshPhysicalMaterial
                    {...frostedGlassProps(tokens, { highlighted: true, accentColor: emeraldCol, opacity: 0.4, dimmed })}
                  />
                </mesh>
                {/* Emerald ready status crown torus ring */}
                <mesh position={[0, 0.61, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                  <torusGeometry args={[0.145, 0.026, 10, 20]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, emeraldCol, {
                      active: isHighlighted || scenarioActive,
                      dimmed,
                    })}
                  />
                </mesh>
                {/* Top metallic cap button */}
                <mesh position={[0, 0.63, 0]}>
                  <cylinderGeometry args={[0.09, 0.1, 0.04, 12]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
                </mesh>
              </group>
            );
          })}
        </group>

        {/* Front TryTakeIdle Optical Extraction Gate Arm (solidly mounted on deckTopY) */}
        <group position={[0, 0, 1.32]}>
          <RoundedBox
            args={[0.72, 0.96, 0.26]}
            radius={0.035}
            smoothness={2}
            position={[0, deckTopY + 0.48, 0]}
            castShadow={!dimmed}
            {...interaction}
          >
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </RoundedBox>
          <RoundedBox
            args={[0.56, 0.14, 0.54]}
            radius={0.025}
            smoothness={2}
            position={[0, deckTopY + 0.96, -0.22]}
            castShadow={!dimmed}
          >
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
          </RoundedBox>
          <mesh position={[0, deckTopY + 0.87, -0.34]} raycast={() => null}>
            <boxGeometry args={[0.42, 0.03, 0.12]} />
            <meshStandardMaterial
              ref={scannerMatRef}
              {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted || scenarioActive, dimmed })}
            />
          </mesh>
        </group>
      </group>

      {/* ===================== RIGHT: EASTWARD-AIMED MICROWAVE RING SYNC DISH ===================== */}
      <group position={[1.82, 0, 0.02]}>
        {/* Pedestal base seated flush on deckTopY */}
        <mesh position={[0, deckTopY + 0.12, 0]} castShadow={!dimmed} receiveShadow {...interaction}>
          <cylinderGeometry args={[0.42, 0.48, 0.24, 16]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </mesh>
        {/* Vertical brushed mast */}
        <mesh position={[0, deckTopY + 0.54, 0]} castShadow={!dimmed} {...interaction}>
          <cylinderGeometry args={[0.1, 0.14, 0.64, 14]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
        {/* RF choke collar rings */}
        {[0.38, 0.54].map((ry, idx) => (
          <mesh key={idx} position={[0, deckTopY + ry, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.17, 0.17, 0.045, 16]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
          </mesh>
        ))}

        {/* Eastward-facing (+X) Microwave Sync Ring Antenna Assembly */}
        <group position={[0.12, deckTopY + 0.98, 0]}>
          {/* Outer machined reflector ring facing +X */}
          <mesh rotation={[0, Math.PI / 2, 0]} castShadow={!dimmed} {...interaction}>
            <torusGeometry args={[0.46, 0.052, 14, 36]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'brushed',
                highlighted: isHighlighted,
                accentColor: amberCol,
                dimmed,
              })}
            />
          </mesh>
          {/* Inner glowing Redis sync radiator ring */}
          <mesh rotation={[0, Math.PI / 2, 0]} raycast={() => null}>
            <torusGeometry args={[0.35, 0.026, 12, 32]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, amberCol, {
                active: isHighlighted || scenarioActive || syncActive,
                dimmed,
              })}
            />
          </mesh>
          {/* 4 Radial cross-struts */}
          {DISH_STRUT_ANGLES.map((ang, i) => (
            <mesh
              key={i}
              position={[0, Math.cos(ang) * 0.22, Math.sin(ang) * 0.22]}
              rotation={[ang, 0, 0]}
              raycast={() => null}
            >
              <boxGeometry args={[0.04, 0.42, 0.036]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
          ))}
          {/* Central eastward feed-horn emitter capsule */}
          <mesh position={[0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow={!dimmed}>
            <cylinderGeometry args={[0.075, 0.11, 0.22, 14]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
          </mesh>
          <mesh position={[0.21, 0, 0]} raycast={() => null}>
            <sphereGeometry args={[0.072, 12, 12]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, amberCol, {
                active: true,
                dimmed,
                intensity: syncActive || scenarioActive ? 2.1 : 1.1,
              })}
            />
          </mesh>

          {/* Animated Eastward RF Sync Pulse Rings */}
          <mesh ref={wave1Ref} position={[0.12, 0, 0]} rotation={[0, Math.PI / 2, 0]} raycast={() => null}>
            <torusGeometry args={[0.38, 0.018, 8, 28]} />
            <meshStandardMaterial
              ref={wave1MatRef}
              {...accentEmissiveProps(tokens, amberCol, {
                active: true,
                dimmed,
                transparent: true,
                opacity: 0.4,
              })}
              depthWrite={false}
            />
          </mesh>
          <mesh ref={wave2Ref} position={[0.28, 0, 0]} rotation={[0, Math.PI / 2, 0]} raycast={() => null}>
            <torusGeometry args={[0.38, 0.016, 8, 28]} />
            <meshStandardMaterial
              ref={wave2MatRef}
              {...accentEmissiveProps(tokens, cat.primary, {
                active: true,
                dimmed,
                transparent: true,
                opacity: 0.35,
              })}
              depthWrite={false}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
};

export const ClientPoolConsole: React.FC<ClientPoolConsoleProps> = ({
  syncActive = false,
  ...baseProps
}) => (
  <ArchShell {...baseProps} plinthHeight={0.2} disableLift bevelRadius={0.065}>
    {(state) => (
      <ClientPoolBody
        size={baseProps.size}
        dimmed={Boolean(baseProps.dimmed)}
        scenarioActive={Boolean(baseProps.scenarioActive)}
        syncActive={syncActive}
        state={state}
      />
    )}
  </ArchShell>
);

/* ============================================================================
 * 3. OsbServerPlatformHub (`osb-server`) — Flagship Platform Centerpiece
 *    - Center upper octagonal machined pedestal + rotating 3D OpenSandboxCubeLogo
 *      framed by dual orbital telemetry rings
 *    - Flanking FastAPI concurrency rate-limiter LED bar-graph columns (10 bars each)
 *    - Front-lower 3-Track Physical Runtime Distribution Busbar Manifold
 *      (Docker indigo-blue / Pure K8s emerald / FSB FastPath cyan-amber)
 * ========================================================================== */

export interface OsbServerPlatformHubProps extends BaseModelProps {
  dispatchActive?: boolean;
}

interface OsbServerPlatformBodyProps {
  size: [number, number, number];
  dimmed: boolean;
  scenarioActive: boolean;
  dispatchActive: boolean;
  state: EntityModelState;
}

const BUSBAR_TRACKS: Array<{ id: string; x: number; color: string }> = [
  { id: 'docker', x: -1.65, color: '#6366f1' },
  { id: 'k8s', x: 0.0, color: '#10b981' },
  { id: 'fsb', x: 1.65, color: '#f59e0b' },
];

const OsbServerPlatformBody: React.FC<OsbServerPlatformBodyProps> = ({
  size,
  dimmed,
  scenarioActive,
  dispatchActive,
  state,
}) => {
  const { tokens, cat, isHighlighted, interaction, xrayMode } = state;
  const [w, h, d] = size;
  const deckTopY = -h / 2 + 0.2; // -1.10
  const serviceDeckY = deckTopY + 0.34; // -0.76

  const cubeGroupRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Group>(null);
  const innerRingRef = useRef<THREE.Group>(null);
  const leftBarMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const rightBarMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const busPulseRefs = useRef<Array<THREE.Mesh | null>>([]);

  const animRef = useRef({ dimmed, isHighlighted, scenarioActive, dispatchActive, isDark: tokens.mode === 'dark' });
  animRef.current = { dimmed, isHighlighted, scenarioActive, dispatchActive, isDark: tokens.mode === 'dark' };

  useFrame(({ clock }, delta) => {
    if (isWorkbenchLevel(useAppStore.getState().level)) return;
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act, dispatchActive: disp, isDark } = animRef.current;
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    // Slow dignified rotation of official 3D OpenSandboxCubeLogo
    if (cubeGroupRef.current && !dm) {
      cubeGroupRef.current.rotation.y += dt * (act ? 0.65 : 0.28);
      cubeGroupRef.current.position.y = 0.56 + Math.sin(t * 2.0) * 0.025;
    }

    // Dual counter-rotating orbital telemetry rings
    if (outerRingRef.current && !dm) {
      outerRingRef.current.rotation.y -= dt * (act ? 0.95 : 0.42);
    }
    if (innerRingRef.current && !dm) {
      innerRingRef.current.rotation.z += dt * (act ? 1.1 : 0.52);
    }

    // Animated 10-bar FastAPI concurrency rate-limiter LED columns (left & right)
    const leftLevel = dm
      ? 0
      : (act || disp ? 6.8 : hi ? 5.6 : 4.2) + Math.sin(t * 3.1) * 1.9 + Math.sin(t * 6.7) * 0.7;
    const rightLevel = dm
      ? 0
      : (act || disp ? 7.2 : hi ? 5.8 : 4.4) + Math.cos(t * 2.7 + 0.9) * 1.9 + Math.sin(t * 5.9) * 0.65;

    for (let i = 0; i < 10; i++) {
      const lMat = leftBarMatsRef.current[i];
      if (lMat) {
        const lit = !dm && i < leftLevel;
        lMat.emissiveIntensity = lit ? (isDark ? 1.65 : 0.72) : isDark ? 0.06 : 0.04;
      }
      const rMat = rightBarMatsRef.current[i];
      if (rMat) {
        const lit = !dm && i < rightLevel;
        rMat.emissiveIntensity = lit ? (isDark ? 1.65 : 0.72) : isDark ? 0.06 : 0.04;
      }
    }

    // 3-track busbar dispatch pulses streaming forward toward front terminals
    const speed = act || disp ? 1.25 : hi ? 0.72 : 0.42;
    for (let i = 0; i < 3; i++) {
      const m = busPulseRefs.current[i];
      if (!m) continue;
      m.visible = !dm;
      if (!dm) {
        const p = (t * speed + i * 0.33) % 1;
        m.position.z = 0.46 + p * 1.12;
      }
    }
  });

  const cyanCol = tokens.categories.control.primary;

  return (
    <group>
      {/* ===================== LOWER STEPPED ANODIZED CORE DECK ===================== */}
      <RoundedBox
        args={[w - 0.32, 0.34, d - 0.32]}
        radius={0.055}
        smoothness={3}
        position={[0, deckTopY + 0.17, 0]}
        castShadow={!dimmed}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'base',
            highlighted: isHighlighted,
            accentColor: cat.primary,
            dimmed,
            xray: xrayMode,
          })}
        />
        {isHighlighted && !dimmed && <Edges scale={1.003} threshold={22} color={cat.primary} />}
      </RoundedBox>

      {/* Machined flank heatsink fins along East & West sides */}
      {SERVER_FIN_ZS.map((fz, i) => (
        <React.Fragment key={i}>
          <mesh position={[-w / 2 + 0.11, deckTopY + 0.17, fz]} castShadow={!dimmed}>
            <boxGeometry args={[0.16, 0.24, 0.2]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
          <mesh position={[w / 2 - 0.11, deckTopY + 0.17, fz]} castShadow={!dimmed}>
            <boxGeometry args={[0.16, 0.24, 0.2]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
        </React.Fragment>
      ))}

      {/* ===================== CENTER OCTAGONAL PEDESTAL + 3D OPENSANDBOX CUBE LOGO ===================== */}
      <group position={[0, 0, -0.34]}>
        {/* Lower octagonal base flange seated flush on serviceDeckY */}
        <mesh position={[0, serviceDeckY + 0.14, 0]} castShadow={!dimmed} receiveShadow {...interaction}>
          <cylinderGeometry args={[1.18, 1.32, 0.28, 8]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </mesh>
        {/* Mid translucent frosted-glass telemetry collar */}
        <mesh position={[0, serviceDeckY + 0.38, 0]} castShadow={!dimmed} {...interaction}>
          <cylinderGeometry args={[1.04, 1.12, 0.2, 8]} />
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              highlighted: isHighlighted || scenarioActive,
              accentColor: cyanCol,
              opacity: 0.42,
              dimmed,
            })}
          />
        </mesh>
        {/* Upper brushed octagonal crown table */}
        <mesh position={[0, serviceDeckY + 0.54, 0]} castShadow={!dimmed} {...interaction}>
          <cylinderGeometry args={[0.96, 1.02, 0.12, 8]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
        {/* Glowing octagonal emitter ring */}
        <mesh position={[0, serviceDeckY + 0.61, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <torusGeometry args={[0.78, 0.028, 10, 8]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, cyanCol, { active: isHighlighted || scenarioActive, dimmed })}
          />
        </mesh>
        {/* Central crystal mounting spindle solidly linking pedestal to 3D cube */}
        <mesh position={[0, serviceDeckY + 0.92, 0]} castShadow={!dimmed} {...interaction}>
          <cylinderGeometry args={[0.14, 0.22, 0.58, 8]} />
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, { highlighted: true, accentColor: cyanCol, opacity: 0.52, dimmed })}
          />
        </mesh>

        {/* Slowly Rotating Official 3D OpenSandboxCubeLogo (scale={0.78}) */}
        <group ref={cubeGroupRef} position={[0, 0.56, 0]} {...interaction}>
          <OpenSandboxCubeLogo
            tokens={tokens}
            scale={0.78}
            active={isHighlighted || scenarioActive || dispatchActive}
            dimmed={dimmed}
          />
        </group>

        {/* Outer Horizontal Orbital Telemetry Ring */}
        <group ref={outerRingRef} position={[0, 0.52, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[1.24, 0.028, 12, 48]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[1.19, 0.014, 8, 48]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, cyanCol, { active: isHighlighted || scenarioActive, dimmed })}
            />
          </mesh>
          {[0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].map((ang, i) => (
            <mesh key={i} position={[Math.cos(ang) * 1.24, 0, Math.sin(ang) * 1.24]} raycast={() => null}>
              <sphereGeometry args={[0.055, 10, 10]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, i % 2 === 0 ? cyanCol : '#f59e0b', { active: true, dimmed })}
              />
            </mesh>
          ))}
        </group>

        {/* Inner Canted Orbital Telemetry Ring (fixed tilt wrapper + local spin) */}
        <group position={[0, 0.52, 0]} rotation={[0.42, 0.25, 0]}>
          <group ref={innerRingRef}>
            <mesh raycast={() => null}>
              <torusGeometry args={[1.08, 0.02, 10, 44]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, '#f59e0b', {
                  active: isHighlighted || scenarioActive,
                  dimmed,
                  transparent: true,
                  opacity: 0.85,
                })}
              />
            </mesh>
            {[0, Math.PI].map((ang, i) => (
              <mesh key={i} position={[Math.cos(ang) * 1.08, Math.sin(ang) * 1.08, 0]} raycast={() => null}>
                <sphereGeometry args={[0.046, 10, 10]} />
                <meshStandardMaterial {...accentEmissiveProps(tokens, '#38bdf8', { active: true, dimmed })} />
              </mesh>
            ))}
          </group>
        </group>
      </group>

      {/* ===================== FLANKING FASTAPI CONCURRENCY RATE-LIMITER COLUMNS ===================== */}
      {[
        { x: -2.32, matsRef: leftBarMatsRef },
        { x: 2.32, matsRef: rightBarMatsRef },
      ].map((col, sideIdx) => (
        <group key={sideIdx} position={[col.x, serviceDeckY, -0.34]}>
          {/* Solid base housing flush on serviceDeckY */}
          <RoundedBox
            args={[0.92, 0.16, 1.18]}
            radius={0.035}
            smoothness={2}
            position={[0, 0.08, 0]}
            castShadow={!dimmed}
            {...interaction}
          >
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
          </RoundedBox>

          {/* Left & Right brushed vertical meter chassis rails */}
          {[-0.38, 0.38].map((rx, rIdx) => (
            <RoundedBox
              key={rIdx}
              args={[0.14, 1.66, 0.72]}
              radius={0.03}
              smoothness={2}
              position={[rx, 0.94, 0]}
              castShadow={!dimmed}
              {...interaction}
            >
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </RoundedBox>
          ))}

          {/* Rear dark backplane cavity */}
          <RoundedBox
            args={[0.66, 1.62, 0.5]}
            radius={0.03}
            smoothness={2}
            position={[0, 0.94, -0.06]}
            castShadow={!dimmed}
            {...interaction}
          >
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
          </RoundedBox>

          {/* Top machined cap with status prism */}
          <RoundedBox
            args={[0.96, 0.12, 0.82]}
            radius={0.03}
            smoothness={2}
            position={[0, 1.78, 0]}
            castShadow={!dimmed}
          >
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'base', dimmed })} />
          </RoundedBox>

          {/* 10 Animated LED Rate-Limiter Bar Segments */}
          {RATE_BAR_INDICES.map((barIdx) => {
            const barColor =
              barIdx >= 8
                ? tokens.status.critical
                : barIdx >= 5
                  ? tokens.status.warning
                  : tokens.status.healthy;
            const by = 0.24 + barIdx * 0.148;
            return (
              <mesh key={barIdx} position={[0, by, 0.24]} raycast={() => null}>
                <boxGeometry args={[0.56, 0.092, 0.06]} />
                <meshStandardMaterial
                  ref={(el) => {
                    col.matsRef.current[barIdx] = el;
                  }}
                  {...accentEmissiveProps(tokens, barColor, { active: isHighlighted, dimmed })}
                />
              </mesh>
            );
          })}

          {/* Protective front frosted-glass meter visor */}
          <mesh position={[0, 0.94, 0.31]} raycast={() => null}>
            <planeGeometry args={[0.64, 1.54]} />
            <meshPhysicalMaterial
              {...frostedGlassProps(tokens, { highlighted: isHighlighted, accentColor: cyanCol, opacity: 0.2, dimmed })}
            />
          </mesh>
        </group>
      ))}

      {/* ===================== FRONT-LOWER 3-TRACK RUNTIME DISTRIBUTION BUSBAR MANIFOLD ===================== */}
      <group position={[0, serviceDeckY, 0]}>
        {/* Rear busbar header trunk coupling center pedestal to the 3 distribution tracks */}
        <RoundedBox
          args={[4.2, 0.2, 0.42]}
          radius={0.035}
          smoothness={2}
          position={[0, 0.1, 0.42]}
          castShadow={!dimmed}
          {...interaction}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </RoundedBox>

        {BUSBAR_TRACKS.map((track, idx) => (
          <group key={track.id} position={[track.x, 0, 0]}>
            {/* Heavy copper/gold physical conductor bar */}
            <mesh position={[0, 0.09, 1.06]} castShadow={!dimmed} {...interaction}>
              <boxGeometry args={[0.52, 0.14, 1.18]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })} />
            </mesh>
            {/* Dark insulated clamp saddles */}
            {[0.74, 1.32].map((sz, sIdx) => (
              <mesh key={sIdx} position={[0, 0.11, sz]} castShadow={!dimmed}>
                <boxGeometry args={[0.64, 0.16, 0.12]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
              </mesh>
            ))}
            {/* Luminous runtime-coded optical waveguide strip */}
            <mesh position={[0, 0.175, 1.06]} raycast={() => null}>
              <boxGeometry args={[0.18, 0.032, 1.14]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, track.color, {
                  active: isHighlighted || scenarioActive || dispatchActive,
                  dimmed,
                })}
              />
            </mesh>
            {/* Translucent frosted busbar shroud */}
            <mesh position={[0, 0.21, 1.06]} raycast={() => null}>
              <boxGeometry args={[0.42, 0.045, 1.12]} />
              <meshPhysicalMaterial
                {...frostedGlassProps(tokens, {
                  highlighted: isHighlighted || dispatchActive,
                  accentColor: track.color,
                  opacity: 0.34,
                  dimmed,
                })}
              />
            </mesh>
            {/* Front terminal output lug block */}
            <RoundedBox
              args={[0.74, 0.24, 0.34]}
              radius={0.04}
              smoothness={2}
              position={[0, 0.12, 1.62]}
              castShadow={!dimmed}
              {...interaction}
            >
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'brushed',
                  highlighted: isHighlighted,
                  accentColor: track.color,
                  dimmed,
                })}
              />
            </RoundedBox>
            {/* Terminal dispatch LED jewel */}
            <mesh position={[0, 0.255, 1.62]} raycast={() => null}>
              <cylinderGeometry args={[0.11, 0.12, 0.04, 12]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, track.color, {
                  active: isHighlighted || scenarioActive || dispatchActive,
                  dimmed,
                })}
              />
            </mesh>
            {/* Animated dispatch photon bead gliding along track */}
            <mesh
              ref={(el) => {
                busPulseRefs.current[idx] = el;
              }}
              position={[0, 0.25, 0.8]}
              raycast={() => null}
            >
              <sphereGeometry args={[0.078, 12, 12]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, track.color, { active: true, intensity: 2.15 })}
              />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};

export const OsbServerPlatformHub: React.FC<OsbServerPlatformHubProps> = ({
  dispatchActive = false,
  ...baseProps
}) => (
  <ArchShell {...baseProps} plinthHeight={0.2} disableLift bevelRadius={0.07}>
    {(state) => (
      <OsbServerPlatformBody
        size={baseProps.size}
        dimmed={Boolean(baseProps.dimmed)}
        scenarioActive={Boolean(baseProps.scenarioActive)}
        dispatchActive={dispatchActive}
        state={state}
      />
    )}
  </ArchShell>
);

/* ============================================================================
 * 4. TenantVaultControlUnit (`osb-tenant-vault-cp`)
 *    - Rear: 3 illuminated vertical TenantProvider isolation partition blades
 *      (ConfigMap / File / HTTP) behind frosted security glass
 *    - Top crown: Horizontally spinning golden JWKS ES512 key halo ring
 *      framing a central ShieldRelief Vault SPI core (sanitize_full_revision)
 *    - Front sloped deck: 4 tactile brushed-metal toggle rocker switches
 *      (AgentSandbox / gVisor / Kata / PVC·OSSFS) with individual LEDs
 * ========================================================================== */

export type TenantVaultControlUnitProps = BaseModelProps;

interface TenantVaultBodyProps {
  size: [number, number, number];
  dimmed: boolean;
  scenarioActive: boolean;
  state: EntityModelState;
}

const TenantVaultBody: React.FC<TenantVaultBodyProps> = ({
  size,
  dimmed,
  scenarioActive,
  state,
}) => {
  const { tokens, cat, isHighlighted, interaction, xrayMode } = state;
  const [, h] = size;
  const deckTopY = -h / 2 + 0.2; // -0.70

  const jwksRingRef = useRef<THREE.Group>(null);
  const shieldGroupRef = useRef<THREE.Group>(null);
  const bladeStripRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const rockerLedRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);

  const animRef = useRef({ dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' });
  animRef.current = { dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' };

  useFrame(({ clock }, delta) => {
    if (isWorkbenchLevel(useAppStore.getState().level)) return;
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act, isDark } = animRef.current;
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    // Horizontally spinning golden JWKS ES512 key halo ring (pure Y-axis rotation!)
    if (jwksRingRef.current && !dm) {
      jwksRingRef.current.rotation.y += dt * (act ? 1.25 : hi ? 0.72 : 0.42);
    }

    if (shieldGroupRef.current && !dm) {
      shieldGroupRef.current.rotation.y = Math.sin(t * 1.1) * 0.16;
    }

    for (let i = 0; i < 3; i++) {
      const mat = bladeStripRefs.current[i];
      if (!mat) continue;
      if (dm) {
        mat.emissiveIntensity = 0.05;
      } else {
        const wave = 0.5 + 0.5 * Math.sin(t * (act ? 5.2 : 2.1) - i * 1.4);
        mat.emissiveIntensity = (isDark ? 0.65 : 0.28) + wave * (act ? 1.2 : 0.42);
      }
    }

    for (let i = 0; i < 4; i++) {
      const mat = rockerLedRefs.current[i];
      if (!mat) continue;
      if (dm) {
        mat.emissiveIntensity = 0.05;
      } else {
        const wave = 0.5 + 0.5 * Math.sin(t * (act ? 4.8 : 1.9) + i * 1.1);
        mat.emissiveIntensity = (isDark ? 0.75 : 0.34) + wave * (act ? 1.1 : 0.35);
      }
    }
  });

  const goldCol = tokens.materials.goldContact;

  return (
    <group>
      {/* ===================== REAR: 3 TENANTPROVIDER ISOLATION BLADES BEHIND FROSTED GLASS ===================== */}
      <group position={[0, 0, -0.96]}>
        {/* Partition bay floor cradle flush on deckTopY */}
        <RoundedBox
          args={[2.48, 0.16, 1.26]}
          radius={0.035}
          smoothness={2}
          position={[0, deckTopY + 0.08, 0]}
          castShadow={!dimmed}
          receiveShadow
          {...interaction}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </RoundedBox>

        {/* Outer security frame side walls + rear bulkhead + top header */}
        {[-1.18, 1.18].map((wx, idx) => (
          <RoundedBox
            key={idx}
            args={[0.12, 0.98, 1.14]}
            radius={0.025}
            smoothness={2}
            position={[wx, deckTopY + 0.62, 0]}
            castShadow={!dimmed}
            {...interaction}
          >
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'base',
                highlighted: isHighlighted,
                accentColor: cat.primary,
                dimmed,
                xray: xrayMode,
              })}
            />
          </RoundedBox>
        ))}
        <RoundedBox
          args={[2.46, 0.98, 0.12]}
          radius={0.025}
          smoothness={2}
          position={[0, deckTopY + 0.62, -0.54]}
          castShadow={!dimmed}
          {...interaction}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </RoundedBox>
        <RoundedBox
          args={[2.48, 0.09, 1.18]}
          radius={0.025}
          smoothness={2}
          position={[0, deckTopY + 1.13, 0]}
          castShadow={!dimmed}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </RoundedBox>

        {/* Internal physical isolation divider walls */}
        {[-0.38, 0.38].map((dx, idx) => (
          <mesh key={idx} position={[dx, deckTopY + 0.6, 0]}>
            <boxGeometry args={[0.045, 0.88, 0.96]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
        ))}

        {/* 3 Illuminated Vertical TenantProvider Blades (ConfigMap / File / HTTP) */}
        {TENANT_BLADES.map((tb, idx) => {
          const col = tokens.categories[tb.accent].primary;
          return (
            <group key={tb.id} position={[tb.x, deckTopY + 0.6, -0.02]} {...interaction}>
              <RoundedBox args={[0.42, 0.78, 0.76]} radius={0.03} smoothness={2} castShadow={!dimmed}>
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'base',
                    highlighted: isHighlighted,
                    accentColor: col,
                    dimmed,
                  })}
                />
              </RoundedBox>
              {/* Gold bottom contact foot */}
              <mesh position={[0, -0.41, 0]}>
                <boxGeometry args={[0.3, 0.05, 0.6]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })} />
              </mesh>
              {/* Vertical illuminated tenant isolation indicator spine */}
              <mesh position={[0, 0.02, 0.39]} raycast={() => null}>
                <boxGeometry args={[0.14, 0.62, 0.035]} />
                <meshStandardMaterial
                  ref={(el) => {
                    bladeStripRefs.current[idx] = el;
                  }}
                  {...accentEmissiveProps(tokens, col, {
                    active: isHighlighted || scenarioActive,
                    dimmed,
                  })}
                />
              </mesh>
            </group>
          );
        })}

        {/* Front Frosted Security Glass Shield Pane */}
        <mesh position={[0, deckTopY + 0.62, 0.58]} raycast={() => null}>
          <boxGeometry args={[2.26, 0.92, 0.045]} />
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              highlighted: isHighlighted || scenarioActive,
              accentColor: cat.primary,
              opacity: 0.34,
              dimmed,
            })}
          />
          {isHighlighted && !dimmed && <Edges scale={1.005} threshold={20} color={cat.primary} />}
        </mesh>
      </group>

      {/* ===================== CENTER CROWN: SPINNING GOLDEN JWKS HALO + SHIELD VAULT SPI CORE ===================== */}
      <group position={[0, 0, 0.14]}>
        {/* Solid machined security turret column rising cleanly above rear partition bay (zero floating, zero clip!) */}
        <mesh position={[0, deckTopY + 0.54, 0]} castShadow={!dimmed} receiveShadow {...interaction}>
          <cylinderGeometry args={[0.38, 0.52, 1.08, 8]} />
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: cat.primary,
              dimmed,
            })}
          />
        </mesh>
        {/* Brushed turret collar */}
        <mesh position={[0, deckTopY + 1.1, 0]} castShadow={!dimmed}>
          <cylinderGeometry args={[0.42, 0.4, 0.08, 8]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
        {/* Dark shield plinth boss */}
        <mesh position={[0, deckTopY + 1.19, 0]} castShadow={!dimmed} {...interaction}>
          <cylinderGeometry args={[0.26, 0.32, 0.14, 8]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </mesh>

        {/* Central ShieldRelief Vault SPI Core (`sanitize_full_revision`) */}
        <group ref={shieldGroupRef} position={[0, deckTopY + 1.5, 0]} {...interaction}>
          <ShieldRelief
            tokens={tokens}
            color={cat.primary}
            scale={0.76}
            active={isHighlighted || scenarioActive}
            dimmed={dimmed}
          />
        </group>

        {/* Horizontally Spinning Golden JWKS ES512 Key Halo Ring (strictly above rear cage top y=+0.48!) */}
        <group ref={jwksRingRef} position={[0, deckTopY + 1.44, 0]}>
          {/* Main horizontal golden torus halo */}
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow={!dimmed} raycast={() => null}>
            <torusGeometry args={[0.68, 0.042, 14, 40]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'gold',
                highlighted: isHighlighted || scenarioActive,
                accentColor: goldCol,
                dimmed,
              })}
            />
          </mesh>
          {/* Glowing inner ES512 crypto pulse ring */}
          <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.6, 0.016, 8, 36]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, goldCol, {
                active: isHighlighted || scenarioActive,
                dimmed,
              })}
            />
          </mesh>
          {/* 6 Radial golden key-tooth nodules on JWKS ring */}
          {JWKS_NODE_ANGLES.map((ang, i) => (
            <mesh
              key={i}
              position={[Math.cos(ang) * 0.73, 0, Math.sin(ang) * 0.73]}
              rotation={[0, -ang, 0]}
              raycast={() => null}
            >
              <boxGeometry args={[0.1, 0.06, 0.07]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, goldCol, {
                  active: isHighlighted || scenarioActive,
                  dimmed,
                })}
              />
            </mesh>
          ))}
        </group>
      </group>

      {/* ===================== FRONT SLOPED DECK: 4 TACTILE ROCKER TOGGLE SWITCHES ===================== */}
      <group position={[0, deckTopY + 0.24, 1.18]}>
        {/* Solid wedge console base seated flush on deckTopY */}
        <RoundedBox
          args={[2.46, 0.36, 0.94]}
          radius={0.04}
          smoothness={2}
          position={[0, -0.06, 0]}
          castShadow={!dimmed}
          receiveShadow
          {...interaction}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'base', dimmed })} />
        </RoundedBox>

        {/* Sloped Switch Faceplate */}
        <group position={[0, 0.14, 0.04]} rotation={[0.26, 0, 0]}>
          <RoundedBox args={[2.34, 0.08, 0.84]} radius={0.025} smoothness={2} castShadow={!dimmed}>
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
          </RoundedBox>

          {/* 4 Tactile Brushed-Metal Rocker Toggle Switches (AgentSandbox / gVisor / Kata / PVC·OSSFS) */}
          {ROCKER_SWITCHES.map((sw, idx) => {
            const ledCol = sw.ledKind === 'healthy' ? tokens.status.healthy : tokens.status.warning;
            return (
              <group key={sw.id} position={[sw.x, 0.05, 0.04]} {...interaction}>
                {/* Recessed switch bezel guard */}
                <mesh position={[0, 0.02, 0.06]} castShadow={!dimmed}>
                  <boxGeometry args={[0.42, 0.06, 0.44]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
                </mesh>
                {/* Tactile tilted brushed-metal rocker paddle */}
                <mesh position={[0, 0.11, 0.06]} rotation={[sw.tilt, 0, 0]} castShadow={!dimmed}>
                  <boxGeometry args={[0.26, 0.16, 0.3]} />
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, {
                      variant: 'brushed',
                      highlighted: isHighlighted,
                      accentColor: ledCol,
                      dimmed,
                    })}
                  />
                </mesh>
                {/* Individual status LED jewel above each rocker */}
                <mesh position={[0, 0.045, -0.26]} raycast={() => null}>
                  <cylinderGeometry args={[0.068, 0.075, 0.045, 14]} />
                  <meshStandardMaterial
                    ref={(el) => {
                      rockerLedRefs.current[idx] = el;
                    }}
                    {...accentEmissiveProps(tokens, ledCol, {
                      active: isHighlighted || scenarioActive,
                      dimmed,
                    })}
                  />
                </mesh>
              </group>
            );
          })}
        </group>
      </group>
    </group>
  );
};

export const TenantVaultControlUnit: React.FC<TenantVaultControlUnitProps> = (baseProps) => (
  <ArchShell {...baseProps} plinthHeight={0.2} disableLift bevelRadius={0.065}>
    {(state) => (
      <TenantVaultBody
        size={baseProps.size}
        dimmed={Boolean(baseProps.dimmed)}
        scenarioActive={Boolean(baseProps.scenarioActive)}
        state={state}
      />
    )}
  </ArchShell>
);

/* ============================================================================
 * 5. StateBusStorageRig (`osb-state-bus`)
 *    Twin-engine storage rig:
 *    - Front half: Redis high-speed twin crimson-ribbed cylinders +
 *      horizontally oscillating IdlePauseSweeper radar arm + pulsing renew:intent halo
 *    - Rear half: PostgreSQL 3-tier stacked cylindrical database discs separated by
 *      glowing cyan data rings and bound by 3 vertical brushed gold tie rods
 * ========================================================================== */

export interface StateBusStorageRigProps extends BaseModelProps {
  sweeperActive?: boolean;
}

interface StateBusBodyProps {
  size: [number, number, number];
  dimmed: boolean;
  scenarioActive: boolean;
  sweeperActive: boolean;
  state: EntityModelState;
}

const StateBusBody: React.FC<StateBusBodyProps> = ({
  size,
  dimmed,
  scenarioActive,
  sweeperActive,
  state,
}) => {
  const { tokens, cat, isHighlighted, interaction, xrayMode } = state;
  const [, h] = size;
  const deckTopY = -h / 2 + 0.2; // -0.70

  const sweeperArmRef = useRef<THREE.Group>(null);
  const renewHaloMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const pgRingMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const redisSlitMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);

  const animRef = useRef({ dimmed, isHighlighted, scenarioActive, sweeperActive, isDark: tokens.mode === 'dark' });
  animRef.current = { dimmed, isHighlighted, scenarioActive, sweeperActive, isDark: tokens.mode === 'dark' };

  useFrame(({ clock }) => {
    if (isWorkbenchLevel(useAppStore.getState().level)) return;
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act, sweeperActive: swp, isDark } = animRef.current;
    const t = clock.getElapsedTime();

    // Horizontally oscillating IdlePauseSweeper radar sweep arm atop Redis twin drums
    if (sweeperArmRef.current && !dm) {
      const freq = act || swp ? 2.8 : hi ? 1.5 : 0.85;
      sweeperArmRef.current.rotation.y = Math.sin(t * freq) * 1.18;
    }

    // Pulsing renew:intent horizontal torus halo
    if (renewHaloMatRef.current) {
      const base = isDark ? 0.85 : 0.36;
      renewHaloMatRef.current.emissiveIntensity = dm
        ? 0.05
        : act || swp
          ? base * 2.1 + Math.sin(t * 5.6) * 0.55
          : base + Math.sin(t * 2.1) * 0.2;
    }

    // PostgreSQL glowing cyan platter data rings
    for (let i = 0; i < 3; i++) {
      const mat = pgRingMatsRef.current[i];
      if (!mat) continue;
      if (dm) {
        mat.emissiveIntensity = 0.05;
      } else {
        const wave = 0.5 + 0.5 * Math.sin(t * (act ? 4.8 : 2.0) - i * 1.2);
        mat.emissiveIntensity = (isDark ? 0.65 : 0.3) + wave * (act ? 1.15 : 0.35);
      }
    }

    // Redis high-speed memory drum slit pulse
    for (let i = 0; i < 2; i++) {
      const mat = redisSlitMatsRef.current[i];
      if (!mat) continue;
      if (dm) {
        mat.emissiveIntensity = 0.05;
      } else {
        const wave = 0.5 + 0.5 * Math.sin(t * (act || swp ? 6.4 : 2.6) + i * Math.PI);
        mat.emissiveIntensity = (isDark ? 0.78 : 0.35) + wave * (act || swp ? 1.2 : 0.4);
      }
    }
  });

  const redisCrimson = tokens.categories.security.primary;
  const pgCyan = tokens.categories.control.primary;
  const renewAmber = cat.primary;

  return (
    <group>
      {/* Central floor-mounted brushed busbar coupling Redis (front) <-> PostgreSQL (rear) */}
      <RoundedBox
        args={[0.56, 0.16, 1.32]}
        radius={0.03}
        smoothness={2}
        position={[0, deckTopY + 0.08, 0.02]}
        castShadow={!dimmed}
        {...interaction}
      >
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
      </RoundedBox>
      <mesh position={[0, deckTopY + 0.175, 0.02]} raycast={() => null}>
        <boxGeometry args={[0.14, 0.024, 1.16]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, renewAmber, { active: isHighlighted || scenarioActive, dimmed })}
        />
      </mesh>

      {/* ===================== FRONT HALF: REDIS HIGH-SPEED TWIN CYLINDERS + IDLEPAUSESWEEPER ===================== */}
      <group position={[0, 0, 0.9]}>
        {/* Shared Redis twin-drum manifold cradle flush on deckTopY */}
        <RoundedBox
          args={[2.38, 0.18, 1.38]}
          radius={0.04}
          smoothness={2}
          position={[0, deckTopY + 0.09, 0]}
          castShadow={!dimmed}
          receiveShadow
          {...interaction}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </RoundedBox>

        {/* Twin Crimson-Accented Ribbed High-Speed Vertical Memory Drums */}
        {[-0.64, 0.64].map((rx, idx) => (
          <group key={idx} position={[rx, 0, 0]} {...interaction}>
            {/* Core memory drum barrel */}
            <mesh position={[0, deckTopY + 0.66, 0]} castShadow={!dimmed} receiveShadow>
              <cylinderGeometry args={[0.42, 0.44, 0.98, 24]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'base',
                  highlighted: isHighlighted,
                  accentColor: redisCrimson,
                  dimmed,
                  xray: xrayMode,
                })}
              />
            </mesh>
            {/* 4 Machined Crimson Cooling Rib Collars */}
            {REDIS_RIB_YS.map((ry, rIdx) => (
              <mesh key={rIdx} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                <torusGeometry args={[0.445, 0.032, 10, 28]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, redisCrimson, {
                    active: isHighlighted || scenarioActive || sweeperActive,
                    dimmed,
                    intensity: tokens.mode === 'dark' ? 0.95 : 0.4,
                  })}
                />
              </mesh>
            ))}
            {/* Front glowing activity sight slit */}
            <mesh position={[0, deckTopY + 0.66, 0.43]} raycast={() => null}>
              <boxGeometry args={[0.1, 0.72, 0.035]} />
              <meshStandardMaterial
                ref={(el) => {
                  redisSlitMatsRef.current[idx] = el;
                }}
                {...accentEmissiveProps(tokens, redisCrimson, { active: isHighlighted, dimmed })}
              />
            </mesh>
            {/* Brushed top pressure cap */}
            <mesh position={[0, deckTopY + 1.18, 0]} castShadow={!dimmed}>
              <cylinderGeometry args={[0.36, 0.42, 0.08, 24]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
          </group>
        ))}

        {/* Upper Manifold Bridge Bar joining Twin Drums + Supporting IdlePauseSweeper */}
        <RoundedBox
          args={[1.56, 0.12, 0.34]}
          radius={0.03}
          smoothness={2}
          position={[0, deckTopY + 1.24, 0]}
          castShadow={!dimmed}
          {...interaction}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </RoundedBox>

        {/* Pulsing `renew:intent` Horizontal Torus Halo encircling Twin Drums */}
        <mesh
          position={[0, deckTopY + 0.96, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[1.48, 0.74, 1]}
          raycast={() => null}
        >
          <torusGeometry args={[0.78, 0.026, 12, 44]} />
          <meshStandardMaterial
            ref={renewHaloMatRef}
            {...accentEmissiveProps(tokens, renewAmber, {
              active: isHighlighted || scenarioActive || sweeperActive,
              dimmed,
            })}
          />
        </mesh>

        {/* Horizontally Oscillating `IdlePauseSweeper` Radar Sweep Arm on Top */}
        <group position={[0, deckTopY + 1.28, 0]}>
          {/* Turret pivot cap firmly seated on manifold bridge */}
          <mesh position={[0, 0.05, 0]} castShadow={!dimmed} {...interaction}>
            <cylinderGeometry args={[0.15, 0.18, 0.12, 16]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
          </mesh>
          <group ref={sweeperArmRef} position={[0, 0.13, 0]}>
            {/* Sweeper boom arm */}
            <mesh position={[0, 0, 0.42]} castShadow={!dimmed}>
              <boxGeometry args={[0.075, 0.05, 0.88]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
            {/* Glowing amber sweeper head sensor */}
            <mesh position={[0, 0.02, 0.88]} raycast={() => null}>
              <sphereGeometry args={[0.075, 12, 12]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, renewAmber, {
                  active: true,
                  dimmed,
                  intensity: sweeperActive || scenarioActive ? 2.2 : 1.15,
                })}
              />
            </mesh>
            {/* Translucent horizontal radar sweep fan fin */}
            <mesh position={[0, -0.015, 0.44]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
              <circleGeometry args={[0.84, 18, Math.PI * 0.36, Math.PI * 0.28]} />
              <meshStandardMaterial
                color={renewAmber}
                emissive={renewAmber}
                emissiveIntensity={dimmed ? 0.04 : sweeperActive || scenarioActive ? 1.25 : 0.45}
                transparent
                opacity={dimmed ? 0.03 : sweeperActive || scenarioActive ? 0.26 : 0.12}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          </group>
        </group>
      </group>

      {/* ===================== REAR HALF: POSTGRESQL 3-TIER STACKED CYLINDRICAL DISCS ===================== */}
      <group position={[0, 0, -0.88]}>
        {/* Heavy base foot seated flush on deckTopY */}
        <mesh position={[0, deckTopY + 0.1, 0]} castShadow={!dimmed} receiveShadow {...interaction}>
          <cylinderGeometry args={[1.02, 1.08, 0.2, 28]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </mesh>

        {/* Central vertical database spindle core connecting all 3 platters */}
        <mesh position={[0, deckTopY + 0.78, 0]} castShadow={!dimmed}>
          <cylinderGeometry args={[0.42, 0.42, 1.28, 20]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </mesh>

        {/* 3 Stacked Beveled Cylindrical Database Platters (LifecycleHistory / Templates / Snapshots) */}
        {PG_TIER_YS.map((ty, idx) => (
          <group key={idx} position={[0, ty, 0]} {...interaction}>
            <mesh castShadow={!dimmed} receiveShadow>
              <cylinderGeometry args={[0.92, 0.96, 0.23, 30]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'base',
                  highlighted: isHighlighted,
                  accentColor: pgCyan,
                  dimmed,
                  xray: xrayMode,
                })}
              />
            </mesh>
            {/* Top brushed bevel collar */}
            <mesh position={[0, 0.125, 0]}>
              <cylinderGeometry args={[0.84, 0.91, 0.04, 30]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
            {/* Glowing cyan inter-tier data ring */}
            <mesh position={[0, 0.165, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
              <torusGeometry args={[0.84, 0.028, 10, 36]} />
              <meshStandardMaterial
                ref={(el) => {
                  pgRingMatsRef.current[idx] = el;
                }}
                {...accentEmissiveProps(tokens, pgCyan, {
                  active: isHighlighted || scenarioActive,
                  dimmed,
                })}
              />
            </mesh>
          </group>
        ))}

        {/* 3 Vertical Brushed Gold Data-Bus Tie Rods binding the 3 PostgreSQL Platters */}
        {PG_ROD_ANGLES.map((ang, idx) => {
          const gx = Math.cos(ang) * 0.99;
          const gz = Math.sin(ang) * 0.99;
          return (
            <group key={idx} position={[gx, deckTopY + 0.72, gz]}>
              <mesh castShadow={!dimmed}>
                <cylinderGeometry args={[0.042, 0.042, 1.32, 10]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })} />
              </mesh>
              {/* Top & bottom hex locknut collars */}
              <mesh position={[0, 0.67, 0]}>
                <cylinderGeometry args={[0.072, 0.072, 0.06, 6]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })} />
              </mesh>
              <mesh position={[0, -0.62, 0]}>
                <cylinderGeometry args={[0.075, 0.075, 0.08, 6]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
};

export const StateBusStorageRig: React.FC<StateBusStorageRigProps> = ({
  sweeperActive = false,
  ...baseProps
}) => (
  <ArchShell {...baseProps} plinthHeight={0.2} disableLift bevelRadius={0.065}>
    {(state) => (
      <StateBusBody
        size={baseProps.size}
        dimmed={Boolean(baseProps.dimmed)}
        scenarioActive={Boolean(baseProps.scenarioActive)}
        sweeperActive={sweeperActive}
        state={state}
      />
    )}
  </ArchShell>
);

/* ============================================================================
 * 6. IngressDissectedBay (`osb-ingress`)
 *    Dissected 3-stage intelligent gateway:
 *    - Front: Chamfered f1. verification portal archway + scanning laser curtain
 *      + bright crimson physical `/internal/init 403` security barrier arm + warning beacon
 *    - Center: Wake-on-Access Parking Matrix (4x3 frosted-glass slot pillars)
 *      converging into taller central `flight` single-flight merge tower with rising pulse
 *    - Rear: Twin upright cylindrical telemetry emitters (`Activity 5s` & `RenewIntent 60s`)
 *      with westward-pointing dish rings aimed at StateBusStorageRig
 * ========================================================================== */

export interface IngressDissectedBayProps extends BaseModelProps {
  wakeActive?: boolean;
}

interface IngressDissectedBodyProps {
  size: [number, number, number];
  dimmed: boolean;
  scenarioActive: boolean;
  wakeActive: boolean;
  state: EntityModelState;
}

const IngressDissectedBody: React.FC<IngressDissectedBodyProps> = ({
  size,
  dimmed,
  scenarioActive,
  wakeActive,
  state,
}) => {
  const { tokens, cat, isHighlighted, interaction, xrayMode } = state;
  const [, h] = size;
  const deckTopY = -h / 2 + 0.2; // -0.95

  const laserBeamRef = useRef<THREE.Mesh>(null);
  const curtainMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const beacon403MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const barrierArmRef = useRef<THREE.Group>(null);
  const flightWaveRef = useRef<THREE.Mesh>(null);
  const flightWaveMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const slotCoreMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const activityLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const renewLedRef = useRef<THREE.MeshStandardMaterial>(null);

  const animRef = useRef({ dimmed, isHighlighted, scenarioActive, wakeActive, isDark: tokens.mode === 'dark' });
  animRef.current = { dimmed, isHighlighted, scenarioActive, wakeActive, isDark: tokens.mode === 'dark' };

  useFrame(({ clock }) => {
    if (isWorkbenchLevel(useAppStore.getState().level)) return;
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act, wakeActive: wk, isDark } = animRef.current;
    const t = clock.getElapsedTime();
    const hot = act || wk;

    // Sweeping laser scan beam inside f1. verification portal archway
    if (laserBeamRef.current) {
      laserBeamRef.current.visible = !dm;
      if (!dm) {
        const portalCenterY = deckTopY + 0.74;
        laserBeamRef.current.position.y = portalCenterY + Math.sin(t * (hot ? 3.8 : 1.4)) * 0.56;
      }
    }
    if (curtainMatRef.current) {
      curtainMatRef.current.opacity = dm ? 0.03 : hot ? 0.24 + Math.sin(t * 6.0) * 0.06 : 0.13;
    }

    // Crimson /internal/init 403 warning beacon strobe + subtle mechanical barrier tension
    if (beacon403MatRef.current) {
      beacon403MatRef.current.emissiveIntensity = dm
        ? 0.06
        : hot
          ? 1.85 + Math.sin(t * 9.0) * 0.85
          : 1.05 + Math.sin(t * 3.5) * 0.35;
    }
    if (barrierArmRef.current && !dm) {
      barrierArmRef.current.rotation.z = Math.sin(t * (hot ? 4.5 : 1.2)) * 0.035;
    }

    // 4x3 Wake-on-Access parking matrix wave converging inward
    for (let i = 0; i < PARKING_MATRIX_CELLS.length; i++) {
      const mat = slotCoreMatsRef.current[i];
      if (!mat) continue;
      if (dm) {
        mat.emissiveIntensity = 0.04;
      } else {
        const wave = 0.5 + 0.5 * Math.sin(t * (hot ? 5.2 : 1.9) - PARKING_MATRIX_CELLS[i].phase);
        mat.emissiveIntensity = (isDark ? 0.45 : 0.22) + wave * (hot ? 1.35 : 0.45);
      }
    }

    // Central `flight` single-flight merge tower rising vertical wave ring
    if (flightWaveRef.current && flightWaveMatRef.current) {
      if (dm) {
        flightWaveRef.current.visible = false;
      } else {
        flightWaveRef.current.visible = true;
        const p = (t * (hot ? 1.15 : 0.48)) % 1;
        flightWaveRef.current.position.y = deckTopY + 0.22 + p * 1.56;
        const s = 0.88 + Math.sin(p * Math.PI) * 0.26;
        flightWaveRef.current.scale.set(s, s, 1);
        flightWaveMatRef.current.opacity = Math.sin(p * Math.PI) * (hot ? 0.92 : 0.55);
      }
    }

    // Rear dual telemetry emitters (Activity 5s fast cadence vs RenewIntent 60s throttle cadence)
    if (activityLedRef.current) {
      activityLedRef.current.emissiveIntensity = dm
        ? 0.05
        : (hot ? 1.35 : 0.65) + Math.max(0, Math.sin(t * 4.5)) * (hot ? 1.0 : 0.45);
    }
    if (renewLedRef.current) {
      renewLedRef.current.emissiveIntensity = dm
        ? 0.05
        : (hot ? 1.25 : 0.55) + Math.max(0, Math.sin(t * 1.4)) * (hot ? 0.95 : 0.35);
    }
  });

  const laserCol = tokens.categories.control.primary;
  const crimsonCol = tokens.status.critical;
  const amberCol = tokens.categories.storage.primary;

  return (
    <group>
      {/* ===================== FRONT STAGE: f1. VERIFICATION PORTAL + /internal/init 403 BARRIER ===================== */}
      <group position={[0, 0, 1.28]}>
        {/* Flush threshold strip connecting portal piers */}
        <mesh position={[0, deckTopY + 0.03, 0]} receiveShadow {...interaction}>
          <boxGeometry args={[3.4, 0.06, 0.54]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </mesh>

        {/* Twin Chamfered Portal Archway Pillars */}
        {[-1.56, 1.56].map((px, idx) => (
          <group key={idx} position={[px, 0, 0]}>
            <RoundedBox
              args={[0.48, 1.54, 0.58]}
              radius={0.045}
              smoothness={2}
              position={[0, deckTopY + 0.77, 0]}
              castShadow={!dimmed}
              receiveShadow
              {...interaction}
            >
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'base',
                  highlighted: isHighlighted,
                  accentColor: cat.primary,
                  dimmed,
                  xray: xrayMode,
                })}
              />
              {isHighlighted && !dimmed && <Edges scale={1.004} threshold={22} color={cat.primary} />}
            </RoundedBox>
            {/* Inner vertical laser slit */}
            <mesh position={[idx === 0 ? 0.25 : -0.25, deckTopY + 0.77, 0]} raycast={() => null}>
              <boxGeometry args={[0.024, 1.28, 0.08]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, laserCol, { active: isHighlighted || wakeActive, dimmed })}
              />
            </mesh>
          </group>
        ))}

        {/* Overhead Verification Lintel Gantry */}
        <RoundedBox
          args={[3.72, 0.32, 0.66]}
          radius={0.055}
          smoothness={3}
          position={[0, deckTopY + 1.62, 0]}
          castShadow={!dimmed}
          receiveShadow
          {...interaction}
        >
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: 'base',
              highlighted: isHighlighted,
              accentColor: cat.primary,
              dimmed,
            })}
          />
        </RoundedBox>
        {/* Lintel front visor & f1. center beacon */}
        <mesh position={[0, deckTopY + 1.62, 0.32]}>
          <boxGeometry args={[3.04, 0.18, 0.04]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </mesh>
        <mesh position={[0, deckTopY + 1.62, 0.35]} rotation={[0, 0, Math.PI / 4]} raycast={() => null}>
          <boxGeometry args={[0.13, 0.13, 0.03]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, laserCol, { active: isHighlighted || wakeActive, dimmed })}
          />
        </mesh>
        {[-0.92, -0.58, 0.58, 0.92].map((cx, idx) => (
          <mesh key={idx} position={[cx, deckTopY + 1.62, 0.35]} raycast={() => null}>
            <boxGeometry args={[0.18, 0.055, 0.022]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, laserCol, { active: isHighlighted || wakeActive, dimmed })}
            />
          </mesh>
        ))}

        {/* Translucent Cyan f1. Scanning Laser Curtain + Sweeping Laser Beam */}
        <mesh position={[0, deckTopY + 0.76, 0]} raycast={() => null}>
          <planeGeometry args={[2.6, 1.38]} />
          <meshStandardMaterial
            ref={curtainMatRef}
            color={laserCol}
            emissive={laserCol}
            emissiveIntensity={dimmed ? 0.04 : wakeActive || scenarioActive ? 1.25 : 0.6}
            transparent
            opacity={dimmed ? 0.03 : 0.14}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh
          ref={laserBeamRef}
          position={[0, deckTopY + 0.74, 0]}
          rotation={[0, 0, Math.PI / 2]}
          raycast={() => null}
        >
          <cylinderGeometry args={[0.024, 0.024, 2.58, 10]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, '#67e8f9', {
              active: true,
              intensity: wakeActive || scenarioActive ? 2.4 : 1.3,
            })}
          />
        </mesh>

        {/* Bright Crimson `/internal/init 403` Physical Security Barrier Post, Arm & Warning Beacon */}
        <group position={[2.08, 0, 0.24]}>
          {/* Solid barrier actuator bollard flush on deckTopY */}
          <RoundedBox
            args={[0.42, 0.86, 0.42]}
            radius={0.04}
            smoothness={2}
            position={[0, deckTopY + 0.43, 0]}
            castShadow={!dimmed}
            {...interaction}
          >
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'dark',
                highlighted: isHighlighted,
                accentColor: crimsonCol,
                dimmed,
              })}
            />
          </RoundedBox>
          {/* Crimson warning beacon dome atop bollard */}
          <mesh position={[0, deckTopY + 0.94, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.12, 0.14, 0.16, 16]} />
            <meshStandardMaterial
              ref={beacon403MatRef}
              {...accentEmissiveProps(tokens, crimsonCol, { active: true, dimmed })}
            />
          </mesh>
          {/* Physical Crimson Striped 403 Security Barrier Arm extending horizontally across front approach */}
          <group ref={barrierArmRef} position={[-0.14, deckTopY + 0.66, 0.12]}>
            <mesh position={[-0.78, 0, 0]} castShadow={!dimmed} {...interaction}>
              <boxGeometry args={[1.64, 0.11, 0.075]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, crimsonCol, {
                  active: isHighlighted || scenarioActive || wakeActive,
                  dimmed,
                  intensity: tokens.mode === 'dark' ? 1.15 : 0.48,
                })}
              />
            </mesh>
            {/* High-contrast machined warning bands along crimson barrier arm */}
            {BARRIER_STRIPES.map((sx, sIdx) => (
              <mesh key={sIdx} position={[-0.78 + sx, 0, 0.004]} raycast={() => null}>
                <boxGeometry args={[0.11, 0.116, 0.082]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
              </mesh>
            ))}
          </group>
        </group>
      </group>

      {/* ===================== CENTER STAGE: 4x3 WAKE PARKING MATRIX + CENTRAL FLIGHT MERGE TOWER ===================== */}
      <group position={[0, 0, -0.05]}>
        {/* Embedded PCB parking base pad flush on deckTopY */}
        <RoundedBox
          args={[4.28, 0.12, 1.56]}
          radius={0.03}
          smoothness={2}
          position={[0, deckTopY + 0.06, 0]}
          receiveShadow
          {...interaction}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'pcb', dimmed })} />
        </RoundedBox>

        {/* 12 Frosted-Glass Parking Slot Pillars (4x3 grid: parkingLot=1024) */}
        {PARKING_MATRIX_CELLS.map((cell, idx) => (
          <group key={idx} position={[cell.x, deckTopY + 0.12, cell.z]} {...interaction}>
            <mesh position={[0, 0.04, 0]}>
              <cylinderGeometry args={[0.17, 0.19, 0.08, 6]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
            </mesh>
            {/* Translucent frosted-glass parking slot pillar */}
            <mesh position={[0, 0.38, 0]} castShadow={!dimmed}>
              <cylinderGeometry args={[0.145, 0.145, 0.62, 6]} />
              <meshPhysicalMaterial
                {...frostedGlassProps(tokens, {
                  highlighted: isHighlighted || wakeActive,
                  accentColor: cat.primary,
                  opacity: 0.36,
                  dimmed,
                })}
              />
            </mesh>
            {/* Luminous internal occupancy light core */}
            <mesh position={[0, 0.38, 0]} raycast={() => null}>
              <cylinderGeometry args={[0.068, 0.068, 0.54, 6]} />
              <meshStandardMaterial
                ref={(el) => {
                  slotCoreMatsRef.current[idx] = el;
                }}
                {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted, dimmed })}
              />
            </mesh>
            {/* Brushed slot cap */}
            <mesh position={[0, 0.71, 0]}>
              <cylinderGeometry args={[0.13, 0.15, 0.045, 6]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
          </group>
        ))}

        {/* Floor optical merge buses feeding Left & Right Parking Wings into Central `flight` Tower */}
        {[-0.78, 0.78].map((bx, idx) => (
          <mesh key={idx} position={[bx, deckTopY + 0.14, 0]} raycast={() => null}>
            <boxGeometry args={[0.72, 0.035, 0.12]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, laserCol, { active: isHighlighted || wakeActive, dimmed })}
            />
          </mesh>
        ))}

        {/* Taller Central `flight` Single-Flight Merge Tower */}
        <group position={[0, 0, 0]}>
          {/* Machined hexagonal tower base */}
          <mesh position={[0, deckTopY + 0.22, 0]} castShadow={!dimmed} {...interaction}>
            <cylinderGeometry args={[0.42, 0.48, 0.24, 6]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
          </mesh>
          {/* Tall frosted optical condenser shaft */}
          <mesh position={[0, deckTopY + 1.04, 0]} castShadow={!dimmed} {...interaction}>
            <cylinderGeometry args={[0.26, 0.32, 1.44, 6]} />
            <meshPhysicalMaterial
              {...frostedGlassProps(tokens, {
                highlighted: isHighlighted || wakeActive,
                accentColor: laserCol,
                opacity: 0.44,
                dimmed,
              })}
            />
          </mesh>
          {/* Inner glowing single-flight core rod */}
          <mesh position={[0, deckTopY + 1.04, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.11, 0.11, 1.38, 8]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, laserCol, {
                active: isHighlighted || scenarioActive || wakeActive,
                dimmed,
              })}
            />
          </mesh>
          {/* 3 Brushed radial collector fins around tower */}
          {TRIPOD_ANGLES.map((ang, idx) => (
            <mesh
              key={idx}
              position={[Math.cos(ang) * 0.32, deckTopY + 0.92, Math.sin(ang) * 0.32]}
              rotation={[0, -ang, 0]}
              castShadow={!dimmed}
            >
              <boxGeometry args={[0.16, 1.24, 0.045]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
          ))}
          {/* Tower crown cap & pulsing crystal emitter */}
          <mesh position={[0, deckTopY + 1.82, 0]} castShadow={!dimmed}>
            <cylinderGeometry args={[0.32, 0.28, 0.14, 6]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
          <mesh position={[0, deckTopY + 1.98, 0]} raycast={() => null}>
            <octahedronGeometry args={[0.15, 0]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, '#67e8f9', {
                active: true,
                dimmed,
                intensity: wakeActive || scenarioActive ? 2.2 : 1.15,
              })}
            />
          </mesh>

          {/* Animated Rising Vertical Single-Flight Merge Wave Ring */}
          <mesh ref={flightWaveRef} position={[0, deckTopY + 0.6, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.38, 0.03, 10, 28]} />
            <meshStandardMaterial
              ref={flightWaveMatRef}
              {...accentEmissiveProps(tokens, laserCol, {
                active: true,
                dimmed,
                transparent: true,
                opacity: 0.7,
              })}
              depthWrite={false}
            />
          </mesh>
        </group>
      </group>

      {/* ===================== REAR STAGE: TWIN TELEMETRY EMITTERS POINTING WEST TO STATE BUS ===================== */}
      {[
        { x: -1.32, color: laserCol, ledRef: activityLedRef }, // Activity 5s Coalesce
        { x: 1.32, color: amberCol, ledRef: renewLedRef }, // RenewIntent 60s Throttle
      ].map((em, idx) => (
        <group key={idx} position={[em.x, 0, -1.32]}>
          {/* Upright cylindrical emitter base seated flush on deckTopY */}
          <mesh position={[0, deckTopY + 0.14, 0]} castShadow={!dimmed} receiveShadow {...interaction}>
            <cylinderGeometry args={[0.34, 0.4, 0.28, 18]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
          </mesh>
          {/* Cylindrical emitter column */}
          <mesh position={[0, deckTopY + 0.68, 0]} castShadow={!dimmed} {...interaction}>
            <cylinderGeometry args={[0.22, 0.26, 0.84, 18]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'base',
                highlighted: isHighlighted,
                accentColor: em.color,
                dimmed,
              })}
            />
          </mesh>
          {/* Glowing cadence ring around column */}
          <mesh position={[0, deckTopY + 0.72, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.255, 0.026, 10, 24]} />
            <meshStandardMaterial
              ref={em.ledRef}
              {...accentEmissiveProps(tokens, em.color, {
                active: isHighlighted || scenarioActive || wakeActive,
                dimmed,
              })}
            />
          </mesh>
          {/* Westward-aimed (-X) Dish Ring pointing directly toward StateBusStorageRig */}
          <group position={[-0.14, deckTopY + 1.24, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <mesh castShadow={!dimmed} {...interaction}>
              <torusGeometry args={[0.32, 0.038, 12, 28]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
            <mesh raycast={() => null}>
              <torusGeometry args={[0.23, 0.018, 10, 24]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, em.color, {
                  active: isHighlighted || scenarioActive,
                  dimmed,
                })}
              />
            </mesh>
            {/* Feed needle pointing along local +Z (= world -X west!) */}
            <mesh position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
              <cylinderGeometry args={[0.03, 0.05, 0.22, 10]} />
              <meshStandardMaterial {...accentEmissiveProps(tokens, em.color, { active: true, dimmed })} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
};

export const IngressDissectedBay: React.FC<IngressDissectedBayProps> = ({
  wakeActive = false,
  ...baseProps
}) => (
  <ArchShell {...baseProps} plinthHeight={0.2} disableLift bevelRadius={0.07}>
    {(state) => (
      <IngressDissectedBody
        size={baseProps.size}
        dimmed={Boolean(baseProps.dimmed)}
        scenarioActive={Boolean(baseProps.scenarioActive)}
        wakeActive={wakeActive}
        state={state}
      />
    )}
  </ArchShell>
);

/* ============================================================================
 * 7. NodeAgentPipelineRig (`osb-nodeagent`)
 *    3-stage industrial collection assembly:
 *    - Left stage: 3 distinct intake collectors side-by-side:
 *      CRI Logs cyan flared cone funnel, eBPF Syscalls purple multi-turn induction
 *      coil + ringbuf torus, VM Console emerald serial conduit nozzle
 *    - Center stage: Translucent frosted-glass horizontal tumbling Pipeline 256MiB
 *      processor drum (spinning internal baffles) + upright bbolt state.DB canister
 *    - Right stage: Precision LatheGeometry parabolic OSS Sink archive dish
 *      (disposed cleanly in useEffect!) tilted upward & aimed diagonally northwest
 *      back toward EcosystemGatewayHub (Console BFF)
 * ========================================================================== */

export interface NodeAgentPipelineRigProps extends BaseModelProps {
  archiveActive?: boolean;
}

interface NodeAgentPipelineBodyProps {
  size: [number, number, number];
  dimmed: boolean;
  scenarioActive: boolean;
  archiveActive: boolean;
  state: EntityModelState;
}

const NodeAgentPipelineBody: React.FC<NodeAgentPipelineBodyProps> = ({
  size,
  dimmed,
  scenarioActive,
  archiveActive,
  state,
}) => {
  const { tokens, cat, isHighlighted, interaction, xrayMode } = state;
  const [, h] = size;
  const deckTopY = -h / 2 + 0.2; // -0.70

  const drumRotorRef = useRef<THREE.Group>(null);
  const ebpfRingRef = useRef<THREE.Mesh>(null);
  const ebpfRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const bboltRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ossFocalMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const animRef = useRef({ dimmed, isHighlighted, scenarioActive, archiveActive, isDark: tokens.mode === 'dark' });
  animRef.current = { dimmed, isHighlighted, scenarioActive, archiveActive, isDark: tokens.mode === 'dark' };

  // Precision double-walled parabolic OSS Sink dish via LatheGeometry (strictly disposed on unmount!)
  const ossDishGeo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    const steps = 12;
    const maxR = 0.66;
    const depth = 0.28;
    // Outer convex parabolic back shell
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      pts.push(new THREE.Vector2(u * maxR, depth * u * u));
    }
    // Machined rim lip
    pts.push(new THREE.Vector2(maxR - 0.028, depth + 0.032));
    // Inner concave parabolic collector surface
    for (let i = steps; i >= 0; i--) {
      const u = i / steps;
      pts.push(new THREE.Vector2(u * (maxR - 0.034), depth * u * u + 0.044));
    }
    return new THREE.LatheGeometry(pts, 32);
  }, []);

  useEffect(() => {
    return () => {
      ossDishGeo.dispose();
    };
  }, [ossDishGeo]);

  useFrame(({ clock }, delta) => {
    if (isWorkbenchLevel(useAppStore.getState().level)) return;
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act, archiveActive: arc, isDark } = animRef.current;
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const hot = act || arc;

    // Horizontal tumbling Pipeline 256MiB drum internal baffles spinning cleanly around X
    if (drumRotorRef.current && !dm) {
      drumRotorRef.current.rotation.x += dt * (hot ? 2.6 : hi ? 1.35 : 0.72);
    }

    // eBPF 1MiB ringbuf torus radial pulse
    if (ebpfRingRef.current && ebpfRingMatRef.current) {
      if (dm) {
        ebpfRingRef.current.scale.set(1, 1, 1);
        ebpfRingMatRef.current.emissiveIntensity = 0.05;
      } else {
        const s = 1.0 + Math.sin(t * (hot ? 5.8 : 2.2)) * 0.075;
        ebpfRingRef.current.scale.set(s, s, 1);
        ebpfRingMatRef.current.emissiveIntensity =
          (isDark ? 0.85 : 0.38) + (0.5 + 0.5 * Math.sin(t * 4.5)) * (hot ? 1.15 : 0.35);
      }
    }

    // bbolt state.DB checkpoint write-sync ring
    if (bboltRingMatRef.current) {
      bboltRingMatRef.current.emissiveIntensity = dm
        ? 0.05
        : (isDark ? 0.75 : 0.35) + (0.5 + 0.5 * Math.sin(t * (hot ? 6.2 : 2.1))) * (hot ? 1.2 : 0.35);
    }

    // Parabolic OSS Sink focal transmitter pulse
    if (ossFocalMatRef.current) {
      ossFocalMatRef.current.emissiveIntensity = dm
        ? 0.05
        : hot
          ? 2.1 + Math.sin(t * 6.5) * 0.55
          : 1.05 + Math.sin(t * 2.2) * 0.25;
    }
  });

  const criCyan = tokens.categories.control.primary;
  const ebpfPurple = tokens.categories.memory.primary;
  const vmEmerald = tokens.categories.vm.primary;
  const bboltAmber = tokens.categories.storage.primary;

  return (
    <group>
      {/* ===================== STAGE 1 (LEFT): 3 DISTINCT INTAKE COLLECTORS + source.Mux ===================== */}
      <group position={[-1.72, 0, 0]}>
        {/* Rear-Left: CRI Logs Cyan Flared Cone Funnel */}
        <group position={[0, 0, -1.04]}>
          <mesh position={[0, deckTopY + 0.14, 0]} castShadow={!dimmed} receiveShadow {...interaction}>
            <cylinderGeometry args={[0.24, 0.3, 0.28, 16]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
          </mesh>
          {/* Flared inverted cone intake hopper */}
          <mesh position={[0, deckTopY + 0.58, 0]} castShadow={!dimmed} {...interaction}>
            <cylinderGeometry args={[0.42, 0.15, 0.62, 22]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'brushed',
                highlighted: isHighlighted,
                accentColor: criCyan,
                dimmed,
              })}
            />
          </mesh>
          {/* Glowing cyan CRI funnel rim torus */}
          <mesh position={[0, deckTopY + 0.9, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.42, 0.032, 10, 28]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, criCyan, {
                active: isHighlighted || scenarioActive || archiveActive,
                dimmed,
              })}
            />
          </mesh>
          {/* Discharge pipe to source.Mux */}
          <mesh position={[0.42, deckTopY + 0.22, 0.38]} rotation={[0, -0.72, Math.PI / 2]}>
            <cylinderGeometry args={[0.06, 0.06, 0.92, 10]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
        </group>

        {/* Center-Left: eBPF Syscalls Purple Multi-Turn Induction Coil + 1MiB ringbuf Torus */}
        <group position={[0, 0, 0]}>
          <mesh position={[0, deckTopY + 0.12, 0]} castShadow={!dimmed} receiveShadow {...interaction}>
            <cylinderGeometry args={[0.32, 0.38, 0.24, 18]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
          </mesh>
          {/* Central vertical ferrite probe core */}
          <mesh position={[0, deckTopY + 0.58, 0]} castShadow={!dimmed} {...interaction}>
            <cylinderGeometry args={[0.14, 0.16, 0.78, 16]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
          {/* 4 Stacked Purple Multi-Turn Induction Coil Windings */}
          {EBPF_COIL_YS.map((cy, i) => (
            <mesh key={i} position={[0, cy, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow={!dimmed}>
              <torusGeometry args={[0.25, 0.04, 10, 24]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, ebpfPurple, {
                  active: isHighlighted || scenarioActive,
                  dimmed,
                  intensity: tokens.mode === 'dark' ? 0.9 : 0.38,
                })}
              />
            </mesh>
          ))}
          {/* Pulsing `1MiB ringbuf` Crown Halo Torus */}
          <mesh ref={ebpfRingRef} position={[0, deckTopY + 0.96, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.36, 0.032, 12, 32]} />
            <meshStandardMaterial
              ref={ebpfRingMatRef}
              {...accentEmissiveProps(tokens, ebpfPurple, {
                active: isHighlighted || scenarioActive || archiveActive,
                dimmed,
              })}
            />
          </mesh>
          {/* Discharge pipe to source.Mux */}
          <mesh position={[0.42, deckTopY + 0.24, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.065, 0.065, 0.68, 10]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
        </group>

        {/* Front-Left: VM Console Emerald Serial Conduit Nozzle */}
        <group position={[0, 0, 1.04]}>
          {/* Solid angled manifold housing flush on deckTopY */}
          <RoundedBox
            args={[0.58, 0.46, 0.58]}
            radius={0.04}
            smoothness={2}
            position={[0, deckTopY + 0.23, 0]}
            castShadow={!dimmed}
            receiveShadow
            {...interaction}
          >
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'base', dimmed })} />
          </RoundedBox>
          {/* Tilted dual-flanged serial conduit intake nozzle */}
          <group position={[-0.08, deckTopY + 0.56, 0.06]} rotation={[0.45, 0, 0.48]}>
            <mesh castShadow={!dimmed} {...interaction}>
              <cylinderGeometry args={[0.2, 0.26, 0.48, 16]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
            <mesh position={[0, 0.14, 0]}>
              <cylinderGeometry args={[0.25, 0.25, 0.06, 16]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
            </mesh>
            {/* Glowing emerald serial aperture ring */}
            <mesh position={[0, 0.25, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
              <torusGeometry args={[0.16, 0.032, 10, 20]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, vmEmerald, {
                  active: isHighlighted || scenarioActive || archiveActive,
                  dimmed,
                })}
              />
            </mesh>
          </group>
          {/* Discharge pipe to source.Mux */}
          <mesh position={[0.42, deckTopY + 0.22, -0.38]} rotation={[0, 0.72, Math.PI / 2]}>
            <cylinderGeometry args={[0.06, 0.06, 0.92, 10]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
        </group>

        {/* Compact Vertical `source.Mux` Combiner Manifold + feed pipe into Pipeline drum */}
        <RoundedBox
          args={[0.32, 0.68, 0.88]}
          radius={0.04}
          smoothness={2}
          position={[0.76, deckTopY + 0.34, -0.06]}
          castShadow={!dimmed}
          {...interaction}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </RoundedBox>
        <mesh position={[0.92, deckTopY + 0.54, -0.24]} rotation={[0, 0.55, Math.PI / 2]}>
          <cylinderGeometry args={[0.075, 0.075, 0.42, 12]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
      </group>

      {/* ===================== STAGE 2 (CENTER): 256MiB PIPELINE TUMBLING DRUM + bbolt state.DB ===================== */}
      <group position={[-0.04, 0, 0]}>
        {/* Horizontal Translucent Frosted-Glass Tumbling `Pipeline` 256MiB Processor Drum */}
        <group position={[0, 0, -0.36]}>
          {/* Twin A-Frame Anodized Roller Cradles seated flush on deckTopY */}
          {[-0.64, 0.64].map((cx, idx) => (
            <RoundedBox
              key={idx}
              args={[0.22, 0.78, 1.08]}
              radius={0.035}
              smoothness={2}
              position={[cx, deckTopY + 0.39, 0]}
              castShadow={!dimmed}
              receiveShadow
              {...interaction}
            >
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
            </RoundedBox>
          ))}

          {/* Horizontal Drum Axis at y = deckTopY + 0.68 (-0.02) */}
          <group position={[0, deckTopY + 0.68, 0]}>
            {/* Machined brushed end-cap flanges */}
            {[-0.72, 0.72].map((fx, idx) => (
              <mesh key={idx} position={[fx, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow={!dimmed} {...interaction}>
                <cylinderGeometry args={[0.56, 0.56, 0.12, 24]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
              </mesh>
            ))}

            {/* Translucent Frosted-Glass Horizontal Cylinder Drum Shell */}
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow={!dimmed} {...interaction}>
              <cylinderGeometry args={[0.52, 0.52, 1.34, 24]} />
              <meshPhysicalMaterial
                {...frostedGlassProps(tokens, {
                  highlighted: isHighlighted || scenarioActive || archiveActive,
                  accentColor: cat.primary,
                  opacity: 0.36,
                  dimmed,
                })}
              />
            </mesh>

            {/* Spinning Internal Baffles & Batch Rotor inside Glass Drum */}
            <group ref={drumRotorRef}>
              {/* Central shaft */}
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.1, 0.1, 1.32, 12]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
              </mesh>
              {/* 4 Longitudinal Tumbling Baffle Vanes */}
              {DRUM_BAFFLE_ANGLES.map((ang, idx) => (
                <group key={idx} rotation={[ang, 0, 0]}>
                  <mesh position={[0, 0.28, 0]}>
                    <boxGeometry args={[1.18, 0.32, 0.048]} />
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, {
                        variant: idx % 2 === 0 ? 'brushed' : 'base',
                        highlighted: isHighlighted,
                        accentColor: cat.primary,
                        dimmed,
                      })}
                    />
                  </mesh>
                  {/* Luminous batch packet rib along outer edge of each baffle */}
                  <mesh position={[0, 0.43, 0]} raycast={() => null}>
                    <boxGeometry args={[1.1, 0.036, 0.055]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(tokens, idx % 2 === 0 ? cat.primary : criCyan, {
                        active: isHighlighted || scenarioActive || archiveActive,
                        dimmed,
                      })}
                    />
                  </mesh>
                </group>
              ))}
            </group>

            {/* Output feed pipe linking Pipeline drum to Right OSS Sink pedestal */}
            <mesh position={[1.14, -0.34, 0.22]} rotation={[0, -0.44, Math.PI / 2]}>
              <cylinderGeometry args={[0.072, 0.072, 1.02, 12]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
          </group>
        </group>

        {/* Upright Cylindrical bbolt `state.DB` Checkpoint Canister */}
        <group position={[0.06, 0, 0.96]}>
          {/* Sync pipe connecting drum cradle to bbolt canister */}
          <mesh position={[0, deckTopY + 0.22, -0.54]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.56, 10]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })} />
          </mesh>
          {/* Pressure-sealed bbolt storage cylinder seated flush on deckTopY */}
          <mesh position={[0, deckTopY + 0.42, 0]} castShadow={!dimmed} receiveShadow {...interaction}>
            <cylinderGeometry args={[0.42, 0.44, 0.84, 22]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'base',
                highlighted: isHighlighted,
                accentColor: bboltAmber,
                dimmed,
                xray: xrayMode,
              })}
            />
          </mesh>
          {/* Circumferential brushed clamp rings */}
          {[0.18, 0.48, 0.74].map((ry, i) => (
            <mesh key={i} position={[0, deckTopY + ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.44, 0.025, 10, 26]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
            </mesh>
          ))}
          {/* Brushed top bolted lid */}
          <mesh position={[0, deckTopY + 0.86, 0]} castShadow={!dimmed}>
            <cylinderGeometry args={[0.38, 0.42, 0.07, 22]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
          {/* Glowing Amber `FileCheckpoint` Status Ring */}
          <mesh position={[0, deckTopY + 0.91, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.28, 0.032, 10, 24]} />
            <meshStandardMaterial
              ref={bboltRingMatRef}
              {...accentEmissiveProps(tokens, bboltAmber, {
                active: isHighlighted || scenarioActive || archiveActive,
                dimmed,
              })}
            />
          </mesh>
        </group>
      </group>

      {/* ===================== STAGE 3 (RIGHT): LATHEGEOMETRY PARABOLIC OSS SINK ARCHIVE DISH ===================== */}
      {/* Positioned at local [+1.88, 0, +0.10] so tilted focal capsule aligns cleanly with world [+8.9, +0.45, +2.45] */}
      <group position={[1.88, 0, 0.1]}>
        {/* Heavy Circular Azimuth Base Pedestal seated flush on deckTopY */}
        <mesh position={[0, deckTopY + 0.16, 0]} castShadow={!dimmed} receiveShadow {...interaction}>
          <cylinderGeometry args={[0.48, 0.56, 0.32, 22]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </mesh>
        {/* Brushed Elevation Turret Column */}
        <mesh position={[0, deckTopY + 0.72, 0]} castShadow={!dimmed} {...interaction}>
          <cylinderGeometry args={[0.17, 0.23, 0.88, 16]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
        {/* Twin Yoke Support Ears */}
        {[-0.17, 0.17].map((yx, idx) => (
          <mesh key={idx} position={[yx, deckTopY + 1.2, 0]} castShadow={!dimmed}>
            <boxGeometry args={[0.07, 0.3, 0.18]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
        ))}

        {/* Yawed Northwest (-107 deg) & Tilted Upward Parabolic OSS Sink Dish -> aimed at EcosystemGatewayHub */}
        <group position={[0, deckTopY + 1.32, 0]} rotation={[0, -1.87, 0]}>
          <group rotation={[0.78, 0, 0]}>
            <mesh geometry={ossDishGeo} castShadow={!dimmed} receiveShadow {...interaction}>
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'brushed',
                  highlighted: isHighlighted || archiveActive,
                  accentColor: cat.primary,
                  dimmed,
                })}
              />
            </mesh>
            {/* Luminous Indigo/Cyan Rim Torus around Dish Aperture */}
            <mesh position={[0, 0.295, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
              <torusGeometry args={[0.64, 0.026, 12, 36]} />
              <meshStandardMaterial
                {...accentEmissiveProps(tokens, cat.primary, {
                  active: isHighlighted || scenarioActive || archiveActive,
                  dimmed,
                })}
              />
            </mesh>
            {/* 3 Slender Tripod Feed-Horn Struts */}
            {TRIPOD_ANGLES.map((ang, i) => (
              <mesh
                key={i}
                position={[Math.cos(ang) * 0.26, 0.34, Math.sin(ang) * 0.26]}
                rotation={[Math.sin(ang) * 0.56, 0, -Math.cos(ang) * 0.56]}
                raycast={() => null}
              >
                <cylinderGeometry args={[0.018, 0.018, 0.54, 6]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
              </mesh>
            ))}
            {/* Pulsing Focal Feed-Horn Emitter Capsule */}
            <mesh position={[0, 0.54, 0]} raycast={() => null}>
              <cylinderGeometry args={[0.072, 0.1, 0.14, 14]} />
              <meshStandardMaterial
                ref={ossFocalMatRef}
                {...accentEmissiveProps(tokens, criCyan, {
                  active: true,
                  dimmed,
                })}
              />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
};

export const NodeAgentPipelineRig: React.FC<NodeAgentPipelineRigProps> = ({
  archiveActive = false,
  ...baseProps
}) => (
  <ArchShell {...baseProps} plinthHeight={0.2} disableLift bevelRadius={0.065}>
    {(state) => (
      <NodeAgentPipelineBody
        size={baseProps.size}
        dimmed={Boolean(baseProps.dimmed)}
        scenarioActive={Boolean(baseProps.scenarioActive)}
        archiveActive={archiveActive}
        state={state}
      />
    )}
  </ArchShell>
);
