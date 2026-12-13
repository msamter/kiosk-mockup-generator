import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { FrameOverride } from '../types/assets';
import { BezelFinishId, FreefallRotation, FreefallSceneId } from '../types/studio';
import {
  setFreefallInteracting,
  setFreefallRotation,
  useFreefallInteracting,
  useFreefallRotation,
} from '../utils/freefallStore';
import { computeStudioLighting } from '../utils/studioLighting';
import { SmartphoneMockup } from '../mockups/SmartphoneMockup';

interface ChassisFinishPalette {
  readonly chamferBg: string;
  readonly coreSliceBg: string;
  readonly sliceEdge: string;
  readonly chamferEdge: string;
  readonly sideRailHorizontal: string;
  readonly sideRailVertical: string;
  readonly antennaBand: string;
  readonly buttonFace: string;
  readonly buttonRim: string;
  readonly buttonWall: string;
  readonly portRing: string;
  readonly screwColor: string;
  readonly backplateBg: string;
  readonly backplateRim: string;
  readonly cameraIslandBg: string;
  readonly cameraIslandRim: string;
  readonly lensRingBg: string;
  readonly emblemRing: string;
}

const CHASSIS_PALETTES: Record<BezelFinishId, ChassisFinishPalette> = {
  black: {
    chamferBg: 'linear-gradient(145deg, #3c3d45 0%, #1d1d22 42%, #2f3037 100%)',
    coreSliceBg: 'linear-gradient(145deg, #2b2c32 0%, #141418 48%, #24252b 100%)',
    sliceEdge: 'rgba(255, 255, 255, 0.08)',
    chamferEdge: 'rgba(255, 255, 255, 0.24)',
    sideRailHorizontal:
      'linear-gradient(90deg, #4b4c56 0%, #24252b 11%, #1b1c21 26%, #31323a 52%, #18191d 78%, #26272d 89%, #474852 100%)',
    sideRailVertical:
      'linear-gradient(180deg, #4b4c56 0%, #24252b 11%, #1b1c21 26%, #31323a 52%, #18191d 78%, #26272d 89%, #474852 100%)',
    antennaBand: 'rgba(10, 10, 12, 0.82)',
    buttonFace: 'linear-gradient(180deg, #3f4048 0%, #23242a 50%, #34353d 100%)',
    buttonRim: 'rgba(255, 255, 255, 0.2)',
    buttonWall: '#16161a',
    portRing: 'rgba(255, 255, 255, 0.22)',
    screwColor: '#36373f',
    backplateBg: 'linear-gradient(148deg, #25262c 0%, #16161a 46%, #101014 100%)',
    backplateRim: 'rgba(255, 255, 255, 0.16)',
    cameraIslandBg: 'linear-gradient(145deg, #2d2e35 0%, #191a1f 100%)',
    cameraIslandRim: 'rgba(255, 255, 255, 0.18)',
    lensRingBg: 'linear-gradient(145deg, #3d3e47 0%, #1a1b20 55%, #2f3038 100%)',
    emblemRing: 'rgba(255, 255, 255, 0.09)',
  },
  grey: {
    chamferBg: 'linear-gradient(145deg, #9fa2ac 0%, #6b6d76 42%, #878a94 100%)',
    coreSliceBg: 'linear-gradient(145deg, #7d8089 0%, #565860 48%, #70727b 100%)',
    sliceEdge: 'rgba(255, 255, 255, 0.16)',
    chamferEdge: 'rgba(255, 255, 255, 0.44)',
    sideRailHorizontal:
      'linear-gradient(90deg, #b5b8c2 0%, #72757e 11%, #5c5e66 26%, #888b95 52%, #55575f 78%, #6d7079 89%, #aeb1bb 100%)',
    sideRailVertical:
      'linear-gradient(180deg, #b5b8c2 0%, #72757e 11%, #5c5e66 26%, #888b95 52%, #55575f 78%, #6d7079 89%, #aeb1bb 100%)',
    antennaBand: 'rgba(42, 43, 48, 0.56)',
    buttonFace: 'linear-gradient(180deg, #989ba5 0%, #686b74 50%, #838690 100%)',
    buttonRim: 'rgba(255, 255, 255, 0.42)',
    buttonWall: '#4a4c54',
    portRing: 'rgba(255, 255, 255, 0.36)',
    screwColor: '#484a52',
    backplateBg: 'linear-gradient(148deg, #7a7d86 0%, #60626a 46%, #4e5057 100%)',
    backplateRim: 'rgba(255, 255, 255, 0.3)',
    cameraIslandBg: 'linear-gradient(145deg, #72757e 0%, #55575f 100%)',
    cameraIslandRim: 'rgba(255, 255, 255, 0.32)',
    lensRingBg: 'linear-gradient(145deg, #9497a1 0%, #52545c 55%, #7d808a 100%)',
    emblemRing: 'rgba(255, 255, 255, 0.16)',
  },
  silver: {
    chamferBg: 'linear-gradient(145deg, #ffffff 0%, #cfd2dc 42%, #eef0f6 100%)',
    coreSliceBg: 'linear-gradient(145deg, #eceef4 0%, #c1c4ce 48%, #dfe2ea 100%)',
    sliceEdge: 'rgba(255, 255, 255, 0.42)',
    chamferEdge: 'rgba(255, 255, 255, 0.92)',
    sideRailHorizontal:
      'linear-gradient(90deg, #ffffff 0%, #cfd2dc 11%, #b9bcc7 26%, #eceef5 52%, #b2b5c0 78%, #cccfd9 89%, #fafbff 100%)',
    sideRailVertical:
      'linear-gradient(180deg, #ffffff 0%, #cfd2dc 11%, #b9bcc7 26%, #eceef5 52%, #b2b5c0 78%, #cccfd9 89%, #fafbff 100%)',
    antennaBand: 'rgba(130, 134, 144, 0.46)',
    buttonFace: 'linear-gradient(180deg, #f8f9fc 0%, #c8cbd5 50%, #e6e8f0 100%)',
    buttonRim: 'rgba(255, 255, 255, 0.9)',
    buttonWall: '#9ea2ad',
    portRing: 'rgba(0, 0, 0, 0.28)',
    screwColor: '#8d919c',
    backplateBg: 'linear-gradient(148deg, #edf0f5 0%, #d4d7df 46%, #c2c5cf 100%)',
    backplateRim: 'rgba(255, 255, 255, 0.82)',
    cameraIslandBg: 'linear-gradient(145deg, #e5e8ef 0%, #c8cbd4 100%)',
    cameraIslandRim: 'rgba(255, 255, 255, 0.85)',
    lensRingBg: 'linear-gradient(145deg, #ffffff 0%, #aeb1bc 55%, #e3e5ec 100%)',
    emblemRing: 'rgba(255, 255, 255, 0.48)',
  },
};

