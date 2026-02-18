import { useState, useCallback, useMemo, useEffect } from 'react';
import type { AvatarState, CategoryState, RenderLayer } from '../types/charat';
import {
  getCategories,
  getLayerOrder,
  getPallet,
  getParts,
  getCharaPreset,
  findCategory,
  svgToDataUrl,
  applyColor,
  getSwitchEyeshadowSvg,
} from '../data/charatData';
import type { PartData } from '../types/charat';

export interface UseCharatReturn {
  avatarState: AvatarState;
  categories: CharatCategory[];
  pallet: string[];
  layerOrder: string[];

  getSelectedPart: (categoryName: string) => PartData | undefined;
  getLayersForRender: () => RenderLayer[];
  getCategoryState: (categoryName: string) => CategoryState | undefined;

  selectPart: (categoryName: string, partId: number) => void;
  setCategoryColor: (categoryName: string, color: string) => void;
  setCategoryGradient: (categoryName: string, colorFrom: string, colorTo: string) => void;
  loadState: (state: AvatarState) => void;
  randomize: () => void;
  reset: () => void;
}

import type { CharatCategory } from '../types/charat';

const defaultState = (): CategoryState => ({
  partId: 1,
  color: '',
  reverse: false,
  tx: 0,
  ty: 0,
  scale: 1,
});

