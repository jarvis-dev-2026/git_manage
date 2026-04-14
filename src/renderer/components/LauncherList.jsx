import React, { useEffect, useMemo, useRef } from 'react';

function clampIndex(index, length) {
  if (length <= 0) return 0;
  return Math.max(0, Math.min(index, length - 1));
}

export default function LauncherList({
  items,
  selectedIndex,
  onSelectIndex,
  onHoverIndex,
  renderPrimary,
  renderSecondary,
  renderRight,
  emptyText = 'Sin resultados',
}) {
  const listRef = useRef(null);

  const safeSelectedIndex = useMemo(
    () => clampIndex(selectedIndex, items.length),
    [selectedIndex, items.length]
  );

  useEffect(() => {
    const listEl = listRef.current;
    if (!listEl) return;
    const itemEl = listEl.querySelector(`[data-index="${safeSelectedIndex}"]`);
    if (!itemEl) return;
    itemEl.scrollIntoView({ block: 'nearest' });
  }, [safeSelectedIndex]);

  if (!items.length) {
    return (
      <div className="launcher-list" role="list">
        <div className="launcher-empty">{emptyText}</div>
      </div>
    );
  }

  return (
    <div className="launcher-list" role="list" ref={listRef}>
      {items.map((item, index) => {
        const isSelected = index === safeSelectedIndex;
        const key = item.key ?? item.id ?? `${index}`;
        const title =
          item.title ??
          [item.label ?? item.name, item.description ?? item.path].filter(Boolean).join('\n');
        return (
          <div
            key={key}
            role="listitem"
            aria-selected={isSelected}
            className={`launcher-item ${isSelected ? 'selected' : ''} ${item.sticky ? 'sticky' : ''}`}
            data-index={index}
            title={title || undefined}
            onMouseEnter={() => (onHoverIndex ? onHoverIndex(index) : null)}
            onClick={() => (onSelectIndex ? onSelectIndex(index) : null)}
          >
            <div className="launcher-item-main">
              <div className="launcher-item-primary">
                {renderPrimary ? renderPrimary(item, index) : item.label}
              </div>
              {renderSecondary ? (
                <div className="launcher-item-secondary">{renderSecondary(item, index)}</div>
              ) : null}
            </div>
            {renderRight ? <div className="launcher-item-right">{renderRight(item, index)}</div> : null}
          </div>
        );
      })}
    </div>
  );
}

