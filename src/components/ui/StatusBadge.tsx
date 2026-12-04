import type { CaseItem } from '../../data/cases';

export function StatusBadge({ item }: { item: CaseItem }) {
  if (item.status === 'spec') {
    return (
      <span className="status-badge status-badge--spec">
        <span aria-hidden="true">[ </span>
        <span className="status-badge__dot status-badge__dot--pulse" aria-hidden="true" />
        <span>{item.statusLabel}</span>
        <span aria-hidden="true"> ]</span>
      </span>
    );
  }
  if (item.status === 'lab') {
    return (
      <span className="status-badge status-badge--lab">
        <span className="status-badge__dot" aria-hidden="true" />
        <span>{item.statusLabel}</span>
      </span>
    );
  }
  return (
    <span className="status-badge status-badge--prod">
      <span className="status-badge__dot" aria-hidden="true" />
      <span>{item.statusLabel}</span>
    </span>
  );
}
