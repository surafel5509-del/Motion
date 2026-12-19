import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppIcon, Icon } from './lib/icons.jsx';
import { APPS, APP_BY_ID, LOCATIONS, WALLPAPERS } from './lib/constants.js';
import { APPDATA_KEY, DEFAULT_SETTINGS, FS_KEY, SETTINGS_KEY, childrenOf, createFile, createFolder, createSeedFiles, findNode, formatBytes, getSize, isImage, isText, loadAppData, loadFiles, loadSettings, moveToRecycle, normalizeName, pathOf, restoreDefaultFiles } from './lib/store.js';
import { AppSurface } from './apps/index.jsx';
import bloomWallpaper from './assets/wallpaper.svg';

const TASKBAR_H = 48;
const DEFAULT_DESKTOP = {
  pc: { x: 12, y: 8 }, explorer: { x: 12, y: 104 }, edge: { x: 12, y: 200 }, docs: { x: 12, y: 296 }, recycle: { x: 12, y: 392 },
};

function clockText(date, opts = {}) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', ...opts }).format(date);
}
function dateText(date, opts = {}) {
  return new Intl.DateTimeFormat(undefined, { month: 'numeric', day: 'numeric', year: 'numeric', ...opts }).format(date);
}

function DesktopIcon({ id, label, icon, appId, selected, position, onOpen, onSelect, onContext, onPosition, dim }) {
  const dragRef = useRef(null);
  const longPressRef = useRef(null);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [localPosition, setLocalPosition] = useState(position);
  useEffect(() => setLocalPosition(position), [position.x, position.y]);
  const handlePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.stopPropagation();
    dragRef.current = { sx: e.clientX, sy: e.clientY, x: position.x, y: position.y, moved: false, pointerId: e.pointerId };
    suppressClick.current = false;
    longPressRef.current = setTimeout(() => {
      if (!dragRef.current?.moved) {
        suppressClick.current = true;
        onContext(e.clientX, e.clientY, id);
        if (navigator.vibrate) navigator.vibrate(15);
      }
    }, 560);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const handlePointerMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) > 7) {
      d.moved = true;
      setDragging(true);
      clearTimeout(longPressRef.current);
    }
    if (d.moved) setLocalPosition({ x: Math.max(4, d.x + dx), y: Math.max(4, d.y + dy) });
  };
  const handlePointerUp = (e) => {
    clearTimeout(longPressRef.current);
    const d = dragRef.current;
    if (d?.moved) {
      onPosition(id, localPosition, true);
      suppressClick.current = true;
      setDragging(false);
    }
    dragRef.current = null;
  };
  return (
    <div
      className={`dicon ${selected ? 'selected' : ''} ${dragging ? 'dragging' : ''}`}
      style={{ left: localPosition.x, top: localPosition.y, opacity: dim ? .5 : 1 }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClick={(e) => { e.stopPropagation(); if (suppressClick.current) { suppressClick.current = false; return; } onSelect(id); }}
      onDoubleClick={(e) => { e.stopPropagation(); if (!suppressClick.current) onOpen(id, appId); }}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); clearTimeout(longPressRef.current); suppressClick.current = true; onContext(e.clientX, e.clientY, id); }}
      title={`${label} · double-click to open`}
      role="button"
      tabIndex={0}
      aria-label={label}
      onKeyDown={(e) => { if (e.key === 'Enter') onOpen(id, appId); }}
    >
      <AppIcon appId={icon} size={34} />
      <span className="dicon-label">{label}</span>
    </div>
  );
}

function Taskbar({ date, menu, setMenu, windows, focusedId, openApp, focusWindow, setSwitcher, settings, toggleQuick }) {
  const running = [];
  windows.filter((w) => w.appId !== 'recycle').forEach((w) => {
    if (!running.includes(w.appId)) running.push(w.appId);
  });
  const mobile = typeof window !== 'undefined' && window.innerWidth < 500;
  const pinned = ['explorer', 'edge', 'notepad', 'settings'];
  const appsShown = [...new Set([...pinned, ...running])].slice(0, mobile ? 2 : 7);
  const buttonClick = (appId) => {
    const appWindows = windows.filter((w) => w.appId === appId);
    if (!appWindows.length) { openApp(appId); return; }
    const active = appWindows.find((w) => w.id === focusedId && !w.minimized) || appWindows.filter((w) => !w.minimized).at(-1);
    if (active) {
      if (active.id === focusedId) focusWindow(active.id, true);
      else focusWindow(active.id);
    } else focusWindow(appWindows.at(-1).id);
  };
  return (
    <div className="taskbar" data-taskbar>
      <div className="taskbar-left"><button className="tbtn" title="Widgets" onClick={() => setSwitcher('widgets')}><Icon name="sunCloud" size={21} color="#f3d371" /></button></div>
      <div className="taskbar-center">
        <button className={`tbtn ${menu === 'start' ? 'active-app' : ''}`} title="Start" aria-label="Start menu" onClick={() => setMenu(menu === 'start' ? null : 'start')}><span className="start-mark" aria-hidden="true"><i/><i/><i/><i/></span></button>
        <button className={`tbtn ${menu === 'search' ? 'active-app' : ''}`} title="Search" aria-label="Search" onClick={() => setMenu(menu === 'search' ? null : 'search')}><Icon name="search" size={19} color="var(--win-text)" /></button>
        {!mobile && <button className="tbtn" title="Task view · Alt+Tab" onClick={() => setSwitcher('windows')}><Icon name="expand" size={18} color="var(--win-text)" /></button>}
        <span className="taskbar-separator" />
        {appsShown.map((id) => {
          const activeWindows = windows.filter((w) => w.appId === id);
          const isFocused = activeWindows.some((w) => w.id === focusedId && !w.minimized);
          return <button key={id} className={`tbtn ${activeWindows.length ? 'running' : ''} ${isFocused ? 'focused' : ''}`} title={APP_BY_ID[id]?.name || id} onClick={() => buttonClick(id)}><AppIcon appId={id} size={22} /></button>;
        })}
      </div>
      <div className="taskbar-right">
        <button className="tray-btn tray-icons" title="Quick settings" onClick={toggleQuick}>
          <Icon name={settings.wifi && !settings.airplane ? 'wifi' : 'wifi'} size={17} color={settings.wifi && !settings.airplane ? 'var(--win-text)' : 'var(--win-text-2)'} />
          <Icon name={settings.volume > 0 ? 'volume' : 'volumeOff'} size={17} color="var(--win-text)" />
          <Icon name="battery" size={18} color="var(--win-text)" />
        </button>
        <button className="tray-clock" title={date.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} onClick={() => setMenu(menu === 'calendar' ? null : 'calendar')}>
          <span className="t">{clockText(date)}</span><span className="d">{dateText(date)}</span>
        </button>
        <button className="show-desktop" aria-label="Show desktop" title="Show desktop" onClick={() => setSwitcher('showDesktop')} />
      </div>
    </div>
  );
}

