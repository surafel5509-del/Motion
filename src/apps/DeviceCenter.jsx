import React, { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Camera } from '@capacitor/camera';
import { Device } from '@capacitor/device';
import { Geolocation } from '@capacitor/geolocation';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Network } from '@capacitor/network';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { Share } from '@capacitor/share';
import { StatusBar } from '@capacitor/status-bar';
import { createFile } from '../lib/store.js';
import { DeviceHub } from '../lib/deviceHub.js';
import { approximateDataUrlBytes, mediaToDataUrl } from '../lib/media.js';
import { Icon } from '../lib/icons.jsx';

const MAX_LOCAL_PHOTO_BYTES = 2.5 * 1024 * 1024;

function asDeviceLabel(info) {
  if (!info) return 'Reading device details…';
  if (info.platform === 'web') return 'Browser preview';
  return [info.manufacturer, info.model].filter(Boolean).join(' ') || `${info.operatingSystem || 'Device'} device`;
}

function formatLocation(position) {
  const { latitude, longitude, accuracy } = position.coords;
  return {
    latitude: Number(latitude).toFixed(4),
    longitude: Number(longitude).toFixed(4),
    accuracy: Number.isFinite(accuracy) ? `${Math.round(accuracy)} m` : 'Approximate',
    time: new Date(position.timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
  };
}

async function makeWallpaperPng(settings = {}) {
  const selected = settings.wallpaper || 'bloom';
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Image export is unavailable in this browser.');

  if (selected === 'bloom' || (selected === 'custom' && settings.customWallpaper)) {
    let imageUrl = settings.customWallpaper;
    let objectUrl;
    if (selected !== 'custom') {
      const response = await fetch('/wallpaper.svg');
      if (!response.ok) throw new Error('The bundled desktop wallpaper could not be loaded.');
      objectUrl = URL.createObjectURL(new Blob([await response.text()], { type: 'image/svg+xml;charset=utf-8' }));
      imageUrl = objectUrl;
    }
    try {
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error('The desktop wallpaper image could not be prepared.'));
        image.src = imageUrl;
      });
      const scale = Math.max(canvas.width / image.width, canvas.height / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      context.fillStyle = '#061a47';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
    } finally { if (objectUrl) URL.revokeObjectURL(objectUrl); }
  } else {
    const palettes = {
      aurora: { base: '#061d3e', line: ['#061d3e', '#075a82', '#120d48'], glows: [[.25, .8, '#147782', .55], [.8, .4, '#263b9b', .5]] },
      dusk: { base: '#121e55', line: ['#121e55', '#8d3f73', '#ef9664'], glows: [[.8, .2, '#ea8858', .42], [.1, .95, '#663d9b', .6]] },
      meadow: { base: '#205d72', line: ['#205d72', '#4a9b7d', '#c1c97d'], glows: [[.7, .18, '#d6efaa', .4], [.15, .8, '#217052', .58]] },
      midnight: { base: '#080d20', line: ['#080d20', '#090c2d', '#030715'], glows: [[.52, .44, '#183a72', .55]] },
    };
    const palette = palettes[selected] || palettes.midnight;
    const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
    palette.line.forEach((color, index) => gradient.addColorStop(index / (palette.line.length - 1), color));
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
    for (const [x, y, color, radius] of palette.glows) {
      const glow = context.createRadialGradient(x * canvas.width, y * canvas.height, 0, x * canvas.width, y * canvas.height, Math.max(canvas.width, canvas.height) * radius);
      glow.addColorStop(0, `${color}d9`);
      glow.addColorStop(1, `${color}00`);
      context.fillStyle = glow;
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
  }
  return canvas.toDataURL('image/png').split(',')[1];
}

function DeviceCard({ icon, title, description, action, actionLabel, busy, actionDisabled = false, children, tone = 'blue' }) {
  return <section className={`dc-card dc-tone-${tone}`}>
    <div className="dc-card-heading"><span className="dc-card-icon"><Icon name={icon} size={20} /></span><div><h3>{title}</h3><p>{description}</p></div></div>
    {children}
    {action && <button className="dc-action" onClick={action} disabled={busy || actionDisabled}>{busy ? <span className="dc-spinner" /> : <Icon name="forward" size={15} />}{busy ? 'Working…' : actionLabel}</button>}
  </section>;
}

