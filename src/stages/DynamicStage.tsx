import React, { useMemo } from 'react';
import { FrameOverride } from '../types/assets';
import { BEZEL_FINISHES, BezelFinishId, DynamicSceneId } from '../types/studio';
import { computeStudioLighting } from '../utils/studioLighting';
import { SmartphoneMockup } from '../mockups/SmartphoneMockup';

interface DynamicPhoneItem {
  readonly frame: number;
  readonly x: number;
  readonly y: number;
  readonly zIndex: number;
  readonly scale?: number;
  readonly rotateX: number;
  readonly rotateY: number;
  readonly rotateZ: number;
}

interface DynamicSceneConfig {
  readonly widthPx: number;
  readonly heightPx: number;
  readonly perspectivePx: number;
  readonly items: readonly DynamicPhoneItem[];
}

const DYNAMIC_SCENE_CONFIGS: Record<DynamicSceneId, DynamicSceneConfig> = {
  // 1: Single front hero angled left showing sculpted right titanium edge
  'dynamic-1': {
    widthPx: 640,
    heightPx: 960,
    perspectivePx: 1500,
    items: [
      { frame: 1, x: 0, y: 0, zIndex: 20, scale: 1.0, rotateX: 5, rotateY: -30, rotateZ: -3 },
    ],
  },
  // 2: Two overlapping front phones in counter-tilted stacked hover
  'dynamic-3': {
    widthPx: 920,
    heightPx: 1140,
    perspectivePx: 1650,
    items: [
      { frame: 2, x: -64, y: 156, zIndex: 10, scale: 0.86, rotateX: 16, rotateY: 24, rotateZ: -16 },
      { frame: 1, x: 82, y: -124, zIndex: 25, scale: 0.88, rotateX: 10, rotateY: -32, rotateZ: -15 },
    ],
  },
  // 3: Two parallel diagonal front phones stepped down-right
  'dynamic-4': {
    widthPx: 1000,
    heightPx: 1080,
    perspectivePx: 1700,
    items: [
      { frame: 1, x: -176, y: -74, zIndex: 10, scale: 0.92, rotateX: 15, rotateY: 22, rotateZ: -15 },
      { frame: 2, x: 172, y: 80, zIndex: 20, scale: 0.92, rotateX: 15, rotateY: 22, rotateZ: -15 },
    ],
  },
  // 4: Two opposing 3D V-turn front phones (left faces right, right faces left)
  'dynamic-5': {
    widthPx: 1020,
    heightPx: 980,
    perspectivePx: 1600,
    items: [
      { frame: 1, x: -206, y: 66, zIndex: 15, scale: 0.94, rotateX: 10, rotateY: 34, rotateZ: 3 },
      { frame: 2, x: 204, y: -62, zIndex: 20, scale: 0.96, rotateX: 10, rotateY: -34, rotateZ: -3 },
    ],
  },
  // 5: Single floating hero leaning right with dramatic 3D bottom & right-rail reveal
  'dynamic-8': {
    widthPx: 780,
    heightPx: 980,
    perspectivePx: 1450,
    items: [
      { frame: 1, x: 0, y: 0, zIndex: 20, scale: 0.96, rotateX: 22, rotateY: -28, rotateZ: 22 },
    ],
  },
  // 6: Two upright parallel 3/4 front phones overlapping forward step
  'dynamic-9': {
    widthPx: 1040,
    heightPx: 1060,
    perspectivePx: 1650,
    items: [
      { frame: 1, x: -132, y: -96, zIndex: 10, scale: 0.92, rotateX: 8, rotateY: 28, rotateZ: 0 },
      { frame: 2, x: 132, y: 96, zIndex: 20, scale: 0.92, rotateX: 8, rotateY: 28, rotateZ: 0 },
    ],
  },
  // 7: Single low-angle 3/4 hero tilted subtly back showing right rail and bottom ports
  'dynamic-12': {
    widthPx: 640,
    heightPx: 960,
    perspectivePx: 1450,
    items: [
      { frame: 1, x: 0, y: 0, zIndex: 20, scale: 1.0, rotateX: -8, rotateY: -36, rotateZ: -4 },
    ],
  },
  // 8: Single hero tilted counter-clockwise showing left metallic rail and bottom ports
  'dynamic-14': {
    widthPx: 780,
    heightPx: 980,
    perspectivePx: 1450,
    items: [
      { frame: 1, x: 0, y: 0, zIndex: 20, scale: 0.98, rotateX: 16, rotateY: 32, rotateZ: -15 },
    ],
  },
};

