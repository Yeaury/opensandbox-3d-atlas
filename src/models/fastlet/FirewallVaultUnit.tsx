import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps } from '../../primitives/ArchShell';
import { PadlockRelief } from '../../primitives/SvgRelief';
import { THEME_TOKENS } from '../../theme/tokens';
import { accentEmissiveProps, anodizedMetalProps } from '../../theme/materials';
import { useAppStore } from '../../store/useAppStore';

export interface FirewallVaultUnitProps extends BaseModelProps {
  egressVerdict: 'allow' | 'deny' | 'vault-inject' | 'none';
}

/** 4 staggered rows of beveled baffle bricks on the Front-Left (-X half of +Z face) */
const FRONT_FIREWALL_BRICKS: Array<{ x: number; y: number; w: number; h: number }> = [
  // Row 0 (bottom)
  { x: -0.68, y: -0.34, w: 0.38, h: 0.165 },
  { x: -0.24, y: -0.34, w: 0.38, h: 0.165 },
  // Row 1 (staggered)
  { x: -0.78, y: -0.115, w: 0.2, h: 0.165 },
  { x: -0.44, y: -0.115, w: 0.38, h: 0.165 },
  { x: -0.11, y: -0.115, w: 0.16, h: 0.165 },
  // Row 2
  { x: -0.68, y: 0.115, w: 0.38, h: 0.165 },
  { x: -0.24, y: 0.115, w: 0.38, h: 0.165 },
  // Row 3 (top, staggered)
  { x: -0.78, y: 0.34, w: 0.2, h: 0.165 },
  { x: -0.44, y: 0.34, w: 0.38, h: 0.165 },
  { x: -0.11, y: 0.34, w: 0.16, h: 0.165 },
];

/** Continuation of staggered firewall baffle plates on the Outer Left (-X) face */
const SIDE_FIREWALL_BRICKS: Array<{ z: number; y: number; d: number; h: number }> = [
  { z: 0.42, y: -0.34, d: 0.56, h: 0.165 },
  { z: -0.24, y: -0.34, d: 0.56, h: 0.165 },
  { z: 0.56, y: -0.115, d: 0.3, h: 0.165 },
  { z: 0.08, y: -0.115, d: 0.52, h: 0.165 },
  { z: -0.46, y: -0.115, d: 0.38, h: 0.165 },
  { z: 0.42, y: 0.115, d: 0.56, h: 0.165 },
  { z: -0.24, y: 0.115, d: 0.56, h: 0.165 },
  { z: 0.56, y: 0.34, d: 0.3, h: 0.165 },
  { z: 0.08, y: 0.34, d: 0.52, h: 0.165 },
  { z: -0.46, y: 0.34, d: 0.38, h: 0.165 },
];

const VAULT_BOLT_ANGLES = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);
const WHEEL_SPOKE_ANGLES = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];

