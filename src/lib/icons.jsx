import React from 'react';

const paths = {
  search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  folder: <><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 9h18l-1.5 9a2 2 0 0 1-2 1.7H6.5a2 2 0 0 1-2-1.7z" fill="currentColor" opacity=".72" stroke="none"/></>,
  file: <><path d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v5h5M8 12h8M8 16h6"/></>,
  edge: <><path d="M20.8 14.3c-.6 4.5-4.3 7.7-8.8 7.7a10 10 0 1 1 9.2-6c-2.7-2.2-5.6-2.3-8.5-1.4-2.5.8-4.6.7-6-.5 1.3 3.2 4.6 4.4 8.1 3.3 2.6-.8 4.9-1.8 6-3.1z" fill="currentColor" stroke="none"/><path d="M4.4 11.8c1.2-4.1 4.1-6.4 7.8-6.4 3.3 0 5.8 1.7 7.1 4.3-2.2-1.2-4.9-1.2-7.4-.2-2.8 1.1-5.2 1.5-7.5 2.3z" fill="currentColor" opacity=".65" stroke="none"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5v.2h-4v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1-2.8-2.8.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3v-4h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1 2.8-2.8.1.1a1.7 1.7 0 0 0 1.8.3 1.7 1.7 0 0 0 1-1.5V3h4v.2a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1 2.8 2.8-.1.1a1.7 1.7 0 0 0-.3 1.8 1.7 1.7 0 0 0 1.5 1h.2v4h-.2a1.7 1.7 0 0 0-1.5 1z"/></>,
  paint: <><path d="M12 3a9 9 0 1 0 9 9c0-1.2-.9-2-2.1-2H16a2 2 0 0 1-2-2V5.1C14 3.9 13.2 3 12 3z" fill="currentColor" stroke="none"/><circle cx="7.5" cy="10.5" r="1.2" fill="var(--icon-bg,#f3f3f3)" stroke="none"/><circle cx="10.5" cy="7.5" r="1.2" fill="var(--icon-bg,#f3f3f3)" stroke="none"/><circle cx="15" cy="7.5" r="1.2" fill="var(--icon-bg,#f3f3f3)" stroke="none"/></>,
  terminal: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M12 15h5"/></>,
  task: <><path d="M3 3v18h18"/><path d="m7 15 4-6 3 4 4-7"/></>,
  photos: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3-3-8 8"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  recycle: <><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/></>,
  wifi: <><path d="M5 12.5a11 11 0 0 1 14 0M8.5 16a6 6 0 0 1 7 0M12 20h.01M1.5 9a16 16 0 0 1 21 0"/></>,
  volume: <><path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></>,
  volumeOff: <><path d="M11 5 6 9H2v6h4l5 4zM17 9l5 6M22 9l-5 6"/></>,
  battery: <><rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 11v2"/><rect x="4" y="9" width="12" height="6" rx="1" fill="currentColor" stroke="none"/></>,
  power: <><path d="M12 2v10"/><path d="M18.4 6.6A9 9 0 1 1 5.6 6.6"/></>,
  min: <path d="M5 12h14"/>, max: <rect x="5" y="5" width="14" height="14" rx="1"/>,
  restore: <><rect x="8" y="8" width="12" height="12" rx="1"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  chevron: <path d="m9 18 6-6-6-6"/>, down: <path d="m6 9 6 6 6-6"/>,
  back: <path d="M19 12H5m7 7-7-7 7-7"/>, forward: <path d="M5 12h14m-7-7 7 7-7 7"/>, up: <path d="M12 19V5m-7 7 7-7 7 7"/>,
  refresh: <><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  trash: <><path d="M3 6h18M8 6V4h8v2m2 0-1 14H7L6 6"/><path d="M10 11v5M14 11v5"/></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></>,
  paste: <><rect x="8" y="3" width="8" height="4" rx="1"/><path d="M16 5h2a2 2 0 0 1 2 2v13H4V7a2 2 0 0 1 2-2h2"/></>,
  edit: <><path d="m16 4 4 4L8 20H4v-4z"/><path d="m14 6 4 4"/></>,
  info: <><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></>,
  home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z"/></>,
  monitor: <><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/></>,
  user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
  globe: <><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/></>,
  moon: <path d="M20 14A8 8 0 0 1 10 4 8 8 0 1 0 20 14z"/>,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></>,
  play: <path d="m6 4 14 8-14 8z" fill="currentColor"/>, pause: <><path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="currentColor"/></>,
  save: <><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3-3-8 8"/></>,
  stopwatch: <><circle cx="12" cy="13" r="8"/><path d="M12 13l4-3M10 2h4m-2 3V2"/></>,
  timer: <><circle cx="12" cy="13" r="8"/><path d="M10 2h4m-2 3V2m6 4 2 2"/></>,
  check: <path d="m20 6-11 11-5-5"/>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></>,
  lock: <><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></>,
  bluetooth: <path d="m7 7 10 10-5 5V2l5 5L7 17"/>,
  airplane: <path d="m2 16 20-5-20-5 6 5zm0 0 5 1-2 4m17-10-5 1 2 4"/>,
  flashlight: <><path d="M8 3h8l2 5-2 2H8L6 8zM9 10h6v11H9z"/><path d="M11 13v4"/></>,
  night: <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>,
  apps: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  list: <><path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/></>,
  grid: <><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5m-5 5V3"/></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9m-8 13h4"/></>,
  hardDrive: <><path d="M22 12H2l3-7h14zM2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6"/><path d="M6 16h.01M10 16h.01"/></>,
  cpu: <><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v2m6-2v2m-6 16v2m6-2v2M2 9h2m-2 6h2m16-6h2m-2 6h2"/></>,
  memory: <><rect x="2" y="7" width="20" height="10" rx="2"/><path d="M6 7v10m4-10v10m4-10v10m4-10v10M6 4v3m4-3v3m4-3v3m4-3v3m-12 10v3m4-3v3m4-3v3m4-3v3"/></>,
  activity: <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>,
  history: <><path d="M3 3v5h5M3 13a9 9 0 1 0 3-7l-3 2"/><path d="M12 7v5l4 2"/></>,
  bookmark: <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>,
  camera: <><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></>,
  shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>,
  text: <path d="M4 7V4h16v3M9 20h6m-3-16v16"/>,
  expand: <path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3m13 5h3a2 2 0 0 0 2-2v-3"/>,
  info2: <><circle cx="12" cy="12" r="10"/><path d="M12 16v-4m0-4h.01"/></>,
  star: <path d="m12 2 3.1 6.3L22 9.3l-5 4.9 1.2 6.9L12 17.8l-6.2 3.3L7 14.2 2 9.3l6.9-1z"/>,
  drag: <><circle cx="9" cy="5" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="19" r="1"/></>,
  undo: <><path d="M3 7v6h6"/><path d="M3 13a9 9 0 1 0 2.6-6.4L3 9"/></>,
  calculator: <><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h.01M12 19h.01M16 19h.01"/></>,
  filePlus: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 18v-6m-3 3h6"/></>,
  folderPlus: <><path d="M12 10v6m-3-3h6"/><path d="M20 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4l2 3h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2z"/></>,
  sunCloud: <><circle cx="17" cy="6" r="3"/><path d="M2 16a5 5 0 0 1 9.5-2 4 4 0 1 1 6 5H7a5 5 0 0 1-5-3z"/></>,
};

