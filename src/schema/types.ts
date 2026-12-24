export type ZoomLevel = 'L0' | 'L1' | 'L1-OSB' | 'L2-OSB' | 'L3-OSB' | 'L2' | 'L3';

export type ThemeMode = 'dark' | 'light';

export type EntityCategory =
  | 'control'
  | 'dataplane'
  | 'fastlet'
  | 'vm'
  | 'storage'
  | 'memory'
  | 'network'
  | 'security';

export type RepoName = 'OpenSandbox' | 'fast-sandbox';

export interface SourceAnchor {
  repo: RepoName;
  path: string;
  symbol?: string;
  note: string;
}

export interface MetricBadge {
  label: string;
  value: string;
}

export interface ArchEntity {
  id: string;
  title: string;
  subtitle: string;
  layer: ZoomLevel;
  category: EntityCategory;
  summary: string;
  mechanisms: string[];
  metrics: MetricBadge[];
  sourceAnchors: SourceAnchor[];
  proposals: string[];
}

export interface ArchConnection {
  id: string;
  from: string;
  to: string;
  protocol: string;
  category: EntityCategory;
  label: string;
  detail: string;
}

export interface DomainManifest {
  domainId: 'fsb-controlplane' | 'fsb-fastlet' | 'fsb-runtime-storage' | 'osb-platform';
  repo: RepoName;
  entities: ArchEntity[];
  connections: ArchConnection[];
}

export type ScenarioId =
  | 'create-fastpath'
  | 'overlaybd-dart-pull'
  | 'l1-soft-reclaim'
  | 'pause-resume-rootfs'
  | 'egress-credential-vault'
  | 'osb-platform-wake-observe'
  | 'osb-pool-wake-container'
  | 'osb-execd-egress-defense';

export interface ScenarioStep {
  id: string;
  title: string;
  layer: ZoomLevel;
  durationSec: number;
  description: string;
  detail: string;
  activeEntities: string[];
  activeFlows: string[];
  focusEntity?: string;
  cameraPreset?: {
    position: [number, number, number];
    target: [number, number, number];
  };
  memoryWatermarkPct?: number;
  balloonInflateRatio?: number;
  dirtyBlocksMode?: 'full' | 'rootfs-only' | 'none';
  egressVerdict?: 'allow' | 'deny' | 'vault-inject' | 'none';
}

export interface ScenarioDefinition {
  id: ScenarioId;
  title: string;
  subtitle: string;
  badge: string;
  summary: string;
  steps: ScenarioStep[];
}

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
  label: string;
  subtitle: string;
}

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}
