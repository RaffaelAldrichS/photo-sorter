/**
 * CompareView.jsx
 * ===============
 * Modal perbandingan foto side-by-side.
 * Memuat gambar full-resolution untuk perbandingan detail.
 * Mendukung navigasi keyboard (← → untuk select, Esc untuk tutup).
 */

import React, { useState, useEffect } from 'react';

function CompareView({ photos, onClose, onStatusChange }) {
  const [fullImages, setFullImages] = useState({});
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  // Load gambar full-size saat modal terbuka
  useEffect(() => {
    let mounted = true;
    setLoading(true);

    const loadImages = async () => {
      for (const photo of photos) {
        if (!photo) continue;
        try {
          const fullImage = await window.electronAPI.getFullImage(photo.path);
          if (mounted) {
            setFullImages((prev) => ({ ...prev, [photo.id]: fullImage }));
          }
        } catch (err) {
          console.error('Error loading full image:', err);
        }
      }
      if (mounted) setLoading(false);
    };

    loadImages();
    return () => {
      mounted = false;
    };
  }, [photos]);

  // Keyboard navigation dalam modal
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft')
        setSelectedIndex((i) => Math.max(0, i - 1));
      if (e.key === 'ArrowRight')
        setSelectedIndex((i) => Math.min(photos.length - 1, i + 1));
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose, photos.length]);

  return (
    <div className="compare-overlay" onClick={onClose}>
      <div className="compare-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="compare-header">
          <h2>
            Compare Photos{' '}
            {loading && <span style={{ fontSize: '13px', color: '#aeaeb2' }}>(loading...)</span>}
          </h2>
          <button className="btn-close" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Grid perbandingan */}
        <div className="compare-grid">
          {photos.map((photo, idx) => {
            if (!photo) return null;
            return (
              <div
                key={photo.id}
                className={`compare-item ${idx === selectedIndex ? 'selected' : ''}`}
                onClick={() => setSelectedIndex(idx)}
              >
                {/* Gambar */}
                <div className="compare-image">
                  <img
                    src={fullImages[photo.id] || photo.thumbnail}
                    alt={photo.name}
                  />
                </div>

                {/* Info */}
                <div className="compare-info">
                  <h4>{photo.name}</h4>
                  <p>
                    Score: <strong>{photo.quality.totalScore}/10</strong> |{' '}
                    {photo.quality.width}×{photo.quality.height}
                  </p>
                  <p>
                    Sharp: {photo.quality.sharpness} | Bright:{' '}
                    {photo.quality.brightness} | Res: {photo.quality.resolution}
                  </p>
                </div>

                {/* Aksi */}
                <div className="compare-actions">
                  <button
                    className={`btn ${
                      photo.status === 'keep' ? 'btn-success' : 'btn-outline'
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onStatusChange(photo.id, photo.status === 'keep' ? 'none' : 'keep');
                    }}
                  >
                    ✓ Keep
                  </button>
                  <button
                    className={`btn ${
                      photo.status === 'reject' ? 'btn-danger' : 'btn-outline'
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onStatusChange(photo.id, photo.status === 'reject' ? 'none' : 'reject');
                    }}
                  >
                    ✗ Reject
                  </button>
                  <button
                    className={`btn ${
                      photo.status === 'favorite' ? 'btn-warning' : 'btn-outline'
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onStatusChange(photo.id, photo.status === 'favorite' ? 'none' : 'favorite');
                    }}
                  >
                    ★
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default CompareView;
