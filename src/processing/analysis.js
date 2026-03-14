/**
 * analysis.js
 * ===========
 * Analisis aspek fotografi tambahan yang dihitung lokal.
 * - Contrast Score (histogram distribution)
 * - Noise Level
 * - Exposure Balance
 * - Color Vibrance
 * - Composition Approximation (rule of thirds)
 */

const sharp = require('sharp');

/**
 * Analisis kontras menggunakan distribusi histogram.
 * Foto dengan range dinamis yang baik mendapat skor tinggi.
 * Foto flat atau terlalu gelap mendapat skor rendah.
 *
 * @param {Buffer} rawData - Raw pixel data (grayscale)
 * @param {number} width - Lebar gambar
 * @param {number} height - Tinggi gambar
 * @returns {number} Skor kontras 0-10
 */
function analyzeContrast(rawData, width, height) {
  // Hitung histogram 256 bins
  const histogram = new Array(256).fill(0);
  const totalPixels = rawData.length;

  for (let i = 0; i < totalPixels; i++) {
    histogram[rawData[i]]++;
  }

  // Normalisasi histogram
  const normalizedHist = histogram.map((v) => v / totalPixels);

  // Hitung range yang terpakai (percentile 5% - 95%)
  let cumSum = 0;
  let p5 = 0,
    p95 = 255;
  for (let i = 0; i < 256; i++) {
    cumSum += normalizedHist[i];
    if (cumSum >= 0.05 && p5 === 0) p5 = i;
    if (cumSum >= 0.95) {
      p95 = i;
      break;
    }
  }

  const dynamicRange = p95 - p5;

  // Dynamic range 0-255 → skor 0-10
  // Range 200+ = skor 10, range <50 = skor rendah
  const score = Math.min(10, Math.max(0, (dynamicRange / 200) * 10));

  return Math.round(score * 10) / 10;
}

/**
 * Estimasi noise level menggunakan variance pada area smooth.
 * Variance tinggi pada area yang seharusnya smooth = noise tinggi.
 *
 * @param {Buffer} rawData - Raw pixel data (grayscale)
 * @param {number} width - Lebar gambar
 * @param {number} height - Tinggi gambar
 * @returns {number} Skor noise 0-10 (10 = minimal noise, 0 = sangat noisy)
 */
function analyzeNoise(rawData, width, height) {
  // Sample beberapa area 8x8 dan hitung variance lokal
  const blockSize = 8;
  const sampleCount = 20;
  const variances = [];

  for (let s = 0; s < sampleCount; s++) {
    const startX = Math.floor(Math.random() * (width - blockSize));
    const startY = Math.floor(Math.random() * (height - blockSize));

    const block = [];
    for (let y = startY; y < startY + blockSize; y++) {
      for (let x = startX; x < startX + blockSize; x++) {
        block.push(rawData[y * width + x]);
      }
    }

    // Hitung variance
    const mean = block.reduce((a, b) => a + b, 0) / block.length;
    const variance = block.reduce((a, b) => a + (b - mean) ** 2, 0) / block.length;
    variances.push(variance);
  }

  // Ambil median variance (lebih robust)
  variances.sort((a, b) => a - b);
  const medianVariance = variances[Math.floor(variances.length / 2)];

  // Variance rendah = noise rendah = skor tinggi
  // Variance < 50 = skor 10, variance > 500 = skor 0
  const score = Math.max(0, 10 - (medianVariance / 50));

  return Math.round(Math.min(10, Math.max(0, score)) * 10) / 10;
}

/**
 * Analisis exposure balance.
 * Deteksi area overexposed (>250) dan underexposed (<5).
 *
 * @param {Buffer} rawData - Raw pixel data (grayscale)
 * @returns {number} Skor exposure 0-10 (10 = balanced)
 */
