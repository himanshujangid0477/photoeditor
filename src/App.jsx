import React, { useState, useRef, useEffect } from 'react';
import {
  Sun, Moon, Download, Upload, Undo2, Redo2, Save,
  ZoomIn, ZoomOut, Maximize, RotateCw, FlipHorizontal, FlipVertical,
  Crop, Check, X, Sliders, Eye, EyeOff, Type, Square, Circle, Trash2,
  Lock, Unlock, ArrowUp, ArrowDown, Image as ImageIcon, Layers,
} from 'lucide-react';

const ASPECT_RATIOS = [
  { name: 'Free', value: null },
  { name: '1:1', value: 1 },
  { name: '16:9', value: 16 / 9 },
  { name: '4:3', value: 4 / 3 },
  { name: '3:2', value: 3 / 2 },
];

const FILTER_PRESETS = {
  Default: { brightness: 100, contrast: 100, saturation: 100, blur: 0, sepia: 0, grayscale: 0 },
  Grayscale: { brightness: 100, contrast: 120, saturation: 0, blur: 0, sepia: 0, grayscale: 100 },
  Vintage: { brightness: 95, contrast: 95, saturation: 80, blur: 0, sepia: 40, grayscale: 0 },
  Cinematic: { brightness: 105, contrast: 130, saturation: 110, blur: 0, sepia: 10, grayscale: 0 },
  SoftFocus: { brightness: 100, contrast: 90, saturation: 95, blur: 2, sepia: 5, grayscale: 0 },
};

const ADJ_SLIDERS = [
  { key: 'brightness', label: 'Brightness', min: 0, max: 200, unit: '%' },
  { key: 'contrast', label: 'Contrast', min: 0, max: 200, unit: '%' },
  { key: 'saturation', label: 'Saturation', min: 0, max: 200, unit: '%' },
  { key: 'sepia', label: 'Sepia', min: 0, max: 100, unit: '%' },
  { key: 'grayscale', label: 'Grayscale', min: 0, max: 100, unit: '%' },
  { key: 'blur', label: 'Blur', min: 0, max: 10, unit: 'px' },
];

const BLEND_MODES = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn'];
const DEFAULT_ADJ = { brightness: 100, contrast: 100, saturation: 100, blur: 0, sepia: 0, grayscale: 0 };
const DEFAULT_CROP = { x: 10, y: 10, width: 80, height: 80 };
const MAX_HISTORY = 50;

const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});

const filterString = (a) =>
  `brightness(${a.brightness}%) contrast(${a.contrast}%) saturate(${a.saturation}%) blur(${a.blur}px) sepia(${a.sepia}%) grayscale(${a.grayscale}%)`;

// Draw an image with the given rotation/flip into a new canvas (used by Crop and Export)
const drawTransformed = (img, rotation, flipH, flipV, scale = 1) => {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  const swap = rotation % 180 !== 0;
  const c = document.createElement('canvas');
  c.width = Math.round((swap ? natH : natW) * scale);
  c.height = Math.round((swap ? natW : natH) * scale);
  const ctx = c.getContext('2d');
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  ctx.drawImage(img, -(natW * scale) / 2, -(natH * scale) / 2, natW * scale, natH * scale);
  return c;
};

