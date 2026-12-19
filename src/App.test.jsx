// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App.jsx';
import { Calculator } from './apps/Calculator.jsx';
import { APPS } from './lib/constants.js';
import { FS_KEY, SETTINGS_KEY } from './lib/store.js';

afterEach(() => cleanup());
beforeEach(() => { localStorage.clear(); window.innerWidth = 1024; window.innerHeight = 768; });

async function launchFromStart(appName) {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole('button', { name: 'Start menu' }));
  const pinned = document.querySelector('.start-menu .pinned-grid');
  const button = [...pinned.querySelectorAll('button')].find((element) => element.textContent.includes(appName));
  expect(button).toBeTruthy();
  await user.click(button);
  return user;
}

describe('interactive desktop shell', () => {
  it('shows the premium Start welcome card and opens Personalization from its shortcut', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Start menu' }));
    const startMenu = document.querySelector('.start-menu');
    expect(within(startMenu).getByText('YOUR WORKSPACE')).toBeTruthy();
    expect(within(startMenu).getByText(/Good (morning|afternoon|evening), Alex/)).toBeTruthy();
    await user.click(within(startMenu).getByRole('button', { name: /Personalize your desktop/ }));
    expect(document.querySelector('.settings-content h2')?.textContent).toBe('Personalization');
  });

  it('opens and minimizes/restores an app window from Start and the taskbar', async () => {
    const user = await launchFromStart('File Explorer');
    expect(document.querySelector('.win .win-title > span:last-child')?.textContent).toBe('File Explorer');
    await user.click(screen.getByTitle('Minimize'));
    expect(document.querySelector('.win')).toBeNull();
    const taskbarButton = screen.getAllByTitle('File Explorer').find((element) => element.classList.contains('tbtn'));
    await user.click(taskbarButton);
    expect(document.querySelector('.win .win-title > span:last-child')?.textContent).toBe('File Explorer');
    await user.click(screen.getByTitle('Maximize'));
    expect(document.querySelector('.win')?.classList.contains('maximized')).toBe(true);
    await user.click(screen.getByTitle('Close'));
    expect(document.querySelector('.win')).toBeNull();
  });

  it('moves and resizes windows with pointer gestures', async () => {
    await launchFromStart('File Explorer');
    const windowElement = document.querySelector('.win');
    const initialX = parseFloat(windowElement.style.left);
    const initialWidth = parseFloat(windowElement.style.width);
    const titlebar = windowElement.querySelector('.win-titlebar');
    titlebar.setPointerCapture = () => {};
    fireEvent.pointerDown(titlebar, { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(windowElement, { pointerId: 1, clientX: 135, clientY: 125 });
    fireEvent.pointerUp(windowElement, { pointerId: 1, clientX: 135, clientY: 125 });
    expect(parseFloat(windowElement.style.left)).toBe(initialX + 35);
    const resizeHandle = windowElement.querySelector('.rh-se');
    resizeHandle.setPointerCapture = () => {};
    const movedWidth = parseFloat(windowElement.style.width);
    fireEvent.pointerDown(resizeHandle, { button: 0, pointerId: 2, clientX: 400, clientY: 400 });
    fireEvent.pointerMove(windowElement, { pointerId: 2, clientX: 440, clientY: 435 });
    fireEvent.pointerUp(windowElement, { pointerId: 2, clientX: 440, clientY: 435 });
    expect(parseFloat(windowElement.style.width)).toBeGreaterThan(movedWidth);
    expect(parseFloat(windowElement.style.width)).toBeGreaterThan(initialWidth);
  });

  it('creates a folder in File Explorer and persists it locally', async () => {
    const user = await launchFromStart('File Explorer');
    const explorer = document.querySelector('.win');
    await user.click(within(explorer).getByRole('button', { name: 'New' }));
    await user.clear(document.querySelector('.dialog-input'));
    await user.type(document.querySelector('.dialog-input'), 'Projects');
    await user.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem(FS_KEY)).some((item) => item.name === 'Projects' && item.parentId === 'documents')).toBe(true));
    const docs = [...explorer.querySelectorAll('.explorer-sidebar .side-item')].find((button) => button.textContent.includes('Documents'));
    await user.click(docs);
    expect(await within(explorer).findByText('Projects')).toBeTruthy();
  });

  it('saves a Notepad document into the local virtual file system', async () => {
    const user = await launchFromStart('Notepad');
    await user.type(screen.getByRole('textbox', { name: 'Notepad text editor' }), 'Hello from the simulator');
    const notepadWindow = document.querySelector('.win');
    const saveButton = [...notepadWindow.querySelectorAll('.notepad-toolbar button')].find((button) => button.textContent.trim() === 'Save');
    await user.click(saveButton);
    await user.clear(document.querySelector('.dialog-input'));
    await user.type(document.querySelector('.dialog-input'), 'Journal.txt');
    await user.click(document.querySelector('.dialog .btn.primary'));
    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(FS_KEY)).find((item) => item.name === 'Journal.txt');
      expect(saved?.content).toBe('Hello from the simulator');
      expect(saved?.parentId).toBe('documents');
    });
  });

  it('opens windows full-screen on a narrow mobile viewport', async () => {
    window.innerWidth = 390;
    window.innerHeight = 844;
    const user = await launchFromStart('Calculator');
    const windowElement = document.querySelector('.win');
    expect(windowElement.classList.contains('maximized')).toBe(true);
    expect(windowElement.style.width).toBe('100%');
    expect(document.querySelector('.taskbar')).toBeTruthy();
    await user.click(screen.getByTitle('Close'));
  });

  it('persists a light/dark personalization choice', async () => {
    const user = await launchFromStart('Settings');
    const nav = [...document.querySelectorAll('.settings-nav-item')].find((button) => button.textContent.includes('Personalization'));
    await user.click(nav);
    await user.click(screen.getByRole('button', { name: 'Dark' }));
    expect(document.querySelector('.win11-root').classList.contains('dark')).toBe(true);
    await waitFor(() => expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)).theme).toBe('dark'));
  });

  it('opens built-in apps from the all-apps list', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Start menu' }));
    await user.click(screen.getByRole('button', { name: /All apps/ }));
    const allApps = document.querySelector('.start-menu .allapps-list');
    expect(allApps.querySelectorAll('.allapps-item')).toHaveLength(APPS.length);
    const terminal = [...allApps.querySelectorAll('button')].find((button) => button.textContent.includes('Terminal'));
    await user.click(terminal);
    expect(document.querySelector('.win .win-title > span:last-child')?.textContent).toBe('Terminal');
  });

  it('keeps Android-only hardware actions disabled in the web preview', async () => {
    await launchFromStart('Device Center');
    const center = document.querySelector('.device-center-app');
    expect(center.textContent).toContain('Web preview');
    const cameraCard = [...center.querySelectorAll('.dc-card')].find((card) => card.querySelector('h3')?.textContent === 'Camera');
    const locationCard = [...center.querySelectorAll('.dc-card')].find((card) => card.querySelector('h3')?.textContent.includes('Location'));
    expect(cameraCard.querySelector('.dc-action').disabled).toBe(true);
    expect(locationCard.querySelector('.dc-action').disabled).toBe(true);
    expect(center.querySelector('.dc-primary').disabled).toBe(true);
    expect(center.textContent).toContain('Install the Android app');
  });

  it('shows real Android permission status as unavailable in the web preview', async () => {
    const user = await launchFromStart('Settings');
    const privacy = [...document.querySelectorAll('.settings-nav-item')].find((button) => button.textContent.includes('Privacy & security'));
    await user.click(privacy);
    await waitFor(() => expect(document.querySelector('.settings-content').textContent).toContain('Unavailable in preview'));
    expect(document.querySelector('.permission-setting .btn')).toBeNull();
    expect(document.querySelector('.settings-content').textContent).toContain('Install the Android app');
  });

  it('edits and saves a local Office document and evaluates the sample workbook', async () => {
    const user = await launchFromStart('Office Workspace');
    const editor = screen.getByRole('textbox', { name: 'Document editor' });
    await user.type(editor, ' A quick local note.');
    expect(document.querySelector('.office-statusbar').textContent).toContain('words');
    await user.click(screen.getByRole('button', { name: 'Sheets' }));
    expect(screen.getByRole('button', { name: 'D2: 1360' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Document' }));
    await user.click(screen.getByRole('button', { name: /Save to Documents/ }));
    const filename = document.querySelector('.dialog-input');
    await user.clear(filename);
    await user.type(filename, 'Brief.html');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(FS_KEY)).find((item) => item.name === 'Brief.html');
      expect(saved?.content).toContain('A quick local note.');
    });
  });

  it('switches into a first-click-safe offline Minesweeper board', async () => {
    const user = await launchFromStart('Offline Arcade');
    await user.click(screen.getByRole('button', { name: /Minesweeper/ }));
    const hiddenCell = document.querySelector('.mine-grid .mine-cell');
    await user.click(hiddenCell);
    expect(hiddenCell.classList.contains('revealed')).toBe(true);
    expect(hiddenCell.classList.contains('mine-hit')).toBe(false);
    expect(document.querySelector('.mine-board-caption').textContent).toContain('FIELD ACTIVE');
    await user.click(screen.getByRole('button', { name: /2048/ }));
    expect(document.querySelector('.game2048-board')).toBeTruthy();
    expect(document.querySelectorAll('.game2048-tile')).toHaveLength(16);
  });

  it('deals Solitaire cards and starts Snake from the offline arcade', async () => {
    const user = await launchFromStart('Offline Arcade');
    const stock = screen.getByRole('button', { name: /Draw from stock/ });
    await user.click(stock);
    expect(document.querySelectorAll('.solitaire-waste-area .solitaire-card')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: /Snake/ }));
    await user.click(screen.getByRole('button', { name: 'Start game' }));
    expect(document.querySelector('.snake-overlay')).toBeNull();
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    expect(document.querySelector('.snake-board')).toBeTruthy();
  });

  it('adds browser-supported local media to a session-only playlist', async () => {
    const oldCreate = URL.createObjectURL;
    const oldRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:local-audio');
    URL.revokeObjectURL = vi.fn();
    try {
      const user = await launchFromStart('Media Player');
      const file = new File(['local audio data'], 'voice memo.mp3', { type: 'audio/mpeg' });
      fireEvent.change(document.querySelector('.media-file-input'), { target: { files: [file] } });
      expect(await screen.findByRole('heading', { name: 'voice memo' })).toBeTruthy();
      expect(document.querySelector('.media-queue').textContent).toContain('voice memo');
      await user.click(screen.getByTitle('Close'));
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:local-audio');
    } finally {
      if (oldCreate) URL.createObjectURL = oldCreate; else delete URL.createObjectURL;
      if (oldRevoke) URL.revokeObjectURL = oldRevoke; else delete URL.revokeObjectURL;
    }
  });

  it('supports the simulated terminal file commands', async () => {
    const user = await launchFromStart('Terminal');
    const input = screen.getByRole('textbox', { name: 'Terminal command' });
    await user.type(input, 'mkdir TestFolder{Enter}');
    await waitFor(() => expect(JSON.parse(localStorage.getItem(FS_KEY)).some((item) => item.name === 'TestFolder' && item.parentId === 'alex')).toBe(true));
    await user.type(input, 'help{Enter}');
    expect(screen.getByText(/Available commands:/)).toBeTruthy();
  });

  it('renders every built-in app from the Start menu', async () => {
    const user = userEvent.setup();
    const canvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    try {
      render(<App />);
      for (const app of APPS) {
        await user.click(screen.getByRole('button', { name: 'Start menu' }));
        await user.click(screen.getByRole('button', { name: /All apps/ }));
        const allApps = document.querySelector('.start-menu .allapps-list');
        const launchButton = [...allApps.querySelectorAll('button')].find((button) => button.textContent.includes(app.name));
        expect(launchButton, `${app.name} launch entry`).toBeTruthy();
        await user.click(launchButton);
        const windowElement = document.querySelector('.win');
        expect(windowElement?.querySelector('.win-title > span:last-child')?.textContent).toBe(app.name);
        expect(windowElement?.querySelector('.win-body')?.textContent.trim().length).toBeGreaterThan(0);
        await user.click(screen.getByTitle('Close'));
      }
    } finally { canvas.mockRestore(); }
  });
});

describe('built-in calculator', () => {
  it('calculates arithmetic and keeps a history entry', async () => {
    const user = userEvent.setup();
    const { container } = render(<Calculator active={false} />);
    await user.click(screen.getByRole('button', { name: '7' }));
    await user.click(screen.getByRole('button', { name: '+' }));
    await user.click(screen.getByRole('button', { name: '8' }));
    await user.click(screen.getByRole('button', { name: '=' }));
    expect(container.querySelector('.calc-val').textContent).toBe('15');
    expect(container.querySelector('.calc-history-list').textContent).toContain('15');
  });

  it('handles divide by zero without crashing', async () => {
    const user = userEvent.setup();
    const { container } = render(<Calculator active={false} />);
    await user.click(screen.getByRole('button', { name: '1' }));
    await user.click(screen.getByRole('button', { name: '÷' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(screen.getByRole('button', { name: '=' }));
    expect(container.querySelector('.calc-val').textContent).toBe('Invalid input');
  });
});
