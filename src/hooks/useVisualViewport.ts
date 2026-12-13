import { useEffect, useLayoutEffect } from 'react';

interface VisibleViewportMetrics {
  width: number;
  height: number;
  top: number;
  bottomOffset: number;
}

function readVisibleViewport(): VisibleViewportMetrics {
  if (typeof window === 'undefined') {
    return { width: 1440, height: 900, top: 0, bottomOffset: 0 };
  }

  const docEl = document.documentElement;
  const layoutWidth = window.innerWidth || docEl.clientWidth || 1440;
  const layoutHeight = window.innerHeight || docEl.clientHeight || 900;
  const clientWidth = docEl.clientWidth > 0 ? docEl.clientWidth : layoutWidth;
  const clientHeight = docEl.clientHeight > 0 ? docEl.clientHeight : layoutHeight;
  const vv = window.visualViewport;
  const isPinchZoomed = Boolean(vv && Number.isFinite(vv.scale) && vv.scale > 1.01);
  const vvTop = vv && !isPinchZoomed ? Math.max(0, Math.round(vv.offsetTop)) : 0;
  const vvWidth = vv && !isPinchZoomed && vv.width > 0 ? vv.width : layoutWidth;
  const vvHeight = vv && !isPinchZoomed && vv.height > 0 ? vv.height : layoutHeight;

  const visibleWidth = Math.max(240, Math.round(Math.min(layoutWidth, clientWidth, vvWidth)));
  const visibleHeight = Math.max(240, Math.round(Math.min(layoutHeight, clientHeight, vvHeight)));
  const bottomOffset = Math.max(0, Math.round(layoutHeight - (vvTop + visibleHeight)));

  return {
    width: visibleWidth,
    height: visibleHeight,
    top: vvTop,
    bottomOffset,
  };
}

let lastAppliedTop = -1;
let lastAppliedHeight = -1;
let lastAppliedBottomOffset = -1;

function applyViewportCssVars(metrics: VisibleViewportMetrics): void {
  if (typeof document === 'undefined') return;
  const rootStyle = document.documentElement.style;
  let changed = false;
  if (metrics.top !== lastAppliedTop) {
    lastAppliedTop = metrics.top;
    rootStyle.setProperty('--app-viewport-top', `${metrics.top}px`);
    changed = true;
  }
  if (metrics.height !== lastAppliedHeight) {
    lastAppliedHeight = metrics.height;
    rootStyle.setProperty('--app-viewport-height', `${metrics.height}px`);
    changed = true;
  }
  if (metrics.bottomOffset !== lastAppliedBottomOffset) {
    lastAppliedBottomOffset = metrics.bottomOffset;
    rootStyle.setProperty('--app-viewport-bottom-offset', `${metrics.bottomOffset}px`);
    changed = true;
  }
  if (changed && typeof window !== 'undefined') {
    window.dispatchEvent(new Event('studio-dock-metrics'));
  }
}

/**
 * Syncs exact visible viewport CSS custom properties across desktop, tablet (iPadOS/Android),
 * mobile browsers, and embedded preview frames with zero React state re-renders.
 */
export function useVisualViewport(): void {
  useLayoutEffect(() => {
    applyViewportCssVars(readVisibleViewport());
  }, []);

  useEffect(() => {
    let rafId = 0;

    const syncViewport = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const vv = window.visualViewport;
        const isPinchZoomed = Boolean(vv && Number.isFinite(vv.scale) && vv.scale > 1.01);
        if (!isPinchZoomed && (window.scrollY !== 0 || window.scrollX !== 0)) {
          window.scrollTo(0, 0);
        }
        applyViewportCssVars(readVisibleViewport());
      });
    };

    syncViewport();

    const vv = window.visualViewport;
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncViewport) : null;
    resizeObserver?.observe(document.documentElement);

    window.addEventListener('resize', syncViewport, { passive: true });
    window.addEventListener('orientationchange', syncViewport, { passive: true });
    window.addEventListener('pageshow', syncViewport, { passive: true });
    vv?.addEventListener('resize', syncViewport, { passive: true });
    vv?.addEventListener('scroll', syncViewport, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.removeEventListener('pageshow', syncViewport);
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', syncViewport);
    };
  }, []);
}
