import { RefObject, useEffect, useMemo, useState } from 'react';
import {
  CHARISMA_SCENE_LAYOUTS,
  CharismaFrameItem,
  HOURGLASS_SCENE_LAYOUTS,
  isCharismaScene,
  isGridScene,
  isHourglassScene,
  isWaveScene,
  StudioPageId,
  WAVE_SCENE_LAYOUTS,
} from '../types/studio';

interface ViewportMetrics {
  width: number;
  height: number;
  windowWidth: number;
  windowHeight: number;
}

interface SceneLockupConfig {
  width: number;
  height: number;
  mobileMarginX: number;
  mobileMarginY: number;
  desktopMarginX?: number;
  desktopMarginY?: number;
  fitMode?: 'contain' | 'cover';
}

export interface ResponsiveGridLayout {
  columns: number;
  rows: number;
  gapClass: string;
}

export interface ResponsiveCharismaWaveLayout {
  rows: readonly (readonly CharismaFrameItem[])[];
  itemGapPx: number;
  rowGapPx: number;
}

export interface ResponsiveHourglassLayout {
  rows: readonly (readonly number[])[];
  gapPx: number;
}

export interface NativePhoneScreenSize {
  width: number;
  height: number;
}

export interface ViewportStageLayout {
  fitScale: number;
  nativePhoneScreen: NativePhoneScreenSize | null;
  responsiveGrid: ResponsiveGridLayout | null;
  responsiveCharismaWave: ResponsiveCharismaWaveLayout | null;
  responsiveHourglass: ResponsiveHourglassLayout | null;
}

const DEFAULT_DESKTOP_MARGIN_X = 80;
const DEFAULT_DESKTOP_MARGIN_Y = 140;

const MOBILE_PORTRAIT_MAX_WIDTH = 768;
const MOBILE_GRID_PHONE_WIDTH = 380;
const MOBILE_GRID_PHONE_HEIGHT = 796;
const MOBILE_GRID_GAP_PX = 24;
const MOBILE_STAGE_MARGIN_X = 20;
const MOBILE_STAGE_MARGIN_Y = 36;

const PHONE_BEZEL_EXTRA_PX = 14;
const PHONE_BASE_SCREEN_W = 360;
const PHONE_BASE_SCREEN_H = 780;
const MIN_NATIVE_PHONE_SCREEN_W = 320;

