import type { CameraPreset, ZoomLevel } from '../schema/types';

/**
 * v4 Unified Campus World Spatial Contract (Archipelago Campus + 2 Symmetrical Microscopes):
 * - All 6 macro districts sit grounded to y = 0 on one continuous XZ plane (53.0m x 31.3m, 0 overlaps):
 *   North Row (y_top = 4.025, 3.2m avenues):
 *     · Plaza A (NW): Ecosystem Gateways & Client Pool   [-28.0..-15.6, -20.0..-9.2]
 *     · Plaza B (NC): OpenSandbox Platform & Shared K8s  [-12.4..+6.6,  -20.0..-9.2]
 *     · Plaza C (NE): Fast Sandbox Control & Artifacts   [ +9.8..+25.0, -20.0..-9.2]
 *   South Row (3.4m–4.0m avenues):
 *     · Zone D (SW):  Docker Standalone Bay (Zero K8s)   [-26.4..-20.0,  +0.7..+8.9]
 *     · Zone E (SC):  Worker Node A Dual-Bay Host        [-15.6..+2.0,   -0.1..+11.3]
 *     · Zone F (SE):  Worker Node B Peer Host            [ +5.4..+20.2,  -0.1..+11.3]
 * - Zero duplicate entities in the unified world; only single-process / single-MicroVM microscopes
 *   (`L3-OSB` and `L3`) mount as separate 4-deck exploded workbenches.
 */

export const NODE_A_ORIGIN: [number, number, number] = [-6.8, 0, 5.6];
export const NODE_A_SIZE: [number, number, number] = [17.6, 6.8, 11.4];

export const NODE_B_ORIGIN: [number, number, number] = [12.8, 0, 5.6];
export const NODE_B_SIZE: [number, number, number] = [14.8, 6.8, 11.4];

/** Zone D: West standalone host bay showing OpenSandbox zero-K8s / zero-FSB Docker mode */
export const DOCKER_BAY_ORIGIN: [number, number, number] = [-23.2, 1.5, 4.8];

/** Only the 2 symmetrical microscopic exploded benches leave the continuous campus world */
export function isWorkbenchLevel(level: ZoomLevel): boolean {
  return level === 'L3' || level === 'L3-OSB';
}

export interface BoxSpec {
  pos: [number, number, number];
  size: [number, number, number];
}

/** North Plazas deck top surface = 3.8 + 0.45 / 2 = 4.025; every model sits flush at y_bottom = 4.025 */
export const L0_DECK_TOP_Y = 4.025;

export const NORTH_PLAZAS = {
  plazaA: {
    pos: [-21.8, 3.8, -14.6] as [number, number, number],
    size: [12.4, 0.45, 10.8] as [number, number, number],
  },
  plazaB: {
    pos: [-2.9, 3.8, -14.6] as [number, number, number],
    size: [19.0, 0.45, 10.8] as [number, number, number],
  },
  plazaC: {
    pos: [17.4, 3.8, -14.6] as [number, number, number],
    size: [15.2, 0.45, 10.8] as [number, number, number],
  },
} as const;

