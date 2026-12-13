# AGENTS.md — Kiosk Project Guardrails

This file defines the architecture, design tokens, accessibility bar, and security/runtime rules for **Kiosk – Multi-Device Mockup Showcase Studio**. Follow these guardrails before editing any code.

---

## 1. Tech Stack & Commands

- **Framework:** React `19` + TypeScript `7` (`jsx: "react-jsx"`, `target: "ES2022"`, `noEmit: true`)
- **Bundler / Dev Server:** Vite `8` (`vite.config.ts`) on port `3000` (`--host=0.0.0.0`)
- **Styling:** Tailwind CSS `4` via `@tailwindcss/vite` + design tokens in `src/styles/index.css`
- **Icons & Analytics:** `lucide-react`, `@vercel/analytics/react`
- **Deployment:** Vercel SPA (`vercel.json` rewrites non-asset paths to `/index.html`)

### Commands & Toolchain Rules

| Task | Command | Notes |
| --- | --- | --- |
| Install deps | `npm install --legacy-peer-deps` | Matches `vercel.json`. `bun.lock` uses `lockfileVersion: 2` (requires Bun ≥ 1.3; use npm with `--legacy-peer-deps` if local Bun is older). |
| Dev server | `npm run dev` | Starts Vite at `http://localhost:3000`. Respect `DISABLE_HMR=true` in `vite.config.ts` — do not remove that guard. |
| Typecheck | `npm run lint` | Runs `tsc --noEmit`. Must pass with 0 errors before finishing work. |
| Production build | `npm run build` | Runs `vite build` (also strips any nested `aistudio/` directories from `dist/`). Must succeed cleanly. |
| Preview build | `npm run preview` | Serves `dist/`. |

### Architecture & Performance Invariants

- **Lazy-loaded mockup stages:** Keep `AppleWatchMockup`, `DesktopMockup`, `DynamicStage`, `FreefallStage`, `LiveActionStage`, `TabletMockup`, and `WatchMockup` lazy-loaded in `src/stages/StageComposition.tsx` so the default phone bundle stays lean.
- **Zero-rerender stage scaling:** User zoom (`75%`–`110%`) mutates `--stage-user-scale` on `.studio-stage-scaler` via `requestAnimationFrame` in `StudioControls.tsx`, combined with `--stage-fit-scale` from `useViewportScale.ts`. Do not lift live slider drag values into `App` React state.
- **Viewport lock:** The root shell is fixed to `min(100dvh, var(--app-viewport-height, 100dvh))` driven by `useVisualViewport` (`--app-viewport-top`, `--app-viewport-height`, `--app-viewport-bottom-offset`) and dock metrics (`--studio-dock-height`, `--studio-dock-top-offset`, `--studio-dock-available-above`). Never introduce page scroll on `html`/`body`/`#root`.
- **Single source of truth for scenes:** Register any new theme or scene across all maps in `src/types/studio.ts` (`THEME_SCENES`, `STUDIO_THEMES`, `SCENE_FRAME_COUNTS`, `SCENE_BUTTON_LABELS`, `SCENE_VISIBLE_COUNTS`, `SCENE_FRAME_INDICES`, `SCENE_STAGE_LABELS`, `SCENE_LAYOUT_CLASSES`) and `SCENE_LOCKUPS` in `src/hooks/useViewportScale.ts`.
- **Object URL lifecycle:** Every `URL.createObjectURL()` created for uploaded screenshots (`src/utils/assetFiles.ts`, `src/App.tsx`) must be tracked and revoked on eviction, removal, clear, or unmount. Limits: max `32` assets, `25 MB` per file, PNG/JPG/WebP/GIF only, auto-downscaled to `1600px` max edge (except GIF).
- **Persistence:** All `localStorage` reads/writes go through `src/utils/studioStorage.ts` (`kiosk:*` keys, debounced writes flushed on `pagehide`/`beforeunload`, wrapped in `try/catch`, sanitizing untrusted data and rejecting `blob:` URLs).
- **No `aistudio/` artifacts in `dist/`:** Keep the `exclude-aistudio-from-dist` plugin in `vite.config.ts` and `.gitignore` rules intact.
- **Minimal runtime dependencies:** Keep runtime dependencies lean; prefer pure CSS transitions/keyframes (`.m3-spring`, `.m3-menu-enter`, `.m3-dock-enter`) over adding heavy animation or server libraries unless explicitly requested.

---

## 2. Design System: Typography, Color & Motion Tokens

### Typography

