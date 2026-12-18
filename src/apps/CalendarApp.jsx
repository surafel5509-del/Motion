import React, { useMemo, useState } from 'react';
import { Icon } from '../lib/icons.jsx';
import { inputDate } from '../lib/utils.js';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function createId() { return `event-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`; }

export function CalendarApp({ appData, setAppData, requestDialog, showToast }) {
  const [activeDate, setActiveDate] = useState(new Date());
  const [view, setView] = useState('month');
  const [selectedDate, setSelectedDate] = useState(inputDate(new Date()));
  const first = new Date(activeDate.getFullYear(), activeDate.getMonth(), 1);
  const start = (first.getDay() + 6) % 7;
  const count = new Date(activeDate.getFullYear(), activeDate.getMonth() + 1, 0).getDate();
  const previousCount = new Date(activeDate.getFullYear(), activeDate.getMonth(), 0).getDate();
  const cells = useMemo(() => Array.from({ length: 42 }, (_, i) => {
    const day = i - start + 1;
    if (day < 1) return { day: previousCount + day, date: new Date(activeDate.getFullYear(), activeDate.getMonth() - 1, previousCount + day), other: true };
    if (day > count) return { day: day - count, date: new Date(activeDate.getFullYear(), activeDate.getMonth() + 1, day - count), other: true };
    return { day, date: new Date(activeDate.getFullYear(), activeDate.getMonth(), day), other: false };
  }), [activeDate, count, previousCount, start]);
  const events = appData.events || {};
  const selectedEvents = events[selectedDate] || [];
  const dateLabel = new Date(`${selectedDate}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const move = (step) => setActiveDate((date) => new Date(date.getFullYear(), date.getMonth() + step, 1));
  const addEvent = async (date = selectedDate) => {
    const title = await requestDialog({ title: 'New event', message: `Add an event on ${new Date(`${date}T12:00:00`).toLocaleDateString()}.`, placeholder: 'Event title', initialValue: '', confirmText: 'Save' });
    if (!title?.trim()) return;
    setAppData((current) => ({ ...current, events: { ...(current.events || {}), [date]: [...(current.events?.[date] || []), { id: createId(), title: title.trim(), time: 'All day' }] } }));
    setSelectedDate(date); showToast('Event saved to this device.');
  };
  const removeEvent = async (event) => {
    const ok = await requestDialog({ type: 'confirm', title: 'Delete event?', message: `Remove “${event.title}” from your calendar?`, confirmText: 'Delete', danger: true });
    if (!ok) return;
    setAppData((current) => ({ ...current, events: { ...(current.events || {}), [selectedDate]: (current.events?.[selectedDate] || []).filter((item) => item.id !== event.id) } }));
    showToast('Event deleted.');
  };
  const isToday = (d) => d.getFullYear() === new Date().getFullYear() && d.getMonth() === new Date().getMonth() && d.getDate() === new Date().getDate();
  return <div className="calendar-app">
    <div className="calendar-toolbar"><div className="calendar-month-controls"><button className="tbtn2 icon-only" onClick={() => move(-1)} title="Previous month"><Icon name="back" size={16}/></button><button className="tbtn2 icon-only" onClick={() => move(1)} title="Next month"><Icon name="forward" size={16}/></button><h2>{activeDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2><button className="btn" onClick={() => { setActiveDate(new Date()); setSelectedDate(inputDate(new Date())); }}>Today</button></div><div className="seg"><button className={view === 'month' ? 'on' : ''} onClick={() => setView('month')}>Month</button><button className={view === 'week' ? 'on' : ''} onClick={() => setView('week')}>Week</button></div><button className="btn primary" onClick={() => addEvent()}><Icon name="plus" size={15}/>New event</button></div>
    <div className="calendar-body"><div className="calendar-month-view"><div className="cal-grid">{WEEKDAYS.map((day) => <div className="cal-dow" key={day}>{day}</div>)}{(view === 'month' ? cells : cells.filter((cell) => { const selected = new Date(`${selectedDate}T12:00:00`); const offset = (selected.getDay() + 6) % 7; const monday = new Date(selected); monday.setDate(selected.getDate() - offset); const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6); return cell.date >= monday && cell.date <= sunday; })).map((cell) => {
      const key = inputDate(cell.date); const dayEvents = events[key] || [];
      return <button key={key} className={`cal-day ${cell.other ? 'other' : ''} ${isToday(cell.date) ? 'today' : ''} ${key === selectedDate ? 'picked' : ''}`} onClick={() => { setSelectedDate(key); if (cell.other) setActiveDate(new Date(cell.date.getFullYear(), cell.date.getMonth(), 1)); }} onDoubleClick={() => addEvent(key)}><span className="calendar-day-number">{cell.day}</span>{dayEvents.slice(0, 2).map((ev) => <span className="ev" key={ev.id}>{ev.title}</span>)}{dayEvents.length > 2 && <span className="more-events">+{dayEvents.length - 2} more</span>}</button>;
    })}</div></div>
      <aside className="calendar-agenda"><div className="agenda-header"><div><small>AGENDA</small><strong>{dateLabel}</strong></div><button className="tbtn2 icon-only" title="Add event" onClick={() => addEvent()}><Icon name="plus" size={16}/></button></div><div className="agenda-list">{selectedEvents.length ? selectedEvents.map((event) => <div className="agenda-event" key={event.id}><span className="agenda-accent"/><div><strong>{event.title}</strong><small>{event.time}</small></div><button className="tiny-icon-btn" title="Delete event" onClick={() => removeEvent(event)}><Icon name="trash" size={14}/></button></div>) : <div className="agenda-empty"><Icon name="calendar" size={30}/><span>No events scheduled</span><button className="text-action" onClick={() => addEvent()}>Add an event <Icon name="plus" size={13}/></button></div>}</div><button className="btn agenda-add" onClick={() => addEvent()}><Icon name="plus" size={14}/>Add event</button></aside>
    </div>
    <div className="statusbar calendar-status"><span>{Object.values(events).flat().length} saved events</span><span className="status-spacer"/><span>Stored locally</span></div>
  </div>;
}
