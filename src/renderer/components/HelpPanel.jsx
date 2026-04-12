import React from 'react';

export default function HelpPanel({ title, description, meta }) {
  return (
    <div className="help-panel">
      <div className="help-title">{title ?? 'Ayuda'}</div>
      {description ? <div className="help-description">{description}</div> : <div className="help-muted">Selecciona un elemento para ver detalles.</div>}
      {meta ? <div className="help-meta">{meta}</div> : null}
    </div>
  );
}

