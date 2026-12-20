import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { SpatialTag } from './SpatialTag';
import { SelectionBeacon } from './SelectionBeacon';
import type { EntityCategory } from '../schema/types';
import { THEME_TOKENS, type ThemeTokens } from '../theme/tokens';
import { accentEmissiveProps, anodizedMetalProps } from '../theme/materials';
import { useAppStore, type TagScope } from '../store/useAppStore';

export interface BaseModelProps {
  id: string;
  position: [number, number, number];
  size: [number, number, number];
  category: EntityCategory;
  title: string;
  subtitle?: string;
  badgeText?: string;
  labelVisible?: boolean;
  /** Optional scope(s) controlling range-based label visibility */
  labelScope?: TagScope | TagScope[];
  compactLabel?: boolean;
  labelOffset?: [number, number, number];
  /** Optional custom local 3D surface pin anchor on the hardware body (defaults to center-top of body) */
  pinOffset?: [number, number, number];
  dimmed?: boolean;
  scenarioActive?: boolean;
  /** Optional custom tag color override */
  tagAccentColor?: string;
}

export interface ModelInteractionHandlers {
  onClick: (e: { stopPropagation: () => void; delta?: number }) => void;
  onPointerOver: (e: { stopPropagation: () => void }) => void;
  onPointerOut: (e: { stopPropagation: () => void }) => void;
}

export interface EntityModelState {
  theme: 'dark' | 'light';
  isDark: boolean;
  tokens: ThemeTokens;
  cat: ThemeTokens['categories'][EntityCategory];
  isSelected: boolean;
  isHovered: boolean;
  isHighlighted: boolean;
  showLabels: boolean;
  xrayMode: boolean;
  interaction: ModelInteractionHandlers;
}

/**
 * Shared state + pointer interaction hook for every bespoke 3D hardware model.
 */
export function useEntityModelState(
  id: string,
  category: EntityCategory,
  scenarioActive = false,
): EntityModelState {
  const theme = useAppStore((s) => s.theme);
  const selectedId = useAppStore((s) => s.selectedEntityId);
  const hoveredId = useAppStore((s) => s.hoveredEntityId);
  const showLabels = useAppStore((s) => s.showLabels);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const selectEntity = useAppStore((s) => s.selectEntity);
  const hoverEntity = useAppStore((s) => s.hoverEntity);

  const tokens = THEME_TOKENS[theme];
  const cat = tokens.categories[category];
  const isSelected = selectedId === id;
  const isHovered = hoveredId === id;
  const isHighlighted = isSelected || isHovered || scenarioActive;

  const interaction = useMemo<ModelInteractionHandlers>(
    () => ({
      onClick: (e) => {
        e.stopPropagation();
        if (useAppStore.getState().handToolActive || (e.delta !== undefined && e.delta > 5)) return;
        selectEntity(id);
      },
      onPointerOver: (e) => {
        e.stopPropagation();
        hoverEntity(id);
        document.body.style.cursor = 'pointer';
      },
      onPointerOut: (e) => {
        e.stopPropagation();
        if (useAppStore.getState().hoveredEntityId === id) {
          hoverEntity(null);
        }
        document.body.style.cursor = 'auto';
      },
    }),
    [id, selectEntity, hoverEntity],
  );

  return {
    theme,
    isDark: theme === 'dark',
    tokens,
    cat,
    isSelected,
    isHovered,
    isHighlighted,
    showLabels,
    xrayMode,
    interaction,
  };
}

export interface ArchShellProps extends BaseModelProps {
  /** Height of the chamfered anodized base plinth (default 0.24; set 0 to disable plinth) */
  plinthHeight?: number;
  /** Render full chamfered chassis box instead of a slim plinth (for fallback/enclosure blocks) */
  fullBox?: boolean;
  /** Corner chamfer radius for RoundedBox */
  bevelRadius?: number;
  /** Disable hover lift (useful when tightly coupled with conduits/racks) */
  disableLift?: boolean;
  /** Show thin front-edge LED status strip on plinth */
  showStatusLed?: boolean;
  /** Optional custom tag color override */
  tagAccentColor?: string;
  children?: React.ReactNode | ((state: EntityModelState) => React.ReactNode);
}

/**
 * Unified v2 chamfered architectural hardware shell.
 * Provides consistent hover lift, pointer picking, restrained neutral anodized plinth,
 * subtle accent LED bar, and crisp floating SpatialTag.
 */