function analyzeExposure(rawData) {
  const totalPixels = rawData.length;
  let overexposed = 0;
  let underexposed = 0;

  for (let i = 0; i < totalPixels; i++) {
    if (rawData[i] > 250) overexposed++;
    if (rawData[i] < 5) underexposed++;
  }

  const overRatio = overexposed / totalPixels;
  const underRatio = underexposed / totalPixels;

  // Penalti untuk area bermasalah
  // >5% overexposed atau underexposed = skor berkurang
  const overPenalty = Math.min(5, overRatio * 100);
  const underPenalty = Math.min(5, underRatio * 100);

  const score = Math.max(0, 10 - overPenalty - underPenalty);

  return Math.round(score * 10) / 10;
}

/**
 * Analisis color vibrance (saturasi).
 * Foto dengan warna yang hidup mendapat skor lebih tinggi.
 *
 * @param {Object} stats - Sharp stats object dengan channel info
 * @returns {number} Skor vibrance 0-10
 */
function analyzeVibrance(stats) {
  // Hitung standar deviasi rata-rata dari semua channel
  // Variasi warna yang tinggi = vibrance tinggi
  const avgStdDev =
    stats.channels.reduce((sum, ch) => sum + ch.stdev, 0) / stats.channels.length;

  // StdDev 40-80 = warna yang sehat
  // StdDev < 20 = washed out
  // StdDev > 80 = bisa oversaturated
  let score;
  if (avgStdDev < 20) {
    score = (avgStdDev / 20) * 5; // 0-5
  } else if (avgStdDev <= 80) {
    score = 5 + ((avgStdDev - 20) / 60) * 5; // 5-10
  } else {
    score = 10 - ((avgStdDev - 80) / 40) * 3; // Penalti untuk oversaturated
  }

  return Math.round(Math.min(10, Math.max(0, score)) * 10) / 10;
}

/**
 * Approximasi Rule of Thirds.
 * Menganalisis distribusi brightness di 9 zona.
 * Foto dengan "interest" di intersection points mendapat skor lebih tinggi.
 *
 * @param {Buffer} rawData - Raw pixel data (grayscale)
 * @param {number} width - Lebar gambar
 * @param {number} height - Tinggi gambar
 * @returns {number} Skor composition 0-10
 */
function analyzeComposition(rawData, width, height) {
  // Bagi gambar menjadi grid 3x3
  const gridW = Math.floor(width / 3);
  const gridH = Math.floor(height / 3);

  const zones = [];
  for (let gy = 0; gy < 3; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      let sum = 0;
      let count = 0;
      for (let y = gy * gridH; y < (gy + 1) * gridH && y < height; y++) {
        for (let x = gx * gridW; x < (gx + 1) * gridW && x < width; x++) {
          sum += rawData[y * width + x];
          count++;
        }
      }
      zones.push(count > 0 ? sum / count : 0);
    }
  }

  // Hitung variance antar zona (foto dengan focal point jelas = variance tinggi)
  const avgZone = zones.reduce((a, b) => a + b, 0) / 9;
  const zoneVariance = zones.reduce((a, b) => a + (b - avgZone) ** 2, 0) / 9;

  // Interest di zona rule-of-thirds (index 0,2,6,8 = corners, 4 = center)
  // Zona 1,3,5,7 = rule of thirds intersections points approximately
  const roiZones = [zones[1], zones[3], zones[5], zones[7]];
  const roiAvg = roiZones.reduce((a, b) => a + b, 0) / 4;

  // Jika ROI zones berbeda dari average → ada composition interest
  const roiDiff = Math.abs(roiAvg - avgZone);

  // Kombinasi variance dan ROI interest
  const score = Math.min(10, (zoneVariance / 1000) * 5 + (roiDiff / 50) * 5);

  return Math.round(Math.max(0, score) * 10) / 10;
}

/**
 * Analisis saturasi warna (color saturation).
 * Foto dengan saturasi seimbang mendapat skor tinggi.
 * Terlalu pudar atau terlalu jenuh mendapat skor rendah.
 *
 * @param {Object} stats - Sharp stats object
 * @returns {number} Skor saturasi 0-10
 */
