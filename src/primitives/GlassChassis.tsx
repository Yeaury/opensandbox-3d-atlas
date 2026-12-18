import React from 'react';
import { Edges } from '@react-three/drei';
import { SpatialTag } from './SpatialTag';
import type { EntityCategory } from '../schema/types';
import { THEME_TOKENS } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';

export interface GlassChassisProps {
  id?: string;
  position: [number, number, number];
  size: [number, number, number];
  category?: EntityCategory;
  title?: string;
  subtitle?: string;
  /** 'solid' = outer shell clickable; 'cutaway' = wireframe/non-blocking interior visible; 'ghost' = dimmed background */
  mode: 'solid' | 'cutaway' | 'ghost';
  showLabel?: boolean;
  onSelect?: () => void;
  onDoubleClick?: () => void;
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
  onSelect,
  onDoubleClick,
  children,
}) => {
  const theme = useAppStore((s) => s.theme);
  const showLabels = useAppStore((s) => s.showLabels);
  const selectedId = useAppStore((s) => s.selectedEntityId);
  const tokens = THEME_TOKENS[theme];
  const cat = tokens.categories[category];
  const isSelected = Boolean(id && selectedId === id);

  const [w, h, d] = size;

  const shellOpacity =
    mode === 'ghost'
      ? tokens.scene.ghostOpacity
      : mode === 'cutaway'
        ? theme === 'dark'
          ? 0.06
          : 0.09
        : tokens.scene.chassisOpacity;

  const edgeColor =
    mode === 'ghost'
      ? tokens.scene.wireBase
      : isSelected
        ? cat.primary
        : mode === 'cutaway'
          ? cat.edge
          : tokens.scene.chassisEdge;

  return (
    <group position={position}>
      {/* Floor plinth plate for crisp visual grounding */}
      <mesh position={[0, -h / 2 + 0.05, 0]} receiveShadow>
        <boxGeometry args={[w, 0.1, d]} />
        <meshStandardMaterial
          color={tokens.scene.deckFill}
          roughness={0.6}
          metalness={theme === 'dark' ? 0.35 : 0.08}
          transparent={mode === 'ghost'}
          opacity={mode === 'ghost' ? 0.22 : 0.92}
        />
        <Edges color={edgeColor} threshold={15} />
      </mesh>

      {/* Outer translucent glass enclosure; non-raycastable in cutaway mode so interior clicks pass through */}
      <mesh
        raycast={mode === 'solid' ? undefined : () => null}
        onClick={
          mode === 'solid' && onSelect
            ? (e: { stopPropagation: () => void; delta?: number }) => {
                e.stopPropagation();
                if (useAppStore.getState().handToolActive || (e.delta !== undefined && e.delta > 5)) return;
                onSelect();
              }
            : undefined
        }
      >
        <boxGeometry args={[w, h, d]} />
        <meshPhysicalMaterial
          color={mode === 'cutaway' ? cat.surface : tokens.scene.chassisFill}
          roughness={0.22}
          metalness={0.1}
          transparent
          opacity={shellOpacity}
          depthWrite={false}
        />
        <Edges scale={1.001} threshold={15} color={edgeColor} />
      </mesh>

      {/* Corner structural pillars when cutaway is active */}
      {mode === 'cutaway' &&
        [
          [-w / 2 + 0.06, -d / 2 + 0.06],
          [w / 2 - 0.06, -d / 2 + 0.06],
          [-w / 2 + 0.06, d / 2 - 0.06],
          [w / 2 - 0.06, d / 2 - 0.06],
        ].map(([px, pz], i) => (
          <mesh key={i} position={[px, 0, pz]}>
            <boxGeometry args={[0.07, h, 0.07]} />
            <meshStandardMaterial color={cat.edge} roughness={0.4} metalness={0.4} transparent opacity={0.55} />
          </mesh>
        ))}

      {/* Chassis floating header tag */}
      {showLabels && showLabel && title && mode !== 'ghost' && (
        <SpatialTag position={[0, h / 2 + 0.28, -d / 2 + 0.35]} visible zIndex={10}>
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
