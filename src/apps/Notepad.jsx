import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../lib/icons.jsx';
import { createFile, findNode, isText, normalizeName, writeContent } from '../lib/store.js';

export function Notepad({ files, setFiles, args, showToast, requestDialog, requestConfirm, requestChoose }) {
  const initial = args?.fileId ? findNode(files, args.fileId) : null;
  const [fileId, setFileId] = useState(initial?.id || null);
  const [fileName, setFileName] = useState(initial?.name || 'Untitled');
  const [content, setContent] = useState(initial?.content || '');
  const [wordWrap, setWordWrap] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [savedAt, setSavedAt] = useState(null);
  const [dirty, setDirty] = useState(false);
  const area = useRef(null);
  const savedNode = fileId ? findNode(files, fileId) : null;
  const titleName = savedNode?.name || fileName;
  const lines = content.split('\n').length;
  const chars = content.length;

  useEffect(() => {
    if (initial) {
      setFileId(initial.id);
      setFileName(initial.name);
      setContent(initial.content || '');
      setDirty(false);
    }
    // Only synchronize when opening a new document window.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [args?.fileId]);

  useEffect(() => {
    if (!fileId || !dirty) return;
    const timer = setTimeout(() => {
      setFiles((current) => writeContent(current, fileId, content));
      setSavedAt(new Date());
      setDirty(false);
    }, 700);
    return () => clearTimeout(timer);
  }, [content, fileId, dirty, setFiles]);

  const setText = (value) => { setContent(value); setDirty(true); };
  const save = async (saveAs = false) => {
    if (fileId && !saveAs) {
      setFiles((current) => writeContent(current, fileId, content));
      setSavedAt(new Date()); setDirty(false); showToast(`${titleName} saved.`); return true;
    }
    let suggested = titleName === 'Untitled' ? 'Untitled.txt' : titleName;
    const chosen = await requestDialog({ title: 'Save as', message: 'Choose a name for your local text file.', initialValue: suggested, placeholder: 'Document.txt', confirmText: 'Save' });
    if (!chosen) return false;
    let clean = normalizeName(chosen);
    if (!clean) return false;
    if (!/\.[a-z0-9]{1,8}$/i.test(clean)) clean += '.txt';
    const conflict = files.find((item) => item.parentId === 'documents' && !item.deleted && item.name.toLowerCase() === clean.toLowerCase() && item.id !== fileId);
    if (conflict) {
      showToast('A file with that name already exists in Documents.');
      return false;
    }
    if (fileId) {
      setFiles((current) => writeContent(current, fileId, content, clean));
    } else {
      const created = createFile(files, 'documents', clean, content);
      if (created.error) { showToast(created.error); return false; }
      setFiles(created.files); setFileId(created.item.id);
    }
    setFileName(clean); setSavedAt(new Date()); setDirty(false); showToast(`${clean} saved in Documents.`); return true;
  };
  const newDocument = async () => {
    if (dirty) {
      const shouldSave = await requestConfirm({ title: 'Save changes?', message: 'Save this document before starting a new one?', confirmText: 'Save', cancelText: 'Discard' });
      if (shouldSave && !(await save())) return;
    }
    setFileId(null); setFileName('Untitled'); setContent(''); setDirty(false); setSavedAt(null); area.current?.focus();
  };
  const openDocument = async () => {
    const choices = files.filter((item) => item.type === 'file' && !item.deleted && isText(item)).map((item) => ({ id: item.id, label: `${item.name} — ${findNode(files, item.parentId)?.name || 'Home'}` }));
    const id = await requestChoose({ title: 'Open', message: 'Choose a text file from this device.', choices, confirmText: 'Open' });
    if (!id) return;
    const node = findNode(files, id);
    if (!node) return;
    setFileId(node.id); setFileName(node.name); setContent(node.content || ''); setDirty(false); setSavedAt(new Date());
  };
  const insertTime = () => {
    const insert = new Date().toLocaleString();
    const el = area.current;
    if (!el) return setText(`${content}${insert}`);
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = content.slice(0, start) + insert + content.slice(end);
    setText(next);
    requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = start + insert.length; });
  };
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') { e.preventDefault(); newDocument(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') { e.preventDefault(); openDocument(); }
    };
    const node = area.current;
    node?.addEventListener('keydown', onKey);
    return () => node?.removeEventListener('keydown', onKey);
  });

  return <div className="notepad-app">
    <div className="notepad-menu-row">
      <button className="tbtn2" onClick={newDocument}>File <Icon name="down" size={11} /></button>
      <button className="tbtn2" onClick={() => setWordWrap(!wordWrap)}>Edit <Icon name="down" size={11} /></button>
      <button className="tbtn2" onClick={() => setZoom(Math.min(150, zoom + 10))}>View <Icon name="down" size={11} /></button>
      <div className="toolbar-spacer" />
      <span className="np-saved">{dirty ? 'Unsaved changes' : savedAt ? `Saved ${savedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Local document'}</span>
    </div>
    <div className="toolbar notepad-toolbar">
      <button className="tbtn2" onClick={newDocument}><Icon name="filePlus" size={16} />New</button>
      <button className="tbtn2" onClick={openDocument}><Icon name="folder" size={16} />Open</button>
      <button className="tbtn2" onClick={() => save()}><Icon name="save" size={16} />Save</button>
      <button className="tbtn2" onClick={() => save(true)}><Icon name="edit" size={16} />Save as</button>
      <span className="toolbar-divider" />
      <button className={`tbtn2 ${wordWrap ? 'tool-selected' : ''}`} onClick={() => setWordWrap(!wordWrap)}><Icon name="text" size={16} />Word wrap</button>
      <button className="tbtn2" onClick={insertTime}><Icon name="clock" size={16} />Date/time</button>
      <div className="toolbar-spacer" />
      <button className="tbtn2 icon-only" title="Zoom out" onClick={() => setZoom(Math.max(70, zoom - 10))}>−</button><span className="zoom-label">{zoom}%</span><button className="tbtn2 icon-only" title="Zoom in" onClick={() => setZoom(Math.min(150, zoom + 10))}>+</button>
    </div>
    <div className="notepad-document-title"><span className="doc-dot" />{titleName}{dirty ? ' •' : ''}</div>
    <textarea ref={area} className="notepad-area" value={content} onChange={(e) => setText(e.target.value)} onBlur={() => { if (fileId && dirty) { setFiles((current) => writeContent(current, fileId, content)); setSavedAt(new Date()); setDirty(false); } }} placeholder="Start typing…" spellCheck="false" style={{ whiteSpace: wordWrap ? 'pre-wrap' : 'pre', fontSize: `${13 * zoom / 100}px` }} aria-label="Notepad text editor" />
    <div className="statusbar notepad-status"><span>Ln {Math.max(1, (area.current?.value.slice(0, area.current.selectionStart).match(/\n/g) || []).length + 1)}, Col 1</span><span>UTF-8</span><span>Windows (CRLF)</span><span>{lines} lines</span><span>{chars} characters</span><span className="status-spacer" />{wordWrap ? 'Word wrap: On' : 'Word wrap: Off'}</div>
  </div>;
}
