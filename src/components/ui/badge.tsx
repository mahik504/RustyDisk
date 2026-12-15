import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
  {
    variants: {
      tone: {
        neutral: 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/80 text-[var(--text-secondary)]',
        accent: 'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]',
        telemetry:
          'border-[var(--accent-telemetry)]/35 bg-[var(--accent-telemetry)]/12 text-[var(--accent-telemetry)]',
        safe: 'border-[var(--semantic-safe)]/35 bg-[var(--semantic-safe)]/12 text-[var(--semantic-safe)]',
        warning:
          'border-[var(--semantic-warning)]/35 bg-[var(--semantic-warning)]/12 text-[var(--semantic-warning)]',
        danger:
          'border-[var(--semantic-danger)]/40 bg-[var(--semantic-danger)]/14 text-[var(--semantic-danger)]',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone, className }))} {...props} />;
}
