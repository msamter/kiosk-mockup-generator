import React, {
  Suspense,
  lazy,
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Upload } from 'lucide-react';
import type { MobileControlPanelId } from './components/controls/MobileControlPopover';
import { ScreenshotButton } from './components/controls/ScreenshotButton';
import { StageComposition } from './stages/StageComposition';
import { SplashScreen } from './components/SplashScreen';
import { StudioControls } from './components/controls/StudioControls';
import { StudioErrorBoundary } from './components/StudioErrorBoundary';
import { StudioToastHost, StudioToastHostHandle } from './components/StudioToastHost';
import { useStudioShortcuts } from './hooks/useStudioShortcuts';
import { useViewportScale } from './hooks/useViewportScale';
import { useVisualViewport } from './hooks/useVisualViewport';
import {
  captureDataTransferSnapshot,
  FrameOverride,
  MAX_UPLOAD_ASSETS,
  UploadedAsset,
} from './types/assets';
import {
  AngleSceneId,
  BACKGROUND_PRESETS,
  BezelFinishId,
  CharismaSceneId,
  CornerTextSize,
  CornerTextTone,
  Dynamic2SceneId,
  DynamicSceneId,
  getAdaptiveCornerTextColor,
  getStudioBackgroundStyle,
  getThemeForScene,
  GridSceneId,
  HourglassSceneId,
  isAngleScene,
  isCharismaScene,
  isDynamic2Scene,
  isDynamicScene,
  isGridScene,
  isHourglassScene,
  isLiveActionScene,
  isScribeScene,
  isTerminalScene,
  isWaveScene,
  LiveActionSceneId,
  SCENE_FRAME_INDICES,
  SCENE_LAYOUT_CLASSES,
  SCENE_STAGE_LABELS,
  SCENE_VISIBLE_COUNTS,
  ScribeSceneId,
  StudioPageId,
  StudioThemeId,
  TerminalSceneId,
  THEME_SCENES,
  WaveSceneId,
} from './types/studio';
import { resetFreefallStore, setFreefallInteracting } from './utils/freefallStore';
import {
  DEFAULT_STUDIO_SETTINGS,
  flushScheduledStudioSettings,
  loadPersistedScalePercent,
  loadStudioSettings,
  resetStudioStorage,
  savePersistedScalePercent,
  scheduleSaveStudioSettings,
} from './utils/studioStorage';

const AssetTray = lazy(() =>
  import('./components/controls/AssetTray').then((m) => ({ default: m.AssetTray }))
);
const FreefallControls = lazy(() =>
  import('./components/controls/FreefallControls').then((m) => ({ default: m.FreefallControls }))
);

