import React, { useEffect } from 'react';
import './CustomAlertDialog.css';

const VARIANT_SYMBOLS = {
  warning: '!',
  danger: '!',
  info: 'i',
  success: '\u2713',
};

/**
 * Reusable orange-and-white modal dialog replacing native window.alert / window.confirm.
 */
export default function CustomAlertDialog({
  show,
  title = 'Notice',
  message,
  variant = 'warning',
  confirmText = 'OK',
  cancelText = null,
  loading = false,
  onConfirm,
  onClose,
}) {
  useEffect(() => {
    if (!show) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [show, loading, onClose]);

  if (!show) return null;

  const badgeVariantClass =
    variant === 'success'
      ? 'ca-icon-badge--success'
      : variant === 'danger'
        ? 'ca-icon-badge--danger'
        : '';

  const symbol = VARIANT_SYMBOLS[variant] || VARIANT_SYMBOLS.warning;

  const handleBackdropClick = () => {
    if (!loading && onClose) {
      onClose();
    }
  };

  return (
    <div
      className="ca-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-alert-dialog-title"
      onClick={handleBackdropClick}
    >
      <div className="ca-dialog" onClick={(event) => event.stopPropagation()}>
        <div className="ca-top-accent" />
        <div className="ca-body">
          <div className={`ca-icon-badge ${badgeVariantClass}`} aria-hidden="true">
            {symbol}
          </div>
          <h4 id="custom-alert-dialog-title" className="ca-title">
            {title}
          </h4>
          <p className="ca-message">{message}</p>
        </div>
        <div className="ca-actions">
          {cancelText && (
            <button
              type="button"
              className="ca-btn ca-btn--secondary"
              onClick={onClose}
              disabled={loading}
            >
              {cancelText}
            </button>
          )}
          <button
            type="button"
            className="ca-btn ca-btn--primary"
            onClick={onConfirm || onClose}
            disabled={loading}
          >
            {loading ? 'Please wait...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
