import React from 'react';
import { Edges, RoundedBox } from '@react-three/drei';
import { SpatialTag } from './SpatialTag';
import type { EntityCategory } from '../schema/types';
import { THEME_TOKENS } from '../theme/tokens';
import { anodizedMetalProps, frostedGlassProps } from '../theme/materials';
import { useAppStore, type TagScope } from '../store/useAppStore';

export interface GlassChassisProps {
  id?: string;
  position: [number, number, number];
  size: [number, number, number];
  category?: EntityCategory;
  title?: string;
  subtitle?: string;
  /** 'solid' = crisp architectural glass; 'cutaway' = ultra-clear close-up shell; 'ghost' = subtle wireframe */
  mode: 'solid' | 'cutaway' | 'ghost';
  showLabel?: boolean;
  labelScope?: TagScope | TagScope[];
  labelOffset?: [number, number, number];
  highlighted?: boolean;
  onSelect?: () => void;
  children?: React.ReactNode;
}

export const GlassChassis: React.FC<GlassChassisProps> = ({
  id,
  position,
  size,
  category = 'fastlet',
  title,
  subtitle,
  mode,
  showLabel = true,
  labelScope,
  labelOffset,
  highlighted = false,
  onSelect,
  children,
}) => {
  const theme = useAppStore((s) => s.theme);
  const showLabels = useAppStore((s) => s.showLabels);
  const selectedId = useAppStore((s) => s.selectedEntityId);
  const tokens = THEME_TOKENS[theme];
  const cat = tokens.categories[category];
  const isSelected = Boolean(id && selectedId === id) || highlighted;

  const [w, h, d] = size;

  const shellOpacity =
    mode === 'ghost'
      ? tokens.scene.ghostOpacity
      : mode === 'cutaway'
        ? theme === 'dark'
          ? highlighted
            ? 0.085
            : 0.045
          : highlighted
            ? 0.12
            : 0.065
        : theme === 'dark'
          ? highlighted
            ? 0.13
            : 0.085
          : highlighted
            ? 0.16
            : 0.11;

  const edgeColor =
    mode === 'ghost'
      ? tokens.scene.wireBase
      : isSelected
        ? cat.primary
        : mode === 'cutaway'
          ? tokens.materials.chamferEdge
          : tokens.scene.chassisEdge;

  const tagPos: [number, number, number] = labelOffset ?? [0, h / 2 + 0.28, -d / 2 + 0.35];

  return (
    <group position={position}>
      {/* Chamfered anodized floor plinth plate (clickable Pod base anchor) */}
      <RoundedBox
        args={[w, 0.12, d]}
        radius={0.04}
        smoothness={3}
        position={[0, -h / 2 + 0.06, 0]}
        receiveShadow
        onClick={
          onSelect && mode !== 'ghost'
            ? (e: { stopPropagation: () => void; delta?: number }) => {
                e.stopPropagation();
                if (useAppStore.getState().handToolActive || (e.delta !== undefined && e.delta > 5)) return;
                onSelect();
              }
            : undefined
        }
        onPointerOver={
          onSelect && mode !== 'ghost'
            ? (e: { stopPropagation: () => void }) => {
                e.stopPropagation();
                document.body.style.cursor = 'pointer';
              }
            : undefined
        }
        onPointerOut={
          onSelect && mode !== 'ghost'
            ? (e: { stopPropagation: () => void }) => {
                e.stopPropagation();
                document.body.style.cursor = 'auto';
              }
            : undefined
        }
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'dark',
            highlighted: isSelected,
            accentColor: cat.primary,
            dimmed: mode === 'ghost',
          })}
        />
        <Edges color={edgeColor} threshold={20} />
      </RoundedBox>

      {/* Top status rail & subtle corner brackets (industrial blade rack enclosure silhouette) */}
      {mode !== 'ghost' && (
        <>
          <mesh position={[0, h / 2 - 0.03, -d / 2 + 0.06]} raycast={() => null}>
            <boxGeometry args={[w - 0.14, 0.05, 0.08]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          <mesh position={[0, h / 2 - 0.03, d / 2 - 0.06]} raycast={() => null}>
            <boxGeometry args={[w - 0.14, 0.05, 0.08]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
        </>
      )}

      {/* Outer crystal-clear glass enclosure: NEVER blocks pointer raycasts into interior hardware from ANY distance */}
      <mesh raycast={() => null}>
        <boxGeometry args={[w, h, d]} />
        <meshPhysicalMaterial
          {...frostedGlassProps(tokens, {
            highlighted: isSelected,
            accentColor: cat.primary,
            opacity: shellOpacity,
            dimmed: mode === 'ghost',
          })}
        />
        <Edges scale={1.001} threshold={15} color={edgeColor} />
      </mesh>

      {/* Brushed aluminum structural corner pillars */}
      {mode !== 'ghost' &&
        [
          [-w / 2 + 0.055, -d / 2 + 0.055],
          [w / 2 - 0.055, -d / 2 + 0.055],
          [-w / 2 + 0.055, d / 2 - 0.055],
          [w / 2 - 0.055, d / 2 - 0.055],
        ].map(([px, pz], i) => (
          <mesh key={i} position={[px, 0, pz]} raycast={() => null}>
            <boxGeometry args={[0.075, h, 0.075]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'brushed',
                highlighted: isSelected,
                accentColor: cat.primary,
              })}
              transparent
              opacity={mode === 'cutaway' ? 0.65 : 0.9}
            />
          </mesh>
        ))}

      {/* Chassis floating header tag */}
      {showLabels && showLabel && title && (
        <SpatialTag
          position={tagPos}
          anchorPosition={[0, h / 2, -d / 2 + 0.35]}
          accentColor={cat.primary}
          highlighted={isSelected}
          entityId={id}
          scope={labelScope}
          visible
          zIndex={10}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${cat.primary}`,
              color: tokens.scene.labelText,
            }}
          >
            <div className="spatial-label-title" style={{ color: cat.primary }}>
              {title}
            </div>
            {subtitle && (
              <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
                {subtitle}
              </div>
            )}
          </div>
        </SpatialTag>
      )}

      {children}
    </group>
  );
};
