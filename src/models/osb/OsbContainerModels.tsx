import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, useEntityModelState } from '../../primitives/ArchShell';
import { SelectionBeacon } from '../../primitives/SelectionBeacon';
import { SpatialTag } from '../../primitives/SpatialTag';
import {
  PadlockRelief,
  RecycleTriadRelief,
  ShieldRelief,
} from '../../primitives/SvgRelief';
import type { ThemeTokens } from '../../theme/tokens';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  frostedGlassProps,
  getSilkscreenTexture,
} from '../../theme/materials';
import { useAppStore } from '../../store/useAppStore';

type Vec3 = [number, number, number];
type ContainerEgressVerdict = 'allow' | 'deny' | 'vault-inject' | 'none';

const BOLT_ANGLES_4 = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
const BOLT_ANGLES_6 = Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2);
const BOLT_ANGLES_8 = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);
const SPOKE_ANGLES_3 = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
const FIN_ANGLES_8 = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);
const TRIPOD_ANGLES_3 = [Math.PI / 6, (Math.PI * 5) / 6, (Math.PI * 3) / 2];

/* ============================================================================
 * 0. GroundedSteelGantry — Bolted H-Column Structural Gantry Frame
 *    Eliminates floating upper decks by grounding Operator & OCI Registry flush
 *    onto the stage plinth (y = -1.48) up to deckTopY (y = 2.43).
 * ========================================================================== */
export interface GroundedSteelGantryProps {
  position: Vec3;
  deckWidth: number;
  deckDepth: number;
  floorY?: number;
  deckTopY?: number;
  deckThickness?: number;
  accentColor: string;
  tokens: ThemeTokens;
  /** Render underside stainless riser docking flange (for Right Rear Gantry) */
  riserPort?: boolean;
  riserActive?: boolean;
}

export const GroundedSteelGantry: React.FC<GroundedSteelGantryProps> = ({
  position,
  deckWidth,
  deckDepth,
  floorY = -1.48,
  deckTopY = 2.43,
  deckThickness = 0.16,
  accentColor,
  tokens,
  riserPort = false,
  riserActive = false,
}) => {
  const deckBottomY = deckTopY - deckThickness;
  const deckCenterY = deckBottomY + deckThickness * 0.5;
  const colHeight = deckBottomY - floorY;
  const colCenterY = floorY + colHeight * 0.5;

  const cx = deckWidth * 0.5 - 0.24;
  const cz = deckDepth * 0.5 - 0.22;

  // Two stacked structural X-bracing bays along rear & sides
  const yBot = floorY + 0.24;
  const yMid = floorY + colHeight * 0.5;
  const yTop = deckBottomY - 0.14;
  const lowerSpanY = yMid - yBot;
  const upperSpanY = yTop - yMid;

  const rearSpanX = cx * 2;
  const rearLowerLen = Math.hypot(rearSpanX, lowerSpanY);
  const rearLowerAng = Math.atan2(rearSpanX, lowerSpanY);
  const rearUpperLen = Math.hypot(rearSpanX, upperSpanY);
  const rearUpperAng = Math.atan2(rearSpanX, upperSpanY);

  const sideSpanZ = cz * 2;
  const sideLowerLen = Math.hypot(sideSpanZ, lowerSpanY);
  const sideLowerAng = Math.atan2(sideSpanZ, lowerSpanY);
  const sideUpperLen = Math.hypot(sideSpanZ, upperSpanY);
  const sideUpperAng = Math.atan2(sideSpanZ, upperSpanY);

  const brushedProps = anodizedMetalProps(tokens, { variant: 'brushed' });
  const darkProps = anodizedMetalProps(tokens, { variant: 'dark' });
  const baseProps = anodizedMetalProps(tokens, { variant: 'base' });

  const columnCoords: Array<[number, number]> = [
    [-cx, -cz],
    [cx, -cz],
    [-cx, cz],
    [cx, cz],
  ];

  return (
    <group position={position} raycast={() => null}>
      {/* 4 Solid Brushed-Aluminum H-Columns seated flush on stage floorY */}
      {columnCoords.map(([px, pz], idx) => (
        <group key={idx} position={[px, 0, pz]}>
          {/* Machined steel base flange pad flush at floorY */}
          <RoundedBox
            args={[0.42, 0.06, 0.42]}
            radius={0.014}
            smoothness={2}
            position={[0, floorY + 0.03, 0]}
            castShadow
            receiveShadow
          >
            <meshPhysicalMaterial {...darkProps} />
          </RoundedBox>
          {/* 4 corner hex anchor bolts on base flange */}
          {BOLT_ANGLES_4.map((ang, bIdx) => (
            <mesh
              key={bIdx}
              position={[Math.cos(ang) * 0.14, floorY + 0.072, Math.sin(ang) * 0.14]}
            >
              <cylinderGeometry args={[0.022, 0.022, 0.028, 6]} />
              <meshPhysicalMaterial {...brushedProps} />
            </mesh>
          ))}

          {/* H-beam central web */}
          <mesh position={[0, colCenterY, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.075, colHeight, 0.17]} />
            <meshPhysicalMaterial {...darkProps} />
          </mesh>
          {/* H-beam front & rear parallel flanges */}
          <mesh position={[0, colCenterY, 0.095]} castShadow receiveShadow>
            <boxGeometry args={[0.21, colHeight, 0.036]} />
            <meshPhysicalMaterial {...brushedProps} />
          </mesh>
          <mesh position={[0, colCenterY, -0.095]} castShadow receiveShadow>
            <boxGeometry args={[0.21, colHeight, 0.036]} />
            <meshPhysicalMaterial {...brushedProps} />
          </mesh>

          {/* Mid-height bolted splice collar */}
          <mesh position={[0, yMid, 0]} castShadow>
            <boxGeometry args={[0.26, 0.12, 0.26]} />
            <meshPhysicalMaterial {...darkProps} />
          </mesh>

          {/* Upper structural saddle bracket meeting underside of gantry platform */}
          <mesh position={[0, deckBottomY - 0.07, 0]} castShadow>
            <boxGeometry args={[0.3, 0.14, 0.3]} />
            <meshPhysicalMaterial {...darkProps} />
          </mesh>
        </group>
      ))}

      {/* Horizontal Structural Tie Beams (Rear, Left, Right, plus Front Mid-Tie) */}
      {[yMid, yTop].map((ty, idx) => (
        <React.Fragment key={idx}>
          {/* Rear horizontal beam */}
          <mesh position={[0, ty, -cz]} castShadow>
            <boxGeometry args={[rearSpanX, 0.085, 0.085]} />
            <meshPhysicalMaterial {...brushedProps} />
          </mesh>
          {/* Left & right side horizontal beams */}
          {[-cx, cx].map((sx, sIdx) => (
            <mesh key={sIdx} position={[sx, ty, 0]} castShadow>
              <boxGeometry args={[0.085, 0.085, sideSpanZ]} />
              <meshPhysicalMaterial {...brushedProps} />
            </mesh>
          ))}
        </React.Fragment>
      ))}
      {/* Front upper header beam + slim conduit clamp rail */}
      <mesh position={[0, yTop, cz]} castShadow>
        <boxGeometry args={[rearSpanX, 0.095, 0.095]} />
        <meshPhysicalMaterial {...brushedProps} />
      </mesh>
      <mesh position={[0, yMid, cz]} castShadow>
        <boxGeometry args={[rearSpanX, 0.06, 0.06]} />
        <meshPhysicalMaterial {...darkProps} />
      </mesh>

      {/* Rear Face Stacked Steel Diagonal X-Bracing */}
      <group position={[0, yBot + lowerSpanY * 0.5, -cz]}>
        <mesh rotation={[0, 0, -rearLowerAng]} castShadow>
          <cylinderGeometry args={[0.028, 0.028, rearLowerLen, 8]} />
          <meshPhysicalMaterial {...brushedProps} />
        </mesh>
        <mesh rotation={[0, 0, rearLowerAng]} castShadow>
          <cylinderGeometry args={[0.028, 0.028, rearLowerLen, 8]} />
          <meshPhysicalMaterial {...brushedProps} />
        </mesh>
        {/* Center gusset boss */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.068, 0.068, 0.065, 12]} />
          <meshPhysicalMaterial {...darkProps} />
        </mesh>
      </group>
      <group position={[0, yMid + upperSpanY * 0.5, -cz]}>
        <mesh rotation={[0, 0, -rearUpperAng]} castShadow>
          <cylinderGeometry args={[0.028, 0.028, rearUpperLen, 8]} />
          <meshPhysicalMaterial {...brushedProps} />
        </mesh>
        <mesh rotation={[0, 0, rearUpperAng]} castShadow>
          <cylinderGeometry args={[0.028, 0.028, rearUpperLen, 8]} />
          <meshPhysicalMaterial {...brushedProps} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.068, 0.068, 0.065, 12]} />
          <meshPhysicalMaterial {...darkProps} />
        </mesh>
      </group>

      {/* Left & Right Side Stacked Diagonal X-Bracing */}
      {[-cx, cx].map((sx, sIdx) => (
        <React.Fragment key={sIdx}>
          <group position={[sx, yBot + lowerSpanY * 0.5, 0]}>
            <mesh rotation={[sideLowerAng, 0, 0]} castShadow>
              <cylinderGeometry args={[0.024, 0.024, sideLowerLen, 8]} />
              <meshPhysicalMaterial {...brushedProps} />
            </mesh>
            <mesh rotation={[-sideLowerAng, 0, 0]} castShadow>
              <cylinderGeometry args={[0.024, 0.024, sideLowerLen, 8]} />
              <meshPhysicalMaterial {...brushedProps} />
            </mesh>
          </group>
          <group position={[sx, yMid + upperSpanY * 0.5, 0]}>
            <mesh rotation={[sideUpperAng, 0, 0]} castShadow>
              <cylinderGeometry args={[0.024, 0.024, sideUpperLen, 8]} />
              <meshPhysicalMaterial {...brushedProps} />
            </mesh>
            <mesh rotation={[-sideUpperAng, 0, 0]} castShadow>
              <cylinderGeometry args={[0.024, 0.024, sideUpperLen, 8]} />
              <meshPhysicalMaterial {...brushedProps} />
            </mesh>
          </group>
        </React.Fragment>
      ))}

      {/* Chamfered Steel Upper Platform Deck (top surface strictly at y = deckTopY) */}
      <RoundedBox
        args={[deckWidth, deckThickness, deckDepth]}
        radius={0.04}
        smoothness={3}
        position={[0, deckCenterY, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial {...baseProps} />
        <Edges color={tokens.materials.chamferEdge} threshold={18} />
      </RoundedBox>

      {/* Front anodized safety fascia strip with subtle accent telemetry bar */}
      <mesh position={[0, deckCenterY, deckDepth * 0.5 + 0.012]}>
        <boxGeometry args={[deckWidth - 0.55, 0.042, 0.022]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, accentColor, { active: riserActive })}
        />
      </mesh>

      {/* Optional underside vertical stainless riser docking flange (Right Rear Gantry) */}
      {riserPort && (
        <group position={[0, deckBottomY - 0.04, deckDepth * 0.5 - 0.25]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.26, 0.3, 0.09, 20]} />
            <meshPhysicalMaterial {...brushedProps} />
          </mesh>
          <mesh position={[0, -0.06, 0]}>
            <cylinderGeometry args={[0.17, 0.19, 0.08, 18]} />
            <meshPhysicalMaterial {...darkProps} />
          </mesh>
          <mesh position={[0, -0.095, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.19, 0.024, 8, 24]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, accentColor, { active: riserActive })}
            />
          </mesh>
          {BOLT_ANGLES_6.map((ang, bIdx) => (
            <mesh
              key={bIdx}
              position={[Math.cos(ang) * 0.22, -0.048, Math.sin(ang) * 0.22]}
            >
              <cylinderGeometry args={[0.018, 0.018, 0.025, 6]} />
              <meshPhysicalMaterial {...brushedProps} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
};

/* ============================================================================
 * 1. OciRegistrySiloDeck — Compact 3-Silo OCI Artifact Registry seated flush
 *    on Right Rear Gantry (`artifact-registry`, scope="deck2")
 * ========================================================================== */
export interface OciRegistrySiloDeckProps {
  position: Vec3;
  size?: Vec3;
  scenarioActive: boolean;
  uploadingActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

interface CompactSiloSpec {
  key: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  fillRatio: number;
  phase: number;
}

const COMPACT_SILOS: CompactSiloSpec[] = [
  { key: 'oci-a', x: -1.24, z: -0.34, radius: 0.43, height: 1.32, fillRatio: 0.84, phase: 0.0 },
  { key: 'oci-b', x: -0.22, z: -0.44, radius: 0.39, height: 1.18, fillRatio: 0.66, phase: 0.33 },
  { key: 'oci-c', x: -0.82, z: 0.46, radius: 0.35, height: 1.02, fillRatio: 0.88, phase: 0.67 },
];

const COMPACT_CARTRIDGE_YS = [0.2, 0.5, 0.8];

export const OciRegistrySiloDeck: React.FC<OciRegistrySiloDeckProps> = ({
  position,
  size = [4.0, 1.6, 2.3],
  scenarioActive,
  uploadingActive,
  tokens,
  showLabels,
}) => {
  const [, h] = size;
  const plinthH = 0.18;
  const deckTopY = -h / 2 + plinthH; // -0.62

  const ringMeshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const commitLedMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const trayLedRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const stateRef = useRef({ scenarioActive, uploadingActive, isDark: tokens.mode === 'dark' });
  stateRef.current = { scenarioActive, uploadingActive, isDark: tokens.mode === 'dark' };

  // Shared normalized LatheGeometry for the 3 cylindrical OCI silos (disposed cleanly on unmount)
  const siloGeo = useMemo(() => {
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.0),
      // Flanged base collar
      new THREE.Vector2(1.12, 0.0),
      new THREE.Vector2(1.12, 0.06),
      new THREE.Vector2(1.06, 0.08),
      new THREE.Vector2(1.0, 0.1),
      // Lower wall -> 1st reinforcing rib
      new THREE.Vector2(1.0, 0.31),
      new THREE.Vector2(1.08, 0.33),
      new THREE.Vector2(1.08, 0.37),
      new THREE.Vector2(1.0, 0.39),
      // Mid wall -> 2nd reinforcing rib
      new THREE.Vector2(1.0, 0.6),
      new THREE.Vector2(1.08, 0.62),
      new THREE.Vector2(1.08, 0.66),
      new THREE.Vector2(1.0, 0.68),
      // Upper shoulder
      new THREE.Vector2(1.0, 0.77),
    ];
    const domeSteps = 8;
    for (let i = 1; i <= domeSteps; i++) {
      const a = (i / domeSteps) * (Math.PI / 2);
      const r = Math.max(0.22, Math.cos(a));
      const y = 0.77 + Math.sin(a) * 0.18;
      pts.push(new THREE.Vector2(r, y));
    }
    pts.push(new THREE.Vector2(0.24, 0.955));
    pts.push(new THREE.Vector2(0.24, 1.0));
    pts.push(new THREE.Vector2(0.005, 1.0));

    const geo = new THREE.LatheGeometry(pts, 26);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      siloGeo.dispose();
    };
  }, [siloGeo]);

  useFrame(({ clock }) => {
    if (useAppStore.getState().level !== 'L2-OSB') return;
    const t = clock.getElapsedTime();
    const { scenarioActive: act, uploadingActive: up, isDark } = stateRef.current;
    const hot = act || up;

    for (let sIdx = 0; sIdx < COMPACT_SILOS.length; sIdx++) {
      const silo = COMPACT_SILOS[sIdx];
      const travelMin = deckTopY + silo.height * 0.13;
      const travelSpan = silo.height * 0.62;
      for (let rIdx = 0; rIdx < 2; rIdx++) {
        const mesh = ringMeshRefs.current[sIdx * 2 + rIdx];
        if (!mesh) continue;
        if (hot) {
          const frac = (t * 0.66 + silo.phase + rIdx * 0.5) % 1;
          mesh.position.y = travelMin + frac * travelSpan;
        } else {
          mesh.position.y = deckTopY + silo.height * (rIdx === 0 ? 0.35 : 0.64);
        }
      }
    }

    if (commitLedMatRef.current) {
      const base = isDark ? 0.95 : 0.42;
      commitLedMatRef.current.emissiveIntensity = hot
        ? base + (isDark ? 1.25 : 0.52) * (0.5 + 0.5 * Math.sin(t * 5.8))
        : base + Math.sin(t * 2.1) * (isDark ? 0.25 : 0.1);
    }

    for (let i = 0; i < COMPACT_CARTRIDGE_YS.length; i++) {
      const mat = trayLedRefs.current[i];
      if (!mat) continue;
      const wave = 0.5 + 0.5 * Math.sin(t * (hot ? 5.2 : 1.9) - i * 0.9);
      mat.emissiveIntensity =
        (hot ? (isDark ? 0.85 : 0.38) : isDark ? 0.42 : 0.18) +
        wave * (hot ? (isDark ? 1.05 : 0.42) : isDark ? 0.3 : 0.12);
    }
  });

  const storageCat = tokens.categories.storage;
  const ctrlCat = tokens.categories.control;
  const healthyCol = tokens.status.healthy;

  return (
    <ArchShell
      id="artifact-registry"
      position={position}
      size={size}
      category="storage"
      title="OCI Registry"
      subtitle="rootfs-v1 / qemu-v1 · @sha256"
      badgeText="镜像归档"
      labelVisible={showLabels}
      labelScope="deck2"
      labelOffset={[0.1, 1.12, -0.25]}
      pinOffset={[0, 0.52, 0]}
      scenarioActive={scenarioActive || uploadingActive}
      disableLift
      plinthHeight={plinthH}
      bevelRadius={0.055}
    >
      {({ isHighlighted, xrayMode, interaction }) => {
        const hot = isHighlighted || uploadingActive;
        return (
          <group>
            {/* 3 Staggered Vertical LatheGeometry OCI Storage Silos */}
            {COMPACT_SILOS.map((silo, sIdx) => {
              const sightH = silo.height * 0.5;
              const sightCenterY = deckTopY + silo.height * 0.44;
              return (
                <group key={silo.key}>
                  <mesh
                    geometry={siloGeo}
                    position={[silo.x, deckTopY, silo.z]}
                    scale={[silo.radius, silo.height, silo.radius]}
                    castShadow
                    receiveShadow
                    {...interaction}
                  >
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, {
                        variant: sIdx === 0 ? 'base' : 'brushed',
                        highlighted: isHighlighted,
                        accentColor: storageCat.primary,
                        xray: xrayMode,
                      })}
                    />
                  </mesh>

                  {/* Recessed vertical sight-glass level gauge facing +Z */}
                  <group position={[silo.x, sightCenterY, silo.z + silo.radius * 0.95]}>
                    <mesh castShadow>
                      <boxGeometry args={[0.13, sightH + 0.06, 0.055]} />
                      <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
                    </mesh>
                    <mesh
                      position={[0, -sightH * (1 - silo.fillRatio) * 0.5, 0.026]}
                      raycast={() => null}
                    >
                      <boxGeometry args={[0.068, sightH * silo.fillRatio, 0.022]} />
                      <meshStandardMaterial
                        {...accentEmissiveProps(tokens, storageCat.primary, { active: hot })}
                      />
                    </mesh>
                  </group>

                  {/* Twin horizontal rising charging light rings */}
                  {[0, 1].map((rIdx) => (
                    <mesh
                      key={rIdx}
                      ref={(el) => {
                        ringMeshRefs.current[sIdx * 2 + rIdx] = el;
                      }}
                      position={[
                        silo.x,
                        deckTopY + silo.height * (rIdx === 0 ? 0.35 : 0.64),
                        silo.z,
                      ]}
                      rotation={[Math.PI / 2, 0, 0]}
                      raycast={() => null}
                    >
                      <torusGeometry args={[silo.radius * 1.09, 0.02, 8, 24]} />
                      <meshStandardMaterial
                        {...accentEmissiveProps(tokens, storageCat.primary, {
                          active: hot,
                          intensity: hot ? (tokens.mode === 'dark' ? 1.7 : 0.72) : undefined,
                        })}
                      />
                    </mesh>
                  ))}
                </group>
              );
            })}

            {/* Overhead Stainless Transfer Manifold Tying All 3 Silos */}
            <mesh
              position={[-0.73, deckTopY + 1.12, -0.39]}
              rotation={[0, 0.1, Math.PI / 2]}
              castShadow
              raycast={() => null}
            >
              <cylinderGeometry args={[0.04, 0.04, 1.04, 12]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
            </mesh>
            <mesh
              position={[-1.02, deckTopY + 0.96, 0.08]}
              rotation={[Math.PI / 2, 0, -0.45]}
              castShadow
              raycast={() => null}
            >
              <cylinderGeometry args={[0.036, 0.036, 0.88, 12]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
            </mesh>

            {/* Right Zone: Compact 3-Tier OCI Image Cartridge Shelf */}
            <group position={[1.08, deckTopY, -0.18]}>
              {[
                [-0.58, -0.56],
                [0.58, -0.56],
                [-0.58, 0.56],
                [0.58, 0.56],
              ].map(([px, pz], idx) => (
                <mesh key={idx} position={[px, 0.56, pz]} castShadow {...interaction}>
                  <boxGeometry args={[0.085, 1.12, 0.085]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
                </mesh>
              ))}
              <RoundedBox
                args={[1.28, 0.08, 1.24]}
                radius={0.025}
                smoothness={2}
                position={[0, 1.1, 0]}
                castShadow
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'base',
                    highlighted: isHighlighted,
                    accentColor: storageCat.primary,
                  })}
                />
              </RoundedBox>
              {COMPACT_CARTRIDGE_YS.map((cy, idx) => (
                <group key={idx} position={[0, cy, 0]}>
                  <RoundedBox
                    args={[1.08, 0.14, 1.04]}
                    radius={0.03}
                    smoothness={2}
                    castShadow
                    receiveShadow
                    {...interaction}
                  >
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, {
                        variant: idx % 2 === 0 ? 'base' : 'brushed',
                        highlighted: isHighlighted,
                        accentColor: storageCat.primary,
                      })}
                    />
                  </RoundedBox>
                  {/* Gold cartridge pull handle */}
                  <mesh position={[-0.28, 0, 0.54]} raycast={() => null}>
                    <boxGeometry args={[0.22, 0.048, 0.042]} />
                    <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold' })} />
                  </mesh>
                  {/* OCI digest layer LED */}
                  <mesh position={[0.18, 0, 0.535]} raycast={() => null}>
                    <boxGeometry args={[0.42, 0.036, 0.022]} />
                    <meshStandardMaterial
                      ref={(el) => {
                        trayLedRefs.current[idx] = el;
                      }}
                      {...accentEmissiveProps(tokens, idx < 2 ? storageCat.primary : ctrlCat.primary, {
                        active: hot,
                      })}
                    />
                  </mesh>
                </group>
              ))}
            </group>

            {/* Front-Center: Manifest Commit Lock Module + Glowing Emerald LED Dome + Valve */}
            <group position={[0.22, deckTopY, 0.64]}>
              <RoundedBox
                args={[0.88, 0.36, 0.64]}
                radius={0.04}
                smoothness={2}
                position={[0, 0.18, 0]}
                castShadow
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'dark',
                    highlighted: isHighlighted,
                    accentColor: healthyCol,
                  })}
                />
              </RoundedBox>
              {/* Machined bezel & glowing green Manifest Commit Lock LED dome */}
              <group position={[0.16, 0.39, 0]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.19, 0.22, 0.075, 18]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
                </mesh>
                <mesh position={[0, 0.055, 0]} raycast={() => null}>
                  <sphereGeometry args={[0.135, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
                  <meshStandardMaterial
                    ref={commitLedMatRef}
                    {...accentEmissiveProps(tokens, healthyCol, { active: true })}
                  />
                </mesh>
              </group>
              {/* Brass intake manifold handwheel */}
              <group position={[-0.24, 0.42, 0.02]}>
                <mesh>
                  <cylinderGeometry args={[0.032, 0.036, 0.1, 10]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
                </mesh>
                <mesh position={[0, 0.055, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.125, 0.024, 8, 18]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold' })} />
                </mesh>
              </group>
            </group>
          </group>
        );
      }}
    </ArchShell>
  );
};

