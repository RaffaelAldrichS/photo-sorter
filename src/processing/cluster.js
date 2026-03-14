/**
 * cluster.js
 * ==========
 * Mengelompokkan foto yang mirip berdasarkan perceptual hash.
 *
 * Algoritma:
 * 1. Bandingkan hash setiap pasang foto
 * 2. Jika Hamming distance ≤ threshold → gabungkan ke cluster yang sama
 * 3. Gunakan Union-Find (Disjoint Set) untuk clustering yang efisien
 * 4. Untuk setiap cluster, pilih foto dengan skor kualitas tertinggi sebagai rekomendasi
 */

const { hammingDistance } = require('./hash');

/**
 * Threshold kemiripan: foto dengan hash distance ≤ nilai ini dianggap mirip.
 * - 0-5:   Sangat mirip (hampir identik)
 * - 6-10:  Mirip (pose/angle sedikit berbeda)
 * - 11-15: Mungkin mirip (scene yang sama)
 * - 16+:   Berbeda
 */
const SIMILARITY_THRESHOLD = 10;

/**
 * Kelompokkan foto menggunakan Union-Find
 * @param {Array} photos - Array of { id, hash, quality: { totalScore } }
 * @returns {Array} Array of clusters: { id, photoIds, recommendedId, size }
 */
function clusterPhotos(photos) {
  const n = photos.length;
  if (n === 0) return [];

  // ── Union-Find Data Structure ──
  const parent = Array.from({ length: n }, (_, i) => i);
  const rank = new Array(n).fill(0);

  // Find dengan path compression
  function find(x) {
    if (parent[x] !== x) {
      parent[x] = find(parent[x]);
    }
    return parent[x];
  }

  // Union by rank
  function union(x, y) {
    const px = find(x);
    const py = find(y);
    if (px === py) return;
    if (rank[px] < rank[py]) {
      parent[px] = py;
    } else if (rank[px] > rank[py]) {
      parent[py] = px;
    } else {
      parent[py] = px;
      rank[px]++;
    }
  }

  // ── Bandingkan semua pasangan foto ──
  // Untuk N foto: N*(N-1)/2 perbandingan
  // Setiap perbandingan hanya XOR + popcount → sangat cepat
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dist = hammingDistance(photos[i].hash, photos[j].hash);
      if (dist <= SIMILARITY_THRESHOLD) {
        union(i, j);
      }
    }
  }

  // ── Kelompokkan foto berdasarkan root parent ──
  const clusterMap = {};
  for (let i = 0; i < n; i++) {
    const root = find(i);
    if (!clusterMap[root]) clusterMap[root] = [];
    clusterMap[root].push(photos[i].id);
  }

  // ── Buat objek cluster dengan rekomendasi ──
  const clusters = Object.values(clusterMap).map((photoIds, index) => {
    // Tentukan foto dengan skor kualitas tertinggi
    let bestId = photoIds[0];
    let bestScore = -1;

    for (const id of photoIds) {
      const photo = photos.find((p) => p.id === id);
      if (photo && photo.quality.totalScore > bestScore) {
        bestScore = photo.quality.totalScore;
        bestId = id;
      }
    }

    return {
      id: index,
      photoIds,
      recommendedId: bestId,
      size: photoIds.length,
    };
  });

  // Urutkan: cluster multi-foto dulu, lalu berdasarkan ukuran menurun
  clusters.sort((a, b) => {
    if (a.size > 1 && b.size <= 1) return -1;
    if (a.size <= 1 && b.size > 1) return 1;
    return b.size - a.size;
  });

  // Re-index cluster setelah pengurutan
  clusters.forEach((c, i) => (c.id = i));

  return clusters;
}

module.exports = { clusterPhotos, SIMILARITY_THRESHOLD };
