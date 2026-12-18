import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '../lib/icons.jsx';

function normalizeAddress(raw) {
  const text = raw.trim();
  if (!text) return '';
  if (/^(https?:\/\/|about:|winsearch:)/i.test(text)) return text;
  if (/^([\w-]+\.)+[a-z]{2,}(\/.*)?$/i.test(text)) return `https://${text}`;
  return `winsearch:${encodeURIComponent(text)}`;
}
function getLabel(url) {
  if (!url || url === 'edge://newtab') return 'New tab';
  if (url.startsWith('winsearch:')) return decodeURIComponent(url.slice('winsearch:'.length));
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return 'New tab'; }
}

export function Browser() {
  const [tabs, setTabs] = useState([{ id: 'tab-1', url: 'edge://newtab', history: ['edge://newtab'], index: 0 }]);
  const [activeId, setActiveId] = useState('tab-1');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const active = tabs.find((tab) => tab.id === activeId) || tabs[0];
  useEffect(() => { setAddress(active?.url === 'edge://newtab' ? '' : active?.url || ''); }, [activeId, active?.url]);
  const navigate = (target) => {
    const url = normalizeAddress(target);
    if (!url) return;
    setLoading(true);
    setTabs((current) => current.map((tab) => tab.id === activeId ? { ...tab, url, history: [...tab.history.slice(0, tab.index + 1), url], index: tab.index + 1 } : tab));
    setAddress(url.startsWith('winsearch:') ? decodeURIComponent(url.slice(10)) : url);
    setTimeout(() => setLoading(false), 450);
  };
  const goTo = (url) => {
    setTabs((current) => current.map((tab) => tab.id === activeId ? { ...tab, url, history: [...tab.history.slice(0, tab.index + 1), url], index: tab.index + 1 } : tab));
    setAddress(url === 'edge://newtab' ? '' : url); setLoading(true); setTimeout(() => setLoading(false), 350);
  };
  const back = () => setTabs((current) => current.map((tab) => tab.id === activeId && tab.index > 0 ? { ...tab, index: tab.index - 1, url: tab.history[tab.index - 1] } : tab));
  const forward = () => setTabs((current) => current.map((tab) => tab.id === activeId && tab.index < tab.history.length - 1 ? { ...tab, index: tab.index + 1, url: tab.history[tab.index + 1] } : tab));
  const refresh = () => { setLoading(true); setTimeout(() => setLoading(false), 450); };
  const newTab = () => { const id = `tab-${Date.now()}`; setTabs((current) => [...current, { id, url: 'edge://newtab', history: ['edge://newtab'], index: 0 }]); setActiveId(id); };
  const closeTab = (id) => { if (tabs.length === 1) { setTabs([{ id, url: 'edge://newtab', history: ['edge://newtab'], index: 0 }]); return; } const index = tabs.findIndex((tab) => tab.id === id); const next = tabs.filter((tab) => tab.id !== id); setTabs(next); if (activeId === id) setActiveId(next[Math.max(0, index - 1)].id); };
  const submit = (e) => { e.preventDefault(); navigate(address); };
  const url = active?.url || 'edge://newtab';
  const isSearch = url.startsWith('winsearch:');
  const isExternal = /^https?:\/\//.test(url);
  const query = isSearch ? decodeURIComponent(url.slice('winsearch:'.length)) : '';
  const quickLinks = [
    { title: 'Outlook', url: 'https://outlook.live.com', color: '#0078d4', symbol: 'O' },
    { title: 'Microsoft 365', url: 'https://www.microsoft365.com', color: '#d83b01', symbol: 'M' },
    { title: 'Wikipedia', url: 'https://www.wikipedia.org', color: '#595959', symbol: 'W' },
    { title: 'Maps', url: 'https://maps.google.com', color: '#34a853', symbol: '⌖' },
  ];

  return <div className="browser-app">
    <div className="browser-tabs">{tabs.map((tab) => <div key={tab.id} className={`browser-tab ${activeId === tab.id ? 'active' : ''}`} onClick={() => setActiveId(tab.id)}><span className="browser-favicon"><Icon name={tab.url.startsWith('winsearch:') ? 'search' : tab.url.startsWith('https') ? 'globe' : 'edge'} size={13} color="var(--accent)" /></span><span className="tab-title">{getLabel(tab.url)}</span><button className="tab-x" title="Close tab" onClick={(e) => { e.stopPropagation(); closeTab(tab.id); }}><Icon name="close" size={12} /></button></div>)}<button className="browser-newtab" onClick={newTab} title="New tab"><Icon name="plus" size={15} /></button><div className="browser-tab-spacer" /></div>
    <div className="browser-toolbar">
      <button className="tbtn2 icon-only" onClick={back} disabled={active?.index === 0} title="Back"><Icon name="back" size={17} /></button><button className="tbtn2 icon-only" onClick={forward} disabled={active?.index >= active?.history?.length - 1} title="Forward"><Icon name="forward" size={17} /></button><button className="tbtn2 icon-only" onClick={refresh} title="Refresh"><Icon name="refresh" size={16} /></button>
      <form className="browser-address" onSubmit={submit}><Icon name={isExternal ? 'lock' : 'search'} size={14} color={isExternal ? '#168a58' : 'var(--win-text-2)'} /><input ref={inputRef} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Search or enter web address" onFocus={(e) => e.target.select()} /><button type="submit" aria-label="Go"><Icon name="forward" size={15} /></button></form>
      <button className="tbtn2 icon-only browser-fav" title="Favorites" onClick={() => goTo('edge://newtab')}><Icon name="star" size={16} /></button><button className="tbtn2 icon-only" title="New tab" onClick={newTab}><Icon name="plus" size={16} /></button>
    </div>
    {loading && <div className="browser-progress"><span /></div>}
    {url === 'edge://newtab' ? <div className="browser-page newtab-page">
      <div className="newtab-top"><span className="edge-wordmark"><Icon name="edge" size={25} color="#22b9c5"/> Microsoft Edge</span><div className="newtab-cloud"><Icon name="sunCloud" size={20} color="#eabf4a"/> 23° · Addis Ababa</div></div>
      <div className="newtab-main"><div className="newtab-hero"><div className="newtab-emblem"><Icon name="edge" size={48} color="#31c5c7" /></div><h1>What would you like to explore?</h1><p>Search the web or enter a web address.</p>
        <form className="newtab-search" onSubmit={submit}><Icon name="search" size={19} color="var(--accent)"/><input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Search the web"/><button type="submit"><Icon name="forward" size={17}/></button></form>
        <div className="favorite-grid">{quickLinks.map((link) => <button className="favorite-tile" key={link.title} onClick={() => goTo(link.url)}><span style={{ background: link.color }}>{link.symbol}</span><small>{link.title}</small></button>)}<button className="favorite-tile add-favorite" onClick={() => setAddress('')}><span><Icon name="plus" size={17}/></span><small>Add shortcut</small></button></div>
      </div><div className="newtab-bottom"><div className="news-card"><div className="news-icon"><Icon name="sunCloud" size={25} color="#e3a436"/></div><div><strong>A clear space for your work</strong><p>Your local apps and files are ready, even when you're offline.</p></div></div><div className="browser-disclaimer">A lightweight browser simulation. Some websites may not allow embedding.</div></div></div>
    </div> : isSearch ? <div className="browser-page search-page">
      <div className="search-results-top"><div className="bing-mark">b</div><form className="search-results-input" onSubmit={submit}><input value={address} onChange={(e) => setAddress(e.target.value)} /><button><Icon name="search" size={16}/></button></form></div>
      <div className="search-result-count">Search results for <strong>{query}</strong> · Offline preview</div>
      <div className="search-result-list">
        <div className="search-web-result"><small>win11.local · Help</small><button onClick={() => goTo('edge://newtab')}>Explore the Win11 Emulator desktop</button><p>Learn how to open apps, manage local files, change your wallpaper, and use the simulated terminal.</p></div>
        <div className="search-web-result"><small>support.microsoft.com</small><button onClick={() => goTo('https://support.microsoft.com')}>Windows support and learning</button><p>Find guides and support for Microsoft Windows. This simulator is separate from a Windows installation.</p></div>
        <div className="search-web-result"><small>en.wikipedia.org</small><button onClick={() => goTo('https://www.wikipedia.org')}>Wikipedia — The Free Encyclopedia</button><p>Browse an encyclopedia of articles and references. Open the page in your browser to view the live website.</p></div>
        <div className="web-search-footer"><p>For live search results, open your search in the device browser.</p><a href={`https://www.bing.com/search?q=${encodeURIComponent(query)}`} target="_blank" rel="noreferrer">Search the web for “{query}” <Icon name="open" size={14}/></a></div>
      </div>
    </div> : isExternal ? <div className="browser-page website-page">
      <div className="website-page-toolbar"><span><Icon name="lock" size={14} color="#168a58"/> Secure connection</span><a className="btn primary" href={url} target="_blank" rel="noreferrer">Open live website <Icon name="open" size={14}/></a></div>
      <iframe className="browser-frame" title="Website preview" src={url} sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" />
      <div className="website-fallback"><Icon name="globe" size={22}/><div><strong>Viewing {getLabel(url)}</strong><small>If this website blocks previews, use “Open live website” above.</small></div></div>
    </div> : <div className="browser-page"><div className="empty-state"><Icon name="globe" size={36}/><span>Page unavailable</span><small>This address isn't available in the offline preview.</small><button className="btn" onClick={() => goTo('edge://newtab')}>Go to new tab</button></div></div>}
    <div className="browser-status"><Icon name={isExternal ? 'lock' : 'info'} size={13} color={isExternal ? '#168a58' : 'var(--win-text-2)'}/><span>{isExternal ? `Secure · ${getLabel(url)}` : 'Ready · Offline-friendly browser simulation'}</span><span className="status-spacer"/><button onClick={() => window.open(isExternal ? url : `https://www.bing.com/search?q=${encodeURIComponent(query || address)}`, '_blank', 'noopener,noreferrer')}>Open in browser <Icon name="open" size={12}/></button></div>
  </div>;
}
