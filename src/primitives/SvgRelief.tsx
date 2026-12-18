import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { ThemeTokens } from '../theme/tokens';
import { accentEmissiveProps, anodizedMetalProps } from '../theme/materials';

/* ============================================================================
 * 1. Generic Beveled 3D Polygon / Shape Extrusion Relief (Leak-Free Dispose)
 * ========================================================================== */

export interface ExtrudedPolygonProps {
  points: Array<[number, number]>;
  holes?: Array<Array<[number, number]>>;
  depth?: number;
  bevelThickness?: number;
  bevelSize?: number;
  bevelSegments?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  children?: React.ReactNode;
}

export const ExtrudedPolygonMesh: React.FC<ExtrudedPolygonProps> = ({
  points,
  holes,
  depth = 0.14,
  bevelThickness = 0.025,
  bevelSize = 0.02,
  bevelSegments = 2,
  position,
  rotation,
  scale,
  children,
}) => {
  const pointsKey = useMemo(() => JSON.stringify({ points, holes }), [points, holes]);

  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    points.forEach(([x, y], idx) => {
      if (idx === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
    shape.closePath();

    if (holes) {
      for (const hPts of holes) {
        const hole = new THREE.Path();
        hPts.forEach(([x, y], idx) => {
          if (idx === 0) hole.moveTo(x, y);
          else hole.lineTo(x, y);
        });
        hole.closePath();
        shape.holes.push(hole);
      }
    }

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevelThickness > 0 && bevelSize > 0,
      bevelThickness,
      bevelSize,
      bevelSegments,
      curveSegments: 12,
    });
    // Center along Z so reliefs mount symmetrically
    geo.translate(0, 0, -depth / 2);
    return geo;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointsKey, depth, bevelThickness, bevelSize, bevelSegments]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  return (
    <mesh geometry={geometry} position={position} rotation={rotation} scale={scale} castShadow>
      {children}
    </mesh>
  );
};

/* ============================================================================
 * 2. Official OpenSandbox 3D Hexagonal Cube Logo
 *    Derived faithfully from OpenSandbox/docs/public/images/logo.svg (8 paths, 660x660)
 * ========================================================================== */

function normLogo(pts: Array<[number, number]>, flipX = false): Array<[number, number]> {
  return pts.map(([rawX, rawY]) => {
    const x = flipX ? 1180 - rawX : rawX;
    // Normalize 660x660 viewBox to [-1, 1] centered at (330, 330), flipping SVG Y upward
    return [(x - 330) / 300, -(rawY - 330) / 300];
  });
}

const OSB_LOGO_PARTS: Array<{
  id: string;
  pts: Array<[number, number]>;
  color: string;
  emissive: string;
  zOffset: number;
  depth: number;
  isDarkCore?: boolean;
}> = [
  // Path 1: Left outer hexagon blue shell (#0C53A3)
  {
    id: 'outer-left-blue',
    pts: normLogo([
      [330, 30.11],
      [329.81, 30],
      [70, 180],
      [70, 480],
      [329.81, 630],
      [330, 629.89],
      [330, 539.89],
      [329.81, 540],
      [147.94, 435],
      [147.94, 225],
      [329.81, 120],
      [330, 120.11],
    ]),
    color: '#0e63c5',
    emissive: '#0c53a3',
    zOffset: 0,
    depth: 0.28,
  },
  // Path 2: Right outer hexagon orange shell (matrix(-1,0,0,1,1180,0), #F3A42A -> #F35C02)
  {
    id: 'outer-right-orange',
    pts: normLogo(
      [
        [850, 30.11],
        [849.81, 30],
        [590, 180],
        [590, 480],
        [849.81, 630],
        [850, 629.89],
        [850, 539.89],
        [849.81, 540],
        [667.94, 435],
        [667.94, 225],
        [849.81, 120],
        [850, 120.11],
      ],
      true,
    ),
    color: '#f37a14',
    emissive: '#ea580c',
    zOffset: 0,
    depth: 0.28,
  },
  // Path 3: Inner left dark frame (#1E222C)
  {
    id: 'inner-left-frame',
    pts: normLogo([
      [329.81, 120],
      [147.94, 225],
      [147.94, 435],
      [329.81, 540],
      [329.81, 441.5],
      [233.25, 385.75],
      [233.25, 274.25],
      [329.81, 218.5],
    ]),
    color: '#1e293b',
    emissive: '#0f172a',
    zOffset: -0.02,
    depth: 0.2,
    isDarkCore: true,
  },
  // Path 4: Inner right obsidian frame (#0B0A0C)
  {
    id: 'inner-right-frame',
    pts: normLogo([
      [329.81, 540],
      [511.67, 435],
      [511.67, 225],
      [329.81, 120],
      [329.81, 218.5],
      [426.37, 274.25],
      [426.37, 385.75],
      [329.81, 441.5],
    ]),
    color: '#0f172a',
    emissive: '#090d16',
    zOffset: -0.02,
    depth: 0.2,
    isDarkCore: true,
  },
  // Path 5: Cyan upper-left isometric ribbon (#61C1F0)
  {
    id: 'ribbon-cyan',
    pts: normLogo([
      [213.67, 97.05],
      [70, 180],
      [329.66, 329.89],
      [408.82, 284.19],
      [227.12, 179.29],
      [291.61, 142.05],
    ]),
    color: '#5dc0ef',
    emissive: '#38bdf8',
    zOffset: 0.055,
    depth: 0.26,
  },
  // Path 6: Center-left cube face (#0B0A0C)
  {
    id: 'cube-left-face',
    pts: normLogo([
      [147.81, 314.5],
      [329.81, 419.5],
      [329.81, 330],
      [147.81, 225],
    ]),
    color: '#162033',
    emissive: '#0c1322',
    zOffset: 0.04,
    depth: 0.22,
    isDarkCore: true,
  },
  // Path 7: Center-right orange cube face (#F99D1C -> #FB7611)
  {
    id: 'cube-right-orange',
    pts: normLogo([
      [329.81, 419.5],
      [408.81, 373.75],
      [408.81, 284.25],
      [329.81, 330],
    ]),
    color: '#fa8916',
    emissive: '#ea580c',
    zOffset: 0.06,
    depth: 0.26,
  },
  // Path 8: Top cyan-gold cap ribbon
  {
    id: 'top-cap-ribbon',
    pts: normLogo([
      [213.67, 97.05],
      [291.61, 142.05],
      [329.81, 120],
      [511.67, 225],
      [589.62, 180],
      [329.81, 30],
    ]),
    color: '#67c8f5',
    emissive: '#38bdf8',
    zOffset: 0.045,
    depth: 0.25,
  },
];

