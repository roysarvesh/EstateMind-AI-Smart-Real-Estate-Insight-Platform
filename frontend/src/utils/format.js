const dateFmt = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});
const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' });

function isNil(value) {
  return value === null || value === undefined || value === '' || Number.isNaN(Number(value));
}

/** Property price predictions are produced in Lakhs (INR). */
export function formatPrice(lakhs, unit = 'lakhs') {
  if (isNil(lakhs)) return '\u2014';
  const value = Number(lakhs);
  if (unit === 'crores') return `\u20B9${(value / 100).toFixed(2)} Cr`;
  return `\u20B9${value.toFixed(2)} L`;
}

/** Market forecasts (Zillow home value index) are in US dollars. */
export function formatUsd(value) {
  if (isNil(value)) return '\u2014';
  return `$${Math.round(Number(value)).toLocaleString('en-US')}`;
}

export function formatUsdCompact(value) {
  if (isNil(value)) return '';
  const v = Number(value);
  if (Math.abs(v) >= 1000000) return `$${(v / 1000000).toFixed(1)}M`;
  if (Math.abs(v) >= 1000) return `$${Math.round(v / 1000)}K`;
  return `$${Math.round(v)}`;
}

export function formatNumber(value, digits = 0) {
  if (isNil(value)) return '\u2014';
  return Number(value).toLocaleString('en-IN', { maximumFractionDigits: digits });
}

export function formatPercent(value, digits = 1) {
  if (isNil(value)) return '\u2014';
  const v = Number(value);
  return `${v > 0 ? '+' : ''}${v.toFixed(digits)}%`;
}

export function formatDate(iso) {
  if (!iso) return '\u2014';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '\u2014' : dateFmt.format(d);
}

export function formatDateTime(iso) {
  if (!iso) return '\u2014';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '\u2014' : dateTimeFmt.format(d);
}

export function formatMonth(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : monthFmt.format(d);
}

export function timeAgo(iso) {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const seconds = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  return formatDate(iso);
}

export function balconyLabel(value) {
  if (value === true) return 'Yes';
  if (value === false) return 'No';
  return 'Not specified';
}

/** "Andheri, Mumbai" + "Mumbai" -> "Andheri". The model expects Location as "Locality, City". */
export function localityOf(location, city) {
  const loc = (location || '').trim();
  const c = (city || '').trim();
  if (c && loc.toLowerCase().endsWith(`, ${c.toLowerCase()}`)) {
    return loc.slice(0, loc.length - c.length - 2).trim();
  }
  const idx = loc.lastIndexOf(',');
  return idx === -1 ? loc : loc.slice(0, idx).trim();
}

function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows, columns) {
  const header = columns.map((c) => csvCell(c.label)).join(',');
  const lines = rows.map((row) => columns.map((c) => csvCell(c.value(row))).join(','));
  return [header, ...lines].join('\n');
}

export function downloadTextFile(filename, text, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
