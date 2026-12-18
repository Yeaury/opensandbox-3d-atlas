import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps } from '../../primitives/ArchShell';
import { THEME_TOKENS } from '../../theme/tokens';
import { accentEmissiveProps, anodizedMetalProps, getSilkscreenTexture } from '../../theme/materials';

export interface NetSlotBackplaneProps extends BaseModelProps {
  flowActive: boolean;
}

const DEFAULT_LABEL_OFFSET: [number, number, number] = [0.25, -0.05, 2.75];
const CLAMP_ZS = [-1.68, -0.56, 0.56, 1.68];

export const NetSlotBackplane: React.FC<NetSlotBackplaneProps> = ({
  flowActive,
  labelOffset,
  ...baseProps
}) => {
  const flowRef = useRef(flowActive);
  flowRef.current = flowActive;

  return (
    <ArchShell
      {...baseProps}
      labelOffset={labelOffset ?? DEFAULT_LABEL_OFFSET}
      fullBox={false}
      plinthHeight={0.12}
      disableLift
      showStatusLed={false}
    >
      {(state) => {
        const { theme, tokens, cat, isHighlighted, xrayMode, interaction } = state;
        const pcbTex = getSilkscreenTexture(theme, 'pcb-traces');

        return (
          <NetSlotBackplaneInner
            theme={theme}
            tokens={tokens}
            accentColor={cat.primary}
            flowActive={flowActive}
            isHighlighted={isHighlighted}
            xrayMode={xrayMode}
            dimmed={Boolean(baseProps.dimmed)}
            size={baseProps.size}
            pcbTex={pcbTex}
            interaction={interaction}
            flowRef={flowRef}
          />
        );
      }}
    </ArchShell>
  );
};

interface NetSlotBackplaneInnerProps {
  theme: 'dark' | 'light';
  tokens: (typeof THEME_TOKENS)['dark'];
  accentColor: string;
  flowActive: boolean;
  isHighlighted: boolean;
  xrayMode: boolean;
  dimmed: boolean;
  size: [number, number, number];
  pcbTex: THREE.CanvasTexture | null;
  interaction: {
    onClick: (e: { stopPropagation: () => void; delta?: number }) => void;
    onPointerOver: (e: { stopPropagation: () => void }) => void;
    onPointerOut: (e: { stopPropagation: () => void }) => void;
  };
  flowRef: React.MutableRefObject<boolean>;
}

