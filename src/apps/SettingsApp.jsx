import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Camera } from '@capacitor/camera';
import { Geolocation } from '@capacitor/geolocation';
import { LocalNotifications } from '@capacitor/local-notifications';
import { DeviceHub } from '../lib/deviceHub.js';
import { AppIcon, Icon } from '../lib/icons.jsx';
import { APPS, WALLPAPERS } from '../lib/constants.js';

const NAV = [
  { id: 'system', label: 'System', icon: 'monitor' },
  { id: 'bluetooth', label: 'Bluetooth & devices', icon: 'bluetooth' },
  { id: 'network', label: 'Network & internet', icon: 'wifi' },
  { id: 'personalization', label: 'Personalization', icon: 'paint' },
  { id: 'apps', label: 'Apps', icon: 'apps' },
  { id: 'accounts', label: 'Accounts', icon: 'user' },
  { id: 'time', label: 'Time & language', icon: 'clock' },
  { id: 'gaming', label: 'Gaming', icon: 'activity' },
  { id: 'accessibility', label: 'Accessibility', icon: 'eye' },
  { id: 'privacy', label: 'Privacy & security', icon: 'shield' },
  { id: 'update', label: 'Windows Update', icon: 'refresh' },
];
const accents = ['#0b5cad', '#0078d4', '#744da9', '#b146c2', '#d83b01', '#ca5010', '#107c10', '#008272', '#e81123', '#ffb900'];

function SettingRow({ title, description, children }) {
  return <div className="row-between"><div className="setting-copy"><div className="lbl">{title}</div>{description && <div className="desc">{description}</div>}</div><div className="setting-control">{children}</div></div>;
}
function Toggle({ value, onChange, label }) { return <button className={`switch ${value ? 'on' : ''}`} role="switch" aria-checked={!!value} aria-label={label} onClick={() => onChange(!value)} />; }
function Slider({ value, onChange, min = 0, max = 100, suffix = '%' }) { return <div className="range-control"><input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} /><span>{value}{suffix}</span></div>; }
function Segmented({ value, options, onChange }) { return <div className="seg">{options.map((option) => <button key={option.id} className={value === option.id ? 'on' : ''} onClick={() => onChange(option.id)}>{option.label}</button>)}</div>; }

export function SettingsApp({ settings, setSettings, args, showToast }) {
  const [active, setActive] = useState(args?.section || 'system');
  const [search, setSearch] = useState('');
  const selected = NAV.find((item) => item.id === active) || NAV[0];
  const visibleNav = useMemo(() => NAV.filter((item) => item.label.toLowerCase().includes(search.trim().toLowerCase())), [search]);
  const update = (key, value) => setSettings((current) => ({ ...current, [key]: value }));
  const toggle = (key) => update(key, !settings[key]);
  const selectTheme = (theme) => { update('theme', theme); update('colorMode', theme); };

  return <div className="settings-app">
    <div className="settings-top"><button className="settings-back" title="Back" onClick={() => setActive('system')}><Icon name="back" size={17} /></button><div className="settings-search"><Icon name="search" size={16} color="var(--accent)" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a setting" /></div></div>
    <div className="settings-layout">
      <aside className="settings-nav">
        <div className="settings-profile"><div className="avatar large">{(settings.userName || 'Alex').split(' ').map((s) => s[0]).join('').slice(0, 2).toUpperCase()}</div><div><strong>{settings.userName || 'Alex Morgan'}</strong><small>Local account</small></div></div>
        <div className="settings-nav-list">{visibleNav.map((item) => <button key={item.id} className={`settings-nav-item ${active === item.id ? 'selected' : ''}`} onClick={() => setActive(item.id)}><Icon name={item.icon} size={19} color={active === item.id ? 'var(--accent)' : 'var(--win-text-2)'} /><span>{item.label}</span></button>)}</div>
        <div className="settings-nav-foot"><Icon name="info" size={14} /> Local simulator settings</div>
      </aside>
      <main className="settings-content">
        <div className="settings-title"><span className="settings-heading-icon"><Icon name={selected.icon} size={22} color="var(--accent)" /></span><div><h2>{selected.label}</h2><p className="sub">{active === 'privacy' ? 'Review Android permission status and control access.' : 'Adjust your local desktop experience.'}</p></div></div>
        {active === 'system' && <SystemSettings settings={settings} update={update} toggle={toggle} />}
        {active === 'personalization' && <Personalization settings={settings} update={update} />}
        {active === 'network' && <NetworkSettings settings={settings} toggle={toggle} />}
        {active === 'bluetooth' && <DeviceSettings settings={settings} toggle={toggle} showToast={showToast} />}
        {active === 'apps' && <AppsSettings showToast={showToast} />}
        {active === 'accounts' && <AccountSettings settings={settings} update={update} showToast={showToast} />}
        {active === 'time' && <TimeSettings settings={settings} update={update} />}
        {active === 'gaming' && <GamingSettings settings={settings} toggle={toggle} />}
        {active === 'accessibility' && <AccessibilitySettings settings={settings} toggle={toggle} update={update} />}
        {active === 'privacy' && <PrivacySettings showToast={showToast} />}
        {active === 'update' && <UpdateSettings showToast={showToast} />}
      </main>
    </div>
  </div>;
}

