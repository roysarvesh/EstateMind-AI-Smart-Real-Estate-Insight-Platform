import API_URL from '../config';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function describeDetail(detail) {
  if (!detail) return null;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        const field = Array.isArray(item.loc) ? item.loc.filter((p) => p !== 'body').join('.') : '';
        return field ? `${field}: ${item.msg}` : item.msg;
      })
      .join('; ');
  }
  return null;
}

function buildQuery(params) {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.append(key, String(value));
  });
  const text = search.toString();
  return text ? `?${text}` : '';
}

async function request(path, { method = 'GET', body, params, signal } = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}${buildQuery(params)}`, {
      method,
      signal,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (error && error.name === 'AbortError') throw error;
    throw new ApiError(
      'Cannot reach the server. If the backend was idle it may still be waking up - wait a moment and try again.',
      0,
    );
  }

  if (response.status === 204) return null;

  let data = null;
  try {
    data = await response.json();
  } catch (error) {
    data = null;
  }

  if (!response.ok) {
    throw new ApiError(describeDetail(data && data.detail) || `Request failed (${response.status})`, response.status);
  }
  return data;
}

export const api = {
  health: (signal) => request('/healthz', { signal }),
  regions: (signal) => request('/available_regions', { signal }),

  predict: (payload, propertyId) =>
    request('/predict_price', { method: 'POST', body: payload, params: { property_id: propertyId } }),
  forecast: (region, horizon, { record = true, signal } = {}) =>
    request('/forecast', {
      method: 'POST',
      body: { region, horizon },
      params: record ? undefined : { record: 'false' },
      signal,
    }),

  dashboardStats: (signal) => request('/api/dashboard/stats', { signal }),
  activity: (limit = 15, signal) => request('/api/activity', { params: { limit }, signal }),
  forecastHistory: (params, signal) => request('/api/forecast/history', { params, signal }),

  listPredictions: (params, signal) => request('/api/predictions', { params, signal }),
  getPrediction: (id) => request(`/api/predictions/${id}`),
  deletePrediction: (id) => request(`/api/predictions/${id}`, { method: 'DELETE' }),
  clearPredictions: () => request('/api/predictions', { method: 'DELETE', params: { confirm: 'true' } }),

  listProperties: (params, signal) => request('/api/properties', { params, signal }),
  createProperty: (data) => request('/api/properties', { method: 'POST', body: data }),
  updateProperty: (id, data) => request(`/api/properties/${id}`, { method: 'PUT', body: data }),
  deleteProperty: (id) => request(`/api/properties/${id}`, { method: 'DELETE' }),
};
