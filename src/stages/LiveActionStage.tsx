import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  ImagePlus,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCw,
  X,
} from 'lucide-react';
import liveActionAudioImg from '../assets/images/live_action_audio_1795797945911.webp';
import liveActionGripImg from '../assets/images/live_action_grip_1795797903508.webp';
import liveActionTableImg from '../assets/images/live_action_table_v2_1795797944720.webp';
import liveActionTileImg from '../assets/images/live_action_tile_1795797941029.webp';
import liveActionTuftedImg from '../assets/images/live_action_tufted_1795797945142.webp';
import { useFrameDropZone } from '../hooks/useFrameDropZone';
import { useIframeStatus } from '../hooks/useIframeStatus';
import { FrameOverride } from '../types/assets';
import { BezelFinishId, LIVE_ACTION_SCENES, LiveActionSceneId } from '../types/studio';
import { computePerspectiveMatrix3d, QuadCorners } from '../utils/perspectiveHomography';
import { SmartphoneMockup } from '../mockups/SmartphoneMockup';

const LIVE_ACTION_CANVAS_WIDTH = 1376;
const LIVE_ACTION_CANVAS_HEIGHT = 768;

const EMBEDDED_SCREEN_WIDTH = 390;
const EMBEDDED_SCREEN_HEIGHT = 844;

interface EmbeddedScreenPlacement {
  readonly frame: number;
  readonly corners: QuadCorners;
  readonly borderRadiusPx: number;
  readonly glassGlareGradient: string;
}

interface ShadowLayer {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly blurPx: number;
  readonly spreadPx: number;
  readonly color: string;
}

interface ComposedPhonePlacement {
  readonly frame: number;
  readonly leftPct: number;
  readonly topPct: number;
  readonly scale: number;
  readonly rotateDeg: number;
  readonly shadowLayers: readonly ShadowLayer[];
}

