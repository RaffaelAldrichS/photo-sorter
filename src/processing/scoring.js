/**
 * scoring.js
 * ==========
 * Sistem scoring gabungan untuk menghitung:
 * - Technical Score (gabungan semua metrik teknis)
 * - Emotion Score (dari face detection)
 * - Final Score (kombinasi keduanya)
 *
 * Final Score Logic:
 * - Jika ada wajah: Technical * 0.6 + Emotion * 0.4
 * - Jika tidak ada wajah: Technical * 0.9 + Emotion * 0.1
 *
 * Override rule:
 * - Jika selisih Final Score < 0.5, prioritaskan Emotion Score lebih tinggi
 */

/**
 * Bobot untuk Technical Score (total = 1.0)
 * 13 metrik teknis, dari yang paling penting ke kurang penting
 */
const TECHNICAL_WEIGHTS = {
  sharpness: 0.18,      // Ketajaman paling penting
  contrast: 0.12,       // Kontras dinamis
  noise: 0.12,          // Noise minimal
  exposure: 0.10,       // Exposure balance
  brightness: 0.08,     // Kecerahan ideal
  detail: 0.08,         // Detail/texture
  vibrance: 0.06,       // Warna hidup
  saturation: 0.06,     // Saturasi seimbang
  composition: 0.05,    // Komposisi
  resolution: 0.05,     // Resolusi
  colorTemp: 0.04,      // Color temperature
  shadowDetail: 0.03,   // Detail di shadow
  highlightDetail: 0.03,// Detail di highlight
};

/**
 * Hitung Technical Score dari semua metrik teknis.
 *
 * @param {Object} metrics - Objek berisi semua skor teknis
 * @returns {number} Technical Score 0-10
 */
function calculateTechnicalScore(metrics) {
  let score = 0;

  for (const [key, weight] of Object.entries(TECHNICAL_WEIGHTS)) {
    const value = metrics[key] || 0;
    score += value * weight;
  }

  return Math.round(score * 10) / 10;
}

/**
 * Hitung Final Score dengan mempertimbangkan keberadaan wajah.
 *
 * @param {number} technicalScore - Technical Score 0-10
 * @param {number} emotionScore - Emotion Score 0-10
 * @param {boolean} hasFaces - Apakah ada wajah terdeteksi
 * @returns {number} Final Score 0-10
 */
function calculateFinalScore(technicalScore, emotionScore, hasFaces) {
  let finalScore;

  if (hasFaces) {
    // Jika ada wajah, emotion lebih berpengaruh
    finalScore = technicalScore * 0.6 + emotionScore * 0.4;
  } else {
    // Jika tidak ada wajah, technical dominan
    finalScore = technicalScore * 0.9 + emotionScore * 0.1;
  }

  return Math.round(finalScore * 10) / 10;
}

/**
 * Bandingkan dua foto dan tentukan mana yang lebih baik.
 * Jika selisih Final Score < 0.5, prioritaskan Emotion Score.
 *
 * @param {Object} photo1 - { finalScore, emotionScore, technicalScore }
 * @param {Object} photo2 - { finalScore, emotionScore, technicalScore }
 * @returns {number} -1 jika photo1 lebih baik, 1 jika photo2 lebih baik, 0 jika sama
 */
function comparePhotos(photo1, photo2) {
  const scoreDiff = Math.abs(photo1.finalScore - photo2.finalScore);

  if (scoreDiff < 0.5) {
    // Selisih kecil → gunakan Emotion Score sebagai tiebreaker
    if (photo1.emotionScore > photo2.emotionScore) return -1;
    if (photo1.emotionScore < photo2.emotionScore) return 1;
    // Emotion sama → gunakan Technical Score
    if (photo1.technicalScore > photo2.technicalScore) return -1;
    if (photo1.technicalScore < photo2.technicalScore) return 1;
    return 0;
  }

  // Selisih cukup besar → gunakan Final Score langsung
  if (photo1.finalScore > photo2.finalScore) return -1;
  if (photo1.finalScore < photo2.finalScore) return 1;
  return 0;
}

/**
 * Pilih foto terbaik dari array foto.
 *
 * @param {Array} photos - Array of { id, finalScore, emotionScore, technicalScore }
 * @returns {Object|null} Foto terbaik atau null jika array kosong
 */
function selectBestPhoto(photos) {
  if (photos.length === 0) return null;
  if (photos.length === 1) return photos[0];

  let best = photos[0];
  for (let i = 1; i < photos.length; i++) {
    if (comparePhotos(photos[i], best) < 0) {
      best = photos[i];
    }
  }
  return best;
}

/**
 * Generate breakdown skor untuk display di UI.
 *
 * @param {Object} photo - Foto dengan semua metrik
 * @returns {Object} Breakdown yang siap ditampilkan
 */
function generateScoreBreakdown(photo) {
  const technical = photo.quality || {};
  const face = photo.faceData || {};

  return {
    technical: {
      sharpness: technical.sharpness || 0,
      brightness: technical.brightness || 0,
      resolution: technical.resolution || 0,
      contrast: technical.contrast || 0,
      noise: technical.noise || 0,
      exposure: technical.exposure || 0,
      vibrance: technical.vibrance || 0,
      saturation: technical.saturation || 0,
      composition: technical.composition || 0,
      colorTemp: technical.colorTemp || 0,
      detail: technical.detail || 0,
      shadowDetail: technical.shadowDetail || 0,
      highlightDetail: technical.highlightDetail || 0,
      total: photo.technicalScore || 0,
    },
    emotion: {
      smile: face.smileIntensity || 0,
      eyesOpen: face.eyesOpen || 0,
      faceClarity: face.faceClarity || 0,
      headPose: face.headPoseStability || 0,
      facesSmiling: face.facesSmiling || 0,
      faceCount: face.faceCount || 0,
      total: photo.emotionScore || 0,
    },
    final: photo.finalScore || 0,
    hasFaces: face.hasFaces || false,
  };
}

module.exports = {
  TECHNICAL_WEIGHTS,
  calculateTechnicalScore,
  calculateFinalScore,
  comparePhotos,
  selectBestPhoto,
  generateScoreBreakdown,
};
