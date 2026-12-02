'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { useAuth } from './AuthProvider';
import { Spinner } from '@/components/ui/Spinner';

interface AuthGateProps {
  /**
   * Either a node, or a render function that receives the guaranteed-non-null
   * user. The function form keeps callers free of `user!` non-null assertions.
   */
  children: React.ReactNode | ((user: User) => React.ReactNode);
  /** Where to send the visitor when they are not signed in. */
  redirectTo?: string;
  /** Where the login page should return to afterwards. Defaults to the current path. */
  next?: string;
}

export function AuthGate({ children, redirectTo = '/login', next }: AuthGateProps) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading || user) return;
    // Read the URL in an effect (not during render) so this component stays
    // usable from statically prerendered pages.
    const target = next ?? window.location.pathname + window.location.search;
    router.replace(`${redirectTo}?next=${encodeURIComponent(target)}`);
  }, [user, loading, router, redirectTo, next]);

  if (loading || !user) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return typeof children === 'function' ? children(user) : children;
}
