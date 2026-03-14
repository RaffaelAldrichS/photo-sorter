/**
 * PhotoGrid.jsx
 * =============
 * Tampilan grid semua foto dengan filter dan aksi keep/reject.
 * Menampilkan thumbnail, skor kualitas, badge status, dan badge rekomendasi.
 */

import React from 'react';

function PhotoGrid({
  photos,
  clusters,
  filter,
  onFilterChange,
  onStatusChange,
  onCompare,
}) {
  // ── Filter foto berdasarkan kriteria ──
  const filteredPhotos = photos.filter((p) => {
    switch (filter) {
      case 'blur':
        return p.quality.sharpness < 4;
      case 'duplicates': {
        const cluster = clusters.find((c) => c.photoIds.includes(p.id));
        return cluster && cluster.size > 1;
      }
      case 'keep':
        return p.status === 'keep' || p.status === 'favorite';
      case 'reject':
        return p.status === 'reject';
      default:
        return true;
    }
  });

  const getStatusClass = (status) => {
    switch (status) {
      case 'keep':
        return 'status-keep';
      case 'reject':
        return 'status-reject';
      case 'favorite':
        return 'status-favorite';
      default:
        return '';
    }
  };

  // Cek apakah foto ini adalah rekomendasi di cluster multi-foto
  const isRecommended = (photoId) => {
    return clusters.some((c) => c.recommendedId === photoId && c.size > 1);
  };

  return (
    <div className="photo-grid-container">
      {/* Toolbar filter */}
      <div className="grid-toolbar">
        <div className="filter-buttons">
          {[
            { key: 'all', label: 'Semua' },
            { key: 'duplicates', label: 'Duplikat' },
            { key: 'blur', label: 'Blur' },
            { key: 'keep', label: 'Keep' },
            { key: 'reject', label: 'Reject' },
          ].map((f) => (
            <button
              key={f.key}
              className={`btn btn-filter ${filter === f.key ? 'active' : ''}`}
              onClick={() => onFilterChange(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="photo-count">{filteredPhotos.length} foto</span>
      </div>

      {/* Grid foto */}
      <div className="photo-grid">
        {filteredPhotos.map((photo) => (
          <div
            key={photo.id}
            className={`photo-card ${getStatusClass(photo.status)}`}
          >
            <div className="photo-thumb">
              <img src={photo.thumbnail} alt={photo.name} loading="lazy" />
              {photo.status === 'keep' && (
                <span className="badge badge-keep">Keep</span>
              )}
              {photo.status === 'reject' && (
                <span className="badge badge-reject">Reject</span>
              )}
              {photo.status === 'favorite' && (
                <span className="badge badge-favorite">★</span>
              )}
              {isRecommended(photo.id) && (
                <span className="badge badge-recommended">Best</span>
              )}
            </div>
            <div className="photo-info">
              <span className="photo-name" title={photo.name}>
                {photo.name}
              </span>
              <span className="photo-score">
                {photo.quality.totalScore}/10
              </span>
            </div>
            <div className="photo-actions">
              <button
                className="btn-icon"
                onClick={() => onStatusChange(photo.id, 'keep')}
                title="Keep"
              >
                ✓
              </button>
              <button
                className="btn-icon"
                onClick={() => onStatusChange(photo.id, 'reject')}
                title="Reject"
              >
                ✗
              </button>
              <button
                className="btn-icon"
                onClick={() => onStatusChange(photo.id, 'favorite')}
                title="Favorite"
              >
                ★
              </button>
            </div>
          </div>
        ))}
      </div>

      {filteredPhotos.length === 0 && (
        <div className="no-clusters">
          Tidak ada foto yang cocok dengan filter ini
        </div>
      )}
    </div>
  );
}

export default PhotoGrid;
