import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps } from '../../primitives/ArchShell';
import { THEME_TOKENS } from '../../theme/tokens';
import { accentEmissiveProps, anodizedMetalProps } from '../../theme/materials';
import { useAppStore } from '../../store/useAppStore';

export interface FastletCoreUnitProps extends BaseModelProps {
  reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
  flowActive: boolean;
}

/** 3x4 Atomic Admission Ledger matrix slots on top of fastlet-core ([2.0, 1.45, 2.3]) */
const CORE_LEDGER_SLOTS: Array<{ x: number; z: number; kind: 'alloc' | 'reserve' | 'gate' }> = [
  { x: -0.57, z: -0.54, kind: 'alloc' },
  { x: -0.19, z: -0.54, kind: 'alloc' },
  { x: 0.19, z: -0.54, kind: 'alloc' },
  { x: 0.57, z: -0.54, kind: 'alloc' },
  { x: -0.57, z: 0.0, kind: 'alloc' },
  { x: -0.19, z: 0.0, kind: 'alloc' },
  { x: 0.19, z: 0.0, kind: 'reserve' },
  { x: 0.57, z: 0.0, kind: 'reserve' },
  { x: -0.57, z: 0.54, kind: 'reserve' },
  { x: -0.19, z: 0.54, kind: 'gate' },
  { x: 0.19, z: 0.54, kind: 'gate' },
  { x: 0.57, z: 0.54, kind: 'gate' },
];

const FENCE_POST_ZS = [-0.72, 0, 0.72];
const ACTION_SEG_XS = [-0.465, -0.155, 0.155, 0.465];

export const FastletCoreUnit: React.FC<FastletCoreUnitProps> = ({
  reclaimState,
  flowActive,
  ...baseProps
}) => {
  const themeMode = useAppStore((s) => s.theme);
  const gateAccent =
    reclaimState === 'pressure-gate' ? THEME_TOKENS[themeMode].status.critical : undefined;

  const gateMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const actionMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const fenceLockLedRef = useRef<THREE.MeshStandardMaterial>(null);

  const stateRef = useRef({ reclaimState, flowActive });
  stateRef.current = { reclaimState, flowActive };

  const scratch = useMemo(
    () => ({
      cTarget: new THREE.Color(),
      cFenceTarget: new THREE.Color(),
    }),
    [],
  );

  return (
    <ArchShell
      {...baseProps}
      fullBox={false}
      plinthHeight={0.18}
      tagAccentColor={gateAccent}
    >
      {(state) => {
        const { theme, tokens, cat, isHighlighted, xrayMode, interaction } = state;
        const accentCol = reclaimState === 'pressure-gate' ? tokens.status.critical : cat.primary;

        return (
          <FastletCoreInner
            theme={theme}
            tokens={tokens}
            accentCol={accentCol}
            reclaimState={reclaimState}
            flowActive={flowActive}
            isHighlighted={isHighlighted}
            xrayMode={xrayMode}
            dimmed={Boolean(baseProps.dimmed)}
            size={baseProps.size}
            interaction={interaction}
            gateMatsRef={gateMatsRef}
            actionMatsRef={actionMatsRef}
            fenceLockLedRef={fenceLockLedRef}
            stateRef={stateRef}
            scratch={scratch}
          />
        );
      }}
    </ArchShell>
  );
};

interface FastletCoreInnerProps {
  theme: 'dark' | 'light';
  tokens: (typeof THEME_TOKENS)['dark'];
  accentCol: string;
  reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
  flowActive: boolean;
  isHighlighted: boolean;
  xrayMode: boolean;
  dimmed: boolean;
  size: [number, number, number];
  interaction: {
    onClick: (e: { stopPropagation: () => void; delta?: number }) => void;
    onPointerOver: (e: { stopPropagation: () => void }) => void;
    onPointerOut: (e: { stopPropagation: () => void }) => void;
  };
  gateMatsRef: React.MutableRefObject<Array<THREE.MeshStandardMaterial | null>>;
  actionMatsRef: React.MutableRefObject<Array<THREE.MeshStandardMaterial | null>>;
  fenceLockLedRef: React.RefObject<THREE.MeshStandardMaterial | null>;
  stateRef: React.MutableRefObject<{
    reclaimState: 'idle' | 'reclaiming' | 'pressure-gate';
    flowActive: boolean;
  }>;
  scratch: {
    cTarget: THREE.Color;
    cFenceTarget: THREE.Color;
  };
}

