import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  CaseSensitive,
  Check,
  ChevronDown,
  ChevronUp,
  Grid2x2,
  Layers,
  Link2,
  Monitor,
  MoreVertical,
  Paperclip,
  Rotate3d,
  RotateCw,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Watch,
  ZoomIn,
} from 'lucide-react';
import {
  BACKGROUND_PRESETS,
  BEZEL_FINISH_LIST,
  BezelFinishId,
  CornerTextSize,
  CornerTextTone,
  HOURGLASS_SCENE_LAYOUTS,
  HourglassSceneId,
  SCENE_BUTTON_LABELS,
  SCENE_STAGE_LABELS,
  StudioPageId,
  StudioThemeId,
  THEME_SCENES,
} from '../../types/studio';
import {
  loadPersistedScalePercent,
  savePersistedScalePercent,
} from '../../utils/studioStorage';
import type { MobileControlPanelId } from './MobileControlPopover';
import { StudioRangeSlider } from './StudioRangeSlider';
import { ThemeDropdown } from './ThemeDropdown';

const loadCornerTextPopover = () => import('./CornerTextPopover');
const loadMobileControlPopover = () => import('./MobileControlPopover');
const loadUrlPopover = () => import('./UrlPopover');
const loadAssetTray = () => import('./AssetTray');

const prefetchCornerTextPopover = () => {
  void loadCornerTextPopover();
};
const prefetchMobileControlPopover = () => {
  void loadMobileControlPopover();
};
const prefetchUrlPopover = () => {
  void loadUrlPopover();
};
const prefetchAssetTray = () => {
  void loadAssetTray();
};

const CornerTextPopover = lazy(() =>
  loadCornerTextPopover().then((m) => ({ default: m.CornerTextPopover }))
);
const MobileControlPopover = lazy(() =>
  loadMobileControlPopover().then((m) => ({ default: m.MobileControlPopover }))
);
const UrlPopover = lazy(() =>
  loadUrlPopover().then((m) => ({ default: m.UrlPopover }))
);

const COMPACT_DOCK_BREAKPOINT_QUERY = '(max-width: 1024px)';

function useIsCompactDockViewport(): boolean {
  const [isCompact, setIsCompact] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia(COMPACT_DOCK_BREAKPOINT_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(COMPACT_DOCK_BREAKPOINT_QUERY);
    const sync = () => setIsCompact(mql.matches);
    sync();
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', sync);
      return () => mql.removeEventListener('change', sync);
    }
    mql.addListener(sync);
    return () => mql.removeListener(sync);
  }, []);

  return isCompact;
}

interface StageScaleState {
  scalePercent: number;
  handleChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  handlePointerDown: () => void;
  resetScale: () => void;
}

function useStageScale(
  stageScaleTargetRef: React.RefObject<HTMLDivElement | null>,
  scaleResetNonce: number,
  isInactive = false
): StageScaleState {
  const [scalePercent, setScalePercent] = useState<number>(() => {
    const target = stageScaleTargetRef.current;
    if (target) {
      const inlineVal = target.style.getPropertyValue('--stage-user-scale');
      const parsed = parseFloat(inlineVal);
      if (Number.isFinite(parsed) && parsed > 0) {
        return Math.max(75, Math.min(110, Math.round(parsed * 100)));
      }
    }
    return loadPersistedScalePercent();
  });

  const rafIdRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const latestScaleRef = useRef<number>(scalePercent);
  const lastHandledResetNonceRef = useRef<number>(scaleResetNonce);
  const cleanupPointerRef = useRef<(() => void) | null>(null);

  const syncNativeScaleFlag = useCallback((el: HTMLDivElement, userScale: number) => {
    const fitRaw = parseFloat(el.style.getPropertyValue('--stage-fit-scale'));
    const fit = Number.isFinite(fitRaw) && fitRaw > 0 ? fitRaw : 1;
    if (Math.abs(fit * userScale - 1) < 0.001) {
      el.dataset.nativeScale = 'true';
    } else {
      delete el.dataset.nativeScale;
    }
  }, []);

  const applyScaleCssVar = useCallback(
    (nextPercent: number) => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
      rafIdRef.current = requestAnimationFrame(() => {
        rafIdRef.current = null;
        const el = stageScaleTargetRef.current;
        if (el) {
          const userScale = nextPercent / 100;
          el.style.setProperty('--stage-user-scale', String(userScale));
          syncNativeScaleFlag(el, userScale);
        }
      });
    },
    [stageScaleTargetRef, syncNativeScaleFlag]
  );

  useEffect(() => {
    const el = stageScaleTargetRef.current;
    if (el) {
      const userScale = latestScaleRef.current / 100;
      el.style.setProperty('--stage-user-scale', String(userScale));
      syncNativeScaleFlag(el, userScale);
    }

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        savePersistedScalePercent(latestScaleRef.current);
      }
      cleanupPointerRef.current?.();
      cleanupPointerRef.current = null;
      if (stageScaleTargetRef.current) {
        delete stageScaleTargetRef.current.dataset.scaling;
      }
    };
  }, [stageScaleTargetRef, syncNativeScaleFlag]);

  useEffect(() => {
    if (!isInactive) return;
    cleanupPointerRef.current?.();
    cleanupPointerRef.current = null;
    if (stageScaleTargetRef.current) {
      delete stageScaleTargetRef.current.dataset.scaling;
    }
  }, [isInactive, stageScaleTargetRef]);

  const resetScale = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    latestScaleRef.current = 100;
    setScalePercent(100);
    applyScaleCssVar(100);
    savePersistedScalePercent(100);
  }, [applyScaleCssVar]);

  useEffect(() => {
    if (scaleResetNonce === lastHandledResetNonceRef.current) return;
    lastHandledResetNonceRef.current = scaleResetNonce;
    resetScale();
  }, [scaleResetNonce, resetScale]);

  const handleChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const parsed = Number(event.target.value);
      if (!Number.isFinite(parsed)) return;
      const nextPercent = Math.max(75, Math.min(110, Math.round(parsed)));
      latestScaleRef.current = nextPercent;
      setScalePercent(nextPercent);
      applyScaleCssVar(nextPercent);

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        savePersistedScalePercent(nextPercent);
      }, 150);
    },
    [applyScaleCssVar]
  );

  const handlePointerDown = useCallback(() => {
    const el = stageScaleTargetRef.current;
    if (el) {
      el.dataset.scaling = 'true';
    }

    cleanupPointerRef.current?.();
    const finishScaling = () => {
      if (stageScaleTargetRef.current) {
        delete stageScaleTargetRef.current.dataset.scaling;
      }
      cleanupPointerRef.current = null;
    };

    const onEnd = () => {
      finishScaling();
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      window.removeEventListener('blur', onEnd);
    };
    window.addEventListener('pointerup', onEnd, { once: true });
    window.addEventListener('pointercancel', onEnd, { once: true });
    window.addEventListener('blur', onEnd, { once: true });
    cleanupPointerRef.current = () => {
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      window.removeEventListener('blur', onEnd);
    };
  }, [stageScaleTargetRef]);

  return {
    scalePercent,
    handleChange,
    handlePointerDown,
    resetScale,
  };
}

