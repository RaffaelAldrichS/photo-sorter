/**
 * preload.js
 * ==========
 * Context bridge antara Main Process dan Renderer.
 * Mengekspos API yang aman untuk digunakan oleh React UI.
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // ── Folder Operations ──
  
  /** Buka dialog pilih folder */
  openFolder: () => ipcRenderer.invoke('dialog:openFolder'),

  /** Validasi path folder (untuk drag & drop) */
  validateFolder: (folderPath) => ipcRenderer.invoke('folder:validate', folderPath),

  /** Scan folder untuk file gambar */
  scanPhotos: (folderPath) => ipcRenderer.invoke('photos:scan', folderPath),

  // ── Photo Processing ──
  
  /** Proses foto: hash + quality + analysis + face detection + clustering */
  processPhotos: (files) => ipcRenderer.invoke('photos:process', files),

  /** Ambil gambar full-size untuk compare (max 1920px) */
  getFullImage: (filePath) => ipcRenderer.invoke('photos:getFullImage', filePath),

  /** Ambil gambar resolusi asli (original) untuk preview detail */
  getOriginalImage: (filePath) => ipcRenderer.invoke('photos:getOriginalImage', filePath),

  // ── Export Operations ──
  
  /** Export hasil sortir ke folder Selected/Rejected (basic) */
  exportPhotos: (options) => ipcRenderer.invoke('photos:export', options),

  /** Export dengan opsi lanjutan (copy/move, prefix, zip) */
  exportPhotosAdvanced: (options) => ipcRenderer.invoke('photos:exportAdvanced', options),

  // ── Session Management ──
  
  /** Save session ke file JSON */
  saveSession: (sessionData) => ipcRenderer.invoke('session:save', sessionData),

  /** Load session dari file JSON */
  loadSession: () => ipcRenderer.invoke('session:load'),

  /** Clear app cache */
  clearCache: () => ipcRenderer.invoke('app:clearCache'),

  // ── Event Listeners ──
  
  /** Listener untuk progress update dari main process */
  onProgress: (callback) => {
    const handler = (_event, progress) => callback(progress);
    ipcRenderer.on('processing:progress', handler);
    // Return cleanup function
    return () => ipcRenderer.removeListener('processing:progress', handler);
  },
});