const SCENE_LOCKUPS: Record<StudioPageId, SceneLockupConfig> = {
  1: { width: 374, height: 794, mobileMarginX: 28, mobileMarginY: 112 },
  2: { width: 780, height: 794, mobileMarginX: 24, mobileMarginY: 112 },
  3: { width: 1186, height: 794, mobileMarginX: 24, mobileMarginY: 112 },
  4: { width: 1592, height: 794, mobileMarginX: 24, mobileMarginY: 112 },
  6: { width: 2404, height: 794, mobileMarginX: 24, mobileMarginY: 112 },
  8: { width: 1592, height: 1620, mobileMarginX: 24, mobileMarginY: 112 },
  12: { width: 2484, height: 1636, mobileMarginX: 24, mobileMarginY: 112 },
  16: { width: 3328, height: 1636, mobileMarginX: 24, mobileMarginY: 112 },
  20: {
    width: 4160,
    height: 2340,
    mobileMarginX: 0,
    mobileMarginY: 0,
    desktopMarginX: 0,
    desktopMarginY: 0,
    fitMode: 'cover',
  },
  peek: {
    width: 1120,
    height: 980,
    mobileMarginX: 0,
    mobileMarginY: 0,
    desktopMarginX: 0,
    desktopMarginY: 0,
  },
  offset: {
    width: 1320,
    height: 1120,
    mobileMarginX: 24,
    mobileMarginY: 0,
    desktopMarginX: 48,
    desktopMarginY: 0,
  },
  cascade: {
    width: 1460,
    height: 1020,
    mobileMarginX: 28,
    mobileMarginY: 120,
  },
  quad: {
    width: 1520,
    height: 1240,
    mobileMarginX: 0,
    mobileMarginY: 0,
    desktopMarginX: 0,
    desktopMarginY: 0,
  },
  masonry: {
    width: 1920,
    height: 1360,
    mobileMarginX: 16,
    mobileMarginY: 0,
    desktopMarginX: 40,
    desktopMarginY: 0,
  },
  'tilt-right': {
    width: 1920,
    height: 1320,
    mobileMarginX: 0,
    mobileMarginY: 0,
    desktopMarginX: 0,
    desktopMarginY: 0,
  },
  'tilt-left': {
    width: 1920,
    height: 1320,
    mobileMarginX: 0,
    mobileMarginY: 0,
    desktopMarginX: 0,
    desktopMarginY: 0,
  },
  'masonry-10': {
    width: 3120,
    height: 1120,
    mobileMarginX: 0,
    mobileMarginY: 0,
    desktopMarginX: 0,
    desktopMarginY: 0,
  },
  duo: { width: 1040, height: 960, mobileMarginX: 32, mobileMarginY: 128 },
  fan: { width: 1440, height: 1040, mobileMarginX: 28, mobileMarginY: 124 },
  slant: { width: 1260, height: 1060, mobileMarginX: 28, mobileMarginY: 124 },
  sway: { width: 1660, height: 1100, mobileMarginX: 28, mobileMarginY: 120 },
  'sway-5': { width: 2040, height: 1120, mobileMarginX: 26, mobileMarginY: 120 },
  'sway-6': { width: 2420, height: 1140, mobileMarginX: 24, mobileMarginY: 120 },
  'sway-8': { width: 3180, height: 1160, mobileMarginX: 24, mobileMarginY: 120 },
  'wave-2': { width: 960, height: 1020, mobileMarginX: 32, mobileMarginY: 128 },
  'wave-3': { width: 1440, height: 1040, mobileMarginX: 28, mobileMarginY: 124 },
  wave: { width: 1860, height: 1040, mobileMarginX: 28, mobileMarginY: 120 },
  'wave-6': { width: 2860, height: 1120, mobileMarginX: 24, mobileMarginY: 120 },
  'wave-8': { width: 1900, height: 1880, mobileMarginX: 24, mobileMarginY: 120 },
  'wave-12': { width: 2820, height: 1880, mobileMarginX: 24, mobileMarginY: 120 },
  'wave-16': { width: 3740, height: 1880, mobileMarginX: 24, mobileMarginY: 120 },
  'wave-20': {
    width: 4040,
    height: 2240,
    mobileMarginX: 0,
    mobileMarginY: 0,
    desktopMarginX: 0,
    desktopMarginY: 0,
    fitMode: 'cover',
  },
  'dynamic-1': { width: 640, height: 960, mobileMarginX: 28, mobileMarginY: 128 },
  'dynamic-3': { width: 920, height: 1140, mobileMarginX: 26, mobileMarginY: 124 },
  'dynamic-4': { width: 1000, height: 1080, mobileMarginX: 26, mobileMarginY: 124 },
  'dynamic-5': { width: 1020, height: 980, mobileMarginX: 26, mobileMarginY: 124 },
  'dynamic-8': { width: 780, height: 980, mobileMarginX: 28, mobileMarginY: 128 },
  'dynamic-9': { width: 1040, height: 1060, mobileMarginX: 26, mobileMarginY: 124 },
  'dynamic-12': { width: 640, height: 960, mobileMarginX: 28, mobileMarginY: 128 },
  'dynamic-14': { width: 780, height: 980, mobileMarginX: 28, mobileMarginY: 128 },
  desktop: { width: 1360, height: 940, mobileMarginX: 28, mobileMarginY: 128 },
  macbook: { width: 1410, height: 840, mobileMarginX: 28, mobileMarginY: 128 },
  ultrawide: { width: 1550, height: 825, mobileMarginX: 24, mobileMarginY: 128 },
  browser: { width: 1140, height: 820, mobileMarginX: 28, mobileMarginY: 128 },
  'tablet-1': { width: 860, height: 1110, mobileMarginX: 32, mobileMarginY: 128 },
  'tablet-2': { width: 1720, height: 1110, mobileMarginX: 28, mobileMarginY: 124 },
  'tablet-mini': { width: 720, height: 1020, mobileMarginX: 32, mobileMarginY: 128 },
  'tablet-pro': { width: 1260, height: 960, mobileMarginX: 28, mobileMarginY: 128 },
  'tablet-wide': { width: 1380, height: 890, mobileMarginX: 26, mobileMarginY: 128 },
  'tablet-pair': { width: 1740, height: 880, mobileMarginX: 26, mobileMarginY: 124 },
  'watch-1': { width: 640, height: 840, mobileMarginX: 32, mobileMarginY: 128 },
  'watch-3': { width: 1420, height: 680, mobileMarginX: 28, mobileMarginY: 124 },
  'watch-6': { width: 1310, height: 850, mobileMarginX: 28, mobileMarginY: 124 },
  'apple-watch-1': { width: 620, height: 840, mobileMarginX: 32, mobileMarginY: 128 },
  'apple-watch-3': { width: 1280, height: 670, mobileMarginX: 28, mobileMarginY: 124 },
  'apple-watch-6': { width: 1180, height: 880, mobileMarginX: 28, mobileMarginY: 124 },
  'live-oak': { width: 1376, height: 768, mobileMarginX: 16, mobileMarginY: 120, desktopMarginX: 64, desktopMarginY: 148 },
  'live-stand': { width: 1376, height: 768, mobileMarginX: 16, mobileMarginY: 120, desktopMarginX: 64, desktopMarginY: 148 },
  'live-audio': { width: 1376, height: 768, mobileMarginX: 16, mobileMarginY: 120, desktopMarginX: 64, desktopMarginY: 148 },
  'live-tile': { width: 1376, height: 768, mobileMarginX: 16, mobileMarginY: 120, desktopMarginX: 64, desktopMarginY: 148 },
  'live-tufted': { width: 1376, height: 768, mobileMarginX: 16, mobileMarginY: 120, desktopMarginX: 64, desktopMarginY: 148 },
  'live-draped': { width: 1376, height: 768, mobileMarginX: 16, mobileMarginY: 120, desktopMarginX: 64, desktopMarginY: 148 },
  'live-table': { width: 1376, height: 768, mobileMarginX: 16, mobileMarginY: 120, desktopMarginX: 64, desktopMarginY: 148 },
  'live-grip': { width: 1376, height: 768, mobileMarginX: 16, mobileMarginY: 120, desktopMarginX: 64, desktopMarginY: 148 },
  'freefall-pixel-11-pro': { width: 920, height: 960, mobileMarginX: 28, mobileMarginY: 140 },
  'freefall-iphone-18-pro': { width: 920, height: 960, mobileMarginX: 28, mobileMarginY: 140 },
};

