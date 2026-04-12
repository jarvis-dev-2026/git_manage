import React from 'react';
import LauncherList from './LauncherList';

export default function ActionList({
  actions,
  selectedIndex,
  onSelectIndex,
  onHoverIndex,
  emptyText,
}) {
  return (
    <LauncherList
      items={actions}
      selectedIndex={selectedIndex}
      onSelectIndex={onSelectIndex}
      onHoverIndex={onHoverIndex}
      emptyText={emptyText ?? 'Sin acciones'}
      renderPrimary={(a) => a.label}
      renderSecondary={(a) => a.description}
      renderRight={(a) => (a.kind === 'navigate' ? <span className="launcher-chip">→</span> : null)}
    />
  );
}

