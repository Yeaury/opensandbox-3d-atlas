import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import { ArchShell, type BaseModelProps } from '../../primitives/ArchShell';
import { GearRelief } from '../../primitives/SvgRelief';
import {
  accentEmissiveProps,
  anodizedMetalProps,
} from '../../theme/materials';

export type ReconcilerGearsProps = BaseModelProps;

const LEFT_TEETH = 10;
const RIGHT_TEETH = 8;
const LEFT_STEP = (Math.PI * 2) / LEFT_TEETH;
const RIGHT_STEP = (Math.PI * 2) / RIGHT_TEETH;
// Exact phase calibration derived from GearRelief tooth midpoint (0.47*step) & valley (-0.03*step)
const LEFT_PHASE_OFFSET = 0.03 * LEFT_STEP;
const RIGHT_PHASE_OFFSET = -0.47 * RIGHT_STEP;
const GEAR_RATIO = LEFT_TEETH / RIGHT_TEETH; // 10 / 8 = 1.25

/**
 * FSB Reconcilers (`fsb-reconcilers`, size [5.0, 1.4, 2.6]).
 * Twin interlocking mechanical control-loop gears (10-tooth & 8-tooth counter-rotating at
 * exact -10/8 speed ratio with half-tooth meshing offset) mounted on an angled display deck
 * beneath a brushed-metal loop convergence arch bar.
 */
