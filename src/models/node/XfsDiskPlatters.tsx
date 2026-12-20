import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps, type EntityModelState } from '../../primitives/ArchShell';
import { SelectionBeacon } from '../../primitives/SelectionBeacon';
import {
  accentEmissiveProps,
  anodizedMetalProps,
  getSilkscreenTexture,
} from '../../theme/materials';

export interface XfsDiskPlattersProps extends BaseModelProps {
  /** Slide out a half-exposed front 3-platter chrome drive sled in L1 X-Ray view (P2-01) */
  exposedSled?: boolean;
}

interface XfsDiskPlattersBodyProps {
  size: [number, number, number];
  dimmed: boolean;
  scenarioActive: boolean;
  exposedSled: boolean;
  state: EntityModelState;
}

const PLATTER_YS = [-0.07, 0.075, 0.22];
const SPINDLE_BOLT_ANGLES = [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * Math.PI * 2);

const XfsDiskPlattersBody: React.FC<XfsDiskPlattersBodyProps> = ({
  size,
  dimmed,
  scenarioActive,
  exposedSled,
  state,
}) => {
  const { tokens, cat, isHighlighted, interaction, xrayMode } = state;
  const [w, h, d] = size;

  const spindleSpinRef = useRef<THREE.Group>(null);
  const sledSpindleRef = useRef<THREE.Group>(null);
  const actuatorPivotRef = useRef<THREE.Group>(null);
  const sledArmRef = useRef<THREE.Group>(null);
  const headTipMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const brushedTex = useMemo(() => getSilkscreenTexture(tokens.mode, 'brushed-metal'), [tokens.mode]);

  const animRef = useRef({ dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' });
  animRef.current = { dimmed, isHighlighted, scenarioActive, isDark: tokens.mode === 'dark' };

  useFrame(({ clock }, delta) => {
    const { dimmed: dm, isHighlighted: hi, scenarioActive: act, isDark } = animRef.current;
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const speed = act ? 2.6 : hi ? 1.4 : 0.45;
    if (spindleSpinRef.current && !dm) {
      spindleSpinRef.current.rotation.y += dt * speed;
    }
    if (sledSpindleRef.current && !dm) {
      sledSpindleRef.current.rotation.y += dt * speed;
    }
    const seekAmp = act ? 0.26 : hi ? 0.14 : 0.05;
    const seekFreq = act ? 4.4 : 1.5;
    if (actuatorPivotRef.current && !dm) {
      actuatorPivotRef.current.rotation.y = -2.35 + Math.sin(t * seekFreq) * seekAmp;
    }
    if (sledArmRef.current && !dm) {
      sledArmRef.current.rotation.y = -2.25 + Math.sin(t * seekFreq) * seekAmp;
    }
    if (headTipMatRef.current) {
      const base = isDark ? 1.05 : 0.42;
      headTipMatRef.current.emissiveIntensity = dm
        ? 0.05
        : act
          ? base * 1.9 + Math.sin(t * 7.5) * 0.55
          : hi
            ? base * 1.45
            : base;
    }
  });

  const baseY = -h / 2 + 0.11;
  const platterCx = -0.28;
  const platterCz = -0.14;

  return (
    <group>
      {/* Chamfered Dark Anodized Enterprise Drive Bay Base */}
      <RoundedBox
        args={[w, 0.22, d]}
        radius={0.05}
        smoothness={3}
        position={[0, baseY, 0]}
        castShadow={!dimmed}
        receiveShadow
        {...interaction}
      >
        <meshPhysicalMaterial
          {...anodizedMetalProps(tokens, {
            variant: 'dark',
            highlighted: isHighlighted,
            accentColor: cat.primary,
            dimmed,
            xray: xrayMode,
          })}
        />
        {isHighlighted && !dimmed && <Edges scale={1.004} threshold={20} color={cat.primary} />}
      </RoundedBox>

      {/* Machined side structural cast-aluminum bumper rails */}
      {[-w / 2 + 0.16, w / 2 - 0.16].map((rx, i) => (
        <RoundedBox
          key={i}
          args={[0.24, 0.14, d - 0.36]}
          radius={0.03}
          smoothness={2}
          position={[rx, baseY + 0.14, 0]}
          raycast={() => null}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'base', dimmed })} />
        </RoundedBox>
      ))}

      {/* Recessed circular platter shroud collar */}
      <mesh position={[platterCx, -0.15, platterCz]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[1.47, 0.08, 12, 42]} />
        <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'base', dimmed })} />
      </mesh>

      {/* 3 Coaxial Gleaming Brushed-Metal Disk Platters + Rotating Machined Spindle Hub */}
      <group position={[platterCx, 0, platterCz]}>
        {PLATTER_YS.map((py, idx) => (
          <group key={idx} position={[0, py, 0]}>
            <mesh castShadow={!dimmed} receiveShadow {...interaction}>
              <cylinderGeometry args={[1.36, 1.36, 0.062, 44]} />
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'brushed',
                  map: brushedTex,
                  highlighted: isHighlighted,
                  accentColor: cat.primary,
                  dimmed,
                  roughnessOffset: -0.12,
                })}
              />
            </mesh>
            {/* Subtle chamfered outer rim edge ring on each platter */}
            <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
              <torusGeometry args={[1.36, 0.016, 8, 44]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
            </mesh>
          </group>
        ))}

        {/* Rotating Spindle Hub & Specular Track Ring */}
        <group ref={spindleSpinRef}>
          <mesh position={[0, 0.08, 0]} castShadow={!dimmed} {...interaction}>
            <cylinderGeometry args={[0.37, 0.4, 0.46, 24]} />
            <meshPhysicalMaterial
              {...anodizedMetalProps(tokens, {
                variant: 'base',
                highlighted: isHighlighted,
                accentColor: cat.primary,
                dimmed,
              })}
            />
          </mesh>
          {/* 6 Clamp Bolt Heads around Spindle Collar */}
          {SPINDLE_BOLT_ANGLES.map((ang, i) => (
            <mesh
              key={i}
              position={[Math.cos(ang) * 0.25, 0.32, Math.sin(ang) * 0.25]}
              raycast={() => null}
            >
              <cylinderGeometry args={[0.04, 0.04, 0.035, 6]} />
              <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
            </mesh>
          ))}
          {/* Center glowing spindle axle cap */}
          <mesh position={[0, 0.325, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.13, 0.13, 0.03, 18]} />
            <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted, dimmed })} />
          </mesh>
          {/* Top platter specular FICLONE track ring + rotating index notch */}
          <mesh position={[0, 0.256, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.92, 0.02, 8, 40]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, cat.primary, {
                active: isHighlighted,
                dimmed,
                transparent: true,
                opacity: 0.78,
              })}
            />
          </mesh>
          <mesh position={[0.92, 0.26, 0]} raycast={() => null}>
            <boxGeometry args={[0.24, 0.025, 0.07]} />
            <meshStandardMaterial {...accentEmissiveProps(tokens, cat.edge, { active: true, dimmed })} />
          </mesh>
        </group>
      </group>

      {/* Voice-Coil Motor Housing & Pivoting Read/Write Actuator Arm */}
      <group position={[1.44, 0.06, 1.36]}>
        {/* Rear voice-coil magnet arc */}
        <RoundedBox
          args={[0.68, 0.36, 0.56]}
          radius={0.08}
          smoothness={2}
          position={[0.28, -0.02, 0.28]}
          rotation={[0, Math.PI / 4, 0]}
          raycast={() => null}
        >
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'base', dimmed })} />
        </RoundedBox>
        {/* Machined pivot bearing column */}
        <mesh castShadow={!dimmed} {...interaction}>
          <cylinderGeometry args={[0.24, 0.26, 0.48, 18]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
        </mesh>
        <mesh position={[0, 0.255, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.11, 0.11, 0.04, 14]} />
          <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })} />
        </mesh>

        {/* Animated pivoting actuator comb + glowing amber read/write head tip */}
        <group ref={actuatorPivotRef} rotation={[0, -2.35, 0]}>
          {/* Top actuator beam */}
          <mesh position={[0, 0.21, 0.72]} castShadow={!dimmed} raycast={() => null}>
            <boxGeometry args={[0.2, 0.055, 1.44]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
          {/* Tapered suspension flexure extending to magnetic head */}
          <mesh position={[0, 0.22, 1.56]} raycast={() => null}>
            <boxGeometry args={[0.11, 0.032, 0.38]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })} />
          </mesh>
          {/* Secondary lower comb arms nestled between platters */}
          <mesh position={[0, 0.065, 0.64]} raycast={() => null}>
            <boxGeometry args={[0.16, 0.04, 1.24]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
          <mesh position={[0, -0.075, 0.64]} raycast={() => null}>
            <boxGeometry args={[0.16, 0.04, 1.24]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })} />
          </mesh>
          {/* Glowing amber read/write head slider tip */}
          <mesh position={[0, 0.225, 1.78]} raycast={() => null}>
            <boxGeometry args={[0.18, 0.075, 0.2]} />
            <meshStandardMaterial
              ref={headTipMatRef}
              {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted, dimmed })}
            />
          </mesh>
        </group>
      </group>

      {/* Exposed Front Diagnostic Trace + Sill Terminal Bar (and L1 half-exposed 3-platter drive caddy, P2-01) */}
      {!dimmed && (
        <group>
          <mesh position={[0, -0.35, 4.75]} raycast={() => null}>
            <boxGeometry args={[0.26, 0.04, 5.1]} />
            <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'dark' })} />
          </mesh>
          <mesh position={[0, -0.325, 4.75]} raycast={() => null}>
            <boxGeometry args={[0.1, 0.035, 5.05]} />
            <meshStandardMaterial
              {...accentEmissiveProps(tokens, cat.primary, {
                active: isHighlighted,
                intensity: isHighlighted ? (tokens.mode === 'dark' ? 1.4 : 0.65) : tokens.mode === 'dark' ? 0.72 : 0.3,
              })}
            />
          </mesh>

          {exposedSled ? (
            /* L1 Front Pull-Out XFS Hot-Swap Drive Caddy: 3 gleaming coaxial platters + moving amber actuator */
            <group position={[0, -0.22, 8.28]} {...interaction}>
              <RoundedBox args={[2.85, 0.16, 1.85]} radius={0.04} smoothness={2} castShadow receiveShadow>
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'dark',
                    highlighted: isHighlighted,
                    accentColor: cat.primary,
                  })}
                />
                {isHighlighted && <Edges scale={1.004} threshold={20} color={cat.primary} />}
              </RoundedBox>
              {/* 3 coaxial chrome disk platters */}
              <group position={[-0.26, 0.08, -0.02]}>
                {[0.04, 0.145, 0.25].map((py, idx) => (
                  <mesh key={idx} position={[0, py, 0]} castShadow>
                    <cylinderGeometry args={[0.78, 0.78, 0.048, 36]} />
                    <meshPhysicalMaterial
                      {...anodizedMetalProps(tokens, {
                        variant: 'brushed',
                        map: brushedTex,
                        highlighted: isHighlighted,
                        accentColor: cat.primary,
                        roughnessOffset: -0.14,
                      })}
                    />
                  </mesh>
                ))}
                {/* Rotating spindle + luminous amber FICLONE track ring */}
                <group ref={sledSpindleRef}>
                  <mesh position={[0, 0.16, 0]}>
                    <cylinderGeometry args={[0.21, 0.23, 0.34, 20]} />
                    <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'base' })} />
                  </mesh>
                  <mesh position={[0, 0.285, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                    <torusGeometry args={[0.56, 0.018, 8, 32]} />
                    <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: isHighlighted })} />
                  </mesh>
                  <mesh position={[0.56, 0.29, 0]} raycast={() => null}>
                    <boxGeometry args={[0.16, 0.025, 0.055]} />
                    <meshStandardMaterial {...accentEmissiveProps(tokens, cat.edge, { active: true })} />
                  </mesh>
                </group>
              </group>
              {/* Compact pivoting read/write actuator arm */}
              <group position={[0.92, 0.18, 0.52]}>
                <mesh>
                  <cylinderGeometry args={[0.15, 0.17, 0.36, 14]} />
                  <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
                </mesh>
                <group ref={sledArmRef} rotation={[0, -2.25, 0]}>
                  <mesh position={[0, 0.14, 0.45]} raycast={() => null}>
                    <boxGeometry args={[0.13, 0.045, 0.92]} />
                    <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
                  </mesh>
                  <mesh position={[0, 0.15, 0.96]} raycast={() => null}>
                    <boxGeometry args={[0.14, 0.06, 0.16]} />
                    <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: true })} />
                  </mesh>
                </group>
              </group>
              {/* Front hot-swap drive latch handle */}
              <mesh position={[0, -0.02, 1.0]} rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
                <cylinderGeometry args={[0.032, 0.032, 1.15, 10]} />
                <meshPhysicalMaterial {...anodizedMetalProps(tokens, { variant: 'brushed' })} />
              </mesh>
              <SelectionBeacon size={[2.95, 0.62, 1.95]} color={cat.primary} active={state.isSelected} position={[0, 0.14, 0]} />
            </group>
          ) : (
            <group raycast={() => null}>
              <RoundedBox args={[0.62, 0.14, 0.26]} radius={0.03} smoothness={2} position={[0, -0.27, 7.25]}>
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'base', highlighted: isHighlighted, accentColor: cat.primary })}
                />
              </RoundedBox>
              <mesh position={[0, -0.195, 7.25]}>
                <boxGeometry args={[0.46, 0.035, 0.14]} />
                <meshStandardMaterial {...accentEmissiveProps(tokens, cat.primary, { active: true })} />
              </mesh>
            </group>
          )}
        </group>
      )}
    </group>
  );
};

/**
 * Multi-Platter Enterprise Disk Array (XFS Reflink Root / FICLONE COW).
 */
export const XfsDiskPlatters: React.FC<XfsDiskPlattersProps> = ({ exposedSled = false, ...props }) => {
  return (
    <ArchShell {...props} plinthHeight={0} showStatusLed={false}>
      {(state) => (
        <XfsDiskPlattersBody
          size={props.size}
          dimmed={Boolean(props.dimmed)}
          scenarioActive={Boolean(props.scenarioActive)}
          exposedSled={exposedSled}
          state={state}
        />
      )}
    </ArchShell>
  );
};
