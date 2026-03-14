/**
 * face.js
 * =======
 * Deteksi wajah dan analisis ekspresi menggunakan face-api.js (vladmandic fork).
 * 
 * Fitur:
 * - Face detection
 * - Face landmarks
 * - Expression recognition (happy, sad, neutral, etc.)
 * - Eyes open detection
 * - Head pose estimation (approximate)
 * 
 * Catatan: Module ini memerlukan model files di folder /models
 * Download dari: https://github.com/vladmandic/face-api/tree/master/model
 */

const path = require('path');
const fs = require('fs');
const sharp = require('sharp');

// Flag untuk track apakah face-api tersedia
let faceApiAvailable = false;
let faceapi = null;
let modelsLoaded = false;

// Coba load face-api (opsional dependency)
// CATATAN: Untuk menggunakan face detection di Node.js, diperlukan:
// 1. npm install canvas (memerlukan Python + Visual Studio Build Tools di Windows)
// 2. Download model files ke folder /models
// Tanpa ini, app tetap berjalan normal dengan face detection disabled.
try {
  faceapi = require('@vladmandic/face-api');
  // Check if we can load canvas for Node.js backend
  // If not available, face detection will be disabled
  const canvas = require('canvas');
  const { Canvas, Image, ImageData } = canvas;
  faceapi.env.monkeyPatch({ Canvas, Image, ImageData });
  faceApiAvailable = true;
  console.log('Face detection module ready (canvas available).');
} catch (e) {
  console.log('Face detection disabled (requires canvas native module).');
  console.log('App will work normally without face detection features.');
}

/**
 * Load model files untuk face detection.
 * Harus dipanggil sekali sebelum menggunakan deteksi wajah.
 * 
 * @param {string} modelsPath - Path ke folder models
 */
async function loadModels(modelsPath) {
  if (!faceApiAvailable || modelsLoaded) return;

  try {
    const modelPath = modelsPath || path.join(__dirname, '../../models');
    
    // Check if models exist
    if (!fs.existsSync(modelPath)) {
      console.warn(`Models folder not found at ${modelPath}. Face detection disabled.`);
      faceApiAvailable = false;
      return;
    }

    await faceapi.nets.ssdMobilenetv1.loadFromDisk(modelPath);
    await faceapi.nets.faceLandmark68Net.loadFromDisk(modelPath);
    await faceapi.nets.faceExpressionNet.loadFromDisk(modelPath);
    
    modelsLoaded = true;
    console.log('Face detection models loaded successfully.');
  } catch (e) {
    console.warn('Failed to load face detection models:', e.message);
    faceApiAvailable = false;
  }
}

/**
 * Deteksi wajah dalam gambar.
 * 
 * @param {string} filePath - Path ke file gambar
 * @returns {Promise<Object>} Hasil deteksi wajah dan ekspresi
 */
