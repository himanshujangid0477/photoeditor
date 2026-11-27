import React, { useState, useRef } from 'react';
import { Sun, Moon, Download, Upload, Undo2, Redo2, ZoomIn, ZoomOut, Maximize } from 'lucide-react';

export default function App() {
  const [isDark, setIsDark] = useState(true);
  const [imageSrc, setImageSrc] = useState(null);
  
  // Zoom & Pan State
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0 });

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImageSrc(event.target.result);
        setZoom(1);
        setPan({ x: 0, y: 0 });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleWheel = (e) => {
    if (!imageSrc) return;
    // Zoom in/out based on scroll direction
    const newZoom = Math.min(Math.max(0.1, zoom - e.deltaY * 0.002), 5);
    setZoom(newZoom);
  };

  const handlePointerDown = (e) => {
    if (!imageSrc) return;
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
          <button className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded text-xs">Crop</button>
          <button className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded text-xs">Adjust</button>
          <button className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded text-xs">Text</button>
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
            <img 
              src={imageSrc} 
              alt="Canvas" 
              className="max-w-none pointer-events-none select-none"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transition: isPanning ? 'none' : 'transform 0.1s ease-out'
              }}
              draggable={false}
            />
          ) : (
            <div className="text-gray-500 text-sm pointer-events-none">
              Canvas Workspace (Upload an image to start)
            </div>
          )}

          {/* Floating Zoom Controls */}
          {imageSrc && (
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-[#1A1D21]/90 backdrop-blur border border-gray-700 rounded-full px-4 py-2 text-xs shadow-lg z-10">
              <button onClick={() => setZoom(z => Math.max(0.1, z - 0.1))} className="hover:text-blue-400"><ZoomOut size={16} /></button>
              <span className="w-12 text-center font-mono">{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom(z => Math.min(5, z + 0.1))} className="hover:text-blue-400"><ZoomIn size={16} /></button>
              <div className="w-px h-4 bg-gray-700 mx-1" />
              <button onClick={resetView} className="hover:text-blue-400 flex items-center gap-1"><Maximize size={14} /> Fit</button>
            </div>
          )}
        </main>

        {/* Right Layer Panel */}
        <aside className="w-72 border-l border-gray-700 bg-[#1A1D21] flex flex-col shrink-0">
          <div className="p-4 border-b border-gray-700">
            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-400">Layers</h2>
          </div>
          <div className="flex-1 p-4">
            <div className="p-3 bg-[#23282D] border border-gray-700 rounded text-xs flex justify-between items-center">
              <span>Background</span>
              <span className="text-gray-500">👁️</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}