import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps } from '../../primitives/ArchShell';
import { ShieldRelief } from '../../primitives/SvgRelief';
import { THEME_TOKENS } from '../../theme/tokens';
import { accentEmissiveProps, anodizedMetalProps, getSilkscreenTexture } from '../../theme/materials';

export interface FastletProxySwitchProps extends BaseModelProps {
  flowActive: boolean;
}

const SFP_PORT_XS = [-0.575, -0.345, -0.115, 0.115, 0.345, 0.575];
const CORRIDOR_PORT_ZS = [-0.48, -0.16, 0.16, 0.48];

export const FastletProxySwitch: React.FC<FastletProxySwitchProps> = ({ flowActive, ...baseProps }) => {
  const sfpLedRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const sideLedRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const flowRef = useRef(flowActive);
  flowRef.current = flowActive;

  return (
    <ArchShell {...baseProps} fullBox={false} plinthHeight={0.18}>
      {(state) => {
        const { theme, tokens, cat, isHighlighted, xrayMode, interaction } = state;
        const ventTex = getSilkscreenTexture(theme, 'vent-grille');

        return (
          <ProxySwitchInner
            theme={theme}
            tokens={tokens}
            accentColor={cat.primary}
            flowActive={flowActive}
            isHighlighted={isHighlighted}
            xrayMode={xrayMode}
            dimmed={Boolean(baseProps.dimmed)}
            size={baseProps.size}
            ventTex={ventTex}
            interaction={interaction}
            sfpLedRefs={sfpLedRefs}
            sideLedRefs={sideLedRefs}
            flowRef={flowRef}
          />
        );
      }}
    </ArchShell>
  );
};

interface ProxySwitchInnerProps {
  theme: 'dark' | 'light';
  tokens: (typeof THEME_TOKENS)['dark'];
  accentColor: string;
  flowActive: boolean;
  isHighlighted: boolean;
  xrayMode: boolean;
  dimmed: boolean;
  size: [number, number, number];
  ventTex: THREE.CanvasTexture | null;
  interaction: {
    onClick: (e: { stopPropagation: () => void; delta?: number }) => void;
    onPointerOver: (e: { stopPropagation: () => void }) => void;
    onPointerOut: (e: { stopPropagation: () => void }) => void;
  };
  sfpLedRefs: React.MutableRefObject<Array<THREE.MeshStandardMaterial | null>>;
  sideLedRefs: React.MutableRefObject<Array<THREE.MeshStandardMaterial | null>>;
  flowRef: React.MutableRefObject<boolean>;
}

