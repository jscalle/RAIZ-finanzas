import React from 'react';
import { X } from 'lucide-react';

/** A dialog that rises from the bottom on phones and is centered on larger screens. */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-md sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-border bg-popover p-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] sm:rounded-3xl"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-foreground">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex size-10 cursor-pointer items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
