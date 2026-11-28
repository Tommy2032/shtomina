/**
 * Thin, defensive Win32 helpers (via koffi FFI):
 *  - CapsLock state (needed to translate physical keys to characters);
 *  - foreground window keyboard layout (automatic EN/RU detection).
 *
 * Every call is wrapped so a missing/broken native binding degrades to a
 * documented fallback instead of crashing the app.
 */

// Loaded lazily: a broken native binding must not take the whole app down.
declare const require: (id: string) => unknown;

export interface Win32Api {
  getCapsLock(): boolean;
  getForegroundWindow(): number;
  getForegroundLangId(): number | null;
  getWindowLangId(hwnd: number): number | null;
}

let cached: Win32Api | null | undefined;
let loadError: string | null = null;

const ownWindows = new Set<number>();

export function registerOwnWindow(hwnd: number): void {
  if (Number.isFinite(hwnd) && hwnd !== 0) ownWindows.add(hwnd);
}

export function unregisterOwnWindow(hwnd: number): void {
  ownWindows.delete(hwnd);
}

export function isOwnWindow(hwnd: number): boolean {
  return ownWindows.has(hwnd);
}

export function win32LoadError(): string | null {
  return loadError;
}

export function getWin32(): Win32Api | null {
  if (cached !== undefined) return cached;
  if (process.platform !== 'win32') {
    loadError = 'Win32 API is only available on Windows.';
    cached = null;
    return null;
  }
  try {
    const koffi = require('koffi') as typeof import('koffi');
    const user32 = koffi.load('user32.dll');
    const GetForegroundWindow = user32.func('uintptr_t __stdcall GetForegroundWindow()');
    const GetWindowThreadProcessId = user32.func(
      'uint32 __stdcall GetWindowThreadProcessId(uintptr_t hWnd, _Out_ uint32 *pid)'
    );
    const GetKeyboardLayout = user32.func('uintptr_t __stdcall GetKeyboardLayout(uint32 idThread)');
    const GetKeyState = user32.func('short __stdcall GetKeyState(int nVirtKey)');
    const pid = [0];

    const langForHwnd = (hwnd: number): number | null => {
      if (!hwnd) return null;
      const thread = GetWindowThreadProcessId(hwnd, pid);
      if (!thread) return null;
      const hkl = GetKeyboardLayout(thread);
      const value = Number(hkl);
      if (!Number.isFinite(value) || value === 0) return null;
      return value & 0xffff;
    };

    cached = {
      getCapsLock() {
        try {
          return (GetKeyState(0x14) & 1) === 1;
        } catch {
          return false;
        }
      },
      getForegroundWindow() {
        try {
          return Number(GetForegroundWindow());
        } catch {
          return 0;
        }
      },
      getForegroundLangId() {
        try {
          return langForHwnd(Number(GetForegroundWindow()));
        } catch {
          return null;
        }
      },
      getWindowLangId(hwnd: number) {
        try {
          return langForHwnd(hwnd);
        } catch {
          return null;
        }
      }
    };
    loadError = null;
    return cached;
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
    cached = null;
    return null;
  }
}
