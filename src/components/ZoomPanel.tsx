export type ZoomPreset = 'body' | 'hair' | 'face' | 'bottom' | 'full';

export const ZOOM_PRESETS: Record<ZoomPreset, { zoom: number; panX: number; panY: number }> = {
  full: { zoom: 1, panX: 0, panY: 0 },
  body: { zoom: 1.2, panX: 0, panY: 20 },
  hair: { zoom: 1.8, panX: 0, panY: -80 },
  face: { zoom: 2, panX: 0, panY: -40 },
  bottom: { zoom: 1.5, panX: 0, panY: 100 },
};

interface ZoomPanelProps {
  isOpen: boolean;
  onClose: () => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  panX: number;
  panY: number;
  onPanChange: (x: number, y: number) => void;
  onPresetSelect: (preset: ZoomPreset) => void;
}

const PRESETS: { id: ZoomPreset; label: string }[] = [
  { id: 'full', label: 'Full body' },
  { id: 'body', label: 'Body' },
  { id: 'hair', label: 'Hair / Top' },
  { id: 'face', label: 'Face' },
  { id: 'bottom', label: 'Bottom' },
];

export function ZoomPanel({
  isOpen,
  onClose,
  zoom,
  onZoomChange,
  panX,
  panY,
  onPanChange,
  onPresetSelect,
}: ZoomPanelProps) {
  if (!isOpen) return null;

  const handleZoomIn = () => onZoomChange(Math.min(zoom + 0.25, 4));
  const handleZoomOut = () => onZoomChange(Math.max(zoom - 0.25, 0.5));

  const panStep = 20;
  return (
    <div
      className="fixed left-4 right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] sm:left-6 sm:right-auto sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 z-40 flex flex-col gap-4 bg-white rounded-xl shadow-lg border border-slate-200 p-5 w-auto sm:w-[220px] max-h-[70vh] sm:max-h-none overflow-y-auto"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-slate-600 uppercase tracking-wider">Zoom & Pan</span>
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

      {/* Zoom controls */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Zoom</span>
        <div className="flex items-center gap-2">
          <button
            onClick={handleZoomOut}
            className="p-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
            aria-label="Zoom out"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
            </svg>
          </button>
          <span className="flex-1 text-center text-base font-medium text-slate-700">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={handleZoomIn}
            className="p-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
            aria-label="Zoom in"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>
        </div>
      </div>

      {/* Pan controls */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Pan</span>
        <div className="grid grid-cols-3 gap-1.5">
          <div />
          <button
            onClick={() => onPanChange(panX, panY - panStep)}
            className="p-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
            aria-label="Pan up"
          >
            <svg className="w-5 h-5 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
            </svg>
          </button>
          <div />
          <button
            onClick={() => onPanChange(panX - panStep, panY)}
            className="p-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
            aria-label="Pan left"
          >
            <svg className="w-5 h-5 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button
            onClick={() => onPanChange(0, 0)}
            className="p-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs"
            title="Reset"
          >
            •
          </button>
          <button
            onClick={() => onPanChange(panX + panStep, panY)}
            className="p-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
            aria-label="Pan right"
          >
            <svg className="w-5 h-5 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <div />
          <button
            onClick={() => onPanChange(panX, panY + panStep)}
            className="p-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
            aria-label="Pan down"
          >
            <svg className="w-5 h-5 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          <div />
        </div>
      </div>

      {/* Preset positions */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Position</span>
        {PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => onPresetSelect(p.id)}
            className="w-full py-2.5 px-4 rounded-lg text-left text-base bg-slate-50 hover:bg-slate-100 border border-slate-200 hover:border-slate-300 transition-colors"
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
