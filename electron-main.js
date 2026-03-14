/**
 * electron-main.js
 * ================
 * Entry point Electron (Main Process).
 * Menangani window, IPC dengan renderer, dan image processing via sharp.
 */

const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { processPhotos, clearThumbnailCache } = require('./src/main');
const { scanFolder, exportPhotos, exportPhotosAdvanced, createZipExport } = require('./src/utils/fileUtils');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'Photo Sorter',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'public', 'index.html'));

  // Buka DevTools hanya saat development
  if (!app.isPackaged) {
    mainWindow.webContents.openDevTools();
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

// ──────────────────────────────────────────
//  IPC HANDLERS
// ──────────────────────────────────────────

/**
 * Buka dialog untuk memilih folder
 */
ipcMain.handle('dialog:openFolder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Pilih Folder Foto',
  });
  if (result.canceled) return null;
  return result.filePaths[0];
});

/**
 * Validasi path folder (untuk drag & drop)
 * Cek apakah path adalah folder yang valid
 */
ipcMain.handle('folder:validate', async (_event, folderPath) => {
  try {
    const stat = await fs.promises.stat(folderPath);
    return stat.isDirectory();
  } catch (e) {
    return false;
  }
});

/**
 * Scan folder untuk menemukan file gambar
 */
ipcMain.handle('photos:scan', async (_event, folderPath) => {
  return await scanFolder(folderPath);
});

/**
 * Proses semua foto: hash, quality scoring, clustering
 * Mengirim progress update ke renderer via webContents.send
 */
ipcMain.handle('photos:process', async (_event, files) => {
  const onProgress = (progress) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('processing:progress', progress);
    }
  };
  return await processPhotos(files, onProgress);
});

/**
 * Ambil gambar full-size (di-resize max 1920px) untuk compare view
 */
ipcMain.handle('photos:getFullImage', async (_event, filePath) => {
  const sharp = require('sharp');
  try {
    const buffer = await sharp(filePath)
      .resize(1920, 1080, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 90 })
      .toBuffer();
    return `data:image/jpeg;base64,${buffer.toString('base64')}`;
  } catch (err) {
    console.error('Error loading full image:', err);
    return null;
  }
});

/**
 * Ambil gambar resolusi asli (original, tanpa resize)
 */
ipcMain.handle('photos:getOriginalImage', async (_event, filePath) => {
  const sharp = require('sharp');
  try {
    const metadata = await sharp(filePath).metadata();
    const buffer = await sharp(filePath)
      .jpeg({ quality: 95 })
      .toBuffer();
    return {
      dataUrl: `data:image/jpeg;base64,${buffer.toString('base64')}`,
      width: metadata.width,
      height: metadata.height,
    };
  } catch (err) {
    console.error('Error loading original image:', err);
    return null;
  }
});

/**
 * Export foto ke folder Selected dan Rejected (basic)
 */
ipcMain.handle('photos:export', async (_event, options) => {
  return await exportPhotos(options.sourceFolder, options.selectedFiles, options.rejectedFiles);
});

/**
 * Export foto dengan opsi lanjutan (copy/move, prefix, zip)
 */
ipcMain.handle('photos:exportAdvanced', async (_event, options) => {
  return await exportPhotosAdvanced(options);
});

/**
 * Clear cache saat reset
 */
ipcMain.handle('app:clearCache', async () => {
  clearThumbnailCache();
  return true;
});

/**
 * Save session ke file
 */
ipcMain.handle('session:save', async (_event, sessionData) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Save Session',
    defaultPath: 'photo-sorter-session.json',
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  
  if (result.canceled) return null;
  
  await fs.promises.writeFile(result.filePath, JSON.stringify(sessionData, null, 2));
  return result.filePath;
});

/**
 * Load session dari file
 */
ipcMain.handle('session:load', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Load Session',
    filters: [{ name: 'JSON', extensions: ['json'] }],
    properties: ['openFile'],
  });
  
  if (result.canceled) return null;
  
  const content = await fs.promises.readFile(result.filePaths[0], 'utf-8');
  return JSON.parse(content);
});
