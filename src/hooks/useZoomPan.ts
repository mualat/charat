import { useState, useRef, useCallback, useEffect } from 'react';

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 4;
const ZOOM_DELTA = 0.15;

/**
 * Hook for smooth zoom and pan with RAF throttling.
 * Updates transform via ref during interaction to avoid React re-renders,
 * then syncs to state at most once per frame for ZoomPanel etc.
 */
export function useZoomPan(containerRef: React.RefObject<HTMLElement | null>) {
  const [zoom, setZoomState] = useState(1);
  const [pan, setPanState] = useState({ x: 0, y: 0 });

  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const transformRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  // Keep refs in sync with state (e.g. when ZoomPanel or preset changes zoom/pan)
  zoomRef.current = zoom;
  panRef.current = pan;

  const applyTransform = useCallback(() => {
    const el = transformRef.current;
    if (el) {
      el.style.transform = `translate(${panRef.current.x}px, ${panRef.current.y}px) scale(${zoomRef.current})`;
    }
  }, []);

  const flushToState = useCallback(() => {
    rafRef.current = null;
    setZoomState(zoomRef.current);
    setPanState({ ...panRef.current });
  }, []);

  const scheduleFlush = useCallback(() => {
    if (rafRef.current != null) return;
    rafRef.current = requestAnimationFrame(flushToState);
  }, [flushToState]);

  const setZoom = useCallback(
    (valueOrUpdater: number | ((z: number) => number)) => {
      const next = typeof valueOrUpdater === 'function' ? valueOrUpdater(zoomRef.current) : valueOrUpdater;
      const clamped = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, next));
      zoomRef.current = clamped;
      applyTransform();
      scheduleFlush();
    },
    [applyTransform, scheduleFlush]
  );

  const setPan = useCallback(
    (xOrUpdater: number | { x: number; y: number } | ((p: { x: number; y: number }) => { x: number; y: number }), y?: number) => {
      if (typeof xOrUpdater === 'function') {
        panRef.current = xOrUpdater(panRef.current);
      } else if (typeof xOrUpdater === 'object' && xOrUpdater !== null && 'x' in xOrUpdater) {
        panRef.current = { x: xOrUpdater.x, y: xOrUpdater.y };
      } else if (y !== undefined) {
        panRef.current = { x: xOrUpdater as number, y };
      }
      applyTransform();
      scheduleFlush();
    },
    [applyTransform, scheduleFlush]
  );

  const handlePanStart = useCallback((clientX: number, clientY: number) => {
    panStartRef.current = { x: clientX, y: clientY, panX: panRef.current.x, panY: panRef.current.y };
  }, []);

  // Apply initial transform when ref is attached
  useEffect(() => {
    applyTransform();
  }, [applyTransform]);

  // Wheel handler: zoom toward cursor (point under mouse stays fixed)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      if (!(e.target as Element).closest('[data-zoom-container]')) return;
      e.preventDefault();
      const delta = e.deltaY > 0 ? -ZOOM_DELTA : ZOOM_DELTA;
      const newZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoomRef.current + delta));
      if (newZoom === zoomRef.current) return;

      // Zoom toward cursor: keep the point under the mouse fixed
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const mouseRelX = e.clientX - centerX;
      const mouseRelY = e.clientY - centerY;
      const scaleFactor = newZoom / zoomRef.current;
      panRef.current = {
        x: mouseRelX - (mouseRelX - panRef.current.x) * scaleFactor,
        y: mouseRelY - (mouseRelY - panRef.current.y) * scaleFactor,
      };
      zoomRef.current = newZoom;
      applyTransform();
      scheduleFlush();
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, [containerRef, applyTransform, scheduleFlush]);

  // Pan: mousemove/mouseup
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const start = panStartRef.current;
      if (!start) return;
      panRef.current = {
        x: start.panX + e.clientX - start.x,
        y: start.panY + e.clientY - start.y,
      };
      applyTransform();
      scheduleFlush();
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
  }, [applyTransform, scheduleFlush]);

  // Pan: touch
  useEffect(() => {
    const onTouchMove = (e: TouchEvent) => {
      const start = panStartRef.current;
      if (!start || e.touches.length !== 1) return;
      e.preventDefault();
      panRef.current = {
        x: start.panX + e.touches[0].clientX - start.x,
        y: start.panY + e.touches[0].clientY - start.y,
      };
      applyTransform();
      scheduleFlush();
    };
    const onTouchEnd = () => {
      panStartRef.current = null;
    };
    const el = containerRef.current;
    if (!el) return () => {};
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('touchcancel', onTouchEnd);
    return () => {
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [containerRef, applyTransform, scheduleFlush]);

  return {
    zoom,
    pan,
    setZoom,
    setPan,
    handlePanStart,
    transformRef,
  };
}