function AppFlyout({ type, files, settings, openApp, openFile, openSettings, close, appData, setAppData }) {
  const [query, setQuery] = useState('');
  const [allApps, setAllApps] = useState(false);
  const [power, setPower] = useState(false);
  const searchRef = useRef(null);
  useEffect(() => { if (type === 'search' || type === 'start') setTimeout(() => searchRef.current?.focus(), 100); }, [type]);
  const normalized = query.trim().toLocaleLowerCase();
  const matchingApps = normalized ? APPS.filter((app) => `${app.name} ${app.description}`.toLowerCase().includes(normalized)) : APPS;
  const matchingFiles = normalized ? files.filter((f) => !f.deleted && f.type !== 'folder' && f.name.toLowerCase().includes(normalized)).slice(0, 6) : [];
  const recentFiles = files.filter((f) => f.type !== 'folder' && !f.deleted && !f.system).sort((a, b) => new Date(b.modifiedAt) - new Date(a.modifiedAt)).slice(0, 4);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = (settings.userName || 'Alex Morgan').trim().split(/\s+/)[0] || 'friend';
  const runApp = (id) => { openApp(id); close(); };
  const runFile = (item) => { openFile(item); close(); };
  const body = (
    <>
      <div className="start-search">
        <Icon name="search" size={17} color="var(--accent)" />
        <input ref={searchRef} value={query} onChange={(e) => { setQuery(e.target.value); if (type === 'start' && e.target.value) setAllApps(true); }} placeholder="Search for apps, settings, and documents" onKeyDown={(e) => { if (e.key === 'Enter') { if (matchingApps.length) runApp(matchingApps[0].id); else if (matchingFiles.length) runFile(matchingFiles[0]); } }} />
        {query && <button className="tiny-icon-btn" onClick={() => setQuery('')} aria-label="Clear search"><Icon name="close" size={15} /></button>}
      </div>
      <div className="start-scroll">
        {type === 'start' && !query && !allApps && <section className="start-welcome">
          <div className="start-welcome-top"><span className="start-welcome-brand"><span className="start-welcome-mark"><i /><i /><i /><i /></span>WIN11 · PERSONAL DESKTOP</span><span className="start-welcome-status"><i />OFFLINE READY</span></div>
          <div className="start-welcome-main"><div><span className="start-welcome-eyebrow">YOUR WORKSPACE</span><h2>{greeting}, {firstName}</h2><p>Ideas, files and favorites—ready on this device.</p></div><div className="start-welcome-art" aria-hidden="true"><i /><i /><Icon name="sparkles" size={22} /></div></div>
          <button className="start-welcome-link" onClick={() => openSettings('personalization')}><span><Icon name="settings" size={14} />Personalize your desktop</span><Icon name="chevron" size={13} /></button>
        </section>}
        {query ? (
          <>
            <div className="start-section-title"><span>Best match</span><span className="section-caption">{matchingApps.length + matchingFiles.length} results</span></div>
            {matchingApps.slice(0, 8).map((app) => <button className="search-result" key={app.id} onClick={() => runApp(app.id)}><AppIcon appId={app.id} size={28} /><span className="search-result-text"><strong>{app.name}</strong><small>App · {app.description}</small></span><Icon name="chevron" size={14} color="var(--win-text-2)" /></button>)}
            {matchingFiles.map((file) => <button className="search-result" key={file.id} onClick={() => runFile(file)}><AppIcon appId={isImage(file) ? 'photos' : 'notepad'} size={28} /><span className="search-result-text"><strong>{file.name}</strong><small>File · {pathOf(files, file.parentId)}</small></span><Icon name="chevron" size={14} color="var(--win-text-2)" /></button>)}
            {!matchingApps.length && !matchingFiles.length && <div className="empty-state"><Icon name="search" size={34} /><span>No results found</span><small>Try another search term.</small></div>}
          </>
        ) : type === 'search' ? (
          <>
            <div className="start-section-title"><span>Quick searches</span></div>
            <div className="quick-searches">{['Weather', 'Top news', 'Photos', 'Settings'].map((item, i) => <button key={item} className="quick-search-chip" onClick={() => setQuery(item)}><span className={`quick-dot q${i}`} />{item}</button>)}</div>
            <div className="start-section-title"><span>Top apps</span></div>
            <div className="pinned-grid">{APPS.slice(0, 6).map((app) => <button className="pin-item" key={app.id} onClick={() => runApp(app.id)}><AppIcon appId={app.id} size={29} /><span className="pin-label">{app.name}</span></button>)}</div>
          </>
        ) : (
          <>
            <div className="start-section-title"><span>{allApps ? 'All apps' : 'Pinned'}</span><button onClick={() => setAllApps(!allApps)}>{allApps ? 'Pinned' : 'All apps'} <Icon name="chevron" size={12} /></button></div>
            {allApps ? <div className="allapps-list">{APPS.map((app) => <button className="allapps-item" key={app.id} onClick={() => runApp(app.id)}><AppIcon appId={app.id} size={25} /><span>{app.name}</span></button>)}</div> : <div className="pinned-grid">{APPS.map((app) => <button className="pin-item" key={app.id} onClick={() => runApp(app.id)}><AppIcon appId={app.id} size={29} /><span className="pin-label">{app.name}</span></button>)}</div>}
            {!allApps && <>
              <div className="start-section-title rec-title"><span>Recommended</span><button onClick={() => runApp('explorer')}>More <Icon name="chevron" size={12} /></button></div>
              <div className="recommended-grid">{recentFiles.length ? recentFiles.map((file) => <button className="rec-item" key={file.id} onClick={() => runFile(file)}><AppIcon appId={isImage(file) ? 'photos' : 'notepad'} size={25} /><span className="rec-meta"><span className="rec-name">{file.name}</span><span className="rec-sub">{pathOf(files, file.parentId).split(' › ').at(-1) || 'Recently opened'}</span></span></button>) : <div className="rec-empty">Recent files will appear here.</div>}</div>
            </>}
          </>
        )}
      </div>
      {type === 'start' && <div className="start-footer">
        <button className="user-chip" onClick={() => { setQuery(''); setAllApps(false); }}><span className="avatar">{(settings.userName || 'A').split(' ').map((s) => s[0]).join('').slice(0, 2).toUpperCase()}</span><span>{settings.userName || 'Alex Morgan'}</span></button>
        <div className="footer-right"><button className="power-btn" title="Power" onClick={() => setPower(!power)}><Icon name="power" size={19} /></button><span className="session-label">Local session</span></div>
      </div>}
      {power && <div className="power-menu flyout" data-flyout>
        <button className="menu-item" onClick={() => { close('restart'); }}><Icon name="refresh" size={17} />Restart this simulator</button>
        <button className="menu-item" onClick={() => { close('shutdown'); }}><Icon name="power" size={17} />Shut down simulator</button>
      </div>}
    </>
  );
  if (type === 'quick') return <QuickSettings settings={settings} openSettings={openSettings} />;
  if (type === 'calendar') return <CalendarFlyout date={new Date()} />;
  return <div className={`flyout ${type === 'start' ? 'start-menu' : 'search-panel'}`} data-flyout onPointerDown={(e) => e.stopPropagation()}>{body}</div>;
}