export const ArchShell: React.FC<ArchShellProps> = ({
  id,
  position,
  size,
  category,
  title,
  subtitle,
  badgeText,
  labelVisible = true,
  labelScope,
  compactLabel = false,
  labelOffset,
  pinOffset,
  dimmed = false,
  scenarioActive = false,
  plinthHeight = 0.22,
  fullBox = false,
  bevelRadius = 0.06,
  disableLift = false,
  showStatusLed = true,
  tagAccentColor,
  children,
}) => {
  const state = useEntityModelState(id, category, scenarioActive);
  const { tokens, cat, isSelected, isHovered, isHighlighted, showLabels, xrayMode, interaction } = state;

  const groupRef = useRef<THREE.Group>(null);
  const ledMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const [w, h, d] = size;
  const effectivePlinthH = fullBox ? h : Math.min(plinthHeight, h);
  const plinthY = fullBox ? 0 : -h / 2 + effectivePlinthH / 2;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current && !disableLift) {
      const targetY = position[1] + (isHovered || isSelected ? 0.08 : 0);
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * 0.16;
    }
    if (ledMatRef.current) {
      const base = tokens.mode === 'dark' ? 0.95 : 0.42;
      const pulse = scenarioActive
        ? base * 1.9 + Math.sin(t * 5.0) * 0.65
        : isHighlighted
          ? base * 1.5
          : base;
      ledMatRef.current.emissiveIntensity = dimmed ? 0.08 : pulse;
    }
  });

  const tagPos: [number, number, number] = labelOffset ?? [0, h / 2 + 0.34, 0];
  const pinPos: [number, number, number] = pinOffset ?? [0, Math.min(h * 0.22, h / 2 - 0.08), 0];
  const accentCol = tagAccentColor ?? cat.primary;
  const radiusClamped = Math.min(bevelRadius, effectivePlinthH * 0.42, w * 0.2, d * 0.2);

  return (
    <group ref={groupRef} position={position}>
      {/* Optional chamfered anodized base plinth or full enclosure */}
      {effectivePlinthH > 0.001 && (
        <RoundedBox
          args={[w, effectivePlinthH, d]}
          radius={radiusClamped}
          smoothness={3}
          position={[0, plinthY, 0]}
          castShadow={!dimmed}
          receiveShadow
          {...interaction}
        >
          <meshPhysicalMaterial
            {...anodizedMetalProps(tokens, {
              variant: fullBox ? 'base' : 'dark',
              highlighted: isHighlighted,
              accentColor: accentCol,
              dimmed,
              xray: fullBox && xrayMode,
            })}
          />
          {isHighlighted && !dimmed && (
            <Edges scale={1.003} threshold={22} color={accentCol} />
          )}
        </RoundedBox>
      )}

      {/* Subtle status LED accent bar (<= 5% surface area) */}
      {showStatusLed && !dimmed && effectivePlinthH > 0.05 && (
        <mesh position={[0, plinthY + effectivePlinthH / 2 + 0.014, d / 2 - 0.12]} raycast={() => null}>
          <boxGeometry args={[Math.min(w * 0.72, w - 0.24), 0.032, 0.07]} />
          <meshStandardMaterial
            ref={ledMatRef}
            {...accentEmissiveProps(tokens, accentCol, { active: isHighlighted, dimmed })}
          />
        </mesh>
      )}

      {/* Model-specific bespoke 3D hardware geometry */}
      {typeof children === 'function' ? children(state) : children}

      {/* Unmistakable 3D CAD selection reticle + pulsing floor frame when selected */}
      <SelectionBeacon size={size} color={accentCol} active={isSelected} />

      {/* Crisp 1:1 native-pixel floating spatial chip with CAD surface pin + leader line */}
      {showLabels && labelVisible && (
        <SpatialTag
          position={tagPos}
          anchorPosition={pinPos}
          accentColor={accentCol}
          highlighted={isHighlighted}
          entityId={id}
          scope={labelScope}
          visible
          zIndex={isHighlighted ? 20 : 12}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${isHighlighted ? accentCol : tokens.scene.labelBorder}`,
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
                  background: accentCol,
                  display: 'inline-block',
                  flexShrink: 0,
                }}
              />
              <span>{title}</span>
              {badgeText && (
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
                  {badgeText}
                </span>
              )}
            </div>
            {subtitle && (isHighlighted || !compactLabel) && (
              <div className="spatial-label-sub" style={{ color: tokens.scene.labelSubtext }}>
                {subtitle}
              </div>
            )}
          </div>
        </SpatialTag>
      )}
    </group>
  );
};