export function App() {
  const initialSettings = useMemo(() => loadStudioSettings(), []);

  const [activeScene, setActiveScene] = useState<StudioPageId>(initialSettings.activeScene);
  const [lastGridScene, setLastGridScene] = useState<GridSceneId>(() =>
    isGridScene(initialSettings.activeScene) ? initialSettings.activeScene : 1
  );
  const [lastAngleScene, setLastAngleScene] = useState<AngleSceneId>(() =>
    isAngleScene(initialSettings.activeScene) ? initialSettings.activeScene : 'peek'
  );
  const [lastCharismaScene, setLastCharismaScene] = useState<CharismaSceneId>(() =>
    isCharismaScene(initialSettings.activeScene) ? initialSettings.activeScene : 'duo'
  );
  const [lastWaveScene, setLastWaveScene] = useState<WaveSceneId>(() =>
    isWaveScene(initialSettings.activeScene) ? initialSettings.activeScene : 'wave-2'
  );
  const [lastDynamicScene, setLastDynamicScene] = useState<DynamicSceneId>(() =>
    isDynamicScene(initialSettings.activeScene) ? initialSettings.activeScene : 'dynamic-1'
  );
  const [lastTerminalScene, setLastTerminalScene] = useState<TerminalSceneId>(() =>
    isTerminalScene(initialSettings.activeScene) ? initialSettings.activeScene : 'desktop'
  );
  const [lastScribeScene, setLastScribeScene] = useState<ScribeSceneId>(() =>
    isScribeScene(initialSettings.activeScene) ? initialSettings.activeScene : 'tablet-1'
  );
  const [lastHourglassScene, setLastHourglassScene] = useState<HourglassSceneId>(() =>
    isHourglassScene(initialSettings.activeScene) ? initialSettings.activeScene : 'watch-1'
  );
  const [lastLiveActionScene, setLastLiveActionScene] = useState<LiveActionSceneId>(() =>
    isLiveActionScene(initialSettings.activeScene) ? initialSettings.activeScene : 'live-grip'
  );
  const [lastDynamic2Scene, setLastDynamic2Scene] = useState<Dynamic2SceneId>(() =>
    isDynamic2Scene(initialSettings.activeScene)
      ? initialSettings.activeScene
      : 'dynamic2-grey'
  );
  const [freefallPanelOpen, setFreefallPanelOpen] = useState(true);
  const [backgroundTone, setBackgroundTone] = useState<number>(initialSettings.backgroundTone);
  const [isTransparentBackdrop, setIsTransparentBackdrop] = useState<boolean>(
    initialSettings.isTransparentBackdrop
  );
  const [showBezel, setShowBezel] = useState<boolean>(initialSettings.showBezel);
  const [bezelFinish, setBezelFinish] = useState<BezelFinishId>(initialSettings.bezelFinish);
  const [customUrl, setCustomUrl] = useState<string | null>(initialSettings.customUrl);
  const [cornerText, setCornerText] = useState<string>(initialSettings.cornerText);
  const [cornerTextSize, setCornerTextSize] = useState<CornerTextSize>(
    initialSettings.cornerTextSize
  );
  const [cornerTextTone, setCornerTextTone] = useState<CornerTextTone>(
    initialSettings.cornerTextTone
  );

  const [assets, setAssets] = useState<UploadedAsset[]>([]);
  const [frameOverrides, setFrameOverrides] = useState<Record<number, FrameOverride>>({});
  const [selectedFrameIndex, setSelectedFrameIndex] = useState<number | null>(1);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [scaleResetNonce, setScaleResetNonce] = useState(0);

  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [assetTrayOpen, setAssetTrayOpen] = useState(false);
  const [urlPopoverOpen, setUrlPopoverOpen] = useState(false);
  const [cornerTextPopoverOpen, setCornerTextPopoverOpen] = useState(false);
  const [activeMobilePanel, setActiveMobilePanel] = useState<MobileControlPanelId | null>(null);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isCaptureBusy, setIsCaptureBusy] = useState(false);
  const [isWindowDragOver, setIsWindowDragOver] = useState(false);

  const stageViewportRef = useRef<HTMLElement | null>(null);
  const stageContentRef = useRef<HTMLDivElement | null>(null);
  const cornerTextRef = useRef<HTMLDivElement | null>(null);
  const toastRef = useRef<StudioToastHostHandle | null>(null);
  const assetsRef = useRef<UploadedAsset[]>([]);
  const activeObjectUrlsRef = useRef<Set<string>>(new Set());
  const assetBatchEpochRef = useRef(0);
  const isMountedRef = useRef(true);
  const didMountSettingsRef = useRef(false);
  const skipNextSettingsSaveRef = useRef(false);
  const dragDepthRef = useRef(0);
  const captureInFlightRef = useRef(false);
  const hasLoadedAssetTrayRef = useRef(false);
  const hasLoadedFreefallControlsRef = useRef(false);
  const overlayStateRef = useRef({
    themeMenuOpen: false,
    assetTrayOpen: false,
    urlPopoverOpen: false,
    cornerTextPopoverOpen: false,
    activeMobilePanel: null as MobileControlPanelId | null,
  });

  assetsRef.current = assets;
  overlayStateRef.current = {
    themeMenuOpen,
    assetTrayOpen,
    urlPopoverOpen,
    cornerTextPopoverOpen,
    activeMobilePanel,
  };

  useVisualViewport();

  const trackObjectUrl = useCallback((url: string) => {
    activeObjectUrlsRef.current.add(url);
  }, []);

  const revokeObjectUrl = useCallback((url: string) => {
    if (activeObjectUrlsRef.current.delete(url)) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore already-revoked or invalid URLs cleanly
      }
    }
  }, []);

  const revokeAllObjectUrls = useCallback(() => {
    const tracked = activeObjectUrlsRef.current;
    tracked.forEach((url) => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore already-revoked URLs cleanly
      }
    });
    tracked.clear();
  }, []);

  const activeTheme: StudioThemeId = getThemeForScene(activeScene);
  const activeThemeScenes = THEME_SCENES[activeTheme];
  const deferredScene = useDeferredValue(activeScene);
  const {
    fitScale,
    nativePhoneScreen,
    responsiveGrid,
    responsiveCharismaWave,
    responsiveHourglass,
    responsiveScribe,
  } = useViewportScale(
    deferredScene,
    stageViewportRef,
    isCapturing
  );
  const studioBg = useMemo(() => getStudioBackgroundStyle(backgroundTone), [backgroundTone]);
  const isLightSurface = isTransparentBackdrop ? true : studioBg.isLightSurface;
  const cornerTextColor = useMemo(
    () => getAdaptiveCornerTextColor(backgroundTone, isTransparentBackdrop, cornerTextTone),
    [backgroundTone, isTransparentBackdrop, cornerTextTone]
  );
  const visibleFrames = SCENE_FRAME_INDICES[activeScene];
  const visibleFrameCount = SCENE_VISIBLE_COUNTS[activeScene];
  const visibleFrameCountRef = useRef(visibleFrameCount);
  visibleFrameCountRef.current = visibleFrameCount;

  useEffect(() => {
    setSelectedFrameIndex((current) => {
      if (current === null) return 1;
      return current > visibleFrameCount ? 1 : current;
    });
  }, [visibleFrameCount]);

  useEffect(() => {
    if (!didMountSettingsRef.current) {
      didMountSettingsRef.current = true;
      return;
    }
    if (skipNextSettingsSaveRef.current) {
      skipNextSettingsSaveRef.current = false;
      return;
    }
    scheduleSaveStudioSettings({
      activeScene,
      backgroundTone,
      isTransparentBackdrop,
      showBezel,
      bezelFinish,
      customUrl,
      cornerText,
      cornerTextSize,
      cornerTextTone,
    });
  }, [
    activeScene,
    backgroundTone,
    isTransparentBackdrop,
    showBezel,
    bezelFinish,
    customUrl,
    cornerText,
    cornerTextSize,
    cornerTextTone,
  ]);

  useLayoutEffect(() => {
    const target = stageContentRef.current;
    if (!target) return;
    let userScale = parseFloat(target.style.getPropertyValue('--stage-user-scale'));
    if (!Number.isFinite(userScale) || userScale <= 0) {
      userScale = loadPersistedScalePercent() / 100;
      target.style.setProperty('--stage-user-scale', String(userScale));
    }
    target.style.setProperty('--stage-fit-scale', String(fitScale));
    if (Math.abs(fitScale * userScale - 1) < 0.001) {
      target.dataset.nativeScale = 'true';
    } else {
      delete target.dataset.nativeScale;
    }
  }, [fitScale]);

  useEffect(() => {
    isMountedRef.current = true;
    const clearDragOverlay = () => {
      dragDepthRef.current = 0;
      setIsWindowDragOver(false);
    };
    const handleFlushStorage = () => {
      flushScheduledStudioSettings();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        clearDragOverlay();
        flushScheduledStudioSettings();
      }
    };
    window.addEventListener('dragend', clearDragOverlay);
    window.addEventListener('blur', clearDragOverlay);
    window.addEventListener('pagehide', handleFlushStorage);
    window.addEventListener('beforeunload', handleFlushStorage);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      isMountedRef.current = false;
      assetBatchEpochRef.current += 1;
      flushScheduledStudioSettings();
      window.removeEventListener('dragend', clearDragOverlay);
      window.removeEventListener('blur', clearDragOverlay);
      window.removeEventListener('pagehide', handleFlushStorage);
      window.removeEventListener('beforeunload', handleFlushStorage);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      revokeAllObjectUrls();
    };
  }, [revokeAllObjectUrls]);

  useEffect(() => {
    if (selectedFrameIndex !== null && (selectedFrameIndex < 1 || selectedFrameIndex > visibleFrameCount)) {
      setSelectedFrameIndex(1);
    }
  }, [visibleFrameCount, selectedFrameIndex]);

  const addPreparedFiles = useCallback(
    async (
      files: File[],
      rejectedCount = 0,
      targetFrameIndex?: number
    ): Promise<void> => {
      if (files.length === 0) {
        if (rejectedCount > 0) {
          toastRef.current?.show(
            `Skipped ${rejectedCount} unsupported or oversized file${rejectedCount === 1 ? '' : 's'} (max 25 MB PNG, JPG, WebP, or GIF).`,
            'error'
          );
        }
        return;
      }

      const batchEpoch = assetBatchEpochRef.current;
      let prepared: UploadedAsset[] = [];
      let failedCount = 0;
      try {
        const { prepareUploadedAssetsBatch } = await import('./utils/assetFiles');
        const batchResult = await prepareUploadedAssetsBatch(files, 4);
        prepared = batchResult.prepared;
        failedCount = batchResult.failedCount;
      } catch {
        if (isMountedRef.current) {
          toastRef.current?.show(
            'Could not load the selected image file. Please try a PNG, JPG, WebP, or GIF.',
            'error'
          );
        }
        return;
      }

      if (!isMountedRef.current || assetBatchEpochRef.current !== batchEpoch) {
        prepared.forEach((asset) => {
          try {
            URL.revokeObjectURL(asset.objectUrl);
          } catch {
            // Ignore revocation errors cleanly
          }
        });
        return;
      }

      if (prepared.length === 0) {
        toastRef.current?.show(
          'Could not load the selected image file. Please try a PNG, JPG, WebP, or GIF.',
          'error'
        );
        return;
      }

      prepared.forEach((asset) => trackObjectUrl(asset.objectUrl));

      const combined = [...prepared, ...assetsRef.current];
      const nextAssets =
        combined.length > MAX_UPLOAD_ASSETS ? combined.slice(0, MAX_UPLOAD_ASSETS) : combined;
      const evicted =
        combined.length > MAX_UPLOAD_ASSETS ? combined.slice(MAX_UPLOAD_ASSETS) : [];

      const revokedIds = new Set<string>();
      evicted.forEach((item) => {
        revokedIds.add(item.id);
        revokeObjectUrl(item.objectUrl);
      });

      assetsRef.current = nextAssets;
      setAssets(nextAssets);

      if (revokedIds.size > 0) {
        setFrameOverrides((prev) => {
          let changed = false;
          const next: Record<number, FrameOverride> = {};
          for (const [key, value] of Object.entries(prev)) {
            if (revokedIds.has(value.assetId)) {
              changed = true;
            } else {
              next[Number(key)] = value;
            }
          }
          return changed ? next : prev;
        });
      }

      if (typeof targetFrameIndex === 'number') {
        const currentVisibleCount = visibleFrameCountRef.current;
        const clampedStart = Math.max(1, Math.min(currentVisibleCount, targetFrameIndex));
        setFrameOverrides((prev) => {
          const next = { ...prev };
          prepared.forEach((asset, offset) => {
            const slot = clampedStart + offset;
            if (slot <= currentVisibleCount) {
              next[slot] = {
                assetId: asset.id,
                objectUrl: asset.objectUrl,
                name: asset.name,
                fit: 'cover',
              };
            }
          });
          return next;
        });
        setSelectedFrameIndex(clampedStart);
      }

      const skippedTotal = rejectedCount + failedCount;
      if (skippedTotal > 0) {
        toastRef.current?.show(
          `Added ${prepared.length} image${prepared.length === 1 ? '' : 's'} (${skippedTotal} skipped).`,
          'info'
        );
      } else {
        toastRef.current?.show(
          typeof targetFrameIndex === 'number'
            ? `Placed ${prepared.length === 1 ? `"${prepared[0].name}"` : `${prepared.length} images`} on stage.`
            : `Added ${prepared.length} screen asset${prepared.length === 1 ? '' : 's'}.`,
          'success'
        );
      }
    },
    [revokeObjectUrl, trackObjectUrl]
  );

  const handleAssignAssetToFrame = useCallback((asset: UploadedAsset, frameIndex: number) => {
    setFrameOverrides((prev) => ({
      ...prev,
      [frameIndex]: {
        assetId: asset.id,
        objectUrl: asset.objectUrl,
        name: asset.name,
        fit: 'cover',
      },
    }));
    setSelectedFrameIndex(frameIndex);
  }, []);

  const handleAssignAssetId = useCallback((frameIndex: number, assetId: string) => {
    const found = assetsRef.current.find((item) => item.id === assetId);
    if (!found) return;
    setFrameOverrides((prev) => ({
      ...prev,
      [frameIndex]: {
        assetId: found.id,
        objectUrl: found.objectUrl,
        name: found.name,
        fit: 'cover',
      },
    }));
    setSelectedFrameIndex(frameIndex);
  }, []);

  const handleDropFilesOnFrame = useCallback(
    (frameIndex: number, files: File[], rejectedCount: number) => {
      void addPreparedFiles(files, rejectedCount, frameIndex);
    },
    [addPreparedFiles]
  );

  const handleAutoFillFrames = useCallback(() => {
    const currentAssets = assetsRef.current;
    if (currentAssets.length === 0) return;
    setFrameOverrides((prev) => {
      const next = { ...prev };
      visibleFrames.forEach((frameNum, index) => {
        const asset = currentAssets[index % currentAssets.length];
        next[frameNum] = {
          assetId: asset.id,
          objectUrl: asset.objectUrl,
          name: asset.name,
          fit: 'cover',
        };
      });
      return next;
    });
    toastRef.current?.show(
      `Filled ${visibleFrames.length} frame${visibleFrames.length === 1 ? '' : 's'} with your assets.`,
      'success'
    );
  }, [visibleFrames]);

  const handleToggleOverrideFit = useCallback((frameIndex: number) => {
    setFrameOverrides((prev) => {
      const current = prev[frameIndex];
      if (!current) return prev;
      return {
        ...prev,
        [frameIndex]: {
          ...current,
          fit: current.fit === 'cover' ? 'contain' : 'cover',
        },
      };
    });
  }, []);

  const handleClearOverride = useCallback((frameIndex: number) => {
    setFrameOverrides((prev) => {
      if (!prev[frameIndex]) return prev;
      const next = { ...prev };
      delete next[frameIndex];
      return next;
    });
  }, []);

  const handleRemoveAsset = useCallback(
    (assetId: string) => {
      const target = assetsRef.current.find((item) => item.id === assetId);
      if (target) {
        revokeObjectUrl(target.objectUrl);
      }
      const nextAssets = assetsRef.current.filter((item) => item.id !== assetId);
      assetsRef.current = nextAssets;
      setAssets(nextAssets);
      setFrameOverrides((prev) => {
        let changed = false;
        const next: Record<number, FrameOverride> = {};
        for (const [key, value] of Object.entries(prev)) {
          if (value.assetId === assetId) {
            changed = true;
          } else {
            next[Number(key)] = value;
          }
        }
        return changed ? next : prev;
      });
    },
    [revokeObjectUrl]
  );

  const handleClearAssets = useCallback(() => {
    assetBatchEpochRef.current += 1;
    revokeAllObjectUrls();
    assetsRef.current = [];
    setAssets([]);
    setFrameOverrides({});
    toastRef.current?.show('Cleared all uploaded assets.', 'info');
  }, [revokeAllObjectUrls]);

  const handleSelectBackgroundTone = useCallback((tone: number) => {
    setIsTransparentBackdrop(false);
    setBackgroundTone(tone);
    setCornerTextTone('auto');
    const preset = BACKGROUND_PRESETS.find((item) => item.tone === tone);
    toastRef.current?.announce(
      preset ? `Backdrop set to ${preset.label}` : `Backdrop tone set to ${tone}%`
    );
  }, []);

  const handleToggleTransparentBackdrop = useCallback(() => {
    setIsTransparentBackdrop((prev) => {
      const next = !prev;
      toastRef.current?.announce(next ? 'Transparent PNG backdrop enabled' : 'Solid studio backdrop enabled');
      return next;
    });
    setCornerTextTone('auto');
  }, []);

  const handleToggleBezel = useCallback(() => {
    setShowBezel((prev) => {
      const next = !prev;
      toastRef.current?.announce(next ? 'Device bezel shown' : 'Frameless display mode enabled');
      return next;
    });
  }, []);

  const handleSelectBezelFinish = useCallback((finish: BezelFinishId) => {
    setShowBezel(true);
    setBezelFinish(finish);
    toastRef.current?.announce(`Bezel finish changed to ${finish}`);
  }, []);

  const handleSelectScene = useCallback((scene: StudioPageId) => {
    if (!isDynamic2Scene(scene)) {
      setFreefallInteracting(false);
    }
    setActiveScene(scene);
    toastRef.current?.announce(`Selected ${SCENE_STAGE_LABELS[scene]}`);
    if (isAngleScene(scene)) {
      setLastAngleScene(scene);
    } else if (isCharismaScene(scene)) {
      setLastCharismaScene(scene);
    } else if (isWaveScene(scene)) {
      setLastWaveScene(scene);
    } else if (isDynamicScene(scene)) {
      setLastDynamicScene(scene);
    } else if (isDynamic2Scene(scene)) {
      setLastDynamic2Scene(scene);
    } else if (isTerminalScene(scene)) {
      setLastTerminalScene(scene);
    } else if (isScribeScene(scene)) {
      setLastScribeScene(scene);
    } else if (isHourglassScene(scene)) {
      setLastHourglassScene(scene);
    } else if (isLiveActionScene(scene)) {
      setLastLiveActionScene(scene);
    } else {
      setLastGridScene(scene);
    }
  }, []);

  const handleSelectTheme = useCallback(
    (theme: StudioThemeId) => {
      if (theme !== 'dynamic-2') {
        setFreefallInteracting(false);
      }
      if (theme === 'angles') {
        setActiveScene((current) => (isAngleScene(current) ? current : lastAngleScene));
      } else if (theme === 'charisma') {
        setActiveScene((current) => (isCharismaScene(current) ? current : lastCharismaScene));
      } else if (theme === 'wave') {
        setActiveScene((current) => (isWaveScene(current) ? current : lastWaveScene));
      } else if (theme === 'dynamic') {
        setActiveScene((current) => (isDynamicScene(current) ? current : lastDynamicScene));
      } else if (theme === 'dynamic-2') {
        setFreefallPanelOpen(true);
        setActiveScene((current) => (isDynamic2Scene(current) ? current : lastDynamic2Scene));
      } else if (theme === 'terminal') {
        setActiveScene((current) => (isTerminalScene(current) ? current : lastTerminalScene));
      } else if (theme === 'scribe') {
        setActiveScene((current) => (isScribeScene(current) ? current : lastScribeScene));
      } else if (theme === 'hourglass') {
        setActiveScene((current) => (isHourglassScene(current) ? current : lastHourglassScene));
      } else if (theme === 'live-action') {
        setActiveScene((current) => (isLiveActionScene(current) ? current : lastLiveActionScene));
      } else {
        setActiveScene((current) => (isGridScene(current) ? current : lastGridScene));
      }
    },
    [
      lastAngleScene,
      lastCharismaScene,
      lastDynamic2Scene,
      lastDynamicScene,
      lastGridScene,
      lastHourglassScene,
      lastLiveActionScene,
      lastScribeScene,
      lastTerminalScene,
      lastWaveScene,
    ]
  );

  const handleToggleFreefallPanel = useCallback(() => {
    const overlays = overlayStateRef.current;
    const anotherOverlayOpen =
      overlays.themeMenuOpen ||
      overlays.assetTrayOpen ||
      overlays.urlPopoverOpen ||
      overlays.cornerTextPopoverOpen ||
      overlays.activeMobilePanel !== null;
    setThemeMenuOpen(false);
    setAssetTrayOpen(false);
    setUrlPopoverOpen(false);
    setCornerTextPopoverOpen(false);
    setActiveMobilePanel(null);
    setFreefallPanelOpen((prev) => (anotherOverlayOpen ? true : !prev));
  }, []);

  const handleCloseFreefallPanel = useCallback(() => {
    setFreefallPanelOpen(false);
  }, []);

  const handleToggleMobilePanel = useCallback((panel: MobileControlPanelId) => {
    if (panel === 'more' && overlayStateRef.current.cornerTextPopoverOpen) {
      setCornerTextPopoverOpen(false);
      setActiveMobilePanel(null);
      return;
    }
    setThemeMenuOpen(false);
    setAssetTrayOpen(false);
    setUrlPopoverOpen(false);
    setCornerTextPopoverOpen(false);
    setActiveMobilePanel((prev) => (prev === panel ? null : panel));
  }, []);

  const handleCloseMobilePanel = useCallback(() => {
    setActiveMobilePanel(null);
  }, []);

  const handleToggleThemeMenu = useCallback(() => {
    setAssetTrayOpen(false);
    setUrlPopoverOpen(false);
    setCornerTextPopoverOpen(false);
    setActiveMobilePanel(null);
    setThemeMenuOpen((prev) => !prev);
  }, []);

  const handleCloseThemeMenu = useCallback(() => {
    setThemeMenuOpen(false);
  }, []);

  const handleToggleAssetTray = useCallback(() => {
    setThemeMenuOpen(false);
    setUrlPopoverOpen(false);
    setCornerTextPopoverOpen(false);
    setActiveMobilePanel(null);
    setAssetTrayOpen((prev) => !prev);
  }, []);

  const handleToggleCornerTextPopover = useCallback(() => {
    setThemeMenuOpen(false);
    setAssetTrayOpen(false);
    setUrlPopoverOpen(false);
    setActiveMobilePanel(null);
    setCornerTextPopoverOpen((prev) => !prev);
  }, []);

  const handleCloseCornerTextPopover = useCallback(() => {
    setCornerTextPopoverOpen(false);
  }, []);

  const handleClearCornerText = useCallback(() => {
    setCornerText('');
  }, []);

  const handleToggleUrlPopover = useCallback(() => {
    setThemeMenuOpen(false);
    setAssetTrayOpen(false);
    setCornerTextPopoverOpen(false);
    setActiveMobilePanel(null);
    setUrlPopoverOpen((prev) => !prev);
  }, []);

  const handleCloseUrlPopover = useCallback(() => {
    setUrlPopoverOpen(false);
  }, []);

  const handleApplyCustomUrl = useCallback((normalizedUrl: string, displayHost: string) => {
    setFrameOverrides({});
    setCustomUrl(normalizedUrl);
    setReloadNonce((prev) => prev + 1);
    toastRef.current?.show(`Loaded ${displayHost} across stage frames.`, 'success');
  }, []);

  const handleClearCustomUrl = useCallback(() => {
    setCustomUrl(null);
    toastRef.current?.show('Cleared live URL preview.', 'info');
  }, []);

  const handleResetFrames = useCallback(() => {
    setFrameOverrides({});
    setCustomUrl(null);
    setSelectedFrameIndex(1);
    toastRef.current?.show('Reset all frames to blank.', 'info');
  }, []);

  const handleReloadFrames = useCallback(() => {
    setReloadNonce((prev) => prev + 1);
    setScaleResetNonce((prev) => prev + 1);
    savePersistedScalePercent(100);
    if (stageContentRef.current) {
      stageContentRef.current.style.setProperty('--stage-user-scale', '1');
      const currentFit = parseFloat(stageContentRef.current.style.getPropertyValue('--stage-fit-scale'));
      if (!Number.isFinite(currentFit) || Math.abs(currentFit - 1) < 0.001) {
        stageContentRef.current.dataset.nativeScale = 'true';
      } else {
        delete stageContentRef.current.dataset.nativeScale;
      }
    }
    toastRef.current?.show('Reloaded active frames and reset scale to 100%.', 'info', 2400);
  }, []);

  const handleToggleMinimized = useCallback(() => {
    setIsMinimized((prev) => {
      const next = !prev;
      if (next) {
        setThemeMenuOpen(false);
        setAssetTrayOpen(false);
        setUrlPopoverOpen(false);
        setCornerTextPopoverOpen(false);
        setActiveMobilePanel(null);
      }
      return next;
    });
  }, []);

  useStudioShortcuts({
    disabled: isCapturing,
    availableScenes: activeThemeScenes,
    onToggleTaskbar: handleToggleMinimized,
    onSelectScene: handleSelectScene,
  });

  const handleOpenAssetTray = useCallback(() => {
    setIsMinimized(false);
    setThemeMenuOpen(false);
    setUrlPopoverOpen(false);
    setCornerTextPopoverOpen(false);
    setActiveMobilePanel(null);
    setAssetTrayOpen(true);
  }, []);

  const handleCloseAssetTray = useCallback(() => {
    setAssetTrayOpen(false);
  }, []);

  const handleRecoverResetSettings = useCallback(() => {
    assetBatchEpochRef.current += 1;
    revokeAllObjectUrls();
    resetStudioStorage();
    skipNextSettingsSaveRef.current = true;
    assetsRef.current = [];
    dragDepthRef.current = 0;
    captureInFlightRef.current = false;
    setAssets([]);
    setActiveScene(DEFAULT_STUDIO_SETTINGS.activeScene);
    setLastGridScene(1);
    setLastAngleScene('peek');
    setLastCharismaScene('duo');
    setLastWaveScene('wave-2');
    setLastDynamicScene('dynamic-1');
    setLastTerminalScene('desktop');
    setLastScribeScene('tablet-1');
    setLastHourglassScene('watch-1');
    setLastLiveActionScene('live-grip');
    setLastDynamic2Scene('dynamic2-grey');
    setBackgroundTone(DEFAULT_STUDIO_SETTINGS.backgroundTone);
    setIsTransparentBackdrop(DEFAULT_STUDIO_SETTINGS.isTransparentBackdrop);
    setShowBezel(DEFAULT_STUDIO_SETTINGS.showBezel);
    setBezelFinish(DEFAULT_STUDIO_SETTINGS.bezelFinish);
    setCustomUrl(DEFAULT_STUDIO_SETTINGS.customUrl);
    setCornerText(DEFAULT_STUDIO_SETTINGS.cornerText);
    setCornerTextSize(DEFAULT_STUDIO_SETTINGS.cornerTextSize);
    setCornerTextTone(DEFAULT_STUDIO_SETTINGS.cornerTextTone);
    resetFreefallStore();
    setFreefallPanelOpen(true);
    setFrameOverrides({});
    setSelectedFrameIndex(1);
    setThemeMenuOpen(false);
    setAssetTrayOpen(false);
    setUrlPopoverOpen(false);
    setCornerTextPopoverOpen(false);
    setActiveMobilePanel(null);
    setIsMinimized(false);
    setIsCapturing(false);
    setIsCaptureBusy(false);
    setIsWindowDragOver(false);
    setScaleResetNonce((prev) => prev + 1);
    toastRef.current?.clear();
    if (stageContentRef.current) {
      stageContentRef.current.style.setProperty('--stage-user-scale', '1');
      delete stageContentRef.current.dataset.scaling;
      const currentFit = parseFloat(stageContentRef.current.style.getPropertyValue('--stage-fit-scale'));
      if (!Number.isFinite(currentFit) || Math.abs(currentFit - 1) < 0.001) {
        stageContentRef.current.dataset.nativeScale = 'true';
      } else {
        delete stageContentRef.current.dataset.nativeScale;
      }
    }
  }, [revokeAllObjectUrls]);

  const handleScreenshot = useCallback(async () => {
    if (captureInFlightRef.current) return;
    captureInFlightRef.current = true;
    setIsCaptureBusy(true);
    setThemeMenuOpen(false);
    setAssetTrayOpen(false);
    setUrlPopoverOpen(false);
    setCornerTextPopoverOpen(false);
    setActiveMobilePanel(null);

    try {
      const measureBounds = () => {
        let contentBounds: { widthRatio: number; heightRatio: number } | null = null;
        let preserveBounds: {
          leftRatio: number;
          topRatio: number;
          rightRatio: number;
          bottomRatio: number;
        } | null = null;
        let cornerTextBox: {
          leftRatio: number;
          topRatio: number;
          rightRatio: number;
          bottomRatio: number;
        } | null = null;

        const winW = window.innerWidth;
        const winH = window.innerHeight;
        const stageEl = stageContentRef.current;
        if (stageEl && winW > 0 && winH > 0) {
          const rect = stageEl.getBoundingClientRect();
          if (
            rect.width > 0 &&
            rect.height > 0 &&
            Number.isFinite(rect.width) &&
            Number.isFinite(rect.height)
          ) {
            contentBounds = {
              widthRatio: Math.min(1, rect.width / winW),
              heightRatio: Math.min(1, rect.height / winH),
            };
            preserveBounds = {
              leftRatio: Math.max(0, Math.min(1, rect.left / winW)),
              topRatio: Math.max(0, Math.min(1, rect.top / winH)),
              rightRatio: Math.max(0, Math.min(1, rect.right / winW)),
              bottomRatio: Math.max(0, Math.min(1, rect.bottom / winH)),
            };
          }

          const textEl = cornerTextRef.current;
          if (textEl) {
            const textRect = textEl.getBoundingClientRect();
            if (textRect.width > 0 && textRect.height > 0) {
              cornerTextBox = {
                leftRatio: Math.max(0, Math.min(1, textRect.left / winW)),
                topRatio: Math.max(0, Math.min(1, textRect.top / winH)),
                rightRatio: Math.max(0, Math.min(1, textRect.right / winW)),
                bottomRatio: Math.max(0, Math.min(1, textRect.bottom / winH)),
              };
              preserveBounds = preserveBounds
                ? {
                    leftRatio: Math.min(preserveBounds.leftRatio, cornerTextBox.leftRatio),
                    topRatio: Math.min(preserveBounds.topRatio, cornerTextBox.topRatio),
                    rightRatio: Math.max(preserveBounds.rightRatio, cornerTextBox.rightRatio),
                    bottomRatio: Math.max(preserveBounds.bottomRatio, cornerTextBox.bottomRatio),
                  }
                : cornerTextBox;
            }
          }
        }

        return { contentBounds, preserveBounds, cornerTextBox };
      };

      const { captureCleanShowcase } = await import('./utils/captureStage');
      const outcome = await captureCleanShowcase({
        aspectRatio: '16:9',
        sceneLabel: isGridScene(activeScene) ? `${activeScene}up` : activeScene,
        transparentBackground: isTransparentBackdrop,
        backdropEdgeColor: studioBg.solidEdge,
        onMeasureBounds: measureBounds,
        onHideChrome: () => {
          if (isMountedRef.current) setIsCapturing(true);
        },
        onRestoreChrome: () => {
          if (isMountedRef.current) setIsCapturing(false);
        },
      });

      if (!isMountedRef.current) return;

      if (outcome.status === 'saved') {
        toastRef.current?.show(
          `Saved ${outcome.filename} (${outcome.width}×${outcome.height})`,
          'success',
          3800
        );
      } else if (outcome.status === 'unsupported' || outcome.status === 'error') {
        toastRef.current?.show(outcome.reason, 'error', 4800);
      }
    } finally {
      captureInFlightRef.current = false;
      if (isMountedRef.current) {
        setIsCapturing(false);
        setIsCaptureBusy(false);
      }
    }
  }, [activeScene, isTransparentBackdrop, studioBg.solidEdge]);

  const hasFilePayload = (dataTransfer: DataTransfer | null): boolean =>
    Array.from(dataTransfer?.types ?? []).includes('Files');

  const handleWindowDragEnter = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (hasFilePayload(event.dataTransfer)) {
      event.preventDefault();
      dragDepthRef.current += 1;
      setIsWindowDragOver(true);
    }
  }, []);

  const handleWindowDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (hasFilePayload(event.dataTransfer)) {
      event.preventDefault();
    }
  }, []);

  const handleWindowDragLeave = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (hasFilePayload(event.dataTransfer)) {
      const leftViewport =
        event.relatedTarget === null ||
        event.clientX <= 0 ||
        event.clientY <= 0 ||
        event.clientX >= window.innerWidth ||
        event.clientY >= window.innerHeight;
      dragDepthRef.current = leftViewport ? 0 : Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        setIsWindowDragOver(false);
      }
    }
  }, []);

  const handleWindowDrop = useCallback(
    async (event: React.DragEvent<HTMLDivElement>) => {
      dragDepthRef.current = 0;
      setIsWindowDragOver(false);
      if (!hasFilePayload(event.dataTransfer)) return;
      event.preventDefault();
      try {
        const snapshot = captureDataTransferSnapshot(event.dataTransfer);
        const { extractImageFilesFromSnapshot } = await import('./utils/assetFiles');
        const { files, rejectedCount } = await extractImageFilesFromSnapshot(snapshot);
        if (!isMountedRef.current) return;
        if (files.length > 0 || rejectedCount > 0) {
          await addPreparedFiles(files, rejectedCount, selectedFrameIndex ?? 1);
        }
      } catch {
        if (isMountedRef.current) {
          toastRef.current?.show('Could not read the dropped image files.', 'error');
        }
      }
    },
    [addPreparedFiles, selectedFrameIndex]
  );

  const handleFullscreenError = useCallback((message: string) => {
    toastRef.current?.show(message, 'error', 4200);
  }, []);

  const handleWindowDropCapture = useCallback(() => {
    dragDepthRef.current = 0;
    setIsWindowDragOver(false);
  }, []);

  const stageBackdropStyle = useMemo<React.CSSProperties>(
    () =>
      isTransparentBackdrop
        ? isCapturing
          ? { backgroundColor: '#ff00ff' }
          : {}
        : { background: studioBg.background },
    [isTransparentBackdrop, isCapturing, studioBg.background]
  );

  const stageFitScaleStyle = useMemo(
    () => ({ '--stage-fit-scale': fitScale }) as React.CSSProperties,
    [fitScale]
  );

  const isEdgeBleedScene = deferredScene === 20 || deferredScene === 'wave-20';
  const isFreefallPanelVisible =
    activeTheme === 'dynamic-2' &&
    freefallPanelOpen &&
    !isCapturing &&
    !isMinimized &&
    !themeMenuOpen &&
    !assetTrayOpen &&
    !urlPopoverOpen &&
    !cornerTextPopoverOpen &&
    activeMobilePanel === null;

  const isAssetTrayVisible = !isCapturing && !isMinimized && assetTrayOpen;
  if (isFreefallPanelVisible) hasLoadedFreefallControlsRef.current = true;
  if (isAssetTrayVisible) hasLoadedAssetTrayRef.current = true;

  return (
    <div
      onDragEnter={handleWindowDragEnter}
      onDragOver={handleWindowDragOver}
      onDragLeave={handleWindowDragLeave}
      onDropCapture={handleWindowDropCapture}
      onDrop={handleWindowDrop}
      style={stageBackdropStyle}
      className={`studio-app-shell ${
        isTransparentBackdrop && !isCapturing ? 'studio-checkerboard' : ''
      } ${isCapturing ? 'studio-hide-cursor' : ''}`}
    >
      {cornerText.trim().length > 0 && (
        <div
          ref={cornerTextRef}
          aria-label="Corner label"
          style={{
            top: 'calc(1.25rem + env(safe-area-inset-top, 0px) + var(--app-viewport-top, 0px))',
            left: 'calc(1.5rem + env(safe-area-inset-left, 0px))',
            color: cornerTextColor,
          }}
          className={`pointer-events-none fixed z-20 max-w-[min(calc(100vw-8.75rem),560px)] select-none font-semibold tracking-[-0.025em] leading-[1.15] break-words transition-colors duration-200 ${
            cornerTextSize === 'sm'
              ? 'text-base sm:text-lg'
              : cornerTextSize === 'lg'
                ? 'text-2xl sm:text-4xl'
                : 'text-xl sm:text-2xl'
          }`}
        >
          {cornerText.trim()}
        </div>
      )}

      <ScreenshotButton
        isCapturing={isCapturing}
        isBusy={isCaptureBusy}
        isLightSurface={isLightSurface}
        onCapture={handleScreenshot}
        onFullscreenError={handleFullscreenError}
      />

      <StudioToastHost
        ref={toastRef}
        hidden={isCapturing}
        isLightSurface={isLightSurface}
      />

      <StudioErrorBoundary onResetSettings={handleRecoverResetSettings}>
        <main
          ref={stageViewportRef}
          aria-label={SCENE_STAGE_LABELS[deferredScene]}
          className={`relative isolate z-0 flex-1 min-h-0 w-full flex flex-col items-center justify-center select-none overflow-hidden ${
            isCapturing || isEdgeBleedScene ? '' : 'studio-stage-clearance'
          }`}
        >
          <div className="relative flex-1 min-h-0 w-full">
            <div className="absolute inset-0 flex items-center justify-center">
              <div
                ref={stageContentRef}
                data-capturing={isCapturing ? 'true' : undefined}
                style={stageFitScaleStyle}
                className={`studio-stage-scaler ${
                  responsiveGrid || responsiveCharismaWave || responsiveHourglass || responsiveScribe
                    ? 'flex items-center justify-center'
                    : SCENE_LAYOUT_CLASSES[deferredScene]
                }`}
              >
                <StageComposition
                  activeScene={deferredScene}
                  nativePhoneScreen={nativePhoneScreen}
                  responsiveGrid={responsiveGrid}
                  responsiveCharismaWave={responsiveCharismaWave}
                  responsiveHourglass={responsiveHourglass}
                  responsiveScribe={responsiveScribe}
                  showBezel={showBezel}
                  bezelFinish={bezelFinish}
                  backgroundTone={backgroundTone}
                  isTransparentBackdrop={isTransparentBackdrop}
                  isCapturing={isCapturing}
                  customUrl={customUrl}
                  reloadNonce={reloadNonce}
                  frameOverrides={frameOverrides}
                  selectedFrameIndex={selectedFrameIndex}
                  onSelectFrame={setSelectedFrameIndex}
                  onAssignAssetId={handleAssignAssetId}
                  onDropFilesOnFrame={handleDropFilesOnFrame}
                  onToggleOverrideFit={handleToggleOverrideFit}
                  onClearOverride={handleClearOverride}
                  onOpenAssetTray={handleOpenAssetTray}
                />
              </div>
            </div>
          </div>
        </main>

        {hasLoadedFreefallControlsRef.current && (
          <Suspense fallback={null}>
            <FreefallControls
              isOpen={isFreefallPanelVisible}
              isLightSurface={isLightSurface}
              activeScene={isDynamic2Scene(activeScene) ? activeScene : lastDynamic2Scene}
              onSelectScene={handleSelectScene}
              onClose={handleCloseFreefallPanel}
            />
          </Suspense>
        )}

        {hasLoadedAssetTrayRef.current && (
          <Suspense fallback={null}>
            <AssetTray
              isOpen={isAssetTrayVisible}
              isLightSurface={isLightSurface}
              assets={assets}
              visibleFrameCount={visibleFrameCount}
              selectedFrameIndex={selectedFrameIndex}
              onAddFiles={addPreparedFiles}
              onAssignAssetToFrame={handleAssignAssetToFrame}
              onAutoFillFrames={handleAutoFillFrames}
              onRemoveAsset={handleRemoveAsset}
              onClearAssets={handleClearAssets}
              onClose={handleCloseAssetTray}
            />
          </Suspense>
        )}

        <StudioControls
          activeTheme={activeTheme}
          activeScene={activeScene}
          backgroundTone={backgroundTone}
          isTransparentBackdrop={isTransparentBackdrop}
          showBezel={showBezel}
          bezelFinish={bezelFinish}
          isLightSurface={isLightSurface}
          isCapturing={isCapturing}
          isMinimized={isMinimized}
          assetCount={assets.length}
          themeMenuOpen={themeMenuOpen}
          assetTrayOpen={assetTrayOpen}
          urlPopoverOpen={urlPopoverOpen}
          cornerTextPopoverOpen={cornerTextPopoverOpen}
          freefallPanelOpen={isFreefallPanelVisible}
          activeMobilePanel={activeMobilePanel}
          customUrl={customUrl}
          cornerText={cornerText}
          cornerTextSize={cornerTextSize}
          cornerTextTone={cornerTextTone}
          scaleResetNonce={scaleResetNonce}
          stageScaleTargetRef={stageContentRef}
          onToggleThemeMenu={handleToggleThemeMenu}
          onCloseThemeMenu={handleCloseThemeMenu}
          onSelectTheme={handleSelectTheme}
          onSelectScene={handleSelectScene}
          onToggleFreefallPanel={handleToggleFreefallPanel}
          onToggleMobilePanel={handleToggleMobilePanel}
          onCloseMobilePanel={handleCloseMobilePanel}
          onToggleTransparentBackdrop={handleToggleTransparentBackdrop}
          onSelectBackgroundTone={handleSelectBackgroundTone}
          onToggleBezel={handleToggleBezel}
          onSelectBezelFinish={handleSelectBezelFinish}
          onToggleAssetTray={handleToggleAssetTray}
          onToggleCornerTextPopover={handleToggleCornerTextPopover}
          onCloseCornerTextPopover={handleCloseCornerTextPopover}
          onChangeCornerText={setCornerText}
          onChangeCornerTextSize={setCornerTextSize}
          onChangeCornerTextTone={setCornerTextTone}
          onClearCornerText={handleClearCornerText}
          onToggleUrlPopover={handleToggleUrlPopover}
          onCloseUrlPopover={handleCloseUrlPopover}
          onApplyCustomUrl={handleApplyCustomUrl}
          onClearCustomUrl={handleClearCustomUrl}
          onResetFrames={handleResetFrames}
          onReloadFrames={handleReloadFrames}
          onToggleMinimized={handleToggleMinimized}
        />
      </StudioErrorBoundary>

      {!isCapturing && isWindowDragOver && (
        <div className="pointer-events-none fixed inset-0 z-[60] bg-black/45 backdrop-blur-xs flex items-center justify-center p-6">
          <div className="rounded-2xl border border-white/25 bg-neutral-950/92 text-white px-6 py-4 shadow-2xl flex items-center gap-3">
            <Upload className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="text-sm font-semibold">
              Drop screenshots to place onto your showcase
            </span>
          </div>
        </div>
      )}

      <SplashScreen hidden={isCapturing} />
    </div>
  );
}

export default App;
