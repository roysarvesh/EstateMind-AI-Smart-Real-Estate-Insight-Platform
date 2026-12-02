import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FiClock, FiEye, FiRepeat, FiSearch, FiTrash2 } from 'react-icons/fi';
import { api } from '../api/client';
import { formFromRecord } from '../components/PropertyForm';
import { Alert, Card, ConfirmDialog, EmptyState, LoadingBlock, Modal, PageHeader } from '../components/ui';
import { useSettings } from '../context/SettingsContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { balconyLabel, formatDateTime, formatNumber, formatPrice } from '../utils/format';

const PAGE_SIZE = 15;
const EMPTY_FILTERS = { q: '', city: '', dateFrom: '', dateTo: '', minPrice: '', maxPrice: '', sort: 'newest' };

export default function PredictionHistory({ navigate, onRepeat, notify }) {
  const { settings } = useSettings();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(0);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const requestId = useRef(0);
  const debouncedQ = useDebouncedValue(filters.q);

  const load = useCallback(async () => {
    requestId.current += 1;
    const id = requestId.current;
    setLoading(true);
    setError('');
    try {
      const response = await api.listPredictions({
        q: debouncedQ.trim(),
        city: filters.city.trim(),
        date_from: filters.dateFrom,
        date_to: filters.dateTo,
        min_price: filters.minPrice,
        max_price: filters.maxPrice,
        sort: filters.sort,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      if (id !== requestId.current) return;
      setData(response);
    } catch (err) {
      if (id === requestId.current) setError(err.message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [debouncedQ, filters.city, filters.dateFrom, filters.dateTo, filters.minPrice, filters.maxPrice, filters.sort, page]);

  useEffect(() => {
    load();
  }, [load]);

  const update = (name) => (event) => {
    const { value } = event.target;
    setFilters((current) => ({ ...current, [name]: value }));
    setPage(0);
  };

  const hasFilters = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.deletePrediction(toDelete.id);
      notify('Prediction deleted.');
      setToDelete(null);
      setDetail(null);
      if (data.items.length === 1 && page > 0) setPage((p) => p - 1);
      else load();
    } catch (err) {
      notify(err.message, 'error');
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const repeat = (record) => {
    onRepeat(formFromRecord(record));
  };

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const chartData = data.items.slice(0, 10).map((p) => ({ name: `#${p.id}`, price: p.predicted_price, label: `${p.bhk} BHK, ${p.location}` }));

  return (
    <>
      <PageHeader title="Prediction History" description="Every price prediction you have run, with search and filters." />

      <Card>
        <div className="filter-bar">
          <div className="field">
            <label htmlFor="hist-q">Search</label>
            <div style={{ position: 'relative' }}>
              <FiSearch size={16} aria-hidden="true" style={{ position: 'absolute', left: 12, top: 12, color: '#94A3B8' }} />
              <input id="hist-q" className="input" type="search" style={{ paddingLeft: 36 }} placeholder="Location or city" value={filters.q} onChange={update('q')} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="hist-city">City</label>
            <input id="hist-city" className="input" type="text" placeholder="e.g., Mumbai" value={filters.city} onChange={update('city')} />
          </div>
          <div className="field">
            <label htmlFor="hist-from">From date</label>
            <input id="hist-from" className="input" type="date" value={filters.dateFrom} max={filters.dateTo || undefined} onChange={update('dateFrom')} />
          </div>
          <div className="field">
            <label htmlFor="hist-to">To date</label>
            <input id="hist-to" className="input" type="date" value={filters.dateTo} min={filters.dateFrom || undefined} onChange={update('dateTo')} />
          </div>
          <div className="field">
            <label htmlFor="hist-min">Min price (₹ Lakhs)</label>
            <input id="hist-min" className="input" type="number" min="0" step="any" value={filters.minPrice} onChange={update('minPrice')} />
          </div>
          <div className="field">
            <label htmlFor="hist-max">Max price (₹ Lakhs)</label>
            <input id="hist-max" className="input" type="number" min="0" step="any" value={filters.maxPrice} onChange={update('maxPrice')} />
          </div>
          <div className="field">
            <label htmlFor="hist-sort">Sort by</label>
            <select id="hist-sort" className="select" value={filters.sort} onChange={update('sort')}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="price_high">Price: high to low</option>
              <option value="price_low">Price: low to high</option>
            </select>
          </div>
          <div className="field">
            <span className="field-label" aria-hidden="true">&nbsp;</span>
            <button type="button" className="btn btn-secondary" disabled={!hasFilters} onClick={() => { setFilters(EMPTY_FILTERS); setPage(0); }}>
              Clear filters
            </button>
          </div>
        </div>
      </Card>

      <div className="stack" style={{ marginTop: 20 }}>
        {error ? (
          <Alert kind="error" action={<button type="button" className="btn btn-secondary btn-sm" onClick={load}>Retry</button>}>{error}</Alert>
        ) : loading && data.items.length === 0 ? (
          <LoadingBlock label="Loading history…" />
        ) : data.items.length === 0 ? (
          <Card>
            <EmptyState icon={FiClock} title={hasFilters ? 'No predictions match these filters' : 'No predictions yet'} action={!hasFilters ? <button type="button" className="btn btn-primary" onClick={() => navigate('predict')}>Make a prediction</button> : null}>
              {hasFilters ? 'Try widening the date range or price limits.' : 'Predictions you run will appear here automatically.'}
            </EmptyState>
          </Card>
        ) : (
          <>
            <Card title="Price comparison" subtitle="Predicted price (₹ Lakhs) for the first 10 results on this page">
              <div style={{ width: '100%', height: 220 }} role="img" aria-label="Predicted prices of listed predictions">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 12 }} />
                    <YAxis tick={{ fill: '#64748B', fontSize: 12 }} width={48} tickFormatter={(v) => `${v}L`} />
                    <Tooltip formatter={(value) => [formatPrice(value), 'Predicted']} labelFormatter={(label, payload) => (payload && payload[0] ? payload[0].payload.label : label)} />
                    <Bar dataKey="price" fill="#2563EB" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Location</th>
                      <th>Configuration</th>
                      <th className="num">Predicted price</th>
                      <th className="right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((p) => (
                      <tr key={p.id}>
                        <td className="nowrap">{formatDateTime(p.created_at)}</td>
                        <td>{p.location}</td>
                        <td>{p.bhk} BHK · {formatNumber(p.total_area)} sq ft · {p.bathrooms} bath</td>
                        <td className="num"><strong>{formatPrice(p.predicted_price, settings.priceUnit)}</strong></td>
                        <td className="right nowrap">
                          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => setDetail(p)} aria-label={`View prediction ${p.id}`}><FiEye size={16} aria-hidden="true" /></button>
                          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => repeat(p)} aria-label={`Predict again with the inputs of prediction ${p.id}`}><FiRepeat size={16} aria-hidden="true" /></button>
                          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => setToDelete(p)} aria-label={`Delete prediction ${p.id}`}><FiTrash2 size={16} aria-hidden="true" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pagination">
                <span className="muted">{formatNumber(data.total)} result{data.total === 1 ? '' : 's'}</span>
                <div className="row">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0 || loading}>Previous</button>
                  <span className="muted">Page {page + 1} of {totalPages}</span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPage((p) => p + 1)} disabled={page + 1 >= totalPages || loading}>Next</button>
                </div>
              </div>
            </Card>
          </>
        )}
      </div>

      {detail ? (
        <Modal
          title={`Prediction #${detail.id}`}
          onClose={() => setDetail(null)}
          footer={
            <>
              <button type="button" className="btn btn-danger-outline" onClick={() => setToDelete(detail)}>Delete</button>
              <button type="button" className="btn btn-primary" onClick={() => repeat(detail)}>Predict again</button>
            </>
          }
        >
          <div className="result-price" style={{ fontSize: '1.75rem', marginBottom: 16 }}>{formatPrice(detail.predicted_price, settings.priceUnit)}</div>
          <dl className="summary-list">
            <div><dt>Predicted on</dt><dd>{formatDateTime(detail.created_at)}</dd></div>
            <div><dt>In crores</dt><dd>{formatPrice(detail.predicted_price, 'crores')}</dd></div>
            <div><dt>Location</dt><dd>{detail.location}</dd></div>
            <div><dt>City</dt><dd>{detail.city}</dd></div>
            <div><dt>BHK</dt><dd>{detail.bhk}</dd></div>
            <div><dt>Total area</dt><dd>{formatNumber(detail.total_area, 2)} sq ft</dd></div>
            <div><dt>Bathrooms</dt><dd>{detail.bathrooms}</dd></div>
            <div><dt>Balcony</dt><dd>{balconyLabel(detail.balcony)}</dd></div>
            <div><dt>Price per sq ft</dt><dd>{detail.price_per_sqft ? `₹${formatNumber(detail.price_per_sqft)}` : 'Typical value used'}</dd></div>
            <div><dt>Model version</dt><dd>{detail.model_version || '—'}</dd></div>
          </dl>
        </Modal>
      ) : null}

      {toDelete ? (
        <ConfirmDialog
          title="Delete prediction?"
          message={`Prediction #${toDelete.id} for ${toDelete.location} will be permanently removed.`}
          busy={deleting}
          onConfirm={handleDelete}
          onCancel={() => setToDelete(null)}
        />
      ) : null}
    </>
  );
}
