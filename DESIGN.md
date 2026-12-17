# RustyDisk design specification (v1.0.0)

This document records the active v1.0.0 visual system before future redesign iterations.

## Visual direction

RustyDisk v1.0.0 uses a monochrome light and dark system over a coordinate graph grid:

- Dark mode sets a black canvas (`rgb(0 0 0)`) with neutral surface layers (`#0A0A0A`, `#121212`, `#1C1C1C`) and stark white primary controls (`#FAFAFA` with `#09090B` ink).
- Light mode uses warm paper (`rgb(248 247 243)`, `#F8F7F3`) with white paper cards (`#FFFEFC`) and charcoal ink (`#181818`, `#09090B` controls).
- A single telemetry blue (`#38BDF8` in dark mode, `#0284C7` in light mode) marks active series traces and treemap selections. Destructive confirmation states use `#EF4444` (dark) and `#B72E31` (light).

## Color tokens

| Token | Dark (`html.dark`) | Light (`html[data-mode="light"]`) | Role |
| --- | --- | --- | --- |
| `--background` | `0 0 0` | `248 247 243` | Root desktop canvas with coordinate grid |
| `--background-subtle` | `10 10 10` | `241 239 234` | Secondary header and status surfaces |
| `--card` | `18 18 18` | `255 254 252` | Primary containers and hairline grid cells |
| `--surface` | `28 28 28` | `238 238 234` | Hover fills and control wells |
| `--border` | `42 42 42` | `214 214 214` | 1px dividers and outlines |
| `--foreground` | `245 245 245` | `24 24 24` | Primary labels and values |
| `--muted` | `161 161 161` | `96 96 96` | Secondary paths and units |
| `--primary` | `250 250 250` | `9 9 11` | Active navigation pill and primary buttons |
| `--primary-foreground` | `9 9 11` | `255 255 255` | Text inside primary buttons |
| `--destructive` | `239 68 68` | `183 46 49` | Permanent deletion and destructive confirms |

## Typography

- Editorial display titles: `Newsreader Variable` (`letter-spacing: -0.025em`)
- Application UI text: `Manrope Variable` and `Inter Variable`
- Paths, file counts, byte totals, and timestamps: `IBM Plex Mono` (`font-variant-numeric: tabular-nums`)

## Glass surface mechanics and 3D budget

- Cursor-reactive specular lighting (`src/components/shell/glass-lighting.tsx`) projects pointer coordinates (`--glass-x`, `--glass-y`, `--glass-intensity`) using a batched `requestAnimationFrame` loop. It checks `CSS.registerProperty` support, `(any-hover: hover)`, `(prefers-reduced-motion: reduce)`, and `(prefers-reduced-transparency: reduce)`.
- `backdrop-filter: blur(14px)` is limited to detached navigation, dialog windows, and popovers. Modal dialogs use near-opaque backgrounds (`rgb(var(--card) / 0.96)`) so underlying text does not bleed through.
- Overview hosts one lazy-loaded `@react-three/fiber` `<Canvas dpr={[1, 2]}>` displaying an interactive `<MeshTransmissionMaterial>` optical disk platter with procedural studio `Lightformer` lighting, pausing when `document.hidden` is true and falling back to `/rustydisk-logo.svg` when WebGL or motion is restricted.

## Desktop chrome and motion

- Frameless `36px` drag titlebar paired with native Windows Minimize, Maximize, and Close controls.
- Detached left navigation rail (`258px` expanded, `72px` collapsed) containing search (`Ctrl+K`), grouped workspace tabs, `Light / Dark / System` segmented mode selector, and bottom drive analyze button.
- Viewport scrolling uses `Lenis` (`duration: 1.05`) on the main scroll pane while leaving nested virtualized lists and dialogs native via `data-lenis-prevent`.
