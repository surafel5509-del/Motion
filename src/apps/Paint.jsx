import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '../lib/icons.jsx';
import { createFile, normalizeName } from '../lib/store.js';

const palette = ['#111111', '#ffffff', '#e81123', '#ff8c00', '#ffdf00', '#107c10', '#00a2ed', '#0b5cad', '#744da9', '#e3008c', '#795548', '#7a7a7a'];

export function Paint({ files, setFiles, showToast, requestDialog }) {
  const canvasRef = useRef(null);
  const drawRef = useRef(false);
  const undoStack = useRef([]);
  const [color, setColor] = useState('#111111');
  const [size, setSize] = useState(6);
  const [tool, setTool] = useState('brush');
  const [saved, setSaved] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ width: 920, height: 560 });
  useEffect(() => { const resize = () => setCanvasSize({ width: Math.max(320, Math.min(1000, window.innerWidth - 100)), height: Math.max(240, Math.min(640, window.innerHeight - 250)) }); resize(); window.addEventListener('resize', resize); return () => window.removeEventListener('resize', resize); }, []);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, [canvasSize.width, canvasSize.height]);
  const snapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const imageData = canvas.toDataURL('image/png');
      if (!imageData) return;
      undoStack.current.push(imageData);
      if (undoStack.current.length > 10) undoStack.current.shift();
    } catch { /* Canvas export can be unavailable in restricted WebViews. */ }
  };
  const point = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * canvas.width / rect.width, y: (e.clientY - rect.top) * canvas.height / rect.height };
  };
  const start = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return showToast('Canvas drawing is unavailable in this environment.');
    canvas.setPointerCapture?.(e.pointerId);
    snapshot();
    drawRef.current = true;
    const { x, y } = point(e);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = size;
    ctx.strokeStyle = tool === 'eraser' ? '#ffffff' : color;
    ctx.fillStyle = tool === 'eraser' ? '#ffffff' : color;
    ctx.lineTo(x + .1, y + .1); ctx.stroke(); setSaved(false);
  };
  const move = (e) => {
    if (!drawRef.current) return;
    e.preventDefault();
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = point(e);
    ctx.lineWidth = tool === 'eraser' ? size * 3 : size;
    ctx.strokeStyle = tool === 'eraser' ? '#ffffff' : color;
    ctx.lineTo(x, y); ctx.stroke();
  };
  const stop = () => { drawRef.current = false; };
  const clear = async () => {
    const ok = await requestDialog({ type: 'confirm', title: 'Clear canvas?', message: 'This will clear the current drawing.', confirmText: 'Clear canvas', danger: true });
    if (!ok) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return showToast('Canvas is unavailable in this environment.');
    snapshot();
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); setSaved(false);
  };
  const undo = () => {
    const imageData = undoStack.current.pop();
    if (!imageData) return showToast('Nothing to undo.');
    const image = new Image(); image.onload = () => { const canvas = canvasRef.current; const ctx = canvas?.getContext('2d'); if (!canvas || !ctx) return; ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(image, 0, 0); }; image.src = imageData; setSaved(false);
  };
  const save = async () => {
    const name = await requestDialog({ title: 'Save drawing', message: 'Save your picture to the local Pictures folder.', initialValue: 'My drawing.png', placeholder: 'My drawing.png', confirmText: 'Save' });
    if (!name) return;
    const clean = normalizeName(name).replace(/\.(?!png$)[^.]+$/i, '');
    if (!clean) return;
    const filename = `${clean.replace(/\.png$/i, '')}.png`;
    let content;
    try { content = canvasRef.current?.toDataURL('image/png'); } catch { /* ignore export errors */ }
    if (!content?.startsWith('data:image/')) return showToast('Could not export this drawing in the current environment.');
    const result = createFile(files, 'pictures', filename, content, 'image');
    if (result.error) return showToast(result.error);
    result.item.size = Math.round(content.length * 0.75);
    setFiles(result.files); setSaved(true); showToast(`${filename} saved to Pictures.`);
  };
  const exportPng = () => {
    let dataUrl;
    try { dataUrl = canvasRef.current?.toDataURL('image/png'); } catch { /* ignore export errors */ }
    if (!dataUrl?.startsWith('data:image/')) return showToast('Could not export this drawing in the current environment.');
    const link = document.createElement('a'); link.download = 'drawing.png'; link.href = dataUrl; link.click();
  };
  return <div className="paint-app">
    <div className="paint-title-row"><div><strong>Paint</strong><span>{saved ? ' · Saved' : ' · Unsaved drawing'}</span></div><button className="tbtn2" onClick={save}><Icon name="save" size={16}/>Save to Pictures</button></div>
    <div className="paint-ribbon">
      <div className="paint-tool-group"><button className={`paint-tool ${tool === 'brush' ? 'active' : ''}`} title="Brush" onClick={() => setTool('brush')}><Icon name="edit" size={17}/><span>Brush</span></button><button className={`paint-tool ${tool === 'eraser' ? 'active' : ''}`} title="Eraser" onClick={() => setTool('eraser')}><Icon name="trash" size={17}/><span>Eraser</span></button><button className="paint-tool" title="Undo" onClick={undo}><Icon name="undo" size={17}/><span>Undo</span></button><button className="paint-tool" title="Clear canvas" onClick={clear}><Icon name="close" size={17}/><span>Clear</span></button></div>
      <div className="paint-divider"/><div className="paint-size-control"><label htmlFor="brush-size">Size</label><input id="brush-size" type="range" min="2" max="28" value={size} onChange={(e) => setSize(Number(e.target.value))}/><span>{size}px</span></div>
      <div className="paint-divider"/><div className="paint-colors"><span>Colors</span><div>{palette.map((c) => <button key={c} className={`color-dot ${color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => { setColor(c); setTool('brush'); }} title={c}/>)}</div><label className="custom-color" title="Choose a color"><Icon name="paint" size={16}/><input type="color" value={color} onChange={(e) => { setColor(e.target.value); setTool('brush'); }}/></label></div>
      <div className="toolbar-spacer"/><button className="paint-export" onClick={exportPng}><Icon name="download" size={16}/><span>Export</span></button>
    </div>
    <div className="paint-canvas-area"><div className="paint-canvas-surround"><canvas ref={canvasRef} width={canvasSize.width} height={canvasSize.height} className="paint-canvas" onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop} aria-label="Paint canvas" /></div></div>
    <div className="statusbar paint-status"><span>{canvasSize.width} × {canvasSize.height} px</span><span>Tool: {tool === 'brush' ? 'Brush' : 'Eraser'}</span><span className="status-spacer"/><span>{saved ? 'Saved locally' : 'Ready'}</span></div>
  </div>;
}