function analyzeSaturation(stats) {
  if (!stats.channels || stats.channels.length < 3) return 5.0;

  // Hitung range antar channel (perbedaan R-G, R-B, G-B)
  const means = stats.channels.map((ch) => ch.mean);
  const diffs = [
    Math.abs(means[0] - means[1]),
    Math.abs(means[0] - means[2]),
    Math.abs(means[1] - means[2]),
  ];
  const avgDiff = diffs.reduce((a, b) => a + b, 0) / 3;

  // avgDiff 0 = grayscale, 10-30 = natural, 50+ = sangat saturated
  let score;
  if (avgDiff < 5) {
    score = avgDiff; // Grayscale-ish → skor rendah
  } else if (avgDiff <= 40) {
    score = 5 + ((avgDiff - 5) / 35) * 5; // Natural → skor tinggi
  } else {
    score = 10 - ((avgDiff - 40) / 30) * 3; // Oversaturated → penalti
  }

  return Math.round(Math.min(10, Math.max(0, score)) * 10) / 10;
}

/**
 * Analisis color temperature (warm vs cool).
 * Skor berdasarkan keseimbangan warm/cool tones.
 * Temperature yang terlalu extreme mendapat skor lebih rendah.
 *
 * @param {Object} stats - Sharp stats object
 * @returns {number} Skor color temperature 0-10
 */
function analyzeColorTemperature(stats) {
  if (!stats.channels || stats.channels.length < 3) return 5.0;

  const rMean = stats.channels[0].mean;
  const gMean = stats.channels[1].mean;
  const bMean = stats.channels[2].mean;

  // Ratio R/B menentukan warm vs cool
  // R > B = warm, B > R = cool
  const warmCoolRatio = rMean / (bMean + 0.01);

  // Ratio 0.8-1.2 = neutral (skor tinggi)
  // Ratio < 0.6 = terlalu cool (blue cast)
  // Ratio > 1.5 = terlalu warm (orange cast)
  let score;
  if (warmCoolRatio >= 0.85 && warmCoolRatio <= 1.15) {
    score = 9 + Math.random(); // Neutral = skor tinggi
  } else if (warmCoolRatio >= 0.7 && warmCoolRatio <= 1.3) {
    score = 7 + (1 - Math.abs(warmCoolRatio - 1) / 0.3) * 2;
  } else if (warmCoolRatio >= 0.5 && warmCoolRatio <= 1.6) {
    score = 4 + (1 - Math.abs(warmCoolRatio - 1) / 0.6) * 3;
  } else {
    score = Math.max(1, 4 - Math.abs(warmCoolRatio - 1) * 2);
  }

  return Math.round(Math.min(10, Math.max(0, score)) * 10) / 10;
}

/**
 * Analisis detail/texture menggunakan edge detection sederhana.
 * Foto dengan banyak detail fine mendapat skor tinggi.
 *
 * @param {Buffer} rawData - Raw pixel data (grayscale)
 * @param {number} width - Lebar gambar
 * @param {number} height - Tinggi gambar
 * @returns {number} Skor detail 0-10
 */
function analyzeDetail(rawData, width, height) {
  // Hitung gradien horizontal dan vertikal (Sobel-like)
  let totalGradient = 0;
  let count = 0;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const gx = Math.abs(rawData[idx + 1] - rawData[idx - 1]);
      const gy = Math.abs(rawData[idx + width] - rawData[idx - width]);
      totalGradient += Math.sqrt(gx * gx + gy * gy);
      count++;
    }
  }

  const avgGradient = count > 0 ? totalGradient / count : 0;

  // avgGradient 0-5 = flat/blur, 5-20 = normal detail, 20+ = very detailed/noisy
  let score;
  if (avgGradient < 3) {
    score = (avgGradient / 3) * 4;
  } else if (avgGradient <= 25) {
    score = 4 + ((avgGradient - 3) / 22) * 6;
  } else {
    score = 10 - ((avgGradient - 25) / 20) * 2; // Terlalu detail bisa noisy
  }

  return Math.round(Math.min(10, Math.max(0, score)) * 10) / 10;
}

