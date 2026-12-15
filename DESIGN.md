# DESIGN — RustyDisk ("Obsidian Glass Atelier")

## 1. Visual Philosophy & UnSlop Discipline
- **Aesthetic Direction:** High-contrast architectural monochrome inspired by calibrated precision desktop software and editorial hardware manuals — pure pitch obsidian (`rgb(0 0 0)`) in Dark Mode and warm archival paper (`rgb(248 247 243)`, `#F8F7F3`) in Light Mode, set on a subtle `5rem` / `1.25rem` coordinate graph grid.
- **Anti-Slop Contract (Non-Negotiable):**
  - Zero rainbow gradients, zero neon copper/purple/cyan card shadows, zero generic pill-badge walls, zero text overlays on charts that obscure values.
  - Strictly restrained neutral grayscale hierarchy: focus is directed by stark contrast pills (`#FAFAFA` with `#09090B` ink in Dark Mode; `#09090B` with `#FFFFFF` ink in Light Mode), hairline `1px` structural dividers (`gap-px bg-border`), and `tabular-nums` alignment.
  - One restrained informational highlight (`#38BDF8` / `#0284C7`) reserved solely for active disk telemetry / live readout beams, plus explicit semantic danger/warning tokens (`#EF4444` / `#B72E31`, `#F59E0B`) limited strictly to destructive confirmations and safety boundaries.
  - Genuine **shadcn/ui** component primitives (`Button`, `Card`, `Badge`, `Dialog`, `AlertDialog`, `Command`, `Tabs`, `Table`, `Switch`, `Select`, `Progress`, `Breadcrumb`, `Tooltip`, `ScrollArea`, `Separator`) styled directly with our semantic tokens.

## 2. Color System (Monochrome Editorial Tokens)

### Dark Mode — Pitch Obsidian (`html.dark`)
| Token | RGB / Hex | Role |
| --- | --- | --- |
| `--background` | `0 0 0` (`#000000`) | Application shell & calibrated graph-paper canvas |
| `--background-subtle` | `10 10 10` (`#0A0A0A`) | Window header, status strip, quiet wells |
| `--card` | `18 18 18` (`#121212`) | Primary workspace panels & hairline bento cells |
| `--surface` | `28 28 28` (`#1C1C1C`) | Interactive controls, hover wells, inputs |
| `--border` | `42 42 42` (`#2A2A2A`) | 1px structural dividers & panel rims |
| `--foreground` | `245 245 245` (`#F5F5F5`) | Primary headlines, labels, readouts |
| `--muted-foreground` | `161 161 161` (`#A1A1A1`) | Secondary paths, units, metadata |
| `--primary` | `250 250 250` (`#FAFAFA`) | Primary action pill & active nav indicator |
| `--primary-foreground` | `9 9 11` (`#09090B`) | High-contrast ink on active white pills |
| `--destructive` | `239 68 68` (`#EF4444`) | Destructive confirmation actions only |

### Light Mode — Warm Archival Paper (`html[data-mode="light"]`)
| Token | RGB / Hex | Role |
| --- | --- | --- |
| `--background` | `248 247 243` (`#F8F7F3`) | Warm editorial desktop backdrop |
| `--background-subtle` | `241 239 234` (`#F1EFEA`) | Recessed tray & status surfaces |
| `--card` | `255 254 252` (`#FFFEFC`) | Crisp paper cards & workspace cells |
| `--surface` | `238 238 234` (`#EEEEEC`) | Hover fills & segmented toggle wells |
| `--border` | `214 214 214` (`#D6D6D6`) | Crisp 1px architectural hairlines |
| `--foreground` | `24 24 24` (`#181818`) | Deep archival ink |
| `--muted-foreground` | `96 96 96` (`#606060`) | Subdued paths & units |
| `--primary` | `9 9 11` (`#09090B`) | High-contrast action pill |
| `--primary-foreground` | `255 255 255` (`#FFFFFF`) | Light text on dark action pills |

## 3. Typography & 4px Rhythm
- **Editorial Display / Cockpit Title:** `'Newsreader Variable'`, Georgia, serif (editorial weight `400`/`500`, `-0.02em` tracking) paired with `'Manrope Variable'` for crisp structural subheadings.
- **UI Body & Controls:** `'Inter Variable'`, system-ui, sans-serif (`13px`–`14px`, weights `400`–`500`, clean sentence case).
- **Paths, Bytes, Timestamps & Live Telemetry:** `'IBM Plex Mono'`, monospace (`tabular-nums`, `lining-nums`).
- Spacing follows a strict `4px` base grid (`4, 8, 12, 16, 24, 32`).

## 4. Apple Liquid Glass & Single 3D Aperture Canvas
- **Pointer-Reactive Specular CSS (`GlassLighting`):** Uses `@property --glass-reactive` and a batched `requestAnimationFrame` pointer listener to project subtle specular reflections (`--glass-x`, `--glass-y`, `--glass-intensity`) across `.shell-island`, `.glass-panel`, and `.os-window` chrome without touching layout or repainting off-screen panels.
- **Scoped Blur Discipline:** `backdrop-filter: blur(14px)` is strictly scoped to floating/sticky desktop chrome (floating `.shell-island` dock, modal dialogs, command palette, popovers) — never stacked across scrolling content tables.
- **Single R3F Scene (`ow-3d-engineering`):** Exactly one `@react-three/fiber` `<Canvas dpr={[1, 2]}>` exists in the Overview cockpit (`LiquidApertureCanvas`), rendering a real refractive Apple Liquid Glass precision disk platter sculpture (`MeshTransmissionMaterial` + `<Environment>` studio `Lightformer` strips) with an immediate SVG fallback (`public/rustydisk-logo.svg`), clean unmount disposal, `webglcontextlost` recovery, and `prefers-reduced-motion` static bypass.

## 5. Desktop Shell Geometry & Motion
- **Frameless Window Bar:** Minimal `38px` top bar with drag region, active drive indicator, and native Win32 Minimize / Maximize / Close buttons.
- **Floating Left Island Rail (`.shell-island`):** Rounded `24px` detached floating dock (`260px` expanded / `72px` collapsed), top brand mark + collapse trigger, inline `Search... CTRL+K` pill trigger, crisp active stark-white nav pill, and bottom 3-way **`Light / Dark / System`** segmented toggle + primary white CTA (`Analyze C:\`) + quiet Info dialog trigger.
- **Smooth Motion (`Lenis` + `GSAP` + `Emil` timing):** Viewport smooth scrolling via `Lenis`, subtle entrance transitions (`cubic-bezier(0.22, 1, 0.36, 1)`, `140–220ms`), instant zero-lag Command Palette (`Ctrl+K`) and tactile `scale(0.97)` `:active` feedback.
