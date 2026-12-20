import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import { SpatialTag } from '../../primitives/SpatialTag';
import { useEntityModelState } from '../../primitives/ArchShell';
import { SelectionBeacon } from '../../primitives/SelectionBeacon';
import type { EntityCategory } from '../../schema/types';
import type { ThemeTokens } from '../../theme/tokens';
import { accentEmissiveProps, anodizedMetalProps } from '../../theme/materials';

export interface OverlaybdWaferStackProps {
  /** World X/Z anchor (Y coordinates of the 4 stacked wafers are placed cleanly above Deck 1 top -3.01) */
  position: [number, number, number];
  dirtyBlocksMode: 'full' | 'rootfs-only' | 'none';
  scenarioActive: boolean;
  tokens: ThemeTokens;
  showLabels: boolean;
}

interface WaferLayerSpec {
  name: string;
  y: number;
  radius: number;
  category: EntityCategory;
  isWritable?: boolean;
}

/**
 * 4 concentric chamfered octagonal wafer discs safely lifted above Deck 1 (-3.01):
 * Bottom face of layer 0 = -2.80 - 0.11 = -2.91 (>= +0.10 clearance above Deck 1 top, zero Z-fighting!)
 */
const WAFER_LAYERS: WaferLayerSpec[] = [
  { name: 'Base OS RO Layer', y: -2.8, radius: 2.08, category: 'control' },
  { name: 'Runtime RO Layer', y: -2.44, radius: 2.02, category: 'fastlet' },
  { name: 'Execd Layer', y: -2.08, radius: 1.96, category: 'dataplane' },
  { name: 'Writable Upper Layer', y: -1.72, radius: 1.92, category: 'storage', isWritable: true },
];

const WAFER_THICKNESS = 0.22;

// Sparse block map studded inside the top octagonal Writable Upper wafer
const DIRTY_WAFER_BLOCKS: Array<{
  x: number;
  z: number;
  kind: 'sparse' | 'extra' | 'clean';
}> = (() => {
  const sparseSet = new Set(['0-1', '1-0', '1-2', '2-1', '3-0', '3-2', '2-3', '1-3']);
  const extraSet = new Set(['0-2', '2-0', '2-2', '3-1', '1-1', '0-0']);
  const out: Array<{ x: number; z: number; kind: 'sparse' | 'extra' | 'clean' }> = [];
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      const x = -0.96 + c * 0.64;
      const z = -0.96 + r * 0.64;
      // Keep blocks neatly inside the octagonal wafer boundary
      if (Math.hypot(x, z) > 1.48) continue;
      const k = `${c}-${r}`;
      const kind = sparseSet.has(k) ? 'sparse' : extraSet.has(k) ? 'extra' : 'clean';
      out.push({ x, z, kind });
    }
  }
  return out;
})();

/**
 * L3 Deck 01 Left Track (OCI / OverlayBD ONLY — strictly independent of DART!):
 * 4 concentric beveled octagonal wafer platters topped with animated SEEK_DATA / overlaybd-commit dirty cubes.
 */
