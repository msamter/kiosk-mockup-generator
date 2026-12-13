import React, { useMemo } from 'react';
import {
  ExternalLink,
  ImagePlus,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCw,
  X,
} from 'lucide-react';
import { useFrameDropZone } from '../hooks/useFrameDropZone';
import { useIframeStatus } from '../hooks/useIframeStatus';
import { FrameOverride } from '../types/assets';
import {
  BEZEL_FINISHES,
  BezelFinishId,
  getAdaptiveDeviceShadow,
} from '../types/studio';

interface SmartphoneMockupProps {
  frameIndex: number;
  showBezel: boolean;
  bezelFinish: BezelFinishId;
  backgroundTone: number;
  isTransparentBackdrop: boolean;
  isCapturing: boolean;
  customUrl: string | null;
  reloadNonce: number;
  override?: FrameOverride;
  isSelected: boolean;
  onSelectFrame: (frameIndex: number) => void;
  onAssignAssetId: (frameIndex: number, assetId: string) => void;
  onDropFilesOnFrame: (frameIndex: number, files: File[], rejectedCount: number) => void;
  onToggleOverrideFit: (frameIndex: number) => void;
  onClearOverride: (frameIndex: number) => void;
  onOpenAssetTray: () => void;
  hideSideButtons?: boolean;
  suppressOuterShadow?: boolean;
  lightweightShadow?: boolean;
  frontCutout?: 'island' | 'compact-island' | 'punch-hole';
  screenWidthPx?: number;
  screenHeightPx?: number;
}

