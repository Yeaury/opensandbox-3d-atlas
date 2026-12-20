import React, { useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { CAMERA_PRESETS, getEntityFocusCamera } from './schema/spatial';
import { applyThemeCssVars } from './theme/tokens';
import { useAppStore } from './store/useAppStore';
import { SceneLighting } from './primitives/SceneLighting';
import { CameraRig } from './primitives/CameraRig';
import { SpatialTagLayer, SpatialTagProjector } from './primitives/SpatialTag';
import { L0ClusterScene } from './scenes/L0ClusterScene';
import { L1NodeScene } from './scenes/L1NodeScene';
import { L2FastletScene } from './scenes/L2FastletScene';
import { L3MicroVMScene } from './scenes/L3MicroVMScene';
import { TopBar, ViewportControls } from './ui/TopBar';
import { LeftDock } from './ui/LeftDock';
import { MemoryLabBar } from './ui/MemoryLabBar';
import { ScenarioBar } from './ui/ScenarioBar';
import { InspectorDrawer } from './ui/InspectorDrawer';

const WorldStage: React.FC = () => {
  const level = useAppStore((s) => s.level);
  const isL3 = level === 'L3';

  return (
    <>
      <SceneLighting />
      <CameraRig />
      <SpatialTagProjector />
      {/* Keep both stages mounted in GPU memory; toggle visible & park hidden stage far off-axis for zero ghost raycasts & <16ms instant switching */}
      <group visible={!isL3} position={[0, isL3 ? -5000 : 0, 0]}>
        <L0ClusterScene>
          <L1NodeScene>
            <L2FastletScene />
          </L1NodeScene>
        </L0ClusterScene>
      </group>
      <group visible={isL3} position={[0, isL3 ? 0 : -5000, 0]}>
        <L3MicroVMScene />
      </group>
    </>
  );
};

export const App: React.FC = () => {
  const theme = useAppStore((s) => s.theme);

  // Keep 2D HUD CSS variables strictly synchronized with 3D theme tokens
  useEffect(() => {
    applyThemeCssVars(theme);
  }, [theme]);

  // Ergonomic keyboard shortcuts:
  // 1-4: L0-L3 manual level switch | F: focus pivot on selected entity | H: Zen mode
  // T: toggle Dark/Light theme | R: reset camera | Esc: close panels or exit Zen mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const store = useAppStore.getState();
      if (e.key === '1') store.setLevel('L0');
      else if (e.key === '2') store.setLevel('L1');
      else if (e.key === '3') store.setLevel('L2');
      else if (e.key === '4') store.setLevel('L3');
      else if (e.key === 't' || e.key === 'T') store.toggleTheme();
      else if (e.key === 'l' || e.key === 'L') store.cycleLabelMode();
      else if (e.key === 'r' || e.key === 'R') store.resetCamera();
      else if (e.key === 'h' || e.key === 'H') store.toggleZenMode();
      else if (e.key === 'f' || e.key === 'F') {
        if (store.selectedEntityId) {
          const activeZone = store.level === 'L3' ? 'L3' : store.cameraLodZone;
          const cam = getEntityFocusCamera(store.selectedEntityId, activeZone);
          store.flyTo(cam.position, cam.target);
        } else {
          store.resetCamera();
        }
      } else if (e.key === 'Escape') {
        if (store.zenMode) {
          store.toggleZenMode();
        } else {
          store.selectEntity(null);
          store.setLeftPanel('none');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative', overflow: 'hidden' }}>
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{
          position: CAMERA_PRESETS.L0.position,
          fov: 28,
          near: 0.1,
          far: 420,
        }}
        onPointerMissed={() => {
          const store = useAppStore.getState();
          store.selectEntity(null);
        }}
      >
        <WorldStage />
      </Canvas>

      {/* Spatial 3D Floating Label Layer (pure react-dom outside Canvas) */}
      <SpatialTagLayer />

      {/* Full-bleed On-Demand Dual-Theme 2D HUD */}
      <TopBar />
      <LeftDock />
      <InspectorDrawer />
      <MemoryLabBar />
      <ScenarioBar />
      <ViewportControls />
    </div>
  );
};

export default App;