export interface OpenSandboxCubeLogoProps {
  tokens: ThemeTokens;
  scale?: number;
  active?: boolean;
  dimmed?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

export const OpenSandboxCubeLogo: React.FC<OpenSandboxCubeLogoProps> = ({
  tokens,
  scale = 0.65,
  active = false,
  dimmed = false,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}) => {
  const isDark = tokens.mode === 'dark';

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {OSB_LOGO_PARTS.map((part) => (
        <ExtrudedPolygonMesh
          key={part.id}
          points={part.pts}
          depth={part.depth}
          bevelThickness={0.022}
          bevelSize={0.018}
          bevelSegments={2}
          position={[0, 0, part.zOffset]}
        >
          {part.isDarkCore ? (
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
              color={isDark ? '#141c2c' : '#1e293b'}
            />
          ) : (
            <meshPhysicalMaterial
              color={part.color}
              emissive={part.emissive}
              emissiveIntensity={
                dimmed ? 0.04 : active ? (isDark ? 0.95 : 0.36) : isDark ? 0.42 : 0.14
              }
              metalness={isDark ? 0.38 : 0.22}
              roughness={0.24}
              clearcoat={0.7}
              clearcoatRoughness={0.18}
              transparent={dimmed}
              opacity={dimmed ? 0.2 : 1}
            />
          )}
        </ExtrudedPolygonMesh>
      ))}
    </group>
  );
};

/* ============================================================================
 * 3. Precision 3D Mechanical Gear (for FSB Reconcilers Control Loop)
 * ========================================================================== */

