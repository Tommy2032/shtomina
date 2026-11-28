/**
 * Automatic EN/RU keyboard layout detection.
 *
 * Windows keeps a keyboard layout per window thread, so the only reliable way
 * to know what the user is typing in another application is to ask the OS for
 * the layout of the foreground window's thread.
 *
 * Primary backend: Win32 GetKeyboardLayout via koffi (in-process, ~0.6s poll).
 * Fallback backend: a long-lived PowerShell helper that polls the same API, for
 * the rare case where the native binding is unavailable.
 */

import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { getWin32, isOwnWindow, win32LoadError } from './system';
import type { Lang, LayoutDetectorStatus, LayoutInfo } from '../shared/types';

const LANG_RU = 0x19;
const LANG_EN = 0x09;

/** Map a Windows LANGID to one of the two supported layouts. */
export function langFromLangId(langId: number): Lang | null {
  const primary = langId & 0x3ff;
  if (primary === LANG_RU) return 'ru';
  if (primary === LANG_EN) return 'en';
  return null;
}

const PS_SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
$src = @"
using System;
using System.Runtime.InteropServices;
public static class SfkKbd {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, IntPtr pid);
  [DllImport("user32.dll")] public static extern IntPtr GetKeyboardLayout(uint idThread);
}
"@
Add-Type -TypeDefinition $src
$last = -1
while ($true) {
  $h = [SfkKbd]::GetForegroundWindow()
  $t = [SfkKbd]::GetWindowThreadProcessId($h, [IntPtr]::Zero)
  $l = ([SfkKbd]::GetKeyboardLayout($t).ToInt64() -band 0xFFFF)
  if ($l -ne $last) {
    Write-Output ("{0:X4}" -f $l)
    $last = $l
  }
  Start-Sleep -Milliseconds 600
}
`;

export class LayoutDetector {
  private timer: NodeJS.Timeout | null = null;
  private ps: ChildProcessWithoutNullStreams | null = null;
  private status: LayoutDetectorStatus = { available: false, backend: 'none' };
  private lastLang: Lang | null = null;
  private running = false;

  constructor(private readonly onChange: (info: LayoutInfo) => void) {}

  getStatus(): LayoutDetectorStatus {
    return { ...this.status, lastLang: this.lastLang ?? undefined };
  }

  start(): LayoutDetectorStatus {
    if (this.running) return this.getStatus();
    this.running = true;

    const api = getWin32();
    if (api) {
      this.status = { available: true, backend: 'win32' };
      this.pollWin32();
      this.timer = setInterval(() => this.pollWin32(), 600);
      return this.getStatus();
    }

    const started = this.startPowerShell();
    if (!started) {
      this.status = {
        available: false,
        backend: 'none',
        error: win32LoadError() ?? 'No layout detection backend available.'
      };
      this.running = false;
    }
    return this.getStatus();
  }

  stop(): void {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ps) {
      try {
        this.ps.kill();
      } catch {
        /* ignore */
      }
      this.ps = null;
    }
    this.status = { ...this.status, available: this.status.backend !== 'none' };
  }

  private pollWin32(): void {
    const api = getWin32();
    if (!api) return;
    try {
      const hwnd = api.getForegroundWindow();
      if (hwnd && isOwnWindow(hwnd)) return;
      const langId = api.getForegroundLangId();
      if (langId === null) return;
      this.applyLang(langId, `0x${langId.toString(16).padStart(4, '0')}`);
    } catch (err) {
      console.error('[layout] poll failed', err);
    }
  }

  private applyLang(langId: number, detail: string): void {
    const lang = langFromLangId(langId);
    if (!lang) return; // Unsupported layout: keep the current one.
    if (lang === this.lastLang) return;
    this.lastLang = lang;
    try {
      this.onChange({ lang, source: 'os', detail });
    } catch (err) {
      console.error('[layout] change listener failed', err);
    }
  }

  private startPowerShell(): boolean {
    if (process.platform !== 'win32') return false;
    try {
      const child = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', PS_SCRIPT],
        { windowsHide: true }
      );
      this.ps = child;
      this.status = { available: true, backend: 'powershell' };
      let buffer = '';
      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk: string) => {
        buffer += chunk;
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          const hex = line.trim();
          if (!/^[0-9a-fA-F]{1,4}$/.test(hex)) continue;
          this.applyLang(parseInt(hex, 16), `0x${hex}`);
        }
      });
      child.on('error', (err) => {
        this.status = { available: false, backend: 'none', error: err.message };
        this.ps = null;
      });
      child.on('exit', () => {
        this.ps = null;
      });
      return true;
    } catch (err) {
      this.status = {
        available: false,
        backend: 'none',
        error: err instanceof Error ? err.message : String(err)
      };
      return false;
    }
  }
}
