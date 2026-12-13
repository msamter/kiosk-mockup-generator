import {
  BezelFinishId,
  CornerTextSize,
  CornerTextTone,
  SCENE_FRAME_COUNTS,
  StudioPageId,
} from '../types/studio';
import { normalizeAndValidateUrl } from './urlValidation';

const STORAGE_SCHEMA_VERSION = 2;
const STUDIO_SETTINGS_KEY = 'kiosk:studio-settings:v2';
const LEGACY_STUDIO_SETTINGS_KEY = 'mobile-showcase-studio-settings-v1';
const STUDIO_SCALE_KEY = 'kiosk:studio-scale:v2';
const LEGACY_STUDIO_SCALE_KEY = 'mobile-showcase-studio-scale-v1';
const STUDIO_RECENT_URLS_KEY = 'kiosk:recent-urls:v1';

const MAX_RECENT_URLS = 5;
const SETTINGS_SAVE_DEBOUNCE_MS = 180;

const VALID_SCENE_IDS = new Set<StudioPageId>(SCENE_FRAME_COUNTS);
const VALID_BEZEL_FINISHES = new Set<BezelFinishId>(['black', 'grey', 'silver']);
const VALID_CORNER_TEXT_SIZES = new Set<CornerTextSize>(['sm', 'md', 'lg']);
const VALID_CORNER_TEXT_TONES = new Set<CornerTextTone>(['auto', 'light', 'dark']);
const MAX_CORNER_TEXT_LENGTH = 80;

export interface PersistedStudioSettings {
  activeScene: StudioPageId;
  backgroundTone: number;
  isTransparentBackdrop: boolean;
  showBezel: boolean;
  bezelFinish: BezelFinishId;
  customUrl: string | null;
  cornerText: string;
  cornerTextSize: CornerTextSize;
  cornerTextTone: CornerTextTone;
}

export interface RecentUrlEntry {
  url: string;
  displayHost: string;
}

interface VersionedSettingsPayload extends PersistedStudioSettings {
  schemaVersion: number;
}

export const DEFAULT_STUDIO_SETTINGS: PersistedStudioSettings = {
  activeScene: 1,
  backgroundTone: 0,
  isTransparentBackdrop: false,
  showBezel: true,
  bezelFinish: 'black',
  customUrl: null,
  cornerText: '',
  cornerTextSize: 'md',
  cornerTextTone: 'auto',
};

let pendingSettingsTimer: number | null = null;
let pendingSettingsSnapshot: PersistedStudioSettings | null = null;
let pendingScaleTimer: number | null = null;
let pendingScaleSnapshot: number | null = null;

function sanitizeSettings(raw: unknown): PersistedStudioSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_STUDIO_SETTINGS };
  }

  const parsed = raw as Partial<PersistedStudioSettings>;

  const legacyScene = parsed.activeScene as string;
  const rawScene =
    legacyScene === 'freefall-1' ||
    legacyScene === 'freefall-pixel-11-pro' ||
    legacyScene === 'freefall-iphone-18-pro'
      ? 'dynamic2-grey'
      : legacyScene === 'live-stand' || legacyScene === 'live-oak' || legacyScene === 'live-draped'
        ? 'live-grip'
        : parsed.activeScene;

  const activeScene = VALID_SCENE_IDS.has(rawScene as StudioPageId)
    ? (rawScene as StudioPageId)
    : DEFAULT_STUDIO_SETTINGS.activeScene;

  const backgroundTone =
    typeof parsed.backgroundTone === 'number' && Number.isFinite(parsed.backgroundTone)
      ? Math.max(0, Math.min(100, Math.round(parsed.backgroundTone)))
      : DEFAULT_STUDIO_SETTINGS.backgroundTone;

  const isTransparentBackdrop =
    typeof parsed.isTransparentBackdrop === 'boolean'
      ? parsed.isTransparentBackdrop
      : DEFAULT_STUDIO_SETTINGS.isTransparentBackdrop;

  const showBezel =
    typeof parsed.showBezel === 'boolean'
      ? parsed.showBezel
      : DEFAULT_STUDIO_SETTINGS.showBezel;

  const bezelFinish = VALID_BEZEL_FINISHES.has(parsed.bezelFinish as BezelFinishId)
    ? (parsed.bezelFinish as BezelFinishId)
    : DEFAULT_STUDIO_SETTINGS.bezelFinish;

  let customUrl: string | null = null;
  if (typeof parsed.customUrl === 'string' && parsed.customUrl.trim().length > 0) {
    // Strictly reject temporary blob: URLs or unsafe schemes before hydrating state
    if (!parsed.customUrl.trim().toLowerCase().startsWith('blob:')) {
      const validated = normalizeAndValidateUrl(parsed.customUrl);
      if (validated.ok) {
        customUrl = validated.url;
      }
    }
  }

  const cornerText =
    typeof parsed.cornerText === 'string'
      ? parsed.cornerText.replace(/[\u0000-\u001F\u007F]/g, '').slice(0, MAX_CORNER_TEXT_LENGTH)
      : DEFAULT_STUDIO_SETTINGS.cornerText;

  const cornerTextSize = VALID_CORNER_TEXT_SIZES.has(parsed.cornerTextSize as CornerTextSize)
    ? (parsed.cornerTextSize as CornerTextSize)
    : DEFAULT_STUDIO_SETTINGS.cornerTextSize;

  const cornerTextTone = VALID_CORNER_TEXT_TONES.has(parsed.cornerTextTone as CornerTextTone)
    ? (parsed.cornerTextTone as CornerTextTone)
    : DEFAULT_STUDIO_SETTINGS.cornerTextTone;

  return {
    activeScene,
    backgroundTone,
    isTransparentBackdrop,
    showBezel,
    bezelFinish,
    customUrl,
    cornerText,
    cornerTextSize,
    cornerTextTone,
  };
}

function safeReadStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWriteStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota, private browsing, or sandboxed iframe access errors cleanly
  }
}

function safeWriteJsonStorage(key: string, payload: unknown): void {
  try {
    safeWriteStorage(key, JSON.stringify(payload));
  } catch {
    // Ignore JSON serialization errors cleanly
  }
}

function safeRemoveStorage(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage access errors cleanly
  }
}

export function loadStudioSettings(): PersistedStudioSettings {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_STUDIO_SETTINGS };
  }

  try {
    const raw =
      safeReadStorage(STUDIO_SETTINGS_KEY) ?? safeReadStorage(LEGACY_STUDIO_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_STUDIO_SETTINGS };

    const parsed: unknown = JSON.parse(raw);
    return sanitizeSettings(parsed);
  } catch {
    return { ...DEFAULT_STUDIO_SETTINGS };
  }
}

function writeSanitizedStudioSettings(sanitized: PersistedStudioSettings): void {
  const payload: VersionedSettingsPayload = {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    ...sanitized,
  };
  safeWriteJsonStorage(STUDIO_SETTINGS_KEY, payload);
}

export function scheduleSaveStudioSettings(settings: PersistedStudioSettings): void {
  if (typeof window === 'undefined') return;
  pendingSettingsSnapshot = sanitizeSettings(settings);
  if (pendingSettingsTimer !== null) {
    window.clearTimeout(pendingSettingsTimer);
  }
  pendingSettingsTimer = window.setTimeout(() => {
    pendingSettingsTimer = null;
    if (pendingSettingsSnapshot) {
      writeSanitizedStudioSettings(pendingSettingsSnapshot);
      pendingSettingsSnapshot = null;
    }
  }, SETTINGS_SAVE_DEBOUNCE_MS);
}

export function loadPersistedScalePercent(): number {
  if (typeof window === 'undefined') return 100;
  try {
    const raw = safeReadStorage(STUDIO_SCALE_KEY) ?? safeReadStorage(LEGACY_STUDIO_SCALE_KEY);
    if (!raw) return 100;
    const trimmed = raw.trim();
    if (!trimmed) return 100;
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed)) {
      return Math.max(75, Math.min(110, Math.round(parsed)));
    }
    return 100;
  } catch {
    return 100;
  }
}

export function savePersistedScalePercent(scalePercent: number): void {
  if (typeof window === 'undefined') return;
  if (!Number.isFinite(scalePercent)) return;
  if (pendingScaleTimer !== null) {
    window.clearTimeout(pendingScaleTimer);
    pendingScaleTimer = null;
  }
  pendingScaleSnapshot = null;
  const clamped = Math.max(75, Math.min(110, Math.round(scalePercent)));
  safeWriteStorage(STUDIO_SCALE_KEY, String(clamped));
}