// 1px step density eliminates curved-corner stair-stepping at steep 3D tilt angles (max 2 phones/scene)
const EXTRUSION_DEPTHS_PX = [
  -1, -2, -3, -4, -5, -6, -7, -8, -9, -10, -11, -12, -13, -14, -15,
] as const;

const EXTRUSION_PALETTE: Record<
  BezelFinishId,
  {
    readonly midBand: string;
    readonly deepBand: string;
    readonly backCap: string;
    readonly rimLine: string;
  }
> = {
  black: {
    midBand: 'linear-gradient(155deg, #2b2b30 0%, #151518 44%, #0c0c0e 76%, #202025 100%)',
    deepBand: 'linear-gradient(155deg, #1d1d21 0%, #0e0e10 52%, #08080a 100%)',
    backCap: '#0d0d10',
    rimLine: 'rgba(255, 255, 255, 0.12)',
  },
  grey: {
    midBand: 'linear-gradient(155deg, #888a90 0%, #5e6066 44%, #45474c 76%, #74767c 100%)',
    deepBand: 'linear-gradient(155deg, #686a70 0%, #4b4d52 52%, #393b40 100%)',
    backCap: '#46484d',
    rimLine: 'rgba(255, 255, 255, 0.24)',
  },
  silver: {
    midBand: 'linear-gradient(155deg, #eef0f4 0%, #c8cbd1 44%, #a6a9b0 76%, #dfe1e6 100%)',
    deepBand: 'linear-gradient(155deg, #d5d8de 0%, #b4b7be 52%, #979aa2 100%)',
    backCap: '#b9bcc2',
    rimLine: 'rgba(255, 255, 255, 0.58)',
  },
};

interface DynamicPhone3DProps {
  item: DynamicPhoneItem;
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
}

const DynamicPhone3D: React.FC<DynamicPhone3DProps> = React.memo(
  ({
    item,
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
  }) => {
    const finish = BEZEL_FINISHES[bezelFinish];
    const extrusion = EXTRUSION_PALETTE[bezelFinish];
    const itemScale = item.scale ?? 1;

    const lighting = useMemo(
      () =>
        computeStudioLighting(
          { x: item.rotateX, y: item.rotateY, z: item.rotateZ },
          bezelFinish,
          backgroundTone,
          isTransparentBackdrop
        ),
      [item.rotateX, item.rotateY, item.rotateZ, bezelFinish, backgroundTone, isTransparentBackdrop]
    );

    const suppressShadow = isTransparentBackdrop && isCapturing;
    const outerRadiusPx = showBezel ? 47 : 32;

    return (
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          zIndex: item.zIndex,
          transformStyle: 'preserve-3d',
          transform: `translate(-50%, -50%) translate3d(${item.x}px, ${item.y}px, 0px) scale(${itemScale}) rotateZ(${item.rotateZ}deg) rotateX(${item.rotateX}deg) rotateY(${item.rotateY}deg)`,
        }}
        className="transition-transform duration-300 ease-out"
      >
        {/* Grounded directional studio shadow beneath the 3D chassis */}
        {!suppressShadow && (
          <div
            aria-hidden="true"
            style={{
              borderRadius: `${outerRadiusPx}px`,
              transform: 'translateZ(-20px)',
              boxShadow: lighting.castShadow,
            }}
            className="pointer-events-none absolute inset-0"
          />
        )}

        {/* Machined 3D metallic chassis extrusion slices */}
        {showBezel &&
          EXTRUSION_DEPTHS_PX.map((depthPx, idx) => {
            const isBackCap = idx === EXTRUSION_DEPTHS_PX.length - 1;
            const isFrontLip = idx === 0;
            const isEdgeSlice = isFrontLip || isBackCap;
            return (
              <div
                key={depthPx}
                aria-hidden="true"
                style={{
                  borderRadius: `${outerRadiusPx}px`,
                  transform: `translateZ(${depthPx}px)`,
                  background: isBackCap
                    ? extrusion.backCap
                    : idx < 7
                      ? extrusion.midBand
                      : extrusion.deepBand,
                  boxShadow: isEdgeSlice
                    ? `inset 0 0 0 1px ${isFrontLip ? lighting.extrusionEdgeHighlight : extrusion.rimLine}`
                    : `inset 0 0 0 0.75px ${finish.rimHighlight}`,
                }}
                className="studio-edge-aa pointer-events-none absolute inset-0"
              />
            );
          })}

        {/* Front screen & chassis face */}
        <div
          style={{
            transform: 'translateZ(0px)',
            transformStyle: 'preserve-3d',
          }}
          className="relative"
        >
          <SmartphoneMockup
            frameIndex={item.frame}
            showBezel={showBezel}
            bezelFinish={bezelFinish}
            backgroundTone={backgroundTone}
            isTransparentBackdrop={isTransparentBackdrop}
            isCapturing={isCapturing}
            customUrl={customUrl}
            reloadNonce={reloadNonce}
            override={override}
            isSelected={isSelected}
            onSelectFrame={onSelectFrame}
            onAssignAssetId={onAssignAssetId}
            onDropFilesOnFrame={onDropFilesOnFrame}
            onToggleOverrideFit={onToggleOverrideFit}
            onClearOverride={onClearOverride}
            onOpenAssetTray={onOpenAssetTray}
            suppressOuterShadow
            isTransformed
          />

          {/* Angle-locked sapphire glass softbox reflection & specular rim */}
          <div
            aria-hidden="true"
            style={{
              borderRadius: `${outerRadiusPx}px`,
              background: lighting.frontGlassBackground,
              boxShadow: showBezel ? lighting.frontBezelRimShadow : undefined,
            }}
            className="studio-edge-aa pointer-events-none absolute inset-0 z-30 overflow-hidden"
          />
        </div>
      </div>
    );
  }
);

