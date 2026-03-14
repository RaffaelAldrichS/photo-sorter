/**
 * SwipeCard.jsx
 * =============
 * Komponen kartu foto yang bisa di-swipe kiri/kanan/atas untuk keep/reject/favorite.
 *
 * - Swipe kanan → Keep (hijau)
 * - Swipe kiri  → Reject (merah)
 * - Swipe atas  → Favorite (kuning)
 * - Supports both mouse drag & touch gestures
 *
 * Threshold swipe: 100px (≈30% dari lebar kartu)
 * Jika swipe tidak cukup jauh, kartu kembali ke posisi semula.
 */

import React, { useState, useRef, useCallback } from 'react';

const SWIPE_THRESHOLD = 100; // pixel minimum untuk trigger swipe action

function SwipeCard({ photo, isRecommended, onKeep, onReject, onFavorite, children }) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const startPos = useRef({ x: 0, y: 0 });
  const cardRef = useRef(null);

  // ── Hitung visual feedback ──
  const progressX = Math.min(Math.abs(offset.x) / SWIPE_THRESHOLD, 1);
  const progressY = Math.min(Math.abs(offset.y) / SWIPE_THRESHOLD, 1);
  
  // Determine primary direction
  const isPrimaryVertical = Math.abs(offset.y) > Math.abs(offset.x);
  const direction = isPrimaryVertical
    ? (offset.y < -SWIPE_THRESHOLD / 2 ? 'up' : null)
    : (offset.x > SWIPE_THRESHOLD / 2 ? 'right' : offset.x < -SWIPE_THRESHOLD / 2 ? 'left' : null);
  
  const rotation = (offset.x / window.innerWidth) * 15; // max ~15 derajat

  // ── Start drag (mouse & touch) ──
  const handleStart = useCallback((clientX, clientY) => {
    if (isAnimating) return;
    setIsDragging(true);
    startPos.current = { x: clientX, y: clientY };
  }, [isAnimating]);

  // ── Move drag ──
  const handleMove = useCallback((clientX, clientY) => {
    if (!isDragging) return;
    const diffX = clientX - startPos.current.x;
    const diffY = clientY - startPos.current.y;
    setOffset({ x: diffX, y: diffY });
  }, [isDragging]);

  // ── End drag ── 
  const handleEnd = useCallback(() => {
    if (!isDragging) return;
    setIsDragging(false);

    const isPrimaryVertical = Math.abs(offset.y) > Math.abs(offset.x);
    
    if (isPrimaryVertical && offset.y < -SWIPE_THRESHOLD && onFavorite) {
      // Swipe up → Favorite
      setIsAnimating(true);
      setOffset({ x: 0, y: -window.innerHeight });
      
      setTimeout(() => {
        onFavorite();
        setOffset({ x: 0, y: 0 });
        setIsAnimating(false);
      }, 300);
    } else if (!isPrimaryVertical && Math.abs(offset.x) >= SWIPE_THRESHOLD) {
      // Horizontal swipe → Keep or Reject
      const exitX = offset.x > 0 ? window.innerWidth : -window.innerWidth;
      setIsAnimating(true);
      setOffset({ x: exitX, y: 0 });

      setTimeout(() => {
        if (offset.x > 0) {
          onKeep();
        } else {
          onReject();
        }
        setOffset({ x: 0, y: 0 });
        setIsAnimating(false);
      }, 300);
    } else {
      // Swipe tidak cukup → kembalikan ke posisi semula
      setOffset({ x: 0, y: 0 });
    }
  }, [isDragging, offset, onKeep, onReject, onFavorite]);

  // ── Mouse events ──
  const onMouseDown = (e) => handleStart(e.clientX, e.clientY);
  const onMouseMove = (e) => {
    if (isDragging) {
      e.preventDefault();
      handleMove(e.clientX, e.clientY);
    }
  };
  const onMouseUp = () => handleEnd();
  const onMouseLeave = () => {
    if (isDragging) handleEnd();
  };

  // ── Touch events ──
  const onTouchStart = (e) => handleStart(e.touches[0].clientX, e.touches[0].clientY);
  const onTouchMove = (e) => handleMove(e.touches[0].clientX, e.touches[0].clientY);
  const onTouchEnd = () => handleEnd();

  return (
    <div
      ref={cardRef}
      className={`swipe-card ${isDragging ? 'dragging' : ''} ${isAnimating ? 'animating' : ''}`}
      style={{
        transform: `translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg)`,
        transition: isDragging ? 'none' : 'transform 0.3s ease',
      }}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseLeave}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      {/* Overlay indicator saat swipe */}
      {direction === 'right' && (
        <div className="swipe-indicator swipe-keep" style={{ opacity: progressX }}>
          <span>✓ KEEP</span>
        </div>
      )}
      {direction === 'left' && (
        <div className="swipe-indicator swipe-reject" style={{ opacity: progressX }}>
          <span>✗ REJECT</span>
        </div>
      )}
      {direction === 'up' && (
        <div className="swipe-indicator swipe-favorite" style={{ opacity: progressY }}>
          <span>⭐ FAVORITE</span>
        </div>
      )}

      {/* Card content (children dari parent) */}
      {children}
    </div>
  );
}

export default SwipeCard;