function buildLocalBoxShadow(
  layers: readonly ShadowLayer[],
  rotateDeg: number
): string {
  const rad = (-rotateDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return layers
    .map((layer) => {
      const lx = Math.round((layer.offsetX * cos - layer.offsetY * sin) * 10) / 10;
      const ly = Math.round((layer.offsetX * sin + layer.offsetY * cos) * 10) / 10;
      return `${lx}px ${ly}px ${layer.blurPx}px ${layer.spreadPx}px ${layer.color}`;
    })
    .join(', ');
}

interface LiveActionSceneConfig {
  readonly imageUrl: string;
  readonly alt: string;
  readonly fallbackGradient: string;
  readonly imageFilter?: string;
  readonly embeddedScreens?: readonly EmbeddedScreenPlacement[];
  readonly composedPhones?: readonly ComposedPhonePlacement[];
}

const LIVE_ACTION_CONFIGS: Record<LiveActionSceneId, LiveActionSceneConfig> = {
  'live-audio': {
    imageUrl: liveActionAudioImg,
    alt: 'Monochrome overhead flat-lay of dark wood with matte white wireless earbuds',
    fallbackGradient: 'linear-gradient(145deg, #3b3d40 0%, #1d1e20 100%)',
    imageFilter: 'grayscale(1) contrast(1.08) brightness(0.96)',
    composedPhones: [
      {
        frame: 1,
        leftPct: 56,
        topPct: 50,
        scale: 0.72,
        rotateDeg: 0,
        shadowLayers: [
          { offsetX: 18, offsetY: 26, blurPx: 44, spreadPx: -4, color: 'rgba(8, 8, 10, 0.56)' },
          { offsetX: 5, offsetY: 8, blurPx: 16, spreadPx: -2, color: 'rgba(8, 8, 10, 0.36)' },
        ],
      },
    ],
  },
  'live-tile': {
    imageUrl: liveActionTileImg,
    alt: 'Monochrome overhead architectural matte charcoal-slate concrete tiles with diagonal sunlight and shadow',
    fallbackGradient: 'linear-gradient(145deg, #565a5e 0%, #2d3034 100%)',
    imageFilter: 'grayscale(1) brightness(0.68) contrast(1.14) sepia(0.09) hue-rotate(184deg) saturate(1.25)',
    composedPhones: [
      {
        frame: 1,
        leftPct: 50,
        topPct: 50,
        scale: 0.65,
        rotateDeg: -38,
        shadowLayers: [
          { offsetX: -20, offsetY: 24, blurPx: 40, spreadPx: -4, color: 'rgba(10, 12, 16, 0.52)' },
          { offsetX: -6, offsetY: 8, blurPx: 16, spreadPx: -2, color: 'rgba(10, 12, 16, 0.34)' },
        ],
      },
    ],
  },
  'live-tufted': {
    imageUrl: liveActionTuftedImg,
    alt: 'Monochrome overhead close-up of a plush tufted matte charcoal-slate velvet upholstered cushion',
    fallbackGradient: 'linear-gradient(145deg, #565a5e 0%, #2d3034 100%)',
    imageFilter: 'grayscale(1) contrast(1.36) brightness(0.88) sepia(0.09) hue-rotate(184deg) saturate(1.25)',
    composedPhones: [
      {
        frame: 1,
        leftPct: 50,
        topPct: 50,
        scale: 0.66,
        rotateDeg: 22,
        shadowLayers: [
          { offsetX: 16, offsetY: 24, blurPx: 40, spreadPx: -4, color: 'rgba(10, 12, 16, 0.52)' },
          { offsetX: 4, offsetY: 7, blurPx: 14, spreadPx: -2, color: 'rgba(10, 12, 16, 0.34)' },
        ],
      },
    ],
  },
  'live-table': {
    imageUrl: liveActionTableImg,
    alt: 'Architectural high-angle view of a smartphone resting on a matte charcoal-slate side table',
    fallbackGradient: 'linear-gradient(145deg, #565a5e 0%, #2d3034 100%)',
    embeddedScreens: [
      {
        frame: 1,
        corners: [
          [816.7, 172.0],
          [960.6, 270.9],
          [644.7, 507.1],
          [503.4, 394.1],
        ],
        borderRadiusPx: 50,
        glassGlareGradient:
          'linear-gradient(122deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.03) 38%, transparent 62%)',
      },
    ],
  },
  'live-grip': {
    imageUrl: liveActionGripImg,
    alt: 'Minimalist studio close-up of a dark-silhouetted hand holding an upright smartphone',
    fallbackGradient: 'linear-gradient(145deg, #d5d7da 0%, #aeb1b5 100%)',
    embeddedScreens: [
      {
        frame: 1,
        corners: [
          [561.5, 101.5],
          [814.5, 101.5],
          [814.5, 657.5],
          [561.5, 657.5],
        ],
        borderRadiusPx: 46,
        glassGlareGradient:
          'linear-gradient(132deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.03) 34%, transparent 56%)',
      },
    ],
  },
};

interface EmbeddedPhotoScreenProps {
  placement: EmbeddedScreenPlacement;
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
}

const EmbeddedPhotoScreen: React.FC<EmbeddedPhotoScreenProps> = React.memo(
  ({
    placement,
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
  }) => {
    const frameIndex = placement.frame;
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

    const matrixTransform = useMemo(
      () =>
        computePerspectiveMatrix3d(
          EMBEDDED_SCREEN_WIDTH,
          EMBEDDED_SCREEN_HEIGHT,
          placement.corners
        ),
      [placement.corners]
    );

    const { isDragOver, handleDragOver, handleDragLeave, handleDrop } = useFrameDropZone({
      frameIndex,
      selectOnDrop: true,
      onSelectFrame,
      onAssignAssetId,
      onDropFilesOnFrame,
    });

    const handleSurfaceClick = useCallback(() => {
      onSelectFrame(frameIndex);
      if (!override && !effectiveIframeSrc) {
        onOpenAssetTray();
      }
    }, [effectiveIframeSrc, frameIndex, onOpenAssetTray, onSelectFrame, override]);

    return (
      <div
        onClick={handleSurfaceClick}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        role="region"
        aria-label={`Live Action smartphone screen ${frameIndex}`}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: `${EMBEDDED_SCREEN_WIDTH}px`,
          height: `${EMBEDDED_SCREEN_HEIGHT}px`,
          transformOrigin: '0 0',
          transform: matrixTransform,
          borderRadius: `${placement.borderRadiusPx}px`,
          isolation: 'isolate',
        }}
        className={`studio-screen-surface studio-edge-aa group aspect-[9/19.5] overflow-hidden cursor-pointer select-none ${
          override ? 'bg-black' : 'bg-[#f4f3f0]'
        } ${
          isDragOver && !isCapturing
            ? 'ring-[4px] ring-emerald-400/90'
            : isSelected && !isCapturing && !override && !effectiveIframeSrc
              ? 'ring-2 ring-neutral-900/20'
              : ''
        }`}
      >
        {/* 1. Custom uploaded image override */}
        {override && (
          <div className="relative w-full h-full bg-black flex items-center justify-center overflow-hidden">
            <img
              src={override.objectUrl}
              alt={override.name}
              width={override.fit === 'cover' ? EMBEDDED_SCREEN_WIDTH : undefined}
              height={override.fit === 'cover' ? EMBEDDED_SCREEN_HEIGHT : undefined}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              draggable={false}
              className={
                override.fit === 'cover'
                  ? 'block w-full h-full object-cover object-center select-none'
                  : 'block max-w-full max-h-full w-auto h-auto object-contain object-center select-none'
              }
            />

            {!isCapturing && (
              <div
                className={`absolute top-6 right-4 z-30 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-[opacity,transform] duration-150 ${
                  isSelected ? '[@media(hover:none)]:opacity-100' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleOverrideFit(frameIndex);
                  }}
                  title={
                    override.fit === 'cover'
                      ? 'Switch image to Fit (contain)'
                      : 'Switch image to Fill (cover)'
                  }
                  aria-label={
                    override.fit === 'cover'
                      ? `Fit image in screen ${frameIndex}`
                      : `Fill image in screen ${frameIndex}`
                  }
                  className="inline-flex items-center gap-1.5 min-h-[44px] h-11 px-3.5 rounded-full bg-black/85 hover:bg-black/95 text-white border border-white/15 text-xs font-medium transition-[transform,opacity] duration-150 active:scale-95 studio-focus-ring"
                >
                  {override.fit === 'cover' ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Fit</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Fill</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClearOverride(frameIndex);
                  }}
                  title="Remove custom image"
                  aria-label={`Remove custom image from screen ${frameIndex}`}
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-black/85 hover:bg-red-600/95 text-white border border-white/15 transition-[transform,opacity] duration-150 active:scale-95 studio-focus-ring"
                >
                  <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* 2. Live external URL preview */}
        {!override && effectiveIframeSrc && (
          <div className="relative w-full h-full overflow-hidden bg-white">
            <iframe
              key={iframeKey}
              src={effectiveIframeSrc}
              title={`Live URL preview in screen ${frameIndex}`}
              width={EMBEDDED_SCREEN_WIDTH}
              height={EMBEDDED_SCREEN_HEIGHT}
              onLoad={handleIframeLoad}
              onError={handleIframeError}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation"
              referrerPolicy="no-referrer"
              style={{
                width: `${EMBEDDED_SCREEN_WIDTH}px`,
                height: `${EMBEDDED_SCREEN_HEIGHT}px`,
              }}
              className="w-full h-full max-w-full max-h-full border-0 block bg-white overflow-hidden"
            />

            {iframeLoading && !isCapturing && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 bg-neutral-950/70 backdrop-blur-sm text-white">
                <Loader2 className="w-5 h-5 shrink-0 animate-spin text-white/80" aria-hidden="true" />
                <span className="text-xs font-medium tracking-tight text-white/90">
                  Loading preview...
                </span>
              </div>
            )}

            {iframeBlocked && !isCapturing && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-neutral-950/88 backdrop-blur-md px-6 text-center text-white">
                <p className="text-sm font-semibold tracking-tight">Preview blocked by site</p>
                <p className="text-xs text-neutral-300 leading-relaxed max-w-[240px]">
                  This site may prevent embedding with X-Frame-Options or CSP headers.
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerLocalReload();
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[44px] h-11 px-4 rounded-full bg-white/12 hover:bg-white/20 text-xs font-medium text-white transition-[transform,opacity] duration-150 active:scale-95 studio-focus-ring"
                  >
                    <RotateCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                  <a
                    href={effectiveIframeSrc}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 min-h-[44px] h-11 px-4 rounded-full bg-white text-neutral-950 hover:bg-neutral-200 text-xs font-semibold transition-[transform,opacity] duration-150 active:scale-95 studio-focus-ring"
                  >
                    <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Open Tab</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. Clean neutral blank screen state */}
        {!override && !effectiveIframeSrc && (
          <div className="w-full h-full flex flex-col items-center justify-center px-8 text-center">
            {!isCapturing && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectFrame(frameIndex);
                  onOpenAssetTray();
                }}
                className="flex flex-col items-center gap-3 px-6 py-5 rounded-2xl text-neutral-600 hover:text-neutral-900 transition-[transform,opacity] duration-150 active:scale-95 studio-focus-ring"
              >
                <div className="w-12 h-12 rounded-2xl border border-neutral-900/12 bg-white/80 flex items-center justify-center shadow-sm">
                  <ImagePlus className="w-5 h-5 shrink-0" aria-hidden="true" />
                </div>
                <span className="text-xs font-semibold tracking-tight text-neutral-800">
                  Drop screen image
                </span>
                <span className="text-[11px] text-neutral-600 leading-snug">
                  Click to open Assets or paste a live URL
                </span>
              </button>
            )}
          </div>
        )}

        {/* Drag-over highlight */}
        {isDragOver && !isCapturing && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-emerald-500/20 backdrop-blur-[2px]">
            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-neutral-950/90 text-white border border-emerald-400/50 shadow-xl">
              <ImagePlus className="w-4 h-4 text-emerald-300" aria-hidden="true" />
              <span className="text-xs font-semibold font-mono-tabular tabular-nums tracking-tight">
                Drop on Frame {frameIndex}
              </span>
            </div>
          </div>
        )}

        {/* Subtle realistic glass reflection & anti-aliased vector bezel seam */}
        <div
          aria-hidden="true"
          style={{
            background: placement.glassGlareGradient,
            boxShadow: 'inset 0 1px 6px rgba(0, 0, 0, 0.14)',
            borderRadius: `${placement.borderRadiusPx}px`,
          }}
          className="pointer-events-none absolute inset-0 z-10"
        />
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${EMBEDDED_SCREEN_WIDTH} ${EMBEDDED_SCREEN_HEIGHT}`}
          shapeRendering="geometricPrecision"
          className="pointer-events-none absolute inset-0 z-10 w-full h-full"
        >
          <rect
            x="0.5"
            y="0.5"
            width={EMBEDDED_SCREEN_WIDTH - 1}
            height={EMBEDDED_SCREEN_HEIGHT - 1}
            rx={Math.max(0, placement.borderRadiusPx - 0.5)}
            ry={Math.max(0, placement.borderRadiusPx - 0.5)}
            fill="none"
            stroke="rgba(0, 0, 0, 0.24)"
            strokeWidth="1"
          />
        </svg>
      </div>
    );
  }
);

EmbeddedPhotoScreen.displayName = 'EmbeddedPhotoScreen';

interface LiveActionStageProps {
  scene: LiveActionSceneId;
  showBezel: boolean;
  bezelFinish: BezelFinishId;
  backgroundTone: number;
  isTransparentBackdrop: boolean;
  isCapturing: boolean;
  customUrl: string | null;
  reloadNonce: number;
  frameOverrides: Record<number, FrameOverride>;
  selectedFrameIndex: number | null;
  onSelectFrame: (frameIndex: number) => void;
  onAssignAssetId: (frameIndex: number, assetId: string) => void;
  onDropFilesOnFrame: (frameIndex: number, files: File[], rejectedCount: number) => void;
  onToggleOverrideFit: (frameIndex: number) => void;
  onClearOverride: (frameIndex: number) => void;
  onOpenAssetTray: () => void;
}

const LIVE_ACTION_ORDER: readonly LiveActionSceneId[] = LIVE_ACTION_SCENES;

const prefetchedPlateUrls = new Set<string>();

export const LiveActionStage: React.FC<LiveActionStageProps> = React.memo(
  ({
    scene,
    showBezel,
    bezelFinish,
    backgroundTone,
    isTransparentBackdrop,
    isCapturing,
    customUrl,
    reloadNonce,
    frameOverrides,
    selectedFrameIndex,
    onSelectFrame,
    onAssignAssetId,
    onDropFilesOnFrame,
    onToggleOverrideFit,
    onClearOverride,
    onOpenAssetTray,
  }) => {
    const [imageError, setImageError] = useState(false);
    const config = LIVE_ACTION_CONFIGS[scene];

    useEffect(() => {
      setImageError(false);
    }, [scene]);

    useEffect(() => {
      const idx = LIVE_ACTION_ORDER.indexOf(scene);
      if (idx === -1 || typeof window === 'undefined') return;
      const neighbors = [
        LIVE_ACTION_ORDER[(idx + 1) % LIVE_ACTION_ORDER.length],
        LIVE_ACTION_ORDER[(idx - 1 + LIVE_ACTION_ORDER.length) % LIVE_ACTION_ORDER.length],
      ];
      const urlsToPrefetch = neighbors
        .map((id) => LIVE_ACTION_CONFIGS[id].imageUrl)
        .filter((url) => !prefetchedPlateUrls.has(url));
      if (urlsToPrefetch.length === 0) return;

      let cancelled = false;
      const prefetch = () => {
        if (cancelled) return;
        for (const url of urlsToPrefetch) {
          prefetchedPlateUrls.add(url);
          const img = new Image();
          img.decoding = 'async';
          img.src = url;
        }
      };

      const win = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (typeof win.requestIdleCallback === 'function') {
        const idleId = win.requestIdleCallback(prefetch, { timeout: 1200 });
        return () => {
          cancelled = true;
          win.cancelIdleCallback?.(idleId);
        };
      }
      const timerId = window.setTimeout(prefetch, 250);
      return () => {
        cancelled = true;
        window.clearTimeout(timerId);
      };
    }, [scene]);

    return (
      <div
        style={{
          width: `${LIVE_ACTION_CANVAS_WIDTH}px`,
          height: `${LIVE_ACTION_CANVAS_HEIGHT}px`,
          background: config.fallbackGradient,
        }}
        className={`relative shrink-0 overflow-hidden select-none transition-[border-radius,box-shadow] duration-200 ${
          isCapturing
            ? 'rounded-none shadow-none'
            : 'rounded-[28px] shadow-[0_32px_90px_rgba(0,0,0,0.34)] ring-1 ring-black/10'
        }`}
      >
        {/* Photorealistic neutral-toned studio plate */}
        {!imageError && (
          <img
            src={config.imageUrl}
            alt={config.alt}
            width={LIVE_ACTION_CANVAS_WIDTH}
            height={LIVE_ACTION_CANVAS_HEIGHT}
            fetchPriority="high"
            decoding="async"
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setImageError(true)}
            style={config.imageFilter ? { filter: config.imageFilter } : undefined}
            className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
          />
        )}

        {/* Mode A: Perspective-mapped live screens inside photographed hand-held smartphones */}
        {config.embeddedScreens?.map((placement) => (
          <EmbeddedPhotoScreen
            key={`embedded-${placement.frame}`}
            placement={placement}
            isCapturing={isCapturing}
            customUrl={customUrl}
            reloadNonce={reloadNonce}
            override={frameOverrides[placement.frame]}
            isSelected={selectedFrameIndex === placement.frame}
            onSelectFrame={onSelectFrame}
            onAssignAssetId={onAssignAssetId}
            onDropFilesOnFrame={onDropFilesOnFrame}
            onToggleOverrideFit={onToggleOverrideFit}
            onClearOverride={onClearOverride}
            onOpenAssetTray={onOpenAssetTray}
          />
        ))}

        {/* Mode B: Grounded photorealistic smartphone mockups composed onto studio backdrops */}
        {config.composedPhones?.map((placement) => {
          const leftPx = Math.round((placement.leftPct / 100) * LIVE_ACTION_CANVAS_WIDTH);
          const topPx = Math.round((placement.topPct / 100) * LIVE_ACTION_CANVAS_HEIGHT);
          const rotatePart = placement.rotateDeg !== 0 ? ` rotate(${placement.rotateDeg}deg)` : '';
          const shadowCss = buildLocalBoxShadow(placement.shadowLayers, placement.rotateDeg);
          return (
            <div
              key={`composed-${placement.frame}`}
              style={{
                position: 'absolute',
                left: `${leftPx}px`,
                top: `${topPx}px`,
                transform: `translate(-50%, -50%) scale(${placement.scale})${rotatePart}`,
              }}
              className="origin-center"
            >
              {/* Directional studio shadow behind chassis (avoids CSS filter: drop-shadow raster blur on screen & iframe) */}
              <div
                aria-hidden="true"
                style={{
                  borderRadius: `${showBezel ? 47 : 32}px`,
                  boxShadow: shadowCss,
                }}
                className="pointer-events-none absolute inset-0"
              />
              <SmartphoneMockup
                frameIndex={placement.frame}
                showBezel={showBezel}
                bezelFinish={bezelFinish}
                backgroundTone={backgroundTone}
                isTransparentBackdrop={isTransparentBackdrop}
                isCapturing={isCapturing}
                customUrl={customUrl}
                reloadNonce={reloadNonce}
                override={frameOverrides[placement.frame]}
                isSelected={selectedFrameIndex === placement.frame}
                onSelectFrame={onSelectFrame}
                onAssignAssetId={onAssignAssetId}
                onDropFilesOnFrame={onDropFilesOnFrame}
                onToggleOverrideFit={onToggleOverrideFit}
                onClearOverride={onClearOverride}
                onOpenAssetTray={onOpenAssetTray}
                suppressOuterShadow
                isTransformed={placement.rotateDeg !== 0}
              />
            </div>
          );
        })}
      </div>
    );
  }
);

LiveActionStage.displayName = 'LiveActionStage';
