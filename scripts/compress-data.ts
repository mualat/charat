/**
 * Compresses JSON data files with gzip (level 9).
 * Output: public/data/{id}.chr
 * Run before build: bun run scripts/compress-data.ts
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const GENERATORS = ['chibi', 'bigbang', 'mono', 'genesis', 'genesis2', 'dressup', 'dressup2', 'profile', 'front', 'front2', 'origin', 'blanc', 'rouge', 'jakigan', 'ushiro', 'bowl', 'dash', 'kawaii', 'kawaii2', 'nyanko'];

const srcDir = join(import.meta.dirname, '..', 'src', 'data', 'json');
const outDir = join(import.meta.dirname, '..', 'public', 'data');

mkdirSync(outDir, { recursive: true });

for (const id of GENERATORS) {
  const srcPath = join(srcDir, `${id}.json`);
  const outPath = join(outDir, `${id}.chr`);
  const json = readFileSync(srcPath, 'utf-8');
  const compressed = gzipSync(Buffer.from(json, 'utf-8'), { level: 9 });
  writeFileSync(outPath, compressed);
  const ratio = ((1 - compressed.length / Buffer.byteLength(json, 'utf-8')) * 100).toFixed(1);
  console.log(`${id}.json → ${id}.chr (${(compressed.length / 1024).toFixed(1)} KB, ${ratio}% smaller)`);
}

// Remove old .json.gz if present
for (const f of readdirSync(outDir)) {
  if (f.endsWith('.json.gz')) unlinkSync(join(outDir, f));
}
console.log('Done. Compressed data files in public/data/');
