import { useEffect, useRef } from 'react';

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'textarea:not([disabled])',
    'select:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',');

  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter((el) => {
    if (el.tabIndex < 0) return false;
    if (el.closest('[aria-hidden="true"]')) return false;
    const cs = window.getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  });
}

function getEffectiveFirstLastTabbables(container: HTMLElement): {
  first: HTMLElement | null;
  last: HTMLElement | null;
} {
  const focusables = getFocusableElements(container);
  if (focusables.length === 0) return { first: null, last: null };

  // Collapse radio groups to their checked (or first) representative for wrap boundary checks
  const seenRadioNames = new Set<string>();
  const tabbables: HTMLElement[] = [];

  for (const el of focusables) {
    if (el instanceof HTMLInputElement && el.type === 'radio' && el.name) {
      if (seenRadioNames.has(el.name)) continue;
      seenRadioNames.add(el.name);
      const checked = container.querySelector<HTMLInputElement>(
        `input[type="radio"][name="${CSS.escape(el.name)}"]:checked`
      );
      tabbables.push(checked ?? el);
      continue;
    }
    tabbables.push(el);
  }

  return {
    first: tabbables[0] ?? null,
    last: tabbables[tabbables.length - 1] ?? null,
  };
}

export function useModalDialog(
  onClose: () => void,
  fallbackReturnSelector?: string,
  isOpen = true
) {
  const ref = useRef<HTMLDialogElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (!isOpen) {
      if (el.open) el.close();
      return;
    }

    const previousFocus = document.activeElement as HTMLElement | null;
    document.documentElement.classList.add('is-modal-open');
    document.body.classList.add('is-modal-open');

    if (!el.open && typeof el.showModal === 'function') {
      el.showModal();
    }

    const handleCancel = (e: Event) => {
      e.preventDefault();
      onCloseRef.current();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab') {
        const { first, last } = getEffectiveFirstLastTabbables(el);
        if (!first || !last) return;
        const active = document.activeElement as HTMLElement | null;

        const isInRadioGroup = (target: HTMLElement | null, boundary: HTMLElement) =>
          target instanceof HTMLInputElement &&
          boundary instanceof HTMLInputElement &&
          target.type === 'radio' &&
          boundary.type === 'radio' &&
          target.name === boundary.name;

        if (e.shiftKey) {
          if (active === first || isInRadioGroup(active, first) || !el.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || isInRadioGroup(active, last) || !el.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    el.addEventListener('cancel', handleCancel);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      el.removeEventListener('cancel', handleCancel);
      window.removeEventListener('keydown', handleKeyDown);
      if (el.open) el.close();

      if (!document.querySelector('dialog[open]')) {
        document.documentElement.classList.remove('is-modal-open');
        document.body.classList.remove('is-modal-open');
      }

      const restoreFocus = () => {
        if (
          previousFocus &&
          previousFocus !== document.body &&
          document.contains(previousFocus) &&
          window.getComputedStyle(previousFocus).display !== 'none'
        ) {
          previousFocus.focus({ preventScroll: true });
          return;
        }
        if (fallbackReturnSelector) {
          for (const selector of fallbackReturnSelector.split(',')) {
            const trimmed = selector.trim();
            if (!trimmed) continue;
            const candidates = Array.from(document.querySelectorAll<HTMLElement>(trimmed));
            const visibleFallback = candidates.find(
              (candidate) => window.getComputedStyle(candidate).display !== 'none'
            );
            if (visibleFallback) {
              visibleFallback.focus({ preventScroll: true });
              return;
            }
          }
        }
      };

      restoreFocus();
      requestAnimationFrame(() => {
        const ae = document.activeElement;
        if (!ae || ae === document.body) {
          restoreFocus();
        }
      });
    };
  }, [fallbackReturnSelector, isOpen]);

  return ref;
}