/** All 13 North Plaza entities + Zone D Docker Standalone entity (1:1 native model footprints, 0 collisions) */
export const L0_CONTROL_BOXES: Record<string, BoxSpec> = {
  // Plaza A (NW: Ecosystem Access & Client Async Pool)
  'sdk-clients': { pos: [-24.8, L0_DECK_TOP_Y + 0.7, -17.3], size: [4.8, 1.4, 2.6] },
  'osb-ecosystem-gateways': { pos: [-18.9, L0_DECK_TOP_Y + 1.0, -17.2], size: [5.0, 2.0, 3.8] },
  'osb-client-pool': { pos: [-21.8, L0_DECK_TOP_Y + 0.9, -11.9], size: [5.0, 1.8, 3.8] },

  // Plaza B (NC: OpenSandbox Platform Control Plane & Shared Kubernetes)
  'osb-server': { pos: [-8.4, L0_DECK_TOP_Y + 1.3, -17.2], size: [6.4, 2.6, 3.8] },
  'osb-ingress': { pos: [-8.4, L0_DECK_TOP_Y + 1.15, -11.9], size: [5.2, 2.3, 3.8] },
  'osb-tenant-vault-cp': { pos: [-2.6, L0_DECK_TOP_Y + 0.9, -17.2], size: [3.0, 1.8, 3.8] },
  'osb-state-bus': { pos: [-2.6, L0_DECK_TOP_Y + 0.9, -11.9], size: [3.0, 1.8, 3.8] },
  'k8s-apiserver': { pos: [3.0, L0_DECK_TOP_Y + 1.15, -17.2], size: [4.6, 2.3, 3.4] },
  'osb-k8s-operator': { pos: [3.0, L0_DECK_TOP_Y + 0.65, -11.9], size: [4.4, 1.3, 2.2] },

  // Plaza C (NE: Fast Sandbox Control Plane & Shared S3/OCI Artifacts)
  'fsb-fastpath': { pos: [13.6, L0_DECK_TOP_Y + 0.95, -17.4], size: [5.0, 1.9, 2.8] },
  'fsb-reconcilers': { pos: [13.6, L0_DECK_TOP_Y + 0.7, -13.9], size: [5.0, 1.4, 2.4] },
  'fsb-sandbox-proxy': { pos: [13.6, L0_DECK_TOP_Y + 0.65, -10.9], size: [4.6, 1.3, 2.0] },
  'artifact-registry': { pos: [20.9, L0_DECK_TOP_Y + 1.1, -14.6], size: [4.8, 2.2, 5.6] },

  // Zone D (SW: Standalone Docker Host — Zero K8s / Zero FSB)
  'osb-docker-runtime': { pos: [-23.2, 2.55, 4.8], size: [5.4, 1.65, 6.4] },
};

/** Local center of primary Fastlet Pod #1 inside Node A left bay (native [7.6, 4.2, 5.8] preserved 100%) */
export const FASTLET_1_LOCAL: [number, number, number] = [-4.4, 3.55, -1.55];

/** World center of primary Fastlet Pod #1 */
export const FASTLET_1_WORLD: [number, number, number] = [
  NODE_A_ORIGIN[0] + FASTLET_1_LOCAL[0],
  NODE_A_ORIGIN[1] + FASTLET_1_LOCAL[1],
  NODE_A_ORIGIN[2] + FASTLET_1_LOCAL[2],
];

/** Right-bay OSB Container + Pool + Snapshot focal center (local to Node A & world) */
export const OSB_POD_BAY_LOCAL: [number, number, number] = [4.4, 3.0, -1.55];
export const OSB_POD_BAY_WORLD: [number, number, number] = [
  NODE_A_ORIGIN[0] + OSB_POD_BAY_LOCAL[0],
  NODE_A_ORIGIN[1] + OSB_POD_BAY_LOCAL[1],
  NODE_A_ORIGIN[2] + OSB_POD_BAY_LOCAL[2],
];

/** North-West + North-Center OSB Platform Plazas center for continuous L1-OSB LOD & framing */
export const OSB_PLAZA_CENTER_WORLD: [number, number, number] = [-10.7, 4.8, -14.6];

/** Uniform scale factors for Node A right-bay OSB industrial hardware (zero aspect distortion) */
export const OSB_POD_SCALE = 0.84;
export const OSB_POOL_SNAP_SCALE = 0.54;
export const NODEAGENT_MEZZ_SCALE = 0.52;

/** L1 DaemonSet mezzanine top surface = 1.45; all 5 node daemons sit flush on it */
export const L1_MEZZANINE_TOP_Y = 1.45;

