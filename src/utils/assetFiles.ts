import {
  captureDataTransferSnapshot,
  DataTransferSnapshot,
  FileSystemEntryLike,
  MAX_UPLOAD_ASSETS,
  UploadedAsset,
} from '../types/assets';

export { MAX_UPLOAD_ASSETS };

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const MAX_IMAGE_FILE_BYTES = 25 * 1024 * 1024;
const MAX_MOCKUP_IMAGE_DIMENSION = 1600;

export interface ExtractedImageBatch {
  files: File[];
  rejectedCount: number;
}

function isSupportedImageFile(file: File): boolean {
  if (file.size <= 0 || file.size > MAX_IMAGE_FILE_BYTES) {
    return false;
  }
  if (ALLOWED_IMAGE_MIMES.has(file.type.toLowerCase())) {
    return true;
  }
  const lower = file.name.toLowerCase();
  return (
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.webp') ||
    lower.endsWith('.gif')
  );
}

function inferMimeType(file: File): string {
  const type = file.type.toLowerCase();
  if (ALLOWED_IMAGE_MIMES.has(type)) return type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

const MAX_DIRECTORY_DEPTH = 6;

async function readDirectoryEntries(
  entry: FileSystemEntryLike,
  remaining: { count: number },
  depth = 0
): Promise<{ files: File[]; rejectedCount: number }> {
  if (depth > MAX_DIRECTORY_DEPTH || remaining.count <= 0) {
    return { files: [], rejectedCount: 0 };
  }

  if (entry.isFile && entry.file) {
    return new Promise((resolve) => {
      try {
        entry.file!(
          (file) => {
            if (file.name.startsWith('.') || remaining.count <= 0) {
              resolve({ files: [], rejectedCount: 0 });
              return;
            }
            if (isSupportedImageFile(file)) {
              remaining.count -= 1;
              resolve({ files: [file], rejectedCount: 0 });
            } else {
              resolve({ files: [], rejectedCount: 1 });
            }
          },
          () => resolve({ files: [], rejectedCount: 0 })
        );
      } catch {
        resolve({ files: [], rejectedCount: 0 });
      }
    });
  }

  if (entry.isDirectory && entry.createReader) {
    const reader = entry.createReader();
    const collected: File[] = [];
    let rejectedCount = 0;

    const readBatch = (): Promise<FileSystemEntryLike[]> =>
      new Promise((resolve) => {
        try {
          reader.readEntries(
            (entries) => resolve(entries),
            () => resolve([])
          );
        } catch {
          resolve([]);
        }
      });

    let batch = await readBatch();
    while (batch.length > 0 && remaining.count > 0) {
      for (const child of batch) {
        if (remaining.count <= 0) break;
        if (child.name.startsWith('.')) continue;
        const childResult = await readDirectoryEntries(child, remaining, depth + 1);
        collected.push(...childResult.files);
        rejectedCount += childResult.rejectedCount;
      }
      if (remaining.count <= 0) break;
      batch = await readBatch();
    }

    return { files: collected, rejectedCount };
  }

  return { files: [], rejectedCount: 0 };
}

export async function extractImageFilesFromSnapshot(
  snapshot: DataTransferSnapshot
): Promise<ExtractedImageBatch> {
  if (snapshot.entries.length > 0) {
    const remaining = { count: MAX_UPLOAD_ASSETS };
    const flat: File[] = [];
    let rejectedCount = 0;
    for (const entry of snapshot.entries) {
      if (remaining.count <= 0) break;
      const result = await readDirectoryEntries(entry, remaining);
      flat.push(...result.files);
      rejectedCount += result.rejectedCount;
    }
    return {
      files: flat.slice(0, MAX_UPLOAD_ASSETS),
      rejectedCount,
    };
  }

  return filterSupportedImages(snapshot.files);
}

export async function extractImageFilesFromDataTransfer(
  dataTransfer: DataTransfer
): Promise<ExtractedImageBatch> {
  return extractImageFilesFromSnapshot(captureDataTransferSnapshot(dataTransfer));
}

export function filterSupportedImages(fileList: FileList | File[]): ExtractedImageBatch {
  const visible = Array.from(fileList).filter((f) => !f.name.startsWith('.'));
  const accepted: File[] = [];
  let rejectedCount = 0;

  for (const file of visible) {
    if (isSupportedImageFile(file)) {
      accepted.push(file);
    } else {
      rejectedCount += 1;
    }
  }

  return {
    files: accepted.slice(0, MAX_UPLOAD_ASSETS),
    rejectedCount,
  };
}

async function downscaleOversizedImage(
  image: HTMLImageElement,
  mimeType: string
): Promise<{ objectUrl: string; width: number; height: number } | null> {
  const naturalW = image.naturalWidth;
  const naturalH = image.naturalHeight;
  const maxSide = Math.max(naturalW, naturalH);

  if (mimeType === 'image/gif' || maxSide <= MAX_MOCKUP_IMAGE_DIMENSION) {
    return null;
  }

  const ratio = MAX_MOCKUP_IMAGE_DIMENSION / maxSide;
  const targetW = Math.max(1, Math.round(naturalW * ratio));
  const targetH = Math.max(1, Math.round(naturalH * ratio));

  // Progressive 2-pass step-down preserves crisp fine UI text & hairlines when shrinking > 2x
  let source: CanvasImageSource = image;
  let intermediateCanvas: HTMLCanvasElement | null = null;
  let canvas: HTMLCanvasElement | null = null;

  try {
    if (maxSide > MAX_MOCKUP_IMAGE_DIMENSION * 2) {
      const midW = Math.max(targetW, Math.round(naturalW * 0.5));
      const midH = Math.max(targetH, Math.round(naturalH * 0.5));
      intermediateCanvas = document.createElement('canvas');
      intermediateCanvas.width = midW;
      intermediateCanvas.height = midH;
      const midCtx = intermediateCanvas.getContext('2d');
      if (midCtx) {
        midCtx.imageSmoothingEnabled = true;
        midCtx.imageSmoothingQuality = 'high';
        midCtx.drawImage(image, 0, 0, midW, midH);
        source = intermediateCanvas;
      } else {
        intermediateCanvas.width = 0;
        intermediateCanvas.height = 0;
        intermediateCanvas = null;
      }
    }

    canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, targetW, targetH);

    if (intermediateCanvas) {
      intermediateCanvas.width = 0;
      intermediateCanvas.height = 0;
      intermediateCanvas = null;
    }

    const activeCanvas = canvas;
    const encodeBlob = (type: string, quality?: number): Promise<Blob | null> =>
      new Promise((resolve) => {
        if (typeof activeCanvas.toBlob === 'function') {
          activeCanvas.toBlob((result) => resolve(result), type, quality);
        } else {
          resolve(null);
        }
      });

    // High-fidelity WebP preserves alpha transparency and crisp fine UI typography at low RAM cost
    let blob = await encodeBlob('image/webp', 0.97);
    if (!blob && mimeType === 'image/png') {
      blob = await encodeBlob('image/png');
    }

    if (!blob) return null;

    return {
      objectUrl: URL.createObjectURL(blob),
      width: targetW,
      height: targetH,
    };
  } finally {
    if (intermediateCanvas) {
      intermediateCanvas.width = 0;
      intermediateCanvas.height = 0;
    }
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}

const IMAGE_DECODE_TIMEOUT_MS = 10000;

export async function prepareUploadedAsset(file: File): Promise<UploadedAsset> {
  if (file.size <= 0) {
    throw new Error(`"${file.name}" is empty and cannot be loaded.`);
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 25 MB image limit.`);
  }

  const rawObjectUrl = URL.createObjectURL(file);
  const mimeType = inferMimeType(file);

  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    let settled = false;

    const cleanup = () => {
      window.clearTimeout(timeoutId);
      img.onload = null;
      img.onerror = null;
    };

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      img.src = '';
      URL.revokeObjectURL(rawObjectUrl);
      reject(new Error(message));
    };

    const timeoutId = window.setTimeout(() => {
      fail(`Timed out decoding image "${file.name}".`);
    }, IMAGE_DECODE_TIMEOUT_MS);

    img.onload = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(img);
    };
    img.onerror = () => {
      fail(`Unable to decode image "${file.name}".`);
    };
    img.src = rawObjectUrl;
  });

  let resized: { objectUrl: string; width: number; height: number } | null = null;
  try {
    resized = await downscaleOversizedImage(image, mimeType);
  } catch (err) {
    URL.revokeObjectURL(rawObjectUrl);
    throw err;
  }

  if (resized) {
    URL.revokeObjectURL(rawObjectUrl);
  }

  return {
    id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name,
    objectUrl: resized ? resized.objectUrl : rawObjectUrl,
    width: resized ? resized.width : image.naturalWidth || 375,
    height: resized ? resized.height : image.naturalHeight || 780,
  };
}

/**
 * Decodes and downscales uploaded images with bounded concurrency so dropping up to
 * 32 multi-megapixel screenshots never spikes GPU/RAM canvas allocations simultaneously.
 */
export async function prepareUploadedAssetsBatch(
  files: readonly File[],
  concurrency = 4
): Promise<{ prepared: UploadedAsset[]; failedCount: number }> {
  const results = new Array<UploadedAsset | null>(files.length).fill(null);
  let failedCount = 0;
  let nextIndex = 0;

  const workerCount = Math.max(1, Math.min(concurrency, files.length));
  const runWorker = async () => {
    while (nextIndex < files.length) {
      const idx = nextIndex;
      nextIndex += 1;
      try {
        results[idx] = await prepareUploadedAsset(files[idx]);
      } catch {
        failedCount += 1;
      }
    }
  };

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

  const prepared: UploadedAsset[] = [];
  for (const item of results) {
    if (item) prepared.push(item);
  }
  return { prepared, failedCount };
}