/* ============================================================================
 * 2. PoolWarmBufferRack — Open 4-Pillar Skylight Gantry + 4 Bespoke Warm Pod
 *    Cartridges + Sliding Allocation Rails + Recycle Triad + Telemetry Console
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

const RUNTIME_PILL_XS = [-1.42, -0.48, 0.48, 1.42];
const RECYCLE_ROLLER_XS = [-1.3, -0.45, 0.45, 1.3];

export const PoolWarmBufferRack: React.FC<PoolWarmBufferRackProps> = ({
  position,
  size = [5.2, 3.4, 5.4],
  scenarioActive,
  allocatingActive,
  tokens,
  showLabels,
}) => {
  const [w, h, d] = size;
  const theme = tokens.mode;
  const isDark = theme === 'dark';
  const corrugatedTex = useMemo(() => getSilkscreenTexture(theme, 'corrugated-panel'), [theme]);

  const scannerGroupRef = useRef<THREE.Group>(null);
  const allocSlideGroupRef = useRef<THREE.Group>(null);
  const allocRingMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const warmCoreMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const recycleLampRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const stateRef = useRef({ scenarioActive, allocatingActive, isDark });
  stateRef.current = { scenarioActive, allocatingActive, isDark };

  useFrame(({ clock }, rawDelta) => {
    if (useAppStore.getState().level !== 'L2-OSB') return;
    const t = clock.getElapsedTime();
    const dt = Math.min(rawDelta, 0.05);
    const { scenarioActive: act, allocatingActive: alloc, isDark: dark } = stateRef.current;
    const hot = act || alloc;

    // Smooth PackedSchedule resBalanceScorer optical scanner sweeping along Z
    if (scannerGroupRef.current) {
      scannerGroupRef.current.position.z = Math.sin(t * (hot ? 2.1 : 0.75)) * 1.92;
    }

    // Slot 3 (ALLOCATING ->) glides eastward along twin linear slide rails
    if (allocSlideGroupRef.current) {
      const targetX = alloc ? 0.86 + Math.sin(t * 2.8) * 0.1 : 0.44;
      allocSlideGroupRef.current.position.x +=
        (targetX - allocSlideGroupRef.current.position.x) * Math.min(1, dt * 6);
    }

    // Pulsing emerald heartbeat cores on Slots 1 & 2 (WARM READY)
    for (let i = 0; i < 2; i++) {
      const mat = warmCoreMatRefs.current[i];
      if (!mat) continue;
      const beat = Math.pow(0.5 + 0.5 * Math.sin(t * 3.1 - i * 1.25), 2);
      mat.emissiveIntensity = (dark ? 0.75 : 0.32) + beat * (hot ? (dark ? 1.35 : 0.5) : dark ? 0.6 : 0.22);
    }

    // Pulsing amber propulsion rings on Slot 3 (ALLOCATING)
    for (let i = 0; i < 2; i++) {
      const mat = allocRingMatRefs.current[i];
      if (!mat) continue;
      const pulse = 0.5 + 0.5 * Math.sin(t * (alloc ? 6.5 : 2.6) - i * 1.4);
      mat.emissiveIntensity =
        (alloc ? (dark ? 1.15 : 0.48) : dark ? 0.58 : 0.25) + pulse * (alloc ? (dark ? 1.25 : 0.48) : dark ? 0.4 : 0.16);
    }

    // 3-lamp Delete | Restart (kill 1) | Noop sequential indicator cluster on Slot 4
    for (let i = 0; i < 3; i++) {
      const mat = recycleLampRefs.current[i];
      if (!mat) continue;
      const activeIdx = Math.floor(t * (hot ? 2.4 : 1.0)) % 3;
      const isLit = i === activeIdx;
      mat.emissiveIntensity = isLit
        ? dark
          ? 1.75
          : 0.72
        : dark
          ? 0.28
          : 0.12;
    }
  });

  const ctrlCat = tokens.categories.control;
  const vmCat = tokens.categories.vm;
  const storageCat = tokens.categories.storage;
  const netCat = tokens.categories.network;
  const secCat = tokens.categories.security;
  const memCat = tokens.categories.memory;

  const plinthH = 0.22;
  const yFloor = -h / 2 + plinthH; // -1.48 local
  const yRoof = h / 2 - 0.1; // +1.60 local
  const colH = yRoof - yFloor;
  const colMidY = yFloor + colH * 0.5;
  const pxMax = w / 2 - 0.22;
  const pzMax = d / 2 - 0.22;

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
      labelOffset={[-0.65, h / 2 + 0.45, 0.75]}
      pinOffset={[0, h / 2 - 0.12, 0]}
      scenarioActive={scenarioActive || allocatingActive}
      disableLift
      plinthHeight={plinthH}
      bevelRadius={0.06}
    >
      {({ isHighlighted, xrayMode, interaction }) => {
        const brushed = anodizedMetalProps(tokens, {
          variant: 'brushed',
          highlighted: isHighlighted,
          accentColor: ctrlCat.primary,
          xray: xrayMode,
        });
        const darkMat = anodizedMetalProps(tokens, { variant: 'dark', xray: xrayMode });
        const pcbMat = anodizedMetalProps(tokens, { variant: 'pcb' });
        const goldMat = anodizedMetalProps(tokens, { variant: 'gold' });

        return (
          <group>
            {/* Recessed PCB allocation backplane floor */}
            <mesh position={[0, yFloor + 0.03, -0.18]} receiveShadow raycast={() => null}>
              <boxGeometry args={[w - 0.62, 0.06, d - 0.96]} />
              <meshPhysicalMaterial {...pcbMat} />
            </mesh>

            {/* Open 4-Pillar Beveled Steel Gantry Frame (Zero Opaque Roof!) */}
            {[
              [-pxMax, -pzMax],
              [pxMax, -pzMax],
              [-pxMax, pzMax],
              [pxMax, pzMax],
            ].map(([px, pz], idx) => (
              <group key={idx} position={[px, colMidY, pz]}>
                <RoundedBox
                  args={[0.2, colH, 0.2]}
                  radius={0.035}
                  smoothness={2}
                  castShadow
                  {...interaction}
                >
                  <meshPhysicalMaterial {...brushed} />
                </RoundedBox>
                {/* Base & crown clamping collars */}
                <mesh position={[0, -colH * 0.5 + 0.08, 0]}>
                  <boxGeometry args={[0.27, 0.14, 0.27]} />
                  <meshPhysicalMaterial {...darkMat} />
                </mesh>
                <mesh position={[0, colH * 0.5 - 0.06, 0]}>
                  <boxGeometry args={[0.27, 0.12, 0.27]} />
                  <meshPhysicalMaterial {...darkMat} />
                </mesh>
              </group>
            ))}

            {/* Open Perimeter Roof Frame Rails + Translucent Frosted-Glass Skylight */}
            <group position={[0, yRoof, 0]}>
              {/* Left & right skylight side rails */}
              {[-pxMax, pxMax].map((rx, idx) => (
                <RoundedBox
                  key={idx}
                  args={[0.18, 0.14, d - 0.28]}
                  radius={0.03}
                  smoothness={2}
                  position={[rx, 0, 0]}
                  castShadow
                  {...interaction}
                >
                  <meshPhysicalMaterial {...darkMat} />
                </RoundedBox>
              ))}
              {/* Front & rear skylight header beams */}
              {[-pzMax, pzMax].map((rz, idx) => (
                <RoundedBox
                  key={idx}
                  args={[w - 0.28, 0.14, 0.18]}
                  radius={0.03}
                  smoothness={2}
                  position={[0, 0, rz]}
                  castShadow
                  {...interaction}
                >
                  <meshPhysicalMaterial {...darkMat} />
                </RoundedBox>
              ))}
              {/* Translucent Frosted-Glass Skylight Roof (100% overhead visibility!) */}
              <mesh position={[0, 0.02, 0]} raycast={() => null}>
                <boxGeometry args={[w - 0.62, 0.045, d - 0.62]} />
                <meshPhysicalMaterial
                  {...frostedGlassProps(tokens, {
                    highlighted: isHighlighted,
                    accentColor: ctrlCat.primary,
                    opacity: isDark ? 0.15 : 0.2,
                  })}
                />
                <Edges color={isHighlighted ? ctrlCat.primary : ctrlCat.edge} threshold={18} />
              </mesh>
              {/* Two slim architectural skylight mullions */}
              {[-0.85, 0.85].map((mz, idx) => (
                <mesh key={idx} position={[0, 0.035, mz]} raycast={() => null}>
                  <boxGeometry args={[w - 0.62, 0.045, 0.05]} />
                  <meshPhysicalMaterial {...brushed} />
                </mesh>
              ))}
            </group>

            {/* Twin Slim Overhead Guide Rails & Front-Edge PackedSchedule Scanner Bar */}
            {[-pxMax + 0.26, pxMax - 0.26].map((gx, idx) => (
              <mesh
                key={idx}
                position={[gx, yRoof - 0.2, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                raycast={() => null}
              >
                <cylinderGeometry args={[0.026, 0.026, d - 0.68, 10]} />
                <meshPhysicalMaterial {...brushed} />
              </mesh>
            ))}
            <group ref={scannerGroupRef} position={[0, yRoof - 0.2, 0]} raycast={() => null}>
              {/* Slim machined optical carriage bar */}
              <mesh>
                <boxGeometry args={[w - 0.72, 0.065, 0.14]} />
                <meshPhysicalMaterial {...darkMat} />
              </mesh>
              {/* Luminous PackedSchedule resBalanceScorer scanning beam strip */}
              <mesh position={[0, -0.04, 0]}>
                <boxGeometry args={[w - 0.96, 0.032, 0.08]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, ctrlCat.primary, {
                    active: isHighlighted || allocatingActive,
                  })}
                />
              </mesh>
            </group>

            {/* ===================== SLOTS 1 & 2 (WARM READY): Corrugated Cartridges + Bail + Emerald Core ===================== */}
            {[
              { z: -1.78, xOff: -0.22, idx: 0 },
              { z: -0.68, xOff: -0.06, idx: 1 },
            ].map(({ z, xOff, idx }) => (
              <group key={idx} position={[xOff, yFloor + 0.88, z]}>
                {/* Corrugated ribbed anodized container cartridge */}
                <RoundedBox
                  args={[3.72, 1.48, 0.86]}
                  radius={0.055}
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
                  <Edges
                    color={isHighlighted ? vmCat.primary : tokens.materials.chamferEdge}
                    threshold={18}
                  />
                </RoundedBox>

                {/* Brushed vertical reinforcement end-caps */}
                {[-1.78, 1.78].map((ex, eIdx) => (
                  <mesh key={eIdx} position={[ex, 0, 0]} castShadow>
                    <boxGeometry args={[0.12, 1.54, 0.9]} />
                    <meshPhysicalMaterial {...darkMat} />
                  </mesh>
                ))}

                {/* Overhead U-Shaped Stainless Handle Bail Bar (distinctive cartridge silhouette!) */}
                <group position={[0, 0.86, 0]} raycast={() => null}>
                  <mesh position={[-1.02, -0.06, 0]}>
                    <cylinderGeometry args={[0.032, 0.032, 0.24, 10]} />
                    <meshPhysicalMaterial {...brushed} />
                  </mesh>
                  <mesh position={[1.02, -0.06, 0]}>
                    <cylinderGeometry args={[0.032, 0.032, 0.24, 10]} />
                    <meshPhysicalMaterial {...brushed} />
                  </mesh>
                  <mesh position={[0, 0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.036, 0.036, 2.08, 12]} />
                    <meshPhysicalMaterial {...brushed} />
                  </mesh>
                </group>

                {/* Glowing Emerald Cylindrical Heartbeat Core inside Frosted Glass Shroud */}
                <group position={[0, 0.94, 0]}>
                  <mesh position={[0, -0.16, 0]}>
                    <cylinderGeometry args={[0.24, 0.28, 0.08, 18]} />
                    <meshPhysicalMaterial {...brushed} />
                  </mesh>
                  <mesh position={[0, 0.14, 0]} raycast={() => null}>
                    <cylinderGeometry args={[0.19, 0.19, 0.56, 18]} />
                    <meshPhysicalMaterial
                      {...frostedGlassProps(tokens, {
                        highlighted: isHighlighted,
                        accentColor: vmCat.primary,
                        opacity: 0.34,
                      })}
                    />
                  </mesh>
                  <mesh position={[0, 0.14, 0]} raycast={() => null}>
                    <cylinderGeometry args={[0.1, 0.1, 0.5, 16]} />
                    <meshStandardMaterial
                      ref={(el) => {
                        warmCoreMatRefs.current[idx] = el;
                      }}
                      {...accentEmissiveProps(tokens, vmCat.primary, { active: true })}
                    />
                  </mesh>
                  <mesh position={[0, 0.44, 0]}>
                    <cylinderGeometry args={[0.21, 0.21, 0.06, 18]} />
                    <meshPhysicalMaterial {...darkMat} />
                  </mesh>
                </group>

                {/* East-facing ready status strip */}
                <mesh position={[1.86, 0, 0]} raycast={() => null}>
                  <boxGeometry args={[0.035, 1.02, 0.22]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, vmCat.primary, { active: isHighlighted })}
                  />
                </mesh>
              </group>
            ))}

            {/* ===================== SLOT 3 (ALLOCATING ->): Twin Slide Rails + East-Protruding Ejection Cartridge ===================== */}
            <group position={[0, yFloor, 0.42]}>
              {/* Twin Brushed Linear Slide Rails protruding eastward (+X toward Center Pod!) */}
              {[-0.36, 0.36].map((rz, idx) => (
                <group key={idx} position={[0.55, 0.16, rz]}>
                  {/* Machined rail base channel */}
                  <mesh position={[0, -0.06, 0]} castShadow>
                    <boxGeometry args={[4.85, 0.08, 0.12]} />
                    <meshPhysicalMaterial {...darkMat} />
                  </mesh>
                  {/* Polished steel linear guide rod */}
                  <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                    <cylinderGeometry args={[0.042, 0.042, 4.92, 12]} />
                    <meshPhysicalMaterial {...brushed} />
                  </mesh>
                  {/* Eastward rail end-stop pillow block */}
                  <mesh position={[2.44, -0.02, 0]} castShadow>
                    <boxGeometry args={[0.12, 0.2, 0.16]} />
                    <meshPhysicalMaterial {...brushed} />
                  </mesh>
                </group>
              ))}

              {/* Sliding Ejecting Cartridge with Pulsing Amber Propulsion Rings */}
              <group ref={allocSlideGroupRef} position={[0.44, 0.98, 0]}>
                {/* Linear bearing pillow-block carriages riding on rails */}
                {[-1.2, 1.2].map((bx, idx) =>
                  [-0.36, 0.36].map((bz, zIdx) => (
                    <mesh key={`${idx}-${zIdx}`} position={[bx, -0.82, bz]} castShadow>
                      <boxGeometry args={[0.32, 0.16, 0.16]} />
                      <meshPhysicalMaterial {...brushed} />
                    </mesh>
                  )),
                )}

                {/* Ribbed cartridge housing */}
                <RoundedBox
                  args={[3.46, 1.44, 0.84]}
                  radius={0.055}
                  smoothness={2}
                  castShadow
                  receiveShadow
                  {...interaction}
                >
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, {
                      variant: 'base',
                      highlighted: isHighlighted || allocatingActive,
                      accentColor: storageCat.primary,
                      xray: xrayMode,
                      map: corrugatedTex,
                    })}
                  />
                  <Edges color={storageCat.primary} threshold={18} />
                </RoundedBox>

                {/* Twin Pulsing Amber Propulsion Rings encircling the cartridge along X (elliptically fitted for zero neighbor clip) */}
                {[-0.82, 0.82].map((rx, rIdx) => (
                  <mesh
                    key={rIdx}
                    position={[rx, 0, 0]}
                    rotation={[0, Math.PI / 2, 0]}
                    scale={[0.62, 0.98, 1.0]}
                    raycast={() => null}
                  >
                    <torusGeometry args={[0.8, 0.048, 12, 32]} />
                    <meshStandardMaterial
                      ref={(el) => {
                        allocRingMatRefs.current[rIdx] = el;
                      }}
                      {...accentEmissiveProps(tokens, storageCat.primary, {
                        active: allocatingActive || isHighlighted,
                      })}
                    />
                  </mesh>
                ))}

                {/* Eastward aerodynamic docking nose & glowing allocation beacon */}
                <mesh position={[1.79, 0, 0]} castShadow {...interaction}>
                  <boxGeometry args={[0.14, 1.12, 0.64]} />
                  <meshPhysicalMaterial {...darkMat} />
                </mesh>
                <mesh position={[1.88, 0, 0]} raycast={() => null}>
                  <boxGeometry args={[0.045, 0.88, 0.36]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, storageCat.primary, { active: true })}
                  />
                </mesh>
              </group>
            </group>

            {/* ===================== SLOT 4 (RECYCLE): Lower Return Rollers + 3-Lamp Cluster + RecycleTriadRelief ===================== */}
            <group position={[-0.12, yFloor, 1.46]}>
              {/* Dark roller bed frame + 4 Chrome Cylindrical Return Rollers */}
              {[-0.42, 0.42].map((rz, idx) => (
                <mesh key={idx} position={[0, 0.14, rz]} castShadow>
                  <boxGeometry args={[3.78, 0.12, 0.08]} />
                  <meshPhysicalMaterial {...darkMat} />
                </mesh>
              ))}
              {RECYCLE_ROLLER_XS.map((rx, idx) => (
                <mesh
                  key={idx}
                  position={[rx, 0.15, 0]}
                  rotation={[Math.PI / 2, 0, 0]}
                  castShadow
                >
                  <cylinderGeometry args={[0.085, 0.085, 0.82, 14]} />
                  <meshPhysicalMaterial {...brushed} />
                </mesh>
              ))}

              {/* Compact Return Cartridge resting cleanly on top of rollers */}
              <group position={[0, 0.88, 0]}>
                <RoundedBox
                  args={[3.58, 1.28, 0.82]}
                  radius={0.055}
                  smoothness={2}
                  castShadow
                  receiveShadow
                  {...interaction}
                >
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, {
                      variant: 'dark',
                      highlighted: isHighlighted,
                      accentColor: netCat.primary,
                      xray: xrayMode,
                    })}
                  />
                  <Edges color={netCat.edge} threshold={18} />
                </RoundedBox>

                {/* Front-Mounted 3-Lamp Delete | Restart (kill 1) | Noop Status Cluster */}
                <group position={[-0.78, 0.04, 0.43]}>
                  <RoundedBox args={[1.38, 0.42, 0.08]} radius={0.025} smoothness={2}>
                    <meshPhysicalMaterial {...brushed} />
                  </RoundedBox>
                  {[
                    { x: -0.42, col: secCat.primary }, // Delete
                    { x: 0.0, col: storageCat.primary }, // Restart (kill 1)
                    { x: 0.42, col: ctrlCat.primary }, // Noop
                  ].map((lamp, lIdx) => (
                    <group key={lIdx} position={[lamp.x, 0, 0.048]}>
                      <mesh rotation={[Math.PI / 2, 0, 0]}>
                        <cylinderGeometry args={[0.125, 0.14, 0.04, 16]} />
                        <meshPhysicalMaterial {...darkMat} />
                      </mesh>
                      <mesh position={[0, 0, 0.025]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                        <cylinderGeometry args={[0.088, 0.088, 0.032, 16]} />
                        <meshStandardMaterial
                          ref={(el) => {
                            recycleLampRefs.current[lIdx] = el;
                          }}
                          {...accentEmissiveProps(tokens, lamp.col, { active: true })}
                        />
                      </mesh>
                    </group>
                  ))}
                </group>

                {/* Sculpted 3D RecycleTriadRelief Emblem mounted on machined circular badge medallion */}
                <mesh position={[0.88, 0.04, 0.425]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.42, 0.44, 0.04, 20]} />
                  <meshPhysicalMaterial {...brushed} />
                </mesh>
                <RecycleTriadRelief
                  tokens={tokens}
                  color={netCat.primary}
                  scale={0.76}
                  active={isHighlighted || scenarioActive}
                  position={[0.88, 0.04, 0.455]}
                />

                {/* Top brushed return rail bar */}
                <mesh position={[0, 0.67, 0]} raycast={() => null}>
                  <boxGeometry args={[2.9, 0.05, 0.24]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, netCat.primary, { active: isHighlighted })}
                  />
                </mesh>
              </group>
            </group>

            {/* ===================== FRONT SLOPED ANODIZED TELEMETRY CONSOLE ===================== */}
            <group position={[0, yFloor + 0.24, pzMax - 0.12]}>
              {/* Console wedge housing */}
              <RoundedBox
                args={[4.15, 0.36, 0.56]}
                radius={0.04}
                smoothness={2}
                castShadow
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial {...darkMat} />
              </RoundedBox>
              {/* 32-degree sloped front instrument fascia */}
              <group position={[0, 0.16, 0.16]} rotation={[-0.56, 0, 0]}>
                <RoundedBox args={[3.92, 0.32, 0.06]} radius={0.02} smoothness={2} {...interaction}>
                  <meshPhysicalMaterial {...brushed} />
                </RoundedBox>
                {/* 4 Multi-Runtime Status Pills (runc / gVisor / Kata / PoolRef:*) */}
                {RUNTIME_PILL_XS.map((rx, pIdx) => {
                  const pillColors = [ctrlCat.primary, vmCat.primary, memCat.primary, storageCat.primary];
                  return (
                    <mesh key={pIdx} position={[rx, 0.03, 0.038]} raycast={() => null}>
                      <boxGeometry args={[0.72, 0.09, 0.022]} />
                      <meshStandardMaterial
                        {...accentEmissiveProps(tokens, pillColors[pIdx], {
                          active: isHighlighted || allocatingActive,
                        })}
                      />
                    </mesh>
                  );
                })}
                {/* Gold telemetry bus pins along lower lip */}
                {[-1.5, -1.1, -0.7, 0.7, 1.1, 1.5].map((gx, gIdx) => (
                  <mesh key={gIdx} position={[gx, -0.09, 0.036]} raycast={() => null}>
                    <boxGeometry args={[0.08, 0.045, 0.025]} />
                    <meshPhysicalMaterial {...goldMat} />
                  </mesh>
                ))}
              </group>
            </group>
          </group>
        );
      }}
    </ArchShell>
  );
};