function chunkBalancedRows<T>(items: readonly T[], maxCols: number): T[][] {
  const total = items.length;
  if (total === 0) return [];
  const rowCount = Math.ceil(total / Math.max(1, maxCols));
  const rows: T[][] = [];
  let cursor = 0;

  for (let rowIdx = 0; rowIdx < rowCount; rowIdx += 1) {
    const remainingItems = total - cursor;
    const remainingRows = rowCount - rowIdx;
    const take = Math.ceil(remainingItems / remainingRows);
    rows.push(items.slice(cursor, cursor + take));
    cursor += take;
  }

  return rows;
}

function computeMobilePortraitGrid(
  count: number,
  availableWidth: number,
  availableHeight: number
): ViewportStageLayout {
  let bestCols = 1;
  let bestRows = count;
  let bestScale = 0;
  let bestEmptySlots = Number.POSITIVE_INFINITY;

  for (let cols = 1; cols <= count; cols += 1) {
    const rows = Math.ceil(count / cols);
    const totalWidth = cols * MOBILE_GRID_PHONE_WIDTH + (cols - 1) * MOBILE_GRID_GAP_PX;
    const totalHeight = rows * MOBILE_GRID_PHONE_HEIGHT + (rows - 1) * MOBILE_GRID_GAP_PX;
    const scale = Math.min(1, availableWidth / totalWidth, availableHeight / totalHeight);
    const emptySlots = cols * rows - count;

    const isClearlyBetterScale = scale > bestScale + 0.002;
    const isTiedScaleWithFewerEmpty =
      Math.abs(scale - bestScale) <= 0.002 && emptySlots < bestEmptySlots;

    if (isClearlyBetterScale || isTiedScaleWithFewerEmpty) {
      bestCols = cols;
      bestRows = rows;
      bestScale = scale;
      bestEmptySlots = emptySlots;
    }
  }

  const snappedScale =
    bestScale >= 0.992 ? 1 : Math.max(0.1, Math.floor(bestScale * 30) / 30);

  return {
    fitScale: snappedScale,
    nativePhoneScreen: null,
    responsiveGrid: {
      columns: bestCols,
      rows: bestRows,
      gapClass: 'gap-6',
    },
    responsiveCharismaWave: null,
    responsiveHourglass: null,
  };
}

