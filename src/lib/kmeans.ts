// Tiny deterministic K-Means for 3-D points (Lab). Faster than pulling a library.

export type Cluster = { L: number; a: number; b: number; weight: number };

export function kmeans(points: Float32Array, k = 4, maxIter = 20): Cluster[] {
  const n = points.length / 3;
  if (n === 0) return [];
  k = Math.min(k, n);
  const cent = new Float32Array(k * 3);

  // k-means++ init with a fixed-seed PRNG so results are reproducible
  let seed = 1234567;
  const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const first = Math.floor(rand() * n);
  cent.set(points.subarray(first * 3, first * 3 + 3), 0);
  const d2 = new Float32Array(n).fill(Infinity);
  for (let c = 1; c < k; c++) {
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const dx = points[i * 3] - cent[(c - 1) * 3];
      const dy = points[i * 3 + 1] - cent[(c - 1) * 3 + 1];
      const dz = points[i * 3 + 2] - cent[(c - 1) * 3 + 2];
      const d = dx * dx + dy * dy + dz * dz;
      if (d < d2[i]) d2[i] = d;
      sum += d2[i];
    }
    let r = rand() * sum, pick = n - 1;
    for (let i = 0; i < n; i++) if ((r -= d2[i]) <= 0) { pick = i; break; }
    cent.set(points.subarray(pick * 3, pick * 3 + 3), c * 3);
  }

  const assign = new Int32Array(n).fill(-1);
  const sums = new Float64Array(k * 3);
  const counts = new Int32Array(k);
  for (let it = 0; it < maxIter; it++) {
    let changed = 0;
    sums.fill(0); counts.fill(0);
    for (let i = 0; i < n; i++) {
      const x = points[i * 3], y = points[i * 3 + 1], z = points[i * 3 + 2];
      let best = 0, bd = Infinity;
      for (let c = 0; c < k; c++) {
        const dx = x - cent[c * 3], dy = y - cent[c * 3 + 1], dz = z - cent[c * 3 + 2];
        const d = dx * dx + dy * dy + dz * dz;
        if (d < bd) { bd = d; best = c; }
      }
      if (assign[i] !== best) { assign[i] = best; changed++; }
      sums[best * 3] += x; sums[best * 3 + 1] += y; sums[best * 3 + 2] += z; counts[best]++;
    }
    for (let c = 0; c < k; c++) if (counts[c]) {
      cent[c * 3] = sums[c * 3] / counts[c];
      cent[c * 3 + 1] = sums[c * 3 + 1] / counts[c];
      cent[c * 3 + 2] = sums[c * 3 + 2] / counts[c];
    }
    if (changed === 0) break;
  }
  const out: Cluster[] = [];
  for (let c = 0; c < k; c++) if (counts[c]) out.push({ L: cent[c * 3], a: cent[c * 3 + 1], b: cent[c * 3 + 2], weight: counts[c] / n });
  return out.sort((p, q) => p.L - q.L);
}
