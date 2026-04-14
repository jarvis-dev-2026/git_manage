import React from 'react';
import { ExternalLink } from 'lucide-react';
import LauncherList from './LauncherList';

export default function EditorList({
  editors,
  selectedIndex,
  onSelectIndex,
  onHoverIndex,
  emptyText,
}) {
  return (
    <LauncherList
      items={editors}
      selectedIndex={selectedIndex}
      onSelectIndex={onSelectIndex}
      onHoverIndex={onHoverIndex}
      emptyText={emptyText ?? 'No se encontraron editores instalados'}
      renderPrimary={(e) => (
        <span className="launcher-item-primary-with-icon">
          {e.iconDataUrl ? (
            <img className="launcher-item-appicon" src={e.iconDataUrl} alt="" />
          ) : (
            <ExternalLink size={14} className="launcher-item-icon" />
          )}
          <span className="launcher-item-primary-text">{e.name}</span>
        </span>
      )}
    />
  );
}