function computeMobilePortraitStack(
  scene: Extract<StudioPageId, keyof typeof CHARISMA_SCENE_LAYOUTS>,
  availableWidth: number,
  availableHeight: number
): ViewportStageLayout {
  const layout = CHARISMA_SCENE_LAYOUTS[scene];
  const items = layout.rows && layout.rows.length > 0 ? layout.rows.flat() : layout.items;
  const count = items.length;

  let bestScale = 0;
  let bestEmptySlots = Number.POSITIVE_INFINITY;
  let bestResult: ResponsiveCharismaWaveLayout = {
    rows: [items],
    itemGapPx: layout.itemGapPx,
    rowGapPx: 64,
  };

  for (let cols = 1; cols <= count; cols += 1) {
    const rawRows = chunkBalancedRows(items, cols);
    const rowCount = rawRows.length;
    const maxRowCols = Math.max(...rawRows.map((r) => r.length));
    const emptySlots = maxRowCols * rowCount - count;
    const isMultiRow = rowCount > 1;

    const itemGapPx = isMultiRow ? Math.max(-44, layout.itemGapPx) : layout.itemGapPx;
    const rowGapPx = isMultiRow ? 64 : 0;

    const adaptedRows: CharismaFrameItem[][] = rawRows.map((row) =>
      row.map((item) =>
        isMultiRow
          ? {
              ...item,
              offsetY: Math.round(item.offsetY * 0.35),
              rotateDeg: Math.round(item.rotateDeg * 0.8),
            }
          : item
      )
    );

    const maxAbsOffset = adaptedRows.reduce(
      (maxVal, row) =>
        row.reduce((rowMax, item) => Math.max(rowMax, Math.abs(item.offsetY)), maxVal),
      0
    );
    const maxAbsRotate = adaptedRows.reduce(
      (maxVal, row) =>
        row.reduce((rowMax, item) => Math.max(rowMax, Math.abs(item.rotateDeg)), maxVal),
      0
    );

    const rotatePadX = Math.round(maxAbsRotate * 9);
    const rotatePadY = Math.round(maxAbsRotate * 6.5);
    const totalWidth =
      maxRowCols * MOBILE_GRID_PHONE_WIDTH +
      Math.max(0, maxRowCols - 1) * itemGapPx +
      rotatePadX;
    const totalHeight =
      rowCount * MOBILE_GRID_PHONE_HEIGHT +
      Math.max(0, rowCount - 1) * rowGapPx +
      maxAbsOffset * 2 +
      rotatePadY;

    const scale = Math.min(1, availableWidth / totalWidth, availableHeight / totalHeight);
    const isClearlyBetterScale = scale > bestScale + 0.002;
    const isTiedScaleWithFewerEmpty =
      Math.abs(scale - bestScale) <= 0.002 && emptySlots < bestEmptySlots;

    if (isClearlyBetterScale || isTiedScaleWithFewerEmpty) {
      bestScale = scale;
      bestEmptySlots = emptySlots;
      bestResult = {
        rows: adaptedRows,
        itemGapPx,
        rowGapPx,
      };
    }
  }

  return {
    fitScale: bestScale,
    nativePhoneScreen: null,
    responsiveGrid: null,
    responsiveCharismaWave: bestResult,
    responsiveHourglass: null,
  };
}

