const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const certificateService = require('./services/certificateService');

let mainWindow;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1100,
        height: 800,
        title: 'PFX Manager',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        },
        backgroundColor: '#0f172a', // Dark slate
        show: false
    });

    mainWindow.loadFile('renderer/index.html');

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// manejadores de ipc (comunicación entre procesos)
ipcMain.handle('get-certificates', async () => {
    return certificateService.getCertificates();
});

ipcMain.handle('import-certificate', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
        properties: ['openFile'],
        filters: [{ name: 'Certificados', extensions: ['p12', 'pfx'] }]
    });

    if (canceled) return null;

    await certificateService.importCertificate(filePaths[0]);
    return certificateService.getCertificates();
});

ipcMain.handle('analyze-certificate', async (event, { id, password }) => {
    try {
        return await certificateService.analyzeCertificate(id, password);
    } catch (error) {
        console.error('error en el análisis:', error);
        throw error;
    }
});

ipcMain.handle('update-password', async (event, { id, password }) => {
    return certificateService.updatePassword(id, password);
});

ipcMain.handle('delete-certificate', async (event, id) => {
    await certificateService.deleteCertificate(id);
    return certificateService.getCertificates();
});

ipcMain.handle('convert-to-modern', async (event, { id, password, overwrite }) => {
    const certs = await certificateService.getCertificates();
    const cert = certs.find(c => c.id === id);
    
    if (!cert) throw new Error('certificado no encontrado');

    let filePath = cert.path;

    if (!overwrite) {
        const { canceled, filePath: chosenPath } = await dialog.showSaveDialog({
            title: 'guardar certificado moderno',
            defaultPath: cert.path,
            filters: [{ name: 'PKCS12', extensions: ['p12', 'pfx'] }]
        });

        if (canceled) return null;
        filePath = chosenPath;
    }

    try {
        await certificateService.convertToModern(id, password, filePath);

        // si el usuario reemplazó el archivo original, actualizamos la db y re-analizamos
        const certs = await certificateService.getCertificates();
        const cert = certs.find(c => c.id === id);

        if (cert && cert.path === filePath) {
            await certificateService.analyzeCertificate(id, password);
        }

        return { success: true, path: filePath };
    } catch (error) {
        console.error('error en la conversión:', error);
        throw error;
    }
});

ipcMain.handle('export-pem', async (event, { id, password }) => {
    const { canceled, filePath } = await dialog.showSaveDialog({
        title: 'exportar a pem',
        defaultPath: 'certificado.pem',
        filters: [{ name: 'PEM', extensions: ['pem'] }]
    });

    if (canceled) return null;

    // reutilizamos la lógica de opensslservice para exportar a pem
    const certs = certificateService.getCertificates();
    const cert = certs.find(c => c.id === id);

    const opensslService = require('./services/opensslService');
    await opensslService.run([
        'pkcs12',
        '-in', cert.path,
        '-passin', `pass:${password}`,
        '-nodes',
        '-out', filePath
    ]);

    return { success: true, path: filePath };
});
