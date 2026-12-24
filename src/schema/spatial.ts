import type { CameraPreset, ZoomLevel } from '../schema/types';

/**
 * Spatial contract calibrated via AABB verification (Review #01 fixes V-01..V-07, O-01):
 * - All L0 control blocks sit flush on the North Deck top surface (y = 4.025).
 * - All L1 front DaemonSet blocks (including osb-nodeagent) sit flush on a supported Glass Mezzanine (y = 1.45).
 * - L2 Fastlet Pod places PodCgroup Reclaimer & 3D WatermarkGauge in unobstructed front viewing bays.
 * - L3 Deck 1 cleanly separates OCI/OverlayBD (left) and Native S3 DART + XFS Reflink (right-rear).
 */

export const NODE_A_ORIGIN: [number, number, number] = [-8.2, 0, 5.5];
export const NODE_B_ORIGIN: [number, number, number] = [8.2, 0, 5.5];
/** West standalone host bay showing OpenSandbox zero-K8s / zero-FSB Docker mode (compact v3 framing) */
export const DOCKER_BAY_ORIGIN: [number, number, number] = [-19.2, 1.5, -1.8];

export function isWorkbenchLevel(level: ZoomLevel): boolean {
  return level === 'L1-OSB' || level === 'L2-OSB' || level === 'L3-OSB' || level === 'L3';
}

/** Local center of primary Fastlet Pod #1 inside Node A */
export const FASTLET_1_LOCAL: [number, number, number] = [-2.2, 3.55, -1.4];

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

/** L0 North Control Deck top surface = 3.8 + 0.45 / 2 = 4.025; every block sits flush at y_bottom = 4.025 */
export const L0_DECK_TOP_Y = 4.025;

export const L0_CONTROL_BOXES: Record<string, BoxSpec> = {
  'sdk-clients': { pos: [-12.4, L0_DECK_TOP_Y + 0.7, -15.2], size: [4.6, 1.4, 2.2] },
  'osb-ingress': { pos: [-12.4, L0_DECK_TOP_Y + 0.7, -12.4], size: [4.6, 1.4, 2.2] },
  'fsb-sandbox-proxy': { pos: [-12.4, L0_DECK_TOP_Y + 0.65, -9.6], size: [4.6, 1.3, 2.2] },
  'osb-server': { pos: [-6.4, L0_DECK_TOP_Y + 1.0, -13.0], size: [5.0, 2.0, 3.8] },
  'k8s-apiserver': { pos: [0.0, L0_DECK_TOP_Y + 1.15, -13.6], size: [4.6, 2.3, 3.4] },
  'osb-k8s-operator': { pos: [0.0, L0_DECK_TOP_Y + 0.65, -9.8], size: [4.4, 1.3, 2.2] },
  'fsb-fastpath': { pos: [6.4, L0_DECK_TOP_Y + 0.95, -14.3], size: [5.0, 1.9, 2.8] },
  'fsb-reconcilers': { pos: [6.4, L0_DECK_TOP_Y + 0.7, -10.4], size: [5.0, 1.4, 2.6] },
  'artifact-registry': { pos: [12.4, L0_DECK_TOP_Y + 1.1, -12.5], size: [4.6, 2.2, 5.4] },
  'osb-docker-runtime': { pos: [-19.2, 2.55, -1.8], size: [4.8, 1.65, 5.8] },
};

/** L1 DaemonSet mezzanine top surface = 1.45; all 5 node daemons sit flush on it */
export const L1_MEZZANINE_TOP_Y = 1.45;

