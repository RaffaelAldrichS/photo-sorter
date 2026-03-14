# 📸 Photo Sorter v2.0

Aplikasi desktop untuk menyortir foto event dengan cepat menggunakan AI. Semua pemrosesan berjalan lokal di komputer Anda — tidak ada upload ke server.

## Fitur Utama

### Core Features
- **Import Folder** — Pilih folder atau drag & drop folder berisi ratusan foto (JPG, PNG, WebP, TIFF, BMP)
- **Deteksi Foto Mirip** — Mengelompokkan foto mirip menggunakan perceptual hashing (dHash)
- **Quality Scoring** — Skor kualitas 0-10 berdasarkan ketajaman, kecerahan, dan resolusi
- **Rekomendasi Otomatis** — Foto terbaik di setiap cluster ditandai sebagai "Recommended"
- **Review Cepat** — Review cluster satu per satu, keep/reject dengan satu klik
- **Compare Side-by-Side** — Bandingkan foto dalam cluster secara detail
- **Swipe Mode** — Review foto seperti swipe di Tinder (kiri=reject, kanan=keep, atas=favorite)
- **Export** — Salin/pindahkan foto ke folder `/Selected`, `/Rejected`, dan `/Favorites`

### Advanced Features (v2.0)
- **Face Detection** — Deteksi wajah menggunakan face-api.js
- **Emotion Analysis** — Analisis ekspresi wajah (senyum, mata terbuka)
- **Multi-Score System**:
  - **Technical Score** — Berdasarkan sharpness, contrast, noise, exposure, vibrance, composition
  - **Emotion Score** — Berdasarkan ekspresi wajah (smile, eyes open, face clarity)
  - **Final Score** — Kombinasi Technical (60%) + Emotion (40%) untuk foto dengan wajah
- **Full Preview Modal** — Preview foto resolusi penuh dengan zoom dan pan
- **Customizable Keyboard Shortcuts** — Atur shortcut sesuai preferensi
- **Undo History** — Batalkan aksi keep/reject sebelumnya
- **Advanced Export Options** — Copy/move, prefix, folder favorites terpisah

## Screenshots

[Coming soon]

## Tech Stack

- **Electron** v28 — Desktop app framework
- **React** v18 — User interface
- **Sharp** v0.33 — Image processing (native, high performance)
- **face-api.js** — Face detection & emotion analysis
- **TensorFlow.js** — ML runtime untuk face detection
- **Webpack + Babel** — Build toolchain

## Prasyarat