export interface GearReliefProps {
  tokens: ThemeTokens;
  teeth?: number;
  outerRadius?: number;
  innerRadius?: number;
  hubHoleRadius?: number;
  depth?: number;
  accentColor?: string;
  active?: boolean;
  dimmed?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

export const GearRelief: React.FC<GearReliefProps> = ({
  tokens,
  teeth = 10,
  outerRadius = 0.52,
  innerRadius = 0.39,
  hubHoleRadius = 0.14,
  depth = 0.16,
  accentColor,
  active = false,
  dimmed = false,
  position,
  rotation,
}) => {
  const { points, hole } = useMemo(() => {
    const pts: Array<[number, number]> = [];
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.18;
      const a2 = a0 + step * 0.32;
      const a3 = a0 + step * 0.62;
      const a4 = a0 + step * 0.76;
      pts.push([Math.cos(a0) * innerRadius, Math.sin(a0) * innerRadius]);
      pts.push([Math.cos(a1) * innerRadius, Math.sin(a1) * innerRadius]);
      pts.push([Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius]);
      pts.push([Math.cos(a3) * outerRadius, Math.sin(a3) * outerRadius]);
      pts.push([Math.cos(a4) * innerRadius, Math.sin(a4) * innerRadius]);
    }
    const holePts: Array<[number, number]> = [];
    const segs = 16;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      holePts.push([Math.cos(a) * hubHoleRadius, Math.sin(a) * hubHoleRadius]);
    }
    return { points: pts, hole: [holePts] };
  }, [teeth, outerRadius, innerRadius, hubHoleRadius]);

  const col = accentColor ?? tokens.categories.control.primary;

  return (
    <group position={position} rotation={rotation}>
      <ExtrudedPolygonMesh
        points={points}
        holes={hole}
        depth={depth}
        bevelThickness={0.022}
        bevelSize={0.018}
        bevelSegments={2}
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'brushed',
            highlighted: active,
            accentColor: col,
            dimmed,
          })}
        />
      </ExtrudedPolygonMesh>
      {/* Accent hub collar ring */}
      <mesh rotation={[0, 0, 0]}>
        <torusGeometry args={[hubHoleRadius + 0.045, 0.022, 10, 24]} />
        <meshStandardMaterial {...accentEmissiveProps(tokens, col, { active, dimmed })} />
      </mesh>
    </group>
  );
};

/* ============================================================================
 * 4. Sculpted 7-Spoke Kubernetes-Inspired Industrial Helm Wheel
 * ========================================================================== */

export interface HelmWheelReliefProps {
  tokens: ThemeTokens;
  radius?: number;
  accentColor?: string;
  active?: boolean;
  dimmed?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

export const HelmWheelRelief: React.FC<HelmWheelReliefProps> = ({
  tokens,
  radius = 0.72,
  accentColor,
  active = false,
  dimmed = false,
  position,
  rotation,
}) => {
  const col = accentColor ?? tokens.categories.control.primary;
  const spokeAngles = useMemo(
    () => Array.from({ length: 7 }, (_, i) => (i / 7) * Math.PI * 2 + Math.PI / 2),
    [],
  );

  return (
    <group position={position} rotation={rotation}>
      {/* Outer machined helm ring */}
      <mesh castShadow>
        <torusGeometry args={[radius, radius * 0.11, 14, 42]} />
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'brushed',
            highlighted: active,
            accentColor: col,
            dimmed,
          })}
        />
      </mesh>

      {/* Luminous inner telemetry rim */}
      <mesh>
        <torusGeometry args={[radius * 0.86, radius * 0.028, 10, 36]} />
        <meshStandardMaterial {...accentEmissiveProps(tokens, col, { active, dimmed })} />
      </mesh>

      {/* Central octagonal boss hub */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[radius * 0.26, radius * 0.28, radius * 0.22, 7]} />
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'base',
            highlighted: active,
            accentColor: col,
            dimmed,
          })}
        />
      </mesh>
      <mesh position={[0, 0, radius * 0.115]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[radius * 0.13, radius * 0.13, 0.03, 7]} />
        <meshStandardMaterial {...accentEmissiveProps(tokens, col, { active, dimmed })} />
      </mesh>

      {/* 7 radial spokes + protruding turned handles */}
      {spokeAngles.map((ang, idx) => {
        const len = radius * 1.18;
        const cx = Math.cos(ang) * (len * 0.5 + radius * 0.16);
        const cy = Math.sin(ang) * (len * 0.5 + radius * 0.16);
        const hx = Math.cos(ang) * (radius * 1.28);
        const hy = Math.sin(ang) * (radius * 1.28);
        return (
          <group key={idx}>
            <mesh position={[cx, cy, 0]} rotation={[0, 0, ang - Math.PI / 2]} castShadow>
              <cylinderGeometry args={[radius * 0.055, radius * 0.072, len, 10]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'brushed',
                  highlighted: active,
                  accentColor: col,
                  dimmed,
                })}
              />
            </mesh>
            {/* Flared knob handle tip */}
            <mesh position={[hx, hy, 0]} castShadow>
              <sphereGeometry args={[radius * 0.09, 10, 10]} />
              <meshStandardMaterial {...accentEmissiveProps(tokens, col, { active, dimmed })} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/* ============================================================================
 * 5. Geometric Abstract Flame Pulse Prism (for Firecracker VMM & Hero FCVM)
 * ========================================================================== */

const FLAME_OUTER_PTS: Array<[number, number]> = [
  [0, -0.52],
  [0.34, -0.34],
  [0.44, 0.02],
  [0.24, 0.36],
  [0.06, 0.72],
  [-0.08, 0.42],
  [-0.22, 0.55],
  [-0.42, 0.12],
  [-0.34, -0.32],
];

const FLAME_INNER_PTS: Array<[number, number]> = [
  [0, -0.36],
  [0.18, -0.22],
  [0.22, 0.02],
  [0.04, 0.34],
  [-0.18, 0.06],
  [-0.16, -0.22],
];

export interface FlamePrismReliefProps {
  tokens: ThemeTokens;
  scale?: number;
  active?: boolean;
  dimmed?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

export const FlamePrismRelief: React.FC<FlamePrismReliefProps> = ({
  tokens,
  scale = 0.6,
  active = false,
  dimmed = false,
  position,
  rotation,
}) => {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <ExtrudedPolygonMesh
        points={FLAME_OUTER_PTS}
        depth={0.18}
        bevelThickness={0.04}
        bevelSize={0.03}
        bevelSegments={2}
      >
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, '#f97316', {
            active: true,
            dimmed,
            intensity: active ? (tokens.mode === 'dark' ? 1.85 : 0.75) : tokens.mode === 'dark' ? 1.05 : 0.45,
          })}
        />
      </ExtrudedPolygonMesh>
      <ExtrudedPolygonMesh
        points={FLAME_INNER_PTS}
        depth={0.24}
        bevelThickness={0.03}
        bevelSize={0.02}
        bevelSegments={2}
        position={[0, -0.04, 0]}
      >
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, '#fde047', {
            active: true,
            dimmed,
            intensity: active ? (tokens.mode === 'dark' ? 2.2 : 0.9) : tokens.mode === 'dark' ? 1.3 : 0.55,
          })}
        />
      </ExtrudedPolygonMesh>
    </group>
  );
};

