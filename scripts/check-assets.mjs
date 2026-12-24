import fs from 'node:fs';
import path from 'node:path';

/**
 * Case-sensitive asset checker for Vercel / Linux deployments.
 *
 * Windows and macOS filesystems ignore filename capitalization, so a mismatched
 * path works locally and breaks with HTTP 404 after deploying to Vercel.
 * This script walks every directory segment of `public/` using `readdirSync`
 * to verify exact case matching for every `/images/...`, `/data/...`, `/audio/...`,
 * and `/favicon.svg` reference in `src/` and `index.html`.
 */
const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const SCAN_TARGETS = [path.join(ROOT, 'src'), path.join(ROOT, 'index.html')];
const ASSET_REGEX = /['"`](\/(?:images|data|audio|video|fonts)\/[^'"`\s?#]+|\/favicon\.svg)['"`]/g;

function walkFiles(entry) {
  if (!fs.existsSync(entry)) return [];
  const stat = fs.statSync(entry);
  if (stat.isFile()) return [entry];
  const files = [];
  for (const child of fs.readdirSync(entry)) {
    const full = path.join(entry, child);
    files.push(...walkFiles(full));
  }
  return files;
}

function checkExactCaseInPublic(assetPath) {
  const segments = assetPath.replace(/^\/+/, '').split('/').filter(Boolean);
  let currentDir = PUBLIC_DIR;
  let actualPath = '';

  for (const segment of segments) {
    if (!fs.existsSync(currentDir) || !fs.statSync(currentDir).isDirectory()) {
      return { ok: false, reason: 'missing' };
    }
    const entries = fs.readdirSync(currentDir);
    if (entries.includes(segment)) {
      currentDir = path.join(currentDir, segment);
      actualPath += `/${segment}`;
      continue;
    }
    const caseInsensitiveMatch = entries.find(
      (entry) => entry.toLowerCase() === segment.toLowerCase()
    );
    if (caseInsensitiveMatch) {
      return {
        ok: false,
        reason: 'case-mismatch',
        expected: `${actualPath}/${caseInsensitiveMatch}`,
      };
    }
    return { ok: false, reason: 'missing' };
  }

  return { ok: true };
}

function stripComments(source, ext) {
  if (ext === '.html') return source.replace(/<!--[\s\S]*?-->/g, '');
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\s)\/\/.*$/gm, '$1');
}

const foundRefs = [];
for (const target of SCAN_TARGETS) {
  for (const file of walkFiles(target)) {
    const matchExt = /\.(ts|tsx|js|jsx|css|html)$/.exec(file);
    if (!matchExt) continue;
    const raw = fs.readFileSync(file, 'utf8');
    const text = stripComments(raw, `.${matchExt[1]}`);
    let match;
    ASSET_REGEX.lastIndex = 0;
    while ((match = ASSET_REGEX.exec(text)) !== null) {
      foundRefs.push({
        file: path.relative(ROOT, file),
        ref: match[1],
      });
    }
  }
}

const seen = new Set();
const errors = [];

for (const item of foundRefs) {
  const key = `${item.file}::${item.ref}`;
  if (seen.has(key)) continue;
  seen.add(key);

  const result = checkExactCaseInPublic(item.ref);
  if (!result.ok) {
    errors.push({ ...item, ...result });
  }
}

console.log(`Checked ${seen.size} public asset reference(s) for exact case matching.`);

if (errors.length > 0) {
  console.error('\nAsset verification failed:');
  for (const err of errors) {
    if (err.reason === 'case-mismatch') {
      console.error(
        `  [CASE MISMATCH] ${err.file}: "${err.ref}" does not match exact filename "${err.expected}..."`
      );
    } else {
      console.error(`  [MISSING]       ${err.file}: "${err.ref}" was not found under /public`);
    }
  }
  process.exit(1);
}

// Check for oversized files in /public (> 90 MB hard limit, warn > 5 MB).
for (const file of walkFiles(PUBLIC_DIR)) {
  const sizeMb = fs.statSync(file).size / (1024 * 1024);
  if (sizeMb > 90) {
    console.error(`  [TOO LARGE] ${path.relative(ROOT, file)} is ${sizeMb.toFixed(1)} MB (> 90 MB limit).`);
    process.exit(1);
  }
  if (sizeMb > 5) {
    console.warn(`  [LARGE] ${path.relative(ROOT, file)} is ${sizeMb.toFixed(1)} MB — consider compressing.`);
  }
}

console.log('All asset paths exist with exact case matching and safe sizes.');
