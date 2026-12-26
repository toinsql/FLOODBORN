'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('navio', {
    pedir: (nome, ...a) => ipcRenderer.invoke('pedir', nome, ...a),
    ouvir: f => { ipcRenderer.on('estado', (_, e) => f(e)); },
});