const NetSlotBackplaneInner: React.FC<NetSlotBackplaneInnerProps> = ({
  theme,
  tokens,
  accentColor,
  flowActive,
  isHighlighted,
  xrayMode,
  dimmed,
  size,
  pcbTex,
  interaction,
  flowRef,
}) => {
  const [w, h, d] = size; // [3.8, 0.45, 4.8]
  const slabH = 0.22;
  const slabY = -h / 2 + 0.12 + slabH / 2;
  const slabTopY = slabY + slabH / 2;

  const pinsMeshRef = useRef<THREE.InstancedMesh>(null);
  const shroudsMeshRef = useRef<THREE.InstancedMesh>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  const { pins, topSockets } = useMemo(() => {
    const list: Array<{ pos: [number, number, number]; scale: [number, number, number]; phase: number }> = [];
    const sockets: Array<[number, number, number]> = [];

    // 8 front edge transceiver pins flush with +Z edge
    for (let i = 0; i < 8; i++) {
      const x = -1.47 + i * 0.42;
      list.push({ pos: [x, slabY + 0.01, d / 2 - 0.02], scale: [0.14, 0.11, 0.06], phase: i * 0.55 });
    }
    // 4 x 5 = 20 upward vmtap0 socket pins feeding pre-warmed links upward to FCVM rack
    for (let ix = 0; ix < 4; ix++) {
      for (let iz = 0; iz < 5; iz++) {
        const x = -1.26 + ix * 0.84;
        const z = -1.72 + iz * 0.86;
        sockets.push([x, slabTopY + 0.018, z]);
        list.push({ pos: [x, slabTopY + 0.048, z], scale: [0.11, 0.055, 0.11], phase: ix * 0.7 + iz * 0.45 });
      }
    }
    return { pins: list, topSockets: sockets };
  }, [d, slabTopY, slabY]);

  const scratch = useMemo(
    () => ({
      dummy: new THREE.Object3D(),
      cBase: new THREE.Color(),
      cBright: new THREE.Color(),
      cOut: new THREE.Color(),
    }),
    [],
  );

  useLayoutEffect(() => {
    const mesh = pinsMeshRef.current;
    if (mesh) {
      scratch.cBase.set(tokens.categories.network.primary);
      for (let i = 0; i < pins.length; i++) {
        const p = pins[i];
        scratch.dummy.position.set(p.pos[0], p.pos[1], p.pos[2]);
        scratch.dummy.scale.set(p.scale[0], p.scale[1], p.scale[2]);
        scratch.dummy.updateMatrix();
        mesh.setMatrixAt(i, scratch.dummy.matrix);
        mesh.setColorAt(i, scratch.cBase);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    const shrouds = shroudsMeshRef.current;
    if (shrouds) {
      for (let i = 0; i < topSockets.length; i++) {
        const [sx, sy, sz] = topSockets[i];
        scratch.dummy.position.set(sx, sy, sz);
        scratch.dummy.scale.set(0.18, 0.036, 0.18);
        scratch.dummy.updateMatrix();
        shrouds.setMatrixAt(i, scratch.dummy.matrix);
      }
      shrouds.instanceMatrix.needsUpdate = true;
    }
  }, [pins, topSockets, scratch, tokens.categories.network.primary]);

  useFrame(({ clock }) => {
    const mesh = pinsMeshRef.current;
    if (!mesh) return;
    const active = flowRef.current;
    const tk = THEME_TOKENS[themeRef.current];
    const t = clock.getElapsedTime();

    scratch.cBase.set(tk.categories.network.emissive);
    scratch.cBright.set(active ? tk.categories.vm.primary : tk.categories.network.edge);

    for (let i = 0; i < pins.length; i++) {
      const wave = 0.5 + 0.5 * Math.sin(t * (active ? 5.6 : 2.2) - pins[i].phase);
      scratch.cOut.copy(scratch.cBase).lerp(scratch.cBright, active ? 0.35 + wave * 0.65 : 0.22 + wave * 0.42);
      mesh.setColorAt(i, scratch.cOut);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  const pcbSlabProps = anodizedMetalProps(tokens, {
    variant: 'pcb',
    highlighted: isHighlighted,
    accentColor,
    dimmed,
    xray: xrayMode,
  });

  const darkMatProps = anodizedMetalProps(tokens, {
    variant: 'dark',
    highlighted: isHighlighted,
    accentColor,
    dimmed,
  });

  const brushedMatProps = anodizedMetalProps(tokens, {
    variant: 'brushed',
    highlighted: isHighlighted,
    accentColor,
    dimmed,
  });

  const goldBusProps = anodizedMetalProps(tokens, {
    variant: 'gold',
    highlighted: isHighlighted || flowActive,
    accentColor,
    dimmed,
  });

  return (
    <group>
      {/* Chamfered precision dark motherboard slab */}
      <RoundedBox
        args={[w - 0.08, slabH, d - 0.12]}
        radius={0.04}
        smoothness={3}
        position={[0, slabY, 0]}
        castShadow={!dimmed}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial {...pcbSlabProps} />
        {isHighlighted && !dimmed && <Edges scale={1.002} threshold={22} color={accentColor} />}
      </RoundedBox>

      {/* Top PCB circuit trace silkscreen plate (pcb-traces CanvasTexture) */}
      <mesh
        position={[0, slabTopY + 0.004, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        raycast={() => null}
      >
        <planeGeometry args={[w - 0.24, d - 0.28]} />
        <meshStandardMaterial
          map={pcbTex ?? undefined}
          color="#ffffff"
          roughness={0.44}
          metalness={theme === 'dark' ? 0.24 : 0.1}
          transparent={dimmed}
          opacity={dimmed ? 0.2 : 1}
        />
      </mesh>

      {/* ===================== TWIN LONGITUDINAL GOLD/COPPER BUSBAR RAILS ===================== */}
      {[-0.86, 0.86].map((bx, rIdx) => (
        <group key={rIdx} position={[bx, slabTopY + 0.025, 0]} raycast={() => null}>
          <mesh castShadow={!dimmed}>
            <boxGeometry args={[0.1, 0.036, d - 0.42]} />
            <meshPhysicalMaterial {...goldBusProps} />
          </mesh>
          {/* Brushed busbar hold-down clamps */}
          {CLAMP_ZS.map((cz, cIdx) => (
            <mesh key={cIdx} position={[0, 0.012, cz]}>
              <boxGeometry args={[0.16, 0.032, 0.12]} />
              <meshPhysicalMaterial {...brushedMatProps} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Instanced gold socket shrouds beneath the 20 upward vmtap0 pins */}
      <instancedMesh ref={shroudsMeshRef} args={[undefined, undefined, topSockets.length]} raycast={() => null}>
        <boxGeometry args={[1, 1, 1]} />
        <meshPhysicalMaterial {...goldBusProps} />
      </instancedMesh>

      {/* Instanced glowing transceiver & vmtap0 socket pins (8 front + 20 upward = 28) */}
      <instancedMesh ref={pinsMeshRef} args={[undefined, undefined, pins.length]} raycast={() => null}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial />
      </instancedMesh>

      {/* ===================== EXPOSED FRONT CHAMFERED NAMEPLATE LIP ===================== */}
      {/* Anchors the Pre-warmed Net Slots tag cleanly on the front apron below the FCVM rack */}
      <group position={[0.12, -h / 2 + 0.1, d / 2 + 0.1]} {...interaction}>
        <RoundedBox args={[2.35, 0.16, 0.24]} radius={0.03} smoothness={2} castShadow={!dimmed} receiveShadow>
          <meshPhysicalMaterial {...darkMatProps} />
        </RoundedBox>
        {/* Brushed aluminum bevel edge strip */}
        <mesh position={[0, 0.055, 0.105]} raycast={() => null}>
          <boxGeometry args={[2.22, 0.028, 0.032]} />
          <meshPhysicalMaterial {...brushedMatProps} />
        </mesh>
        {/* Subtle teal backplane bus-ready LED strip */}
        <mesh position={[0, 0.0, 0.122]} raycast={() => null}>
          <boxGeometry args={[1.65, 0.03, 0.02]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, accentColor, { active: flowActive || isHighlighted, dimmed })}
          />
        </mesh>
      </group>
    </group>
  );
};
