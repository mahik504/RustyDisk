import * as React from 'react';
import { cn } from '../../lib/utils';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'h-8 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent-telemetry)] focus:outline-none',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';
