import React, { useMemo, useState } from 'react';
import { Icon, AppIcon } from '../lib/icons.jsx';
import { LOCATIONS } from '../lib/constants.js';
import { childrenOf, createFile, createFolder, duplicateNode, emptyRecycleBin, findNode, formatBytes, getSize, isImage, isText, moveToRecycle, normalizeName, pathOf, permanentlyDelete, restoreNode, renameNode } from '../lib/store.js';

function formatDate(date) {
  if (!date) return '—';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(date));
}

function FileGlyph({ item, size = 34 }) {
  if (item.type === 'folder') return <AppIcon appId="explorer" size={size} />;
  if (isImage(item)) return <AppIcon appId="photos" size={size} />;
  if (item.name.toLowerCase().endsWith('.txt') || item.name.toLowerCase().endsWith('.md')) return <AppIcon appId="notepad" size={size} />;
  return <Icon name="file" size={size} color="#7eb9ee" />;
}

export function FileExplorer({ files, setFiles, args, appMode, openApp, openFile, showToast, requestDialog, requestConfirm, requestInfo }) {
  const [path, setPath] = useState(appMode === 'recycle' ? 'recycle' : args?.path || 'home');
  const [selectedId, setSelectedId] = useState(null);
  const [query, setQuery] = useState('');
  const [view, setView] = useState('grid');
  const [sort, setSort] = useState('name');
  const [context, setContext] = useState(null);
  const [clipboard, setClipboard] = useState(null);
  const current = findNode(files, path);
  const currentChildren = useMemo(() => {
    const content = path === 'home'
      ? files.filter((item) => ['desktop', 'documents', 'downloads', 'pictures', 'music', 'videos'].includes(item.id))
      : childrenOf(files, path, path === 'recycle');
    let result = content.filter((item) => !item.deleted || path === 'recycle');
    if (query.trim()) result = result.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()));
    const direction = sort === 'name-desc' ? -1 : 1;
    result = [...result].sort((a, b) => {
      if (a.type !== b.type && !query) return a.type === 'folder' ? -1 : 1;
      if (sort === 'date') return new Date(b.modifiedAt) - new Date(a.modifiedAt);
      if (sort === 'type') return a.type.localeCompare(b.type) || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name) * direction;
    });
    return result;
  }, [files, path, query, sort]);
  const crumbIds = useMemo(() => {
    if (path === 'home') return ['home'];
    const ids = [];
    let item = findNode(files, path);
    let depth = 0;
    while (item && depth++ < 20) { ids.unshift(item.id); item = findNode(files, item.parentId); }
    return ids;
  }, [path, files]);

  const navigate = (id) => { setPath(id); setSelectedId(null); setQuery(''); setContext(null); };
  const openItem = (item) => {
    if (!item) return;
    if (item.type === 'folder') navigate(item.id);
    else if (openFile) openFile(item);
  };

  const newFolder = async () => {
    const name = await requestDialog({ title: 'New folder', message: `Create a folder in ${current?.name || 'Home'}.`, placeholder: 'New folder', initialValue: 'New folder', confirmText: 'Create' });
    if (!name) return;
    const result = createFolder(files, path === 'home' ? 'documents' : path, name);
    if (result.error) showToast(result.error); else { setFiles(result.files); showToast(`Folder “${normalizeName(name)}” created.`); }
  };
  const newTextFile = async () => {
    const name = await requestDialog({ title: 'New text document', message: `Create a text file in ${current?.name || 'Documents'}.`, placeholder: 'New Text Document.txt', initialValue: 'New Text Document.txt', confirmText: 'Create' });
    if (!name) return;
    const result = createFile(files, path === 'home' ? 'documents' : path, name, '');
    if (result.error) showToast(result.error); else { setFiles(result.files); setSelectedId(result.item.id); showToast(`File “${normalizeName(name)}” created.`); }
  };
  const rename = async (item) => {
    const name = await requestDialog({ title: 'Rename', message: 'Enter a new name for this item.', placeholder: item.name, initialValue: item.name, confirmText: 'Rename' });
    if (!name) return;
    const result = renameNode(files, item.id, name);
    if (result.error) showToast(result.error); else { setFiles(result.files); showToast('Item renamed.'); }
  };
  const remove = async (item) => {
    if (item.system) { showToast('System folders cannot be deleted.'); return; }
    const ok = await requestConfirm({ title: 'Move to Recycle Bin?', message: `“${item.name}” will be moved to the Recycle Bin. You can restore it later.`, confirmText: 'Move to Recycle Bin', danger: true });
    if (!ok) return;
    const result = moveToRecycle(files, item.id);
    if (result.error) showToast(result.error); else { setFiles(result.files); setSelectedId(null); showToast('Item moved to Recycle Bin.'); }
  };
  const property = (item) => {
    const details = `Name: ${item.name}\nType: ${item.type === 'folder' ? 'File folder' : item.type === 'image' ? 'Image' : 'Text document'}\nLocation: ${pathOf(files, item.parentId)}\nSize: ${item.type === 'folder' ? '—' : formatBytes(getSize(item))}\nCreated: ${formatDate(item.createdAt)}\nModified: ${formatDate(item.modifiedAt)}`;
    if (requestInfo) requestInfo({ title: 'Properties', message: details }); else showToast(`${item.name} · ${formatBytes(getSize(item))}`);
  };
  const copy = (item, cut = false) => { setClipboard({ id: item.id, cut }); showToast(cut ? 'Ready to move.' : 'Copied to clipboard.'); };
  const paste = () => {
    if (!clipboard) return;
    const source = findNode(files, clipboard.id);
    if (!source) return setClipboard(null);
    if (clipboard.cut) {
      if (source.id === path || (source.type === 'folder' && pathOf(files, path).startsWith(pathOf(files, source.id)))) { showToast('A folder cannot be moved inside itself.'); return; }
      if (files.some((f) => f.parentId === path && !f.deleted && f.name.toLowerCase() === source.name.toLowerCase())) { showToast('An item with that name already exists here.'); return; }
      setFiles(files.map((f) => f.id === source.id ? { ...f, parentId: path, deleted: false, modifiedAt: new Date().toISOString() } : f));
      setClipboard(null); showToast('Item moved.');
    } else {
      const result = duplicateNode(files, source.id, path);
      if (result.error) showToast(result.error); else { setFiles(result.files); showToast('Copy created.'); }
    }
  };
  const restore = (item) => { const result = restoreNode(files, item.id); setFiles(result.files); showToast('Item restored to its original location.'); };
  const deleteForever = async (item) => {
    const ok = await requestConfirm({ title: 'Permanently delete?', message: `“${item.name}” will be permanently deleted. This cannot be undone.`, confirmText: 'Delete forever', danger: true });
    if (ok) { setFiles(permanentlyDelete(files, item.id)); setSelectedId(null); showToast('Item permanently deleted.'); }
  };
  const emptyBin = async () => {
    if (!currentChildren.length) return showToast('Recycle Bin is already empty.');
    const ok = await requestConfirm({ title: 'Empty Recycle Bin?', message: 'All items in the Recycle Bin will be permanently deleted.', confirmText: 'Empty Recycle Bin', danger: true });
    if (ok) { setFiles(emptyRecycleBin(files)); showToast('Recycle Bin emptied.'); }
  };
  const showProperties = (item) => property(item);
  const contextItems = (item) => {
    if (!item) return [
      { label: 'New folder', icon: 'folderPlus', action: newFolder },
      { label: 'New text document', icon: 'filePlus', action: newTextFile },
      { separator: true },
      { label: 'Paste', icon: 'paste', action: paste, disabled: !clipboard },
      { separator: true },
      { label: 'Sort by', icon: 'list', action: () => setSort(sort === 'name' ? 'date' : 'name') },
      { label: 'Refresh', icon: 'refresh', action: () => { setQuery(''); showToast('Folder refreshed.'); } },
    ];
    if (path === 'recycle' || appMode === 'recycle') return [
      { label: 'Open', icon: 'open', action: () => openItem(item) },
      { label: 'Restore', icon: 'undo', action: () => restore(item) },
      { separator: true },
      { label: 'Delete forever', icon: 'trash', danger: true, action: () => deleteForever(item) },
      { label: 'Properties', icon: 'info', action: () => showProperties(item) },
    ];
    return [
      { label: 'Open', icon: 'open', action: () => openItem(item) },
      { separator: true },
      { label: 'Cut', icon: 'edit', action: () => copy(item, true) },
      { label: 'Copy', icon: 'copy', action: () => copy(item) },
      { label: 'Paste', icon: 'paste', action: paste, disabled: !clipboard },
      { separator: true },
      { label: 'Rename', icon: 'edit', action: () => rename(item), disabled: item.system },
      { label: 'Move to Recycle Bin', icon: 'trash', danger: true, action: () => remove(item), disabled: item.system },
      { label: 'Properties', icon: 'info', action: () => showProperties(item) },
    ];
  };
  const contextMenu = (e, item = null) => { e.preventDefault(); e.stopPropagation(); setSelectedId(item?.id || null); setContext({ x: e.clientX, y: e.clientY, item }); };
  const activeSelection = currentChildren.find((item) => item.id === selectedId);
  const title = appMode === 'recycle' ? 'Recycle Bin' : current?.name || 'Home';
  const homeFolders = currentChildren.filter((item) => item.type === 'folder');

  return <div className="explorer-app" onPointerDown={(e) => { if (!e.target.closest('.file-item,.file-row,.toolbar,.ctx-menu,.breadcrumb,.sidebar')) setContext(null); }}>
    <div className="explorer-tabs"><button className="explorer-tab active"><AppIcon appId={appMode === 'recycle' ? 'recycle' : 'explorer'} size={16} /><span>{title}</span><Icon name="close" size={12} /></button><button className="explorer-newtab" title="New tab" onClick={() => navigate('home')}><Icon name="plus" size={16} /></button><div className="explorer-tab-spacer" /></div>
    <div className="toolbar explorer-toolbar">
      <button className="tbtn2 icon-only" title="Back" onClick={() => navigate(current?.parentId || 'home')}><Icon name="back" size={17} /></button>
      <button className="tbtn2 icon-only" title="Forward" disabled><Icon name="forward" size={17} /></button>
      <button className="tbtn2 icon-only" title="Up" onClick={() => navigate(current?.parentId || 'home')}><Icon name="up" size={17} /></button>
      <button className="tbtn2 icon-only" title="Refresh" onClick={() => { setQuery(''); setSelectedId(null); }}><Icon name="refresh" size={16} /></button>
      <div className="addr-bar"><Icon name="home" size={15} color="var(--win-text-2)" /><div className="breadcrumb">
        {crumbIds.map((id, index) => { const crumb = id === 'home' ? { id: 'home', name: 'Home' } : findNode(files, id); return <React.Fragment key={id}>{index > 0 && <Icon name="chevron" size={12} color="var(--win-text-2)" />}<button className="crumb" onClick={() => navigate(id)}>{crumb?.name || 'Home'}</button></React.Fragment>; })}
      </div></div>
      <div className="explorer-search"><Icon name="search" size={15} color="var(--win-text-2)" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${title}`} /></div>
    </div>
    <div className="toolbar explorer-actions">
      {path !== 'recycle' && appMode !== 'recycle' ? <>
        <button className="tbtn2" onClick={newFolder}><Icon name="folderPlus" size={17} />New <Icon name="down" size={12} /></button>
        <span className="toolbar-divider" />
        <button className="tbtn2 icon-only" title="Cut" disabled={!activeSelection || activeSelection.system} onClick={() => activeSelection && copy(activeSelection, true)}><Icon name="edit" size={16} /></button>
        <button className="tbtn2 icon-only" title="Copy" disabled={!activeSelection} onClick={() => activeSelection && copy(activeSelection)}><Icon name="copy" size={16} /></button>
        <button className="tbtn2 icon-only" title="Paste" disabled={!clipboard} onClick={paste}><Icon name="paste" size={16} /></button>
        <button className="tbtn2 icon-only" title="Rename" disabled={!activeSelection || activeSelection.system} onClick={() => activeSelection && rename(activeSelection)}><Icon name="edit" size={16} /></button>
        <button className="tbtn2 icon-only" title="Delete" disabled={!activeSelection || activeSelection.system} onClick={() => activeSelection && remove(activeSelection)}><Icon name="trash" size={16} /></button>
      </> : <>
        <button className="tbtn2" onClick={emptyBin}><Icon name="trash" size={16} />Empty Recycle Bin</button>
        {activeSelection && <button className="tbtn2" onClick={() => restore(activeSelection)}><Icon name="undo" size={16} />Restore</button>}
      </>}
      <div className="toolbar-spacer" />
      <button className={`tbtn2 icon-only ${view === 'grid' ? 'tool-selected' : ''}`} title="Icons" onClick={() => setView('grid')}><Icon name="grid" size={16} /></button>
      <button className={`tbtn2 icon-only ${view === 'list' ? 'tool-selected' : ''}`} title="Details" onClick={() => setView('list')}><Icon name="list" size={16} /></button>
      <button className="tbtn2 icon-only" title="Sort by" onClick={() => setSort(sort === 'name' ? 'date' : sort === 'date' ? 'type' : 'name')}><Icon name="list" size={16} /><Icon name="down" size={10} /></button>
    </div>
    <div className="split explorer-split">
      <aside className="sidebar explorer-sidebar">
        <div className="side-title">Quick access</div>
        {LOCATIONS.slice(0, 8).map((loc) => <button key={loc.id} className={`side-item ${path === loc.id ? 'selected' : ''}`} onClick={() => navigate(loc.id)}><Icon name={loc.icon} size={17} color={loc.id === 'recycle' ? '#7fb3e8' : 'var(--win-text-2)'} /><span>{loc.label}</span></button>)}
        <div className="side-sep" /><div className="side-title">This PC</div>
        <button className={`side-item ${path === 'c' ? 'selected' : ''}`} onClick={() => navigate('c')}><Icon name="hardDrive" size={17} color="var(--win-text-2)" /><span>Windows (C:)</span></button>
      </aside>
      <div className="main-pane explorer-main">
        {path === 'home' && !query ? <>
          <div className="home-section-title">Quick access</div>
          <div className="quick-access-grid">{homeFolders.map((folder) => <button className="quick-access-card" key={folder.id} onDoubleClick={() => navigate(folder.id)} onClick={() => navigate(folder.id)}><AppIcon appId={folder.id === 'pictures' ? 'photos' : folder.id === 'desktop' ? 'explorer' : 'notepad'} size={26} /><span>{folder.name}</span><Icon name="pin" size={13} color="var(--win-text-2)" /></button>)}</div>
          <div className="home-section-title recent-heading">Recent</div>
          <div className="file-list home-recent">
            <div className="file-row file-header"><span></span><span>Name</span><span>Location</span><span>Modified</span></div>
            {files.filter((item) => item.type !== 'folder' && !item.deleted).sort((a, b) => new Date(b.modifiedAt) - new Date(a.modifiedAt)).slice(0, 8).map((item) => <div key={item.id} className={`file-row ${selectedId === item.id ? 'selected' : ''}`} onClick={() => setSelectedId(item.id)} onDoubleClick={() => openItem(item)} onContextMenu={(e) => contextMenu(e, item)}><span><FileGlyph item={item} size={20} /></span><span className="file-row-name">{item.name}</span><span className="file-row-muted">{findNode(files, item.parentId)?.name || 'Home'}</span><span className="file-row-muted">{formatDate(item.modifiedAt)}</span></div>)}
          </div>
        </> : path === 'c' ? <div className="file-grid explorer-grid">
          {currentChildren.length ? currentChildren.map((item) => <FileCard key={item.id} item={item} selected={selectedId === item.id} onClick={() => setSelectedId(item.id)} onDoubleClick={() => openItem(item)} onContext={(e) => contextMenu(e, item)} />) : <div className="empty-state"><Icon name="hardDrive" size={38} /><span>This folder is empty.</span></div>}
        </div> : view === 'grid' ? <div className={`file-grid explorer-grid ${currentChildren.length ? '' : 'empty-grid'}`} onContextMenu={(e) => { if (e.target === e.currentTarget) contextMenu(e); }}>
          {currentChildren.length ? currentChildren.map((item) => <FileCard key={item.id} item={item} selected={selectedId === item.id} onClick={() => setSelectedId(item.id)} onDoubleClick={() => openItem(item)} onContext={(e) => contextMenu(e, item)} />) : <div className="empty-state"><Icon name={path === 'recycle' ? 'recycle' : 'folder'} size={40} /><span>{path === 'recycle' ? 'Recycle Bin is empty' : query ? 'No items match your search.' : 'This folder is empty.'}</span>{path === 'recycle' && <small>Deleted items will appear here.</small>}</div>}
        </div> : <div className="file-list explorer-list" onContextMenu={(e) => { if (e.target === e.currentTarget) contextMenu(e); }}>
          <div className="file-row file-header"><span></span><span>Name</span><span>Date modified</span><span>Size</span></div>
          {currentChildren.map((item) => <div key={item.id} className={`file-row ${selectedId === item.id ? 'selected' : ''}`} onClick={() => setSelectedId(item.id)} onDoubleClick={() => openItem(item)} onContextMenu={(e) => contextMenu(e, item)}><span><FileGlyph item={item} size={20} /></span><span className="file-row-name">{item.name}</span><span className="file-row-muted">{formatDate(item.modifiedAt)}</span><span className="file-row-muted">{item.type === 'folder' ? '—' : formatBytes(getSize(item))}</span></div>)}
        </div>}
        <div className="statusbar explorer-status"><span>{currentChildren.length} {currentChildren.length === 1 ? 'item' : 'items'}</span>{selectedId && <span>1 item selected</span>}{clipboard && <span>{clipboard.cut ? 'Ready to move' : 'Clipboard: 1 item'}</span>}<span className="status-spacer"/><Icon name={view === 'grid' ? 'grid' : 'list'} size={14} /></div>
      </div>
    </div>
    {context && <div className="flyout ctx-menu local-context" data-flyout style={{ left: Math.max(4, Math.min(context.x, window.innerWidth - 245)), top: Math.max(4, Math.min(context.y, window.innerHeight - 300)) }} onPointerDown={(e) => e.stopPropagation()}>{contextItems(context.item).map((item, i) => item.separator ? <div className="menu-sep" key={i} /> : <button className={`menu-item ${item.danger ? 'danger' : ''}`} key={`${i}-${item.label}`} disabled={item.disabled} onClick={() => { item.action?.(); setContext(null); }}><Icon name={item.icon || 'file'} size={16} />{item.label}</button>)}</div>}
  </div>;
}

function FileCard({ item, selected, onClick, onDoubleClick, onContext }) {
  return <button className={`file-item ${selected ? 'selected' : ''}`} onClick={onClick} onDoubleClick={onDoubleClick} onContextMenu={onContext}>
    <FileGlyph item={item} size={36} />
    <span className="fname">{item.name}</span>
    {item.type !== 'folder' && <span className="fmeta">{formatBytes(getSize(item))}</span>}
  </button>;
}