function SystemSettings({ settings, update, toggle }) {
  return <>
    <div className="device-banner"><div className="device-graphic"><Icon name="monitor" size={28} /></div><div><strong>{settings.userName || 'Alex'}'s device</strong><span>Windows 11-inspired desktop simulator</span></div><Icon name="chevron" size={16} color="var(--win-text-2)" /></div>
    <div className="settings-cards-grid">
      <div className="card settings-card"><div className="settings-card-head"><Icon name="monitor" size={21} color="#4a96dc" /><div><strong>Display</strong><small>Brightness, scale, display</small></div></div><SettingRow title="Display scale" description="Adjust how content appears." ><Slider value={settings.scale} min={80} max={125} onChange={(v) => update('scale', v)} /></SettingRow><SettingRow title="Brightness" description="Simulated display brightness."><Slider value={settings.brightness} onChange={(v) => update('brightness', v)} /></SettingRow><SettingRow title="Night light" description="Reduce blue light on your desktop."><Toggle value={settings.nightLight} onChange={() => toggle('nightLight')} /></SettingRow></div>
      <div className="card settings-card"><div className="settings-card-head"><Icon name="volume" size={21} color="#6bb7e8" /><div><strong>Sound</strong><small>Volume and sound preferences</small></div></div><SettingRow title="Volume" description="Master simulator volume."><Slider value={settings.volume} onChange={(v) => update('volume', v)} /></SettingRow><SettingRow title="Sound effects" description="Play subtle interface feedback."><Toggle value={settings.soundEffects !== false} onChange={() => toggle('soundEffects')} /></SettingRow><SettingRow title="Output device"><select className="input compact-select" value={settings.outputDevice || 'Default audio device'} onChange={(e) => update('outputDevice', e.target.value)}><option>Default audio device</option><option>Phone speaker</option><option>Bluetooth headset (simulated)</option></select></SettingRow></div>
      <div className="card settings-card"><div className="settings-card-head"><Icon name="hardDrive" size={21} color="#50a980" /><div><strong>Storage</strong><small>Local app storage</small></div></div><div className="storage-meter"><div style={{ width: '18%' }} /></div><div className="storage-label"><span>App data on this device</span><strong>Local</strong></div><p className="settings-note">Created files and settings stay inside this app's local storage.</p><button className="text-action" onClick={() => update('storageInfo', !settings.storageInfo)}>Storage details <Icon name="chevron" size={13} /></button>{settings.storageInfo && <p className="settings-note">Browser storage is device-specific. Clearing app data removes your simulated files.</p>}</div>
      <div className="card settings-card"><div className="settings-card-head"><Icon name="cpu" size={21} color="#a16de0" /><div><strong>About</strong><small>Device specifications</small></div></div><div className="about-kv"><span>Edition</span><strong>Win11 Emulator</strong><span>Version</span><strong>1.0.0 · Offline simulator</strong><span>Device type</span><strong>Android-compatible WebView</strong><span>Architecture</span><strong>Simulated desktop</strong><span>Windows apps</span><strong>Not supported (.exe)</strong></div></div>
    </div>
  </>;
}

