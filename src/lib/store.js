export const FS_KEY = 'win11.files.v1';
export const SETTINGS_KEY = 'win11.settings.v1';
export const APPDATA_KEY = 'win11.appdata.v1';

export const SYSTEM_FOLDERS = {
  home: 'Home', c: 'Windows (C:)', users: 'Users', alex: 'Alex', desktop: 'Desktop', documents: 'Documents', downloads: 'Downloads', pictures: 'Pictures', music: 'Music', videos: 'Videos', recycle: 'Recycle Bin',
};

const stamp = () => new Date().toISOString();
const folder = (id, name, parentId, extra = {}) => ({ id, name, type: 'folder', parentId, createdAt: stamp(), modifiedAt: stamp(), ...extra });
const text = (id, name, parentId, content, extra = {}) => ({ id, name, type: 'file', parentId, content, createdAt: stamp(), modifiedAt: stamp(), ...extra });
const picture = (id, name, parentId, color1, color2, shape = 'circle') => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="650" viewBox="0 0 900 650"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${color1}"/><stop offset="1" stop-color="${color2}"/></linearGradient><filter id="b"><feGaussianBlur stdDeviation="38"/></filter></defs><rect width="900" height="650" fill="url(#g)"/><circle cx="690" cy="130" r="170" fill="#fff" opacity=".18" filter="url(#b)"/><path d="M0 500 Q220 360 420 500 T900 420V650H0Z" fill="#061e49" opacity=".36"/><path d="M0 550 Q230 420 460 560 T900 470V650H0Z" fill="#071b3d" opacity=".35"/><${shape === 'rect' ? 'rect x="160" y="170" width="250" height="170" rx="40"' : 'circle cx="400" cy="280" r="130"'} fill="#fff" opacity=".13"/></svg>`;
  return { id, name, type: 'image', parentId, content: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, createdAt: stamp(), modifiedAt: stamp(), size: 0 };
};

export function createSeedFiles() {
  return [
    folder('c', SYSTEM_FOLDERS.c, null, { system: true }),
    folder('users', 'Users', 'c', { system: true }),
    folder('alex', 'Alex', 'users', { system: true }),
    folder('desktop', 'Desktop', 'alex', { system: true }),
    folder('documents', 'Documents', 'alex', { system: true }),
    folder('downloads', 'Downloads', 'alex', { system: true }),
    folder('pictures', 'Pictures', 'alex', { system: true }),
    folder('music', 'Music', 'alex', { system: true }),
    folder('videos', 'Videos', 'alex', { system: true }),
    folder('recycle', 'Recycle Bin', null, { system: true }),
    folder('programs', 'Program Files', 'c', { system: true }),
    folder('windows', 'Windows', 'c', { system: true }),
    text('welcome', 'Welcome to Win11.txt', 'documents', 'Welcome to your Windows 11-inspired desktop!\n\nThis is a local desktop simulator — not a Windows operating system. It does not run .exe files.\n\nTry these things:\n• Open File Explorer and create a folder or text file.\n• Drag windows around; double-click a title bar to maximize.\n• Open Settings to change the wallpaper or theme.\n• Open Terminal and type "help" to see available commands.\n• Long-press an icon for its context menu.\n\nYour files and settings are saved on this device.', { system: true, size: 520 }),
    text('notes', 'Quick notes.txt', 'documents', 'A little space for your ideas.\n\nDouble-click this file to edit it in Notepad.', { size: 96 }),
    text('readme', 'Getting started.txt', 'desktop', 'Welcome!\n\nThis Windows 11-inspired desktop runs locally on your device. Open Start to explore the apps.\n\nEverything here is a simulation — there is no Windows installation underneath.', { size: 202 }),
    text('downloads-readme', 'Downloads are local.txt', 'downloads', 'Files you create or save in the simulator stay in this app on this device.', { size: 78 }),
    picture('photo-1', 'Blue hour.svg', 'pictures', '#1865ac', '#78d5ee'),
    picture('photo-2', 'Golden afternoon.svg', 'pictures', '#e68a50', '#6f4c91', 'rect'),
    picture('photo-3', 'Quiet morning.svg', 'pictures', '#4e9f91', '#b3dcb8'),
  ];
}

