import pako from 'pako';
import type { CharatData, CharatCategory, PartData, AvatarState } from '../types/charat';
import { parseCacheFromData } from './parseCache';

/** Generator IDs that have data files in public/data/{id}.chr */
const GENERATOR_IDS = ['chibi', 'bigbang', 'mono', 'genesis', 'genesis2', 'dressup', 'dressup2', 'profile', 'front', 'front2', 'origin', 'blanc', 'rouge', 'jakigan', 'ushiro', 'bowl', 'dash', 'kawaii', 'kawaii2', 'nyanko'] as const;

/** Runtime cache: populated by loadCharatData from external .chr files */
const GENERATOR_DATA: Record<string, CharatData> = {};

/** Gzip magic bytes: 0x1f 0x8b */
function isGzip(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

/** Decompress gzip .chr using pako. Falls back to raw if already JSON. */
function decompressChr(bytes: Uint8Array): string {
  if (isGzip(bytes)) {
    return pako.ungzip(bytes, { to: 'string' });
  }
  return new TextDecoder().decode(bytes);
}

/** Load and decompress CharatData from public/data/{id}.chr. Caches result. */
export async function loadCharatData(generatorId: string): Promise<CharatData | null> {
  if (GENERATOR_DATA[generatorId]) return GENERATOR_DATA[generatorId];
  if (!GENERATOR_IDS.includes(generatorId as (typeof GENERATOR_IDS)[number])) return null;

  const base = import.meta.env.BASE_URL || '/';
  const url = `${base}data/${generatorId}.chr`;
  const res = await fetch(url);
  if (!res.ok) return null;

  const bytes = new Uint8Array(await res.arrayBuffer());
  const jsonStr = decompressChr(bytes);
  const data = JSON.parse(jsonStr) as CharatData;
  GENERATOR_DATA[generatorId] = data;
  return data;
}

// Cached parts database per generator (built from CACHE)
const partsCache: Record<string, Record<string, PartData[]>> = {};

function buildPartsDatabase(generatorId: string): Record<string, PartData[]> {
  const data = GENERATOR_DATA[generatorId];
  if (!data) return {};

  const fallbackParts: Record<string, PartData[]> = {
    base: [{ id: 1, svg: { a: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" preserveAspectRatio="xMidYMid meet"><g id="base_f"><ellipse cx="120" cy="110" rx="45" ry="50" fill="{color}"/><ellipse cx="75" cy="110" rx="8" ry="12" fill="{color}"/><ellipse cx="165" cy="110" rx="8" ry="12" fill="{color}"/></g></svg>`, x: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" preserveAspectRatio="xMidYMid meet"><g id="base_r"><ellipse cx="120" cy="95" rx="48" ry="45" fill="{color}"/></g></svg>` } }],
    face: [{ id: 1, svg: { a: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" preserveAspectRatio="xMidYMid meet"><g id="face"><ellipse cx="98" cy="108" rx="11" ry="13" fill="#1a1a1a"/><ellipse cx="142" cy="108" rx="11" ry="13" fill="#1a1a1a"/><circle cx="101" cy="105" r="4" fill="white"/><circle cx="145" cy="105" r="4" fill="white"/><path d="M108,135 Q120,145 132,135" stroke="#1a1a1a" stroke-width="2.5" fill="none"/></g></svg>` } }],
  };

  const cacheParts = parseCacheFromData(data);
  const hasValidSvg = (p: PartData) => !!(p.svg?.a || p.svg?.x || p.svg?.y);
  const categories = (data.CATEGORY as CharatCategory[] | undefined) ?? [];

  // For chara category: only include parts that have a CHARA preset (full outfit).
  // The CACHE contains many chara parts (including individual items); we filter to preset count.
  const charaPresets = (data.CHARA as unknown[] | undefined) ?? [];
  const charaMaxId = charaPresets.length;

  const result: Record<string, PartData[]> = { ...fallbackParts };
  for (const [catName, parts] of Object.entries(cacheParts)) {
    if (!parts?.length || !parts.some(hasValidSvg)) continue;
    if (catName === 'chara' && charaMaxId > 0) {
      const filtered = parts.filter((p) => p.id >= 1 && p.id <= charaMaxId);
      if (filtered.length > 0) result['chara'] = filtered;
    } else {
      result[catName] = parts;
    }
  }

  // Merge multi-layer categories (e.g. face: face_r+face_f+face_y, hair1: hair1_r+hair1_f)
  // CACHE keys are layer names; UI uses category NAME. Merge parts by TGLAYER mapping.
  for (const cat of categories) {
    const catKey = cat.ALIAS || cat.NAME;
    const layers = cat.LAYER ?? [];
    const tgLayer = cat.TGLAYER ?? [];
    if (layers.length <= 1) continue;
    const merged = new Map<number, PartData>();
    for (let i = 0; i < layers.length; i++) {
      const layerKey = layers[i];
      const svgKey = (tgLayer[i] || 'a') as 'a' | 'x' | 'y';
      const layerParts = cacheParts[layerKey];
      if (!layerParts?.length) continue;
      for (const p of layerParts) {
        const svgVal = p.svg?.[svgKey];
        if (!svgVal) continue;
        let part = merged.get(p.id);
        if (!part) {
          part = { id: p.id, svg: {} };
          merged.set(p.id, part);
        }
        part.svg[svgKey] = svgVal;
      }
    }
    const mergedParts = Array.from(merged.values()).sort((a, b) => a.id - b.id);
    if (mergedParts.length > 0 && mergedParts.some(hasValidSvg)) {
      result[catKey] = mergedParts;
    }
  }

  // For bg category: prepend empty part (id 1) so first option is no background
  const emptyBgSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" preserveAspectRatio="xMidYMid meet"><g></g></svg>';
  const bgParts = result['bg'];
  if (bgParts?.length) {
    const shifted = bgParts.map((p) => ({ ...p, id: p.id + 1 }));
    result['bg'] = [{ id: 1, svg: { a: emptyBgSvg } }, ...shifted];
  }

  return result;
}

function getPartsDatabase(generatorId: string): Record<string, PartData[]> {
  if (!partsCache[generatorId]) {
    partsCache[generatorId] = buildPartsDatabase(generatorId);
  }
  return partsCache[generatorId];
}

/** Get available generator IDs (matches route segments) */
export const getGeneratorIds = (): string[] => [...GENERATOR_IDS];

/** Get CharatData for a generator. Returns null if unknown. */
export const getCharatData = (generatorId: string): CharatData | null =>
  GENERATOR_DATA[generatorId] ?? null;

export const getCategories = (generatorId: string): CharatCategory[] =>
  getCharatData(generatorId)?.CATEGORY ?? [];

export const getLayerOrder = (generatorId: string): string[] =>
  getCharatData(generatorId)?.LAYER ?? [];

export const getPallet = (generatorId: string): string[] => {
  const p = getCharatData(generatorId)?.PALLET ?? [];
  return ['#000000', ...p];
};

export const findCategory = (generatorId: string, name: string): CharatCategory | undefined => {
  const data = getCharatData(generatorId);
  return data?.CATEGORY.find(c => c.NAME === name || c.ALIAS === name);
};

/** Whether a category supports colorizing (has COLOR fill and/or GRAD gradient). Chara is excluded. */
export const categorySupportsColor = (cat: CharatCategory | undefined): boolean => {
  if (!cat || cat.NAME === 'chara') return false;
  const hasColor = (cat.COLOR?.length ?? 0) > 0;
  const hasGrad = (cat.GRAD?.length ?? 0) > 0;
  return hasColor || hasGrad;
};

/** Whether a category supports gradient (has GRAD). Enables two-color gradient picker. */
export const categoryHasGradient = (cat: CharatCategory | undefined): boolean =>
  (cat?.GRAD?.length ?? 0) > 0;

/** Get the nearest category that supports colorizing. If current supports color, returns current. */
export const getNearestColorSupportingCategory = (
  generatorId: string,
  currentCategoryKey: string
): string | null => {
  const categories = getCategories(generatorId);
  const currentCat = findCategory(generatorId, currentCategoryKey);
  if (categorySupportsColor(currentCat)) return currentCategoryKey;

  const keys = categories.map((c) => c.ALIAS || c.NAME);
  const idx = keys.indexOf(currentCategoryKey);
  if (idx < 0) return keys.find((k) => categorySupportsColor(findCategory(generatorId, k))) ?? null;

  // Search forward then backward from current position
  for (let i = idx + 1; i < keys.length; i++) {
    const cat = findCategory(generatorId, keys[i]);
    if (categorySupportsColor(cat)) return keys[i];
  }
  for (let i = idx - 1; i >= 0; i--) {
    const cat = findCategory(generatorId, keys[i]);
    if (categorySupportsColor(cat)) return keys[i];
  }
  return null;
};

/** SWITCH SVG from charat data - contains category icons matching original charat design. */
export const getSwitchSvg = (generatorId: string): string | undefined =>
  (getCharatData(generatorId) as { SWITCH?: string } | null)?.SWITCH;

/**
 * Extract eyeshadow graphic from SWITCH SVG (for dressup2).
 * Original charat uses lcart_eyeshadow with paramParts="{number}" - CACHE has selector icons (x001-x005),
 * but the actual eyeshadow paths live in SWITCH <g id="eyeshadow">.
 */
export function getSwitchEyeshadowSvg(generatorId: string): string | null {
  const switchSvg = getSwitchSvg(generatorId);
  if (!switchSvg) return null;
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(switchSvg, 'image/svg+xml');
    const g = doc.getElementById('eyeshadow');
    if (!g || g.tagName.toLowerCase() !== 'g') return null;
    const viewBox = doc.querySelector('svg')?.getAttribute('viewBox') || '0 0 240 240';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet"><g>${g.innerHTML}</g></svg>`;
  } catch {
    return null;
  }
}

