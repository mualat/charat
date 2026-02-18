import { useState, useRef, useCallback, useEffect } from 'react';

interface ColorPickerPanelProps {
  isOpen: boolean;
  onClose: () => void;
  pallet: string[];
  currentColor: string;
  onColorSelect: (color: string) => void;
  activeCategoryName?: string;
  hasColorSupport?: boolean;
  /** When true, show gradient picker (From/To) instead of single color */
  hasGradientSupport?: boolean;
  currentColorFrom?: string;
  currentColorTo?: string;
  onGradientSelect?: (colorFrom: string, colorTo: string) => void;
}

const THROTTLE_MS = 100;

export function ColorPickerPanel({
  isOpen,
  onClose,
  pallet,
  currentColor,
  onColorSelect,
  activeCategoryName = 'Color',
  hasColorSupport = true,
  hasGradientSupport = false,
  currentColorFrom = '',
  currentColorTo = '',
  onGradientSelect,
}: ColorPickerPanelProps) {
  const lastEmitRef = useRef<number>(0);
  const pendingRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);

  // Optimistic display: update immediately while parent state updates in transition
  const [optimisticColor, setOptimisticColor] = useState<string | null>(null);
  const [optimisticFrom, setOptimisticFrom] = useState<string | null>(null);
  const [optimisticTo, setOptimisticTo] = useState<string | null>(null);

  // Clear optimistic when props sync (e.g. after transition completes)
  useEffect(() => {
    setOptimisticColor(null);
    setOptimisticFrom(null);
    setOptimisticTo(null);
  }, [currentColor, currentColorFrom, currentColorTo]);

  const displayColor = optimisticColor ?? currentColor;
  const displayFrom = optimisticFrom ?? currentColorFrom;
  const displayTo = optimisticTo ?? currentColorTo;

  const emitColor = useCallback(
    (color: string) => {
      setOptimisticColor(color);
      onColorSelect(color);
      lastEmitRef.current = Date.now();
      pendingRef.current = null;
    },
    [onColorSelect]
  );

  const handleColorInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const color = e.target.value;
      const now = Date.now();
      if (now - lastEmitRef.current >= THROTTLE_MS) {
        emitColor(color);
      } else {
        pendingRef.current = color;
        if (rafRef.current == null) {
          rafRef.current = requestAnimationFrame(() => {
            rafRef.current = null;
            if (pendingRef.current != null) {
              emitColor(pendingRef.current);
            }
          });
        }
      }
    },
    [emitColor]
  );

  const handleGradientFromChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const from = e.target.value;
      setOptimisticFrom(from);
      onGradientSelect?.(from, displayTo || '#888888');
    },
    [onGradientSelect, displayTo]
  );

  const handleGradientToChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const to = e.target.value;
      setOptimisticTo(to);
      onGradientSelect?.(displayFrom || '#888888', to);
    },
    [onGradientSelect, displayFrom]
  );

  const flushPending = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (pendingRef.current != null) {
      emitColor(pendingRef.current);
    }
  }, [emitColor]);

  useEffect(() => () => {
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
  }, []);

  if (!isOpen) return null;

  return (
    <div
      className="fixed left-4 right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] sm:left-6 sm:right-auto sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 z-40 flex flex-col gap-4 bg-white rounded-xl shadow-lg border border-slate-200 p-5 w-auto sm:w-[220px] max-h-[70vh] sm:max-h-none overflow-y-auto"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-slate-600 uppercase tracking-wider">
          {hasColorSupport ? activeCategoryName : 'Color'}
        </span>
        <button
          onClick={onClose}
          className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-700"
          aria-label="Close"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {!hasColorSupport && (
        <p className="text-sm text-slate-500">Select a category with color (e.g. base, hair)</p>
      )}

      {/* Color picker - vertical layout */}
      <div className={`flex flex-col gap-4 ${!hasColorSupport ? 'opacity-60 pointer-events-none' : ''}`}>
        {hasGradientSupport && onGradientSelect ? (
          <>
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">From</span>
                <input
                  type="color"
                  value={displayFrom || '#888888'}
                  onChange={handleGradientFromChange}
                  className="w-full h-10 rounded-lg border-2 border-slate-200 cursor-pointer"
                />
                <span className="text-xs text-slate-500 font-mono">{displayFrom || '#888888'}</span>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">To</span>
                <input
                  type="color"
                  value={displayTo || '#888888'}
                  onChange={handleGradientToChange}
                  className="w-full h-10 rounded-lg border-2 border-slate-200 cursor-pointer"
                />
                <span className="text-xs text-slate-500 font-mono">{displayTo || '#888888'}</span>
              </div>
              <div
                className="h-3 rounded-md border border-slate-200"
                style={{
                  background: `linear-gradient(to right, ${displayFrom || '#888888'}, ${displayTo || '#888888'})`,
                }}
                aria-hidden
              />
            </div>
            <div className="flex flex-col gap-2 max-h-40 overflow-y-auto">
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Presets (solid)</span>
              {pallet.map((color) => (
                <button
                  key={color}
                  onClick={() => {
                    setOptimisticFrom(color);
                    setOptimisticTo(color);
                    onGradientSelect(color, color);
                  }}
                  className={`flex items-center gap-3 w-full py-2 px-3 rounded-lg border-2 transition-all ${
                    displayFrom === color && displayTo === color
                      ? 'border-slate-500 ring-2 ring-slate-200 bg-slate-100'
                      : 'border-slate-200 hover:border-slate-300 bg-slate-50/50'
                  }`}
                  title={color}
                >
                  <span
                    className="w-6 h-6 rounded flex-shrink-0 border border-slate-200"
                    style={{ backgroundColor: color }}
                  />
                  <span className="text-xs text-slate-600 truncate font-mono">{color}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col items-center gap-2">
              <input
                type="color"
                value={displayColor || '#888888'}
                onChange={handleColorInputChange}
                onBlur={flushPending}
                className="w-full h-12 rounded-lg border-2 border-slate-200 cursor-pointer"
              />
              <span className="text-sm text-slate-500 font-mono">{displayColor || '#888888'}</span>
            </div>
            <div className="flex flex-col gap-2 max-h-56 overflow-y-auto">
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Presets</span>
              {pallet.map((color) => (
                <button
                  key={color}
                  onClick={() => {
                    setOptimisticColor(color);
                    onColorSelect(color);
                  }}
                  className={`flex items-center gap-3 w-full py-2.5 px-3 rounded-lg border-2 transition-all ${
                    displayColor === color
                      ? 'border-slate-500 ring-2 ring-slate-200 bg-slate-100'
                      : 'border-slate-200 hover:border-slate-300 bg-slate-50/50'
                  }`}
                  title={color}
                >
                  <span
                    className="w-8 h-8 rounded-md flex-shrink-0 border border-slate-200"
                    style={{ backgroundColor: color }}
                  />
                  <span className="text-sm text-slate-600 truncate font-mono">{color}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
