/**
 * main.js
 * =======
 * Orchestrator untuk pemrosesan foto.
 * Menggabungkan hash computation, quality scoring, analysis, face detection, dan clustering.
 * Dipanggil dari electron-main.js melalui IPC.
 *
 * Pipeline:
 * 1. Hashing (untuk deteksi foto mirip)
 * 2. Quality + Analysis (metrik teknis)
 * 3. Face Detection + Emotion (jika tersedia)
 * 4. Scoring (technical, emotion, final)
 * 5. Clustering (grup foto mirip)
 * 6. Recommendation (pilih foto terbaik per cluster)
 */

const sharp = require('sharp');
const path = require('path');
const { computeHash } = require('./processing/hash');
const { clusterPhotos } = require('./processing/cluster');
const { computeQuality } = require('./processing/quality');
const { analyzeImage } = require('./processing/analysis');
const { loadModels, detectFaces, isFaceDetectionAvailable } = require('./processing/face');
const { calculateTechnicalScore, calculateFinalScore, selectBestPhoto } = require('./processing/scoring');

// Cache untuk thumbnail
const thumbnailCache = new Map();

// Flag untuk models loaded
let modelsInitialized = false;

/**
 * Inisialisasi models untuk face detection (dipanggil sekali)
 */
async function initModels() {
  if (modelsInitialized) return;
  
  try {
    const modelsPath = path.join(__dirname, '../models');
    await loadModels(modelsPath);
    modelsInitialized = true;
  } catch (e) {
    console.warn('Face detection models not loaded:', e.message);
  }
}

/**
 * Proses semua foto dengan pipeline lengkap.
 *
 * @param {Array} files - Array of { name, path, size }
 * @param {Function} onProgress - Callback untuk update progress ke UI
 * @returns {Promise<Object>} { photos: [...], clusters: [...], stats: {...} }
 */
