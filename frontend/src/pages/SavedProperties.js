import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FiBookmark, FiEdit2, FiMapPin, FiPlay, FiPlus, FiSearch, FiTrash2 } from 'react-icons/fi';
import { api } from '../api/client';
import PropertyForm, { emptyForm, formFromRecord, toPredictPayload, toPropertyPayload } from '../components/PropertyForm';
import { Alert, Card, ConfirmDialog, EmptyState, LoadingBlock, Modal, PageHeader } from '../components/ui';
import { useSettings } from '../context/SettingsContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { balconyLabel, formatDate, formatNumber, formatPrice } from '../utils/format';

const PAGE_SIZE = 12;

export default function SavedProperties({ navigate, notify }) {
  const { settings } = useSettings();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [page, setPage] = useState(0);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState(null); // null | { property: record | null }
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [predicting, setPredicting] = useState(null); // property id
  const [results, setResults] = useState({}); // property id -> { price } | { error }
  const requestId = useRef(0);

  const load = useCallback(async () => {
    requestId.current += 1;
    const id = requestId.current;
    setLoading(true);
    setError('');
    try {
      const response = await api.listProperties({ q: debouncedSearch.trim(), limit: PAGE_SIZE, offset: page * PAGE_SIZE });
      if (id !== requestId.current) return;
      setData(response);
    } catch (err) {
      if (id === requestId.current) setError(err.message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [debouncedSearch, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (values) => {
    setSaving(true);
    setFormError('');
    try {
      const payload = toPropertyPayload(values);
      if (editor.property) {
        await api.updateProperty(editor.property.id, payload);
        notify('Property updated.');
      } else {
        await api.createProperty(payload);
        notify('Property saved.');
      }
      setEditor(null);
      load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.deleteProperty(toDelete.id);
      notify('Property deleted.');
      setToDelete(null);
      if (data.items.length === 1 && page > 0) setPage((p) => p - 1);
      else load();
    } catch (err) {
      notify(err.message, 'error');
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handlePredict = async (property) => {
    setPredicting(property.id);
    try {
      const values = formFromRecord(property);
      const response = await api.predict(toPredictPayload(values), property.id);
      setResults((current) => ({ ...current, [property.id]: { price: response.predicted_price } }));
    } catch (err) {
      setResults((current) => ({ ...current, [property.id]: { error: err.message } }));
    } finally {
      setPredicting(null);
    }
  };

  const openEditor = (property) => {
    setFormError('');
    setEditor({ property });
  };

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

  return (
    <>
      <PageHeader
        title="Saved Properties"
        description="Keep the properties you care about and re-run predictions whenever you like."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => openEditor(null)}>
            <FiPlus size={16} aria-hidden="true" /> Add property
          </button>
        }
      />

      <div className="field" style={{ maxWidth: 360, marginBottom: 20 }}>
        <label htmlFor="property-search" className="sr-only">Search saved properties</label>
        <div style={{ position: 'relative' }}>
          <FiSearch size={16} aria-hidden="true" style={{ position: 'absolute', left: 12, top: 12, color: '#94A3B8' }} />
          <input
            id="property-search"
            className="input"
            type="search"
            style={{ paddingLeft: 36 }}
            placeholder="Search by name, locality or city"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
          />
        </div>
      </div>

      {error ? (
        <Alert kind="error" action={<button type="button" className="btn btn-secondary btn-sm" onClick={load}>Retry</button>}>{error}</Alert>
      ) : loading && data.items.length === 0 ? (
        <LoadingBlock label="Loading properties…" />
      ) : data.items.length === 0 ? (
        <Card>
          <EmptyState
            icon={FiBookmark}
            title={debouncedSearch ? 'No matching properties' : 'No saved properties yet'}
            action={!debouncedSearch ? <button type="button" className="btn btn-primary" onClick={() => openEditor(null)}>Add your first property</button> : null}
          >
            {debouncedSearch ? 'Try a different search.' : 'Save a property here, or from the result of a price prediction.'}
          </EmptyState>
        </Card>
      ) : (
        <>
          <div className="property-grid">
            {data.items.map((property) => {
              const result = results[property.id];
              return (
                <article className="card property-card" key={property.id}>
                  <div>
                    <h2 style={{ fontSize: 16 }}>{property.property_title}</h2>
                    <p className="muted"><FiMapPin size={13} aria-hidden="true" /> {property.location}</p>
                  </div>
                  <div className="property-meta">
                    <span className="badge badge-primary">{property.bhk} BHK</span>
                    <span className="badge">{formatNumber(property.total_area)} sq ft</span>
                    <span className="badge">{property.bathrooms} bath</span>
                    <span className="badge">Balcony: {balconyLabel(property.balcony)}</span>
                    {property.price_per_sqft ? <span className="badge">{'\u20B9'}{formatNumber(property.price_per_sqft)}/sq ft</span> : null}
                  </div>
                  <p className="hint">Saved {formatDate(property.created_at)}</p>
                  {result && result.price !== undefined ? (
                    <div className="inline-result" role="status">Predicted: {formatPrice(result.price, settings.priceUnit)}</div>
                  ) : null}
                  {result && result.error ? <Alert kind="error">{result.error}</Alert> : null}
                  <div className="property-actions">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => handlePredict(property)} disabled={predicting === property.id}>
                      <FiPlay size={14} aria-hidden="true" /> {predicting === property.id ? 'Predicting…' : 'Predict price'}
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEditor(property)}>
                      <FiEdit2 size={14} aria-hidden="true" /> Edit
                    </button>
                    <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setToDelete(property)}>
                      <FiTrash2 size={14} aria-hidden="true" /> Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="pagination">
            <span className="muted">{data.total} propert{data.total === 1 ? 'y' : 'ies'}</span>
            <div className="row">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0 || loading}>Previous</button>
              <span className="muted">Page {page + 1} of {totalPages}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPage((p) => p + 1)} disabled={page + 1 >= totalPages || loading}>Next</button>
            </div>
          </div>
          <p className="hint" style={{ marginTop: 8 }}>
            Predictions you run are also listed in <a href="#/history" onClick={() => navigate('history')}>Prediction History</a>.
          </p>
        </>
      )}

      {editor ? (
        <Modal title={editor.property ? 'Edit property' : 'Add property'} onClose={() => setEditor(null)} wide>
          {formError ? <div style={{ marginBottom: 12 }}><Alert kind="error">{formError}</Alert></div> : null}
          <PropertyForm
            idPrefix="property"
            requireTitle
            initialValues={editor.property ? formFromRecord(editor.property) : emptyForm(settings.defaultCity)}
            submitLabel={editor.property ? 'Save changes' : 'Save property'}
            busy={saving}
            onSubmit={handleSave}
            extraActions={<button type="button" className="btn btn-secondary" onClick={() => setEditor(null)} disabled={saving}>Cancel</button>}
          />
        </Modal>
      ) : null}

      {toDelete ? (
        <ConfirmDialog
          title="Delete property?"
          message={`"${toDelete.property_title}" will be removed. Predictions you already ran for it stay in your history.`}
          busy={deleting}
          onConfirm={handleDelete}
          onCancel={() => setToDelete(null)}
        />
      ) : null}
    </>
  );
}
