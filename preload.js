const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    getCertificates: () => ipcRenderer.invoke('get-certificates'),
    importCertificate: () => ipcRenderer.invoke('import-certificate'),
    analyzeCertificate: (data) => ipcRenderer.invoke('analyze-certificate', data),
    updatePassword: (data) => ipcRenderer.invoke('update-password', data),
    deleteCertificate: (id) => ipcRenderer.invoke('delete-certificate', id),
    convertToModern: (data) => ipcRenderer.invoke('convert-to-modern', data),
    exportPem: (data) => ipcRenderer.invoke('export-pem', data)
});
