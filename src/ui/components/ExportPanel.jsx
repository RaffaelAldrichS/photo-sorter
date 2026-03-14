/**
 * ExportPanel.jsx
 * ===============
 * Panel export untuk menyalin foto ke folder Selected/Rejected.
 * Menampilkan ringkasan jumlah foto per kategori sebelum export.
 *
 * Fitur:
 * - Copy atau Move file
 * - Prefix untuk nama file
 * - Folder terpisah untuk Favorites
 * - Custom output folder
 */

import React, { useState } from 'react';

function ExportPanel({ photos, sourceFolder, onExport, onBack }) {
  const [mode, setMode] = useState('copy'); // 'copy' or 'move'
  const [selectedPrefix, setSelectedPrefix] = useState('');
  const [rejectedPrefix, setRejectedPrefix] = useState('');
  const [separateFavorites, setSeparateFavorites] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [exportResult, setExportResult] = useState(null);

  const keepPhotos = photos.filter((p) => p.status === 'keep');
  const favoritePhotos = photos.filter((p) => p.status === 'favorite');
  const rejectPhotos = photos.filter((p) => p.status === 'reject');
  const unmarkedPhotos = photos.filter((p) => p.status === 'none');

  const totalSelected = separateFavorites
    ? keepPhotos.length
    : keepPhotos.length + favoritePhotos.length;

  const handleExport = async () => {
    setIsExporting(true);
    setExportResult(null);

    try {
      const selectedFiles = separateFavorites
        ? keepPhotos.map((p) => p.path)
        : [...keepPhotos, ...favoritePhotos].map((p) => p.path);

      const result = await window.electronAPI.exportPhotosAdvanced({
        sourceFolder,
        selectedFiles,
        rejectedFiles: rejectPhotos.map((p) => p.path),
        favoriteFiles: favoritePhotos.map((p) => p.path),
        mode,
        selectedPrefix,
        rejectedPrefix,
        includeFavorites: separateFavorites,
      });

      setExportResult({
        success: true,
        message: `Export berhasil! ${result.copiedCount || result.movedCount} file ${mode === 'copy' ? 'disalin' : 'dipindahkan'}.`,
        details: result,
      });
    } catch (error) {
      setExportResult({
        success: false,
        message: `Export gagal: ${error.message}`,
      });
    }

    setIsExporting(false);
  };

  const handleLegacyExport = () => {
    // Fallback to old export for compatibility
    onExport();
  };

  return (
    <div className="export-panel">
      <h2>Export Hasil Sortir</h2>

      {/* Ringkasan jumlah */}
      <div className="export-summary">
        <div className="export-stat keep">
          <span className="export-count">{keepPhotos.length}</span>
          <span className="export-label">Keep</span>
        </div>
        <div className="export-stat favorite">
          <span className="export-count">{favoritePhotos.length}</span>
          <span className="export-label">Favorite</span>
        </div>
        <div className="export-stat reject">
          <span className="export-count">{rejectPhotos.length}</span>
          <span className="export-label">Rejected</span>
        </div>
        <div className="export-stat unmarked">
          <span className="export-count">{unmarkedPhotos.length}</span>
          <span className="export-label">Unmarked</span>
        </div>
      </div>

      {/* Peringatan jika ada foto belum ditandai */}
      {unmarkedPhotos.length > 0 && (
        <div className="export-warning">
          ⚠️ {unmarkedPhotos.length} foto belum ditandai dan tidak akan di-export.
        </div>
      )}

      {/* Export Options */}
      <div className="export-options">
        <h3>Opsi Export</h3>

        {/* Mode: Copy or Move */}
        <div className="option-group">
          <label>Mode:</label>
          <div className="radio-group">
            <label className={mode === 'copy' ? 'active' : ''}>
              <input
                type="radio"
                name="mode"
                value="copy"
                checked={mode === 'copy'}
                onChange={() => setMode('copy')}
              />
              📋 Copy
              <span className="option-hint">File asli tidak diubah</span>
            </label>
            <label className={mode === 'move' ? 'active' : ''}>
              <input
                type="radio"
                name="mode"
                value="move"
                checked={mode === 'move'}
                onChange={() => setMode('move')}
              />
              📦 Move
              <span className="option-hint">File dipindahkan</span>
            </label>
          </div>
        </div>

        {/* Separate Favorites */}
        <div className="option-group">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={separateFavorites}
              onChange={(e) => setSeparateFavorites(e.target.checked)}
            />
            Pisahkan folder Favorites (⭐)
          </label>
        </div>

        {/* Prefix options */}
        <div className="option-group">
          <label>Prefix nama file (opsional):</label>
          <div className="prefix-inputs">
            <div className="prefix-input">
              <span className="prefix-label">Selected:</span>
              <input
                type="text"
                placeholder="e.g., selected_"
                value={selectedPrefix}
                onChange={(e) => setSelectedPrefix(e.target.value)}
              />
            </div>
            <div className="prefix-input">
              <span className="prefix-label">Rejected:</span>
              <input
                type="text"
                placeholder="e.g., rejected_"
                value={rejectedPrefix}
                onChange={(e) => setRejectedPrefix(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Preview output structure */}
      <div className="export-info">
        <h3>Struktur Output</h3>
        <ul className="folder-structure">
          <li>
            <strong>/Selected/</strong> — {totalSelected} foto
            {selectedPrefix && <span className="prefix-preview"> (prefix: {selectedPrefix})</span>}
          </li>
          {separateFavorites && favoritePhotos.length > 0 && (
            <li>
              <strong>/Favorites/</strong> — {favoritePhotos.length} foto
            </li>
          )}
          <li>
            <strong>/Rejected/</strong> — {rejectPhotos.length} foto
            {rejectedPrefix && <span className="prefix-preview"> (prefix: {rejectedPrefix})</span>}
          </li>
        </ul>
        <p className="export-note">
          {mode === 'copy'
            ? 'File asli tidak akan dimodifikasi atau dihapus.'
            : '⚠️ File akan dipindahkan dari lokasi asli.'}
        </p>
      </div>

      {/* Export result message */}
      {exportResult && (
        <div className={`export-result ${exportResult.success ? 'success' : 'error'}`}>
          {exportResult.message}
        </div>
      )}

      {/* Tombol aksi */}
      <div className="export-actions">
        <button className="btn btn-secondary" onClick={onBack} disabled={isExporting}>
          ← Kembali ke Review
        </button>
        <button
          className="btn btn-primary btn-large"
          onClick={handleExport}
          disabled={(keepPhotos.length === 0 && rejectPhotos.length === 0 && favoritePhotos.length === 0) || isExporting}
        >
          {isExporting ? '⏳ Exporting...' : `📁 Export ${mode === 'copy' ? '(Copy)' : '(Move)'}`}
        </button>
      </div>

      {/* Quick export option */}
      <div className="quick-export">
        <button className="btn btn-sm btn-link" onClick={handleLegacyExport}>
          Export Cepat (Copy semua ke Selected/Rejected)
        </button>
      </div>
    </div>
  );
}

export default ExportPanel;