export const L1_NODE_LOCAL_BOXES: Record<string, BoxSpec> = {
  // Bottom kernel & storage substrate
  'host-kvm': { pos: [-5.8, 0.5, -2.4], size: [3.8, 0.8, 4.6] },
  'host-xfs-reflink': { pos: [0.0, 0.5, -2.4], size: [4.6, 0.8, 4.6] },
  'host-ublk-devices': { pos: [5.8, 0.5, -2.4], size: [3.8, 0.8, 4.6] },
  'host-net-stack': { pos: [0.0, 0.35, 3.55], size: [16.4, 0.5, 3.4] },

  // Front frosted-glass DaemonSet mezzanine (z = +3.55, y_bottom = 1.45)
  'runtime-agent': { pos: [-6.4, L1_MEZZANINE_TOP_Y + 0.525, 3.55], size: [2.3, 1.05, 2.2] },
  'overlaybd-ublkd': { pos: [-3.2, L1_MEZZANINE_TOP_Y + 0.525, 3.55], size: [2.3, 1.05, 2.2] },
  'dart-p2p': { pos: [0.0, L1_MEZZANINE_TOP_Y + 0.525, 3.55], size: [2.3, 1.05, 2.2] },
  'osb-nodeagent': { pos: [3.2, 1.92, 3.55], size: [2.7, 0.94, 1.98] },
  'node-janitor': { pos: [6.4, L1_MEZZANINE_TOP_Y + 0.525, 3.55], size: [2.1, 1.05, 2.2] },

  // Upper symmetrical dual bays (y_bottom = 1.45, 0.62m center aisle)
  'fastlet-pod-1': { pos: FASTLET_1_LOCAL, size: [7.6, 4.2, 5.8] },
  'container-sandbox-pod': { pos: [2.45, 3.26, -1.55], size: [4.87, 3.61, 5.21] },
  'osb-k8s-pool': { pos: [6.85, 2.42, -3.25], size: [2.81, 1.84, 2.92] },
  'osb-k8s-snapshot': { pos: [6.85, 2.42, 0.15], size: [2.81, 1.84, 2.92] },
};

/** Node A right-bay Container Sandbox Pod internal entity anchors (local to Node A) */
export const L2_OSB_IN_POD_NODE_LOCAL: Record<string, [number, number, number]> = {
  'guest-execd': [
    L1_NODE_LOCAL_BOXES['container-sandbox-pod'].pos[0] + -1.25 * OSB_POD_SCALE,
    L1_NODE_LOCAL_BOXES['container-sandbox-pod'].pos[1] + -0.52 * OSB_POD_SCALE,
    L1_NODE_LOCAL_BOXES['container-sandbox-pod'].pos[2] + -0.55 * OSB_POD_SCALE,
  ],
  'osb-task-executor': [
    L1_NODE_LOCAL_BOXES['container-sandbox-pod'].pos[0] + 1.25 * OSB_POD_SCALE,
    L1_NODE_LOCAL_BOXES['container-sandbox-pod'].pos[1] + -0.52 * OSB_POD_SCALE,
    L1_NODE_LOCAL_BOXES['container-sandbox-pod'].pos[2] + -0.55 * OSB_POD_SCALE,
  ],
  'osb-sidecar-egress': [
    L1_NODE_LOCAL_BOXES['container-sandbox-pod'].pos[0] + 0.0,
    L1_NODE_LOCAL_BOXES['container-sandbox-pod'].pos[1] + -1.08 * OSB_POD_SCALE,
    L1_NODE_LOCAL_BOXES['container-sandbox-pod'].pos[2] + 1.72 * OSB_POD_SCALE,
  ],
};

/** L1 DART P2P microwave ring antenna tip (local to Node A & Node B) for exact inter-node arc anchoring */
export const L1_DART_ANTENNA_TIP_LOCAL: [number, number, number] = [0.0, 3.12, 3.55];
export const NODE_A_DART_ANTENNA_WORLD: [number, number, number] = [
  NODE_A_ORIGIN[0] + L1_DART_ANTENNA_TIP_LOCAL[0],
  NODE_A_ORIGIN[1] + L1_DART_ANTENNA_TIP_LOCAL[1],
  NODE_A_ORIGIN[2] + L1_DART_ANTENNA_TIP_LOCAL[2],
];
export const NODE_B_DART_ANTENNA_LOCAL: [number, number, number] = [0.0, 3.12, 3.55];
export const NODE_B_DART_ANTENNA_WORLD: [number, number, number] = [
  NODE_B_ORIGIN[0] + NODE_B_DART_ANTENNA_LOCAL[0],
  NODE_B_ORIGIN[1] + NODE_B_DART_ANTENNA_LOCAL[1],
  NODE_B_ORIGIN[2] + NODE_B_DART_ANTENNA_LOCAL[2],
];

/**
 * L2 Fastlet Pod #1 layout (100% preserved inside Node A left bay):
 * Front-facing stepped terrace puts podcgroup-reclaimer, shared-egress Firewall+Vault,
 * and the external 3D WatermarkGauge unobstructed from L2 camera.
 */
