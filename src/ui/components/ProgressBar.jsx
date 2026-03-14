/**
 * ProgressBar.jsx
 * ===============
 * Komponen progress bar saat processing foto.
 * Menampilkan persentase, fase, sub-fase, dan pesan detail.
 *
 * Mendukung progress multi-fase:
 * - Hashing
 * - Quality + Analysis
 * - Face Detection
 * - Scoring
 * - Clustering
 */

import React, { useMemo } from 'react';

const PHASES = [
  { id: 'initialize', label: 'Initialize', icon: '🔧' },
  { id: 'hashing', label: 'Hashing', icon: '🔢' },
  { id: 'quality', label: 'Quality Analysis', icon: '📊' },
  { id: 'faces', label: 'Face Detection', icon: '👤' },
  { id: 'scoring', label: 'Scoring', icon: '⭐' },
  { id: 'clustering', label: 'Clustering', icon: '📁' },
];

function ProgressBar({ progress }) {
  // Calculate percentage - prefer direct percent if available
  const percentage = useMemo(() => {
    if (progress.percent !== undefined) {
      return Math.round(progress.percent);
    }
    if (progress.total > 0) {
      return Math.round((progress.current / progress.total) * 100);
    }
    return 0;
  }, [progress.percent, progress.current, progress.total]);

  // Find current phase index
  const currentPhaseIndex = useMemo(() => {
    const phase = progress.phase?.toLowerCase() || '';
    return PHASES.findIndex((p) => phase.includes(p.id));
  }, [progress.phase]);

  // Get phase display info
  const phaseInfo = useMemo(() => {
    if (currentPhaseIndex >= 0) {
      return PHASES[currentPhaseIndex];
    }
    return { id: 'unknown', label: progress.phase || 'Processing', icon: '⏳' };
  }, [currentPhaseIndex, progress.phase]);

  return (
    <div className="progress-container">
      <div className="progress-icon">{phaseInfo.icon}</div>
      <h2>Memproses Foto...</h2>

      {/* Phase indicators */}
      <div className="phase-indicators">
        {PHASES.map((phase, idx) => (
          <div
            key={phase.id}
            className={`phase-indicator ${
              idx < currentPhaseIndex
                ? 'completed'
                : idx === currentPhaseIndex
                ? 'active'
                : 'pending'
            }`}
            title={phase.label}
          >
            <span className="indicator-icon">{phase.icon}</span>
            <span className="indicator-label">{phase.label}</span>
          </div>
        ))}
      </div>

      {/* Bar progress */}
      <div className="progress-bar-wrapper">
        <div className="progress-bar">
          <div
            className="progress-fill"
            style={{ width: `${percentage}%` }}
          ></div>
        </div>
        <span className="progress-percentage">{percentage}%</span>
      </div>

      {/* Current phase and sub-phase */}
      <div className="progress-details">
        <span className="progress-phase">{phaseInfo.label}</span>
        {progress.subPhase && (
          <span className="progress-subphase">• {progress.subPhase}</span>
        )}
        {progress.total > 0 && (
          <span className="progress-count">
            {progress.current} / {progress.total}
          </span>
        )}
      </div>

      <p className="progress-message">{progress.message}</p>

      {/* Stats preview if available */}
      {progress.stats && (
        <div className="progress-stats">
          <span>📷 {progress.stats.photosProcessed || 0} processed</span>
          {progress.stats.duplicatesFound > 0 && (
            <span>🔄 {progress.stats.duplicatesFound} duplicates</span>
          )}
          {progress.stats.facesDetected > 0 && (
            <span>👤 {progress.stats.facesDetected} faces</span>
          )}
        </div>
      )}
    </div>
  );
}

export default ProgressBar;
