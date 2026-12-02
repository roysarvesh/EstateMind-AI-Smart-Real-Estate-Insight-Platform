import React, { useEffect, useRef } from 'react';
import { FiAlertCircle, FiAlertTriangle, FiCheckCircle, FiInfo, FiX } from 'react-icons/fi';

const ALERT_ICONS = {
  error: FiAlertCircle,
  warning: FiAlertTriangle,
  success: FiCheckCircle,
  info: FiInfo,
};

export function Alert({ kind = 'info', children, action }) {
  const Icon = ALERT_ICONS[kind] || FiInfo;
  return (
    <div className={`alert alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <Icon size={18} aria-hidden="true" />
      <div className="alert-body">{children}</div>
      {action}
    </div>
  );
}

export function Spinner({ large = false }) {
  return <span className={`spinner${large ? ' spinner-lg' : ''}`} role="status" aria-label="Loading" />;
}

export function LoadingBlock({ label = 'Loading\u2026' }) {
  return (
    <div className="loading-block">
      <Spinner large />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="empty-state">
      {Icon ? <Icon size={36} aria-hidden="true" /> : null}
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}

export function PageHeader({ title, description, actions }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="row">{actions}</div> : null}
    </div>
  );
}

export function Card({ title, subtitle, actions, children, className = '' }) {
  return (
    <section className={`card ${className}`.trim()}>
      {title || actions ? (
        <div className="card-header">
          <div>
            {title ? <h2 className="card-title">{title}</h2> : null}
            {subtitle ? <p className="card-subtitle">{subtitle}</p> : null}
          </div>
          {actions ? <div className="row">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function KpiCard({ icon: Icon, label, value, note, tone = '' }) {
  return (
    <div className="card kpi">
      <div className={`kpi-icon ${tone}`.trim()}>
        <Icon size={20} aria-hidden="true" />
      </div>
      <div>
        <div className="kpi-label">{label}</div>
        <div className="kpi-value">{value}</div>
        {note ? <div className="kpi-note">{note}</div> : null}
      </div>
    </div>
  );
}

export function Field({ id, label, error, hint, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <span className="field-error" id={`${id}-error`}>{error}</span>
      ) : hint ? (
        <span className="hint" id={`${id}-hint`}>{hint}</span>
      ) : null}
    </div>
  );
}

export function Modal({ title, onClose, children, footer, wide = false }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    if (dialogRef.current) dialogRef.current.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (previouslyFocused && previouslyFocused.focus) previouslyFocused.focus();
    };
  }, []);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeRef.current();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={dialogRef}
        style={wide ? { maxWidth: 720 } : undefined}
      >
        <div className="modal-header">
          <h2>{title}</h2>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close dialog">
            <FiX size={18} aria-hidden="true" />
          </button>
        </div>
        {children}
        {footer ? <div className="modal-footer">{footer}</div> : null}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = 'Delete', busy = false, onConfirm, onCancel }) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
            {busy ? 'Working\u2026' : confirmLabel}
          </button>
        </>
      }
    >
      <p>{message}</p>
    </Modal>
  );
}

export function ToastRegion({ toasts, onDismiss }) {
  return (
    <div className="toast-region" aria-live="polite">
      {toasts.map((toast) => (
        <Alert
          key={toast.id}
          kind={toast.kind}
          action={
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => onDismiss(toast.id)} aria-label="Dismiss notification">
              <FiX size={14} aria-hidden="true" />
            </button>
          }
        >
          {toast.message}
        </Alert>
      ))}
    </div>
  );
}
