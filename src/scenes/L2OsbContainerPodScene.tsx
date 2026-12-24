import React from 'react';
import { Edges, RoundedBox } from '@react-three/drei';
import {
  L1_NODE_LOCAL_BOXES,
  OSB_POD_SCALE,
  OSB_POOL_SNAP_SCALE,
} from '../schema/spatial';
import { THEME_TOKENS } from '../theme/tokens';
import { anodizedMetalProps } from '../theme/materials';
import { useAppStore, type TagScope } from '../store/useAppStore';
import { useActiveScenarioVisuals } from '../data/scenarioState';
import { DataConduit } from '../primitives/DataConduit';
import {
  DissectedContainerPodShell,
  K8sSnapshotBay,
  OsbPodExecdUnit,
  PoolWarmBufferRack,
  SidecarEgressUnit,
  TaskExecutorUnit,
} from '../models/osb/OsbContainerModels';

type Vec3 = [number, number, number];

/* Frozen module-level constants (zero per-render array reallocations / GPU leaks) */
const ZERO_POS: Vec3 = [0, 0, 0];

/* Grounded Right-Bay Steel Support Deck (top surface y = 1.47; spans x ∈ [0.0, +8.4], z ∈ [-4.65, +1.55]) */
const DECK_SLAB_POS: Vec3 = [4.2, 1.41, -1.55];
const DECK_SLAB_SIZE: Vec3 = [8.4, 0.12, 6.2];

/* 5 Grounded Steel Stanchion Columns (y = 0.14 plinth top -> y = 1.35 deck underside, h = 1.21) placed strictly in open floor space */
const DECK_STANCHIONS: Array<{ pos: Vec3; footPos: Vec3; saddlePos: Vec3 }> = (
  [
    [0.25, 0.745, 1.35],
    [2.95, 0.745, 1.35],
    [8.15, 0.745, 1.35],
    [2.95, 0.745, -4.5],
    [8.15, 0.745, -4.5],
  ] as Vec3[]
).map(([x, y, z]) => ({
  pos: [x, y, z] as Vec3,
  footPos: [x, 0.16, z] as Vec3,
  saddlePos: [x, 1.32, z] as Vec3,
}));
const STANCHION_FOOT_SIZE: Vec3 = [0.24, 0.04, 0.24];
const STANCHION_SADDLE_SIZE: Vec3 = [0.2, 0.06, 0.2];

/* Underside Steel I-Beam Rails (y = 1.31 -> bottom 1.25, well above substrate y = 0.90) */
const DECK_IBEAMS: Array<{ pos: Vec3; size: Vec3 }> = [
  { pos: [0.25, 1.31, -1.55], size: [0.12, 0.12, 5.9] }, // Left longitudinal rail bracing cantilevered west edge
  { pos: [1.6, 1.31, -4.5], size: [2.8, 0.12, 0.12] }, // Rear-left tie beam linking left rail to rear stanchion
  { pos: [5.55, 1.31, -4.5], size: [5.3, 0.1, 0.1] }, // Rear-right tie beam
  { pos: [4.2, 1.31, 1.35], size: [8.0, 0.1, 0.1] }, // Front longitudinal tie beam
  { pos: [8.15, 1.31, -1.55], size: [0.1, 0.1, 5.9] }, // East longitudinal rail
];

/* Thin vibration-isolation mounting pads bridging deck top (y = 1.47) flush to scaled Pool & Snapshot bases (y = 1.502) */
const POOL_MOUNT_PAD_POS: Vec3 = [6.85, 1.488, -3.25];
const SNAP_MOUNT_PAD_POS: Vec3 = [6.85, 1.488, 0.15];
const MOUNT_PAD_SIZE: Vec3 = [2.86, 0.036, 2.96];

/* Uniform-scaled native hardware dimensions & local positions */
const POD_GROUP_POS: Vec3 = L1_NODE_LOCAL_BOXES['container-sandbox-pod'].pos; // [2.45, 3.26, -1.55]
const POOL_GROUP_POS: Vec3 = L1_NODE_LOCAL_BOXES['osb-k8s-pool'].pos; // [6.85, 2.42, -3.25]
const SNAP_GROUP_POS: Vec3 = L1_NODE_LOCAL_BOXES['osb-k8s-snapshot'].pos; // [6.85, 2.42, 0.15]

const POD_NATIVE_SIZE: Vec3 = [5.8, 4.3, 6.2];
const POD_CHAMBER_SIZE: Vec3 = [2.35, 1.75, 2.35];
const POD_EGRESS_SIZE: Vec3 = [4.75, 1.42, 1.85];
const POOL_SNAP_NATIVE_SIZE: Vec3 = [5.2, 3.4, 5.4];

const POD_EXECD_POS: Vec3 = [-1.25, -0.52, -0.55];
const POD_TASK_POS: Vec3 = [1.25, -0.52, -0.55];
const POD_EGRESS_POS: Vec3 = [0.0, -1.08, 1.72];

const POD_LABEL_SCOPE: TagScope[] = ['L1', 'L2-OSB'];