export const FirewallVaultUnit: React.FC<FirewallVaultUnitProps> = ({
  egressVerdict,
  subtitle,
  badgeText,
  ...baseProps
}) => {
  const computedBadge =
    badgeText ??
    (egressVerdict === 'deny'
      ? 'DENY'
      : egressVerdict === 'vault-inject'
        ? 'VAULT TLS'
        : egressVerdict === 'allow'
          ? 'ALLOW'
          : 'Multi-Tenant');

  const computedSubtitle = subtitle ?? 'DNS · nftables · Credential Vault';

  const firewallGlowFrontRef = useRef<THREE.MeshStandardMaterial>(null);
  const firewallGlowSideRef = useRef<THREE.MeshStandardMaterial>(null);
  const frontVaultSealRef = useRef<THREE.MeshStandardMaterial>(null);
  const sideVaultSealRef = useRef<THREE.MeshStandardMaterial>(null);
  const frontWheelBossRef = useRef<THREE.MeshStandardMaterial>(null);
  const sideWheelBossRef = useRef<THREE.MeshStandardMaterial>(null);
  const frontWheelGroupRef = useRef<THREE.Group>(null);
  const sideWheelGroupRef = useRef<THREE.Group>(null);

  const animRef = useRef({
    egressVerdict,
    wheelSpeed: 0,
  });
  animRef.current.egressVerdict = egressVerdict;

  const scratch = useMemo(
    () => ({
      cFwTarget: new THREE.Color(),
      cFwCurrent: new THREE.Color(),
      cVaultTarget: new THREE.Color(),
      cVaultAux: new THREE.Color(),
      cVaultCurrent: new THREE.Color(),
      initialized: false,
    }),
    [],
  );

  const themeMode = useAppStore((s) => s.theme);
  const verdictTagColor =
    egressVerdict === 'deny'
      ? THEME_TOKENS[themeMode].status.critical
      : egressVerdict === 'vault-inject'
        ? THEME_TOKENS[themeMode].materials.goldContact
        : egressVerdict === 'allow'
          ? THEME_TOKENS[themeMode].status.healthy
          : undefined;

  return (
    <ArchShell
      {...baseProps}
      subtitle={computedSubtitle}
      badgeText={computedBadge}
      fullBox={false}
      plinthHeight={0.18}
      disableLift={false}
      tagAccentColor={baseProps.tagAccentColor ?? verdictTagColor}
    >
      {(state) => {
        const { theme, tokens, cat, isHighlighted, xrayMode, interaction } = state;
        const verdictAccent =
          egressVerdict === 'deny'
            ? tokens.status.critical
            : egressVerdict === 'vault-inject'
              ? tokens.materials.goldContact
              : egressVerdict === 'allow'
                ? tokens.status.healthy
                : cat.primary;

        return (
          <FirewallVaultInner
            theme={theme}
            tokens={tokens}
            verdictAccent={verdictAccent}
            egressVerdict={egressVerdict}
            isHighlighted={isHighlighted}
            xrayMode={xrayMode}
            dimmed={Boolean(baseProps.dimmed)}
            size={baseProps.size}
            interaction={interaction}
            firewallGlowFrontRef={firewallGlowFrontRef}
            firewallGlowSideRef={firewallGlowSideRef}
            frontVaultSealRef={frontVaultSealRef}
            sideVaultSealRef={sideVaultSealRef}
            frontWheelBossRef={frontWheelBossRef}
            sideWheelBossRef={sideWheelBossRef}
            frontWheelGroupRef={frontWheelGroupRef}
            sideWheelGroupRef={sideWheelGroupRef}
            animRef={animRef}
            scratch={scratch}
          />
        );
      }}
    </ArchShell>
  );
};

interface FirewallVaultInnerProps {
  theme: 'dark' | 'light';
  tokens: (typeof THEME_TOKENS)['dark'];
  verdictAccent: string;
  egressVerdict: 'allow' | 'deny' | 'vault-inject' | 'none';
  isHighlighted: boolean;
  xrayMode: boolean;
  dimmed: boolean;
  size: [number, number, number];
  interaction: {
    onClick: (e: { stopPropagation: () => void; delta?: number }) => void;
    onPointerOver: (e: { stopPropagation: () => void }) => void;
    onPointerOut: (e: { stopPropagation: () => void }) => void;
  };
  firewallGlowFrontRef: React.RefObject<THREE.MeshStandardMaterial | null>;
  firewallGlowSideRef: React.RefObject<THREE.MeshStandardMaterial | null>;
  frontVaultSealRef: React.RefObject<THREE.MeshStandardMaterial | null>;
  sideVaultSealRef: React.RefObject<THREE.MeshStandardMaterial | null>;
  frontWheelBossRef: React.RefObject<THREE.MeshStandardMaterial | null>;
  sideWheelBossRef: React.RefObject<THREE.MeshStandardMaterial | null>;
  frontWheelGroupRef: React.RefObject<THREE.Group | null>;
  sideWheelGroupRef: React.RefObject<THREE.Group | null>;
  animRef: React.MutableRefObject<{
    egressVerdict: 'allow' | 'deny' | 'vault-inject' | 'none';
    wheelSpeed: number;
  }>;
  scratch: {
    cFwTarget: THREE.Color;
    cFwCurrent: THREE.Color;
    cVaultTarget: THREE.Color;
    cVaultAux: THREE.Color;
    cVaultCurrent: THREE.Color;
    initialized: boolean;
  };
}

