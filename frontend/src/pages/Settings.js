import React, { useCallback, useEffect, useState } from 'react';
import { FiDownload, FiRefreshCw, FiTrash2 } from 'react-icons/fi';
import { api } from '../api/client';
import API_URL from '../config';
import { Alert, Card, ConfirmDialog, Field, LoadingBlock, PageHeader } from '../components/ui';
import { DEFAULT_SETTINGS, useSettings } from '../context/SettingsContext';
import { downloadTextFile, formatPrice, toCsv } from '../utils/format';

function StatusBadge({ value }) {
  const ok = value === 'ok' || value.startsWith('loaded');
  const neutral = value === 'not_configured';
  const kind = ok ? 'badge-success' : neutral ? 'badge-warning' : 'badge-error';
  const text = value === 'not_configured' ? 'not connected' : value === 'ok' ? 'connected' : value;
  return <span className={`badge ${kind}`}>{text}</span>;
}

export default function Settings({ notify }) {
  const { settings, updateSettings, resetSettings } = useSettings();
  const [draft, setDraft] = useState(settings);
  const [horizonError, setHorizonError] = useState('');
  const [health, setHealth] = useState({ loading: true, data: null, error: '' });
  const [exporting, setExporting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const checkHealth = useCallback(async () => {
    setHealth((current) => ({ ...current, loading: true, error: '' }));
    try {
      const data = await api.health();
      setHealth({ loading: false, data, error: '' });
    } catch (err) {
      setHealth({ loading: false, data: null, error: err.message });
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const set = (name) => (event) => setDraft((current) => ({ ...current, [name]: event.target.value }));

  const handleSave = (event) => {
    event.preventDefault();
    const horizon = Number(draft.defaultHorizon);
    if (!Number.isInteger(horizon) || horizon < 1 || horizon > 36) {
      setHorizonError('Enter a whole number of months from 1 to 36.');
      return;
    }
    setHorizonError('');
    updateSettings({
      displayName: draft.displayName.trim().slice(0, 60),
      priceUnit: draft.priceUnit,
      defaultHorizon: horizon,
      defaultCity: draft.defaultCity.trim().slice(0, 100),
    });
    notify('Settings saved.');
  };

  const handleReset = () => {
    resetSettings();
    setDraft(DEFAULT_SETTINGS);
    setHorizonError('');
    notify('Preferences reset to defaults.');
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const rows = [];
      let offset = 0;
      let total = 1;
      while (offset < total && offset < 5000) {
        const page = await api.listPredictions({ limit: 100, offset, sort: 'oldest' });
        rows.push(...page.items);
        total = page.total;
        offset += 100;
        if (!page.items.length) break;
      }
      if (!rows.length) {
        notify('There are no predictions to export yet.', 'info');
        return;
      }
      const csv = toCsv(rows, [
        { label: 'ID', value: (r) => r.id },
        { label: 'Date', value: (r) => r.created_at },
        { label: 'Location', value: (r) => r.location },
        { label: 'City', value: (r) => r.city },
        { label: 'BHK', value: (r) => r.bhk },
        { label: 'Total area (sq ft)', value: (r) => r.total_area },
        { label: 'Bathrooms', value: (r) => r.bathrooms },
        { label: 'Balcony', value: (r) => (r.balcony === null ? '' : r.balcony ? 'Yes' : 'No') },
        { label: 'Price per sq ft', value: (r) => r.price_per_sqft },
        { label: 'Predicted price (Lakhs)', value: (r) => r.predicted_price },
        { label: 'Model version', value: (r) => r.model_version },
      ]);
      downloadTextFile('estatemind-prediction-history.csv', csv);
      notify(`Exported ${rows.length} prediction${rows.length === 1 ? '' : 's'}.`);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleClear = async () => {
    setClearing(true);
    try {
      const result = await api.clearPredictions();
      notify(`Deleted ${result.deleted} prediction${result.deleted === 1 ? '' : 's'}.`);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setClearing(false);
      setConfirmClear(false);
    }
  };

  return (
    <>
      <PageHeader title="Settings" description="Preferences are stored in this browser. Data is stored in your database." />

      <Card>
        <form onSubmit={handleSave} noValidate>
          <section className="settings-section" aria-labelledby="set-profile">
            <div>
              <h2 id="set-profile" className="card-title">Profile</h2>
              <p className="card-subtitle">Shown in the top bar.</p>
            </div>
            <Field id="set-name" label="Display name">
              <input id="set-name" className="input" type="text" maxLength={60} value={draft.displayName} onChange={set('displayName')} placeholder="Your name" />
            </Field>
          </section>

          <section className="settings-section" aria-labelledby="set-display">
            <div>
              <h2 id="set-display" className="card-title">Preferences</h2>
              <p className="card-subtitle">Used across the dashboard, predictions and forecasts.</p>
            </div>
            <div className="form-grid">
              <Field id="set-unit" label="Price display unit" hint={`Example: ${formatPrice(125, draft.priceUnit)}`}>
                <select id="set-unit" className="select" value={draft.priceUnit} onChange={set('priceUnit')}>
                  <option value="lakhs">Lakhs (₹ L)</option>
                  <option value="crores">Crores (₹ Cr)</option>
                </select>
              </Field>
              <Field id="set-horizon" label="Default forecast horizon (months)" error={horizonError}>
                <input id="set-horizon" className="input" type="number" min="1" max="36" step="1" value={draft.defaultHorizon} onChange={set('defaultHorizon')} aria-invalid={horizonError ? 'true' : undefined} />
              </Field>
              <div className="span-2">
                <Field id="set-city" label="Default city" hint="Pre-fills the city when you start a new prediction or property.">
                  <input id="set-city" className="input" type="text" maxLength={100} value={draft.defaultCity} onChange={set('defaultCity')} placeholder="e.g., Mumbai" />
                </Field>
              </div>
            </div>
          </section>

          <div className="form-actions" style={{ marginTop: 0 }}>
            <button type="submit" className="btn btn-primary">Save settings</button>
            <button type="button" className="btn btn-secondary" onClick={handleReset}>Reset to defaults</button>
          </div>
        </form>
      </Card>

      <div style={{ height: 20 }} />

      <Card
        title="System status"
        actions={
          <button type="button" className="btn btn-secondary btn-sm" onClick={checkHealth} disabled={health.loading}>
            <FiRefreshCw size={14} aria-hidden="true" /> Refresh
          </button>
        }
      >
        {health.loading && !health.data ? <LoadingBlock label="Checking server…" /> : null}
        {health.error ? <Alert kind="error">{health.error}</Alert> : null}
        {health.data ? (
          <dl className="status-list">
            <div><dt>Backend</dt><dd><span className="badge badge-success">online</span></dd></div>
            <div><dt>API address</dt><dd>{API_URL}</dd></div>
            <div><dt>Price model</dt><dd><StatusBadge value={health.data.models.price_model} /></dd></div>
            <div><dt>Forecast models</dt><dd><StatusBadge value={health.data.models.forecast_models} /></dd></div>
            <div><dt>Database</dt><dd><StatusBadge value={health.data.database} /></dd></div>
          </dl>
        ) : null}
      </Card>

      <div style={{ height: 20 }} />

      <Card title="Your data">
        <div className="row row-between" style={{ padding: '8px 0 16px', borderBottom: '1px solid var(--color-border)' }}>
          <div>
            <strong>Export prediction history</strong>
            <p className="muted">Download every prediction as a CSV file.</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={handleExport} disabled={exporting}>
            <FiDownload size={16} aria-hidden="true" /> {exporting ? 'Exporting…' : 'Export CSV'}
          </button>
        </div>
        <div className="row row-between" style={{ paddingTop: 16 }}>
          <div>
            <strong>Clear prediction history</strong>
            <p className="muted">Permanently deletes all predictions. Saved properties are kept.</p>
          </div>
          <button type="button" className="btn btn-danger-outline" onClick={() => setConfirmClear(true)}>
            <FiTrash2 size={16} aria-hidden="true" /> Clear history
          </button>
        </div>
      </Card>

      {confirmClear ? (
        <ConfirmDialog
          title="Clear all predictions?"
          message="Every prediction in your history will be permanently deleted. This cannot be undone."
          confirmLabel="Delete everything"
          busy={clearing}
          onConfirm={handleClear}
          onCancel={() => setConfirmClear(false)}
        />
      ) : null}
    </>
  );
}
