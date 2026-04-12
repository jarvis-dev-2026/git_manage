import React, { useEffect, useRef } from 'react';
import { Search } from 'lucide-react';

export default function LauncherHeader({
  view,
  title,
  subtitle,
  filterValue,
  onChangeFilter,
  busy,
  focusKey,
  placeholder,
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
        <div className="launcher-title">{title}</div>
        {subtitle ? <div className="launcher-subtitle">{subtitle}</div> : null}
      </div>
      <div className={`launcher-input ${busy ? 'disabled' : ''}`}>
        <Search size={18} className="launcher-input-icon" />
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

