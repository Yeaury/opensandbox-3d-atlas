import type { CameraPreset, ZoomLevel } from '../schema/types';

/**
 * Frozen spatial contract matching plans/3d-architecture-twin-spec.md.
 * Centered symmetrically for the full-bleed 98% canvas viewport.
 */

export const NODE_A_ORIGIN: [number, number, number] = [-8.2, 0, 5.5];
export const NODE_B_ORIGIN: [number, number, number] = [8.2, 0, 5.5];

/** Local center of primary Fastlet Pod #1 inside Node A */
export const FASTLET_1_LOCAL: [number, number, number] = [-2.2, 3.6, -1.4];

/** World center of primary Fastlet Pod #1 */
export const FASTLET_1_WORLD: [number, number, number] = [
  NODE_A_ORIGIN[0] + FASTLET_1_LOCAL[0],
  NODE_A_ORIGIN[1] + FASTLET_1_LOCAL[1],
  NODE_A_ORIGIN[2] + FASTLET_1_LOCAL[2],
];

export interface BoxSpec {
  pos: [number, number, number];
  size: [number, number, number];
}

export const L0_CONTROL_BOXES: Record<string, BoxSpec> = {
  'sdk-clients': { pos: [-12.2, 4.9, -15.0], size: [4.8, 1.4, 2.2] },
  'osb-server': { pos: [-6.2, 5.2, -13.0], size: [5.2, 2.0, 3.6] },
  'osb-ingress': { pos: [-12.2, 4.9, -11.2], size: [4.8, 1.5, 2.6] },
  'k8s-apiserver': { pos: [0.0, 5.4, -13.2], size: [4.6, 2.4, 3.4] },
  'osb-k8s-operator': { pos: [0.0, 4.8, -9.8], size: [4.4, 1.2, 2.0] },
  'fsb-fastpath': { pos: [6.2, 5.2, -14.2], size: [5.2, 1.9, 2.8] },
  'fsb-reconcilers': { pos: [6.2, 4.9, -10.5], size: [5.2, 1.4, 2.6] },
  'artifact-registry': { pos: [12.2, 5.2, -12.5], size: [4.6, 2.2, 5.4] },
};

export const L1_NODE_LOCAL_BOXES: Record<string, BoxSpec> = {
  'host-kvm': { pos: [-4.6, 0.65, -2.2], size: [3.6, 0.9, 4.6] },
  'host-xfs-reflink': { pos: [0.0, 0.65, -2.2], size: [4.4, 0.9, 4.6] },
  'host-ublk-devices': { pos: [4.6, 0.65, -2.2], size: [3.6, 0.9, 4.6] },
  'host-net-stack': { pos: [0.0, 0.45, 2.8], size: [12.2, 0.5, 3.2] },
  'runtime-agent': { pos: [-4.4, 2.05, 3.1], size: [3.2, 1.1, 2.4] },
  'overlaybd-ublkd': { pos: [-1.1, 2.05, 3.1], size: [3.0, 1.1, 2.4] },
  'dart-p2p': { pos: [2.1, 2.05, 3.1], size: [2.8, 1.1, 2.4] },
  'node-janitor': { pos: [5.0, 2.05, 3.1], size: [2.4, 1.1, 2.4] },
  'fastlet-pod-1': { pos: FASTLET_1_LOCAL, size: [7.6, 4.2, 5.8] },
  'fastlet-pod-2': { pos: [4.2, 2.8, -2.6], size: [4.0, 2.6, 3.0] },
  'container-sandbox-pod': { pos: [4.2, 2.8, 0.4], size: [4.0, 2.6, 2.4] },
};

