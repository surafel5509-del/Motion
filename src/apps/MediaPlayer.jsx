import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '../lib/icons.jsx';

const coverGradients = [
  'linear-gradient(145deg,#1789cb,#28236e 58%,#13152b)',
  'linear-gradient(145deg,#d66a4d,#823c71 58%,#251d45)',
  'linear-gradient(145deg,#168978,#1d4e71 58%,#111d3b)',
  'linear-gradient(145deg,#8d6cc8,#4f56a7 58%,#1d2548)',
  'linear-gradient(145deg,#da9f3f,#b95152 58%,#342241)',
];
function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}
function fileKind(file) {
  if (file.type.startsWith('audio/')) return 'audio';
  if (file.type.startsWith('video/')) return 'video';
  if (/\.(mp3|m4a|aac|wav|ogg|opus|flac|wma)$/i.test(file.name)) return 'audio';
  if (/\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name)) return 'video';
  return null;
}

export function MediaPlayer({ showToast }) {
  const [tracks, setTracks] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.78);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [filter, setFilter] = useState('all');
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);
  const mediaRef = useRef(null);
  const tracksRef = useRef(tracks);
  const pendingPlay = useRef(false);
  tracksRef.current = tracks;
  const activeIndex = tracks.findIndex((track) => track.id === activeId);
  const activeTrack = activeIndex >= 0 ? tracks[activeIndex] : null;
  const visibleTracks = tracks.filter((track) => filter === 'all' || track.kind === filter);

  useEffect(() => () => {
    tracksRef.current.forEach((track) => URL.revokeObjectURL(track.url));
  }, []);

  useEffect(() => {
    const element = mediaRef.current;
    if (!element || !activeId) return undefined;
    setCurrentTime(0);
    setDuration(0);
    const playWhenReady = () => {
      if (!pendingPlay.current) return;
      pendingPlay.current = false;
      element.play().catch(() => { setPlaying(false); showToast('This media file could not be played by the browser.'); });
    };
    if (pendingPlay.current && element.readyState >= 2) playWhenReady();
    else if (pendingPlay.current) element.addEventListener('canplay', playWhenReady, { once: true });
    return () => element.removeEventListener('canplay', playWhenReady);
  }, [activeId, showToast]);

  useEffect(() => {
    const element = mediaRef.current;
    if (!element) return;
    element.volume = muted ? 0 : volume;
    element.loop = repeat;
    element.playbackRate = speed;
  }, [activeId, muted, repeat, speed, volume]);

  const addFiles = (fileList) => {
    const added = [];
    for (const file of Array.from(fileList || [])) {
      const kind = fileKind(file);
      if (!kind) continue;
      if (file.size > 700 * 1024 * 1024) { showToast(`${file.name} is too large for this local player.`); continue; }
      const duplicate = tracksRef.current.some((track) => track.name === file.name && track.size === file.size && track.lastModified === file.lastModified);
      if (duplicate || added.some((track) => track.name === file.name && track.size === file.size)) continue;
      added.push({ id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, name: file.name, kind, size: file.size, lastModified: file.lastModified, file, url: URL.createObjectURL(file), duration: 0 });
    }
    if (!added.length) {
      if (fileList?.length) showToast('Choose a supported local audio or video file.');
      return;
    }
    setTracks((current) => [...current, ...added]);
    if (!activeId) { pendingPlay.current = false; setActiveId(added[0].id); }
    showToast(`${added.length} local ${added.length === 1 ? 'file' : 'files'} added to this session’s playlist.`);
  };

  const chooseTrack = (track, autoPlay = true) => {
    if (!track) return;
    if (track.id === activeId) {
      if (autoPlay && mediaRef.current?.paused) mediaRef.current.play().then(() => setPlaying(true)).catch(() => { setPlaying(false); showToast('Playback could not start for this file.'); });
      return;
    }
    pendingPlay.current = autoPlay;
    setActiveId(track.id);
    setPlaying(autoPlay);
  };
  const advance = (direction = 1) => {
    if (!tracks.length) return;
    if (shuffle && tracks.length > 1) {
      let next = activeIndex;
      while (next === activeIndex) next = Math.floor(Math.random() * tracks.length);
      chooseTrack(tracks[next]);
    } else {
      chooseTrack(tracks[(Math.max(0, activeIndex) + direction + tracks.length) % tracks.length]);
    }
  };
  const togglePlayback = () => {
    const element = mediaRef.current;
    if (!activeTrack || !element) { inputRef.current?.click(); return; }
    if (element.paused) {
      element.play().then(() => setPlaying(true)).catch(() => { setPlaying(false); showToast('Playback could not start for this file.'); });
    } else element.pause();
  };
  const removeTrack = (track) => {
    URL.revokeObjectURL(track.url);
    const next = tracks.filter((item) => item.id !== track.id);
    setTracks(next);
    if (track.id === activeId) {
      const replacement = next[Math.min(Math.max(activeIndex, 0), next.length - 1)];
      pendingPlay.current = false;
      setActiveId(replacement?.id || null);
      setPlaying(false);
    }
  };
  const onEnded = () => {
    setPlaying(false);
    if (!repeat && tracks.length > 1) advance(1);
  };
  const onKeyDown = (event) => {
    if (event.target.closest('button,input,select,textarea')) return;
    if (event.code === 'Space') { event.preventDefault(); togglePlayback(); }
    if (event.key === 'ArrowRight' && mediaRef.current) mediaRef.current.currentTime = Math.min(duration, currentTime + 5);
    if (event.key === 'ArrowLeft' && mediaRef.current) mediaRef.current.currentTime = Math.max(0, currentTime - 5);
  };
  const updateDuration = (event) => {
    const value = event.currentTarget.duration;
    setDuration(Number.isFinite(value) ? value : 0);
    if (activeTrack && Number.isFinite(value)) setTracks((current) => current.map((track) => track.id === activeTrack.id ? { ...track, duration: value } : track));
  };
  const handleDrop = (event) => {
    event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files);
  };

  return <div className={`media-player ${dragging ? 'dragging' : ''}`} onKeyDown={onKeyDown} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={(event) => { if (event.currentTarget === event.target) setDragging(false); }} onDrop={handleDrop}>
    <input ref={inputRef} className="media-file-input" type="file" accept="audio/*,video/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac,.mp4,.webm,.mov,.m4v" multiple onChange={(event) => { addFiles(event.target.files); event.target.value = ''; }} />
    <header className="media-topbar"><div className="media-app-mark"><Icon name="play" size={17} /></div><div className="media-brand"><strong>Media Player</strong><small>LOCAL PLAYBACK · NO UPLOADS</small></div><button className="media-add" onClick={() => inputRef.current?.click()}><Icon name="plus" size={16} /><span>Add files</span></button></header>
    <div className="media-layout">
      <main className="media-main">
        <section className="media-stage">
          {activeTrack?.kind === 'video' ? <video key={activeTrack.id} ref={mediaRef} className="media-video" src={activeTrack.url} controls playsInline preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)} onLoadedMetadata={updateDuration} onEnded={onEnded} onError={() => { setPlaying(false); showToast('This video format is not supported by the device browser.'); }} /> : <>
            {activeTrack && <audio key={activeTrack.id} ref={mediaRef} src={activeTrack.url} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)} onLoadedMetadata={updateDuration} onEnded={onEnded} onError={() => { setPlaying(false); showToast('This audio format is not supported by the device browser.'); }} />}
            {activeTrack ? <div className="media-now-playing"><div className="media-cover" style={{ background: coverGradients[Math.max(0, tracks.indexOf(activeTrack)) % coverGradients.length] }}><span><Icon name="music" size={44} /></span><i /><i /><i /></div><div className="media-track-info"><span className="media-kicker">{playing ? 'NOW PLAYING' : 'READY TO PLAY'} · {activeTrack.kind.toUpperCase()}</span><h1>{activeTrack.name.replace(/\.[^.]+$/, '')}</h1><p>{activeTrack.name} · {formatTime(duration)}</p><div className={`media-waveform ${playing ? 'is-playing' : ''}`} aria-hidden="true">{Array.from({ length: 48 }, (_, index) => <i key={index} style={{ '--bar': `${15 + ((index * 37 + index * index * 13) % 80)}%`, '--delay': `${(index % 9) * 70}ms` }} />)}</div></div></div> : <div className="media-empty-state"><div className="media-empty-art"><Icon name="music" size={36} /></div><span className="media-kicker">YOUR OFFLINE LIBRARY</span><h1>Sound, on your terms.</h1><p>Open local audio or video files. Your playlist stays in this session and nothing is uploaded.</p><button className="media-empty-button" onClick={() => inputRef.current?.click()}><Icon name="plus" size={16} />Choose media files</button><small>MP3 · WAV · FLAC · MP4 · WEBM and browser-supported formats</small></div>}
          </>}
        </section>
        <section className="media-controls" aria-label="Playback controls">
          <div className="media-progress"><span>{formatTime(currentTime)}</span><input aria-label="Playback position" type="range" min="0" max={Math.max(1, duration)} step="0.1" value={Math.min(currentTime, duration || 0)} onChange={(event) => { const value = Number(event.target.value); setCurrentTime(value); if (mediaRef.current) mediaRef.current.currentTime = value; }} disabled={!activeTrack || !duration} /><span>{formatTime(duration)}</span></div>
          <div className="media-control-row"><div className="media-side-controls"><button className={shuffle ? 'selected' : ''} title="Shuffle" aria-label="Shuffle" aria-pressed={shuffle} onClick={() => setShuffle(!shuffle)}><Icon name="shuffle" size={17} /></button><button className={repeat ? 'selected' : ''} title="Repeat current track" aria-label="Repeat current track" aria-pressed={repeat} onClick={() => setRepeat(!repeat)}><Icon name="repeat" size={17} /></button></div><div className="media-transport"><button title="Previous track" aria-label="Previous track" onClick={() => advance(-1)} disabled={!tracks.length}><Icon name="skipBack" size={20} /></button><button className="media-play-button" title={playing ? 'Pause' : 'Play'} aria-label={playing ? 'Pause' : 'Play'} onClick={togglePlayback}><Icon name={playing ? 'pause' : 'play'} size={18} /></button><button title="Next track" aria-label="Next track" onClick={() => advance(1)} disabled={!tracks.length}><Icon name="skipForward" size={20} /></button></div><div className="media-volume"><button title={muted ? 'Unmute' : 'Mute'} aria-label={muted ? 'Unmute' : 'Mute'} onClick={() => setMuted(!muted)}><Icon name={muted || volume === 0 ? 'volumeOff' : 'volume'} size={17} /></button><input aria-label="Volume" type="range" min="0" max="1" step="0.01" value={muted ? 0 : volume} onChange={(event) => { setVolume(Number(event.target.value)); setMuted(false); if (mediaRef.current) mediaRef.current.volume = Number(event.target.value); }} /></div></div>
        </section>
      </main>
      <aside className="media-library"><div className="media-library-head"><div><span className="media-kicker">THIS SESSION</span><h2>Library</h2></div><button title="Add media" aria-label="Add media" onClick={() => inputRef.current?.click()}><Icon name="plus" size={17} /></button></div><div className="media-filter">{[['all', 'All'], ['audio', 'Audio'], ['video', 'Video']].map(([id, label]) => <button key={id} className={filter === id ? 'active' : ''} onClick={() => setFilter(id)}>{label}{id === 'all' && <small>{tracks.length}</small>}</button>)}</div>
        {visibleTracks.length ? <div className="media-queue">{visibleTracks.map((track) => <button key={track.id} className={`media-queue-item ${track.id === activeId ? 'active' : ''}`} onClick={() => chooseTrack(track)}><span className={`media-queue-art art-${tracks.indexOf(track) % 5}`}><Icon name={track.kind === 'video' ? 'monitor' : 'music'} size={17} /></span><span className="media-queue-copy"><strong>{track.name.replace(/\.[^.]+$/, '')}</strong><small>{track.kind === 'video' ? 'Video' : 'Audio'}{track.duration ? ` · ${formatTime(track.duration)}` : ''}</small></span>{track.id === activeId && playing ? <span className="media-equalizer"><i /><i /><i /></span> : <span className="media-queue-play"><Icon name="play" size={13} /></span>}<span className="media-track-size">{(track.size / (1024 * 1024)).toFixed(track.size > 1024 * 1024 ? 1 : 2)} MB</span><span role="button" tabIndex={0} className="media-remove" title="Remove from queue" aria-label={`Remove ${track.name}`} onClick={(event) => { event.stopPropagation(); removeTrack(track); }} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); removeTrack(track); } }}><Icon name="close" size={13} /></span></button>)}</div> : <div className="media-library-empty"><Icon name="headphones" size={26} /><strong>No media yet</strong><span>Add files or drop them here. Playback is offline and session-only.</span></div>}
        <div className="media-library-foot"><Icon name="shield" size={14} /><span>Files are played from your device. The playlist clears when this window closes.</span></div>
      </aside>
    </div>
    <footer className="media-footer"><span><i className={playing ? 'live' : ''} />{playing ? 'Playing locally' : 'Ready'}</span><span>{tracks.length} {tracks.length === 1 ? 'item' : 'items'}</span><div className="media-speed"><label htmlFor="media-speed">Speed</label><select id="media-speed" value={speed} onChange={(event) => { const value = Number(event.target.value); setSpeed(value); if (mediaRef.current) mediaRef.current.playbackRate = value; }}><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></div></footer>
  </div>;
}
