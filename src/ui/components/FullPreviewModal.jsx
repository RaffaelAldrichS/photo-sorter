/**
 * FullPreviewModal.jsx
 * ====================
 * Modal untuk preview foto kualitas penuh dengan fitur:
 * - Zoom in/out dengan mouse wheel atau tombol
 * - Pan/drag untuk navigasi saat zoom
 * - Menampilkan info score dan metadata
 */

import React, { useState, useRef, useCallback, useEffect } from 'react';

function FullPreviewModal({ photo, onClose }) {
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [loading, setLoading] = useState(true);
  const [imageSrc, setImageSrc] = useState(null);
  const containerRef = useRef(null);

  const MIN_ZOOM = 0.5;
  const MAX_ZOOM = 5;
  const ZOOM_STEP = 0.25;

  // Load full resolution image
  useEffect(() => {
    const loadImage = async () => {
      setLoading(true);
      try {
        // getOriginalImage returns { dataUrl, width, height } or null
        const result = await window.electronAPI.getOriginalImage(photo.path);
        if (result && result.dataUrl) {
          setImageSrc(result.dataUrl);
        } else if (result && typeof result === 'string') {
          setImageSrc(result);
        } else {
          // Fallback: try getFullImage
          const fullImg = await window.electronAPI.getFullImage(photo.path);
          setImageSrc(fullImg || photo.thumbnail);
        }
      } catch (err) {
        console.error('Failed to load full image:', err);
        // Fallback to thumbnail
        setImageSrc(photo.thumbnail);
      }
      setLoading(false);
    };
    loadImage();
  }, [photo.path, photo.thumbnail]);

  // Handle zoom with mouse wheel
  const handleWheel = useCallback((e) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP;
    setZoom((prev) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, prev + delta)));
  }, []);

  // Handle drag start
  const handleMouseDown = useCallback((e) => {
    if (zoom <= 1) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  }, [zoom, position]);

  // Handle drag move
  const handleMouseMove = useCallback((e) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  }, [isDragging, dragStart]);

  // Handle drag end
  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      switch (e.key) {
        case 'Escape':
          onClose();
          break;
        case '+':
        case '=':
          setZoom((prev) => Math.min(MAX_ZOOM, prev + ZOOM_STEP));
          break;
        case '-':
          setZoom((prev) => Math.max(MIN_ZOOM, prev - ZOOM_STEP));
          break;
        case '0':
          setZoom(1);
          setPosition({ x: 0, y: 0 });
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const resetView = () => {
    setZoom(1);
    setPosition({ x: 0, y: 0 });
  };

  const zoomIn = () => setZoom((prev) => Math.min(MAX_ZOOM, prev + ZOOM_STEP));
  const zoomOut = () => setZoom((prev) => Math.max(MIN_ZOOM, prev - ZOOM_STEP));

  // Format score display
  const formatScore = (score) => {
    if (score === undefined || score === null) return '-';
    return typeof score === 'number' ? score.toFixed(1) : score;
  };

  return (
    <div className="preview-modal-overlay" onClick={onClose}>
      <div className="preview-modal" onClick={(e) => e.stopPropagation()}>
        <div className="preview-header">
          <h3>{photo.name}</h3>
          <div className="preview-controls">
            <button onClick={zoomOut} title="Zoom Out (-)">➖</button>
            <span className="zoom-level">{Math.round(zoom * 100)}%</span>
            <button onClick={zoomIn} title="Zoom In (+)">➕</button>
            <button onClick={resetView} title="Reset View (0)">📐</button>
            <button onClick={onClose} title="Close (Esc)">✕</button>
          </div>
        </div>

        <div
          className="preview-image-container"
          ref={containerRef}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          style={{ cursor: zoom > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default' }}
        >
          {loading ? (
            <div className="preview-loading">
              <span>Loading full resolution...</span>
            </div>
          ) : (
            <img
              src={imageSrc}
              alt={photo.name}
              style={{
                transform: `translate(${position.x}px, ${position.y}px) scale(${zoom})`,
                transformOrigin: 'center center',
              }}
              draggable={false}
            />
          )}
        </div>

        <div className="preview-info">
          <div className="info-section">
            <h4>Scores</h4>
            <div className="score-grid">
              <div className="score-item">
                <span className="score-label">Final Score</span>
                <span className="score-value final">{formatScore(photo.finalScore)}</span>
              </div>
              <div className="score-item">
                <span className="score-label">Technical</span>
                <span className="score-value">{formatScore(photo.technicalScore)}</span>
              </div>
              <div className="score-item">
                <span className="score-label">Emotion</span>
                <span className="score-value">{formatScore(photo.emotionScore)}</span>
              </div>
            </div>
          </div>

          <div className="info-section">
            <h4>Technical Details</h4>
            <div className="detail-grid">
              <span>Sharpness: {formatScore(photo.quality?.sharpness)}</span>
              <span>Brightness: {formatScore(photo.quality?.brightness)}</span>
              <span>Contrast: {formatScore(photo.quality?.contrast)}</span>
              <span>Noise: {formatScore(photo.quality?.noise)}</span>
              <span>Exposure: {formatScore(photo.quality?.exposure)}</span>
              <span>Vibrance: {formatScore(photo.quality?.vibrance)}</span>
              <span>Composition: {formatScore(photo.quality?.composition)}</span>
              <span>Resolution: {formatScore(photo.quality?.resolution)}</span>
              <span>Saturation: {formatScore(photo.quality?.saturation)}</span>
              <span>Color Temp: {formatScore(photo.quality?.colorTemp)}</span>
              <span>Detail: {formatScore(photo.quality?.detail)}</span>
              <span>Shadow: {formatScore(photo.quality?.shadowDetail)}</span>
              <span>Highlight: {formatScore(photo.quality?.highlightDetail)}</span>
            </div>
          </div>

          {photo.hasFaces && (
            <div className="info-section">
              <h4>Face Detection</h4>
              <div className="detail-grid">
                <span>Faces: {photo.faceCount}</span>
                <span>Smile: {formatScore(photo.smileIntensity)}</span>
                <span>Eyes Open: {photo.eyesOpen ? 'Yes' : 'No'}</span>
                <span>Clarity: {formatScore(photo.faceClarity)}</span>
              </div>
            </div>
          )}

          <div className="info-section">
            <h4>File Info</h4>
            <div className="detail-grid">
              <span>Size: {Math.round(photo.size / 1024)} KB</span>
              <span>Resolution: {photo.quality?.width || photo.width}x{photo.quality?.height || photo.height}</span>
            </div>
          </div>
        </div>

        <div className="preview-footer">
          <span className="hint">
            Scroll: Zoom | Drag: Pan | +/-: Zoom | 0: Reset | Esc: Close
          </span>
        </div>
      </div>
    </div>
  );
}

export default FullPreviewModal;
