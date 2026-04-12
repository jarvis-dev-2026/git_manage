import React from 'react';
import LauncherList from './LauncherList';

export default function ProjectList({
  projects,
  selectedIndex,
  onSelectIndex,
  onHoverIndex,
  emptyText,
}) {
  return (
    <LauncherList
      items={projects}
      selectedIndex={selectedIndex}
      onSelectIndex={onSelectIndex}
      onHoverIndex={onHoverIndex}
      emptyText={emptyText ?? 'No hay proyectos guardados'}
      renderPrimary={(p) => p.name}
      renderSecondary={(p) => p.path}
    />
  );
}

