import { useState } from 'react';

export interface DownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDownloadSvg: () => void;
  onDownloadPng: () => void;
  onDownloadJpg: () => void;
  shareUrl: string;
}

export function DownloadModal({
  isOpen,
  onClose,
  onDownloadSvg,
  onDownloadPng,
  onDownloadJpg,
  shareUrl,
}: DownloadModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard not available */
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-slate-800">Download & Share</h2>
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

        {/* Download options */}
        <div className="mb-6">
          <p className="text-sm font-medium text-slate-500 uppercase tracking-wider mb-3">Download</p>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => {
                onDownloadSvg();
              }}
              className="flex flex-col items-center gap-2 py-3 px-2 rounded-xl border-2 border-slate-200 hover:border-rose-300 hover:bg-rose-50 transition-colors"
            >
              <span className="text-xs font-medium text-slate-600">SVG</span>
              <svg className="w-8 h-8 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </button>
            <button
              onClick={() => {
                onDownloadPng();
              }}
              className="flex flex-col items-center gap-2 py-3 px-2 rounded-xl border-2 border-slate-200 hover:border-rose-300 hover:bg-rose-50 transition-colors"
            >
              <span className="text-xs font-medium text-slate-600">PNG</span>
              <svg className="w-8 h-8 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </button>
            <button
              onClick={() => {
                onDownloadJpg();
              }}
              className="flex flex-col items-center gap-2 py-3 px-2 rounded-xl border-2 border-slate-200 hover:border-rose-300 hover:bg-rose-50 transition-colors"
            >
              <span className="text-xs font-medium text-slate-600">JPG</span>
              <svg className="w-8 h-8 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </button>
          </div>
        </div>

        {/* Share section */}
        <div>
          <p className="text-sm font-medium text-slate-500 uppercase tracking-wider mb-3">Share</p>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 bg-slate-50 text-slate-600 truncate"
            />
            <button
              onClick={handleCopyShare}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                copied
                  ? 'bg-green-500 text-white'
                  : 'bg-rose-500 text-white hover:bg-rose-600 active:bg-rose-700'
              }`}
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-2">
            Share this link to let others view your avatar. Uses compressed URL (#hash).
          </p>
        </div>
      </div>
    </div>
  );
}
