# RustyDisk Design System — Silicon Metrology & Cyanotype Rig

This document defines RustyDisk's original interface architecture, replacing earlier prototype layouts with a cohesive desktop hardware-instrument identity.

## 1. Visual Theme & Atmosphere

RustyDisk treats storage analysis like precision hardware metrology rather than a generic consumer SaaS dashboard. Panels sit edge-to-edge along hairline borders with CAD registration corner ticks (`+`), crisp tabular numerals, vector hatching for regenerable cache sectors, and Bayer-dithered elevation textures.

- Density: Balanced Workstation (`7 / 10`) — fast scanning with explicit separation between interactive bays, data schedules, and destructive safety gates.
- Surface Modes:
  - **Silicon Rig (Dark default)**: Anodized carbon steel (`#101318`) canvas with deep instrument bays (`#0B0D11`), matte panels (`#141820`), `#232A35` 1px hairlines, and **Oxidized Rust Copper (`#E06D3B`)** as the sole primary accent. Pure black (`#000000`) is never used.
  - **Cyanotype Vellum (Light mode)**: Cool drafting vellum (`#EEF2F6`) paired with archival white sheets (`#FFFFFF`), `#CBD5E1` structural borders, slate ink (`#0F172A`), and **Blueprint Cobalt (`#1D5FD6`)** as the primary accent.

## 2. Color Tokens & Roles

### Dark Mode — Silicon Rig (`html.dark`)

| Token | RGB / Hex | Role |
| --- | --- | --- |
| `--background` | `#101318` | Main workbench canvas |
| `--background-subtle` | `#0B0D11` | Titlebar, docked rail, and inspector bays |
| `--card` | `#141820` | Primary telemetry panels and data grids |
| `--surface` | `#1B212C` | Interactive controls, hover wells, inputs |
| `--border` | `#232A35` | 1px architectural hairline rules |
| `--foreground` | `#EBF0F7` | Primary headlines, tables, and values |
| `--muted` | `#8694A8` | Secondary paths, units, metadata |
| `--primary` | `#E06D3B` | Oxidized Rust Copper CTA, laser rail bar, active sector |
| `--primary-foreground` | `#090B0E` | High-contrast ink on primary copper actions |
| `--telemetry` | `#4EA8DE` | Hardware CPU/VRAM/Network oscilloscope series |
| `--safe` | `#2EB872` | Safe-to-regenerate build artifacts and guards |
| `--destructive` | `#E5484D` | Destructive bypass triggers and warnings |

### Light Mode — Cyanotype Vellum (`html[data-mode="light"]`)

| Token | RGB / Hex | Role |
| --- | --- | --- |
| `--background` | `#EEF2F6` | Cool drafting paper canvas |
| `--background-subtle` | `#E3E9F1` | Recessed header and status trays |
| `--card` | `#FFFFFF` | Ledger sheets and grids |
| `--surface` | `#F4F7FA` | Inputs and subtle hover fills |
| `--border` | `#CBD5E1` | Hairline schedule rules |
| `--foreground` | `#0F172A` | Deep blueprint slate ink |
| `--muted` | `#475569` | Secondary paths and labels |
| `--primary` | `#1D5FD6` | Blueprint Cobalt CTA and active laser rail |
| `--primary-foreground` | `#FFFFFF` | Crisp white ink on cobalt actions |
| `--telemetry` | `#0284C7` | Secondary hardware sensor trace |
| `--safe` | `#0F766E` | Verified safe regenerable classifications |
| `--destructive` | `#C8372D` | Permanent deletion guardrails |

## 3. Typography Rules

- Headings & Panel Titles: `Space Grotesk Variable` (`letter-spacing: -0.025em`, weights `500` to `600`). Serifs are omitted across software instrumentation.
- Interface Body & Explanations: `Manrope Variable` (`13.5px` base, `1.5` line-height, sentence case).
- Metrics, Paths, File IDs & Timestamps: `JetBrains Mono Variable` (`font-variant-numeric: tabular-nums`).

## 4. Signature Generative, Shader & Data Visualization Components

- **WebGL2 Bayer Dither Topography (`src/components/fx/dither-field.tsx`)**: Single shared WebGL2 context (`@magicui/dither` architecture) rendering interactive Bayer-dithered `'contour'` waves tuned to the active theme, with CSS dot fallback and `prefers-reduced-motion` static bypass.
- **CAD Sector Platter (`src/components/three/liquid-aperture-canvas.tsx`)**: One scoped `@react-three/fiber` `<Canvas dpr={[1, 2]}>` displaying concentric frosted glass (`MeshTransmissionMaterial`) and brushed copper/cobalt partition platters with SVG fallback.
- **Shift-Glyph Activity Strip (`src/components/fx/glyph-matrix.tsx`)**: Canvas2D character grid (`@magicui/glyph-matrix`) gently pulsing only when drive scans run.
- **Interactive Multi-Segment `UsageMeter` (`src/components/charts/usage-meter.tsx`)**: `@uiarc/usage-meter`-inspired category bar with diagonal SVG over-allocation hatching and keyboard-navigable legend spotlighting, paired with a compact 100-cell ASCII density legend.
- **Hatched CAD `StorageTreemap` (`src/components/charts/storage-treemap.tsx`)**: Diagonal vector hatching marks regenerable cache directories (`target/`, `node_modules/`, `Shaders`, temp caches) with crisp crosshair coordinates on hover.
- **Stepped Oscilloscope Scope & Radial Core Gauges (`telemetry-sparkline.tsx`, `circular-gauge.tsx`)**: Step-hold (`stepAfter`) waveforms + Unicode Braille activity summary + animated SVG circular gauges for System Monitor.
- **Asymmetric Safety Hold (`src/components/ui/hold-to-confirm.tsx`)**: Optional `HoldToConfirm` 1.4s safety fill gate when permanent Recycle Bin bypass is armed inside `ConfirmPruneModal`.

## 5. Desktop Shell & Motion Rules

- Full-bleed **Docked Instrument Workbench** (`42px` drag titlebar with inline centered `Ctrl+K` trigger and live CPU/RAM mini readout + flush left navigation rail with `2px` vertical copper/cobalt laser bar).
- Tight industrial corners (`4px` to `8px` radius, hairline `1px` borders, `svg` `+` registration ticks at major hero corners).
- One JS motion runtime (`GSAP` + `CSS` `cubic-bezier(0.23, 1, 0.32, 1)` + `Lenis` scroll smoothing). Keyboard command palette (`Ctrl+K`) and navigation switches stay instant (`0ms` entrance lag).

## 6. Anti-Patterns (Banned)

- Zero pure black (`#000000`), zero purple-cyan neon gradients, zero glowing floating blobs.
- Zero `Inter` or dashboard serif headers.
- Zero emojis, zero fake telemetry, zero decorative glass blurs over scrolling data tables.