function QuickSettings({ settings, openSettings }) {
  const toggles = [
    ['wifi', 'Wi-Fi', 'wifi'], ['bluetooth', 'Bluetooth', 'bluetooth'], ['airplane', 'Airplane mode', 'airplane'],
    ['batterySaver', 'Battery saver', 'battery'], ['nightLight', 'Night light', 'night'], ['accessibility', 'Accessibility', 'eye'],
  ];
  return <div className="flyout qs-panel" data-flyout onPointerDown={(e) => e.stopPropagation()}>
    <div className="qs-grid">{toggles.map(([key, label, icon]) => <button key={key} className={`qs-tile ${settings[key] ? 'on' : ''}`} onClick={() => settings._toggle?.(key)}><Icon name={icon} size={20} /><span>{label}</span></button>)}</div>
    <div className="qs-slider-row"><Icon name="sun" size={18} /><input aria-label="Brightness" type="range" min="0" max="100" value={settings.brightness} onChange={(e) => settings._set?.('brightness', Number(e.target.value))} /><span className="slider-value">{settings.brightness}%</span></div>
    <div className="qs-slider-row"><Icon name={settings.volume ? 'volume' : 'volumeOff'} size={18} /><input aria-label="Volume" type="range" min="0" max="100" value={settings.volume} onChange={(e) => settings._set?.('volume', Number(e.target.value))} /><span className="slider-value">{settings.volume}%</span></div>
    <div className="qs-footer"><div><Icon name="battery" size={18} /> 100%</div><button className="btn" onClick={() => openSettings('system')}>Manage quick settings</button></div>
  </div>;
}

