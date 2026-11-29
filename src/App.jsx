import React, { useState, useRef } from 'react';
import { 
  Sun, Moon, Download, Upload, Undo2, Redo2, 
  ZoomIn, ZoomOut, Maximize, RotateCw, FlipHorizontal, FlipVertical, Crop, Check, X, Sliders, Eye, EyeOff, Type, Square, Circle, Trash2 
} from 'lucide-react';

const ASPECT_RATIOS = [
  { name: 'Free', value: null },
  { name: '1:1', value: 1 },
  { name: '16:9', value: 16 / 9 },
  { name: '4:3', value: 4 / 3 },
  { name: '3:2', value: 3 / 2 },
];

export default function App() {
  const [isDark, setIsDark] = useState(true);
  const [imageSrc, setImageSrc] = useState(null);
  
  // Canvas Transform State
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0 });

  // Rotate & Flip State
  const [rotation, setRotation] = useState(0); 
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);

  // Active Tool Panel ('crop', 'adjust')
  const [activeTool, setActiveTool] = useState(null); 

  // Crop State
  const [cropRatio, setCropRatio] = useState(null);
  const [cropBox, setCropBox] = useState({ x: 10, y: 10, width: 80, height: 80 }); 

  // Adjustments State
  const [adjustments, setAdjustments] = useState({
    brightness: 100,
    contrast: 100,
    saturation: 100,
    blur: 0,
  });

  // Layers State
  const [layers, setLayers] = useState([]);
  const [activeLayerId, setActiveLayerId] = useState(null);
  const [draggingLayerId, setDraggingLayerId] = useState(null);
  const layerDragStart = useRef({ x: 0, y: 0 });

  // History Stack (Lightweight)
  const [history, setHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // Before/After comparison trigger
  const [showOriginal, setShowOriginal] = useState(false);

  // Export Modal State
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFormat, setExportFormat] = useState('png');
  const [exportQuality, setExportQuality] = useState(90);

  const saveHistorySnapshot = (newLayers, newAdjustments, newRot, newFlipH, newFlipV) => {
    const snapshot = {
      layers: JSON.parse(JSON.stringify(newLayers)),
      adjustments: { ...newAdjustments },
      rotation: newRot,
      flipH: newFlipH,
      flipV: newFlipV,
    };
    const updatedHistory = history.slice(0, historyIndex + 1);
    setHistory([...updatedHistory, snapshot]);
    setHistoryIndex(updatedHistory.length);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const prev = history[historyIndex - 1];
      setLayers(JSON.parse(JSON.stringify(prev.layers)));
      setAdjustments({ ...prev.adjustments });
      setRotation(prev.rotation);
      setFlipH(prev.flipH);
      setFlipV(prev.flipV);
      setHistoryIndex(historyIndex - 1);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const next = history[historyIndex + 1];
      setLayers(JSON.parse(JSON.stringify(next.layers)));
      setAdjustments({ ...next.adjustments });
      setRotation(next.rotation);
      setFlipH(next.flipH);
      setFlipV(next.flipV);
      setHistoryIndex(historyIndex + 1);
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImageSrc(event.target.result);
        setZoom(1);
        setPan({ x: 0, y: 0 });
        setRotation(0);
        setFlipH(false);
        setFlipV(false);
        setActiveTool(null);
        setLayers([]);
        setActiveLayerId(null);
        const initAdj = { brightness: 100, contrast: 100, saturation: 100, blur: 0 };
        setAdjustments(initAdj);
        setHistory([{ layers: [], adjustments: initAdj, rotation: 0, flipH: false, flipV: false }]);
        setHistoryIndex(0);
      };
      reader.readAsDataURL(file);
    }
  };

  const resetAdjustments = () => {
    const def = { brightness: 100, contrast: 100, saturation: 100, blur: 0 };
    setAdjustments(def);
    saveHistorySnapshot(layers, def, rotation, flipH, flipV);
  };

  const handleWheel = (e) => {
    if (!imageSrc || activeTool === 'crop') return;
    const newZoom = Math.min(Math.max(0.1, zoom - e.deltaY * 0.002), 5);
    setZoom(newZoom);
  };

  const handlePointerDown = (e) => {
    if (!imageSrc || activeTool === 'crop' || draggingLayerId) return;
    setIsPanning(true);
    panStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const handlePointerMove = (e) => {
    if (isPanning) {
      setPan({
        x: e.clientX - panStart.current.x,
        y: e.clientY - panStart.current.y,
      });
    } else if (draggingLayerId) {
      const dx = (e.clientX - layerDragStart.current.x) / zoom;
      const dy = (e.clientY - layerDragStart.current.y) / zoom;
      setLayers(prev => prev.map(l => l.id === draggingLayerId ? { ...l, x: l.x + dx, y: l.y + dy } : l));
      layerDragStart.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    if (draggingLayerId) {
      setDraggingLayerId(null);
      saveHistorySnapshot(layers, adjustments, rotation, flipH, flipV);
    }
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const addTextLayer = () => {
    const textValue = prompt('Enter your text:', 'New Text');
    if (!textValue) return;

    const newLayer = {
      id: `layer-${Date.now()}`,
      type: 'text',
      content: textValue,
      x: 100,
      y: 100,
      fontSize: 24,
      color: '#FFFFFF',
      opacity: 100,
      visible: true,
    };
    const next = [...layers, newLayer];
    setLayers(next);
    setActiveLayerId(newLayer.id);
    saveHistorySnapshot(next, adjustments, rotation, flipH, flipV);
  };

  const addShapeLayer = (shapeType) => {
    const newLayer = {
      id: `layer-${Date.now()}`,
      type: 'shape',
      shape: shapeType,
      x: 120,
      y: 120,
      width: 100,
      height: 100,
      color: '#3B82F6',
      opacity: 100,
      visible: true,
    };
    const next = [...layers, newLayer];
    setLayers(next);
    setActiveLayerId(newLayer.id);
    saveHistorySnapshot(next, adjustments, rotation, flipH, flipV);
  };

  const deleteLayer = (id) => {
    const next = layers.filter(layer => layer.id !== id);
    setLayers(next);
    if (activeLayerId === id) setActiveLayerId(null);
    saveHistorySnapshot(next, adjustments, rotation, flipH, flipV);
  };

  const toggleLayerVisibility = (id) => {
    const next = layers.map(layer => layer.id === id ? { ...layer, visible: !layer.visible } : layer);
    setLayers(next);
    saveHistorySnapshot(next, adjustments, rotation, flipH, flipV);
  };

  const updateLayerProperty = (id, prop, val) => {
    const next = layers.map(layer => layer.id === id ? { ...layer, [prop]: val } : layer);
    setLayers(next);
  };

  const rotateRight = () => {
    const nextRot = (rotation + 90) % 360;
    setRotation(nextRot);
    saveHistorySnapshot(layers, adjustments, nextRot, flipH, flipV);
  };

  const toggleFlipH = () => {
    const nextFlip = !flipH;
    setFlipH(nextFlip);
    saveHistorySnapshot(layers, adjustments, rotation, nextFlip, flipV);
  };

  const toggleFlipV = () => {
    const nextFlip = !flipV;
    setFlipV(nextFlip);
    saveHistorySnapshot(layers, adjustments, rotation, flipH, nextFlip);
  };

  const applyCrop = () => {
    if (!imageSrc) return;
    const img = new Image();
    img.src = imageSrc;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      const cropX = (cropBox.x / 100) * img.width;
      const cropY = (cropBox.y / 100) * img.height;
      const cropW = (cropBox.width / 100) * img.width;
      const cropH = (cropBox.height / 100) * img.height;

      canvas.width = cropW;
      canvas.height = cropH;

      ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
      const croppedSrc = canvas.toDataURL();
      setImageSrc(croppedSrc);
      setCropBox({ x: 10, y: 10, width: 80, height: 80 });
      setActiveTool(null);
      saveHistorySnapshot(layers, adjustments, rotation, flipH, flipV);
    };
  };

  const handleAdjustmentChange = (factor, value) => {
    const nextAdj = { ...adjustments, [factor]: value };
    setAdjustments(nextAdj);
  };

  const getFilterStyle = () => {
    if (showOriginal) return 'none';
    return `brightness(${adjustments.brightness}%) contrast(${adjustments.contrast}%) saturate(${adjustments.saturation}%) blur(${adjustments.blur}px)`;
  };

  const handleExport = () => {
    if (!imageSrc) return;
    const img = new Image();
    img.src = imageSrc;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      canvas.width = img.width;
      canvas.height = img.height;

      // Draw background + adjustments + flips/rotations
      ctx.save();
      ctx.filter = getFilterStyle();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();

      // Render vector layers
      layers.forEach((layer) => {
        if (!layer.visible) return;
        ctx.save();
        ctx.globalAlpha = (layer.opacity || 100) / 100;

        if (layer.type === 'text') {
          ctx.font = `${layer.fontSize || 24}px sans-serif`;
          ctx.fillStyle = layer.color || '#FFFFFF';
          ctx.fillText(layer.content, layer.x, layer.y + (layer.fontSize || 24));
        } else if (layer.type === 'shape') {
          ctx.fillStyle = layer.color || '#3B82F6';
          if (layer.shape === 'rectangle') {
            ctx.fillRect(layer.x, layer.y, layer.width || 100, layer.height || 100);
          } else if (layer.shape === 'circle') {
            ctx.beginPath();
            ctx.arc(layer.x + (layer.width || 100) / 2, layer.y + (layer.height || 100) / 2, (layer.width || 100) / 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      });

      const mimeType = exportFormat === 'jpg' ? 'image/jpeg' : `image/${exportFormat}`;
      const link = document.createElement('a');
      link.download = `edited-photo.${exportFormat}`;
      link.href = canvas.toDataURL(mimeType, exportQuality / 100);
      link.click();
      setShowExportModal(false);
    };
  };

  return (
    <div className={`h-screen flex flex-col ${isDark ? 'bg-[#121417] text-[#E0E2E5]' : 'bg-gray-100 text-gray-900'}`}>
      {/* Header */}
      <header className="h-14 border-b border-gray-700 flex items-center justify-between px-4 bg-[#1A1D21] shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center font-bold text-white text-xs">PE</div>
          <span className="font-bold tracking-wider text-sm">PHOTO EDITOR</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleUndo} disabled={historyIndex <= 0} className="p-2 hover:bg-gray-700 rounded transition disabled:opacity-30"><Undo2 size={16} /></button>
          <button onClick={handleRedo} disabled={historyIndex >= history.length - 1} className="p-2 hover:bg-gray-700 rounded transition disabled:opacity-30"><Redo2 size={16} /></button>
          <button onClick={() => setIsDark(!isDark)} className="p-2 hover:bg-gray-700 rounded transition">
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          {imageSrc && (
            <button onClick={() => setShowExportModal(true)} className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-1.5 rounded text-xs font-semibold flex items-center gap-2">
              <Download size={14} /> Export
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Left Toolbar */}
        <aside className="w-16 border-r border-gray-700 bg-[#1A1D21] flex flex-col items-center py-4 gap-4 shrink-0">
          <label className="cursor-pointer p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded" title="Upload Image">
            <Upload size={20} />
            <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
          </label>
          <div className="w-8 h-px bg-gray-700" />
          <button 
            onClick={() => setActiveTool(activeTool === 'crop' ? null : 'crop')}
            className={`p-2 rounded text-xs flex flex-col items-center gap-1 transition ${activeTool === 'crop' ? 'text-blue-500 bg-blue-500/10' : 'text-gray-400 hover:text-white hover:bg-gray-700'}`}
          >
            <Crop size={18} />
            <span>Crop</span>
          </button>
          <button 
            onClick={() => setActiveTool(activeTool === 'adjust' ? null : 'adjust')}
            className={`p-2 rounded text-xs flex flex-col items-center gap-1 transition ${activeTool === 'adjust' ? 'text-blue-500 bg-blue-500/10' : 'text-gray-400 hover:text-white hover:bg-gray-700'}`}
          >
            <Sliders size={18} />
            <span>Adjust</span>
          </button>
          <div className="w-8 h-px bg-gray-700" />
          <button onClick={addTextLayer} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded text-xs flex flex-col items-center gap-1">
            <Type size={18} />
            <span>Text</span>
          </button>
          <button onClick={() => addShapeLayer('rectangle')} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded text-xs flex flex-col items-center gap-1">
            <Square size={18} />
            <span>Rect</span>
          </button>
          <button onClick={() => addShapeLayer('circle')} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded text-xs flex flex-col items-center gap-1">
            <Circle size={18} />
            <span>Circle</span>
          </button>
        </aside>

        {/* Center Canvas Area */}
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
                transition: (isPanning || draggingLayerId) ? 'none' : 'transform 0.1s ease-out'
              }}
            >
              <img 
                src={imageSrc} 
                alt="Canvas" 
                className="max-w-none pointer-events-none"
                style={{
                  transform: `rotate(${rotation}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`,
                  filter: getFilterStyle(),
                  transition: isPanning ? 'none' : 'transform 0.2s ease-out, filter 0.1s ease',
                  maxHeight: '70vh'
                }}
                draggable={false}
              />

              {/* Crop Overlay */}
              {activeTool === 'crop' && (
                <div 
                  className="absolute border-2 border-dashed border-blue-500 bg-black/30 animate-pulse"
                  style={{
                    left: `${cropBox.x}%`,
                    top: `${cropBox.y}%`,
                    width: `${cropBox.width}%`,
                    height: `${cropBox.height}%`,
                  }}
                >
                  <div className="absolute top-0 left-0 w-3 h-3 bg-white border border-blue-500 cursor-nwse-resize" />
                  <div className="absolute bottom-0 right-0 w-3 h-3 bg-white border border-blue-500 cursor-nwse-resize" />
                </div>
              )}

              {/* Vector Layers */}
              {layers.map((layer) => {
                if (!layer.visible) return null;
                const isSelected = activeLayerId === layer.id;

                return (
                  <div
                    key={layer.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setActiveLayerId(layer.id);
                      setDraggingLayerId(layer.id);
                      layerDragStart.current = { x: e.clientX, y: e.clientY };
                    }}
                    className={`absolute cursor-move select-none p-1 ${isSelected ? 'ring-2 ring-blue-500' : ''}`}
                    style={{
                      left: `${layer.x}px`,
                      top: `${layer.y}px`,
                      opacity: (layer.opacity || 100) / 100,
                    }}
                  >
                    {layer.type === 'text' && (
                      <span style={{ fontSize: `${layer.fontSize}px`, color: layer.color }}>{layer.content}</span>
                    )}
                    {layer.type === 'shape' && layer.shape === 'rectangle' && (
                      <div style={{ width: `${layer.width}px`, height: `${layer.height}px`, backgroundColor: layer.color }} />
                    )}
                    {layer.type === 'shape' && layer.shape === 'circle' && (
                      <div style={{ width: `${layer.width}px`, height: `${layer.height}px`, borderRadius: '999px', backgroundColor: layer.color }} />
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-gray-500 text-sm pointer-events-none">
              Canvas Workspace (Upload an image to start)
            </div>
          )}

          {/* Floating Controls */}
          {imageSrc && (
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-[#1A1D21]/90 backdrop-blur border border-gray-700 rounded-full px-4 py-2 text-xs shadow-lg z-10">
              <button onClick={() => setZoom(z => Math.max(0.1, z - 0.1))} className="hover:text-blue-400"><ZoomOut size={16} /></button>
              <span className="w-12 text-center font-mono">{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom(z => Math.min(5, z + 0.1))} className="hover:text-blue-400"><ZoomIn size={16} /></button>
              <div className="w-px h-4 bg-gray-700" />
              <button onClick={resetView} className="hover:text-blue-400 flex items-center gap-1"><Maximize size={14} /> Fit</button>
              
              <div className="w-px h-4 bg-gray-700 mx-1" />
              <button onClick={rotateRight} className="hover:text-blue-400" title="Rotate 90°"><RotateCw size={16} /></button>
              <button onClick={toggleFlipH} className="hover:text-blue-400" title="Flip Horizontal"><FlipHorizontal size={16} /></button>
              <button onClick={toggleFlipV} className="hover:text-blue-400" title="Flip Vertical"><FlipVertical size={16} /></button>

              <div className="w-px h-4 bg-gray-700 mx-1" />
              <button 
                onMouseDown={() => setShowOriginal(true)}
                onMouseUp={() => setShowOriginal(false)}
                onMouseLeave={() => setShowOriginal(false)}
                className="hover:text-blue-400 flex items-center gap-1 text-[11px] font-bold bg-gray-800 px-2 py-1 rounded"
              >
                <Eye size={14} /> Compare
              </button>
            </div>
          )}
        </main>

        {/* Right Panel */}
        <aside className="w-72 border-l border-gray-700 bg-[#1A1D21] flex flex-col shrink-0">
          <div className="p-4 border-b border-gray-700">
            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-400">Settings & Tools</h2>
          </div>
          
          <div className="flex-1 p-4 space-y-5 overflow-y-auto">
            {activeTool === 'crop' && (
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Crop Presets</h3>
                <div className="grid grid-cols-2 gap-2">
                  {ASPECT_RATIOS.map((ratio) => (
                    <button
                      key={ratio.name}
                      onClick={() => {
                        setCropRatio(ratio.value);
                        if (ratio.value) {
                          setCropBox({ x: 15, y: 15, width: 70, height: 70 / ratio.value });
                        } else {
                          setCropBox({ x: 10, y: 10, width: 80, height: 80 });
                        }
                      }}
                      className={`py-2 px-3 text-xs rounded border transition ${
                        (cropRatio === ratio.value) 
                          ? 'border-blue-500 bg-blue-500/10 text-white' 
                          : 'border-gray-700 text-gray-400 hover:border-gray-600'
                      }`}
                    >
                      {ratio.name}
                    </button>
                  ))}
                </div>

                <div className="flex gap-2 pt-4 border-t border-gray-800">
                  <button onClick={applyCrop} className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2 rounded text-xs font-semibold flex items-center justify-center gap-1">
                    <Check size={14} /> Apply Crop
                  </button>
                  <button onClick={() => setActiveTool(null)} className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 py-2 rounded text-xs font-semibold flex items-center justify-center gap-1">
                    <X size={14} /> Cancel
                  </button>
                </div>
              </div>
            )}

            {activeTool === 'adjust' && (
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Adjustments</h3>
                
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>Brightness</span>
                    <span className="font-mono text-blue-400">{adjustments.brightness}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="200" value={adjustments.brightness}
                    onChange={(e) => handleAdjustmentChange('brightness', Number(e.target.value))}
                    className="w-full accent-blue-500 h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>Contrast</span>
                    <span className="font-mono text-blue-400">{adjustments.contrast}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="200" value={adjustments.contrast}
                    onChange={(e) => handleAdjustmentChange('contrast', Number(e.target.value))}
                    className="w-full accent-blue-500 h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>Saturation</span>
                    <span className="font-mono text-blue-400">{adjustments.saturation}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="200" value={adjustments.saturation}
                    onChange={(e) => handleAdjustmentChange('saturation', Number(e.target.value))}
                    className="w-full accent-blue-500 h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>Blur</span>
                    <span className="font-mono text-blue-400">{adjustments.blur}px</span>
                  </div>
                  <input 
                    type="range" min="0" max="10" value={adjustments.blur}
                    onChange={(e) => handleAdjustmentChange('blur', Number(e.target.value))}
                    className="w-full accent-blue-500 h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer"
                  />
                </div>

                <button 
                  onClick={resetAdjustments}
                  className="w-full py-2 bg-gray-800 hover:bg-gray-700 text-xs rounded font-semibold transition mt-2"
                >
                  Reset Adjustments
                </button>
              </div>
            )}

            {!activeTool && (
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Layers Panel</h3>
                
                <div className="space-y-2">
                  {layers.length === 0 ? (
                    <div className="text-xs text-gray-500 text-center py-4 border border-dashed border-gray-800 rounded">
                      No active vector layers.
                    </div>
                  ) : (
                    layers.map((layer) => (
                      <div 
                        key={layer.id} 
                        onClick={() => setActiveLayerId(layer.id)}
                        className={`p-2.5 rounded text-xs flex justify-between items-center transition cursor-pointer border ${
                          activeLayerId === layer.id ? 'bg-[#23282D] border-blue-500' : 'bg-[#1e2227] border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleLayerVisibility(layer.id);
                            }}
                            className="text-gray-400 hover:text-white"
                          >
                            {layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                          </button>
                          <span className="capitalize font-medium">{layer.type} ({layer.shape || 'text'})</span>
                        </div>
                        
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteLayer(layer.id);
                          }}
                          className="text-red-500 hover:text-red-400"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {activeLayerId && (
                  <div className="pt-4 border-t border-gray-800 space-y-3">
                    <h4 className="text-[11px] font-bold text-gray-400 uppercase">Layer Properties</h4>
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-gray-400">
                        <span>Opacity</span>
                        <span>{layers.find(l => l.id === activeLayerId)?.opacity}%</span>
                      </div>
                      <input 
                        type="range" min="10" max="100" 
                        value={layers.find(l => l.id === activeLayerId)?.opacity || 100}
                        onChange={(e) => updateLayerProperty(activeLayerId, 'opacity', Number(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-gray-800 appearance-none rounded"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-[#1A1D21] border border-gray-700 rounded-xl p-5 w-80 space-y-4 text-white">
            <div className="flex justify-between items-center">
              <span className="font-bold text-sm">Export Image</span>
              <button onClick={() => setShowExportModal(false)} className="hover:text-blue-400"><X size={16} /></button>
            </div>
            
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-gray-400 block mb-1">Format</label>
                <div className="grid grid-cols-3 gap-2">
                  {['png', 'jpg', 'webp'].map(fmt => (
                    <button
                      key={fmt}
                      onClick={() => setExportFormat(fmt)}
                      className={`py-1.5 rounded uppercase font-semibold border transition ${
                        exportFormat === fmt ? 'border-blue-500 bg-blue-500/20 text-white' : 'border-gray-700 text-gray-400'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>

              {exportFormat !== 'png' && (
                <div>
                  <div className="flex justify-between text-gray-400 mb-1">
                    <span>Quality</span>
                    <span>{exportQuality}%</span>
                  </div>
                  <input 
                    type="range" min="10" max="100" value={exportQuality}
                    onChange={(e) => setExportQuality(Number(e.target.value))}
                    className="w-full accent-blue-500 h-1 bg-gray-800 appearance-none rounded"
                  />
                </div>
              )}
            </div>

            <button 
              onClick={handleExport}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 rounded text-xs transition"
            >
              Download
            </button>
          </div>
        </div>
      )}
    </div>
  );
}