import { useEffect, useRef } from 'react';
import type { CaseItem } from '../data/cases';

export function useModalDialog(onClose: () => void) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!el.open && typeof el.showModal === 'function') {
      el.showModal();
    }
    const handleCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    el.addEventListener('cancel', handleCancel);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      el.removeEventListener('cancel', handleCancel);
      window.removeEventListener('keydown', handleKeyDown);
      if (el.open) el.close();
    };
  }, [onClose]);

  return ref;
}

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
