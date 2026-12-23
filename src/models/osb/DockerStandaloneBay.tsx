import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell } from '../../primitives/ArchShell';
import { SpatialTag } from '../../primitives/SpatialTag';
import { DOCKER_BAY_ORIGIN } from '../../schema/spatial';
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

const FOOT_OFFSETS: Array<[number, number]> = [
  [-2.95, -3.95],
  [2.95, -3.95],
  [-2.95, 3.95],
  [2.95, 3.95],
];

const PORT_PIN_XS = [-1.9, -1.27, -0.63, 0, 0.63, 1.27, 1.9];
const RIB_ZS = [-1.45, -0.85, -0.25, 0.35, 0.95];

/**
 * West Standalone Host Platform (`osb-docker-runtime`) at DOCKER_BAY_ORIGIN = [-20.8, 1.5, -2.2].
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
  const activeRef = useRef(scenarioActive);
  activeRef.current = scenarioActive;

  const corrugatedTex = useMemo(() => getSilkscreenTexture(theme, 'corrugated-panel'), [theme]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const active = activeRef.current;
    if (pulseRef.current) {
      const frac = (t * (active ? 1.4 : 0.55)) % 1;
      pulseRef.current.position.x = -0.85 + frac * 1.7;
    }
    if (bridgeMatRef.current) {
      const base = isDark ? 0.95 : 0.42;
      bridgeMatRef.current.emissiveIntensity = active
        ? base * 1.65 + Math.sin(t * 4.8) * 0.45
        : base + Math.sin(t * 2.2) * 0.15;
    }
  });

  const fastletCat = tokens.categories.fastlet;
  const vmCat = tokens.categories.vm;
  const secCat = tokens.categories.security;
  const netCat = tokens.categories.network;

  return (
    <group position={DOCKER_BAY_ORIGIN}>
      {/* Elevated chamfered West Standalone Host Deck (top surface = local +0.225 -> world y = 1.725) */}
      <RoundedBox args={[6.6, 0.45, 8.6]} radius={0.08} smoothness={3} receiveShadow>
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
        <Edges color={tokens.materials.chamferEdge} threshold={20} />
      </RoundedBox>

      {/* Subtle accent trim bar along east edge facing OpenSandbox Server */}
      <mesh position={[3.28, 0.04, 0]} raycast={() => null}>
        <boxGeometry args={[0.06, 0.12, 7.6]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, fastletCat.primary, { active: scenarioActive })}
        />
      </mesh>

      {/* 4 anodized structural legs seated flush onto world ground y = 0 (local y = -1.5) */}
      {FOOT_OFFSETS.map(([fx, fz], idx) => (
        <mesh key={idx} position={[fx, -0.86, fz]} raycast={() => null}>
          <cylinderGeometry args={[0.16, 0.2, 1.28, 12]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
      ))}

      {/* Non-leader section banner above rear north edge of Docker Bay */}
      {showLabels && (
        <SpatialTag
          position={[0, 3.35, -4.35]}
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
        position={[0, 1.05, 0]}
        size={[5.4, 1.65, 6.4]}
        category="fastlet"
        title="Docker 单机引擎"
        subtitle="runtime.type=docker · 零 K8s / 零 FSB"
        badgeText="可选单机"
        labelScope="L0"
        labelOffset={[0, 1.55, 0.4]}
        pinOffset={[0, 0.65, 0]}
        scenarioActive={scenarioActive}
        plinthHeight={0.2}
      >
        {({ isHighlighted, xrayMode, interaction }) => {
          const baseTop = -0.825 + 0.2; // -0.625
          return (
            <group>
              {/* Docker Engine daemon manifold slab */}
              <RoundedBox
                args={[5.0, 0.26, 5.8]}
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

              {/* Left container: Main sandbox-<id> corrugated module + green execd :44772 rail */}
              <group position={[-1.18, baseTop + 0.84, -0.35]}>
                <RoundedBox
                  args={[2.15, 1.12, 3.65]}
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
                {RIB_ZS.map((rz, idx) => (
                  <mesh key={idx} position={[-1.08, 0, rz]} raycast={() => null}>
                    <boxGeometry args={[0.04, 0.92, 0.08]} />
                    <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
                  </mesh>
                ))}
                {/* Top green execd :44772 injection bar (put_archive /opt/opensandbox) */}
                <mesh position={[0, 0.59, 0]} raycast={() => null}>
                  <boxGeometry args={[1.65, 0.06, 2.95]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, vmCat.primary, { active: isHighlighted })}
                  />
                </mesh>
              </group>

              {/* Right container: Optional per-sandbox sandbox-egress-<id> sidecar */}
              <group position={[1.22, baseTop + 0.74, -0.35]}>
                <RoundedBox
                  args={[1.85, 0.92, 3.45]}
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
                  <boxGeometry args={[1.25, 0.44, 2.35]} />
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
                  <boxGeometry args={[1.38, 0.06, 2.7]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, secCat.primary, { active: isHighlighted })}
                  />
                </mesh>
              </group>

              {/* Shared netns bridge (network_mode="container:<sidecar_id>") */}
              <group position={[0.04, baseTop + 0.72, -0.35]}>
                <mesh rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
                  <cylinderGeometry args={[0.075, 0.075, 1.55, 12]} />
                  <meshStandardMaterial
                    ref={bridgeMatRef}
                    {...accentEmissiveProps(tokens, netCat.primary, { active: isHighlighted })}
                  />
                </mesh>
                <mesh ref={pulseRef} position={[0, 0, 0]} raycast={() => null}>
                  <sphereGeometry args={[0.11, 10, 10]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, netCat.primary, { active: true })}
                  />
                </mesh>
              </group>

              {/* Front host-port allocator bus bar ([40000..60000] + :44772/:8080) */}
              <group position={[0, baseTop + 0.36, 2.15]}>
                <RoundedBox args={[4.4, 0.24, 0.85]} radius={0.04} smoothness={2} raycast={() => null}>
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'pcb' })} />
                  <Edges color={tokens.materials.chamferEdge} threshold={20} />
                </RoundedBox>
                {PORT_PIN_XS.map((px, idx) => (
                  <mesh key={idx} position={[px, 0.14, 0]} raycast={() => null}>
                    <boxGeometry args={[0.26, 0.06, 0.38]} />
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
