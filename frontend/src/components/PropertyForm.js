import React, { useState } from 'react';
import { Field } from './ui';
import { localityOf } from '../utils/format';

export function emptyForm(defaultCity = '') {
  return {
    title: '', locality: '', city: defaultCity, bhk: '2', area: '', bathrooms: '2', balcony: 'yes', pricePerSqft: '',
  };
}

export function formFromRecord(record) {
  const balcony = record.balcony === true ? 'yes' : record.balcony === false ? 'no' : '';
  return {
    title: record.property_title || '',
    locality: localityOf(record.location, record.city),
    city: record.city || '',
    bhk: String(record.bhk),
    area: String(record.total_area),
    bathrooms: String(record.bathrooms),
    balcony,
    pricePerSqft: record.price_per_sqft ? String(record.price_per_sqft) : '',
  };
}

function parsePrice(value) {
  const n = parseFloat(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Request body for POST /predict_price. Location must be "Locality, City" (the pipeline splits on the comma). */
export function toPredictPayload(values) {
  const city = values.city.trim();
  return {
    Location: `${values.locality.trim()}, ${city}`,
    City: city,
    BHK: parseInt(values.bhk, 10),
    Total_Area: parseFloat(values.area),
    Price_per_SQFT: parsePrice(values.pricePerSqft),
    Bathroom: parseInt(values.bathrooms, 10),
    Balcony: values.balcony === 'yes' ? 1 : values.balcony === 'no' ? 0 : null,
  };
}

/** Request body for POST/PUT /api/properties. */
export function toPropertyPayload(values) {
  const city = values.city.trim();
  const locality = values.locality.trim();
  const bhk = parseInt(values.bhk, 10);
  return {
    property_title: values.title.trim() || `${bhk} BHK in ${locality}`,
    location: `${locality}, ${city}`,
    city,
    bhk,
    total_area: parseFloat(values.area),
    bathrooms: parseInt(values.bathrooms, 10),
    balcony: values.balcony === 'yes' ? true : values.balcony === 'no' ? false : null,
    price_per_sqft: parsePrice(values.pricePerSqft),
  };
}

export function validateForm(values, requireTitle) {
  const errors = {};
  if (requireTitle && !values.title.trim()) errors.title = 'Enter a name for this property.';
  if (!values.locality.trim()) errors.locality = 'Enter the locality or area.';
  if (!values.city.trim()) errors.city = 'Enter the city.';
  if (values.locality.includes(',')) errors.locality = 'Enter only the locality here; the city has its own field.';
  const bhk = Number(values.bhk);
  if (!Number.isInteger(bhk) || bhk < 1 || bhk > 20) errors.bhk = 'Enter a whole number from 1 to 20.';
  const area = Number(values.area);
  if (!values.area || !Number.isFinite(area) || area <= 0 || area > 100000) errors.area = 'Enter an area between 1 and 100,000 sq ft.';
  const baths = Number(values.bathrooms);
  if (!Number.isInteger(baths) || baths < 0 || baths > 20) errors.bathrooms = 'Enter a whole number from 0 to 20.';
  if (values.pricePerSqft !== '' && parsePrice(values.pricePerSqft) === null) errors.pricePerSqft = 'Enter a positive number or leave blank.';
  return errors;
}

export default function PropertyForm({
  idPrefix = 'pf', initialValues, requireTitle = false, submitLabel, busy = false, onSubmit, extraActions,
}) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});

  const set = (name) => (event) => {
    const { value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => (current[name] ? { ...current, [name]: undefined } : current));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const found = validateForm(values, requireTitle);
    setErrors(found);
    if (Object.keys(found).length === 0) onSubmit(values);
  };

  const attrs = (name) => ({
    id: `${idPrefix}-${name}`,
    'aria-invalid': errors[name] ? 'true' : undefined,
    'aria-describedby': errors[name] ? `${idPrefix}-${name}-error` : undefined,
  });

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="form-grid">
        {requireTitle ? (
          <div className="span-2">
            <Field id={`${idPrefix}-title`} label="Property name *" error={errors.title}>
              <input className="input" type="text" maxLength={200} value={values.title} onChange={set('title')} placeholder="e.g., 2 BHK near the station" {...attrs('title')} />
            </Field>
          </div>
        ) : null}

        <Field id={`${idPrefix}-locality`} label="Locality / area *" error={errors.locality} hint="For example: Andheri">
          <input className="input" type="text" maxLength={100} value={values.locality} onChange={set('locality')} placeholder="Andheri" {...attrs('locality')} />
        </Field>
        <Field id={`${idPrefix}-city`} label="City *" error={errors.city} hint="For example: Mumbai">
          <input className="input" type="text" maxLength={100} value={values.city} onChange={set('city')} placeholder="Mumbai" {...attrs('city')} />
        </Field>

        <Field id={`${idPrefix}-bhk`} label="BHK *" error={errors.bhk}>
          <input className="input" type="number" min="1" max="20" step="1" inputMode="numeric" value={values.bhk} onChange={set('bhk')} {...attrs('bhk')} />
        </Field>
        <Field id={`${idPrefix}-area`} label="Total area (sq ft) *" error={errors.area}>
          <input className="input" type="number" min="1" max="100000" step="any" inputMode="decimal" value={values.area} onChange={set('area')} placeholder="1200" {...attrs('area')} />
        </Field>

        <Field id={`${idPrefix}-bathrooms`} label="Bathrooms" error={errors.bathrooms}>
          <input className="input" type="number" min="0" max="20" step="1" inputMode="numeric" value={values.bathrooms} onChange={set('bathrooms')} {...attrs('bathrooms')} />
        </Field>
        <Field id={`${idPrefix}-balcony`} label="Balcony">
          <select className="select" value={values.balcony} onChange={set('balcony')} id={`${idPrefix}-balcony`}>
            <option value="yes">Yes</option>
            <option value="no">No</option>
            <option value="">Not specified</option>
          </select>
        </Field>

        <div className="span-2">
          <Field
            id={`${idPrefix}-pricePerSqft`}
            label="Price per sq ft in ₹ (optional)"
            error={errors.pricePerSqft}
            hint="Leave blank to use a typical value from the model's training data."
          >
            <input className="input" type="number" min="0" step="any" inputMode="decimal" value={values.pricePerSqft} onChange={set('pricePerSqft')} placeholder="e.g., 18000" {...attrs('pricePerSqft')} />
          </Field>
        </div>
      </div>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Working\u2026' : submitLabel}
        </button>
        {extraActions}
      </div>
    </form>
  );
}
