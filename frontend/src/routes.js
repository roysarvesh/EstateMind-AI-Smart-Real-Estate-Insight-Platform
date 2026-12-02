import { FiBarChart2, FiBookmark, FiClock, FiHome, FiSettings, FiTrendingUp } from 'react-icons/fi';

export const ROUTES = [
  { path: 'dashboard', label: 'Dashboard', icon: FiHome, group: 'Analytics' },
  { path: 'predict', label: 'Price Prediction', icon: FiBarChart2, group: 'Analytics' },
  { path: 'forecast', label: 'Market Forecasting', icon: FiTrendingUp, group: 'Analytics' },
  { path: 'properties', label: 'Saved Properties', icon: FiBookmark, group: 'Library' },
  { path: 'history', label: 'Prediction History', icon: FiClock, group: 'Library' },
  { path: 'settings', label: 'Settings', icon: FiSettings, group: 'Account' },
];

export function findRoute(path) {
  return ROUTES.find((route) => route.path === path) || null;
}
