import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell } from '../../primitives/ArchShell';
import { SpatialTag } from '../../primitives/SpatialTag';
import { DOCKER_BAY_ORIGIN, L0_CONTROL_BOXES, isWorkbenchLevel } from '../../schema/spatial';
import { THEME_TOKENS } from '../../theme/tokens';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
  getSilkscreenTexture,
} from '../../theme/materials';
import { useAppStore } from '../../store/useAppStore';

export interface DockerStandaloneBayProps {
  scenarioActive?: boolean;
}

const DECK_SIZE: [number, number, number] = [6.4, 0.45, 8.2];
const DOCKER_BODY_SPEC = L0_CONTROL_BOXES['osb-docker-runtime'];
const DOCKER_BODY_LOCAL_POS: [number, number, number] = [
  DOCKER_BODY_SPEC.pos[0] - DOCKER_BAY_ORIGIN[0],
  DOCKER_BODY_SPEC.pos[1] - DOCKER_BAY_ORIGIN[1],
  DOCKER_BODY_SPEC.pos[2] - DOCKER_BAY_ORIGIN[2],
];
const DOCKER_BODY_SIZE: [number, number, number] = DOCKER_BODY_SPEC.size;
const BANNER_POS: [number, number, number] = [0, 3.45, -4.15];
const LABEL_OFFSET: [number, number, number] = [0, 1.72, 0.45];
const PIN_OFFSET: [number, number, number] = [0, 0.65, 0];

const FOOT_OFFSETS: Array<[number, number]> = [
  [-2.75, -3.65],
  [2.75, -3.65],
  [-2.75, 3.65],
  [2.75, 3.65],
];

const PORT_PIN_XS = [-1.62, -1.08, -0.54, 0, 0.54, 1.08, 1.62];
const RIB_ZS = [-1.12, -0.56, 0, 0.56, 1.12];
const DOOR_ROD_XS = [-0.54, -0.22, 0.22, 0.54];
const ISO_CORNER_OFFSETS: Array<[number, number, number]> = [
  [-0.88, -0.48, -1.535],
  [0.88, -0.48, -1.535],
  [-0.88, 0.48, -1.535],
  [0.88, 0.48, -1.535],
  [-0.88, -0.48, 1.535],
  [0.88, -0.48, 1.535],
  [-0.88, 0.48, 1.535],
  [0.88, 0.48, 1.535],
];

const BASE_TOP_Y = -0.825 + 0.2; // -0.625
const NOZZLE_RING_TOP_Y = BASE_TOP_Y + 1.78;
const NOZZLE_RING_TRAVEL = 0.28;

/**
 * Zone D (SW) Standalone Host Platform (`osb-docker-runtime`) at DOCKER_BAY_ORIGIN = [-23.2, 1.5, 4.8].
 * Clearly communicates that OpenSandbox can run standalone on a single Docker/Podman host
 * (`runtime.type = "docker"`) with ZERO Kubernetes and ZERO FastSandbox required.
 */
