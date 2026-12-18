import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '../lib/icons.jsx';
import { createFile, createFolder, childrenOf, findNode, isImage, isText, moveToRecycle, normalizeName, pathOf } from '../lib/store.js';
import { parseTerminalCommand } from '../lib/terminal.js';

function resolveFolder(files, cwd, target) {
  const value = target.trim().replace(/^"|"$/g, '');
  if (!value || value === '.') return cwd;
  if (value === '..') return findNode(files, cwd)?.parentId || 'home';
  if (value === '~' || value === '/') return 'alex';
  const direct = childrenOf(files, cwd).find((item) => item.type === 'folder' && item.name.toLowerCase() === value.toLowerCase());
  if (direct) return direct.id;
  const any = files.find((item) => item.type === 'folder' && item.name.toLowerCase() === value.toLowerCase());
  return any?.id || null;
}
function promptPath(files, cwd) {
  const node = findNode(files, cwd);
  const current = node ? pathOf(files, cwd).replace(/^Windows \(C:\) › /, 'C:\\') : 'C:\\Users\\Alex';
  return current.replaceAll(' › ', '\\');
}

export function Terminal({ files, setFiles, openApp, closeWindow, showToast, powerAction }) {
  const [cwd, setCwd] = useState('alex');
  const [input, setInput] = useState('');
  const [lines, setLines] = useState([
    { text: 'Microsoft Windows [Version 11.0.22631]', className: 'term-dim' },
    { text: '(c) Win11 Emulator · Local desktop simulation', className: 'term-dim' },
    { text: 'This terminal is a simulator. It cannot run Windows commands or .exe files.', className: 'term-dim' },
    { text: '' },
    { text: 'Type "help" to see available commands.', className: 'term-green' },
    { text: '' },
  ]);
  const [history, setHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const termRef = useRef(null);
  const inputRef = useRef(null);
  useEffect(() => { if (termRef.current) termRef.current.scrollTop = termRef.current.scrollHeight; }, [lines]);
  const write = (newLines) => setLines((current) => [...current, ...newLines.map((line) => typeof line === 'string' ? { text: line } : line)]);
  const execute = (raw) => {
    const commandLine = raw.trim();
    const { command, args } = parseTerminalCommand(commandLine);
    if (!commandLine) { write([{ text: '' }]); return; }
    setHistory((prev) => [commandLine, ...prev].slice(0, 50)); setHistoryIndex(-1);
    const echo = { text: `${promptPath(files, cwd)}> ${commandLine}`, className: 'term-prompt' };
    if (command === 'cls' || command === 'clear') { setLines([]); return; }
    if (command === 'help' || command === '?') {
      write([echo, { text: 'Available commands:', className: 'term-green' },
        { text: '  help                 Show this help' }, { text: '  dir, ls              List the current folder' }, { text: '  cd <folder>          Change folder (use cd .. to go up)' },
        { text: '  mkdir <name>         Create a folder' }, { text: '  touch <name>         Create a text file' }, { text: '  echo text > file     Write a text file' },
        { text: '  type <file>          Show a text file' }, { text: '  del <file>           Move an item to Recycle Bin' }, { text: '  pwd                  Show current location' },
        { text: '  date, time, whoami   Show local information' }, { text: '  systeminfo           Simulator details' }, { text: '  start <app>          Open a built-in app' },
        { text: '  shutdown /r or /s   Restart or shut down the simulator' }, { text: '  cls, exit            Clear screen or close Terminal' }, { text: '' }]); return;
    }
    if (command === 'ver') { write([echo, { text: 'Win11 Emulator [Version 1.0.0] · Windows-style shell simulation', className: 'term-green' }, { text: '' }]); return; }
    if (command === 'pwd') { write([echo, { text: promptPath(files, cwd) }, { text: '' }]); return; }
    if (command === 'whoami') { write([echo, { text: 'device\\alex (local user)' }, { text: '' }]); return; }
    if (command === 'date') { write([echo, { text: new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) }, { text: '' }]); return; }
    if (command === 'time') { write([echo, { text: new Date().toLocaleTimeString() }, { text: '' }]); return; }
    if (command === 'systeminfo') { write([echo, { text: 'Host Name:                 WIN11-SIMULATOR' }, { text: 'OS Name:                   Win11 Emulator (simulation)' }, { text: 'System Type:               Touch-friendly desktop environment' }, { text: 'Windows executables:       Not supported' }, { text: 'Local file storage:        Browser/device storage' }, { text: '' }]); return; }
    if (command === 'dir' || command === 'ls') {
      const entries = childrenOf(files, cwd).filter((item) => !item.deleted);
      const output = [{ text: ` Directory of ${promptPath(files, cwd)}`, className: 'term-dim' }, { text: '' }, ...entries.map((item) => ({ text: `${item.type === 'folder' ? '<DIR>      ' : '           '}${item.name}`, className: item.type === 'folder' ? 'term-cyan' : '' })), { text: `${entries.length} item(s)` }, { text: '' }];
      write([echo, ...output]); return;
    }
    if (command === 'cd' || command === 'chdir') {
      const target = args || 'alex';
      const next = resolveFolder(files, cwd, target);
      if (!next) write([echo, { text: `The system cannot find the path specified: ${target}`, className: 't-red' }, { text: '' }]);
      else setCwd(next);
      return;
    }
    if (command === 'mkdir' || command === 'md') {
      const name = normalizeName(args.replace(/^"|"$/g, ''));
      if (!name) { write([echo, { text: 'Usage: mkdir <folder name>', className: 't-red' }, { text: '' }]); return; }
      const result = createFolder(files, cwd, name);
      if (result.error) write([echo, { text: result.error, className: 't-red' }, { text: '' }]);
      else { setFiles(result.files); write([echo, { text: `Created directory: ${name}`, className: 'term-green' }, { text: '' }]); }
      return;
    }
    if (command === 'touch' || command === 'new') {
      const name = normalizeName(args.replace(/^"|"$/g, ''));
      if (!name) { write([echo, { text: 'Usage: touch <file name>', className: 't-red' }, { text: '' }]); return; }
      const result = createFile(files, cwd, name, '');
      if (result.error) write([echo, { text: result.error, className: 't-red' }, { text: '' }]);
      else { setFiles(result.files); write([echo, { text: `Created file: ${name}`, className: 'term-green' }, { text: '' }]); }
      return;
    }
    if (command === 'echo') {
      const redirect = args.match(/^(.*?)\s*>\s*(.+)$/);
      if (!redirect) { write([echo, { text: args.replace(/^"|"$/g, '') }, { text: '' }]); return; }
      const text = redirect[1].trim().replace(/^"|"$/g, ''); const name = normalizeName(redirect[2].trim().replace(/^"|"$/g, ''));
      if (!name) { write([echo, { text: 'Please provide a file name after >.', className: 't-red' }, { text: '' }]); return; }
      const existing = childrenOf(files, cwd).find((item) => item.name.toLowerCase() === name.toLowerCase());
      if (existing) {
        if (existing.type === 'folder') { write([echo, { text: 'The target is a directory.', className: 't-red' }, { text: '' }]); return; }
        setFiles(files.map((item) => item.id === existing.id ? { ...item, content: text, size: new Blob([text]).size, modifiedAt: new Date().toISOString() } : item));
      } else {
        const result = createFile(files, cwd, name, text);
        if (result.error) { write([echo, { text: result.error, className: 't-red' }, { text: '' }]); return; }
        setFiles(result.files);
      }
      write([echo, { text: `Wrote ${name}`, className: 'term-green' }, { text: '' }]); return;
    }
    if (command === 'type' || command === 'cat' || command === 'more') {
      const name = args.replace(/^"|"$/g, '').trim();
      const item = childrenOf(files, cwd).find((entry) => entry.type !== 'folder' && entry.name.toLowerCase() === name.toLowerCase());
      if (!item) write([echo, { text: `File not found: ${name}`, className: 't-red' }, { text: '' }]);
      else if (isImage(item)) write([echo, { text: '[Image file — open it in Photos to view.]', className: 'term-dim' }, { text: '' }]);
      else write([echo, { text: item.content || '' }, { text: '' }]);
      return;
    }
    if (command === 'del' || command === 'rm' || command === 'erase' || command === 'rd') {
      const name = args.replace(/^"|"$/g, '').trim();
      const item = childrenOf(files, cwd).find((entry) => entry.name.toLowerCase() === name.toLowerCase());
      if (!item) write([echo, { text: `Cannot find ${name}`, className: 't-red' }, { text: '' }]);
      else if (item.system) write([echo, { text: 'System items cannot be deleted.', className: 't-red' }, { text: '' }]);
      else { const result = moveToRecycle(files, item.id); setFiles(result.files); write([echo, { text: `Moved ${name} to Recycle Bin.`, className: 'term-green' }, { text: '' }]); }
      return;
    }
    if (command === 'start') {
      const target = args.toLowerCase();
      if (!target) { openApp('explorer', { path: cwd }); write([echo, { text: 'Opened File Explorer.', className: 'term-green' }, { text: '' }]); return; }
      const appMap = { explorer: 'explorer', 'file explorer': 'explorer', edge: 'edge', browser: 'edge', notepad: 'notepad', calculator: 'calculator', calc: 'calculator', settings: 'settings', paint: 'paint', taskmgr: 'taskmgr', 'task manager': 'taskmgr', photos: 'photos', calendar: 'calendar', clock: 'clock', recycle: 'recycle', 'recycle bin': 'recycle', terminal: 'terminal' };
      const appId = appMap[target];
      if (appId) { openApp(appId, appId === 'explorer' ? { path: cwd } : {}); write([echo, { text: `Starting ${target}…`, className: 'term-green' }, { text: '' }]); }
      else write([echo, { text: `'${target}' isn't a built-in app. Type "help" for commands.`, className: 't-red' }, { text: '' }]);
      return;
    }
    if (command === 'shutdown') {
      const mode = args.toLowerCase().includes('/r') ? 'restart' : args.toLowerCase().includes('/s') ? 'shutdown' : null;
      if (mode) { write([echo, { text: `Simulating ${mode}…`, className: 'term-green' }]); setTimeout(() => powerAction?.(mode), 150); }
      else write([echo, { text: 'Usage: shutdown /r (restart) or shutdown /s (shut down)', className: 't-red' }, { text: '' }]);
      return;
    }
    if (command === 'exit') { closeWindow?.(); return; }
    if (command === 'tree') { write([echo, { text: `${findNode(files, cwd)?.name || 'Home'}\\`, className: 'term-green' }, ...childrenOf(files, cwd).map((item) => ({ text: `├── ${item.name}${item.type === 'folder' ? '\\' : ''}` })), { text: '' }]); return; }
    if (command === 'ipconfig') { write([echo, { text: 'Ethernet adapter Local Simulator:', className: 'term-dim' }, { text: '   Connection-specific DNS Suffix  . : local' }, { text: '   IPv4 Address. . . . . . . . . . . : 127.0.0.1 (simulated)' }, { text: '' }]); return; }
    if (command === 'notepad') { const item = childrenOf(files, cwd).find((entry) => entry.type !== 'folder' && entry.name.toLowerCase() === args.toLowerCase()); openApp('notepad', item ? { fileId: item.id } : {}); write([echo, { text: 'Opened Notepad.', className: 'term-green' }, { text: '' }]); return; }
    write([echo, { text: `'${command}' is not recognized as a simulator command. Type "help" for a list of commands.`, className: 't-red' }, { text: '' }]);
  };
  const submit = (e) => { e.preventDefault(); const raw = input; setInput(''); execute(raw); };
  const keyDown = (e) => {
    if (e.key === 'ArrowUp') { e.preventDefault(); const next = Math.min(historyIndex + 1, history.length - 1); setHistoryIndex(next); setInput(history[next] || ''); }
    if (e.key === 'ArrowDown') { e.preventDefault(); const next = Math.max(-1, historyIndex - 1); setHistoryIndex(next); setInput(next < 0 ? '' : history[next]); }
    if (e.ctrlKey && e.key.toLowerCase() === 'l') { e.preventDefault(); setLines([]); }
  };
  return <div className="terminal-app" onClick={() => inputRef.current?.focus()}>
    <div className="terminal-tabs"><div className="terminal-tab"><Icon name="terminal" size={16} color="#48c6a7"/><span>Command Prompt</span><Icon name="close" size={11}/></div><button title="New terminal tab" onClick={() => showToast('A new terminal tab is simulated with the next window.') }><Icon name="plus" size={15}/></button><div className="toolbar-spacer"/><button className="tbtn2 icon-only" title="Settings" onClick={() => showToast('Terminal settings are coming soon.')}>⋯</button></div>
    <div className="term" ref={termRef} role="log" aria-label="Terminal output">
      {lines.map((line, index) => <div className={line.className || ''} key={index}>{line.text || '\u00a0'}</div>)}
      <form className="term-input-row" onSubmit={submit}><span className="prompt">{promptPath(files, cwd)}&gt;</span><input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={keyDown} aria-label="Terminal command" spellCheck="false" autoComplete="off" autoCapitalize="off" /></form>
    </div>
    <div className="terminal-status"><span><i/>Local session</span><span>PowerShell-style simulator</span><span className="status-spacer"/>UTF-8</div>
  </div>;
}