// Realistic flagship smartphone physical thickness (38px on a 374x794 chassis, centered at Z=0)
const PHONE_OUTER_W = 374;
const PHONE_OUTER_H = 794;
const BEZEL_DEPTH_PX = 38;
const BEZEL_HALF_DEPTH_PX = BEZEL_DEPTH_PX / 2; // 19px
const BEZEL_CORNER_RADIUS_PX = 47;
const BEZEL_SLICE_DEPTHS: readonly number[] = Array.from(
  { length: 17 },
  (_, i) => BEZEL_HALF_DEPTH_PX - 1 - i * 2.25 // +18px down to -18px in 2.25px increments
);
const BEZEL_INTERACTING_SLICE_DEPTHS: readonly number[] = BEZEL_SLICE_DEPTHS.filter(
  (_, i) => i % 2 === 0
);

// Sleek smoked-glass slab thickness when bezel is toggled off
const FRAMELESS_HALF_DEPTH_PX = 6;
const FRAMELESS_SLICE_DEPTHS = [4, 2, 0, -2, -4] as const;

function wrapAngleDeg(deg: number): number {
  let wrapped = Math.round(deg) % 360;
  if (wrapped > 180) wrapped -= 360;
  if (wrapped < -180) wrapped += 360;
  return wrapped === 0 ? 0 : wrapped;
}

interface SideRailButtonProps {
  topPx: number;
  heightPx: number;
  palette: ChassisFinishPalette;
  glintOpacity: number;
}

/**
 * True extruded 3D metallic hardware button mounted directly onto a side titanium rail.
 */
const SideRailButton: React.FC<SideRailButtonProps> = React.memo(
  ({ topPx, heightPx, palette, glintOpacity }) => (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: '50%',
        top: `${topPx}px`,
        width: '12px',
        height: `${heightPx}px`,
        transform: 'translateX(-50%)',
        transformStyle: 'preserve-3d',
        pointerEvents: 'none',
      }}
    >
      {/* Extruded button body depth */}
      {[1, 2, 3].map((z) => (
        <span
          key={z}
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '6px',
            background:
              z === 3
                ? `linear-gradient(180deg, rgba(255,255,255,${(glintOpacity * 0.45).toFixed(3)}) 0%, rgba(255,255,255,0) 42%, rgba(216,231,255,${(glintOpacity * 0.25).toFixed(3)}) 100%), ${palette.buttonFace}`
                : palette.buttonWall,
            boxShadow:
              z === 3
                ? `inset 0 0 0 1px ${palette.buttonRim}, 0 2px 5px rgba(0, 0, 0, 0.45)`
                : '0 0 0 0.5px rgba(0, 0, 0, 0.35)',
            transform: `translateZ(${z}px)`,
          }}
        />
      ))}
    </div>
  )
);

SideRailButton.displayName = 'SideRailButton';

