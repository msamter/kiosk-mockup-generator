import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Ban,
  CaseSensitive,
  Check,
  Grid2x2,
  Layers,
  Monitor,
  Paperclip,
  RotateCcw,
  RotateCw,
  Smartphone,
  Tablet,
  Watch,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  BACKGROUND_PRESETS,
  BEZEL_FINISH_LIST,
  BezelFinishId,
  HOURGLASS_SCENE_LAYOUTS,
  HourglassSceneId,
  SCENE_BUTTON_LABELS,
  SCENE_STAGE_LABELS,
  StudioPageId,
  StudioThemeId,
  THEME_SCENES,
} from '../../types/studio';
import { StudioRangeSlider } from './StudioRangeSlider';

export type MobileControlPanelId = 'scene' | 'backdrop' | 'bezel' | 'scale' | 'more';

interface MobileControlPopoverProps {
  activePanel: MobileControlPanelId | null;
  activeTheme: StudioThemeId;
  activeScene: StudioPageId;
  backgroundTone: number;
  isTransparentBackdrop: boolean;
  showBezel: boolean;
  bezelFinish: BezelFinishId;
  scalePercent: number;
  assetCount: number;
  cornerText: string;
  isLightSurface: boolean;
  onSelectScene: (scene: StudioPageId) => void;
  onToggleTransparentBackdrop: () => void;
  onSelectBackgroundTone: (tone: number) => void;
  onToggleBezel: () => void;
  onSelectBezelFinish: (finish: BezelFinishId) => void;
  onScaleChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onScalePointerDown: () => void;
  onResetScale: () => void;
  onOpenScalePanel: () => void;
  onToggleCornerTextPopover: () => void;
  onToggleAssetTray: () => void;
  onResetFrames: () => void;
  onReloadFrames: () => void;
  onClose: () => void;
}

const renderDeviceIcon = (theme: StudioThemeId, className: string) => {
  if (theme === 'terminal') return <Monitor className={className} aria-hidden="true" />;
  if (theme === 'scribe') return <Tablet className={className} aria-hidden="true" />;
  if (theme === 'hourglass') return <Watch className={className} aria-hidden="true" />;
  return <Smartphone className={className} aria-hidden="true" />;
};