- **Primary UI Sans:** `'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif` (loaded in `index.html`, set on `:root`).
- **Tabular Monospace:** `.font-mono-tabular` (`'JetBrains Mono', ui-monospace, SFMono-Regular, monospace` with `font-variant-numeric: tabular-nums`) — required for numeric scene labels, frame indices, asset count badges, and scale percentages so layout never jitters.
- **Type Scale:** Compact studio chrome (`11px`–`12px` labels/controls, `font-semibold` / `font-medium`, `tracking-tight`).

### Color & Surface Polarity Tokens

Kiosk uses a **strictly achromatic neutral studio palette** (`R === G === B` for backdrops) so user screenshots and embedded apps remain color-accurate.

- **Document Canvas:** `#0b0b0b` (`html`/`body`, `<meta name="theme-color" content="#0b0b0b">`).
- **Studio Backdrops (`getStudioBackgroundStyle` in `src/types/studio.ts`):**
  - Interpolates radially from Dark Black (`tone: 0`, `rgb(24)` → `rgb(14)` → `rgb(7)`) through Silver (`tone: 88`) to crisp achromatic Off White (`tone: 100`, `rgb(253)` → `rgb(249)` → `rgb(244)`).
  - Presets: **Black** (`tone: 0`, `#111113`), **Charcoal** (`tone: 24`, `#424246`), **Mid Grey** (`tone: 60`, `#949498`), **Silver** (`tone: 88`, `#C9CACF`), **Off White** (`tone: 100`, `#F7F7F8`).
  - **Transparent PNG mode:** `.studio-checkerboard` (`#efefef` / `#dfdfdf`, `20px` grid) in normal view; switches to chroma-key magenta `#ff00ff` only while `isCapturing === true`.
- **Light vs. Dark Chrome Polarity:**
  - `isLightSurface = isTransparentBackdrop ? true : tone >= 52`.
  - **Dark surface chrome:** Dock `bg-[#1a1a1e]/92 border-white/12 text-neutral-100`, popovers `bg-[#1c1c20]/96 border-white/14`, tonal capsule `bg-white/[0.055] ring-white/[0.06]`, active pill `bg-white text-neutral-950`.
  - **Light surface chrome:** Dock `bg-[#f4f4f6]/92 border-black/10 text-neutral-900`, popovers `bg-[#f8f8fa]/96 border-black/12`, tonal capsule `bg-black/[0.045] ring-black/[0.05]`, active pill `bg-neutral-900 text-white`.
- **Hardware Bezel Finishes (`BEZEL_FINISHES` in `src/types/studio.ts`):** `black` (`#111113`), `grey` (`#5A5B60`), `silver` (`#C8CACF`). Device screen backing is `#0a0a0c` with `colorScheme: 'dark'`.
- **Semantic Accents (UI feedback only — never tint the stage):**
  - Keyboard focus ring: `#3b82f6` (`.studio-focus-ring`), slider focus `ring-blue-600` (light) / `ring-blue-400` (dark).
  - Success toast icon: `text-emerald-700` (light) / `text-emerald-400` (dark).
  - Error text/icon: `text-red-700` (light) / `text-red-400` (dark).

### Material 3 Expressive Motion & Controls

- Use `.m3-spring` (`cubic-bezier(0.34, 1.56, 0.64, 1)`), `.m3-menu-enter`, and `.m3-dock-enter` for floating dock, popovers, connected button groups, and pill toggles.
- Use `StudioRangeSlider` for range inputs (split 12px pill tracks, 6px handle gap, 4×22px vertical bar handle, end-stop dot, native `<input type="range">` overlay).
- Scrollable floating panels must apply `.m3-scrollbar-light` or `.m3-scrollbar-dark` matching `isLightSurface`.

---

## 3. Contrast, Accessibility & Clean Capture Rules

### Contrast & Visual Clarity

- Maintain at least **WCAG AA contrast (≥ 4.5:1 for text, ≥ 3:1 for UI controls/icons)** on both `isLightSurface === true` and `isLightSurface === false`.
- Every new floating control, popover, toast, or button must explicitly style both light and dark surface polarities — never hardcode white text or dark glass without an `isLightSurface` branch.
- Selected swatches (`Backdrop` / `Bezel`) must render a contrast-matched checkmark (`text-neutral-950` on light swatches, `text-white` on dark swatches) plus an offset selection ring (`ring-neutral-900` on `#f4f4f6` or `ring-white` on `#1a1a1e`).

### Touch Targets, Focus & Keyboard Navigation

