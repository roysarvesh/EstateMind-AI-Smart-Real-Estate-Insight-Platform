import React, { useEffect, useRef, useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FiDownload, FiPlay, FiTrendingUp, FiX } from 'react-icons/fi';
import { api } from '../api/client';
import ForecastChart, { CHART_COLORS } from '../components/ForecastChart';
import RegionSelect from '../components/RegionSelect';
import { Alert, Card, EmptyState, KpiCard, LoadingBlock, PageHeader } from '../components/ui';
import { useSettings } from '../context/SettingsContext';
import { seriesStats, summarizeForecast } from '../utils/forecast';
import { downloadTextFile, formatDate, formatMonth, formatNumber, formatPercent, formatUsd, formatUsdCompact, toCsv } from '../utils/format';

const MAX_COMPARE = 5;
const axisFmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit' });

function slug(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function exportSingle(result) {
  const rows = [
    ...result.data.historical.map((p) => ({ type: 'Historical', month: p.Month, value: p['Historical Price'], lower: '', upper: '' })),
    ...result.data.forecast.map((p) => ({ type: 'Forecast', month: p.Month, value: p['Forecasted Price'], lower: p['Lower Bound'], upper: p['Upper Bound'] })),
  ];
  const csv = toCsv(rows, [
    { label: 'Type', value: (r) => r.type },
    { label: 'Month', value: (r) => String(r.month).slice(0, 10) },
    { label: 'Price (USD)', value: (r) => r.value },
    { label: 'Lower bound', value: (r) => r.lower },
    { label: 'Upper bound', value: (r) => r.upper },
  ]);
  downloadTextFile(`forecast-${slug(result.region)}-${result.horizon}m.csv`, csv);
}

function exportCompare(items, horizon) {
  const rows = [];
  items.forEach((item) => {
    item.data.forecast.forEach((p) => rows.push({ region: item.region, month: p.Month, value: p['Forecasted Price'], lower: p['Lower Bound'], upper: p['Upper Bound'] }));
  });
  const csv = toCsv(rows, [
    { label: 'Region', value: (r) => r.region },
    { label: 'Month', value: (r) => String(r.month).slice(0, 10) },
    { label: 'Forecast (USD)', value: (r) => r.value },
    { label: 'Lower bound', value: (r) => r.lower },
    { label: 'Upper bound', value: (r) => r.upper },
  ]);
  downloadTextFile(`forecast-comparison-${horizon}m.csv`, csv);
}

function ComparisonChart({ items }) {
  const byTime = new Map();
  items.forEach((item) => {
    item.data.forecast.forEach((p) => {
      const ts = new Date(p.Month).getTime();
      const value = Number(p['Forecasted Price']);
      if (Number.isNaN(ts) || !Number.isFinite(value)) return;
      if (!byTime.has(ts)) byTime.set(ts, { ts });
      byTime.get(ts)[item.region] = value;
    });
  });
  const rows = Array.from(byTime.values()).sort((a, b) => a.ts - b.ts);

  return (
    <div style={{ width: '100%', height: 340 }} role="img" aria-label="Forecast comparison across regions">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" />
          <XAxis dataKey="ts" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={(ts) => axisFmt.format(new Date(ts))} tick={{ fill: '#64748B', fontSize: 12 }} minTickGap={32} />
          <YAxis domain={['auto', 'auto']} tickFormatter={formatUsdCompact} tick={{ fill: '#64748B', fontSize: 12 }} width={64} />
          <Tooltip labelFormatter={(ts) => axisFmt.format(new Date(ts))} formatter={(value, name) => [formatUsd(value), name]} />
          <Legend verticalAlign="top" height={28} wrapperStyle={{ fontSize: 12 }} />
          {items.map((item, index) => (
            <Line key={item.region} dataKey={item.region} name={item.region} stroke={CHART_COLORS[index % CHART_COLORS.length]} strokeWidth={2} dot={false} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function MarketForecasting() {
  const { settings } = useSettings();
  const [mode, setMode] = useState('single');
  const [regions, setRegions] = useState([]);
  const [regionsState, setRegionsState] = useState({ loading: true, error: '' });
  const [region, setRegion] = useState('');
  const [selected, setSelected] = useState([]);
  const [addRegion, setAddRegion] = useState('');
  const [horizon, setHorizon] = useState(settings.defaultHorizon);
  const [run, setRun] = useState({ loading: false, error: '', single: null, compare: null, failed: [] });
  const runId = useRef(0);

  useEffect(() => {
    let cancelled = false;
    api
      .regions()
      .then((data) => {
        if (cancelled) return;
        setRegions(data.regions);
        setRegionsState({ loading: false, error: '' });
      })
      .catch((err) => {
        if (!cancelled) setRegionsState({ loading: false, error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const addToCompare = (name) => {
    if (!name) return;
    setSelected((current) => (current.includes(name) || current.length >= MAX_COMPARE ? current : [...current, name]));
    setAddRegion('');
  };

  const runForecast = async () => {
    runId.current += 1;
    const id = runId.current;
    setRun({ loading: true, error: '', single: null, compare: null, failed: [] });
    try {
      if (mode === 'single') {
        const data = await api.forecast(region, horizon);
        if (id === runId.current) setRun({ loading: false, error: '', single: { region, horizon, data }, compare: null, failed: [] });
      } else {
        const settled = await Promise.allSettled(selected.map((name) => api.forecast(name, horizon)));
        const ok = [];
        const failed = [];
        settled.forEach((result, index) => {
          if (result.status === 'fulfilled') ok.push({ region: selected[index], data: result.value });
          else failed.push(selected[index]);
        });
        if (id !== runId.current) return;
        if (!ok.length) setRun({ loading: false, error: 'None of the selected regions could be forecast.', single: null, compare: null, failed });
        else setRun({ loading: false, error: '', single: null, compare: { horizon, items: ok }, failed });
      }
    } catch (err) {
      if (id === runId.current) setRun({ loading: false, error: err.message, single: null, compare: null, failed: [] });
    }
  };

  const canRun = mode === 'single' ? Boolean(region) : selected.length >= 2;
  const single = run.single;
  const singleSummary = single ? summarizeForecast(single.data.forecast) : null;
  const singleStats = single ? seriesStats(single.data.historical) : null;

  return (
    <>
      <PageHeader title="Market Forecasting" description="Prophet-based regional home value forecasts (US home value index, in USD)." />

      {regionsState.error ? <div style={{ marginBottom: 20 }}><Alert kind="error">{regionsState.error}</Alert></div> : null}

      <Card title="Forecast settings">
        <div className="row" style={{ marginBottom: 16 }}>
          <div className="segmented" role="group" aria-label="Forecast mode">
            <button type="button" aria-pressed={mode === 'single'} onClick={() => setMode('single')}>Single region</button>
            <button type="button" aria-pressed={mode === 'compare'} onClick={() => setMode('compare')}>Compare regions</button>
          </div>
        </div>

        {regionsState.loading ? (
          <LoadingBlock label="Loading regions…" />
        ) : (
          <div className="form-grid">
            {mode === 'single' ? (
              <RegionSelect id="forecast-region" label="Region" regions={regions} value={region} onChange={setRegion} />
            ) : (
              <div>
                <RegionSelect
                  id="forecast-add-region"
                  label={`Add regions to compare (up to ${MAX_COMPARE})`}
                  regions={regions.filter((name) => !selected.includes(name))}
                  value={addRegion}
                  onChange={addToCompare}
                  placeholder={selected.length >= MAX_COMPARE ? 'Maximum reached' : 'Select a region to add'}
                  disabled={selected.length >= MAX_COMPARE}
                />
                <div className="row" style={{ marginTop: 8 }}>
                  {selected.map((name) => (
                    <span className="chip" key={name}>
                      {name}
                      <button type="button" onClick={() => setSelected((current) => current.filter((r) => r !== name))} aria-label={`Remove ${name}`}>
                        <FiX size={14} aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="field">
              <label htmlFor="forecast-horizon">Forecast horizon: {horizon} month{horizon === 1 ? '' : 's'}</label>
              <input id="forecast-horizon" type="range" min="1" max="36" value={horizon} onChange={(event) => setHorizon(parseInt(event.target.value, 10))} />
              <span className="hint">Between 1 and 36 months.</span>
            </div>
          </div>
        )}

        <div className="form-actions">
          <button type="button" className="btn btn-primary" onClick={runForecast} disabled={!canRun || run.loading || regionsState.loading}>
            <FiPlay size={16} aria-hidden="true" /> {run.loading ? 'Running forecast…' : 'Run forecast'}
          </button>
          {mode === 'compare' && selected.length < 2 ? <span className="hint" style={{ alignSelf: 'center' }}>Choose at least two regions.</span> : null}
        </div>
      </Card>

      <div className="stack" style={{ marginTop: 20 }}>
        {run.loading ? <Card><LoadingBlock label="Running Prophet forecast…" /></Card> : null}
        {run.error ? <Alert kind="error">{run.error}</Alert> : null}
        {run.failed.length && !run.error ? <Alert kind="warning">Could not forecast: {run.failed.join(', ')}</Alert> : null}

        {!run.loading && !run.error && !single && !run.compare ? (
          <Card>
            <EmptyState icon={FiTrendingUp} title="No forecast yet">
              Choose {mode === 'single' ? 'a region' : 'two or more regions'} and a horizon, then run the forecast.
            </EmptyState>
          </Card>
        ) : null}

        {single ? (
          <>
            <div className="grid grid-4">
              <KpiCard icon={FiTrendingUp} label="Current value" value={singleStats ? formatUsd(singleStats.latest) : '—'} note={singleStats ? `As of ${formatMonth(singleStats.lastMonth)}` : ''} tone="navy" />
              <KpiCard icon={FiTrendingUp} label={`Forecast in ${single.horizon} mo`} value={singleSummary ? formatUsd(singleSummary.end) : '—'} />
              <KpiCard icon={FiTrendingUp} label="Expected change" value={singleSummary ? formatPercent(singleSummary.changePct) : '—'} note="Over the forecast period" tone="teal" />
              <KpiCard icon={FiTrendingUp} label="Forecast range" value={singleSummary ? `${formatUsdCompact(singleSummary.min)}–${formatUsdCompact(singleSummary.max)}` : '—'} tone="warn" />
            </div>

            <Card
              title={`${single.region}: history and forecast`}
              subtitle={`Model trained through ${formatDate(single.data.last_training_date)}. The shaded band is the model's confidence interval.`}
              actions={
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportSingle(single)}>
                  <FiDownload size={14} aria-hidden="true" /> Export CSV
                </button>
              }
            >
              <ForecastChart historical={single.data.historical} forecast={single.data.forecast} height={380} />
            </Card>

            {singleStats ? (
              <Card title="Region details">
                <dl className="summary-list">
                  <div><dt>Region</dt><dd>{single.region}</dd></div>
                  <div><dt>Data points</dt><dd>{formatNumber(singleStats.count)}</dd></div>
                  <div><dt>History</dt><dd>{formatMonth(singleStats.firstMonth)} – {formatMonth(singleStats.lastMonth)}</dd></div>
                  <div><dt>Latest value</dt><dd>{formatUsd(singleStats.latest)}</dd></div>
                  <div><dt>Historical average</dt><dd>{formatUsd(singleStats.mean)}</dd></div>
                  <div><dt>Historical range</dt><dd>{formatUsd(singleStats.min)} – {formatUsd(singleStats.max)}</dd></div>
                  <div><dt>Year over year</dt><dd>{singleStats.yearOverYear === null ? '—' : formatPercent(singleStats.yearOverYear)}</dd></div>
                </dl>
              </Card>
            ) : null}
          </>
        ) : null}

        {run.compare ? (
          <>
            <Card
              title="Regional comparison"
              subtitle={`${run.compare.horizon}-month forecast`}
              actions={
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportCompare(run.compare.items, run.compare.horizon)}>
                  <FiDownload size={14} aria-hidden="true" /> Export CSV
                </button>
              }
            >
              <ComparisonChart items={run.compare.items} />
            </Card>
            <Card title="Comparison summary">
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Region</th>
                      <th className="num">Current</th>
                      <th className="num">Forecast end</th>
                      <th className="num">Change</th>
                      <th className="num">Historical average</th>
                      <th className="num">Data points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {run.compare.items.map((item) => {
                      const stats = seriesStats(item.data.historical);
                      const sum = summarizeForecast(item.data.forecast);
                      return (
                        <tr key={item.region}>
                          <td>{item.region}</td>
                          <td className="num">{stats ? formatUsd(stats.latest) : '—'}</td>
                          <td className="num">{sum ? formatUsd(sum.end) : '—'}</td>
                          <td className="num">{sum ? formatPercent(sum.changePct) : '—'}</td>
                          <td className="num">{stats ? formatUsd(stats.mean) : '—'}</td>
                          <td className="num">{stats ? formatNumber(stats.count) : '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        ) : null}
      </div>
    </>
  );
}
