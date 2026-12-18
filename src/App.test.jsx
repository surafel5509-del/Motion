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
