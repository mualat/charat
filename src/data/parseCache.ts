/**
 * Parse CACHE from charat.me getcategory/sample.json response.
 * CACHE is base64-encoded, zlib-compressed JSON containing all parts SVG data.
 */
import { inflate } from 'pako';
import type { PartData } from '../types/charat';

const SVG_VIEWBOX = '0 0 240 240';

function getPartsNoFromId(id: string): number {
  const match = id.match(/^[axy](\d+)/i);
  if (match) return parseInt(match[1], 10);
  // Fallback: ids like "base_f", "hair1_r" - use 1 as part number
  if (id.match(/_[fr]$/i) || id.match(/[fr]\d*$/i)) return 1;
  // Fallback: ids like "mouth1", "mouth2", "nose3" - trailing digits (single-layer categories)
  const trailingMatch = id.match(/(\d+)$/);
  if (trailingMatch) return parseInt(trailingMatch[1], 10);
  return -1;
}

/**
 * Extract parts from an SVG string. Parts are <g> elements with ids like a001, x001, y001.
 * a=front, x=back, y=alternate layer.
 * Searches all nested <g> elements (not just direct children) since some categories
 * (e.g. mouth) wrap parts inside a container <g>.
 */
function extractPartsFromSvg(svgString: string): PartData[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgString, 'image/svg+xml');
  const svg = doc.querySelector('svg');
  if (!svg) return [];

  // Preserve original viewBox for correct character positioning
  const viewBox = svg.getAttribute('viewBox') || SVG_VIEWBOX;

  const partsMap = new Map<number, { a?: string; x?: string; y?: string }>();

  // Search all <g> elements with id (including nested), not just direct children.
  // Some charat categories (e.g. mouth) nest parts inside a wrapper <g>.
  const allGroups = svg.querySelectorAll('g[id]');
  for (const child of allGroups) {
    const id = child.getAttribute('id');
    if (!id) continue;

    const partNo = getPartsNoFromId(id);
    if (partNo < 0) continue;

    let layerType: 'a' | 'x' | 'y' | null = null;
    const first = id.charAt(0).toLowerCase();
    if (first === 'a' || first === 'x' || first === 'y') {
      layerType = first;
    } else {
      // Fallback: ids like "base_f", "hair1_r" - _f is front (a), _r is back (x)
      const suffix = id.split('_').pop()?.toLowerCase() || '';
      if (suffix === 'f') layerType = 'a';
      else if (suffix === 'r') layerType = 'x';
      else if (id.match(/(\d+)$/)) {
        // Fallback: ids like "mouth1", "nose2" - single-layer, treat as front (a)
        layerType = 'a';
      }
    }
    if (!layerType) continue;

    const gHtml = child.outerHTML;
    const wrappedSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet">${gHtml}</svg>`;

    let part = partsMap.get(partNo);
    if (!part) {
      part = {};
      partsMap.set(partNo, part);
    }
    part[layerType] = wrappedSvg;
  }

  return Array.from(partsMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([id, svg]) => ({ id, svg }));
}

/**
 * Decompress CACHE string (base64 + zlib raw deflate) and parse as JSON.
 */
function decompressCache(cacheB64: string): Record<string, { SVG: string }> {
  const binary = atob(cacheB64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  const decompressed = inflate(bytes);
  const str = new TextDecoder('utf-8').decode(decompressed);
  return JSON.parse(str);
}

export type PartsCache = Record<string, PartData[]>;

/**
 * Parse CACHE from sample.json and build partsDatabase.
 * Falls back to empty object if CACHE is missing or invalid.
 */
export function parseCacheFromData(data: {
  CACHE?: string;
}): PartsCache {
  const cache = data.CACHE;
  if (!cache || typeof cache !== 'string') return {};

  try {
    const raw = decompressCache(cache);
    const result: PartsCache = {};

    for (const [categoryName, entry] of Object.entries(raw)) {
      const svgStr = typeof entry === 'string' ? entry : entry?.SVG;
      if (svgStr) {
        result[categoryName] = extractPartsFromSvg(svgStr);
      }
    }
    return result;
  } catch (err) {
    console.warn('Failed to parse CACHE:', err);
    return {};
  }
}
