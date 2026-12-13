import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  RotateCw,
  Upload,
  X,
} from 'lucide-react';
import { useIframeStatus } from '../hooks/useIframeStatus';
import { FrameOverride, captureDataTransferSnapshot } from '../types/assets';
import {
  Dynamic2SceneId,
  FreefallRotation,
  getDynamic2Colorway,
} from '../types/studio';
import {
  setFreefallInteracting,
  setFreefallRotation,
  useFreefallInteracting,
  useFreefallRotation,
} from '../utils/freefallStore';
import { createScreenCanvasTexture, ScreenCanvasTextureController } from '../three/screenTexture';
import {
  SmartphoneModelHandle,
  applyBezelVisibility,
  applyColorwayVariant,
  bindScreenTextureToModel,
  buildProceduralSmartphoneScene,
  disposeObject3D,
} from '../three/smartphoneModel';
import {
  OVERLAY_BASE_STYLE,
  OVERLAY_GLARE_STYLE,
  OVERLAY_SCREEN_HEIGHT,
  OVERLAY_SCREEN_RADIUS,
  OVERLAY_SCREEN_WIDTH,
  WebGLErrorBoundary,
  createSoftContactShadowPlane,
  createStudioEnvironment,
  createStudioLightingRig,
  detectSoftwareWebGL,
  projectPhoneScreenToContainer,
} from '../three/studioSceneUtils';

const STAGE_WIDTH = 920;
const STAGE_HEIGHT = 960;
const DEG_TO_RAD = Math.PI / 180;

function wrapAngleDeg(deg: number): number {
  let wrapped = Math.round(deg) % 360;
  if (wrapped > 180) wrapped -= 360;
  if (wrapped < -180) wrapped += 360;
  return wrapped === 0 ? 0 : wrapped;
}

export interface Dynamic2StageProps {
  scene: Dynamic2SceneId;
  showBezel: boolean;
  backgroundTone: number;
  isTransparentBackdrop: boolean;
  isCapturing: boolean;
  customUrl: string | null;
  reloadNonce: number;
  frameOverrides: Record<number, FrameOverride>;
  onSelectFrame: (frameIndex: number) => void;
  onAssignAssetId: (frameIndex: number, assetId: string) => void;
  onDropFilesOnFrame: (frameIndex: number, files: File[], rejectedCount: number) => void;
  onToggleOverrideFit: (frameIndex: number) => void;
  onClearOverride: (frameIndex: number) => void;
  onOpenAssetTray: () => void;
}

