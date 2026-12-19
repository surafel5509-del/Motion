import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../lib/icons.jsx';
import { createFile, findNode, normalizeName, writeContent } from '../lib/store.js';
import {
  cellAddress, columnName, createDefaultOffice, evaluateSpreadsheet, formatSpreadsheetValue,
  parseCsv, sanitizeRichText, stringifyCsv,
} from '../lib/office.js';

const EMPTY_WORKSPACE = createDefaultOffice();
const COLS = 12;
const ROWS = 28;
const slideThemes = ['blue', 'violet', 'dark', 'mint', 'sunset'];

function makeId(prefix) { return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`; }
function plainText(html) {
  if (typeof DOMParser === 'undefined') return String(html || '').replace(/<[^>]+>/g, ' ');
  return new DOMParser().parseFromString(String(html || ''), 'text/html').body.textContent || '';
}
function downloadText(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function safeFilename(name, extension) {
  const clean = normalizeName(name).replace(/\.[^.]+$/, '') || 'Untitled';
  return `${clean}.${extension}`;
}
function uniqueName(files, filename, exceptId = null) {
  const exists = (candidate) => files.some((file) => file.parentId === 'documents' && !file.deleted && file.id !== exceptId && file.name.toLowerCase() === candidate.toLowerCase());
  if (!exists(filename)) return filename;
  const dot = filename.lastIndexOf('.');
  const stem = dot > 0 ? filename.slice(0, dot) : filename;
  const extension = dot > 0 ? filename.slice(dot) : '';
  let number = 2;
  while (exists(`${stem} (${number})${extension}`)) number++;
  return `${stem} (${number})${extension}`;
}

function RichEditor({ editorRef, documentId, initialHtml, onChange, onKeyDown }) {
  const localRef = useRef(null);
  useEffect(() => {
    if (localRef.current) localRef.current.innerHTML = sanitizeRichText(initialHtml);
  }, [documentId]);
  const attachRef = useCallback((node) => {
    localRef.current = node;
    editorRef.current = node;
  }, [editorRef]);
  return <div
    ref={attachRef}
    className="office-rich-editor"
    contentEditable
    suppressContentEditableWarning
    role="textbox"
    aria-label="Document editor"
    aria-multiline="true"
    spellCheck
    onInput={(event) => onChange(sanitizeRichText(event.currentTarget.innerHTML))}
    onKeyDown={onKeyDown}
  />;
}

function OfficeToolbarButton({ title, icon, active, onClick, children }) {
  return <button className={`office-tool ${active ? 'active' : ''}`} title={title} aria-label={title} onMouseDown={(event) => event.preventDefault()} onClick={onClick}>
    {icon ? <Icon name={icon} size={16} /> : children}
  </button>;
}

export function OfficeWorkspace({ appData, setAppData, files, setFiles, args, showToast, requestDialog, requestChoose, requestConfirm }) {
  const workspace = appData.office || EMPTY_WORKSPACE;
  const section = workspace.activeSection || args?.section || 'docs';
  const editorRef = useRef(null);
  const openedExternal = useRef(new Set());
  const appliedInitialSection = useRef(false);
  const [presenting, setPresenting] = useState(false);

  const updateWorkspace = useCallback((updater) => {
    setAppData((current) => {
      const base = current.office || EMPTY_WORKSPACE;
      const next = typeof updater === 'function' ? updater(base) : { ...base, ...updater };
      return { ...current, office: next };
    });
  }, [setAppData]);

  useEffect(() => {
    if (!args?.section || appliedInitialSection.current) return;
    appliedInitialSection.current = true;
    if (args.section !== section) updateWorkspace((current) => ({ ...current, activeSection: args.section }));
  }, [args?.section, section, updateWorkspace]);

  useEffect(() => {
    if (!args?.fileId || openedExternal.current.has(args.fileId)) return;
    const item = findNode(files, args.fileId);
    if (!item || item.type === 'folder') return;
    const filename = item.name.toLowerCase();
    openedExternal.current.add(args.fileId);
    if (/\.html?$/i.test(filename)) {
      const existing = workspace.documents.find((document) => document.fileId === item.id);
      if (existing) updateWorkspace((current) => ({ ...current, activeSection: 'docs', activeDocumentId: existing.id }));
      else {
        const title = item.name.replace(/\.html?$/i, '');
        const nextDocument = { id: makeId('doc'), title, html: sanitizeRichText(item.content || ''), fileId: item.id, updatedAt: item.modifiedAt || new Date().toISOString() };
        updateWorkspace((current) => ({ ...current, activeSection: 'docs', activeDocumentId: nextDocument.id, documents: [...current.documents, nextDocument] }));
      }
    } else if (/\.csv$/i.test(filename)) {
      try {
        const rows = parseCsv(item.content || '').slice(0, ROWS).map((row) => row.slice(0, COLS));
        const cells = {};
        rows.forEach((row, rowIndex) => row.forEach((value, columnIndex) => { if (value !== '') cells[cellAddress(rowIndex, columnIndex)] = value; }));
        const sheetId = makeId('sheet');
        const importedName = item.name.replace(/\.csv$/i, '').slice(0, 24) || 'Imported';
        updateWorkspace((current) => ({ ...current, activeSection: 'sheets', activeSheetId: sheetId, sheets: [...current.sheets, { id: sheetId, name: importedName, cells, fileId: item.id }] }));
        showToast(`${item.name} opened in Sheets.`);
      } catch { showToast('This CSV file could not be opened.'); }
    } else if (/\.slides\.json$/i.test(filename)) {
      try {
        const data = JSON.parse(item.content || '{}');
        if (!Array.isArray(data.slides) || !data.slides.length) throw new Error('No slides');
        const slides = data.slides.map((slide) => ({ id: makeId('slide'), title: String(slide.title || 'Untitled slide'), subtitle: String(slide.subtitle || ''), body: String(slide.body || ''), notes: String(slide.notes || ''), theme: slideThemes.includes(slide.theme) ? slide.theme : 'blue' }));
        updateWorkspace((current) => ({ ...current, activeSection: 'slides', slides, activeSlideId: slides[0].id, slidesFileId: item.id }));
        showToast(`${item.name} opened in Slides.`);
      } catch { showToast('This presentation file is invalid.'); }
    }
    // The item itself is stable; do not re-open it after workspace updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [args?.fileId, files]);

  useEffect(() => {
    if (!presenting) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setPresenting(false);
      if (event.key === 'ArrowRight' || event.key === ' ' || event.key === 'PageDown') {
        event.preventDefault();
        const index = workspace.slides.findIndex((slide) => slide.id === workspace.activeSlideId);
        if (index < workspace.slides.length - 1) updateWorkspace((current) => ({ ...current, activeSlideId: current.slides[index + 1].id }));
      }
      if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        const index = workspace.slides.findIndex((slide) => slide.id === workspace.activeSlideId);
        if (index > 0) updateWorkspace((current) => ({ ...current, activeSlideId: current.slides[index - 1].id }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [presenting, updateWorkspace, workspace.activeSlideId, workspace.slides]);

  const selectSection = (next) => updateWorkspace((current) => ({ ...current, activeSection: next }));

  return <div className="office-app">
    <header className="office-topbar">
      <div className="office-brand"><span className="office-brand-icon"><Icon name="apps" size={17} /></span><div><strong>Office Workspace</strong><small>Private · Offline · On this device</small></div></div>
      <nav className="office-nav" aria-label="Office apps">{[
        ['docs', 'Document', 'file'], ['sheets', 'Sheets', 'grid'], ['slides', 'Slides', 'monitor'],
      ].map(([id, label, icon]) => <button key={id} className={section === id ? 'active' : ''} onClick={() => selectSection(id)}><Icon name={icon} size={16} /><span>{label}</span></button>)}</nav>
      <span className="office-offline"><i />Offline ready</span>
    </header>
    {section === 'docs' && <DocumentsPanel workspace={workspace} updateWorkspace={updateWorkspace} files={files} setFiles={setFiles} showToast={showToast} requestDialog={requestDialog} requestChoose={requestChoose} requestConfirm={requestConfirm} editorRef={editorRef} />}
    {section === 'sheets' && <SheetsPanel workspace={workspace} updateWorkspace={updateWorkspace} files={files} setFiles={setFiles} showToast={showToast} requestDialog={requestDialog} />}
    {section === 'slides' && <SlidesPanel workspace={workspace} updateWorkspace={updateWorkspace} files={files} setFiles={setFiles} showToast={showToast} requestConfirm={requestConfirm} presenting={presenting} setPresenting={setPresenting} />}
  </div>;
}

function DocumentsPanel({ workspace, updateWorkspace, files, setFiles, showToast, requestDialog, requestChoose, requestConfirm, editorRef }) {
  const documents = workspace.documents || [];
  const activeDocument = documents.find((document) => document.id === workspace.activeDocumentId) || documents[0];
  const editorText = plainText(activeDocument?.html || '');
  const wordCount = editorText.trim() ? editorText.trim().split(/\s+/).length : 0;

  const patchDocument = (id, patch) => updateWorkspace((current) => ({
    ...current,
    documents: current.documents.map((document) => document.id === id ? { ...document, ...patch, updatedAt: new Date().toISOString() } : document),
  }));
  const createDocument = async () => {
    const title = requestDialog ? await requestDialog({ title: 'New document', message: 'Give your document a name. You can change it later.', placeholder: 'Untitled document', initialValue: 'Untitled document', confirmText: 'Create' }) : 'Untitled document';
    if (!title?.trim()) return;
    const created = { id: makeId('doc'), title: title.trim().slice(0, 80), html: '<p><br></p>', fileId: null, updatedAt: new Date().toISOString() };
    updateWorkspace((current) => ({ ...current, activeDocumentId: created.id, documents: [...current.documents, created] }));
    window.setTimeout(() => editorRef.current?.focus(), 50);
  };
  const deleteDocument = async () => {
    if (!activeDocument) return;
    const approved = requestConfirm ? await requestConfirm({ title: 'Delete this draft?', message: 'This removes the document from Office Workspace. A saved copy in Documents will remain.', confirmText: 'Delete draft', danger: true }) : window.confirm('Delete this document draft?');
    if (!approved) return;
    const remaining = documents.filter((document) => document.id !== activeDocument.id);
    const fallback = remaining[0] || { id: makeId('doc'), title: 'Untitled document', html: '<p><br></p>', fileId: null, updatedAt: new Date().toISOString() };
    updateWorkspace((current) => ({ ...current, documents: remaining.length ? remaining : [fallback], activeDocumentId: fallback.id }));
    showToast('Draft removed. Saved files are unchanged.');
  };
  const applyFormat = (command, value) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    document.execCommand(command, false, value);
    patchDocument(activeDocument.id, { html: sanitizeRichText(editor.innerHTML) });
  };
  const handleEditorChange = (html) => activeDocument && patchDocument(activeDocument.id, { html });
  const saveDocument = async () => {
    if (!activeDocument) return;
    const content = sanitizeRichText(activeDocument.html || '');
    let fileId = activeDocument.fileId;
    const savedFile = fileId ? findNode(files, fileId) : null;
    if (!savedFile || savedFile.deleted) fileId = null;
    let filename = fileId ? savedFile.name : null;
    if (!fileId) {
      const suggested = safeFilename(activeDocument.title, 'html');
      const chosen = requestDialog ? await requestDialog({ title: 'Save document to Documents', message: 'Save a local HTML document. It can be reopened from File Explorer.', placeholder: suggested, initialValue: suggested, confirmText: 'Save' }) : suggested;
      if (!chosen) return;
      filename = safeFilename(chosen, 'html');
      filename = uniqueName(files, filename);
      const created = createFile(files, 'documents', filename, content, 'file');
      if (created.error) return showToast(created.error);
      setFiles(created.files);
      fileId = created.item.id;
    } else {
      setFiles(writeContent(files, fileId, content, filename || safeFilename(activeDocument.title, 'html')));
    }
    patchDocument(activeDocument.id, { html: content, fileId });
    showToast(`${filename || activeDocument.title} saved in Documents.`);
  };
  const exportDocument = () => {
    if (!activeDocument) return;
    downloadText(safeFilename(activeDocument.title, 'html'), `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${activeDocument.title.replace(/[<>]/g, '')}</title></head><body>${sanitizeRichText(activeDocument.html)}</body></html>`, 'text/html;charset=utf-8');
    showToast('A local HTML copy was exported.');
  };
  const openDraftFromFile = async () => {
    const options = files.filter((file) => file.parentId === 'documents' && !file.deleted && file.type !== 'folder' && /\.html?$/i.test(file.name)).map((file) => ({ id: file.id, label: file.name }));
    const fileId = requestChoose ? await requestChoose({ title: 'Open HTML document', message: 'Choose a saved HTML document from the local Documents folder.', choices: options, confirmText: 'Open' }) : null;
    if (!fileId) return;
    const file = findNode(files, fileId);
    if (!file) return;
    const found = documents.find((document) => document.fileId === file.id);
    if (found) updateWorkspace((current) => ({ ...current, activeDocumentId: found.id }));
    else {
      const created = { id: makeId('doc'), title: file.name.replace(/\.html?$/i, ''), html: sanitizeRichText(file.content || ''), fileId: file.id, updatedAt: new Date().toISOString() };
      updateWorkspace((current) => ({ ...current, activeDocumentId: created.id, documents: [...current.documents, created] }));
    }
  };
  const updateDocTitle = (value) => activeDocument && patchDocument(activeDocument.id, { title: value });

  if (!activeDocument) return <div className="office-empty"><button className="office-primary" onClick={createDocument}>Create a document</button></div>;
  return <div className="office-panel office-documents">
    <aside className="office-doc-sidebar">
      <div className="office-sidebar-head"><span>DOCUMENTS</span><button title="New document" aria-label="New document" onClick={createDocument}><Icon name="plus" size={16} /></button></div>
      <div className="office-doc-list">{documents.map((document) => <button key={document.id} className={`office-doc-item ${activeDocument.id === document.id ? 'selected' : ''}`} onClick={() => updateWorkspace((current) => ({ ...current, activeDocumentId: document.id }))}><span className="office-doc-item-icon"><Icon name="file" size={16} /></span><span><strong>{document.title || 'Untitled document'}</strong><small>{document.fileId ? 'Saved to Documents' : 'Local draft'}</small></span></button>)}</div>
      <button className="office-sidebar-open" onClick={openDraftFromFile}><Icon name="folder" size={15} />Open saved HTML</button>
      <div className="office-local-note"><Icon name="shield" size={14} /> Drafts autosave on this device</div>
    </aside>
    <section className="office-editor-workspace">
      <div className="office-document-head"><div><span className="office-eyebrow">DOCUMENT</span><input aria-label="Document title" value={activeDocument.title} onChange={(event) => updateDocTitle(event.target.value)} placeholder="Untitled document" /></div><div className="office-doc-actions"><button onClick={saveDocument}><Icon name="save" size={15} />{activeDocument.fileId ? 'Save' : 'Save to Documents'}</button><button title="Export HTML" onClick={exportDocument}><Icon name="download" size={15} /><span>Export</span></button></div></div>
      <div className="office-ribbon">
        <div className="office-ribbon-group"><OfficeToolbarButton title="Undo" icon="undo" onClick={() => applyFormat('undo')} /><OfficeToolbarButton title="Redo" icon="redo" onClick={() => applyFormat('redo')} /><span className="office-ribbon-divider" /></div>
        <select aria-label="Text style" defaultValue="p" onMouseDown={(event) => event.stopPropagation()} onChange={(event) => applyFormat('formatBlock', event.target.value)}><option value="p">Normal text</option><option value="h1">Title</option><option value="h2">Heading 1</option><option value="h3">Heading 2</option><option value="blockquote">Quote</option></select>
        <span className="office-ribbon-divider" />
        <div className="office-ribbon-group"><OfficeToolbarButton title="Bold" icon="bold" onClick={() => applyFormat('bold')} /><OfficeToolbarButton title="Italic" icon="italic" onClick={() => applyFormat('italic')} /><OfficeToolbarButton title="Underline" icon="underline" onClick={() => applyFormat('underline')} /><span className="office-ribbon-divider" /><OfficeToolbarButton title="Bulleted list" icon="list" onClick={() => applyFormat('insertUnorderedList')} /><OfficeToolbarButton title="Numbered list" icon="orderedList" onClick={() => applyFormat('insertOrderedList')} /></div>
        <div className="office-ribbon-spacer" /><span className="office-cloud-status"><i />Saved locally</span>
      </div>
      <div className="office-paper-scroll"><article className="office-paper"><RichEditor key={activeDocument.id} editorRef={editorRef} documentId={activeDocument.id} initialHtml={activeDocument.html} onChange={handleEditorChange} onKeyDown={(event) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); saveDocument(); } }} /></article></div>
      <footer className="office-statusbar"><span>{wordCount} words</span><span>{editorText.length} characters</span><span className="office-status-spacer" /><Icon name="shield" size={13} />Private document</footer>
    </section>
  </div>;
}

function SheetsPanel({ workspace, updateWorkspace, files, setFiles, showToast, requestDialog }) {
  const sheets = workspace.sheets || [];
  const activeSheet = sheets.find((sheet) => sheet.id === workspace.activeSheetId) || sheets[0];
  const [activeCell, setActiveCell] = useState('A1');
  const [formulaDraft, setFormulaDraft] = useState('');
  const [editingCell, setEditingCell] = useState(null);
  const [editingValue, setEditingValue] = useState('');
  const formulaInput = useRef(null);
  const cellInput = useRef(null);
  const cells = activeSheet?.cells || {};
  const calculated = useMemo(() => evaluateSpreadsheet(cells), [cells]);

  useEffect(() => { setFormulaDraft(String(cells[activeCell] ?? '')); }, [activeSheet?.id, activeCell]);
  useEffect(() => { if (editingCell) cellInput.current?.focus(); }, [editingCell]);
  const patchCells = (patch) => activeSheet && updateWorkspace((current) => ({
    ...current,
    sheets: current.sheets.map((sheet) => sheet.id === activeSheet.id ? { ...sheet, cells: { ...sheet.cells, ...patch } } : sheet),
  }));
  const commitFormula = () => {
    if (!activeSheet) return;
    patchCells({ [activeCell]: formulaDraft });
  };
  const selectCell = (address) => {
    setEditingCell(null);
    setActiveCell(address);
    setFormulaDraft(String(cells[address] ?? ''));
  };
  const startEditing = (address) => {
    setActiveCell(address);
    setFormulaDraft(String(cells[address] ?? ''));
    setEditingCell(address);
    setEditingValue(String(cells[address] ?? ''));
  };
  const commitCellEdit = (moveDown = false) => {
    if (!editingCell) return;
    const address = editingCell;
    patchCells({ [address]: editingValue });
    setFormulaDraft(editingValue);
    setEditingCell(null);
    if (moveDown) {
      const match = /^([A-Z]+)(\d+)$/.exec(address);
      if (match) selectCell(`${match[1]}${Math.min(ROWS, Number(match[2]) + 1)}`);
    }
  };
  const navigate = (address, rowDelta, columnDelta) => {
    const match = /^([A-Z]+)(\d+)$/.exec(address);
    if (!match) return;
    const letters = match[1];
    let column = 0;
    for (const letter of letters) column = column * 26 + letter.charCodeAt(0) - 64;
    const row = Math.max(1, Math.min(ROWS, Number(match[2]) + rowDelta));
    const nextColumn = Math.max(1, Math.min(COLS, column + columnDelta));
    selectCell(`${columnName(nextColumn - 1)}${row}`);
  };
  const addSheet = () => {
    const sheet = { id: makeId('sheet'), name: `Sheet ${sheets.length + 1}`, cells: {} };
    updateWorkspace((current) => ({ ...current, sheets: [...current.sheets, sheet], activeSheetId: sheet.id }));
    setActiveCell('A1');
  };
  const renameSheet = async () => {
    if (!activeSheet || !requestDialog) return;
    const name = await requestDialog({ title: 'Rename sheet', message: 'Choose a short name for this worksheet.', placeholder: activeSheet.name, initialValue: activeSheet.name, confirmText: 'Rename' });
    if (!name?.trim()) return;
    updateWorkspace((current) => ({ ...current, sheets: current.sheets.map((sheet) => sheet.id === activeSheet.id ? { ...sheet, name: name.trim().slice(0, 28) } : sheet) }));
  };
  const csvRows = () => {
    const addresses = Object.keys(cells).map((address) => {
      const match = /^([A-Z]+)(\d+)$/.exec(address);
      if (!match) return null;
      let column = 0;
      for (const letter of match[1]) column = column * 26 + letter.charCodeAt(0) - 64;
      return { row: Number(match[2]) - 1, column: column - 1 };
    }).filter(Boolean);
    const maxRow = Math.min(ROWS - 1, Math.max(0, ...addresses.map((item) => item.row)));
    const maxColumn = Math.min(COLS - 1, Math.max(0, ...addresses.map((item) => item.column)));
    return Array.from({ length: maxRow + 1 }, (_, row) => Array.from({ length: maxColumn + 1 }, (_, column) => formatSpreadsheetValue(calculated[cellAddress(row, column)] ?? '')));
  };
  const exportCsv = () => {
    const csv = stringifyCsv(csvRows());
    downloadText(safeFilename(activeSheet?.name || 'Workbook', 'csv'), csv, 'text/csv;charset=utf-8');
    showToast('A calculated CSV copy was exported.');
  };
  const saveCsv = () => {
    const content = stringifyCsv(csvRows());
    const savedFile = activeSheet.fileId ? findNode(files, activeSheet.fileId) : null;
    if (savedFile && !savedFile.deleted) {
      const filename = savedFile.name;
      setFiles(writeContent(files, activeSheet.fileId, content, filename));
      showToast(`${filename} updated in Documents.`);
      return;
    }
    const filename = uniqueName(files, safeFilename(activeSheet.name || 'Workbook', 'csv'));
    const created = createFile(files, 'documents', filename, content, 'file');
    if (created.error) return showToast(created.error);
    setFiles(created.files);
    updateWorkspace((current) => ({ ...current, sheets: current.sheets.map((sheet) => sheet.id === activeSheet.id ? { ...sheet, fileId: created.item.id } : sheet) }));
    showToast(`${filename} saved in Documents.`);
  };
  const importCsvFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { showToast('CSV files must be smaller than 2 MB.'); event.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => {
      const rows = parseCsv(String(reader.result || '')).slice(0, ROWS).map((row) => row.slice(0, COLS));
      const imported = {};
      rows.forEach((row, rowIndex) => row.forEach((value, columnIndex) => { if (value !== '') imported[cellAddress(rowIndex, columnIndex)] = value; }));
      patchCells(Object.fromEntries([...new Set([...Object.keys(cells), ...Object.keys(imported)])].map((key) => [key, imported[key] ?? ''])));
      showToast(`${file.name} imported as CSV data.`);
      event.target.value = '';
    };
    reader.onerror = () => { showToast('The selected CSV file could not be read.'); event.target.value = ''; };
    reader.readAsText(file);
  };

  if (!activeSheet) return <div className="office-empty"><button className="office-primary" onClick={addSheet}>Create a sheet</button></div>;
  return <div className="office-sheets">
    <div className="office-sheet-toolbar"><div className="office-sheet-title"><span className="office-eyebrow">WORKBOOK</span><strong>{activeSheet.name}</strong></div><div className="office-sheet-actions"><label className="office-action-button"><Icon name="upload" size={15} /><span>Import CSV</span><input type="file" accept=".csv,text/csv" onChange={importCsvFile} /></label><button onClick={saveCsv}><Icon name="save" size={15} />Save CSV</button><button onClick={exportCsv}><Icon name="download" size={15} /><span>Export</span></button></div></div>
    <div className="office-formula-row"><div className="office-name-box">{activeCell}</div><span className="office-fx">fx</span><input ref={formulaInput} aria-label="Formula bar" value={formulaDraft} onChange={(event) => setFormulaDraft(event.target.value)} onBlur={commitFormula} onKeyDown={(event) => { if (event.key === 'Enter') { commitFormula(); navigate(activeCell, 1, 0); } }} /><button title="Apply cell value" aria-label="Apply cell value" onClick={commitFormula}><Icon name="check" size={15} /></button></div>
    <div className="office-grid-scroll"><table className="office-grid" role="grid" aria-label="Spreadsheet"><thead><tr><th className="office-row-index" />{Array.from({ length: COLS }, (_, column) => <th key={column}>{columnName(column)}</th>)}</tr></thead><tbody>{Array.from({ length: ROWS }, (_, row) => <tr key={row}><th className="office-row-index">{row + 1}</th>{Array.from({ length: COLS }, (_, column) => {
      const address = cellAddress(row, column);
      const raw = String(cells[address] ?? '');
      const value = formatSpreadsheetValue(calculated[address] ?? '');
      const isSelected = activeCell === address;
      const isHeader = row === 0;
      return <td key={address} className={`${isSelected ? 'selected' : ''} ${isHeader ? 'header-cell' : ''} ${value.startsWith('#') ? 'formula-error' : ''}`}>
        {editingCell === address ? <input ref={cellInput} aria-label={`Edit ${address}`} value={editingValue} onChange={(event) => setEditingValue(event.target.value)} onBlur={() => commitCellEdit()} onKeyDown={(event) => {
          if (event.key === 'Enter') { event.preventDefault(); commitCellEdit(true); }
          if (event.key === 'Escape') { setEditingCell(null); }
          if (event.key === 'Tab') { event.preventDefault(); commitCellEdit(); navigate(address, 0, event.shiftKey ? -1 : 1); }
        }} /> : <button className="office-cell" aria-label={`${address}: ${value || 'blank'}`} onClick={() => selectCell(address)} onDoubleClick={() => startEditing(address)} onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === 'F2') { event.preventDefault(); startEditing(address); }
          if (event.key === 'ArrowUp') { event.preventDefault(); navigate(address, -1, 0); }
          if (event.key === 'ArrowDown') { event.preventDefault(); navigate(address, 1, 0); }
          if (event.key === 'ArrowLeft') { event.preventDefault(); navigate(address, 0, -1); }
          if (event.key === 'ArrowRight') { event.preventDefault(); navigate(address, 0, 1); }
          if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) { startEditing(address); setEditingValue(event.key); }
        }}>{value}</button>}
      </td>;
    })}</tr>)}</tbody></table></div>
    <div className="office-sheet-tabs">{sheets.map((sheet) => <button key={sheet.id} className={sheet.id === activeSheet.id ? 'active' : ''} onClick={() => { updateWorkspace((current) => ({ ...current, activeSheetId: sheet.id })); setActiveCell('A1'); }}>{sheet.name}</button>)}<button className="office-add-sheet" title="Add sheet" aria-label="Add sheet" onClick={addSheet}><Icon name="plus" size={15} /></button><button className="office-rename-sheet" onClick={renameSheet}>Rename sheet</button><span className="office-sheet-footnote">Formulas: SUM · AVERAGE · MIN · MAX · COUNT</span></div>
  </div>;
}

function SlidesPanel({ workspace, updateWorkspace, files, setFiles, showToast, requestConfirm, presenting, setPresenting }) {
  const slides = workspace.slides || [];
  const activeSlide = slides.find((slide) => slide.id === workspace.activeSlideId) || slides[0];
  const patchSlide = (id, patch) => updateWorkspace((current) => ({ ...current, slides: current.slides.map((slide) => slide.id === id ? { ...slide, ...patch } : slide) }));
  const addSlide = (duplicate = false) => {
    const previous = activeSlide || { title: 'New slide', subtitle: '', body: '', notes: '', theme: 'blue' };
    const slide = { id: makeId('slide'), title: duplicate ? previous.title : 'New slide', subtitle: duplicate ? previous.subtitle : '', body: duplicate ? previous.body : 'Add your key points here.', notes: '', theme: previous.theme || 'blue' };
    updateWorkspace((current) => ({ ...current, slides: [...current.slides, slide], activeSlideId: slide.id }));
  };
  const deleteSlide = async () => {
    if (!activeSlide || slides.length <= 1) return showToast('A presentation needs at least one slide.');
    const approved = requestConfirm ? await requestConfirm({ title: 'Delete this slide?', message: `“${activeSlide.title || 'Untitled slide'}” will be removed from this presentation.`, confirmText: 'Delete slide', danger: true }) : window.confirm('Delete this slide?');
    if (!approved) return;
    const remaining = slides.filter((slide) => slide.id !== activeSlide.id);
    updateWorkspace((current) => ({ ...current, slides: remaining, activeSlideId: remaining[Math.max(0, slides.indexOf(activeSlide) - 1)].id }));
  };
  const exportSlides = () => {
    const data = JSON.stringify({ format: 'Win11Slides', version: 1, slides: slides.map(({ title, subtitle, body, notes, theme }) => ({ title, subtitle, body, notes, theme })) }, null, 2);
    downloadText('Presentation.slides.json', data, 'application/json;charset=utf-8');
    showToast('Presentation exported as a local JSON file.');
  };
  const saveSlides = () => {
    const content = JSON.stringify({ format: 'Win11Slides', version: 1, slides: slides.map(({ title, subtitle, body, notes, theme }) => ({ title, subtitle, body, notes, theme })) }, null, 2);
    const savedFile = workspace.slidesFileId ? findNode(files, workspace.slidesFileId) : null;
    if (savedFile && !savedFile.deleted) {
      const filename = savedFile.name;
      setFiles(writeContent(files, workspace.slidesFileId, content, filename));
      showToast(`${filename} updated in Documents.`);
      return;
    }
    const filename = uniqueName(files, 'Presentation.slides.json');
    const created = createFile(files, 'documents', filename, content, 'file');
    if (created.error) return showToast(created.error);
    setFiles(created.files);
    updateWorkspace((current) => ({ ...current, slidesFileId: created.item.id }));
    showToast(`${filename} saved in Documents.`);
  };
  const currentIndex = Math.max(0, slides.findIndex((slide) => slide.id === activeSlide?.id));
  if (!activeSlide) return null;
  return <div className="office-slides">
    <div className="office-slides-toolbar"><div><span className="office-eyebrow">PRESENTATION</span><strong>{slides.length} slides</strong></div><div><button className="office-action-button" onClick={() => addSlide(true)}><Icon name="copy" size={15} /><span>Duplicate</span></button><button className="office-action-button" onClick={saveSlides}><Icon name="save" size={15} /><span>Save</span></button><button className="office-action-button" onClick={exportSlides}><Icon name="download" size={15} /><span>Export</span></button><button className="office-primary" onClick={() => setPresenting(true)}><Icon name="play" size={14} />Present</button></div></div>
    <div className="office-slides-workspace">
      <aside className="office-slide-rail"><div className="office-sidebar-head"><span>SLIDES</span><button title="New slide" aria-label="New slide" onClick={() => addSlide(false)}><Icon name="plus" size={16} /></button></div><div className="office-slide-list">{slides.map((slide, index) => <button key={slide.id} className={`office-slide-thumb ${activeSlide.id === slide.id ? 'selected' : ''}`} onClick={() => updateWorkspace((current) => ({ ...current, activeSlideId: slide.id }))}><small>{String(index + 1).padStart(2, '0')}</small><div className={`office-mini-stage theme-${slide.theme}`}><strong>{slide.title || 'Untitled slide'}</strong><span>{slide.subtitle || slide.body}</span></div></button>)}</div><button className="office-sidebar-open" onClick={deleteSlide} disabled={slides.length <= 1}><Icon name="trash" size={14} />Delete slide</button></aside>
      <section className="office-slide-editor"><div className={`office-slide-stage theme-${activeSlide.theme}`}><div className="office-slide-mark"><span>WIN11 PRESENTATION</span><i>✦</i></div><div className="office-slide-content"><input aria-label="Slide title" value={activeSlide.title} onChange={(event) => patchSlide(activeSlide.id, { title: event.target.value })} placeholder="Slide title" /><input aria-label="Slide subtitle" value={activeSlide.subtitle} onChange={(event) => patchSlide(activeSlide.id, { subtitle: event.target.value })} placeholder="Add a subtitle" /><textarea aria-label="Slide body" value={activeSlide.body} onChange={(event) => patchSlide(activeSlide.id, { body: event.target.value })} placeholder="Add a few supporting points…" /></div><div className="office-slide-number">{String(currentIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}</div></div>
        <div className="office-slide-controls"><div className="office-theme-picker"><span>Theme</span>{slideThemes.map((theme) => <button key={theme} className={`office-theme-dot theme-${theme} ${activeSlide.theme === theme ? 'active' : ''}`} aria-label={`${theme} theme`} title={`${theme} theme`} onClick={() => patchSlide(activeSlide.id, { theme })} />)}</div><div className="office-slide-nav"><button disabled={currentIndex <= 0} title="Previous slide" onClick={() => updateWorkspace((current) => ({ ...current, activeSlideId: current.slides[currentIndex - 1].id }))}><Icon name="back" size={15} /></button><span>Slide {currentIndex + 1} of {slides.length}</span><button disabled={currentIndex >= slides.length - 1} title="Next slide" onClick={() => updateWorkspace((current) => ({ ...current, activeSlideId: current.slides[currentIndex + 1].id }))}><Icon name="forward" size={15} /></button></div></div>
        <label className="office-speaker-notes"><span>Speaker notes</span><textarea value={activeSlide.notes || ''} onChange={(event) => patchSlide(activeSlide.id, { notes: event.target.value })} placeholder="Notes for the presenter — not shown on the slide" /></label>
      </section>
    </div>
    {presenting && <div className="office-present-overlay"><button className="office-present-close" aria-label="Exit presentation" title="Exit presentation · Esc" onClick={() => setPresenting(false)}><Icon name="close" size={20} /></button><div className={`office-present-stage theme-${activeSlide.theme}`}><span className="office-present-brand">WIN11 PRESENTATION</span><div><h1>{activeSlide.title}</h1><h2>{activeSlide.subtitle}</h2><p>{activeSlide.body}</p></div><span className="office-present-counter">{currentIndex + 1} / {slides.length}</span></div><div className="office-present-controls"><button disabled={currentIndex <= 0} onClick={() => updateWorkspace((current) => ({ ...current, activeSlideId: current.slides[currentIndex - 1].id }))}><Icon name="back" size={17} />Previous</button><span>Use ← → or space · Esc to exit</span><button disabled={currentIndex >= slides.length - 1} onClick={() => updateWorkspace((current) => ({ ...current, activeSlideId: current.slides[currentIndex + 1].id }))}>Next<Icon name="forward" size={17} /></button></div></div>}
  </div>;
}
