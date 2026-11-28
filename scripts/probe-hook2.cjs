const { app } = require('electron');
const { uIOhook } = require('uiohook-napi');
const { execFile } = require('node:child_process');

const seen = [];
uIOhook.on('keydown', (e) => {
  seen.push(e);
  console.log('EV', JSON.stringify(e), 'KEYS', Object.keys(e).join(','));
});

const ps = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class K {
  [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
}
"@
function Send([int]$vk, [int]$flags) {
  [K]::keybd_event([byte]$vk, 0, [uint32]$flags, [UIntPtr]::Zero)
  Start-Sleep -Milliseconds 60
  [K]::keybd_event([byte]$vk, 0, [uint32]($flags -bor 2), [UIntPtr]::Zero)
  Start-Sleep -Milliseconds 60
}
# extended flag = 1
Send 0xA3 1   # right ctrl
Send 0xA1 0   # right shift
Send 0xA5 1   # right alt
Send 0x2D 1   # insert
Send 0x24 1   # home
Send 0x2E 1   # delete
Send 0x26 1   # up
Send 0x60 0   # numpad 0
Send 0x6F 1   # numpad divide
Send 0x0D 1   # numpad enter
Send 0x5B 1   # left win
Send 0x5D 1   # menu
Send 0x14 0   # caps lock
Send 0xBA 0   # semicolon
Send 0xDB 0   # [
Send 0xDC 0   # backslash
Send 0xC0 0   # backquote
Send 0x09 0   # tab
Send 0x08 0   # backspace
Send 0x70 0   # F1
`;

app.whenReady().then(() => {
  uIOhook.start();
  setTimeout(() => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], () => {}), 500);
  setTimeout(() => { console.log('COUNT', seen.length); app.quit(); }, 7000);
});
app.on('window-all-closed', () => {});
