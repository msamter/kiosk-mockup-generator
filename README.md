# Kiosk – Multi-Device Mockup Showcase Studio

Interactive multi-device mockup studio for showcasing live web apps and custom screenshots across smartphones, tablets, desktops, smartwatches, and photorealistic live-action scenes—with neutral studio backdrops, synchronized hardware finishes, and clean 16:9 PNG export.

## Key Features

- **9 Themes & 57 Scenes:** Switch between **Grid**, **Angles**, **Stack**, **Wave**, **Dynamic** (3D extruded angles), **Terminal** (Desktop, MacBook, Ultrawide, Browser), **Scribe** (11", Mini, Pro 13", Ultra 14.6", Pair), **Hourglass** (Pixel Watch & Apple Watch), and **Live Action** (photorealistic scenes with perspective-warped screens).
- **Live URL & Screenshot Uploads:** Preview any `http://`/`https://` web app inside sandboxed device frames or drag-and-drop up to 32 PNG/JPG/WebP/GIF screenshots (with cover/contain toggle and auto-fill).
- **Studio Backdrops & Bezel Finishes:** Strictly neutral achromatic radial studio gradients (**Black**, **Charcoal**, **Mid Grey**, **Silver**), transparent PNG backdrop mode, frameless toggle, and synchronized **Black**, **Grey**, and **Silver** hardware finishes.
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
