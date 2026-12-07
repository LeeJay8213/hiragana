import { KANA_LIST } from '../data/kana';
import type { HandwritingGradeResult } from '../types';

export interface StrokePoint {
  x: number;
  y: number;
}

const GRID = 64;
const INNER = 46; // centered 46x46 box inside 64x64 (9px margin on each side)
const SIGMA = 4.9; // forgiving tolerance for finger drawing (~7.6% of grid)
const TWO_SIGMA_SQ = 2 * SIGMA * SIGMA;
const INF = 1e9;

interface GlyphTemplate {
  char: string;
  mask: Uint8Array;
  inkCount: number;
  dist: Float32Array;
  aspectRatio: number;
}

/**
 * Exact 1D squared Euclidean distance transform (Felzenszwalb & Huttenlocher, O(n)).
 */
function edt1d(
  f: Float32Array,
  n: number,
  v: Int32Array,
  z: Float32Array,
  out: Float32Array
) {
  let k = 0;
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;

  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }

  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const dx = q - v[k];
    out[q] = dx * dx + f[v[k]];
  }
}

/**
 * Compute 2D Euclidean distance transform (in pixels) for a GRID x GRID binary mask.
 */
function computeDistanceTransform(mask: Uint8Array): Float32Array {
  const n = GRID;
  const distSq = new Float32Array(n * n);
  const f = new Float32Array(n);
  const out = new Float32Array(n);
  const v = new Int32Array(n);
  const z = new Float32Array(n + 1);

  // Pass 1: columns
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) {
      f[y] = mask[y * n + x] ? 0 : INF;
    }
    edt1d(f, n, v, z, out);
    for (let y = 0; y < n; y++) {
      distSq[y * n + x] = out[y];
    }
  }

  // Pass 2: rows
  for (let y = 0; y < n; y++) {
    const rowOff = y * n;
    for (let x = 0; x < n; x++) {
      f[x] = distSq[rowOff + x];
    }
    edt1d(f, n, v, z, out);
    for (let x = 0; x < n; x++) {
      distSq[rowOff + x] = Math.sqrt(out[x]);
    }
  }

  return distSq;
}

