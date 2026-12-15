# DESIGN — RustyDisk ("Ferrous Liquid")

## 1. Product Personality & Visual World
- **Concept:** **Ferrous Liquid** — precision aerospace storage instrumentation blending **dark brushed titanium (`#0A0D12`)**, **molten forge copper (`#FF6B35`)**, **liquid mercury cyan (`#38BDF8`)**, and calibrated **Liquid Glass** frosted panes (compositor `backdrop-filter`, subtle rim specular highlights, and thin hairline borders) with tactile `GSAP` choreography and one interactive `@react-three/fiber` **Liquid Aperture** centerpiece.
- **Density Mode:** Cockpit Dense (`7 / 10`) paired with asymmetric Bento workspaces — high information clarity without spreadsheet fatigue.
- **Banned Anti-Patterns (Never Ship):**
  - Zero AI purple/magenta/neon glow gradients (`#A78BFA`/`#EC4899` aura blobs banned).
  - Zero pure `#000000` voids or blurry text inside frosted surfaces (`contrast >= 4.5:1` enforced).
  - Zero `Inter` or generic serifs (`Georgia`, `Times New Roman`).
  - Zero emoji navigation icons (`Lucide` vector icons only).
  - Zero flat text-only workspaces without visual composition charts or interactive triggers.
  - Zero fake metrics, placeholder `%` numbers, or ungrounded hardware estimates (`Not supported` / `Unavailable` displayed distinctly from `0`).

## 2. Color System & Curated Themes

### Theme 1: Ferrous Obsidian (Default Dark)
| Token | Hex / Value | Role |
| --- | --- | --- |
| `--bg-canvas` | `#0A0D12` | Primary application shell & frame backdrop |
| `--bg-surface` | `#111620` | Primary workspace panes & bento panels |
| `--bg-surface-glass` | `rgba(17, 22, 32, 0.78)` | Frosted Liquid Glass cards & floating overlays (`backdrop-filter: blur(18px) saturate(160%)`) |
| `--bg-elevated` | `#182030` | Popovers, Command Palette, Inspector drawers |
| `--border-hairline` | `#253044` | 1px panel separators |
| `--border-specular` | `rgba(255, 255, 255, 0.10)` | Top/left glass edge catchlight |
| `--accent-primary` | `#FF6B35` | Primary Rust Forge CTA, active indicator bar, primary ring |
| `--accent-primary-ink` | `#0A0D12` | Text on `#FF6B35` buttons |
| `--accent-telemetry` | `#38BDF8` | Mercury Cyan — throughput gauges, read metrics, AI/telemetry series |
| `--text-primary` | `#F1F5F9` | Primary UI labels and numerical readouts |
| `--text-secondary` | `#94A3B8` | Supporting labels, paths, secondary units |
| `--semantic-safe` | `#22C55E` | Safe regenerable artifacts & healthy SMART state |
| `--semantic-warning` | `#F59E0B` | Review-required targets & elevated temperature |
| `--semantic-danger` | `#F43F5E` | Destructive confirmation, guarded lock patterns |

### Theme 2: Porcelain Glass (Light Studio)
- `--bg-canvas`: `#F3F5F8`, `--bg-surface`: `#FFFFFF`, `--bg-surface-glass`: `rgba(255, 255, 255, 0.84)`, `--bg-elevated`: `#E9EEF5`, `--border-hairline`: `#D7E0EC`, `--accent-primary`: `#D9480F`, `--accent-primary-ink`: `#FFFFFF`, `--accent-telemetry`: `#0284C7`, `--text-primary`: `#0F172A`, `--text-secondary`: `#475569`.

### Theme 3: Liquid Cobalt (`#070B14` canvas, `#38BDF8` primary + `#22D3EE` teal highlight)
### Theme 4: Titanium Graphite (`#0D0E11` canvas, `#F59E0B` amber primary + `#CBD5E1` steel secondary)

## 3. Typography & Numerical Precision
- **Display / Headings:** `'Space Grotesk Variable'`, sans-serif (`-0.025em` tracking, weights `500`–`700`).
- **UI Body & Controls:** `'Geist Variable'`, system-ui, sans-serif (`13px`–`14px`, crisp `1.45` leading).
- **Paths, Hashes, Sizes & Telemetry:** `'Geist Mono Variable'`, monospace (`tabular-nums`, `lining-nums`).

## 4. 3D Liquid Aperture Scene & GSAP Motion
- **Single R3F Canvas Rule (`ow-3d-engineering`):** Exactly one `@react-three/fiber` `<Canvas>` exists in the Overview cockpit (`LiquidApertureEmblem`), rendering a liquid chrome-copper procedural shader torus/orb inside `<Suspense>` with:
  - SVG still fallback (`public/rustydisk-logo.svg`) visible immediately before WebGL init and whenever WebGL fails or `prefers-reduced-motion` is enabled.
  - `dpr={[1, 2]}`, `frameloop` paused on `document.hidden`, explicit geometry/material/renderer disposal on unmount.
- **GSAP Choreography (`gsap-react`):** All list staggers, metric ticker transitions, sidebar sliding indicator pills, and modal transitions run via `useGSAP()` scoped cleanly with automatic cleanup (`ctx.revert()`) and `gsap.matchMedia()` reduced-motion fallbacks. Animate exclusively with `transform` and `opacity`.

## 5. Desktop Shell Geometry & Layout Principles
- Custom frameless Windows 11 overlay titlebar (`38px` drag bar + crisp Win32 Minimize / Maximize / Close controls), collapsible sidebar (`228px` expanded / `60px` rail), persistent `28px` bottom telemetry status strip (`RustyDisk` · Scan Mode · Live Drive Space · `Ctrl+K` Command Palette).
- All workspaces use asymmetric CSS Grids and visual summary charts at the top — never flat text lists alone — collapsing cleanly below `768px` (`0px` horizontal overflow).
- All user-visible destructive operations require explicit review, live path revalidation, and Trash-by-default safeguards.
