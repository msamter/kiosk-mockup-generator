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
  isTransformed?: boolean;
}

const OUTER_BEZEL_PAD_PX = 3;
const INNER_BEZEL_PAD_PX = 4;
const TOTAL_BEZEL_EXTRA_PX = (OUTER_BEZEL_PAD_PX + INNER_BEZEL_PAD_PX) * 2;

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
    isTransformed = false,
  }) => {
    const finish = BEZEL_FINISHES[bezelFinish];
    // Geometrically concentric radii: outerRadius = innerRadius + 3 = screenRadius + 7
    const screenRadiusPx = Math.round((screenWidthPx / 360) * (showBezel ? 40 : 32));
    const innerBezelRadiusPx = screenRadiusPx + INNER_BEZEL_PAD_PX;
    const outerChassisRadiusPx = innerBezelRadiusPx + OUTER_BEZEL_PAD_PX;
    const outerWidthPx = screenWidthPx + TOTAL_BEZEL_EXTRA_PX;
    const outerHeightPx = screenHeightPx + TOTAL_BEZEL_EXTRA_PX;
    const isLightBackdrop = isTransparentBackdrop || backgroundTone >= 52;
    const bezelLayerAaClass = isTransformed ? 'studio-edge-aa' : 'studio-bezel-aa';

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

    const outerRimStroke = useMemo(() => {
      if (bezelFinish === 'silver') {
        return isLightBackdrop ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.34)';
      }
      if (bezelFinish === 'grey') {
        return isLightBackdrop ? 'rgba(0, 0, 0, 0.16)' : 'rgba(255, 255, 255, 0.22)';
      }
      return isLightBackdrop ? 'rgba(0, 0, 0, 0.2)' : 'rgba(255, 255, 255, 0.14)';
    }, [bezelFinish, isLightBackdrop]);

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
        className={`studio-screen-surface ${
          isTransformed ? 'studio-edge-aa' : ''
        } relative aspect-[9/19.5] overflow-hidden bg-[#0a0a0c] select-none`}
      >
        {override ? (
          <>
            <div className="w-full h-full flex items-center justify-center overflow-hidden bg-[#0a0a0c]">
              <img
                src={override.objectUrl}
                alt={override.name}
                width={override.fit === 'cover' ? screenWidthPx : undefined}
                height={override.fit === 'cover' ? screenHeightPx : undefined}
                loading="eager"
                fetchPriority={lightweightShadow ? undefined : 'high'}
                decoding="async"
                draggable={false}
                className={
                  override.fit === 'contain'
                    ? 'block max-w-full max-h-full w-auto h-auto object-contain object-center select-none'
                    : 'block w-full h-full object-cover object-center select-none'
                }
              />
            </div>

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
          <div className="relative w-full h-full overflow-hidden bg-[#0a0a0c]">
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
              style={{
                colorScheme: 'dark',
                width: `${screenWidthPx}px`,
                height: `${screenHeightPx}px`,
              }}
              className="w-full h-full max-w-full max-h-full border-0 bg-[#0a0a0c] block overflow-hidden"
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
          </div>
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

        {/* Anti-aliased geometricPrecision vector front camera cutout (zero stair-stepping at any scale or angle) */}
        {showBezel && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[9px] left-1/2 -translate-x-1/2 z-20 flex items-center justify-center"
          >
            {frontCutout === 'punch-hole' ? (
              <svg
                width="12"
                height="12"
                viewBox="0 0 12 12"
                shapeRendering="geometricPrecision"
                className="block overflow-visible"
              >
                <circle cx="6" cy="6" r="5.5" fill="#040507" stroke="rgba(255,255,255,0.09)" strokeWidth="0.75" />
                <circle cx="6" cy="6" r="2.5" fill="#131c31" />
                <circle cx="5.2" cy="5.1" r="0.9" fill="rgba(164,192,255,0.45)" />
              </svg>
            ) : frontCutout === 'compact-island' ? (
              <svg
                width="60"
                height="16"
                viewBox="0 0 60 16"
                shapeRendering="geometricPrecision"
                className="block overflow-visible"
              >
                <rect
                  x="0.5"
                  y="0.5"
                  width="59"
                  height="15"
                  rx="7.5"
                  ry="7.5"
                  fill="#050507"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="0.75"
                />
                <circle cx="51" cy="8" r="3.5" fill="#11192d" stroke="rgba(255,255,255,0.12)" strokeWidth="0.6" />
                <circle cx="49.9" cy="6.9" r="1.15" fill="rgba(164,192,255,0.45)" />
              </svg>
            ) : (
              <svg
                width="66"
                height="17"
                viewBox="0 0 66 17"
                shapeRendering="geometricPrecision"
                className="block overflow-visible"
              >
                <rect
                  x="0.5"
                  y="0.5"
                  width="65"
                  height="16"
                  rx="8"
                  ry="8"
                  fill="#050507"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="0.75"
                />
                <circle cx="56.5" cy="8.5" r="3.75" fill="#11192d" stroke="rgba(255,255,255,0.12)" strokeWidth="0.6" />
                <circle cx="55.3" cy="7.3" r="1.2" fill="rgba(164,192,255,0.46)" />
              </svg>
            )}
          </div>
        )}

        {/* Vector-precision inner screen mask edge definition (smooth rounded corners at any scale/angle) */}
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${screenWidthPx} ${screenHeightPx}`}
          shapeRendering="geometricPrecision"
          className="pointer-events-none absolute inset-0 z-10 w-full h-full"
        >
          <rect
            x="0.5"
            y="0.5"
            width={screenWidthPx - 1}
            height={screenHeightPx - 1}
            rx={Math.max(0, screenRadiusPx - 0.5)}
            ry={Math.max(0, screenRadiusPx - 0.5)}
            fill="none"
            stroke="rgba(255, 255, 255, 0.075)"
            strokeWidth="1"
          />
        </svg>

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
            borderRadius: `${screenRadiusPx}px`,
            boxShadow: deviceShadow || undefined,
          }}
          className={`group/phone relative overflow-hidden shrink-0 ${bezelLayerAaClass} ${gridPerfClass} ${selectionRingClass}`}
        >
          {screenContent}
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${screenWidthPx} ${screenHeightPx}`}
            shapeRendering="geometricPrecision"
            className="pointer-events-none absolute inset-0 z-30 w-full h-full"
          >
            <rect
              x="0.5"
              y="0.5"
              width={screenWidthPx - 1}
              height={screenHeightPx - 1}
              rx={Math.max(0, screenRadiusPx - 0.5)}
              ry={Math.max(0, screenRadiusPx - 0.5)}
              fill="none"
              stroke={isLightBackdrop ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.12)'}
              strokeWidth="1"
            />
          </svg>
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
              className="studio-edge-aa pointer-events-none absolute -left-[2.5px] top-[15%] w-[2.5px] h-[26px] rounded-l-[2px]"
            />
            <span
              aria-hidden="true"
              style={{
                background: finish.buttonColor,
                boxShadow: `inset 1px 0 0 ${finish.buttonHighlight}`,
              }}
              className="studio-edge-aa pointer-events-none absolute -left-[2.5px] top-[21%] w-[2.5px] h-[52px] rounded-l-[2px]"
            />
            <span
              aria-hidden="true"
              style={{
                background: finish.buttonColor,
                boxShadow: `inset 1px 0 0 ${finish.buttonHighlight}`,
              }}
              className="studio-edge-aa pointer-events-none absolute -left-[2.5px] top-[29.2%] w-[2.5px] h-[52px] rounded-l-[2px]"
            />

            {/* Right hardware button: power */}
            <span
              aria-hidden="true"
              style={{
                background: finish.buttonColor,
                boxShadow: `inset -1px 0 0 ${finish.buttonHighlight}`,
              }}
              className="studio-edge-aa pointer-events-none absolute -right-[2.5px] top-[24.4%] w-[2.5px] h-[74px] rounded-r-[2px]"
            />
          </>
        )}

        {/* Outer metallic chassis (ultra-thin uniform 7px hardware bezel: 3px metal + 4px black glass) */}
        <div
          style={{
            background: finish.chassisGradient,
            boxShadow: chassisRimShadow,
            padding: `${OUTER_BEZEL_PAD_PX}px`,
            borderRadius: `${outerChassisRadiusPx}px`,
          }}
          className={`relative overflow-hidden ${bezelLayerAaClass} ${selectionRingClass}`}
        >
          {/* Uniform razor-thin glossy black glass bezel (mathematically concentric radii) */}
          <div
            style={{
              boxShadow: `inset 0 0 0 1px ${finish.rimHighlight}`,
              padding: `${INNER_BEZEL_PAD_PX}px`,
              borderRadius: `${innerBezelRadiusPx}px`,
            }}
            className={`${bezelLayerAaClass} relative overflow-hidden bg-[#060607]`}
          >
            {/* Flush micro-acoustic earpiece slit nestled inside the 4px top bezel seam */}
            <span
              aria-hidden="true"
              style={{ backgroundColor: finish.speakerColor }}
              className="studio-edge-aa pointer-events-none absolute top-[1px] left-1/2 -translate-x-1/2 z-30 w-[36px] h-[2px] rounded-full opacity-75"
            />

            {screenContent}
          </div>

          {/* Anti-aliased vector perimeter hairline for crisp, stair-step-free outer bezel edges */}
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${outerWidthPx} ${outerHeightPx}`}
            shapeRendering="geometricPrecision"
            className="pointer-events-none absolute inset-0 z-30 w-full h-full"
          >
            <rect
              x="0.5"
              y="0.5"
              width={outerWidthPx - 1}
              height={outerHeightPx - 1}
              rx={Math.max(0, outerChassisRadiusPx - 0.5)}
              ry={Math.max(0, outerChassisRadiusPx - 0.5)}
              fill="none"
              stroke={outerRimStroke}
              strokeWidth="1"
            />
          </svg>
        </div>
      </div>
    );
  }
);

SmartphoneMockup.displayName = 'SmartphoneMockup';
