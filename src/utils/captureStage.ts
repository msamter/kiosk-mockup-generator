export type CaptureAspectRatio = '16:9';

export type CaptureOutcome =
  | {
      status: 'saved';
      filename: string;
      aspectRatio: CaptureAspectRatio;
      width: number;
      height: number;
    }
  | { status: 'cancelled' }
  | { status: 'unsupported'; reason: string }
  | { status: 'error'; reason: string };

interface NormalizedRect {
  leftRatio: number;
  topRatio: number;
  rightRatio: number;
  bottomRatio: number;
}

export interface MeasuredCaptureBounds {
  contentBounds: {
    widthRatio: number;
    heightRatio: number;
  } | null;
  preserveBounds: NormalizedRect | null;
  cornerTextBox: NormalizedRect | null;
}

interface CaptureStageOptions {
  aspectRatio: CaptureAspectRatio;
  sceneLabel: string;
  transparentBackground?: boolean;
  backdropEdgeColor?: string;
  contentBounds?: {
    widthRatio: number;
    heightRatio: number;
  } | null;
  preserveBounds?: NormalizedRect | null;
  cornerTextBox?: NormalizedRect | null;
  onMeasureBounds?: () => MeasuredCaptureBounds;
  onHideChrome: () => void;
  onRestoreChrome: () => void;
}

const METADATA_TIMEOUT_MS = 6000;
const MAX_CAPTURE_DPR = 3;
const MAX_EXPORT_WIDTH = 7680;
const MAX_EXPORT_HEIGHT = 4320;

function getCaptureBackingScale(): number {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  return Math.min(dpr, MAX_CAPTURE_DPR);
}

function waitAnimationFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function formatTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `${yyyy}${mm}${dd}-${hh}${min}${ss}`;
}

