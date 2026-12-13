import React, { Suspense, lazy } from 'react';
import { FrameOverride } from '../types/assets';
import {
  ANGLE_SCENE_LAYOUTS,
  BezelFinishId,
  CHARISMA_SCENE_LAYOUTS,
  HOURGLASS_SCENE_LAYOUTS,
  isAngleScene,
  isCharismaScene,
  isDynamic2Scene,
  isDynamicScene,
  isHourglassScene,
  isLiveActionScene,
  isScribeScene,
  isTerminalScene,
  isWaveScene,
  SCENE_FRAME_INDICES,
  SCENE_VISIBLE_COUNTS,
  SCRIBE_SCENE_LAYOUTS,
  StudioPageId,
  StudioThemeId,
  WAVE_SCENE_LAYOUTS,
} from '../types/studio';
import {
  NativePhoneScreenSize,
  ResponsiveCharismaWaveLayout,
  ResponsiveGridLayout,
  ResponsiveHourglassLayout,
  ResponsiveScribeLayout,
} from '../hooks/useViewportScale';
import { SmartphoneMockup } from '../mockups/SmartphoneMockup';

const loadAppleWatchMockup = () => import('../mockups/AppleWatchMockup');
const loadDesktopMockup = () => import('../mockups/DesktopMockup');
const loadDynamicStage = () => import('./DynamicStage');
const loadDynamic2Stage = () => import('./Dynamic2Stage');
const loadLiveActionStage = () => import('./LiveActionStage');
const loadTabletMockup = () => import('../mockups/TabletMockup');
const loadWatchMockup = () => import('../mockups/WatchMockup');

const prefetchedThemes = new Set<StudioThemeId>();

export function prefetchThemeStage(theme: StudioThemeId): void {
  if (prefetchedThemes.has(theme)) return;
  prefetchedThemes.add(theme);
  const onFail = () => {
    prefetchedThemes.delete(theme);
  };
  switch (theme) {
    case 'dynamic':
      void loadDynamicStage().catch(onFail);
      break;
    case 'terminal':
      void loadDesktopMockup().catch(onFail);
      break;
    case 'scribe':
      void loadTabletMockup().catch(onFail);
      break;
    case 'hourglass':
      void Promise.all([loadWatchMockup(), loadAppleWatchMockup()]).catch(onFail);
      break;
    case 'live-action':
      void loadLiveActionStage().catch(onFail);
      break;
    case 'dynamic-2':
      void Promise.all([
        loadDynamic2Stage(),
        import('../components/controls/FreefallControls'),
      ]).catch(onFail);
      break;
    default:
      break;
  }
}

const AppleWatchMockup = lazy(() =>
  loadAppleWatchMockup().then((m) => ({ default: m.AppleWatchMockup }))
);
const DesktopMockup = lazy(() =>
  loadDesktopMockup().then((m) => ({ default: m.DesktopMockup }))
);
const DynamicStage = lazy(() =>
  loadDynamicStage().then((m) => ({ default: m.DynamicStage }))
);
const Dynamic2Stage = lazy(() =>
  loadDynamic2Stage().then((m) => ({ default: m.Dynamic2Stage }))
);
const LiveActionStage = lazy(() =>
  loadLiveActionStage().then((m) => ({ default: m.LiveActionStage }))
);
const TabletMockup = lazy(() =>
  loadTabletMockup().then((m) => ({ default: m.TabletMockup }))
);
const WatchMockup = lazy(() =>
  loadWatchMockup().then((m) => ({ default: m.WatchMockup }))
);