export const L1_NODE_LOCAL_BOXES: Record<string, BoxSpec> = {
  'host-kvm': { pos: [-4.6, 0.5, -2.2], size: [3.6, 0.8, 4.6] },
  'host-xfs-reflink': { pos: [0.0, 0.5, -2.2], size: [4.4, 0.8, 4.6] },
  'host-ublk-devices': { pos: [4.6, 0.5, -2.2], size: [3.6, 0.8, 4.6] },
  'host-net-stack': { pos: [0.0, 0.35, 3.0], size: [12.6, 0.5, 3.4] },
  'runtime-agent': { pos: [-4.95, L1_MEZZANINE_TOP_Y + 0.525, 3.1], size: [2.3, 1.05, 2.2] },
  'overlaybd-ublkd': { pos: [-2.45, L1_MEZZANINE_TOP_Y + 0.525, 3.1], size: [2.3, 1.05, 2.2] },
  'dart-p2p': { pos: [0.05, L1_MEZZANINE_TOP_Y + 0.525, 3.1], size: [2.3, 1.05, 2.2] },
  'osb-nodeagent': { pos: [2.55, L1_MEZZANINE_TOP_Y + 0.525, 3.1], size: [2.3, 1.05, 2.2] },
  'node-janitor': { pos: [4.95, L1_MEZZANINE_TOP_Y + 0.525, 3.1], size: [2.1, 1.05, 2.2] },
  'fastlet-pod-1': { pos: FASTLET_1_LOCAL, size: [7.6, 4.2, 5.8] },
  'fastlet-pod-2': { pos: [4.2, 2.75, -2.7], size: [4.0, 2.6, 2.8] },
  'container-sandbox-pod': { pos: [4.2, 2.75, 0.35], size: [4.0, 2.6, 2.5] },
};

/** L1 DART P2P microwave ring antenna tip (local to Node A / mirrored on Node B) for exact inter-node arc anchoring */
export const L1_DART_ANTENNA_TIP_LOCAL: [number, number, number] = [0.05, 3.12, 3.1];
export const NODE_A_DART_ANTENNA_WORLD: [number, number, number] = [
  NODE_A_ORIGIN[0] + L1_DART_ANTENNA_TIP_LOCAL[0],
  NODE_A_ORIGIN[1] + L1_DART_ANTENNA_TIP_LOCAL[1],
  NODE_A_ORIGIN[2] + L1_DART_ANTENNA_TIP_LOCAL[2],
];
export const NODE_B_DART_ANTENNA_LOCAL: [number, number, number] = [-0.05, 3.12, 3.1];
export const NODE_B_DART_ANTENNA_WORLD: [number, number, number] = [
  NODE_B_ORIGIN[0] + NODE_B_DART_ANTENNA_LOCAL[0],
  NODE_B_ORIGIN[1] + NODE_B_DART_ANTENNA_LOCAL[1],
  NODE_B_ORIGIN[2] + NODE_B_DART_ANTENNA_LOCAL[2],
];

/**
 * L2 Fastlet Pod #1 layout (V-03 fix):
 * Front-facing stepped terrace puts podcgroup-reclaimer (front-top-left), shared-egress Firewall+Vault (front-bottom-left),
 * and the external 3D WatermarkGauge (front-center open gallery at [-0.82, -0.05, +2.32]) 100% unobstructed from L2 camera!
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

/** L3 exploded stage component anchors for F-key pivot focusing */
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

/** L1-OSB Platform Control Plane, State Bus & Intelligent Gateway Workbench anchors */
export const L1_OSB_ENTITY_ANCHORS: Record<string, [number, number, number]> = {
  'osb-ecosystem-gateways': [-7.3, -0.48, -2.55],
  'osb-client-pool': [-7.3, -0.58, 2.45],
  'osb-server': [0.0, -0.18, -2.65],
  'osb-tenant-vault-cp': [-1.7, -0.58, 2.35],
  'osb-state-bus': [1.7, -0.58, 2.35],
  'osb-ingress': [7.3, -0.33, -2.55],
  'osb-nodeagent': [7.3, -0.58, 2.45],
};