function CalendarFlyout({ date }) {
  const [month, setMonth] = useState(new Date(date.getFullYear(), date.getMonth(), 1));
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = (first.getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const prevDays = new Date(month.getFullYear(), month.getMonth(), 0).getDate();
  const cells = Array.from({ length: 42 }, (_, i) => {
    const n = i - start + 1;
    return n <= 0 ? { n: prevDays + n, offset: -1 } : n > days ? { n: n - days, offset: 1 } : { n, offset: 0 };
  });
  return <div className="flyout cal-panel" data-flyout onPointerDown={(e) => e.stopPropagation()}>
    <div className="cal-head"><div><strong>{clockText(date, { hour: 'numeric', minute: '2-digit', second: '2-digit' })}</strong><small>{date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</small></div><button onClick={() => setMonth(new Date(date.getFullYear(), date.getMonth(), 1))}>Today</button></div>
    <div className="cal-month-row"><button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><Icon name="back" size={16} /></button><strong>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</strong><button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><Icon name="forward" size={16} /></button></div>
    <div className="cal-mini-grid">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span className="cal-dow" key={`${d}-${i}`}>{d}</span>)}{cells.map((cell, i) => <span key={i} className={`cal-mini-day ${cell.offset ? 'other' : ''} ${!cell.offset && cell.n === date.getDate() && month.getMonth() === date.getMonth() ? 'today' : ''}`}>{cell.n}</span>)}</div>
    <div className="cal-events-note"><Icon name="calendar" size={16} />Your day is looking clear.</div>
  </div>;
}

function ContextMenu({ context, close }) {
  if (!context) return null;
  const maxW = 250;
  const maxH = Math.min(context.items.length * 36 + 14, window.innerHeight - 20);
  const left = Math.max(6, Math.min(context.x, window.innerWidth - maxW - 8));
  const top = Math.max(6, Math.min(context.y, window.innerHeight - maxH - 6));
  return <div className="flyout ctx-menu" data-flyout style={{ left, top }} onPointerDown={(e) => e.stopPropagation()}>
    {context.items.map((item, i) => item.separator ? <div className="menu-sep" key={`sep-${i}`} /> : <button className={`menu-item ${item.danger ? 'danger' : ''}`} key={`${item.label}-${i}`} disabled={item.disabled} onClick={() => { item.action?.(); close(); }}><Icon name={item.icon || 'file'} size={16} />{item.label}{item.right && <span className="menu-right-hint">{item.right}</span>}</button>)}
  </div>;
}

function DialogHost({ dialog, onFinish }) {
  const [value, setValue] = useState(dialog?.initialValue || '');
  const [selected, setSelected] = useState('');
  const inputRef = useRef(null);
  useEffect(() => { setValue(dialog?.initialValue || ''); setSelected(dialog?.choices?.[0]?.id || ''); if (dialog?.type === 'input') setTimeout(() => inputRef.current?.focus(), 60); }, [dialog]);
  if (!dialog) return null;
  const finish = (ok) => onFinish(dialog.type === 'confirm' ? ok : dialog.type === 'info' ? true : ok ? (dialog.type === 'choose' ? selected : value) : null);
  return <div className="dialog-backdrop" onPointerDown={(e) => { if (e.target === e.currentTarget) finish(false); }}>
    <div className="dialog" role="dialog" aria-modal="true" onPointerDown={(e) => e.stopPropagation()}>
      <div className="dialog-icon"><AppIcon appId="settings" size={25} /></div>
      <h3>{dialog.title || 'Win11 Emulator'}</h3>
      {dialog.message && <p className="dialog-message">{dialog.message}</p>}
      {dialog.type === 'input' && <input ref={inputRef} className="input dialog-input" value={value} placeholder={dialog.placeholder || ''} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); }} />}
      {dialog.type === 'choose' && <select className="input dialog-input" value={selected} onChange={(e) => setSelected(e.target.value)}>{dialog.choices?.length ? dialog.choices.map((choice) => <option key={choice.id} value={choice.id}>{choice.label}</option>) : <option value="">No files available</option>}</select>}
      {dialog.type === 'info' && <pre className="dialog-info">{dialog.message}</pre>}
      <div className="dlg-actions"><button className="btn" onClick={() => finish(false)}>{dialog.cancelText || 'Cancel'}</button><button className={`btn ${dialog.danger ? 'danger' : 'primary'}`} onClick={() => finish(true)} disabled={dialog.type === 'choose' && !dialog.choices?.length}>{dialog.confirmText || (dialog.type === 'confirm' ? 'OK' : 'Save')}</button></div>
    </div>
  </div>;
}