function computeMobilePortraitWave(
  scene: Extract<StudioPageId, keyof typeof WAVE_SCENE_LAYOUTS>,
  availableWidth: number,
  availableHeight: number
): ViewportStageLayout {
  const layout = WAVE_SCENE_LAYOUTS[scene];
  const flatItems = layout.rows && layout.rows.length > 0 ? layout.rows.flat() : layout.items;
  const count = flatItems.length;

  let bestScale = 0;
  let bestEmptySlots = Number.POSITIVE_INFINITY;
  let bestResult: ResponsiveCharismaWaveLayout = {
    rows: [flatItems],
    itemGapPx: layout.itemGapPx,
    rowGapPx: layout.rowGapPx ?? 124,
  };

  for (let cols = 1; cols <= count; cols += 1) {
    const rawRows = chunkBalancedRows(flatItems, cols);
    const rowCount = rawRows.length;
    const maxRowCols = Math.max(...rawRows.map((r) => r.length));
    const emptySlots = maxRowCols * rowCount - count;
    const isMultiRow = rowCount > 1;

    const waveAmp = isMultiRow ? 42 : 0;
    const itemGapPx = isMultiRow ? 42 : layout.itemGapPx;
    const rowGapPx = isMultiRow ? waveAmp * 2 + 40 : 0;

    const adaptedRows: CharismaFrameItem[][] = rawRows.map((row) =>
      row.map((item, idx) =>
        isMultiRow
          ? {
              ...item,
              offsetY: row.length === 1 ? 0 : idx % 2 === 0 ? -waveAmp : waveAmp,
              rotateDeg: 0,
            }
          : item
      )
    );

    const maxAbsOffset = adaptedRows.reduce(
      (maxVal, row) =>
        row.reduce((rowMax, item) => Math.max(rowMax, Math.abs(item.offsetY)), maxVal),
      0
    );

    const totalWidth =
      maxRowCols * MOBILE_GRID_PHONE_WIDTH + Math.max(0, maxRowCols - 1) * itemGapPx;
    const totalHeight =
      rowCount * MOBILE_GRID_PHONE_HEIGHT +
      Math.max(0, rowCount - 1) * rowGapPx +
      maxAbsOffset * 2;

    const scale = Math.min(1, availableWidth / totalWidth, availableHeight / totalHeight);
    const isClearlyBetterScale = scale > bestScale + 0.002;
    const isTiedScaleWithFewerEmpty =
      Math.abs(scale - bestScale) <= 0.002 && emptySlots < bestEmptySlots;

    if (isClearlyBetterScale || isTiedScaleWithFewerEmpty) {
      bestScale = scale;
      bestEmptySlots = emptySlots;
      bestResult = {
        rows: adaptedRows,
        itemGapPx,
        rowGapPx,
      };
    }
  }

  return {
    fitScale: bestScale,
    nativePhoneScreen: null,
    responsiveGrid: null,
    responsiveCharismaWave: bestResult,
    responsiveHourglass: null,
  };
}

function computeMobilePortraitHourglass(
  scene: Extract<StudioPageId, keyof typeof HOURGLASS_SCENE_LAYOUTS>,
  availableWidth: number,
  availableHeight: number
): ViewportStageLayout {
  const layout = HOURGLASS_SCENE_LAYOUTS[scene];
  const frames = layout.frames;
  const count = frames.length;
  const itemWidth = layout.screenWidthPx + layout.bezelPadPx * 2 + 28;
  const itemHeight =
    layout.screenHeightPx + layout.bezelPadPx * 2 + (layout.showStraps ? layout.strapLengthPx * 2 : 0);
  const gapPx = layout.showStraps ? 40 : 32;

  let bestScale = 0;
  let bestEmptySlots = Number.POSITIVE_INFINITY;
  let bestRows: number[][] = [Array.from(frames)];

  for (let cols = 1; cols <= count; cols += 1) {
    const candidateRows = chunkBalancedRows(frames, cols);
    const rowCount = candidateRows.length;
    const maxRowCols = Math.max(...candidateRows.map((r) => r.length));
    const emptySlots = maxRowCols * rowCount - count;

    const totalWidth = maxRowCols * itemWidth + Math.max(0, maxRowCols - 1) * gapPx;
    const totalHeight = rowCount * itemHeight + Math.max(0, rowCount - 1) * gapPx;
    const scale = Math.min(1, availableWidth / totalWidth, availableHeight / totalHeight);

    const isClearlyBetterScale = scale > bestScale + 0.002;
    const isTiedScaleWithFewerEmpty =
      Math.abs(scale - bestScale) <= 0.002 && emptySlots < bestEmptySlots;

    if (isClearlyBetterScale || isTiedScaleWithFewerEmpty) {
      bestScale = scale;
      bestEmptySlots = emptySlots;
      bestRows = candidateRows;
    }
  }

  return {
    fitScale: bestScale,
    nativePhoneScreen: null,
    responsiveGrid: null,
    responsiveCharismaWave: null,
    responsiveHourglass: {
      rows: bestRows,
      gapPx,
    },
  };
}

