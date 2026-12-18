import React, { useEffect, useState } from 'react';
import { Icon, AppIcon } from '../lib/icons.jsx';
import { APPS, APP_BY_ID } from '../lib/constants.js';

const TABS = ['Processes', 'Performance', 'Users', 'Details', 'Services'];
const systemRows = [
  { name: 'Desktop Window Manager', memory: 46, cpu: 1.2, type: 'System process', icon: 'windows' },
  { name: 'Local file system', memory: 22, cpu: .3, type: 'Background process', icon: 'explorer' },
  { name: 'Win11 Shell', memory: 68, cpu: 1.6, type: 'System process', icon: 'windows' },
];

export function TaskManager({ windows = [], focusedId, closeWindowById, showToast }) {
  const [tab, setTab] = useState('Processes');
  const [cpu, setCpu] = useState(9);
  const [memory, setMemory] = useState(38);
  const [sort, setSort] = useState('Name');
  const running = windows.filter((win) => win.appId !== 'taskmgr');
  const activeCount = running.length;
  useEffect(() => {
    const timer = setInterval(() => { setCpu(Math.max(1, Math.min(26, Math.round(7 + Math.random() * 9)))); setMemory(Math.max(28, Math.min(72, 34 + activeCount * 4 + Math.round(Math.random() * 5)))); }, 1800);
    return () => clearInterval(timer);
  }, [activeCount]);
  const kill = (win) => { closeWindowById?.(win.id); showToast(`${APP_BY_ID[win.appId]?.name || 'App'} closed.`); };
  const appGroups = APPS.map((app) => ({ app, windows: running.filter((win) => win.appId === app.id) })).filter((group) => group.windows.length);
  const processRows = [...appGroups.flatMap(({ app, windows: group }) => group.map((win) => ({ name: app.name, type: 'App', appId: app.id, win, cpu: (1 + Math.random() * 5).toFixed(1), memory: 36 + (app.id.length * 4) }))), ...systemRows.map((row) => ({ ...row, appId: row.icon }))];
  const metricCell = (value, max = 100) => <div className="tm-metric"><span>{value}%</span><div className="tm-bar"><div style={{ width: `${Math.min(value, max)}%` }}/></div></div>;
  return <div className="taskmgr-app">
    <aside className="tm-sidebar"><div className="tm-brand"><span className="tm-brand-icon"><Icon name="task" size={20} color="var(--accent)"/></span><strong>Task Manager</strong></div>
      <div className="tm-nav">{TABS.map((item, index) => <button key={item} className={`tm-nav-btn ${tab === item ? 'active' : ''}`} onClick={() => setTab(item)}><Icon name={['list', 'activity', 'user', 'info', 'settings'][index]} size={17}/><span>{item}</span></button>)}</div>
      <div className="tm-sidebar-bottom"><div className="tm-user"><span className="avatar">A</span><div><strong>Alex</strong><small>Local user</small></div></div></div>
    </aside>
    <main className="tm-main">
      <div className="tm-titlebar"><h2>{tab}</h2><div className="tm-toolbar"><button className="tbtn2" onClick={() => showToast('Run new task is not available in this simulator.')}><Icon name="plus" size={16}/>Run new task</button><button className="tbtn2" onClick={() => showToast('More task manager options.')}>⋯</button></div></div>
      {tab === 'Processes' && <>
        <div className="tm-summary">{[['CPU', `${cpu}%`, '#246fbe'], ['Memory', `${memory}%`, '#7a4bc2'], ['Disk', '2%', '#328b73'], ['Network', '0%', '#d09628']].map(([label, value, color]) => <div className="tm-summary-item" key={label}><strong style={{ color }}>{value}</strong><small>{label}</small></div>)}</div>
        <div className="tm-table-wrap"><table className="tm-table"><thead><tr><th className="process-name-head" onClick={() => setSort(sort === 'Name' ? 'Memory' : 'Name')}>Name <Icon name="down" size={11}/></th><th>Status</th><th>CPU</th><th>Memory</th></tr></thead><tbody>
          {processRows.map((row, index) => <tr key={`${row.name}-${row.win?.id || index}`} className="tm-process-row"><td className="tm-process-name"><AppIcon appId={row.appId} size={21}/><span>{row.name}{row.win && appGroups.find((g) => g.app.id === row.appId)?.windows.length > 1 ? <small> (window {index + 1})</small> : ''}</span></td><td><span className="tm-status"><i/>Running</span></td><td>{row.cpu}%</td><td>{metricCell(row.memory)}</td><td className="tm-end-col">{row.win && <button className="tm-end-btn" onClick={() => kill(row.win)} title="End task"><Icon name="close" size={14}/> End task</button>}</td></tr>)}
          {!processRows.length && <tr><td colSpan="5" className="tm-no-process">No apps are running. Open an app from Start.</td></tr>}
        </tbody></table></div>
        <div className="tm-footer"><span>{activeCount} apps · {systemRows.length} background processes</span><span>Resource usage is simulated</span></div>
      </>}
      {tab === 'Performance' && <div className="tm-performance"><div className="tm-perf-summary">{[['CPU', `${cpu}%`, 'Intel-style virtual processor'], ['Memory', `${memory}%`, 'Local app storage'], ['Disk 0', '2%', 'Local simulated drive'], ['Wi-Fi', '0 Kbps', 'Network state']].map(([label, value, sub]) => <button key={label} className="tm-perf-card" onClick={() => {}}><div><strong>{label}</strong><span>{value}</span></div><small>{sub}</small><div className="tm-spark"><i style={{ height: `${Math.max(10, cpu * 3)}%` }}/><i style={{ height: `${Math.max(10, memory)}%` }}/><i style={{ height: `${Math.max(10, cpu * 2)}%` }}/><i style={{ height: `${Math.max(10, memory * .8)}%` }}/><i style={{ height: `${Math.max(10, cpu * 4)}%` }}/><i style={{ height: `${Math.max(10, memory * .65)}%` }}/><i style={{ height: `${Math.max(10, cpu * 3)}%` }}/></div></button>)}</div><div className="card tm-perf-detail"><h3>Resource details</h3><div className="about-kv"><span>Active app windows</span><strong>{activeCount}</strong><span>Simulator memory</span><strong>{memory}% (estimated)</strong><span>Processor</span><strong>Virtual · device managed</strong><span>Performance view</span><strong>Illustrative metrics only</strong></div></div></div>}
      {tab === 'Users' && <div className="tm-tab-content"><div className="card tm-user-card"><span className="avatar xl">A</span><div><strong>Alex Morgan</strong><p>Local session · Active</p><span>{activeCount} app windows open</span></div></div><div className="settings-note">This simulator keeps user data on this device only.</div></div>}
      {tab === 'Details' && <div className="tm-table-wrap"><table className="tm-table"><thead><tr><th>Name</th><th>PID</th><th>Status</th><th>Description</th></tr></thead><tbody>{processRows.map((row, i) => <tr key={`${row.name}-${i}`}><td>{row.name}</td><td>{1000 + i * 14}</td><td>Running</td><td>{row.type || 'Application window'}</td></tr>)}</tbody></table></div>}
      {tab === 'Services' && <div className="tm-tab-content"><div className="card"><h4>Local services</h4>{[['File system', 'Running'], ['Window manager', 'Running'], ['Local storage', 'Running'], ['Network bridge', 'Available']].map(([name, status]) => <div className="tm-service-row" key={name}><Icon name="settings" size={17}/><strong>{name}</strong><span>{status}</span><button className="btn" onClick={() => showToast(`${name} is managed by the simulator.`)}>Details</button></div>)}</div></div>}
    </main>
  </div>;
}
