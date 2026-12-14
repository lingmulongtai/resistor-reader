# Resistor Color Code Reader

[日本語](README.md)

A static web app that decodes resistor color bands from a photo simply by drawing a line across the resistor body. Powered entirely by classical browser-side image processing—no AI, no cloud uploads.

**Live Demo: https://lingmulongtai.github.io/resistor-reader/**

![Resistor Color Code Reader desktop result view in English UI showing 4.7 kΩ ±5%](docs/screenshots/desktop-en.png)

## Features

- **100% Browser-Side, No AI**: Decodes bands using deterministic Canvas pixel sampling and CIE Lab / CIEDE2000 + HSV image processing.
- **4-, 5-, and 6-Band Support**: Calculates resistance (`Ω` / `kΩ` / `MΩ` / `GΩ`), tolerance (`±%`), and 6-band temperature coefficient (`ppm/K`).
- **Zoom, Pan & Precision Loupe**: Pinch or scroll-wheel up to 8× zoom, pan with two fingers or `Space` + drag, and inspect exact endpoints with a live magnifier loupe while dragging handles.
- **One-Tap Editing & Manual Calculator Mode**: Close color calls are highlighted with dashed chips and hints so you can fix a band in one tap—or use the band chips directly with no photo at all.
- **Auto Orientation & Quick Flip**: Detects reading direction from metallic gold/silver bands, band-spacing asymmetry, and IEC color-role rules, with a one-click **Flip** button whenever orientation is ambiguous.
- **E24 / E96 Standard Series Lookup**: Checks exact matches or reports the nearest standard E24 and E96 resistor values with percentage deviation.
- **Bilingual Japanese / English UI**: Automatically selects Japanese for `ja*` browsers and English otherwise, with a live `JA / EN` header toggle that preserves your loaded photo, trace line, and band state.

## How to Use

![Animated demo showing a line traced across a resistor to decode 4.7 kΩ ±5%](docs/screenshots/trace-demo.gif)

1. **Load a photo** — Tap **Take photo** or **Choose image** (or drag and drop an image on desktop).
2. **Trace across the resistor** — Drag a line from one end of the resistor body to the other across all color bands (tap-start then tap-end is also supported).
3. **Zoom & fine-tune with the loupe** — If the resistor is small in the frame, zoom in with `+ / −`, pinch, or mouse wheel, then drag either endpoint handle while watching the precision loupe.
4. **Verify & tweak if needed** — Check the decoded resistance and E24 / E96 match. Tap any color chip to adjust a misread band, or tap **Flip** if the band order is reversed.

| Zoom + Precision Loupe | Color-Chip Dropdown Editor |
| :---: | :---: |
| ![Zoomed canvas with precision loupe active while dragging an endpoint handle](docs/screenshots/zoom-loupe.png) | ![Custom sketchbook color-chip dropdown open on the multiplier band](docs/screenshots/band-dropdown.png) |

| Mobile View (390 px) | Japanese UI (Desktop 1280 px) |
| :---: | :---: |
| ![Mobile 390px result view showing traced resistor and decoded 4.7 kΩ bands](docs/screenshots/mobile-result.png) | ![Desktop 1280px result view in Japanese UI](docs/screenshots/desktop-ja.png) |

## Shooting Tips

- **Even lighting**: Avoid harsh shadows and glossy specular glare; shoot under soft, uniform light.
- **White background**: Place the resistor on plain white paper.
- **Keep it horizontal**: Align the resistor body horizontally so the color bands stand vertically.
- **Fill the frame**: Focus sharply and shoot close so the resistor fills the frame.

## How It Works

All analysis runs locally in `app.js` and `decode.js` through the following pipeline:

```mermaid
flowchart TD
  A["Full-Res Offscreen Canvas (capped at 4000 px long side)"] --> B["Perpendicular Strip Sampling (160–360 pts, 80% trimmed mean)"]
  B --> C["1D 3-Point Median Smoothing"]
  C --> D["Lab Density Clustering for Body Color (ΔE76 ≤ 12)"]
  D --> E["Body-Anchored White Balance (80% blend, gains 0.72–1.42)"]
  E --> F["Adaptive ΔE76 Band Segmentation (threshold 13–24)"]
  F --> G["Core Median RGB Classification via CIEDE2000 + HSV Heuristics"]
  G --> H["3-Stage Auto Orientation (Gold/Silver → Spacing → Color Rules)"]
  H --> I["4/5/6-Band Decode + E24/E96 Logarithmic Lookup"]
```

1. **Zoom-Independent Line Sampling (`app.js`: `sampleLinePixels` / `decode.js`: `computeSamplingParams`)**
   Loaded images are drawn onto an offscreen `<canvas>` capped at `4000 px` on the longest side so sampling is independent of viewport size and zoom. Along the normalized line, `160–360` points are sampled; at each point a perpendicular strip of half-width `2–16 px` (~1.5% of line length) is collected, sorted by luma (`0.299R + 0.587G + 0.114B`), and averaged after discarding the brightest 20% (**80% trimmed mean**) to suppress specular glare on cylindrical ceramic bodies.