interface DesktopStageScaleControlProps {
  stageScaleTargetRef: React.RefObject<HTMLDivElement | null>;
  scaleResetNonce: number;
  isInactive: boolean;
  isLightSurface: boolean;
}

const DesktopStageScaleControl: React.FC<DesktopStageScaleControlProps> = React.memo(
  ({ stageScaleTargetRef, scaleResetNonce, isInactive, isLightSurface }) => {
    const { scalePercent, handleChange, handlePointerDown } = useStageScale(
      stageScaleTargetRef,
      scaleResetNonce,
      isInactive
    );

    return (
      <div className="flex items-center gap-2 pl-2.5 pr-2 shrink-0">
        <span
          className={`text-[11px] font-semibold tracking-tight whitespace-nowrap shrink-0 ${
            isLightSurface ? 'text-neutral-600' : 'text-neutral-400'
          }`}
        >
          Scale
        </span>
        <StudioRangeSlider
          min={75}
          max={110}
          step={1}
          value={scalePercent}
          isLightSurface={isLightSurface}
          widthClassName="w-[88px]"
          ariaLabel="Stage zoom scale"
          ariaValueText={`${scalePercent}%`}
          onChange={handleChange}
          onPointerDown={handlePointerDown}
        />
        <span
          aria-hidden="true"
          className={`inline-flex items-center justify-end font-mono-tabular tabular-nums text-[11px] font-semibold leading-none min-w-[44px] text-right whitespace-nowrap shrink-0 select-none ${
            isLightSurface ? 'text-neutral-900' : 'text-neutral-100'
          }`}
        >
          {scalePercent}%
        </span>
      </div>
    );
  }
);

DesktopStageScaleControl.displayName = 'DesktopStageScaleControl';

interface CompactDockScaleProviderProps {
  stageScaleTargetRef: React.RefObject<HTMLDivElement | null>;
  scaleResetNonce: number;
  isInactive: boolean;
  children: (scale: StageScaleState) => React.ReactNode;
}

const CompactDockScaleProvider: React.FC<CompactDockScaleProviderProps> = ({
  stageScaleTargetRef,
  scaleResetNonce,
  isInactive,
  children,
}) => {
  const scale = useStageScale(stageScaleTargetRef, scaleResetNonce, isInactive);
  return <>{children(scale)}</>;
};

interface StudioControlsProps {
  activeTheme: StudioThemeId;
  activeScene: StudioPageId;
  backgroundTone: number;
  isTransparentBackdrop: boolean;
  showBezel: boolean;
  bezelFinish: BezelFinishId;
  isLightSurface: boolean;
  isCapturing: boolean;
  isMinimized: boolean;
  assetCount: number;
  themeMenuOpen: boolean;
  assetTrayOpen: boolean;
  urlPopoverOpen: boolean;
  cornerTextPopoverOpen: boolean;
  freefallPanelOpen: boolean;
  activeMobilePanel: MobileControlPanelId | null;
  customUrl: string | null;
  cornerText: string;
  cornerTextSize: CornerTextSize;
  cornerTextTone: CornerTextTone;
  scaleResetNonce: number;
  stageScaleTargetRef: React.RefObject<HTMLDivElement | null>;
  onToggleThemeMenu: () => void;
  onCloseThemeMenu: () => void;
  onSelectTheme: (theme: StudioThemeId) => void;
  onSelectScene: (scene: StudioPageId) => void;
  onToggleFreefallPanel: () => void;
  onToggleMobilePanel: (panel: MobileControlPanelId) => void;
  onCloseMobilePanel: () => void;
  onToggleTransparentBackdrop: () => void;
  onSelectBackgroundTone: (tone: number) => void;
  onToggleBezel: () => void;
  onSelectBezelFinish: (finish: BezelFinishId) => void;
  onToggleAssetTray: () => void;
  onToggleCornerTextPopover: () => void;
  onCloseCornerTextPopover: () => void;
  onChangeCornerText: (nextText: string) => void;
  onChangeCornerTextSize: (nextSize: CornerTextSize) => void;
  onChangeCornerTextTone: (nextTone: CornerTextTone) => void;
  onClearCornerText: () => void;
  onToggleUrlPopover: () => void;
  onCloseUrlPopover: () => void;
  onApplyCustomUrl: (normalizedUrl: string, displayHost: string) => void;
  onClearCustomUrl: () => void;
  onResetFrames: () => void;
  onReloadFrames: () => void;
  onToggleMinimized: () => void;
}

