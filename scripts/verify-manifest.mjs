#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const domainsDir = path.join(repoRoot, 'src', 'data', 'domains');

const REPO_ROOTS = {
  OpenSandbox: process.env.OSB_REPO_DIR || path.resolve(repoRoot, '..', 'OpenSandbox'),
  'fast-sandbox': process.env.FSB_REPO_DIR || path.resolve(repoRoot, '..', 'fast-sandbox'),
};

if (!fs.existsSync(domainsDir)) {
  console.error(`[FAIL] Domains directory not found: ${domainsDir}`);
  process.exit(1);
}

const files = fs.readdirSync(domainsDir).filter((f) => f.endsWith('.json')).sort();
if (files.length === 0) {
  console.error('[FAIL] No domain JSON files found under src/data/domains/');
  process.exit(1);
}

for (const [name, dir] of Object.entries(REPO_ROOTS)) {
  if (!fs.existsSync(dir)) {
    console.error(`[FAIL] Local sibling repository '${name}' not found at: ${dir}`);
    console.error(`       Set OSB_REPO_DIR / FSB_REPO_DIR or place repos side-by-side.`);
    process.exit(1);
  }
}

const seenEntityIds = new Set();
let totalEntities = 0;
let totalAnchors = 0;
let missingAnchors = 0;
let duplicateIds = 0;
let totalConnections = 0;

for (const file of files) {
  const fullPath = path.join(domainsDir, file);
  const manifest = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const entities = manifest.entities ?? [];
  const connections = manifest.connections ?? [];
  totalConnections += connections.length;

  console.log(`\n=== ${file} (${manifest.domainId} / ${manifest.repo}) ===`);
  console.log(`  Entities: ${entities.length}, Connections: ${connections.length}`);

  for (const entity of entities) {
    totalEntities++;
    if (seenEntityIds.has(entity.id)) {
      console.error(`  [DUP] Duplicate entity id: ${entity.id}`);
      duplicateIds++;
    }
    seenEntityIds.add(entity.id);

    const anchors = entity.sourceAnchors ?? [];
    for (const anchor of anchors) {
      totalAnchors++;
      const targetRoot = REPO_ROOTS[anchor.repo];
      if (!targetRoot) {
        console.error(`  [ERR] Unknown repo '${anchor.repo}' on entity '${entity.id}'`);
        missingAnchors++;
        continue;
      }
      const target = path.join(targetRoot, anchor.path);
      if (!fs.existsSync(target)) {
        console.error(`  [MISSING] ${entity.id} -> ${anchor.repo}:${anchor.path}`);
        missingAnchors++;
      }
    }
  }
}

console.log('\n=== Verification Summary ===');
console.log(`Domains:     ${files.length}`);
console.log(`Entities:    ${totalEntities}`);
console.log(`Connections: ${totalConnections}`);
console.log(`Anchors:     ${totalAnchors} (${totalAnchors - missingAnchors} verified, ${missingAnchors} missing)`);

if (duplicateIds > 0 || missingAnchors > 0) {
  console.error('\n[FAIL] Manifest verification failed.');
  process.exit(1);
}
console.log('\n[PASS] All source anchors exist in real OSB/FSB repositories!');
