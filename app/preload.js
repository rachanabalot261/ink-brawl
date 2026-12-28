const { contextBridge, ipcRenderer } = require('electron');
const on = ch => fn => ipcRenderer.on(ch, (e, v) => fn(v));
contextBridge.exposeInMainWorld('host', {
  onWindows: on('windows'), onFoot: on('foot'), onFocus: on('focus'), onToggle: on('toggle'),
  ignore: v => ipcRenderer.send('ignore', v),
  desktop: v => ipcRenderer.send('desktop', v),
  focusMe: () => ipcRenderer.send('focus-me'),
  screenSource: () => ipcRenderer.invoke('screen-source'),
  minimize: () => ipcRenderer.send('minimize'),
  close: () => ipcRenderer.send('close')
});
