/**
 * Settings.jsx
 * =============
 * Komponen pengaturan untuk kustomisasi keyboard shortcuts.
 * Menyediakan UI untuk melihat dan mengubah shortcuts.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  getShortcuts,
  saveShortcuts,
  resetShortcuts,
  formatKeyForDisplay,
  DEFAULT_SHORTCUTS,
} from '../../config/shortcuts';

function Settings({ onClose }) {
  const [shortcuts, setShortcuts] = useState(getShortcuts());
  const [editingKey, setEditingKey] = useState(null);
  const [tempKey, setTempKey] = useState('');
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  // Listener untuk capture keyboard input saat editing
  const handleKeyDown = useCallback((e) => {
    if (!editingKey) return;
    
    e.preventDefault();
    e.stopPropagation();

    // Ignore modifier-only keys
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) {
      return;
    }

    let key = e.key.toLowerCase();
    
    // Build key combo
    let combo = [];
    if (e.ctrlKey) combo.push('ctrl');
    if (e.altKey) combo.push('alt');
    if (e.shiftKey) combo.push('shift');
    combo.push(key);

    setTempKey(combo.join('+'));
  }, [editingKey]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const startEditing = (key) => {
    setEditingKey(key);
    setTempKey('');
    setError(null);
    setSaved(false);
  };

  const confirmEdit = () => {
    if (!tempKey) {
      setEditingKey(null);
      return;
    }

    // Check for duplicates
    const duplicate = Object.entries(shortcuts).find(
      ([k, v]) => k !== editingKey && v === tempKey
    );

    if (duplicate) {
      setError(`Key "${tempKey}" sudah digunakan untuk "${getActionLabel(duplicate[0])}"`);
      return;
    }

    const updated = { ...shortcuts, [editingKey]: tempKey };
    setShortcuts(updated);
    saveShortcuts(updated);
    setEditingKey(null);
    setTempKey('');
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setTempKey('');
    setError(null);
  };

  const handleReset = () => {
    const defaultShortcuts = resetShortcuts();
    setShortcuts(defaultShortcuts);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const getActionLabel = (key) => {
    const labels = {
      keep: 'Keep / Pilih',
      reject: 'Reject / Tolak',
      favorite: 'Favorite / Favorit',
      nextPhoto: 'Foto Berikutnya',
      prevPhoto: 'Foto Sebelumnya',
      compare: 'Mode Compare',
      skip: 'Skip / Lewati',
      undo: 'Undo Terakhir',
      preview: 'Preview Full',
      export: 'Export Hasil',
      settings: 'Buka Settings',
      help: 'Bantuan',
    };
    return labels[key] || key;
  };

  const getActionDescription = (key) => {
    const descriptions = {
      keep: 'Tandai foto sebagai dipilih, akan di-export ke folder Selected',
      reject: 'Tandai foto sebagai ditolak, akan di-export ke folder Rejected',
      favorite: 'Tandai foto sebagai favorit (prioritas tertinggi)',
      nextPhoto: 'Pindah ke foto berikutnya dalam cluster',
      prevPhoto: 'Pindah ke foto sebelumnya dalam cluster',
      compare: 'Toggle mode perbandingan side-by-side',
      skip: 'Lewati foto ini untuk sementara',
      undo: 'Batalkan aksi terakhir (keep/reject)',
      preview: 'Buka preview foto ukuran penuh dengan zoom',
      export: 'Buka panel export untuk menyimpan hasil sortir',
      settings: 'Buka halaman pengaturan ini',
      help: 'Tampilkan bantuan keyboard shortcuts',
    };
    return descriptions[key] || '';
  };

  return (
    <div className="settings-overlay">
      <div className="settings-panel">
        <div className="settings-header">
          <h2>Pengaturan Keyboard Shortcuts</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="settings-content">
          {saved && <div className="save-indicator">✓ Tersimpan</div>}
          {error && <div className="error-indicator">{error}</div>}

          <div className="shortcuts-list">
            {Object.entries(shortcuts).map(([key, value]) => (
              <div key={key} className="shortcut-item">
                <div className="shortcut-info">
                  <span className="shortcut-label">{getActionLabel(key)}</span>
                  <span className="shortcut-desc">{getActionDescription(key)}</span>
                </div>
                
                <div className="shortcut-key-edit">
                  {editingKey === key ? (
                    <div className="key-input-group">
                      <span className="key-input">
                        {tempKey || 'Tekan tombol...'}
                      </span>
                      <button className="confirm-btn" onClick={confirmEdit}>✓</button>
                      <button className="cancel-btn" onClick={cancelEdit}>✕</button>
                    </div>
                  ) : (
                    <button
                      className="shortcut-key"
                      onClick={() => startEditing(key)}
                    >
                      {formatKeyForDisplay(value)}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="settings-actions">
            <button className="reset-btn" onClick={handleReset}>
              Reset ke Default
            </button>
          </div>
        </div>

        <div className="settings-footer">
          <p className="hint">
            Klik pada tombol shortcut untuk mengubah. Tekan tombol baru, lalu konfirmasi.
          </p>
        </div>
      </div>
    </div>
  );
}

export default Settings;
