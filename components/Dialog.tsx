import React, { useLayoutEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { t } from '../src/lib/i18n';

interface DialogProps {
  title: string;
  icon: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}

// Native modals keep focus in the open window and return it to the trigger.
export function Dialog({ title, icon, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // Close while the element is still in the DOM so the browser restores focus.
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      className="cm-popover cm-dialog"
      ref={ref}
      aria-labelledby={titleId}
      onCancel={onClose}
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex items-center justify-between gap-3 p-4 border-b border-white/10">
        <h2 id={titleId} className="flex items-center gap-2 text-base font-semibold leading-tight">
          {icon}{title}
        </h2>
        <button type="button" className="cm-button cm-icon" onClick={onClose} aria-label={t('Close')}>
          <X size={17} />
        </button>
      </div>
      <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain space-y-5">
        {children}
      </div>
    </dialog>
  );
}