/* Internal Pod Orthogonal DataConduits (native Pod local frame inside OSB_POD_SCALE group) */
const P_POD_TASK_FROM: Vec3 = [0.42, -0.22, -0.73];
const P_POD_EXECD_TO: Vec3 = [-0.42, -0.22, -0.73];

const P_POD_EXECD_OUT: Vec3 = [-0.85, -0.82, 0.56];
const P_POD_EGRESS_IN: Vec3 = [-0.85, -1.12, 0.96];
const P_POD_TO_EGRESS_WP: Vec3[] = [
  [-0.85, -0.82, 0.78],
  [-0.85, -1.12, 0.78],
];

/* Right-Bay Local Orthogonal DataConduits (Node A local frame) */
const P_POOL_TO_POD_FROM: Vec3 = [5.44, 2.15, -3.25];
const P_POOL_TO_POD_TO: Vec3 = [4.88, 2.45, -2.55];
const P_POOL_TO_POD_WP: Vec3[] = [
  [5.16, 2.15, -3.25],
  [5.16, 2.15, -2.55],
  [5.16, 2.45, -2.55],
];

const P_POD_TO_SNAP_FROM: Vec3 = [4.88, 2.1, -0.25];
const P_POD_TO_SNAP_TO: Vec3 = [5.44, 2.1, 0.15];
const P_POD_TO_SNAP_WP: Vec3[] = [
  [5.16, 2.1, -0.25],
  [5.16, 2.1, 0.15],
];

/**
 * Node A Right-Bay OSB Container Sandbox Pod + K8s Pool + Node-Pinned Snapshot Scene.
 * Mounted inside L1NodeScene in Node A's local coordinate frame (`NODE_A_ORIGIN`),
 * symmetrical alongside left-bay `<L2FastletScene />`.
 */