/** L2-OSB Pure K8s Container & Pre-warmed Pool Workbench anchors (single K8s scale, zero Docker contrast brick) */
export const L2_OSB_ENTITY_ANCHORS: Record<string, [number, number, number]> = {
  'osb-k8s-pool': [-6.4, 0.22, 0.55],
  'osb-k8s-operator': [-6.4, 3.08, -3.6],
  'container-sandbox-pod': [0.0, 0.67, 0.35],
  'guest-execd': [-1.25, 0.15, -0.2],
  'osb-task-executor': [1.25, 0.15, -0.2],
  'osb-sidecar-egress': [0.0, -0.41, 2.07],
  'osb-k8s-snapshot': [6.4, 0.22, 0.55],
  'artifact-registry': [6.4, 3.23, -3.6],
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
  if (level === 'L1-OSB') return L1_OSB_ENTITY_ANCHORS[entityId] ?? null;
  if (level === 'L2-OSB') return L2_OSB_ENTITY_ANCHORS[entityId] ?? null;
  if (level === 'L3-OSB') return L3_OSB_ENTITY_ANCHORS[entityId] ?? null;
  return null;
}

/** Camera presets calibrated so 100% of labels stay comfortably inside the HUD safe zone at 1440x900 & 1280x800 */
export const CAMERA_PRESETS: Record<ZoomLevel, CameraPreset> = {
  L0: {
    position: [-1.2, 30.8, 47.4],
    target: [-1.2, 2.0, -2.5],
    label: 'L0 · 集群与三路运行时全景',
    subtitle: 'OSB 三路分发（Docker 单机 / 纯 K8s 容器池 / FSB FastPath）· 双节点 DART P2P 拓扑',
  },
  L1: {
    position: [NODE_A_ORIGIN[0] + 14.5, 15.2, NODE_A_ORIGIN[2] + 22.0],
    target: [NODE_A_ORIGIN[0], 2.7, NODE_A_ORIGIN[2] + 0.2],
    label: 'L1 · 裸金属宿主机 X 光剖面',
    subtitle: 'KVM / XFS / ublk 底座 · firecracker-runtime & NodeAgent · Fastlet & Container Pods',
  },
  'L1-OSB': {
    position: [0.4, 14.2, 27.6],
    target: [0, 0.45, -0.1],
    label: 'OSB · 平台总控、状态总线与智能网关',
    subtitle: 'Console/E2B/MCP · 客户端 Redis Pool · 多租户/Vault · PG/Redis 总线 · Ingress 唤醒 · NodeAgent',
  },
  'L2-OSB': {
    position: [0.5, 12.6, 25.2],
    target: [0, 0.65, -0.3],
    label: 'OSB · 纯 K8s 容器与 Pool 预热池剖面',
    subtitle: '零 FSB 路线：镂空 Pool 预热池 · 透视 Container Pod · image-committer / qemu-v1 快照 · 落地龙门',
  },
  'L3-OSB': {
    position: [0.0, 9.6, 29.2],
    target: [0, 0.85, 0],
    label: 'OSB · execd × egress 双塔四层显微台',
    subtitle: '左塔 execd 多引擎/VFS/Launcher/eBPF · 右塔 egress DNS/nft/MITM 金库/扫描隔离',
  },
  L2: {
    position: [FASTLET_1_WORLD[0] + 6.4, FASTLET_1_WORLD[1] + 5.8, FASTLET_1_WORLD[2] + 12.8],
    target: [FASTLET_1_WORLD[0] - 0.15, FASTLET_1_WORLD[1] + 0.05, FASTLET_1_WORLD[2] + 0.3],
    label: 'L2 · Fastlet Pod 内部解剖',
    subtitle: '原子准入 · 外置 3D 水位液柱 · 防火墙与金库门 · 高密度 FCVM 刀片阵列',
  },
  L3: {
    position: [17.8, 9.4, 23.4],
    target: [0, 1.0, 0],
    label: 'L3 · 单台 FCVM & OverlayBD 显微爆炸台',
    subtitle: 'sandbox-init/execd & DIMM RAM · VirtIO 子卡 · 细丝 Jailer/火焰核心 · 双轨存储底座',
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
  if (entityId === 'node-b-dart') return NODE_B_DART_ANTENNA_WORLD;
  if (entityId === 'node-b-fastlet') return [NODE_B_ORIGIN[0] - 1.5, 3.4, NODE_B_ORIGIN[2] - 1.2];
  return [0, 2, 0];
}

/** Check whether an entity can be focused directly within the active level without forcing a level jump */
export function hasAnchorInLevel(entityId: string, level: ZoomLevel): boolean {
  if (isWorkbenchLevel(level)) return Boolean(getWorkbenchEntityAnchor(entityId, level));
  return Boolean(
    L0_CONTROL_BOXES[entityId] ||
      L1_NODE_LOCAL_BOXES[entityId] ||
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
    const d = level === 'L3-OSB' ? 13.0 : level === 'L1-OSB' ? 12.2 : level === 'L2-OSB' ? 11.8 : 10.6;
    return {
      target: t,
      position: [t[0] + d * 0.55, t[1] + d * 0.42, t[2] + d],
    };
  }
  const t = getWorldEntityAnchor(entityId);
  const dist = level === 'L0' ? 13.5 : level === 'L1' ? 10.0 : 7.4;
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
    const cx = -1.2;
    const cy = 2.2;
    const cz = -3.15;
    if (view === 'top') return { target: [cx, cy, cz], position: [cx, cy + 82, cz + 0.05] };
    if (view === 'front') return { target: [cx, cy + 0.8, cz], position: [cx, cy + 10, cz + 60] };
    return { target: [cx, cy + 0.8, cz], position: [cx + 66, cy + 11, cz] };
  }

  if (level === 'L1') {
    const [cx, , cz] = NODE_A_ORIGIN;
    const cy = 2.6;
    if (view === 'top') return { target: [cx, 2.0, cz], position: [cx, 35.5, cz + 0.05] };
    if (view === 'front') return { target: [cx, cy, cz], position: [cx, cy + 4.2, cz + 29] };
    return { target: [cx, cy, cz], position: [cx + 28, cy + 4.2, cz] };
  }

  if (level === 'L2') {
    const [cx, cy, cz] = FASTLET_1_WORLD;
    if (view === 'top') return { target: [cx, cy, cz], position: [cx, cy + 20.5, cz + 0.04] };
    if (view === 'front') return { target: [cx, cy, cz], position: [cx, cy + 2.2, cz + 17.5] };
    return { target: [cx, cy, cz], position: [cx + 17.5, cy + 2.2, cz] };
  }

  if (level === 'L1-OSB') {
    if (view === 'top') return { target: [0, 0.2, 0], position: [0, 38.5, 0.04] };
    if (view === 'front') return { target: [0, 0.4, 0], position: [0, 3.6, 31] };
    return { target: [0, 0.4, 0], position: [31, 3.6, 0] };
  }

  if (level === 'L2-OSB') {
    if (view === 'top') return { target: [0, 0.5, -0.4], position: [0, 36.5, -0.36] };
    if (view === 'front') return { target: [0, 0.7, -0.4], position: [0, 3.4, 29.5] };
    return { target: [0, 0.7, -0.4], position: [29.5, 3.4, -0.4] };
  }

  if (level === 'L3-OSB') {
    if (view === 'top') return { target: [0, 0.6, 0], position: [0, 34, 0.04] };
    if (view === 'front') return { target: [0, 0.8, 0], position: [0, 2.8, 31] };
    return { target: [0, 0.8, 0], position: [30, 2.8, 0] };
  }

  // L3 MicroVM Exploded Stage
  if (view === 'top') return { target: [0, 0.5, 0], position: [0, 28.5, 0.04] };
  if (view === 'front') return { target: [0, 0.7, 0], position: [0, 2.5, 28] };
  return { target: [0, 0.7, 0], position: [28, 2.5, 0] };
}
