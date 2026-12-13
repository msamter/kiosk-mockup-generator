import * as THREE from 'three';
import { FrameOverride } from '../types/assets';
import { PHONE_SCREEN_DIMS, SmartphoneVariantId } from './smartphoneModel';

export interface ScreenTextureUpdateParams {
  override: FrameOverride | undefined;
  customUrl: string | null;
  colorway: SmartphoneVariantId;
  isCapturing: boolean;
  flipY: boolean;
  frameIndex?: number;
  onTextureUpdated: () => void;
}

export interface ScreenCanvasTextureController {
  readonly texture: THREE.CanvasTexture;
  update: (params: ScreenTextureUpdateParams) => void;
  syncDpr: () => void;
  dispose: () => void;
}

const COLORWAY_ACCENTS: Record<
  SmartphoneVariantId,
  { glowA: string; glowB: string; ring: string }
> = {
  Grey: {
    glowA: 'rgba(186, 194, 210, 0.22)',
    glowB: 'rgba(116, 124, 140, 0.14)',
    ring: 'rgba(255, 255, 255, 0.16)',
  },
  Orange: {
    glowA: 'rgba(232, 134, 76, 0.28)',
    glowB: 'rgba(176, 86, 40, 0.16)',
    ring: 'rgba(255, 198, 160, 0.22)',
  },
  Blue: {
    glowA: 'rgba(84, 140, 214, 0.28)',
    glowB: 'rgba(42, 78, 132, 0.18)',
    ring: 'rgba(170, 206, 255, 0.22)',
  },
  Black: {
    glowA: 'rgba(148, 154, 168, 0.18)',
    glowB: 'rgba(84, 90, 102, 0.12)',
    ring: 'rgba(255, 255, 255, 0.14)',
  },
  Silver: {
    glowA: 'rgba(218, 224, 236, 0.24)',
    glowB: 'rgba(154, 160, 174, 0.14)',
    ring: 'rgba(255, 255, 255, 0.20)',
  },
};

function getScreenCanvasDpr(isSoftwareGl: boolean): number {
  if (isSoftwareGl || typeof window === 'undefined') return 1;
  return Math.min(window.devicePixelRatio || 1, 3);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function prepareDprContext(ctx: CanvasRenderingContext2D, dpr: number): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
}

function drawDefaultScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  dpr: number,
  colorway: SmartphoneVariantId,
  customUrl: string | null,
  isCapturing: boolean,
  frameIndex?: number
): void {
  prepareDprContext(ctx, dpr);
  const accent = COLORWAY_ACCENTS[colorway];

  // Deep OLED studio canvas
  const baseGrad = ctx.createLinearGradient(0, 0, width, height);
  baseGrad.addColorStop(0, '#0c0d11');
  baseGrad.addColorStop(0.52, '#08090c');
  baseGrad.addColorStop(1, '#111218');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural studio light bloom tinted gently by phone colorway
  const radA = ctx.createRadialGradient(
    width * 0.24,
    height * 0.26,
    width * 0.04,
    width * 0.28,
    height * 0.3,
    width * 0.9
  );
  radA.addColorStop(0, accent.glowA);
  radA.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = radA;
  ctx.fillRect(0, 0, width, height);

  const radB = ctx.createRadialGradient(
    width * 0.82,
    height * 0.74,
    width * 0.02,
    width * 0.78,
    height * 0.72,
    width * 0.85
  );
  radB.addColorStop(0, accent.glowB);
  radB.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = radB;
  ctx.fillRect(0, 0, width, height);

  // Fine precision studio grid lines
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.032)';
  ctx.lineWidth = Math.max(0.75, width / 540);
  const step = Math.round(width / 8);
  for (let x = step; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = step; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();

  // Minimal geometric studio ring emblem
  ctx.save();
  ctx.strokeStyle = accent.ring;
  ctx.lineWidth = Math.max(1.25, width / 360);
  ctx.beginPath();
  ctx.arc(width * 0.5, height * 0.44, width * 0.21, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.arc(width * 0.5, height * 0.44, width * 0.32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Keep empty captures and live-iframe backing ultra-clean without placeholder text
  if (isCapturing || customUrl) {
    if (customUrl) {
      ctx.fillStyle = '#0a0a0c';
      ctx.fillRect(0, 0, width, height);
    }
    return;
  }

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cardW = width * 0.76;
  const cardH = height * 0.135;
  const cardX = (width - cardW) / 2;
  const cardY = height * 0.44 - cardH / 2;

  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, width * 0.05);
  ctx.fillStyle = 'rgba(18, 19, 24, 0.76)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = Math.max(1, width / 420);
  ctx.stroke();

  const titleSize = Math.round(width * 0.046);
  const subSize = Math.round(width * 0.031);

  ctx.fillStyle = '#F5F6FA';
  ctx.font = `600 ${titleSize}px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif`;
  ctx.fillText(
    typeof frameIndex === 'number' ? `Screen ${frameIndex}` : 'Drop Screenshot',
    width * 0.5,
    cardY + cardH * 0.38
  );

  ctx.fillStyle = 'rgba(220, 224, 236, 0.68)';
  ctx.font = `500 ${subSize}px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif`;
  ctx.fillText(
    typeof frameIndex === 'number' ? 'Drop image or click' : 'or click to open Assets',
    width * 0.5,
    cardY + cardH * 0.68
  );
  ctx.restore();
}

const PHYSICAL_SCREEN_ASPECT = PHONE_SCREEN_DIMS.width / PHONE_SCREEN_DIMS.height;

function drawImageArtwork(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  dpr: number,
  image: HTMLImageElement,
  fit: 'cover' | 'contain'
): void {
  prepareDprContext(ctx, dpr);
  ctx.fillStyle = '#070709';
  ctx.fillRect(0, 0, width, height);

  const imgW = image.naturalWidth || image.width;
  const imgH = image.naturalHeight || image.height;
  if (imgW <= 0 || imgH <= 0) return;

  // Logical canvas matches PHYSICAL_SCREEN_ASPECT so UV mapping (0..1) has zero aspect distortion
  const targetAspect = width / height;
  const imgAspect = imgW / imgH;

  if (fit === 'contain') {
    // Avoid upscaling low-resolution thumbnails beyond their native logical pixel bounds
    const maxW = Math.min(width, imgW);
    const maxH = Math.min(height, imgH);
    let drawW = maxW;
    let drawH = drawW / imgAspect;
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * imgAspect;
    }
    const dx = (width - drawW) / 2;
    const dy = (height - drawH) / 2;
    ctx.drawImage(image, dx, dy, drawW, drawH);
    return;
  }

  // Cover crop (center-aligned)
  let srcW = imgW;
  let srcH = imgH;
  let sx = 0;
  let sy = 0;
  if (imgAspect > targetAspect) {
    srcW = imgH * targetAspect;
    sx = (imgW - srcW) / 2;
  } else {
    srcH = imgW / targetAspect;
    sy = (imgH - srcH) / 2;
  }
  ctx.drawImage(image, sx, sy, srcW, srcH, 0, 0, width, height);
}