async function detectFaces(filePath) {
  // Default result jika face detection tidak tersedia
  const defaultResult = {
    hasFaces: false,
    faceCount: 0,
    faces: [],
    emotionScore: 5.0, // Netral
    smileIntensity: 0,
    eyesOpen: 0,
    faceClarity: 0,
    headPoseStability: 0,
    facesSmiling: 0,
  };

  if (!faceApiAvailable || !modelsLoaded) {
    return defaultResult;
  }

  try {
    // Load dan resize gambar untuk deteksi
    const resizedBuffer = await sharp(filePath)
      .resize(640, 480, { fit: 'inside', withoutEnlargement: true })
      .jpeg()
      .toBuffer();

    const img = await canvas.loadImage(resizedBuffer);
    
    // Detect semua wajah dengan landmarks dan expressions
    const detections = await faceapi
      .detectAllFaces(img)
      .withFaceLandmarks()
      .withFaceExpressions();

    if (detections.length === 0) {
      return defaultResult;
    }

    const faces = [];
    let totalSmile = 0;
    let totalEyesOpen = 0;
    let totalClarity = 0;
    let totalPoseStability = 0;
    let smilingCount = 0;

    for (const detection of detections) {
      const expressions = detection.expressions;
      const landmarks = detection.landmarks;
      const box = detection.detection.box;

      // Smile intensity (happy expression probability)
      const smileIntensity = expressions.happy * 10;
      totalSmile += smileIntensity;
      
      if (expressions.happy > 0.3) smilingCount++;

      // Eyes open detection dari landmarks
      const leftEye = landmarks.getLeftEye();
      const rightEye = landmarks.getRightEye();
      const eyesOpenScore = calculateEyesOpen(leftEye, rightEye);
      totalEyesOpen += eyesOpenScore;

      // Face clarity berdasarkan ukuran wajah relatif terhadap frame
      const faceArea = box.width * box.height;
      const imgArea = img.width * img.height;
      const faceRatio = faceArea / imgArea;
      // Wajah yang lebih besar = lebih jelas
      const clarityScore = Math.min(10, faceRatio * 100 * 2);
      totalClarity += clarityScore;

      // Head pose stability (approximate dari landmarks symmetry)
      const poseScore = calculateHeadPoseStability(landmarks);
      totalPoseStability += poseScore;

      faces.push({
        box: {
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
        },
        expressions: {
          happy: expressions.happy,
          sad: expressions.sad,
          angry: expressions.angry,
          fearful: expressions.fearful,
          disgusted: expressions.disgusted,
          surprised: expressions.surprised,
          neutral: expressions.neutral,
        },
        smileIntensity,
        eyesOpen: eyesOpenScore,
        clarity: clarityScore,
        poseStability: poseScore,
      });
    }

    const faceCount = detections.length;

    // Calculate emotion score (combine all face metrics)
    const avgSmile = totalSmile / faceCount;
    const avgEyesOpen = totalEyesOpen / faceCount;
    const avgClarity = totalClarity / faceCount;
    const avgPoseStability = totalPoseStability / faceCount;
    const smilingRatio = smilingCount / faceCount;

    // Emotion score formula:
    // Smile (40%) + Eyes Open (25%) + Clarity (20%) + Pose (10%) + Multiple Smiling bonus (5%)
    const emotionScore = 
      avgSmile * 0.4 +
      avgEyesOpen * 0.25 +
      avgClarity * 0.2 +
      avgPoseStability * 0.1 +
      smilingRatio * 5 * 0.05;

    return {
      hasFaces: true,
      faceCount,
      faces,
      emotionScore: Math.round(Math.min(10, emotionScore) * 10) / 10,
      smileIntensity: Math.round(avgSmile * 10) / 10,
      eyesOpen: Math.round(avgEyesOpen * 10) / 10,
      faceClarity: Math.round(avgClarity * 10) / 10,
      headPoseStability: Math.round(avgPoseStability * 10) / 10,
      facesSmiling: smilingCount,
    };
  } catch (e) {
    console.error('Face detection error:', e.message);
    return defaultResult;
  }
}

/**
 * Hitung skor eyes open dari eye landmarks.
 * Menggunakan Eye Aspect Ratio (EAR).
 */
function calculateEyesOpen(leftEye, rightEye) {
  const earLeft = calculateEAR(leftEye);
  const earRight = calculateEAR(rightEye);
  const avgEAR = (earLeft + earRight) / 2;

  // EAR ~0.2-0.3 = mata terbuka
  // EAR < 0.15 = mata tertutup
  if (avgEAR > 0.25) return 10;
  if (avgEAR > 0.2) return 8;
  if (avgEAR > 0.15) return 5;
  return 2;
}

/**
 * Eye Aspect Ratio calculation
 */
function calculateEAR(eyePoints) {
  // Simplified EAR calculation
  const vertical1 = distance(eyePoints[1], eyePoints[5]);
  const vertical2 = distance(eyePoints[2], eyePoints[4]);
  const horizontal = distance(eyePoints[0], eyePoints[3]);
  
  return (vertical1 + vertical2) / (2 * horizontal);
}

/**
 * Euclidean distance antara dua titik
 */
function distance(p1, p2) {
  return Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2);
}

/**
 * Hitung head pose stability dari face landmarks.
 * Wajah yang menghadap depan (simetris) mendapat skor tinggi.
 */
function calculateHeadPoseStability(landmarks) {
  const nose = landmarks.getNose();
  const leftEye = landmarks.getLeftEye();
  const rightEye = landmarks.getRightEye();

  // Hitung center mata
  const leftEyeCenter = centerPoint(leftEye);
  const rightEyeCenter = centerPoint(rightEye);
  const eyeMidpoint = {
    x: (leftEyeCenter.x + rightEyeCenter.x) / 2,
    y: (leftEyeCenter.y + rightEyeCenter.y) / 2,
  };

  // Nose tip
  const noseTip = nose[nose.length - 1];

  // Check horizontal alignment (nose harus dekat dengan midpoint mata)
  const noseOffset = Math.abs(noseTip.x - eyeMidpoint.x);
  const eyeDistance = distance(leftEyeCenter, rightEyeCenter);

  // Offset relatif terhadap jarak mata
  const relativeOffset = noseOffset / eyeDistance;

  // Semakin kecil offset = semakin stabil/menghadap depan
  if (relativeOffset < 0.1) return 10;
  if (relativeOffset < 0.2) return 8;
  if (relativeOffset < 0.3) return 6;
  return 4;
}

/**
 * Calculate center point of array of points
 */
function centerPoint(points) {
  const sum = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length };
}

/**
 * Check apakah face detection tersedia
 */
function isFaceDetectionAvailable() {
  return faceApiAvailable && modelsLoaded;
}

module.exports = {
  loadModels,
  detectFaces,
  isFaceDetectionAvailable,
};
