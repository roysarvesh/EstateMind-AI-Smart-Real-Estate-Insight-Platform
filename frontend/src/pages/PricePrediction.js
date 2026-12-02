import React, { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FiBookmark, FiClock, FiRefreshCw, FiTrendingUp } from 'react-icons/fi';
import { api } from '../api/client';
import { Alert, Card, EmptyState, Field, Modal, PageHeader } from '../components/ui';
import PropertyForm, { emptyForm, toPredictPayload, toPropertyPayload } from '../components/PropertyForm';
import { useSettings } from '../context/SettingsContext';
import { balconyLabel, formatNumber, formatPrice } from '../utils/format';

function PriceComparisonChart({ current, others }) {
  const data = [
    { name: 'This prediction', price: current, isCurrent: true },
    ...others.map((p) => ({ name: `#${p.id} ${p.location.split(',')[0]}`, price: p.predicted_price, isCurrent: false })),
  ];
  return (
    <div style={{ width: '100%', height: 220 }} role="img" aria-label="This prediction compared with your recent predictions">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 11 }} interval={0} tickFormatter={(v) => (v.length > 14 ? `${v.slice(0, 13)}…` : v)} />
          <YAxis tick={{ fill: '#64748B', fontSize: 12 }} width={48} tickFormatter={(v) => `${v}L`} />
          <Tooltip formatter={(value) => [formatPrice(value), 'Predicted']} />
          <Bar dataKey="price" radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.isCurrent ? '#2563EB' : '#94A3B8'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function PricePrediction({ prefill, navigate, notify }) {
  const { settings } = useSettings();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [recent, setRecent] = useState([]);
  const [formKey, setFormKey] = useState(0);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveTitle, setSaveTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const loadRecent = async (currentId) => {
    try {
      const data = await api.listPredictions({ limit: 6 });
      setRecent(data.items.filter((item) => item.id !== currentId).slice(0, 5));
    } catch (err) {
      setRecent([]);
    }
  };

  const handleSubmit = async (values) => {
    setBusy(true);
    setError('');
    try {
      const response = await api.predict(toPredictPayload(values));
      setResult({ values, response });
      if (response.history_saved) loadRecent(response.prediction_id);
      else setRecent([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openSave = () => {
    const { values } = result;
    setSaveTitle(`${values.bhk} BHK in ${values.locality.trim()}`);
    setSaveError('');
    setSaveOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!saveTitle.trim()) {
      setSaveError('Enter a name for this property.');
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      await api.createProperty({ ...toPropertyPayload(result.values), property_title: saveTitle.trim() });
      setSaveOpen(false);
      notify('Property saved. Find it under Saved Properties.');
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setResult(null);
    setError('');
    setRecent([]);
    setFormKey((key) => key + 1);
  };

  const initialValues = prefill ? prefill.values : emptyForm(settings.defaultCity);
  const formInstanceKey = `${prefill ? prefill.id : 'blank'}-${formKey}`;
  const lakhs = result ? result.response.predicted_price : null;
  const area = result ? parseFloat(result.values.area) : null;
  const otherUnit = settings.priceUnit === 'crores' ? 'lakhs' : 'crores';

  return (
    <>
      <PageHeader title="Price Prediction" description="Estimate a property's market price with the trained machine-learning model." />

      <div className="grid grid-2">
        <Card title="Property details" subtitle="Fields marked * are required.">
          {error ? <div style={{ marginBottom: 16 }}><Alert kind="error">{error}</Alert></div> : null}
          <PropertyForm
            key={formInstanceKey}
            idPrefix="predict"
            initialValues={initialValues}
            submitLabel="Predict price"
            busy={busy}
            onSubmit={handleSubmit}
            extraActions={
              result ? (
                <button type="button" className="btn btn-secondary" onClick={reset}>
                  <FiRefreshCw size={16} aria-hidden="true" /> Clear
                </button>
              ) : null
            }
          />
        </Card>

        <div className="stack">
          {result ? (
            <>
              <Card className="result-card" title="Predicted price">
                <div className="result-price">{formatPrice(lakhs, settings.priceUnit)}</div>
                <div className="result-alt">{formatPrice(lakhs, otherUnit)}</div>
                <p className="muted" style={{ marginTop: 12 }}>
                  About {'\u20B9'}{formatNumber((lakhs * 100000) / area)} per sq ft for this configuration.
                </p>
                {!result.response.history_saved ? (
                  <div style={{ marginTop: 12 }}>
                    <Alert kind="info">This prediction was not added to your history because the database is not connected.</Alert>
                  </div>
                ) : null}
                <div className="form-actions">
                  <button type="button" className="btn btn-primary" onClick={openSave}>
                    <FiBookmark size={16} aria-hidden="true" /> Save property
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => navigate('history')}>
                    <FiClock size={16} aria-hidden="true" /> Prediction history
                  </button>
                </div>
              </Card>

              <Card title="Property summary">
                <dl className="summary-list">
                  <div><dt>Location</dt><dd>{result.response.property_data.Location}</dd></div>
                  <div><dt>BHK</dt><dd>{result.response.property_data.BHK}</dd></div>
                  <div><dt>Total area</dt><dd>{formatNumber(result.response.property_data.Total_Area, 2)} sq ft</dd></div>
                  <div><dt>Bathrooms</dt><dd>{result.response.property_data.Bathroom}</dd></div>
                  <div>
                    <dt>Balcony</dt>
                    <dd>{balconyLabel(result.response.property_data.Balcony === null ? null : result.response.property_data.Balcony === 1)}</dd>
                  </div>
                  <div>
                    <dt>Price per sq ft</dt>
                    <dd>{result.response.property_data.Price_per_SQFT ? `\u20B9${formatNumber(result.response.property_data.Price_per_SQFT)}` : 'Typical value used'}</dd>
                  </div>
                </dl>
              </Card>

              {recent.length > 0 ? (
                <Card title="Compared with recent predictions" subtitle="Values in ₹ Lakhs">
                  <PriceComparisonChart current={lakhs} others={recent} />
                </Card>
              ) : null}
            </>
          ) : (
            <Card>
              <EmptyState icon={FiTrendingUp} title="No prediction yet">
                Fill in the property details and choose Predict price. Your result and a summary will appear here.
              </EmptyState>
            </Card>
          )}
        </div>
      </div>

      {saveOpen ? (
        <Modal
          title="Save property"
          onClose={() => setSaveOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setSaveOpen(false)} disabled={saving}>Cancel</button>
              <button type="submit" form="save-property-form" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
            </>
          }
        >
          <form id="save-property-form" onSubmit={handleSave} noValidate>
            {saveError ? <div style={{ marginBottom: 12 }}><Alert kind="error">{saveError}</Alert></div> : null}
            <Field id="save-title" label="Property name">
              <input id="save-title" className="input" type="text" maxLength={200} value={saveTitle} onChange={(event) => setSaveTitle(event.target.value)} />
            </Field>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