- [Node.js](https://nodejs.org/) v18+ (disarankan v20 LTS)
- npm (sudah termasuk dengan Node.js)
- Python 3.x & C++ build tools (diperlukan untuk compile native modules)
  - Windows: `npm install --global windows-build-tools` atau install Visual Studio Build Tools
  - macOS: `xcode-select --install`
  - Linux: `sudo apt install build-essential python3`

## Instalasi

```bash
# 1. Clone atau masuk ke folder project
cd photo-sorter

# 2. Install dependencies
npm install

# 3. Rebuild native modules untuk Electron
npm run rebuild

# 4. Build UI dan jalankan aplikasi
npm run dev
```

## Build untuk Distribusi

```bash
# Build installer untuk Windows
npm run dist

# Build folder executable (tanpa installer)
npm run pack
```

Output akan ada di folder `dist/`.

## Cara Pakai

1. **Buka aplikasi** — Klik atau drag & drop folder foto
2. **Tunggu processing** — Aplikasi menganalisis semua foto:
   - Hashing (deteksi duplikat)
   - Quality & Analysis (ketajaman, contrast, exposure, dll)
   - Face Detection (jika ada wajah)
   - Scoring (hitung Technical, Emotion, Final score)
   - Clustering (kelompokkan foto mirip)
3. **Review cluster** — Lihat foto yang dikelompokkan mirip
   - Klik **Keep Recommended** untuk menerima saran otomatis
   - Klik **Compare** untuk melihat side-by-side
   - Klik **Swipe Mode** untuk review cepat ala Tinder
   - Klik **Skip** untuk lanjut ke cluster berikutnya
4. **Tandai foto** — Keep ✓, Reject ✗, atau Favorite ★
5. **Export** — Klik Export untuk menyalin/memindahkan foto

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `←` / `→` | Navigasi cluster/foto |
| `K` | Keep foto |
| `R` | Reject foto |
| `F` | Favorite foto |
| `Z` | Undo aksi terakhir |
| `C` | Mode Compare |
| `S` | Skip cluster |
| `P` | Preview full |
| `?` | Tampilkan bantuan shortcuts |
| `Esc` | Tutup modal |

Shortcut dapat dikustomisasi melalui Settings (ikon ⚙️ di header).

## Algoritma Scoring

### Technical Score (0-10)
- **Sharpness** (25%) — Ketajaman gambar (Laplacian variance)
- **Contrast** (15%) — Dynamic range histogram
- **Noise** (15%) — Estimasi level noise
- **Brightness** (10%) — Optimal exposure level
- **Resolution** (10%) — Ukuran piksel
- **Exposure** (10%) — Distribusi histogram
- **Vibrance** (8%) — Saturasi warna
- **Composition** (7%) — Rule of thirds compliance

### Emotion Score (0-10)
- **Smile Intensity** (40%) — Tingkat senyuman
- **Eyes Open** (30%) — Mata terbuka/tidak
- **Face Clarity** (20%) — Ketajaman area wajah
- **Head Pose Stability** (10%) — Kestabilan posisi kepala

### Final Score
- **Foto dengan wajah**: Technical (60%) + Emotion (40%)
- **Foto tanpa wajah**: Technical (90%) + Emotion (10%)
- **Priority rule**: Jika selisih score < 0.5, prioritaskan Emotion Score lebih tinggi

## Struktur Project

```
photo-sorter/
├── electron-main.js          # Entry point Electron (Main Process)
├── preload.js                # Context bridge (IPC)
├── package.json
├── webpack.config.js
├── babel.config.json
├── public/
│   └── index.html            # HTML shell
├── src/
│   ├── index.jsx             # React entry point
│   ├── App.jsx               # Komponen utama + state management
│   ├── App.css               # Styling
│   ├── main.js               # Processing orchestrator
│   ├── config/
│   │   └── shortcuts.js      # Keyboard shortcuts configuration
│   ├── processing/
│   │   ├── hash.js           # dHash perceptual hashing
│   │   ├── cluster.js        # Union-Find clustering
│   │   ├── quality.js        # Basic quality scoring
│   │   ├── blur.js           # Blur detection (Laplacian variance)
│   │   ├── analysis.js       # Advanced analysis (contrast, noise, exposure, etc)
│   │   ├── face.js           # Face detection & emotion analysis
│   │   └── scoring.js        # Combined scoring system
│   ├── ui/
│   │   └── components/
│   │       ├── FolderSelector.jsx  # Folder picker with drag & drop
│   │       ├── PhotoGrid.jsx       # Grid view semua foto
│   │       ├── ClusterReview.jsx   # Review cluster dengan scores
│   │       ├── CompareView.jsx     # Side-by-side comparison
│   │       ├── SwipeCard.jsx       # Swipeable photo card
│   │       ├── ExportPanel.jsx     # Advanced export options
│   │       ├── ProgressBar.jsx     # Multi-phase progress display
│   │       ├── Settings.jsx        # Keyboard shortcuts settings
│   │       └── FullPreviewModal.jsx # Full resolution preview with zoom
│   └── utils/
│       └── fileUtils.js      # File system utilities
├── models/                   # Face detection models (auto-downloaded)
└── dist/                     # Webpack output (auto-generated)
```

## Algoritma

### Perceptual Hash (dHash)
1. Resize gambar ke 9×8 piksel grayscale
2. Bandingkan piksel bersebelahan secara horizontal
3. Hasilkan 64-bit hash (16 hex chars)
4. Bandingkan hash menggunakan Hamming Distance

### Clustering (Union-Find)
1. Hitung dHash untuk setiap foto
2. Bandingkan semua pasangan foto
3. Jika Hamming distance ≤ 10 → gabungkan ke cluster yang sama
4. Efisien menggunakan Union-Find dengan path compression

### Face Detection Pipeline
1. Load face detection models (TinyFaceDetector untuk kecepatan)
2. Detect faces in image with landmarks
3. Extract expressions (smile, neutral, etc)
4. Calculate emotion score based on positive expressions
5. Check eye openness and face clarity

## Performance Tips

- **SSD Storage** — Gunakan SSD untuk akses file yang lebih cepat
- **Memory** — 8GB+ RAM direkomendasikan untuk folder besar (500+ foto)
- **Processing Time** — ~500 foto membutuhkan 2-5 menit tergantung spesifikasi
- **Thumbnail Caching** — Thumbnail di-cache untuk navigasi cepat

## Troubleshooting

### Sharp gagal install
```bash
# Pastikan build tools terinstall
# Windows:
npm install --global windows-build-tools

# Lalu rebuild
npm run rebuild
```

### Face detection tidak bekerja
Face detection memerlukan model files. Pastikan:
1. Koneksi internet saat pertama kali run (untuk download models)
2. Folder `models/` terisi dengan model files

### Aplikasi lambat di folder besar
- Processing ~500 foto membutuhkan sekitar 2-5 menit
- Proses terberat adalah face detection dan blur detection
- Gunakan SSD untuk akses file yang lebih cepat
- Tutup aplikasi berat lainnya saat processing

### Blank white screen saat run
- Pastikan build berhasil: `npm run build`
- Cek console error dengan DevTools (Ctrl+Shift+I)
- Pastikan file `dist/renderer.js` ada

## Changelog

### v2.0.0
- Added face detection and emotion analysis
- New multi-score system (Technical, Emotion, Final)
- Added full preview modal with zoom/pan
- Customizable keyboard shortcuts
- Undo history for actions
- Advanced export options (copy/move, prefix, favorites folder)
- Enhanced swipe mode with favorite gesture
- Improved progress bar with phase indicators
- Fixed drag & drop folder functionality
- Better error handling and validation

### v1.0.0
- Initial release
- Basic quality scoring
- dHash perceptual hashing
- Cluster detection
- Keep/reject/favorite marking
- Basic export to Selected/Rejected folders

## Lisensi

MIT
