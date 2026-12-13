# Kiosk – Multi-Device Mockup Showcase Studio

Interactive multi-device mockup studio for showcasing live web apps and custom screenshots across smartphones, tablets, desktops, smartwatches, and photorealistic live-action scenes—with neutral studio backdrops, synchronized hardware finishes, and clean 16:9 PNG export.

## Key Features

- **10 Themes & 66 Scenes:** Switch between **Grid** (1–20), **Angles** (9 editorial layouts), **Waves** (2–20 wave layouts), **Stacks** (6 overlapping layouts), **Freefall** (8 3D studio angles), **Terminal** (Desktop, MacBook, Ultrawide, Browser), **Scribe** (6 tablet mockups), **Hourglass** (Pixel Watch & Apple Watch), **Live Action** (8 photorealistic scenes with perspective-warped screens), and **Dynamic** (interactive 3D Pixel 11 Pro & iPhone 18 Pro with live X/Y/Z rotation).
- **Live URL & Screenshot Uploads:** Preview any `http://`/`https://` web app inside sandboxed device frames or drag-and-drop up to 32 PNG/JPG/WebP/GIF screenshots (with cover/contain toggle and auto-fill).
- **Studio Backdrops, Bezels & Corner Text:** Strictly neutral achromatic radial studio gradients (**Black**, **Charcoal**, **Mid Grey**, **Silver**, **Off White**), transparent PNG backdrop mode, frameless toggle, synchronized **Black**, **Grey**, and **Silver** hardware finishes, and customizable top-left corner text overlays.
- **Responsive Compact Dock:** Full floating pill toolbar on desktop (`> 1024px`) that condenses to touch-friendly icon triggers and centered popovers on mobile and tablet viewports (`≤ 1024px`).
- **Clean 16:9 PNG Capture:** Top-right capture action hides all floating chrome and cursor to export clean 16:9 PNGs (including chroma-key transparent exports).
- **Keyboard Shortcuts:** Press `M` to toggle the floating control dock and `1`–`9` to jump between scenes in the active theme.

## Tech Stack & Local Development

- **Frontend:** React 19, TypeScript 7, Vite 8, Tailwind CSS 4, `lucide-react`
- **Deployment:** Vercel SPA

```bash
npm install --legacy-peer-deps
npm run dev       # http://localhost:3000
npm run lint      # tsc --noEmit
npm run build     # production build in dist/
```

See [AGENTS.md](./AGENTS.md) for project guardrails, design tokens, accessibility standards, and iframe/external-link rules.