/**
 * Analisis dynamic range: seberapa baik shadow dan highlight di-preserve.
 *
 * @param {Buffer} rawData - Raw pixel data (grayscale)
 * @returns {{ shadowDetail: number, highlightDetail: number }} Skor 0-10
 */
function analyzeDynamicRange(rawData) {
  const totalPixels = rawData.length;
  
  // Shadow analysis: pixel 0-50 range
  let shadowPixels = 0;
  let shadowVariance = 0;
  const shadowValues = [];
  
  // Highlight analysis: pixel 205-255 range
  let highlightPixels = 0;
  const highlightValues = [];

  for (let i = 0; i < totalPixels; i++) {
    if (rawData[i] <= 50) {
      shadowPixels++;
      shadowValues.push(rawData[i]);
    }
    if (rawData[i] >= 205) {
      highlightPixels++;
      highlightValues.push(rawData[i]);
    }
  }

  // Shadow detail: variance dalam shadow area
  // Variance tinggi = masih ada detail di shadow
  let shadowScore = 7; // default ok
  if (shadowValues.length > 10) {
    const mean = shadowValues.reduce((a, b) => a + b, 0) / shadowValues.length;
    shadowVariance = shadowValues.reduce((a, b) => a + (b - mean) ** 2, 0) / shadowValues.length;
    // Crushed blacks (variance < 5) = skor rendah
    shadowScore = Math.min(10, Math.max(0, (shadowVariance / 50) * 10));
    // Terlalu banyak shadow pixel = penalti
    const shadowRatio = shadowPixels / totalPixels;
    if (shadowRatio > 0.3) shadowScore *= (1 - (shadowRatio - 0.3));
  }

  // Highlight detail: variance dalam highlight area
  let highlightScore = 7;
  if (highlightValues.length > 10) {
    const mean = highlightValues.reduce((a, b) => a + b, 0) / highlightValues.length;
    const hVariance = highlightValues.reduce((a, b) => a + (b - mean) ** 2, 0) / highlightValues.length;
    highlightScore = Math.min(10, Math.max(0, (hVariance / 50) * 10));
    const highlightRatio = highlightPixels / totalPixels;
    if (highlightRatio > 0.3) highlightScore *= (1 - (highlightRatio - 0.3));
  }

  return {
    shadowDetail: Math.round(Math.max(0, shadowScore) * 10) / 10,
    highlightDetail: Math.round(Math.max(0, highlightScore) * 10) / 10,
  };
}

/**
 * Hitung semua metrik analisis untuk sebuah gambar.
 *
 * @param {string} filePath - Path ke file gambar
 * @returns {Promise<Object>} Semua skor analisis
 */
async function analyzeImage(filePath) {
  const image = sharp(filePath);

  // Get stats untuk vibrance dan saturation
  const stats = await image.stats();

  // Resize untuk analisis (performa)
  const { data, info } = await sharp(filePath)
    .resize(400, 400, { fit: 'inside', withoutEnlargement: true })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const contrast = analyzeContrast(data, info.width, info.height);
  const noise = analyzeNoise(data, info.width, info.height);
  const exposure = analyzeExposure(data);
  const vibrance = analyzeVibrance(stats);
  const composition = analyzeComposition(data, info.width, info.height);
  const saturation = analyzeSaturation(stats);
  const colorTemp = analyzeColorTemperature(stats);
  const detail = analyzeDetail(data, info.width, info.height);
  const { shadowDetail, highlightDetail } = analyzeDynamicRange(data);

  return {
    contrast,
    noise,
    exposure,
    vibrance,
    composition,
    saturation,
    colorTemp,
    detail,
    shadowDetail,
    highlightDetail,
  };
}

module.exports = {
  analyzeContrast,
  analyzeNoise,
  analyzeExposure,
  analyzeVibrance,
  analyzeComposition,
  analyzeSaturation,
  analyzeColorTemperature,
  analyzeDetail,
  analyzeDynamicRange,
  analyzeImage,
};