export const ReconcilerGears: React.FC<ReconcilerGearsProps> = (baseProps) => {
  const { size, dimmed = false, scenarioActive = false } = baseProps;
  const [w, h, d] = size;

  const leftGearRef = useRef<THREE.Group>(null);
  const rightGearRef = useRef<THREE.Group>(null);
  const convergenceLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const loopLedRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const angleRef = useRef(0);

  // Flush at local y = -h / 2 (-0.70), top <= +0.70
  const plinthH = 0.24;
  const deckTopY = -h / 2 + plinthH; // -0.46

  // Brushed loop convergence arch bar geometry (TubeGeometry disposed on unmount)
  const archGeometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.46, deckTopY + 0.08, -0.22),
      new THREE.Vector3(-1.32, deckTopY + 0.72, -0.22),
      new THREE.Vector3(-0.62, 0.56, -0.22),
      new THREE.Vector3(0.0, 0.62, -0.22),
      new THREE.Vector3(0.62, 0.56, -0.22),
      new THREE.Vector3(1.32, deckTopY + 0.72, -0.22),
      new THREE.Vector3(1.46, deckTopY + 0.08, -0.22),
    ]);
    return new THREE.TubeGeometry(curve, 32, 0.058, 12, false);
  }, [deckTopY]);

  useEffect(() => {
    return () => {
      archGeometry.dispose();
    };
  }, [archGeometry]);

  useFrame(({ clock }, rawDelta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(rawDelta, 0.05);

    // Smooth continuous counter-rotation at exact -10/8 meshing gear ratio
    const speed = scenarioActive ? 1.35 : 0.42;
    angleRef.current += dt * speed;

    if (leftGearRef.current) {
      leftGearRef.current.rotation.z = angleRef.current + LEFT_PHASE_OFFSET;
    }
    if (rightGearRef.current) {
      rightGearRef.current.rotation.z = -angleRef.current * GEAR_RATIO + RIGHT_PHASE_OFFSET;
    }

    if (convergenceLedRef.current) {
      convergenceLedRef.current.emissiveIntensity = dimmed
        ? 0.05
        : scenarioActive
          ? 1.9 + Math.sin(t * 6.0) * 0.45
          : 0.9;
    }

    // 3 control-loop controller indicator LEDs (Sandbox / Pool / Template)
    for (let i = 0; i < 3; i++) {
      const mat = loopLedRefs.current[i];
      if (!mat) continue;
      if (dimmed) {
        mat.emissiveIntensity = 0.05;
      } else {
        const wave = 0.5 + 0.5 * Math.sin(t * (scenarioActive ? 5.2 : 1.8) - i * 1.1);
        mat.emissiveIntensity = (scenarioActive ? 0.85 : 0.45) + wave * (scenarioActive ? 1.1 : 0.35);
      }
    }
  });

  return (
    <ArchShell {...baseProps} plinthHeight={plinthH} bevelRadius={0.07}>
      {(state) => {
        const { tokens, cat, isHighlighted, interaction } = state;
        const accentCol = cat.primary;
        const secondaryCol = tokens.categories.fastlet.primary;

        return (
          <group>
            {/* ===================== ANGLED GEARBOX DISPLAY DECK ===================== */}
            {/* Stepped rear riser wedge supporting the tilted gear bed */}
            <RoundedBox
              args={[3.12, 0.24, 1.56]}
              radius={0.05}
              smoothness={2}
              position={[0, deckTopY + 0.12, -0.06]}
              castShadow={!dimmed}
              receiveShadow
              {...interaction}
            >
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
              />
            </RoundedBox>

            {/* Angled display deck assembly facing upward & forward toward L0 camera */}
            <group position={[0, -0.06, 0.02]} rotation={[-Math.PI / 2 + 0.56, 0, 0]}>
              {/* Chamfered gear display tray */}
              <RoundedBox
                args={[2.76, 1.48, 0.12]}
                radius={0.045}
                smoothness={2}
                position={[0, 0, -0.14]}
                castShadow={!dimmed}
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'base',
                    highlighted: isHighlighted,
                    accentColor: accentCol,
                    dimmed,
                  })}
                />
                {isHighlighted && !dimmed && <Edges scale={1.003} threshold={22} color={accentCol} />}
              </RoundedBox>

              {/* Twin brushed-metal gear axle shafts */}
              <mesh position={[-0.445, 0, 0.02]} rotation={[Math.PI / 2, 0, 0]} castShadow={!dimmed}>
                <cylinderGeometry args={[0.1, 0.12, 0.34, 16]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })}
                />
              </mesh>
              <mesh position={[0.445, 0, 0.02]} rotation={[Math.PI / 2, 0, 0]} castShadow={!dimmed}>
                <cylinderGeometry args={[0.085, 0.1, 0.34, 16]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'gold', dimmed })}
                />
              </mesh>

              {/* Left 10-tooth gear (outerRadius=0.56, innerRadius=0.43, center distance = 0.89 ≈ 0.88) */}
              <group
                ref={leftGearRef}
                position={[-0.445, 0, 0.03]}
                rotation={[0, 0, LEFT_PHASE_OFFSET]}
                {...interaction}
              >
                <GearRelief
                  tokens={tokens}
                  teeth={LEFT_TEETH}
                  outerRadius={0.56}
                  innerRadius={0.43}
                  hubHoleRadius={0.14}
                  depth={0.16}
                  accentColor={accentCol}
                  active={isHighlighted || scenarioActive}
                  dimmed={dimmed}
                />
              </group>

              {/* Right 8-tooth gear (outerRadius=0.46, innerRadius=0.34) */}
              <group
                ref={rightGearRef}
                position={[0.445, 0, 0.03]}
                rotation={[0, 0, RIGHT_PHASE_OFFSET]}
                {...interaction}
              >
                <GearRelief
                  tokens={tokens}
                  teeth={RIGHT_TEETH}
                  outerRadius={0.46}
                  innerRadius={0.34}
                  hubHoleRadius={0.12}
                  depth={0.16}
                  accentColor={secondaryCol}
                  active={isHighlighted || scenarioActive}
                  dimmed={dimmed}
                />
              </group>
            </group>

            {/* ===================== BRUSHED LOOP CONVERGENCE ARCH BAR ===================== */}
            {/* Twin machined stanchion blocks anchoring the arch */}
            {[-1.46, 1.46].map((sx, idx) => (
              <RoundedBox
                key={idx}
                args={[0.26, 0.28, 0.42]}
                radius={0.035}
                smoothness={2}
                position={[sx, deckTopY + 0.14, -0.22]}
                castShadow={!dimmed}
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'brushed', dimmed })}
                />
              </RoundedBox>
            ))}

            {/* Curved brushed-metal overhead convergence arch */}
            <mesh geometry={archGeometry} castShadow={!dimmed} {...interaction}>
              <meshPhysicalMaterial
                {...anodizedMetalProps(tokens, {
                  variant: 'brushed',
                  highlighted: isHighlighted,
                  accentColor: accentCol,
                  dimmed,
                })}
              />
            </mesh>

            {/* Central convergence reticle sensor suspended at arch apex over meshing teeth */}
            <group position={[0, 0.62, -0.22]}>
              <mesh castShadow={!dimmed}>
                <cylinderGeometry args={[0.16, 0.16, 0.14, 16]} />
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, { variant: 'dark', dimmed })}
                />
              </mesh>
              <mesh position={[0, -0.08, 0]} raycast={() => null}>
                <cylinderGeometry args={[0.085, 0.085, 0.04, 16]} />
                <meshStandardMaterial
                  ref={convergenceLedRef}
                  {...accentEmissiveProps(tokens, accentCol, { active: isHighlighted, dimmed })}
                />
              </mesh>
            </group>

            {/* ===================== FLANKING CONTROLLER LOOP MODULE PODS ===================== */}
            {/* Left & right side shoulder blocks representing Sandbox / Pool / Template loops */}
            {[-2.0, 2.0].map((wx, sideIdx) => (
              <RoundedBox
                key={sideIdx}
                args={[0.68, 0.42, d - 0.72]}
                radius={0.045}
                smoothness={2}
                position={[wx, deckTopY + 0.21, 0]}
                castShadow={!dimmed}
                receiveShadow
                {...interaction}
              >
                <meshPhysicalMaterial
                  {...anodizedMetalProps(tokens, {
                    variant: 'base',
                    highlighted: isHighlighted,
                    accentColor: accentCol,
                    dimmed,
                  })}
                />
              </RoundedBox>
            ))}

            {/* 3 Loop indicator LED bars (Sandbox, Pool, Template) along the right/left shoulders */}
            {[
              { x: -2.0, z: -0.36 },
              { x: -2.0, z: 0.36 },
              { x: 2.0, z: 0.0 },
            ].map((pos, idx) => (
              <mesh key={idx} position={[pos.x, deckTopY + 0.43, pos.z]} raycast={() => null}>
                <boxGeometry args={[0.38, 0.036, idx === 2 ? 0.88 : 0.44]} />
                <meshStandardMaterial
                  ref={(el) => {
                    loopLedRefs.current[idx] = el;
                  }}
                  {...accentEmissiveProps(tokens, idx === 2 ? secondaryCol : accentCol, {
                    active: isHighlighted || scenarioActive,
                    dimmed,
                  })}
                />
              </mesh>
            ))}
          </group>
        );
      }}
    </ArchShell>
  );
};
