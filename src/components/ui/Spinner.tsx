'use client';

import { cn } from '@/lib/utils';
import type { HTMLAttributes } from 'react';
import { forwardRef } from 'react';

export interface SpinnerProps extends HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'md' | 'lg';
}

export const Spinner = forwardRef<HTMLDivElement, SpinnerProps>(
  ({ className, size = 'md', ...props }, ref) => {
    const sizes = {
      sm: 'h-4 w-4 border-2',
      md: 'h-8 w-8 border-2',
      lg: 'h-12 w-12 border-3',
    };
    return (
      <div
        ref={ref}
        className={cn(
          'animate-spin rounded-full border-primary border-t-transparent',
          sizes[size],
          className
        )}
        role="status"
        aria-label="載入中"
        {...props}
      >
        <span className="sr-only">載入中...</span>
      </div>
    );
  }
);
Spinner.displayName = 'Spinner';