import type { ArchConnection, ArchEntity, DomainManifest, ZoomLevel } from '../schema/types';
import fsbControlplane from './domains/fsb-controlplane.json';
import fsbFastlet from './domains/fsb-fastlet.json';
import fsbRuntimeStorage from './domains/fsb-runtime-storage.json';
import osbPlatform from './domains/osb-platform.json';
import crossDomainConnections from './cross-domain-connections.json';

export const DOMAIN_MANIFESTS: DomainManifest[] = [
  osbPlatform as DomainManifest,
  fsbControlplane as DomainManifest,
  fsbFastlet as DomainManifest,
  fsbRuntimeStorage as DomainManifest,
];

// Structural alias mapping so clicking outer shells or visual bays opens the best matching verified entity
const ENTITY_ALIASES: Record<string, string> = {
  'node-a': 'runtime-agent',
  'node-b': 'dart-p2p',
  'fastlet-pod-1': 'fastlet-core',
  'fastlet-pod-2': 'fastlet-core',
  'fcvm-rack': 'firecracker-vmm',
};

const entityMap = new Map<string, ArchEntity>();
const allEntities: ArchEntity[] = [];
const allConnections: ArchConnection[] = [];

for (const manifest of DOMAIN_MANIFESTS) {
  for (const entity of manifest.entities) {
    entityMap.set(entity.id, entity);
    allEntities.push(entity);
  }
  for (const conn of manifest.connections) {
    allConnections.push(conn);
  }
}

for (const conn of crossDomainConnections as ArchConnection[]) {
  allConnections.push(conn);
}

export const ALL_ENTITIES: ArchEntity[] = allEntities;
export const ALL_CONNECTIONS: ArchConnection[] = allConnections;

export const TOTAL_SOURCE_ANCHORS: number = allEntities.reduce(
  (sum, e) => sum + e.sourceAnchors.length,
  0,
);

export function getEntityById(id: string | null): ArchEntity | null {
  if (!id) return null;
  const direct = entityMap.get(id);
  if (direct) return direct;
  const alias = ENTITY_ALIASES[id];
  return alias ? (entityMap.get(alias) ?? null) : null;
}

export function getConnectionsForEntity(id: string): ArchConnection[] {
  const canonical = ENTITY_ALIASES[id] ?? id;
  return allConnections.filter((c) => c.from === canonical || c.to === canonical);
}

export function getEntitiesByLayer(layer: ZoomLevel): ArchEntity[] {
  return allEntities.filter((e) => e.layer === layer);
}
