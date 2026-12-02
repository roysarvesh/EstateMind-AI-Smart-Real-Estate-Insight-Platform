function numbers(items, key) {
  return (items || []).map((p) => Number(p[key])).filter(Number.isFinite);
}

export function summarizeForecast(forecast) {
  const values = numbers(forecast, 'Forecasted Price');
  if (!values.length) return null;
  const start = values[0];
  const end = values[values.length - 1];
  return {
    start,
    end,
    changePct: start ? ((end - start) / start) * 100 : null,
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

/** Descriptive statistics for the historical series of one region. */
export function seriesStats(historical) {
  const points = (historical || [])
    .map((p) => ({ month: p.Month, value: Number(p['Historical Price']) }))
    .filter((p) => Number.isFinite(p.value))
    .sort((a, b) => new Date(a.month) - new Date(b.month));
  if (!points.length) return null;

  const values = points.map((p) => p.value);
  const latest = points[points.length - 1];
  const yearAgo = points.length > 12 ? points[points.length - 13] : null;
  return {
    count: points.length,
    firstMonth: points[0].month,
    lastMonth: latest.month,
    latest: latest.value,
    mean: values.reduce((sum, v) => sum + v, 0) / values.length,
    min: Math.min(...values),
    max: Math.max(...values),
    yearOverYear: yearAgo && yearAgo.value ? ((latest.value - yearAgo.value) / yearAgo.value) * 100 : null,
  };
}
