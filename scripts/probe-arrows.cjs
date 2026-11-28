const { app } = require('electron');
const { uIOhook } = require('uiohook-napi');
const { execFile } = require('node:child_process');

const seen = [];
uIOhook.on('keydown', (e) => {
  if (e.keycode === 0x14) return; // ignore the CapsLock toggle
  seen.push(e.keycode);
  console.log('KC', e.keycode, '0x' + e.keycode.toString(16).toUpperCase());
});

const ps = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class K2 {
  [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
}
"@
function Tap([int]$vk, [int]$flags) {
  [K2]::keybd_event([byte]$vk, 0, [uint32]$flags, [UIntPtr]::Zero)
  Start-Sleep -Milliseconds 90
  [K2]::keybd_event([byte]$vk, 0, [uint32]($flags -bor 2), [UIntPtr]::Zero)
  Start-Sleep -Milliseconds 90
}
Tap 0x26 1   # up
Tap 0x28 1   # down
Tap 0x25 1   # left
Tap 0x27 1   # right
Tap 0x2D 1   # insert
Tap 0x24 1   # home
Tap 0x23 1   # end
Tap 0x21 1   # page up
Tap 0x22 1   # page down
Tap 0x2E 1   # delete
Tap 0x30 0   # 0
Tap 0x41 0   # A
`;

app.whenReady().then(() => {
  uIOhook.start();
  setTimeout(() => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], () => {}), 400);
  setTimeout(() => {
    console.log('SEEN', JSON.stringify(seen));
    app.quit();
  }, 5000);
});
app.on('window-all-closed', () => {});