export const L2OsbContainerPodScene: React.FC = () => {
  const cameraLodZone = useAppStore((s) => s.cameraLodZone);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const theme = useAppStore((s) => s.theme);
  const showLabels = useAppStore((s) => s.showLabels);
  const tokens = THEME_TOKENS[theme];

  const {
    hasActiveScenario,
    activeEntities,
    activeFlows,
    egressVerdict,
  } = useActiveScenarioVisuals();

  const dimInactiveConduit = (isActive: boolean) => hasActiveScenario && !isActive;
  const podShellMode: 'solid' | 'cutaway' =
    cameraLodZone === 'L2-OSB' || xrayMode ? 'cutaway' : 'solid';

  const darkSteelProps = anodizedMetalProps(tokens, { variant: 'dark' });
  const brushedSteelProps = anodizedMetalProps(tokens, { variant: 'brushed' });

  const taskFlowActive = activeFlows.has('osb-task-to-pod');
  const egressFlowActive = activeFlows.has('osb-pod-to-egress') || egressVerdict !== 'none';
  const poolFlowActive = activeFlows.has('osb-pool-to-pod');
  const snapFlowActive = activeFlows.has('osb-pod-to-snap');

  return (
    <group>
      {/* ===================== GROUNDED RIGHT-BAY STEEL SUPPORT DECK (ZERO FLOATING!) ===================== */}
      <group raycast={() => null}>
        {/* Primary beveled steel platform slab (top y = 1.47) */}
        <RoundedBox
          args={DECK_SLAB_SIZE}
          radius={0.04}
          smoothness={2}
          position={DECK_SLAB_POS}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial {...darkSteelProps} />
          <Edges color={tokens.materials.chamferEdge} threshold={18} />
        </RoundedBox>

        {/* 5 Grounded Steel Stanchion Columns reaching Node A plinth top (y = 0.14) to deck underside (y = 1.35) */}
        {DECK_STANCHIONS.map((s, idx) => (
          <group key={idx}>
            <mesh position={s.pos} castShadow receiveShadow>
              <cylinderGeometry args={[0.075, 0.088, 1.21, 12]} />
              <meshPhysicalMaterial {...brushedSteelProps} />
            </mesh>
            {/* Bolted base footplate flush on Node A chassis plinth top (y = 0.14) */}
            <RoundedBox
              args={STANCHION_FOOT_SIZE}
              radius={0.01}
              smoothness={2}
              position={s.footPos}
            >
              <meshPhysicalMaterial {...darkSteelProps} />
            </RoundedBox>
            {/* Upper saddle collar engaging steel I-beam & slab underside */}
            <mesh position={s.saddlePos}>
              <boxGeometry args={STANCHION_SADDLE_SIZE} />
              <meshPhysicalMaterial {...darkSteelProps} />
            </mesh>
          </group>
        ))}

        {/* Underside Structural Steel I-Beam Bracing Frame */}
        {DECK_IBEAMS.map((beam, idx) => (
          <mesh key={idx} position={beam.pos} castShadow>
            <boxGeometry args={beam.size} />
            <meshPhysicalMaterial {...brushedSteelProps} />
          </mesh>
        ))}

        {/* Flush mounting pads under scaled Pool & Snapshot Bay (0.000m air gap to deck y = 1.47) */}
        <RoundedBox
          args={MOUNT_PAD_SIZE}
          radius={0.012}
          smoothness={2}
          position={POOL_MOUNT_PAD_POS}
          receiveShadow
        >
          <meshPhysicalMaterial {...darkSteelProps} />
        </RoundedBox>
        <RoundedBox
          args={MOUNT_PAD_SIZE}
          radius={0.012}
          smoothness={2}
          position={SNAP_MOUNT_PAD_POS}
          receiveShadow
        >
          <meshPhysicalMaterial {...darkSteelProps} />
        </RoundedBox>
      </group>

      {/* ===================== 1. DISSECTED CONTAINER SANDBOX POD (UNIFORM SCALE 0.84) ===================== */}
      <group position={POD_GROUP_POS} scale={OSB_POD_SCALE}>
        <DissectedContainerPodShell
          position={ZERO_POS}
          size={POD_NATIVE_SIZE}
          scenarioActive={activeEntities.has('container-sandbox-pod')}
          tokens={tokens}
          showLabels={showLabels}
          mode={podShellMode}
          labelScope={POD_LABEL_SCOPE}
        >
          <OsbPodExecdUnit
            position={POD_EXECD_POS}
            size={POD_CHAMBER_SIZE}
            scenarioActive={activeEntities.has('guest-execd')}
            tokens={tokens}
            showLabels={showLabels}
            labelScope="L2-OSB"
          />

          <TaskExecutorUnit
            position={POD_TASK_POS}
            size={POD_CHAMBER_SIZE}
            scenarioActive={activeEntities.has('osb-task-executor')}
            nsenterActive={taskFlowActive}
            tokens={tokens}
            showLabels={showLabels}
            labelScope="L2-OSB"
          />

          <SidecarEgressUnit
            position={POD_EGRESS_POS}
            size={POD_EGRESS_SIZE}
            scenarioActive={activeEntities.has('osb-sidecar-egress') || egressVerdict !== 'none'}
            egressVerdict={egressVerdict}
            tokens={tokens}
            showLabels={showLabels}
            labelScope="L2-OSB"
          />

          {/* Internal Pod Orthogonal DataConduits */}
          <DataConduit
            from={P_POD_TASK_FROM}
            to={P_POD_EXECD_TO}
            mode="orthogonal"
            category="dataplane"
            arcHeight={0.18}
            bidirectional
            radius={0.032}
            pulseCount={3}
            active={taskFlowActive}
            dimmed={dimInactiveConduit(taskFlowActive)}
          />

          <DataConduit
            from={P_POD_EXECD_OUT}
            to={P_POD_EGRESS_IN}
            waypoints={P_POD_TO_EGRESS_WP}
            mode="orthogonal"
            category="security"
            radius={0.034}
            pulseCount={3}
            active={egressFlowActive}
            dimmed={dimInactiveConduit(egressFlowActive)}
          />
        </DissectedContainerPodShell>
      </group>

      {/* ===================== 2. K8S POOL WARM BUFFER RACK (UNIFORM SCALE 0.54) ===================== */}
      <group position={POOL_GROUP_POS} scale={OSB_POOL_SNAP_SCALE}>
        <PoolWarmBufferRack
          position={ZERO_POS}
          size={POOL_SNAP_NATIVE_SIZE}
          scenarioActive={activeEntities.has('osb-k8s-pool')}
          allocatingActive={poolFlowActive}
          tokens={tokens}
          showLabels={showLabels}
          labelScope="L2-OSB"
        />
      </group>

      {/* ===================== 3. NODE-PINNED K8S SNAPSHOT BAY (UNIFORM SCALE 0.54) ===================== */}
      <group position={SNAP_GROUP_POS} scale={OSB_POOL_SNAP_SCALE}>
        <K8sSnapshotBay
          position={ZERO_POS}
          size={POOL_SNAP_NATIVE_SIZE}
          scenarioActive={activeEntities.has('osb-k8s-snapshot')}
          pushingActive={activeFlows.has('osb-snap-to-registry')}
          tokens={tokens}
          showLabels={showLabels}
          labelScope="L2-OSB"
        />
      </group>

      {/* ===================== RIGHT-BAY LOCAL ORTHOGONAL DATA CONDUITS ===================== */}
      <DataConduit
        from={P_POOL_TO_POD_FROM}
        to={P_POOL_TO_POD_TO}
        waypoints={P_POOL_TO_POD_WP}
        mode="orthogonal"
        category="control"
        radius={0.036}
        pulseCount={3}
        active={poolFlowActive}
        dimmed={dimInactiveConduit(poolFlowActive)}
      />

      <DataConduit
        from={P_POD_TO_SNAP_FROM}
        to={P_POD_TO_SNAP_TO}
        waypoints={P_POD_TO_SNAP_WP}
        mode="orthogonal"
        category="storage"
        radius={0.036}
        pulseCount={3}
        active={snapFlowActive}
        dimmed={dimInactiveConduit(snapFlowActive)}
      />
    </group>
  );
};