export function loadFiles() {
  try {
    const raw = localStorage.getItem(FS_KEY);
    const data = raw ? JSON.parse(raw) : null;
    if (Array.isArray(data) && data.some((n) => n.id === 'desktop')) return data;
  } catch { /* local storage may be unavailable; use fresh seed */ }
  return createSeedFiles();
}

export const DEFAULT_SETTINGS = {
  theme: 'light', wallpaper: 'bloom', accent: '#0b5cad', scale: 100,
  brightness: 78, volume: 65, wifi: true, bluetooth: false, airplane: false, batterySaver: false,
  language: 'English (United States)', colorMode: 'light', transparency: true, animations: true,
  soundScheme: 'Windows Default', showExtensions: true, iconSize: 'medium', userName: 'Alex Morgan',
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    const data = raw ? JSON.parse(raw) : {};
    return { ...DEFAULT_SETTINGS, ...(data && typeof data === 'object' ? data : {}) };
  } catch { return { ...DEFAULT_SETTINGS }; }
}

export function loadAppData() {
  try {
    const raw = localStorage.getItem(APPDATA_KEY);
    const data = raw ? JSON.parse(raw) : {};
    return { events: {}, alarms: [], pinned: APPS_DEFAULT_PINNED, ...(data && typeof data === 'object' ? data : {}) };
  } catch { return { events: {}, alarms: [], pinned: APPS_DEFAULT_PINNED }; }
}

const APPS_DEFAULT_PINNED = ['explorer', 'edge', 'office', 'arcade', 'media', 'notepad', 'calculator', 'settings', 'devicecenter', 'paint', 'terminal', 'taskmgr', 'photos', 'calendar', 'clock', 'recycle'];
export { APPS_DEFAULT_PINNED };

