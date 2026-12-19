import React, { useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Camera, MediaTypeSelection } from '@capacitor/camera';
import { Icon, AppIcon } from '../lib/icons.jsx';
import { approximateDataUrlBytes, mediaToDataUrl } from '../lib/media.js';
import { createFile, findNode, isImage, moveToRecycle } from '../lib/store.js';

export function Photos({ files, setFiles, args, showToast, requestDialog, setSettings, settings }) {
  const [selected, setSelected] = useState(args?.fileId || null);
  const [view, setView] = useState(selected ? 'viewer' : 'collection');
  const [collection, setCollection] = useState('All photos');
  const [sort, setSort] = useState('newest');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [nativeBusy, setNativeBusy] = useState(false);
  const native = Capacitor.isNativePlatform();
  const fileInput = React.useRef(null);
  const pictures = useMemo(() => files.filter((item) => item.type !== 'folder' && !item.deleted && isImage(item) && (collection === 'All photos' || item.parentId === 'pictures')), [files, collection]);
  const sorted = [...pictures].sort((a, b) => sort === 'newest' ? new Date(b.modifiedAt) - new Date(a.modifiedAt) : a.name.localeCompare(b.name));
  const photo = files.find((item) => item.id === selected);
  const open = (item) => { setSelected(item.id); setView('viewer'); };
  const move = (dir) => { const index = sorted.findIndex((item) => item.id === selected); const next = (index + dir + sorted.length) % sorted.length; if (sorted[next]) setSelected(sorted[next].id); };
  const upload = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    if (!file.type.startsWith('image/')) { showToast('Choose an image file.'); e.target.value = ''; return; }
    if (file.size > 2.5 * 1024 * 1024) { showToast('Images must be smaller than 2.5 MB for local storage.'); e.target.value = ''; return; }
    const content = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); });
    const result = createFile(files, 'pictures', file.name, content, 'image');
    if (result.error) showToast(result.error); else { result.item.size = file.size; setFiles(result.files); setSelected(result.item.id); setView('viewer'); showToast(`${file.name} added to Pictures.`); }
    e.target.value = '';
  };
  const importFromPhone = async (source) => {
    if (nativeBusy) return;
    if (!native) { showToast('Install the Android app to use the phone camera or Android photo picker.'); return; }
    setNativeBusy(true);
    try {
      let media;
      if (source === 'camera') {
        media = await Camera.takePhoto({ quality: 68, targetWidth: 1500, targetHeight: 1500, correctOrientation: true, saveToGallery: false, includeMetadata: false });
      } else {
        const picked = await Camera.chooseFromGallery({ mediaType: MediaTypeSelection.Photo, allowMultipleSelection: false, quality: 72, targetWidth: 1500, targetHeight: 1500, includeMetadata: false });
        media = picked.results?.[0];
      }
      if (!media) return;
      const content = await mediaToDataUrl(media);
      if (!content) throw new Error('The device did not return a usable photo.');
      const size = approximateDataUrlBytes(content);
      if (size > 2.5 * 1024 * 1024) throw new Error('Images must be smaller than 2.5 MB for local simulator storage.');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const name = `${source === 'camera' ? 'Phone photo' : 'Imported photo'} ${stamp}.jpg`;
      const result = createFile(files, 'pictures', name, content, 'image');
      if (result.error) throw new Error(result.error);
      result.item.size = size;
      setFiles(result.files); setSelected(result.item.id); setView('viewer');
      showToast(`${name} added to the local Pictures folder. It was not uploaded.`);
    } catch (error) {
      if (!/cancel|dismiss/i.test(error?.message || '')) showToast(error?.message || 'Could not import a photo from this device.');
    } finally { setNativeBusy(false); }
  };
  const setAsWallpaper = () => { if (!photo?.content || !setSettings) return showToast('This image cannot be used as wallpaper.'); setSettings((current) => ({ ...current, wallpaper: 'custom', customWallpaper: photo.content })); showToast('Desktop background updated.'); };
  const remove = () => {
    if (!photo) return;
    setFiles(moveToRecycle(files, photo.id).files); setSelected(null); setView('collection'); setConfirmDelete(false); showToast('Photo moved to Recycle Bin.');
  };
  return <div className="photos-app">
    <div className="photos-sidebar"><div className="photos-brand"><span className="photos-brand-icon"><Icon name="photos" size={19} color="#438ad2"/></span><strong>Photos</strong></div><button className={`photos-nav ${collection === 'All photos' ? 'active' : ''}`} onClick={() => { setCollection('All photos'); setView('collection'); setSelected(null); }}><Icon name="image" size={17}/>All photos</button><button className={`photos-nav ${collection === 'Pictures' ? 'active' : ''}`} onClick={() => { setCollection('Pictures'); setView('collection'); setSelected(null); }}><Icon name="folder" size={17}/>Pictures</button><button className="photos-nav" onClick={() => setSort(sort === 'newest' ? 'name' : 'newest')}><Icon name="list" size={17}/>Sort: {sort === 'newest' ? 'Newest' : 'Name'}</button><div className="photos-side-spacer"/><div className="photos-upload-tip"><Icon name="camera" size={19}/><span>Import a photo from this device.</span><button className="btn" onClick={() => fileInput.current?.click()}>Import</button></div></div>
    <main className="photos-main">
      <div className="photos-toolbar"><div className="photos-head"><h2>{view === 'viewer' ? 'Photo viewer' : collection}</h2><span>{view === 'viewer' && photo ? photo.name : `${sorted.length} items`}</span></div><div className="photos-actions"><button className="tbtn2" aria-label={native ? 'Open device camera' : 'Install the Android app to use the camera'} title={native ? 'Open device camera' : 'Install the Android app to use the camera'} onClick={() => importFromPhone('camera')} disabled={!native || nativeBusy}><Icon name="camera" size={16}/><span>Camera</span></button><button className="tbtn2" aria-label={native ? 'Choose device photo' : 'Install the Android app to use the phone photo picker'} title={native ? 'Choose device photo' : 'Install the Android app to use the phone photo picker'} onClick={() => importFromPhone('gallery')} disabled={!native || nativeBusy}><Icon name="image" size={16}/><span>{native ? 'From phone' : 'Phone'}</span></button><button className="tbtn2" aria-label="Import image file" title="Import image file" onClick={() => fileInput.current?.click()}><Icon name="plus" size={16}/><span>Import file</span></button>{view === 'viewer' && photo && <><button className="tbtn2" onClick={setAsWallpaper}><Icon name="monitor" size={16}/>Set as wallpaper</button><button className="tbtn2 icon-only" title="Delete" onClick={() => setConfirmDelete(true)}><Icon name="trash" size={16}/></button></>}</div></div>
      <input ref={fileInput} type="file" accept="image/*" className="hidden-file-input" onChange={upload}/>
      {view === 'viewer' && photo ? <div className="photo-viewer-pane"><button className="photo-back" onClick={() => setView('collection')}><Icon name="back" size={17}/>All photos</button><button className="photo-nav prev" onClick={() => move(-1)} aria-label="Previous photo"><Icon name="back" size={20}/></button><div className="photo-preview"><img src={photo.content} alt={photo.name} /></div><button className="photo-nav next" onClick={() => move(1)} aria-label="Next photo"><Icon name="forward" size={20}/></button><div className="photo-info-bar"><span>{photo.name}</span><span>{photo.type === 'image' ? 'Image' : 'Photo'} · {new Date(photo.modifiedAt).toLocaleDateString()}</span><span className="status-spacer"/><button className="tbtn2" onClick={() => setAsWallpaper()}><Icon name="monitor" size={15}/>Background</button></div></div> : sorted.length ? <div className="photos-collection"><div className="photos-date-heading">Your pictures</div><div className="photo-grid">{sorted.map((item) => <button key={item.id} className="photo-card" onClick={() => open(item)}><div className="photo-thumb-wrap"><img src={item.content} alt="" loading="lazy"/></div><span>{item.name}</span><small>{new Date(item.modifiedAt).toLocaleDateString()}</small></button>)}</div></div> : <div className="empty-state"><Icon name="photos" size={44}/><strong>No photos yet</strong><span>Import an image from your device to see it here.</span><button className="btn primary" onClick={() => fileInput.current?.click()}><Icon name="plus" size={15}/>Import photos</button></div>}
      {confirmDelete && <div className="photo-delete-confirm"><div className="card"><Icon name="trash" size={20} color="#e81123"/><strong>Move this photo to Recycle Bin?</strong><span>You can restore it later.</span><button className="btn danger" onClick={remove}>Move to Recycle Bin</button><button className="btn" onClick={() => setConfirmDelete(false)}>Cancel</button></div></div>}
    </main>
  </div>;
}
