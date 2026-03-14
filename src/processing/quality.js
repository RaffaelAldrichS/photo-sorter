/**
 * quality.js
 * ==========
 * Menghitung skor kualitas foto berdasarkan:
 * 1. Ketajaman (Sharpness) — via Laplacian variance (blur.js)
 * 2. Kecerahan (Brightness) — rata-rata luminance, idealnya di tengah
 * 3. Resolusi (Resolution) — megapixel
 *
 * Setiap metrik dinilai 0-10, lalu dihitung total score tertimbang:
 *   Total = (Sharpness × 0.5) + (Brightness × 0.3) + (Resolution × 0.2)
 *
 * Bobot sharpness paling tinggi karena foto tajam lebih penting
 * daripada foto terang tapi blur.
 */

const sharp = require('sharp');
const { detectBlur } = require('./blur');

/**
 * Hitung skor kualitas untuk sebuah foto
 * @param {string} filePath - Path absolut ke file gambar
 * @returns {Promise<Object>} { sharpness, brightness, resolution, totalScore, width, height }
 */
async function computeQuality(filePath) {
  const image = sharp(filePath);
  const metadata = await image.metadata();

  // ── 1. Skor Resolusi (0-10) ──
  // Berdasarkan megapixel. Benchmark: 24MP (6000×4000) = skor 10
  const megapixels = (metadata.width * metadata.height) / 1_000_000;
  const resolutionScore = Math.min(10, (megapixels / 2.4) * 10);

  // ── 2. Skor Brightness (0-10) ──
  // Ambil statistik channel warna dari gambar
  const stats = await image.stats();
  // Rata-rata brightness dari semua channel (R, G, B)
  const avgBrightness =
    stats.channels.reduce((sum, ch) => sum + ch.mean, 0) /
    stats.channels.length;
  // Brightness ideal = 128 (tengah dari 0-255)
  // Semakin jauh dari 128, skor semakin rendah
  const brightnessDev = Math.abs(avgBrightness - 128) / 128;
  const brightnessScore = Math.max(0, 10 * (1 - brightnessDev));

  // ── 3. Skor Sharpness (0-10) ──
  const sharpnessScore = await detectBlur(filePath);

  // ── Total Score (tertimbang) ──
  const totalScore =
    sharpnessScore * 0.5 + brightnessScore * 0.3 + resolutionScore * 0.2;

  return {
    sharpness: Math.round(sharpnessScore * 10) / 10,
    brightness: Math.round(brightnessScore * 10) / 10,
    resolution: Math.round(resolutionScore * 10) / 10,
    totalScore: Math.round(totalScore * 10) / 10,
    width: metadata.width,
    height: metadata.height,
  };
}

module.exports = { computeQuality };