export function App() {
  const [files, setFiles] = useState(loadFiles);
  const [settings, setSettings] = useState(loadSettings);
  const [appData, setAppData] = useState(loadAppData);
  const [windows, setWindows] = useState([]);
  const [focusedId, setFocusedId] = useState(null);
  const [menu, setMenu] = useState(null);
  const [context, setContext] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [switcher, setSwitcher] = useState(null);
  const [screenState, setScreenState] = useState(null);
  const [now, setNow] = useState(new Date());
  const [toasts, setToasts] = useState([]);
  const [selectedDesktop, setSelectedDesktop] = useState(null);
  const dialogResolver = useRef(null);
  const topZ = useRef(10);
  const drag = useRef(null);
  const toastCounter = useRef(0);

  useEffect(() => { try { localStorage.setItem(FS_KEY, JSON.stringify(files)); } catch { addToast('Storage is full. Some recent changes may not be saved.'); } }, [files]);
  useEffect(() => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* stay usable without storage */ } }, [settings]);
  useEffect(() => { try { localStorage.setItem(APPDATA_KEY, JSON.stringify(appData)); } catch { /* stay usable without storage */ } }, [appData]);
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(timer); }, []);
  useEffect(() => {
    const onResize = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight - TASKBAR_H;
      setWindows((items) => items.map((w) => w.maximized ? w : ({
        ...w,
        x: Math.max(0, Math.min(w.x, vw - Math.min(w.width, vw))),
        y: Math.max(0, Math.min(w.y, vh - 44)),
        width: Math.min(w.width, vw),
        height: Math.min(w.height, vh),
      })));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);


  const addToast = useCallback((message) => {
    const id = ++toastCounter.current;
    setToasts((items) => [...items, { id, message }]);
    setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 3000);
  }, []);
  const updateSettings = useCallback((key, value) => setSettings((current) => ({ ...current, [key]: value })), []);
  const requestDialog = useCallback((config) => new Promise((resolve) => {
    dialogResolver.current = resolve;
    setDialog({ type: 'input', ...config });
  }), []);
  const requestConfirm = useCallback((config) => new Promise((resolve) => {
    dialogResolver.current = resolve;
    setDialog({ type: 'confirm', confirmText: 'Delete', ...config });
  }), []);
  const requestChoose = useCallback((config) => new Promise((resolve) => {
    dialogResolver.current = resolve;
    setDialog({ type: 'choose', ...config });
  }), []);
  const requestInfo = useCallback((config) => new Promise((resolve) => {
    dialogResolver.current = resolve;
    setDialog({ type: 'info', confirmText: 'Close', ...config });
  }), []);
  const finishDialog = (result) => {
    const resolve = dialogResolver.current;
    dialogResolver.current = null;
    setDialog(null);
    resolve?.(result);
  };

  const openApp = useCallback((appId, args = {}) => {
    if (!APP_BY_ID[appId]) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight - TASKBAR_H;
    const mobile = vw < 680;
    const wideApp = ['office', 'arcade', 'media'].includes(appId);
    const width = mobile ? Math.max(280, vw - 16) : Math.min(wideApp ? 1080 : appId === 'explorer' ? 900 : 840, vw - 50);
    const height = mobile ? Math.max(260, vh - 16) : Math.min(wideApp ? 700 : appId === 'explorer' ? 620 : 580, vh - 48);
    const n = windows.length;
    const x = mobile ? 8 : Math.max(14, Math.min((vw - width) / 2 + ((n % 5) - 2) * 28, vw - width - 10));
    const y = mobile ? 8 : Math.max(14, Math.min((vh - height) / 2 + ((n % 5) - 2) * 24, vh - height - 10));
    const id = `${appId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const z = ++topZ.current;
    setWindows((items) => [...items, { id, appId, args, x, y, width, height, z, minimized: false, maximized: mobile, restore: { x, y, width, height } }]);
    setFocusedId(id);
    setMenu(null);
    setContext(null);
    setSwitcher(null);
    return id;
  }, [windows.length]);

  const closeWindow = useCallback((id) => {
    const next = windows.filter((w) => w.id !== id);
    setWindows(next);
    if (focusedId === id) {
      const candidate = next.filter((w) => !w.minimized).sort((a, b) => b.z - a.z)[0];
      setFocusedId(candidate?.id || null);
    }
  }, [windows, focusedId]);

  const minimizeWindow = useCallback((id) => {
    const next = windows.filter((w) => w.id !== id && !w.minimized).sort((a, b) => b.z - a.z)[0];
    setWindows((items) => items.map((w) => w.id === id ? { ...w, minimized: true } : w));
    if (focusedId === id) setFocusedId(next?.id || null);
  }, [windows, focusedId]);

  const focusWindow = useCallback((id, toggle = false) => {
    const target = windows.find((w) => w.id === id);
    if (toggle && target && !target.minimized && focusedId === id) {
      const next = windows.filter((w) => w.id !== id && !w.minimized).sort((a, b) => b.z - a.z)[0];
      setWindows((items) => items.map((w) => w.id === id ? { ...w, minimized: true } : w));
      setFocusedId(next?.id || null);
    } else {
      const z = ++topZ.current;
      setWindows((items) => items.map((w) => w.id === id ? { ...w, minimized: false, z } : w));
      setFocusedId(id);
    }
    setSwitcher(null);
  }, [windows, focusedId]);

  const toggleMaximize = (id) => setWindows((items) => items.map((w) => {
    if (w.id !== id) return w;
    if (w.maximized) return { ...w, ...w.restore, maximized: false };
    return { ...w, restore: { x: w.x, y: w.y, width: w.width, height: w.height }, maximized: true };
  }));

  const handleOpenFile = useCallback((item) => {
    if (!item) return;
    if (item.type === 'folder') openApp('explorer', { path: item.id });
    else if (isImage(item)) openApp('photos', { fileId: item.id });
    else if (/\.html?$/i.test(item.name)) openApp('office', { section: 'docs', fileId: item.id });
    else if (/\.csv$/i.test(item.name)) openApp('office', { section: 'sheets', fileId: item.id });
    else if (/\.slides\.json$/i.test(item.name)) openApp('office', { section: 'slides', fileId: item.id });
    else if (isText(item)) openApp('notepad', { fileId: item.id });
    else addToast('This file type cannot run in the simulator. Windows executable (.exe) files are not supported.');
  }, [openApp]);

  const openShortcut = (id) => {
    setSelectedDesktop(id);
    if (id === 'pc') openApp('explorer', { path: 'c' });
    else if (id === 'explorer') openApp('explorer', { path: 'home' });
    else if (id === 'edge') openApp('edge');
    else if (id === 'docs') openApp('explorer', { path: 'documents' });
    else if (id === 'recycle') openApp('recycle');
  };

  const desktopPositions = settings.desktopPositions || DEFAULT_DESKTOP;
  const updateDesktopPosition = (id, position, commit) => {
    if (position) setSettings((s) => ({ ...s, desktopPositions: { ...(s.desktopPositions || DEFAULT_DESKTOP), [id]: position } }));
    if (commit) setSettings((s) => ({ ...s, desktopPositions: { ...(s.desktopPositions || DEFAULT_DESKTOP) } }));
  };

  const contextForDesktop = (x, y, id) => {
    setContext({ x, y, items: id ? [
      { label: 'Open', icon: 'open', action: () => openShortcut(id) },
      { label: 'Open file location', icon: 'folder', action: () => openApp('explorer', { path: id === 'docs' ? 'documents' : id === 'recycle' ? 'recycle' : 'c' }) },
      { separator: true },
      { label: 'Refresh', icon: 'refresh', action: () => addToast('Desktop refreshed.') },
      { separator: true },
      { label: 'Personalize', icon: 'settings', action: () => openApp('settings', { section: 'personalization' }) },
      { label: 'Display settings', icon: 'monitor', action: () => openApp('settings', { section: 'system' }) },
    ] : [
      { label: 'View', icon: 'grid', action: () => addToast('Desktop icons are arranged in a touch-friendly grid.') },
      { label: 'Sort by name', icon: 'list', action: () => addToast('Desktop icons sorted by name.') },
      { label: 'Refresh', icon: 'refresh', action: () => addToast('Desktop refreshed.') },
      { separator: true },
      { label: 'New folder', icon: 'folderPlus', action: async () => { const name = await requestDialog({ title: 'New folder', message: 'Create a folder on your desktop.', placeholder: 'New folder', initialValue: 'New folder' }); if (name) { const result = createFolder(files, 'desktop', name); setFiles(result.files); if (result.error) addToast(result.error); else addToast(`Created ${normalizeName(name)}.`); } } },
      { label: 'New text document', icon: 'filePlus', action: async () => { const name = await requestDialog({ title: 'New text document', message: 'Create a text file on your desktop.', placeholder: 'New Text Document.txt', initialValue: 'New Text Document.txt' }); if (name) { const result = createFile(files, 'desktop', name, ''); setFiles(result.files); if (result.error) addToast(result.error); else addToast(`Created ${normalizeName(name)}.`); } } },
      { separator: true },
      { label: 'Personalize', icon: 'settings', action: () => openApp('settings', { section: 'personalization' }) },
      { label: 'Display settings', icon: 'monitor', action: () => openApp('settings', { section: 'system' }) },
    ] });
  };

  const handleContextMenu = (e) => {
    if (e.target.closest('.win,.flyout,.taskbar,.dialog,.dicon')) return;
    e.preventDefault();
    setMenu(null);
    contextForDesktop(e.clientX, e.clientY, null);
  };

  const resetOrRestart = (mode) => {
    setMenu(null);
    setScreenState(mode === 'restart' ? 'restart' : 'shutdown');
    if (mode === 'restart') {
      setTimeout(() => { setWindows([]); setFocusedId(null); setScreenState('boot'); }, 1300);
      setTimeout(() => setScreenState(null), 3500);
    }
  };

  useEffect(() => {
    const onOutside = (e) => {
      if (e.target.closest('.flyout,[data-taskbar]')) return;
      setMenu(null);
      setContext(null);
      if (switcher === 'widgets') setSwitcher(null);
    };
    document.addEventListener('pointerdown', onOutside);
    return () => document.removeEventListener('pointerdown', onOutside);
  }, [switcher]);

  useEffect(() => {
    const onKey = (e) => {
      if (dialog) { if (e.key === 'Escape') finishDialog(null); return; }
      if (e.key === 'Escape') { setMenu(null); setContext(null); setSwitcher(null); return; }
      if ((e.metaKey || e.key === 'Meta') && e.key.toLowerCase() === 'meta') { setMenu((m) => m === 'start' ? null : 'start'); }
      if (e.key === 'F2' && selectedDesktop) {
        e.preventDefault(); addToast('Desktop shortcuts are system items and cannot be renamed.');
      }
      if (e.altKey && e.key === 'Tab') {
        e.preventDefault();
        setSwitcher('windows');
        const candidates = windows.filter((w) => !w.minimized).sort((a, b) => b.z - a.z);
        if (candidates.length > 1) setFocusedId(candidates.find((w) => w.id !== focusedId)?.id || candidates[0].id);
      }
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'escape') { e.preventDefault(); openApp('taskmgr'); }
      if (e.metaKey && e.key.toLowerCase() === 'e') { e.preventDefault(); openApp('explorer'); }
      if (e.metaKey && e.key.toLowerCase() === 's') { e.preventDefault(); setMenu('search'); }
      if (e.key === 'F5' && !e.target.closest('input,textarea')) { addToast('Desktop refreshed.'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, selectedDesktop, focusedId, openApp, windows]);

  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    const vw = window.innerWidth;
    const vh = window.innerHeight - TASKBAR_H;
    setWindows((items) => items.map((w) => {
      if (w.id !== d.id) return w;
      if (d.mode === 'move') {
        return { ...w, x: Math.max(0, Math.min(d.orig.x + dx, vw - w.width)), y: Math.max(0, Math.min(d.orig.y + dy, vh - 40)) };
      }
      let { x, y, width, height } = d.orig;
      const edge = d.edge;
      if (edge.includes('e')) width = Math.max(280, Math.min(d.orig.width + dx, vw - x));
      if (edge.includes('s')) height = Math.max(180, Math.min(d.orig.height + dy, vh - y));
      if (edge.includes('w')) { const newW = Math.max(280, d.orig.width - dx); x = Math.min(d.orig.x + dx, d.orig.x + d.orig.width - 280); width = newW; }
      if (edge.includes('n')) { const newH = Math.max(180, d.orig.height - dy); y = Math.min(d.orig.y + dy, d.orig.y + d.orig.height - 180); height = newH; }
      return { ...w, x, y, width: Math.min(width, vw - x), height: Math.min(height, vh - y) };
    }));
  };
  const onPointerUp = (e) => { if (drag.current && e.pointerId === drag.current.pointerId) drag.current = null; };
  const startWindowDrag = (e, w, edge = null) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.stopPropagation();
    if (w.maximized) return;
    focusWindow(w.id);
    drag.current = { id: w.id, x0: e.clientX, y0: e.clientY, orig: { x: w.x, y: w.y, width: w.width, height: w.height }, mode: edge ? 'resize' : 'move', edge, pointerId: e.pointerId };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const runContextAction = (id, key) => {
    const win = windows.find((w) => w.id === id);
    if (!win) return;
    if (key === 'close') closeWindow(id);
    if (key === 'minimize') minimizeWindow(id);
    if (key === 'maximize') toggleMaximize(id);
    if (key === 'bring') focusWindow(id);
  };

  const toggleQuick = () => {
    setContext(null);
    setMenu((m) => m === 'quick' ? null : 'quick');
  };
  const closeFlyout = (action) => {
    if (action === 'restart' || action === 'shutdown') resetOrRestart(action);
    else setMenu(null);
  };
  const openSettings = (section) => { openApp('settings', { section }); setMenu(null); };

  useEffect(() => {
    if (switcher === 'showDesktop') {
      setWindows((items) => items.map((w) => ({ ...w, minimized: true })));
      setFocusedId(null);
      setSwitcher(null);
    }
  }, [switcher]);

  const wallpaperStyle = useMemo(() => {
    const wall = settings.wallpaper || 'bloom';
    if (wall === 'custom' && settings.customWallpaper) return { backgroundImage: `url("${settings.customWallpaper}")` };
    if (wall === 'bloom') return { backgroundImage: `url(${bloomWallpaper})` };
    return {};
  }, [settings.wallpaper, settings.customWallpaper]);

  const appWindows = windows.map((w) => {
    if (w.minimized) return null;
    const app = APP_BY_ID[w.appId];
    const focused = focusedId === w.id;
    const style = w.maximized ? { left: 0, top: 0, width: '100%', height: '100%', zIndex: w.z } : { left: w.x, top: w.y, width: w.width, height: w.height, zIndex: w.z };
    return <section key={w.id} className={`win ${focused ? 'focused' : ''} ${w.maximized ? 'maximized' : ''}`} style={style} onPointerDown={() => focusWindow(w.id)} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onContextMenu={(e) => e.stopPropagation()}>
      <div className="win-titlebar" onPointerDown={(e) => { if (e.target.closest('.win-controls')) return; startWindowDrag(e, w); }} onDoubleClick={(e) => { if (!e.target.closest('.win-controls')) toggleMaximize(w.id); }}>
        <div className="win-title"><AppIcon appId={w.appId} size={18} /><span>{app?.name || 'Application'}{w.args?.title ? ` — ${w.args.title}` : ''}</span></div>
        <div className="win-controls">
          <button className="wbtn" title="Minimize" onPointerDown={(e) => e.stopPropagation()} onClick={() => minimizeWindow(w.id)}><Icon name="min" size={13} /></button>
          <button className="wbtn" title={w.maximized ? 'Restore' : 'Maximize'} onPointerDown={(e) => e.stopPropagation()} onClick={() => toggleMaximize(w.id)}><Icon name={w.maximized ? 'restore' : 'max'} size={13} /></button>
          <button className="wbtn close" title="Close" onPointerDown={(e) => e.stopPropagation()} onClick={() => closeWindow(w.id)}><Icon name="close" size={14} /></button>
        </div>
      </div>
      <div className="win-body" onPointerDown={(e) => { if (!e.target.closest('input,textarea,button,select,a,.file-item,.file-row,.pin-item,.menu-item')) focusWindow(w.id); }}>
        <AppSurface windowId={w.id} active={focused} appId={w.appId} args={w.args || {}} files={files} setFiles={setFiles} settings={settings} setSettings={setSettings} appData={appData} setAppData={setAppData} windows={windows} focusedId={focusedId} closeWindow={() => closeWindow(w.id)} closeWindowById={closeWindow} openApp={openApp} openFile={handleOpenFile} powerAction={resetOrRestart} showToast={addToast} requestDialog={requestDialog} requestConfirm={requestConfirm} requestChoose={requestChoose} requestInfo={requestInfo} />
      </div>
      {!w.maximized && <>{['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((edge) => <div key={edge} className={`resize-handle rh-${edge}`} onPointerDown={(e) => startWindowDrag(e, w, edge)} />)}</>}
    </section>;
  });

  const desktopItems = [
    { id: 'pc', label: 'This PC', icon: 'explorer', appId: 'explorer' },
    { id: 'explorer', label: 'File Explorer', icon: 'explorer', appId: 'explorer' },
    { id: 'edge', label: 'Microsoft Edge', icon: 'edge', appId: 'edge' },
    { id: 'docs', label: 'Documents', icon: 'notepad', appId: 'explorer' },
    { id: 'recycle', label: findNode(files, 'recycle')?.children?.length ? 'Recycle Bin' : 'Recycle Bin', icon: 'recycle', appId: 'recycle' },
  ];

  return <div className={`win11-root ${settings.theme === 'dark' ? 'dark' : 'light'} ${settings.transparency === false ? 'no-transparency' : ''} ${settings.animations === false || settings.reduceMotion ? 'reduce-motion' : ''}`} style={{ '--accent': settings.accent || '#0b5cad', '--app-scale': (settings.scale || 100) / 100 }} onContextMenu={handleContextMenu}>
    <div className={`wallpaper ${settings.wallpaper !== 'bloom' && settings.wallpaper !== 'custom' ? `wallpaper-${settings.wallpaper}` : ''}`} style={{ ...wallpaperStyle, filter: `brightness(${0.35 + (Number(settings.brightness ?? 78) / 100) * 0.65})` }} />
    <div className="desktop-workspace" onPointerDown={(e) => { if (e.target === e.currentTarget) { setSelectedDesktop(null); setMenu(null); setContext(null); } }}>
      <div className="desktop-icons" onContextMenu={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); contextForDesktop(e.clientX, e.clientY, null); } }}>
        {desktopItems.map((item) => <DesktopIcon key={item.id} {...item} position={desktopPositions[item.id] || { x: 12, y: 10 }} selected={selectedDesktop === item.id} onOpen={openShortcut} onSelect={setSelectedDesktop} onContext={contextForDesktop} onPosition={updateDesktopPosition} />)}
      </div>
      <div className="desktop-watermark"><span>Windows 11</span><small>Desktop simulator</small></div>
      {appWindows}
    </div>
    <Taskbar date={now} menu={menu} setMenu={setMenu} windows={windows} focusedId={focusedId} openApp={openApp} focusWindow={focusWindow} setSwitcher={setSwitcher} settings={settings} toggleQuick={toggleQuick} />

    {menu && <AppFlyout key={menu} type={menu} files={files} settings={{ ...settings, _toggle: (key) => setSettings((s) => ({ ...s, [key]: !s[key] })), _set: updateSettings }} openApp={openApp} openFile={handleOpenFile} openSettings={openSettings} close={closeFlyout} appData={appData} setAppData={setAppData} />}
    <ContextMenu context={context} close={() => setContext(null)} />
    <DialogHost dialog={dialog} onFinish={finishDialog} />
    {switcher && switcher === 'windows' && <div className="switcher-overlay" onPointerDown={() => setSwitcher(null)}><div className="switcher-card" onPointerDown={(e) => e.stopPropagation()}><div className="switcher-head">Open windows <small>Alt + Tab</small></div>{windows.length ? windows.map((w) => <button key={w.id} className={`switcher-item ${w.id === focusedId ? 'selected' : ''}`} onClick={() => focusWindow(w.id)}><AppIcon appId={w.appId} size={24} /><span>{APP_BY_ID[w.appId]?.name}</span>{w.minimized && <small>Minimized</small>}</button>) : <div className="switcher-empty">No open windows</div>}<button className="btn switcher-close" onClick={() => setSwitcher(null)}>Done</button></div></div>}
    {switcher === 'widgets' && <div className="flyout widgets-panel" data-flyout onPointerDown={(e) => e.stopPropagation()}><div className="widget-head"><div><strong>Good afternoon</strong><span>{now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</span></div><button onClick={() => setSwitcher(null)}><Icon name="close" size={16} /></button></div><div className="weather-widget"><div><Icon name="sunCloud" size={35} color="#ffc857" /></div><div><strong>23°</strong><span>Addis Ababa · Partly cloudy</span></div></div><div className="news-widget"><strong>Today's highlights</strong><p>Your desktop is ready when you are. Keep notes, files and ideas close at hand.</p></div></div>}
    <div className="toast-wrap">{toasts.map((toast) => <div key={toast.id} className="toast"><Icon name="info" size={16} color="var(--accent)" />{toast.message}</div>)}</div>
    {screenState === 'shutdown' && <div className="shutdown-screen" onClick={() => { setScreenState('boot'); setTimeout(() => setScreenState(null), 1800); }}><div className="shutdown-content"><Icon name="power" size={30} /><span>Shutting down this simulator</span><small>Tap anywhere to power on</small></div></div>}
    {(screenState === 'restart' || screenState === 'boot') && <div className="boot-screen"><div className="boot-logo"><Icon name="grid" size={42} color="#62b7f6" /> <span>Win11</span></div><div className="spinner"/><div className="boot-caption">{screenState === 'restart' ? 'Restarting your simulator…' : 'Starting Win11 Emulator…'}</div></div>}
  </div>;
}
