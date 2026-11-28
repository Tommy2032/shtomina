import { contextBridge, ipcRenderer } from 'electron';
import { IPC, type DesktopApi } from '../shared/ipc';

function subscribe<T>(channel: string, callback: (payload: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, payload: T) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const api: DesktopApi = {
  platform: process.platform,
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet),
  setSettings: (patch) => ipcRenderer.invoke(IPC.settingsSet, patch),
  resetSettings: () => ipcRenderer.invoke(IPC.settingsReset),
  getStatus: () => ipcRenderer.invoke(IPC.statusGet),
  getDiagnostics: () => ipcRenderer.invoke(IPC.diagnostics),
  setShortcut: (accelerator) => ipcRenderer.invoke(IPC.shortcutSet, accelerator),
  hideOverlay: () => ipcRenderer.send(IPC.overlayHide),
  showOverlay: () => ipcRenderer.send(IPC.overlayShow),
  toggleOverlay: () => ipcRenderer.send(IPC.overlayToggle),
  openSettings: () => ipcRenderer.send(IPC.settingsOpen),
  quit: () => ipcRenderer.send(IPC.appQuit),
  notify: (payload) => ipcRenderer.send(IPC.appNotify, payload),
  beginDrag: () => ipcRenderer.send(IPC.overlayDragStart),
  endDrag: () => ipcRenderer.send(IPC.overlayDragEnd),
  beginResize: (edge) => ipcRenderer.send(IPC.overlayResizeStart, edge),
  endResize: () => ipcRenderer.send(IPC.overlayResizeEnd),
  windowControl: (action) => ipcRenderer.send(IPC.windowControl, action),
  commandOverlay: (command) => ipcRenderer.send(IPC.overlayCommandSend, command),
  reportTrainingState: (active) => ipcRenderer.send(IPC.trainingState, active),
  getTrainingState: () => ipcRenderer.invoke(IPC.trainingStateGet),
  onTrainingState: (cb) => subscribe(IPC.trainingState, cb),
  setLanguage: (lang) => {
    void ipcRenderer.invoke(IPC.settingsSet, { language: lang });
  },
  onSettings: (cb) => subscribe(IPC.settingsChanged, cb),
  onKeyEvent: (cb) => subscribe(IPC.keyEvent, cb),
  onLayout: (cb) => subscribe(IPC.layoutChanged, cb),
  onStatus: (cb) => subscribe(IPC.statusChanged, cb),
  onCommand: (cb) => subscribe(IPC.overlayCommand, cb)
};

contextBridge.exposeInMainWorld('api', api);
