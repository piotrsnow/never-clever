// Tiny statistics helpers used by the distribution charts and ranking pages.
// All functions are pure and safe with empty arrays.

export function mean(values) {
  if (!values.length) return 0;
  let s = 0;
  for (const v of values) s += v;
  return s / values.length;
}

export function stddev(values, mu) {
  if (values.length < 2) return 0;
  const m = mu ?? mean(values);
  let s = 0;
  for (const v of values) s += (v - m) * (v - m);
  return Math.sqrt(s / (values.length - 1));
}

export function quantile(sortedAsc, q) {
  if (!sortedAsc.length) return 0;
  if (q <= 0) return sortedAsc[0];
  if (q >= 1) return sortedAsc[sortedAsc.length - 1];
  const idx = (sortedAsc.length - 1) * q;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sortedAsc[lo];
  const w = idx - lo;
  return sortedAsc[lo] * (1 - w) + sortedAsc[hi] * w;
}

// Percentile (0..100) of `value` against `sortedAsc`.
// Uses the "<= value" rule so a player tied for top still gets a high percentile.
export function percentileOf(sortedAsc, value) {
  if (!sortedAsc.length) return 0;
  let lo = 0;
  let hi = sortedAsc.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sortedAsc[mid] <= value) lo = mid + 1;
    else hi = mid;
  }
  return (lo / sortedAsc.length) * 100;
}

// Standard normal probability density function.
export function normalPdf(x, mu, sigma) {
  if (sigma <= 0) return 0;
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

// Bin a list of numbers into `binCount` equal-width buckets.
// Returns { bins: [{x0, x1, mid, count}], min, max, binWidth }.
// `range` lets callers pin the axis (e.g. 0..maxScore) so multiple charts align.
export function histogram(values, binCount = 24, range) {
  const safeBinCount = Math.max(4, Math.min(80, binCount | 0));
  const min = range ? range[0] : Math.min(...values);
  const max = range ? range[1] : Math.max(...values);
  const lo = Number.isFinite(min) ? min : 0;
  const hi = Number.isFinite(max) && max > lo ? max : lo + 1;
  const width = (hi - lo) / safeBinCount;
  const bins = Array.from({ length: safeBinCount }, (_, i) => ({
    x0: lo + i * width,
    x1: lo + (i + 1) * width,
    mid: lo + (i + 0.5) * width,
    count: 0,
  }));
  for (const v of values) {
    if (!Number.isFinite(v)) continue;
    if (v < lo || v > hi) continue;
    let idx = Math.floor((v - lo) / width);
    if (idx >= safeBinCount) idx = safeBinCount - 1;
    if (idx < 0) idx = 0;
    bins[idx].count += 1;
  }
  return { bins, min: lo, max: hi, binWidth: width };
}

// Suggest a sensible bin count using Freedman-Diaconis-ish heuristic,
// clamped so we don't render an absurd number of bars.
export function suggestBinCount(n) {
  if (n <= 1) return 6;
  return Math.max(8, Math.min(40, Math.round(Math.sqrt(n) * 1.6)));
}