export function Icon({ name = 'file', size = 20, color = 'currentColor', strokeWidth = 1.7, className = '', style = {} }) {
  const content = paths[name] || paths.file;
  return <svg className={className} style={{ flexShrink: 0, ...style }} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{content}</svg>;
}

const appColors = {
  explorer: '#f7c948', edge: '#19b7ad', notepad: '#8ec9ff', calculator: '#6ab5ec', settings: '#a0a0a0', paint: '#e9bd3d', terminal: '#40c8a8', taskmgr: '#56b4ec', photos: '#60a4f5', calendar: '#e85757', clock: '#59a9e8', recycle: '#6bb3ff',
};
const appIcons = {
  explorer: 'folder', edge: 'edge', notepad: 'file', calculator: 'calculator', settings: 'settings', paint: 'paint', terminal: 'terminal', taskmgr: 'task', photos: 'photos', calendar: 'calendar', clock: 'clock', recycle: 'recycle',
};
export function AppIcon({ appId, size = 32, style = {} }) {
  const id = appIcons[appId] ? appId : 'file';
  return <span className="app-icon" style={{ color: appColors[id] || '#77aef7', display: 'inline-flex', ...style }}><Icon name={appIcons[id] || 'file'} size={size} color="currentColor" strokeWidth={id === 'edge' || id === 'paint' ? 1.3 : 1.6} /></span>;
}
