import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import { SpatialTag } from './SpatialTag';
import type { EntityCategory } from '../schema/types';
import { THEME_TOKENS } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';

export interface ArchBlockProps {
  id: string;
  position: [number, number, number];
  size: [number, number, number];
  category: EntityCategory;
  title: string;
  subtitle?: string;
  labelVisible?: boolean;
  compactLabel?: boolean;
  /** Optional custom local anchor offset for the floating label (e.g. exposed edge on bottom hardware slabs) */
  labelOffset?: [number, number, number];
  dimmed?: boolean;
  scenarioActive?: boolean;
  badgeText?: string;
  children?: React.ReactNode;
}

export const ArchBlock: React.FC<ArchBlockProps> = ({
  id,
  position,
  size,
  category,
  title,
  subtitle,
  labelVisible = true,
  compactLabel = false,
  labelOffset,
  dimmed = false,
  scenarioActive = false,
  badgeText,
  children,
}) => {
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

  const groupRef = useRef<THREE.Group>(null);
  const matRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const ledRef = useRef<THREE.MeshStandardMaterial>(null);

  const [w, h, d] = size;

  const baseOpacity = useMemo(() => {
    if (dimmed) return tokens.scene.ghostOpacity + 0.08;
    if (xrayMode) return theme === 'dark' ? 0.28 : 0.36;
    return theme === 'dark' ? 0.84 : 0.94;
  }, [dimmed, xrayMode, theme, tokens.scene.ghostOpacity]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      const targetY = position[1] + (isHovered || isSelected ? 0.08 : 0);
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * 0.16;
    }
    if (matRef.current) {
      const pulse = scenarioActive ? 0.26 + Math.sin(t * 4.2) * 0.12 : isHighlighted ? 0.18 : 0.04;
      matRef.current.emissiveIntensity = dimmed ? 0.01 : theme === 'dark' ? pulse * 1.4 : pulse * 0.55;
    }
    if (ledRef.current) {
      const ledPulse = scenarioActive ? 1.8 + Math.sin(t * 5.0) * 0.7 : isHighlighted ? 1.4 : 0.7;
      ledRef.current.emissiveIntensity = dimmed ? 0.15 : ledPulse;
    }
  });

  const handleClick = (e: { stopPropagation: () => void; delta?: number }) => {
    e.stopPropagation();
    if (useAppStore.getState().handToolActive || (e.delta !== undefined && e.delta > 5)) return;
    selectEntity(id);
  };

  const tagPos: [number, number, number] = labelOffset ?? [0, h / 2 + 0.24, 0];

  return (
    <group ref={groupRef} position={position}>
      {/* Main architectural body */}
      <mesh
        castShadow={!dimmed}
        receiveShadow
        onClick={handleClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          hoverEntity(id);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          if (useAppStore.getState().hoveredEntityId === id) {
            hoverEntity(null);
          }
          document.body.style.cursor = 'auto';
        }}
      >
        <boxGeometry args={[w, h, d]} />
        <meshPhysicalMaterial
          ref={matRef}
          color={isHighlighted ? cat.primary : cat.surface}
          emissive={cat.emissive}
          emissiveIntensity={0.08}
          roughness={theme === 'dark' ? 0.34 : 0.42}
          metalness={theme === 'dark' ? 0.28 : 0.08}
          transparent
          opacity={isHighlighted ? Math.min(0.96, baseOpacity + 0.12) : baseOpacity}
          depthWrite={!dimmed && !xrayMode}
        />
        <Edges
          scale={1.003}
          threshold={15}
          color={isHighlighted ? cat.primary : dimmed ? tokens.scene.wireBase : cat.edge}
        />
      </mesh>

      {/* Top accent status strip */}
      {!dimmed && (
        <mesh position={[0, h / 2 + 0.02, -d / 2 + 0.12]}>
          <boxGeometry args={[w * 0.88, 0.045, 0.11]} />
          <meshStandardMaterial
            ref={ledRef}
            color={cat.primary}
            emissive={cat.primary}
            emissiveIntensity={0.9}
            roughness={0.2}
          />
        </mesh>
      )}

      {children}

      {/* Crisp 1:1 native-pixel floating spatial chip */}
      {showLabels && labelVisible && !dimmed && (
        <SpatialTag position={tagPos} visible zIndex={isHighlighted ? 20 : 12}>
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
