import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api/client';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';
import { Card, EmptyState, ToastRegion } from './components/ui';
import { useHashRoute } from './hooks/useHashRoute';
import { useToasts } from './hooks/useToasts';
import Dashboard from './pages/Dashboard';
import MarketForecasting from './pages/MarketForecasting';
import PredictionHistory from './pages/PredictionHistory';
import PricePrediction from './pages/PricePrediction';
import SavedProperties from './pages/SavedProperties';
import Settings from './pages/Settings';
import { findRoute } from './routes';

const HEALTH_INTERVAL_MS = 60000;

export default function App() {
  const [route, navigate] = useHashRoute();
  const [menuOpen, setMenuOpen] = useState(false);
  const [health, setHealth] = useState('checking');
  const [prefill, setPrefill] = useState(null);
  const { toasts, notify, dismiss } = useToasts();
  const prefillCounter = useRef(0);
  const mainRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const check = () => {
      api
        .health()
        .then(() => {
          if (!cancelled) setHealth('online');
        })
        .catch(() => {
          if (!cancelled) setHealth('offline');
        });
    };
    check();
    const timer = setInterval(check, HEALTH_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const current = findRoute(route);
    document.title = `${current ? current.label : 'Not found'} | EstateMind AI`;
    setMenuOpen(false);
    window.scrollTo(0, 0);
    if (route !== 'predict') setPrefill(null);
  }, [route]);

  const repeatPrediction = useCallback(
    (values) => {
      prefillCounter.current += 1;
      setPrefill({ id: prefillCounter.current, values });
      navigate('predict');
    },
    [navigate],
  );

  let page;
  switch (route) {
    case 'dashboard':
      page = <Dashboard navigate={navigate} />;
      break;
    case 'predict':
      page = <PricePrediction prefill={prefill} navigate={navigate} notify={notify} />;
      break;
    case 'forecast':
      page = <MarketForecasting />;
      break;
    case 'properties':
      page = <SavedProperties navigate={navigate} notify={notify} />;
      break;
    case 'history':
      page = <PredictionHistory navigate={navigate} onRepeat={repeatPrediction} notify={notify} />;
      break;
    case 'settings':
      page = <Settings notify={notify} />;
      break;
    default:
      page = (
        <Card>
          <EmptyState
            title="Page not found"
            action={<a className="btn btn-primary" href="#/dashboard">Go to dashboard</a>}
          >
            That page does not exist.
          </EmptyState>
        </Card>
      );
  }

  return (
    <div className="app-shell">
      <button type="button" className="skip-link" onClick={() => mainRef.current && mainRef.current.focus()}>
        Skip to main content
      </button>
      <Sidebar current={route} open={menuOpen} onNavigate={() => setMenuOpen(false)} />
      <div className={`sidebar-overlay${menuOpen ? ' open' : ''}`} onClick={() => setMenuOpen(false)} aria-hidden="true" />
      <div className="main-column">
        <Topbar route={route} health={health} menuOpen={menuOpen} onMenu={() => setMenuOpen((open) => !open)} />
        <main className="page" id="main-content" tabIndex={-1} ref={mainRef} style={{ outline: 'none' }}>
          {page}
        </main>
      </div>
      <ToastRegion toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}