function applyExteriorTransparentKey(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cornerTextBox?: NormalizedRect | null
): void {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const total = width * height;

  const cornerOffsets = [
    0,
    (width - 1) * 4,
    (height - 1) * width * 4,
    ((height - 1) * width + (width - 1)) * 4,
  ];
  let keyR = 255;
  let keyG = 0;
  let keyB = 255;
  for (const offset of cornerOffsets) {
    const cr = data[offset];
    const cg = data[offset + 1];
    const cb = data[offset + 2];
    if (cr >= 175 && cb >= 175 && Math.min(cr, cb) - cg >= 100) {
      keyR = cr;
      keyG = cg;
      keyB = cb;
      break;
    }
  }
  const keyMagentaSpan = Math.max(120, Math.min(keyR, keyB) - keyG);

  const data32 = new Uint32Array(data.buffer, data.byteOffset, total);
  const state = new Uint8Array(total);
  const queue = new Int32Array(total);
  const boundaryList = new Int32Array(total);
  let head = 0;
  let tail = 0;
  let boundaryCount = 0;
  const minKeySpan = keyMagentaSpan * 0.65;

  const isKeyPixel = (idx: number): boolean => {
    const p = idx << 2;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const dr = r - keyR;
    const dg = g - keyG;
    const db = b - keyB;
    return (
      dr >= -42 &&
      dr <= 42 &&
      db >= -42 &&
      db <= 42 &&
      dg >= -42 &&
      dg <= 42 &&
      (r < b ? r : b) - g >= minKeySpan
    );
  };

  const enqueueIfKey = (idx: number) => {
    if (state[idx] !== 0) return;
    if (isKeyPixel(idx)) {
      state[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    enqueueIfKey(x);
    enqueueIfKey((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    enqueueIfKey(y * width);
    enqueueIfKey(y * width + (width - 1));
  }

  // Also seed any chroma-key pixels inside the Corner Text bounding box so enclosed
  // glyph counters (e.g., O, A, e, 0, 8) become cleanly transparent without touching device frames.
  if (cornerTextBox) {
    const padPx = 8;
    const minX = Math.max(0, Math.floor(cornerTextBox.leftRatio * width) - padPx);
    const maxX = Math.min(width - 1, Math.ceil(cornerTextBox.rightRatio * width) + padPx);
    const minY = Math.max(0, Math.floor(cornerTextBox.topRatio * height) - padPx);
    const maxY = Math.min(height - 1, Math.ceil(cornerTextBox.bottomRatio * height) + padPx);
    for (let y = minY; y <= maxY; y++) {
      const rowOffset = y * width;
      for (let x = minX; x <= maxX; x++) {
        enqueueIfKey(rowOffset + x);
      }
    }
  }

  const visitNeighbor = (neighbor: number) => {
    if (state[neighbor] !== 0) return;
    if (isKeyPixel(neighbor)) {
      state[neighbor] = 1;
      queue[tail++] = neighbor;
    } else {
      state[neighbor] = 2;
      boundaryList[boundaryCount++] = neighbor;
    }
  };

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;

    data32[idx] = 0;

    if (x > 0) visitNeighbor(idx - 1);
    if (x < width - 1) visitNeighbor(idx + 1);
    if (y > 0) visitNeighbor(idx - width);
    if (y < height - 1) visitNeighbor(idx + width);
  }

  const decontaminate = (idx: number) => {
    if (state[idx] === 3) return;
    state[idx] = 3;
    const p = idx << 2;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const magentaExcess = (r < b ? r : b) - g;
    if (magentaExcess <= 10) return;

    const bgFraction = Math.min(1, magentaExcess / keyMagentaSpan);
    const alpha = 1 - bgFraction;
    if (alpha <= 0.04) {
      data32[idx] = 0;
      return;
    }

    const invAlpha = 1 / alpha;
    data[p] = Math.max(0, Math.min(255, Math.round((r - keyR * bgFraction) * invAlpha)));
    data[p + 1] = Math.max(0, Math.min(255, Math.round((g - keyG * bgFraction) * invAlpha)));
    data[p + 2] = Math.max(0, Math.min(255, Math.round((b - keyB * bgFraction) * invAlpha)));
    data[p + 3] = Math.max(0, Math.min(255, Math.round(alpha * 255)));
  };

  for (let bIdx = 0; bIdx < boundaryCount; bIdx++) {
    const i = boundaryList[bIdx];
    decontaminate(i);
    const x = i % width;
    const y = (i - x) / width;
    if (x > 0 && state[i - 1] === 0) decontaminate(i - 1);
    if (x < width - 1 && state[i + 1] === 0) decontaminate(i + 1);
    if (y > 0 && state[i - width] === 0) decontaminate(i - width);
    if (y < height - 1 && state[i + width] === 0) decontaminate(i + width);
  }

  ctx.putImageData(imageData, 0, 0);
}

function frameCanvasToAspectRatio(
  sourceCanvas: HTMLCanvasElement,
  transparentBackground: boolean,
  backdropEdgeColor: string,
  contentBounds?: { widthRatio: number; heightRatio: number } | null,
  preserveBounds?: NormalizedRect | null,
  targetDpr = getCaptureBackingScale(),
  capturedDpr = 1
): HTMLCanvasElement {
  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;
  if (srcW <= 0 || srcH <= 0 || !Number.isFinite(srcW) || !Number.isFinite(srcH)) {
    return sourceCanvas;
  }
  const targetRatio = 16 / 9;
  const srcRatio = srcW / srcH;

  let baseW: number;
  let baseH: number;

  if (Math.abs(srcRatio - targetRatio) < 0.002) {
    baseW = srcW;
    baseH = srcH;
  } else {
    const safePad = Math.round(Math.min(srcW, srcH) * 0.05);
    const stageContentW = contentBounds ? srcW * contentBounds.widthRatio : srcW * 0.78;
    const stageContentH = contentBounds ? srcH * contentBounds.heightRatio : srcH * 0.78;

    let requiredCenteredW = stageContentW + safePad * 2;
    let requiredCenteredH = stageContentH + safePad * 2;

    if (preserveBounds) {
      const edgePad = Math.round(Math.min(srcW, srcH) * 0.015);
      const halfSpanX = Math.max(
        srcW / 2 - preserveBounds.leftRatio * srcW,
        preserveBounds.rightRatio * srcW - srcW / 2
      );
      const halfSpanY = Math.max(
        srcH / 2 - preserveBounds.topRatio * srcH,
        preserveBounds.bottomRatio * srcH - srcH / 2
      );
      requiredCenteredW = Math.max(requiredCenteredW, halfSpanX * 2 + edgePad * 2);
      requiredCenteredH = Math.max(requiredCenteredH, halfSpanY * 2 + edgePad * 2);
    }

    if (srcRatio > targetRatio) {
      const croppedW = Math.round(srcH * targetRatio);
      if (croppedW >= requiredCenteredW) {
        baseW = croppedW;
        baseH = srcH;
      } else {
        baseW = srcW;
        baseH = Math.round(srcW / targetRatio);
      }
    } else {
      const croppedH = Math.round(srcW / targetRatio);
      if (croppedH >= requiredCenteredH) {
        baseW = srcW;
        baseH = croppedH;
      } else {
        baseH = srcH;
        baseW = Math.round(srcH * targetRatio);
      }
    }
  }

  // Keep visual CSS layout dimensions intact while backing dimensions match Math.min(devicePixelRatio || 1, 3)
  // without double-upscaling already-HiDPI tab captures or blurring native pixels.
  const safeCapturedDpr = Number.isFinite(capturedDpr) && capturedDpr > 0 ? capturedDpr : 1;
  const cssW = Math.max(1, Math.round(baseW / safeCapturedDpr));
  const cssH = Math.max(1, Math.round(baseH / safeCapturedDpr));
  const desiredBackingW = Math.max(baseW, Math.round(cssW * targetDpr));
  const desiredBackingH = Math.max(baseH, Math.round(cssH * targetDpr));
  const requestedScale = Math.min(desiredBackingW / baseW, desiredBackingH / baseH);

  // Clamp multiplier to keep exported canvas within safe 8K browser memory limits
  const maxSafeMultiplier = Math.min(
    requestedScale,
    MAX_EXPORT_WIDTH / Math.max(1, baseW),
    MAX_EXPORT_HEIGHT / Math.max(1, baseH)
  );
  const scale = Number.isFinite(maxSafeMultiplier) && maxSafeMultiplier > 1 ? maxSafeMultiplier : 1;

  if (baseW === srcW && baseH === srcH && scale === 1) {
    sourceCanvas.style.width = `${cssW}px`;
    sourceCanvas.style.height = `${cssH}px`;
    return sourceCanvas;
  }

  const outW = Math.round(baseW * scale);
  const outH = Math.round(baseH * scale);

  const output = document.createElement('canvas');
  output.width = outW;
  output.height = outH;
  output.style.width = `${cssW}px`;
  output.style.height = `${cssH}px`;

  const outCtx = output.getContext('2d');
  if (!outCtx) return sourceCanvas;

  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';

  if (!transparentBackground) {
    outCtx.fillStyle = backdropEdgeColor;
    outCtx.fillRect(0, 0, outW, outH);
  }

  const drawW = Math.round(srcW * scale);
  const drawH = Math.round(srcH * scale);
  const dx = Math.round((outW - drawW) / 2);
  const dy = Math.round((outH - drawH) / 2);
  outCtx.drawImage(sourceCanvas, dx, dy, drawW, drawH);

  return output;
}

function exportCanvasAsPng(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const triggerDownload = (href: string) => {
      const link = document.createElement('a');
      link.href = href;
      link.download = filename;
      document.body.appendChild(link);
      try {
        link.click();
      } finally {
        if (link.parentNode) {
          link.parentNode.removeChild(link);
        }
      }
    };

    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Failed to encode PNG screenshot.'));
          return;
        }
        const blobUrl = URL.createObjectURL(blob);
        try {
          triggerDownload(blobUrl);
          window.setTimeout(() => {
            try {
              URL.revokeObjectURL(blobUrl);
            } catch {
              // Ignore revocation errors cleanly
            }
          }, 15000);
          resolve();
        } catch (err) {
          try {
            URL.revokeObjectURL(blobUrl);
          } catch {
            // Ignore revocation errors cleanly
          }
          reject(err instanceof Error ? err : new Error('Failed to download PNG screenshot.'));
        }
      }, 'image/png');
      return;
    }

    try {
      const dataUrl = canvas.toDataURL('image/png');
      triggerDownload(dataUrl);
      resolve();
    } catch (err) {
      reject(err instanceof Error ? err : new Error('Failed to encode PNG screenshot.'));
    }
  });
}