const FirewallVaultInner: React.FC<FirewallVaultInnerProps> = ({
  theme,
  tokens,
  verdictAccent,
  egressVerdict,
  isHighlighted,
  xrayMode,
  dimmed,
  size,
  interaction,
  firewallGlowFrontRef,
  firewallGlowSideRef,
  frontVaultSealRef,
  sideVaultSealRef,
  frontWheelBossRef,
  sideWheelBossRef,
  frontWheelGroupRef,
  sideWheelGroupRef,
  animRef,
  scratch,
}) => {
  const [, h] = size;
  const plinthH = 0.18;
  const bodyW = 1.84;
  const bodyH = h - plinthH - 0.21; // ~1.06
  const bodyD = 1.9;
  const bodyY = -h / 2 + plinthH + bodyH / 2;
  const bodyZ = -0.08;

  const themeRef = useRef(theme);
  themeRef.current = theme;

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const t = clock.getElapsedTime();
    const st = animRef.current;
    const tk = THEME_TOKENS[themeRef.current];
    const dark = themeRef.current === 'dark';

    let fwIntensity = dark ? 0.52 : 0.22;
    let vaultIntensity = dark ? 0.42 : 0.18;

    if (st.egressVerdict === 'deny') {
      scratch.cFwTarget.set(tk.status.critical);
      scratch.cVaultTarget.set(tk.status.critical);
      fwIntensity = (dark ? 1.95 : 0.92) + Math.sin(t * 9.0) * (dark ? 0.65 : 0.28);
      vaultIntensity = dark ? 0.72 : 0.3;
    } else if (st.egressVerdict === 'allow') {
      scratch.cFwTarget.set(tk.status.healthy);
      scratch.cVaultTarget.set(tk.status.healthy);
      fwIntensity = (dark ? 1.35 : 0.62) + Math.sin(t * 3.2) * 0.24;
      vaultIntensity = (dark ? 0.95 : 0.44) + Math.sin(t * 3.0) * 0.18;
    } else if (st.egressVerdict === 'vault-inject') {
      scratch.cFwTarget.set(tk.status.healthy);
      // Rich amber-gold vault shimmer
      const shimmer = 0.5 + 0.5 * Math.sin(t * 4.4);
      scratch.cVaultTarget.set(tk.materials.goldContact);
      scratch.cVaultAux.set(tk.categories.storage.edge);
      scratch.cVaultTarget.lerp(scratch.cVaultAux, shimmer);
      fwIntensity = (dark ? 0.85 : 0.36) + Math.sin(t * 3.2) * 0.18;
      vaultIntensity = (dark ? 1.9 : 0.85) + Math.sin(t * 5.8) * (dark ? 0.5 : 0.22);
    } else {
      scratch.cFwTarget.set(tk.categories.security.primary);
      scratch.cVaultTarget.set(tk.materials.goldContact);
    }

    if (!scratch.initialized) {
      scratch.cFwCurrent.copy(scratch.cFwTarget);
      scratch.cVaultCurrent.copy(scratch.cVaultTarget);
      scratch.initialized = true;
    } else {
      scratch.cFwCurrent.lerp(scratch.cFwTarget, Math.min(1, dt * 8));
      scratch.cVaultCurrent.lerp(scratch.cVaultTarget, Math.min(1, dt * 8));
    }

    if (firewallGlowFrontRef.current) {
      firewallGlowFrontRef.current.color.copy(scratch.cFwCurrent);
      firewallGlowFrontRef.current.emissive.copy(scratch.cFwCurrent);
      firewallGlowFrontRef.current.emissiveIntensity = dimmed ? 0.04 : fwIntensity;
    }
    if (firewallGlowSideRef.current) {
      firewallGlowSideRef.current.color.copy(scratch.cFwCurrent);
      firewallGlowSideRef.current.emissive.copy(scratch.cFwCurrent);
      firewallGlowSideRef.current.emissiveIntensity = dimmed ? 0.04 : fwIntensity * 0.85;
    }

    const vaultMats = [
      frontVaultSealRef.current,
      sideVaultSealRef.current,
      frontWheelBossRef.current,
      sideWheelBossRef.current,
    ];
    for (let i = 0; i < vaultMats.length; i++) {
      const m = vaultMats[i];
      if (!m) continue;
      m.color.copy(scratch.cVaultCurrent);
      m.emissive.copy(scratch.cVaultCurrent);
      m.emissiveIntensity = dimmed ? 0.04 : i < 2 ? vaultIntensity : vaultIntensity * 1.15;
    }

    // Smooth mechanical combination wheel rotation when vault-inject is active
    const targetSpeed = st.egressVerdict === 'vault-inject' ? 2.6 : 0;
    st.wheelSpeed += (targetSpeed - st.wheelSpeed) * Math.min(1, dt * 4.5);
    if (st.wheelSpeed > 0.002) {
      const step = dt * st.wheelSpeed;
      if (frontWheelGroupRef.current) frontWheelGroupRef.current.rotation.z -= step;
      if (sideWheelGroupRef.current) sideWheelGroupRef.current.rotation.z -= step;
    }
  });

  const baseMatProps = anodizedMetalProps(tokens, {
    variant: 'base',
    highlighted: isHighlighted,
    accentColor: verdictAccent,
    dimmed,
    xray: xrayMode,
  });

  const darkMatProps = anodizedMetalProps(tokens, {
    variant: 'dark',
    highlighted: isHighlighted,
    accentColor: verdictAccent,
    dimmed,
  });

  const brushedMatProps = anodizedMetalProps(tokens, {
    variant: 'brushed',
    highlighted: isHighlighted || egressVerdict === 'vault-inject',
    accentColor: egressVerdict === 'vault-inject' ? tokens.materials.goldContact : verdictAccent,
    dimmed,
  });

  const brickMatProps = anodizedMetalProps(tokens, {
    variant: 'base',
    highlighted: isHighlighted,
    accentColor: verdictAccent,
    dimmed,
    roughnessOffset: 0.08,
  });

  return (
    <group>
      {/* Main rear/core chamfered anodized armored chassis */}
      <RoundedBox
        args={[bodyW, bodyH, bodyD]}
        radius={0.065}
        smoothness={3}
        position={[0, bodyY, bodyZ]}
        castShadow={!dimmed}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial {...baseMatProps} />
        {isHighlighted && !dimmed && <Edges scale={1.003} threshold={22} color={verdictAccent} />}
      </RoundedBox>

      {/* Top brushed security pedestal & sculpted PadlockRelief */}
      <group position={[0, bodyY + bodyH / 2 + 0.04, -0.14]} {...interaction}>
        <RoundedBox args={[0.76, 0.08, 0.54]} radius={0.025} smoothness={2}>
          <meshPhysicalMaterial {...darkMatProps} />
        </RoundedBox>
        <PadlockRelief
          tokens={tokens}
          color={verdictAccent}
          scale={0.86}
          active={egressVerdict !== 'none' || isHighlighted}
          dimmed={dimmed}
          position={[0, 0.16, 0]}
          rotation={[0, 0.3, 0]}
        />
      </group>

      {/* ==================== METAPHOR 1: STAGGERED SLOTTED FIREWALL BARRIER WALL ==================== */}
      {/* Front-Left (-X half of +Z face) */}
      <group position={[0, bodyY, bodyZ + bodyD / 2]} {...interaction}>
        {/* Recessed luminous inspection channel backing plate */}
        <mesh position={[-0.46, 0, 0.02]} raycast={() => null}>
          <boxGeometry args={[0.88, 0.92, 0.032]} />
          <meshStandardMaterial
            ref={firewallGlowFrontRef}
            {...accentEmissiveProps(tokens, verdictAccent, { active: egressVerdict !== 'none', dimmed })}
          />
        </mesh>

        {/* Top & bottom steel bastion header/sill rails */}
        <mesh position={[-0.46, 0.475, 0.06]}>
          <boxGeometry args={[0.92, 0.055, 0.12]} />
          <meshPhysicalMaterial {...darkMatProps} />
        </mesh>
        <mesh position={[-0.46, -0.475, 0.06]}>
          <boxGeometry args={[0.92, 0.055, 0.12]} />
          <meshPhysicalMaterial {...darkMatProps} />
        </mesh>

        {/* 4 rows of staggered beveled ceramic/graphite brick baffle plates */}
        {FRONT_FIREWALL_BRICKS.map((b, idx) => (
          <RoundedBox
            key={idx}
            args={[b.w, b.h, 0.1]}
            radius={0.02}
            smoothness={2}
            position={[b.x, b.y, 0.072]}
            castShadow={!dimmed}
          >
            <meshPhysicalMaterial {...brickMatProps} />
          </RoundedBox>
        ))}
      </group>

      {/* Outer-Left (-X face) continuation of staggered firewall baffle */}
      <group position={[-bodyW / 2, bodyY, bodyZ]} {...interaction}>
        <mesh position={[-0.02, 0, 0.08]} raycast={() => null}>
          <boxGeometry args={[0.03, 0.9, 1.38]} />
          <meshStandardMaterial
            ref={firewallGlowSideRef}
            {...accentEmissiveProps(tokens, verdictAccent, { active: egressVerdict !== 'none', dimmed })}
          />
        </mesh>
        {SIDE_FIREWALL_BRICKS.map((b, idx) => (
          <RoundedBox
            key={idx}
            args={[0.085, b.h, b.d]}
            radius={0.018}
            smoothness={2}
            position={[-0.062, b.y, b.z]}
            castShadow={!dimmed}
          >
            <meshPhysicalMaterial {...brickMatProps} />
          </RoundedBox>
        ))}
      </group>

      {/* ==================== METAPHOR 2: CIRCULAR BRUSHED-STEEL BANK VAULT DOORS ==================== */}
      {/* Primary Front-Right Vault Door (+X half of +Z face, directly facing L2 camera) */}
      <VaultDoorAssembly
        position={[0.47, bodyY, bodyZ + bodyD / 2 + 0.02]}
        rotation={[0, 0, 0]}
        radius={0.42}
        brushedMatProps={brushedMatProps}
        darkMatProps={darkMatProps}
        tokens={tokens}
        sealColor={egressVerdict === 'vault-inject' ? tokens.materials.goldContact : verdictAccent}
        active={egressVerdict === 'vault-inject'}
        dimmed={dimmed}
        sealRef={frontVaultSealRef}
        bossRef={frontWheelBossRef}
        wheelRef={frontWheelGroupRef}
        interaction={interaction}
      />

      {/* Secondary Corridor-Facing Vault Bulkhead Hatch (+X face facing FCVM rack corridor) */}
      <VaultDoorAssembly
        position={[bodyW / 2 + 0.02, bodyY, bodyZ - 0.02]}
        rotation={[0, Math.PI / 2, 0]}
        radius={0.44}
        brushedMatProps={brushedMatProps}
        darkMatProps={darkMatProps}
        tokens={tokens}
        sealColor={egressVerdict === 'vault-inject' ? tokens.materials.goldContact : verdictAccent}
        active={egressVerdict === 'vault-inject'}
        dimmed={dimmed}
        sealRef={sideVaultSealRef}
        bossRef={sideWheelBossRef}
        wheelRef={sideWheelGroupRef}
        interaction={interaction}
      />
    </group>
  );
};