export const L2_FASTLET_LOCAL_BOXES: Record<string, BoxSpec> = {
  'fastlet-core': { pos: [-2.78, 0.96, -1.52], size: [1.76, 1.4, 2.15] },
  'fastlet-proxy': { pos: [-1.06, 1.24, -1.52], size: [1.54, 1.16, 2.05] },
  'podcgroup-reclaimer': { pos: [-2.52, 0.92, 1.35], size: [1.92, 1.4, 2.15] },
  'shared-egress': { pos: [-2.52, -0.95, 1.35], size: [1.96, 1.45, 2.18] },
  'prewarmed-net-slots': { pos: [1.65, -1.65, -0.1], size: [3.8, 0.45, 4.8] },
  'fcvm-rack': { pos: [1.65, 0.25, -0.1], size: [3.8, 3.1, 4.8] },
};

export const L2_WATERMARK_GAUGE_LOCAL: [number, number, number] = [-0.82, -0.05, 2.32];

export const L3_DECK_Y = {
  guestUserspace: 4.2,
  guestKernel: 2.0,
  vmmJailer: -0.3,
  storageNetwork: -3.1,
} as const;

/** L3 FSB MicroVM exploded microscope anchors for F-key pivot focusing */
export const L3_ENTITY_ANCHORS: Record<string, [number, number, number]> = {
  'guest-execd': [-2.7, 4.95, 0],
  'guest-kernel-virtio': [0, 2.58, 0],
  'jailer-cage': [-1.5, 0.48, 0],
  'firecracker-vmm': [-1.7, 0.42, 0],
  'podcgroup-reclaimer': [3.0, 0.55, 0],
  'overlaybd-ublkd': [-2.9, -2.2, -0.5],
  'host-ublk-devices': [-2.9, -2.5, 2.3],
  'dart-p2p': [0.55, -2.5, -1.35],
  'host-xfs-reflink': [3.1, -2.5, -1.35],
  'prewarmed-net-slots': [2.6, -2.5, 1.85],
};

/** L3-OSB Twin-Tower (execd x egress) Exploded Microscope anchors */
export const L3_OSB_ENTITY_ANCHORS: Record<string, [number, number, number]> = {
  'guest-execd': [-4.2, 2.6, 0],
  'osb-execd-isolation': [-4.2, -2.35, 0],
  'osb-sidecar-egress': [4.2, 0.7, 0],
  'shared-egress': [4.2, -2.35, 1.4],
  'osb-ingress': [-4.2, 5.05, -1.2],
  'osb-nodeagent': [-4.2, -2.35, 1.6],
};

export function getWorkbenchEntityAnchor(
  entityId: string,
  level: ZoomLevel,
): [number, number, number] | null {
  if (level === 'L3') return L3_ENTITY_ANCHORS[entityId] ?? null;
  if (level === 'L3-OSB') return L3_OSB_ENTITY_ANCHORS[entityId] ?? null;
  return null;
}

/**
 * Calibrated v4 Camera Presets (verified against 3D AABB & NDC frustum for FOV=28°, 1440x900 & 1280x800):
 * - L0, L1, L1-OSB, L2-OSB, L2 all share ONE continuous campus world (smooth flight, zero hard cuts!)
 * - L3-OSB & L3 are the 2 symmetrical 4-deck exploded microscopes.
 */
