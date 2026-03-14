/**
 * hash.js
 * =======
 * Perceptual hashing menggunakan dHash (Difference Hash).
 *
 * Algoritma:
 * 1. Resize gambar ke 9×8 piksel (grayscale)
 * 2. Bandingkan piksel bersebelahan secara horizontal
 * 3. Jika piksel kiri > kanan → bit 1, else → bit 0
 * 4. Hasilnya 64-bit hash (16 karakter hex)
 *
 * Keunggulan dHash:
 * - Tahan terhadap resize, brightness shift, dan kompresi ringan
 * - Sangat cepat dihitung
 * - Cocok untuk mendeteksi foto yang mirip/duplikat
 */

const sharp = require('sharp');

/**
 * Hitung dHash untuk sebuah gambar
 * @param {string} filePath - Path absolut ke file gambar
 * @returns {Promise<string>} Hash dalam format hex (16 karakter)
 */
async function computeHash(filePath) {
  // Resize ke 9×8 grayscale: menghasilkan 72 piksel
  // Kita butuh 9 kolom agar bisa membandingkan 8 pasang bersebelahan
  const { data } = await sharp(filePath)
    .resize(9, 8, { fit: 'fill' })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Bandingkan piksel bersebelahan, hasilkan 64 bit
  let binaryHash = '';
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const leftPixel = data[y * 9 + x];
      const rightPixel = data[y * 9 + x + 1];
      binaryHash += leftPixel > rightPixel ? '1' : '0';
    }
  }

  // Konversi binary string ke hex untuk penyimpanan yang ringkas
  let hexHash = '';
  for (let i = 0; i < 64; i += 4) {
    hexHash += parseInt(binaryHash.substr(i, 4), 2).toString(16);
  }

  return hexHash;
}

/**
 * Hitung Hamming Distance antara dua hash hex.
 * Hamming distance = jumlah bit yang berbeda.
 * Semakin kecil distance, semakin mirip kedua gambar.
 *
 * @param {string} hash1 - Hash hex pertama
 * @param {string} hash2 - Hash hex kedua
 * @returns {number} Jumlah bit yang berbeda (0-64)
 */
function hammingDistance(hash1, hash2) {
  let distance = 0;
  for (let i = 0; i < hash1.length; i++) {
    const b1 = parseInt(hash1[i], 16);
    const b2 = parseInt(hash2[i], 16);
    let xor = b1 ^ b2;
    // Hitung jumlah bit 1 dalam XOR (popcount)
    while (xor > 0) {
      distance += xor & 1;
      xor >>= 1;
    }
  }
  return distance;
}

module.exports = { computeHash, hammingDistance };