function renderNormalizedGlyph(
  char: string,
  fontSpec: string
): GlyphTemplate | null {
  const rawSize = 128;
  const rawCanvas = document.createElement('canvas');
  rawCanvas.width = rawSize;
  rawCanvas.height = rawSize;
  const rawCtx = rawCanvas.getContext('2d', { willReadFrequently: true });
  if (!rawCtx) return null;

  rawCtx.clearRect(0, 0, rawSize, rawSize);
  rawCtx.fillStyle = '#000000';
  rawCtx.font = fontSpec;
  rawCtx.textAlign = 'center';
  rawCtx.textBaseline = 'middle';
  rawCtx.fillText(char, rawSize / 2, rawSize / 2 + 4);

  const rawData = rawCtx.getImageData(0, 0, rawSize, rawSize).data;
  let minX = rawSize;
  let minY = rawSize;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < rawSize; y++) {
    for (let x = 0; x < rawSize; x++) {
      if (rawData[(y * rawSize + x) * 4 + 3] > 60) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return null;

  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const scale = INNER / Math.max(bw, bh);
  const drawW = bw * scale;
  const drawH = bh * scale;
  const offsetX = (GRID - drawW) / 2;
  const offsetY = (GRID - drawH) / 2;

  const normCanvas = document.createElement('canvas');
  normCanvas.width = GRID;
  normCanvas.height = GRID;
  const normCtx = normCanvas.getContext('2d', { willReadFrequently: true });
  if (!normCtx) return null;

  normCtx.clearRect(0, 0, GRID, GRID);
  normCtx.drawImage(
    rawCanvas,
    minX,
    minY,
    bw,
    bh,
    offsetX,
    offsetY,
    drawW,
    drawH
  );

  const normData = normCtx.getImageData(0, 0, GRID, GRID).data;
  const mask = new Uint8Array(GRID * GRID);
  let inkCount = 0;
  for (let i = 0; i < GRID * GRID; i++) {
    if (normData[i * 4 + 3] > 55) {
      mask[i] = 1;
      inkCount++;
    }
  }

  if (inkCount === 0) return null;

  return {
    char,
    mask,
    inkCount,
    dist: computeDistanceTransform(mask),
    aspectRatio: bw / bh,
  };
}

// Cache precomputed reference templates per script (computed once, reused forever)
const templateCache = new Map<'hiragana' | 'katakana', Map<string, GlyphTemplate[]>>();

function getScriptTemplates(
  script: 'hiragana' | 'katakana'
): Map<string, GlyphTemplate[]> {
  const existing = templateCache.get(script);
  if (existing) return existing;

  const map = new Map<string, GlyphTemplate[]>();
  const fontSpecs = [
    '500 94px "Noto Sans KR", "Hiragino Sans", "Yu Gothic", sans-serif',
    '600 94px "Shippori Mincho", "Hiragino Mincho ProN", serif',
  ];

  for (const kana of KANA_LIST) {
    const ch = script === 'hiragana' ? kana.hiragana : kana.katakana;
    const variants: GlyphTemplate[] = [];
    for (const fontSpec of fontSpecs) {
      const tpl = renderNormalizedGlyph(ch, fontSpec);
      if (tpl) variants.push(tpl);
    }
    if (variants.length > 0) {
      map.set(ch, variants);
    }
  }

  templateCache.set(script, map);
  return map;
}

function rasterizeUserStrokes(strokes: StrokePoint[][]): {
  mask: Uint8Array;
  inkCount: number;
  dist: Float32Array;
  aspectRatio: number;
  rawSpan: number;
} | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let pointCount = 0;

  for (const stroke of strokes) {
    for (const pt of stroke) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
      pointCount++;
    }
  }

  if (pointCount === 0) return null;

  const bw = Math.max(maxX - minX, 1);
  const bh = Math.max(maxY - minY, 1);
  const rawSpan = Math.max(bw, bh);

  const scale = INNER / rawSpan;
  const drawW = bw * scale;
  const drawH = bh * scale;
  const offsetX = (GRID - drawW) / 2;
  const offsetY = (GRID - drawH) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = GRID;
  canvas.height = GRID;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.clearRect(0, 0, GRID, GRID);
  ctx.strokeStyle = '#000000';
  ctx.fillStyle = '#000000';
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const tx = (x: number) => (x - minX) * scale + offsetX;
  const ty = (y: number) => (y - minY) * scale + offsetY;

  for (const pts of strokes) {
    if (pts.length === 0) continue;
    ctx.beginPath();
    if (pts.length === 1) {
      ctx.arc(tx(pts[0].x), ty(pts[0].y), 2.1, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.moveTo(tx(pts[0].x), ty(pts[0].y));
    for (let i = 1; i < pts.length - 1; i++) {
      const midX = (tx(pts[i].x) + tx(pts[i + 1].x)) / 2;
      const midY = (ty(pts[i].y) + ty(pts[i + 1].y)) / 2;
      ctx.quadraticCurveTo(tx(pts[i].x), ty(pts[i].y), midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(tx(last.x), ty(last.y));
    ctx.stroke();
  }

  const data = ctx.getImageData(0, 0, GRID, GRID).data;
  const mask = new Uint8Array(GRID * GRID);
  let inkCount = 0;
  for (let i = 0; i < GRID * GRID; i++) {
    if (data[i * 4 + 3] > 60) {
      mask[i] = 1;
      inkCount++;
    }
  }

  if (inkCount === 0) return null;

  return {
    mask,
    inkCount,
    dist: computeDistanceTransform(mask),
    aspectRatio: bw / bh,
    rawSpan,
  };
}

function compareUserToTemplate(
  user: {
    mask: Uint8Array;
    inkCount: number;
    dist: Float32Array;
    aspectRatio: number;
  },
  tpl: GlyphTemplate
): { score: number; precision: number; recall: number } {
  let precisionSum = 0;
  let recallSum = 0;

  for (let i = 0; i < GRID * GRID; i++) {
    if (user.mask[i]) {
      const d = tpl.dist[i];
      precisionSum += Math.exp(-(d * d) / TWO_SIGMA_SQ);
    }
    if (tpl.mask[i]) {
      const d = user.dist[i];
      recallSum += Math.exp(-(d * d) / TWO_SIGMA_SQ);
    }
  }

  const precision = precisionSum / user.inkCount;
  const recall = recallSum / tpl.inkCount;
  const f1 =
    precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  // Mild aspect-ratio sanity check (penalizes extreme mismatch like a flat line vs square char)
  const ratioDiff = Math.max(
    user.aspectRatio / tpl.aspectRatio,
    tpl.aspectRatio / user.aspectRatio
  );
  const aspectFactor =
    ratioDiff <= 1.6 ? 1 : Math.max(0.62, 1 - (ratioDiff - 1.6) * 0.25);

  // Reject scribbled solid blobs (> 45% of entire canvas filled)
  const fillRatio = user.inkCount / (GRID * GRID);
  const blobFactor =
    fillRatio <= 0.42 ? 1 : Math.max(0.35, 1 - (fillRatio - 0.42) * 2.2);

  return {
    score: Math.round(f1 * aspectFactor * blobFactor * 100),
    precision,
    recall,
  };
}

/**
 * 100% local, zero-cost, instant (<15ms) handwriting shape matcher.
 * Compares normalized strokes against all 46 kana using bidirectional Chamfer distance.
 */
export function gradeHandwritingLocally(params: {
  strokes: StrokePoint[][];
  targetChar: string;
  script: 'hiragana' | 'katakana';
}): HandwritingGradeResult {
  const { strokes, targetChar, script } = params;

  const user = rasterizeUserStrokes(strokes);
  if (!user || user.rawSpan < 20 || user.inkCount < 25) {
    return {
      isCorrect: false,
      recognizedChar: '',
      similarityScore: 0,
      feedback: '조금 더 크게 또박또박 그려주세요.',
    };
  }

  const templates = getScriptTemplates(script);
  const rankings: {
    char: string;
    score: number;
    precision: number;
    recall: number;
  }[] = [];

  for (const [ch, variants] of templates.entries()) {
    let best = { score: 0, precision: 0, recall: 0 };
    for (const tpl of variants) {
      const res = compareUserToTemplate(user, tpl);
      if (res.score > best.score) best = res;
    }
    rankings.push({ char: ch, ...best });
  }

  rankings.sort((a, b) => b.score - a.score);

  const targetIdx = rankings.findIndex((r) => r.char === targetChar);
  const targetMatch = targetIdx >= 0 ? rankings[targetIdx] : null;
  const bestOverall = rankings[0];

  if (!targetMatch || !bestOverall) {
    return {
      isCorrect: false,
      recognizedChar: '',
      similarityScore: 0,
      feedback: '정답 문자와 비교할 수 없습니다. 다시 시도해 주세요.',
    };
  }

  const targetRank = targetIdx + 1;
  const { score, precision, recall } = targetMatch;
  const clearlyConfusedWithOther =
    bestOverall.char !== targetChar &&
    bestOverall.score - score >= 9 &&
    score < 74;

  const isCorrect =
    !clearlyConfusedWithOther &&
    precision >= 0.45 &&
    recall >= 0.48 &&
    (score >= 64 || (score >= 56 && targetRank <= 3));

  let feedback: string;
  if (isCorrect) {
    if (score >= 82) {
      feedback = `획의 위치와 균형이 아주 정확합니다.`;
    } else if (score >= 70) {
      feedback = `모양이 잘 맞아 '${targetChar}'로 충분히 알아볼 수 있어요.`;
    } else {
      feedback = `약간 흔들렸지만 '${targetChar}'의 특징이 잘 살아있어요.`;
    }
  } else if (clearlyConfusedWithOther) {
    feedback = `정답은 '${targetChar}'인데 '${bestOverall.char}' 모양과 더 가까워요.`;
  } else if (recall < precision - 0.14) {
    feedback = `획이 일부 빠졌거나 짧게 그려졌어요. 겹쳐진 정답과 비교해 보세요.`;
  } else if (precision < recall - 0.14) {
    feedback = `획이 더 들어갔거나 위치가 벗어났어요. 겹쳐진 정답과 비교해 보세요.`;
  } else {
    feedback = `정답 '${targetChar}'의 모양과 차이가 있어요. 겹쳐진 정답을 확인해 보세요.`;
  }

  return {
    isCorrect,
    recognizedChar: bestOverall.char,
    similarityScore: score,
    feedback,
  };
}
