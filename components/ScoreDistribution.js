'use client';

import { useEffect, useMemo, useState } from 'react';
import { normalPdf } from '@/lib/stats';

const W = 640;
const H = 220;
const PAD_L = 36;
const PAD_R = 16;
const PAD_T = 14;
const PAD_B = 28;

function fmt(n, digits = 1) {
  if (n == null || !Number.isFinite(n)) return '-';
  if (Math.abs(n) >= 100) return Math.round(n).toString();
  return Number(n.toFixed(digits)).toString();
}

function fmtScore(n) {
  if (n == null) return '-';
  if (n >= 1000) return n.toLocaleString();
  return fmt(n, n < 10 ? 1 : 0);
}

export default function ScoreDistribution({
  game,
  title,
  unit,
  color = '#7cc1f3',
  refreshKey = 0,
  height = H,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/distribution?game=${encodeURIComponent(game)}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        if (d.error) {
          setError(d.error);
        } else {
          setData(d);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(String(e?.message || e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [game, refreshKey]);

  const chart = useMemo(() => {
    if (!data || !data.bins?.length) return null;
    const { bins, mean: mu, stddev: sd, count, userValue, userPercentile, maxScore } = data;
    const xMin = bins[0].x0;
    const xMax = bins[bins.length - 1].x1;
    const xRange = xMax - xMin || 1;

    const binW = (W - PAD_L - PAD_R) / bins.length;
    const maxCount = bins.reduce((m, b) => Math.max(m, b.count), 0) || 1;

    const xScale = (v) => PAD_L + ((v - xMin) / xRange) * (W - PAD_L - PAD_R);
    const innerH = height - PAD_T - PAD_B;
    const yScale = (c) => PAD_T + innerH - (c / maxCount) * innerH;

    // Smooth normal curve overlay (only meaningful if we have variance).
    let curvePath = '';
    let curvePeak = 0;
    if (sd > 0 && count >= 5) {
      const samples = 96;
      const pts = [];
      for (let i = 0; i <= samples; i++) {
        const x = xMin + (i / samples) * xRange;
        const pdf = normalPdf(x, mu, sd);
        // Convert PDF to expected count per bin width and scale to chart.
        const expected = pdf * (xRange / bins.length) * count;
        curvePeak = Math.max(curvePeak, expected);
        pts.push([xScale(x), expected]);
      }
      const yScaleCurve = (e) =>
        PAD_T + innerH - (e / Math.max(maxCount, curvePeak || 1)) * innerH;
      curvePath = pts
        .map(([x, e], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${yScaleCurve(e).toFixed(2)}`)
        .join(' ');
    }

    // X-axis ticks: 5 nicely spaced.
    const ticks = [];
    const tickCount = 5;
    for (let i = 0; i <= tickCount; i++) {
      const v = xMin + (i / tickCount) * xRange;
      ticks.push({ v, x: xScale(v) });
    }

    return {
      bins,
      binW,
      xScale,
      yScale,
      curvePath,
      mu,
      sd,
      count,
      userValue,
      userPercentile,
      maxScore,
      ticks,
      innerH,
    };
  }, [data, height]);

  return (
    <div className="card relative overflow-hidden p-4">
      <div className="mb-2 flex items-end justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
            {title || 'Score distribution'}
          </h3>
          <p className="text-xs text-slate-500">
            {data?.count ? `${data.count} player${data.count === 1 ? '' : 's'}` : 'population'}
            {data?.mean != null && data.count > 0 && (
              <>
                {' \u00b7 mean '}
                <span className="text-slate-300">{fmtScore(data.mean)}</span>
                {data.stddev > 0 && (
                  <>
                    {' \u00b7 \u03c3 '}
                    <span className="text-slate-300">{fmtScore(data.stddev)}</span>
                  </>
                )}
              </>
            )}
          </p>
        </div>
        {data?.userValue != null && (
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wider text-slate-500">your best</p>
            <p className="text-lg font-bold leading-tight" style={{ color }}>
              {fmtScore(data.userValue)}
              {unit && <span className="ml-1 text-xs font-normal text-slate-500">{unit}</span>}
            </p>
            {data.userPercentile != null && (
              <p className="text-[11px] text-slate-400">
                top {fmt(100 - data.userPercentile, 1)}%
              </p>
            )}
          </div>
        )}
      </div>

      <div className="relative">
        {loading && (
          <div className="flex h-[220px] items-center justify-center text-xs text-slate-500">
            Loading distribution...
          </div>
        )}
        {!loading && error && (
          <div className="flex h-[120px] items-center justify-center text-xs text-red-400">
            Couldn&apos;t load distribution
          </div>
        )}
        {!loading && !error && data && data.count === 0 && (
          <div className="flex h-[120px] items-center justify-center text-center text-xs text-slate-500">
            No plays yet. Be the first to set a score.
          </div>
        )}
        {!loading && !error && chart && data.count > 0 && (
          <svg
            viewBox={`0 0 ${W} ${height}`}
            className="h-auto w-full"
            preserveAspectRatio="none"
            role="img"
          >
            <defs>
              <linearGradient id={`bar-${game}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.85" />
                <stop offset="100%" stopColor={color} stopOpacity="0.18" />
              </linearGradient>
              <linearGradient id={`fill-${game}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.18" />
                <stop offset="100%" stopColor={color} stopOpacity="0" />
              </linearGradient>
              <filter id={`glow-${game}`} x="-20%" y="-50%" width="140%" height="200%">
                <feGaussianBlur stdDeviation="2.4" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* horizontal grid */}
            {[0.25, 0.5, 0.75, 1].map((g) => {
              const y = PAD_T + chart.innerH - chart.innerH * g;
              return (
                <line
                  key={g}
                  x1={PAD_L}
                  x2={W - PAD_R}
                  y1={y}
                  y2={y}
                  stroke="rgba(148,163,184,0.08)"
                  strokeDasharray={g === 1 ? '0' : '3 4'}
                />
              );
            })}

            {/* bars */}
            {chart.bins.map((b, i) => {
              const x = chart.xScale(b.x0);
              const w = Math.max(1, chart.binW - 2);
              const y = chart.yScale(b.count);
              const h = PAD_T + chart.innerH - y;
              return (
                <rect
                  key={i}
                  x={x + 1}
                  y={y}
                  width={w}
                  height={Math.max(0, h)}
                  rx={2}
                  fill={`url(#bar-${game})`}
                />
              );
            })}

            {/* normal curve area + line */}
            {chart.curvePath && (
              <>
                <path
                  d={`${chart.curvePath} L ${W - PAD_R},${PAD_T + chart.innerH} L ${PAD_L},${
                    PAD_T + chart.innerH
                  } Z`}
                  fill={`url(#fill-${game})`}
                  opacity="0.55"
                />
                <path
                  d={chart.curvePath}
                  fill="none"
                  stroke={color}
                  strokeWidth="1.6"
                  strokeOpacity="0.9"
                  filter={`url(#glow-${game})`}
                />
              </>
            )}

            {/* mean marker */}
            {chart.count >= 3 && (
              <line
                x1={chart.xScale(chart.mu)}
                x2={chart.xScale(chart.mu)}
                y1={PAD_T}
                y2={PAD_T + chart.innerH}
                stroke="rgba(226,232,240,0.45)"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
            )}

            {/* user marker */}
            {chart.userValue != null && (
              <g>
                <line
                  x1={chart.xScale(chart.userValue)}
                  x2={chart.xScale(chart.userValue)}
                  y1={PAD_T - 4}
                  y2={PAD_T + chart.innerH}
                  stroke="#fff"
                  strokeWidth="2"
                  filter={`url(#glow-${game})`}
                />
                <circle
                  cx={chart.xScale(chart.userValue)}
                  cy={PAD_T - 4}
                  r="4"
                  fill="#fff"
                  stroke={color}
                  strokeWidth="2"
                />
                <text
                  x={chart.xScale(chart.userValue)}
                  y={PAD_T + 12}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#fff"
                  className="font-semibold"
                  style={{ paintOrder: 'stroke', stroke: '#0a0f17', strokeWidth: 3 }}
                >
                  YOU
                </text>
              </g>
            )}

            {/* x ticks */}
            {chart.ticks.map((t, i) => (
              <g key={i}>
                <line
                  x1={t.x}
                  x2={t.x}
                  y1={PAD_T + chart.innerH}
                  y2={PAD_T + chart.innerH + 4}
                  stroke="rgba(148,163,184,0.4)"
                />
                <text
                  x={t.x}
                  y={PAD_T + chart.innerH + 16}
                  textAnchor="middle"
                  fontSize="10"
                  fill="rgba(148,163,184,0.85)"
                  className="font-mono"
                >
                  {fmtScore(t.v)}
                </text>
              </g>
            ))}

            {/* legend */}
            <g transform={`translate(${PAD_L}, ${PAD_T - 2})`}>
              {chart.curvePath && (
                <g>
                  <line x1="0" y1="0" x2="14" y2="0" stroke={color} strokeWidth="1.6" />
                  <text x="18" y="3" fontSize="9" fill="rgba(148,163,184,0.85)">
                    normal fit
                  </text>
                </g>
              )}
            </g>
          </svg>
        )}
      </div>
    </div>
  );
}
