import React, { useMemo, useState } from 'react';

/** Region dropdown with an optional text filter when there are many regions. */
export default function RegionSelect({ id, label, regions, value, onChange, placeholder = 'Select a region', disabled = false }) {
  const [filter, setFilter] = useState('');
  const showFilter = regions.length > 25;

  const options = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const list = needle ? regions.filter((r) => r.toLowerCase().includes(needle)) : regions;
    // Keep the current selection visible even when it does not match the filter.
    return value && !list.includes(value) ? [value, ...list] : list;
  }, [regions, filter, value]);

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {showFilter ? (
        <input
          className="input"
          type="search"
          placeholder={`Filter ${regions.length} regions\u2026`}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          aria-label="Filter regions"
        />
      ) : null}
      <select id={id} className="select" value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled}>
        <option value="">{placeholder}</option>
        {options.map((region) => (
          <option key={region} value={region}>{region}</option>
        ))}
      </select>
    </div>
  );
}
