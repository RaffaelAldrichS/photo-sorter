/**
 * ClusterReview.jsx
 * =================
 * Tampilan review cluster satu per satu.
 * Menampilkan foto dalam cluster dengan skor kualitas (Technical, Emotion, Final),
 * rekomendasi, dan tombol keep/reject/compare.
 *
 * Mode:
 * - Normal: tampilkan grid foto dalam cluster
 * - Swipe: tampilkan foto satu per satu, swipe kiri/kanan untuk reject/keep
 *
 * Fitur:
 * - Undo action history
 * - Keyboard shortcuts integration
 * - Full preview modal support
 * - Advanced score display (Technical/Emotion/Final)
 */

import React, { useState, useCallback, useEffect, useMemo } from 'react';
import SwipeCard from './SwipeCard';
import { getShortcuts, matchesShortcut, formatKeyForDisplay } from '../../config/shortcuts';

function ClusterReview({
  photos,
  clusters,
  currentIndex,
  onKeepRecommended,
  onSkip,
  onCompare,
  onStatusChange,
  onIndexChange,
  onPreview,
  onOpenSettings,
}) {
  const [swipeMode, setSwipeMode] = useState(false);
  const [swipePhotoIndex, setSwipePhotoIndex] = useState(0);
  const [undoStack, setUndoStack] = useState([]);
  const [showShortcutsHint, setShowShortcutsHint] = useState(false);
  const [sortBy, setSortBy] = useState('finalScore'); // 'finalScore', 'technicalScore', 'emotionScore'

  const shortcuts = useMemo(() => getShortcuts(), []);

  const cluster = clusters[currentIndex];
  if (!cluster) {
    return <div className="no-clusters">Tidak ada cluster untuk di-review</div>;
  }

  // Get and optionally sort cluster photos
  const clusterPhotos = useMemo(() => {
    const rawPhotos = cluster.photoIds
      .map((id) => photos.find((p) => p.id === id))
      .filter(Boolean);
    
    // Sort by selected criteria (highest first)
    return [...rawPhotos].sort((a, b) => {
      const scoreA = a[sortBy] || a.quality?.totalScore || 0;
      const scoreB = b[sortBy] || b.quality?.totalScore || 0;
      return scoreB - scoreA;
    });
  }, [cluster.photoIds, photos, sortBy]);

  const isMulti = cluster.size > 1;

  // Calculate review statistics
  const stats = useMemo(() => {
    const reviewed = photos.filter((p) => p.status !== 'none').length;
    const kept = photos.filter((p) => p.status === 'keep').length;
    const rejected = photos.filter((p) => p.status === 'reject').length;
    const favorites = photos.filter((p) => p.status === 'favorite').length;
    return { reviewed, kept, rejected, favorites, total: photos.length };
  }, [photos]);

  // ── Undo functionality ──
  const pushUndo = useCallback((photoId, prevStatus) => {
    setUndoStack((prev) => [...prev.slice(-19), { photoId, prevStatus, timestamp: Date.now() }]);
  }, []);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const lastAction = undoStack[undoStack.length - 1];
    onStatusChange(lastAction.photoId, lastAction.prevStatus);
    setUndoStack((prev) => prev.slice(0, -1));
  }, [undoStack, onStatusChange]);

  // ── Status change with undo tracking ──
  const handleStatusChangeWithUndo = useCallback((photoId, newStatus) => {
    const photo = photos.find((p) => p.id === photoId);
    if (photo) {
      pushUndo(photoId, photo.status);
    }
    onStatusChange(photoId, newStatus);
  }, [photos, onStatusChange, pushUndo]);

  // ── Swipe handlers ──
  const currentSwipePhoto = clusterPhotos[swipePhotoIndex];

  const handleSwipeKeep = useCallback(() => {
    if (!currentSwipePhoto) return;
    handleStatusChangeWithUndo(currentSwipePhoto.id, 'keep');
    if (swipePhotoIndex < clusterPhotos.length - 1) {
      setSwipePhotoIndex((prev) => prev + 1);
    } else if (currentIndex < clusters.length - 1) {
      setSwipePhotoIndex(0);
      onIndexChange(currentIndex + 1);
    }
  }, [currentSwipePhoto, swipePhotoIndex, clusterPhotos.length, currentIndex, clusters.length, handleStatusChangeWithUndo, onIndexChange]);

  const handleSwipeReject = useCallback(() => {
    if (!currentSwipePhoto) return;
    handleStatusChangeWithUndo(currentSwipePhoto.id, 'reject');
    if (swipePhotoIndex < clusterPhotos.length - 1) {
      setSwipePhotoIndex((prev) => prev + 1);
    } else if (currentIndex < clusters.length - 1) {
      setSwipePhotoIndex(0);
      onIndexChange(currentIndex + 1);
    }
  }, [currentSwipePhoto, swipePhotoIndex, clusterPhotos.length, currentIndex, clusters.length, handleStatusChangeWithUndo, onIndexChange]);

  const handleSwipeFavorite = useCallback(() => {
    if (!currentSwipePhoto) return;
    handleStatusChangeWithUndo(currentSwipePhoto.id, 'favorite');
    if (swipePhotoIndex < clusterPhotos.length - 1) {
      setSwipePhotoIndex((prev) => prev + 1);
    } else if (currentIndex < clusters.length - 1) {
      setSwipePhotoIndex(0);
      onIndexChange(currentIndex + 1);
    }
  }, [currentSwipePhoto, swipePhotoIndex, clusterPhotos.length, currentIndex, clusters.length, handleStatusChangeWithUndo, onIndexChange]);

  // Reset swipe index when cluster changes
  const handleClusterChange = useCallback((newIndex) => {
    setSwipePhotoIndex(0);
    onIndexChange(newIndex);
  }, [onIndexChange]);

  // ── Keyboard shortcuts ──
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Don't handle if typing in input
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (matchesShortcut(e, shortcuts.undo)) {
        e.preventDefault();
        handleUndo();
      } else if (matchesShortcut(e, shortcuts.nextPhoto)) {
        e.preventDefault();
        if (swipeMode) {
          if (swipePhotoIndex < clusterPhotos.length - 1) {
            setSwipePhotoIndex((prev) => prev + 1);
          }
        } else {
          handleClusterChange(Math.min(currentIndex + 1, clusters.length - 1));
        }
      } else if (matchesShortcut(e, shortcuts.prevPhoto)) {
        e.preventDefault();
        if (swipeMode) {
          if (swipePhotoIndex > 0) {
            setSwipePhotoIndex((prev) => prev - 1);
          }
        } else {
          handleClusterChange(Math.max(currentIndex - 1, 0));
        }
      } else if (matchesShortcut(e, shortcuts.keep) && swipeMode && currentSwipePhoto) {
        e.preventDefault();
        handleSwipeKeep();
      } else if (matchesShortcut(e, shortcuts.reject) && swipeMode && currentSwipePhoto) {
        e.preventDefault();
        handleSwipeReject();
      } else if (matchesShortcut(e, shortcuts.favorite) && swipeMode && currentSwipePhoto) {
        e.preventDefault();
        handleSwipeFavorite();
      } else if (matchesShortcut(e, shortcuts.compare) && isMulti) {
        e.preventDefault();
        onCompare(cluster.photoIds);
      } else if (matchesShortcut(e, shortcuts.skip)) {
        e.preventDefault();
        onSkip();
      } else if (matchesShortcut(e, shortcuts.preview) && swipeMode && currentSwipePhoto && onPreview) {
        e.preventDefault();
        onPreview(currentSwipePhoto);
      } else if (matchesShortcut(e, shortcuts.settings) && onOpenSettings) {
        e.preventDefault();
        onOpenSettings();
      } else if (matchesShortcut(e, shortcuts.help)) {
        e.preventDefault();
        setShowShortcutsHint((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts, swipeMode, swipePhotoIndex, clusterPhotos, currentIndex, clusters, currentSwipePhoto, isMulti, cluster, handleUndo, handleClusterChange, handleSwipeKeep, handleSwipeReject, handleSwipeFavorite, onCompare, onSkip, onPreview, onOpenSettings]);

  // ── Score display helper ──
  const formatScore = (score) => {
    if (score === undefined || score === null) return '-';
    return typeof score === 'number' ? score.toFixed(1) : score;
  };

  const getScoreColor = (score) => {
    if (score >= 8) return '#4cd964';
    if (score >= 6) return '#ffcc00';
    if (score >= 4) return '#ff9500';
    return '#ff3b30';
  };

  // ── Score bar component ──
  const ScoreBar = ({ label, value, icon }) => (
    <div className="score-item">
      <span className="score-label">{icon} {label}</span>
      <div className="score-bar">
        <div
          className="score-fill"
          style={{ width: `${(value || 0) * 10}%`, backgroundColor: getScoreColor(value || 0) }}
        ></div>
      </div>
      <span className="score-value" style={{ color: getScoreColor(value || 0) }}>
        {formatScore(value)}
      </span>
    </div>
  );

  // ═══ SWIPE MODE ═══
  if (swipeMode) {
    return (
      <div className="cluster-review">
        {/* Stats Bar */}
        <div className="review-stats-bar">
          <span className="stat">✓ {stats.kept} kept</span>
          <span className="stat">✗ {stats.rejected} rejected</span>
          <span className="stat">★ {stats.favorites} favorites</span>
          <span className="stat-divider">|</span>
          <span className="stat">{stats.reviewed}/{stats.total} reviewed</span>
          {undoStack.length > 0 && (
            <button className="undo-btn" onClick={handleUndo} title={`Undo (${formatKeyForDisplay(shortcuts.undo)})`}>
              ↩ Undo
            </button>
          )}
        </div>

        {/* Navigasi Cluster */}
        <div className="cluster-nav">
          <button
            className="btn btn-secondary"
            disabled={currentIndex === 0}
            onClick={() => handleClusterChange(currentIndex - 1)}
          >
            ← Sebelumnya
          </button>
          <div style={{ textAlign: 'center' }}>
            <span className="cluster-counter">
              Cluster {currentIndex + 1} / {clusters.length} — Foto{' '}
              {swipePhotoIndex + 1} / {cluster.size}
            </span>
          </div>
          <button
            className="btn btn-secondary"
            disabled={currentIndex === clusters.length - 1}
            onClick={() => handleClusterChange(currentIndex + 1)}
          >
            Selanjutnya →
          </button>
        </div>

        {/* Swipe Area */}
        <div className="swipe-container">
          {currentSwipePhoto ? (
            <SwipeCard
              key={`${currentSwipePhoto.id}-${swipePhotoIndex}`}
              photo={currentSwipePhoto}
              isRecommended={currentSwipePhoto.id === cluster.recommendedId && isMulti}
              onKeep={handleSwipeKeep}
              onReject={handleSwipeReject}
              onFavorite={handleSwipeFavorite}
            >
              <div className="swipe-card-content">
                {/* Preview gambar besar */}
                <div className="swipe-photo-preview" onClick={() => onPreview && onPreview(currentSwipePhoto)}>
                  <img src={currentSwipePhoto.thumbnail} alt={currentSwipePhoto.name} />
                  {currentSwipePhoto.id === cluster.recommendedId && isMulti && (
                    <div className="recommended-label">⭐ Recommended</div>
                  )}
                  {currentSwipePhoto.hasFaces && (
                    <div className="face-indicator">👤 {currentSwipePhoto.faceCount}</div>
                  )}
                  {currentSwipePhoto.status !== 'none' && (
                    <span className={`badge badge-${currentSwipePhoto.status}`}>
                      {currentSwipePhoto.status === 'keep' ? 'Keep' : 
                       currentSwipePhoto.status === 'reject' ? 'Reject' : '★'}
                    </span>
                  )}
                </div>

                {/* Info foto dengan new scores */}
                <div className="swipe-photo-info">
                  <h4>{currentSwipePhoto.name}</h4>
                  <div className="swipe-scores-new">
                    <div className="main-scores">
                      <div className="score-badge final">
                        <span className="label">Final</span>
                        <span className="value">{formatScore(currentSwipePhoto.finalScore)}</span>
                      </div>
                      <div className="score-badge technical">
                        <span className="label">Technical</span>
                        <span className="value">{formatScore(currentSwipePhoto.technicalScore)}</span>
                      </div>
                      <div className="score-badge emotion">
                        <span className="label">Emotion</span>
                        <span className="value">{formatScore(currentSwipePhoto.emotionScore)}</span>
                      </div>
                    </div>
                    <div className="detail-scores">
                      <span>🔍 Sharp: {formatScore(currentSwipePhoto.quality?.sharpness)}</span>
                      <span>🎨 Contrast: {formatScore(currentSwipePhoto.quality?.contrast)}</span>
                      <span>📐 {currentSwipePhoto.quality?.width}×{currentSwipePhoto.quality?.height}</span>
                    </div>
                  </div>
                </div>
              </div>
            </SwipeCard>
          ) : (
            <div className="no-clusters">Semua foto dalam cluster ini sudah di-review</div>
          )}
        </div>

        {/* Hint dan mode toggle */}
        <div className="swipe-hint">
          ← Swipe kiri = Reject • Swipe kanan = Keep • Swipe atas = Favorite →
        </div>

        <div className="cluster-actions">
          <button
            className="btn btn-secondary btn-large"
            onClick={() => setSwipeMode(false)}
          >
            📋 Normal Mode
          </button>
          {isMulti && (
            <button
              className="btn btn-secondary btn-large"
              onClick={() => onCompare(cluster.photoIds)}
            >
              🔍 Compare
            </button>
          )}
          <button className="btn btn-secondary btn-large" onClick={onSkip}>
            Skip →
          </button>
        </div>

        {/* Shortcuts hint panel */}
        {showShortcutsHint && (
          <div className="shortcuts-panel">
            <h4>Keyboard Shortcuts</h4>
            <div className="shortcut-list">
              <span><kbd>{formatKeyForDisplay(shortcuts.keep)}</kbd> Keep</span>
              <span><kbd>{formatKeyForDisplay(shortcuts.reject)}</kbd> Reject</span>
              <span><kbd>{formatKeyForDisplay(shortcuts.favorite)}</kbd> Favorite</span>
              <span><kbd>{formatKeyForDisplay(shortcuts.undo)}</kbd> Undo</span>
              <span><kbd>{formatKeyForDisplay(shortcuts.nextPhoto)}</kbd> Next</span>
              <span><kbd>{formatKeyForDisplay(shortcuts.prevPhoto)}</kbd> Previous</span>
              <span><kbd>{formatKeyForDisplay(shortcuts.compare)}</kbd> Compare</span>
              <span><kbd>{formatKeyForDisplay(shortcuts.preview)}</kbd> Preview Full</span>
            </div>
            <button className="btn btn-sm" onClick={() => setShowShortcutsHint(false)}>Close</button>
          </div>
        )}
      </div>
    );
  }

  // ═══ NORMAL MODE ═══
  return (
    <div className="cluster-review">
      {/* Stats Bar */}
      <div className="review-stats-bar">
        <span className="stat">✓ {stats.kept} kept</span>
        <span className="stat">✗ {stats.rejected} rejected</span>
        <span className="stat">★ {stats.favorites} favorites</span>
        <span className="stat-divider">|</span>
        <span className="stat">{stats.reviewed}/{stats.total} reviewed</span>
        {undoStack.length > 0 && (
          <button className="undo-btn" onClick={handleUndo} title={`Undo (${formatKeyForDisplay(shortcuts.undo)})`}>
            ↩ Undo
          </button>
        )}
      </div>

      {/* ── Navigasi Cluster ── */}
      <div className="cluster-nav">
        <button
          className="btn btn-secondary"
          disabled={currentIndex === 0}
          onClick={() => handleClusterChange(currentIndex - 1)}
        >
          ← Sebelumnya
        </button>
        <div style={{ textAlign: 'center' }}>
          <span className="cluster-counter">
            Cluster {currentIndex + 1} / {clusters.length} — {cluster.size} foto
          </span>
        </div>
        <button
          className="btn btn-secondary"
          disabled={currentIndex === clusters.length - 1}
          onClick={() => handleClusterChange(currentIndex + 1)}
        >
          Selanjutnya →
        </button>
      </div>

      {/* Sort options */}
      <div className="sort-options">
        <span>Sort by:</span>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="finalScore">Final Score</option>
          <option value="technicalScore">Technical Score</option>
          <option value="emotionScore">Emotion Score</option>
        </select>
      </div>

      {/* ── Foto dalam Cluster ── */}
      <div className="cluster-photos">
        {clusterPhotos.map((photo) => (
          <div
            key={photo.id}
            className={`cluster-photo ${
              photo.id === cluster.recommendedId ? 'recommended' : ''
            } ${photo.status}`}
          >
            {/* Preview gambar */}
            <div className="photo-preview" onClick={() => onPreview && onPreview(photo)}>
              <img src={photo.thumbnail} alt={photo.name} />
              {photo.id === cluster.recommendedId && isMulti && (
                <div className="recommended-label">⭐ Recommended</div>
              )}
              {photo.hasFaces && (
                <div className="face-indicator">👤 {photo.faceCount}</div>
              )}
            </div>

            {/* Detail & skor kualitas - NEW FORMAT */}
            <div className="photo-details">
              <h4>{photo.name}</h4>
              
              {/* Main scores - new format */}
              <div className="main-scores-row">
                <div className="score-badge large final" style={{ backgroundColor: getScoreColor(photo.finalScore) }}>
                  <span className="label">Final</span>
                  <span className="value">{formatScore(photo.finalScore)}</span>
                </div>
                <div className="score-badge large technical">
                  <span className="label">Tech</span>
                  <span className="value">{formatScore(photo.technicalScore)}</span>
                </div>
                <div className="score-badge large emotion">
                  <span className="label">Emotion</span>
                  <span className="value">{formatScore(photo.emotionScore)}</span>
                </div>
              </div>

              {/* Detailed scores */}
              <div className="quality-scores">
                <ScoreBar label="Sharpness" value={photo.quality?.sharpness} icon="🔍" />
                <ScoreBar label="Brightness" value={photo.quality?.brightness} icon="💡" />
                <ScoreBar label="Contrast" value={photo.quality?.contrast} icon="🎨" />
                <ScoreBar label="Exposure" value={photo.quality?.exposure} icon="☀️" />
                <ScoreBar label="Noise" value={photo.quality?.noise} icon="📡" />
                <ScoreBar label="Vibrance" value={photo.quality?.vibrance} icon="🌈" />
                <ScoreBar label="Saturation" value={photo.quality?.saturation} icon="🎯" />
                <ScoreBar label="Composition" value={photo.quality?.composition} icon="📐" />
                <ScoreBar label="Resolution" value={photo.quality?.resolution} icon="📏" />
                <ScoreBar label="Color Temp" value={photo.quality?.colorTemp} icon="🌡️" />
                <ScoreBar label="Detail" value={photo.quality?.detail} icon="🔬" />
                <ScoreBar label="Shadow" value={photo.quality?.shadowDetail} icon="🌑" />
                <ScoreBar label="Highlight" value={photo.quality?.highlightDetail} icon="🌕" />
              </div>

              {/* Face info if available */}
              {photo.hasFaces && (
                <div className="face-info">
                  <span>👤 {photo.faceCount} face(s)</span>
                  <span>😊 Smile: {formatScore(photo.smileIntensity)}</span>
                </div>
              )}

              <div className="photo-meta">
                {photo.quality?.width} × {photo.quality?.height}
              </div>
            </div>

            {/* Tombol aksi per foto */}
            <div className="photo-actions-review">
              <button
                className={`btn ${
                  photo.status === 'keep' ? 'btn-success active' : 'btn-outline'
                }`}
                onClick={() =>
                  handleStatusChangeWithUndo(
                    photo.id,
                    photo.status === 'keep' ? 'none' : 'keep'
                  )
                }
              >
                ✓ Keep
              </button>
              <button
                className={`btn ${
                  photo.status === 'reject'
                    ? 'btn-danger active'
                    : 'btn-outline'
                }`}
                onClick={() =>
                  handleStatusChangeWithUndo(
                    photo.id,
                    photo.status === 'reject' ? 'none' : 'reject'
                  )
                }
              >
                ✗ Reject
              </button>
              <button
                className={`btn ${
                  photo.status === 'favorite'
                    ? 'btn-warning active'
                    : 'btn-outline'
                }`}
                onClick={() =>
                  handleStatusChangeWithUndo(
                    photo.id,
                    photo.status === 'favorite' ? 'none' : 'favorite'
                  )
                }
              >
                ★ Fav
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* ── Tombol Aksi Utama (cluster multi-foto) ── */}
      {isMulti && (
        <div className="cluster-actions">
          <button
            className="btn btn-primary btn-large"
            onClick={onKeepRecommended}
          >
            ✓ Keep Recommended Only
          </button>
          <button
            className="btn btn-secondary btn-large"
            onClick={() => onCompare(cluster.photoIds)}
          >
            🔍 Compare Side by Side
          </button>
          <button
            className="btn btn-warning btn-large"
            onClick={() => { setSwipePhotoIndex(0); setSwipeMode(true); }}
          >
            👆 Swipe Mode
          </button>
          <button className="btn btn-secondary btn-large" onClick={onSkip}>
            Skip →
          </button>
        </div>
      )}

      {/* ── Tombol Aksi (foto tunggal) ── */}
      {!isMulti && (
        <div className="cluster-actions">
          <button
            className="btn btn-primary btn-large"
            onClick={() => {
              handleStatusChangeWithUndo(cluster.photoIds[0], 'keep');
              onSkip();
            }}
          >
            ✓ Keep
          </button>
          <button
            className="btn btn-danger btn-large"
            onClick={() => {
              handleStatusChangeWithUndo(cluster.photoIds[0], 'reject');
              onSkip();
            }}
          >
            ✗ Reject
          </button>
          <button className="btn btn-secondary btn-large" onClick={onSkip}>
            Skip →
          </button>
        </div>
      )}

      {/* Shortcut hint */}
      <div className="shortcuts-hint">
        <span>Keyboard: {formatKeyForDisplay(shortcuts.prevPhoto)} {formatKeyForDisplay(shortcuts.nextPhoto)} Navigate • {formatKeyForDisplay(shortcuts.keep)} Keep • {formatKeyForDisplay(shortcuts.skip)} Skip • {formatKeyForDisplay(shortcuts.undo)} Undo</span>
        <button className="btn btn-sm" onClick={() => setShowShortcutsHint((prev) => !prev)}>
          {showShortcutsHint ? 'Hide' : 'Show'} all shortcuts
        </button>
      </div>

      {/* Shortcuts hint panel */}
      {showShortcutsHint && (
        <div className="shortcuts-panel">
          <h4>Keyboard Shortcuts</h4>
          <div className="shortcut-list">
            <span><kbd>{formatKeyForDisplay(shortcuts.keep)}</kbd> Keep</span>
            <span><kbd>{formatKeyForDisplay(shortcuts.reject)}</kbd> Reject</span>
            <span><kbd>{formatKeyForDisplay(shortcuts.favorite)}</kbd> Favorite</span>
            <span><kbd>{formatKeyForDisplay(shortcuts.undo)}</kbd> Undo</span>
            <span><kbd>{formatKeyForDisplay(shortcuts.nextPhoto)}</kbd> Next</span>
            <span><kbd>{formatKeyForDisplay(shortcuts.prevPhoto)}</kbd> Previous</span>
            <span><kbd>{formatKeyForDisplay(shortcuts.compare)}</kbd> Compare</span>
            <span><kbd>{formatKeyForDisplay(shortcuts.preview)}</kbd> Preview Full</span>
            <span><kbd>{formatKeyForDisplay(shortcuts.settings)}</kbd> Settings</span>
          </div>
          <button className="btn btn-sm" onClick={() => setShowShortcutsHint(false)}>Close</button>
        </div>
      )}
    </div>
  );
}

export default ClusterReview;
