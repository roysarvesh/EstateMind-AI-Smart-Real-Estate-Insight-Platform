import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FiBell, FiMenu } from 'react-icons/fi';
import { api } from '../api/client';
import { useSettings } from '../context/SettingsContext';
import { findRoute } from '../routes';
import { timeAgo } from '../utils/format';

function initials(name) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'EM';
  return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const wrapRef = useRef(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await api.activity(8);
      setItems(data.items);
    } catch (err) {
      setItems([]);
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open) load();
    setOpen((value) => !value);
  };

  return (
    <div className="popover-wrap" ref={wrapRef}>
      <button type="button" className="btn btn-ghost btn-icon" onClick={toggle} aria-label="Recent activity" aria-expanded={open} aria-haspopup="true">
        <FiBell size={18} aria-hidden="true" />
      </button>
      {open ? (
        <div className="popover">
          <div className="popover-header">Recent activity</div>
          {items === null ? <p className="muted" style={{ padding: 16 }}>Loading…</p> : null}
          {error ? <p className="muted" style={{ padding: 16 }}>{error}</p> : null}
          {items && !error && items.length === 0 ? <p className="muted" style={{ padding: 16 }}>No activity yet.</p> : null}
          {items && items.length > 0 ? (
            <ul className="popover-list">
              {items.map((item) => (
                <li key={item.id}>
                  <div>{item.description}</div>
                  <div className="when">{timeAgo(item.created_at)}</div>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default function Topbar({ route, health, onMenu, menuOpen }) {
  const { settings } = useSettings();
  const current = findRoute(route);
  const label = current ? current.label : 'Not found';

  let dot = '';
  let statusText = 'Checking server\u2026';
  if (health === 'online') {
    dot = 'ok';
    statusText = 'Server online';
  } else if (health === 'offline') {
    dot = 'bad';
    statusText = 'Server unreachable';
  }

  return (
    <header className="topbar">
      <button type="button" className="btn btn-ghost btn-icon menu-button" onClick={onMenu} aria-label="Open navigation" aria-expanded={menuOpen} aria-controls="app-sidebar">
        <FiMenu size={20} aria-hidden="true" />
      </button>
      <div className="topbar-title">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <a href="#/dashboard">EstateMind</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{label}</span>
        </nav>
      </div>
      <div className="topbar-spacer" />
      <span className="status-pill hide-mobile" role="status">
        <span className={`status-dot ${dot}`} aria-hidden="true" />
        {statusText}
      </span>
      <Notifications />
      <a href="#/settings" className="profile-chip" style={{ textDecoration: 'none', color: 'inherit' }} aria-label="Open settings">
        <span className="avatar" aria-hidden="true">{initials(settings.displayName)}</span>
        <span className="hide-mobile">{settings.displayName || 'Guest'}</span>
      </a>
    </header>
  );
}