interface FreefallStageProps {
  scene: FreefallSceneId;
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

export const FreefallStage: React.FC<FreefallStageProps> = React.memo(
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
    const rotation = useFreefallRotation();
    const isInteracting = useFreefallInteracting();
    const isPixel11Pro = scene === 'freefall-pixel-11-pro';
    const palette = CHASSIS_PALETTES[bezelFinish];
    const rotationRef = useRef(rotation);
    rotationRef.current = rotation;
    const dragCleanupRef = useRef<(() => void) | null>(null);
    const suppressNextClickRef = useRef(false);
    const suppressClickTimerRef = useRef<number | null>(null);

    useEffect(() => {
      return () => {
        dragCleanupRef.current?.();
        dragCleanupRef.current = null;
        if (suppressClickTimerRef.current !== null) {
          window.clearTimeout(suppressClickTimerRef.current);
          suppressClickTimerRef.current = null;
        }
      };
    }, []);

    useEffect(() => {
      if (!isCapturing) return;
      dragCleanupRef.current?.();
      dragCleanupRef.current = null;
    }, [isCapturing]);

    const handleStageClickCapture = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
      if (suppressNextClickRef.current) {
        suppressNextClickRef.current = false;
        if (suppressClickTimerRef.current !== null) {
          window.clearTimeout(suppressClickTimerRef.current);
          suppressClickTimerRef.current = null;
        }
        event.preventDefault();
        event.stopPropagation();
      }
    }, []);

    const handleStagePointerDown = useCallback(
      (event: React.PointerEvent<HTMLDivElement>) => {
        if (isCapturing) return;
        if (event.button !== 0 && event.pointerType === 'mouse') return;

        const target = event.target as HTMLElement | null;
        if (target?.closest('a, input, textarea, select, iframe')) {
          return;
        }

        const startX = event.clientX;
        const startY = event.clientY;
        const startRot = rotationRef.current;
        let hasMoved = false;
        let pendingRafId: number | null = null;
        let pendingRotation: FreefallRotation | null = null;

        dragCleanupRef.current?.();

        const flushRotation = () => {
          pendingRafId = null;
          if (pendingRotation) {
            setFreefallRotation(pendingRotation);
            pendingRotation = null;
          }
        };

        const handlePointerMove = (moveEvent: PointerEvent) => {
          const dx = moveEvent.clientX - startX;
          const dy = moveEvent.clientY - startY;

          if (!hasMoved) {
            if (Math.hypot(dx, dy) < 6) return;
            hasMoved = true;
            setFreefallInteracting(true);
          }

          pendingRotation = moveEvent.shiftKey
            ? {
                x: startRot.x,
                y: startRot.y,
                z: wrapAngleDeg(startRot.z + dx * 0.45),
              }
            : {
                x: wrapAngleDeg(startRot.x - dy * 0.45),
                y: wrapAngleDeg(startRot.y + dx * 0.45),
                z: startRot.z,
              };

          if (pendingRafId === null) {
            pendingRafId = requestAnimationFrame(flushRotation);
          }
        };

        const finishDrag = () => {
          if (pendingRafId !== null) {
            cancelAnimationFrame(pendingRafId);
            pendingRafId = null;
          }
          if (pendingRotation) {
            setFreefallRotation(pendingRotation);
            pendingRotation = null;
          }
          if (hasMoved) {
            hasMoved = false;
            suppressNextClickRef.current = true;
            if (suppressClickTimerRef.current !== null) {
              window.clearTimeout(suppressClickTimerRef.current);
            }
            suppressClickTimerRef.current = window.setTimeout(() => {
              suppressNextClickRef.current = false;
              suppressClickTimerRef.current = null;
            }, 300);
            setFreefallInteracting(false);
          }
          window.removeEventListener('pointermove', handlePointerMove);
          window.removeEventListener('pointerup', finishDrag);
          window.removeEventListener('pointercancel', finishDrag);
          window.removeEventListener('blur', finishDrag);
          dragCleanupRef.current = null;
        };

        window.addEventListener('pointermove', handlePointerMove, { passive: true });
        window.addEventListener('pointerup', finishDrag, { once: true });
        window.addEventListener('pointercancel', finishDrag, { once: true });
        window.addEventListener('blur', finishDrag, { once: true });
        dragCleanupRef.current = () => {
          if (pendingRafId !== null) {
            cancelAnimationFrame(pendingRafId);
            pendingRafId = null;
          }
          pendingRotation = null;
          if (hasMoved) {
            hasMoved = false;
            setFreefallInteracting(false);
          }
          window.removeEventListener('pointermove', handlePointerMove);
          window.removeEventListener('pointerup', finishDrag);
          window.removeEventListener('pointercancel', finishDrag);
          window.removeEventListener('blur', finishDrag);
        };
      },
      [isCapturing]
    );

    const frontDepth = showBezel ? BEZEL_HALF_DEPTH_PX : FRAMELESS_HALF_DEPTH_PX;
    const backDepth = -frontDepth;
    const sliceDepths = showBezel
      ? isInteracting
        ? BEZEL_INTERACTING_SLICE_DEPTHS
        : BEZEL_SLICE_DEPTHS
      : FRAMELESS_SLICE_DEPTHS;
    const sliceRadius = showBezel ? `${BEZEL_CORNER_RADIUS_PX}px` : '32px';

    // Procedural HDRI studio light rig evaluated against live 3D face normals (zero texture allocations)
    const lighting = useMemo(
      () =>
        computeStudioLighting(
          rotation,
          bezelFinish,
          backgroundTone,
          isTransparentBackdrop
        ),
      [rotation.x, rotation.y, rotation.z, bezelFinish, backgroundTone, isTransparentBackdrop]
    );
    const quantizedButtonGlint = Math.round(lighting.buttonGlintOpacity * 50) / 50;
    const isRearVisible = lighting.frontFacingZ <= 0.12;
    const isFrontGlassVisible = lighting.frontFacingZ >= -0.12;
    const transformStr = `rotateZ(${rotation.z}deg) rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`;

    return (
      <div
        onPointerDown={handleStagePointerDown}
        onClickCapture={handleStageClickCapture}
        style={{
          perspective: '1500px',
          perspectiveOrigin: '50% 50%',
        }}
        className={`relative flex items-center justify-center w-[920px] h-[960px] select-none touch-none ${
          isCapturing ? '' : isInteracting ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* Calibrated studio cyclorama overhead/rim softbox dome glow (omitted on transparent backdrop) */}
        {!isTransparentBackdrop && (
          <div
            aria-hidden="true"
            style={{ background: lighting.ambientStageGlow }}
            className="pointer-events-none absolute inset-0"
          />
        )}

        <div
          style={{
            transform: transformStr,
            transformStyle: 'preserve-3d',
            willChange: isInteracting ? 'transform' : 'auto',
          }}
          className={
            isInteracting ? 'relative' : 'relative transition-transform duration-300 ease-out'
          }
        >
          {/* GPU-composited directional radial-gradient shadow plane (zero filter:blur shader passes & WebKit preserve-3d safe) */}
          {!(isTransparentBackdrop && isCapturing) && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: '-56px',
                borderRadius: '96px',
                background:
                  'radial-gradient(ellipse 68% 72% at 50% 50%, rgba(0, 0, 0, 0.92) 0%, rgba(0, 0, 0, 0.62) 48%, rgba(0, 0, 0, 0.22) 72%, rgba(0, 0, 0, 0) 100%)',
                opacity: lighting.castShadowOffset.alpha,
                transform: `translate3d(${lighting.castShadowOffset.x}px, ${lighting.castShadowOffset.y}px, ${backDepth - 4}px)`,
                pointerEvents: 'none',
              }}
            />
          )}

          {/* Seamless CNC-chamfered chassis core slices (fills all 4 rounded corners solidly at every viewing angle) */}
          {sliceDepths.map((depth, sliceIdx) => {
            const isOuterChamfer = sliceIdx === 0 || sliceIdx === sliceDepths.length - 1;
            const sliceBg = showBezel
              ? isOuterChamfer
                ? `${lighting.chamferReflectionBackground}, ${palette.chamferBg}`
                : palette.coreSliceBg
              : isOuterChamfer
                ? `${lighting.chamferReflectionBackground}, linear-gradient(145deg, #27272c 0%, #121216 50%, #1f1f24 100%)`
                : 'linear-gradient(145deg, #27272c 0%, #121216 50%, #1f1f24 100%)';
            const edgeColor = isOuterChamfer ? lighting.extrusionEdgeHighlight : palette.sliceEdge;

            return (
              <div
                key={`slice-${depth}`}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: sliceRadius,
                  background: sliceBg,
                  boxShadow: `inset 0 0 0 1px ${edgeColor}`,
                  transform: `translateZ(${depth}px)`,
                  pointerEvents: 'none',
                }}
              />
            );
          })}

          {/* True perpendicular 38px brushed-titanium perimeter side rails with model-authentic hardware details */}
          {showBezel && (
            <>
              {/* LEFT TITANIUM RAIL */}
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: 0,
                  top: `${BEZEL_CORNER_RADIUS_PX}px`,
                  width: `${BEZEL_DEPTH_PX}px`,
                  height: `${PHONE_OUTER_H - BEZEL_CORNER_RADIUS_PX * 2}px`,
                  background: palette.sideRailHorizontal,
                  transform: `translateX(${-(BEZEL_HALF_DEPTH_PX + 0.4)}px) rotateY(-90deg)`,
                  transformStyle: 'preserve-3d',
                  pointerEvents: 'none',
                }}
              >
                {/* HDRI studio environment reflection sweep along brushed titanium rail */}
                <span
                  style={{ background: lighting.railOverlays.left }}
                  className="absolute inset-0"
                />
                {/* Top & bottom PVD antenna break inlays */}
                <span
                  style={{ backgroundColor: palette.antennaBand }}
                  className="absolute inset-x-0 top-[26px] h-[3.5px]"
                />
                <span
                  style={{ backgroundColor: palette.antennaBand }}
                  className="absolute inset-x-0 bottom-[26px] h-[3.5px]"
                />
                {isPixel11Pro ? (
                  /* Google Pixel 11 Pro: clean left rail with flush precision SIM tray outline */
                  <span
                    style={{
                      boxShadow: `inset 0 0 0 1px ${palette.antennaBand}`,
                    }}
                    className="absolute left-1/2 -translate-x-1/2 bottom-[148px] w-[14px] h-[44px] rounded-full opacity-65"
                  />
                ) : (
                  /* Apple iPhone 18 Pro: Action button + split Volume Up & Volume Down */
                  <>
                    <SideRailButton
                      topPx={74}
                      heightPx={32}
                      palette={palette}
                      glintOpacity={quantizedButtonGlint}
                    />
                    <SideRailButton
                      topPx={126}
                      heightPx={62}
                      palette={palette}
                      glintOpacity={quantizedButtonGlint}
                    />
                    <SideRailButton
                      topPx={204}
                      heightPx={62}
                      palette={palette}
                      glintOpacity={quantizedButtonGlint}
                    />
                  </>
                )}
              </div>

              {/* RIGHT TITANIUM RAIL */}
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  right: 0,
                  top: `${BEZEL_CORNER_RADIUS_PX}px`,
                  width: `${BEZEL_DEPTH_PX}px`,
                  height: `${PHONE_OUTER_H - BEZEL_CORNER_RADIUS_PX * 2}px`,
                  background: palette.sideRailHorizontal,
                  transform: `translateX(${BEZEL_HALF_DEPTH_PX + 0.4}px) rotateY(90deg)`,
                  transformStyle: 'preserve-3d',
                  pointerEvents: 'none',
                }}
              >
                <span
                  style={{ background: lighting.railOverlays.right }}
                  className="absolute inset-0"
                />
                {/* Top & bottom antenna inlays */}
                <span
                  style={{ backgroundColor: palette.antennaBand }}
                  className="absolute inset-x-0 top-[26px] h-[3.5px]"
                />
                <span
                  style={{ backgroundColor: palette.antennaBand }}
                  className="absolute inset-x-0 bottom-[26px] h-[3.5px]"
                />
                {isPixel11Pro ? (
                  /* Google Pixel 11 Pro signature layout: Power button ABOVE unified Volume rocker */
                  <>
                    <SideRailButton
                      topPx={148}
                      heightPx={54}
                      palette={palette}
                      glintOpacity={quantizedButtonGlint}
                    />
                    <SideRailButton
                      topPx={224}
                      heightPx={114}
                      palette={palette}
                      glintOpacity={quantizedButtonGlint}
                    />
                  </>
                ) : (
                  /* Apple iPhone 18 Pro: Side/Power button + flush sapphire Camera Control pill */
                  <>
                    <SideRailButton
                      topPx={152}
                      heightPx={86}
                      palette={palette}
                      glintOpacity={quantizedButtonGlint}
                    />
                    <span
                      style={{
                        boxShadow: `inset 0 1px 3px rgba(0,0,0,0.55), 0 0 0 1px ${palette.buttonRim}`,
                      }}
                      className="absolute left-1/2 -translate-x-1/2 bottom-[132px] w-[11px] h-[54px] rounded-full bg-black/55"
                    />
                  </>
                )}
              </div>

              {/* TOP TITANIUM RAIL */}
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: `${BEZEL_CORNER_RADIUS_PX}px`,
                  width: `${PHONE_OUTER_W - BEZEL_CORNER_RADIUS_PX * 2}px`,
                  height: `${BEZEL_DEPTH_PX}px`,
                  background: palette.sideRailVertical,
                  transform: `translateY(${-(BEZEL_HALF_DEPTH_PX + 0.4)}px) rotateX(90deg)`,
                  pointerEvents: 'none',
                }}
              >
                <span
                  style={{ background: lighting.railOverlays.top }}
                  className="absolute inset-0"
                />
                <span
                  style={{ backgroundColor: palette.antennaBand }}
                  className="absolute inset-y-0 right-[34px] w-[3.5px]"
                />
                {isPixel11Pro && (
                  <>
                    {/* Pixel 11 Pro flush mmWave 5G glass antenna pill + top mic pinhole */}
                    <span
                      style={{
                        boxShadow: `inset 0 1px 2px rgba(0,0,0,0.6), 0 0 0 1px ${palette.buttonRim}`,
                      }}
                      className="absolute top-1/2 -translate-y-1/2 left-[30px] w-[46px] h-[11px] rounded-full bg-[#111216]/75"
                    />
                    <span className="absolute top-1/2 -translate-y-1/2 right-[80px] w-[5px] h-[5px] rounded-full bg-[#060608] shadow-[inset_0_1px_1px_rgba(0,0,0,0.9),0_0.5px_0_rgba(255,255,255,0.2)]" />
                  </>
                )}
              </div>

              {/* BOTTOM TITANIUM RAIL */}
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: `${BEZEL_CORNER_RADIUS_PX}px`,
                  width: `${PHONE_OUTER_W - BEZEL_CORNER_RADIUS_PX * 2}px`,
                  height: `${BEZEL_DEPTH_PX}px`,
                  background: palette.sideRailVertical,
                  transform: `translateY(${BEZEL_HALF_DEPTH_PX + 0.4}px) rotateX(-90deg)`,
                  pointerEvents: 'none',
                }}
                className="flex items-center justify-center"
              >
                <span
                  style={{ background: lighting.railOverlays.bottom }}
                  className="absolute inset-0"
                />
                <span
                  style={{ backgroundColor: palette.antennaBand }}
                  className="absolute inset-y-0 left-[22px] w-[3.5px]"
                />

                {isPixel11Pro ? (
                  /* Google Pixel 11 Pro: symmetric acoustic speaker slots flanking centered USB-C port */
                  <>
                    <span className="absolute left-[38px] w-[38px] h-[7px] rounded-full bg-[#070709] shadow-[inset_0_1px_2px_rgba(0,0,0,0.95),0_0.5px_0_rgba(255,255,255,0.18)]" />
                    <div
                      style={{
                        boxShadow: `0 0 0 1.25px ${palette.portRing}, inset 0 2px 5px rgba(0,0,0,0.95)`,
                      }}
                      className="relative flex items-center justify-center w-[46px] h-[15px] rounded-full bg-[#050507]"
                    >
                      <span className="w-[30px] h-[3.5px] rounded-full bg-neutral-700/85 shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
                    </div>
                    <span className="absolute right-[38px] w-[38px] h-[7px] rounded-full bg-[#070709] shadow-[inset_0_1px_2px_rgba(0,0,0,0.95),0_0.5px_0_rgba(255,255,255,0.18)]" />
                  </>
                ) : (
                  /* Apple iPhone 18 Pro: 3-left / 5-right CNC speaker perforations + pentalobe screws + USB-C */
                  <>
                    <div className="absolute left-[34px] flex items-center gap-[5.5px]">
                      {[0, 1, 2].map((hole) => (
                        <span
                          key={hole}
                          className="w-[5.5px] h-[5.5px] rounded-full bg-[#070709] shadow-[inset_0_1px_1.5px_rgba(0,0,0,0.9),0_0.5px_0_rgba(255,255,255,0.18)]"
                        />
                      ))}
                    </div>

                    <span
                      style={{ backgroundColor: palette.screwColor }}
                      className="absolute left-[84px] w-[6px] h-[6px] rounded-full shadow-[inset_0_0_2px_rgba(0,0,0,0.85)]"
                    />

                    <div
                      style={{
                        boxShadow: `0 0 0 1.25px ${palette.portRing}, inset 0 2px 5px rgba(0,0,0,0.95)`,
                      }}
                      className="relative flex items-center justify-center w-[46px] h-[15px] rounded-full bg-[#050507]"
                    >
                      <span className="w-[30px] h-[3.5px] rounded-full bg-neutral-700/85 shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
                    </div>

                    <span
                      style={{ backgroundColor: palette.screwColor }}
                      className="absolute right-[84px] w-[6px] h-[6px] rounded-full shadow-[inset_0_0_2px_rgba(0,0,0,0.85)]"
                    />

                    <div className="absolute right-[24px] flex items-center gap-[5.5px]">
                      {[0, 1, 2, 3, 4].map((hole) => (
                        <span
                          key={hole}
                          className="w-[5.5px] h-[5.5px] rounded-full bg-[#070709] shadow-[inset_0_1px_1.5px_rgba(0,0,0,0.9),0_0.5px_0_rgba(255,255,255,0.18)]"
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          {/* Sculpted rear frosted-glass backplate with model-authentic 3D camera array (culled when front-facing) */}
          {isRearVisible && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: sliceRadius,
              background: showBezel
                ? palette.backplateBg
                : 'linear-gradient(145deg, #1b1b20 0%, #0e0e11 100%)',
              boxShadow: `inset 0 0 0 1.5px ${palette.backplateRim}`,
              transform: `translateZ(${backDepth}px) rotateY(180deg)`,
              transformStyle: 'preserve-3d',
              backfaceVisibility: 'hidden',
              pointerEvents: 'none',
            }}
          >
            {/* HDRI studio softbox + rim reflection across matte frosted glass */}
            <div
              style={{
                borderRadius: sliceRadius,
                background: lighting.backplateReflectionBackground,
              }}
              className="absolute inset-0 overflow-hidden"
            />

            {showBezel &&
              (isPixel11Pro ? (
                /* GOOGLE PIXEL 11 PRO REAR: Iconic floating metallic pill camera visor + triple Pro optics (with periscope prism) + G emblem */
                <>
                  <div
                    style={{
                      background: `${lighting.cameraPlateauHighlight}, ${palette.cameraIslandBg}`,
                      boxShadow: `inset 0 0 0 1.5px ${palette.cameraIslandRim}, 0 16px 32px rgba(0, 0, 0, 0.42)`,
                      transform: 'translateZ(6px)',
                      transformStyle: 'preserve-3d',
                    }}
                    className="absolute top-[46px] left-1/2 -translate-x-1/2 w-[316px] h-[94px] rounded-full px-[12px] flex items-center justify-between"
                  >
                    {/* Recessed glossy obsidian optical glass visor pill housing 3 horizontal Pro lenses */}
                    <div
                      style={{
                        transform: 'translateZ(2px)',
                        boxShadow:
                          'inset 0 2px 8px rgba(0, 0, 0, 0.95), 0 0 0 1px rgba(255, 255, 255, 0.14)',
                      }}
                      className="relative flex items-center justify-between w-[238px] h-[70px] rounded-full bg-[#060609] px-[14px]"
                    >
                      {/* Wide 50MP main lens */}
                      <div
                        style={{
                          background: `${lighting.chamferReflectionBackground}, ${palette.lensRingBg}`,
                        }}
                        className="w-[46px] h-[46px] rounded-full p-[3.5px] shadow-[inset_0_1px_2px_rgba(255,255,255,0.28),0_4px_10px_rgba(0,0,0,0.65)]"
                      >
                        <div
                          style={{
                            background: `radial-gradient(circle at ${lighting.lensGlintPosition.xPct}% ${lighting.lensGlintPosition.yPct}%, #36456b 0%, #101524 54%, #030406 100%)`,
                          }}
                          className="relative w-full h-full rounded-full flex items-center justify-center"
                        >
                          <span className="w-[11px] h-[11px] rounded-full bg-[#020305] ring-1 ring-indigo-300/20" />
                          <span
                            style={{
                              left: `${Math.max(12, Math.min(72, lighting.lensGlintPosition.xPct - 10))}%`,
                              top: `${Math.max(12, Math.min(72, lighting.lensGlintPosition.yPct - 10))}%`,
                            }}
                            className="absolute w-[4.5px] h-[4.5px] rounded-full bg-white/55 blur-[0.5px]"
                          />
                        </div>
                      </div>

                      {/* Ultrawide 48MP lens */}
                      <div
                        style={{
                          background: `${lighting.chamferReflectionBackground}, ${palette.lensRingBg}`,
                        }}
                        className="w-[40px] h-[40px] rounded-full p-[3px] shadow-[inset_0_1px_2px_rgba(255,255,255,0.24),0_4px_10px_rgba(0,0,0,0.65)]"
                      >
                        <div
                          style={{
                            background: `radial-gradient(circle at ${lighting.lensGlintPosition.xPct}% ${lighting.lensGlintPosition.yPct}%, #304163 0%, #0d1220 56%, #030406 100%)`,
                          }}
                          className="relative w-full h-full rounded-full flex items-center justify-center"
                        >
                          <span className="w-[9px] h-[9px] rounded-full bg-[#020305] ring-1 ring-indigo-300/20" />
                          <span
                            style={{
                              left: `${Math.max(12, Math.min(72, lighting.lensGlintPosition.xPct - 10))}%`,
                              top: `${Math.max(12, Math.min(72, lighting.lensGlintPosition.yPct - 10))}%`,
                            }}
                            className="absolute w-[4px] h-[4px] rounded-full bg-white/50 blur-[0.5px]"
                          />
                        </div>
                      </div>

                      {/* Signature Pixel Pro Periscope 5x Telephoto rounded-square prism aperture */}
                      <div
                        style={{
                          background: `${lighting.chamferReflectionBackground}, ${palette.lensRingBg}`,
                        }}
                        className="w-[44px] h-[44px] rounded-[13px] p-[3.5px] shadow-[inset_0_1px_2px_rgba(255,255,255,0.28),0_4px_10px_rgba(0,0,0,0.65)]"
                      >
                        <div
                          style={{
                            background: `radial-gradient(circle at ${lighting.lensGlintPosition.xPct}% ${lighting.lensGlintPosition.yPct}%, #39486d 0%, #101524 58%, #030406 100%)`,
                          }}
                          className="relative w-full h-full rounded-[10px] flex items-center justify-center"
                        >
                          <span className="w-[15px] h-[13px] rounded-[4px] bg-[#020305] ring-1 ring-indigo-300/22" />
                          <span
                            style={{
                              left: `${Math.max(12, Math.min(72, lighting.lensGlintPosition.xPct - 10))}%`,
                              top: `${Math.max(12, Math.min(72, lighting.lensGlintPosition.yPct - 10))}%`,
                            }}
                            className="absolute w-[4px] h-[4px] rounded-full bg-white/55 blur-[0.5px]"
                          />
                        </div>
                      </div>

                      {/* Subtle sapphire glass highlight across the entire optical visor */}
                      <span
                        aria-hidden="true"
                        style={{ background: lighting.backplateReflectionBackground }}
                        className="pointer-events-none absolute inset-0 rounded-full opacity-55"
                      />
                    </div>

                    {/* Right end of metallic bar: Dual-tone LED Flash + Temperature / Spectral sensor */}
                    <div
                      style={{ transform: 'translateZ(2px)' }}
                      className="flex flex-col items-center justify-center gap-[12px] pr-[12px]"
                    >
                      <span className="w-[16px] h-[16px] rounded-full bg-[radial-gradient(circle,#fffbeb_0%,#e7dcc2_58%,#a89b82_100%)] shadow-[inset_0_0_3px_rgba(0,0,0,0.38)]" />
                      <span className="w-[13px] h-[13px] rounded-full bg-[#09090d] ring-1 ring-white/15 shadow-[inset_0_1px_3px_rgba(0,0,0,0.95)]" />
                    </div>
                  </div>

                  {/* Minimalist etched Google Pixel "G" center monogram */}
                  <div className="absolute left-1/2 top-[52%] -translate-x-1/2 -translate-y-1/2 flex items-center justify-center opacity-50">
                    <svg
                      width="48"
                      height="48"
                      viewBox="0 0 48 48"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M41.5 24.4c0-1.35-.12-2.66-.35-3.9H24v7.4h9.84c-.43 2.3-1.72 4.24-3.66 5.54v4.6h5.92c3.47-3.2 5.4-7.9 5.4-13.64Z"
                        fill={palette.backplateRim}
                      />
                      <path
                        d="M24 42.2c4.92 0 9.05-1.63 12.06-4.42l-5.92-4.6c-1.63 1.1-3.72 1.75-6.14 1.75-4.73 0-8.74-3.2-10.17-7.5H7.72v4.74C10.72 38.12 16.88 42.2 24 42.2Z"
                        fill={palette.backplateRim}
                      />
                      <path
                        d="M13.83 27.43a10.95 10.95 0 0 1 0-6.86v-4.74H7.72a18.23 18.23 0 0 0 0 16.34l6.11-4.74Z"
                        fill={palette.backplateRim}
                      />
                      <path
                        d="M24 13.07c2.68 0 5.08.92 6.97 2.72l5.22-5.22C33.03 7.62 28.9 5.8 24 5.8c-7.12 0-13.28 4.08-16.28 10.03l6.11 4.74c1.43-4.3 5.44-7.5 10.17-7.5Z"
                        fill={palette.backplateRim}
                      />
                    </svg>
                  </div>
                </>
              ) : (
                /* APPLE IPHONE 18 PRO REAR: Full-width sculpted Pro camera plateau with triangular triple optics + Flash/Mic/LiDAR + MagSafe ring */
                <>
                  <div
                    style={{
                      background: `${lighting.cameraPlateauHighlight}, ${palette.cameraIslandBg}`,
                      boxShadow: `inset 0 0 0 1.35px ${palette.cameraIslandRim}, 0 14px 28px rgba(0, 0, 0, 0.38)`,
                      transform: 'translateZ(5px)',
                      transformStyle: 'preserve-3d',
                    }}
                    className="absolute top-[28px] left-[24px] right-[24px] h-[148px] rounded-[36px] p-[14px]"
                  >
                    {/* Iconic triangular Apple Pro triple-camera array on left side of plateau */}
                    {[
                      { pos: 'top-[14px] left-[16px]', id: 'wide' },
                      { pos: 'bottom-[14px] left-[16px]', id: 'ultra' },
                      { pos: 'top-1/2 -translate-y-1/2 left-[88px]', id: 'tele' },
                    ].map((lens) => (
                      <div
                        key={lens.id}
                        style={{
                          background: `${lighting.chamferReflectionBackground}, ${palette.lensRingBg}`,
                          transform: 'translateZ(3px)',
                        }}
                        className={`absolute ${lens.pos} w-[52px] h-[52px] rounded-full p-[5px] shadow-[inset_0_1px_2px_rgba(255,255,255,0.28),0_5px_12px_rgba(0,0,0,0.52)]`}
                      >
                        <div className="w-full h-full rounded-full bg-[#060609] p-[5px] shadow-[inset_0_2px_6px_rgba(0,0,0,0.95)] flex items-center justify-center">
                          <div
                            style={{
                              background: `radial-gradient(circle at ${lighting.lensGlintPosition.xPct}% ${lighting.lensGlintPosition.yPct}%, #36456b 0%, #101524 54%, #030406 100%)`,
                            }}
                            className="relative w-full h-full rounded-full flex items-center justify-center"
                          >
                            <span className="w-[10px] h-[10px] rounded-full bg-[#020305] ring-1 ring-indigo-300/20" />
                            <span
                              style={{
                                left: `${Math.max(12, Math.min(72, lighting.lensGlintPosition.xPct - 10))}%`,
                                top: `${Math.max(12, Math.min(72, lighting.lensGlintPosition.yPct - 10))}%`,
                              }}
                              className="absolute w-[4.5px] h-[4.5px] rounded-full bg-white/55 blur-[0.5px]"
                            />
                          </div>
                        </div>
                      </div>
                    ))}

                    {/* Right side of full-width iPhone 18 Pro plateau: Adaptive True Tone Flash, Studio Mic, LiDAR */}
                    <div
                      style={{ transform: 'translateZ(2px)' }}
                      className="absolute right-[24px] inset-y-[18px] flex flex-col items-center justify-between"
                    >
                      <span className="w-[17px] h-[17px] rounded-full bg-[radial-gradient(circle,#fffbeb_0%,#e7dcc2_58%,#a89b82_100%)] shadow-[inset_0_0_3px_rgba(0,0,0,0.35)]" />
                      <span className="w-[6px] h-[6px] rounded-full bg-[#050507] ring-1 ring-white/15" />
                      <span className="w-[17px] h-[17px] rounded-full bg-[#09090d] ring-1 ring-white/14 shadow-[inset_0_1px_3px_rgba(0,0,0,0.92)]" />
                    </div>
                  </div>

                  {/* Subtle frosted MagSafe alignment coil & studio ring centered on rear matte glass */}
                  <div className="absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-[14px]">
                    <div
                      style={{ borderColor: palette.emblemRing }}
                      className="w-[116px] h-[116px] rounded-full border-[5px] flex items-center justify-center bg-black/[0.03]"
                    >
                      <div
                        style={{ borderColor: palette.emblemRing }}
                        className="w-[40px] h-[40px] rounded-full border bg-black/[0.05]"
                      />
                    </div>
                    <span
                      style={{ backgroundColor: palette.emblemRing }}
                      className="w-[5px] h-[22px] rounded-full"
                    />
                  </div>
                </>
              ))}
          </div>
          )}

          {/* Front interactive smartphone face with calibrated HDRI sapphire clearcoat & bezel rim reflection */}
          <div
            style={{
              transform: `translateZ(${frontDepth}px)`,
              backfaceVisibility: 'hidden',
            }}
            className="relative"
          >
            <SmartphoneMockup
              frameIndex={1}
              showBezel={showBezel}
              bezelFinish={bezelFinish}
              backgroundTone={backgroundTone}
              isTransparentBackdrop={isTransparentBackdrop}
              isCapturing={isCapturing}
              customUrl={customUrl}
              reloadNonce={reloadNonce}
              override={frameOverrides[1]}
              isSelected={selectedFrameIndex === 1}
              onSelectFrame={onSelectFrame}
              onAssignAssetId={onAssignAssetId}
              onDropFilesOnFrame={onDropFilesOnFrame}
              onToggleOverrideFit={onToggleOverrideFit}
              onClearOverride={onClearOverride}
              onOpenAssetTray={onOpenAssetTray}
              hideSideButtons
              suppressOuterShadow
              frontCutout={isPixel11Pro ? 'punch-hole' : 'compact-island'}
            />

            {/* HDRI studio clearcoat softbox reflection + directional metallic bezel rim highlight */}
            {isFrontGlassVisible && (
              <div
                aria-hidden="true"
                style={{
                  borderRadius: sliceRadius,
                  background: lighting.frontGlassBackground,
                  boxShadow: showBezel ? lighting.frontBezelRimShadow : undefined,
                }}
                className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
              />
            )}
          </div>
        </div>
      </div>
    );
  }
);

FreefallStage.displayName = 'FreefallStage';
