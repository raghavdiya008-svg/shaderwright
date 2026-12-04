import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const MAX_INDEX_JS_GZIP_KB = 150;
const distDir = path.resolve(process.cwd(), 'dist');
const indexHtmlPath = path.join(distDir, 'index.html');

if (!fs.existsSync(indexHtmlPath)) {
  console.error('[check:budget] dist/index.html missing. Run "npm run build" first.');
  process.exit(1);
}

const html = fs.readFileSync(indexHtmlPath, 'utf8');
const scriptMatches = [...html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)=["']([^"']+\.js)["']/gi)];
const entryJsPaths = [...new Set(scriptMatches.map((m) => m[1].replace(/^\//, '')))];

if (entryJsPaths.length === 0) {
  console.error('[check:budget] No initial JS entries found in dist/index.html.');
  process.exit(1);
}

let totalRawBytes = 0;
let totalGzipBytes = 0;
const rows = [];

for (const rel of entryJsPaths) {
  const fullPath = path.join(distDir, rel);
  if (!fs.existsSync(fullPath)) {
    console.error(`[check:budget] Referenced entry chunk missing: ${rel}`);
    process.exit(1);
  }
  const buf = fs.readFileSync(fullPath);
  const gzipLen = zlib.gzipSync(buf, { level: 9 }).length;
  totalRawBytes += buf.length;
  totalGzipBytes += gzipLen;
  rows.push({
    file: rel,
    rawKB: (buf.length / 1024).toFixed(2),
    gzipKB: (gzipLen / 1024).toFixed(2),
  });
}

// Verify heavy WebGL/animation chunks are NOT statically preloaded on Index / fallback entry
const forbiddenStatic = entryJsPaths.filter((p) => /(?:three|WorldScene|studioIntro|PerfOverlay)/i.test(p));
if (forbiddenStatic.length > 0) {
  console.error(
    `[check:budget] ERROR: Initial Index entry statically loads heavy optional chunk(s): ${forbiddenStatic.join(', ')}`
  );
  process.exit(1);
}

// Verify entry bundle does not statically import gsap or three
const assetsDir = path.join(distDir, 'assets');
const allAssets = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.js'));
const entryMainChunk = entryJsPaths.find((p) => /assets\/index-[^/]+\.js$/i.test(p));
if (entryMainChunk) {
  const entrySource = fs.readFileSync(path.join(distDir, entryMainChunk), 'utf8');
  if (entrySource.includes('WEBGLRenderer') || entrySource.includes('ACESFilmicToneMapping')) {
    console.error(`[check:budget] ERROR: Entry bundle ${entryMainChunk} appears to statically include Three.js!`);
    process.exit(1);
  }
}

// Verify dev PerfOverlay was completely tree-shaken out of all production chunks
for (const asset of allAssets) {
  const content = fs.readFileSync(path.join(assetsDir, asset), 'utf8');
  if (content.includes('SW_PERF_OVERLAY_DEV_ONLY')) {
    console.error(`[check:budget] ERROR: Dev-only PerfOverlay leaked into production chunk ${asset}!`);
    process.exit(1);
  }
}

const totalGzipKB = totalGzipBytes / 1024;
console.log('[check:budget] Initial Index/Fallback JS Entry Breakdown:');
for (const r of rows) {
  console.log(`  - ${r.file}: ${r.gzipKB} KB gzipped (${r.rawKB} KB raw)`);
}
console.log(
  `[check:budget] Total Initial Index JS: ${totalGzipKB.toFixed(2)} KB gzipped (${(totalRawBytes / 1024).toFixed(2)} KB raw) — Budget: <= ${MAX_INDEX_JS_GZIP_KB.toFixed(2)} KB`
);

console.log('[check:budget] Async Dynamic Chunks (downloaded only when needed):');
for (const asset of allAssets) {
  const rel = `assets/${asset}`;
  if (entryJsPaths.includes(rel)) continue;
  const buf = fs.readFileSync(path.join(assetsDir, asset));
  const gzipLen = zlib.gzipSync(buf, { level: 9 }).length;
  console.log(`  - ${rel}: ${(gzipLen / 1024).toFixed(2)} KB gzipped (${(buf.length / 1024).toFixed(2)} KB raw)`);
}

if (totalGzipKB > MAX_INDEX_JS_GZIP_KB) {
  console.error(
    `[check:budget] FAILED: Initial Index JS (${totalGzipKB.toFixed(2)} KB gzipped) exceeds budget (${MAX_INDEX_JS_GZIP_KB} KB).`
  );
  process.exit(1);
}

console.log('[check:budget] PASSED.');