const FastletCoreInner: React.FC<FastletCoreInnerProps> = ({
  theme,
  tokens,
  accentCol,
  reclaimState,
  flowActive,
  isHighlighted,
  xrayMode,
  dimmed,
  size,
  interaction,
  gateMatsRef,
  actionMatsRef,
  fenceLockLedRef,
  stateRef,
  scratch,
}) => {
  const [w, h, d] = size;
  const plinthH = 0.18;
  const bodyW = w - 0.18; // 1.82
  const bodyH = h - plinthH - 0.24; // ~1.03
  const bodyD = d - 0.22; // 2.08
  const bodyY = -h / 2 + plinthH + bodyH / 2;
  const topY = bodyY + bodyH / 2;

  const themeRef = useRef(theme);
  themeRef.current = theme;

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const t = clock.getElapsedTime();
    const { reclaimState: rs, flowActive: active } = stateRef.current;
    const tk = THEME_TOKENS[themeRef.current];
    const dark = themeRef.current === 'dark';

    const isGate = rs === 'pressure-gate';
    scratch.cTarget.set(isGate ? tk.status.critical : tk.categories.fastlet.primary);

    for (let i = 0; i < gateMatsRef.current.length; i++) {
      const mat = gateMatsRef.current[i];
      if (!mat) continue;
      mat.color.lerp(scratch.cTarget, Math.min(1, dt * 7));
      mat.emissive.lerp(scratch.cTarget, Math.min(1, dt * 7));
      if (dimmed) {
        mat.emissiveIntensity = 0.04;
      } else if (isGate) {
        mat.emissiveIntensity = (dark ? 1.55 : 0.72) + Math.sin(t * 7.2 + i * 1.1) * (dark ? 0.75 : 0.3);
      } else if (active) {
        mat.emissiveIntensity = (dark ? 0.95 : 0.42) + Math.sin(t * 4.2 + i) * 0.35;
      } else {
        mat.emissiveIntensity = dark ? 0.42 : 0.18;
      }
    }

    // OSEP-0035 Sandbox Actions command bar sweep
    for (let i = 0; i < ACTION_SEG_XS.length; i++) {
      const mat = actionMatsRef.current[i];
      if (!mat) continue;
      if (dimmed) {
        mat.emissiveIntensity = 0.04;
      } else if (active) {
        const sweep = 0.5 + 0.5 * Math.sin(t * 6.5 - i * 0.95);
        mat.emissiveIntensity = (dark ? 1.05 : 0.46) + sweep * (dark ? 1.15 : 0.46);
      } else {
        const idleBeat = 0.5 + 0.5 * Math.sin(t * 2.1 - i * 0.55);
        mat.emissiveIntensity = (dark ? 0.5 : 0.2) + idleBeat * (dark ? 0.24 : 0.1);
      }
    }

    if (fenceLockLedRef.current) {
      scratch.cFenceTarget.set(isGate ? tk.status.critical : tk.status.healthy);
      fenceLockLedRef.current.color.lerp(scratch.cFenceTarget, Math.min(1, dt * 7));
      fenceLockLedRef.current.emissive.lerp(scratch.cFenceTarget, Math.min(1, dt * 7));
      fenceLockLedRef.current.emissiveIntensity = dimmed
        ? 0.04
        : isGate
          ? (dark ? 1.9 : 0.8) + Math.sin(t * 8.0) * 0.6
          : dark
            ? 1.05
            : 0.45;
    }
  });

  const baseMatProps = anodizedMetalProps(tokens, {
    variant: 'base',
    highlighted: isHighlighted,
    accentColor: accentCol,
    dimmed,
    xray: xrayMode,
  });

  const darkMatProps = anodizedMetalProps(tokens, {
    variant: 'dark',
    highlighted: isHighlighted,
    accentColor: accentCol,
    dimmed,
  });

  const brushedMatProps = anodizedMetalProps(tokens, {
    variant: 'brushed',
    highlighted: isHighlighted,
    accentColor: accentCol,
    dimmed,
  });

  const isGate = reclaimState === 'pressure-gate';
  let gateIdx = 0;

  return (
    <group>
      {/* Main chamfered anodized controller chassis */}
      <RoundedBox
        args={[bodyW, bodyH, bodyD]}
        radius={0.065}
        smoothness={3}
        position={[0, bodyY, 0]}
        castShadow={!dimmed}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial {...baseMatProps} />
        {isHighlighted && !dimmed && <Edges scale={1.003} threshold={22} color={accentCol} />}
      </RoundedBox>

      {/* ===================== TOP RECESSED 3x4 ATOMIC ADMISSION LEDGER MATRIX ===================== */}
      <group position={[0, topY + 0.045, -0.02]}>
        {/* Dark machined matrix housing bezel */}
        <RoundedBox args={[1.64, 0.09, 1.72]} radius={0.03} smoothness={2} {...interaction}>
          <meshPhysicalMaterial {...darkMatProps} />
        </RoundedBox>
        {/* Brushed perimeter trim frame */}
        <mesh position={[0, 0.046, -0.82]} raycast={() => null}>
          <boxGeometry args={[1.6, 0.02, 0.045]} />
          <meshPhysicalMaterial {...brushedMatProps} />
        </mesh>
        <mesh position={[0, 0.046, 0.82]} raycast={() => null}>
          <boxGeometry args={[1.6, 0.02, 0.045]} />
          <meshPhysicalMaterial {...brushedMatProps} />
        </mesh>

        {/* 12 luminous ledger slots: 6 alloc (emerald), 3 reserve (indigo), 3 gate (429 red on pressure-gate) */}
        {CORE_LEDGER_SLOTS.map((slot, idx) => {
          const isGateSlot = slot.kind === 'gate';
          const gIdx = isGateSlot ? gateIdx++ : -1;
          const slotCol =
            slot.kind === 'alloc'
              ? tokens.categories.vm.primary
              : slot.kind === 'reserve'
                ? tokens.categories.fastlet.primary
                : isGate
                  ? tokens.status.critical
                  : tokens.categories.fastlet.edge;

          return (
            <group key={idx} position={[slot.x, 0.052, slot.z]}>
              {/* Recessed metallic socket frame */}
              <mesh position={[0, -0.008, 0]}>
                <boxGeometry args={[0.32, 0.025, 0.45]} />
                <meshPhysicalMaterial {...brushedMatProps} />
              </mesh>
              {/* Luminous ledger status cell */}
              <mesh position={[0, 0.012, 0]} raycast={() => null}>
                <boxGeometry args={[0.26, 0.032, 0.39]} />
                <meshStandardMaterial
                  ref={
                    isGateSlot
                      ? (el) => {
                          gateMatsRef.current[gIdx] = el;
                        }
                      : undefined
                  }
                  {...accentEmissiveProps(tokens, slotCol, {
                    active: slot.kind === 'alloc' || (isGateSlot && isGate) || flowActive,
                    dimmed,
                  })}
                />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* ===================== CORRIDOR (+X) POD UID PHYSICAL FENCE LOCK RAIL ===================== */}
      <group position={[bodyW / 2 + 0.055, bodyY, 0]} {...interaction}>
        {/* Twin horizontal brushed-steel physical fence bars */}
        <mesh position={[0.04, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow={!dimmed}>
          <cylinderGeometry args={[0.026, 0.026, 1.72, 12]} />
          <meshPhysicalMaterial {...brushedMatProps} />
        </mesh>
        <mesh position={[0.04, -0.16, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow={!dimmed}>
          <cylinderGeometry args={[0.026, 0.026, 1.72, 12]} />
          <meshPhysicalMaterial {...brushedMatProps} />
        </mesh>

        {/* 3 machined stanchion clamp brackets bolting the Pod UID fence rail */}
        {FENCE_POST_ZS.map((pz, idx) => (
          <group key={idx} position={[0, 0, pz]}>
            <mesh castShadow={!dimmed}>
              <boxGeometry args={[0.095, 0.48, 0.11]} />
              <meshPhysicalMaterial {...darkMatProps} />
            </mesh>
            <mesh position={[0.042, 0, 0]}>
              <boxGeometry args={[0.036, 0.36, 0.075]} />
              <meshPhysicalMaterial {...brushedMatProps} />
            </mesh>
          </group>
        ))}

        {/* Center Pod UID Fence Lock Status Jewel */}
        <mesh position={[0.068, 0, 0]} raycast={() => null}>
          <boxGeometry args={[0.025, 0.14, 0.16]} />
          <meshStandardMaterial
            ref={fenceLockLedRef}
            {...accentEmissiveProps(tokens, isGate ? tokens.status.critical : tokens.status.healthy, {
              active: true,
              dimmed,
            })}
          />
        </mesh>
      </group>

      {/* ===================== FRONT OSEP-0035 SANDBOX ACTIONS COMMAND BAR ===================== */}
      <group position={[0, bodyY + 0.04, bodyD / 2 + 0.022]} {...interaction}>
        {/* Recessed command channel bay */}
        <mesh>
          <boxGeometry args={[1.54, 0.42, 0.04]} />
          <meshPhysicalMaterial {...darkMatProps} />
        </mesh>
        {/* Brushed header & footer trim bars */}
        <mesh position={[0, 0.18, 0.025]}>
          <boxGeometry args={[1.48, 0.042, 0.028]} />
          <meshPhysicalMaterial {...brushedMatProps} />
        </mesh>
        <mesh position={[0, -0.18, 0.025]}>
          <boxGeometry args={[1.48, 0.042, 0.028]} />
          <meshPhysicalMaterial {...brushedMatProps} />
        </mesh>

        {/* 4 glowing OSEP-0035 Sandbox Actions command indicator segments */}
        {ACTION_SEG_XS.map((ax, idx) => (
          <mesh key={idx} position={[ax, 0, 0.032]} raycast={() => null}>
            <boxGeometry args={[0.255, 0.16, 0.03]} />
            <meshStandardMaterial
              ref={(el) => {
                actionMatsRef.current[idx] = el;
              }}
              {...accentEmissiveProps(
                tokens,
                idx % 2 === 0 ? tokens.categories.control.primary : tokens.categories.fastlet.primary,
                { active: flowActive, dimmed },
              )}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
};