export const L2_FASTLET_LOCAL_BOXES: Record<string, BoxSpec> = {
  'fastlet-core': { pos: [-2.3, 0.9, -1.2], size: [2.1, 1.6, 2.8] },
  'podcgroup-reclaimer': { pos: [-2.3, -0.9, -1.2], size: [2.1, 1.6, 2.8] },
  'fastlet-proxy': { pos: [-2.3, 0.9, 1.5], size: [2.1, 1.4, 2.0] },
  'shared-egress': { pos: [-2.3, -0.9, 1.5], size: [2.1, 1.5, 2.0] },
  'prewarmed-net-slots': { pos: [1.4, -1.65, 0.0], size: [4.0, 0.45, 5.0] },
  'fcvm-rack': { pos: [1.4, 0.25, 0.0], size: [4.0, 3.1, 4.8] },
};

export const L3_DECK_Y = {
  guestUserspace: 4.2,
  guestKernel: 2.0,
  vmmJailer: -0.3,
  storageNetwork: -3.1,
} as const;

/** L3 exploded stage component anchors for F-key pivot focusing */
export const L3_ENTITY_ANCHORS: Record<string, [number, number, number]> = {
  'guest-execd': [-2.7, 4.95, 0],
  'guest-kernel-virtio': [0, 2.58, 0],
  'jailer-cage': [-1.5, 0.48, 0],
  'firecracker-vmm': [-1.7, 0.42, 0],
  'podcgroup-reclaimer': [3.0, 0.55, 0],
  'overlaybd-ublkd': [-2.8, -2.25, -0.6],
  'host-ublk-devices': [-2.8, -2.55, 2.35],
  'dart-p2p': [-0.5, -2.55, 2.35],
  'host-xfs-reflink': [2.7, -2.55, -1.1],
  'prewarmed-net-slots': [2.7, -2.55, 1.8],
};

export const CAMERA_PRESETS: Record<ZoomLevel, CameraPreset> = {
  L0: {
    position: [0, 27.5, 42.0],
    target: [0, 2.0, -2.2],
    label: 'L0 · 集群与控制面全景',
    subtitle: 'OSB 控制面 · FSB FastPath/Reconcilers · 双节点 DART P2P 拓扑',
  },
  L1: {
    position: [NODE_A_ORIGIN[0] + 12.6, 13.0, NODE_A_ORIGIN[2] + 18.6],
    target: [NODE_A_ORIGIN[0], 2.4, NODE_A_ORIGIN[2] + 0.1],
    label: 'L1 · 裸金属宿主机 X 光剖面',
    subtitle: 'KVM / XFS Reflink / ublk 底座 · firecracker-runtime DaemonSet · Fastlet & Container Pods',
  },
  L2: {
    position: [FASTLET_1_WORLD[0] + 8.4, FASTLET_1_WORLD[1] + 6.0, FASTLET_1_WORLD[2] + 11.2],
    target: [FASTLET_1_WORLD[0], FASTLET_1_WORLD[1] + 0.1, FASTLET_1_WORLD[2]],
    label: 'L2 · Fastlet Pod 内部解剖',
    subtitle: '原子准入 · podcgroup & L1 软回收 · Shared Egress · 高密度 FCVM 刀片阵列',
  },
  L3: {
    position: [15.0, 7.2, 18.5],
    target: [0, 0.5, 0],
    label: 'L3 · 单台 FCVM & OverlayBD 显微爆炸台',
    subtitle: 'Guest Execd & 内存分区 · VirtIO 内核 · Jailer/Balloon · OverlayBD/ublk/XFS Reflink',
  },
};