function readVisibleWindowDimensions(): { winW: number; winH: number } {
  if (typeof window === 'undefined') {
    return { winW: 1440, winH: 900 };
  }

  const docEl = document.documentElement;
  const innerW = window.innerWidth || docEl.clientWidth || 1440;
  const innerH = window.innerHeight || docEl.clientHeight || 900;
  const clientW = docEl.clientWidth > 0 ? docEl.clientWidth : innerW;
  const clientH = docEl.clientHeight > 0 ? docEl.clientHeight : innerH;
  const vv = window.visualViewport;
  const vvW = vv && vv.width > 0 ? vv.width : innerW;
  const vvH = vv && vv.height > 0 ? vv.height : innerH;

  return {
    winW: Math.max(240, Math.round(Math.min(innerW, clientW, vvW))),
    winH: Math.max(240, Math.round(Math.min(innerH, clientH, vvH))),
  };
}

function readSafeStageDimensions(
  container: HTMLElement | null
): ViewportMetrics {
  const { winW, winH } = readVisibleWindowDimensions();

  const defaultTopChrome = winW < 640 ? 52 : 56;
  const defaultDockTopOffset = winW < 640 ? 76 : 82;
  const defaultBottomPad = winW < 640 ? 16 : 20;

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      width: winW,
      height: Math.max(160, winH - defaultTopChrome - (defaultDockTopOffset + defaultBottomPad)),
      windowWidth: winW,
      windowHeight: winH,
    };
  }

  const rootStyle = window.getComputedStyle(document.documentElement);
  const measuredDockTopOffset = parseFloat(
    rootStyle.getPropertyValue('--studio-dock-top-offset')
  );
  const viewportTopOffset =
    parseFloat(rootStyle.getPropertyValue('--app-viewport-top')) || 0;
  const viewportBottomOffset =
    parseFloat(rootStyle.getPropertyValue('--app-viewport-bottom-offset')) || 0;

  // Read browser-resolved safe-area-inset-bottom + viewport bottom offset from the dock shell
  const dockShellEl = document.querySelector<HTMLElement>('[data-studio-dock-shell="true"]');
  const dockShellBottomPad = dockShellEl
    ? parseFloat(window.getComputedStyle(dockShellEl).paddingBottom) || 0
    : viewportBottomOffset;
  const dockShellBottomGap = dockShellEl
    ? parseFloat(window.getComputedStyle(dockShellEl).bottom) || (winW < 640 ? 20 : 24)
    : winW < 640
      ? 20
      : 24;

  // Read live dock height directly from DOM so resized docks are never underestimated
  const dockNavEl = dockShellEl?.querySelector<HTMLElement>('nav, button') ?? null;
  const directDockTopOffset = dockNavEl
    ? Math.round(dockNavEl.offsetHeight + dockShellBottomGap + dockShellBottomPad)
    : 0;

  const effectiveDockTopOffset = Math.max(
    directDockTopOffset,
    Number.isFinite(measuredDockTopOffset) && measuredDockTopOffset > 0
      ? measuredDockTopOffset
      : defaultDockTopOffset
  );

  let padX = 0;
  let computedPadTop = 0;
  let computedPadBottom = 0;
  let containerWidth = winW;
  let containerHeight = winH;

  if (container && container.clientWidth > 0 && container.clientHeight > 0) {
    const computed = window.getComputedStyle(container);
    padX = (parseFloat(computed.paddingLeft) || 0) + (parseFloat(computed.paddingRight) || 0);
    computedPadTop = parseFloat(computed.paddingTop) || 0;
    computedPadBottom = parseFloat(computed.paddingBottom) || 0;
    containerWidth = container.clientWidth;
    containerHeight = container.clientHeight;
  }

  const topClearance = Math.max(computedPadTop, defaultTopChrome + viewportTopOffset);
  const bottomClearance = Math.max(
    computedPadBottom,
    effectiveDockTopOffset + defaultBottomPad,
    (winW < 640 ? 92 : 102) + dockShellBottomPad
  );

  const containerInnerH = Math.round(containerHeight - computedPadTop - computedPadBottom);
  const viewportSafeH = Math.round(winH - topClearance - bottomClearance);

  const nextWidth = Math.max(200, Math.round(Math.min(containerWidth, winW) - padX));
  const nextHeight = Math.max(
    160,
    container && container.clientHeight > 0
      ? Math.min(containerInnerH, viewportSafeH)
      : viewportSafeH
  );

  return {
    width: nextWidth,
    height: nextHeight,
    windowWidth: winW,
    windowHeight: winH,
  };
}