export const OverlaybdWaferStack: React.FC<OverlaybdWaferStackProps> = ({
  position,
  dirtyBlocksMode,
  scenarioActive,
  tokens,
  showLabels,
}) => {
  const { isDark, isSelected, isHighlighted, interaction } = useEntityModelState(
    'overlaybd-ublkd',
    'storage',
    scenarioActive,
  );

  const dirtyModeRef = useRef(dirtyBlocksMode);
  dirtyModeRef.current = dirtyBlocksMode;
  const dirtyMeshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const dirtyMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const seamMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const highlightRef = useRef(isHighlighted);
  highlightRef.current = isHighlighted;

  const upperTopY = WAFER_LAYERS[WAFER_LAYERS.length - 1].y + WAFER_THICKNESS / 2;
  const spindleHeight = WAFER_LAYERS[WAFER_LAYERS.length - 1].y - WAFER_LAYERS[0].y + 0.16;
  const spindleCenterY = (WAFER_LAYERS[WAFER_LAYERS.length - 1].y + WAFER_LAYERS[0].y) / 2;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const mode = dirtyModeRef.current;
    const dark = isDarkRef.current;
    const hi = highlightRef.current;

    for (let i = 0; i < DIRTY_WAFER_BLOCKS.length; i++) {
      const spec = DIRTY_WAFER_BLOCKS[i];
      const mesh = dirtyMeshRefs.current[i];
      const mat = dirtyMatRefs.current[i];
      if (!mesh || !mat) continue;

      const isHot =
        (mode === 'rootfs-only' && spec.kind === 'sparse') ||
        (mode === 'full' && (spec.kind === 'sparse' || spec.kind === 'extra'));
      const isCube = spec.kind === 'sparse' || (mode === 'full' && spec.kind === 'extra');
      const hCube = isCube ? 0.18 : 0.055;

      const baseY = upperTopY + hCube / 2 + 0.01;
      const lift = isHot ? 0.05 + Math.sin(t * 4.5 + i * 0.6) * 0.025 : 0;
      mesh.position.y = baseY + lift;

      mat.emissiveIntensity = isHot
        ? (dark ? 1.6 : 0.68) + Math.sin(t * 4.8 + i * 0.65) * (dark ? 0.5 : 0.2)
        : spec.kind === 'sparse'
          ? dark
            ? 0.42
            : 0.14
          : 0.05;
    }

    for (let i = 0; i < seamMatRefs.current.length; i++) {
      const sm = seamMatRefs.current[i];
      if (!sm) continue;
      sm.emissiveIntensity = hi
        ? (dark ? 1.25 : 0.45) + Math.sin(t * 3.6 - i * 0.8) * 0.3
        : dark
          ? 0.55
          : 0.2;
    }
  });

  const storageCat = tokens.categories.storage;
  const hasDirtyHighlight = dirtyBlocksMode === 'rootfs-only' || dirtyBlocksMode === 'full';

  const basePlinthProps = useMemo(
    () => anodizedMetalProps(tokens, { variant: 'dark', highlighted: isHighlighted, accentColor: storageCat.primary }),
    [tokens, isHighlighted, storageCat.primary],
  );

  return (
    <group position={[position[0], 0, position[2]]}>
      {/* Central machined registration spindle linking all 4 octagonal wafers */}
      <mesh position={[0, spindleCenterY, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.24, 0.28, spindleHeight, 8]} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
      </mesh>

      {/* Grounded chamfered octagonal base collar seated cleanly above Deck 1 (-2.94) */}
      <mesh position={[0, -2.92, 0]} rotation={[0, Math.PI / 8, 0]} receiveShadow {...interaction}>
        <cylinderGeometry args={[2.16, 2.22, 0.07, 8]} />
        <meshPhysicalMaterial {...basePlinthProps} />
      </mesh>

      {/* 4 Concentric Chamfered Octagonal Wafer Disks */}
      {WAFER_LAYERS.map((layer, idx) => {
        const cat = tokens.categories[layer.category];
        const edgeColor =
          layer.isWritable && hasDirtyHighlight
            ? tokens.status.dirty
            : isHighlighted
              ? cat.primary
              : tokens.materials.chamferEdge;

        return (
          <group key={layer.name}>
            {/* Main restrained anodized octagonal wafer platter */}
            <mesh
              position={[0, layer.y, 0]}
              rotation={[0, Math.PI / 8, 0]}
              castShadow
              receiveShadow
              {...interaction}
            >
              <cylinderGeometry args={[layer.radius - 0.06, layer.radius, WAFER_THICKNESS, 8]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: layer.isWritable ? 'base' : idx % 2 === 0 ? 'dark' : 'base',
                  highlighted: isHighlighted || (layer.isWritable && hasDirtyHighlight),
                  accentColor: layer.isWritable && hasDirtyHighlight ? tokens.status.dirty : cat.primary,
                })}
              />
              <Edges scale={1.002} color={edgeColor} threshold={20} />
            </mesh>

            {/* Thin luminous domain accent bevel ring around each wafer */}
            <mesh
              position={[0, layer.y + WAFER_THICKNESS / 2 + 0.008, 0]}
              rotation={[Math.PI / 2, 0, Math.PI / 8]}
              raycast={() => null}
            >
              <torusGeometry args={[layer.radius - 0.14, 0.02, 8, 8]} />
              <meshStandardMaterial
                {...accentEmissiveProps(
                  tokens,
                  layer.isWritable && hasDirtyHighlight ? tokens.status.dirty : cat.primary,
                  { active: isHighlighted || (layer.isWritable && hasDirtyHighlight) },
                )}
              />
            </mesh>

            {/* Glowing optical seam ring floating between stacked layers */}
            {idx < WAFER_LAYERS.length - 1 && (
              <mesh
                position={[0, layer.y + 0.18, 0]}
                rotation={[Math.PI / 2, 0, Math.PI / 8]}
                raycast={() => null}
              >
                <torusGeometry args={[layer.radius - 0.28, 0.016, 8, 8]} />
                <meshStandardMaterial
                  ref={(el) => {
                    seamMatRefs.current[idx] = el;
                  }}
                  {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted })}
                />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Raised SEEK_DATA / overlaybd-commit Dirty Block Cubes on Top Writable Upper Wafer */}
      {DIRTY_WAFER_BLOCKS.map((spec, idx) => {
        const isHot =
          (dirtyBlocksMode === 'rootfs-only' && spec.kind === 'sparse') ||
          (dirtyBlocksMode === 'full' && (spec.kind === 'sparse' || spec.kind === 'extra'));
        const isCube = spec.kind === 'sparse' || (dirtyBlocksMode === 'full' && spec.kind === 'extra');
        const hCube = isCube ? 0.18 : 0.055;

        return (
          <mesh
            key={idx}
            ref={(el) => {
              dirtyMeshRefs.current[idx] = el;
            }}
            position={[spec.x, upperTopY + hCube / 2 + 0.01, spec.z]}
            castShadow={isCube}
            {...interaction}
          >
            <boxGeometry args={[0.38, hCube, 0.38]} />
            <meshStandardMaterial
              ref={(el) => {
                dirtyMatRefs.current[idx] = el;
              }}
              color={
                isHot
                  ? tokens.status.dirty
                  : spec.kind === 'sparse'
                    ? storageCat.primary
                    : tokens.materials.anodizedDark
              }
              emissive={isHot ? tokens.status.dirty : storageCat.emissive}
              emissiveIntensity={isHot ? (isDark ? 1.55 : 0.65) : 0.14}
              roughness={0.28}
              metalness={isDark ? 0.28 : 0.12}
            />
            {isCube && (
              <Edges color={isHot ? tokens.status.dirty : storageCat.edge} threshold={15} />
            )}
          </mesh>
        );
      })}

      <SelectionBeacon size={[2.95, 1.35, 2.95]} color={storageCat.primary} active={isSelected} position={[0, -2.25, 0]} />

      {/* V-02: Anchor OverlayBD label on left outer margin with CAD leader straight onto top octagonal wafer */}
      {showLabels && (
        <SpatialTag
          position={[-2.25, -1.68, 1.65]}
          anchorPosition={[-0.62, -1.82, 0.95]}
          accentColor={hasDirtyHighlight ? tokens.status.dirty : storageCat.primary}
          highlighted={isHighlighted || hasDirtyHighlight}
          entityId="overlaybd-ublkd"
          scope="deck1"
          zIndex={13}
        >
          <div
            className="spatial-label"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${
                hasDirtyHighlight
                  ? tokens.status.dirty
                  : isHighlighted
                    ? storageCat.primary
                    : storageCat.edge
              }`,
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
                  background: hasDirtyHighlight ? tokens.status.dirty : storageCat.primary,
                  display: 'inline-block',
                }}
              />
              <span>OverlayBD 4-Layer Wafer (OCI)</span>
              {hasDirtyHighlight && (
                <span
                  className="mono"
                  style={{
                    fontSize: 9,
                    padding: '1px 4px',
                    borderRadius: 4,
                    background: storageCat.badgeBg,
                    color: tokens.status.dirty,
                  }}
                >
                  {dirtyBlocksMode === 'rootfs-only' ? 'overlaybd-commit' : 'FULL / DIFF'}
                </span>
              )}
            </div>
            <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
              1MiB Range (p2p=false) · LSMT Hybrid Upper
            </div>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};