export const SmartphoneMockup: React.FC<SmartphoneMockupProps> = React.memo(
  ({
    frameIndex,
    showBezel,
    bezelFinish,
    backgroundTone,
    isTransparentBackdrop,
    isCapturing,
    customUrl,
    reloadNonce,
    override,
    isSelected,
    onSelectFrame,
    onAssignAssetId,
    onDropFilesOnFrame,
    onToggleOverrideFit,
    onClearOverride,
    onOpenAssetTray,
    hideSideButtons = false,
    suppressOuterShadow = false,
    lightweightShadow = false,
    frontCutout = 'island',
    screenWidthPx = 360,
    screenHeightPx = 780,
  }) => {
    const finish = BEZEL_FINISHES[bezelFinish];
    const screenRadiusPx = showBezel ? Math.round((screenWidthPx / 360) * 40) : 32;
    const innerBezelRadiusPx = screenRadiusPx + 4;
    const outerChassisRadiusPx = screenRadiusPx + 7;
    const isLightBackdrop = isTransparentBackdrop || backgroundTone >= 52;

    const deviceShadow = useMemo(
      () =>
        getAdaptiveDeviceShadow(
          backgroundTone,
          bezelFinish,
          showBezel ? 'phone' : 'window',
          suppressOuterShadow || (isTransparentBackdrop && isCapturing),
          lightweightShadow
        ),
      [
        backgroundTone,
        bezelFinish,
        showBezel,
        suppressOuterShadow,
        isTransparentBackdrop,
        isCapturing,
        lightweightShadow,
      ]
    );

    const chassisRimShadow = useMemo(() => {
      const topSpecular =
        bezelFinish === 'silver'
          ? 'rgba(255, 255, 255, 0.72)'
          : bezelFinish === 'grey'
            ? 'rgba(255, 255, 255, 0.28)'
            : 'rgba(255, 255, 255, 0.14)';
      const innerEdge = `inset 0 1px 0 ${topSpecular}, inset 0 -1px 0 rgba(0, 0, 0, 0.26)`;
      return deviceShadow ? `${deviceShadow}, ${innerEdge}` : innerEdge;
    }, [bezelFinish, deviceShadow]);

    const effectiveIframeSrc = !override && customUrl ? customUrl : null;
    const {
      iframeLoading,
      iframeBlocked,
      localReload,
      handleIframeLoad,
      handleIframeError,
      triggerLocalReload,
    } = useIframeStatus(effectiveIframeSrc, reloadNonce);
    const iframeKey = `${effectiveIframeSrc ?? 'none'}-${reloadNonce}-${localReload}`;

    const { isDragOver, handleDragOver, handleDragLeave, handleDrop } = useFrameDropZone({
      frameIndex,
      onAssignAssetId,
      onDropFilesOnFrame,
    });

    const gridPerfClass =
      lightweightShadow && !isCapturing
        ? showBezel
          ? 'studio-phone-grid-item'
          : 'studio-phone-grid-item-frameless'
        : '';

    const selectionRingClass =
      !isCapturing && isSelected
        ? isLightBackdrop
          ? 'ring-2 ring-neutral-900/35 ring-offset-2 ring-offset-transparent'
          : 'ring-2 ring-white/45 ring-offset-2 ring-offset-transparent'
        : '';

    const screenContent = (
      <div
        onClick={() => onSelectFrame(frameIndex)}
        style={{
          colorScheme: 'dark',
          isolation: 'isolate',
          width: `${screenWidthPx}px`,
          height: `${screenHeightPx}px`,
          borderRadius: `${screenRadiusPx}px`,
        }}
        className="studio-screen-surface relative aspect-[9/19.5] overflow-hidden bg-[#0a0a0c] select-none"
      >
        {override ? (
          <>
            <img
              src={override.objectUrl}
              alt={override.name}
              width={screenWidthPx}
              height={screenHeightPx}
              loading="eager"
              fetchPriority={lightweightShadow ? undefined : 'high'}
              decoding="async"
              draggable={false}
              className={`block w-full h-full object-center ${
                override.fit === 'contain' ? 'object-contain bg-[#0a0a0c]' : 'object-cover'
              }`}
            />

            {!isCapturing && (
              <div
                className={`absolute top-3.5 right-3.5 z-20 flex items-center gap-1.5 opacity-0 group-hover/phone:opacity-100 focus-within:opacity-100 transition-[opacity,transform] duration-150 ${
                  isSelected ? '[@media(hover:none)]:opacity-100' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onToggleOverrideFit(frameIndex);
                  }}
                  aria-label={
                    override.fit === 'cover' ? 'Switch image to fit inside frame' : 'Switch image to fill frame'
                  }
                  title={override.fit === 'cover' ? 'Fit entire image' : 'Fill screen'}
                  className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl bg-black/85 text-white border border-white/15 inline-flex items-center justify-center hover:bg-black/95 transition-[transform,opacity] duration-150 active:scale-95 studio-focus-ring"
                >
                  {override.fit === 'cover' ? (
                    <Minimize2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Maximize2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onClearOverride(frameIndex);
                  }}
                  aria-label={`Clear frame ${frameIndex}`}
                  title="Clear frame"
                  className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl bg-black/85 text-white border border-white/15 inline-flex items-center justify-center hover:bg-black/95 transition-[transform,opacity] duration-150 active:scale-95 studio-focus-ring"
                >
                  <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        ) : effectiveIframeSrc ? (
          <>
            <iframe
              key={iframeKey}
              src={effectiveIframeSrc}
              title={`Mobile preview frame ${frameIndex}`}
              width={screenWidthPx}
              height={screenHeightPx}
              loading={lightweightShadow ? 'lazy' : undefined}
              onLoad={handleIframeLoad}
              onError={handleIframeError}
              referrerPolicy="no-referrer"
              style={{ colorScheme: 'dark' }}
              className="w-full h-full border-0 bg-[#0a0a0c] block"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
            />

            {!isCapturing && iframeLoading && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-[#0a0a0c]/88 backdrop-blur-sm text-neutral-200">
                <Loader2 className="w-5 h-5 shrink-0 animate-spin text-neutral-300" aria-hidden="true" />
                <span className="text-xs font-medium tracking-tight">Loading preview…</span>
              </div>
            )}

            {!isCapturing && iframeBlocked && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 px-7 text-center bg-[#0a0a0c]/95 text-neutral-100">
                <p className="text-xs font-semibold tracking-tight text-white">
                  Preview may be blocked by this site
                </p>
                <p className="text-[11px] leading-relaxed text-neutral-300">
                  Some websites restrict embedding inside frames. You can retry or open the site directly.
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      triggerLocalReload();
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[44px] h-11 px-4 rounded-full bg-white/10 hover:bg-white/18 border border-white/14 text-xs font-medium text-white transition-[transform,opacity] duration-150 active:scale-95 studio-focus-ring"
                  >
                    <RotateCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                  <a
                    href={effectiveIframeSrc}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(event) => event.stopPropagation()}
                    className="inline-flex items-center gap-1.5 min-h-[44px] h-11 px-4 rounded-full bg-white text-neutral-950 hover:bg-neutral-200 text-xs font-semibold transition-[transform,opacity] duration-150 active:scale-95 studio-focus-ring"
                  >
                    <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Open tab</span>
                  </a>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center px-8 text-center bg-[radial-gradient(ellipse_at_50%_35%,#17171b_0%,#0c0c0e_68%,#08080a_100%)]">
            {!isCapturing && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onSelectFrame(frameIndex);
                  onOpenAssetTray();
                }}
                className="group/empty flex flex-col items-center gap-3 px-6 py-5 rounded-2xl border border-dashed border-white/14 bg-white/[0.025] hover:bg-white/[0.055] hover:border-white/28 transition-[transform,opacity] duration-150 active:scale-[0.97] studio-focus-ring"
              >
                <span className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/10 inline-flex items-center justify-center text-neutral-300 group-hover/empty:text-white transition-transform duration-150 group-hover/empty:scale-105">
                  <ImagePlus className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <p className="text-xs font-semibold tracking-tight text-neutral-100">
                    Frame <span className="font-mono-tabular tabular-nums">{frameIndex}</span>
                  </p>
                  <p className="text-[11px] leading-relaxed text-neutral-400 max-w-[190px]">
                    Drop an image here, upload assets, or paste a URL below
                  </p>
                </div>
              </button>
            )}
          </div>
        )}

        {/* Minimal flagship front camera cutout seated inside top status safe zone (zero added top bezel) */}
        {showBezel && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[9px] left-1/2 -translate-x-1/2 z-20 flex items-center justify-center"
          >
            {frontCutout === 'punch-hole' ? (
              <span className="w-[11px] h-[11px] rounded-full bg-[#040507] ring-1 ring-white/[0.08] shadow-[inset_0_1px_2px_rgba(0,0,0,0.95)] flex items-center justify-center">
                <span className="w-[5px] h-[5px] rounded-full bg-[radial-gradient(circle_at_35%_32%,#2e3b5c_0%,#0b0f18_60%,#020305_100%)]" />
              </span>
            ) : frontCutout === 'compact-island' ? (
              <div className="w-[60px] h-[16px] rounded-full bg-[#050507] ring-1 ring-white/[0.07] shadow-[0_1px_2px_rgba(0,0,0,0.35)] flex items-center justify-end pr-[5px]">
                <span className="w-[7px] h-[7px] rounded-full bg-[radial-gradient(circle_at_35%_32%,#2a3757_0%,#0a0d16_62%,#030406_100%)] ring-1 ring-white/12" />
              </div>
            ) : (
              <div className="w-[66px] h-[17px] rounded-full bg-[#050507] ring-1 ring-white/[0.07] shadow-[0_1px_2px_rgba(0,0,0,0.35)] flex items-center justify-end pr-[5.5px]">
                <span className="w-[7.5px] h-[7.5px] rounded-full bg-[radial-gradient(circle_at_35%_32%,#2a3757_0%,#0a0d16_62%,#030406_100%)] ring-1 ring-white/12" />
              </div>
            )}
          </div>
        )}

        {/* Razor-thin inner screen mask edge definition */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] ring-1 ring-inset ring-white/[0.06]"
        />

        {!isCapturing && isDragOver && (
          <div className="pointer-events-none absolute inset-0 z-40 rounded-[inherit] border-2 border-white/85 bg-black/55 backdrop-blur-[2px] flex items-center justify-center">
            <span className="px-3.5 py-2 rounded-xl bg-white text-neutral-950 text-xs font-semibold font-mono-tabular tabular-nums shadow-lg">
              Drop into Frame {frameIndex}
            </span>
          </div>
        )}
      </div>
    );

    if (!showBezel) {
      return (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            boxShadow: deviceShadow || undefined,
          }}
          className={`group/phone relative rounded-[32px] ring-1 ring-black/10 shrink-0 ${gridPerfClass} ${selectionRingClass}`}
        >
          {screenContent}
        </div>
      );
    }

    return (
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`group/phone relative shrink-0 ${gridPerfClass}`}
      >
        {!hideSideButtons && (
          <>
            {/* Left hardware buttons: action + volume up/down */}
            <span
              aria-hidden="true"
              style={{
                background: finish.buttonColor,
                boxShadow: `inset 1px 0 0 ${finish.buttonHighlight}`,
              }}
              className="pointer-events-none absolute -left-[2.5px] top-[15%] w-[2.5px] h-[26px] rounded-l-[2px]"
            />
            <span
              aria-hidden="true"
              style={{
                background: finish.buttonColor,
                boxShadow: `inset 1px 0 0 ${finish.buttonHighlight}`,
              }}
              className="pointer-events-none absolute -left-[2.5px] top-[21%] w-[2.5px] h-[52px] rounded-l-[2px]"
            />
            <span
              aria-hidden="true"
              style={{
                background: finish.buttonColor,
                boxShadow: `inset 1px 0 0 ${finish.buttonHighlight}`,
              }}
              className="pointer-events-none absolute -left-[2.5px] top-[29.2%] w-[2.5px] h-[52px] rounded-l-[2px]"
            />

            {/* Right hardware button: power */}
            <span
              aria-hidden="true"
              style={{
                background: finish.buttonColor,
                boxShadow: `inset -1px 0 0 ${finish.buttonHighlight}`,
              }}
              className="pointer-events-none absolute -right-[2.5px] top-[24.4%] w-[2.5px] h-[74px] rounded-r-[2px]"
            />
          </>
        )}

        {/* Outer metallic chassis (ultra-thin uniform 7px hardware bezel: 3px metal + 4px black glass) */}
        <div
          style={{
            background: finish.chassisGradient,
            boxShadow: chassisRimShadow,
            padding: '3px',
            borderRadius: `${outerChassisRadiusPx}px`,
          }}
          className={`relative ring-1 ring-black/10 ${selectionRingClass}`}
        >
          {/* Uniform razor-thin glossy black glass bezel (mathematically concentric radii) */}
          <div
            style={{
              boxShadow: `inset 0 0 0 1px ${finish.rimHighlight}`,
              borderRadius: `${innerBezelRadiusPx}px`,
            }}
            className="relative bg-[#060607] p-[4px]"
          >
            {/* Flush micro-acoustic earpiece slit nestled inside the 4px top bezel seam */}
            <span
              aria-hidden="true"
              style={{ backgroundColor: finish.speakerColor }}
              className="pointer-events-none absolute top-[1px] left-1/2 -translate-x-1/2 z-30 w-[36px] h-[2px] rounded-full opacity-75"
            />

            {screenContent}
          </div>
        </div>
      </div>
    );
  }
);

SmartphoneMockup.displayName = 'SmartphoneMockup';
