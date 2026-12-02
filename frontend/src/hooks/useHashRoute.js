import { useCallback, useEffect, useState } from 'react';

export const DEFAULT_ROUTE = 'dashboard';

function readRoute() {
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  return hash || DEFAULT_ROUTE;
}

/** Tiny hash router: works on any static host (Vercel) with no rewrite rules. */
export function useHashRoute() {
  const [route, setRoute] = useState(readRoute);

  useEffect(() => {
    const onChange = () => setRoute(readRoute());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = useCallback((path) => {
    window.location.hash = `/${path}`;
  }, []);

  return [route, navigate];
}
