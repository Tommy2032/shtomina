// Diagnostic probe: verifies that the global low-level keyboard hook works
// inside Electron and prints the raw identifiers reported by libuiohook.
// Run with: npx electron scripts/probe-hook.cjs
const { app } = require('electron');
const { uIOhook, UiohookKey } = require('uiohook-napi');
const { execFile } = require('node:child_process');

const events = [];

uIOhook.on('keydown', (e) => {
  events.push({ type: 'down', keycode: e.keycode, rawcode: e.rawcode });
  console.log('DOWN', JSON.stringify({ keycode: e.keycode, rawcode: e.rawcode }), 'VC_A=', UiohookKey.A);
});
uIOhook.on('keyup', (e) => {
  events.push({ type: 'up', keycode: e.keycode, rawcode: e.rawcode });
  console.log('UP  ', JSON.stringify({ keycode: e.keycode, rawcode: e.rawcode }));
});

const ps = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class K {
  [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
}
"@
$keys = @(0x41, 0x10, 0x51, 0x0D, 0x25)
foreach ($k in $keys) {
  [K]::keybd_event([byte]$k, 0, 0, [UIntPtr]::Zero)
  Start-Sleep -Milliseconds 70
  [K]::keybd_event([byte]$k, 0, 2, [UIntPtr]::Zero)
  Start-Sleep -Milliseconds 70
}
`;

app.whenReady().then(() => {
  console.log('ELECTRON', process.versions.electron, 'NODE', process.versions.node);
  try {
    uIOhook.start();
    console.log('hook started');
  } catch (err) {
    console.error('hook failed', err);
    app.quit();
    return;
  }
  setTimeout(() => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], (err, stdout, stderr) => {
      if (err) console.error('send failed', err.message, stderr);
    });
  }, 700);
  setTimeout(() => {
    console.log('TOTAL EVENTS', events.length);
    try { uIOhook.stop(); } catch {}
    app.quit();
  }, 5000);
});

app.on('window-all-closed', () => {});