export function newId(prefix = 'item') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function childrenOf(files, parentId, includeDeleted = false) {
  return files.filter((item) => item.parentId === parentId && (includeDeleted || !item.deleted));
}
export function findNode(files, id) { return files.find((item) => item.id === id); }
export function isImage(node) { return node?.type === 'image' || /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(node?.name || ''); }
export function isText(node) { return node?.type === 'file' && (!/\.[^.]+$/.test(node.name) || /\.(txt|md|json|js|css|html|log|csv)$/i.test(node.name)); }
export function formatBytes(value) {
  const size = Number(value) || 0;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
export function getSize(node) {
  if (node?.size != null) return Number(node.size) || 0;
  return typeof node?.content === 'string' ? new Blob([node.content]).size : 0;
}
export function pathOf(files, id) {
  const node = findNode(files, id);
  if (!node) return 'Home';
  const parts = [];
  let cur = node;
  let depth = 0;
  while (cur && depth++ < 20) {
    parts.unshift(cur.name);
    cur = findNode(files, cur.parentId);
  }
  return parts.join(' › ');
}
export function childNameExists(files, parentId, name, exceptId = null) {
  const clean = name.trim().toLocaleLowerCase();
  return files.some((n) => n.parentId === parentId && !n.deleted && n.id !== exceptId && n.name.toLocaleLowerCase() === clean);
}
export function normalizeName(name) {
  const trimmed = String(name || '').trim();
  return trimmed.replace(/[<>:"/\\|?*\x00-\x1f]/g, '').replace(/\.+$/g, '').trim().slice(0, 120);
}
export function createFolder(files, parentId, name) {
  const clean = normalizeName(name);
  if (!clean || childNameExists(files, parentId, clean)) return { files, error: !clean ? 'Enter a folder name.' : 'An item with that name already exists.' };
  const item = folder(newId('folder'), clean, parentId);
  return { files: [...files, item], item };
}
export function createFile(files, parentId, name, content = '', type = 'file') {
  const clean = normalizeName(name);
  if (!clean || childNameExists(files, parentId, clean)) return { files, error: !clean ? 'Enter a file name.' : 'An item with that name already exists.' };
  const item = { id: newId(type), name: clean, type, parentId, content: String(content), createdAt: stamp(), modifiedAt: stamp(), size: new Blob([String(content)]).size };
  return { files: [...files, item], item };
}
export function writeContent(files, id, content, name) {
  return files.map((item) => item.id === id ? { ...item, ...(name ? { name } : {}), content, size: new Blob([String(content)]).size, modifiedAt: stamp() } : item);
}
export function renameNode(files, id, name) {
  const clean = normalizeName(name);
  const item = findNode(files, id);
  if (!item || item.system) return { files, error: 'This item cannot be renamed.' };
  if (!clean) return { files, error: 'Enter a name.' };
  if (childNameExists(files, item.parentId, clean, id)) return { files, error: 'An item with that name already exists.' };
  return { files: files.map((n) => n.id === id ? { ...n, name: clean, modifiedAt: stamp() } : n), item: { ...item, name: clean } };
}
export function moveToRecycle(files, id) {
  const item = findNode(files, id);
  if (!item || item.system || item.parentId === 'recycle') return { files, error: 'This item cannot be deleted.' };
  return { files: files.map((n) => n.id === id ? { ...n, formerParentId: n.parentId, parentId: 'recycle', deleted: true, modifiedAt: stamp() } : n), item };
}
export function restoreNode(files, id) {
  const item = findNode(files, id);
  if (!item || item.parentId !== 'recycle') return { files, error: 'Item not found in Recycle Bin.' };
  const parentId = findNode(files, item.formerParentId)?.type === 'folder' ? item.formerParentId : 'documents';
  let name = item.name;
  let i = 2;
  while (childNameExists(files, parentId, name)) name = `${item.name} (${i++})`;
  return { files: files.map((n) => n.id === id ? { ...n, name, parentId, deleted: false, formerParentId: undefined, modifiedAt: stamp() } : n) };
}
export function permanentlyDelete(files, id) {
  const descendants = new Set([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const item of files) if (descendants.has(item.parentId) && !descendants.has(item.id)) { descendants.add(item.id); changed = true; }
  }
  return files.filter((item) => !descendants.has(item.id));
}
export function emptyRecycleBin(files) {
  const inBin = files.filter((item) => item.parentId === 'recycle');
  let result = files;
  inBin.forEach((item) => { result = permanentlyDelete(result, item.id); });
  return result;
}
export function duplicateNode(files, id, destParentId) {
  const source = findNode(files, id);
  if (!source || source.system) return { files, error: 'This item cannot be copied.' };
  const next = [...files];
  const copy = (node, parentId, suffix = '') => {
    let name = node.name;
    if (!suffix) {
      let i = 2;
      const original = node.name;
      const dot = original.lastIndexOf('.');
      const base = dot > 0 ? original.slice(0, dot) : original;
      const ext = dot > 0 ? original.slice(dot) : '';
      name = `${base} - Copy${ext}`;
      while (childNameExists(next, parentId, name)) name = `${base} - Copy (${i++})${ext}`;
    }
    const cloned = { ...node, id: newId(node.type), name, parentId, createdAt: stamp(), modifiedAt: stamp(), deleted: false, formerParentId: undefined };
    next.push(cloned);
    if (node.type === 'folder') {
      const kids = next.filter((n) => n.parentId === node.id && !n.deleted);
      kids.forEach((kid) => copy(kid, cloned.id, 'child'));
    }
  };
  copy(source, destParentId);
  return { files: next };
}
export function restoreDefaultFiles() {
  return createSeedFiles();
}