/* ============================================================================
 * 6. Security Padlock & Ed25519 Shield & Recycle Triad Micro-Reliefs
 * ========================================================================== */

export interface MicroReliefProps {
  tokens: ThemeTokens;
  color: string;
  scale?: number;
  active?: boolean;
  dimmed?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

export const PadlockRelief: React.FC<MicroReliefProps> = ({
  tokens,
  color,
  scale = 1,
  active = false,
  dimmed = false,
  position,
  rotation,
}) => (
  <group position={position} rotation={rotation} scale={scale}>
    {/* Shackle */}
    <mesh position={[0, 0.14, 0]}>
      <torusGeometry args={[0.11, 0.03, 10, 20, Math.PI]} />
      <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
    </mesh>
    {/* Lock body */}
    <mesh position={[0, 0, 0]}>
      <boxGeometry args={[0.3, 0.24, 0.11]} />
      <meshPhysicalMaterial
        {...anodizedMetalProps(tokens, { variant: 'base', highlighted: active, accentColor: color, dimmed })}
      />
    </mesh>
    {/* Luminous keyhole dot */}
    <mesh position={[0, 0, 0.062]}>
      <cylinderGeometry args={[0.042, 0.042, 0.02, 12]} />
      <meshStandardMaterial {...accentEmissiveProps(tokens, color, { active, dimmed })} />
    </mesh>
  </group>
);

const SHIELD_PTS: Array<[number, number]> = [
  [0, 0.45],
  [0.34, 0.3],
  [0.3, -0.08],
  [0, -0.45],
  [-0.3, -0.08],
  [-0.34, 0.3],
];

export const ShieldRelief: React.FC<MicroReliefProps> = ({
  tokens,
  color,
  scale = 1,
  active = false,
  dimmed = false,
  position,
  rotation,
}) => (
  <group position={position} rotation={rotation} scale={scale}>
    <ExtrudedPolygonMesh points={SHIELD_PTS} depth={0.09} bevelThickness={0.02} bevelSize={0.018}>
      <meshStandardMaterial {...accentEmissiveProps(tokens, color, { active, dimmed })} />
    </ExtrudedPolygonMesh>
  </group>
);

const ARROW_WEDGE_PTS: Array<[number, number]> = [
  [-0.22, -0.05],
  [0.12, -0.05],
  [0.12, -0.14],
  [0.32, 0.0],
  [0.12, 0.14],
  [0.12, 0.05],
  [-0.22, 0.05],
];

export const RecycleTriadRelief: React.FC<MicroReliefProps> = ({
  tokens,
  color,
  scale = 1,
  active = false,
  dimmed = false,
  position,
  rotation,
}) => (
  <group position={position} rotation={rotation} scale={scale}>
    {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, i) => (
      <group key={i} rotation={[0, 0, ang]}>
        <ExtrudedPolygonMesh
          points={ARROW_WEDGE_PTS}
          depth={0.07}
          bevelThickness={0.014}
          bevelSize={0.012}
          position={[0.04, 0.28, 0]}
        >
          <meshStandardMaterial {...accentEmissiveProps(tokens, color, { active, dimmed })} />
        </ExtrudedPolygonMesh>
      </group>
    ))}
  </group>
);