interface StageCompositionProps {
  activeScene: StudioPageId;
  nativePhoneScreen: NativePhoneScreenSize | null;
  responsiveGrid: ResponsiveGridLayout | null;
  responsiveCharismaWave: ResponsiveCharismaWaveLayout | null;
  responsiveHourglass: ResponsiveHourglassLayout | null;
  responsiveScribe: ResponsiveScribeLayout | null;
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

export const StageComposition: React.FC<StageCompositionProps> = React.memo(
  ({
    activeScene,
    nativePhoneScreen,
    responsiveGrid,
    responsiveCharismaWave,
    responsiveHourglass,
    responsiveScribe,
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
    const visibleCount = SCENE_VISIBLE_COUNTS[activeScene];
    const isDenseWall = visibleCount >= 8;
    const isUltraDenseWall = visibleCount >= 16;

    const renderPhone = (frameNum: number, isTransformed = false) => (
      <SmartphoneMockup
        key={`frame-${frameNum}`}
        frameIndex={frameNum}
        showBezel={showBezel}
        bezelFinish={bezelFinish}
        backgroundTone={backgroundTone}
        isTransparentBackdrop={isTransparentBackdrop}
        isCapturing={isCapturing}
        customUrl={customUrl}
        reloadNonce={reloadNonce}
        override={frameOverrides[frameNum]}
        isSelected={selectedFrameIndex === frameNum}
        lightweightShadow={isDenseWall}
        hideSideButtons={isUltraDenseWall}
        screenWidthPx={nativePhoneScreen?.width}
        screenHeightPx={nativePhoneScreen?.height}
        isTransformed={isTransformed}
        onSelectFrame={onSelectFrame}
        onAssignAssetId={onAssignAssetId}
        onDropFilesOnFrame={onDropFilesOnFrame}
        onToggleOverrideFit={onToggleOverrideFit}
        onClearOverride={onClearOverride}
        onOpenAssetTray={onOpenAssetTray}
      />
    );

    const buildItemTransform = (offsetY: number, rotateDeg: number): string | undefined => {
      const roundedY = Math.round(offsetY);
      const parts: string[] = [];
      if (roundedY !== 0) parts.push(`translateY(${roundedY}px)`);
      if (rotateDeg !== 0) parts.push(`rotate(${rotateDeg}deg)`);
      return parts.length > 0 ? parts.join(' ') : undefined;
    };

    if (isAngleScene(activeScene)) {
      const layout = ANGLE_SCENE_LAYOUTS[activeScene];
      const isRotated = layout.rotateDeg !== 0;
      return (
        <div
          style={{
            transform: isRotated ? `rotate(${layout.rotateDeg}deg)` : undefined,
          }}
          className={`flex flex-row items-center justify-center transition-[transform,opacity] duration-200 ease-out ${layout.columnGapClass}`}
        >
          {layout.columns.map((column, colIdx) => {
            const colOffsetY = Math.round(column.offsetY);
            return (
              <div
                key={`angle-col-${colIdx}`}
                style={{
                  transform: colOffsetY !== 0 ? `translateY(${colOffsetY}px)` : undefined,
                }}
                className={`flex flex-col items-center shrink-0 transition-transform duration-200 ease-out ${layout.rowGapClass}`}
              >
                {column.frames.map((frameNum) => renderPhone(frameNum, isRotated))}
              </div>
            );
          })}
        </div>
      );
    }

    if (isCharismaScene(activeScene) || isWaveScene(activeScene)) {
      const layout = isWaveScene(activeScene)
        ? WAVE_SCENE_LAYOUTS[activeScene]
        : CHARISMA_SCENE_LAYOUTS[activeScene];

      const effectiveRows =
        responsiveCharismaWave?.rows ??
        (layout.rows && layout.rows.length > 0 ? layout.rows : null);
      const effectiveItemGapPx = responsiveCharismaWave?.itemGapPx ?? layout.itemGapPx;
      const effectiveRowGapPx = responsiveCharismaWave?.rowGapPx ?? layout.rowGapPx ?? 56;

      if (effectiveRows && effectiveRows.length > 0) {
        return (
          <div
            style={{ rowGap: effectiveRows.length > 1 ? effectiveRowGapPx : 0 }}
            className="flex flex-col items-center justify-center transition-[transform,opacity] duration-200 ease-out"
          >
            {effectiveRows.map((rowItems, rowIdx) => (
              <div
                key={`wave-row-${rowIdx}`}
                className="flex flex-row items-center justify-center"
              >
                {rowItems.map((item, idx) => (
                  <div
                    key={`item-${item.frame}`}
                    style={{
                      marginLeft: idx === 0 ? 0 : effectiveItemGapPx,
                      zIndex: item.zIndex,
                      transform: buildItemTransform(item.offsetY, item.rotateDeg),
                    }}
                    className="relative shrink-0 transition-transform duration-200 ease-out"
                  >
                    {renderPhone(item.frame, item.rotateDeg !== 0)}
                  </div>
                ))}
              </div>
            ))}
          </div>
        );
      }

      return (
        <div className="flex flex-row items-center justify-center transition-[transform,opacity] duration-200 ease-out">
          {layout.items.map((item, idx) => (
            <div
              key={`item-${item.frame}`}
              style={{
                marginLeft: idx === 0 ? 0 : effectiveItemGapPx,
                zIndex: item.zIndex,
                transform: buildItemTransform(item.offsetY, item.rotateDeg),
              }}
              className="relative shrink-0 transition-transform duration-200 ease-out"
            >
              {renderPhone(item.frame, item.rotateDeg !== 0)}
            </div>
          ))}
        </div>
      );
    }

    if (isDynamicScene(activeScene)) {
      return (
        <Suspense fallback={null}>
          <DynamicStage
            scene={activeScene}
            showBezel={showBezel}
            bezelFinish={bezelFinish}
            backgroundTone={backgroundTone}
            isTransparentBackdrop={isTransparentBackdrop}
            isCapturing={isCapturing}
            customUrl={customUrl}
            reloadNonce={reloadNonce}
            frameOverrides={frameOverrides}
            selectedFrameIndex={selectedFrameIndex}
            onSelectFrame={onSelectFrame}
            onAssignAssetId={onAssignAssetId}
            onDropFilesOnFrame={onDropFilesOnFrame}
            onToggleOverrideFit={onToggleOverrideFit}
            onClearOverride={onClearOverride}
            onOpenAssetTray={onOpenAssetTray}
          />
        </Suspense>
      );
    }

    if (isTerminalScene(activeScene)) {
      return (
        <Suspense fallback={null}>
          <DesktopMockup
            formFactor={activeScene}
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
          />
        </Suspense>
      );
    }

    if (isScribeScene(activeScene)) {
      const layout = SCRIBE_SCENE_LAYOUTS[activeScene];
      return (
        <Suspense fallback={null}>
          <div
            style={responsiveScribe ? { gap: `${responsiveScribe.gapPx}px` } : undefined}
            className={`flex ${
              responsiveScribe ? 'flex-col' : `flex-row ${layout.gapClass}`
            } items-center justify-center transition-[transform,opacity] duration-200 ease-out`}
          >
            {layout.items.map((item) => (
              <TabletMockup
                key={`tablet-${item.frame}`}
                size={item.size}
                frameIndex={item.frame}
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
        </Suspense>
      );
    }

    if (isHourglassScene(activeScene)) {
      const layout = HOURGLASS_SCENE_LAYOUTS[activeScene];

      const renderWatch = (frameNum: number) =>
        layout.model === 'apple' ? (
          <AppleWatchMockup
            key={`apple-watch-${frameNum}`}
            frameIndex={frameNum}
            screenWidthPx={layout.screenWidthPx}
            screenHeightPx={layout.screenHeightPx}
            screenRadiusPx={layout.screenRadiusPx}
            bezelPadPx={layout.bezelPadPx}
            showStraps={layout.showStraps}
            strapLengthPx={layout.strapLengthPx}
            showBezel={showBezel}
            bezelFinish={bezelFinish}
            backgroundTone={backgroundTone}
            isTransparentBackdrop={isTransparentBackdrop}
            isCapturing={isCapturing}
            customUrl={customUrl}
            reloadNonce={reloadNonce}
            override={frameOverrides[frameNum]}
            isSelected={selectedFrameIndex === frameNum}
            onSelectFrame={onSelectFrame}
            onAssignAssetId={onAssignAssetId}
            onDropFilesOnFrame={onDropFilesOnFrame}
            onToggleOverrideFit={onToggleOverrideFit}
            onClearOverride={onClearOverride}
            onOpenAssetTray={onOpenAssetTray}
          />
        ) : (
          <WatchMockup
            key={`pixel-watch-${frameNum}`}
            frameIndex={frameNum}
            screenDiameterPx={layout.screenWidthPx}
            bezelPadPx={layout.bezelPadPx}
            showStraps={layout.showStraps}
            strapLengthPx={layout.strapLengthPx}
            showBezel={showBezel}
            bezelFinish={bezelFinish}
            backgroundTone={backgroundTone}
            isTransparentBackdrop={isTransparentBackdrop}
            isCapturing={isCapturing}
            customUrl={customUrl}
            reloadNonce={reloadNonce}
            override={frameOverrides[frameNum]}
            isSelected={selectedFrameIndex === frameNum}
            onSelectFrame={onSelectFrame}
            onAssignAssetId={onAssignAssetId}
            onDropFilesOnFrame={onDropFilesOnFrame}
            onToggleOverrideFit={onToggleOverrideFit}
            onClearOverride={onClearOverride}
            onOpenAssetTray={onOpenAssetTray}
          />
        );

      if (responsiveHourglass) {
        return (
          <Suspense fallback={null}>
            <div
              style={{ rowGap: responsiveHourglass.gapPx }}
              className="flex flex-col items-center justify-center transition-[transform,opacity] duration-200 ease-out"
            >
              {responsiveHourglass.rows.map((rowFrames, rowIdx) => (
                <div
                  key={`watch-row-${rowIdx}`}
                  style={{ columnGap: responsiveHourglass.gapPx }}
                  className="flex flex-row items-center justify-center"
                >
                  {rowFrames.map(renderWatch)}
                </div>
              ))}
            </div>
          </Suspense>
        );
      }

      return (
        <Suspense fallback={null}>
          <div
            className={`transition-[transform,opacity] duration-200 ease-out ${layout.containerClass}`}
          >
            {layout.frames.map(renderWatch)}
          </div>
        </Suspense>
      );
    }

    if (isLiveActionScene(activeScene)) {
      return (
        <Suspense fallback={null}>
          <LiveActionStage
            scene={activeScene}
            showBezel={showBezel}
            bezelFinish={bezelFinish}
            backgroundTone={backgroundTone}
            isTransparentBackdrop={isTransparentBackdrop}
            isCapturing={isCapturing}
            customUrl={customUrl}
            reloadNonce={reloadNonce}
            frameOverrides={frameOverrides}
            selectedFrameIndex={selectedFrameIndex}
            onSelectFrame={onSelectFrame}
            onAssignAssetId={onAssignAssetId}
            onDropFilesOnFrame={onDropFilesOnFrame}
            onToggleOverrideFit={onToggleOverrideFit}
            onClearOverride={onClearOverride}
            onOpenAssetTray={onOpenAssetTray}
          />
        </Suspense>
      );
    }

    if (isDynamic2Scene(activeScene)) {
      return (
        <Suspense fallback={null}>
          <Dynamic2Stage
            scene={activeScene}
            showBezel={showBezel}
            backgroundTone={backgroundTone}
            isTransparentBackdrop={isTransparentBackdrop}
            isCapturing={isCapturing}
            customUrl={customUrl}
            reloadNonce={reloadNonce}
            frameOverrides={frameOverrides}
            onSelectFrame={onSelectFrame}
            onAssignAssetId={onAssignAssetId}
            onDropFilesOnFrame={onDropFilesOnFrame}
            onToggleOverrideFit={onToggleOverrideFit}
            onClearOverride={onClearOverride}
            onOpenAssetTray={onOpenAssetTray}
          />
        </Suspense>
      );
    }

    const visibleFrames = SCENE_FRAME_INDICES[activeScene];

    if (responsiveGrid) {
      const total = visibleFrames.length;
      const rowCount = responsiveGrid.rows;
      const rows: number[][] = [];
      let cursor = 0;
      for (let rowIdx = 0; rowIdx < rowCount; rowIdx += 1) {
        const take = Math.ceil((total - cursor) / (rowCount - rowIdx));
        rows.push(visibleFrames.slice(cursor, cursor + take));
        cursor += take;
      }
      return (
        <div
          className={`flex flex-col items-center justify-center transition-[transform,opacity] duration-200 ease-out ${responsiveGrid.gapClass}`}
        >
          {rows.map((rowFrames, rowIdx) => (
            <div
              key={`grid-row-${rowIdx}`}
              className={`flex flex-row items-center justify-center ${responsiveGrid.gapClass}`}
            >
              {rowFrames.map((frameNum) => renderPhone(frameNum))}
            </div>
          ))}
        </div>
      );
    }

    return <>{visibleFrames.map((frameNum) => renderPhone(frameNum))}</>;
  }
);

StageComposition.displayName = 'StageComposition';