DynamicPhone3D.displayName = 'DynamicPhone3D';

interface DynamicStageProps {
  scene: DynamicSceneId;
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

export const DynamicStage: React.FC<DynamicStageProps> = React.memo(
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
    const config = DYNAMIC_SCENE_CONFIGS[scene];

    const stageGlow = useMemo(() => {
      const primary = config.items[0];
      if (!primary) return 'none';
      return computeStudioLighting(
        { x: primary.rotateX, y: primary.rotateY, z: primary.rotateZ },
        bezelFinish,
        backgroundTone,
        isTransparentBackdrop
      ).ambientStageGlow;
    }, [config.items, bezelFinish, backgroundTone, isTransparentBackdrop]);

    return (
      <div
        style={{
          width: `${config.widthPx}px`,
          height: `${config.heightPx}px`,
          perspective: `${config.perspectivePx}px`,
          perspectiveOrigin: '50% 50%',
        }}
        className="relative flex items-center justify-center select-none"
      >
        {/* Subtle studio cyclorama overhead/rim softbox dome glow (omitted on transparent backdrop) */}
        {!isTransparentBackdrop && stageGlow !== 'none' && (
          <div
            aria-hidden="true"
            style={{ background: stageGlow }}
            className="pointer-events-none absolute inset-0"
          />
        )}

        {config.items.map((item) => (
          <DynamicPhone3D
            key={`dynamic-frame-${item.frame}`}
            item={item}
            showBezel={showBezel}
            bezelFinish={bezelFinish}
            backgroundTone={backgroundTone}
            isTransparentBackdrop={isTransparentBackdrop}
            isCapturing={isCapturing}
            customUrl={customUrl}
            reloadNonce={reloadNonce}
            override={frameOverrides[item.frame]}
            isSelected={selectedFrameIndex === item.frame}
            onSelectFrame={onSelectFrame}
            onAssignAssetId={onAssignAssetId}
            onDropFilesOnFrame={onDropFilesOnFrame}
            onToggleOverrideFit={onToggleOverrideFit}
            onClearOverride={onClearOverride}
            onOpenAssetTray={onOpenAssetTray}
          />
        ))}
      </div>
    );
  }
);

DynamicStage.displayName = 'DynamicStage';
