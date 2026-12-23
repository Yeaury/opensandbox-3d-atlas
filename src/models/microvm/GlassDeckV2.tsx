import React from 'react';
import { Edges, RoundedBox } from '@react-three/drei';
import { SpatialTag } from '../../primitives/SpatialTag';
import type { EntityCategory } from '../../schema/types';
import type { L3DeckScope } from '../../store/useAppStore';
import type { ThemeTokens } from '../../theme/tokens';
import { accentEmissiveProps, anodizedMetalProps, frostedGlassProps } from '../../theme/materials';

export interface GlassDeckV2Props {
  y: number;
  offsetX?: number;
  wingSide?: 'left' | 'right';
  size: [number, number, number];
  deckCode: string;
  deckTitle: string;
  deckScope?: L3DeckScope;
  accentCategory: EntityCategory;
  tokens: ThemeTokens;
  showLabels: boolean;
  showTrackDivider?: boolean;
}

/**
 * Architectural chamfered frosted glass deck for the L3 MicroVM Exploded Stage.
 * Features brushed-metal corner alignment pads, subtle front domain trim rail,
 * optional Deck 01 dual-track divider (OCI/OverlayBD vs Native S3 + vmtap0),
 * and an outer-wing spatial ruler badge.
 */
export const GlassDeckV2: React.FC<GlassDeckV2Props> = ({
  y,
  offsetX = 0,
  wingSide = 'left',
  size,
  deckCode,
  deckTitle,
  deckScope,
  accentCategory,
  tokens,
  showLabels,
  showTrackDivider = false,
}) => {
  const [w, h, d] = size;
  const cat = tokens.categories[accentCategory];
  const isDark = tokens.mode === 'dark';
  const bevelRadius = Math.min(0.055, h * 0.36);

  const cornerOffsets: Array<[number, number]> = [
    [-w / 2 + 0.2, -d / 2 + 0.2],
    [w / 2 - 0.2, -d / 2 + 0.2],
    [-w / 2 + 0.2, d / 2 - 0.2],
    [w / 2 - 0.2, d / 2 - 0.2],
  ];

  const storageCat = tokens.categories.storage;
  const networkCat = tokens.categories.network;

  return (
    <group position={[offsetX, y, 0]}>
      {/* Main chamfered frosted glass slab */}
      <RoundedBox
        args={[w, h, d]}
        radius={bevelRadius}
        smoothness={3}
        receiveShadow
        raycast={() => null}
      >
        <meshPhysicalMaterial
          {...frostedGlassProps(tokens, {
            opacity: isDark ? 0.44 : 0.62,
          })}
        />
        <Edges scale={1.001} threshold={18} color={tokens.scene.deckEdge} />
      </RoundedBox>

      {/* Recessed brushed-aluminum perimeter inner rails (front/back & left/right) */}
      {[-d / 2 + 0.08, d / 2 - 0.08].map((rz, idx) => (
        <mesh key={`rail-x-${idx}`} position={[0, -h * 0.12, rz]} raycast={() => null}>
          <boxGeometry args={[w - 0.56, h * 0.28, 0.04]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
      ))}
      {[-w / 2 + 0.08, w / 2 - 0.08].map((rx, idx) => (
        <mesh key={`rail-z-${idx}`} position={[rx, -h * 0.12, 0]} raycast={() => null}>
          <boxGeometry args={[0.04, h * 0.28, d - 0.56]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
        </mesh>
      ))}

      {/* Subtle front-edge domain accent trim rail */}
      <mesh position={[0, 0, d / 2 - 0.028]} raycast={() => null}>
        <boxGeometry args={[w * 0.9, h * 0.36, 0.044]} />
        <meshStandardMaterial
          {...accentEmissiveProps(tokens, cat.primary, {
            active: false,
            intensity: isDark ? 0.92 : 0.32,
          })}
        />
      </mesh>

      {/* 4 brushed-aluminum corner alignment pads with precision center accent pins */}
      {cornerOffsets.map(([cx, cz], idx) => (
        <group key={idx} position={[cx, h / 2 + 0.01, cz]}>
          <mesh raycast={() => null}>
            <boxGeometry args={[0.28, 0.022, 0.28]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          <mesh position={[0, 0.015, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.042, 0.042, 0.016, 12]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, cat.primary, {
                intensity: isDark ? 0.85 : 0.3,
              })}
            />
          </mesh>
        </group>
      ))}

      {/* Optional Deck 01 center track-divider strip at x = -0.35 (OCI/OverlayBD | Native S3 + vmtap0) */}
      {showTrackDivider && (
        <group position={[-0.35, h / 2 + 0.012, 0]}>
          {/* Neutral machined brushed metal spine */}
          <mesh raycast={() => null}>
            <boxGeometry args={[0.1, 0.022, d - 0.44]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
          </mesh>
          {/* Left-track OCI/OverlayBD amber hairline marker */}
          <mesh position={[-0.068, 0.004, 0]} raycast={() => null}>
            <boxGeometry args={[0.022, 0.016, d - 0.62]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, storageCat.primary, {
                intensity: isDark ? 0.78 : 0.28,
              })}
            />
          </mesh>
          {/* Right-track Native S3 / vmtap0 teal hairline marker */}
          <mesh position={[0.068, 0.004, 0]} raycast={() => null}>
            <boxGeometry args={[0.022, 0.016, d - 0.62]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, networkCat.primary, {
                intensity: isDark ? 0.78 : 0.28,
              })}
            />
          </mesh>
          {/* Front & rear machined alignment end-caps */}
          {[-d / 2 + 0.22, d / 2 - 0.22].map((ez, idx) => (
            <mesh key={idx} position={[0, 0.008, ez]} raycast={() => null}>
              <boxGeometry args={[0.2, 0.028, 0.14]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
            </mesh>
          ))}
        </group>
      )}

      {/* Outer-wing spatial ruler badge with crisp CAD horizontal leader to slab edge */}
      {showLabels && (
        <SpatialTag
          position={[wingSide === 'left' ? -w / 2 - 1.45 : w / 2 + 1.45, h / 2 + 0.06, 0]}
          anchorPosition={[wingSide === 'left' ? -w / 2 : w / 2, 0, 0]}
          accentColor={cat.primary}
          scope={deckScope}
          zIndex={8}
        >
          <div
            className="spatial-label compact"
            style={{
              background: tokens.scene.labelBg,
              border: `1px solid ${cat.edge}`,
              color: tokens.scene.labelText,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <span
              className="mono"
              style={{
                fontSize: 9,
                fontWeight: 700,
                padding: '1px 4px',
                borderRadius: 3,
                background: cat.badgeBg,
                color: cat.badgeText,
              }}
            >
              {deckCode}
            </span>
            <span style={{ fontSize: 10, fontWeight: 600 }}>{deckTitle}</span>
          </div>
        </SpatialTag>
      )}
    </group>
  );
};