const Dynamic2CanvasStage: React.FC<Dynamic2StageProps> = React.memo(
  ({
    scene,
    showBezel,
    backgroundTone,
    isTransparentBackdrop,
    isCapturing,
    customUrl,
    reloadNonce,
    frameOverrides,
    onSelectFrame,
    onAssignAssetId,
    onDropFilesOnFrame,
    onToggleOverrideFit,
    onClearOverride,
    onOpenAssetTray,
  }) => {
    const rotation = useFreefallRotation();
    const isInteracting = useFreefallInteracting();
    const activeColorway = getDynamic2Colorway(scene);
    const activeOverride = frameOverrides[1];
    const effectiveIframeSrc = !activeOverride && customUrl ? customUrl : null;
    const hasProjectedScreen = Boolean(activeOverride || effectiveIframeSrc);
    const isLightSurface = isTransparentBackdrop ? true : backgroundTone >= 52;

    const {
      iframeLoading,
      iframeBlocked,
      localReload,
      handleIframeLoad,
      handleIframeError,
      triggerLocalReload,
    } = useIframeStatus(effectiveIframeSrc, reloadNonce);
    const iframeKey = `${effectiveIframeSrc ?? 'none'}-${reloadNonce}-${localReload}`;

    const canvasMountRef = useRef<HTMLDivElement | null>(null);
    const screenOverlayRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);
    const [rendererEpoch, setRendererEpoch] = useState(0);
    const [isStageDragOver, setIsStageDragOver] = useState(false);
    const [isGlobalDragActive, setIsGlobalDragActive] = useState(false);

    // Refs accessed inside the WebGL engine without tearing down the renderer
    const targetRotRadRef = useRef({
      x: rotation.x * DEG_TO_RAD,
      y: rotation.y * DEG_TO_RAD,
      z: rotation.z * DEG_TO_RAD,
    });
    const currentRotRadRef = useRef({
      x: rotation.x * DEG_TO_RAD,
      y: rotation.y * DEG_TO_RAD,
      z: rotation.z * DEG_TO_RAD,
    });
    const rotationDegRef = useRef(rotation);
    rotationDegRef.current = rotation;

    const isInteractingRef = useRef(isInteracting);
    isInteractingRef.current = isInteracting;
    const isCapturingRef = useRef(isCapturing);
    isCapturingRef.current = isCapturing;
    const activeColorwayRef = useRef(activeColorway);
    activeColorwayRef.current = activeColorway;
    const showBezelRef = useRef(showBezel);
    showBezelRef.current = showBezel;
    const isLightSurfaceRef = useRef(isLightSurface);
    isLightSurfaceRef.current = isLightSurface;
    const isTransparentBackdropRef = useRef(isTransparentBackdrop);
    isTransparentBackdropRef.current = isTransparentBackdrop;

    // Three.js imperative engine handles
    const engineRef = useRef<{
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      renderer: THREE.WebGLRenderer;
      phonePivot: THREE.Group;
      modelHandle: SmartphoneModelHandle | null;
      screenController: ScreenCanvasTextureController;
      contactShadowMesh: THREE.Mesh;
      requestRender: () => void;
      syncScreenOverlay: () => void;
      isSoftwareGl: boolean;
    } | null>(null);

    const dragCleanupRef = useRef<(() => void) | null>(null);
    const suppressNextClickRef = useRef(false);
    const suppressClickTimerRef = useRef<number | null>(null);

    // Initialize Three.js WebGLRenderer, RoomEnvironment, Studio Lighting, and procedural model once
    useEffect(() => {
      const mountEl = canvasMountRef.current;
      if (!mountEl) return;

      const isSoftwareGl = detectSoftwareWebGL();
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: true,
        });
      } catch {
        setContextLost(true);
        return;
      }

      const getTargetDpr = () =>
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 3);

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.setPixelRatio(getTargetDpr());
      renderer.setSize(STAGE_WIDTH, STAGE_HEIGHT, false);
      renderer.setClearColor(0x000000, 0);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const canvas = renderer.domElement;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      mountEl.appendChild(canvas);

      const threeScene = new THREE.Scene();

      // Mandatory zero-dependency procedural studio environment map (RoomEnvironment + PMREM)
      const envRT = createStudioEnvironment(renderer, threeScene, isLightSurfaceRef.current);

      // Studio Portrait Camera (calibrated focal length for minimal perspective distortion)
      const camera = new THREE.PerspectiveCamera(34, STAGE_WIDTH / STAGE_HEIGHT, 0.1, 40);
      camera.position.set(0, 0, 6.95);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld(true);

      const disposableLights = createStudioLightingRig(threeScene, isSoftwareGl);

      // Grounding Contact Shadow Plane
      const { mesh: contactShadowMesh, texture: contactShadowTex } =
        createSoftContactShadowPlane();
      threeScene.add(contactShadowMesh);

      // Interactive 3D Phone Pivot Group (ZXY Euler order matches Freefall CSS rotation feel)
      const phonePivot = new THREE.Group();
      phonePivot.name = 'Dynamic2_Phone_Pivot';
      phonePivot.rotation.order = 'ZXY';
      threeScene.add(phonePivot);

      // High-DPI sRGB Screen Artwork Texture Controller
      const maxAnisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
      const screenController = createScreenCanvasTexture(maxAnisotropy, isSoftwareGl);

      // Build zero-404 procedural flagship smartphone model
      const proceduralHandle = buildProceduralSmartphoneScene();
      applyColorwayVariant(proceduralHandle, activeColorwayRef.current);
      applyBezelVisibility(proceduralHandle, showBezelRef.current);
      bindScreenTextureToModel(proceduralHandle, screenController.texture);
      phonePivot.add(proceduralHandle.root);

      const syncScreenOverlay = () => {
        const overlayEl = screenOverlayRef.current;
        if (!overlayEl) return;

        const projection = projectPhoneScreenToContainer(
          phonePivot,
          camera,
          STAGE_WIDTH,
          STAGE_HEIGHT
        );
        if (!projection.visible) {
          overlayEl.dataset.projected = 'false';
          return;
        }

        overlayEl.style.transform = projection.matrix3d;
        overlayEl.dataset.projected = 'true';
      };

      let frameId = 0;
      let syncTimerId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let lastFrameTime = performance.now();
      let disposed = false;

      const prefersReducedMotion = () =>
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          syncTimerId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED;
          if (state === gl.UNSIGNALED) {
            syncTimerId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            syncTimerId = window.setTimeout(cb, 80);
          }
        };
        syncTimerId = window.setTimeout(poll, 5);
      };

      const requestRender = () => {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame((now) => {
          if (disposed) return;
          renderDirty = false;

          const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
          lastFrameTime = now;

          const target = targetRotRadRef.current;
          const current = currentRotRadRef.current;
          const instantSnap =
            isSoftwareGl || isCapturingRef.current || prefersReducedMotion();

          let stillDamping = false;
          if (instantSnap) {
            current.x = target.x;
            current.y = target.y;
            current.z = target.z;
          } else {
            const lambda = isInteractingRef.current ? 24 : 11;
            current.x = THREE.MathUtils.damp(current.x, target.x, lambda, dt);
            current.y = THREE.MathUtils.damp(current.y, target.y, lambda, dt);
            current.z = THREE.MathUtils.damp(current.z, target.z, lambda, dt);

            const maxDiff = Math.max(
              Math.abs(target.x - current.x),
              Math.abs(target.y - current.y),
              Math.abs(target.z - current.z)
            );
            if (maxDiff > 0.0008) {
              stillDamping = true;
            } else {
              current.x = target.x;
              current.y = target.y;
              current.z = target.z;
            }
          }

          phonePivot.rotation.set(current.x, current.y, current.z);
          syncScreenOverlay();

          // Hide contact shadow during transparent PNG chroma-key capture for razor-clean cutout edges
          contactShadowMesh.visible = !(
            isTransparentBackdropRef.current && isCapturingRef.current
          );
          if (contactShadowMesh.visible) {
            const mat = contactShadowMesh.material as THREE.MeshBasicMaterial;
            mat.opacity = isLightSurfaceRef.current ? 0.34 : 0.56;
          }

          renderer.render(threeScene, camera);

          const done = () => {
            if (disposed) return;
            renderBusy = false;
            if (renderDirty || stillDamping) {
              requestRender();
            }
          };

          if (isSoftwareGl) {
            afterDraw(done);
          } else {
            done();
          }
        });
      };

      const handleContextLost = (event: Event) => {
        event.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
        requestRender();
      };
      const handlePixelRatioResize = () => {
        screenController.syncDpr();
        const nextDpr = getTargetDpr();
        if (renderer.getPixelRatio() !== nextDpr) {
          renderer.setPixelRatio(nextDpr);
          renderer.setSize(STAGE_WIDTH, STAGE_HEIGHT, false);
          requestRender();
        }
      };
      canvas.addEventListener('webglcontextlost', handleContextLost, false);
      canvas.addEventListener('webglcontextrestored', handleContextRestored, false);
      window.addEventListener('resize', handlePixelRatioResize, { passive: true });

      engineRef.current = {
        scene: threeScene,
        camera,
        renderer,
        phonePivot,
        modelHandle: proceduralHandle,
        screenController,
        contactShadowMesh,
        requestRender,
        syncScreenOverlay,
        isSoftwareGl,
      };

      // Pre-warm shaders on hardware GPU
      if (!isSoftwareGl) {
        renderer.compile(threeScene, camera);
      }

      phonePivot.rotation.set(
        currentRotRadRef.current.x,
        currentRotRadRef.current.y,
        currentRotRadRef.current.z
      );
      syncScreenOverlay();
      requestRender();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        window.clearTimeout(syncTimerId);
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        canvas.removeEventListener('webglcontextrestored', handleContextRestored);
        window.removeEventListener('resize', handlePixelRatioResize);

        if (engineRef.current?.modelHandle) {
          phonePivot.remove(engineRef.current.modelHandle.root);
          disposeObject3D(engineRef.current.modelHandle.root, screenController.texture);
          engineRef.current.modelHandle = null;
        }

        screenController.dispose();
        disposableLights.forEach((light) => light.dispose());
        contactShadowMesh.geometry.dispose();
        (contactShadowMesh.material as THREE.Material).dispose();
        contactShadowTex.dispose();
        envRT.dispose();
        threeScene.environment = null;
        renderer.dispose();

        if (canvas.parentElement === mountEl) {
          mountEl.removeChild(canvas);
        }
        engineRef.current = null;
      };
    }, [rendererEpoch]);

    // Sync target X, Y, Z rotation smoothly
    useEffect(() => {
      targetRotRadRef.current = {
        x: rotation.x * DEG_TO_RAD,
        y: rotation.y * DEG_TO_RAD,
        z: rotation.z * DEG_TO_RAD,
      };
      engineRef.current?.requestRender();
    }, [rotation.x, rotation.y, rotation.z]);

    // Sync colorway variant (`Grey`, `Orange`, `Blue`), bezel toggle, and surface lighting
    useEffect(() => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.scene.environmentIntensity = isLightSurface ? 0.96 : 0.84;
      if (engine.modelHandle) {
        applyColorwayVariant(engine.modelHandle, activeColorway);
        applyBezelVisibility(engine.modelHandle, showBezel);
      }
      engine.requestRender();
    }, [activeColorway, showBezel, isLightSurface, isTransparentBackdrop, isCapturing]);

    // Align DOM overlay synchronously before paint whenever mounted or toggled
    useLayoutEffect(() => {
      engineRef.current?.syncScreenOverlay();
    }, [hasProjectedScreen, contextLost]);

    // Sync dynamic screen artwork texture onto the Display material
    useEffect(() => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.syncScreenOverlay();
      engine.screenController.update({
        override: activeOverride,
        customUrl,
        colorway: activeColorway,
        isCapturing,
        flipY: true,
        onTextureUpdated: engine.requestRender,
      });
    }, [activeOverride, customUrl, activeColorway, isCapturing, hasProjectedScreen, rendererEpoch]);

    // Disable iframe pointer-events while any asset or file drag is active so drops land on the 3D stage
    useEffect(() => {
      const handleDragStartOrEnter = () => {
        if (effectiveIframeSrc) setIsGlobalDragActive(true);
      };
      const handleDragLeave = (event: DragEvent) => {
        if (
          event.relatedTarget === null ||
          event.clientX <= 0 ||
          event.clientY <= 0 ||
          event.clientX >= window.innerWidth ||
          event.clientY >= window.innerHeight
        ) {
          setIsGlobalDragActive(false);
          setIsStageDragOver(false);
        }
      };
      const handleDragEndOrDrop = () => {
        setIsGlobalDragActive(false);
        setIsStageDragOver(false);
      };

      window.addEventListener('dragstart', handleDragStartOrEnter);
      window.addEventListener('dragenter', handleDragStartOrEnter);
      window.addEventListener('dragleave', handleDragLeave);
      window.addEventListener('dragend', handleDragEndOrDrop);
      window.addEventListener('drop', handleDragEndOrDrop);
      window.addEventListener('blur', handleDragEndOrDrop);
      return () => {
        window.removeEventListener('dragstart', handleDragStartOrEnter);
        window.removeEventListener('dragenter', handleDragStartOrEnter);
        window.removeEventListener('dragleave', handleDragLeave);
        window.removeEventListener('dragend', handleDragEndOrDrop);
        window.removeEventListener('drop', handleDragEndOrDrop);
        window.removeEventListener('blur', handleDragEndOrDrop);
      };
    }, [effectiveIframeSrc]);

    // Cleanup drag listeners & timers on unmount or capture start
    useEffect(() => {
      return () => {
        dragCleanupRef.current?.();
        dragCleanupRef.current = null;
        suppressNextClickRef.current = false;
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
      suppressNextClickRef.current = false;
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
        suppressClickTimerRef.current = null;
      }
    }, [isCapturing]);

    const handleStagePointerDown = useCallback(
      (event: React.PointerEvent<HTMLDivElement>) => {
        if (isCapturing) return;
        if (event.button !== 0 && event.pointerType === 'mouse') return;

        const target = event.target as HTMLElement | null;
        if (target?.closest('button, a, input, textarea, select')) {
          return;
        }

        const startX = event.clientX;
        const startY = event.clientY;
        const startRot = rotationDegRef.current;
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
                x: wrapAngleDeg(startRot.x + dy * 0.45),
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

    const handleStageClick = useCallback(
      (event: React.MouseEvent<HTMLDivElement>) => {
        if (isCapturing) return;
        if (suppressNextClickRef.current) {
          suppressNextClickRef.current = false;
          if (suppressClickTimerRef.current !== null) {
            window.clearTimeout(suppressClickTimerRef.current);
            suppressClickTimerRef.current = null;
          }
          return;
        }
        const target = event.target as HTMLElement | null;
        if (target?.closest('button, a, input')) return;
        onSelectFrame(1);
        if (!activeOverride && !effectiveIframeSrc) {
          onOpenAssetTray();
        }
      },
      [isCapturing, activeOverride, effectiveIframeSrc, onOpenAssetTray, onSelectFrame]
    );

    // Drag & drop directly onto 3D stage (supports Asset Tray items and screenshot images)
    const handleDragOver = useCallback(
      (event: React.DragEvent<HTMLDivElement>) => {
        if (isCapturing) return;
        const types = Array.from(event.dataTransfer?.types ?? []);
        if (
          types.includes('application/x-studio-asset-id') ||
          types.includes('Files')
        ) {
          event.preventDefault();
          event.stopPropagation();
          setIsStageDragOver(true);
        }
      },
      [isCapturing]
    );

    const handleDragLeave = useCallback(() => {
      setIsStageDragOver(false);
    }, []);

    const handleDrop = useCallback(
      async (event: React.DragEvent<HTMLDivElement>) => {
        setIsStageDragOver(false);
        if (isCapturing) return;

        const assetId = event.dataTransfer.getData('application/x-studio-asset-id');
        if (assetId) {
          event.preventDefault();
          event.stopPropagation();
          onAssignAssetId(1, assetId);
          return;
        }

        const droppedFiles = Array.from(event.dataTransfer.files ?? []);
        if (droppedFiles.length > 0) {
          event.preventDefault();
          event.stopPropagation();
          try {
            const snapshot = captureDataTransferSnapshot(event.dataTransfer);
            const { extractImageFilesFromSnapshot } = await import('../utils/assetFiles');
            const { files, rejectedCount } = await extractImageFilesFromSnapshot(snapshot);
            if (files.length > 0 || rejectedCount > 0) {
              onDropFilesOnFrame(1, files, rejectedCount);
            }
          } catch {
            // Ignore malformed drops cleanly
          }
        }
      },
      [isCapturing, onAssignAssetId, onDropFilesOnFrame]
    );

    const allowIframeInteraction =
      Boolean(effectiveIframeSrc) &&
      !isInteracting &&
      !isStageDragOver &&
      !isGlobalDragActive &&
      !isCapturing;

    return (
      <div
        onPointerDown={handleStagePointerDown}
        onClick={handleStageClick}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative flex items-center justify-center w-[920px] h-[960px] select-none touch-none ${
          isCapturing ? '' : isInteracting ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* Isolated WebGL canvas mount container */}
        <div ref={canvasMountRef} className="relative w-full h-full" />

        {/* 3D-Projected Screen Layer (renders live URL iframe or full-res image/GIF locked to the 3D OLED plane) */}
        {hasProjectedScreen && !contextLost && (
          <div
            ref={screenOverlayRef}
            style={OVERLAY_BASE_STYLE}
            className={`studio-screen-surface studio-edge-aa absolute top-0 left-0 z-10 overflow-hidden bg-[#0a0a0c] ${
              isInteracting ? 'will-change-transform' : ''
            } opacity-0 invisible data-[projected=true]:opacity-100 data-[projected=true]:visible ${
              allowIframeInteraction ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            {activeOverride ? (
              <div className="w-full h-full flex items-center justify-center overflow-hidden bg-[#0a0a0c]">
                <img
                  src={activeOverride.objectUrl}
                  alt={activeOverride.name}
                  width={activeOverride.fit === 'cover' ? OVERLAY_SCREEN_WIDTH : undefined}
                  height={activeOverride.fit === 'cover' ? OVERLAY_SCREEN_HEIGHT : undefined}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  draggable={false}
                  className={
                    activeOverride.fit === 'contain'
                      ? 'block max-w-full max-h-full w-auto h-auto object-contain object-center pointer-events-none select-none'
                      : 'block w-full h-full object-cover object-center pointer-events-none select-none'
                  }
                />
              </div>
            ) : effectiveIframeSrc ? (
              <div className="relative w-full h-full overflow-hidden bg-[#0a0a0c]">
                <iframe
                  key={iframeKey}
                  src={effectiveIframeSrc}
                  title="Dynamic 3D mobile preview frame 1"
                  width={OVERLAY_SCREEN_WIDTH}
                  height={OVERLAY_SCREEN_HEIGHT}
                  onLoad={handleIframeLoad}
                  onError={handleIframeError}
                  referrerPolicy="no-referrer"
                  style={{
                    colorScheme: 'dark',
                    width: `${OVERLAY_SCREEN_WIDTH}px`,
                    height: `${OVERLAY_SCREEN_HEIGHT}px`,
                  }}
                  className={`block w-full h-full max-w-full max-h-full border-0 bg-[#0a0a0c] overflow-hidden ${
                    allowIframeInteraction ? 'pointer-events-auto' : 'pointer-events-none'
                  }`}
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
                />

                {!isCapturing && iframeLoading && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-[#0a0a0c]/88 text-neutral-200 pointer-events-none">
                    <Loader2 className="w-5 h-5 shrink-0 animate-spin text-neutral-300" aria-hidden="true" />
                    <span className="text-xs font-medium tracking-tight">Loading preview…</span>
                  </div>
                )}

                {!isCapturing && iframeBlocked && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 px-7 text-center bg-[#0a0a0c]/95 text-neutral-100 pointer-events-auto">
                    <p className="text-xs font-semibold tracking-tight text-white">
                      Preview may be blocked by this site
                    </p>
                    <p className="text-[11px] leading-relaxed text-neutral-300">
                      Some websites restrict embedding inside frames. You can retry or open the site
                      directly.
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
                        <span>Open tab</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            {/* Subtle studio OLED glass glare */}
            <div
              aria-hidden="true"
              style={OVERLAY_GLARE_STYLE}
              className="pointer-events-none absolute inset-0 z-20"
            />

            {/* Vector-precision inner screen hairline matching concentric 3D bezel opening */}
            <svg
              aria-hidden="true"
              viewBox={`0 0 ${OVERLAY_SCREEN_WIDTH} ${OVERLAY_SCREEN_HEIGHT}`}
              shapeRendering="geometricPrecision"
              className="pointer-events-none absolute inset-0 z-20 w-full h-full"
            >
              <rect
                x="0.5"
                y="0.5"
                width={OVERLAY_SCREEN_WIDTH - 1}
                height={OVERLAY_SCREEN_HEIGHT - 1}
                rx={Math.max(0, OVERLAY_SCREEN_RADIUS - 0.5)}
                ry={Math.max(0, OVERLAY_SCREEN_RADIUS - 0.5)}
                fill="none"
                stroke="rgba(255, 255, 255, 0.08)"
                strokeWidth="1"
              />
            </svg>

            {/* Anti-aliased geometricPrecision Dynamic Island pill aligned to smartphoneModel.ts */}
            {showBezel && (
              <svg
                aria-hidden="true"
                width="90"
                height="26"
                viewBox="0 0 90 26"
                shapeRendering="geometricPrecision"
                className="pointer-events-none absolute top-[21px] left-1/2 -translate-x-1/2 z-30 block overflow-visible"
              >
                <rect
                  x="0.5"
                  y="0.5"
                  width="89"
                  height="25"
                  rx="12.5"
                  ry="12.5"
                  fill="#020203"
                  stroke="rgba(255, 255, 255, 0.08)"
                  strokeWidth="0.9"
                />
                <circle cx="75" cy="13" r="5" fill="#0d1526" stroke="rgba(255, 255, 255, 0.12)" strokeWidth="0.8" />
                <circle cx="73.5" cy="11.5" r="1.6" fill="rgba(136, 168, 255, 0.48)" />
              </svg>
            )}
          </div>
        )}

        {/* Screen artwork quick controls (hidden during capture or active drag) */}
        {!isCapturing && activeOverride && !isInteracting && (
          <div className="absolute top-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 rounded-full border px-2 py-1 shadow-lg bg-[#1a1a1e]/94 border-white/14 text-neutral-100">
            <span className="text-[11px] font-medium max-w-[160px] truncate px-1.5 text-neutral-300">
              {activeOverride.name}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleOverrideFit(1);
              }}
              aria-label={
                activeOverride.fit === 'cover'
                  ? 'Switch screen fit to contain'
                  : 'Switch screen fit to cover'
              }
              title={
                activeOverride.fit === 'cover'
                  ? 'Fit: Cover (click for Contain)'
                  : 'Fit: Contain (click for Cover)'
              }
              className="relative before:content-[''] before:absolute before:-inset-1.5 inline-flex items-center justify-center w-7 h-7 rounded-full hover:bg-white/14 transition-colors studio-focus-ring"
            >
              {activeOverride.fit === 'cover' ? (
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClearOverride(1);
              }}
              aria-label="Clear screen artwork"
              title="Clear screen artwork"
              className="relative before:content-[''] before:absolute before:-inset-1.5 inline-flex items-center justify-center w-7 h-7 rounded-full hover:bg-white/14 transition-colors studio-focus-ring"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Drag-over feedback */}
        {!isCapturing && isStageDragOver && (
          <div className="pointer-events-none absolute inset-12 z-20 rounded-[36px] border-2 border-dashed border-white/40 bg-black/35 flex items-center justify-center">
            <div className="rounded-full bg-[#1a1a1e]/96 border border-white/15 text-white px-5 py-2.5 flex items-center gap-2 text-xs font-semibold shadow-2xl">
              <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Drop screenshot to place on screen</span>
            </div>
          </div>
        )}

        {/* WebGL context-lost fallback */}
        {contextLost && (
          <div className="absolute inset-0 z-30 flex items-center justify-center">
            <div
              className={`max-w-sm rounded-[24px] border p-6 text-center shadow-2xl ${
                isLightSurface
                  ? 'bg-[#f8f8fa] border-black/12 text-neutral-900'
                  : 'bg-[#1c1c20] border-white/14 text-neutral-100'
              }`}
            >
              <p className="text-sm font-semibold tracking-tight">WebGL Context Lost</p>
              <p className="mt-1.5 text-xs opacity-75">
                Graphics acceleration was interrupted. Reset to re-initialize the 3D scene.
              </p>
              <button
                type="button"
                onClick={() => {
                  setContextLost(false);
                  setRendererEpoch((prev) => prev + 1);
                }}
                className="mt-4 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-full text-xs font-semibold bg-neutral-900 text-white studio-focus-ring"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reload 3D Stage</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }
);

Dynamic2CanvasStage.displayName = 'Dynamic2CanvasStage';

export const Dynamic2Stage: React.FC<Dynamic2StageProps> = React.memo((props) => {
  const isLightSurface = props.isTransparentBackdrop ? true : props.backgroundTone >= 52;
  return (
    <WebGLErrorBoundary isLightSurface={isLightSurface}>
      <Dynamic2CanvasStage {...props} />
    </WebGLErrorBoundary>
  );
});

Dynamic2Stage.displayName = 'Dynamic2Stage';
