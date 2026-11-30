# Browser-Based Photo & Design Editor

A fully client-side photo and design editor built with React, Vite, and Tailwind CSS. Edit images in-browser with layers, non-destructive adjustments, crop, rotate/flip, before/after comparison, and export to PNG/JPG/WebP.

## Live Demo
[Watch the Loom demo](https://www.loom.com/share/f7bcc6d03aa042caac8ad4a7f8430f23)

## Features
- **Canvas workspace** — open image, zoom, pan, fit/reset
- **Crop** — aspect-ratio presets (1:1, 16:9, 4:3, 3:2, Free)
- **Transforms** — rotate 90°, flip horizontal/vertical
- **Adjustments** — brightness, contrast, saturation, blur, sepia, grayscale + presets
- **Before/After slider** — compare edits with original
- **Layers** — text, shapes, and image layers with drag & resize handles
- **Layer panel** — reorder, hide, lock, opacity, blend modes
- **History** — unlimited undo/redo (Ctrl+Z / Ctrl+Y)
- **Keyboard shortcuts** — V (layers), C (crop), T (text), Del (delete), +/- (zoom), 0 (fit)
- **Export** — PNG/JPG/WebP with quality and scale options
- **Persistence** — save/load projects to IndexedDB
- **Theme** — dark/light mode toggle

## Tech Stack
- React 18
- Vite
- Tailwind CSS
- Lucide React (icons)
- Canvas 2D API
- IndexedDB

## Run Locally
```bash
# Clone the repo
git clone https://github.com/himanshujangid0477/photoeditor.git
cd photoeditor

# Install dependencies
npm install

# Start dev server
npm run dev