export function createScreenCanvasTexture(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): ScreenCanvasTextureController {
  // Exact physical OLED aspect ratio (1.44 : 3.06) scaled by DPR (up to 3x) with locked logical CSS size
  const logicalWidth = isSoftwareGl ? 256 : 512;
  const logicalHeight = Math.round(logicalWidth / PHYSICAL_SCREEN_ASPECT);
  let activeDpr = getScreenCanvasDpr(isSoftwareGl);

  const canvas = document.createElement('canvas');
  canvas.style.width = `${logicalWidth}px`;
  canvas.style.height = `${logicalHeight}px`;
  canvas.width = Math.round(logicalWidth * activeDpr);
  canvas.height = Math.round(logicalHeight * activeDpr);
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = true;

  let loadToken = 0;
  let activeImage: HTMLImageElement | null = null;
  let lastParams: ScreenTextureUpdateParams | null = null;
  let disposed = false;

  const cancelPendingImage = () => {
    loadToken += 1;
    if (activeImage) {
      activeImage.onload = null;
      activeImage.onerror = null;
      activeImage.src = '';
      activeImage = null;
    }
  };

  const renderParams = (params: ScreenTextureUpdateParams) => {
    if (disposed || !ctx) return;

    lastParams = params;
    cancelPendingImage();
    texture.flipY = params.flipY;

    if (!params.override?.objectUrl) {
      drawDefaultScreen(
        ctx,
        logicalWidth,
        logicalHeight,
        activeDpr,
        params.colorway,
        params.customUrl,
        params.isCapturing,
        params.frameIndex
      );
      texture.needsUpdate = true;
      params.onTextureUpdated();
      return;
    }

    const currentToken = ++loadToken;
    const img = new Image();
    img.decoding = 'async';
    if (/^https?:/i.test(params.override.objectUrl)) {
      img.crossOrigin = 'anonymous';
    }
    activeImage = img;
    const fit = params.override.fit;

    const handleLoaded = () => {
      if (disposed || currentToken !== loadToken) return;
      activeImage = null;
      drawImageArtwork(ctx, logicalWidth, logicalHeight, activeDpr, img, fit);
      texture.needsUpdate = true;
      params.onTextureUpdated();
    };

    img.onload = handleLoaded;

    img.onerror = () => {
      if (disposed || currentToken !== loadToken) return;
      activeImage = null;
      drawDefaultScreen(
        ctx,
        logicalWidth,
        logicalHeight,
        activeDpr,
        params.colorway,
        params.customUrl,
        params.isCapturing,
        params.frameIndex
      );
      texture.needsUpdate = true;
      params.onTextureUpdated();
    };

    img.src = params.override.objectUrl;
    if (img.complete && img.naturalWidth > 0) {
      handleLoaded();
    }
  };

  return {
    texture,
    update: renderParams,
    syncDpr() {
      if (disposed) return;
      const nextDpr = getScreenCanvasDpr(isSoftwareGl);
      if (nextDpr === activeDpr) return;
      activeDpr = nextDpr;
      canvas.width = Math.round(logicalWidth * activeDpr);
      canvas.height = Math.round(logicalHeight * activeDpr);
      if (lastParams) {
        renderParams(lastParams);
      }
    },
    dispose() {
      disposed = true;
      lastParams = null;
      cancelPendingImage();
      texture.dispose();
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
