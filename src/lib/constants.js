export const APPS = [
  { id: 'explorer', name: 'File Explorer', icon: 'explorer', description: 'Browse your files and folders', pinned: true },
  { id: 'edge', name: 'Microsoft Edge', icon: 'edge', description: 'Browse the web', pinned: true },
  { id: 'office', name: 'Office Workspace', icon: 'office', description: 'Create documents, spreadsheets and presentations offline', pinned: true },
  { id: 'arcade', name: 'Offline Arcade', icon: 'arcade', description: 'Play classic offline games: Solitaire, Minesweeper, 2048 and Snake', pinned: true },
  { id: 'media', name: 'Media Player', icon: 'media', description: 'Play local audio and video files offline', pinned: true },
  { id: 'notepad', name: 'Notepad', icon: 'notepad', description: 'A simple text editor', pinned: true },
  { id: 'calculator', name: 'Calculator', icon: 'calculator', description: 'Standard calculator', pinned: true },
  { id: 'settings', name: 'Settings', icon: 'settings', description: 'Personalize your desktop', pinned: true },
  { id: 'devicecenter', name: 'Device Center', icon: 'monitor', description: 'Connect your desktop simulator to Android device controls', pinned: true },
  { id: 'paint', name: 'Paint', icon: 'paint', description: 'Create a quick drawing', pinned: true },
  { id: 'terminal', name: 'Terminal', icon: 'terminal', description: 'Command Prompt simulator', pinned: true },
  { id: 'taskmgr', name: 'Task Manager', icon: 'taskmgr', description: 'Monitor running apps', pinned: true },
  { id: 'photos', name: 'Photos', icon: 'photos', description: 'View your images', pinned: true },
  { id: 'calendar', name: 'Calendar', icon: 'calendar', description: 'Your days, at a glance', pinned: true },
  { id: 'clock', name: 'Clock', icon: 'clock', description: 'Clocks, alarms and timers', pinned: true },
  { id: 'recycle', name: 'Recycle Bin', icon: 'recycle', description: 'Restore or remove deleted files', pinned: true },
];

export const APP_BY_ID = Object.fromEntries(APPS.map((a) => [a.id, a]));
export const LOCATIONS = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'desktop', label: 'Desktop', icon: 'monitor' },
  { id: 'documents', label: 'Documents', icon: 'file' },
  { id: 'downloads', label: 'Downloads', icon: 'download' },
  { id: 'pictures', label: 'Pictures', icon: 'photos' },
  { id: 'music', label: 'Music', icon: 'clock' },
  { id: 'videos', label: 'Videos', icon: 'photos' },
  { id: 'recycle', label: 'Recycle Bin', icon: 'recycle' },
  { id: 'c', label: 'This PC', icon: 'hardDrive' },
];

export const WALLPAPERS = [
  { id: 'bloom', label: 'Bloom', className: 'wallpaper-bloom' },
  { id: 'aurora', label: 'Aurora', className: 'wallpaper-aurora' },
  { id: 'dusk', label: 'Dusk', className: 'wallpaper-dusk' },
  { id: 'meadow', label: 'Meadow', className: 'wallpaper-meadow' },
  { id: 'midnight', label: 'Midnight', className: 'wallpaper-midnight' },
];