const ProxySwitchInner: React.FC<ProxySwitchInnerProps> = ({
  theme,
  tokens,
  accentColor,
  flowActive,
  isHighlighted,
  xrayMode,
  dimmed,
  size,
  ventTex,
  interaction,
  sfpLedRefs,
  sideLedRefs,
  flowRef,
}) => {
  const [w, h, d] = size;
  const plinthH = 0.16;
  const bodyW = w - 0.16;
  const bodyH = Math.min(0.84, h - plinthH - 0.16);
  const bodyD = d - 0.22;
  const bodyY = -h / 2 + plinthH + bodyH / 2;
  const faceScale = Math.min(1, (bodyW - 0.1) / 1.6);

  const themeRef = useRef(theme);
  themeRef.current = theme;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const active = flowRef.current;
    const dark = themeRef.current === 'dark';

    for (let i = 0; i < SFP_PORT_XS.length; i++) {
      const mat = sfpLedRefs.current[i];
      if (!mat) continue;
      if (dimmed) {
        mat.emissiveIntensity = 0.04;
      } else if (active) {
        const wave = 0.5 + 0.5 * Math.sin(t * 7.2 - i * 0.85);
        mat.emissiveIntensity = (dark ? 1.1 : 0.45) + wave * (dark ? 1.3 : 0.55);
      } else {
        const idle = 0.5 + 0.5 * Math.sin(t * 1.8 + i * 0.9);
        mat.emissiveIntensity = (dark ? 0.55 : 0.22) + idle * (dark ? 0.22 : 0.1);
      }
    }

    for (let i = 0; i < CORRIDOR_PORT_ZS.length; i++) {
      const mat = sideLedRefs.current[i];
      if (!mat) continue;
      if (dimmed) {
        mat.emissiveIntensity = 0.04;
      } else if (active) {
        const wave = 0.5 + 0.5 * Math.sin(t * 6.8 + i * 0.95);
        mat.emissiveIntensity = (dark ? 1.0 : 0.42) + wave * (dark ? 1.2 : 0.5);
      } else {
        mat.emissiveIntensity = dark ? 0.48 : 0.2;
      }
    }
  });

  const baseMatProps = anodizedMetalProps(tokens, {
    variant: 'base',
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

  const ventMatProps = anodizedMetalProps(tokens, {
    variant: 'base',
    map: ventTex,
    dimmed,
    roughnessOffset: 0.12,
  });

  const ledCyan = tokens.categories.control.primary;

  return (
    <group>
      {/* Chamfered 2U anodized switch chassis */}
      <RoundedBox
        args={[bodyW, bodyH, bodyD]}
        radius={0.055}
        smoothness={3}
        position={[0, bodyY, 0]}
        castShadow={!dimmed}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial {...baseMatProps} />
        {isHighlighted && !dimmed && <Edges scale={1.003} threshold={22} color={accentColor} />}
      </RoundedBox>

      {/* Outer-left thermal exhaust louvers */}
      <mesh position={[-bodyW / 2 - 0.008, bodyY, 0]} rotation={[0, -Math.PI / 2, 0]} raycast={() => null}>
        <planeGeometry args={[bodyD * 0.72, bodyH * 0.62]} />
        <meshPhysicalMaterial {...ventMatProps} />
      </mesh>

      {/* ===================== LEFT & RIGHT BRUSHED RACK-MOUNT PULL HANDLES ===================== */}
      {[-1, 1].map((side) => {
        const xEar = side * (bodyW / 2 + 0.042);
        return (
          <group key={side} position={[xEar, bodyY, bodyD / 2 - 0.04]} {...interaction}>
            {/* Mounting flange ear */}
            <mesh castShadow={!dimmed}>
              <boxGeometry args={[0.085, bodyH * 0.86, 0.045]} />
              <meshPhysicalMaterial {...brushedMatProps} />
            </mesh>
            {/* Top & bottom handle standoffs */}
            <mesh position={[side * 0.01, bodyH * 0.28, 0.07]}>
              <boxGeometry args={[0.032, 0.04, 0.11]} />
              <meshPhysicalMaterial {...brushedMatProps} />
            </mesh>
            <mesh position={[side * 0.01, -bodyH * 0.28, 0.07]}>
              <boxGeometry args={[0.032, 0.04, 0.11]} />
              <meshPhysicalMaterial {...brushedMatProps} />
            </mesh>
            {/* Vertical brushed cylinder pull bar */}
            <mesh position={[side * 0.01, 0, 0.12]} castShadow={!dimmed}>
              <cylinderGeometry args={[0.02, 0.02, bodyH * 0.6, 10]} />
              <meshPhysicalMaterial {...brushedMatProps} />
            </mesh>
          </group>
        );
      })}

      {/* ===================== FRONT RECESSED FACEPLATE + 6 SFP FIBER CAGES ===================== */}
      <group position={[0, bodyY - 0.02, bodyD / 2 + 0.012]} scale={[faceScale, 1, 1]} {...interaction}>
        {/* Dark anodized recessed faceplate tray */}
        <mesh>
          <boxGeometry args={[1.6, 0.56, 0.035]} />
          <meshPhysicalMaterial {...darkMatProps} />
        </mesh>

        {/* Top optical bus nameplate rail */}
        <mesh position={[0, 0.22, 0.022]}>
          <boxGeometry args={[1.52, 0.042, 0.02]} />
          <meshPhysicalMaterial {...brushedMatProps} />
        </mesh>

        {/* 6 metallic SFP fiber transceiver cages with cyan/blue link LEDs */}
        {SFP_PORT_XS.map((px, idx) => (
          <group key={idx} position={[px, -0.02, 0.034]}>
            {/* Brushed SFP cage housing */}
            <mesh castShadow={!dimmed}>
              <boxGeometry args={[0.175, 0.21, 0.055]} />
              <meshPhysicalMaterial {...brushedMatProps} />
            </mesh>
            {/* Dark twin LC fiber aperture bore */}
            <mesh position={[-0.036, -0.015, 0.028]}>
              <boxGeometry args={[0.052, 0.09, 0.014]} />
              <meshPhysicalMaterial {...darkMatProps} />
            </mesh>
            <mesh position={[0.036, -0.015, 0.028]}>
              <boxGeometry args={[0.052, 0.09, 0.014]} />
              <meshPhysicalMaterial {...darkMatProps} />
            </mesh>
            {/* Small metallic bail latch below port */}
            <mesh position={[0, -0.095, 0.035]}>
              <boxGeometry args={[0.11, 0.02, 0.022]} />
              <meshPhysicalMaterial {...brushedMatProps} />
            </mesh>
            {/* Animated cyan/blue optical link LED */}
            <mesh position={[0, 0.145, 0.012]} raycast={() => null}>
              <boxGeometry args={[0.115, 0.036, 0.025]} />
              <meshStandardMaterial
                ref={(el) => {
                  sfpLedRefs.current[idx] = el;
                }}
                {...accentEmissiveProps(tokens, idx % 2 === 0 ? ledCyan : accentColor, {
                  active: flowActive,
                  dimmed,
                })}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* ===================== CORRIDOR (+X) PRIVATE FORWARDING PORT BANK ===================== */}
      <group position={[bodyW / 2 + 0.015, bodyY, 0]} {...interaction}>
        <mesh>
          <boxGeometry args={[0.03, 0.44, 1.38]} />
          <meshPhysicalMaterial {...darkMatProps} />
        </mesh>
        {CORRIDOR_PORT_ZS.map((pz, idx) => (
          <group key={idx} position={[0.028, -0.02, pz]}>
            <mesh>
              <boxGeometry args={[0.045, 0.17, 0.22]} />
              <meshPhysicalMaterial {...brushedMatProps} />
            </mesh>
            <mesh position={[0.024, 0, 0]}>
              <boxGeometry args={[0.01, 0.1, 0.14]} />
              <meshPhysicalMaterial {...darkMatProps} />
            </mesh>
            <mesh position={[0.014, 0.125, 0]} raycast={() => null}>
              <boxGeometry args={[0.024, 0.032, 0.14]} />
              <meshStandardMaterial
                ref={(el) => {
                  sideLedRefs.current[idx] = el;
                }}
                {...accentEmissiveProps(tokens, accentColor, { active: flowActive, dimmed })}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* ===================== TOP-FRONT ED25519 VERIFICATION SHIELD RELIEF ===================== */}
      <group position={[0.04, bodyY + bodyH / 2 + 0.04, 0.36]} {...interaction}>
        {/* Chamfered verification signature module base */}
        <RoundedBox args={[0.96, 0.085, 0.72]} radius={0.028} smoothness={2}>
          <meshPhysicalMaterial {...darkMatProps} />
        </RoundedBox>
        {/* Subtle glowing f1. token verification accent rim */}
        <mesh position={[0, 0.048, 0.29]} raycast={() => null}>
          <boxGeometry args={[0.78, 0.024, 0.045]} />
          <meshStandardMaterial
            {...accentEmissiveProps(tokens, ledCyan, { active: flowActive || isHighlighted, dimmed })}
          />
        </mesh>
        {/* Sculpted Ed25519 ShieldRelief angled cleanly toward the L2 camera */}
        <ShieldRelief
          tokens={tokens}
          color={flowActive ? ledCyan : accentColor}
          scale={0.68}
          active={flowActive || isHighlighted}
          dimmed={dimmed}
          position={[0, 0.28, -0.04]}
          rotation={[0, 0.32, 0]}
        />
      </group>
    </group>
  );
};
