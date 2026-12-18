#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const domainsDir = path.join(repoRoot, 'src', 'data', 'domains');
const crossEdgesPath = path.join(repoRoot, 'src', 'data', 'cross-domain-connections.json');
const scenariosPath = path.join(repoRoot, 'src', 'data', 'scenarios.ts');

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
    console.error('       Set OSB_REPO_DIR / FSB_REPO_DIR or place repos side-by-side.');
    process.exit(1);
  }
}

/**
 * Extract code identifiers to verify inside source files from anchor.symbol strings such as:
 *   "Manager.Reconcile" -> ["Manager", "Reconcile"]
 *   "cli / BannerGroup" -> ["cli", "BannerGroup"]
 *   "p2p.dart" -> ["dart"]
 * Skips prose descriptions (e.g., "OpenAPI 3.1 Lifecycle Spec") and package/json names.
 */
function extractVerifiableTokens(symbol, filePath) {
  if (!symbol || typeof symbol !== 'string') return [];
  const ext = path.extname(filePath).toLowerCase();
  // Only run strict identifier checks on code files (.go, .py, .sh, .ts, .tsx, .yaml, .yml)
  if (ext === '.json') return [];
  if (/openapi|spec/i.test(symbol)) return [];

  const tokens = [];
  for (const part of symbol.split('/')) {
    const cleaned = part.trim().replace(/\([^)]*\)/g, '').trim();
    if (!cleaned || /\s/.test(cleaned)) continue;
    // Dotted receiver.Method -> check the last identifier (method/field) and receiver when non-trivial
    const segs = cleaned.split('.').map((s) => s.trim()).filter(Boolean);
    for (const seg of segs) {
      if (/^[A-Za-z_][A-Za-z0-9_]{1,}$/.test(seg)) {
        tokens.push(seg);
      }
    }
  }
  return [...new Set(tokens)];
}

const seenEntityIds = new Set();
const allConnections = [];
const fileCache = new Map();

let totalEntities = 0;
let totalAnchors = 0;
let missingAnchors = 0;
let missingSymbols = 0;
let duplicateIds = 0;

function readCached(absPath) {
  if (!fileCache.has(absPath)) {
    fileCache.set(absPath, fs.readFileSync(absPath, 'utf8'));
  }
  return fileCache.get(absPath);
}

for (const file of files) {
  const fullPath = path.join(domainsDir, file);
  const manifest = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const entities = manifest.entities ?? [];
  const connections = manifest.connections ?? [];
  allConnections.push(...connections);

  console.log(`\n=== ${file} (${manifest.domainId} / ${manifest.repo}) ===`);
  console.log(`  Entities: ${entities.length}, Internal Connections: ${connections.length}`);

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
        console.error(`  [MISSING FILE] ${entity.id} -> ${anchor.repo}:${anchor.path}`);
        missingAnchors++;
        continue;
      }
      const tokens = extractVerifiableTokens(anchor.symbol, anchor.path);
      if (tokens.length > 0) {
        const content = readCached(target);
        for (const tok of tokens) {
          const re = new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
          if (!re.test(content)) {
            console.error(
              `  [MISSING SYMBOL] ${entity.id} -> ${anchor.repo}:${anchor.path} :: token '${tok}' not found (from '${anchor.symbol}')`,
            );
            missingSymbols++;
          }
        }
      }
    }
  }
}

// Cross-domain connections
let crossCount = 0;
if (fs.existsSync(crossEdgesPath)) {
  const crossEdges = JSON.parse(fs.readFileSync(crossEdgesPath, 'utf8'));
  crossCount = crossEdges.length;
  allConnections.push(...crossEdges);
}

// Validate connection endpoints and single connected component
let invalidEdges = 0;
const adj = new Map();
for (const id of seenEntityIds) adj.set(id, new Set());

for (const conn of allConnections) {
  if (!seenEntityIds.has(conn.from) || !seenEntityIds.has(conn.to)) {
    console.error(`  [BAD EDGE] ${conn.id}: ${conn.from} -> ${conn.to} (unknown entity ID)`);
    invalidEdges++;
    continue;
  }
  adj.get(conn.from).add(conn.to);
  adj.get(conn.to).add(conn.from);
}

// BFS connected component check
const visited = new Set();
let components = 0;
for (const id of seenEntityIds) {
  if (visited.has(id)) continue;
  components++;
  const q = [id];
  visited.add(id);
  while (q.length > 0) {
    const cur = q.shift();
    for (const next of adj.get(cur)) {
      if (!visited.has(next)) {
        visited.add(next);
        q.push(next);
      }
    }
  }
}

// Validate scenario entity references
const structuralAliases = new Set(['node-a', 'node-b', 'fastlet-pod-1', 'fastlet-pod-2', 'fcvm-rack']);
let invalidScenarioRefs = 0;
if (fs.existsSync(scenariosPath)) {
  const src = fs.readFileSync(scenariosPath, 'utf8');
  for (const m of src.matchAll(/focusEntity:\s*'([^']+)'/g)) {
    if (!seenEntityIds.has(m[1]) && !structuralAliases.has(m[1])) {
      console.error(`  [BAD SCENARIO FOCUS] Unknown focusEntity: ${m[1]}`);
      invalidScenarioRefs++;
    }
  }
  for (const m of src.matchAll(/activeEntities:\s*\[([^\]]+)\]/g)) {
    for (const idMatch of m[1].matchAll(/'([^']+)'/g)) {
      if (!seenEntityIds.has(idMatch[1]) && !structuralAliases.has(idMatch[1])) {
        console.error(`  [BAD SCENARIO ENTITY] Unknown activeEntity: ${idMatch[1]}`);
        invalidScenarioRefs++;
      }
    }
  }
}

console.log('\n=== Verification Summary ===');
console.log(`Domains:               ${files.length}`);
console.log(`Entities:              ${totalEntities}`);
console.log(`Connections:           ${allConnections.length} (${crossCount} cross-domain)`);
console.log(`Connected Components:  ${components} (expected: 1)`);
console.log(`Anchors:               ${totalAnchors} (${totalAnchors - missingAnchors} files verified, ${missingAnchors} missing)`);
console.log(`Symbol Violations:     ${missingSymbols}`);
console.log(`Invalid Edges/Refs:    ${invalidEdges} edges, ${invalidScenarioRefs} scenario refs`);

if (
  duplicateIds > 0 ||
  missingAnchors > 0 ||
  missingSymbols > 0 ||
  invalidEdges > 0 ||
  invalidScenarioRefs > 0 ||
  components !== 1
) {
  console.error('\n[FAIL] Manifest verification failed.');
  process.exit(1);
}
console.log('\n[PASS] All files, code symbols, cross-domain connectivity (1 component), and scenario references verified!');
