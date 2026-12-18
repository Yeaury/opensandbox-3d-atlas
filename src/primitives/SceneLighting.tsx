import React from 'react';
import { Grid } from '@react-three/drei';
import { THEME_TOKENS } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';

export const SceneLighting: React.FC = () => {
  const theme = useAppStore((s) => s.theme);
  const level = useAppStore((s) => s.level);
  const tokens = THEME_TOKENS[theme];
  const s = tokens.scene;

  return (
    <>
      <color attach="background" args={[s.background]} />
      <fog attach="fog" args={[s.fogColor, s.fogNear, s.fogFar]} />

      <ambientLight intensity={s.ambientIntensity} />
      <hemisphereLight args={[s.hemisphereSky, s.hemisphereGround, s.hemisphereIntensity]} />

      {/* Key directional light */}
      <directionalLight
        position={[24, 34, 22]}
        intensity={s.keyLightIntensity}
        color={s.keyLightColor}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={110}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
      />

      {/* Cool fill light */}
      <directionalLight position={[-22, 16, -18]} intensity={s.fillLightIntensity} color={s.fillLightColor} />

      {/* Subtle rim light */}
      <pointLight position={[0, 14, -18]} intensity={s.rimLightIntensity * 18} distance={55} color={s.rimLightColor} />

      {/* Precision architectural blueprint grid */}
      <Grid
        position={[0, level === 'L3' ? -4.55 : -0.05, 0]}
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
