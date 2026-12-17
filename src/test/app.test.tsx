import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { formatBytes, formatDeltaBytes, formatDurationMs } from '../lib/format';
import { useAppStore } from '../store/use-app-store';
import { App } from '../App';

describe('RustyDisk formatting & units', () => {
  it('formats sizes and unknown values cleanly without fake zeros', () => {
    expect(formatBytes(null)).toBe('Not supported');
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(2.4 * 1024 * 1024 * 1024)).toBe('2.4 GB');
    expect(formatDeltaBytes(-1024)).toBe('-1.0 KB');
    expect(formatDurationMs(1420)).toBe('1.42 s');
  });
});

describe('RustyDisk cockpit application & theme safety', () => {
  beforeEach(() => {
    useAppStore.getState().setThemeMode('dark');
    useAppStore.setState({
      page: 'overview',
      commandPaletteOpen: false,
      aboutOpen: false,
      pendingPrune: null,
      statusBanner: null,
    });
  });

  it('renders cockpit and switches workspaces cleanly', () => {
    render(<App />);
    expect(screen.getByText('Storage & Compute Cockpit')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Developer Vault' }));
    expect(screen.getByText('Protected Guards Active')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'AI Models & Agents' }));
    expect(screen.getByText('Guarded Agent Memory')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'System Monitor' }));
    expect(screen.getByText('Top CPU Consumers')).toBeTruthy();
    expect(screen.getByText('Top Memory Consumers')).toBeTruthy();
  });

  it('switches silicon dark and cyanotype light modes cleanly', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByText('Cyanotype Vellum (Light)'));
    expect(document.documentElement.getAttribute('data-theme')).toBe('paper');
    expect(document.documentElement.getAttribute('data-mode')).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    fireEvent.click(screen.getByText('Silicon Rig (Dark)'));
    expect(document.documentElement.getAttribute('data-theme')).toBe('obsidian');
    expect(document.documentElement.getAttribute('data-mode')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('opens dry-run confirmation dialog defaulting safely to Recycle Bin', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Developer Vault' }));
    fireEvent.click(screen.getByRole('button', { name: 'Prune Safe Builds' }));
    expect(screen.getByText('Confirm Safe Dry-Run Action')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Move to Recycle Bin' })).toBeTruthy();

    fireEvent.click(
      screen.getByRole('switch', { name: 'Permanent deletion bypass Recycle Bin' }),
    );
    expect(
      screen.getByRole('button', { name: 'Hold 1.4s to Permanently Delete' }),
    ).toBeTruthy();
  });
});