/* ============================================================================
 * 3. DissectedContainerPodShell — Cutaway Glass Pod Enclosure + Stepped PCB
 *    Amphitheater Floor + Unit 1 Top-Rear InitContainer Overhead Rail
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
  size = [5.8, 4.3, 6.2],
  scenarioActive,
  tokens,
  showLabels,
  children,
}) => {
  const [w, h, d] = size;
  const state = useEntityModelState('container-sandbox-pod', 'vm', scenarioActive);
  const { cat, isSelected, isHighlighted, xrayMode, interaction } = state;
  const isDark = tokens.mode === 'dark';
  const pcbTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'pcb-traces'), [tokens.mode]);

  const execdPulseRef = useRef<THREE.Mesh>(null);
  const egressPulseRef = useRef<THREE.Mesh>(null);
  const stateRef = useRef({ scenarioActive, isHighlighted });
  stateRef.current = { scenarioActive, isHighlighted };

  useFrame(({ clock }) => {
    if (useAppStore.getState().level !== 'L2-OSB') return;
    const t = clock.getElapsedTime();
    const hot = stateRef.current.scenarioActive || stateRef.current.isHighlighted;
    const spd = hot ? 0.85 : 0.38;

    // Left vertical execd-installer injection bead dropping down toward OsbPodExecdUnit
    if (execdPulseRef.current) {
      const p = (t * spd) % 1;
      execdPulseRef.current.position.set(-1.25, 1.38 - p * 1.16, -2.02);
    }

    // Right vertical egress-init startup fence bead dropping down rear-right pipe
    if (egressPulseRef.current) {
      const p = (t * spd + 0.42) % 1;
      egressPulseRef.current.position.set(2.38, 1.38 - p * 2.95, -2.15);
    }
  });

  const ctrlCat = tokens.categories.control;
  const secCat = tokens.categories.security;
  const brushed = anodizedMetalProps(tokens, {
    variant: 'brushed',
    highlighted: isHighlighted,
    accentColor: cat.primary,
  });
  const darkMat = anodizedMetalProps(tokens, {
    variant: 'dark',
    highlighted: isHighlighted,
    accentColor: cat.primary,
  });

  // Exact structural vertical elevations (local to Pod center y = 0.67):
  // - Pod base bottom: -h/2 = -2.15 (flush on stage floor y = -1.48)
  // - Lower PCB floor top: -1.79 (SidecarEgressUnit bottom sits 100% flush here!)
  // - Stepped rear equipment terrace top: -1.395 (OsbPodExecdUnit & TaskExecutorUnit sit 100% flush here!)
  const yBaseBottom = -h / 2; // -2.15
  const baseThick = 0.36;
  const yLowerFloor = yBaseBottom + baseThick; // -1.79
  const terraceH = 0.395; // top at -1.395 (OsbPodExecdUnit & TaskExecutorUnit sit flush here!)
  const yRoof = h / 2 - 0.06; // +2.09
  const colH = yRoof - yLowerFloor;
  const colMidY = yLowerFloor + colH * 0.5;
  const cx = w / 2 - 0.1; // 2.80
  const cz = d / 2 - 0.1; // 3.00

  return (
    <group position={position}>
      {/* ===================== BASE CHASSIS & RECESSED SHARED-NETWORK PCB FLOOR ===================== */}
      <RoundedBox
        args={[w, baseThick, d]}
        radius={0.055}
        smoothness={3}
        position={[0, yBaseBottom + baseThick * 0.5, 0]}
        castShadow
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial {...darkMat} />
        <Edges color={isHighlighted ? cat.primary : cat.edge} threshold={18} />
      </RoundedBox>

      {/* Recessed Shared-Network PCB Floor Inlay (pcb-traces silkscreen) */}
      <mesh position={[0, yLowerFloor + 0.008, 0]} receiveShadow raycast={() => null}>
        <boxGeometry args={[w - 0.42, 0.02, d - 0.42]} />
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'pcb',
            map: pcbTex,
          })}
        />
      </mesh>

      {/* Stepped Rear Equipment Riser Terrace (grounds OsbPodExecdUnit & TaskExecutorUnit flush at y = -1.395) */}
      <group position={[0, yLowerFloor + terraceH * 0.5, -0.96]}>
        <RoundedBox
          args={[w - 0.48, terraceH, 3.4]}
          radius={0.04}
          smoothness={2}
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
          <Edges color={tokens.materials.chamferEdge} threshold={18} />
        </RoundedBox>
        {/* Top PCB trace strip inset on terrace */}
        <mesh position={[0, terraceH * 0.5 + 0.005, 0]} receiveShadow raycast={() => null}>
          <boxGeometry args={[w - 0.68, 0.012, 3.16]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'pcb', map: pcbTex })} />
        </mesh>
        {/* Front fascia brushed riser trim & 3 glowing under-terrace shared-netns bus bars */}
        <mesh position={[0, 0, 1.71]} raycast={() => null}>
          <boxGeometry args={[w - 0.68, 0.07, 0.035]} />
          <meshPhysicalMaterial {...brushed} />
        </mesh>
        {[-1.25, 0.0, 1.25].map((bx, idx) => (
          <mesh key={idx} position={[bx, -0.09, 1.715]} raycast={() => null}>
            <boxGeometry args={[0.58, 0.045, 0.032]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, idx === 0 ? cat.primary : idx === 1 ? secCat.primary : ctrlCat.primary, {
                active: isHighlighted,
              })}
            />
          </mesh>
        ))}
      </group>

      {/* ===================== 4 BEVELED ANODIZED CORNER L-COLUMNS & TOP FRAME ===================== */}
      {[
        [-cx, -cz, 1, 1],
        [cx, -cz, -1, 1],
        [-cx, cz, 1, -1],
        [cx, cz, -1, -1],
      ].map(([px, pz, sx, sz], idx) => (
        <group key={idx} position={[px, colMidY, pz]}>
          {/* L-column X-wing */}
          <mesh position={[sx * 0.1, 0, 0]} castShadow {...interaction}>
            <boxGeometry args={[0.24, colH, 0.09]} />
            <meshPhysicalMaterial {...brushed} />
          </mesh>
          {/* L-column Z-wing */}
          <mesh position={[0, 0, sz * 0.1]} castShadow {...interaction}>
            <boxGeometry args={[0.09, colH, 0.24]} />
            <meshPhysicalMaterial {...brushed} />
          </mesh>
          {/* Corner spine cap */}
          <mesh position={[0, 0, 0]} castShadow>
            <boxGeometry args={[0.11, colH, 0.11]} />
            <meshPhysicalMaterial {...darkMat} />
          </mesh>
        </group>
      ))}

      {/* Top Perimeter Skylight Header Beams (open roof skylight so inner chambers receive full key light!) */}
      <mesh position={[0, yRoof, -cz]} castShadow {...interaction}>
        <boxGeometry args={[w - 0.16, 0.12, 0.14]} />
        <meshPhysicalMaterial {...darkMat} />
      </mesh>
      <mesh position={[0, yRoof, cz]} castShadow {...interaction}>
        <boxGeometry args={[w - 0.16, 0.12, 0.14]} />
        <meshPhysicalMaterial {...darkMat} />
      </mesh>
      {[-cx, cx].map((rx, idx) => (
        <mesh key={idx} position={[rx, yRoof, 0]} castShadow {...interaction}>
          <boxGeometry args={[0.14, 0.12, d - 0.16]} />
          <meshPhysicalMaterial {...darkMat} />
        </mesh>
      ))}

      {/* Cutaway Frosted-Glass Enclosure Walls (Rear, Left, Right — Open Front Diorama, Non-Raycast!) */}
      {/* Rear Glass Wall */}
      <mesh position={[0, colMidY, -cz]} raycast={() => null}>
        <boxGeometry args={[w - 0.34, colH - 0.14, 0.05]} />
        <meshPhysicalMaterial
          {...frostedGlassProps(tokens, {
            highlighted: isHighlighted,
            accentColor: cat.primary,
            opacity: xrayMode ? 0.1 : isDark ? 0.18 : 0.24,
          })}
        />
        <Edges color={isHighlighted ? cat.primary : cat.edge} threshold={15} />
      </mesh>
      {/* Left & Right Cutaway Side Glass Walls */}
      {[-cx, cx].map((sx, idx) => (
        <mesh key={idx} position={[sx, colMidY, 0]} raycast={() => null}>
          <boxGeometry args={[0.05, colH - 0.14, d - 0.34]} />
          <meshPhysicalMaterial
            {...frostedGlassProps(tokens, {
              highlighted: isHighlighted,
              accentColor: cat.primary,
              opacity: xrayMode ? 0.09 : isDark ? 0.16 : 0.22,
            })}
          />
          <Edges color={isHighlighted ? cat.primary : cat.edge} threshold={15} />
        </mesh>
      ))}

      {/* ===================== UNIT 1: TOP-REAR INITCONTAINER OVERHEAD RAIL (local [0, 1.68, -2.15]) ===================== */}
      <group position={[0, 1.68, -2.15]}>
        {/* Structural overhead cross-beam bolted directly to Pod L-columns & roof rail (ZERO floating!) */}
        <RoundedBox
          args={[w - 0.34, 0.14, 0.22]}
          radius={0.025}
          smoothness={2}
          position={[0, 0.22, 0]}
          castShadow
          {...interaction}
        >
          <meshPhysicalMaterial {...brushed} />
        </RoundedBox>
        {/* Twin vertical hanger struts up to Pod roof header (yRoof = 2.09 -> local +0.41) */}
        {[-1.95, 0.0, 1.95].map((hx, idx) => (
          <mesh key={idx} position={[hx, 0.32, 0]} castShadow raycast={() => null}>
            <boxGeometry args={[0.1, 0.22, 0.16]} />
            <meshPhysicalMaterial {...darkMat} />
          </mesh>
        ))}
        {/* Side wall cantilever gussets tying into rear L-columns */}
        {[-2.58, 2.58].map((gx, idx) => (
          <mesh key={idx} position={[gx, 0.22, -0.42]} castShadow raycast={() => null}>
            <boxGeometry args={[0.12, 0.16, 0.88]} />
            <meshPhysicalMaterial {...darkMat} />
          </mesh>
        ))}

        {/* LEFT SUSPENDED GANTRY POD: `execd-installer` (emerald mounting arm + vertical stainless injection conduit) */}
        <group position={[-1.25, -0.06, 0.04]}>
          <RoundedBox
            args={[1.72, 0.44, 0.72]}
            radius={0.045}
            smoothness={2}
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
            <Edges color={cat.edge} threshold={18} />
          </RoundedBox>
          {/* Glowing emerald /opt/opensandbox binary cartridge window */}
          <mesh position={[0, 0.02, 0.37]} raycast={() => null}>
            <boxGeometry args={[1.24, 0.14, 0.03]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, cat.primary, { active: true })}
            />
          </mesh>
          {/* Articulated emerald mounting arm collar beneath dispenser */}
          <mesh position={[0, -0.26, 0.08]} castShadow>
            <cylinderGeometry args={[0.16, 0.2, 0.12, 16]} />
            <meshPhysicalMaterial {...brushed} />
          </mesh>
          <mesh position={[0, -0.33, 0.08]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.16, 0.024, 8, 20]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted })}
            />
          </mesh>
        </group>

        {/* RIGHT SUSPENDED GANTRY POD: `egress-init` (crimson startup fence lock + vertical drop pipe) */}
        <group position={[1.25, -0.06, 0.04]}>
          <RoundedBox
            args={[1.72, 0.44, 0.72]}
            radius={0.045}
            smoothness={2}
            castShadow
            receiveShadow
            {...interaction}
          >
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'dark',
                highlighted: isHighlighted,
                accentColor: secCat.primary,
              })}
            />
            <Edges color={secCat.edge} threshold={18} />
          </RoundedBox>
          {/* Crimson startup fence bar */}
          <mesh position={[-0.22, 0.02, 0.37]} raycast={() => null}>
            <boxGeometry args={[0.88, 0.14, 0.03]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, secCat.primary, { active: true })}
            />
          </mesh>
          {/* Sculpted PadlockRelief emblem on front-right */}
          <PadlockRelief
            tokens={tokens}
            color={secCat.primary}
            scale={0.74}
            active={isHighlighted || scenarioActive}
            position={[0.52, -0.02, 0.42]}
          />
          {/* Horizontal stainless manifold pipe heading east to rear-right drop column */}
          <mesh position={[0.99, -0.06, -0.04]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.042, 0.042, 0.56, 10]} />
            <meshPhysicalMaterial {...brushed} />
          </mesh>
        </group>
      </group>

      {/* Vertical Stainless Injection Conduit from `execd-installer` straight down into `OsbPodExecdUnit` */}
      <group raycast={() => null}>
        <mesh position={[-1.25, 0.78, -2.02]} castShadow>
          <cylinderGeometry args={[0.052, 0.052, 1.24, 12]} />
          <meshPhysicalMaterial {...brushed} />
        </mesh>
        {/* Flanged 90-deg elbow turning forward into rear of OsbPodExecdUnit */}
        <mesh position={[-1.25, 0.16, -1.84]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.052, 0.052, 0.38, 12]} />
          <meshPhysicalMaterial {...brushed} />
        </mesh>
        <mesh position={[-1.25, 0.16, -2.02]}>
          <sphereGeometry args={[0.075, 10, 10]} />
          <meshPhysicalMaterial {...darkMat} />
        </mesh>
        {/* Animated emerald injection bead */}
        <mesh ref={execdPulseRef} position={[-1.25, 0.9, -2.02]}>
          <sphereGeometry args={[0.078, 10, 10]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, cat.primary, { active: true })}
          />
        </mesh>
      </group>

      {/* Vertical Stainless Drop Pipe from `egress-init` down rear-right corner & forward to `SidecarEgressUnit` */}
      <group raycast={() => null}>
        <mesh position={[2.38, -0.04, -2.15]} castShadow>
          <cylinderGeometry args={[0.044, 0.044, 3.24, 10]} />
          <meshPhysicalMaterial {...brushed} />
        </mesh>
        {/* Lower elbow running forward along right inner floor edge into SidecarEgressUnit */}
        <mesh position={[2.38, -1.66, -0.25]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.044, 0.044, 3.82, 10]} />
          <meshPhysicalMaterial {...brushed} />
        </mesh>
        <mesh position={[2.38, -1.66, -2.15]}>
          <sphereGeometry args={[0.068, 10, 10]} />
          <meshPhysicalMaterial {...darkMat} />
        </mesh>
        {/* Animated crimson fence-lock initialization bead */}
        <mesh ref={egressPulseRef} position={[2.38, 0.4, -2.15]}>
          <sphereGeometry args={[0.072, 10, 10]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, secCat.primary, { active: true })}
          />
        </mesh>
      </group>

      {/* Unmistakable SelectionBeacon for Container Sandbox Pod */}
      <SelectionBeacon size={size} color={cat.primary} active={isSelected} />

      {/* Pod Main SpatialTag (centered cleanly above Pod roof, clear of left OperatorTower and lower-right InitContainer) */}
      {showLabels && (
        <SpatialTag
          position={[-0.55, h / 2 + 0.72, -d / 2 + 0.45]}
          anchorPosition={[-0.55, h / 2 - 0.05, -d / 2 + 0.45]}
          accentColor={cat.primary}
          highlighted={isHighlighted}
          entityId="container-sandbox-pod"
          scope="deck3"
          zIndex={15}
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

      {/* Unit 1 Compact SpatialTag: InitContainer Overhead Rail */}
      {showLabels && (
        <SpatialTag
          position={[1.55, h / 2 + 0.36, -2.15]}
          anchorPosition={[0.45, 1.88, -2.15]}
          accentColor={ctrlCat.primary}
          highlighted={isHighlighted}
          entityId="container-sandbox-pod"
          scope="deck3"
          zIndex={13}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isHighlighted ? ctrlCat.primary : tokens.scene.labelBorder}`,
              color: tokens.scene.labelText,
            }}
          >
            <div className="spatial-label-title" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: ctrlCat.primary,
                  display: 'inline-block',
                  flexShrink: 0,
                }}
              />
              <span>InitContainer · execd-installer &amp; egress-init</span>
            </div>
          </div>
        </SpatialTag>
      )}

      {/* Grounded internal chamber units */}
      {children}
    </group>
  );
};

/* ============================================================================
 * 4. OsbPodExecdUnit — Unit 2 (Rear-Left Main Container inside Pod)
 *    28° angled terminal screen + glowing emerald PID 1 cylindrical core +
 *    4 color-coded multi-runtime blade LEDs + :44772 gold pin headers
 *    Entity: `guest-execd` (scope="deck3")
 * ========================================================================== */
export interface OsbPodExecdUnitProps {
  position: Vec3;
  size?: Vec3;
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const POD_RUNTIME_BLADES: Array<{ x: number; kind: 'jupyter' | 'cmd' | 'pty' | 'bwrap' }> = [
  { x: -0.88, kind: 'jupyter' },
  { x: -0.56, kind: 'cmd' },
  { x: -0.24, kind: 'pty' },
  { x: 0.08, kind: 'bwrap' },
];

const HEADER_PIN_XS = [0.22, 0.34, 0.46, 0.58, 0.7, 0.82];

export const OsbPodExecdUnit: React.FC<OsbPodExecdUnitProps> = ({
  position,
  size = [2.35, 1.75, 2.35],
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const [, h] = size;
  const plinthH = 0.18;
  const yFloor = -h / 2 + plinthH; // -0.695
  const isDark = tokens.mode === 'dark';
  const terminalTex = useMemo(
    () => getSilkscreenTexture(tokens.mode, 'terminal-code'),
    [tokens.mode],
  );

  const pidCoreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const bladeLedRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const stateRef = useRef({ scenarioActive, isDark });
  stateRef.current = { scenarioActive, isDark };

  useFrame(({ clock }) => {
    if (useAppStore.getState().level !== 'L2-OSB') return;
    const t = clock.getElapsedTime();
    const { scenarioActive: act, isDark: dark } = stateRef.current;

    if (pidCoreMatRef.current) {
      const beat = Math.pow(0.5 + 0.5 * Math.sin(t * 3.6), 2);
      pidCoreMatRef.current.emissiveIntensity =
        (dark ? 0.9 : 0.36) + beat * (act ? (dark ? 1.65 : 0.65) : dark ? 0.85 : 0.32);
    }

    for (let i = 0; i < POD_RUNTIME_BLADES.length; i++) {
      const mat = bladeLedRefs.current[i];
      if (!mat) continue;
      const wave = 0.5 + 0.5 * Math.sin(t * (act ? 4.8 : 2.0) - i * 0.85);
      mat.emissiveIntensity =
        (act ? (dark ? 0.95 : 0.42) : dark ? 0.48 : 0.2) + wave * (act ? (dark ? 0.95 : 0.38) : dark ? 0.32 : 0.14);
    }
  });

  const vmCat = tokens.categories.vm;
  const ctrlCat = tokens.categories.control;
  const dpCat = tokens.categories.dataplane;
  const memCat = tokens.categories.memory;
  const secCat = tokens.categories.security;
  const healthyCol = tokens.status.healthy;
  const terminalTilt = (-28 * Math.PI) / 180;

  return (
    <ArchShell
      id="guest-execd"
      position={position}
      size={size}
      category="vm"
      title="sandbox + execd"
      subtitle="execd --init · :44772 · Jupyter/PTY/bwrap"
      badgeText="主容器"
      labelVisible={showLabels}
      labelScope="deck3"
      compactLabel
      labelOffset={[-0.55, 1.32, -0.15]}
      pinOffset={[0.1, 0.55, 0]}
      scenarioActive={scenarioActive}
      disableLift
      plinthHeight={plinthH}
      bevelRadius={0.05}
    >
      {({ isHighlighted, xrayMode, interaction }) => {
        const baseMat = anodizedMetalProps(tokens, {
          variant: 'base',
          highlighted: isHighlighted,
          accentColor: vmCat.primary,
          xray: xrayMode,
        });
        const darkMat = anodizedMetalProps(tokens, { variant: 'dark', xray: xrayMode });
        const brushedMat = anodizedMetalProps(tokens, { variant: 'brushed', xray: xrayMode });
        const goldMat = anodizedMetalProps(tokens, { variant: 'gold' });

        const bladeColors = [ctrlCat.primary, dpCat.primary, memCat.primary, secCat.primary];

        return (
          <group>
            {/* Rear-Left 4-Blade Multi-Runtime Spine (Jupyter / CMD / PTY / bwrap) */}
            <group position={[0, yFloor, -0.76]}>
              <RoundedBox
                args={[1.28, 0.96, 0.56]}
                radius={0.04}
                smoothness={2}
                position={[-0.4, 0.48, 0]}
                castShadow
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial {...darkMat} />
              </RoundedBox>

              {POD_RUNTIME_BLADES.map((blade, idx) => (
                <group key={blade.kind} position={[blade.x, 0.62, 0.04]}>
                  <RoundedBox
                    args={[0.22, 1.12, 0.44]}
                    radius={0.025}
                    smoothness={2}
                    castShadow
                    {...interaction}
                  >
                    <meshPhysicalMaterial {...baseMat} />
                  </RoundedBox>
                  {/* Top & front multi-runtime color-coded LED bar */}
                  <mesh position={[0, 0.575, 0]} raycast={() => null}>
                    <boxGeometry args={[0.13, 0.028, 0.34]} />
                    <meshStandardMaterial
                      ref={(el) => {
                        bladeLedRefs.current[idx] = el;
                      }}
                      {...accentEmissiveProps(tokens, bladeColors[idx], { active: isHighlighted })}
                    />
                  </mesh>
                  <mesh position={[0, 0.14, 0.23]} raycast={() => null}>
                    <boxGeometry args={[0.11, 0.68, 0.02]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(tokens, bladeColors[idx], { active: isHighlighted })}
                    />
                  </mesh>
                </group>
              ))}
            </group>

            {/* Right-Rear Glowing Emerald `execd --init` PID 1 Cylindrical Heartbeat Core Column */}
            <group position={[0.66, yFloor, -0.32]}>
              {/* Heavy flanged pedestal base */}
              <mesh position={[0, 0.12, 0]} castShadow {...interaction}>
                <cylinderGeometry args={[0.38, 0.44, 0.24, 20]} />
                <meshPhysicalMaterial {...darkMat} />
              </mesh>
              <mesh position={[0, 0.26, 0]} castShadow>
                <cylinderGeometry args={[0.34, 0.37, 0.06, 20]} />
                <meshPhysicalMaterial {...brushedMat} />
              </mesh>

              {/* Protective frosted glass cylinder shroud */}
              <mesh position={[0, 0.78, 0]} {...interaction}>
                <cylinderGeometry args={[0.3, 0.3, 0.98, 22]} />
                <meshPhysicalMaterial
                  {...frostedGlassProps(tokens, {
                    highlighted: isHighlighted,
                    accentColor: healthyCol,
                    opacity: isDark ? 0.3 : 0.36,
                  })}
                />
              </mesh>

              {/* Glowing emerald PID 1 heartbeat plasma core column */}
              <mesh position={[0, 0.78, 0]} raycast={() => null}>
                <cylinderGeometry args={[0.145, 0.145, 0.92, 18]} />
                <meshStandardMaterial
                  ref={pidCoreMatRef}
                  {...accentEmissiveProps(tokens, healthyCol, { active: true })}
                />
              </mesh>

              {/* 3 Machined Brass Heat-Sink Cooling Rings around glass shroud */}
              {[0.48, 0.78, 1.08].map((ry, rIdx) => (
                <mesh key={rIdx} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.325, 0.022, 8, 24]} />
                  <meshPhysicalMaterial {...goldMat} />
                </mesh>
              ))}

              {/* Brushed crown cap & top heartbeat dome */}
              <mesh position={[0, 1.31, 0]} castShadow {...interaction}>
                <cylinderGeometry args={[0.34, 0.36, 0.1, 20]} />
                <meshPhysicalMaterial {...brushedMat} />
              </mesh>
              <mesh position={[0, 1.38, 0]} raycast={() => null}>
                <sphereGeometry args={[0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, healthyCol, { active: true })}
                />
              </mesh>
            </group>

            {/* Front-Left 28°-Tilted Angled Terminal Screen (`terminal-code` silkscreen) */}
            <group position={[-0.42, yFloor + 0.34, 0.42]}>
              {/* Sloped console wedge pedestal */}
              <RoundedBox
                args={[1.18, 0.64, 1.04]}
                radius={0.04}
                smoothness={2}
                castShadow
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial {...baseMat} />
                {isHighlighted && <Edges scale={1.003} threshold={20} color={vmCat.primary} />}
              </RoundedBox>

              {/* 28° Angled Bezel & Backlit Terminal Display */}
              <group position={[0, 0.34, 0.08]} rotation={[terminalTilt, 0, 0]}>
                <RoundedBox args={[1.12, 0.74, 0.08]} radius={0.03} smoothness={2} castShadow {...interaction}>
                  <meshPhysicalMaterial {...darkMat} />
                </RoundedBox>
                <mesh position={[0, 0, 0.044]} {...interaction}>
                  <planeGeometry args={[0.98, 0.6]} />
                  <meshStandardMaterial
                    map={terminalTex ?? undefined}
                    emissive="#1e3a5f"
                    emissiveMap={terminalTex ?? undefined}
                    emissiveIntensity={isHighlighted ? (isDark ? 1.15 : 0.55) : isDark ? 0.75 : 0.36}
                    roughness={0.22}
                    metalness={0.08}
                  />
                </mesh>
                <mesh position={[0, 0, 0.05]} raycast={() => null}>
                  <planeGeometry args={[1.0, 0.62]} />
                  <meshPhysicalMaterial
                    {...frostedGlassProps(tokens, {
                      opacity: isDark ? 0.14 : 0.18,
                      highlighted: isHighlighted,
                      accentColor: vmCat.primary,
                    })}
                  />
                </mesh>
                {/* Brushed top anti-glare visor lip */}
                <mesh position={[0, 0.37, 0.025]} raycast={() => null}>
                  <boxGeometry args={[1.08, 0.028, 0.1]} />
                  <meshPhysicalMaterial {...brushedMat} />
                </mesh>
              </group>
            </group>

            {/* Front-Right `:44772` Gold Pin Headers & PCB Connector Apron */}
            <group position={[0.68, yFloor + 0.12, 0.64]}>
              <RoundedBox args={[0.76, 0.22, 0.5]} radius={0.03} smoothness={2} castShadow {...interaction}>
                <meshPhysicalMaterial {...darkMat} />
              </RoundedBox>
              {/* Row of 6 machined gold :44772 header pins */}
              {HEADER_PIN_XS.map((px, pIdx) => (
                <group key={pIdx} position={[(px - 0.52) * 0.92, 0.18, -0.04]}>
                  <mesh castShadow>
                    <boxGeometry args={[0.042, 0.16, 0.042]} />
                    <meshPhysicalMaterial {...goldMat} />
                  </mesh>
                  <mesh position={[0, -0.06, 0.14]}>
                    <boxGeometry args={[0.042, 0.12, 0.042]} />
                    <meshPhysicalMaterial {...goldMat} />
                  </mesh>
                </group>
              ))}
              {/* Front glowing port telemetry bar */}
              <mesh position={[0, 0, 0.26]} raycast={() => null}>
                <boxGeometry args={[0.58, 0.045, 0.02]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, vmCat.primary, { active: isHighlighted })}
                />
              </mesh>
            </group>

            {/* East-Facing Machined `nsenter` Probe Receiver Flange (engages probe from TaskExecutorUnit!) */}
            <group position={[1.06, yFloor + 0.68, -0.18]} rotation={[0, 0, Math.PI / 2]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.2, 0.24, 0.16, 18]} />
                <meshPhysicalMaterial {...brushedMat} />
              </mesh>
              <mesh position={[0, 0.085, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                <torusGeometry args={[0.15, 0.024, 8, 20]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, dpCat.primary, { active: isHighlighted })}
                />
              </mesh>
            </group>
          </group>
        );
      }}
    </ArchShell>
  );
};

/* ============================================================================
 * 5. TaskExecutorUnit — Unit 3 (Rear-Right Pooled Task Executor inside Pod)
 *    Tall vertical :5758 cylindrical HTTP tower + horizontally spinning 500ms
 *    reconciliation halo ring + twin PreStart/PostStop hook relays +
 *    horizontal mechanical `nsenter` cross-chamber probe arm extending leftward!
 *    Entity: `osb-task-executor` (scope="deck3")
 * ========================================================================== */
export interface TaskExecutorUnitProps {
  position: Vec3;
  size?: Vec3;
  scenarioActive: boolean;
  nsenterActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const NSENTER_BEAD_OFFSETS = [0.0, 0.33, 0.67];

export const TaskExecutorUnit: React.FC<TaskExecutorUnitProps> = ({
  position,
  size = [2.35, 1.75, 2.35],
  scenarioActive,
  nsenterActive,
  tokens,
  showLabels,
}) => {
  const [, h] = size;
  const plinthH = 0.18;
  const yFloor = -h / 2 + plinthH; // -0.695
  const isDark = tokens.mode === 'dark';

  const haloGroupRef = useRef<THREE.Group>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const probeBeadRefs = useRef<Array<THREE.Mesh | null>>([]);
  const relayCoilMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const stateRef = useRef({ scenarioActive, nsenterActive, isDark });
  stateRef.current = { scenarioActive, nsenterActive, isDark };

  useFrame(({ clock }) => {
    if (useAppStore.getState().level !== 'L2-OSB') return;
    const t = clock.getElapsedTime();
    const { scenarioActive: act, nsenterActive: ns, isDark: dark } = stateRef.current;
    const hot = act || ns;

    // Horizontally spinning 500ms reconciliation halo ring (outer group rotates ONLY around Y!)
    if (haloGroupRef.current) {
      haloGroupRef.current.rotation.y = t * (hot ? 2.6 : 0.95);
    }

    if (beaconMatRef.current) {
      beaconMatRef.current.emissiveIntensity =
        (dark ? 0.9 : 0.38) + (hot ? (dark ? 1.15 : 0.48) : dark ? 0.35 : 0.14) * (0.5 + 0.5 * Math.sin(t * 4.5));
    }

    // Animated glowing pulse beads streaming leftward along the horizontal nsenter cross-chamber probe arm
    for (let i = 0; i < NSENTER_BEAD_OFFSETS.length; i++) {
      const bead = probeBeadRefs.current[i];
      if (!bead) continue;
      const frac = (t * (hot ? 1.05 : 0.42) + NSENTER_BEAD_OFFSETS[i]) % 1;
      // Travels from TaskExecutor flank x = -0.64 leftward across the gap to x = -1.36
      bead.position.x = -0.64 - frac * 0.72;
    }

    // Alternating PreStart / PostStop hook relay coils
    for (let i = 0; i < 2; i++) {
      const mat = relayCoilMatRefs.current[i];
      if (!mat) continue;
      const pulse = 0.5 + 0.5 * Math.sin(t * (hot ? 4.4 : 1.7) + i * Math.PI);
      mat.emissiveIntensity =
        (dark ? 0.55 : 0.24) + pulse * (hot ? (dark ? 1.2 : 0.45) : dark ? 0.4 : 0.16);
    }
  });

  const dpCat = tokens.categories.dataplane;
  const ctrlCat = tokens.categories.control;
  const storageCat = tokens.categories.storage;
  const vmCat = tokens.categories.vm;

  return (
    <ArchShell
      id="osb-task-executor"
      position={position}
      size={size}
      category="dataplane"
      title="task-executor"
      subtitle=":5758 HTTP · 500ms 对账 · nsenter · Hooks"
      badgeText="池化执行"
      labelVisible={showLabels}
      labelScope="deck3"
      compactLabel
      labelOffset={[0.62, 1.32, -0.15]}
      pinOffset={[0.18, 0.65, -0.22]}
      scenarioActive={scenarioActive || nsenterActive}
      disableLift
      plinthHeight={plinthH}
      bevelRadius={0.05}
    >
      {({ isHighlighted, xrayMode, interaction }) => {
        const hot = isHighlighted || nsenterActive;
        const baseMat = anodizedMetalProps(tokens, {
          variant: 'base',
          highlighted: isHighlighted,
          accentColor: dpCat.primary,
          xray: xrayMode,
        });
        const darkMat = anodizedMetalProps(tokens, { variant: 'dark', xray: xrayMode });
        const brushedMat = anodizedMetalProps(tokens, { variant: 'brushed', xray: xrayMode });
        const goldMat = anodizedMetalProps(tokens, { variant: 'gold' });

        return (
          <group>
            {/* ===================== TALL VERTICAL `:5758` CYLINDRICAL HTTP CONTROL TOWER ===================== */}
            <group position={[0.2, yFloor, -0.24]}>
              {/* Stepped octagonal tower foundation */}
              <mesh position={[0, 0.14, 0]} rotation={[0, Math.PI / 8, 0]} castShadow receiveShadow {...interaction}>
                <cylinderGeometry args={[0.56, 0.66, 0.28, 8]} />
                <meshPhysicalMaterial {...darkMat} />
              </mesh>
              {/* Main cylindrical brushed control shaft */}
              <mesh position={[0, 0.68, 0]} castShadow receiveShadow {...interaction}>
                <cylinderGeometry args={[0.38, 0.44, 0.84, 24]} />
                <meshPhysicalMaterial {...baseMat} />
              </mesh>
              {/* Horizontal anodized machined ribs along shaft */}
              {[0.44, 0.66, 0.88].map((ry, idx) => (
                <mesh key={idx} position={[0, ry, 0]} castShadow>
                  <cylinderGeometry args={[0.45, 0.45, 0.045, 24]} />
                  <meshPhysicalMaterial {...brushedMat} />
                </mesh>
              ))}
              {/* Upper frosted glass telemetry lantern & glowing blue HTTP :5758 core */}
              <mesh position={[0, 1.24, 0]} {...interaction}>
                <cylinderGeometry args={[0.32, 0.36, 0.34, 20]} />
                <meshPhysicalMaterial
                  {...frostedGlassProps(tokens, {
                    highlighted: hot,
                    accentColor: dpCat.primary,
                    opacity: isDark ? 0.34 : 0.4,
                  })}
                />
              </mesh>
              <mesh position={[0, 1.24, 0]} raycast={() => null}>
                <cylinderGeometry args={[0.16, 0.18, 0.3, 18]} />
                <meshStandardMaterial
                  ref={beaconMatRef}
                  {...accentEmissiveProps(tokens, dpCat.primary, { active: true })}
                />
              </mesh>
              {/* Crown cap & dual telemetry antenna fins */}
              <mesh position={[0, 1.44, 0]} castShadow>
                <cylinderGeometry args={[0.28, 0.33, 0.08, 18]} />
                <meshPhysicalMaterial {...darkMat} />
              </mesh>
              {[-0.12, 0.12].map((ax, idx) => (
                <mesh key={idx} position={[ax, 1.58, 0]} castShadow raycast={() => null}>
                  <cylinderGeometry args={[0.018, 0.024, 0.24, 8]} />
                  <meshPhysicalMaterial {...brushedMat} />
                </mesh>
              ))}

              {/* HORIZONTALLY SPINNING `500ms` RECONCILIATION HALO RING (Outer Group rotates Y ONLY!) */}
              <group ref={haloGroupRef} position={[0, 1.06, 0]}>
                {/* Outer brushed structural gyro ring */}
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow {...interaction}>
                  <torusGeometry args={[0.68, 0.038, 12, 36]} />
                  <meshPhysicalMaterial {...brushedMat} />
                </mesh>
                {/* Inner luminous dataplane-blue telemetry halo */}
                <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                  <torusGeometry args={[0.6, 0.022, 10, 36]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, dpCat.primary, { active: hot })}
                  />
                </mesh>
                {/* 3 Orbiting 500ms Reconcile Synchronization Nodes bolted onto ring */}
                {SPOKE_ANGLES_3.map((ang, sIdx) => (
                  <mesh
                    key={sIdx}
                    position={[Math.cos(ang) * 0.68, 0, Math.sin(ang) * 0.68]}
                    raycast={() => null}
                  >
                    <sphereGeometry args={[0.064, 10, 10]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(tokens, ctrlCat.primary, { active: true })}
                    />
                  </mesh>
                ))}
              </group>
            </group>

            {/* ===================== TWIN CYLINDRICAL `PreStart / PostStop` HOOK RELAYS ===================== */}
            {[
              { x: -0.22, col: vmCat.primary, idx: 0 }, // PreStart
              { x: 0.56, col: storageCat.primary, idx: 1 }, // PostStop
            ].map(({ x, col, idx }) => (
              <group key={idx} position={[x, yFloor, 0.64]}>
                {/* Relay base collar */}
                <mesh position={[0, 0.08, 0]} castShadow {...interaction}>
                  <cylinderGeometry args={[0.26, 0.3, 0.16, 16]} />
                  <meshPhysicalMaterial {...darkMat} />
                </mesh>
                {/* Cylindrical relay canister body */}
                <mesh position={[0, 0.38, 0]} castShadow receiveShadow {...interaction}>
                  <cylinderGeometry args={[0.22, 0.24, 0.46, 18]} />
                  <meshPhysicalMaterial {...baseMat} />
                </mesh>
                {/* Glowing hook coil indicator ring */}
                <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                  <torusGeometry args={[0.225, 0.028, 10, 22]} />
                  <meshStandardMaterial
                    ref={(el) => {
                      relayCoilMatRefs.current[idx] = el;
                    }}
                    {...accentEmissiveProps(tokens, col, { active: hot })}
                  />
                </mesh>
                {/* Twin machined gold binding terminal posts */}
                {[-0.08, 0.08].map((tx, tIdx) => (
                  <mesh key={tIdx} position={[tx, 0.69, 0]} castShadow>
                    <cylinderGeometry args={[0.032, 0.036, 0.16, 10]} />
                    <meshPhysicalMaterial {...goldMat} />
                  </mesh>
                ))}
              </group>
            ))}
            {/* Gold jumper bus bar tying PreStart & PostStop relay housings */}
            <mesh position={[0.17, yFloor + 0.68, 0.64]} castShadow raycast={() => null}>
              <boxGeometry args={[0.72, 0.035, 0.05]} />
              <meshPhysicalMaterial {...goldMat} />
            </mesh>

            {/* ===================== HORIZONTAL MECHANICAL `nsenter` CROSS-CHAMBER PROBE ARM ===================== */}
            {/* Extends leftward (-X) across the open chamber gap directly into OsbPodExecdUnit! */}
            <group position={[0, yFloor + 0.68, -0.18]}>
              {/* Heavy flanged pivot manifold mounted on TaskExecutor's left flank */}
              <RoundedBox
                args={[0.42, 0.44, 0.44]}
                radius={0.04}
                smoothness={2}
                position={[-0.62, 0, 0]}
                castShadow
                {...interaction}
              >
                <meshPhysicalMaterial {...darkMat} />
              </RoundedBox>
              {/* Flanged rotary coupling collar */}
              <mesh position={[-0.86, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.17, 0.2, 0.1, 18]} />
                <meshPhysicalMaterial {...brushedMat} />
              </mesh>

              {/* Twin parallel stainless structural guide rods spanning across the seam */}
              {[-0.11, 0.11].map((rz, idx) => (
                <mesh
                  key={idx}
                  position={[-1.12, 0, rz]}
                  rotation={[0, 0, Math.PI / 2]}
                  castShadow
                  raycast={() => null}
                >
                  <cylinderGeometry args={[0.026, 0.026, 0.56, 10]} />
                  <meshPhysicalMaterial {...brushedMat} />
                </mesh>
              ))}

              {/* Central translucent glass probe pulse conduit sleeve */}
              <mesh position={[-1.12, 0, 0]} rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
                <cylinderGeometry args={[0.072, 0.072, 0.56, 14]} />
                <meshPhysicalMaterial
                  {...frostedGlassProps(tokens, {
                    highlighted: hot,
                    accentColor: dpCat.primary,
                    opacity: isDark ? 0.32 : 0.38,
                  })}
                />
              </mesh>

              {/* Machined brass docking chuck engaging OsbPodExecdUnit's east receiver port */}
              <mesh position={[-1.39, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.115, 0.14, 0.12, 16]} />
                <meshPhysicalMaterial {...goldMat} />
              </mesh>

              {/* 3 Animated Glowing Pulse Beads traversing the nsenter probe arm */}
              {NSENTER_BEAD_OFFSETS.map((off, idx) => (
                <mesh
                  key={idx}
                  ref={(el) => {
                    probeBeadRefs.current[idx] = el;
                  }}
                  position={[-0.64 - off * 0.72, 0, 0]}
                  raycast={() => null}
                >
                  <sphereGeometry args={[0.062, 10, 10]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, dpCat.primary, { active: true })}
                  />
                </mesh>
              ))}
            </group>
          </group>
        );
      }}
    </ArchShell>
  );
};

/* ============================================================================
 * 6. SidecarEgressUnit — Unit 4 (Front Security Gateway inside Pod)
 *    Left: staggered brick/louver firewall grille + ShieldRelief emblem
 *    Center: machined circular steel bank-vault wheel door (SO_PEERCRED + MITM :18081)
 *    Right: ScanFence / Forward :18082 crimson warning beacon tower + rotating radar dome
 *    Entity: `osb-sidecar-egress` (scope="deck3")
 * ========================================================================== */
export interface SidecarEgressUnitProps {
  position: Vec3;
  size?: Vec3;
  scenarioActive: boolean;
  egressVerdict?: ContainerEgressVerdict;
  tokens: ThemeTokens;
  showLabels: boolean;
}

const EGRESS_BRICKS: Array<{ x: number; y: number; w: number }> = [
  // Row 0
  { x: -0.44, y: -0.26, w: 0.42 },
  { x: 0.04, y: -0.26, w: 0.42 },
  { x: 0.48, y: -0.26, w: 0.34 },
  // Row 1 (staggered)
  { x: -0.52, y: 0.0, w: 0.28 },
  { x: -0.1, y: 0.0, w: 0.44 },
  { x: 0.38, y: 0.0, w: 0.44 },
  // Row 2
  { x: -0.44, y: 0.26, w: 0.42 },
  { x: 0.04, y: 0.26, w: 0.42 },
  { x: 0.48, y: 0.26, w: 0.34 },
];

const SCAN_BAR_XS = [-0.44, -0.22, 0.0, 0.22, 0.44];

export const SidecarEgressUnit: React.FC<SidecarEgressUnitProps> = ({
  position,
  size = [4.75, 1.42, 1.85],
  scenarioActive,
  egressVerdict = 'none',
  tokens,
  showLabels,
}) => {
  const [, h] = size;
  const plinthH = 0.16;
  const yFloor = -h / 2 + plinthH; // -0.55
  const isDark = tokens.mode === 'dark';
  const ventTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'vent-grille'), [tokens.mode]);

  const vaultWheelRef = useRef<THREE.Group>(null);
  const radarGroupRef = useRef<THREE.Group>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const scanBarMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const stateRef = useRef({ scenarioActive, egressVerdict, isDark });
  stateRef.current = { scenarioActive, egressVerdict, isDark };

  useFrame(({ clock }, rawDelta) => {
    if (useAppStore.getState().level !== 'L2-OSB') return;
    const t = clock.getElapsedTime();
    const dt = Math.min(rawDelta, 0.05);
    const { scenarioActive: act, egressVerdict: verdict, isDark: dark } = stateRef.current;

    // Rotating 3-spoke machined bank-vault handle wheel
    if (vaultWheelRef.current) {
      const speed = verdict === 'vault-inject' ? 2.4 : act ? 1.15 : 0.35;
      vaultWheelRef.current.rotation.z -= dt * speed;
    }

    // Rotating ScanFence / Forward :18082 horizontal radar sweep dome
    if (radarGroupRef.current) {
      const rSpeed = verdict === 'deny' ? 3.8 : act ? 2.2 : 1.05;
      radarGroupRef.current.rotation.y = t * rSpeed;
    }

    // Pulsing crimson warning beacon lantern
    if (beaconMatRef.current) {
      const pulse = 0.5 + 0.5 * Math.sin(t * (verdict === 'deny' ? 8.5 : 4.2));
      beaconMatRef.current.emissiveIntensity =
        (dark ? 0.85 : 0.36) + pulse * (verdict === 'deny' ? (dark ? 1.8 : 0.72) : dark ? 0.9 : 0.35);
    }

    // 5-bar scan-detection LED equalizer along right security console
    for (let i = 0; i < SCAN_BAR_XS.length; i++) {
      const mat = scanBarMatRefs.current[i];
      if (!mat) continue;
      const wave = 0.5 + 0.5 * Math.sin(t * (act ? 5.6 : 2.2) - i * 0.7);
      mat.emissiveIntensity =
        (dark ? 0.5 : 0.22) + wave * (act ? (dark ? 1.3 : 0.5) : dark ? 0.45 : 0.18);
    }
  });

  const secCat = tokens.categories.security;
  const goldCol = tokens.materials.goldContact;
  const healthyCol = tokens.status.healthy;
  const storageCol = tokens.categories.storage.primary;
  const activeCol =
    egressVerdict === 'vault-inject'
      ? goldCol
      : egressVerdict === 'allow'
        ? healthyCol
        : secCat.primary;

  return (
    <ArchShell
      id="osb-sidecar-egress"
      position={position}
      size={size}
      category="security"
      title="Per-Pod Egress Sidecar"
      subtitle="DNS :15353 · SO_PEERCRED MITM :18081 · ScanFence :18082"
      badgeText="全特性"
      labelVisible={showLabels}
      labelScope="deck3"
      compactLabel
      labelOffset={[0, 0.86, 1.28]}
      pinOffset={[0, 0.38, 0.35]}
      scenarioActive={scenarioActive}
      disableLift
      plinthHeight={plinthH}
      bevelRadius={0.05}
      tagAccentColor={activeCol}
    >
      {({ isHighlighted, xrayMode, interaction }) => {
        const baseMat = anodizedMetalProps(tokens, {
          variant: 'base',
          highlighted: isHighlighted,
          accentColor: activeCol,
          xray: xrayMode,
        });
        const darkMat = anodizedMetalProps(tokens, { variant: 'dark', xray: xrayMode });
        const brushedMat = anodizedMetalProps(tokens, {
          variant: 'brushed',
          highlighted: isHighlighted,
          accentColor: activeCol,
          xray: xrayMode,
        });
        const ventMat = anodizedMetalProps(tokens, {
          variant: 'base',
          map: ventTex,
          xray: xrayMode,
        });

        const vaultR = 0.42;
        const wheelR = vaultR * 0.54;

        return (
          <group>
            {/* ===================== LEFT ZONE: STAGGERED BRICK FIREWALL + LOUVER + SHIELDRELIEF ===================== */}
            <group position={[-1.48, yFloor, 0]}>
              {/* Armored firewall bastion core */}
              <RoundedBox
                args={[1.48, 0.96, 1.38]}
                radius={0.045}
                smoothness={2}
                position={[0, 0.48, -0.04]}
                castShadow
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial {...ventMat} />
                {isHighlighted && <Edges scale={1.003} threshold={20} color={activeCol} />}
              </RoundedBox>

              {/* Recessed luminous inspection backing behind staggered firewall bricks */}
              <mesh position={[0, 0.48, 0.665]} raycast={() => null}>
                <boxGeometry args={[1.34, 0.82, 0.03]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, activeCol, { active: isHighlighted || scenarioActive })}
                />
              </mesh>

              {/* 3 Staggered rows of beveled firewall baffle bricks */}
              {EGRESS_BRICKS.map((b, idx) => (
                <RoundedBox
                  key={idx}
                  args={[b.w, 0.18, 0.09]}
                  radius={0.018}
                  smoothness={2}
                  position={[b.x, 0.48 + b.y, 0.71]}
                  castShadow
                  {...interaction}
                >
                  <meshPhysicalMaterial {...baseMat} />
                </RoundedBox>
              ))}

              {/* Top brushed pedestal + glowing 3D ShieldRelief emblem */}
              <RoundedBox
                args={[0.72, 0.08, 0.5]}
                radius={0.02}
                smoothness={2}
                position={[0, 1.0, 0.04]}
                castShadow
              >
                <meshPhysicalMaterial {...darkMat} />
              </RoundedBox>
              <ShieldRelief
                tokens={tokens}
                color={activeCol}
                scale={0.62}
                active={isHighlighted || scenarioActive}
                position={[0, 1.24, 0.08]}
              />
            </group>

            {/* ===================== CENTER ZONE: CIRCULAR STEEL BANK-VAULT WHEEL DOOR (SO_PEERCRED + MITM :18081) ===================== */}
            <group position={[0, yFloor, 0]}>
              {/* Heavy armored vault bulkhead housing */}
              <RoundedBox
                args={[1.36, 1.06, 1.44]}
                radius={0.05}
                smoothness={3}
                position={[0, 0.53, -0.02]}
                castShadow
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial {...baseMat} />
                {isHighlighted && <Edges scale={1.003} threshold={20} color={goldCol} />}
              </RoundedBox>

              {/* Top brushed plinth + PadlockRelief crown badge */}
              <RoundedBox
                args={[0.58, 0.06, 0.42]}
                radius={0.02}
                smoothness={2}
                position={[0, 1.09, 0.02]}
                castShadow
              >
                <meshPhysicalMaterial {...darkMat} />
              </RoundedBox>
              <PadlockRelief
                tokens={tokens}
                color={goldCol}
                scale={0.72}
                active={isHighlighted || egressVerdict === 'vault-inject'}
                position={[0, 1.19, 0.02]}
              />

              {/* Circular Brushed-Steel Bank-Vault Door Assembly on +Z Front Face */}
              <group position={[0, 0.53, 0.72]} {...interaction}>
                {/* Outer flanged steel frame */}
                <mesh position={[0, 0, 0.035]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[vaultR, vaultR * 1.05, 0.085, 32]} />
                  <meshPhysicalMaterial {...brushedMat} />
                </mesh>
                {/* Recessed circular door leaf */}
                <mesh position={[0, 0, 0.064]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[vaultR * 0.82, vaultR * 0.84, 0.05, 28]} />
                  <meshPhysicalMaterial {...darkMat} />
                </mesh>
                {/* Glowing SO_PEERCRED circular locking seal ring */}
                <mesh position={[0, 0, 0.088]} raycast={() => null}>
                  <torusGeometry args={[vaultR * 0.84, 0.018, 10, 32]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, goldCol, {
                      active: isHighlighted || egressVerdict === 'vault-inject' || scenarioActive,
                    })}
                  />
                </mesh>
                {/* 8 Perimeter hex locking bolts */}
                {BOLT_ANGLES_8.map((ang, bIdx) => (
                  <mesh
                    key={bIdx}
                    position={[Math.cos(ang) * vaultR * 0.92, Math.sin(ang) * vaultR * 0.92, 0.088]}
                    rotation={[Math.PI / 2, 0, 0]}
                  >
                    <cylinderGeometry args={[0.019, 0.019, 0.028, 6]} />
                    <meshPhysicalMaterial {...darkMat} />
                  </mesh>
                ))}
                {/* Twin heavy side hinge knuckles */}
                {[-vaultR * 0.44, vaultR * 0.44].map((hy, hIdx) => (
                  <mesh key={hIdx} position={[vaultR * 0.98, hy, 0.05]} castShadow>
                    <cylinderGeometry args={[0.035, 0.035, 0.13, 12]} />
                    <meshPhysicalMaterial {...brushedMat} />
                  </mesh>
                ))}

                {/* Rotating 3-Spoke Bank-Vault Handle Wheel */}
                <group ref={vaultWheelRef} position={[0, 0, 0.14]}>
                  <mesh castShadow>
                    <torusGeometry args={[wheelR, 0.026, 12, 28]} />
                    <meshPhysicalMaterial {...brushedMat} />
                  </mesh>
                  {SPOKE_ANGLES_3.map((ang, sIdx) => {
                    const spokeLen = wheelR * 0.92;
                    return (
                      <group key={sIdx}>
                        <mesh
                          position={[
                            Math.cos(ang) * spokeLen * 0.5,
                            Math.sin(ang) * spokeLen * 0.5,
                            0,
                          ]}
                          rotation={[0, 0, ang - Math.PI / 2]}
                          castShadow
                        >
                          <cylinderGeometry args={[0.02, 0.024, spokeLen, 10]} />
                          <meshPhysicalMaterial {...brushedMat} />
                        </mesh>
                        {/* Protruding crank peg */}
                        <mesh
                          position={[Math.cos(ang) * wheelR, Math.sin(ang) * wheelR, 0.035]}
                          rotation={[Math.PI / 2, 0, 0]}
                        >
                          <cylinderGeometry args={[0.018, 0.022, 0.052, 10]} />
                          <meshPhysicalMaterial {...darkMat} />
                        </mesh>
                      </group>
                    );
                  })}
                  {/* Central hub boss & glowing MITM vault core */}
                  <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <cylinderGeometry args={[0.068, 0.078, 0.072, 16]} />
                    <meshPhysicalMaterial {...brushedMat} />
                  </mesh>
                  <mesh position={[0, 0, 0.04]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                    <cylinderGeometry args={[0.038, 0.038, 0.016, 16]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(tokens, goldCol, { active: true })}
                    />
                  </mesh>
                </group>
              </group>
            </group>

            {/* ===================== RIGHT ZONE: `ScanFence / Forward :18082` BEACON TOWER + ROTATING RADAR DOME ===================== */}
            <group position={[1.48, yFloor, 0]}>
              {/* Stepped dark scan-detection console base */}
              <RoundedBox
                args={[1.42, 0.66, 1.38]}
                radius={0.045}
                smoothness={2}
                position={[0, 0.33, -0.04]}
                castShadow
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial {...darkMat} />
              </RoundedBox>

              {/* Front 5-Bar ScanFence Threshold LED Meter */}
              {SCAN_BAR_XS.map((bx, idx) => (
                <mesh key={idx} position={[bx, 0.34, 0.665]} raycast={() => null}>
                  <boxGeometry args={[0.13, 0.24 + idx * 0.06, 0.028]} />
                  <meshStandardMaterial
                    ref={(el) => {
                      scanBarMatRefs.current[idx] = el;
                    }}
                    {...accentEmissiveProps(tokens, idx >= 3 ? secCat.primary : storageCol, {
                      active: true,
                    })}
                  />
                </mesh>
              ))}

              {/* Rising Crimson Warning Beacon Tower */}
              <group position={[0.06, 0.66, -0.08]}>
                <mesh position={[0, 0.12, 0]} castShadow {...interaction}>
                  <cylinderGeometry args={[0.32, 0.38, 0.24, 18]} />
                  <meshPhysicalMaterial {...brushedMat} />
                </mesh>
                {/* Frosted glass crimson warning lantern */}
                <mesh position={[0, 0.36, 0]} {...interaction}>
                  <cylinderGeometry args={[0.25, 0.27, 0.28, 18]} />
                  <meshPhysicalMaterial
                    {...frostedGlassProps(tokens, {
                      highlighted: true,
                      accentColor: secCat.primary,
                      opacity: isDark ? 0.36 : 0.42,
                    })}
                  />
                </mesh>
                {/* Pulsing crimson strobe beacon core */}
                <mesh position={[0, 0.36, 0]} raycast={() => null}>
                  <cylinderGeometry args={[0.14, 0.14, 0.24, 14]} />
                  <meshStandardMaterial
                    ref={beaconMatRef}
                    {...accentEmissiveProps(tokens, secCat.primary, { active: true })}
                  />
                </mesh>

                {/* Rotating Radar Sweep Dome & Parabolic Scanner Bar */}
                <group ref={radarGroupRef} position={[0, 0.56, 0]}>
                  {/* Machined radar dome pedestal */}
                  <mesh castShadow>
                    <cylinderGeometry args={[0.24, 0.28, 0.1, 18]} />
                    <meshPhysicalMaterial {...darkMat} />
                  </mesh>
                  {/* Sweeping horizontal radar scanner bar */}
                  <mesh position={[0, 0.09, 0]} castShadow>
                    <boxGeometry args={[0.84, 0.07, 0.11]} />
                    <meshPhysicalMaterial {...brushedMat} />
                  </mesh>
                  {/* Crimson radar emitter wingtips */}
                  {[-0.41, 0.41].map((rx, rIdx) => (
                    <mesh key={rIdx} position={[rx, 0.09, 0]} raycast={() => null}>
                      <boxGeometry args={[0.06, 0.085, 0.13]} />
                      <meshStandardMaterial
                        {...accentEmissiveProps(tokens, secCat.primary, { active: true })}
                      />
                    </mesh>
                  ))}
                  {/* Central hemispherical radome cap */}
                  <mesh position={[0, 0.13, 0]}>
                    <sphereGeometry args={[0.14, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
                    <meshPhysicalMaterial {...baseMat} />
                  </mesh>
                </group>
              </group>
            </group>
          </group>
        );
      }}
    </ArchShell>
  );
};

/* ============================================================================
 * 7. K8sSnapshotBay — Recast Node-Pinned Snapshot Toolchain
 *    - Bottom `/var/run/containerd/containerd.sock` flange manifold + braided hoses
 *    - Rear `image-committer` pressurized cylindrical commit vessel (8 radial fins,
 *      FIXED 100% horizontal spinning amber commit ring, & vertical stainless push
 *      riser pipe climbing straight up into Right Rear Gantry `OciRegistrySiloDeck`)
 *    - Front-Left `qemu-checkpoint-helper` (QMP SCM_RIGHTS horizontal zstd drum reel)
 *    - Front-Right `vmstate-loader` (cold-restore LatheGeometry conical funnel injector)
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

const ZSTD_FIN_XS = [-0.46, -0.23, 0.0, 0.23, 0.46];

export const K8sSnapshotBay: React.FC<K8sSnapshotBayProps> = ({
  position,
  size = [5.2, 3.4, 5.4],
  scenarioActive,
  pushingActive,
  tokens,
  showLabels,
}) => {
  const [w, h, d] = size;
  const plinthH = 0.22;
  const yFloor = -h / 2 + plinthH; // -1.48 local
  const isDark = tokens.mode === 'dark';
  const pcbTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'pcb-traces'), [tokens.mode]);
  const gaugeTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'gauge-scale'), [tokens.mode]);

  // LatheGeometry 1: Pressurized cylindrical `image-committer` vessel with domed pressure head
  const vesselGeo = useMemo(() => {
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.96, 0.0),
      new THREE.Vector2(0.96, 0.1),
      new THREE.Vector2(0.84, 0.14),
      new THREE.Vector2(0.84, 1.34),
      new THREE.Vector2(0.9, 1.38),
      new THREE.Vector2(0.9, 1.46),
      new THREE.Vector2(0.82, 1.5),
    ];
    const domeSteps = 8;
    for (let i = 1; i <= domeSteps; i++) {
      const a = (i / domeSteps) * (Math.PI / 2);
      const r = Math.max(0.24, Math.cos(a) * 0.82);
      const y = 1.5 + Math.sin(a) * 0.44;
      pts.push(new THREE.Vector2(r, y));
    }
    pts.push(new THREE.Vector2(0.28, 1.96));
    pts.push(new THREE.Vector2(0.28, 2.08));
    pts.push(new THREE.Vector2(0.005, 2.08));

    const geo = new THREE.LatheGeometry(pts, 28);
    geo.computeVertexNormals();
    return geo;
  }, []);

  // LatheGeometry 2: Inverted machined conical restore funnel for `vmstate-loader`
  const funnelGeo = useMemo(() => {
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.16, 0.0),
      new THREE.Vector2(0.26, 0.0),
      new THREE.Vector2(0.26, 0.12),
      new THREE.Vector2(0.2, 0.16),
      new THREE.Vector2(0.22, 0.48),
      new THREE.Vector2(0.68, 1.18),
      new THREE.Vector2(0.76, 1.24),
      new THREE.Vector2(0.76, 1.34),
      new THREE.Vector2(0.64, 1.34),
      new THREE.Vector2(0.58, 1.2),
      new THREE.Vector2(0.14, 0.46),
      new THREE.Vector2(0.14, 0.0),
    ];
    const geo = new THREE.LatheGeometry(pts, 26);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      vesselGeo.dispose();
      funnelGeo.dispose();
    };
  }, [vesselGeo, funnelGeo]);

  // FIXED TORUS ROTATION: outer group rotates ONLY around Y; inner torus stays 100% horizontal!
  const rotorGroupRef = useRef<THREE.Group>(null);
  const commitRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const riserPulseRef = useRef<THREE.Mesh>(null);
  const drumGroupRef = useRef<THREE.Group>(null);
  const streamLedRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const stateRef = useRef({ scenarioActive, pushingActive, isDark });
  stateRef.current = { scenarioActive, pushingActive, isDark };

  useFrame(({ clock }, rawDelta) => {
    if (useAppStore.getState().level !== 'L2-OSB') return;
    const t = clock.getElapsedTime();
    const dt = Math.min(rawDelta, 0.05);
    const { scenarioActive: act, pushingActive: push, isDark: dark } = stateRef.current;
    const hot = act || push;

    // 100% horizontal spinning layer-commit ring (ZERO diagonal slicing!)
    if (rotorGroupRef.current) {
      rotorGroupRef.current.rotation.y = t * (hot ? 2.2 : 0.72);
    }

    if (commitRingMatRef.current) {
      const base = dark ? 0.9 : 0.38;
      commitRingMatRef.current.emissiveIntensity =
        base + (hot ? (dark ? 1.1 : 0.45) + Math.sin(t * 5.2) * (dark ? 0.35 : 0.14) : dark ? 0.2 : 0.08);
    }

    // Animated ascending amber collar climbing the vertical stainless push riser pipe
    if (riserPulseRef.current) {
      const p = (t * (hot ? 0.95 : 0.36)) % 1;
      riserPulseRef.current.position.y = 0.86 + p * 0.84;
    }

    // Smooth horizontal rotation of the QMP zstd compression drum reel
    if (drumGroupRef.current) {
      drumGroupRef.current.rotation.x += dt * (hot ? 2.4 : 0.75);
    }

    // Descending emerald stream LEDs around the vmstate-loader conical nozzle
    for (let i = 0; i < 3; i++) {
      const mat = streamLedRefs.current[i];
      if (!mat) continue;
      const wave = 0.5 + 0.5 * Math.sin(t * (hot ? 5.2 : 2.1) - i * 1.1);
      mat.emissiveIntensity =
        (dark ? 0.65 : 0.28) + wave * (hot ? (dark ? 1.15 : 0.45) : dark ? 0.35 : 0.14);
    }
  });

  const storageCat = tokens.categories.storage;
  const vmCat = tokens.categories.vm;
  const netCat = tokens.categories.network;
  const ctrlCat = tokens.categories.control;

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
      labelOffset={[0.65, h / 2 + 0.42, 0.75]}
      pinOffset={[0, h / 2 - 0.12, 0]}
      scenarioActive={scenarioActive || pushingActive}
      disableLift
      plinthHeight={plinthH}
      bevelRadius={0.06}
    >
      {({ isHighlighted, xrayMode, interaction }) => {
        const hot = isHighlighted || pushingActive;
        const baseMat = anodizedMetalProps(tokens, {
          variant: 'base',
          highlighted: isHighlighted,
          accentColor: storageCat.primary,
          xray: xrayMode,
        });
        const darkMat = anodizedMetalProps(tokens, { variant: 'dark', xray: xrayMode });
        const brushedMat = anodizedMetalProps(tokens, {
          variant: 'brushed',
          highlighted: isHighlighted,
          accentColor: storageCat.primary,
          xray: xrayMode,
        });
        const goldMat = anodizedMetalProps(tokens, { variant: 'gold' });

        const manifoldTopY = yFloor + 0.26; // -1.22 local

        return (
          <group>
            {/* ===================== BOTTOM `/var/run/containerd/containerd.sock` FLANGE MANIFOLD PLATE ===================== */}
            <group position={[0, yFloor, 0]}>
              <RoundedBox
                args={[w - 0.34, 0.26, d - 0.34]}
                radius={0.04}
                smoothness={2}
                position={[0, 0.13, 0]}
                castShadow
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'pcb',
                    highlighted: isHighlighted,
                    accentColor: storageCat.primary,
                    map: pcbTex,
                  })}
                />
                <Edges color={storageCat.edge} threshold={18} />
              </RoundedBox>

              {/* 3 Bolted Circular Containerd Socket Flanges + Braided Metallic Hose Couplings */}
              {[
                { x: -1.75, z: -0.35, col: storageCat.primary },
                { x: -1.75, z: 0.45, col: vmCat.primary },
                { x: 1.75, z: -0.35, col: netCat.primary },
              ].map((fl, fIdx) => (
                <group key={fIdx} position={[fl.x, 0.28, fl.z]}>
                  <mesh castShadow>
                    <cylinderGeometry args={[0.24, 0.28, 0.08, 18]} />
                    <meshPhysicalMaterial {...brushedMat} />
                  </mesh>
                  <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                    <torusGeometry args={[0.17, 0.022, 8, 20]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(tokens, fl.col, { active: hot })}
                    />
                  </mesh>
                  {BOLT_ANGLES_4.map((ang, bIdx) => (
                    <mesh
                      key={bIdx}
                      position={[Math.cos(ang) * 0.21, 0.048, Math.sin(ang) * 0.21]}
                    >
                      <cylinderGeometry args={[0.018, 0.018, 0.025, 6]} />
                      <meshPhysicalMaterial {...goldMat} />
                    </mesh>
                  ))}
                </group>
              ))}

              {/* Braided Metallic Manifold Hose Couplings linking flanges to all 3 snapshot subsystems */}
              <group raycast={() => null}>
                {/* West intake to image-committer */}
                <mesh position={[-1.12, 0.34, -0.88]} rotation={[0, 0.56, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.052, 0.052, 1.48, 12]} />
                  <meshPhysicalMaterial {...brushedMat} />
                </mesh>
                {/* Swivel brass coupling collars */}
                <mesh position={[-1.5, 0.34, -0.56]} rotation={[0, 0.56, Math.PI / 2]}>
                  <cylinderGeometry args={[0.075, 0.075, 0.12, 12]} />
                  <meshPhysicalMaterial {...goldMat} />
                </mesh>
                {/* Center bus connecting front-left qemu-checkpoint-helper & front-right vmstate-loader */}
                <mesh position={[0, 0.34, 0.45]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.048, 0.048, 3.45, 12]} />
                  <meshPhysicalMaterial {...brushedMat} />
                </mesh>
                <mesh position={[0, 0.34, -0.42]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.052, 0.052, 1.78, 12]} />
                  <meshPhysicalMaterial {...brushedMat} />
                </mesh>
                {/* Gold T-junction manifold valve */}
                <mesh position={[0, 0.36, 0.45]} castShadow>
                  <cylinderGeometry args={[0.11, 0.12, 0.14, 14]} />
                  <meshPhysicalMaterial {...goldMat} />
                </mesh>
              </group>
            </group>

            {/* ===================== REAR: `image-committer` PRESSURIZED CYLINDRICAL COMMIT VESSEL ===================== */}
            <group position={[0, manifoldTopY, -1.42]}>
              {/* LatheGeometry pressurized cylindrical vessel with domed head */}
              <mesh geometry={vesselGeo} castShadow receiveShadow {...interaction}>
                <meshPhysicalMaterial {...baseMat} />
              </mesh>

              {/* 8 Radial Vertical Anodized Cooling Fins arrayed around vessel wall */}
              {FIN_ANGLES_8.map((ang, fIdx) => (
                <mesh
                  key={fIdx}
                  position={[Math.cos(ang) * 0.9, 0.74, Math.sin(ang) * 0.9]}
                  rotation={[0, -ang, 0]}
                  castShadow
                  {...interaction}
                >
                  <boxGeometry args={[0.16, 1.12, 0.045]} />
                  <meshPhysicalMaterial {...darkMat} />
                </mesh>
              ))}

              {/* Front pressure sight-window strip facing camera */}
              <group position={[0, 0.76, 0.86]}>
                <mesh>
                  <boxGeometry args={[0.18, 0.88, 0.06]} />
                  <meshPhysicalMaterial {...darkMat} />
                </mesh>
                <mesh position={[0, 0, 0.032]} raycast={() => null}>
                  <boxGeometry args={[0.09, 0.72, 0.022]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, storageCat.primary, { active: hot })}
                  />
                </mesh>
              </group>

              {/* FIXED 100% HORIZONTAL SPINNING LAYER-COMMIT RING (Outer Group rotates Y ONLY!) */}
              <group ref={rotorGroupRef} position={[0, 1.72, 0]}>
                {/* Pure horizontal luminous amber commit ring */}
                <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                  <torusGeometry args={[1.04, 0.062, 12, 36]} />
                  <meshStandardMaterial
                    ref={commitRingMatRef}
                    {...accentEmissiveProps(tokens, storageCat.primary, { active: hot })}
                  />
                </mesh>
                {/* Brushed structural outer guard rail */}
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <torusGeometry args={[1.12, 0.028, 10, 36]} />
                  <meshPhysicalMaterial {...brushedMat} />
                </mesh>
                {/* 4 Radial synchronization cleats making horizontal spin visibly mechanical */}
                {BOLT_ANGLES_4.map((ang, cIdx) => (
                  <mesh
                    key={cIdx}
                    position={[Math.cos(ang) * 1.08, 0, Math.sin(ang) * 1.08]}
                    rotation={[0, -ang, 0]}
                    castShadow
                  >
                    <boxGeometry args={[0.14, 0.12, 0.09]} />
                    <meshPhysicalMaterial {...darkMat} />
                  </mesh>
                ))}
              </group>
            </group>

            {/* ===================== VERTICAL STAINLESS STEEL PUSH RISER PIPE -> RIGHT REAR GANTRY ===================== */}
            {/* Climbs straight up from `image-committer` crown (local y = +0.86, z = -1.42) up to +1.76,
                turns cleanly rearward to z = -3.10 (world z = -2.55), and docks vertically into Gantry underside! */}
            <group raycast={() => null}>
              {/* Vessel crown flange */}
              <mesh position={[0, 0.86, -1.42]} castShadow>
                <cylinderGeometry args={[0.24, 0.28, 0.08, 18]} />
                <meshPhysicalMaterial {...brushedMat} />
              </mesh>
              {/* Primary vertical stainless push riser pipe */}
              <mesh position={[0, 1.31, -1.42]} castShadow>
                <cylinderGeometry args={[0.115, 0.115, 0.9, 16]} />
                <meshPhysicalMaterial {...brushedMat} />
              </mesh>
              {/* Animated ascending amber commit pulse collar */}
              <mesh ref={riserPulseRef} position={[0, 1.2, -1.42]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.165, 0.036, 10, 22]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, storageCat.primary, { active: true })}
                />
              </mesh>
              {/* Top elbow sphere & rearward horizontal transfer span to Gantry docking collar */}
              <mesh position={[0, 1.76, -1.42]} castShadow>
                <sphereGeometry args={[0.155, 14, 14]} />
                <meshPhysicalMaterial {...darkMat} />
              </mesh>
              <mesh position={[0, 1.76, -2.26]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.11, 0.11, 1.68, 16]} />
                <meshPhysicalMaterial {...brushedMat} />
              </mesh>
              {/* Rear elbow turning straight UP into Right Rear Gantry underside collar (world y = 2.27 -> local y = 2.05) */}
              <mesh position={[0, 1.76, -3.1]} castShadow>
                <sphereGeometry args={[0.155, 14, 14]} />
                <meshPhysicalMaterial {...darkMat} />
              </mesh>
              <mesh position={[0, 1.94, -3.1]} castShadow>
                <cylinderGeometry args={[0.115, 0.115, 0.36, 16]} />
                <meshPhysicalMaterial {...brushedMat} />
              </mesh>
            </group>

            {/* ===================== FRONT-LEFT: `qemu-checkpoint-helper` (QMP SCM_RIGHTS Compression Drum Reel) ===================== */}
            <group position={[-1.18, manifoldTopY, 1.24]}>
              {/* Heavy base skid plate */}
              <RoundedBox
                args={[1.92, 0.16, 1.68]}
                radius={0.035}
                smoothness={2}
                position={[0, 0.08, 0]}
                castShadow
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial {...darkMat} />
              </RoundedBox>

              {/* Twin Brushed A-Frame Bearing Stanchions supporting horizontal drum */}
              {[-0.78, 0.78].map((sx, idx) => (
                <group key={idx} position={[sx, 0.62, -0.06]}>
                  <RoundedBox args={[0.18, 0.96, 0.88]} radius={0.03} smoothness={2} castShadow {...interaction}>
                    <meshPhysicalMaterial {...brushedMat} />
                  </RoundedBox>
                  {/* Bearing cap journal */}
                  <mesh position={[0, 0.14, 0]} rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.2, 0.22, 0.24, 16]} />
                    <meshPhysicalMaterial {...darkMat} />
                  </mesh>
                </group>
              ))}

              {/* Rotating Horizontal Zstd Ribbed Compression Drum Reel */}
              <group ref={drumGroupRef} position={[0, 0.76, -0.06]}>
                {/* Core horizontal steel cylinder */}
                <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow {...interaction}>
                  <cylinderGeometry args={[0.48, 0.48, 1.32, 24]} />
                  <meshPhysicalMaterial
                    {...anodizedMetalProps(tokens, {
                      variant: 'base',
                      highlighted: isHighlighted,
                      accentColor: vmCat.primary,
                      xray: xrayMode,
                    })}
                  />
                </mesh>
                {/* 5 Parallel Zstd Radial Cooling Discs/Fins */}
                {ZSTD_FIN_XS.map((fx, fIdx) => (
                  <mesh key={fIdx} position={[fx, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                    <cylinderGeometry args={[0.58, 0.58, 0.055, 24]} />
                    <meshPhysicalMaterial {...darkMat} />
                  </mesh>
                ))}
                {/* 4 Axial Machined Flute Ribs so horizontal compression drum rotation is unmistakably visible */}
                {BOLT_ANGLES_4.map((ang, rIdx) => (
                  <mesh
                    key={rIdx}
                    position={[0, Math.cos(ang) * 0.49, Math.sin(ang) * 0.49]}
                    rotation={[ang, 0, 0]}
                    castShadow
                  >
                    <boxGeometry args={[1.26, 0.055, 0.055]} />
                    <meshPhysicalMaterial {...brushedMat} />
                  </mesh>
                ))}
                {/* Twin glowing emerald SCM_RIGHTS stream bands around drum */}
                {[-0.34, 0.34].map((rx, rIdx) => (
                  <mesh key={rIdx} position={[rx, 0, 0]} rotation={[0, Math.PI / 2, 0]} raycast={() => null}>
                    <torusGeometry args={[0.51, 0.026, 8, 24]} />
                    <meshStandardMaterial
                      {...accentEmissiveProps(tokens, vmCat.primary, { active: hot })}
                    />
                  </mesh>
                ))}
                {/* Rotating spindle axle tips protruding through stanchions */}
                <mesh rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.09, 0.09, 1.88, 12]} />
                  <meshPhysicalMaterial {...goldMat} />
                </mesh>
              </group>

              {/* Front Circular QMP Transfer Pressure Dial (`gauge-scale` silkscreen) */}
              <group position={[0, 0.44, 0.72]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow {...interaction}>
                  <cylinderGeometry args={[0.3, 0.34, 0.14, 22]} />
                  <meshPhysicalMaterial {...brushedMat} />
                </mesh>
                <mesh position={[0, 0, 0.075]} raycast={() => null}>
                  <circleGeometry args={[0.25, 22]} />
                  <meshStandardMaterial
                    map={gaugeTex ?? undefined}
                    emissive={vmCat.primary}
                    emissiveIntensity={isDark ? 0.35 : 0.14}
                    roughness={0.25}
                  />
                </mesh>
                <mesh position={[0, 0, 0.078]} raycast={() => null}>
                  <torusGeometry args={[0.26, 0.02, 8, 24]} />
                  <meshStandardMaterial
                    {...accentEmissiveProps(tokens, vmCat.primary, { active: hot })}
                  />
                </mesh>
              </group>
            </group>

            {/* ===================== FRONT-RIGHT: `vmstate-loader` (Cold-Restore Conical Funnel Injector) ===================== */}
            <group position={[1.18, manifoldTopY, 1.24]}>
              {/* Triangular / octagonal injector deck pad */}
              <mesh position={[0, 0.09, 0]} castShadow receiveShadow {...interaction}>
                <cylinderGeometry args={[0.88, 0.94, 0.18, 12]} />
                <meshPhysicalMaterial {...darkMat} />
              </mesh>

              {/* 3 Inclined Tripod Structural Legs cradling the conical funnel */}
              {TRIPOD_ANGLES_3.map((ang, lIdx) => (
                <group
                  key={lIdx}
                  position={[Math.cos(ang) * 0.62, 0.72, Math.sin(ang) * 0.62]}
                  rotation={[0, -ang, 0]}
                >
                  <mesh castShadow {...interaction}>
                    <boxGeometry args={[0.14, 1.24, 0.14]} />
                    <meshPhysicalMaterial {...brushedMat} />
                  </mesh>
                  {/* Vertical emerald stream LED bar along each leg flanking nozzle throat */}
                  <mesh position={[-0.08, 0.04, 0]} raycast={() => null}>
                    <boxGeometry args={[0.032, 0.92, 0.06]} />
                    <meshStandardMaterial
                      ref={(el) => {
                        streamLedRefs.current[lIdx] = el;
                      }}
                      {...accentEmissiveProps(tokens, netCat.primary, { active: hot })}
                    />
                  </mesh>
                </group>
              ))}

              {/* Inverted Machined Stainless Conical Funnel Injector (LatheGeometry, disposed on unmount) */}
              <mesh
                geometry={funnelGeo}
                position={[0, 0.18, 0]}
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
              </mesh>

              {/* Glowing Cyan Intake Collar Ring crowning the funnel mouth */}
              <mesh position={[0, 1.54, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                <torusGeometry args={[0.7, 0.048, 12, 32]} />
                <meshStandardMaterial
                  {...accentEmissiveProps(tokens, ctrlCat.primary, { active: true })}
                />
              </mesh>

              {/* Translucent glowing cold-restore stream core inside funnel mouth */}
              <mesh position={[0, 1.15, 0]} raycast={() => null}>
                <coneGeometry args={[0.48, 0.74, 20]} />
                <meshPhysicalMaterial
                  {...frostedGlassProps(tokens, {
                    highlighted: true,
                    accentColor: netCat.primary,
                    opacity: isDark ? 0.34 : 0.42,
                  })}
                />
              </mesh>
            </group>
          </group>
        );
      }}
    </ArchShell>
  );
};