2. **1D Median Smoothing (`medianSmoothProfile`)**
   A per-channel 3-point median filter removes single-pixel noise along the 1D RGB profile while preserving crisp band boundaries.
3. **Body Color Estimation (`estimateBodyColor`)**
   Samples are converted to CIE Lab and clustered by density (`ΔE76 ≤ 12`, with a `0.75` penalty for very dark `L ≤ 30` clusters). The mode cluster's median RGB estimates the resistor body color, and the 90th-percentile internal `ΔE76` spread sets the noise floor.
4. **Body-Anchored White Balance (`computeWhiteBalanceGains` / `applyWhiteBalance`)**
   The estimated body HSV is matched against canonical resistor body references—beige carbon-film (`[212, 180, 132]`), blue metal-film (`[90, 158, 206]`), pale green (`[132, 178, 150]`), or gray-world neutral—and per-channel gains are blended conservatively at 80% and clamped to `[0.72, 1.42]`.
5. **Adaptive ΔE Band Segmentation (`segmentBandRuns`)**
   Each sample's `ΔE76` distance from the white-balanced body Lab is thresholded adaptively using `clamp(max(13, noiseFloor × 2.1 + 4), 13, 24)`. The segmenter closes tiny 1–2 sample internal gaps (`ΔE76 < 18`), splits wide runs (`≥ 13%` of line length) at sharp internal color jumps (`ΔE76 > 26`), merges micro-separated same-color fragments (`ΔE76 < 14`), trims 20% from each run's edges to take an interior core median RGB, filters edge-touching background overshoot runs, and keeps at most the 6 strongest-contrast runs.
6. **CIEDE2000 + HSV Classification (`classifyColor`)**
   Each band's core RGB is scored against all 12 standard IEC 60062 colors using **CIEDE2000** perceptual distance plus domain-specific HSV/Lab heuristics to disambiguate classic resistor paint confusions (brown vs. red vs. orange, yellow vs. gold, and white vs. silver vs. gray vs. black). Bands with a small runner-up margin (`< 6.5`) or high distance (`> 20`) are flagged as close calls in the UI.
7. **Automatic Orientation (`orientBands`)**
   Bands are oriented so the tolerance band is placed last using a 3-stage cascade: (1) metallic gold/silver tolerance band goes last (4/5-band), (2) band-spacing asymmetry (wider gap before tolerance/tempco with ratio `≥ 1.28` and diff `≥ 0.03`), and (3) standard color-role validity rules (score diff `≥ 3`). If orientation remains uncertain, the UI flags it and highlights the **Flip** button.
8. **Decoding & E-Series Lookup (`decodeBands` / `findNearestESeries`)**
   Computes formatted resistance, tolerance, and optional temperature coefficient, and searches adjacent decades of E24 and E96 for the nearest standard value by minimum logarithmic ratio distance `|ln(R / R_std)|`.

## Accuracy & Limitations

- Strong color casts, harsh specular highlights, or soft focus can cause confusion between visually close paints—especially **brown / red / orange**, **yellow / gold**, and **gray / silver / white**.
- On blue or pale-green metal-film bodies, bands whose hue sits close to the body color may have lower contrast and be harder to segment.
- Symmetric band layouts (for example, a 5-band 1% resistor with brown on both ends and nearly uniform spacing) can have ambiguous orientation; use the **Flip** button when the reading looks reversed.
- Always double-check critical resistance values with a multimeter before soldering.

## Privacy

- Photos stay strictly inside your browser's memory and `<canvas>`—no image data is ever uploaded or stored on any server.
- The only external network request made by the app is loading web fonts from Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`). Clicking the optional GitHub Star link opens GitHub in a new tab.
- Only your chosen UI language (`ja` or `en`) is saved locally in `localStorage` under `resistor-reader:lang`.

## Browser Support

Works on modern evergreen desktop and mobile browsers supporting Canvas 2D, Pointer Events, ES6+, and the Web Animations API (Chrome, Safari, Firefox, and Edge).

## Development

No build step, bundler, or runtime dependencies are required—everything is served directly as static files.

### Running Tests

Run the unit test suite (decoding, image-processing pipeline, viewport math, and i18n dictionary integrity) with Node's built-in test runner:

```sh
node --test
```

### Serving Locally

Serve the repository root with any static HTTP server:

```sh
python3 -m http.server 8000
# or
npx serve .
```

Then open `http://localhost:8000` in your browser.

## File Structure

```text
resistor-reader/
├── index.html          # App markup and hand-drawn SVG symbols
├── style.css           # Sketchbook theme and responsive layout
├── i18n.js             # JA/EN dictionary, locale detection, and string formatter
├── decode.js           # Pure-JS color spaces, segmentation, classification, orientation, E24/E96
├── app.js              # Canvas gestures, zoom/pan/loupe, and reactive UI rendering
├── decode.test.js      # Unit tests for decoding, synthetic line analysis, and viewport math
├── i18n.test.js        # Unit tests for JA/EN key parity, non-empty strings, and locale detection
├── README.md           # Japanese documentation
├── README.en.md        # English documentation (this file)
└── docs/
    └── screenshots/    # Screenshots and demo GIF referenced by the READMEs
```
