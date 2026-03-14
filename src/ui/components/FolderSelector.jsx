/**
 * FolderSelector.jsx
 * ==================
 * Komponen untuk memilih folder foto.
 * Menampilkan drop zone yang bisa diklik untuk membuka dialog pemilih folder.
 * Mendukung drag & drop folder di Electron.
 */

import React, { useState, useCallback } from 'react';

function FolderSelector({ onSelect, isLoading = false }) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState(null);

  const handleClick = async () => {
    if (isLoading) return;
    setError(null);
    try {
      const folderPath = await window.electronAPI.openFolder();
      if (folderPath) {
        onSelect(folderPath);
      }
    } catch (err) {
      setError('Gagal membuka folder: ' + err.message);
    }
  };

  const handleDrop = useCallback(async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    setError(null);

    if (isLoading) return;

    // Electron menyediakan path langsung dari dataTransfer.files
    const files = e.dataTransfer.files;
    
    if (files.length === 0) {
      setError('Tidak ada folder yang di-drop');
      return;
    }

    // Ambil path dari file pertama yang di-drop
    const droppedPath = files[0].path;
    
    if (!droppedPath) {
      setError('Tidak dapat membaca path folder. Coba klik untuk browse.');
      return;
    }

    // Validasi apakah path adalah folder
    try {
      const isValid = await window.electronAPI.validateFolder(droppedPath);
      if (isValid) {
        onSelect(droppedPath);
      } else {
        setError('Path bukan folder yang valid atau tidak ada file foto.');
      }
    } catch (err) {
      setError('Error validasi folder: ' + err.message);
    }
  }, [isLoading, onSelect]);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isLoading) {
      setDragging(true);
    }
  }, [isLoading]);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
  }, []);

  return (
    <div className="folder-selector">
      <div
        className={`drop-zone ${dragging ? 'dragging' : ''} ${isLoading ? 'loading' : ''}`}
        onClick={handleClick}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {isLoading ? (
          <>
            <div className="loading-spinner">⏳</div>
            <h2>Memproses foto...</h2>
            <p>Mohon tunggu sebentar</p>
          </>
        ) : (
          <>
            <div className="drop-icon">📁</div>
            <h2>Pilih Folder Foto</h2>
            <p>Klik untuk browse atau drag & drop folder di sini</p>
            <p className="hint">Format didukung: JPG, PNG, WebP, TIFF, BMP</p>
            {error && <p className="error-text">{error}</p>}
          </>
        )}
      </div>
    </div>
  );
}

export default FolderSelector;
