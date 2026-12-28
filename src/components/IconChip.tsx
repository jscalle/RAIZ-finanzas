import React, { useId, useState } from 'react';
import { createPortal } from 'react-dom';

const TONES = {
  green: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400',
  amber: 'border-amber-500/25 bg-amber-500/10 text-amber-400',
  cyan: 'border-cyan-500/25 bg-cyan-500/10 text-cyan-400',
  pink: 'border-pink-500/25 bg-pink-500/10 text-pink-300',
  neutral: 'border-dashed border-foreground/30 bg-muted text-muted-foreground',
};

interface IconChipProps {
  icon: React.ElementType;
  tone: keyof typeof TONES;
  /** Name of what the icon stands for; also read by screen readers. */
  label: string;
  /** Extra explanation shown under the name. */
  detail?: string;
  onClick?: () => void;
}

/**
 * An icon that explains itself on hover, keyboard focus or tap. The tooltip is
 * drawn on the page body so tables with their own scroll never cut it.
 */
export function IconChip({
  icon: Icon,
  tone,
  label,
  detail,
  onClick,
}: IconChipProps) {
  const id = useId();
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const show = (e: React.SyntheticEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    // Keep the 14rem tooltip inside the window.
    const x = box.left + box.width / 2;
    setAt({
      x: Math.min(Math.max(x, 120), window.innerWidth - 120),
      y: box.top,
    });
  };
  const hide = () => setAt(null);
  const shared = {
    'aria-label': label,
    'aria-describedby': at && detail ? id : undefined,
    onMouseEnter: show,
    onMouseLeave: hide,
    onFocus: show,
    onBlur: hide,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') hide();
    },
    className: `inline-flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors ${TONES[tone]} ${onClick ? 'cursor-pointer hover:brightness-125' : 'cursor-help'}`,
  };

  return (
    <>
      {onClick ? (
        <button type="button" onClick={onClick} {...shared}>
          <Icon className="size-4" aria-hidden />
        </button>
      ) : (
        <span role="img" tabIndex={0} {...shared}>
          <Icon className="size-4" aria-hidden />
        </span>
      )}
      {at &&
        createPortal(
          <div
            role="tooltip"
            style={{ left: at.x, top: at.y - 8 }}
            className="pointer-events-none fixed z-50 w-max max-w-56 -translate-x-1/2 -translate-y-full rounded-xl border border-border bg-popover px-3 py-2 text-left text-xs text-popover-foreground shadow-2xl"
          >
            <p className="font-bold">{label}</p>
            {detail && (
              <p id={id} className="mt-0.5 text-muted-foreground">
                {detail}
              </p>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
