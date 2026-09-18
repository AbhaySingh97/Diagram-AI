const { app, BrowserWindow, shell, dialog, ipcMain } = require('electron');
const path = require('path');

// electron-updater — auto-update from GitHub Releases
let autoUpdater;
try {
  autoUpdater = require('electron-updater').autoUpdater;
} catch (e) {
  autoUpdater = null; // dev environment without native module
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 1000,
    minHeight: 650,
    title: 'Diagram AI',
    backgroundColor: '#ffffff',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false // Allows requests to localhost (LM Studio / Ollama) without CORS friction
    }
  });

  // Load the built production HTML
  const indexPath = path.join(__dirname, '../dist/index.html');
  mainWindow.loadFile(indexPath);

  // Open external links (e.g. "Open in Draw.io") in system browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // ── Auto-updater ──────────────────────────────────────────────────────────
  if (autoUpdater && !process.env.ELECTRON_IS_DEV && app.isPackaged) {
    autoUpdater.autoDownload = true;       // download silently in background
    autoUpdater.autoInstallOnAppQuit = true; // apply on next quit

    autoUpdater.on('update-downloaded', (info) => {
      dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: 'Update Ready',
        message: `Version ${info.version} has been downloaded.`,
        detail: 'Restart now to apply the update, or it will install automatically when you next quit.',
        buttons: ['Restart Now', 'Later'],
        defaultId: 0
      }).then(({ response }) => {
        if (response === 0) autoUpdater.quitAndInstall();
      });
    });

    autoUpdater.on('error', (err) => {
      console.error('Auto-updater error:', err.message);
    });

    // Check for update 3 seconds after window is ready
    mainWindow.webContents.once('did-finish-load', () => {
      setTimeout(() => autoUpdater.checkForUpdates(), 3000);
    });
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

