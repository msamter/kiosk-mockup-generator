export const MAX_UPLOAD_ASSETS = 32;

export interface UploadedAsset {
  id: string;
  name: string;
  objectUrl: string;
  width: number;
  height: number;
}

export interface FrameOverride {
  assetId: string;
  objectUrl: string;
  name: string;
  fit: 'cover' | 'contain';
}

export interface FileSystemEntryLike {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?: (success: (file: File) => void, error?: (err: unknown) => void) => void;
  createReader?: () => {
    readEntries: (
      success: (entries: FileSystemEntryLike[]) => void,
      error?: (err: unknown) => void
    ) => void;
  };
}

export interface DataTransferSnapshot {
  entries: FileSystemEntryLike[];
  files: File[];
}

/**
 * Synchronously captures DataTransfer entries and files before any async boundary,
 * since browsers clear DataTransfer contents once the drop event turn yields.
 */
export function captureDataTransferSnapshot(dataTransfer: DataTransfer): DataTransferSnapshot {
  const entries: FileSystemEntryLike[] = [];
  for (const item of Array.from(dataTransfer.items ?? [])) {
    const webkitItem = item as DataTransferItem & {
      webkitGetAsEntry?: () => FileSystemEntryLike | null;
    };
    const entry = webkitItem.webkitGetAsEntry?.();
    if (entry) {
      entries.push(entry);
    }
  }
  return {
    entries,
    files: Array.from(dataTransfer.files ?? []),
  };
}