export function useViewportScale(
  activeScene: StudioPageId,
  stageContainerRef?: RefObject<HTMLElement | null>,
  freeze = false
): ViewportStageLayout {
  const [viewport, setViewport] = useState<ViewportMetrics>(() =>
    readSafeStageDimensions(stageContainerRef?.current ?? null)
  );

  const isEdgeBleedScene = activeScene === 20 || activeScene === 'wave-20';

  useEffect(() => {
    if (freeze) return;
    let rafId = 0;

    const measure = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const next = readSafeStageDimensions(stageContainerRef?.current ?? null);
        setViewport((prev) =>
          prev.width === next.width &&
          prev.height === next.height &&
          prev.windowWidth === next.windowWidth &&
          prev.windowHeight === next.windowHeight
            ? prev
            : next
        );
      });
    };

    measure();

    const container = stageContainerRef?.current;
    const resizeObserver =
      container && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measure)
        : null;
    if (container && resizeObserver) {
      resizeObserver.observe(container);
    }

    window.addEventListener('resize', measure, { passive: true });
    window.addEventListener('orientationchange', measure, { passive: true });
    window.addEventListener('studio-dock-metrics', measure, { passive: true });
    window.visualViewport?.addEventListener('resize', measure, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
      window.removeEventListener('studio-dock-metrics', measure);
      window.visualViewport?.removeEventListener('resize', measure);
    };
  }, [stageContainerRef, freeze, isEdgeBleedScene]);

  return useMemo(() => {
    const isPortraitMobile =
      viewport.windowWidth < MOBILE_PORTRAIT_MAX_WIDTH &&
      viewport.windowHeight >= viewport.windowWidth;

    if (isPortraitMobile) {
      const availableWidth = Math.max(220, viewport.width - MOBILE_STAGE_MARGIN_X);
      const availableHeight = Math.max(160, viewport.height - MOBILE_STAGE_MARGIN_Y);

      if (isGridScene(activeScene) && activeScene !== 20) {
        return computeMobilePortraitGrid(activeScene, availableWidth, availableHeight);
      }

      if (isCharismaScene(activeScene)) {
        return computeMobilePortraitStack(activeScene, availableWidth, availableHeight);
      }

      if (isWaveScene(activeScene) && activeScene !== 'wave-20') {
        return computeMobilePortraitWave(activeScene, availableWidth, availableHeight);
      }

      if (isHourglassScene(activeScene)) {
        return computeMobilePortraitHourglass(activeScene, availableWidth, availableHeight);
      }
    }

    const lockup = SCENE_LOCKUPS[activeScene];
    const isMobile = viewport.windowWidth < 640;
    const isTablet = viewport.windowWidth >= 640 && viewport.windowWidth <= 1180;
    const baseDesktopMarginX = lockup.desktopMarginX ?? DEFAULT_DESKTOP_MARGIN_X;
    const baseDesktopMarginY = lockup.desktopMarginY ?? DEFAULT_DESKTOP_MARGIN_Y;
    const marginX = isMobile
      ? lockup.mobileMarginX
      : isTablet && baseDesktopMarginX > 0
        ? Math.min(baseDesktopMarginX, 48)
        : baseDesktopMarginX;
    // viewport.height already subtracts top controls, actual bottom dock top-offset,
    // and env(safe-area-inset-bottom); marginY reserves extra breathing room for bezels & shadows.
    const marginY =
      lockup.fitMode === 'cover'
        ? 0
        : isTablet
          ? 16
          : (isMobile ? lockup.mobileMarginY : baseDesktopMarginY) === 0
            ? 0
            : isMobile
              ? 12
              : 14;
    const availableWidth =
      lockup.fitMode === 'cover'
        ? Math.max(240, viewport.windowWidth)
        : Math.max(240, viewport.width - marginX);
    const availableHeight =
      lockup.fitMode === 'cover'
        ? Math.max(160, viewport.windowHeight)
        : Math.max(160, viewport.height - marginY);

    // For single-row 2D smartphone scenes, prefer crisp 1:1 native pixel-grid dimensions (320-360px wide)
    // whenever they fit without CSS transform scaling, eliminating OOPIF fractional-scale blur.
    if (
      activeScene === 1 ||
      activeScene === 2 ||
      activeScene === 3 ||
      activeScene === 4 ||
      activeScene === 6
    ) {
      const phoneCount = activeScene;
      const gapPx = 32;
      const maxScreenH = Math.floor((availableHeight - PHONE_BEZEL_EXTRA_PX) / 2) * 2;
      const maxScreenW =
        Math.floor(
          ((availableWidth - (phoneCount - 1) * gapPx) / phoneCount - PHONE_BEZEL_EXTRA_PX) / 2
        ) * 2;
      const wFromH = Math.floor(((Math.min(PHONE_BASE_SCREEN_H, maxScreenH) * 9) / 19.5) / 2) * 2;
      const nativeW = Math.min(PHONE_BASE_SCREEN_W, maxScreenW, wFromH);
      const nativeH = Math.min(
        PHONE_BASE_SCREEN_H,
        Math.floor(((nativeW * 19.5) / 9) / 2) * 2
      );

      if (nativeW >= PHONE_BASE_SCREEN_W && nativeH >= PHONE_BASE_SCREEN_H) {
        return {
          fitScale: 1,
          nativePhoneScreen: null,
          responsiveGrid: null,
          responsiveCharismaWave: null,
          responsiveHourglass: null,
        };
      }

      if (nativeW >= MIN_NATIVE_PHONE_SCREEN_W && nativeH >= 692) {
        return {
          fitScale: 1,
          nativePhoneScreen: { width: nativeW, height: nativeH },
          responsiveGrid: null,
          responsiveCharismaWave: null,
          responsiveHourglass: null,
        };
      }
    }

    const rawScale =
      lockup.fitMode === 'cover'
        ? Math.min(1, Math.max(availableWidth / lockup.width, availableHeight / lockup.height))
        : Math.min(1, availableWidth / lockup.width, availableHeight / lockup.height);
    // Quantize downscale factors to 1/30 increments (360*k/30 = 12k, 780*k/30 = 26k: exact even pixels)
    // so scaled cross-origin iframes align cleanly to the physical pixel grid instead of subpixel offsets.
    const safeScale = Number.isFinite(rawScale)
      ? rawScale >= 0.992
        ? 1
        : Math.max(0.1, Math.round((Math.floor(rawScale * 30) / 30) * 10000) / 10000)
      : 1;
    return {
      fitScale: safeScale,
      nativePhoneScreen: null,
      responsiveGrid: null,
      responsiveCharismaWave: null,
      responsiveHourglass: null,
    };
  }, [activeScene, viewport.width, viewport.height, viewport.windowWidth, viewport.windowHeight]);
}
