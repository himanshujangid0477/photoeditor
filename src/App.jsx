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

  // Before/After comparison trigger
  const [showOriginal, setShowOriginal] = useState(false);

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
        resetAdjustments();
      };
      reader.readAsDataURL(file);
    }
  };

  const resetAdjustments = () => {
    setAdjustments({
      brightness: 100,
      contrast: 100,
      saturation: 100,
      blur: 0,
    });
  };

  // Zoom & Pan Handlers
  const handleWheel = (e) => {
    if (!imageSrc || activeTool === 'crop') return;
    const newZoom = Math.min(Math.max(0.1, zoom - e.deltaY * 0.002), 5);
    setZoom(newZoom);
  };

  const handlePointerDown = (e) => {
    if (!imageSrc || activeTool === 'crop') return;
    setIsPanning(true);
    panStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const handlePointerMove = (e) => {
    if (!isPanning) return;
    setPan({
      x: e.clientX - panStart.current.x,
      y: e.clientY - panStart.current.y,
    });
  };

  const handlePointerUp = () => setIsPanning(false);

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Layer creation methods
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
    setLayers(prev => [...prev, newLayer]);
    setActiveLayerId(newLayer.id);
  };

  const addShapeLayer = (shapeType) => {
    const newLayer = {
      id: `layer-${Date.now()}`,
      type: 'shape',
      shape: shapeType, // 'rectangle' | 'circle'
      x: 120,
      y: 120,
      width: 100,
      height: 100,
      color: '#3B82F6',
      opacity: 100,
      visible: true,
    };
    setLayers(prev => [...prev, newLayer]);
    setActiveLayerId(newLayer.id);
  };

  const deleteLayer = (id) => {
    setLayers(prev => prev.filter(layer => layer.id !== id));
    if (activeLayerId === id) setActiveLayerId(null);
  };

  const toggleLayerVisibility = (id) => {
    setLayers(prev => prev.map(layer => layer.id === id ? { ...layer, visible: !layer.visible } : layer));
  };

  const updateLayerProperty = (id, prop, val) => {
    setLayers(prev => prev.map(layer => layer.id === id ? { ...layer, [prop]: val } : layer));
  };

  // Transform Actions
  const rotateRight = () => setRotation((r) => (r + 90) % 360);
  const toggleFlipH = () => setFlipH(!flipH);
  const toggleFlipV = () => setFlipV(!flipV);

  // Crop Action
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
      setImageSrc(canvas.toDataURL());
      setCropBox({ x: 10, y: 10, width: 80, height: 80 });
      setActiveTool(null);
    };
  };

  const handleAdjustmentChange = (factor, value) => {
    setAdjustments(prev => ({ ...prev, [factor]: value }));
  };

  const getFilterStyle = () => {
    if (showOriginal) return 'none';
    return `brightness(${adjustments.brightness}%) contrast(${adjustments.contrast}%) saturate(${adjustments.saturation}%) blur(${adjustments.blur}px)`;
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
          <button className="p-2 hover:bg-gray-700 rounded transition"><Undo2 size={16} /></button>
          <button className="p-2 hover:bg-gray-700 rounded transition"><Redo2 size={16} /></button>
          <button onClick={() => setIsDark(!isDark)} className="p-2 hover:bg-gray-700 rounded transition">
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-1.5 rounded text-xs font-semibold flex items-center gap-2">
            <Download size={14} /> Export
          </button>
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
                transition: isPanning ? 'none' : 'transform 0.1s ease-out'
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

              {/* Crop Box Overlay */}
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

              {/* Dynamic Added Layers Rendering */}
              {layers.map((layer) => {
                if (!layer.visible) return null;
                const isSelected = activeLayerId === layer.id;

                return (
                  <div
                    key={layer.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveLayerId(layer.id);
                    }}
                    className={`absolute cursor-move select-none ${isSelected ? 'outline outline-2 outline-blue-500' : ''}`}
                    style={{
                      left: `${layer.x}px`,
                      top: `${layer.y}px`,
                      opacity: layer.opacity / 100,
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

          {/* Floating Action Controls */}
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

        {/* Right Settings & Layers Panel */}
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
                
                {/* Brightness */}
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

                {/* Contrast */}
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

                {/* Saturation */}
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

                {/* Blur */}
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

            {/* Dynamic Layers Panel Stack */}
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

                {/* Selected Layer Properties Modification Form */}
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
    </div>
  );
}