export const MobileControlPopover: React.FC<MobileControlPopoverProps> = React.memo(
  ({
    activePanel,
    activeTheme,
    activeScene,
    backgroundTone,
    isTransparentBackdrop,
    showBezel,
    bezelFinish,
    scalePercent,
    assetCount,
    cornerText,
    isLightSurface,
    onSelectScene,
    onToggleTransparentBackdrop,
    onSelectBackgroundTone,
    onToggleBezel,
    onSelectBezelFinish,
    onScaleChange,
    onScalePointerDown,
    onResetScale,
    onOpenScalePanel,
    onToggleCornerTextPopover,
    onToggleAssetTray,
    onResetFrames,
    onReloadFrames,
    onClose,
  }) => {
    const panelRef = useRef<HTMLDivElement | null>(null);
    const restoreFocusRafRef = useRef<number | null>(null);

    useEffect(() => {
      return () => {
        if (restoreFocusRafRef.current !== null) {
          cancelAnimationFrame(restoreFocusRafRef.current);
          restoreFocusRafRef.current = null;
        }
      };
    }, []);

    const closeAndRestoreFocus = useCallback(
      (panelId: MobileControlPanelId) => {
        onClose();
        if (restoreFocusRafRef.current !== null) {
          cancelAnimationFrame(restoreFocusRafRef.current);
        }
        restoreFocusRafRef.current = requestAnimationFrame(() => {
          restoreFocusRafRef.current = null;
          const primaryTrigger = document.querySelector<HTMLButtonElement>(
            `[data-mobile-panel-trigger="${panelId}"]`
          );
          if (primaryTrigger && primaryTrigger.offsetParent !== null) {
            primaryTrigger.focus();
            return;
          }
          const fallbackTrigger = document.querySelector<HTMLButtonElement>(
            '[data-mobile-panel-trigger="more"]'
          );
          fallbackTrigger?.focus();
        });
      },
      [onClose]
    );

    useEffect(() => {
      if (!activePanel) return;

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          closeAndRestoreFocus(activePanel);
        }
      };

      const handlePointerDown = (event: PointerEvent) => {
        const target = event.target as Node | null;
        if (!target) return;
        if (panelRef.current && !panelRef.current.contains(target)) {
          const trigger = (target as Element).closest?.(
            '[data-mobile-panel-trigger], [data-freefall-toggle-trigger="true"]'
          );
          if (!trigger) {
            onClose();
          }
        }
      };

      window.addEventListener('keydown', handleKeyDown);
      document.addEventListener('pointerdown', handlePointerDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        document.removeEventListener('pointerdown', handlePointerDown);
      };
    }, [activePanel, closeAndRestoreFocus, onClose]);

    const visibleScenes = THEME_SCENES[activeTheme];
    const pixelWatchScenes = useMemo(
      () =>
        activeTheme === 'hourglass'
          ? visibleScenes.filter(
              (scene) => HOURGLASS_SCENE_LAYOUTS[scene as HourglassSceneId]?.model === 'pixel'
            )
          : [],
      [activeTheme, visibleScenes]
    );
    const appleWatchScenes = useMemo(
      () =>
        activeTheme === 'hourglass'
          ? visibleScenes.filter(
              (scene) => HOURGLASS_SCENE_LAYOUTS[scene as HourglassSceneId]?.model === 'apple'
            )
          : [],
      [activeTheme, visibleScenes]
    );

    if (!activePanel) return null;

    const panelSurface = isLightSurface
      ? 'bg-[#f8f8fa]/96 border-black/12 text-neutral-950 shadow-[0_20px_56px_rgba(0,0,0,0.18),0_4px_14px_rgba(0,0,0,0.06)]'
      : 'bg-[#1c1c20]/96 border-white/14 text-neutral-100 shadow-[0_24px_64px_rgba(0,0,0,0.72),0_4px_16px_rgba(0,0,0,0.4)]';

    const subtleText = isLightSurface ? 'text-neutral-600' : 'text-neutral-400';
    const dividerBorder = isLightSurface ? 'border-black/10' : 'border-white/10';
    const closeBtnClass = isLightSurface
      ? 'text-neutral-700 hover:text-neutral-950 hover:bg-black/[0.07]'
      : 'text-neutral-300 hover:text-white hover:bg-white/[0.11]';

    const optionIdle = isLightSurface
      ? 'bg-black/[0.05] text-neutral-800 hover:bg-black/[0.1] hover:text-neutral-950'
      : 'bg-white/[0.07] text-neutral-200 hover:bg-white/[0.14] hover:text-white';

    const optionActive = isLightSurface
      ? 'bg-neutral-900 text-white shadow-[0_3px_10px_rgba(0,0,0,0.16)]'
      : 'bg-white text-neutral-950 shadow-[0_3px_12px_rgba(0,0,0,0.45)]';

    const activeBackdropPreset = BACKGROUND_PRESETS.find((p) => p.tone === backgroundTone);
    const activeBezelFinish = BEZEL_FINISH_LIST.find((f) => f.id === bezelFinish);

    const headerTitle =
      activePanel === 'scene'
        ? activeTheme === 'freefall'
          ? 'Stage'
          : 'Scene'
        : activePanel === 'backdrop'
          ? 'Backdrop'
          : activePanel === 'bezel'
            ? 'Bezel'
            : 'Scale';

    const headerSubtitle =
      activePanel === 'scene'
        ? SCENE_STAGE_LABELS[activeScene]
        : activePanel === 'backdrop'
          ? isTransparentBackdrop
            ? 'Transparent PNG'
            : activeBackdropPreset?.label ?? 'Studio'
          : activePanel === 'bezel'
            ? showBezel
              ? activeBezelFinish?.label ?? 'On'
              : 'Frameless'
            : null;

    const headerIcon =
      activePanel === 'scene' ? (
        <Layers className="w-4 h-4 shrink-0 opacity-80" aria-hidden="true" />
      ) : activePanel === 'backdrop' ? (
        <Grid2x2 className="w-4 h-4 shrink-0 opacity-80" aria-hidden="true" />
      ) : activePanel === 'bezel' ? (
        renderDeviceIcon(activeTheme, 'w-4 h-4 shrink-0 opacity-80')
      ) : (
        <ZoomIn className="w-4 h-4 shrink-0 opacity-80" aria-hidden="true" />
      );

    const renderSceneButton = (scene: StudioPageId) => {
      const isSelected = activeScene === scene;
      const label =
        scene === 'freefall-pixel-11-pro'
          ? 'Google Pixel 11 Pro'
          : scene === 'freefall-iphone-18-pro'
            ? 'Apple iPhone 18 Pro'
            : SCENE_BUTTON_LABELS[scene];
      const isNumeric = /^\d+$/.test(label);
      return (
        <button
          key={scene}
          type="button"
          onClick={() => onSelectScene(scene)}
          aria-pressed={isSelected}
          aria-label={SCENE_STAGE_LABELS[scene]}
          className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] h-11 px-3.5 rounded-full text-xs font-semibold shrink-0 m3-spring transition-[background-color,color,transform,box-shadow] duration-150 active:scale-[0.94] studio-focus-ring ${
            isNumeric ? 'font-mono-tabular tabular-nums' : 'tracking-tight'
          } ${isSelected ? optionActive : optionIdle}`}
        >
          {label}
        </button>
      );
    };

    const hasCornerText = cornerText.trim().length > 0;

    if (activePanel === 'more') {
      const moreActionBase =
        'relative flex-col items-center justify-center gap-1 min-w-[56px] min-h-[52px] px-2.5 py-1.5 rounded-[16px] text-[10px] font-semibold leading-none tracking-tight shrink-0 m3-spring transition-[background-color,color,transform,box-shadow] duration-150 active:scale-[0.94] studio-focus-ring';

      const moreContent = (
        <div
          id="studio-mobile-more-panel"
          ref={panelRef}
          role="dialog"
          aria-modal="false"
          aria-label="More studio controls"
          style={{
            bottom:
              'max(calc(72px + env(safe-area-inset-bottom, 0px)), calc(var(--studio-dock-top-offset, 72px) + 10px))',
          }}
          className={`m3-menu-enter origin-bottom fixed z-[55] inset-x-0 mx-auto w-fit max-w-[calc(100vw-24px)] rounded-[22px] border backdrop-blur-2xl p-1.5 ${panelSurface}`}
        >
          <div
            className="flex flex-nowrap items-center justify-center gap-1 overflow-x-auto no-scrollbar overscroll-x-contain"
            role="group"
            aria-label="Additional controls"
          >
            {/* Scale — hidden on mobile taskbar (< 640px), already visible on tablet */}
            <button
              type="button"
              onClick={onOpenScalePanel}
              aria-label={`Scale: ${scalePercent}%`}
              title={`Scale: ${scalePercent}%`}
              className={`inline-flex sm:hidden ${moreActionBase} ${
                scalePercent !== 100 ? optionActive : optionIdle
              }`}
            >
              <ZoomIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className={scalePercent !== 100 ? 'font-mono-tabular tabular-nums' : ''}>
                {scalePercent !== 100 ? `${scalePercent}%` : 'Scale'}
              </span>
            </button>

            {/* Corner Text — missing on both mobile and tablet taskbars */}
            <button
              type="button"
              onClick={onToggleCornerTextPopover}
              aria-label={
                hasCornerText
                  ? `Corner text (active: ${cornerText.trim()})`
                  : 'Add top-left corner text'
              }
              title={hasCornerText ? 'Corner text active' : 'Corner text (Aa)'}
              className={`inline-flex ${moreActionBase} ${
                hasCornerText ? optionActive : optionIdle
              }`}
            >
              <CaseSensitive className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span>Text</span>
            </button>

            {/* Attachments — hidden on mobile taskbar (< 640px), already visible on tablet */}
            <button
              type="button"
              onClick={onToggleAssetTray}
              aria-label={
                assetCount > 0
                  ? `Screen attachments (${assetCount} uploaded)`
                  : 'Screen attachments'
              }
              title={assetCount > 0 ? `Attachments (${assetCount})` : 'Attachments'}
              className={`inline-flex sm:hidden ${moreActionBase} ${
                assetCount > 0 ? optionActive : optionIdle
              }`}
            >
              <Paperclip className="w-4 h-4 shrink-0" aria-hidden="true" />
              {assetCount > 0 && (
                <span
                  className={`pointer-events-none absolute top-1 right-1.5 font-mono-tabular tabular-nums text-[9px] font-semibold min-w-[15px] h-[15px] px-1 rounded-full inline-flex items-center justify-center leading-none ${
                    isLightSurface
                      ? 'bg-white text-neutral-950'
                      : 'bg-neutral-950 text-white'
                  }`}
                >
                  {assetCount}
                </span>
              )}
              <span>Assets</span>
            </button>

            {/* Reset frames — missing on both mobile and tablet taskbars */}
            <button
              type="button"
              onClick={() => {
                onResetFrames();
                onClose();
              }}
              aria-label="Reset all frames to blank"
              title="Reset frames"
              className={`inline-flex ${moreActionBase} ${optionIdle}`}
            >
              <Ban className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Reset</span>
            </button>

            {/* Reload frames — hidden on mobile taskbar (< 640px), already visible on tablet */}
            <button
              type="button"
              onClick={() => {
                onReloadFrames();
                onClose();
              }}
              aria-label="Reload active frames"
              title="Reload frames"
              className={`inline-flex sm:hidden ${moreActionBase} ${optionIdle}`}
            >
              <RotateCw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Reload</span>
            </button>
          </div>
        </div>
      );

      return typeof document !== 'undefined' ? createPortal(moreContent, document.body) : moreContent;
    }

    const content = (
      <div
        id={`studio-mobile-${activePanel}-panel`}
        ref={panelRef}
        role="dialog"
        aria-modal="false"
        aria-label={`${headerTitle} controls`}
        style={{
          bottom:
            'max(calc(72px + env(safe-area-inset-bottom, 0px)), calc(var(--studio-dock-top-offset, 72px) + 10px))',
        }}
        className={`m3-menu-enter origin-bottom fixed z-[55] inset-x-0 mx-auto w-[min(94vw,380px)] max-h-[min(55dvh,var(--studio-dock-available-above,320px),320px)] overflow-y-auto overscroll-contain rounded-[24px] border backdrop-blur-2xl p-3.5 ${
          isLightSurface ? 'm3-scrollbar-light' : 'm3-scrollbar-dark'
        } ${panelSurface}`}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            {headerIcon}
            <span className="text-xs font-semibold tracking-tight whitespace-nowrap shrink-0">
              {headerTitle}
            </span>
            {headerSubtitle && (
              <>
                <span aria-hidden="true" className={`text-xs ${subtleText}`}>
                  ·
                </span>
                <span className={`text-xs truncate ${subtleText}`}>{headerSubtitle}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {activePanel === 'scale' && (
              <>
                <span className="font-mono-tabular tabular-nums text-xs font-semibold leading-none whitespace-nowrap min-w-[44px] text-right pr-1 select-none">
                  {scalePercent}%
                </span>
                {scalePercent !== 100 && (
                  <button
                    type="button"
                    onClick={onResetScale}
                    aria-label="Reset scale to 100%"
                    className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 rounded-full m3-spring transition-[background-color,transform] duration-150 active:scale-90 studio-focus-ring ${closeBtnClass}`}
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              onClick={() => closeAndRestoreFocus(activePanel)}
              aria-label={`Close ${headerTitle.toLowerCase()} controls`}
              className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 -mr-1.5 -my-1.5 rounded-full m3-spring transition-[background-color,transform] duration-150 active:scale-90 studio-focus-ring ${closeBtnClass}`}
            >
              <X className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        {activePanel === 'scene' && (
          <div className={`pt-2.5 border-t ${dividerBorder}`}>
            {activeTheme === 'hourglass' ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <span className={`block text-[11px] font-semibold ${subtleText}`}>
                    Pixel Watch
                  </span>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pixel Watch layouts">
                    {pixelWatchScenes.map(renderSceneButton)}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <span className={`block text-[11px] font-semibold ${subtleText}`}>
                    Apple Watch
                  </span>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Apple Watch layouts">
                    {appleWatchScenes.map(renderSceneButton)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Scene layout">
                {visibleScenes.map(renderSceneButton)}
              </div>
            )}
          </div>
        )}

        {activePanel === 'backdrop' && (
          <div className={`pt-3 border-t space-y-3 ${dividerBorder}`}>
            <button
              type="button"
              onClick={onToggleTransparentBackdrop}
              aria-pressed={isTransparentBackdrop}
              className={`w-full inline-flex items-center justify-between min-h-[44px] h-11 px-3.5 rounded-full text-xs font-semibold m3-spring transition-[background-color,color,transform,box-shadow] duration-150 active:scale-[0.98] studio-focus-ring ${
                isTransparentBackdrop ? optionActive : optionIdle
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Grid2x2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Transparent PNG</span>
              </span>
              <span className="text-[11px] opacity-80">
                {isTransparentBackdrop ? 'On' : 'Off'}
              </span>
            </button>

            <div
              className="grid grid-cols-5 gap-1.5"
              role="group"
              aria-label="Backdrop color"
            >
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
                    className={`flex flex-col items-center justify-center gap-1 min-h-[54px] py-1.5 px-1 rounded-[16px] m3-spring transition-[background-color,transform] duration-150 active:scale-95 studio-focus-ring ${
                      isSelected
                        ? isLightSurface
                          ? 'bg-black/[0.08]'
                          : 'bg-white/[0.12]'
                        : isLightSurface
                          ? 'hover:bg-black/[0.04]'
                          : 'hover:bg-white/[0.06]'
                    }`}
                  >
                    <span
                      style={{
                        backgroundColor: preset.swatchColor,
                        boxShadow: `inset 0 0 0 1px ${preset.swatchRim}`,
                      }}
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-full shrink-0 transition-transform duration-150 ${
                        isSelected
                          ? isLightSurface
                            ? 'scale-105 ring-2 ring-neutral-900 ring-offset-2 ring-offset-[#f8f8fa]'
                            : 'scale-105 ring-2 ring-white ring-offset-2 ring-offset-[#1c1c20]'
                          : ''
                      }`}
                    >
                      {isSelected && (
                        <Check
                          className={`w-3.5 h-3.5 shrink-0 stroke-[3] ${
                            isLightSwatch ? 'text-neutral-950' : 'text-white'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span className={`text-[10px] font-medium leading-none truncate max-w-full ${subtleText}`}>
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activePanel === 'bezel' && (
          <div className={`pt-3 border-t space-y-3 ${dividerBorder}`}>
            <button
              type="button"
              onClick={onToggleBezel}
              aria-pressed={showBezel}
              className={`w-full inline-flex items-center justify-between min-h-[44px] h-11 px-3.5 rounded-full text-xs font-semibold m3-spring transition-[background-color,color,transform,box-shadow] duration-150 active:scale-[0.98] studio-focus-ring ${
                showBezel ? optionActive : optionIdle
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {renderDeviceIcon(activeTheme, 'w-4 h-4 shrink-0')}
                <span>Device Bezel</span>
              </span>
              <span className="text-[11px] opacity-80">
                {showBezel ? 'Shown' : 'Frameless'}
              </span>
            </button>

            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Bezel finish">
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
                    className={`inline-flex items-center justify-center gap-2 min-h-[44px] h-11 px-2.5 rounded-full text-xs font-semibold m3-spring transition-[background-color,color,transform,box-shadow] duration-150 active:scale-95 studio-focus-ring ${
                      isSelected ? optionActive : optionIdle
                    }`}
                  >
                    <span
                      style={{
                        backgroundColor: finish.swatchColor,
                        boxShadow: `inset 0 0 0 1px ${finish.swatchRim}`,
                      }}
                      className="inline-flex items-center justify-center w-5 h-5 rounded-full shrink-0"
                    >
                      {isSelected && (
                        <Check
                          className={`w-3 h-3 shrink-0 stroke-[3] ${
                            isLightSwatch ? 'text-neutral-950' : 'text-white'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span className="truncate">{finish.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activePanel === 'scale' && (
          <div className={`pt-2 border-t ${dividerBorder}`}>
            <StudioRangeSlider
              min={75}
              max={110}
              step={1}
              value={scalePercent}
              isLightSurface={isLightSurface}
              widthClassName="w-full"
              ariaLabel="Stage zoom scale"
              ariaValueText={`${scalePercent}%`}
              onChange={onScaleChange}
              onPointerDown={onScalePointerDown}
            />
          </div>
        )}
      </div>
    );

    return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
  }
);

MobileControlPopover.displayName = 'MobileControlPopover';