export function DeviceCenter({ files, setFiles, settings, showToast, requestConfirm }) {
  const native = Capacitor.isNativePlatform();
  const [device, setDevice] = useState(null);
  const [battery, setBattery] = useState(null);
  const [network, setNetwork] = useState(null);
  const [homeRole, setHomeRole] = useState({ supported: false, isDefault: false });
  const [location, setLocation] = useState(null);
  const [busy, setBusy] = useState({});
  const [brightness, setBrightness] = useState(70);
  const [brightnessOverride, setBrightnessOverride] = useState(false);
  const [volume, setVolume] = useState(null);
  const [orientation, setOrientation] = useState('auto');
  const [immersive, setImmersive] = useState(false);

  const refresh = useCallback(async () => {
    const [deviceResult, batteryResult, networkResult] = await Promise.allSettled([
      Device.getInfo(), Device.getBatteryInfo(), Network.getStatus(),
    ]);
    if (deviceResult.status === 'fulfilled') setDevice(deviceResult.value);
    if (batteryResult.status === 'fulfilled') setBattery(batteryResult.value);
    if (networkResult.status === 'fulfilled') setNetwork(networkResult.value);
    if (native) {
      const [home, phoneVolume, windowBrightness] = await Promise.allSettled([
        DeviceHub.getHomeStatus(), DeviceHub.getMediaVolume(), DeviceHub.getWindowBrightness(),
      ]);
      if (home.status === 'fulfilled') setHomeRole(home.value);
      else setHomeRole({ supported: false, isDefault: false });
      if (phoneVolume.status === 'fulfilled' && Number.isFinite(phoneVolume.value?.value)) setVolume(phoneVolume.value.value);
      if (windowBrightness.status === 'fulfilled' && Number.isFinite(windowBrightness.value?.value)) {
        setBrightness(windowBrightness.value.value);
        setBrightnessOverride(true);
      } else setBrightnessOverride(false);
    }
  }, [native]);

  useEffect(() => {
    refresh();
    let active = true;
    let listener;
    Network.addListener('networkStatusChange', setNetwork).then((handle) => {
      if (active) listener = handle;
      else handle.remove();
    }).catch(() => {});
    const onVisibility = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVisibility);
    const timer = setInterval(() => Device.getBatteryInfo().then(setBattery).catch(() => {}), 60000);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(timer);
      listener?.remove();
      if (native) {
        StatusBar.show().catch(() => {});
        ScreenOrientation.unlock().catch(() => {});
        DeviceHub.resetWindowBrightness().catch(() => {});
      }
    };
  }, [native, refresh]);

  const run = async (key, operation) => {
    if (busy[key]) return;
    setBusy((items) => ({ ...items, [key]: true }));
    try { await operation(); }
    catch (error) { showToast(error?.message || 'This device feature could not be completed.'); }
    finally { setBusy((items) => ({ ...items, [key]: false })); }
  };

  const capturePhoto = () => run('camera', async () => {
    const photo = await Camera.takePhoto({
      quality: 68,
      targetWidth: 1500,
      targetHeight: 1500,
      correctOrientation: true,
      saveToGallery: false,
      includeMetadata: false,
    });
    const dataUrl = await mediaToDataUrl(photo);
    if (!dataUrl) throw new Error('The camera did not return an image. Nothing was saved.');
    const bytes = approximateDataUrlBytes(dataUrl);
    if (bytes > MAX_LOCAL_PHOTO_BYTES) throw new Error('This photo is too large for local app storage. Try a lower camera resolution.');
    const name = `Phone photo ${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`;
    const created = createFile(files, 'pictures', name, dataUrl, 'image');
    if (created.error) throw new Error(created.error);
    created.item.size = bytes;
    setFiles(created.files);
    showToast('Photo saved in the simulator Pictures folder. It was not uploaded.');
  });

  const locateOnce = () => run('location', async () => {
    setLocation(null);
    const position = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 15000, maximumAge: 20000 });
    setLocation(formatLocation(position));
  });

  const setAsHome = () => run('home', async () => {
    if (!native) throw new Error('Install the Android app to request the system Home-app role.');
    const result = await DeviceHub.requestHomeRole();
    if (result?.isDefault) showToast('Win11 Emulator is now the selected Android Home app.');
    else if (result?.openedSettings) showToast('Choose Win11 Emulator in Android Home settings, then return here.');
    else showToast('Home-app choice was not changed. You can try again any time.');
    await refresh();
  });

  const applyPhoneWallpaper = () => run('wallpaper', async () => {
    if (!native) throw new Error('Install the Android app to apply a wallpaper to the phone Home screen.');
    const approved = requestConfirm
      ? await requestConfirm({ title: 'Apply phone wallpaper?', message: 'The current Windows-inspired desktop wallpaper will be set as your Android Home-screen wallpaper. This does not change your default Home app.', confirmText: 'Apply wallpaper', cancelText: 'Keep current' })
      : window.confirm('Apply the current Windows-inspired desktop wallpaper to your Android Home screen?');
    if (!approved) return;
    const pngBase64 = await makeWallpaperPng(settings);
    await DeviceHub.setHomeWallpaper({ pngBase64 });
    showToast('Windows-inspired wallpaper applied to the Android Home screen.');
  });

  const openSettings = (page) => run(`settings-${page}`, async () => {
    if (!native) throw new Error('System settings shortcuts work in the installed Android app.');
    await DeviceHub.openSystemSettings({ page });
  });

  const changeOrientation = (next) => run('orientation', async () => {
    if (!native) throw new Error('Screen-orientation controls are available in the Android app.');
    if (next === 'auto') await ScreenOrientation.unlock();
    else await ScreenOrientation.lock({ orientation: next });
    setOrientation(next);
    showToast(next === 'auto' ? 'Using the phone’s automatic orientation.' : `Screen locked to ${next}.`);
  });

  const toggleImmersive = () => run('immersive', async () => {
    if (!native) throw new Error('Immersive status-bar controls are available in the Android app.');
    if (immersive) await StatusBar.show();
    else await StatusBar.hide();
    setImmersive(!immersive);
  });

  const changeBrightness = (next) => {
    setBrightness(next);
    setBrightnessOverride(true);
    if (!native) return;
    DeviceHub.setWindowBrightness({ value: Math.max(0.05, next / 100) }).catch((error) => showToast(error?.message || 'Could not change app brightness.'));
  };

  const resetBrightness = () => run('brightness-reset', async () => {
    if (!native) return;
    await DeviceHub.resetWindowBrightness();
    setBrightnessOverride(false);
    setBrightness(70);
    showToast('This app now follows Android’s system brightness again.');
  });

  const changeVolume = (next) => {
    setVolume(next);
    if (!native) return;
    DeviceHub.setMediaVolume({ value: next }).catch((error) => showToast(error?.message || 'Could not change media volume.'));
  };

  const sendHaptic = () => run('haptics', async () => {
    await Haptics.impact({ style: ImpactStyle.Medium });
    showToast('Haptic feedback sent to the device.');
  });

  const scheduleNotification = () => run('notification', async () => {
    if (!native) throw new Error('Native local notifications are available in the installed app.');
    const permission = await LocalNotifications.checkPermissions();
    const allowed = permission.display === 'granted' ? permission : await LocalNotifications.requestPermissions();
    if (allowed.display !== 'granted') throw new Error('Notification permission was not granted. You can enable it in Android Settings.');
    await LocalNotifications.createChannel({ id: 'device-center', name: 'Device Center', description: 'Notifications requested by you from Device Center.', importance: 3 });
    await LocalNotifications.schedule({
      notifications: [{
        id: Math.floor(Date.now() % 2000000000),
        title: 'Win11 Emulator',
        body: 'Your device notification test is ready.',
        channelId: 'device-center',
        schedule: { at: new Date(Date.now() + 8000), allowWhileIdle: false },
        isExactNotification: false,
      }],
    });
    showToast('A one-time test notification is scheduled for about eight seconds from now.');
  });

  const shareApp = () => run('share', async () => {
    await Share.share({
      title: 'Win11 Emulator',
      text: 'A Windows 11-inspired desktop simulator for Android. It is not Windows and does not run .exe apps.',
      dialogTitle: 'Share Win11 Emulator',
    });
  });

  const batteryPercent = Number.isFinite(battery?.batteryLevel) ? Math.round(battery.batteryLevel * 100) : null;
  const networkName = network?.connected ? (network.connectionType === 'unknown' ? 'Connected' : network.connectionType[0].toUpperCase() + network.connectionType.slice(1)) : 'Offline';

  return <div className="device-center-app">
    <header className="dc-topbar">
      <div className="dc-brand-mark"><Icon name="windows" size={22} /></div>
      <div className="dc-brand-copy"><span>WIN11 EMULATOR</span><strong>Device Center</strong></div>
      <span className={`dc-platform-tag ${native ? 'native' : ''}`}><i />{native ? 'Android connected' : 'Web preview'}</span>
      <button className="dc-refresh" title="Refresh device status" onClick={() => run('refresh', refresh)} disabled={busy.refresh}><Icon name="refresh" size={17} /></button>
    </header>

    <main className="dc-scroll">
      <section className="dc-hero">
        <div className="dc-hero-copy">
          <span className="dc-eyebrow">YOUR DESKTOP, YOUR DEVICE</span>
          <h1>Make your phone feel like <em>home.</em></h1>
          <p>Bring the Windows-inspired desktop to the Android Home button. You stay in control: Android asks before changing your default launcher.</p>
          <div className="dc-hero-actions">
            <button className="dc-primary" onClick={setAsHome} disabled={!native || busy.home || homeRole.isDefault}>
              <Icon name={homeRole.isDefault ? 'check' : 'home'} size={17} />
              {!native ? 'Install Android app' : homeRole.isDefault ? 'Default Home app' : 'Set as Home app'}
            </button>
            <button className="dc-secondary" onClick={applyPhoneWallpaper} disabled={!native || busy.wallpaper}><Icon name="image" size={16} />{native ? 'Set phone wallpaper' : 'Android only'}</button>
          </div>
          <small className="dc-hero-note">Android may show a system confirmation. You can change the Home app again in Android Settings.</small>
        </div>
        <div className="dc-hero-art" aria-hidden="true"><div className="dc-glow"/><div className="dc-window-preview"><div className="dc-window-bar"><i/><i/><i/></div><div className="dc-window-content"><span className="dc-window-logo"><i/><i/><i/><i/></span><b>Desktop</b><small>{device ? asDeviceLabel(device) : 'Your phone'}</small></div></div></div>
      </section>

      <section className="dc-overview" aria-label="Live device status">
        <article className="dc-status-card"><span className="dc-status-icon battery"><Icon name="battery" size={19} /></span><div><small>BATTERY</small><strong>{batteryPercent === null ? 'Not reported' : `${batteryPercent}%${battery?.isCharging ? ' · Charging' : ''}`}</strong><span>{device?.platform === 'web' ? 'Browser battery API' : 'Live device status'}</span></div></article>
        <article className="dc-status-card"><span className="dc-status-icon network"><Icon name="wifi" size={19} /></span><div><small>NETWORK</small><strong>{networkName}</strong><span>{network?.connectionType === 'cellular' ? 'Mobile data connection' : network?.connectionType === 'wifi' ? 'Wi-Fi connection' : 'Current connection state'}</span></div></article>
        <article className="dc-status-card"><span className="dc-status-icon device"><Icon name="monitor" size={19} /></span><div><small>THIS DEVICE</small><strong>{device ? asDeviceLabel(device) : 'Loading…'}</strong><span>{device?.operatingSystem ? `${device.operatingSystem} ${device.osVersion || ''}` : 'Device details are read locally'}</span></div></article>
      </section>

      <div className="dc-section-heading"><div><span className="dc-eyebrow">REAL DEVICE FEATURES</span><h2>Controls that work with your phone</h2></div><p>Nothing sensitive is requested on launch. Camera, location and notifications ask only when you choose them.</p></div>
      <section className="dc-card-grid">
        <DeviceCard icon="camera" title="Camera" description="Capture one photo with the phone camera. It stays in this app’s local Pictures folder." action={capturePhoto} actionLabel={native ? 'Open camera' : 'Install Android app'} actionDisabled={!native} busy={busy.camera} tone="rose">
          <p className="dc-card-detail">{native ? 'Android asks for camera access only when you capture. No photo is uploaded.' : 'Install the Android app to use the phone camera. The browser preview never opens a device picker here.'}</p>
        </DeviceCard>

        <DeviceCard icon="globe" title="Location · one time" description="Read your current approximate coordinates for this session." action={locateOnce} actionLabel={native ? busy.location ? 'Finding location…' : 'Use my location once' : 'Install Android app'} actionDisabled={!native} busy={busy.location} tone="green">
          {location ? <div className="dc-location-result"><span>Lat <b>{location.latitude}</b></span><span>Long <b>{location.longitude}</b></span><small>Accuracy {location.accuracy} · {location.time}. Not saved.</small></div> : <p className="dc-card-detail">{native ? 'Location is never watched in the background, written to the virtual file system, or sent to a server.' : 'Install the Android app to request one-time approximate phone location.'}</p>}
        </DeviceCard>

        <DeviceCard icon="sun" title="Display & orientation" description="Adjust this app window or rotate the simulator screen." tone="blue">
          <label className="dc-control-label" htmlFor="device-brightness"><span>App-window brightness</span><b>{!native ? 'Android only' : brightnessOverride ? `${brightness}%` : 'System default'}</b></label>
          <input id="device-brightness" className="dc-range" type="range" min="5" max="100" value={brightness} onChange={(event) => changeBrightness(Number(event.target.value))} disabled={!native} />
          {native && brightnessOverride && <button className="dc-inline-action" onClick={resetBrightness} disabled={busy['brightness-reset']}>Reset to system brightness</button>}
          <small className="dc-card-detail">Only changes brightness while this app is open; Android’s system brightness setting is unchanged.</small>
          <div className="dc-control-label dc-orientation-label"><span>Orientation</span><b>{orientation === 'auto' ? 'Auto' : orientation}</b></div>
          <div className="dc-segmented">{[['auto', 'Auto'], ['portrait', 'Portrait'], ['landscape', 'Landscape']].map(([value, label]) => <button key={value} className={orientation === value ? 'active' : ''} onClick={() => changeOrientation(value)} disabled={!native || busy.orientation}>{label}</button>)}</div>
        </DeviceCard>

        <DeviceCard icon="volume" title="Sound & touch" description="Set media volume or send a brief haptic test." tone="violet">
          <label className="dc-control-label" htmlFor="device-volume"><span>Phone media volume</span><b>{volume === null ? 'Android only' : `${volume}%`}</b></label>
          <input id="device-volume" className="dc-range" type="range" min="0" max="100" value={volume ?? 50} onChange={(event) => changeVolume(Number(event.target.value))} disabled={!native || volume === null} />
          <small className="dc-card-detail">Changes Android media volume only. Ringtone and alarm volume remain separate.</small>
          <button className="dc-inline-action" onClick={sendHaptic} disabled={!native || busy.haptics}><Icon name="activity" size={16} />{busy.haptics ? 'Testing…' : native ? 'Test haptic feedback' : 'Haptics · Android only'}</button>
        </DeviceCard>

        <DeviceCard icon="bell" title="Notifications" description="Schedule a one-time local test notification." action={scheduleNotification} actionLabel={native ? 'Schedule test notification' : 'Install Android app'} actionDisabled={!native} busy={busy.notification} tone="amber">
          <p className="dc-card-detail">Android asks for notification permission when you schedule it. The test is local and can be cancelled from the notification shade.</p>
        </DeviceCard>

        <DeviceCard icon="apps" title="Android settings" description="Open system panels for controls that Android reserves for the user." tone="slate">
          <div className="dc-settings-actions">
            <button onClick={() => openSettings('wifi')} disabled={!native || busy['settings-wifi']}><Icon name="wifi" size={16} />Wi-Fi & internet</button>
            <button onClick={() => openSettings('bluetooth')} disabled={!native || busy['settings-bluetooth']}><Icon name="bluetooth" size={16} />Bluetooth</button>
            <button onClick={() => openSettings('display')} disabled={!native || busy['settings-display']}><Icon name="sun" size={16} />Display settings</button>
            <button onClick={() => openSettings('location')} disabled={!native || busy['settings-location']}><Icon name="globe" size={16} />Location services</button>
            <button onClick={() => openSettings('apps')} disabled={!native || busy['settings-apps']}><Icon name="lock" size={16} />App permissions</button>
          </div>
          <small className="dc-card-detail">Android does not allow regular apps to silently toggle Wi-Fi or Bluetooth. These shortcuts open the system UI.</small>
        </DeviceCard>
      </section>

      <section className="dc-bottom-tools">
        <div><span className="dc-bottom-icon"><Icon name="expand" size={18} /></span><div><strong>Immersive desktop</strong><small>{immersive ? 'Android status bar is hidden for this app.' : 'Hide or restore the Android status bar while using the desktop.'}</small></div></div>
        <button className={`dc-switch ${immersive ? 'on' : ''}`} role="switch" aria-checked={immersive} aria-label="Immersive desktop" onClick={toggleImmersive} disabled={!native || busy.immersive}><i /></button>
      </section>
      <div className="dc-footer-note"><Icon name="shield" size={15} /><span>Device features are opt-in and handled on your phone. This app is a simulator—not Windows—and it does not run Windows programs.</span><button onClick={shareApp} disabled={busy.share}><Icon name="share" size={15} />Share</button></div>
    </main>
  </div>;
}