export const CAMERA_PRESETS: Record<ZoomLevel, CameraPreset> = {
  L0: {
    position: [-1.5, 43.0, 75.0],
    target: [-1.5, 2.0, -3.8],
    label: '全景 · 分区架构大园区',
    subtitle: '北排 3 座广场（生态 / OSB 平台 / FSB 控制与制品）· 南排 Docker / Node A 双舱 / Node B',
  },
  L1: {
    position: [10.8, 18.8, 35.6],
    target: [-6.8, 3.0, 5.8],
    label: '宿主机 · Worker Node A 对称双舱',
    subtitle: '左舱 FSB Fastlet Pod #1 · 右舱 OSB 容器/Pool/快照舱 · 前置 5 DaemonSets 含 NodeAgent 三源线',
  },
  'L1-OSB': {
    position: [-10.7, 29.0, 35.0],
    target: [-10.7, 4.8, -14.6],
    label: 'OSB 平台 · 生态接入、总控与编排广场',
    subtitle: 'Plaza A 生态/客户端池 · Plaza B Server 总控/多租户金库/Redis&PG 总线/Ingress 唤醒/K8s Operator',
  },
  'L2-OSB': {
    position: [4.8, 9.6, 19.85],
    target: [-2.4, 2.85, 4.15],
    label: 'OSB 容器舱 · 纯 K8s 容器、Pool 与快照湾',
    subtitle: 'Node A 右半舱：镂空 Pool 预热槽 · 透视 Container Pod 4 舱 · image-committer / qemu-v1 快照湾',
  },
  'L3-OSB': {
    position: [0.0, 9.6, 29.2],
    target: [0, 0.85, 0],
    label: 'OSB 引擎显微 · execd × egress 双塔四层台',
    subtitle: '左塔 execd 多引擎/VFS/Launcher/eBPF · 右塔 egress DNS/nft/MITM 金库/扫描隔离',
  },
  L2: {
    position: [-3.8, 9.95, 19.65],
    target: [-11.35, 3.3, 4.25],
    label: 'FSB Fastlet · 高密度微虚机宿主舱',
    subtitle: 'Node A 左半舱：原子准入 · 外置 3D 水位液柱 · 防火墙与金库门 · 24/160 FCVM 刀片阵列',
  },
  L3: {
    position: [17.8, 9.4, 23.4],
    target: [0, 1.0, 0],
    label: 'FSB FCVM 显微 · 单台 MicroVM & OverlayBD 四层台',
    subtitle: 'sandbox-init/execd & DIMM RAM · VirtIO 子卡 · 细丝 Jailer/火焰核心 · 双轨存储底座',
  },
};

/** Helper to compute world position of any entity inside the unified campus world */
export function getWorldEntityAnchor(entityId: string): [number, number, number] {
  if (L0_CONTROL_BOXES[entityId]) {
    return L0_CONTROL_BOXES[entityId].pos;
  }
  if (L1_NODE_LOCAL_BOXES[entityId]) {
    const p = L1_NODE_LOCAL_BOXES[entityId].pos;
    return [NODE_A_ORIGIN[0] + p[0], NODE_A_ORIGIN[1] + p[1], NODE_A_ORIGIN[2] + p[2]];
  }
  if (L2_OSB_IN_POD_NODE_LOCAL[entityId]) {
    const p = L2_OSB_IN_POD_NODE_LOCAL[entityId];
    return [NODE_A_ORIGIN[0] + p[0], NODE_A_ORIGIN[1] + p[1], NODE_A_ORIGIN[2] + p[2]];
  }
  if (L2_FASTLET_LOCAL_BOXES[entityId]) {
    const p = L2_FASTLET_LOCAL_BOXES[entityId].pos;
    return [FASTLET_1_WORLD[0] + p[0], FASTLET_1_WORLD[1] + p[1], FASTLET_1_WORLD[2] + p[2]];
  }
  if (entityId === 'node-a') return [NODE_A_ORIGIN[0], 3.0, NODE_A_ORIGIN[2]];
  if (entityId === 'node-b') return [NODE_B_ORIGIN[0], 3.0, NODE_B_ORIGIN[2]];
  if (entityId === 'node-b-dart') return NODE_B_DART_ANTENNA_WORLD;
  if (entityId === 'node-b-fastlet') return [NODE_B_ORIGIN[0] - 2.0, 3.55, NODE_B_ORIGIN[2] - 1.55];
  return [-1.5, 2.5, -3.5];
}

/** Check whether an entity has a real physical anchor in the active stage without jumping to a microscope */
export function hasAnchorInLevel(entityId: string, level: ZoomLevel): boolean {
  if (isWorkbenchLevel(level)) return Boolean(getWorkbenchEntityAnchor(entityId, level));
  return Boolean(
    L0_CONTROL_BOXES[entityId] ||
      L1_NODE_LOCAL_BOXES[entityId] ||
      L2_OSB_IN_POD_NODE_LOCAL[entityId] ||
      L2_FASTLET_LOCAL_BOXES[entityId] ||
      entityId === 'node-a' ||
      entityId === 'node-b',
  );
}