/** Helper to compute world position of any L0/L1/L2 entity for continuous flow pipes */
export function getWorldEntityAnchor(entityId: string): [number, number, number] {
  if (L0_CONTROL_BOXES[entityId]) {
    return L0_CONTROL_BOXES[entityId].pos;
  }
  if (L1_NODE_LOCAL_BOXES[entityId]) {
    const p = L1_NODE_LOCAL_BOXES[entityId].pos;
    return [NODE_A_ORIGIN[0] + p[0], NODE_A_ORIGIN[1] + p[1], NODE_A_ORIGIN[2] + p[2]];
  }
  if (L2_FASTLET_LOCAL_BOXES[entityId]) {
    const p = L2_FASTLET_LOCAL_BOXES[entityId].pos;
    return [FASTLET_1_WORLD[0] + p[0], FASTLET_1_WORLD[1] + p[1], FASTLET_1_WORLD[2] + p[2]];
  }
  if (entityId === 'node-a') return [NODE_A_ORIGIN[0], 2.5, NODE_A_ORIGIN[2]];
  if (entityId === 'node-b') return [NODE_B_ORIGIN[0], 2.5, NODE_B_ORIGIN[2]];
  if (entityId === 'node-b-dart') return [NODE_B_ORIGIN[0] - 2.1, 2.05, NODE_B_ORIGIN[2] + 3.1];
  if (entityId === 'node-b-fastlet') return [NODE_B_ORIGIN[0] - 1.5, 3.4, NODE_B_ORIGIN[2] - 1.2];
  return [0, 2, 0];
}

/** Focus camera tightly on any selected entity so user can orbit 360° around that exact module */
export function getEntityFocusCamera(
  entityId: string,
  level: ZoomLevel,
): { position: [number, number, number]; target: [number, number, number] } {
  if (level === 'L3') {
    const t = L3_ENTITY_ANCHORS[entityId] ?? [0, 0.5, 0];
    return {
      target: t,
      position: [t[0] + 6.4, t[1] + 3.2, t[2] + 7.6],
    };
  }
  const t = getWorldEntityAnchor(entityId);
  const dist = level === 'L0' ? 11.5 : level === 'L1' ? 8.2 : 5.8;
  return {
    target: t,
    position: [t[0] + dist * 0.72, t[1] + dist * 0.52, t[2] + dist * 0.85],
  };
}

/** CAD-style engineering presets (Top / Front / Side) computed for FOV=28° so 100% of each level fits cleanly */
export function getEngineeringViewCamera(
  view: 'top' | 'front' | 'side',
  level: ZoomLevel,
): { position: [number, number, number]; target: [number, number, number] } {
  if (level === 'L0') {
    // Full L0 cluster spans X:[-15, +15] (30u), Z:[-17.1, +10.8] (27.9u), center Z = -3.15
    const cx = 0;
    const cy = 2.2;
    const cz = -3.15;
    if (view === 'top') return { target: [cx, cy, cz], position: [cx, cy + 74, cz + 0.05] };
    if (view === 'front') return { target: [cx, cy + 0.8, cz], position: [cx, cy + 10, cz + 56] };
    return { target: [cx, cy + 0.8, cz], position: [cx + 62, cy + 11, cz] };
  }

  if (level === 'L1') {
    // Worker Node A spans 13.6 x 6.8 x 10.6 centered at NODE_A_ORIGIN
    const [cx, , cz] = NODE_A_ORIGIN;
    const cy = 2.6;
    if (view === 'top') return { target: [cx, 2.0, cz], position: [cx, 35.5, cz + 0.05] };
    if (view === 'front') return { target: [cx, cy, cz], position: [cx, cy + 4.2, cz + 29] };
    return { target: [cx, cy, cz], position: [cx + 28, cy + 4.2, cz] };
  }

  if (level === 'L2') {
    // Fastlet Pod #1 spans 7.6 x 4.2 x 5.8 centered at FASTLET_1_WORLD
    const [cx, cy, cz] = FASTLET_1_WORLD;
    if (view === 'top') return { target: [cx, cy, cz], position: [cx, cy + 20.5, cz + 0.04] };
    if (view === 'front') return { target: [cx, cy, cz], position: [cx, cy + 2.2, cz + 17.5] };
    return { target: [cx, cy, cz], position: [cx + 17.5, cy + 2.2, cz] };
  }

  // L3 MicroVM Exploded Stage spans 11.6 x 10.2 x 7.2 centered around [0, 0.7, 0]
  if (view === 'top') return { target: [0, 0.5, 0], position: [0, 28.5, 0.04] };
  if (view === 'front') return { target: [0, 0.7, 0], position: [0, 2.5, 28] };
  return { target: [0, 0.7, 0], position: [28, 2.5, 0] };
}
