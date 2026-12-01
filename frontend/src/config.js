// Base URL of the FastAPI backend.
// Set REACT_APP_API_URL in Vercel (or frontend/.env.local for local dev).
// It is read at build time, so redeploy the frontend after changing it.
const API_URL = (process.env.REACT_APP_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

export default API_URL;
