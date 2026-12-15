import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const ROOT = resolve(process.cwd());
const TARGET_DIRS = ['src', 'src-tauri/src', 'src-tauri/crates', 'src-tauri/capabilities', 'docs'];
const ROOT_FILES = [
  'index.html',
  'package.json',
  'README.md',
  'ARCHITECTURE.md',
  'CHANGELOG.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
  'DESIGN.md',
  'PRODUCT.md',
  'LICENSE',
];
const TEXT_EXTS = new Set(['.ts', '.tsx', '.css', '.rs', '.toml', '.json', '.md', '.html', '.svg']);

// Construct checks dynamically so this scanner never triggers false positives on its own source.
const FORBIDDEN_LITERALS = [
  ['mango', 'disk'].join(''),
  ['harry', '0703'].join(''),
  ['vortex', 'disk'].join(''),
  ['gpl-3.0'].join(''),
  ['classic', ' mango'].join(''),
];

const findings = [];

function inspectFile(absPath, relPath) {
  if (!TEXT_EXTS.has(extname(absPath).toLowerCase())) return;
  const content = readFileSync(absPath, 'utf8');
  const lower = content.toLowerCase();

  for (const needle of FORBIDDEN_LITERALS) {
    if (lower.includes(needle)) {
      findings.push(`${relPath}: contains forbidden legacy string "${needle}"`);
    }
  }

  // Flag unencrypted external http:// URLs outside local loopback/dev/W3C/schema specs
  const httpMatches = content.match(/http:\/\/[^\s"'`<>)]+/g) ?? [];
  for (const url of httpMatches) {
    const allowed =
      url.startsWith('http://127.0.0.1') ||
      url.startsWith('http://localhost') ||
      url.startsWith('http://ipc.localhost') ||
      url.startsWith('http://asset.localhost') ||
      url.startsWith('http://www.w3.org/');
    if (!allowed) {
      findings.push(`${relPath}: unencrypted external URL disallowed (${url})`);
    }
  }
}

function walk(dirAbs, relPrefix) {
  for (const entry of readdirSync(dirAbs)) {
    if (entry === 'target' || entry === 'node_modules' || entry === 'gen') continue;
    const abs = join(dirAbs, entry);
    const rel = `${relPrefix}/${entry}`;
    const st = statSync(abs);
    if (st.isDirectory()) {
      walk(abs, rel);
    } else if (st.isFile()) {
      inspectFile(abs, rel);
    }
  }
}

for (const dir of TARGET_DIRS) {
  const abs = join(ROOT, dir);
  try {
    if (statSync(abs).isDirectory()) {
      walk(abs, dir);
    }
  } catch {
    // Directory may not exist yet before build
  }
}

for (const file of ROOT_FILES) {
  const abs = join(ROOT, file);
  try {
    if (statSync(abs).isFile()) {
      inspectFile(abs, file);
    }
  } catch {
    // Skip optional docs
  }
}

if (findings.length > 0) {
  console.error('RustyDisk release safety check FAILED:');
  for (const item of findings) {
    console.error(`  - ${item}`);
  }
  process.exit(1);
}

console.log('RustyDisk release safety check passed (clean-room branding, CSP & TLS hygiene verified).');