interface VaultDoorAssemblyProps {
  position: [number, number, number];
  rotation: [number, number, number];
  radius: number;
  brushedMatProps: ReturnType<typeof anodizedMetalProps>;
  darkMatProps: ReturnType<typeof anodizedMetalProps>;
  tokens: (typeof THEME_TOKENS)['dark'];
  sealColor: string;
  active: boolean;
  dimmed: boolean;
  sealRef: React.RefObject<THREE.MeshStandardMaterial | null>;
  bossRef: React.RefObject<THREE.MeshStandardMaterial | null>;
  wheelRef: React.RefObject<THREE.Group | null>;
  interaction: {
    onClick: (e: { stopPropagation: () => void; delta?: number }) => void;
    onPointerOver: (e: { stopPropagation: () => void }) => void;
    onPointerOut: (e: { stopPropagation: () => void }) => void;
  };
}

const VaultDoorAssembly: React.FC<VaultDoorAssemblyProps> = ({
  position,
  rotation,
  radius,
  brushedMatProps,
  darkMatProps,
  tokens,
  sealColor,
  active,
  dimmed,
  sealRef,
  bossRef,
  wheelRef,
  interaction,
}) => {
  const wheelRadius = radius * 0.52;

  return (
    <group position={position} rotation={rotation} {...interaction}>
      {/* Heavy circular flanged steel vault door frame */}
      <mesh position={[0, 0, 0.04]} rotation={[Math.PI / 2, 0, 0]} castShadow={!dimmed}>
        <cylinderGeometry args={[radius, radius * 1.04, 0.09, 32]} />
        <meshPhysicalMaterial {...brushedMatProps} />
      </mesh>

      {/* Recessed circular steel door leaf */}
      <mesh position={[0, 0, 0.068]} rotation={[Math.PI / 2, 0, 0]} castShadow={!dimmed}>
        <cylinderGeometry args={[radius * 0.82, radius * 0.84, 0.055, 28]} />
        <meshPhysicalMaterial {...darkMatProps} />
      </mesh>

      {/* Luminous circular vault locking seal ring */}
      <mesh position={[0, 0, 0.092]} raycast={() => null}>
        <torusGeometry args={[radius * 0.84, 0.017, 10, 32]} />
        <meshStandardMaterial
          ref={sealRef}
          {...accentEmissiveProps(tokens, sealColor, { active, dimmed })}
        />
      </mesh>

      {/* 8 perimeter locking bolts around the door bezel */}
      {VAULT_BOLT_ANGLES.map((ang, idx) => (
        <mesh
          key={idx}
          position={[Math.cos(ang) * radius * 0.92, Math.sin(ang) * radius * 0.92, 0.092]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.019, 0.019, 0.028, 6]} />
          <meshPhysicalMaterial {...darkMatProps} />
        </mesh>
      ))}

      {/* Twin heavy side hinge knuckles */}
      {[-radius * 0.44, radius * 0.44].map((hy, idx) => (
        <group key={idx} position={[radius * 0.98, hy, 0.055]}>
          <mesh castShadow={!dimmed}>
            <cylinderGeometry args={[0.036, 0.036, 0.13, 12]} />
            <meshPhysicalMaterial {...brushedMatProps} />
          </mesh>
          <mesh position={[-0.045, 0, 0]}>
            <boxGeometry args={[0.09, 0.065, 0.05]} />
            <meshPhysicalMaterial {...darkMatProps} />
          </mesh>
        </group>
      ))}

      {/* Protruding 3-Spoke Rotating Mechanical Combination Turn-Wheel */}
      <group ref={wheelRef} position={[0, 0, 0.145]}>
        {/* Outer brushed-steel turn rim */}
        <mesh castShadow={!dimmed}>
          <torusGeometry args={[wheelRadius, 0.026, 12, 28]} />
          <meshPhysicalMaterial {...brushedMatProps} />
        </mesh>

        {/* 3 radial cylindrical spokes + turned handle pegs */}
        {WHEEL_SPOKE_ANGLES.map((ang, idx) => {
          const spokeLen = wheelRadius * 0.92;
          const sx = Math.cos(ang) * (spokeLen * 0.5);
          const sy = Math.sin(ang) * (spokeLen * 0.5);
          const hx = Math.cos(ang) * wheelRadius;
          const hy = Math.sin(ang) * wheelRadius;
          return (
            <group key={idx}>
              <mesh position={[sx, sy, 0]} rotation={[0, 0, ang - Math.PI / 2]} castShadow={!dimmed}>
                <cylinderGeometry args={[0.02, 0.024, spokeLen, 10]} />
                <meshPhysicalMaterial {...brushedMatProps} />
              </mesh>
              {/* Protruding crank knob at rim */}
              <mesh position={[hx, hy, 0.035]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.018, 0.022, 0.055, 10]} />
                <meshPhysicalMaterial {...darkMatProps} />
              </mesh>
            </group>
          );
        })}

        {/* Central lock hub boss & luminous vault core indicator */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow={!dimmed}>
          <cylinderGeometry args={[0.068, 0.078, 0.075, 16]} />
          <meshPhysicalMaterial {...brushedMatProps} />
        </mesh>
        <mesh position={[0, 0, 0.042]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.038, 0.038, 0.016, 16]} />
          <meshStandardMaterial
            ref={bossRef}
            {...accentEmissiveProps(tokens, sealColor, { active, dimmed })}
          />
        </mesh>
      </group>
    </group>
  );
};