export const DockerStandaloneBay: React.FC<DockerStandaloneBayProps> = ({
  scenarioActive = false,
}) => {
  const theme = useAppStore((s) => s.theme);
  const showLabels = useAppStore((s) => s.showLabels);
  const tokens = THEME_TOKENS[theme];
  const isDark = theme === 'dark';

  const pulseRef = useRef<THREE.Mesh>(null);
  const bridgeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const nozzleMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const injectRingRef = useRef<THREE.Mesh>(null);
  const activeRef = useRef(scenarioActive);
  activeRef.current = scenarioActive;
  const darkRef = useRef(isDark);
  darkRef.current = isDark;

  const corrugatedTex = useMemo(() => getSilkscreenTexture(theme, 'corrugated-panel'), [theme]);

  useFrame(({ clock }) => {
    if (isWorkbenchLevel(useAppStore.getState().level)) return;
    const t = clock.getElapsedTime();
    const active = activeRef.current;
    const dark = darkRef.current;
    if (pulseRef.current) {
      const frac = (t * (active ? 1.4 : 0.55)) % 1;
      pulseRef.current.position.x = -0.55 + frac * 1.1;
    }
    if (bridgeMatRef.current) {
      const base = dark ? 0.95 : 0.42;
      bridgeMatRef.current.emissiveIntensity = active
        ? base * 1.65 + Math.sin(t * 4.8) * 0.45
        : base + Math.sin(t * 2.2) * 0.15;
    }
    if (nozzleMatRef.current) {
      const base = dark ? 1.15 : 0.52;
      nozzleMatRef.current.emissiveIntensity = active
        ? base * 1.6 + Math.sin(t * 5.6) * 0.45
        : base + Math.sin(t * 2.6) * 0.18;
    }
    if (injectRingRef.current) {
      const frac = (t * (active ? 1.5 : 0.6)) % 1;
      injectRingRef.current.position.y = NOZZLE_RING_TOP_Y - frac * NOZZLE_RING_TRAVEL;
    }
  });

  const fastletCat = tokens.categories.fastlet;
  const vmCat = tokens.categories.vm;
  const secCat = tokens.categories.security;
  const netCat = tokens.categories.network;

  return (
    <group position={DOCKER_BAY_ORIGIN}>
      {/* Elevated chamfered Zone D Standalone Host Deck (top surface = local +0.225 -> world y = 1.725) */}
      <RoundedBox args={DECK_SIZE} radius={0.08} smoothness={3} receiveShadow>
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
        <Edges color={tokens.materials.chamferEdge} threshold={20} />
      </RoundedBox>

      {/* Subtle brushed perimeter trim frame seated outside hardware footprint */}
      <mesh position={[0, 0.236, -3.96]} receiveShadow raycast={() => null}>
        <boxGeometry args={[6.12, 0.022, 0.08]} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
      </mesh>
      <mesh position={[0, 0.236, 3.96]} receiveShadow raycast={() => null}>
        <boxGeometry args={[6.12, 0.022, 0.08]} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
      </mesh>
      <mesh position={[-3.06, 0.236, 0]} receiveShadow raycast={() => null}>
        <boxGeometry args={[0.08, 0.022, 7.84]} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
      </mesh>
      <mesh position={[3.06, 0.236, 0]} receiveShadow raycast={() => null}>
        <boxGeometry args={[0.08, 0.022, 7.84]} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
      </mesh>

      {/* Subtle accent trim bar along east edge facing Worker Node A & Plaza B */}
      <mesh position={[3.18, 0.04, 0]} raycast={() => null}>
        <boxGeometry args={[0.06, 0.12, 7.2]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, fastletCat.primary, { active: scenarioActive })}
        />
      </mesh>

      {/* Grounded north-edge API intake mast receiving `osb-to-docker` conduit at world [-23.2, 3.15, 1.5] (local [0, 1.65, -3.3]) */}
      <group position={[0, 0, -3.3]} raycast={() => null}>
        <mesh position={[0, 0.275, 0]}>
          <cylinderGeometry args={[0.18, 0.22, 0.1, 12]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
        </mesh>
        <mesh position={[0, 0.94, 0]} castShadow>
          <cylinderGeometry args={[0.065, 0.085, 1.32, 12]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
        <mesh position={[0, 1.65, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.15, 0.028, 10, 22]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, fastletCat.primary, { active: scenarioActive })}
          />
        </mesh>
        <mesh position={[0, 1.65, 0]}>
          <sphereGeometry args={[0.07, 12, 12]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, fastletCat.primary, { active: scenarioActive })}
          />
        </mesh>
      </group>

      {/* 4 grounded anodized structural legs + footplates seated strictly flush on world ground y = 0 (local y = -1.5) */}
      {FOOT_OFFSETS.map(([fx, fz], idx) => (
        <group key={idx} position={[fx, 0, fz]} raycast={() => null}>
          {/* Upper structural collar flush under deck bottom (local y = -0.225) */}
          <mesh position={[0, -0.265, 0]}>
            <cylinderGeometry args={[0.25, 0.2, 0.08, 12]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
          </mesh>
          {/* Main leg column from local y = -0.225 down to y = -1.50 (height 1.275, center -0.8625) */}
          <mesh position={[0, -0.8625, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.2, 1.275, 12]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          {/* Floor footplate seated flush on world y = 0 (local y = -1.48, height 0.04 -> bottom -1.50) */}
          <mesh position={[0, -1.48, 0]} receiveShadow>
            <cylinderGeometry args={[0.28, 0.34, 0.04, 8]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
          </mesh>
        </group>
      ))}

      {/* Non-leader section banner above rear north edge of Docker Bay */}
      {showLabels && (
        <SpatialTag
          position={BANNER_POS}
          accentColor={fastletCat.primary}
          scope="L0"
          noLeader
          visible
          zIndex={9}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${fastletCat.primary}`,
              color: fastletCat.primary,
            }}
          >
            <div className="spatial-label-title">DOCKER STANDALONE · 零 K8s / 零 FSB 单机路线</div>
          </div>
        </SpatialTag>
      )}

      {/* Interactive Docker Standalone Runtime Engine seated flush at local y_bottom = 0.225 */}
      <ArchShell
        id="osb-docker-runtime"
        position={DOCKER_BODY_LOCAL_POS}
        size={DOCKER_BODY_SIZE}
        category="fastlet"
        title="Docker 单机引擎"
        subtitle="runtime.type=docker · 零 K8s / 零 FSB"
        badgeText="可选单机"
        labelScope="L0"
        labelOffset={LABEL_OFFSET}
        pinOffset={PIN_OFFSET}
        scenarioActive={scenarioActive}
        plinthHeight={0.2}
      >
        {({ isHighlighted, xrayMode, interaction }) => {
          const baseTop = BASE_TOP_Y;
          return (
            <group>
              {/* Docker Engine daemon manifold slab */}
              <RoundedBox
                args={[4.96, 0.26, 5.76]}
                radius={0.04}
                smoothness={2}
                position={[0, baseTop + 0.14, 0]}
                castShadow
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'brushed',
                    highlighted: isHighlighted,
                    accentColor: fastletCat.primary,
                    xray: xrayMode,
                  })}
                />
                <Edges color={tokens.materials.chamferEdge} threshold={20} />
              </RoundedBox>

              {/* Left container: Main sandbox-<id> ISO shipping module + 8 corner castings + door-lock rods + /opt/opensandbox hatch */}
              <group position={[-1.02, baseTop + 0.84, -0.32]}>
                <RoundedBox
                  args={[1.92, 1.12, 3.25]}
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
                      accentColor: vmCat.primary,
                      xray: xrayMode,
                      map: corrugatedTex,
                    })}
                  />
                  <Edges color={vmCat.edge} threshold={18} />
                </RoundedBox>

                {/* Corrugated steel side ribs on west (-X) wall */}
                {RIB_ZS.map((rz, idx) => (
                  <mesh key={idx} position={[-0.97, 0, rz]} raycast={() => null}>
                    <boxGeometry args={[0.04, 0.86, 0.075]} />
                    <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
                  </mesh>
                ))}

                {/* 8 cast-iron ISO shipping container corner castings */}
                {ISO_CORNER_OFFSETS.map(([cx, cy, cz], idx) => (
                  <RoundedBox
                    key={idx}
                    args={[0.22, 0.22, 0.24]}
                    radius={0.025}
                    smoothness={2}
                    position={[cx, cy, cz]}
                    castShadow
                    raycast={() => null}
                  >
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, {
                        variant: 'dark',
                        roughnessOffset: -0.06,
                      })}
                    />
                    <Edges color={tokens.materials.chamferEdge} threshold={20} />
                  </RoundedBox>
                ))}

                {/* Front (+Z) cargo double-door center seam + 4 vertical brushed steel door-lock rods */}
                <mesh position={[0, 0, 1.63]} raycast={() => null}>
                  <boxGeometry args={[0.025, 0.96, 0.02]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
                </mesh>
                {DOOR_ROD_XS.map((rx, idx) => (
                  <group key={idx} position={[rx, 0, 1.66]}>
                    <mesh raycast={() => null}>
                      <cylinderGeometry args={[0.024, 0.024, 0.96, 8]} />
                      <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
                    </mesh>
                    {/* Top and bottom cam lock keepers */}
                    <mesh position={[0, 0.42, -0.005]} raycast={() => null}>
                      <boxGeometry args={[0.09, 0.07, 0.05]} />
                      <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
                    </mesh>
                    <mesh position={[0, -0.42, -0.005]} raycast={() => null}>
                      <boxGeometry args={[0.09, 0.07, 0.05]} />
                      <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
                    </mesh>
                    {/* Cam lever handle */}
                    <mesh
                      position={[rx < 0 ? 0.055 : -0.055, -0.18, 0.025]}
                      raycast={() => null}
                    >
                      <boxGeometry args={[0.13, 0.036, 0.028]} />
                      <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
                    </mesh>
                  </group>
                ))}

                {/* Top green execd :44772 rail */}
                <mesh position={[0, 0.585, 0.06]} raycast={() => null}>
                  <boxGeometry args={[1.38, 0.05, 2.35]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, vmCat.primary, { active: isHighlighted })}
                  />
                </mesh>

                {/* Top /opt/opensandbox circular docking hatch for put_archive gantry arm */}
                <group position={[0, 0.6, -0.62]}>
                  <mesh raycast={() => null}>
                    <cylinderGeometry args={[0.26, 0.3, 0.08, 12]} />
                    <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
                  </mesh>
                  <mesh position={[0, 0.015, 0]} raycast={() => null}>
                    <cylinderGeometry args={[0.18, 0.18, 0.08, 12]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(tokens, vmCat.primary, { active: true })}
                    />
                  </mesh>
                </group>
              </group>

              {/* Articulated put_archive binary injection gantry arm rising from rear manifold into /opt/opensandbox hatch */}
              <group>
                {/* Rear manifold base flange & machined turret collar seated flush at y = baseTop + 0.27 */}
                <RoundedBox
                  args={[0.42, 0.14, 0.42]}
                  radius={0.025}
                  smoothness={2}
                  position={[-1.02, baseTop + 0.34, -2.32]}
                  castShadow
                  raycast={() => null}
                >
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
                  <Edges color={tokens.materials.chamferEdge} threshold={20} />
                </RoundedBox>
                <mesh position={[-1.02, baseTop + 0.44, -2.32]} raycast={() => null}>
                  <cylinderGeometry args={[0.16, 0.19, 0.09, 12]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
                </mesh>

                {/* Brushed metal upright gantry post + rear hydraulic reinforcement strut */}
                <mesh position={[-1.02, baseTop + 1.195, -2.32]} castShadow raycast={() => null}>
                  <cylinderGeometry args={[0.085, 0.105, 1.57, 12]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
                </mesh>
                <mesh position={[-1.02, baseTop + 0.92, -2.44]} raycast={() => null}>
                  <cylinderGeometry args={[0.032, 0.032, 0.95, 8]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
                </mesh>

                {/* Articulated shoulder pivot knuckle */}
                <mesh
                  position={[-1.02, baseTop + 1.98, -2.32]}
                  rotation={[0, 0, Math.PI / 2]}
                  castShadow
                  raycast={() => null}
                >
                  <cylinderGeometry args={[0.13, 0.13, 0.28, 12]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
                </mesh>
                <mesh
                  position={[-1.02, baseTop + 1.98, -2.32]}
                  rotation={[0, 0, Math.PI / 2]}
                  raycast={() => null}
                >
                  <cylinderGeometry args={[0.075, 0.075, 0.31, 12]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, vmCat.primary, { active: isHighlighted })}
                  />
                </mesh>

                {/* Horizontal overhead boom extending forward over /opt/opensandbox hatch */}
                <RoundedBox
                  args={[0.18, 0.14, 1.48]}
                  radius={0.025}
                  smoothness={2}
                  position={[-1.02, baseTop + 1.98, -1.63]}
                  castShadow
                  raycast={() => null}
                >
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
                  <Edges color={tokens.materials.chamferEdge} threshold={20} />
                </RoundedBox>
                {/* Emerald binary payload feed line along boom top */}
                <mesh
                  position={[-1.02, baseTop + 2.085, -1.63]}
                  rotation={[Math.PI / 2, 0, 0]}
                  raycast={() => null}
                >
                  <cylinderGeometry args={[0.028, 0.028, 1.38, 8]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, vmCat.primary, { active: isHighlighted })}
                  />
                </mesh>

                {/* Elbow wrist actuator block over the top hatch */}
                <RoundedBox
                  args={[0.26, 0.2, 0.26]}
                  radius={0.03}
                  smoothness={2}
                  position={[-1.02, baseTop + 1.94, -0.94]}
                  castShadow
                  raycast={() => null}
                >
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
                  <Edges color={tokens.materials.chamferEdge} threshold={20} />
                </RoundedBox>

                {/* Downward brushed collar + glowing emerald put_archive injection nozzle */}
                <mesh position={[-1.02, baseTop + 1.77, -0.94]} raycast={() => null}>
                  <cylinderGeometry args={[0.11, 0.088, 0.14, 12]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
                </mesh>
                <mesh position={[-1.02, baseTop + 1.6, -0.94]} raycast={() => null}>
                  <cylinderGeometry args={[0.072, 0.125, 0.22, 12]} />
                  <meshStandardMaterial
                    ref={nozzleMatRef}
                    {...accentEmissiveProps(tokens, vmCat.primary, { active: true })}
                  />
                </mesh>
                {/* Animated descending binary stream collar */}
                <mesh
                  ref={injectRingRef}
                  position={[-1.02, NOZZLE_RING_TOP_Y, -0.94]}
                  rotation={[Math.PI / 2, 0, 0]}
                  raycast={() => null}
                >
                  <torusGeometry args={[0.145, 0.022, 8, 18]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, vmCat.primary, { active: true })}
                  />
                </mesh>
              </group>

              {/* Right container: Optional per-sandbox sandbox-egress-<id> sidecar */}
              <group position={[1.08, baseTop + 0.74, -0.32]}>
                <RoundedBox
                  args={[1.62, 0.92, 3.05]}
                  radius={0.05}
                  smoothness={2}
                  castShadow
                  receiveShadow
                  {...interaction}
                >
                  <meshPhysicalMaterial
                    {...frostedGlassProps(tokens, {
                      highlighted: isHighlighted,
                      accentColor: secCat.primary,
                      opacity: isDark ? 0.52 : 0.68,
                    })}
                  />
                  <Edges color={secCat.edge} threshold={18} />
                </RoundedBox>
                {/* Internal security shield core */}
                <mesh position={[0, 0.02, 0]} raycast={() => null}>
                  <boxGeometry args={[1.08, 0.42, 2.08]} />
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, {
                      variant: 'dark',
                      highlighted: isHighlighted,
                      accentColor: secCat.primary,
                    })}
                  />
                </mesh>
                {/* Top crimson security rail (CAP_NET_ADMIN / DNS+nft) */}
                <mesh position={[0, 0.49, 0]} raycast={() => null}>
                  <boxGeometry args={[1.2, 0.06, 2.38]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, secCat.primary, { active: isHighlighted })}
                  />
                </mesh>
              </group>

              {/* Shared netns bridge (network_mode="container:<sidecar_id>") */}
              <group position={[0.105, baseTop + 0.72, -0.32]}>
                <mesh rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
                  <cylinderGeometry args={[0.07, 0.07, 1.28, 12]} />
                  <meshStandardMaterial
                    ref={bridgeMatRef}
                    {...accentEmissiveProps(tokens, netCat.primary, { active: isHighlighted })}
                  />
                </mesh>
                <mesh ref={pulseRef} position={[0, 0, 0]} raycast={() => null}>
                  <sphereGeometry args={[0.105, 10, 10]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, netCat.primary, { active: true })}
                  />
                </mesh>
              </group>

              {/* Front host-port allocator bus bar ([40000..60000] + :44772/:8080) */}
              <group position={[0, baseTop + 0.36, 1.98]}>
                <RoundedBox args={[4.2, 0.24, 0.78]} radius={0.04} smoothness={2} raycast={() => null}>
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'pcb' })} />
                  <Edges color={tokens.materials.chamferEdge} threshold={20} />
                </RoundedBox>
                {PORT_PIN_XS.map((px, idx) => (
                  <mesh key={idx} position={[px, 0.14, 0]} raycast={() => null}>
                    <boxGeometry args={[0.22, 0.06, 0.34]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(
                        tokens,
                        idx % 2 === 0 ? netCat.primary : fastletCat.primary,
                        { active: isHighlighted },
                      )}
                    />
                  </mesh>
                ))}
              </group>
            </group>
          );
        }}
      </ArchShell>
    </group>
  );
};
