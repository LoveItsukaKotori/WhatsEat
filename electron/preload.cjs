const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('mealWheel', {
  loadData: () => ipcRenderer.invoke('meal-data:load'),
  saveData: (data) => ipcRenderer.invoke('meal-data:save', data),
})
