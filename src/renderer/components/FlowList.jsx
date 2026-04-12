import React from 'react';
import LauncherList from './LauncherList';

export default function FlowList({
  items,
  selectedIndex,
  onSelectIndex,
  onHoverIndex,
  renderRight,
  emptyText,
}) {
  return (
    <LauncherList
      items={items}
      selectedIndex={selectedIndex}
      onSelectIndex={onSelectIndex}
      onHoverIndex={onHoverIndex}
      emptyText={emptyText}
      renderPrimary={(item) => item.label}
      renderSecondary={(item) => item.description ?? null}
      renderRight={renderRight}
    />
  );
}

