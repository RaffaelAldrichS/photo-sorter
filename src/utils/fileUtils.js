/**
 * fileUtils.js
 * ============
 * Utilitas file system: scan folder, export hasil sortir.
 */

const fs = require('fs');
const path = require('path');

/** Ekstensi file gambar yang didukung */
const SUPPORTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.tiff', '.bmp'];

/**
 * Scan folder untuk menemukan file gambar
 * @param {string} folderPath - Path ke folder yang dipilih user
 * @returns {Promise<Array>} Array of { name, path, size }
 */
async function scanFolder(folderPath) {
  const entries = await fs.promises.readdir(folderPath, { withFileTypes: true });

  const files = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!SUPPORTED_EXTENSIONS.includes(ext)) continue;

    const fullPath = path.join(folderPath, entry.name);
    const stat = await fs.promises.stat(fullPath);

    files.push({
      name: entry.name,
      path: fullPath,
      size: stat.size,
    });
  }

  // Urutkan berdasarkan nama file
  files.sort((a, b) => a.name.localeCompare(b.name));

  return files;
}

/**
 * Export foto ke folder Selected dan Rejected.
 * File di-copy (bukan di-move) agar file asli tidak terganggu.
 *
 * @param {string} sourceFolder - Folder sumber
 * @param {Array<string>} selectedFiles - Path file yang di-keep
 * @param {Array<string>} rejectedFiles - Path file yang di-reject
 * @returns {Promise<Object>} Hasil export
 */
async function exportPhotos(sourceFolder, selectedFiles, rejectedFiles) {
  const selectedDir = path.join(sourceFolder, 'Selected');
  const rejectedDir = path.join(sourceFolder, 'Rejected');

  // Buat folder output
  await fs.promises.mkdir(selectedDir, { recursive: true });
  await fs.promises.mkdir(rejectedDir, { recursive: true });

  // Copy file Selected
  for (const file of selectedFiles) {
    const dest = path.join(selectedDir, path.basename(file));
    await fs.promises.copyFile(file, dest);
  }

  // Copy file Rejected
  for (const file of rejectedFiles) {
    const dest = path.join(rejectedDir, path.basename(file));
    await fs.promises.copyFile(file, dest);
  }

  return {
    selectedCount: selectedFiles.length,
    rejectedCount: rejectedFiles.length,
    selectedDir,
    rejectedDir,
  };
}

/**
 * Export foto dengan opsi lanjutan.
 *
 * @param {Object} options
 * @param {string} options.sourceFolder - Folder sumber
 * @param {Array<string>} options.selectedFiles - Path file yang di-keep
 * @param {Array<string>} options.rejectedFiles - Path file yang di-reject
 * @param {Array<string>} options.favoriteFiles - Path file favorit
 * @param {string} options.mode - 'copy' atau 'move'
 * @param {string} options.selectedPrefix - Prefix untuk file selected (e.g., 'selected_')
 * @param {string} options.rejectedPrefix - Prefix untuk file rejected (e.g., 'rejected_')
 * @param {boolean} options.includeFavorites - Pisahkan folder Favorites
 * @param {string} options.outputFolder - Folder output custom (opsional)
 * @returns {Promise<Object>} Hasil export
 */
async function exportPhotosAdvanced(options) {
  const {
    sourceFolder,
    selectedFiles = [],
    rejectedFiles = [],
    favoriteFiles = [],
    mode = 'copy',
    selectedPrefix = '',
    rejectedPrefix = '',
    includeFavorites = false,
    outputFolder = null,
  } = options;

  const baseDir = outputFolder || sourceFolder;
  const selectedDir = path.join(baseDir, 'Selected');
  const rejectedDir = path.join(baseDir, 'Rejected');
  const favoritesDir = includeFavorites ? path.join(baseDir, 'Favorites') : null;

  // Buat folder output
  await fs.promises.mkdir(selectedDir, { recursive: true });
  await fs.promises.mkdir(rejectedDir, { recursive: true });
  if (favoritesDir) {
    await fs.promises.mkdir(favoritesDir, { recursive: true });
  }

  const fileOperation = mode === 'move' ? fs.promises.rename : fs.promises.copyFile;
  let movedCount = 0;
  let copiedCount = 0;

  // Process Selected (exclude favorites if separate)
  const selectedToProcess = includeFavorites
    ? selectedFiles.filter((f) => !favoriteFiles.includes(f))
    : selectedFiles;

  for (const file of selectedToProcess) {
    const baseName = path.basename(file);
    const newName = selectedPrefix ? `${selectedPrefix}${baseName}` : baseName;
    const dest = path.join(selectedDir, newName);
    
    try {
      await fileOperation(file, dest);
      mode === 'move' ? movedCount++ : copiedCount++;
    } catch (e) {
      console.error(`Failed to ${mode} ${file}:`, e.message);
    }
  }

  // Process Rejected
  for (const file of rejectedFiles) {
    const baseName = path.basename(file);
    const newName = rejectedPrefix ? `${rejectedPrefix}${baseName}` : baseName;
    const dest = path.join(rejectedDir, newName);
    
    try {
      await fileOperation(file, dest);
      mode === 'move' ? movedCount++ : copiedCount++;
    } catch (e) {
      console.error(`Failed to ${mode} ${file}:`, e.message);
    }
  }

  // Process Favorites (if separate)
  if (includeFavorites && favoritesDir) {
    for (const file of favoriteFiles) {
      const dest = path.join(favoritesDir, path.basename(file));
      try {
        await fileOperation(file, dest);
        mode === 'move' ? movedCount++ : copiedCount++;
      } catch (e) {
        console.error(`Failed to ${mode} ${file}:`, e.message);
      }
    }
  }

  return {
    selectedCount: selectedToProcess.length,
    rejectedCount: rejectedFiles.length,
    favoritesCount: includeFavorites ? favoriteFiles.length : 0,
    mode,
    movedCount,
    copiedCount,
    selectedDir,
    rejectedDir,
    favoritesDir,
  };
}

/**
 * Create a simple manifest file for ZIP export.
 * Note: Full ZIP creation requires additional library like archiver.
 *
 * @param {Object} options - Export options
 * @returns {Promise<Object>} Manifest details
 */
async function createZipExport(options) {
  // For full ZIP support, we'd need to add 'archiver' package
  // For now, create a manifest that can be used with external tools
  const { sourceFolder, selectedFiles, rejectedFiles, favoriteFiles = [] } = options;

  const manifest = {
    created: new Date().toISOString(),
    sourceFolder,
    selected: selectedFiles.map((f) => path.basename(f)),
    rejected: rejectedFiles.map((f) => path.basename(f)),
    favorites: favoriteFiles.map((f) => path.basename(f)),
    totalSelected: selectedFiles.length,
    totalRejected: rejectedFiles.length,
    totalFavorites: favoriteFiles.length,
  };

  const manifestPath = path.join(sourceFolder, 'export-manifest.json');
  await fs.promises.writeFile(manifestPath, JSON.stringify(manifest, null, 2));

  return {
    manifestPath,
    message: 'Manifest created. For ZIP export, use external tools or add archiver package.',
  };
}

module.exports = {
  scanFolder,
  exportPhotos,
  exportPhotosAdvanced,
  createZipExport,
  SUPPORTED_EXTENSIONS,
};