export const useCharat = (generatorId: string): UseCharatReturn => {
  const categories = getCategories(generatorId);
  const pallet = getPallet(generatorId);
  const layerOrder = getLayerOrder(generatorId);

  const initializeState = useCallback((): AvatarState => {
    const state: AvatarState = {};
    categories.forEach(cat => {
      const name = cat.ALIAS || cat.NAME;
      const parts = getParts(generatorId, name);
      const firstPartId = parts.length > 0 ? parts[0].id : 1;
      state[name] = {
        ...defaultState(),
        partId: firstPartId,
        color: cat.COLOR[0] || '',
        colorFrom: cat.GRAD[1] || '',
        colorTo: cat.GRAD[0] || '',
      };
    });
    return state;
  }, [generatorId, categories]);

  const [avatarState, setAvatarState] = useState<AvatarState>(initializeState);

  const loadState = useCallback((state: AvatarState) => {
    if (state && typeof state === 'object') {
      setAvatarState(state);
    }
  }, []);

  // Reset state when switching generators
  useEffect(() => {
    const state: AvatarState = {};
    categories.forEach(cat => {
      const name = cat.ALIAS || cat.NAME;
      const parts = getParts(generatorId, name);
      const firstPartId = parts.length > 0 ? parts[0].id : 1;
      state[name] = {
        ...defaultState(),
        partId: firstPartId,
        color: cat.COLOR[0] || '',
        colorFrom: cat.GRAD[1] || '',
        colorTo: cat.GRAD[0] || '',
      };
    });
    setAvatarState(state);
  }, [generatorId, categories]);

  const getSelectedPart = useCallback((categoryName: string): PartData | undefined => {
    const state = avatarState[categoryName];
    if (!state) return undefined;
    const parts = getParts(generatorId, categoryName);
    return parts.find(p => p.id === state.partId);
  }, [avatarState, generatorId]);

  const getCategoryState = useCallback((categoryName: string): CategoryState | undefined => {
    return avatarState[categoryName];
  }, [avatarState]);

  const HIDDEN_LAYERS =
    generatorId === 'dressup2' || generatorId === 'kawaii' || generatorId === 'kawaii2' ? ['eyeshadow', 'inner', 'filter'] : [];
  const getLayersForRender = useCallback((): RenderLayer[] => {
    return layerOrder
      .filter((layerName) => layerName !== 'chara' && !HIDDEN_LAYERS.includes(layerName))
      .map((layerName, index) => {
        const category = categories.find(cat => cat.LAYER.includes(layerName));
        if (!category) return { name: layerName, url: null, zIndex: index };

        const catName = category.ALIAS || category.NAME;
        const state = avatarState[catName];
        const part = getSelectedPart(catName);

        if (!state || !part) return { name: layerName, url: null, zIndex: index };

        const layerIndex = category.LAYER.indexOf(layerName);
        const toggle = category.TGLAYER[layerIndex];

        let svg: string | undefined;
        // dressup2: CACHE eyeshadow has selector icons (x001-x005); real graphic is in SWITCH
        if (generatorId === 'dressup2' && layerName === 'eyeshadow' && state.partId >= 2) {
          svg = getSwitchEyeshadowSvg(generatorId) ?? undefined;
        }
        if (!svg) {
          if (toggle === 'a') svg = part.svg.a;
          else if (toggle === 'x') svg = part.svg.x;
          else if (toggle === 'y') svg = part.svg.y;
          else svg = part.svg.a || part.svg.x;
        }

        if (!svg) return { name: layerName, url: null, zIndex: index };

        const defaults = {
          fillColors:
            generatorId === 'dressup2' && layerName === 'eyeshadow'
              ? ['#ffeddb', '#57383d'] // SWITCH eyeshadow hardcoded colors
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
        return { name: layerName, url: svgToDataUrl(colored), zIndex: index };
      });
  }, [avatarState, categories, layerOrder, getSelectedPart]);

  const selectPart = useCallback((categoryName: string, partId: number) => {
    setAvatarState(prev => {
      if (categoryName === 'chara') {
        const next = { ...initializeState() };
        const preset = getCharaPreset(generatorId, partId);
        const HAIR_CATEGORIES = ['hair1', 'hair2', 'hair3', 'hair4', 'hair5', 'eyeblow'];
        if (preset) {
          for (const [catName, presetState] of Object.entries(preset)) {
            const cat = categories.find(c => (c.ALIAS || c.NAME) === catName);
            if (cat) {
              const catKey = cat.ALIAS || cat.NAME;
              next[catKey] = {
                ...defaultState(),
                partId: presetState.partId,
                color: presetState.color || cat.COLOR[0] || '',
                colorFrom: presetState.colorFrom ?? cat.GRAD?.[1] ?? '',
                colorTo: presetState.colorTo ?? cat.GRAD?.[0] ?? '',
              };
            }
          }
          const hairColorRef = HAIR_CATEGORIES.map(k => preset[k]).find(
            p => p && (p.color || p.colorFrom || p.colorTo)
          );
          if (hairColorRef) {
            const { color, colorFrom, colorTo } = hairColorRef;
            for (const hairKey of HAIR_CATEGORIES) {
              const cat = categories.find(c => (c.ALIAS || c.NAME) === hairKey);
              const current = next[hairKey];
              const presetEntry = preset[hairKey];
              const needsColor = !presetEntry || (!presetEntry.color && !presetEntry.colorFrom && !presetEntry.colorTo);
              if (cat && current && needsColor && (color || colorFrom || colorTo)) {
                next[hairKey] = {
                  ...current,
                  color: color || current.color || cat.COLOR[0] || '',
                  colorFrom: colorFrom ?? current.colorFrom ?? cat.GRAD?.[1] ?? '',
                  colorTo: colorTo ?? current.colorTo ?? cat.GRAD?.[0] ?? '',
                };
              }
            }
          }
        }
        next.chara = { ...defaultState(), ...next.chara, partId };
        return next;
      } else {
        const next = { ...prev };
        const existing = prev[categoryName];
        next[categoryName] = {
          ...defaultState(),
          ...existing,
          partId,
        };
        return next;
      }
    });
  }, [categories, generatorId]);

  const setCategoryColor = useCallback((categoryName: string, color: string) => {
    const cat = findCategory(generatorId, categoryName);
    const hasGrad = (cat?.GRAD?.length ?? 0) > 0;
    setAvatarState(prev => {
      const existing = prev[categoryName] ?? {};
      return {
        ...prev,
        [categoryName]: {
          ...existing,
          color,
          ...(hasGrad && { colorFrom: color, colorTo: color }),
        },
      };
    });
  }, [generatorId]);

  const setCategoryGradient = useCallback((categoryName: string, colorFrom: string, colorTo: string) => {
    setAvatarState(prev => ({
      ...prev,
      [categoryName]: {
        ...prev[categoryName],
        colorFrom,
        colorTo,
      },
    }));
  }, []);

  const randomize = useCallback(() => {
    const newState: AvatarState = {};
    const forceOff = generatorId === 'dressup2' ? ['eyeshadow', 'inner'] : [];
    categories.forEach(cat => {
      const name = cat.ALIAS || cat.NAME;
      // Skip chara category: random should not pick preset characters, only randomize individual parts
      if (name === 'chara') {
        const parts = getParts(generatorId, name);
        const firstPartId = parts.length > 0 ? parts[0].id : 1;
        newState[name] = {
          ...defaultState(),
          partId: firstPartId,
          color: cat.COLOR[0] || '',
          colorFrom: cat.GRAD[1] || '',
          colorTo: cat.GRAD[0] || '',
        };
        return;
      }
      const parts = getParts(generatorId, name);
      const randomPart = forceOff.includes(name)
        ? parts.find((p) => p.id === 1) ?? parts[0] ?? null
        : parts.length > 0 ? parts[Math.floor(Math.random() * parts.length)] : null;
      const isSkin = cat.GROUP === 'skin';
      const isHair = cat.GROUP === 'hair' || name.startsWith('hair') || name === 'eyeblow';
      const shouldRandomizeSkinColor = isSkin && Math.random() < 0.01;
      const shouldRandomizeHairColor = isHair && Math.random() < 0.95;
      const shouldRandomizeColor = (!isSkin || shouldRandomizeSkinColor) && (!isHair || shouldRandomizeHairColor);

      const randomColor = cat.COLOR.length > 0 && shouldRandomizeColor
        ? pallet[Math.floor(Math.random() * pallet.length)]
        : (cat.COLOR[0] || '');

      const hasGrad = (cat.GRAD?.length ?? 0) > 0;
      const shouldRandomizeGradient = hasGrad && (shouldRandomizeColor || cat.COLOR.length === 0);
      const randomGradFrom = shouldRandomizeGradient ? pallet[Math.floor(Math.random() * pallet.length)] : (cat.GRAD?.[1] || '');
      const randomGradTo = shouldRandomizeGradient ? pallet[Math.floor(Math.random() * pallet.length)] : (cat.GRAD?.[0] || '');

      newState[name] = {
        ...defaultState(),
        partId: randomPart?.id ?? 1,
        color: randomColor,
        colorFrom: randomGradFrom,
        colorTo: randomGradTo,
      };
    });
    setAvatarState(newState);
  }, [categories, pallet, generatorId]);

  const reset = useCallback(() => {
    setAvatarState(initializeState());
  }, [initializeState]);

  return useMemo(() => ({
    avatarState,
    categories,
    pallet,
    layerOrder,
    getSelectedPart,
    getLayersForRender,
    getCategoryState,
    selectPart,
    setCategoryColor,
    setCategoryGradient,
    loadState,
    randomize,
    reset,
  }), [
    avatarState,
    categories,
    pallet,
    layerOrder,
    getSelectedPart,
    getLayersForRender,
    getCategoryState,
    selectPart,
    setCategoryColor,
    setCategoryGradient,
    loadState,
    randomize,
    reset,
  ]);
};
