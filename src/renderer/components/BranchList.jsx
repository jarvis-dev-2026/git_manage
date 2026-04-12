import React from 'react';
import LauncherList from './LauncherList';

export default function BranchList({
  branches,
  selectedIndex,
  onSelectIndex,
  onHoverIndex,
  emptyText,
}) {
  return (
    <LauncherList
      items={branches}
      selectedIndex={selectedIndex}
      onSelectIndex={onSelectIndex}
      onHoverIndex={onHoverIndex}
      emptyText={emptyText ?? 'No hay ramas'}
      renderPrimary={(b) => b.name}
      renderSecondary={(b) => (b.current ? 'Rama actual' : b.remote ? `Remote: ${b.remote}` : null)}
      renderRight={(b) => (b.current ? <span className="launcher-chip">Actual</span> : null)}
    />
  );
}

