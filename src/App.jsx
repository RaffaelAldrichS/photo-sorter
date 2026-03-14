/**
 * App.jsx
 * =======
 * Komponen utama aplikasi Photo Sorter.
 * Mengelola state global dan navigasi antar view.
 *
 * View Flow:
 *   home → processing → review ↔ grid → export
 *
 * Fitur:
 * - Keyboard shortcuts terintegrasi
 * - Settings panel untuk kustomisasi shortcuts
 * - Full preview modal dengan zoom/pan
 * - Session save/load untuk lanjutkan review
 */

import React, { useState, useCallback, useEffect } from 'react';
import FolderSelector from './ui/components/FolderSelector';
import PhotoGrid from './ui/components/PhotoGrid';
import ClusterReview from './ui/components/ClusterReview';
import CompareView from './ui/components/CompareView';
import ExportPanel from './ui/components/ExportPanel';
import ProgressBar from './ui/components/ProgressBar';
import Settings from './ui/components/Settings';
import FullPreviewModal from './ui/components/FullPreviewModal';

function App() {
  // ── State ──
  const [view, setView] = useState('home');
  const [folderPath, setFolderPath] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [clusters, setClusters] = useState([]);
  const [currentClusterIndex, setCurrentClusterIndex] = useState(0);
  const [progress, setProgress] = useState({
    current: 0,
    total: 0,
    phase: '',
    message: '',
    percent: 0,
  });
  const [comparePhotos, setComparePhotos] = useState(null);
  const [filter, setFilter] = useState('all');
  const [stats, setStats] = useState({
    totalPhotos: 0,
    totalClusters: 0,
    multiClusters: 0,
  });

  // ── New States ──
  const [showSettings, setShowSettings] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // ── Progress listener dari main process ──
  useEffect(() => {
    const cleanup = window.electronAPI.onProgress((prog) => {
      setProgress(prog);
    });
    return cleanup;
  }, []);

  // ── Keyboard shortcuts ──
  useEffect(() => {
    const handler = (e) => {
      // Jangan tangkap jika modal compare terbuka
      if (comparePhotos) return;
      if (view !== 'review') return;

      switch (e.key) {
        case 'ArrowRight':
          if (currentClusterIndex < clusters.length - 1) {
            setCurrentClusterIndex((prev) => prev + 1);
          }
          break;
        case 'ArrowLeft':
          if (currentClusterIndex > 0) {
            setCurrentClusterIndex((prev) => prev - 1);
          }
          break;
        case 'k':
        case 'K':
          handleKeepRecommended();
          break;
        case 's':
        case 'S':
          handleSkip();
          break;
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [view, comparePhotos, currentClusterIndex, clusters.length]);

  // ── Pilih folder & mulai processing ──
  const handleFolderSelect = useCallback(async (selectedPath) => {
    setFolderPath(selectedPath);
    setView('processing');
    setCurrentClusterIndex(0);
    setIsLoading(true);

    try {
      // Scan folder
      const files = await window.electronAPI.scanPhotos(selectedPath);
      if (files.length === 0) {
        alert('Tidak ada file gambar ditemukan di folder ini.');
        setView('home');
        setIsLoading(false);
        return;
      }

      setProgress({
        current: 0,
        total: files.length,
        phase: 'Starting',
        message: `Found ${files.length} photos...`,
        percent: 0,
      });

      // Proses semua foto
      const result = await window.electronAPI.processPhotos(files);

      setPhotos(result.photos);
      setClusters(result.clusters);
      setStats({
        totalPhotos: result.photos.length,
        totalClusters: result.clusters.length,
        multiClusters: result.clusters.filter((c) => c.size > 1).length,
        facesDetected: result.stats?.facesDetected || 0,
        duplicatesFound: result.stats?.duplicatesFound || 0,
      });

      // Auto-mark foto rekomendasi sebagai 'keep'
      const updatedPhotos = result.photos.map((p) => {
        const isRecommended = result.clusters.some(
          (c) => c.recommendedId === p.id && c.size > 1
        );
        return isRecommended ? { ...p, status: 'keep' } : p;
      });
      setPhotos(updatedPhotos);

      setIsLoading(false);
      setView('review');
    } catch (err) {
      console.error('Processing error:', err);
      alert('Error processing photos: ' + err.message);
      setIsLoading(false);
      setView('home');
    }
  }, []);

  // ── Update status foto (keep/reject/favorite/none) ──
  const updatePhotoStatus = useCallback((photoId, status) => {
    setPhotos((prev) =>
      prev.map((p) => (p.id === photoId ? { ...p, status } : p))
    );
  }, []);

  // ── Keep recommended: keep rekomendasi, reject sisanya ──
  const handleKeepRecommended = useCallback(() => {
    const cluster = clusters[currentClusterIndex];
    if (!cluster) return;

    setPhotos((prev) =>
      prev.map((p) => {
        if (!cluster.photoIds.includes(p.id)) return p;
        if (p.id === cluster.recommendedId) return { ...p, status: 'keep' };
        return { ...p, status: 'reject' };
      })
    );

    // Lanjut ke cluster berikutnya
    if (currentClusterIndex < clusters.length - 1) {
      setCurrentClusterIndex((prev) => prev + 1);
    }
  }, [clusters, currentClusterIndex]);

  // ── Skip cluster ──
  const handleSkip = useCallback(() => {
    if (currentClusterIndex < clusters.length - 1) {
      setCurrentClusterIndex((prev) => prev + 1);
    }
  }, [currentClusterIndex, clusters.length]);

  // ── Buka compare view ──
  const handleCompare = useCallback((photoIds) => {
    setComparePhotos(photoIds);
  }, []);

  // ── Export hasil ──
  const handleExport = useCallback(async () => {
    const selectedFiles = photos
      .filter((p) => p.status === 'keep' || p.status === 'favorite')
      .map((p) => p.path);
    const rejectedFiles = photos
      .filter((p) => p.status === 'reject')
      .map((p) => p.path);

    try {
      const result = await window.electronAPI.exportPhotos({
        sourceFolder: folderPath,
        selectedFiles,
        rejectedFiles,
      });
      alert(
        `Export selesai!\n\n` +
          `Selected: ${result.selectedCount} foto → ${result.selectedDir}\n` +
          `Rejected: ${result.rejectedCount} foto → ${result.rejectedDir}`
      );
    } catch (err) {
      alert('Export error: ' + err.message);
    }
  }, [photos, folderPath]);

  // ── Reset ke awal ──
  const handleReset = useCallback(() => {
    setView('home');
    setFolderPath(null);
    setPhotos([]);
    setClusters([]);
    setCurrentClusterIndex(0);
    setComparePhotos(null);
    setFilter('all');
  }, []);

  // ── Render ──
  return (
    <div className="app">
      {/* ═══ HEADER ═══ */}
      <header className="app-header">
        <div className="header-brand" onClick={handleReset} title="Back to home">
          <span className="header-icon">📸</span>
          <h1>Photo Sorter</h1>
        </div>
        <div className="header-actions">
          {view !== 'home' && view !== 'processing' && (
            <>
              <div className="header-stats">
                <span className="stat-item">
                  <strong>{stats.totalPhotos}</strong> foto
                </span>
                <span className="stat-divider">•</span>
                <span className="stat-item">
                  <strong>{stats.totalClusters}</strong> cluster
                </span>
                <span className="stat-divider">•</span>
                <span className="stat-item">
                  <strong>{stats.multiClusters}</strong> grup mirip
                </span>
              </div>
              <nav className="header-nav">
                <button
                  className={`btn btn-nav ${view === 'review' ? 'active' : ''}`}
                  onClick={() => setView('review')}
                >
                  Review
                </button>
                <button
                  className={`btn btn-nav ${view === 'grid' ? 'active' : ''}`}
                  onClick={() => setView('grid')}
                >
                  Grid
                </button>
                <button
                  className="btn btn-primary"
                  onClick={() => setView('export')}
                >
                  Export
                </button>
                <button
                  className="btn btn-nav"
                  onClick={() => setShowSettings(true)}
                  title="Settings"
                >
                  ⚙️
                </button>
              </nav>
            </>
          )}
        </div>
      </header>

      {/* ═══ MAIN CONTENT ═══ */}
      <main className="app-main">
        {view === 'home' && (
          <FolderSelector onSelect={handleFolderSelect} isLoading={isLoading} />
        )}

        {view === 'processing' && <ProgressBar progress={progress} />}

        {view === 'grid' && (
          <PhotoGrid
            photos={photos}
            clusters={clusters}
            filter={filter}
            onFilterChange={setFilter}
            onStatusChange={updatePhotoStatus}
            onCompare={handleCompare}
            onPreview={setPreviewPhoto}
          />
        )}

        {view === 'review' && (
          <ClusterReview
            photos={photos}
            clusters={clusters}
            currentIndex={currentClusterIndex}
            onKeepRecommended={handleKeepRecommended}
            onSkip={handleSkip}
            onCompare={handleCompare}
            onStatusChange={updatePhotoStatus}
            onIndexChange={setCurrentClusterIndex}
            onPreview={setPreviewPhoto}
            onOpenSettings={() => setShowSettings(true)}
          />
        )}

        {view === 'export' && (
          <ExportPanel
            photos={photos}
            sourceFolder={folderPath}
            onExport={handleExport}
            onBack={() => setView('review')}
          />
        )}
      </main>

      {/* ═══ COMPARE MODAL ═══ */}
      {comparePhotos && (
        <CompareView
          photos={comparePhotos.map((id) => photos.find((p) => p.id === id)).filter(Boolean)}
          onClose={() => setComparePhotos(null)}
          onStatusChange={updatePhotoStatus}
        />
      )}

      {/* ═══ SETTINGS MODAL ═══ */}
      {showSettings && (
        <Settings onClose={() => setShowSettings(false)} />
      )}

      {/* ═══ FULL PREVIEW MODAL ═══ */}
      {previewPhoto && (
        <FullPreviewModal
          photo={previewPhoto}
          onClose={() => setPreviewPhoto(null)}
        />
      )}
    </div>
  );
}

export default App;
