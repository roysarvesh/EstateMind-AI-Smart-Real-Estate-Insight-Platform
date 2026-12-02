import React, { useMemo } from 'react';
import {
  Area, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { formatDate, formatUsd, formatUsdCompact } from '../utils/format';

export const CHART_COLORS = ['#2563EB', '#0D9488', '#D97706', '#7C3AED', '#DC2626'];

const axisFmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit' });
const formatTick = (ts) => axisFmt.format(new Date(ts));

function toTime(value) {
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? null : t;
}

/** Merge the API's historical and forecast arrays into rows Recharts can draw. */
export function buildForecastRows(historical, forecast, maxHistory) {
  const hist = (historical || [])
    .map((p) => ({ ts: toTime(p.Month), historical: Number(p['Historical Price']) }))
    .filter((p) => p.ts !== null && Number.isFinite(p.historical))
    .sort((a, b) => a.ts - b.ts);
  const trimmed = maxHistory ? hist.slice(-maxHistory) : hist;

  const rows = trimmed.map((p) => ({ ts: p.ts, historical: p.historical }));
  const future = (forecast || [])
    .map((p) => ({
      ts: toTime(p.Month),
      forecast: Number(p['Forecasted Price']),
      lower: Number(p['Lower Bound']),
      upper: Number(p['Upper Bound']),
    }))
    .filter((p) => p.ts !== null && Number.isFinite(p.forecast))
    .sort((a, b) => a.ts - b.ts);

  // Start the forecast line at the last observed point so the two lines connect.
  if (rows.length && future.length) {
    const last = rows[rows.length - 1];
    last.forecast = last.historical;
    last.lower = last.historical;
    last.upper = last.historical;
  }
  future.forEach((p) => rows.push({ ...p, range: Math.max(0, p.upper - p.lower) }));
  rows.forEach((row) => {
    if (row.range === undefined && row.upper !== undefined) row.range = Math.max(0, row.upper - row.lower);
  });
  return rows;
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0].payload;
  return (
    <div className="card" style={{ padding: 12, fontSize: 13 }}>
      <strong>{formatDate(new Date(row.ts).toISOString())}</strong>
      {row.historical !== undefined && row.forecast === undefined ? <div>Historical: {formatUsd(row.historical)}</div> : null}
      {row.forecast !== undefined ? <div>Forecast: {formatUsd(row.forecast)}</div> : null}
      {row.lower !== undefined && row.upper !== undefined && row.forecast !== undefined ? (
        <div className="muted">Range: {formatUsd(row.lower)} – {formatUsd(row.upper)}</div>
      ) : null}
    </div>
  );
}

export default function ForecastChart({ historical, forecast, height = 320, maxHistory, showBand = true }) {
  const rows = useMemo(() => buildForecastRows(historical, forecast, maxHistory), [historical, forecast, maxHistory]);

  const domain = useMemo(() => {
    const values = [];
    rows.forEach((r) => {
      [r.historical, r.forecast, r.lower, r.upper].forEach((v) => {
        if (Number.isFinite(v)) values.push(v);
      });
    });
    if (!values.length) return ['auto', 'auto'];
    const min = Math.min(...values);
    const max = Math.max(...values);
    const pad = (max - min) * 0.08 || max * 0.02;
    return [Math.floor(min - pad), Math.ceil(max + pad)];
  }, [rows]);

  if (!rows.length) return <p className="muted">No data points to chart.</p>;

  return (
    <div style={{ width: '100%', height }} role="img" aria-label="Historical prices and forecast with confidence interval">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" />
          <XAxis dataKey="ts" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={formatTick} tick={{ fill: '#64748B', fontSize: 12 }} minTickGap={32} />
          <YAxis domain={domain} tickFormatter={formatUsdCompact} tick={{ fill: '#64748B', fontSize: 12 }} width={64} allowDataOverflow />
          <Tooltip content={<ChartTooltip />} />
          <Legend verticalAlign="top" height={28} iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
          {showBand ? <Area dataKey="lower" stackId="band" stroke="none" fill="transparent" legendType="none" isAnimationActive={false} /> : null}
          {showBand ? <Area dataKey="range" stackId="band" stroke="none" fill="#0D9488" fillOpacity={0.16} name="Confidence interval" isAnimationActive={false} /> : null}
          <Line dataKey="historical" name="Historical" stroke="#142B4A" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
          <Line dataKey="forecast" name="Forecast" stroke="#2563EB" strokeWidth={2} strokeDasharray="6 4" dot={false} connectNulls={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
