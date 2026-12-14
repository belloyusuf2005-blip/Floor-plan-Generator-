# Floor Plan Generator

An interactive, zero-build browser app for generating architectural concept floor plans from plot dimensions, room counts, and plain-English prompts.

## Features

- **Multiple layout topologies**: Open-Plan Front, Central Corridor, Courtyard / L-Wing, and 2-Storey Duplex (with aligned ground & first floor plans + staircase).
- **Natural-language room parsing**: Recognizes extras and quantities (e.g., `dining`, `2 offices`, `study`, `pantry`, `walk-in closet`, `garage`, `veranda`, `laundry`, `guest`, `prayer`, `balcony`, `2-storey`).
- **Architectural CAD rendering**:
  - Plot boundary & setback lines, exterior dimension lines, North arrow, and scale bar
  - Door openings with swing arcs, garage shutter doors, double-line exterior windows, and open-plan archway dividers
  - Scaled room furniture & plumbing fixtures
  - Three themes: **Blueprint**, **Architectural Print**, and **Dark CAD**
  - Metric (`m` / `m²`) and Imperial (`ft` / `sq ft`) unit support
- **Interactive editing & exports**:
  - Pan/zoom viewport and clickable **Room Inspector** + **Room Schedule** (rename rooms, adjust target areas, or swap room positions)
  - Quick presets and `localStorage` saved designs
  - Export to **SVG**, **PNG**, or **Print / PDF**

## Project Structure

- `index.html` — Application shell and controls
- `css/styles.css` — Responsive blueprint UI and print styles
- `js/layout-engine.js` — Deterministic geometry engine and SVG renderer (browser + Node CommonJS)
- `js/app.js` — Interactive UI state, pan/zoom, inspector, presets, and exports
- `tests/layout-engine.test.js` — Node unit tests verifying layout invariants

## Running Locally & Tests

Open `index.html` directly in any browser (or serve the folder with any static server).

Run unit tests with Node.js (v18+):

```bash
node --test tests/layout-engine.test.js
```