function Personalization({ settings, update }) {
  return <>
    <div className="card appearance-card"><h4>Choose your mode</h4><p className="settings-note">Switch the simulator between light and dark appearance.</p><div className="theme-options"><button className={`theme-preview light-preview ${settings.theme === 'light' ? 'chosen' : ''}`} onClick={() => { update('theme', 'light'); update('colorMode', 'light'); }}><span className="theme-mock"><i></i><b></b></span><strong>Light</strong></button><button className={`theme-preview dark-preview ${settings.theme === 'dark' ? 'chosen' : ''}`} onClick={() => { update('theme', 'dark'); update('colorMode', 'dark'); }}><span className="theme-mock"><i></i><b></b></span><strong>Dark</strong></button></div></div>
    <div className="card"><h4>Accent color</h4><p className="settings-note">Choose a color for highlights, buttons and selection.</p><div className="swatch-row">{accents.map((color) => <button key={color} className={`swatch ${settings.accent === color ? 'on' : ''}`} style={{ background: color }} title={color} onClick={() => update('accent', color)} />)}</div></div>
    <div className="card"><div className="row-between"><div><h4>Wallpaper</h4><p className="settings-note">Pick a desktop background.</p></div></div><div className="wall-grid">{WALLPAPERS.map((wall) => <button key={wall.id} className={`wall-choice ${settings.wallpaper === wall.id ? 'on' : ''}`} onClick={() => update('wallpaper', wall.id)}><span className={`wall-thumb wallpaper-${wall.id}`}  /><span>{wall.label}{settings.wallpaper === wall.id && <Icon name="check" size={14} color="var(--accent)" />}</span></button>)}</div></div>
    <div className="card"><h4>Transparency effects</h4><SettingRow title="Transparency effects" description="Use translucent acrylic surfaces for windows and menus."><Toggle value={settings.transparency !== false} onChange={(v) => update('transparency', v)} /></SettingRow><SettingRow title="Animation effects" description="Use smooth transitions when opening windows."><Toggle value={settings.animations !== false} onChange={(v) => update('animations', v)} /></SettingRow></div>
  </>;
}
function NetworkSettings({ settings, toggle }) {
  return <>
    <div className="card network-status"><div className="status-icon"><Icon name={settings.wifi ? 'wifi' : 'volumeOff'} size={24} /></div><div><strong>{settings.wifi && !settings.airplane ? 'Connected' : 'Not connected'}</strong><span>{settings.wifi && !settings.airplane ? 'Wi-Fi · Simulated connection' : 'No active connection'}</span></div><span className="status-badge">SIMULATED</span></div>
    <div className="card"><h4>Network controls</h4><SettingRow title="Wi-Fi" description="Toggle the simulated wireless state."><Toggle value={settings.wifi} onChange={() => toggle('wifi')} /></SettingRow><SettingRow title="Airplane mode" description="Turn off wireless indicators."><Toggle value={settings.airplane} onChange={() => toggle('airplane')} /></SettingRow><SettingRow title="Mobile hotspot" description="This control is simulated."><Toggle value={settings.hotspot} onChange={() => toggle('hotspot')} /></SettingRow></div>
    <div className="card"><h4>Properties</h4><div className="about-kv"><span>Connection type</span><strong>Local simulator</strong><span>Internet access</span><strong>Uses your device connection</strong><span>Data saved</span><strong>On this device only</strong></div></div>
  </>;
}
function DeviceSettings({ settings, toggle, showToast }) {
  return <>
    <div className="card"><h4>Bluetooth</h4><SettingRow title="Bluetooth" description="Simulate Bluetooth availability in Quick Settings."><Toggle value={settings.bluetooth} onChange={() => toggle('bluetooth')} /></SettingRow>{settings.bluetooth && <div className="device-pair"><Icon name="bluetooth" size={20} /><div><strong>No devices paired</strong><small>Pairing is simulated in this desktop.</small></div><button className="btn" onClick={() => showToast('Device discovery is simulated in this version.')}>Add device</button></div>}</div>
    <div className="card"><h4>Connected devices</h4><div className="device-pair"><Icon name="monitor" size={20} /><div><strong>This device</strong><small>Touch display · Android compatible</small></div><span className="settings-note">Connected</span></div><button className="text-action" onClick={() => showToast('Device details are stored locally.')}>View all devices <Icon name="chevron" size={13} /></button></div>
  </>;
}
function AppsSettings({ showToast }) { return <><div className="card"><h4>Installed apps</h4><p className="settings-note">All built-in apps are part of the local simulator.</p>{APPS.map((app) => <div className="installed-app" key={app.id}><AppIcon appId={app.id} size={19} /><span>{app.name}</span><small>Built-in</small></div>)}</div><div className="card"><h4>Default apps</h4><SettingRow title="Text files" description="Open with Notepad."><button className="btn" onClick={() => showToast('Notepad is the default text editor.')}>Notepad</button></SettingRow><SettingRow title="Images" description="Open with Photos."><button className="btn" onClick={() => showToast('Photos is the default image viewer.')}>Photos</button></SettingRow></div></>; }
function AccountSettings({ settings, update, showToast }) { return <><div className="card account-card"><div className="avatar xl">{(settings.userName || 'A').split(' ').map((s) => s[0]).join('').slice(0, 2).toUpperCase()}</div><div><strong>{settings.userName || 'Alex Morgan'}</strong><p>Local account · This device only</p></div></div><div className="card"><h4>Your info</h4><SettingRow title="Display name" description="Name shown in the Start menu."><input className="input" value={settings.userName || ''} onChange={(e) => update('userName', e.target.value)} /></SettingRow><SettingRow title="Sign-in options" description="No account or password is required."><button className="btn" onClick={() => showToast('The simulator uses a local session only.')}>Manage</button></SettingRow></div><div className="card"><h4>Backup</h4><p className="settings-note">Files and settings are stored locally. No cloud account is connected.</p><button className="btn" onClick={() => showToast('Cloud sync is not enabled. Your data remains on this device.')}>Backup preferences</button></div></>; }
function TimeSettings({ settings, update }) { return <><div className="card"><h4>Language & region</h4><SettingRow title="Display language" description="Language used in simulator labels."><select className="input" value={settings.language} onChange={(e) => update('language', e.target.value)}><option>English (United States)</option><option>English (United Kingdom)</option><option>አማርኛ (Amharic)</option><option>Français (France)</option><option>Español (España)</option><option>Deutsch (Deutschland)</option></select></SettingRow><SettingRow title="Regional format" description="Dates and times follow your device region."><select className="input" value={settings.region || 'Use device region'} onChange={(e) => update('region', e.target.value)}><option>Use device region</option><option>United States</option><option>United Kingdom</option><option>Ethiopia</option><option>France</option></select></SettingRow></div><div className="card"><h4>Date & time</h4><SettingRow title="Set time automatically" description="The taskbar clock follows your device clock."><Toggle value={settings.autoTime !== false} onChange={(v) => update('autoTime', v)} /></SettingRow><SettingRow title="Time zone" description="Time zone provided by the device."><select className="input" value={settings.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone} onChange={(e) => update('timeZone', e.target.value)}><option>{Intl.DateTimeFormat().resolvedOptions().timeZone}</option><option>Africa/Addis_Ababa</option><option>UTC</option><option>Europe/London</option><option>America/New_York</option></select></SettingRow></div></>; }
function GamingSettings({ settings, toggle }) { return <><div className="card"><h4>Game mode</h4><SettingRow title="Game mode" description="Prioritize active windows when a game is running."><Toggle value={settings.gameMode} onChange={() => toggle('gameMode')} /></SettingRow></div><div className="card"><h4>Capture</h4><SettingRow title="Background recording" description="Capture features are not available in the simulator."><Toggle value={settings.capture} onChange={() => toggle('capture')} /></SettingRow><p className="settings-note">These are local UI preferences only; no recording service runs.</p></div></>; }
function AccessibilitySettings({ settings, toggle, update }) { return <><div className="card"><h4>Vision</h4><SettingRow title="Text size" description="Scale the desktop UI."><Slider value={settings.scale} min={80} max={125} onChange={(v) => update('scale', v)} /></SettingRow><SettingRow title="High contrast" description="Increase contrast in simulated surfaces."><Toggle value={settings.highContrast} onChange={() => toggle('highContrast')} /></SettingRow><SettingRow title="Reduce motion" description="Turn off decorative transitions."><Toggle value={settings.reduceMotion} onChange={() => toggle('reduceMotion')} /></SettingRow></div><div className="card"><h4>Interaction</h4><SettingRow title="Sticky keys" description="Accessibility options are simulated."><Toggle value={settings.stickyKeys} onChange={() => toggle('stickyKeys')} /></SettingRow><SettingRow title="Keyboard focus indicators"><Toggle value={settings.focusIndicators} onChange={() => toggle('focusIndicators')} /></SettingRow></div></>; }
function permissionLabel(value) {
  if (value === 'granted' || value === 'limited') return value === 'limited' ? 'Limited access' : 'Allowed';
  if (value === 'denied') return 'Denied in Android';
  if (value === 'prompt' || value === 'prompt-with-rationale') return 'Not requested';
  if (value === 'unavailable') return 'Unavailable in preview';
  if (value === 'unknown') return 'Status unavailable';
  return 'Checking…';
}

