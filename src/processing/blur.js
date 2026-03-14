/**
 * blur.js
 * =======
 * Deteksi blur menggunakan Variance of Laplacian.
 *
 * Algoritma:
 * 1. Resize gambar ke ≤500px untuk kecepatan
 * 2. Konversi ke grayscale
 * 3. Terapkan kernel Laplacian 3×3:  [0, 1, 0; 1, -4, 1; 0, 1, 0]
 * 4. Hitung variance dari hasil konvolusi
 * 5. Variance tinggi = gambar tajam, variance rendah = gambar blur
 *
 * Ini adalah metode standar untuk blur detection yang digunakan
 * juga di OpenCV (cv2.Laplacian + variance).
 */

const sharp = require('sharp');

// Ukuran resize untuk processing (lebih kecil = lebih cepat)
const PROCESS_SIZE = 500;

/**
 * Deteksi tingkat blur gambar
 * @param {string} filePath - Path absolut ke file gambar
 * @returns {Promise<number>} Skor ketajaman 0-10 (0 = sangat blur, 10 = sangat tajam)
 */
async function detectBlur(filePath) {
  // Resize dan konversi ke grayscale raw pixels
  const { data, info } = await sharp(filePath)
    .resize(PROCESS_SIZE, PROCESS_SIZE, {
      fit: 'inside',
      withoutEnlargement: true,
    })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const width = info.width;
  const height = info.height;

  // Terapkan kernel Laplacian: [0, 1, 0; 1, -4, 1; 0, 1, 0]
  // Kita skip piksel di tepi gambar (border 1px)
  const resultSize = (width - 2) * (height - 2);
  const laplacian = new Float64Array(resultSize);
  let idx = 0;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const center = data[y * width + x];
      const top = data[(y - 1) * width + x];
      const bottom = data[(y + 1) * width + x];
      const left = data[y * width + (x - 1)];
      const right = data[y * width + (x + 1)];

      // Konvolusi Laplacian
      laplacian[idx++] = top + bottom + left + right - 4 * center;
    }
  }

  // Hitung variance: var = E[X²] - (E[X])²
  const n = idx;
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    sum += laplacian[i];
    sumSq += laplacian[i] * laplacian[i];
  }

  const mean = sum / n;
  const variance = sumSq / n - mean * mean;

  // Mapping variance ke skor 0-10
  // Berdasarkan pengalaman empiris:
  //   variance < 50    → sangat blur (skor ~0-2)
  //   variance 50-500  → cukup tajam (skor ~3-6)
  //   variance 500-2000 → tajam (skor ~7-9)
  //   variance > 2000  → sangat tajam (skor 10)
  const score = Math.min(
    10,
    Math.max(0, (Math.log(variance + 1) / Math.log(2000)) * 10)
  );

  return Math.round(score * 10) / 10;
}

module.exports = { detectBlur };
