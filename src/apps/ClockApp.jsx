import React, { useEffect, useState } from 'react';
import { Icon } from '../lib/icons.jsx';

const TABS = ['Clock', 'Alarms', 'Stopwatch', 'Timer'];
const fmtElapsed = (ms) => { const total = Math.floor(ms / 10); const min = Math.floor(total / 6000); const sec = Math.floor(total / 100) % 60; const cs = total % 100; return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`; };

export function ClockApp({ appData, setAppData, showToast }) {
  const [tab, setTab] = useState('Clock');
  const [now, setNow] = useState(new Date());
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [laps, setLaps] = useState([]);
  const [timerInput, setTimerInput] = useState({ minutes: '5', seconds: '0' });
  const [timerLeft, setTimerLeft] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [alarmTime, setAlarmTime] = useState('07:00');
  const [alarmLabel, setAlarmLabel] = useState('Wake up');
  const alarms = appData.alarms || [];
  useEffect(() => { const i = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(i); }, []);
  useEffect(() => {
    if (!running) return undefined;
    const startAt = Date.now() - elapsed;
    const timer = setInterval(() => setElapsed(Date.now() - startAt), 40);
    return () => clearInterval(timer);
  }, [running]);
  useEffect(() => {
    if (!timerRunning) return undefined;
    const interval = setInterval(() => setTimerLeft((s) => {
      if (s <= 1) { setTimerRunning(false); showToast('Timer complete!'); return 0; }
      return s - 1;
    }), 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);
  useEffect(() => {
    const hhmm = now.toTimeString().slice(0, 5);
    const due = alarms.filter((alarm) => alarm.enabled && alarm.time === hhmm && now.getSeconds() < 2);
    if (due.length) { due.forEach((alarm) => showToast(`Alarm: ${alarm.label || alarm.time}`)); setAppData((data) => ({ ...data, alarms: (data.alarms || []).map((alarm) => due.includes(alarm) ? { ...alarm, enabled: false } : alarm) })); }
  }, [now]);
  const toggleAlarm = (id) => setAppData((current) => ({ ...current, alarms: (current.alarms || []).map((item) => item.id === id ? { ...item, enabled: !item.enabled } : item) }));
  const deleteAlarm = (id) => setAppData((current) => ({ ...current, alarms: (current.alarms || []).filter((item) => item.id !== id) }));
  const addAlarm = () => {
    if (!alarmTime) return;
    setAppData((current) => ({ ...current, alarms: [...(current.alarms || []), { id: `alarm-${Date.now()}`, time: alarmTime, label: alarmLabel.trim() || 'Alarm', enabled: true }] }));
    showToast(`Alarm set for ${alarmTime}.`);
  };
  const startTimer = () => {
    if (!timerRunning && timerLeft <= 0) { const secs = Math.max(1, (Number(timerInput.minutes) || 0) * 60 + (Number(timerInput.seconds) || 0)); setTimerLeft(secs); setTimerRunning(true); }
    else setTimerRunning(!timerRunning);
  };
  const timerLabel = `${String(Math.floor(timerLeft / 60)).padStart(2, '0')}:${String(timerLeft % 60).padStart(2, '0')}`;
  const hours = now.getHours() % 12; const minute = now.getMinutes(); const second = now.getSeconds();
  const hourAngle = (hours + minute / 60) * 30; const minuteAngle = (minute + second / 60) * 6; const secondAngle = second * 6;
  return <div className="clock-app">
    <div className="clock-nav">{TABS.map((item, i) => <button key={item} className={`clock-nav-item ${tab === item ? 'active' : ''}`} onClick={() => setTab(item)}><Icon name={['clock', 'bell', 'stopwatch', 'timer'][i]} size={17}/><span>{item}</span></button>)}</div>
    <main className="clock-content">
      {tab === 'Clock' && <div className="clock-face"><div className="clock-analog"><div className="clock-markers">{Array.from({ length: 12 }, (_, i) => <span key={i} style={{ transform: `rotate(${i * 30}deg) translateY(-80px)` }}>{i === 0 ? 12 : i}</span>)}</div><i className="hand hour-hand" style={{ transform: `translateX(-50%) rotate(${hourAngle}deg)` }}/><i className="hand minute-hand" style={{ transform: `translateX(-50%) rotate(${minuteAngle}deg)` }}/><i className="hand second-hand" style={{ transform: `translateX(-50%) rotate(${secondAngle}deg)` }}/><i className="clock-center-dot"/></div><div className="clock-digital">{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div><div className="clock-date">{now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</div><div className="clock-timezone"><Icon name="globe" size={15}/>Local time · {Intl.DateTimeFormat().resolvedOptions().timeZone}</div></div>}
      {tab === 'Alarms' && <div className="clock-panel"><div className="clock-panel-title"><div><h2>Alarms</h2><p>Create and manage alarms on this device.</p></div><Icon name="bell" size={24} color="var(--accent)"/></div><div className="alarm-create"><label>Time<input type="time" value={alarmTime} onChange={(e) => setAlarmTime(e.target.value)}/></label><label>Label<input type="text" value={alarmLabel} onChange={(e) => setAlarmLabel(e.target.value)} placeholder="Alarm name"/></label><button className="btn primary" onClick={addAlarm}><Icon name="plus" size={15}/>Add alarm</button></div><div className="alarm-list">{alarms.length ? alarms.map((alarm) => <div key={alarm.id} className="alarm-row"><div className="alarm-time-block"><strong>{alarm.time}</strong><span>{alarm.label}</span></div><button className={`switch ${alarm.enabled ? 'on' : ''}`} role="switch" aria-checked={alarm.enabled} onClick={() => toggleAlarm(alarm.id)}/><button className="tiny-icon-btn" title="Delete alarm" onClick={() => deleteAlarm(alarm.id)}><Icon name="trash" size={15}/></button></div>) : <div className="empty-state"><Icon name="bell" size={34}/><span>No alarms yet</span></div>}</div></div>}
      {tab === 'Stopwatch' && <div className="stopwatch-panel"><Icon name="stopwatch" size={35} color="var(--accent)"/><div className="stopwatch-display">{fmtElapsed(elapsed)}</div><div className="stopwatch-controls"><button className={`btn ${running ? '' : 'primary'}`} onClick={() => setRunning(!running)}><Icon name={running ? 'pause' : 'play'} size={15}/>{running ? 'Pause' : elapsed ? 'Resume' : 'Start'}</button><button className="btn" onClick={() => { setRunning(false); setElapsed(0); setLaps([]); }}>Reset</button><button className="btn" disabled={!running} onClick={() => setLaps((prev) => [elapsed, ...prev])}>Lap</button></div><div className="lap-list">{laps.map((lap, index) => <div key={`${lap}-${index}`}><span>Lap {laps.length - index}</span><strong>{fmtElapsed(lap)}</strong></div>)}</div></div>}
      {tab === 'Timer' && <div className="timer-panel"><Icon name="timer" size={35} color="var(--accent)"/><h2>Timer</h2>{timerLeft > 0 || timerRunning ? <div className="timer-countdown">{timerLabel}</div> : <div className="timer-inputs"><label>Minutes<input type="number" min="0" max="999" value={timerInput.minutes} onChange={(e) => setTimerInput((s) => ({ ...s, minutes: e.target.value }))}/></label><span>:</span><label>Seconds<input type="number" min="0" max="59" value={timerInput.seconds} onChange={(e) => setTimerInput((s) => ({ ...s, seconds: e.target.value }))}/></label></div>}<div className="stopwatch-controls"><button className="btn primary" onClick={startTimer}><Icon name={timerRunning ? 'pause' : 'play'} size={15}/>{timerRunning ? 'Pause' : timerLeft > 0 ? 'Resume' : 'Start'}</button><button className="btn" onClick={() => { setTimerRunning(false); setTimerLeft(0); }}>Reset</button></div>{timerLeft > 0 && <div className="timer-progress"><span style={{ width: `${Math.min(100, timerLeft / ((Number(timerInput.minutes) || 5) * 60 + (Number(timerInput.seconds) || 0)) * 100)}%` }}/></div>}</div>}
    </main>
  </div>;
}
