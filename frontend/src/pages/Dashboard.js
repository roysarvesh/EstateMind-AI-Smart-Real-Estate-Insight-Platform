import React, { useCallback, useEffect, useState } from 'react';
import { FiActivity, FiBookmark, FiClock, FiGlobe, FiPlus, FiRefreshCw, FiTrendingUp, FiBarChart2 } from 'react-icons/fi';
import { api } from '../api/client';
import ForecastChart from '../components/ForecastChart';
import { Alert, Card, EmptyState, KpiCard, LoadingBlock, PageHeader } from '../components/ui';
import { useSettings } from '../context/SettingsContext';
import { summarizeForecast } from '../utils/forecast';
import { formatDateTime, formatNumber, formatPercent, formatPrice, formatUsd, timeAgo } from '../utils/format';

function activityTone(type) {
  if (type === 'forecast') return 'forecast';
  if (/deleted|cleared/.test(type)) return 'deleted';
  return '';
}

export default function Dashboard({ navigate }) {
  const { settings } = useSettings();
  const [state, setState] = useState({ loading: true, stats: null, statsError: '', regions: [] });
  const [region, setRegion] = useState('');
  const [trend, setTrend] = useState({ loading: false, error: '', data: null });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true }));
    const [statsResult, regionsResult] = await Promise.allSettled([api.dashboardStats(), api.regions()]);
    const stats = statsResult.status === 'fulfilled' ? statsResult.value : null;
    const regions = regionsResult.status === 'fulfilled' ? regionsResult.value.regions : [];
    setState({
      loading: false,
      stats,
      statsError: statsResult.status === 'rejected' ? statsResult.reason.message : '',
      regions,
    });
    setRegion((current) => {
      if (current) return current;
      const lastRun = stats && stats.recent_forecasts.length ? stats.recent_forecasts[0].region : '';
      return lastRun && regions.includes(lastRun) ? lastRun : regions[0] || '';
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!region) return undefined;
    let cancelled = false;
    setTrend({ loading: true, error: '', data: null });
    api
      .forecast(region, settings.defaultHorizon, { record: false })
      .then((data) => {
        if (!cancelled) setTrend({ loading: false, error: '', data });
      })
      .catch((err) => {
        if (!cancelled) setTrend({ loading: false, error: err.message, data: null });
      });
    return () => {
      cancelled = true;
    };
  }, [region, settings.defaultHorizon]);

  const { loading, stats, statsError, regions } = state;
  const summary = trend.data ? summarizeForecast(trend.data.forecast) : null;
  const dash = '\u2014';

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Your predictions, saved properties and market forecasts at a glance."
        actions={
          <>
            <button type="button" className="btn btn-primary" onClick={() => navigate('predict')}>
              <FiBarChart2 size={16} aria-hidden="true" /> New prediction
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => navigate('forecast')}>
              <FiTrendingUp size={16} aria-hidden="true" /> Run forecast
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => navigate('properties')}>
              <FiPlus size={16} aria-hidden="true" /> Add property
            </button>
          </>
        }
      />

      {statsError ? (
        <div style={{ marginBottom: 20 }}>
          <Alert
            kind="warning"
            action={
              <button type="button" className="btn btn-secondary btn-sm" onClick={load}>
                <FiRefreshCw size={14} aria-hidden="true" /> Retry
              </button>
            }
          >
            Saved data is unavailable right now: {statsError}
          </Alert>
        </div>
      ) : null}

      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        <KpiCard icon={FiBarChart2} label="Total predictions" value={stats ? formatNumber(stats.total_predictions) : dash} note={stats && stats.average_predicted_price !== null ? `Average ${formatPrice(stats.average_predicted_price, settings.priceUnit)}` : 'No predictions yet'} />
        <KpiCard icon={FiBookmark} label="Saved properties" value={stats ? formatNumber(stats.saved_properties) : dash} tone="teal" />
        <KpiCard icon={FiGlobe} label="Forecast regions" value={regions.length ? formatNumber(regions.length) : dash} tone="navy" note="Available for forecasting" />
        <KpiCard icon={FiActivity} label="Recent activity" value={stats ? formatNumber(stats.activity_last_7_days) : dash} tone="warn" note="Actions in the last 7 days" />
      </div>

      {loading && !stats && !statsError ? <LoadingBlock label="Loading dashboard…" /> : null}

      <div className="grid grid-main" style={{ marginBottom: 20 }}>
        <Card
          title="Market trend"
          subtitle={region ? `${region} \u00B7 ${settings.defaultHorizon}-month forecast (US home value index)` : 'Pick a region to see its trend'}
          actions={
            regions.length ? (
              <select className="select" aria-label="Region for market trend" value={region} onChange={(event) => setRegion(event.target.value)} style={{ maxWidth: 240 }}>
                {regions.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            ) : null
          }
        >
          {!regions.length ? (
            <EmptyState icon={FiTrendingUp} title="No forecast regions">Forecast models are not available right now.</EmptyState>
          ) : trend.loading ? (
            <LoadingBlock label="Loading forecast…" />
          ) : trend.error ? (
            <Alert kind="error">{trend.error}</Alert>
          ) : trend.data ? (
            <ForecastChart historical={trend.data.historical} forecast={trend.data.forecast} height={300} maxHistory={72} />
          ) : null}
        </Card>

        <Card title="Forecast overview">
          {summary ? (
            <dl className="status-list" style={{ marginBottom: 16 }}>
              <div><dt>Forecast starts at</dt><dd>{formatUsd(summary.start)}</dd></div>
              <div><dt>Forecast ends at</dt><dd>{formatUsd(summary.end)}</dd></div>
              <div><dt>Expected change</dt><dd>{formatPercent(summary.changePct)}</dd></div>
              <div><dt>Range</dt><dd>{formatUsd(summary.min)} – {formatUsd(summary.max)}</dd></div>
            </dl>
          ) : null}
          <h3 style={{ fontSize: 14, marginBottom: 8 }}>Recent forecast runs</h3>
          {stats && stats.recent_forecasts.length ? (
            <ul className="activity-list">
              {stats.recent_forecasts.map((run) => (
                <li key={run.id}>
                  <span className="activity-dot forecast" aria-hidden="true" />
                  <div>
                    <div className="activity-text">{run.region} · {run.horizon} months</div>
                    <div className="activity-time">{timeAgo(run.created_at)}</div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{stats ? 'You have not run a forecast yet.' : 'Forecast history needs the database.'}</p>
          )}
        </Card>
      </div>

      <div className="grid grid-main">
        <Card
          title="Recent predictions"
          actions={<button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('history')}>View all</button>}
        >
          {stats && stats.recent_predictions.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Date</th><th>Property</th><th className="num">Predicted price</th></tr>
                </thead>
                <tbody>
                  {stats.recent_predictions.map((p) => (
                    <tr key={p.id}>
                      <td className="nowrap">{formatDateTime(p.created_at)}</td>
                      <td>{p.bhk} BHK, {formatNumber(p.total_area)} sq ft<div className="muted">{p.location}</div></td>
                      <td className="num">{formatPrice(p.predicted_price, settings.priceUnit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={FiClock} title="No predictions yet" action={<button type="button" className="btn btn-primary" onClick={() => navigate('predict')}>Make your first prediction</button>}>
              {stats ? 'Predictions you run will be listed here.' : 'Connect the database to keep a history of predictions.'}
            </EmptyState>
          )}
        </Card>

        <Card title="Recent activity">
          {stats && stats.recent_activity.length ? (
            <ul className="activity-list">
              {stats.recent_activity.map((item) => (
                <li key={item.id}>
                  <span className={`activity-dot ${activityTone(item.activity_type)}`.trim()} aria-hidden="true" />
                  <div>
                    <div className="activity-text">{item.description}</div>
                    <div className="activity-time">{timeAgo(item.created_at)}</div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No activity yet.</p>
          )}
        </Card>
      </div>
    </>
  );
}
