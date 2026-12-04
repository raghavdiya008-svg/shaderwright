# Project Case Media Convention (`/public/work/`)

All case-study visual assets live under `public/work/<project-slug>/`, matching `getCaseSlug(item)` from `src/data/cases.ts` (for example: `/work/direct-engineering/`).

## Directory & Naming Convention

```text
public/work/
  direct-engineering/
    preview.webm       # VP9 / AV1 loop (optional primary source)
    preview.mp4        # H.264 MP4 fallback
    poster.webp        # Initial frame / reduced-motion still
    gallery-01.webp    # Optional secondary shot(s)
```

## Asset Budgets & Formats

- **Video loops**: **<= 3 MB** per asset (`16:10` framing, `muted`, no audio track, `H.264 .mp4` + optional `VP9/AV1 .webm`). Never autoplay with `prefers-reduced-motion: reduce`; always supply a crisp `poster`.
- **Images**: **<= 200 KB** per responsive breakpoint, compressed as **WebP** or **AVIF** (`1280x800` / `1920x1200` `16:10` aspect ratio). Include explicit `width` and `height` so layout shift (`CLS`) stays `0`.
- **Live embeds**: Use `sandbox: 'allow-scripts allow-same-origin'` (tighten to `'allow-scripts'` for untrusted third-party URLs), `referrerpolicy="no-referrer"`, and ensure the host does not block framing via `X-Frame-Options` or `frame-ancestors`.

## Adding Media to a Project

1. Drop optimized files into `public/work/<project-slug>/`.
2. In `src/data/cases.ts`, add a `media` (and optional `gallery` or `sandboxUrl`) property on the matching `CaseItem`. TypeScript requires `alt` text on every image, video, and embed entry:

```ts
media: {
  type: 'video', // or 'image' | 'embed'
  sources: [
    { src: '/work/<project-slug>/preview.webm', mime: 'video/webm' },
    { src: '/work/<project-slug>/preview.mp4', mime: 'video/mp4' },
  ],
  poster: '/work/<project-slug>/poster.webp',
  alt: 'Concise accessible description of what happens on screen',
},
// Optional secondary stills:
gallery: [
  {
    type: 'image',
    src: '/work/<project-slug>/gallery-01.webp',
    width: 1280,
    height: 800,
    alt: 'Secondary view description',
  },
],
```

Projects without `media` (or whose asset paths have not been added yet) automatically fall back to the generated procedural plate preview without layout shift.
