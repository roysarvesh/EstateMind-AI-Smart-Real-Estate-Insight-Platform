import React from 'react';
import { FiHome } from 'react-icons/fi';
import { ROUTES } from '../routes';

export default function Sidebar({ current, open, onNavigate }) {
  const groups = [];
  ROUTES.forEach((route) => {
    let group = groups.find((g) => g.name === route.group);
    if (!group) {
      group = { name: route.group, items: [] };
      groups.push(group);
    }
    group.items.push(route);
  });

  return (
    <aside className={`sidebar${open ? ' open' : ''}`} id="app-sidebar" aria-label="Primary">
      <div className="sidebar-brand">
        <span className="brand-mark"><FiHome size={18} aria-hidden="true" /></span>
        <span>EstateMind</span>
      </div>
      <nav className="sidebar-nav" aria-label="Main navigation">
        {groups.map((group) => (
          <React.Fragment key={group.name}>
            <div className="nav-label">{group.name}</div>
            {group.items.map((route) => {
              const Icon = route.icon;
              return (
                <a
                  key={route.path}
                  href={`#/${route.path}`}
                  className="nav-item"
                  aria-current={current === route.path ? 'page' : undefined}
                  onClick={onNavigate}
                >
                  <Icon size={18} aria-hidden="true" />
                  {route.label}
                </a>
              );
            })}
          </React.Fragment>
        ))}
      </nav>
      <div className="sidebar-footer">AI real estate insights</div>
    </aside>
  );
}