export function scheduleSavePersistedScalePercent(scalePercent: number): void {
  if (typeof window === 'undefined') return;
  if (!Number.isFinite(scalePercent)) return;
  pendingScaleSnapshot = Math.max(75, Math.min(110, Math.round(scalePercent)));
  if (pendingScaleTimer !== null) {
    window.clearTimeout(pendingScaleTimer);
  }
  pendingScaleTimer = window.setTimeout(() => {
    pendingScaleTimer = null;
    if (pendingScaleSnapshot !== null) {
      safeWriteStorage(STUDIO_SCALE_KEY, String(pendingScaleSnapshot));
      pendingScaleSnapshot = null;
    }
  }, SETTINGS_SAVE_DEBOUNCE_MS);
}

export function flushScheduledStudioSettings(): void {
  if (typeof window === 'undefined') return;
  if (pendingSettingsTimer !== null) {
    window.clearTimeout(pendingSettingsTimer);
    pendingSettingsTimer = null;
  }
  if (pendingSettingsSnapshot) {
    writeSanitizedStudioSettings(pendingSettingsSnapshot);
    pendingSettingsSnapshot = null;
  }
  if (pendingScaleTimer !== null) {
    window.clearTimeout(pendingScaleTimer);
    pendingScaleTimer = null;
  }
  if (pendingScaleSnapshot !== null) {
    safeWriteStorage(STUDIO_SCALE_KEY, String(pendingScaleSnapshot));
    pendingScaleSnapshot = null;
  }
}

export function loadRecentUrls(): RecentUrlEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = safeReadStorage(STUDIO_RECENT_URLS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const seen = new Set<string>();
    const valid: RecentUrlEntry[] = [];

    for (const item of parsed) {
      const candidate =
        typeof item === 'string'
          ? item
          : item && typeof item === 'object' && typeof (item as { url?: unknown }).url === 'string'
            ? (item as { url: string }).url
            : null;

      if (!candidate || candidate.trim().toLowerCase().startsWith('blob:')) {
        continue;
      }

      const validated = normalizeAndValidateUrl(candidate);
      if (validated.ok && !seen.has(validated.url)) {
        seen.add(validated.url);
        valid.push({
          url: validated.url,
          displayHost: validated.displayHost,
        });
        if (valid.length >= MAX_RECENT_URLS) break;
      }
    }

    return valid;
  } catch {
    return [];
  }
}

export function recordRecentUrl(rawUrl: string): RecentUrlEntry[] {
  if (typeof rawUrl !== 'string' || rawUrl.trim().toLowerCase().startsWith('blob:')) {
    return loadRecentUrls();
  }
  const validated = normalizeAndValidateUrl(rawUrl);
  if (!validated.ok) {
    return loadRecentUrls();
  }

  const existing = loadRecentUrls().filter((entry) => entry.url !== validated.url);
  const next: RecentUrlEntry[] = [
    { url: validated.url, displayHost: validated.displayHost },
    ...existing,
  ].slice(0, MAX_RECENT_URLS);

  safeWriteJsonStorage(STUDIO_RECENT_URLS_KEY, next);
  return next;
}

export function removeRecentUrl(targetUrl: string): RecentUrlEntry[] {
  const next = loadRecentUrls().filter((entry) => entry.url !== targetUrl);
  safeWriteJsonStorage(STUDIO_RECENT_URLS_KEY, next);
  return next;
}

/**
 * Clears all persisted Kiosk preferences, pending debounced writes, and recent URLs cleanly
 * for recovery or reset flows.
 */
export function resetStudioStorage(): void {
  if (typeof window !== 'undefined') {
    if (pendingSettingsTimer !== null) {
      window.clearTimeout(pendingSettingsTimer);
      pendingSettingsTimer = null;
    }
    if (pendingScaleTimer !== null) {
      window.clearTimeout(pendingScaleTimer);
      pendingScaleTimer = null;
    }
  }
  pendingSettingsSnapshot = null;
  pendingScaleSnapshot = null;
  safeRemoveStorage(STUDIO_SETTINGS_KEY);
  safeRemoveStorage(LEGACY_STUDIO_SETTINGS_KEY);
  safeRemoveStorage(STUDIO_SCALE_KEY);
  safeRemoveStorage(LEGACY_STUDIO_SCALE_KEY);
  safeRemoveStorage(STUDIO_RECENT_URLS_KEY);
}
