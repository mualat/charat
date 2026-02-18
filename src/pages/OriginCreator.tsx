import { useState, useRef, useCallback, useEffect, useTransition } from 'react';
import { Link } from 'react-router-dom';
import { useCharat } from '../hooks/useCharat';
import { useCharatData } from '../hooks/useCharatData';
import {
  getParts,
  findCategory,
  categorySupportsColor,
  categoryHasGradient,
  getNearestColorSupportingCategory,
  svgToPreviewDataUrl,
  applyColor,
  getMainCategories,
  getCharaPreset,
  getLayersForPreset,
  getLayerSvgStringsForCategoryPart,
  compositeSvgStringsToPreviewDataUrl,
  compositeLayersToDataUrl,
  getCompositeSvgString,
} from '../data/charatData';
import { CategoryIcon } from '../components/CategoryIcon';
import { ColorPickerPanel } from '../components/ColorPickerPanel';
import { ZoomPanel, ZOOM_PRESETS } from '../components/ZoomPanel';
import { DownloadModal } from '../components/DownloadModal';
import { getShareUrl, decompressState } from '../utils/shareUtils';
import { PageLoader } from './generatorRegistry';
import type { CharatCategory } from '../types/charat';

const PREVIEW_SIZE = 500;
const GENERATOR_ID = 'origin';

export function OriginCreator() {
  const { loading, error } = useCharatData(GENERATOR_ID);
  if (loading) return <PageLoader />;
  if (error) return <div className="p-8 text-red-600">Failed to load: {error.message}</div>;
  return <OriginCreatorContent />;
}