function PrivacySettings({ showToast }) {
  const native = Capacitor.isNativePlatform();
  const [permissions, setPermissions] = useState({ camera: 'checking', location: 'checking', notifications: 'checking' });
  const [pending, setPending] = useState('');
  const refresh = useCallback(async () => {
    if (!native) {
      setPermissions({ camera: 'unavailable', location: 'unavailable', notifications: 'unavailable' });
      return;
    }
    const [camera, location, notifications] = await Promise.allSettled([
      Camera.checkPermissions(), Geolocation.checkPermissions(), LocalNotifications.checkPermissions(),
    ]);
    setPermissions({
      camera: camera.status === 'fulfilled' ? camera.value.camera : 'unknown',
      location: location.status === 'fulfilled' ? location.value.coarseLocation : 'unknown',
      notifications: notifications.status === 'fulfilled' ? notifications.value.display : 'unknown',
    });
  }, [native]);
  useEffect(() => {
    refresh();
    const onVisibility = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [refresh]);

  const request = async (name) => {
    if (pending) return;
    setPending(name);
    try {
      if (name === 'camera') await Camera.requestPermissions({ permissions: ['camera'] });
      else if (name === 'location') await Geolocation.requestPermissions({ permissions: ['coarseLocation'] });
      else await LocalNotifications.requestPermissions();
      await refresh();
    } catch (error) {
      showToast(error?.message || `Could not request ${name} permission.`);
      await refresh();
    } finally { setPending(''); }
  };
  const appSettings = async () => {
    try { await DeviceHub.openSystemSettings({ page: 'apps' }); }
    catch (error) { showToast(error?.message || 'Could not open Android app settings.'); }
  };

  return <>
    <div className="card privacy-note"><Icon name="shield" size={22} color="#20a56b" /><div><strong>Your choices stay in Android’s hands</strong><p>Permissions are requested only when you choose a feature. Nothing is accessed on launch, and no permissions can be granted by these simulator settings alone.</p></div></div>
    <div className="card"><h4>Real Android permissions</h4>
      <SettingRow title="Camera" description="Used only when you capture a photo. The photo is saved locally inside this app and is not uploaded."><div className="permission-setting"><span className={`permission-state ${permissions.camera === 'granted' ? 'granted' : ''}`}>{permissionLabel(permissions.camera)}</span>{native && permissions.camera !== 'granted' && <button className="btn" disabled={pending !== ''} onClick={() => request('camera')}>{pending === 'camera' ? 'Requesting…' : 'Request access'}</button>}</div></SettingRow>
      <SettingRow title="Approximate location · one time" description="Used only when you tap the location action. Coordinates are shown for that session, not saved or sent."><div className="permission-setting"><span className={`permission-state ${permissions.location === 'granted' ? 'granted' : ''}`}>{permissionLabel(permissions.location)}</span>{native && permissions.location !== 'granted' && <button className="btn" disabled={pending !== ''} onClick={() => request('location')}>{pending === 'location' ? 'Requesting…' : 'Request access'}</button>}</div></SettingRow>
      <SettingRow title="Notifications" description="Used only for a one-time, locally scheduled test notification. No remote push notifications are used."><div className="permission-setting"><span className={`permission-state ${permissions.notifications === 'granted' ? 'granted' : ''}`}>{permissionLabel(permissions.notifications)}</span>{native && permissions.notifications !== 'granted' && <button className="btn" disabled={pending !== ''} onClick={() => request('notifications')}>{pending === 'notifications' ? 'Requesting…' : 'Request access'}</button>}</div></SettingRow>
      <SettingRow title="Microphone" description="No microphone feature is available, so this app does not request microphone access."><span className="permission-state">Not used</span></SettingRow>
      {native && Object.values(permissions).includes('denied') && <button className="text-action" onClick={appSettings}>Manage denied permissions in Android Settings <Icon name="chevron" size={13} /></button>}
      {!native && <p className="settings-note">Install the Android app to see Android permission status. The browser preview cannot request native phone permissions.</p>}
    </div>
    <div className="card"><h4>Security & storage</h4><SettingRow title="Local simulator data" description="Virtual files and preferences are stored in this app’s local storage. You can clear them by clearing app data in Android Settings."><Icon name="check" size={18} color="#188b54" /></SettingRow><SettingRow title="Windows programs" description="This app is not a Windows installation and cannot run Windows .exe programs."><Icon name="info" size={18} color="var(--accent)" /></SettingRow></div>
  </>;
}
function UpdateSettings({ showToast }) { return <><div className="update-card"><div className="update-ring"><Icon name="check" size={28} color="#168a58" /></div><h3>You're up to date</h3><p>This simulator is running the latest local version.</p><button className="btn primary" onClick={() => showToast('You have the latest simulator version.')}>Check for updates</button></div><div className="card"><h4>Update history</h4><p className="settings-note">Version 1.0.0 · Initial simulator release</p></div></>; }