async function processPhotos(files, onProgress) {
  const photos = [];
  const total = files.length;
  const startTime = Date.now();

  // ── FASE 0: Initialize models ──
  onProgress({
    current: 0,
    total,
    phase: 'Initializing',
    subPhase: 'models',
    message: 'Loading face detection models...',
    percent: 0,
  });
  
  await initModels();
  const faceEnabled = isFaceDetectionAvailable();

  // ── FASE 1: Hashing ──
  onProgress({
    current: 0,
    total,
    phase: 'Hashing',
    subPhase: 'hash',
    message: 'Computing photo hashes...',
    percent: 0,
  });

  const hashes = [];
  for (let i = 0; i < files.length; i++) {
    try {
      const hash = await computeHash(files[i].path);
      hashes.push({ index: i, hash });
    } catch (e) {
      hashes.push({ index: i, hash: null, error: e.message });
    }
    
    onProgress({
      current: i + 1,
      total,
      phase: 'Hashing',
      subPhase: 'hash',
      message: `Hashing ${files[i].name}`,
      percent: Math.round(((i + 1) / total) * 20), // 0-20%
    });
  }

  // ── FASE 2: Quality + Analysis ──
  for (let i = 0; i < files.length; i++) {
    onProgress({
      current: i + 1,
      total,
      phase: 'Analyzing',
      subPhase: 'quality',
      message: `Analyzing quality: ${files[i].name}`,
      percent: 20 + Math.round(((i + 1) / total) * 30), // 20-50%
    });

    try {
      // Run quality and analysis in parallel
      const [quality, analysis, thumbnail] = await Promise.all([
        computeQuality(files[i].path),
        analyzeImage(files[i].path),
        generateThumbnail(files[i].path),
      ]);

      // Merge quality + analysis metrics
      const mergedQuality = {
        ...quality,
        ...analysis,
      };

      photos.push({
        id: i,
        path: files[i].path,
        name: files[i].name,
        size: files[i].size,
        hash: hashes[i].hash,
        quality: mergedQuality,
        thumbnail,
        status: 'none',
        faceData: null,
        technicalScore: 0,
        emotionScore: 5.0, // Default neutral
        finalScore: 0,
      });
    } catch (err) {
      console.error(`Error analyzing ${files[i].name}:`, err.message);
      // Masukkan dengan data partial
      photos.push({
        id: i,
        path: files[i].path,
        name: files[i].name,
        size: files[i].size,
        hash: hashes[i]?.hash || null,
        quality: { error: err.message },
        thumbnail: null,
        status: 'none',
        faceData: null,
        technicalScore: 0,
        emotionScore: 5.0,
        finalScore: 0,
      });
    }
  }

  // ── FASE 3: Face Detection (jika enabled) ──
  if (faceEnabled) {
    for (let i = 0; i < photos.length; i++) {
      onProgress({
        current: i + 1,
        total: photos.length,
        phase: 'Face Detection',
        subPhase: 'emotion',
        message: `Detecting faces: ${photos[i].name}`,
        percent: 50 + Math.round(((i + 1) / photos.length) * 25), // 50-75%
      });

      try {
        const faceData = await detectFaces(photos[i].path);
        photos[i].faceData = faceData;
        photos[i].emotionScore = faceData.emotionScore;
      } catch (e) {
        console.warn(`Face detection failed for ${photos[i].name}:`, e.message);
      }
    }
  } else {
    onProgress({
      current: total,
      total,
      phase: 'Face Detection',
      subPhase: 'emotion',
      message: 'Face detection not available (skipped)',
      percent: 75,
    });
  }

  // ── FASE 4: Calculate Final Scores ──
  onProgress({
    current: total,
    total,
    phase: 'Scoring',
    subPhase: 'scoring',
    message: 'Calculating final scores...',
    percent: 75,
  });

  for (const photo of photos) {
    if (photo.quality && !photo.quality.error) {
      photo.technicalScore = calculateTechnicalScore(photo.quality);
    }
    
    const hasFaces = photo.faceData?.hasFaces || false;
    photo.finalScore = calculateFinalScore(
      photo.technicalScore,
      photo.emotionScore,
      hasFaces
    );
  }

  // ── FASE 5: Clustering ──
  onProgress({
    current: total,
    total,
    phase: 'Clustering',
    subPhase: 'cluster',
    message: 'Grouping similar photos...',
    percent: 80,
  });

  const clusters = clusterPhotosWithScoring(photos);

  // ── FASE 6: Stats & Done ──
  const elapsed = Date.now() - startTime;
  const stats = {
    totalPhotos: photos.length,
    totalClusters: clusters.length,
    multiClusters: clusters.filter((c) => c.size > 1).length,
    singleClusters: clusters.filter((c) => c.size === 1).length,
    withFaces: photos.filter((p) => p.faceData?.hasFaces).length,
    processingTime: elapsed,
    faceDetectionEnabled: faceEnabled,
  };

  onProgress({
    current: total,
    total,
    phase: 'Done',
    subPhase: 'complete',
    message: `Processed ${photos.length} photos in ${(elapsed / 1000).toFixed(1)}s`,
    percent: 100,
  });

  return { photos, clusters, stats };
}

/**
 * Cluster photos dengan pemilihan rekomendasi berdasarkan Final Score.
 */
function clusterPhotosWithScoring(photos) {
  const baseClusters = clusterPhotos(photos);

  // Update rekomendasi berdasarkan Final Score
  return baseClusters.map((cluster) => {
    const clusterPhotos = cluster.photoIds
      .map((id) => photos.find((p) => p.id === id))
      .filter(Boolean);

    const best = selectBestPhoto(clusterPhotos);

    return {
      ...cluster,
      recommendedId: best ? best.id : cluster.recommendedId,
    };
  });
}

/**
 * Generate thumbnail dengan caching.
 */
async function generateThumbnail(filePath) {
  if (thumbnailCache.has(filePath)) {
    return thumbnailCache.get(filePath);
  }

  const buffer = await sharp(filePath)
    .resize(300, 200, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 70 })
    .toBuffer();
  
  const dataUrl = `data:image/jpeg;base64,${buffer.toString('base64')}`;

  // Cache thumbnail (limit cache size)
  if (thumbnailCache.size > 500) {
    const firstKey = thumbnailCache.keys().next().value;
    thumbnailCache.delete(firstKey);
  }
  thumbnailCache.set(filePath, dataUrl);

  return dataUrl;
}

/**
 * Clear thumbnail cache
 */
function clearThumbnailCache() {
  thumbnailCache.clear();
}

module.exports = { processPhotos, clearThumbnailCache };