export async function captureCleanShowcase({
  aspectRatio,
  sceneLabel,
  transparentBackground = false,
  backdropEdgeColor = '#070707',
  contentBounds = null,
  preserveBounds = null,
  cornerTextBox = null,
  onMeasureBounds,
  onHideChrome,
  onRestoreChrome,
}: CaptureStageOptions): Promise<CaptureOutcome> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getDisplayMedia !== 'function'
  ) {
    return {
      status: 'unsupported',
      reason: 'Screen capture is not supported in this browser. Use your OS screenshot shortcut.',
    };
  }

  let stream: MediaStream | null = null;
  let videoEl: HTMLVideoElement | null = null;
  let rawCanvas: HTMLCanvasElement | null = null;
  let finalCanvas: HTMLCanvasElement | null = null;
  let chromeHidden = false;

  const safeRestore = () => {
    if (chromeHidden) {
      chromeHidden = false;
      onRestoreChrome();
    }
  };

  const releaseMedia = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      stream = null;
    }
    if (videoEl) {
      videoEl.pause();
      videoEl.srcObject = null;
      videoEl = null;
    }
  };

  const releaseCanvases = () => {
    if (finalCanvas && finalCanvas !== rawCanvas) {
      finalCanvas.width = 0;
      finalCanvas.height = 0;
    }
    if (rawCanvas) {
      rawCanvas.width = 0;
      rawCanvas.height = 0;
    }
    finalCanvas = null;
    rawCanvas = null;
  };

  try {
    const constraints = {
      video: {
        displaySurface: 'browser',
        cursor: 'never',
      },
      audio: false,
      preferCurrentTab: true,
      selfBrowserSurface: 'include',
    } as DisplayMediaStreamOptions;

    stream = await navigator.mediaDevices.getDisplayMedia(constraints);

    chromeHidden = true;
    onHideChrome();

    await waitAnimationFrame();
    await waitAnimationFrame();
    await waitMs(180);

    const measured = onMeasureBounds?.();
    const effectiveContentBounds = measured ? measured.contentBounds : contentBounds;
    const effectivePreserveBounds = measured ? measured.preserveBounds : preserveBounds;
    const effectiveCornerTextBox = measured ? measured.cornerTextBox : cornerTextBox;

    videoEl = document.createElement('video');
    videoEl.muted = true;
    videoEl.playsInline = true;

    const activeTrack = stream.getVideoTracks()[0];
    const targetVideo = videoEl;
    const activeStream = stream;

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        window.clearTimeout(timeoutId);
        targetVideo.onloadedmetadata = null;
        targetVideo.onerror = null;
        activeTrack?.removeEventListener('ended', handleEnded);
      };

      const finish = (err?: Error) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (err) reject(err);
        else resolve();
      };

      const handleEnded = () => finish(new Error('Screen capture stream ended unexpectedly.'));
      const timeoutId = window.setTimeout(
        () => finish(new Error('Timed out waiting for screen capture frame.')),
        METADATA_TIMEOUT_MS
      );

      activeTrack?.addEventListener('ended', handleEnded, { once: true });
      targetVideo.onloadedmetadata = () => finish();
      targetVideo.onerror = () => finish(new Error('Failed to read captured stream'));

      targetVideo.srcObject = activeStream;
      if (targetVideo.readyState >= 1 && targetVideo.videoWidth > 0) {
        finish();
      }
    });

    await videoEl.play();

    await waitAnimationFrame();
    await waitMs(50);

    const width = videoEl.videoWidth;
    const height = videoEl.videoHeight;

    if (!width || !height) {
      throw new Error('Captured frame returned empty dimensions.');
    }

    const cssViewportW = typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : width;
    const cssViewportH = typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerHeight : height;
    const backingDpr = getCaptureBackingScale();
    const tabAspect = cssViewportW / cssViewportH;
    const streamAspect = width / height;
    const matchesCurrentTab = Math.abs(streamAspect - tabAspect) / Math.max(0.01, tabAspect) <= 0.15;
    const capturedDpr = matchesCurrentTab ? Math.max(1, width / cssViewportW) : backingDpr;

    rawCanvas = document.createElement('canvas');
    rawCanvas.width = width;
    rawCanvas.height = height;
    rawCanvas.style.width = `${Math.round(width / capturedDpr)}px`;
    rawCanvas.style.height = `${Math.round(height / capturedDpr)}px`;

    const ctx = rawCanvas.getContext('2d', { willReadFrequently: transparentBackground });
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(videoEl, 0, 0, width, height);

    releaseMedia();
    safeRestore();

    if (transparentBackground) {
      applyExteriorTransparentKey(
        ctx,
        width,
        height,
        matchesCurrentTab ? effectiveCornerTextBox : null
      );
    }

    finalCanvas = frameCanvasToAspectRatio(
      rawCanvas,
      transparentBackground,
      backdropEdgeColor,
      matchesCurrentTab ? effectiveContentBounds : null,
      matchesCurrentTab ? effectivePreserveBounds : null,
      backingDpr,
      capturedDpr
    );

    const outWidth = finalCanvas.width;
    const outHeight = finalCanvas.height;
    const alphaTag = transparentBackground ? '-transparent' : '';
    const filename = `showcase-${sceneLabel.toLowerCase()}-16x9${alphaTag}-${formatTimestamp(new Date())}.png`;

    await exportCanvasAsPng(finalCanvas, filename);

    return { status: 'saved', filename, aspectRatio, width: outWidth, height: outHeight };
  } catch (err: unknown) {
    if (err instanceof DOMException) {
      if (err.name === 'NotAllowedError' || err.name === 'AbortError') {
        return { status: 'cancelled' };
      }
      if (err.name === 'NotSupportedError' || err.name === 'SecurityError') {
        return {
          status: 'unsupported',
          reason:
            'Browser tab capture was blocked here. Try opening in a top-level tab or using your OS screenshot tool.',
        };
      }
    }

    return {
      status: 'error',
      reason: 'Could not capture the screen. Please try again or use your OS screenshot tool.',
    };
  } finally {
    releaseMedia();
    releaseCanvases();
    safeRestore();
  }
}