export const StudioControls: React.FC<StudioControlsProps> = React.memo(
  ({
    activeTheme,
    activeScene,
    backgroundTone,
    isTransparentBackdrop,
    showBezel,
    bezelFinish,
    isLightSurface,
    isCapturing,
    isMinimized,
    assetCount,
    themeMenuOpen,
    assetTrayOpen,
    urlPopoverOpen,
    cornerTextPopoverOpen,
    freefallPanelOpen,
    activeMobilePanel,
    customUrl,
    cornerText,
    cornerTextSize,
    cornerTextTone,
    scaleResetNonce,
    stageScaleTargetRef,
    onToggleThemeMenu,
    onCloseThemeMenu,
    onSelectTheme,
    onSelectScene,
    onToggleFreefallPanel,
    onToggleMobilePanel,
    onCloseMobilePanel,
    onToggleTransparentBackdrop,
    onSelectBackgroundTone,
    onToggleBezel,
    onSelectBezelFinish,
    onToggleAssetTray,
    onToggleCornerTextPopover,
    onCloseCornerTextPopover,
    onChangeCornerText,
    onChangeCornerTextSize,
    onChangeCornerTextTone,
    onClearCornerText,
    onToggleUrlPopover,
    onCloseUrlPopover,
    onApplyCustomUrl,
    onClearCustomUrl,
    onResetFrames,
    onReloadFrames,
    onToggleMinimized,
  }) => {
    const isCompactDockViewport = useIsCompactDockViewport();
    const hasLoadedCornerTextRef = useRef(false);
    const hasLoadedUrlPopoverRef = useRef(false);
    const hasLoadedMobilePopoverRef = useRef(false);
    if (cornerTextPopoverOpen) hasLoadedCornerTextRef.current = true;
    if (urlPopoverOpen) hasLoadedUrlPopoverRef.current = true;
    if (activeMobilePanel !== null) hasLoadedMobilePopoverRef.current = true;

    useEffect(() => {
      if (!isCompactDockViewport && activeMobilePanel !== null) {
        onCloseMobilePanel();
      }
    }, [isCompactDockViewport, activeMobilePanel, onCloseMobilePanel]);

    const dockShellRef = useRef<HTMLDivElement | null>(null);
    const dockRef = useRef<HTMLElement | null>(null);
    const lastDockMetricsRef = useRef({ height: -1, topOffset: -1, availableAbove: -1 });
    const setDockElement = useCallback((node: HTMLElement | null) => {
      dockRef.current = node;
    }, []);

    useEffect(() => {
      const node = dockRef.current;
      if (!node) return;

      let rafId = 0;

      const updateDockMetrics = () => {
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          const vv = window.visualViewport;
          if (vv && Number.isFinite(vv.scale) && vv.scale > 1.01) {
            return;
          }
          const rect = node.getBoundingClientRect();
          // Use unscaled offsetHeight alongside getBoundingClientRect so the m3-dock-enter
          // scale(0.96) entrance animation never under-reports the dock's resting height.
          const height = Math.max(Math.round(rect.height), Math.round(node.offsetHeight));
          if (height > 0) {
            const rootStyle = document.documentElement.style;
            const layoutHeight = window.innerHeight || document.documentElement.clientHeight || height;
            const vvTop = vv ? Math.max(0, vv.offsetTop) : 0;
            const visibleBottom = vv ? vvTop + vv.height : layoutHeight;
            const shell = dockShellRef.current;
            const shellComputed = shell ? window.getComputedStyle(shell) : null;
            const shellBottomGap = shellComputed ? parseFloat(shellComputed.bottom) || 0 : 20;
            const shellBottomPad = shellComputed ? parseFloat(shellComputed.paddingBottom) || 0 : 12;
            const layoutTopOffset = Math.round(height + shellBottomGap + shellBottomPad);
            const visualTopOffset = Math.round(layoutHeight - rect.top);
            const topOffsetFromBottom = Math.max(height, layoutTopOffset, visualTopOffset);
            const effectiveTop = Math.min(
              rect.top,
              layoutHeight - topOffsetFromBottom,
              visibleBottom - height - shellBottomGap
            );
            const availableAbove = Math.max(150, Math.round(effectiveTop - (vvTop + 72)));

            const prevMetrics = lastDockMetricsRef.current;
            let metricsChanged = false;
            if (height !== prevMetrics.height) {
              prevMetrics.height = height;
              rootStyle.setProperty('--studio-dock-height', `${height}px`);
              metricsChanged = true;
            }
            if (topOffsetFromBottom !== prevMetrics.topOffset) {
              prevMetrics.topOffset = topOffsetFromBottom;
              rootStyle.setProperty('--studio-dock-top-offset', `${topOffsetFromBottom}px`);
              metricsChanged = true;
            }
            if (availableAbove !== prevMetrics.availableAbove) {
              prevMetrics.availableAbove = availableAbove;
              rootStyle.setProperty('--studio-dock-available-above', `${availableAbove}px`);
            }
            if (metricsChanged) {
              window.dispatchEvent(new Event('studio-dock-metrics'));
            }
          }
        });
      };

      updateDockMetrics();
      const observer =
        typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateDockMetrics) : null;
      observer?.observe(node);
      if (dockShellRef.current) {
        observer?.observe(dockShellRef.current);
      }
      node.addEventListener('animationend', updateDockMetrics);
      window.addEventListener('resize', updateDockMetrics, { passive: true });
      window.addEventListener('orientationchange', updateDockMetrics, { passive: true });
      window.visualViewport?.addEventListener('resize', updateDockMetrics, { passive: true });
      window.visualViewport?.addEventListener('scroll', updateDockMetrics, { passive: true });

      return () => {
        cancelAnimationFrame(rafId);
        observer?.disconnect();
        node.removeEventListener('animationend', updateDockMetrics);
        window.removeEventListener('resize', updateDockMetrics);
        window.removeEventListener('orientationchange', updateDockMetrics);
        window.visualViewport?.removeEventListener('resize', updateDockMetrics);
        window.visualViewport?.removeEventListener('scroll', updateDockMetrics);
      };
    }, [isMinimized, isCapturing, isCompactDockViewport]);

    const handleOpenScalePanel = useCallback(
      () => onToggleMobilePanel('scale'),
      [onToggleMobilePanel]
    );

    const visibleThemeScenes = THEME_SCENES[activeTheme];
    const pixelWatchScenes = useMemo(
      () =>
        activeTheme === 'hourglass'
          ? visibleThemeScenes.filter(
              (scene) => HOURGLASS_SCENE_LAYOUTS[scene as HourglassSceneId]?.model === 'pixel'
            )
          : [],
      [activeTheme, visibleThemeScenes]
    );
    const appleWatchScenes = useMemo(
      () =>
        activeTheme === 'hourglass'
          ? visibleThemeScenes.filter(
              (scene) => HOURGLASS_SCENE_LAYOUTS[scene as HourglassSceneId]?.model === 'apple'
            )
          : [],
      [activeTheme, visibleThemeScenes]
    );

    if (isCapturing) return null;

    // Material 3 Expressive Floating Toolbar Surface Container
    const dockSurface = isLightSurface
      ? 'bg-[#f4f4f6]/92 border-black/10 text-neutral-900 shadow-[0_16px_44px_rgba(0,0,0,0.14),0_2px_8px_rgba(0,0,0,0.06)]'
      : 'bg-[#1a1a1e]/92 border-white/12 text-neutral-100 shadow-[0_20px_56px_rgba(0,0,0,0.68),0_2px_10px_rgba(0,0,0,0.4)]';

    // Material 3 Expressive Tonal Group Container (sub-surface capsule inside toolbar)
    const tonalGroupSurface = isLightSurface
      ? 'bg-black/[0.045] ring-1 ring-inset ring-black/[0.05]'
      : 'bg-white/[0.055] ring-1 ring-inset ring-white/[0.06]';

    const dividerClass = isLightSurface ? 'bg-black/10' : 'bg-white/12';

    // Material 3 Expressive Icon Button: >=44x44px tap target, fully rounded pill/circle
    const iconBtnBase =
      'group/action relative inline-flex items-center justify-center min-w-[44px] min-h-[44px] h-11 px-2.5 rounded-full m3-spring transition-[background-color,color,transform,box-shadow] duration-200 shrink-0 active:scale-[0.93] studio-focus-ring';

    const iconBtnIdle = isLightSurface
      ? 'text-neutral-700 hover:text-neutral-950 hover:bg-black/[0.07]'
      : 'text-neutral-300 hover:text-white hover:bg-white/[0.11]';

    const iconBtnActive = isLightSurface
      ? 'bg-neutral-900 text-white hover:bg-neutral-800 shadow-[0_3px_10px_rgba(0,0,0,0.16)]'
      : 'bg-white text-neutral-950 hover:bg-neutral-200 shadow-[0_3px_12px_rgba(0,0,0,0.42)]';

    // Crisp Material 3 Expressive hover (fine-pointer only) & keyboard-focus tooltip for trailing icon actions
    const actionTooltipBase = `studio-action-tooltip pointer-events-none absolute bottom-full mb-2.5 z-50 px-2.5 py-1.5 rounded-full text-[11px] font-semibold leading-none tracking-tight whitespace-nowrap m3-spring transition-[opacity,transform] duration-150 ${
      isLightSurface
        ? 'bg-neutral-900 text-white shadow-[0_6px_18px_rgba(0,0,0,0.22)]'
        : 'bg-white text-neutral-950 shadow-[0_6px_20px_rgba(0,0,0,0.5)]'
    }`;

    // Material 3 Expressive Toggle Pill: fully rounded pill with >=44px hit height via expanded touch area
    const toggleBtnBase =
      "relative before:content-[''] before:absolute before:-inset-y-1.5 before:-inset-x-0.5 inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-semibold tracking-tight whitespace-nowrap shrink-0 m3-spring transition-[background-color,color,transform,box-shadow] duration-200 active:scale-[0.95] studio-focus-ring";

    const toggleBtnIdle = isLightSurface
      ? 'text-neutral-700 hover:text-neutral-950 hover:bg-black/[0.07]'
      : 'text-neutral-300 hover:text-white hover:bg-white/[0.11]';

    const toggleBtnActive = isLightSurface
      ? 'bg-neutral-900 text-white hover:bg-neutral-800 shadow-[0_2px_8px_rgba(0,0,0,0.16)]'
      : 'bg-white text-neutral-950 hover:bg-neutral-200 shadow-[0_2px_10px_rgba(0,0,0,0.42)]';

    if (isMinimized) {
      return (
        <div
          ref={dockShellRef}
          data-studio-dock-shell="true"
          className="studio-dock-shell fixed inset-x-0 bottom-5 sm:bottom-6 z-40"
        >
          <button
            ref={setDockElement}
            type="button"
            onClick={onToggleMinimized}
            aria-label="Expand Kiosk"
            title="Expand Kiosk (M)"
            className={`pointer-events-auto m3-dock-enter inline-flex items-center gap-2.5 max-w-[96vw] min-h-[48px] h-12 px-6 rounded-full border backdrop-blur-lg text-xs font-semibold tracking-tight whitespace-nowrap m3-spring transition-[border-radius,background-color,transform,box-shadow] duration-200 hover:scale-[1.02] active:scale-[0.96] active:rounded-[16px] studio-focus-ring ${dockSurface}`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0 opacity-85" aria-hidden="true" />
            <span>Kiosk</span>
            <ChevronUp className="w-4 h-4 shrink-0 opacity-75" aria-hidden="true" />
          </button>
        </div>
      );
    }

    const isCompactSceneList = visibleThemeScenes.length > 10;

    // Material 3 Expressive Connected Button Group segment
    const renderConnectedSceneButton = (
      scene: StudioPageId,
      globalIdx: number,
      groupIdx: number,
      groupLength: number
    ) => {
      const isSelected = activeScene === scene;
      const buttonLabel = SCENE_BUTTON_LABELS[scene];
      const isNumericLabel = /^\d+$/.test(buttonLabel);
      const shortcutHint = globalIdx < 9 ? ` (key ${globalIdx + 1})` : '';

      const isFirst = groupIdx === 0;
      const isLast = groupIdx === groupLength - 1;
      const connectedRadius = isSelected
        ? 'rounded-full'
        : isFirst && isLast
          ? 'rounded-full'
          : isFirst
            ? 'rounded-l-full rounded-r-[7px]'
            : isLast
              ? 'rounded-r-full rounded-l-[7px]'
              : 'rounded-[7px]';

      const segmentSurface = isSelected
        ? isLightSurface
          ? 'bg-neutral-900 text-white shadow-[0_2px_8px_rgba(0,0,0,0.18)]'
          : 'bg-white text-neutral-950 shadow-[0_2px_10px_rgba(0,0,0,0.45)]'
        : isLightSurface
          ? 'bg-black/[0.045] text-neutral-700 hover:bg-black/[0.095] hover:text-neutral-950'
          : 'bg-white/[0.065] text-neutral-300 hover:bg-white/[0.13] hover:text-white';

      return (
        <button
          key={scene}
          type="button"
          onClick={() => onSelectScene(scene)}
          aria-pressed={isSelected}
          aria-label={SCENE_STAGE_LABELS[scene]}
          title={`${SCENE_STAGE_LABELS[scene]}${shortcutHint}`}
          className={`relative before:content-[''] before:absolute before:-inset-y-1.5 before:-inset-x-0.5 inline-flex items-center justify-center h-8 text-xs font-semibold shrink-0 m3-spring transition-[border-radius,background-color,color,transform,box-shadow] duration-200 active:scale-[0.93] studio-focus-ring ${connectedRadius} ${
            isCompactSceneList
              ? isNumericLabel
                ? isSelected
                  ? 'min-w-[30px] px-2 font-mono-tabular tabular-nums'
                  : 'min-w-[26px] px-1.5 font-mono-tabular tabular-nums'
                : 'min-w-[28px] px-2 tracking-tight'
              : isNumericLabel
                ? isSelected
                  ? 'min-w-[32px] px-2.5 font-mono-tabular tabular-nums'
                  : 'min-w-[28px] px-2 font-mono-tabular tabular-nums'
                : isSelected
                  ? 'min-w-[32px] px-3 tracking-tight'
                  : 'min-w-[28px] px-2.5 tracking-tight'
          } ${segmentSurface}`}
        >
          {buttonLabel}
        </button>
      );
    };

    const activeBackdropPreset =
      BACKGROUND_PRESETS.find((preset) => preset.tone === backgroundTone) ?? BACKGROUND_PRESETS[0];
    const activeSceneShortLabel = SCENE_BUTTON_LABELS[activeScene];

    if (isCompactDockViewport) {
      const compactIconBtn =
        'relative inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-full m3-spring transition-[background-color,color,transform,box-shadow] duration-200 shrink-0 active:scale-[0.93] studio-focus-ring';
      const tabletOnlyIconBtn =
        'relative hidden sm:inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-full m3-spring transition-[background-color,color,transform,box-shadow] duration-200 shrink-0 active:scale-[0.93] studio-focus-ring';

      return (
        <CompactDockScaleProvider
          stageScaleTargetRef={stageScaleTargetRef}
          scaleResetNonce={scaleResetNonce}
          isInactive={isCapturing || isMinimized}
        >
          {({
            scalePercent,
            handleChange: handleScaleChange,
            handlePointerDown: handleScalePointerDown,
            resetScale: handleResetScale,
          }) => (
            <div
              ref={dockShellRef}
              data-studio-dock-shell="true"
              className="studio-dock-shell fixed inset-x-0 bottom-5 sm:bottom-6 z-40"
            >
              <nav
                ref={setDockElement}
                aria-label="Kiosk controls"
                className={`relative pointer-events-auto m3-dock-enter w-fit max-w-[calc(100vw-24px)] mx-auto rounded-full border backdrop-blur-lg p-1 sm:p-1.5 ${dockSurface}`}
              >
                {hasLoadedCornerTextRef.current && (
                  <Suspense fallback={null}>
                    <CornerTextPopover
                      isOpen={cornerTextPopoverOpen}
                      text={cornerText}
                      size={cornerTextSize}
                      tone={cornerTextTone}
                      isLightSurface={isLightSurface}
                      onChangeText={onChangeCornerText}
                      onChangeSize={onChangeCornerTextSize}
                      onChangeTone={onChangeCornerTextTone}
                      onClearText={onClearCornerText}
                      onClose={onCloseCornerTextPopover}
                    />
                  </Suspense>
                )}
                {hasLoadedUrlPopoverRef.current && (
                  <Suspense fallback={null}>
                    <UrlPopover
                      isOpen={urlPopoverOpen}
                      activeUrl={customUrl}
                      isLightSurface={isLightSurface}
                      onApplyUrl={onApplyCustomUrl}
                      onClearUrl={onClearCustomUrl}
                      onClose={onCloseUrlPopover}
                    />
                  </Suspense>
                )}
                {hasLoadedMobilePopoverRef.current && (
                  <Suspense fallback={null}>
                    <MobileControlPopover
                      activePanel={activeMobilePanel}
                      activeTheme={activeTheme}
                      activeScene={activeScene}
                      backgroundTone={backgroundTone}
                      isTransparentBackdrop={isTransparentBackdrop}
                      showBezel={showBezel}
                      bezelFinish={bezelFinish}
                      scalePercent={scalePercent}
                      assetCount={assetCount}
                      cornerText={cornerText}
                      isLightSurface={isLightSurface}
                      onSelectScene={onSelectScene}
                      onToggleTransparentBackdrop={onToggleTransparentBackdrop}
                      onSelectBackgroundTone={onSelectBackgroundTone}
                      onToggleBezel={onToggleBezel}
                      onSelectBezelFinish={onSelectBezelFinish}
                      onScaleChange={handleScaleChange}
                      onScalePointerDown={handleScalePointerDown}
                      onResetScale={handleResetScale}
                      onOpenScalePanel={handleOpenScalePanel}
                      onToggleCornerTextPopover={onToggleCornerTextPopover}
                      onToggleAssetTray={onToggleAssetTray}
                      onResetFrames={onResetFrames}
                      onReloadFrames={onReloadFrames}
                      onClose={onCloseMobilePanel}
                    />
                  </Suspense>
                )}

                <div className="flex flex-nowrap items-center gap-0.5 sm:gap-1 max-w-full overflow-x-auto no-scrollbar overscroll-x-contain touch-pan-x rounded-full">
              {/* 1. Styles icon button */}
              <ThemeDropdown
                activeTheme={activeTheme}
                isOpen={themeMenuOpen}
                isLightSurface={isLightSurface}
                compactMobile
                onToggleOpen={onToggleThemeMenu}
                onClose={onCloseThemeMenu}
                onSelectTheme={onSelectTheme}
              />

              {/* 2. Scene / Stage icon button (+ XYZ Rotation for Dynamic) */}
              <button
                type="button"
                data-mobile-panel-trigger="scene"
                onPointerEnter={prefetchMobileControlPopover}
                onFocus={prefetchMobileControlPopover}
                onClick={() => onToggleMobilePanel('scene')}
                aria-expanded={activeMobilePanel === 'scene'}
                aria-controls="studio-mobile-scene-panel"
                aria-label={`${activeTheme === 'freefall' ? 'Stage' : 'Scene'}: ${SCENE_STAGE_LABELS[activeScene]}`}
                title={`${activeTheme === 'freefall' ? 'Stage' : 'Scene'}: ${activeSceneShortLabel}`}
                className={`${compactIconBtn} ${
                  activeMobilePanel === 'scene' ? iconBtnActive : iconBtnIdle
                }`}
              >
                <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              {activeTheme === 'freefall' && (
                <button
                  type="button"
                  data-freefall-toggle-trigger="true"
                  onClick={onToggleFreefallPanel}
                  aria-expanded={freefallPanelOpen}
                  aria-controls="studio-freefall-controls"
                  aria-label="Dynamic 3D XYZ rotation controls"
                  title="XYZ Rotation"
                  className={`${compactIconBtn} ${
                    freefallPanelOpen ? iconBtnActive : iconBtnIdle
                  }`}
                >
                  <Rotate3d className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              )}

              {/* 3. Backdrop icon button */}
              <button
                type="button"
                data-mobile-panel-trigger="backdrop"
                onPointerEnter={prefetchMobileControlPopover}
                onFocus={prefetchMobileControlPopover}
                onClick={() => onToggleMobilePanel('backdrop')}
                aria-expanded={activeMobilePanel === 'backdrop'}
                aria-controls="studio-mobile-backdrop-panel"
                aria-label={
                  isTransparentBackdrop
                    ? 'Backdrop: Transparent PNG'
                    : `Backdrop: ${activeBackdropPreset.label}`
                }
                title={
                  isTransparentBackdrop
                    ? 'Backdrop: Transparent PNG'
                    : `Backdrop: ${activeBackdropPreset.label}`
                }
                className={`${compactIconBtn} ${
                  activeMobilePanel === 'backdrop' || isTransparentBackdrop
                    ? iconBtnActive
                    : iconBtnIdle
                }`}
              >
                {isTransparentBackdrop ? (
                  <Grid2x2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <span
                    aria-hidden="true"
                    style={{
                      backgroundColor: activeBackdropPreset.swatchColor,
                      boxShadow: `inset 0 0 0 1px ${activeBackdropPreset.swatchRim}`,
                    }}
                    className={`w-[18px] h-[18px] rounded-full shrink-0 ${
                      activeMobilePanel === 'backdrop'
                        ? isLightSurface
                          ? 'ring-2 ring-white/80'
                          : 'ring-2 ring-neutral-900/70'
                        : isLightSurface
                          ? 'ring-1 ring-black/20'
                          : 'ring-1 ring-white/30'
                    }`}
                  />
                )}
              </button>

              {/* 4. Bezel icon button */}
              <button
                type="button"
                data-mobile-panel-trigger="bezel"
                onPointerEnter={prefetchMobileControlPopover}
                onFocus={prefetchMobileControlPopover}
                onClick={() => onToggleMobilePanel('bezel')}
                aria-expanded={activeMobilePanel === 'bezel'}
                aria-controls="studio-mobile-bezel-panel"
                aria-label={showBezel ? `Bezel: ${bezelFinish}` : 'Bezel: Frameless'}
                title={showBezel ? `Bezel: ${bezelFinish}` : 'Bezel: Frameless'}
                className={`${compactIconBtn} ${
                  activeMobilePanel === 'bezel' ? iconBtnActive : iconBtnIdle
                }`}
              >
                {activeTheme === 'terminal' ? (
                  <Monitor className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : activeTheme === 'scribe' ? (
                  <Tablet className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : activeTheme === 'hourglass' ? (
                  <Watch className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
              </button>

              {/* 5. Scale icon button (tablet only; hidden on mobile < 640px) */}
              <button
                type="button"
                data-mobile-panel-trigger="scale"
                onPointerEnter={prefetchMobileControlPopover}
                onFocus={prefetchMobileControlPopover}
                onClick={() => onToggleMobilePanel('scale')}
                aria-expanded={activeMobilePanel === 'scale'}
                aria-controls="studio-mobile-scale-panel"
                aria-label={`Scale: ${scalePercent}%`}
                title={`Scale: ${scalePercent}%`}
                className={`${tabletOnlyIconBtn} ${
                  activeMobilePanel === 'scale' || scalePercent !== 100
                    ? iconBtnActive
                    : iconBtnIdle
                }`}
              >
                <ZoomIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              {/* 6. URL icon button */}
              <button
                type="button"
                data-url-popover-trigger="true"
                onPointerEnter={prefetchUrlPopover}
                onFocus={prefetchUrlPopover}
                onClick={onToggleUrlPopover}
                aria-expanded={urlPopoverOpen}
                aria-controls="studio-url-popover"
                aria-label={
                  customUrl ? `Preview live URL (active: ${customUrl})` : 'Preview live website URL'
                }
                title={customUrl ? 'Live URL active' : 'Preview URL'}
                className={`${compactIconBtn} ${
                  urlPopoverOpen || customUrl ? iconBtnActive : iconBtnIdle
                }`}
              >
                <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              {/* 7. Attachments icon button (tablet only; hidden on mobile < 640px) */}
              <button
                type="button"
                data-asset-tray-trigger="true"
                onPointerEnter={prefetchAssetTray}
                onFocus={prefetchAssetTray}
                onClick={onToggleAssetTray}
                aria-expanded={assetTrayOpen}
                aria-controls="studio-asset-tray"
                aria-label={
                  assetCount > 0
                    ? `Screen attachments (${assetCount} uploaded)`
                    : 'Screen attachments'
                }
                title={assetCount > 0 ? `Attachments (${assetCount})` : 'Attachments'}
                className={`${tabletOnlyIconBtn} ${assetTrayOpen ? iconBtnActive : iconBtnIdle}`}
              >
                <Paperclip className="w-4 h-4 shrink-0" aria-hidden="true" />
                {assetCount > 0 && (
                  <span
                    className={`pointer-events-none absolute top-1.5 right-1.5 font-mono-tabular tabular-nums text-[9px] font-semibold min-w-[15px] h-[15px] px-1 rounded-full inline-flex items-center justify-center leading-none ${
                      assetTrayOpen
                        ? isLightSurface
                          ? 'bg-white text-neutral-950'
                          : 'bg-neutral-950 text-white'
                        : isLightSurface
                          ? 'bg-neutral-900 text-white'
                          : 'bg-white text-neutral-950'
                    }`}
                  >
                    {assetCount}
                  </span>
                )}
              </button>

              {/* 8. Reload icon button (tablet only; hidden on mobile < 640px) */}
              <button
                type="button"
                onClick={onReloadFrames}
                aria-label="Reload active frames"
                title="Reload frames"
                className={`${tabletOnlyIconBtn} ${iconBtnIdle}`}
              >
                <RotateCw className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              {/* 9. More overflow icon button (condenses missing controls on mobile & tablet) */}
              <button
                type="button"
                data-mobile-panel-trigger="more"
                onPointerEnter={prefetchMobileControlPopover}
                onFocus={prefetchMobileControlPopover}
                onClick={() => onToggleMobilePanel('more')}
                aria-expanded={activeMobilePanel === 'more' || cornerTextPopoverOpen}
                aria-controls={
                  cornerTextPopoverOpen ? 'studio-corner-text-popover' : 'studio-mobile-more-panel'
                }
                aria-label="More studio controls"
                title="More controls"
                className={`${compactIconBtn} ${
                  activeMobilePanel === 'more' || cornerTextPopoverOpen
                    ? iconBtnActive
                    : iconBtnIdle
                }`}
              >
                <MoreVertical className="w-4 h-4 shrink-0" aria-hidden="true" />
                {activeMobilePanel !== 'more' && !cornerTextPopoverOpen && (
                  <>
                    {cornerText.trim().length > 0 ? (
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute top-2 right-2 w-1.5 h-1.5 rounded-full ${
                          isLightSurface ? 'bg-neutral-900' : 'bg-white'
                        }`}
                      />
                    ) : assetCount > 0 || scalePercent !== 100 ? (
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none sm:hidden absolute top-2 right-2 w-1.5 h-1.5 rounded-full ${
                          isLightSurface ? 'bg-neutral-900' : 'bg-white'
                        }`}
                      />
                    ) : null}
                  </>
                )}
              </button>

              {/* 10. Minimize icon button */}
              <button
                type="button"
                onClick={onToggleMinimized}
                aria-label="Minimize Kiosk"
                title="Minimize Kiosk (M)"
                className={`${compactIconBtn} ${iconBtnIdle}`}
              >
                <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </nav>
        </div>
          )}
        </CompactDockScaleProvider>
      );
    }

    return (
      <div
        ref={dockShellRef}
        data-studio-dock-shell="true"
        className="studio-dock-shell fixed inset-x-0 bottom-5 sm:bottom-6 z-40"
      >
        <nav
          ref={setDockElement}
          aria-label="Kiosk controls"
          className={`relative pointer-events-auto m3-dock-enter w-fit max-w-[calc(100vw-16px)] sm:max-w-[calc(100vw-24px)] lg:max-w-[calc(100vw-32px)] rounded-full border backdrop-blur-lg p-1.5 ${dockSurface}`}
        >
          {hasLoadedCornerTextRef.current && (
            <Suspense fallback={null}>
              <CornerTextPopover
                isOpen={cornerTextPopoverOpen}
                text={cornerText}
                size={cornerTextSize}
                tone={cornerTextTone}
                isLightSurface={isLightSurface}
                onChangeText={onChangeCornerText}
                onChangeSize={onChangeCornerTextSize}
                onChangeTone={onChangeCornerTextTone}
                onClearText={onClearCornerText}
                onClose={onCloseCornerTextPopover}
              />
            </Suspense>
          )}
          {hasLoadedUrlPopoverRef.current && (
            <Suspense fallback={null}>
              <UrlPopover
                isOpen={urlPopoverOpen}
                activeUrl={customUrl}
                isLightSurface={isLightSurface}
                onApplyUrl={onApplyCustomUrl}
                onClearUrl={onClearCustomUrl}
                onClose={onCloseUrlPopover}
              />
            </Suspense>
          )}
          <div className="flex flex-nowrap items-center gap-1.5 max-w-full">
            <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto 2xl:overflow-visible no-scrollbar overscroll-x-contain touch-pan-x rounded-full min-w-0">
              {/* 0. Far-left Material 3 Expressive Styles Dropdown */}
              <ThemeDropdown
                activeTheme={activeTheme}
                isOpen={themeMenuOpen}
                isLightSurface={isLightSurface}
                onToggleOpen={onToggleThemeMenu}
                onClose={onCloseThemeMenu}
                onSelectTheme={onSelectTheme}
              />

              {/* 1. Material 3 Expressive Connected Scene/Stage Button Group (+ XYZ Rotation for Dynamic) */}
              {activeTheme === 'freefall' ? (
                <div
                  className={`flex flex-nowrap items-center gap-2 min-h-[44px] h-11 py-1.5 pl-3 pr-1.5 rounded-full shrink-0 ${tonalGroupSurface}`}
                >
                  <span
                    className={`text-[11px] font-semibold tracking-tight whitespace-nowrap shrink-0 ${
                      isLightSurface ? 'text-neutral-600' : 'text-neutral-400'
                    }`}
                  >
                    Stage
                  </span>
                  <div
                    className="flex flex-nowrap items-center gap-[3px] shrink-0"
                    role="group"
                    aria-label="Dynamic 3D device stage"
                  >
                    {visibleThemeScenes.map((scene, idx) =>
                      renderConnectedSceneButton(scene, idx, idx, visibleThemeScenes.length)
                    )}
                  </div>
                  <span aria-hidden="true" className={`w-px h-4 shrink-0 ${dividerClass}`} />
                  <button
                    type="button"
                    data-freefall-toggle-trigger="true"
                    onClick={onToggleFreefallPanel}
                    aria-expanded={freefallPanelOpen}
                    aria-controls="studio-freefall-controls"
                    title={
                      freefallPanelOpen
                        ? 'Hide Dynamic 3D XYZ rotation controls'
                        : 'Show Dynamic 3D XYZ rotation controls'
                    }
                    className={`${toggleBtnBase} ${
                      freefallPanelOpen ? toggleBtnActive : toggleBtnIdle
                    }`}
                  >
                    <Rotate3d className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>XYZ</span>
                  </button>
                </div>
              ) : (
                <div
                  className={`flex flex-nowrap items-center gap-2 min-h-[44px] h-11 py-1.5 pl-3 pr-1.5 rounded-full shrink-0 ${tonalGroupSurface}`}
                >
                  <span
                    className={`text-[11px] font-semibold tracking-tight whitespace-nowrap shrink-0 ${
                      isLightSurface ? 'text-neutral-600' : 'text-neutral-400'
                    }`}
                  >
                    Scene
                  </span>
                  {activeTheme === 'hourglass' ? (
                    <div
                      className="flex flex-nowrap items-center gap-2 shrink-0"
                      role="group"
                      aria-label="Scene layout"
                    >
                      <span
                        className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          isLightSurface ? 'text-neutral-800' : 'text-neutral-200'
                        }`}
                      >
                        Pixel
                      </span>
                      <div
                        className="flex flex-nowrap items-center gap-[3px] shrink-0"
                        role="group"
                        aria-label="Pixel Watch layouts"
                      >
                        {pixelWatchScenes.map((scene, idx) =>
                          renderConnectedSceneButton(
                            scene,
                            visibleThemeScenes.indexOf(scene),
                            idx,
                            pixelWatchScenes.length
                          )
                        )}
                      </div>

                      <span aria-hidden="true" className={`w-px h-4 shrink-0 ${dividerClass}`} />

                      <span
                        className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          isLightSurface ? 'text-neutral-800' : 'text-neutral-200'
                        }`}
                      >
                        Apple
                      </span>
                      <div
                        className="flex flex-nowrap items-center gap-[3px] shrink-0"
                        role="group"
                        aria-label="Apple Watch layouts"
                      >
                        {appleWatchScenes.map((scene, idx) =>
                          renderConnectedSceneButton(
                            scene,
                            visibleThemeScenes.indexOf(scene),
                            idx,
                            appleWatchScenes.length
                          )
                        )}
                      </div>
                    </div>
                  ) : (
                    <div
                      className="flex flex-nowrap items-center gap-[3px] shrink-0"
                      role="group"
                      aria-label="Scene layout"
                    >
                      {visibleThemeScenes.map((scene, idx) =>
                        renderConnectedSceneButton(scene, idx, idx, visibleThemeScenes.length)
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 2. Material 3 Expressive Backdrop Toggle + Tactile Color Selector */}
              <div
                className={`flex flex-nowrap items-center gap-1.5 min-h-[44px] h-11 p-1.5 pr-2.5 rounded-full shrink-0 ${tonalGroupSurface}`}
              >
                <button
                  type="button"
                  onClick={onToggleTransparentBackdrop}
                  aria-pressed={isTransparentBackdrop}
                  title={
                    isTransparentBackdrop
                      ? 'Switch to solid studio backdrop'
                      : 'Switch to transparent PNG backdrop'
                  }
                  className={`${toggleBtnBase} ${
                    isTransparentBackdrop ? toggleBtnActive : toggleBtnIdle
                  }`}
                >
                  <Grid2x2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Backdrop</span>
                </button>

                <div className="flex flex-nowrap items-center gap-1.5 pl-0.5 shrink-0" role="group" aria-label="Backdrop color">
                  {BACKGROUND_PRESETS.map((preset) => {
                    const isSelected = !isTransparentBackdrop && backgroundTone === preset.tone;
                    const isLightSwatch = preset.tone >= 55;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onSelectBackgroundTone(preset.tone)}
                        aria-label={`Backdrop ${preset.label}`}
                        aria-pressed={isSelected}
                        title={`Backdrop: ${preset.label}`}
                        style={{
                          backgroundColor: preset.swatchColor,
                          boxShadow: `inset 0 0 0 1px ${preset.swatchRim}`,
                        }}
                        className={`relative before:content-[''] before:absolute before:-inset-[10px] inline-flex items-center justify-center w-6 h-6 rounded-full shrink-0 m3-spring transition-[transform,box-shadow] duration-200 hover:scale-110 active:scale-90 studio-focus-ring ${
                          isSelected
                            ? isLightSurface
                              ? 'scale-105 ring-2 ring-neutral-900 ring-offset-2 ring-offset-[#f4f4f6]'
                              : 'scale-105 ring-2 ring-white ring-offset-2 ring-offset-[#1a1a1e]'
                            : ''
                        }`}
                      >
                        {isSelected && (
                          <Check
                            className={`w-3 h-3 shrink-0 stroke-[3] ${
                              isLightSwatch ? 'text-neutral-950' : 'text-white'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Material 3 Expressive Bezel Toggle + Tactile Finish Color Selector */}
              <div
                className={`flex flex-nowrap items-center gap-1.5 min-h-[44px] h-11 p-1.5 pr-2.5 rounded-full shrink-0 ${tonalGroupSurface}`}
              >
                <button
                  type="button"
                  onClick={onToggleBezel}
                  aria-pressed={showBezel}
                  title={
                    showBezel
                      ? 'Switch to frameless rounded display'
                      : activeTheme === 'terminal'
                        ? 'Show desktop hardware bezel'
                        : activeTheme === 'scribe'
                          ? 'Show tablet bezel'
                          : activeTheme === 'hourglass'
                            ? 'Show watch case and crown'
                            : 'Show smartphone bezel'
                  }
                  className={`${toggleBtnBase} ${showBezel ? toggleBtnActive : toggleBtnIdle}`}
                >
                  {activeTheme === 'terminal' ? (
                    <Monitor className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : activeTheme === 'scribe' ? (
                    <Tablet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : activeTheme === 'hourglass' ? (
                    <Watch className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>Bezel</span>
                </button>

                <div className="flex flex-nowrap items-center gap-1.5 pl-0.5 shrink-0" role="group" aria-label="Bezel finish">
                  {BEZEL_FINISH_LIST.map((finish) => {
                    const isSelected = showBezel && bezelFinish === finish.id;
                    const isLightSwatch = finish.id === 'silver';
                    return (
                      <button
                        key={finish.id}
                        type="button"
                        onClick={() => onSelectBezelFinish(finish.id)}
                        aria-label={`Bezel ${finish.label}`}
                        aria-pressed={isSelected}
                        title={`Bezel: ${finish.label}`}
                        style={{
                          backgroundColor: finish.swatchColor,
                          boxShadow: `inset 0 0 0 1px ${finish.swatchRim}`,
                        }}
                        className={`relative before:content-[''] before:absolute before:-inset-[10px] inline-flex items-center justify-center w-6 h-6 rounded-full shrink-0 m3-spring transition-[transform,box-shadow] duration-200 hover:scale-110 active:scale-90 studio-focus-ring ${
                          isSelected
                            ? isLightSurface
                              ? 'scale-105 ring-2 ring-neutral-900 ring-offset-2 ring-offset-[#f4f4f6]'
                              : 'scale-105 ring-2 ring-white ring-offset-2 ring-offset-[#1a1a1e]'
                            : ''
                        }`}
                      >
                        {isSelected && (
                          <Check
                            className={`w-3 h-3 shrink-0 stroke-[3] ${
                              isLightSwatch ? 'text-neutral-950' : 'text-white'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Material 3 Expressive Scale Slider */}
              <div className={`flex flex-nowrap items-center min-h-[44px] h-11 px-1 rounded-full shrink-0 ${tonalGroupSurface}`}>
                <DesktopStageScaleControl
                  stageScaleTargetRef={stageScaleTargetRef}
                  scaleResetNonce={scaleResetNonce}
                  isInactive={isCapturing || isMinimized}
                  isLightSurface={isLightSurface}
                />
              </div>
            </div>

            {/* Pinned right utility actions + minimize (outside overflow-x-auto so tooltips never clip on 1024-1535px screens) */}
            <div className="flex flex-nowrap items-center gap-1 shrink-0">
              <span aria-hidden="true" className={`w-px h-5 mx-0.5 shrink-0 ${dividerClass}`} />

              <div className="relative shrink-0">
                <button
                  type="button"
                  data-corner-text-trigger="true"
                  onPointerEnter={prefetchCornerTextPopover}
                  onFocus={prefetchCornerTextPopover}
                  onClick={onToggleCornerTextPopover}
                  aria-expanded={cornerTextPopoverOpen}
                  aria-controls="studio-corner-text-popover"
                  aria-label={
                    cornerText.trim().length > 0
                      ? `Corner text (active: ${cornerText.trim()})`
                      : 'Add top-left corner text'
                  }
                  className={`${iconBtnBase} ${
                    cornerTextPopoverOpen || cornerText.trim().length > 0
                      ? iconBtnActive
                      : iconBtnIdle
                  }`}
                >
                  <CaseSensitive className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                  {!cornerTextPopoverOpen && (
                    <span
                      role="tooltip"
                      className={`${actionTooltipBase} left-1/2 -translate-x-1/2`}
                    >
                      {cornerText.trim().length > 0 ? 'Corner text active' : 'Corner text (Aa)'}
                    </span>
                  )}
                </button>
              </div>

              <div className="relative shrink-0">
                <button
                  type="button"
                  data-url-popover-trigger="true"
                  onPointerEnter={prefetchUrlPopover}
                  onFocus={prefetchUrlPopover}
                  onClick={onToggleUrlPopover}
                  aria-expanded={urlPopoverOpen}
                  aria-controls="studio-url-popover"
                  aria-label={
                    customUrl ? `Preview live URL (active: ${customUrl})` : 'Preview live website URL'
                  }
                  className={`${iconBtnBase} ${
                    urlPopoverOpen || customUrl ? iconBtnActive : iconBtnIdle
                  }`}
                >
                  <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {!urlPopoverOpen && (
                    <span
                      role="tooltip"
                      className={`${actionTooltipBase} left-1/2 -translate-x-1/2`}
                    >
                      {customUrl ? 'Live URL active' : 'Preview URL'}
                    </span>
                  )}
                </button>
              </div>

              <button
                type="button"
                data-asset-tray-trigger="true"
                onPointerEnter={prefetchAssetTray}
                onFocus={prefetchAssetTray}
                onClick={onToggleAssetTray}
                aria-expanded={assetTrayOpen}
                aria-controls="studio-asset-tray"
                aria-label={
                  assetCount > 0
                    ? `Screen attachments (${assetCount} uploaded)`
                    : 'Screen attachments'
                }
                className={`${iconBtnBase} ${assetTrayOpen ? iconBtnActive : iconBtnIdle}`}
              >
                <Paperclip className="w-4 h-4 shrink-0" aria-hidden="true" />
                {assetCount > 0 && (
                  <span
                    className={`font-mono-tabular tabular-nums ml-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full leading-none shrink-0 ${
                      assetTrayOpen
                        ? isLightSurface
                          ? 'bg-white/20 text-white'
                          : 'bg-neutral-900/15 text-neutral-950'
                        : isLightSurface
                          ? 'bg-neutral-900 text-white'
                          : 'bg-white text-neutral-950'
                    }`}
                  >
                    {assetCount}
                  </span>
                )}
                <span
                  role="tooltip"
                  className={`${actionTooltipBase} left-1/2 -translate-x-1/2`}
                >
                  {assetCount > 0 ? `Attachments (${assetCount})` : 'Attachments'}
                </span>
              </button>

              <span aria-hidden="true" className={`w-px h-5 mx-0.5 shrink-0 ${dividerClass}`} />

              <button
                type="button"
                onClick={onResetFrames}
                aria-label="Reset all frames to blank"
                className={`${iconBtnBase} ${iconBtnIdle}`}
              >
                <Ban className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span
                  role="tooltip"
                  className={`${actionTooltipBase} left-1/2 -translate-x-1/2`}
                >
                  Reset frames
                </span>
              </button>

              <button
                type="button"
                onClick={onReloadFrames}
                aria-label="Reload active frames"
                className={`${iconBtnBase} ${iconBtnIdle}`}
              >
                <RotateCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span
                  role="tooltip"
                  className={`${actionTooltipBase} left-1/2 -translate-x-1/2`}
                >
                  Reload frames
                </span>
              </button>

              <span aria-hidden="true" className={`w-px h-5 mx-0.5 shrink-0 ${dividerClass}`} />
            </div>
            <button
              type="button"
              onClick={onToggleMinimized}
              aria-label="Minimize Kiosk"
              className={`${iconBtnBase} ${iconBtnIdle}`}
            >
              <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span
                role="tooltip"
                className={`${actionTooltipBase} right-0`}
              >
                Minimize Kiosk (M)
              </span>
            </button>
          </div>
        </nav>
      </div>
    );
  }
);

StudioControls.displayName = 'StudioControls';
