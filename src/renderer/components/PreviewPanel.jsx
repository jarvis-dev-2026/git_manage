import React from 'react';

export default function PreviewPanel({
  title,
  path,
  description,
  lines,
  statusText,
  placeholder = 'Selecciona un elemento para ver detalles.',
}) {
  const hasDetails = Boolean(title || path || description || (lines && lines.length) || statusText);

  return (
    <aside className="launcher-preview-panel" aria-label="Preview">
      {hasDetails ? (
        <>
          <div className="launcher-preview-header">
            {title ? <div className="launcher-preview-panel-title">{title}</div> : null}
            {path ? (
              <div className="launcher-preview-panel-path">
                <span className="launcher-preview-panel-path-label">Ruta:</span> {path}
              </div>
            ) : null}
            {description ? <div className="launcher-preview-panel-description">{description}</div> : null}
          </div>

          {lines && lines.length ? (
            <div className="launcher-preview-panel-lines">
              {lines.map((line, idx) => (
                <div className="launcher-preview-panel-line" key={`${idx}-${line}`}>
                  {line}
                </div>
              ))}
            </div>
          ) : (
            <div className="launcher-preview-panel-empty">Espacio para información futura.</div>
          )}

          {statusText ? <pre className="launcher-preview-panel-status">{statusText}</pre> : null}
        </>
      ) : (
        <div className="launcher-preview-panel-placeholder">{placeholder}</div>
      )}
    </aside>
  );
}