/** Focus camera comfortably on any selected entity so user can orbit 360° around that exact module with context */
export function getEntityFocusCamera(
  entityId: string,
  level: ZoomLevel,
): { position: [number, number, number]; target: [number, number, number] } {
  if (isWorkbenchLevel(level)) {
    const t = getWorkbenchEntityAnchor(entityId, level) ?? [0, 0.7, 0];
    const d = level === 'L3-OSB' ? 13.0 : 10.6;
    return {
      target: t,
      position: [t[0] + d * 0.55, t[1] + d * 0.42, t[2] + d],
    };
  }
  const t = getWorldEntityAnchor(entityId);
  const dist =
    L2_FASTLET_LOCAL_BOXES[entityId] || L2_OSB_IN_POD_NODE_LOCAL[entityId]
      ? 7.2
      : L1_NODE_LOCAL_BOXES[entityId]
        ? 10.5
        : 13.5;
  return {
    target: t,
    position: [t[0] + dist * 0.68, t[1] + dist * 0.54, t[2] + dist * 0.9],
  };
}

/** CAD-style engineering presets (Top / Front / Side) computed for FOV=28° so 100% of each view fits cleanly */
export function getEngineeringViewCamera(
  view: 'top' | 'front' | 'side',
  level: ZoomLevel,
): { position: [number, number, number]; target: [number, number, number] } {
  if (level === 'L0') {
    const cx = -1.5;
    const cy = 2.2;
    const cz = -4.35;
    if (view === 'top') return { target: [cx, cy, cz], position: [cx, cy + 114, cz + 0.05] };
    if (view === 'front') return { target: [cx, cy + 1.0, cz], position: [cx, cy + 12, cz + 86] };
    return { target: [cx, cy + 1.0, cz], position: [cx + 88, cy + 14, cz] };
  }

  if (level === 'L1-OSB') {
    const [cx, cy, cz] = OSB_PLAZA_CENTER_WORLD;
    if (view === 'top') return { target: [cx, cy, cz], position: [cx, cy + 72, cz + 0.04] };
    if (view === 'front') return { target: [cx, cy + 0.4, cz], position: [cx, cy + 6.5, cz + 54] };
    return { target: [cx, cy + 0.4, cz], position: [cx + 52, cy + 7.5, cz] };
  }

  if (level === 'L1') {
    const [cx, , cz] = NODE_A_ORIGIN;
    const cy = 2.8;
    if (view === 'top') return { target: [cx, 2.2, cz], position: [cx, 44.0, cz + 0.05] };
    if (view === 'front') return { target: [cx, cy, cz], position: [cx, cy + 4.8, cz + 36.5] };
    return { target: [cx, cy, cz], position: [cx + 36, cy + 4.8, cz] };
  }

  if (level === 'L2') {
    const [cx, cy, cz] = FASTLET_1_WORLD;
    if (view === 'top') return { target: [cx, cy, cz], position: [cx, cy + 21.5, cz + 0.04] };
    if (view === 'front') return { target: [cx, cy, cz], position: [cx, cy + 2.2, cz + 18.0] };
    return { target: [cx, cy, cz], position: [cx + 18.0, cy + 2.2, cz] };
  }

  if (level === 'L2-OSB') {
    const [cx, cy, cz] = OSB_POD_BAY_WORLD;
    if (view === 'top') return { target: [cx, cy, cz], position: [cx, cy + 22.5, cz + 0.04] };
    if (view === 'front') return { target: [cx, cy, cz], position: [cx, cy + 2.4, cz + 19.0] };
    return { target: [cx, cy, cz], position: [cx + 19.0, cy + 2.4, cz] };
  }

  if (level === 'L3-OSB') {
    if (view === 'top') return { target: [0, 0.6, 0], position: [0, 34, 0.04] };
    if (view === 'front') return { target: [0, 0.8, 0], position: [0, 2.8, 31] };
    return { target: [0, 0.8, 0], position: [30, 2.8, 0] };
  }

  // L3 MicroVM Exploded Microscope
  if (view === 'top') return { target: [0, 0.5, 0], position: [0, 28.5, 0.04] };
  if (view === 'front') return { target: [0, 0.7, 0], position: [0, 2.5, 28] };
  return { target: [0, 0.7, 0], position: [28, 2.5, 0] };
}
