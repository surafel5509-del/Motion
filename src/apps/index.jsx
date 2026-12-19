import React from 'react';
import { FileExplorer } from './FileExplorer.jsx';
import { Notepad } from './Notepad.jsx';
import { Calculator } from './Calculator.jsx';
import { SettingsApp } from './SettingsApp.jsx';
import { DeviceCenter } from './DeviceCenter.jsx';
import { OfficeWorkspace } from './OfficeWorkspace.jsx';
import { OfflineArcade } from './OfflineArcade.jsx';
import { MediaPlayer } from './MediaPlayer.jsx';
import { Browser } from './Browser.jsx';
import { Paint } from './Paint.jsx';
import { Terminal } from './Terminal.jsx';
import { TaskManager } from './TaskManager.jsx';
import { Photos } from './Photos.jsx';
import { CalendarApp } from './CalendarApp.jsx';
import { ClockApp } from './ClockApp.jsx';

export function AppSurface(props) {
  switch (props.appId) {
    case 'explorer': return <FileExplorer {...props} />;
    case 'recycle': return <FileExplorer {...props} appMode="recycle" />;
    case 'notepad': return <Notepad {...props} />;
    case 'calculator': return <Calculator {...props} />;
    case 'settings': return <SettingsApp {...props} />;
    case 'devicecenter': return <DeviceCenter {...props} />;
    case 'office': return <OfficeWorkspace {...props} />;
    case 'arcade': return <OfflineArcade {...props} />;
    case 'media': return <MediaPlayer {...props} />;
    case 'edge': return <Browser {...props} />;
    case 'paint': return <Paint {...props} />;
    case 'terminal': return <Terminal {...props} />;
    case 'taskmgr': return <TaskManager {...props} />;
    case 'photos': return <Photos {...props} />;
    case 'calendar': return <CalendarApp {...props} />;
    case 'clock': return <ClockApp {...props} />;
    default: return <div className="empty-state">This app is not available in the simulator.</div>;
  }
}
