import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Environment, Grid, Lightformer } from '@react-three/drei';
import {
  getWorkbenchEntityAnchor,
  getWorldEntityAnchor,
  hasAnchorInLevel,
  isWorkbenchLevel,
} from '../schema/spatial';
import { getEntityById } from '../data/registry';
import { THEME_TOKENS } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';

export const SceneLighting: React.FC = () => {
  const theme = useAppStore((s) => s.theme);
  const level = useAppStore((s) => s.level);
  const selectedEntityId = useAppStore((s) => s.selectedEntityId);
  const tokens = THEME_TOKENS[theme];
  const s = tokens.scene;
  const isDark = theme === 'dark';

  const selectionLightRef = useRef<THREE.PointLight>(null);

  // Move single persistent selection accent light without ever changing WebGL NUM_POINT_LIGHTS (zero shader recompiles!)
  useEffect(() => {
    const light = selectionLightRef.current;
    if (!light) return;
    if (!selectedEntityId || !hasAnchorInLevel(selectedEntityId, level)) {
      light.intensity = 0;
      return;
    }
    const entity = getEntityById(selectedEntityId);
    const accent = entity ? tokens.categories[entity.category].primary : tokens.categories.control.primary;
    const anchor = isWorkbenchLevel(level)
      ? (getWorkbenchEntityAnchor(selectedEntityId, level) ?? [0, 1, 0])
      : getWorldEntityAnchor(selectedEntityId);

    light.position.set(anchor[0], anchor[1] + 1.55, anchor[2] + 0.9);
    light.color.set(accent);
    light.intensity = isDark ? 3.4 : 1.75;
    light.distance = level === 'L0' ? 11 : 8.5;
  }, [selectedEntityId, level, theme, tokens, isDark]);

  return (
    <>
      <color attach="background" args={[s.background]} />
      <fog attach="fog" args={[s.fogColor, s.fogNear, s.fogFar]} />

      {/* Procedural Studio IBL Environment — zero external HDRI downloads, activates metallic chamfer speculars */}
      <Environment key={theme} resolution={256} frames={1}>
        {/* Overhead architectural softbox for crisp bevel speculars on top faces */}
        <Lightformer
          form="rect"
          intensity={isDark ? 2.1 : 1.75}
          position={[0, 18, 2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[38, 24, 1]}
          color={isDark ? '#d8ecff' : '#ffffff'}
        />
        {/* Left cool rim strip for silhouette separation */}
        <Lightformer
          form="rect"
          intensity={isDark ? 1.55 : 0.95}
          position={[-22, 9, 12]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[16, 10, 1]}
          color={isDark ? '#7dd3fc' : '#e0f2fe'}
        />
        {/* Right-rear ring accent to catch brushed aluminum curves, silos & glass cylinders */}
        <Lightformer
          form="ring"
          intensity={isDark ? 1.35 : 0.85}
          position={[20, 11, -16]}
          rotation={[0, -Math.PI / 4, 0]}
          scale={13}
          color={isDark ? '#a5b4fc' : '#dbeafe'}
        />
        {/* Gentle front-low bounce so dark anodized front bezels retain readable chamfer crevices */}
        <Lightformer
          form="rect"
          intensity={isDark ? 1.0 : 0.55}
          position={[0, 3, 24]}
          rotation={[0, Math.PI, 0]}
          scale={[26, 8, 1]}
          color={isDark ? '#94a3b8' : '#f8fafc'}
        />
      </Environment>

      <ambientLight intensity={isDark ? 0.42 : 0.65} />
      <hemisphereLight
        args={[s.hemisphereSky, s.hemisphereGround, isDark ? 0.48 : 0.62]}
      />

      {/* Key directional light with tuned bias for chamfered & curved geometry */}
      <directionalLight
        position={[24, 34, 22]}
        intensity={isDark ? 1.35 : 1.25}
        color={s.keyLightColor}
        castShadow
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={115}
        shadow-camera-left={-32}
        shadow-camera-right={32}
        shadow-camera-top={32}
        shadow-camera-bottom={-32}
      />

      {/* Cool fill light */}
      <directionalLight
        position={[-22, 16, -18]}
        intensity={isDark ? 0.58 : 0.46}
        color={s.fillLightColor}
      />

      {/* Subtle rear rim accent */}
      <pointLight
        position={[0, 14, -18]}
        intensity={s.rimLightIntensity * 14}
        distance={58}
        color={s.rimLightColor}
      />

      {/* Persistent reusable selection accent light (intensity=0 when idle -> zero GLSL shader recompiles!) */}
      <pointLight ref={selectionLightRef} intensity={0} distance={10} decay={2} />

      {/* Precision architectural blueprint grid */}
      <Grid
        position={[
          0,
          level === 'L3' || level === 'L3-OSB'
            ? -4.55
            : level === 'L1-OSB' || level === 'L2-OSB'
              ? -1.78
              : -0.05,
          0,
        ]}
        args={[90, 90]}
        cellSize={1.5}
        cellThickness={0.55}
        cellColor={s.gridCell}
        sectionSize={7.5}
        sectionThickness={1.1}
        sectionColor={s.gridSection}
        fadeDistance={78}
        fadeStrength={1.6}
        infiniteGrid
      />
    </>
  );
};