/**
 * Extract a single category icon from SWITCH SVG. Returns SVG string for the group, or null if not found.
 * Replaces stroke:#FFFFFF with currentColor for proper theming.
 */
export function getSwitchIconForCategory(generatorId: string, categoryKey: string): string | null {
  const switchSvg = getSwitchSvg(generatorId);
  if (!switchSvg || typeof document === 'undefined') return null;

  // Try exact match first, then fallback: hat2 -> hat, hair4x -> hair4
  const candidates = [categoryKey];
  const withoutSuffix = categoryKey.replace(/(\d+|x|2)$/, '');
  if (withoutSuffix !== categoryKey) candidates.push(withoutSuffix);

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(switchSvg, 'image/svg+xml');
    for (const id of candidates) {
      const g = doc.getElementById(id);
      if (g && g.tagName.toLowerCase() === 'g') {
        const inner = g.innerHTML;
        const themed = inner.replace(/#FFFFFF/gi, 'currentColor').replace(/stroke:\s*#FFFFFF/gi, 'stroke:currentColor');
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><g>${themed}</g></svg>`;
      }
    }
  } catch {
    /* ignore parse errors */
  }
  return null;
}

export const getMainCategories = (generatorId: string): CharatCategory[] => {
  const data = getCharatData(generatorId);
  return data?.CATEGORY.filter(c => c.ALIAS === '') ?? [];
};

// Helper to convert SVG to data URL
export const svgToDataUrl = (svg: string): string => {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

/** For part preview thumbnails only: use content bbox as viewBox so small content fills the frame. */
export const svgToPreviewDataUrl = (svg: string): string => {
  if (typeof document === 'undefined') return svgToDataUrl(svg);
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svg, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    const child = svgEl?.firstElementChild;
    if (!child) return svgToDataUrl(svg);

    const rootViewBox = svgEl.getAttribute('viewBox') || '0 0 240 240';
    const tempSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    tempSvg.setAttribute('viewBox', rootViewBox);
    tempSvg.style.cssText = 'position:absolute;left:-9999px;visibility:hidden';
    const clone = child.cloneNode(true) as SVGGraphicsElement;
    tempSvg.appendChild(clone);
    document.body.appendChild(tempSvg);
    const bbox = clone.getBBox();
    document.body.removeChild(tempSvg);

    if (bbox.width > 0 && bbox.height > 0) {
      const pad = 2;
      const vb = `${bbox.x - pad} ${bbox.y - pad} ${bbox.width + pad * 2} ${bbox.height + pad * 2}`;
      const wrapped = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="xMidYMid meet">${child.outerHTML}</svg>`;
      return svgToDataUrl(wrapped);
    }
  } catch {
    /* fall through */
  }
  return svgToDataUrl(svg);
};

/** Default colors from category to replace (charat CACHE uses hardcoded hex, not {color}) */
export interface ApplyColorDefaults {
  fillColors?: string[];
  gradFrom?: string;
  gradTo?: string;
}

// Apply color to SVG - supports {color} placeholder, gradients, and charat hardcoded hex replacement
export const applyColor = (
  svg: string,
  color: string,
  colorFrom?: string,
  colorTo?: string,
  defaults?: ApplyColorDefaults
): string => {
  // Use category default when color is empty so skin/face etc. don't render black
  const effectiveColor = color || defaults?.fillColors?.[0] || '#888888';
  let result = svg.replace(/{color}/g, effectiveColor);
  if (colorFrom && colorTo) {
    result = result.replace(/{colorFrom}/g, colorFrom).replace(/{colorTo}/g, colorTo);
  }
  if (defaults && effectiveColor) {
    const replaceHex = (hex: string, replacement: string) => {
      if (!hex) return;
      const escaped = hex.replace(/[#]/g, '');
      const re = new RegExp(`#${escaped}\\b`, 'gi');
      result = result.replace(re, replacement);
    };
    for (const hex of defaults.fillColors || []) {
      replaceHex(hex, effectiveColor);
    }
    if (colorFrom && defaults.gradFrom) replaceHex(defaults.gradFrom, colorFrom);
    if (colorTo && defaults.gradTo) replaceHex(defaults.gradTo, colorTo);
  }
  return result;
};

export const getParts = (generatorId: string, categoryName: string): PartData[] => {
  const db = getPartsDatabase(generatorId);
  return db[categoryName] || [{ id: 1, svg: {} }];
};

/** CHARA preset format: "category,partId,color,colorFrom,colorTo,..." */
export type CharaPresetState = Record<string, { partId: number; color: string; colorFrom?: string; colorTo?: string }>;

export function parseCharaPreset(jsonStr: string): CharaPresetState | null {
  try {
    const json = JSON.parse(jsonStr);
    const entries = json?.c as string[] | undefined;
    if (!Array.isArray(entries)) return null;

    const state: CharaPresetState = {};
    for (const entry of entries) {
      const parts = entry.split(',');
      const catName = parts[0];
      const partId = parseInt(parts[1], 10) || 1;
      const color = parts[2] || '';
      const colorFrom = parts[3] || undefined;
      const colorTo = parts[4] || undefined;
      if (catName) {
        state[catName] = { partId, color, colorFrom: colorFrom || undefined, colorTo: colorTo || undefined };
      }
    }
    return state;
  } catch {
    return null;
  }
}

export function getCharaPreset(generatorId: string, charaPartId: number): CharaPresetState | null {
  const data = getCharatData(generatorId);
  const chara = data?.CHARA as Array<[string, string, number, string]> | undefined;
  if (!chara?.length) return null;
  const index = charaPartId - 1;
  if (index < 0 || index >= chara.length) return null;
  return parseCharaPreset(chara[index][3]);
}

/** Build colored SVG strings for each layer of a part (for SVG composite preview). */
export function getLayerSvgStringsForCategoryPart(
  generatorId: string,
  catName: string,
  partId: number,
  state: { color?: string; colorFrom?: string; colorTo?: string }
): Array<string | null> {
  const category = findCategory(generatorId, catName);
  if (!category || !category.LAYER?.length) return [];

  const parts = getParts(generatorId, catName);
  const part = parts.find((p) => p.id === partId);
  if (!part) return [];

  return category.LAYER.map((layerName) => {
    const layerIndex = category.LAYER!.indexOf(layerName);
    const toggle = category.TGLAYER?.[layerIndex];
    let svg: string | undefined;
    if (toggle === 'a') svg = part.svg.a;
    else if (toggle === 'x') svg = part.svg.x;
    else if (toggle === 'y') svg = part.svg.y;
    else svg = part.svg.a || part.svg.x;

    if (!svg) return null;

    const defaults = {
      fillColors: category.COLOR?.length ? category.COLOR : undefined,
      gradFrom: category.GRAD?.[1],
      gradTo: category.GRAD?.[0],
    };
    return applyColor(
      svg,
      state.color || category.COLOR?.[0] || '#888888',
      state.colorFrom,
      state.colorTo,
      defaults
    );
  });
}

/** Composite multiple SVG strings into one SVG preview data URL (vector, scales with zoom). */
export function compositeSvgStringsToPreviewDataUrl(svgStrings: Array<string | null>): string | null {
  const valid = svgStrings.filter((s): s is string => !!s);
  if (valid.length === 0) return null;
  if (valid.length === 1) return svgToPreviewDataUrl(valid[0]);

  if (typeof document === 'undefined') return svgToPreviewDataUrl(valid[0]);
  try {
    const parser = new DOMParser();
    const viewBox = '0 0 240 240';
    const innerParts: string[] = [];
    for (const svgStr of valid) {
      const doc = parser.parseFromString(svgStr, 'image/svg+xml');
      const svgEl = doc.querySelector('svg');
      const child = svgEl?.firstElementChild;
      if (child) innerParts.push(child.outerHTML);
    }
    if (innerParts.length === 0) return null;
    const merged = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet"><g>${innerParts.join('')}</g></svg>`;
    return svgToPreviewDataUrl(merged);
  } catch {
    return svgToPreviewDataUrl(valid[0]);
  }
}

/** Build layer URLs for a chara preset (for preview thumbnails). Excludes chara layer. */
export function getLayersForPreset(
  generatorId: string,
  preset: CharaPresetState
): Array<{ name: string; url: string | null; zIndex: number }> {
  const categories = getCategories(generatorId);
  const layerOrder = getLayerOrder(generatorId);

  const skipLayers =
    generatorId === 'dressup2' || generatorId === 'kawaii' || generatorId === 'kawaii2' ? ['eyeshadow', 'inner', 'filter'] : [];
  return layerOrder
    .filter((layerName) => layerName !== 'chara')
    .map((layerName, index) => {
      if (skipLayers.includes(layerName)) return { name: layerName, url: null, zIndex: index };
      const category = categories.find((cat) => cat.LAYER.includes(layerName));
      if (!category) return { name: layerName, url: null, zIndex: index };

      const catName = category.ALIAS || category.NAME;
      const presetState = preset[catName];
      if (!presetState) return { name: layerName, url: null, zIndex: index };

      const parts = getParts(generatorId, catName);
      const part = parts.find((p) => p.id === presetState.partId);
      if (!part) return { name: layerName, url: null, zIndex: index };

      const layerIndex = category.LAYER.indexOf(layerName);
      const toggle = category.TGLAYER?.[layerIndex];

      let svg: string | undefined;
      // dressup2: CACHE eyeshadow has selector icons; real graphic is in SWITCH (paramParts 2-5)
      if (generatorId === 'dressup2' && layerName === 'eyeshadow' && presetState.partId >= 2) {
        svg = getSwitchEyeshadowSvg(generatorId) ?? undefined;
      }
      if (!svg) {
        if (toggle === 'a') svg = part.svg.a;
        else if (toggle === 'x') svg = part.svg.x;
        else if (toggle === 'y') svg = part.svg.y;
        else svg = part.svg.a || part.svg.x;
      }

      if (!svg) return { name: layerName, url: null, zIndex: index };

      // dressup2: eyeshadow part 1 is "OFF" (no eyeshadow) - don't render
      if (generatorId === 'dressup2' && layerName === 'eyeshadow' && presetState.partId === 1) {
        return { name: layerName, url: null, zIndex: index };
      }
      // dressup2: inner part 1 is "OFF" - don't render
      if (generatorId === 'dressup2' && layerName === 'inner' && presetState.partId === 1) {
        return { name: layerName, url: null, zIndex: index };
      }

      // dressup2: when eyeshadow and inner are both OFF (partId 1), don't render make layer
      if (
        generatorId === 'dressup2' &&
        layerName === 'make' &&
        preset['eyeshadow']?.partId === 1 &&
        preset['inner']?.partId === 1
      ) {
        return { name: layerName, url: null, zIndex: index };
      }

      const defaults = {
        fillColors:
          generatorId === 'dressup2' && layerName === 'eyeshadow'
            ? ['#ffeddb', '#57383d']
            : category.COLOR?.length
              ? category.COLOR
              : undefined,
        gradFrom: category.GRAD?.[1],
        gradTo: category.GRAD?.[0],
      };
      const colored = applyColor(
        svg,
        presetState.color || category.COLOR?.[0] || '#888888',
        presetState.colorFrom,
        presetState.colorTo,
        defaults
      );
      return { name: layerName, url: svgToDataUrl(colored), zIndex: index };
    });
}

/** Build full composite SVG string from avatar state (for SVG download). */
export function getCompositeSvgString(generatorId: string, avatarState: AvatarState): string | null {
  const categories = getCategories(generatorId);
  const layerOrder = getLayerOrder(generatorId);
  let viewBox = '0 0 240 240';
  const innerParts: string[] = [];

  const skipLayers =
    generatorId === 'dressup2' || generatorId === 'kawaii' || generatorId === 'kawaii2' ? ['eyeshadow', 'inner', 'filter'] : [];
  for (const layerName of layerOrder) {
    if (layerName === 'chara' || skipLayers.includes(layerName)) continue;

    const category = categories.find((cat) => cat.LAYER.includes(layerName));
    if (!category) continue;

    const catName = category.ALIAS || category.NAME;
    const state = avatarState[catName];
    if (!state) continue;

    const parts = getParts(generatorId, catName);
    const part = parts.find((p) => p.id === state.partId);
    if (!part) continue;

    const layerIndex = category.LAYER.indexOf(layerName);
    const toggle = category.TGLAYER?.[layerIndex];
    let svg: string | undefined;
    if (generatorId === 'dressup2' && layerName === 'eyeshadow' && state.partId >= 2) {
      svg = getSwitchEyeshadowSvg(generatorId) ?? undefined;
    }
    if (!svg) {
      if (toggle === 'a') svg = part.svg.a;
      else if (toggle === 'x') svg = part.svg.x;
      else if (toggle === 'y') svg = part.svg.y;
      else svg = part.svg.a || part.svg.x;
    }

    if (!svg) continue;

    const defaults = {
      fillColors:
        generatorId === 'dressup2' && layerName === 'eyeshadow'
          ? ['#ffeddb', '#57383d']
          : category.COLOR?.length
            ? category.COLOR
            : undefined,
      gradFrom: category.GRAD?.[1],
      gradTo: category.GRAD?.[0],
    };
    const colored = applyColor(
      svg,
      state.color || category.COLOR?.[0] || '#888888',
      state.colorFrom,
      state.colorTo,
      defaults
    );

    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(colored, 'image/svg+xml');
      const svgEl = doc.querySelector('svg');
      if (svgEl?.innerHTML) {
        if (innerParts.length === 0) {
          const vb = svgEl.getAttribute('viewBox');
          if (vb) viewBox = vb;
        }
        innerParts.push(svgEl.innerHTML);
      }
    } catch {
      /* skip invalid SVG */
    }
  }

  if (innerParts.length === 0) return null;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet"><g>${innerParts.join('')}</g></svg>`;
}

const PREVIEW_SIZE = 120;

/** Composite layer URLs into a single image data URL (for chara preset thumbnails). */
export async function compositeLayersToDataUrl(
  layers: Array<{ url: string | null }>
): Promise<string | null> {
  const valid = layers.filter((l) => l.url);
  if (valid.length === 0) return null;

  const loadImage = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load image`));
      img.src = url;
    });

  try {
    const images = await Promise.all(valid.map((l) => loadImage(l.url!)));
    const canvas = document.createElement('canvas');
    canvas.width = PREVIEW_SIZE;
    canvas.height = PREVIEW_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);
    images.forEach((img) => ctx.drawImage(img, 0, 0, PREVIEW_SIZE, PREVIEW_SIZE));
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}