function OriginCreatorContent() {
  const {
    pallet,
    avatarState,
    getLayersForRender,
    getCategoryState,
    selectPart,
    setCategoryColor,
    setCategoryGradient,
    loadState,
    randomize,
    reset,
  } = useCharat(GENERATOR_ID);

  const [activeCategory, setActiveCategory] = useState<string>('base');
  const [charaPreviewCache, setCharaPreviewCache] = useState<Record<number, string>>({});
  const [partPreviewCache, setPartPreviewCache] = useState<Record<number, string>>({});
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showZoomPanel, setShowZoomPanel] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPending, startTransition] = useTransition();
  const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const downloadCanvasRef = useRef<HTMLCanvasElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);

  const handlePanStart = useCallback(
    (clientX: number, clientY: number) => {
      panStartRef.current = { x: clientX, y: clientY, panX: pan.x, panY: pan.y };
    },
    [pan.x, pan.y]
  );

  // Mouse pan
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const start = panStartRef.current;
      if (!start) return;
      setPan({ x: start.panX + e.clientX - start.x, y: start.panY + e.clientY - start.y });
    };
    const onUp = () => {
      panStartRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  // Touch pan
  useEffect(() => {
    const onTouchMove = (e: TouchEvent) => {
      const start = panStartRef.current;
      if (!start || e.touches.length !== 1) return;
      e.preventDefault();
      setPan({ x: start.panX + e.touches[0].clientX - start.x, y: start.panY + e.touches[0].clientY - start.y });
    };
    const onTouchEnd = () => {
      panStartRef.current = null;
    };
    const el = canvasContainerRef.current;
    if (!el) return () => {};
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('touchcancel', onTouchEnd);
    return () => {
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  // Wheel zoom on canvas (prevent page scroll)
  useEffect(() => {
    const el = canvasContainerRef.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      if (!(e.target as Element).closest('[data-zoom-container]')) return;
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.15 : 0.15;
      setZoom((z) => Math.min(4, Math.max(0.5, z + delta)));
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, []);

  const layers = getLayersForRender();
  const activeCat = findCategory(GENERATOR_ID, activeCategory);
  const catState = getCategoryState(activeCategory);
  const colorTargetCategory = getNearestColorSupportingCategory(GENERATOR_ID, activeCategory) ?? activeCategory;
  const colorTargetCat = findCategory(GENERATOR_ID, colorTargetCategory);
  const colorTargetState = getCategoryState(colorTargetCategory);
  const parts = getParts(GENERATOR_ID, activeCategory);
  const mainCategories = getMainCategories(GENERATOR_ID);

  const visibleCategories = mainCategories.filter(cat => {
    const catParts = getParts(GENERATOR_ID, cat.ALIAS || cat.NAME);
    return catParts.length > 0 && Object.keys(catParts[0]?.svg || {}).length > 0;
  });

  const getPreviewUrl = (catName: string, partId: number): string | null => {
    if (catName === 'chara') {
      return charaPreviewCache[partId] ?? null;
    }
    if (partPreviewCache[partId]) {
      return partPreviewCache[partId];
    }
    const cat = findCategory(GENERATOR_ID, catName);
    const state = getCategoryState(catName);
    const part = getParts(GENERATOR_ID, catName).find(p => p.id === partId);
    if (!cat || !part) return null;
    const svg = part.svg.a || part.svg.x || part.svg.y;
    if (!svg) return null;
    const defaults = {
      fillColors: cat.COLOR?.length ? cat.COLOR : undefined,
      gradFrom: cat.GRAD?.[1],
      gradTo: cat.GRAD?.[0],
    };
    return svgToPreviewDataUrl(applyColor(
      svg,
      state?.color || cat.COLOR?.[0] || '#888888',
      state?.colorFrom,
      state?.colorTo,
      defaults
    ));
  };

  // Build composite previews for multi-layer categories (face, hair1, etc.) - SVG for crisp zoom
  useEffect(() => {
    const cat = findCategory(GENERATOR_ID, activeCategory);
    if (!cat || cat.LAYER?.length <= 1 || activeCategory === 'chara') {
      setPartPreviewCache({});
      return;
    }
    const catParts = getParts(GENERATOR_ID, activeCategory);
    const colorState = getCategoryState(activeCategory);
    const cache: Record<number, string> = {};
    for (const part of catParts) {
      const svgStrings = getLayerSvgStringsForCategoryPart(GENERATOR_ID, activeCategory, part.id, {
        color: colorState?.color,
        colorFrom: colorState?.colorFrom,
        colorTo: colorState?.colorTo,
      });
      const url = compositeSvgStringsToPreviewDataUrl(svgStrings);
      if (url) cache[part.id] = url;
    }
    setPartPreviewCache(cache);
  }, [activeCategory, catState?.color, catState?.colorFrom, catState?.colorTo]);

  // Build chara preset previews (full character composite) when chara category is active
  useEffect(() => {
    if (activeCategory !== 'chara') return;
    const charaParts = getParts(GENERATOR_ID, 'chara');
    let cancelled = false;
    const build = async () => {
      const cache: Record<number, string> = {};
      for (const part of charaParts) {
        if (cancelled) return;
        const preset = getCharaPreset(GENERATOR_ID, part.id);
        if (!preset) continue;
        const layers = getLayersForPreset(GENERATOR_ID, preset);
        const url = await compositeLayersToDataUrl(layers);
        if (cancelled) return;
        if (url) cache[part.id] = url;
      }
      if (!cancelled) setCharaPreviewCache(cache);
    };
    build();
    return () => { cancelled = true; };
  }, [activeCategory]);

  // Draw layers onto preview canvas - scale resolution with zoom for crisp rendering
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;

    const validLayers = layers.filter(l => l.url);
    const dpr = window.devicePixelRatio || 1;
    const resolution = Math.round(PREVIEW_SIZE * zoom * dpr);

    if (validLayers.length === 0) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        canvas.width = resolution;
        canvas.height = resolution;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    const loadImage = (url: string): Promise<HTMLImageElement> =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Failed to load ${url}`));
        img.src = url;
      });

    let cancelled = false;
    Promise.all(validLayers.map((l) => loadImage(l.url!)))
      .then((images) => {
        if (cancelled) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = resolution;
        canvas.height = resolution;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        images.forEach((img) => ctx.drawImage(img, 0, 0, canvas.width, canvas.height));
      })
      .catch((err) => {
        if (!cancelled) console.error('Preview render failed:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [layers]);

  // Load state from URL hash on mount
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) {
      const state = decompressState(hash);
      if (state) loadState(state);
    }
  }, [loadState]);

  const drawToCanvas = useCallback(async (): Promise<HTMLCanvasElement | null> => {
    const canvas = downloadCanvasRef.current;
    if (!canvas) return null;

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const validLayers = layers.filter(l => l.url);
    if (validLayers.length === 0) return null;

    canvas.width = PREVIEW_SIZE;
    canvas.height = PREVIEW_SIZE;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const loadImage = (url: string): Promise<HTMLImageElement> =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Failed to load ${url}`));
        img.src = url;
      });

    try {
      const images = await Promise.all(validLayers.map((l) => loadImage(l.url!)));
      images.forEach((img) => ctx.drawImage(img, 0, 0, canvas.width, canvas.height));
      return canvas;
    } catch (err) {
      console.error('Download failed:', err);
      return null;
    }
  }, [layers]);

  const handleDownloadSvg = useCallback(() => {
    const svg = getCompositeSvgString(GENERATOR_ID, avatarState);
    if (!svg) return;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `avatar-${Date.now()}.svg`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  }, [avatarState]);

  const handleDownloadPng = useCallback(async () => {
    const canvas = await drawToCanvas();
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `avatar-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }, [drawToCanvas]);

  const handleDownloadJpg = useCallback(async () => {
    const canvas = await drawToCanvas();
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `avatar-${Date.now()}.jpg`;
    link.href = canvas.toDataURL('image/jpeg', 0.92);
    link.click();
  }, [drawToCanvas]);

  return (
    <div className="h-screen flex flex-col bg-slate-50 overflow-hidden pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
      {/* Header */}
      <header className="flex-shrink-0 bg-white border-b border-slate-200">
        <div className="w-full px-3 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              title="Back to generators"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </Link>
            <h1 className="text-lg sm:text-2xl font-bold text-slate-800 truncate">Origin Avatar Creator</h1>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <button
              onClick={() => startTransition(() => randomize())}
              disabled={isPending}
              title="Random"
              className="p-2.5 text-slate-600 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              {isPending ? (
                <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V6z" />
                  <circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none" />
                  <circle cx="16" cy="8" r="1.5" fill="currentColor" stroke="none" />
                  <circle cx="8" cy="16" r="1.5" fill="currentColor" stroke="none" />
                  <circle cx="16" cy="16" r="1.5" fill="currentColor" stroke="none" />
                  <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
                </svg>
              )}
            </button>
            <button
              onClick={() => setShowDownloadModal(true)}
              title="Download"
              className="p-2.5 text-white bg-rose-500 hover:bg-rose-600 active:bg-rose-700 rounded-lg transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Full-screen split: left = preview, right = controls (stack on mobile) */}
      <main className="flex-1 flex flex-col lg:flex-row min-h-0 w-full">
        {/* Left: Preview */}
        <div className="flex-1 flex flex-col min-w-0 min-h-[35vh] lg:min-h-0 bg-gradient-to-b from-slate-50 to-slate-100 lg:border-r border-slate-200 relative">
          <div
            ref={canvasContainerRef}
            data-zoom-container
            className="relative flex-1 flex items-center justify-center overflow-hidden touch-none cursor-grab active:cursor-grabbing p-4 select-none"
            style={{ touchAction: 'none' }}
            onMouseDown={(e) => e.button === 0 && handlePanStart(e.clientX, e.clientY)}
            onTouchStart={(e) => e.touches.length === 1 && handlePanStart(e.touches[0].clientX, e.touches[0].clientY)}
          >
            <div
              className="flex items-center justify-center origin-center w-full h-full"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              }}
            >
              <canvas
                ref={previewCanvasRef}
                width={PREVIEW_SIZE}
                height={PREVIEW_SIZE}
                className="block w-full h-auto max-h-full aspect-square lg:w-[500px] lg:h-[500px] lg:aspect-auto"
                style={{
                  backgroundColor: '#fff',
                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                }}
              />
            </div>
            {!layers.some(l => l.url) && (
              <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-base pointer-events-none">
                Select parts to preview
              </div>
            )}
          </div>

          {/* Floating buttons - right edge of preview (bottom on mobile to avoid overlap) */}
          <div className="absolute right-3 bottom-3 lg:right-4 lg:top-1/2 lg:-translate-y-1/2 lg:bottom-auto flex flex-row lg:flex-col gap-2 lg:gap-3 z-30">
              <button
                onClick={() => {
                  setShowColorPicker((v) => !v);
                  setShowZoomPanel(false);
                }}
                className={`p-3 lg:p-4 rounded-xl shadow-lg border transition-all min-w-[44px] min-h-[44px] flex items-center justify-center ${
                  showColorPicker
                    ? 'bg-slate-600 text-white border-slate-700'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
                title="Color picker"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                </svg>
              </button>
              <button
                onClick={() => {
                  setShowZoomPanel((v) => !v);
                  setShowColorPicker(false);
                }}
                className={`p-3 lg:p-4 rounded-xl shadow-lg border transition-all min-w-[44px] min-h-[44px] flex items-center justify-center ${
                  showZoomPanel
                    ? 'bg-slate-600 text-white border-slate-700'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
                title="Zoom & Pan"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                </svg>
              </button>
              <button
                onClick={reset}
                title="Reset"
                className="p-3 lg:p-4 rounded-xl shadow-lg border transition-all min-w-[44px] min-h-[44px] flex items-center justify-center bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </button>
          </div>
        </div>

        {/* Right: Controls */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-white overflow-hidden">
          <div className="flex flex-col h-full min-h-0 overflow-hidden">
            {/* Category tabs */}
            <div className="flex-shrink-0 border-b border-slate-200 overflow-x-auto overscroll-x-contain">
                <div className="flex min-w-max">
                  {visibleCategories.map((cat: CharatCategory) => {
                    const key = cat.ALIAS || cat.NAME;
                    const isActive = activeCategory === key;
                    return (
                      <button
                        key={cat.NAME}
                        onClick={() => startTransition(() => setActiveCategory(key))}
                        title={cat.NAME}
                        className={`p-3 sm:p-4 flex items-center justify-center transition-colors min-w-[44px] min-h-[44px] ${
                          isActive
                            ? 'text-slate-700 border-b-2 border-slate-500 bg-slate-100'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 active:bg-slate-100'
                        }`}
                      >
                        <CategoryIcon category={key} generatorId={GENERATOR_ID} size={40} title={cat.NAME} />
                      </button>
                    );
                  })}
                </div>
            </div>

            {/* Parts grid */}
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden p-4 sm:p-5">
              <p className="text-sm font-medium text-slate-500 uppercase tracking-wider mb-3 sm:mb-4 flex-shrink-0">
                {activeCat?.NAME || 'Parts'}
              </p>
              <div className="grid grid-cols-4 sm:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-3 min-h-1 overflow-y-auto overscroll-contain">
                  {parts.map((part) => {
                    const isSelected = catState?.partId === part.id;
                    const previewUrl = getPreviewUrl(activeCategory, part.id);

                    return (
                      <button
                        key={part.id}
                        onClick={() => startTransition(() => selectPart(activeCategory, part.id))}
                        className={`aspect-square rounded-xl flex items-center justify-center transition-all border-2 active:scale-95 ${
                          isSelected
                            ? 'border-slate-500 bg-slate-100 ring-2 ring-slate-200'
                            : 'border-slate-200 bg-slate-50 hover:border-slate-300 hover:bg-slate-100 active:border-slate-300'
                        }`}
                        title={`Part ${part.id}`}
                      >
                        {previewUrl ? (
                          <img src={previewUrl} alt="" className="w-full h-full object-contain object-center p-2" />
                        ) : (
                          <span className="text-xs text-slate-400">{part.id}</span>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      </main>

      <canvas ref={downloadCanvasRef} className="hidden" />

      {/* Color picker panel - left center */}
      <ColorPickerPanel
        key={activeCategory}
        isOpen={showColorPicker}
        onClose={() => setShowColorPicker(false)}
        pallet={pallet}
        currentColor={colorTargetState?.color || colorTargetState?.colorFrom || colorTargetState?.colorTo || ''}
        onColorSelect={(color) => startTransition(() => setCategoryColor(colorTargetCategory, color))}
        activeCategoryName={colorTargetCat?.NAME || 'Color'}
        hasColorSupport={categorySupportsColor(colorTargetCat)}
        hasGradientSupport={categoryHasGradient(colorTargetCat)}
        currentColorFrom={colorTargetState?.colorFrom || ''}
        currentColorTo={colorTargetState?.colorTo || ''}
        onGradientSelect={(from, to) => startTransition(() => setCategoryGradient(colorTargetCategory, from, to))}
      />

      {/* Zoom panel - left center */}
      <ZoomPanel
        isOpen={showZoomPanel}
        onClose={() => setShowZoomPanel(false)}
        zoom={zoom}
        onZoomChange={setZoom}
        panX={pan.x}
        panY={pan.y}
        onPanChange={(x, y) => setPan({ x, y })}
        onPresetSelect={(preset) => {
          const p = ZOOM_PRESETS[preset];
          setZoom(p.zoom);
          setPan({ x: p.panX, y: p.panY });
        }}
      />

      <DownloadModal
        isOpen={showDownloadModal}
        onClose={() => setShowDownloadModal(false)}
        onDownloadSvg={handleDownloadSvg}
        onDownloadPng={handleDownloadPng}
        onDownloadJpg={handleDownloadJpg}
        shareUrl={getShareUrl(GENERATOR_ID, avatarState)}
      />
    </div>
  );
}
