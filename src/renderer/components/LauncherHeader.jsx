import React, { useEffect, useRef } from 'react';
import { Settings } from 'lucide-react';

export default function LauncherHeader({
  view,
  title,
  subtitle,
  filterValue,
  onChangeFilter,
  busy,
  focusKey,
  placeholder,
  onOpenSettings,
}) {
  const inputRef = useRef(null);

  useEffect(() => {
    if (!inputRef.current) return;
    inputRef.current.focus();
    inputRef.current.select();
  }, [view, focusKey]);

  return (
    <div className="launcher-header">
      <div className="launcher-header-top">
        <div className="launcher-header-titles">
          <div className="launcher-title">{title}</div>
          {subtitle ? <div className="launcher-subtitle">{subtitle}</div> : null}
        </div>
        <div className="launcher-header-actions">
          {onOpenSettings ? (
            <button 
              className="launcher-icon-button"
              onClick={onOpenSettings}
              title="Configurar Atajos"
              tabIndex={-1}
            >
              <Settings size={14} />
            </button>
          ) : null}
        </div>
      </div>
      <div className={`launcher-input ${busy ? 'disabled' : ''}`}>
        <span className="launcher-input-prompt" aria-hidden="true">
          &gt;
        </span>
        <input
          ref={inputRef}
          value={filterValue}
          onChange={(e) => onChangeFilter(e.target.value)}
          className="launcher-input-field"
          placeholder={placeholder ?? 'Buscar…'}
          spellCheck={false}
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
        />
      </div>
    </div>
  );
}