export default function App() {
  const [isDark, setIsDark] = useState(true);
  const [imageSrc, setImageSrc] = useState(null);
  const [imageName, setImageName] = useState('project');

  // Canvas viewport
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0 });
  const imgRef = useRef(null);
  const cropWrapRef = useRef(null);

  // Transforms
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);

  // Tools
  const [activeTool, setActiveTool] = useState('adjust');
  const [cropRatio, setCropRatio] = useState(null);
  const [cropBox, setCropBox] = useState({ ...DEFAULT_CROP });
  const cropDrag = useRef(null);

  // Adjustments
  const [adjustments, setAdjustments] = useState({ ...DEFAULT_ADJ });
  const [activePreset, setActivePreset] = useState('Default');

  // Before/After slider
  const [baValue, setBaValue] = useState(100);

  // Layers
  const [layers, setLayers] = useState([]);
  const [activeLayerId, setActiveLayerId] = useState(null);
  const [draggingLayerId, setDraggingLayerId] = useState(null);
  const [resizingLayerId, setResizingLayerId] = useState(null);
  const [resizeHandle, setResizeHandle] = useState(null);
  const layerDragStart = useRef({ x: 0, y: 0 });
  const resizeStart = useRef({ startX: 0, startY: 0, startW: 0, startH: 0, startLX: 0, startLY: 0 });

  // History (refs avoid stale closures; strings are shared by reference, so this stays light)
  const historyRef = useRef([]);
  const indexRef = useRef(-1);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const stateRef = useRef({});
  stateRef.current = { imageSrc, layers, adjustments, rotation, flipH, flipV };

  // Export modal
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFormat, setExportFormat] = useState('png');
  const [exportQuality, setExportQuality] = useState(90);
  const [exportScale, setExportScale] = useState(1);

  // IndexedDB
  const [savedProjects, setSavedProjects] = useState([]);

  // ---------- History ----------
  const syncHistoryFlags = () => {
    setCanUndo(indexRef.current > 0);
    setCanRedo(indexRef.current < historyRef.current.length - 1);
  };

  const makeSnapshot = (s) => ({
    imageSrc: s.imageSrc,
    layers: s.layers.map(l => ({ ...l })),
    adjustments: { ...s.adjustments },
    rotation: s.rotation,
    flipH: s.flipH,
    flipV: s.flipV,
  });

  const pushHistory = (partial = {}) => {
    const snap = makeSnapshot({ ...stateRef.current, ...partial });
    stateRef.current = snap;
    const next = historyRef.current.slice(0, indexRef.current + 1);
    next.push(snap);
    if (next.length > MAX_HISTORY) next.shift();
    historyRef.current = next;
    indexRef.current = next.length - 1;
    syncHistoryFlags();
  };

  const resetHistory = (s) => {
    historyRef.current = [makeSnapshot(s)];
    indexRef.current = 0;
    syncHistoryFlags();
  };

  const restoreSnapshot = (idx) => {
    const s = historyRef.current[idx];
    if (!s) return;
    const snap = makeSnapshot(s);
    setImageSrc(snap.imageSrc);
    setLayers(snap.layers);
    setAdjustments(snap.adjustments);
    setRotation(snap.rotation);
    setFlipH(snap.flipH);
    setFlipV(snap.flipV);
    stateRef.current = snap;
    indexRef.current = idx;
    syncHistoryFlags();
  };

  const handleUndo = () => { if (indexRef.current > 0) restoreSnapshot(indexRef.current - 1); };
  const handleRedo = () => { if (indexRef.current < historyRef.current.length - 1) restoreSnapshot(indexRef.current + 1); };

  // ---------- Image upload ----------
  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setImageName(file.name.replace(/\.[^.]+$/, ''));
    const reader = new FileReader();
    reader.onload = (ev) => {
      const src = ev.target.result;
      setImageSrc(src);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setRotation(0);
      setFlipH(false);
      setFlipV(false);
      setLayers([]);
      setActiveLayerId(null);
      setAdjustments({ ...DEFAULT_ADJ });
      setActivePreset('Default');
      setBaValue(100);
      setActiveTool('adjust');
      resetHistory({ imageSrc: src, layers: [], adjustments: { ...DEFAULT_ADJ }, rotation: 0, flipH: false, flipV: false });
    };
    reader.readAsDataURL(file);
  };

  const resetAdjustments = () => {
    setAdjustments({ ...DEFAULT_ADJ });
    setActivePreset('Default');
    pushHistory({ adjustments: { ...DEFAULT_ADJ } });
  };

  const applyPreset = (key) => {
    const p = { ...FILTER_PRESETS[key] };
    setAdjustments(p);
    setActivePreset(key);
    pushHistory({ adjustments: p });
  };

  // ---------- Zoom / Pan ----------
  const handleWheel = (e) => {
    if (!imageSrc || activeTool === 'crop') return;
    setZoom(z => clamp(z - e.deltaY * 0.002, 0.1, 5));
  };

  const handlePointerDown = (e) => {
    if (!imageSrc || activeTool === 'crop' || draggingLayerId || resizingLayerId) return;
    setActiveLayerId(null); // clicking empty canvas deselects (layers stop propagation)
    setIsPanning(true);
    panStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const handleCropMove = (e) => {
    const d = cropDrag.current;
    const rect = cropWrapRef.current?.getBoundingClientRect();
    if (!d || !rect) return;
    const dxp = ((e.clientX - d.x) / rect.width) * 100;
    const dyp = ((e.clientY - d.y) / rect.height) * 100;
    const b = d.box;

    if (d.mode === 'move') {
      setCropBox({ ...b, x: clamp(b.x + dxp, 0, 100 - b.width), y: clamp(b.y + dyp, 0, 100 - b.height) });
      return;
    }

    const MIN = 5;
    let left = b.x, right = b.x + b.width, top = b.y, bottom = b.y + b.height;
    if (d.mode.includes('w')) left = clamp(b.x + dxp, 0, right - MIN);
    if (d.mode.includes('e')) right = clamp(b.x + b.width + dxp, left + MIN, 100);
    if (d.mode.includes('n')) top = clamp(b.y + dyp, 0, bottom - MIN);
    if (d.mode.includes('s')) bottom = clamp(b.y + b.height + dyp, top + MIN, 100);

    if (cropRatio) {
      const aspect = rect.width / rect.height;
      let w = right - left;
      let h = (w * aspect) / cropRatio;
      const availH = d.mode.includes('n') ? bottom : 100 - top;
      if (h > availH) { h = availH; w = (h * cropRatio) / aspect; }
      if (d.mode.includes('w')) left = right - w; else right = left + w;
      if (d.mode.includes('n')) top = bottom - h; else bottom = top + h;
    }
    setCropBox({ x: left, y: top, width: right - left, height: bottom - top });
  };

  const handlePointerMove = (e) => {
    if (cropDrag.current) {
      handleCropMove(e);
    } else if (isPanning) {
      setPan({ x: e.clientX - panStart.current.x, y: e.clientY - panStart.current.y });
    } else if (draggingLayerId) {
      const dx = (e.clientX - layerDragStart.current.x) / zoom;
      const dy = (e.clientY - layerDragStart.current.y) / zoom;
      setLayers(prev => prev.map(l => l.id === draggingLayerId ? { ...l, x: l.x + dx, y: l.y + dy } : l));
      layerDragStart.current = { x: e.clientX, y: e.clientY };
    } else if (resizingLayerId && resizeHandle) {
      const dx = (e.clientX - resizeStart.current.startLX) / zoom;
      const dy = (e.clientY - resizeStart.current.startLY) / zoom;
      const r = resizeStart.current;
      setLayers(prev => prev.map(l => {
        if (l.id !== resizingLayerId) return l;
        let w = r.startW, h = r.startH, x = r.startX, y = r.startY;
        if (resizeHandle.includes('e')) w = Math.max(20, r.startW + dx);
        if (resizeHandle.includes('w')) { w = Math.max(20, r.startW - dx); x = r.startX + (r.startW - w); }
        if (resizeHandle.includes('s')) h = Math.max(20, r.startH + dy);
        if (resizeHandle.includes('n')) { h = Math.max(20, r.startH - dy); y = r.startY + (r.startH - h); }
        return { ...l, x, y, width: w, height: h };
      }));
    }
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    cropDrag.current = null;
    if (draggingLayerId || resizingLayerId) {
      setDraggingLayerId(null);
      setResizingLayerId(null);
      setResizeHandle(null);
      pushHistory();
    }
  };

  const resetView = () => { setZoom(1); setPan({ x: 0, y: 0 }); };

  // ---------- Layers ----------
  const addLayer = (layer) => {
    const next = [...layers, layer];
    setLayers(next);
    setActiveLayerId(layer.id);
    setActiveTool('layers');
    pushHistory({ layers: next });
  };

  const addTextLayer = () => {
    if (!imageSrc) return;
    const t = prompt('Enter text:', 'New Text');
    if (!t) return;
    addLayer({ id: `l-${Date.now()}`, type: 'text', content: t, x: 50, y: 50, fontSize: 24, color: '#FFFFFF', opacity: 100, visible: true, locked: false, blendMode: 'normal' });
  };

  const addShapeLayer = (shape) => {
    if (!imageSrc) return;
    addLayer({ id: `l-${Date.now()}`, type: 'shape', shape, x: 80, y: 80, width: 100, height: 100, color: '#3B82F6', opacity: 100, visible: true, locked: false, blendMode: 'normal' });
  };

  const addImageLayer = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file || !imageSrc) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      addLayer({ id: `l-${Date.now()}`, type: 'image', src: ev.target.result, x: 100, y: 100, width: 200, height: 150, opacity: 100, visible: true, locked: false, blendMode: 'normal' });
    };
    reader.readAsDataURL(file);
  };

  const deleteLayer = (id) => {
    const next = layers.filter(l => l.id !== id);
    setLayers(next);
    if (activeLayerId === id) setActiveLayerId(null);
    pushHistory({ layers: next });
  };

  const toggleVisibility = (id) => {
    const next = layers.map(l => l.id === id ? { ...l, visible: !l.visible } : l);
    setLayers(next);
    pushHistory({ layers: next });
  };

  const toggleLock = (id) => {
    const next = layers.map(l => l.id === id ? { ...l, locked: !l.locked } : l);
    setLayers(next);
    pushHistory({ layers: next });
  };

  // 'up' moves the layer toward the top of the stack (drawn later = in front)
  const moveLayer = (id, dir) => {
    const i = layers.findIndex(l => l.id === id);
    const j = dir === 'up' ? i + 1 : i - 1;
    if (i < 0 || j < 0 || j >= layers.length) return;
    const next = [...layers];
    [next[i], next[j]] = [next[j], next[i]];
    setLayers(next);
    pushHistory({ layers: next });
  };

  const updateLayerProp = (id, prop, val) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, [prop]: val } : l));
  };

  const handleLayerDragStart = (e, layer) => {
    e.stopPropagation();
    setActiveLayerId(layer.id);
    if (layer.locked) return;
    setDraggingLayerId(layer.id);
    layerDragStart.current = { x: e.clientX, y: e.clientY };
  };

  const handleResizeStart = (e, layer, handle) => {
    e.stopPropagation();
    setActiveLayerId(layer.id);
    setResizingLayerId(layer.id);
    setResizeHandle(handle);
    resizeStart.current = { startX: layer.x, startY: layer.y, startW: layer.width, startH: layer.height, startLX: e.clientX, startLY: e.clientY };
  };

  // ---------- Transforms ----------
  const rotateRight = () => {
    const nr = (rotation + 90) % 360;
    setRotation(nr);
    pushHistory({ rotation: nr });
  };

  const toggleFlip = (axis) => {
    if (axis === 'h') { const n = !flipH; setFlipH(n); pushHistory({ flipH: n }); }
    else { const n = !flipV; setFlipV(n); pushHistory({ flipV: n }); }
  };

  // ---------- Crop ----------
  const enterCrop = async () => {
    if (!imageSrc) return;
    if (activeTool === 'crop') { setActiveTool('adjust'); return; }
    // Bake rotation/flip into the pixels first so the crop box matches what is shown
    if (rotation !== 0 || flipH || flipV) {
      try {
        const img = await loadImage(imageSrc);
        const src = drawTransformed(img, rotation, flipH, flipV).toDataURL();
        setImageSrc(src);
        setRotation(0);
        setFlipH(false);
        setFlipV(false);
        pushHistory({ imageSrc: src, rotation: 0, flipH: false, flipV: false });
      } catch (err) { console.error(err); return; }
    }
    setCropRatio(null);
    setCropBox({ ...DEFAULT_CROP });
    setActiveTool('crop');
  };

  const selectRatio = (r) => {
    setCropRatio(r.value);
    if (!r.value) { setCropBox({ ...DEFAULT_CROP }); return; }
    const rect = cropWrapRef.current?.getBoundingClientRect();
    const aspect = rect ? rect.width / rect.height : 1;
    let w = 70;
    let h = (w * aspect) / r.value;
    if (h > 80) { h = 80; w = (h * r.value) / aspect; }
    setCropBox({ x: (100 - w) / 2, y: (100 - h) / 2, width: w, height: h });
  };

  const startCropDrag = (e, mode) => {
    e.stopPropagation();
    cropDrag.current = { mode, x: e.clientX, y: e.clientY, box: { ...cropBox } };
  };

  const applyCrop = async () => {
    if (!imageSrc) return;
    try {
      const img = await loadImage(imageSrc);
      const cx = (cropBox.x / 100) * img.naturalWidth;
      const cy = (cropBox.y / 100) * img.naturalHeight;
      const cw = Math.max(1, Math.round((cropBox.width / 100) * img.naturalWidth));
      const ch = Math.max(1, Math.round((cropBox.height / 100) * img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      c.getContext('2d').drawImage(img, cx, cy, cw, ch, 0, 0, cw, ch);
      const src = c.toDataURL();
      setImageSrc(src);
      setCropBox({ ...DEFAULT_CROP });
      setActiveTool('adjust');
      pushHistory({ imageSrc: src });
    } catch (err) { console.error(err); }
  };

  // ---------- Export ----------
  const handleExport = async () => {
    if (!imageSrc) return;
    try {
      const img = await loadImage(imageSrc);
      const natW = img.naturalWidth;
      const natH = img.naturalHeight;
      const swap = rotation % 180 !== 0;
      const outW = Math.round((swap ? natH : natW) * exportScale);
      const outH = Math.round((swap ? natW : natH) * exportScale);

      const c = document.createElement('canvas');
      c.width = outW;
      c.height = outH;
      const ctx = c.getContext('2d');

      if (exportFormat === 'jpg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, outW, outH); }

      // Base image with filters, rotation and flips
      ctx.save();
      ctx.filter = filterString(adjustments);
      ctx.translate(outW / 2, outH / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      ctx.drawImage(img, -(natW * exportScale) / 2, -(natH * exportScale) / 2, natW * exportScale, natH * exportScale);
      ctx.restore();

      // Layers live in on-screen pixels of the (unrotated) image box; convert to output pixels
      const el = imgRef.current;
      const dw = el?.clientWidth || natW;
      const dh = el?.clientHeight || natH;
      const s = (natW / dw) * exportScale;

      for (const l of layers) {
        if (!l.visible) continue;
        const layerImg = l.type === 'image' ? await loadImage(l.src) : null; // wait for load BEFORE exporting

        ctx.save();
        ctx.globalAlpha = l.opacity / 100;
        ctx.globalCompositeOperation = l.blendMode === 'normal' ? 'source-over' : l.blendMode;
        ctx.translate(outW / 2 + (l.x - dw / 2) * s, outH / 2 + (l.y - dh / 2) * s);
        ctx.scale(s, s);

        if (l.type === 'text') {
          ctx.font = `bold ${l.fontSize}px sans-serif`;
          ctx.fillStyle = l.color;
          ctx.textBaseline = 'middle';
          ctx.fillText(l.content, 12, 8 + l.fontSize * 0.75);
        } else if (l.type === 'shape') {
          ctx.fillStyle = l.color;
          ctx.translate(4, 4); // matches the 4px padding of the on-screen layer box
          if (l.shape === 'rectangle') {
            ctx.fillRect(0, 0, l.width, l.height);
          } else {
            ctx.beginPath();
            ctx.ellipse(l.width / 2, l.height / 2, l.width / 2, l.height / 2, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (l.type === 'image' && layerImg) {
          ctx.translate(4, 4);
          // object-fit: cover
          const iw = layerImg.naturalWidth;
          const ih = layerImg.naturalHeight;
          const r = Math.max(l.width / iw, l.height / ih);
          const sw = l.width / r;
          const sh = l.height / r;
          ctx.drawImage(layerImg, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, l.width, l.height);
        }
        ctx.restore();
      }

      const mime = exportFormat === 'jpg' ? 'image/jpeg' : `image/${exportFormat}`;
      c.toBlob((blob) => {
        if (!blob) { alert('Export failed. Try a smaller scale or a different format.'); return; }
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = `${imageName}_edited.${exportFormat}`;
        link.href = url;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setShowExportModal(false);
      }, mime, exportQuality / 100);
    } catch (err) {
      console.error(err);
      alert('Export failed. See the console for details.');
    }
  };

  // ---------- IndexedDB ----------
  const openDB = () => new Promise((res, rej) => {
    const req = indexedDB.open('photo_editor_db', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('projects');
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });

  const loadProjects = async () => {
    try {
      const db = await openDB();
      const tx = db.transaction('projects', 'readonly');
      const all = await new Promise((resolve, reject) => {
        const q = tx.objectStore('projects').getAll();
        q.onsuccess = () => resolve(q.result);
        q.onerror = () => reject(q.error);
      });
      db.close();
      setSavedProjects(all);
    } catch (e) { console.error(e); }
  };
  useEffect(() => { loadProjects(); }, []);

  const saveProject = async () => {
    if (!imageSrc) return;
    const name = prompt('Project name:', imageName || 'My Project');
    if (!name) return;
    try {
      const db = await openDB();
      const tx = db.transaction('projects', 'readwrite');
      tx.objectStore('projects').put({ name, savedAt: Date.now(), data: { imageSrc, adjustments, layers, rotation, flipH, flipV, zoom, pan } }, name);
      await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
      db.close();
      await loadProjects();
    } catch (e) { console.error(e); }
  };

  const openProject = (p) => {
    const d = p.data;
    const adj = d.adjustments || { ...DEFAULT_ADJ };
    setImageSrc(d.imageSrc);
    setAdjustments(adj);
    setActivePreset('Custom');
    setLayers(d.layers || []);
    setActiveLayerId(null);
    setRotation(d.rotation || 0);
    setFlipH(d.flipH || false);
    setFlipV(d.flipV || false);
    setZoom(d.zoom || 1);
    setPan(d.pan || { x: 0, y: 0 });
    setImageName(p.name);
    setBaValue(100);
    setActiveTool('adjust');
    resetHistory({ imageSrc: d.imageSrc, layers: d.layers || [], adjustments: adj, rotation: d.rotation || 0, flipH: d.flipH || false, flipV: d.flipV || false });
  };

  const deleteProject = async (name) => {
    if (!confirm(`Delete "${name}"?`)) return;
    try {
      const db = await openDB();
      const tx = db.transaction('projects', 'readwrite');
      tx.objectStore('projects').delete(name);
      await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
      db.close();
      await loadProjects();
    } catch (e) { console.error(e); }
  };

  // ---------- Keyboard shortcuts (registered once; always calls the latest handlers) ----------
  const actionsRef = useRef({});
  actionsRef.current = {
    undo: handleUndo,
    redo: handleRedo,
    save: saveProject,
    deleteActive: () => { if (activeLayerId) deleteLayer(activeLayerId); },
    addText: addTextLayer,
    toggleCrop: enterCrop,
    showLayers: () => setActiveTool('layers'),
  };

  useEffect(() => {
    const h = (e) => {
      const t = e.target;
      const typing = t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' ||
        (t.tagName === 'INPUT' && ['text', 'number', 'search'].includes(t.type));
      if (typing) return;
      const a = actionsRef.current;
      const m = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();

      if (m) {
        if (k === 'z') { e.preventDefault(); e.shiftKey ? a.redo() : a.undo(); }
        else if (k === 'y') { e.preventDefault(); a.redo(); }
        else if (k === 's') { e.preventDefault(); a.save(); }
        return; // never treat Ctrl/Cmd + letter as a tool shortcut
      }
      if (e.key === 'Delete') a.deleteActive();
      else if (k === 'v') a.showLayers();
      else if (k === 'c') a.toggleCrop();
      else if (k === 't') { e.preventDefault(); a.addText(); }
      else if (e.key === '+' || e.key === '=') setZoom(z => clamp(+(z + 0.1).toFixed(2), 0.1, 5));
      else if (e.key === '-') setZoom(z => clamp(+(z - 0.1).toFixed(2), 0.1, 5));
      else if (e.key === '0') setZoom(1);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  // ---------- Derived ----------
  const filterStyle = filterString(adjustments);
  const activeLayer = layers.find(l => l.id === activeLayerId) || null;
  const imgTransform = `rotate(${rotation}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`;
  const imgSizeStyle = { maxWidth: 'calc(100vw - 420px)', maxHeight: 'calc(100vh - 200px)', display: 'block' };

  const toolBtn = (tool) =>
    `p-2 rounded text-xs flex flex-col items-center gap-1 transition ${activeTool === tool ? 'text-blue-500 bg-blue-500/10' : 'text-gray-400 hover:text-white hover:bg-gray-700/50'}`;

  return (
    <div className={`h-screen flex flex-col ${isDark ? 'bg-[#121417] text-[#E0E2E5]' : 'bg-gray-100 text-gray-900'} transition-colors`}>
      {/* Header */}
      <header className="h-14 border-b border-gray-700/60 flex items-center justify-between px-4 bg-[#1A1D21] shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center font-bold text-white text-xs">PE</div>
          <span className="font-bold tracking-wider text-sm text-white">PHOTO EDITOR</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleUndo} disabled={!canUndo} className="p-2 hover:bg-gray-700/50 disabled:opacity-30 rounded text-gray-400 transition" title="Undo (Ctrl+Z)"><Undo2 size={16} /></button>
          <button onClick={handleRedo} disabled={!canRedo} className="p-2 hover:bg-gray-700/50 disabled:opacity-30 rounded text-gray-400 transition" title="Redo (Ctrl+Y)"><Redo2 size={16} /></button>
          <button onClick={() => setIsDark(!isDark)} className="p-2 hover:bg-gray-700/50 text-gray-400 rounded transition" title="Toggle Theme">{isDark ? <Sun size={16} /> : <Moon size={16} />}</button>
          {imageSrc && (
            <>
              <button onClick={saveProject} className="p-2 hover:bg-gray-700/50 text-gray-400 rounded transition" title="Save project (Ctrl+S)"><Save size={16} /></button>
              <button onClick={() => setShowExportModal(true)} className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-1.5 rounded text-xs font-semibold flex items-center gap-2 shadow-lg shadow-blue-500/15" title="Export image"><Download size={14} /> Export</button>
            </>
          )}
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Left Toolbar */}
        <aside className="w-16 border-r border-gray-700/60 bg-[#1A1D21] flex flex-col items-center py-4 gap-4 shrink-0">
          <label className="cursor-pointer p-2 text-gray-400 hover:text-white hover:bg-gray-700/50 rounded" title="Upload Image">
            <Upload size={20} />
            <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
          </label>
          <div className="w-8 h-[1px] bg-gray-700/60" />
          <button onClick={enterCrop} className={toolBtn('crop')} title="Crop (C)"><Crop size={18} /><span>Crop</span></button>
          <button onClick={() => setActiveTool('adjust')} className={toolBtn('adjust')} title="Adjustments"><Sliders size={18} /><span>Adjust</span></button>
          <button onClick={() => setActiveTool('layers')} className={toolBtn('layers')} title="Layers (V)"><Layers size={18} /><span>Layers</span></button>
          <div className="w-8 h-[1px] bg-gray-700/60" />
          <button onClick={addTextLayer} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700/50 rounded text-xs flex flex-col items-center gap-1" title="Add Text (T)"><Type size={18} /><span>Text</span></button>
          <button onClick={() => addShapeLayer('rectangle')} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700/50 rounded text-xs flex flex-col items-center gap-1" title="Add Rectangle"><Square size={18} /><span>Rect</span></button>
          <button onClick={() => addShapeLayer('circle')} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700/50 rounded text-xs flex flex-col items-center gap-1" title="Add Circle"><Circle size={18} /><span>Circle</span></button>
          <label className="cursor-pointer p-2 text-gray-400 hover:text-white hover:bg-gray-700/50 rounded" title="Add Image Layer">
            <ImageIcon size={18} />
            <input type="file" accept="image/*" className="hidden" onChange={addImageLayer} />
          </label>
        </aside>

        {/* Canvas */}
        <main
          className="flex-1 bg-[#0F1114] relative overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing"
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          {imageSrc ? (
            <div
              className="relative select-none"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transition: (isPanning || draggingLayerId || resizingLayerId || cropDrag.current) ? 'none' : 'transform 0.1s ease-out',
              }}
            >
              <div ref={cropWrapRef} className="relative">
                {/* Edited image (always filtered) */}
                <img
                  ref={imgRef}
                  src={imageSrc}
                  alt="Canvas"
                  className="max-w-none pointer-events-none"
                  style={{ ...imgSizeStyle, transform: imgTransform, filter: filterStyle, transition: 'transform 0.2s ease-out, filter 0.1s ease' }}
                  draggable={false}
                />

                {/* Before/After: original on the left of the divider */}
                {baValue < 100 && (
                  <>
                    <div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ clipPath: `inset(0 ${100 - baValue}% 0 0)` }}>
                      <img
                        src={imageSrc}
                        alt="Original"
                        className="max-w-none pointer-events-none"
                        style={{ ...imgSizeStyle, transform: imgTransform, filter: 'none' }}
                        draggable={false}
                      />
                    </div>
                    <div className="absolute top-0 bottom-0 z-20 pointer-events-none" style={{ left: `${baValue}%` }}>
                      <div className="absolute top-0 bottom-0 w-0.5 -translate-x-1/2 bg-blue-500" />
                      <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center shadow-lg">
                        <div className="w-2 h-2 bg-white rounded-full" />
                      </div>
                    </div>
                  </>
                )}

                {/* Crop Overlay */}
                {activeTool === 'crop' && (
                  <div
                    onPointerDown={(e) => startCropDrag(e, 'move')}
                    className="absolute border-2 border-dashed border-blue-500 cursor-move z-30"
                    style={{ left: `${cropBox.x}%`, top: `${cropBox.y}%`, width: `${cropBox.width}%`, height: `${cropBox.height}%`, boxShadow: '0 0 0 9999px rgba(0,0,0,0.55)' }}
                  >
                    {['nw', 'ne', 'sw', 'se'].map(h => (
                      <div
                        key={h}
                        onPointerDown={(e) => startCropDrag(e, h)}
                        className="absolute w-3 h-3 bg-white border border-blue-500"
                        style={{
                          left: h.includes('w') ? -7 : undefined,
                          right: h.includes('e') ? -7 : undefined,
                          top: h.includes('n') ? -7 : undefined,
                          bottom: h.includes('s') ? -7 : undefined,
                          cursor: (h === 'nw' || h === 'se') ? 'nwse-resize' : 'nesw-resize',
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Layers */}
              {layers.map((layer) => {
                if (!layer.visible) return null;
                const isSelected = activeLayerId === layer.id;
                return (
                  <div
                    key={layer.id}
                    onPointerDown={(e) => handleLayerDragStart(e, layer)}
                    className={`absolute select-none p-1 ${layer.locked ? 'cursor-not-allowed' : 'cursor-move'} ${isSelected ? 'ring-2 ring-blue-500 shadow-lg' : ''}`}
                    style={{ left: `${layer.x}px`, top: `${layer.y}px`, opacity: layer.opacity / 100, mixBlendMode: layer.blendMode }}
                  >
                    {layer.type === 'text' && (
                      <span className="font-bold block py-1 px-2 whitespace-nowrap" style={{ fontSize: `${layer.fontSize}px`, color: layer.color }}>{layer.content}</span>
                    )}
                    {layer.type === 'shape' && layer.shape === 'rectangle' && (
                      <div style={{ width: `${layer.width}px`, height: `${layer.height}px`, backgroundColor: layer.color }} />
                    )}
                    {layer.type === 'shape' && layer.shape === 'circle' && (
                      <div style={{ width: `${layer.width}px`, height: `${layer.height}px`, borderRadius: '50%', backgroundColor: layer.color }} />
                    )}
                    {layer.type === 'image' && (
                      <img src={layer.src} alt="Layer" className="object-cover pointer-events-none max-w-none" style={{ width: `${layer.width}px`, height: `${layer.height}px` }} draggable={false} />
                    )}
                    {/* Text layers have no width/height, so they get no resize handles (use the Font size slider) */}
                    {isSelected && !layer.locked && layer.type !== 'text' && (
                      <>
                        {['nw', 'ne', 'sw', 'se'].map(h => (
                          <div
                            key={h}
                            onPointerDown={(e) => handleResizeStart(e, layer, h)}
                            className="absolute w-3 h-3 bg-white border-2 border-blue-500 rounded-full z-10"
                            style={{
                              left: h.includes('w') ? -6 : undefined,
                              right: h.includes('e') ? -6 : undefined,
                              top: h.includes('n') ? -6 : undefined,
                              bottom: h.includes('s') ? -6 : undefined,
                              cursor: (h === 'nw' || h === 'se') ? 'nwse-resize' : 'nesw-resize',
                            }}
                          />
                        ))}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-gray-500 text-sm flex flex-col items-center gap-3"><Upload size={32} /><span>Upload an image to start editing</span></div>
          )}

          {imageSrc && (
            <div
              className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-[#1A1D21]/95 backdrop-blur border border-gray-700/60 rounded-full px-4 py-2 text-xs shadow-lg z-40 cursor-default text-gray-200"
              onPointerDown={(e) => e.stopPropagation()}
              onWheel={(e) => e.stopPropagation()}
            >
              <button onClick={() => setZoom(z => Math.max(0.1, +(z - 0.1).toFixed(2)))} className="hover:text-blue-400 text-gray-400 transition" title="Zoom out"><ZoomOut size={16} /></button>
              <span className="w-12 text-center font-mono">{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom(z => Math.min(5, +(z + 0.1).toFixed(2)))} className="hover:text-blue-400 text-gray-400 transition" title="Zoom in"><ZoomIn size={16} /></button>
              <button onClick={resetView} className="hover:text-blue-400 text-gray-400 flex items-center gap-1 transition"><Maximize size={14} /> Fit</button>
              <div className="w-px h-4 bg-gray-700/60" />
              <button onClick={rotateRight} className="hover:text-blue-400 text-gray-400 transition" title="Rotate 90°"><RotateCw size={16} /></button>
              <button onClick={() => toggleFlip('h')} className="hover:text-blue-400 text-gray-400 transition" title="Flip Horizontal"><FlipHorizontal size={16} /></button>
              <button onClick={() => toggleFlip('v')} className="hover:text-blue-400 text-gray-400 transition" title="Flip Vertical"><FlipVertical size={16} /></button>
              <div className="w-px h-4 bg-gray-700/60" />
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-gray-400">Compare</span>
                <input type="range" min={0} max={100} value={baValue} onChange={(e) => setBaValue(Number(e.target.value))} className="w-24 accent-blue-500 h-1 cursor-pointer" />
              </div>
            </div>
          )}
        </main>

        {/* Right Sidebar */}
        <aside className="w-72 border-l border-gray-700/60 bg-[#1A1D21] flex flex-col shrink-0 text-[#E0E2E5]">
          <div className="p-4 border-b border-gray-700/60">
            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-400">Settings & Tools</h2>
          </div>
          <div className="flex-1 p-4 space-y-5 overflow-y-auto">
            {activeTool === 'crop' && (
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Crop Ratio Presets</h3>
                <div className="grid grid-cols-2 gap-2">
                  {ASPECT_RATIOS.map(r => (
                    <button key={r.name} onClick={() => selectRatio(r)} className={`py-2 px-3 text-xs rounded border transition ${cropRatio === r.value ? 'border-blue-500 bg-blue-500/10 text-white' : 'border-gray-700 text-gray-400 hover:border-gray-600'}`}>{r.name}</button>
                  ))}
                </div>
                <p className="text-[11px] text-gray-500">Drag the box to move it. Drag a corner to resize.</p>
                <div className="flex gap-2 pt-4 border-t border-gray-800">
                  <button onClick={applyCrop} className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2 rounded text-xs font-semibold flex items-center justify-center gap-1"><Check size={14} /> Apply</button>
                  <button onClick={() => setActiveTool('adjust')} className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 py-2 rounded text-xs font-semibold flex items-center justify-center gap-1"><X size={14} /> Cancel</button>
                </div>
              </div>
            )}

            {activeTool === 'adjust' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-1.5 pb-4 border-b border-gray-800">
                  {Object.keys(FILTER_PRESETS).map(k => (
                    <button key={k} onClick={() => applyPreset(k)} className={`py-1.5 px-2 text-[11px] rounded transition border ${activePreset === k ? 'border-blue-500 bg-blue-500/20 text-white' : 'border-gray-700 text-gray-400 hover:border-gray-600'}`}>{k}</button>
                  ))}
                </div>
                <div className="space-y-3">
                  {ADJ_SLIDERS.map(({ key, label, min, max, unit }) => (
                    <div key={key} className="space-y-1">
                      <div className="flex justify-between text-xs"><span>{label}</span><span className="font-mono text-blue-400">{adjustments[key]}{unit}</span></div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        value={adjustments[key]}
                        onChange={e => { const v = Number(e.target.value); setAdjustments(p => ({ ...p, [key]: v })); setActivePreset('Custom'); }}
                        onPointerUp={() => pushHistory()}
                        onKeyUp={() => pushHistory()}
                        className="w-full accent-blue-500 h-1 cursor-pointer"
                      />
                    </div>
                  ))}
                  <button onClick={resetAdjustments} className="w-full py-2 bg-gray-800 hover:bg-gray-700 text-xs rounded font-semibold transition mt-2">Reset Adjustments</button>
                </div>
              </div>
            )}

            {activeTool === 'layers' && (
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Layers Stack</h3>
                <div className="space-y-2 pr-1 max-h-[200px] overflow-y-auto">
                  {layers.length === 0 ? (
                    <div className="text-xs text-gray-500 text-center py-6 border border-dashed border-gray-700/60 rounded">No layers yet. Add text, a shape or an image from the left toolbar.</div>
                  ) : (
                    [...layers].reverse().map((layer) => (
                      <div key={layer.id} onClick={() => setActiveLayerId(layer.id)} className={`p-2.5 rounded text-xs flex justify-between items-center transition cursor-pointer border ${activeLayerId === layer.id ? 'bg-[#23282D] border-blue-500/70' : 'bg-[#1a1c1e] border-transparent'}`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <button onClick={(e) => { e.stopPropagation(); toggleVisibility(layer.id); }} className="text-gray-400 hover:text-white">{layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}</button>
                          <button onClick={(e) => { e.stopPropagation(); toggleLock(layer.id); }} className="text-gray-400 hover:text-white">{layer.locked ? <Lock size={13} /> : <Unlock size={13} />}</button>
                          <span className="font-medium text-gray-300 truncate max-w-[90px]">
                            {layer.type === 'text' ? layer.content : layer.type === 'shape' ? layer.shape : 'image'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button onClick={(e) => { e.stopPropagation(); moveLayer(layer.id, 'up'); }} className="text-gray-400 hover:text-white" title="Bring forward"><ArrowUp size={13} /></button>
                          <button onClick={(e) => { e.stopPropagation(); moveLayer(layer.id, 'down'); }} className="text-gray-400 hover:text-white" title="Send backward"><ArrowDown size={13} /></button>
                          <button onClick={(e) => { e.stopPropagation(); deleteLayer(layer.id); }} className="text-red-500 hover:text-red-400 ml-1" title="Delete layer"><Trash2 size={13} /></button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {activeLayer && (
                  <div className="pt-4 border-t border-gray-800 space-y-3">
                    <h4 className="text-[11px] font-bold text-gray-400 uppercase">Layer Properties</h4>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-gray-400"><span>Opacity</span><span>{activeLayer.opacity}%</span></div>
                      <input type="range" min="10" max="100" value={activeLayer.opacity}
                        onChange={e => updateLayerProp(activeLayer.id, 'opacity', Number(e.target.value))}
                        onPointerUp={() => pushHistory()} onKeyUp={() => pushHistory()}
                        className="w-full accent-blue-500 h-1 cursor-pointer" />
                    </div>

                    <div className="space-y-1">
                      <span className="text-xs text-gray-400 block">Blend Mode</span>
                      <select value={activeLayer.blendMode || 'normal'}
                        onChange={e => {
                          const v = e.target.value;
                          const next = layers.map(l => l.id === activeLayer.id ? { ...l, blendMode: v } : l);
                          setLayers(next);
                          pushHistory({ layers: next });
                        }}
                        className="w-full bg-[#23282D] border border-gray-700 rounded p-1.5 text-xs text-white">
                        {BLEND_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>

                    {activeLayer.type !== 'image' && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-400">Color</span>
                        <input type="color" value={activeLayer.color}
                          onChange={e => updateLayerProp(activeLayer.id, 'color', e.target.value)}
                          onBlur={() => pushHistory()}
                          className="w-10 h-6 bg-transparent border border-gray-700 rounded cursor-pointer" />
                      </div>
                    )}

                    {activeLayer.type === 'text' && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs text-gray-400"><span>Font size</span><span>{activeLayer.fontSize}px</span></div>
                        <input type="range" min="8" max="200" value={activeLayer.fontSize}
                          onChange={e => updateLayerProp(activeLayer.id, 'fontSize', Number(e.target.value))}
                          onPointerUp={() => pushHistory()} onKeyUp={() => pushHistory()}
                          className="w-full accent-blue-500 h-1 cursor-pointer" />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Saved projects */}
            <div className="pt-4 border-t border-gray-800 space-y-2">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Saved Projects</h3>
              {savedProjects.length === 0 ? (
                <div className="text-[11px] text-gray-500">Nothing saved yet. Press Ctrl+S to save.</div>
              ) : (
                savedProjects.map(p => (
                  <div key={p.name} className="flex items-center justify-between text-xs bg-[#1a1c1e] rounded p-2">
                    <button onClick={() => openProject(p)} className="text-gray-300 hover:text-white truncate text-left flex-1" title="Open project">{p.name}</button>
                    <button onClick={() => deleteProject(p.name)} className="text-red-500 hover:text-red-400 ml-2" title="Delete project"><Trash2 size={13} /></button>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-[#1A1D21] border border-gray-700/60 rounded-xl p-5 w-80 space-y-4 text-white shadow-2xl">
            <div className="flex justify-between items-center"><span className="font-bold text-sm">Export Image</span><button onClick={() => setShowExportModal(false)} className="hover:text-blue-400"><X size={16} /></button></div>
            <div className="space-y-3 text-xs">
              <div className="space-y-1"><span className="text-gray-400 block">Format</span><div className="grid grid-cols-3 gap-2">{['png', 'jpg', 'webp'].map(fmt => (
                <button key={fmt} onClick={() => setExportFormat(fmt)} className={`py-1.5 rounded uppercase font-semibold text-xs border transition ${exportFormat === fmt ? 'border-blue-500 bg-blue-500/20 text-white' : 'border-gray-700 text-gray-400 hover:border-gray-600'}`}>{fmt}</button>
              ))}</div></div>
              {exportFormat !== 'png' && (
                <div className="space-y-1"><div className="flex justify-between text-gray-400 mb-1"><span>Quality</span><span>{exportQuality}%</span></div><input type="range" min="10" max="100" value={exportQuality} onChange={e => setExportQuality(Number(e.target.value))} className="w-full accent-blue-500 h-1" /></div>
              )}
              <div className="space-y-1"><span className="text-gray-400 block">Scale</span><div className="flex gap-2">{[0.5, 1, 2].map(s => (
                <button key={s} onClick={() => setExportScale(s)} className={`flex-1 py-1.5 rounded font-semibold text-xs border transition ${exportScale === s ? 'border-blue-500 bg-blue-500/20 text-white' : 'border-gray-700 text-gray-400 hover:border-gray-600'}`}>{s}x</button>
              ))}</div></div>
            </div>
            <button onClick={handleExport} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 rounded text-xs transition">Download</button>
          </div>
        </div>
      )}
    </div>
  );
}