- **Minimum tap target:** `44×44px` (`min-w-[44px] min-h-[44px]`) on all interactive controls. For visually smaller pills or swatches, expand the hit box with `before:content-[''] before:absolute before:-inset-*`.
- **Focus visibility:** Apply `.studio-focus-ring` (`2px solid #3b82f6`, `outline-offset: 2px`) to every focusable element. Never suppress `:focus-visible` without providing an equivalent high-contrast focus indicator.
- **Popovers & menus (`UrlPopover`, `CornerTextPopover`, `MobileControlPopover`, `AssetTray`, `ThemeDropdown`, `FreefallControls`):**
  - Keep compact-dock breakpoint aligned at `<= 1024px` (`COMPACT_DOCK_BREAKPOINT_QUERY = '(max-width: 1024px)'` paired with Tailwind `min-[1025px]:` desktop layout/positioning classes and `src/styles/index.css` `@media (min-width: 1025px)`).
  - Set `aria-expanded` and `aria-controls` on triggers, and `role="dialog"` or `role="menu"` with an accessible label on panels.
  - Close on `Escape` and restore focus to the trigger (`data-*-trigger="true"`). Close on outside `pointerdown`, ignoring dock sibling triggers that manage mutual exclusion.
- **Tooltips:** Use `.studio-action-tooltip` (shown on `:focus-visible` and `@media (hover: hover) and (pointer: fine)` only) so tooltips never stick open on touch devices.
- **Live announcements:** Route state feedback through `StudioToastHost` (`toastRef.current.show(...)` for visible toasts; `toastRef.current.announce(...)` for screen-reader-only polite status updates). Keep its `role="status"` / `role="alert"` live regions permanently mounted.
- **Keyboard shortcuts (`useStudioShortcuts.ts`):** `M` toggles the dock; `1`–`9` select scenes in the active theme. Always ignore shortcuts when `isCapturing` is true, modifier keys are held, or focus is inside an editable input/textarea/select/contenteditable element.
- **Reduced motion:** Respect `@media (prefers-reduced-motion: reduce)` (already enforced globally in `src/styles/index.css` and checked in JS before smooth scrolling).

### Clean Screenshot Capture (`isCapturing`)

When `isCapturing === true` (`src/utils/captureStage.ts`):

- Hide all floating UI (`StudioControls`, `FreefallControls`, `ScreenshotButton`, `AssetTray`, `StudioToastHost` visual toast), cursor (`.studio-hide-cursor`), frame selection rings, empty-frame drop buttons, image hover action buttons, iframe loading/blocked overlays, and drag-over indicators.
- Suppress outer device drop shadows when `isTransparentBackdrop && isCapturing` so the exterior `#ff00ff` flood-fill chroma key produces crisp transparent PNG edges.

---

## 4. Iframe, URL Validation & External Link Rules

### URL Validation (`src/utils/urlValidation.ts`)

- Every user-supplied live preview URL **must** pass through `normalizeAndValidateUrl()` before state update, iframe rendering, or `localStorage` persistence.
- **Allowed schemes:** `http://` and `https://` only (scheme-less input normalizes to `https://`).
- **Blocked schemes:** `javascript:`, `data:`, `file:`, `blob:`, `vbscript:`, `about:` (and any other non-HTTP/S scheme).
- **Additional guards:** Reject whitespace/control characters, URLs > `2,048` characters, embedded `username:password@` credentials, and invalid hostnames (only `localhost` or valid dotted domains are permitted).
- Never persist temporary `blob:` URLs to `localStorage` and always re-validate hydrated URLs in `studioStorage.ts`.

### Embedded `<iframe>` Security & UX

Every mockup component rendering live URL previews (`SmartphoneMockup`, `DesktopMockup`, `TabletMockup`, `WatchMockup`, `AppleWatchMockup`, `LiveActionStage`) must follow these rules:

- **Sandbox attribute:** Always set:
  ```html
  sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
  ```
  (`LiveActionStage` also permits `allow-presentation`). **Never** add `allow-top-navigation` or `allow-top-navigation-by-user-activation`.
- **Referrer policy:** Always set `referrerPolicy="no-referrer"`.
- **Accessible title & keying:** Provide a descriptive `title` (e.g., `Mobile preview frame ${frameIndex}`) and key the iframe with `reloadNonce` + `localReload` so reloads cleanly remount the frame.
- **Blocked-embed handling:** Always wire `onLoad` and `onError` through `useIframeStatus` (`8500ms` timeout). When a site blocks framing via `X-Frame-Options` or `frame-ancestors`, display the non-intrusive fallback overlay with **Retry** (`triggerLocalReload`) and **Open tab** actions (hidden when `isCapturing`).
- **No hardcoded demo URLs:** Keep `DEFAULT_STUDIO_SETTINGS.customUrl` as `null` (blank drop-zones by default) unless explicitly requested otherwise.

### External Links

- Every external `<a>` opening a new tab (`target="_blank"`) **must** include `rel="noopener noreferrer"`.
- External links rendered inside clickable mockup frames must call `event.stopPropagation()` on click so opening a tab does not trigger frame selection or asset tray actions.
